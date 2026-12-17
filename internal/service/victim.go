package service

import (
	"crypto/rand"
	"database/sql"
	"fmt"
	"maps"
	"math/big"
	"slices"
	"strings"
	"time"

	"gorm.io/gorm"

	"CBCTF/internal/config"
	"CBCTF/internal/db"
	"CBCTF/internal/dto"
	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
	"CBCTF/internal/redis"
	"CBCTF/internal/task"
	"CBCTF/internal/utils"
	"CBCTF/internal/view"
)

func shuffleTeams(teams []model.Team) model.RetVal {
	for i := len(teams) - 1; i > 0; i-- {
		n, err := rand.Int(rand.Reader, big.NewInt(int64(i+1)))
		if err != nil {
			log.Logger.Errorf("Failed to shuffle teams: %s", err)
			return model.FailRetVal(i18n.Common.UnknownError, "Team", "", err)
		}
		j := int(n.Int64())
		teams[i], teams[j] = teams[j], teams[i]
	}
	return model.SuccessRetVal()
}

// isKubeVirtTemplate 判断题目里的这个节点是否按虚拟机创建。
func isKubeVirtTemplate(pod model.ChallengePodTemplate) bool {
	return len(pod.Containers) > 0 && pod.Containers[0].KubeVirt
}

// victimFlagSpec 靶机规格中的一条 flag。
// Key 用于关联队伍手里的答案。
type victimFlagSpec struct {
	Key       uint
	Value     string
	Binding   model.FlagBinding
	TeamValue string
	HasTeam   bool
}

// victimSpecSource 靶机规格来源。
type victimSpecSource struct {
	Template         model.ChallengeTemplate
	NetworkPolicies  model.NetworkPolicies
	Flags            []victimFlagSpec
	ChallengeFlagIDs []uint
	// TestMode 表示实例还没有队伍,flag 用占位值渲染。
	TestMode bool
}

// buildVictimSpecSource 依据题目构造规格来源，队伍已持有的 flag 用队伍自己的值。
func buildVictimSpecSource(tx *gorm.DB, victim model.Victim, challenge model.Challenge) (victimSpecSource, model.RetVal) {
	source := victimSpecSource{
		Template:        challenge.Template,
		NetworkPolicies: challenge.NetworkPolicies,
		TestMode:        !victim.TeamID.Valid,
	}
	for _, flag := range challenge.ChallengeFlags {
		if !flag.Active || flag.IsDeclared() {
			continue
		}
		source.Flags = append(source.Flags, victimFlagSpec{
			Key:     flag.ID,
			Value:   flag.Value,
			Binding: flag.Binding,
		})
		source.ChallengeFlagIDs = append(source.ChallengeFlagIDs, flag.ID)
	}
	if !victim.TeamID.Valid || len(source.ChallengeFlagIDs) == 0 {
		return source, model.SuccessRetVal()
	}
	teamFlags, _, ret := db.InitTeamFlagRepo(tx).List(-1, -1, db.GetOptions{
		Conditions: map[string]any{
			"team_id":           victim.TeamID.V,
			"challenge_flag_id": source.ChallengeFlagIDs,
		},
	})
	if !ret.OK && ret.Msg != i18n.Model.NotFound {
		return victimSpecSource{}, ret
	}
	values := make(map[uint]string, len(teamFlags))
	for _, teamFlag := range teamFlags {
		values[teamFlag.ChallengeFlagID] = teamFlag.Value
	}
	for i := range source.Flags {
		if value, ok := values[source.Flags[i].Key]; ok {
			source.Flags[i].TeamValue = value
			source.Flags[i].HasTeam = true
		}
	}
	return source, model.SuccessRetVal()
}

func buildVictimSpec(victim model.Victim, source victimSpecSource) (model.VictimSpec, model.RetVal) {
	spec := model.VictimSpec{
		Pods:            make([]model.PodSpec, 0, len(source.Template.Pods)),
		NetworkPolicies: source.NetworkPolicies,
		FrpEnabled:      config.Get().K8S.Frp.Enabled,
	}
	type containerKey struct {
		pod, container string
	}
	containerFlags := make(map[containerKey][]victimFlagSpec, len(source.Flags))
	for _, flag := range source.Flags {
		key := containerKey{flag.Binding.PodKey, flag.Binding.ContainerKey}
		containerFlags[key] = append(containerFlags[key], flag)
	}
	testMode := source.TestMode
	// 共享 Pod 的题目所有容器合并成一个 Pod,策略按整块 Pod 汇总。
	if source.Template.Mode == model.PodMode {
		containerCount := 0
		for _, podTemplate := range source.Template.Pods {
			containerCount += len(podTemplate.Containers)
		}
		mergedPod := model.PodSpec{
			Key:          "default",
			ServicePorts: make(model.Exposes, 0),
			Networks:     make(model.Networks, 0),
			Containers:   make([]model.VictimContainerSpec, 0, containerCount),
		}
		for _, podTemplate := range source.Template.Pods {
			for _, expose := range podTemplate.ServicePorts {
				if !slices.ContainsFunc(mergedPod.ServicePorts, func(p model.Expose) bool {
					return p.Port == expose.Port && strings.EqualFold(p.Protocol, expose.Protocol)
				}) {
					mergedPod.ServicePorts = append(mergedPod.ServicePorts, expose)
				}
			}
			for _, containerTemplate := range podTemplate.Containers {
				flags := containerFlags[containerKey{podTemplate.Key, containerTemplate.Key}]
				containerSpec, ret := buildVictimContainerSpec(containerTemplate, flags, testMode)
				if !ret.OK {
					return model.VictimSpec{}, ret
				}
				mergedPod.Containers = append(mergedPod.Containers, containerSpec)
			}
		}
		spec.Pods = append(spec.Pods, mergedPod)
		spec.SharedPod = true
		return spec, model.SuccessRetVal()
	}

	spec.NetworkPlan = model.VPC{
		Name:    fmt.Sprintf("vpc-%d-%d-%s", victim.ChallengeID, victim.UserID.V, utils.RandHexStr(6)),
		Subnets: make([]*model.Subnet, 0),
	}
	networkPlans := make(map[string]*model.Subnet)
	for _, podTemplate := range source.Template.Pods {
		podSpec := model.PodSpec{
			Key:          podTemplate.Key,
			ServicePorts: append(model.Exposes(nil), podTemplate.ServicePorts...),
			Networks:     append(model.Networks(nil), podTemplate.Networks...),
			Containers:   make([]model.VictimContainerSpec, 0, len(podTemplate.Containers)),
		}
		for _, containerTemplate := range podTemplate.Containers {
			flags := containerFlags[containerKey{podTemplate.Key, containerTemplate.Key}]
			containerSpec, ret := buildVictimContainerSpec(containerTemplate, flags, testMode)
			if !ret.OK {
				return model.VictimSpec{}, ret
			}
			podSpec.Containers = append(podSpec.Containers, containerSpec)
		}
		spec.Pods = append(spec.Pods, podSpec)

		for _, network := range podTemplate.Networks {
			subnet, ok := networkPlans[network.Definition.Name]
			if !ok {
				subnet = &model.Subnet{
					DefName:      network.Definition.Name,
					Name:         fmt.Sprintf("net-%d-%d-%s", victim.ChallengeID, victim.UserID.V, utils.RandHexStr(6)),
					CIDRBlock:    network.Definition.CIDR,
					Gateway:      network.Definition.Gateway,
					NetAttachDef: &model.NetAttachDef{Name: fmt.Sprintf("nad-%d-%d-%s", victim.ChallengeID, victim.UserID.V, utils.RandHexStr(6))},
				}
				networkPlans[network.Definition.Name] = subnet
				spec.NetworkPlan.Subnets = append(spec.NetworkPlan.Subnets, subnet)
			}
			// 虚拟机的地址配在 guest 内部,kube-ovn 的地址池不认识这个地址,
			// 不排除掉就可能被分给别的 Pod。
			if isKubeVirtTemplate(podTemplate) && network.Attachment.IP != "" {
				subnet.ExcludeIps = append(subnet.ExcludeIps, network.Attachment.IP)
			}
		}
	}

	return spec, model.SuccessRetVal()
}

// testFlagValue 测试环境里的 flag 取值。
// 测试实例没有队伍,flag 用占位值渲染。
func testFlagValue(value string) string {
	return fmt.Sprintf("flag{%s}", model.RenderFlagValue(value))
}

func buildVictimContainerSpec(template model.ChallengeContainerTemplate, flags []victimFlagSpec, testMode bool) (model.VictimContainerSpec, model.RetVal) {
	spec := model.VictimContainerSpec{
		Key:   template.Key,
		Name:  template.Name,
		Image: template.Image,
		Resources: model.ResourceSpec{
			CPUMillis:   int64(template.CPU * 1000),
			MemoryBytes: template.Memory,
		},
		WorkingDir:   template.WorkingDir,
		Command:      append([]string(nil), template.Command...),
		Environment:  make(map[string]string),
		KubeVirt:     template.KubeVirt,
		Bootloader:   template.Bootloader,
		SecureBoot:   template.SecureBoot,
		UserData:     template.UserData,
		VolumeMounts: append([]model.XVolume(nil), template.VolumeMounts...),
		Exposes:      append(model.Exposes(nil), template.Exposes...),
	}
	maps.Copy(spec.Environment, template.Environment)
	for _, flag := range flags {
		value := flag.Value
		if flag.HasTeam {
			value = flag.TeamValue
		} else if testMode {
			value = testFlagValue(flag.Value)
		}
		switch flag.Binding.Type.Site() {
		case model.FlagSiteEnvironment:
			spec.Environment[flag.Binding.Target] = value
		case model.FlagSiteVolumeFile:
			for i := range spec.VolumeMounts {
				volume := &spec.VolumeMounts[i]
				if volume.Path == flag.Binding.Target {
					volume.Content = strings.ReplaceAll(volume.Content, flag.Value, value)
				}
			}
		case model.FlagSiteCloudInitFile:
			for i := range spec.UserData.WriteFiles {
				file := &spec.UserData.WriteFiles[i]
				if file.Path == flag.Binding.Target {
					file.Content = strings.ReplaceAll(file.Content, flag.Value, value)
				}
			}
		case model.FlagSiteDeclared:
			// 申明 flag 已经在环境里,平台不注入。
		default:
			return model.VictimContainerSpec{}, model.FailRetVal(i18n.Model.ChallengeFlag.InvalidType, "ChallengeFlag", "type="+string(flag.Binding.Type), nil)
		}
	}
	return spec, model.SuccessRetVal()
}

func buildPodRecords(victim model.Victim) []model.Pod {
	pods := make([]model.Pod, 0, len(victim.Spec.Pods))
	for _, podSpec := range victim.Spec.Pods {
		name := strings.ToLower(podSpec.Key)
		name = name[:min(len(name), 15)]
		pods = append(pods, model.Pod{
			VictimID: victim.ID,
			Name:     fmt.Sprintf("pod-%d-%d-%s-%s", victim.ChallengeID, victim.UserID.V, name, utils.RandHexStr(6)),
			Spec:     podSpec,
		})
	}
	return pods
}

// VictimStart 描述一次靶机启动请求。
type VictimStart struct {
	UserID      uint
	TeamID      uint
	ContestID   uint
	ChallengeID uint
	// Duration 为 0 时取默认时长。
	Duration time.Duration
}

// DefaultVictimDuration 靶机的默认存活时长。
const DefaultVictimDuration = 2 * time.Hour

// StartVictim 启动靶机。
// TeamID 为 0 时是管理员对题目的测试模式。
func StartVictim(tx *gorm.DB, start VictimStart) model.RetVal {
	var victim model.Victim
	victimRepo := db.InitVictimRepo(tx)
	if _, ret := victimRepo.HasAliveVictim(start.TeamID, start.ChallengeID); ret.OK {
		log.Logger.Debugf("Start victim rejected: team_id=%d challenge_id=%d already has alive victim", start.TeamID, start.ChallengeID)
		return model.FailRetVal(i18n.Model.Victim.NotStartable, "Victim", fmt.Sprintf("team_id=%d,challenge_id=%d", start.TeamID, start.ChallengeID), nil)
	} else if ret.Msg != i18n.Model.NotFound {
		return ret
	}
	challenge, ret := db.InitChallengeRepo(tx).GetByID(start.ChallengeID, db.GetOptions{
		Preloads: map[string]db.GetOptions{"ChallengeFlags": {}},
	})
	if !ret.OK {
		return ret
	}
	baseVictim := model.Victim{
		ChallengeID: start.ChallengeID,
		ContestID:   sql.Null[uint]{V: start.ContestID, Valid: start.ContestID > 0},
		TeamID:      sql.Null[uint]{V: start.TeamID, Valid: start.TeamID > 0},
		UserID:      sql.Null[uint]{V: start.UserID, Valid: start.UserID > 0},
	}
	source, ret := buildVictimSpecSource(tx, baseVictim, challenge)
	if !ret.OK {
		return ret
	}
	duration := start.Duration
	if duration <= 0 {
		duration = DefaultVictimDuration
	}
	kind := model.VictimKindTarget
	var spec model.VictimSpec
	if challenge.RangeConfig != nil {
		kind = model.VictimKindRange
		spec, ret = buildRangeSpec(challenge, baseVictim, source)
	} else {
		spec, ret = buildVictimSpec(baseVictim, source)
	}
	if !ret.OK {
		return ret
	}
	ret = db.WithTransactionDB(tx, func(tx2 *db.Tx) model.RetVal {
		victimRepo := db.InitVictimRepo(tx2)
		podRepo := db.InitPodRepo(tx2)
		created, createRet := victimRepo.Create(model.Victim{
			UserID:      sql.Null[uint]{V: start.UserID, Valid: start.UserID > 0},
			TeamID:      sql.Null[uint]{V: start.TeamID, Valid: start.TeamID > 0},
			ContestID:   sql.Null[uint]{V: start.ContestID, Valid: start.ContestID > 0},
			ChallengeID: start.ChallengeID,
			Kind:        kind,
			Start:       time.Now(),
			Duration:    duration,
			Spec:        spec,
			Status:      model.WaitingVictimStatus,
		})
		if !createRet.OK {
			return createRet
		}
		victim = created
		pods, createRet := podRepo.CreateBatch(buildPodRecords(victim))
		if !createRet.OK {
			return createRet
		}
		victim.Pods = append(victim.Pods, pods...)
		return model.SuccessRetVal()
	})
	if !ret.OK {
		return ret
	}
	// The task reports the progress of the run in this log.
	if _, err := redis.StartRunLog(tx.Statement.Context, victim.RunLogTarget(), model.RunOperationStart, model.RunSourceManual); err != nil {
		log.Logger.Warningf("Failed to start the victim start log: victim_id=%d error=%v", victim.ID, err)
	}
	_, err := task.EnqueueStartVictimTask(victim)
	if err != nil {
		log.Logger.Warningf("Failed to enqueue start victim task: victim_id=%d user_id=%d team_id=%d challenge_id=%d error=%v", victim.ID, start.UserID, start.TeamID, start.ChallengeID, err)
		if cleanupRet := db.InitVictimRepo(tx).Delete(victim.ID); !cleanupRet.OK {
			log.Logger.Warningf("Failed to cleanup victim after enqueue failure: victim_id=%d reason=%v", victim.ID, cleanupRet)
		}
		return model.FailRetVal(i18n.Task.EnqueueError, "Victim", fmt.Sprintf("victim_id=%d", victim.ID), err)
	}
	log.Logger.Infof(
		"Start victim queued: victim_id=%d user_id=%d team_id=%d challenge_id=%d contest_id=%d duration=%s pods=%d kind=%s",
		victim.ID, start.UserID, start.TeamID, start.ChallengeID, start.ContestID, duration, len(victim.Pods), kind,
	)
	return model.SuccessRetVal()
}

// GetVictimStatus 返回队伍在指定题目上的靶机状态。
func GetVictimStatus(tx *gorm.DB, teamID, challengeID uint, challenge model.Challenge) view.VictimStatusView {
	data := view.VictimStatusView{
		Targets:   make([]string, 0),
		Duration:  0,
		Remaining: 0,
		Status:    "Down",
	}
	if challenge.Type != model.PodsChallengeType {
		data.Status = "not_docker"
		return data
	}
	victim, ret := db.InitVictimRepo(tx).HasAliveVictim(teamID, challengeID)
	if !ret.OK {
		return data
	}
	data.Targets = victim.RemoteAddr()
	data.Duration = victim.Duration.Seconds()
	data.Status = victim.Status
	data.Remaining = victim.Remaining().Seconds()
	return data
}

// ExtendVictimDuration 延长队伍在题目上的靶机时长。
func ExtendVictimDuration(tx *gorm.DB, team model.Team, challengeID uint) (model.Victim, model.RetVal) {
	repo := db.InitVictimRepo(tx)
	victim, ret := repo.HasAliveVictim(team.ID, challengeID)
	if !ret.OK {
		return model.Victim{}, ret
	}
	if victim.Status != model.RunningVictimStatus {
		return model.Victim{}, model.FailRetVal(i18n.Model.Victim.NotExtendable, "Victim", fmt.Sprintf("victim_id=%d,status=%s", victim.ID, victim.Status), nil)
	}
	if !victim.Start.Add(victim.Duration).Before(time.Now().Add(20 * time.Minute)) {
		return model.Victim{}, model.FailRetVal(i18n.Model.Victim.HasMuchTime, "Victim", fmt.Sprintf("victim_id=%d,duration=%s", victim.ID, victim.Duration), nil)
	}
	duration := victim.Duration + time.Hour
	if ret = repo.Update(victim.ID, db.UpdateVictimOptions{
		Duration: &duration,
	}); !ret.OK {
		return model.Victim{}, ret
	}
	victim.Duration = duration
	log.Logger.Infof("Victim duration extended: victim_id=%d team_id=%d challenge_id=%d duration=%s", victim.ID, victim.TeamID.V, victim.ChallengeID, duration)
	return victim, model.SuccessRetVal()
}

func StopVictim(tx *gorm.DB, victim model.Victim) model.RetVal {
	if victim.Status != model.RunningVictimStatus {
		return model.FailRetVal(i18n.Model.Victim.NotStoppable, "Victim", fmt.Sprintf("victim_id=%d,status=%s", victim.ID, victim.Status), nil)
	}
	return ForceStopVictim(tx, victim)
}

// StopAliveVictim 停止队伍在题目上的靶机。
func StopAliveVictim(tx *gorm.DB, team model.Team, challengeID uint) model.RetVal {
	victim, ret := db.InitVictimRepo(tx).HasAliveVictim(team.ID, challengeID)
	if !ret.OK {
		return ret
	}
	return StopVictim(tx, victim)
}

func ForceStopVictim(tx *gorm.DB, victim model.Victim) model.RetVal {
	if victim.Status == model.TerminatingVictimStatus {
		log.Logger.Debugf("Stop victim skipped: victim_id=%d already terminating", victim.ID)
		return model.SuccessRetVal()
	}
	repo := db.InitVictimRepo(tx)
	originalStatus := victim.Status
	if ret := repo.UpdateIfStatus(victim.ID, originalStatus, db.UpdateVictimOptions{Status: new(model.TerminatingVictimStatus)}); !ret.OK {
		return ret
	}
	victim.Status = model.TerminatingVictimStatus
	// The task reports the progress of the run in this log.
	if _, logErr := redis.StartRunLog(tx.Statement.Context, victim.RunLogTarget(), model.RunOperationStop, model.RunSourceManual); logErr != nil {
		log.Logger.Warningf("Failed to start the victim stop log: victim_id=%d error=%v", victim.ID, logErr)
	}
	err := task.EnqueueStopVictimTask(victim)
	if err != nil {
		log.Logger.Warningf(
			"Failed to enqueue stop victim task: victim_id=%d user_id=%d team_id=%d challenge_id=%d error=%v",
			victim.ID, victim.UserID.V, victim.TeamID.V, victim.ChallengeID, err,
		)
		_ = repo.UpdateIfStatus(victim.ID, model.TerminatingVictimStatus, db.UpdateVictimOptions{Status: new(originalStatus)})
		return model.FailRetVal(i18n.Common.UnknownError, "Victim", fmt.Sprintf("victim_id=%d", victim.ID), err)
	}
	log.Logger.Infof("Stop victim queued: victim_id=%d user_id=%d team_id=%d challenge_id=%d", victim.ID, victim.UserID.V, victim.TeamID.V, victim.ChallengeID)
	return model.SuccessRetVal()
}

func CountTeamVictims(tx *gorm.DB, team model.Team) (int64, model.RetVal) {
	return db.InitVictimRepo(tx).Count(db.CountOptions{Conditions: map[string]any{
		"team_id": team.ID,
	}})
}

func GetVictims(tx *gorm.DB, contest model.Contest, form dto.GetVictimsForm) ([]model.Victim, int64, int64, model.RetVal) {
	var challengeID uint
	if form.ChallengeID != "" {
		challenge, ret := db.InitChallengeRepo(tx).GetByRandID(form.ChallengeID)
		if !ret.OK {
			return nil, 0, 0, ret
		}
		if challenge.Type != model.PodsChallengeType {
			return nil, 0, 0, model.FailRetVal(i18n.Model.Challenge.InvalidType, "Challenge", "type="+string(challenge.Type), nil)
		}
		challengeID = challenge.ID
	}
	options := db.GetOptions{
		Conditions: make(map[string]any),
		Preloads: map[string]db.GetOptions{
			"Pods":      {},
			"User":      {},
			"Team":      {},
			"Challenge": {},
		},
		Sort:    []string{"id DESC"},
		Deleted: form.Deleted,
	}
	if contest.ID != 0 {
		options.Conditions["contest_id"] = contest.ID
	}
	if challengeID != 0 {
		options.Conditions["challenge_id"] = challengeID
	}
	if form.TeamID != 0 {
		options.Conditions["team_id"] = form.TeamID
	}
	if form.UserID != 0 {
		options.Conditions["user_id"] = form.UserID
	}
	victims, count, ret := db.InitVictimRepo(tx).List(form.Limit, form.Offset, options)
	if !ret.OK {
		return nil, 0, 0, ret
	}
	options.Conditions["status"] = model.RunningVictimStatus
	running, ret := db.InitVictimRepo(tx).Count(db.CountOptions{Conditions: options.Conditions, Deleted: form.Deleted})
	if !ret.OK {
		return nil, 0, 0, ret
	}
	return victims, running, count, ret
}

func ListVictimHistories(tx *gorm.DB, team model.Team, form dto.ListModelsForm) ([]model.Victim, int64, model.RetVal) {
	return db.InitVictimRepo(tx).List(form.Limit, form.Offset, db.GetOptions{
		Conditions: map[string]any{"team_id": team.ID},
		Preloads:   map[string]db.GetOptions{"Challenge": {}},
		Deleted:    true,
		Sort:       []string{"id DESC"},
	})
}

func StartVictims(tx *gorm.DB, contest model.Contest, form dto.StartVictimsForm) model.RetVal {
	if len(form.Challenges) == 0 {
		return model.SuccessRetVal()
	}
	if form.TeamRatio <= 0 || form.TeamRatio > 1 {
		return model.FailRetVal(i18n.Response.BadRequest, "Victim", fmt.Sprintf("team_ratio=%v", form.TeamRatio), nil)
	}
	challenges, _, ret := db.InitChallengeRepo(tx).List(-1, -1, db.GetOptions{
		Conditions: map[string]any{
			"contest_id": contest.ID,
			"rand_id":    form.Challenges,
			"type":       model.PodsChallengeType,
		},
		Preloads: map[string]db.GetOptions{"ChallengeFlags": {}},
	})
	if !ret.OK {
		return ret
	}
	teams, _, ret := db.InitTeamRepo(tx).List(-1, -1, db.GetOptions{
		Conditions: map[string]any{"contest_id": contest.ID},
	})
	if !ret.OK {
		return ret
	}
	if len(teams) == 0 {
		return model.SuccessRetVal()
	}
	teamCount := int(float64(len(teams)) * form.TeamRatio)
	if teamCount <= 0 {
		teamCount = 1
	}
	if ret = shuffleTeams(teams); !ret.OK {
		return ret
	}
	teams = teams[:teamCount]
	byRandID := make(map[string][]model.Challenge, len(challenges))
	for _, challenge := range challenges {
		byRandID[challenge.RandID] = append(byRandID[challenge.RandID], challenge)
	}
	duration := time.Duration(form.Duration) * time.Second
	batch := model.NewBatch(len(form.Challenges) * len(teams))
	for _, randID := range form.Challenges {
		challengeL := byRandID[randID]
		for _, team := range teams {
			if tx.Statement.Context.Err() != nil {
				return batch.Result(tx.Statement.Context)
			}
			if len(challengeL) == 0 {
				batch.Fail(fmt.Sprintf("team:%d/challenge:%s", team.ID, randID), "lookup", model.FailRetVal(i18n.Model.Challenge.NotFound, "Challenge", fmt.Sprintf("rand_id=%s", randID), nil))
				continue
			}
			for _, challenge := range challengeL {
				id := fmt.Sprintf("team:%d/challenge:%s/instance:%d", team.ID, randID, challenge.ID)
				solved, checkRet := CheckIfSolved(tx, team, challenge.ChallengeFlags)
				if !checkRet.OK {
					batch.Fail(id, "read_solved", checkRet)
					return batch.Result(tx.Statement.Context)
				}
				if solved {
					batch.Skip(id, "already_solved")
					continue
				}
				generated, checkRet := CheckIfGenerated(tx, team, challenge.ChallengeFlags)
				if !checkRet.OK {
					batch.Fail(id, "read_flags", checkRet)
					return batch.Result(tx.Statement.Context)
				}
				if !generated {
					if _, ret = CreateTeamFlag(tx, team, contest, challenge); !ret.OK {
						batch.Fail(id, "create_flags", ret)
						if model.BatchDependencyFailed(ret) {
							return batch.Result(tx.Statement.Context)
						}
						continue
					}
				}
				if ret = StartVictim(tx, VictimStart{
					UserID:      team.CaptainID,
					TeamID:      team.ID,
					ContestID:   contest.ID,
					ChallengeID: challenge.ID,
					Duration:    duration,
				}); ret.OK {
					batch.Success(id, "queued")
				} else if ret.Msg == i18n.Model.Victim.NotStartable {
					batch.Skip(id, "already_active")
				} else {
					batch.Fail(id, "start", ret)
					if model.BatchDependencyFailed(ret) {
						return batch.Result(tx.Statement.Context)
					}
				}
			}
		}
	}
	return batch.Result(tx.Statement.Context)
}

func StopVictims(tx *gorm.DB, contestID uint, form dto.StopVictimsForm) model.RetVal {
	return stopWorkloads(tx, "Victim", form.Victims, contestID,
		func(options db.GetOptions) ([]model.Victim, int64, model.RetVal) {
			return db.InitVictimRepo(tx).List(-1, -1, options)
		},
		func(victim model.Victim) string { return victim.Status },
		func(victim model.Victim) model.RetVal { return StopVictim(tx, victim) },
	)
}
