package service

import (
	"database/sql"
	"errors"
	"fmt"
	"net"
	"net/netip"
	"regexp"
	"slices"
	"strings"

	"github.com/compose-spec/compose-go/v2/types"
	"gorm.io/gorm"

	"CBCTF/internal/db"
	"CBCTF/internal/dto"
	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
	"CBCTF/internal/utils"
)

var (
	composePortNameRegex = regexp.MustCompile(`^[A-Za-z0-9_-]+$`)
	composeEnvKeyRegex   = regexp.MustCompile(`^[A-Za-z_][A-Za-z0-9_]*$`)
)

func invalidComposeYamlRetVal(err string) model.RetVal {
	return model.FailRetVal(i18n.Model.Docker.InvalidComposeYaml, "DockerCompose", "", errors.New(err))
}

// challengeMode 读取 compose 顶层声明的题目形态。
func challengeMode(project *types.Project) (model.ChallengeMode, model.RetVal) {
	value, ok := project.Extensions[model.XModeExtension].(string)
	if !ok || strings.TrimSpace(value) == "" {
		return "", invalidComposeYamlRetVal("x-mode is required")
	}
	mode := model.ChallengeMode(strings.TrimSpace(value))
	switch mode {
	case model.PodMode, model.VPCMode:
		return mode, model.SuccessRetVal()
	}
	return "", invalidComposeYamlRetVal(fmt.Sprintf("x-mode %s should be pod or vpc", value))
}

// validateChallengeCompose 校验 compose 项目的网段与 service 声明。
func validateChallengeCompose(project *types.Project) model.RetVal {
	if len(project.Services) == 0 {
		return invalidComposeYamlRetVal("At least one service is required")
	}
	mode, ret := challengeMode(project)
	if !ret.OK {
		return ret
	}
	networks, ret := validateComposeNetworks(project, mode)
	if !ret.OK {
		return ret
	}
	state := newComposeServiceState()
	for _, service := range project.Services {
		if ret := validateComposeService(service, mode, networks, state); !ret.OK {
			return ret
		}
	}
	// 容器题与靶场题都要有对外端口,选手才进得去;虚拟机节点不发布端口。
	if state.openPortCount == 0 && (state.containerServiceCount > 0 || rangeChallenge(project)) {
		return invalidComposeYamlRetVal("Container challenges must expose at least one port")
	}
	return model.SuccessRetVal()
}

func buildChallengeTemplate(dockerCompose string) (model.ChallengeTemplate, []model.ChallengeFlag, *model.RangeConfig, model.RetVal) {
	prefix := utils.RandHexStr(10)
	raw, err := utils.ParseComposeYaml(dockerCompose)
	if err != nil {
		log.Logger.Warningf("Failed to parse DockerCompose: %v", err)
		return model.ChallengeTemplate{}, nil, nil, model.FailRetVal(i18n.Common.UnknownError, "ChallengeTemplate", "", err)
	}
	project, err := utils.LoadComposeProject(raw, prefix, map[string]any{
		model.XVolumesExtension:   []model.XVolume{},
		model.XKubeVirtExtension:  false,
		model.XBootExtension:      model.XBoot{},
		model.XCloudInitExtension: model.XCloudInit{},
		model.XPeersExtension:     []string{},
		model.XFlagExtension:      []model.XFlag{},
		model.XModeExtension:      "",
	})
	if err != nil {
		log.Logger.Warningf("Failed to load DockerCompose: %v", err)
		return model.ChallengeTemplate{}, nil, nil, model.FailRetVal(i18n.Common.UnknownError, "ChallengeTemplate", "", err)
	}
	mode, ret := challengeMode(project)
	if !ret.OK {
		return model.ChallengeTemplate{}, nil, nil, ret
	}
	if ret := validateChallengeCompose(project); !ret.OK {
		return model.ChallengeTemplate{}, nil, nil, ret
	}
	rangeConfig, ret := parseRangeTopology(project)
	if !ret.OK {
		return model.ChallengeTemplate{}, nil, nil, ret
	}
	networkDefinitions, ret := parseChallengeNetworks(project.Networks, prefix+"_")
	if !ret.OK {
		return model.ChallengeTemplate{}, nil, nil, ret
	}

	template := model.ChallengeTemplate{
		Mode: mode,
		Pods: make([]model.ChallengePodTemplate, 0, len(project.Services)),
	}
	flagOptions := make([]model.ChallengeFlag, 0)
	for _, app := range project.Services {
		name := app.Name
		if app.ContainerName != "" {
			name = app.ContainerName
		}
		if app.Image == "" {
			return model.ChallengeTemplate{}, nil, nil, model.FailRetVal(i18n.Model.Challenge.EmptyImage, "Challenge", "service="+name, nil)
		}
		containerKey := strings.ToLower(name)
		podKey := containerKey
		environment := make(map[string]string)
		for k, v := range app.Environment {
			if !strings.HasPrefix(k, model.EnvFlagPrefix) {
				environment[k] = *v
			}
		}
		ports := make(model.Exposes, 0)
		seenPorts := make([]string, 0)
		for _, port := range app.Ports {
			target := fmt.Sprintf("%d/%s", port.Target, port.Protocol)
			if !slices.Contains(seenPorts, target) {
				ports = append(ports, model.Expose{
					Port:      int32(port.Target),
					Protocol:  port.Protocol,
					Published: port.Published,
				})
				seenPorts = append(seenPorts, target)
			}
		}
		networks, ret := buildChallengeNetworks(app.Networks, networkDefinitions, mode == model.PodMode)
		if !ret.OK {
			return model.ChallengeTemplate{}, nil, nil, ret
		}
		containerTemplate := model.ChallengeContainerTemplate{
			Key:         containerKey,
			Name:        name,
			Image:       app.Image,
			CPU:         app.CPUS,
			Memory:      int64(app.MemLimit),
			WorkingDir:  app.WorkingDir,
			Command:     app.Command,
			Environment: environment,
			Exposes:     append(model.Exposes(nil), ports...),
		}
		if boot, ok := app.Extensions[model.XBootExtension].(model.XBoot); ok {
			containerTemplate.Bootloader = boot.Bootloader
			containerTemplate.SecureBoot = boot.SecureBoot
		}
		if kubeVirt, ok := app.Extensions[model.XKubeVirtExtension].(bool); ok {
			containerTemplate.KubeVirt = kubeVirt
		}
		if cloudInit, ok := app.Extensions[model.XCloudInitExtension].(model.XCloudInit); ok {
			containerTemplate.UserData = cloudInit.CloudConfig()
			// cloud-init 只在虚拟机里执行,普通容器拿不到里面的文件,里面的 flag 不成立。
			if containerTemplate.KubeVirt {
				for _, writeFile := range cloudInit.WriteFiles {
					for _, value := range extractFlagTemplates(writeFile.Content) {
						flagOptions = append(flagOptions, model.NewChallengeFlag(0, value, model.FlagBinding{
							PodKey:       podKey,
							ContainerKey: containerKey,
							Type:         model.CloudInitFileFlagBindingType,
							Target:       writeFile.Path,
						}))
					}
				}
			}
		}
		if volumes, ok := app.Extensions[model.XVolumesExtension].([]model.XVolume); ok {
			for _, volume := range volumes {
				if volume.Path == "" {
					continue
				}
				containerTemplate.VolumeMounts = append(containerTemplate.VolumeMounts, volume)
				// 虚拟机没有卷挂载,里面的 flag 不成立。
				if containerTemplate.KubeVirt {
					continue
				}
				for _, value := range extractFlagTemplates(volume.Content) {
					flagOptions = append(flagOptions, model.NewChallengeFlag(0, value, model.FlagBinding{
						PodKey:       podKey,
						ContainerKey: containerKey,
						Type:         model.FileFlagBindingType,
						Target:       volume.Path,
					}))
				}
			}
		}
		// 环境里已经存在的 flag,平台不注入,只按申明值判定答案。
		if declared, ok := app.Extensions[model.XFlagExtension].([]model.XFlag); ok {
			for _, item := range declared {
				if item.Name == "" || item.Value == "" {
					continue
				}
				flagOptions = append(flagOptions, model.NewChallengeFlag(0, model.DeclaredFlagValue(item.Value), model.FlagBinding{
					PodKey:       podKey,
					ContainerKey: containerKey,
					Type:         model.DeclaredFlagBindingType,
					Target:       item.Name,
				}))
			}
		}
		template.Pods = append(template.Pods, model.ChallengePodTemplate{
			Key:          podKey,
			Name:         name,
			ServicePorts: append(model.Exposes(nil), ports...),
			Networks:     networks,
			Containers:   []model.ChallengeContainerTemplate{containerTemplate},
		})
		// 虚拟机没有环境变量,里面的 flag 不成立。
		if !containerTemplate.KubeVirt {
			for k, v := range app.Environment {
				if strings.HasPrefix(k, model.EnvFlagPrefix) {
					flagOptions = append(flagOptions, model.NewChallengeFlag(0, *v, model.FlagBinding{
						PodKey:       podKey,
						ContainerKey: containerKey,
						Type:         model.EnvFlagBindingType,
						Target:       k,
					}))
				}
			}
		}
	}
	return template, flagOptions, rangeConfig, model.SuccessRetVal()
}

// prefixBroadcast 返回网段的广播地址。
func prefixBroadcast(prefix netip.Prefix) netip.Addr {
	mask := net.CIDRMask(prefix.Bits(), 32)
	addr := prefix.Masked().Addr().As4()
	for i := range addr {
		addr[i] |= ^mask[i]
	}
	return netip.AddrFrom4(addr)
}

func parseChallengeNetworks(networks types.Networks, prefix string) (map[string]model.NetworkDefinition, model.RetVal) {
	definitions := make(map[string]model.NetworkDefinition, len(networks))
	for _, network := range networks {
		name := strings.TrimPrefix(network.Name, prefix)
		if name == "default" {
			continue
		}
		if len(network.Ipam.Config) == 0 {
			return nil, invalidComposeYamlRetVal("Empty IPAM")
		}
		ipam := network.Ipam.Config[0]
		subnet, err := netip.ParsePrefix(ipam.Subnet)
		if err != nil {
			return nil, invalidComposeYamlRetVal(err.Error())
		}
		gateway, err := netip.ParseAddr(ipam.Gateway)
		if err != nil || !subnet.Contains(gateway) {
			return nil, invalidComposeYamlRetVal("Invalid gateway")
		}
		definitions[name] = model.NetworkDefinition{
			Name:    name,
			CIDR:    ipam.Subnet,
			Gateway: ipam.Gateway,
		}
	}
	return definitions, model.SuccessRetVal()
}

func buildChallengeNetworks(attachments map[string]*types.ServiceNetworkConfig, definitions map[string]model.NetworkDefinition, sharedPod bool) (model.Networks, model.RetVal) {
	networks := make(model.Networks, 0, len(attachments))
	for name, attachment := range attachments {
		if name == "default" {
			continue
		}
		if attachment == nil {
			return nil, invalidComposeYamlRetVal("Empty network name")
		}
		ip, err := netip.ParseAddr(attachment.Ipv4Address)
		if err != nil {
			return nil, invalidComposeYamlRetVal("Invalid ip")
		}
		definition, ok := definitions[name]
		if !ok {
			log.Logger.Warningf("Network %s not found in networks", name)
			return nil, invalidComposeYamlRetVal("Invalid network")
		}
		subnet, err := netip.ParsePrefix(definition.CIDR)
		if err != nil {
			return nil, invalidComposeYamlRetVal(err.Error())
		}
		if !subnet.Contains(ip) {
			return nil, invalidComposeYamlRetVal("Invalid subnet")
		}
		networks = append(networks, model.Network{
			Definition: definition,
			Attachment: model.NetworkAttachment{
				Name: name,
				IP:   attachment.Ipv4Address,
				MAC:  attachment.MacAddress,
			},
		})
	}
	if len(definitions) > 0 && len(networks) == 0 && !sharedPod {
		return nil, invalidComposeYamlRetVal("Invalid networks")
	}
	return networks, model.SuccessRetVal()
}

func extractFlagTemplates(content string) []string {
	seen := make(map[string]struct{})
	templates := make([]string, 0)
	for _, re := range []*regexp.Regexp{model.StaticFlagTmpl, model.DynamicFlagTmpl, model.UUIDFlagTmpl} {
		for _, value := range re.FindAllString(content, -1) {
			if _, ok := seen[value]; ok {
				continue
			}
			seen[value] = struct{}{}
			templates = append(templates, value)
		}
	}
	return templates
}

func CreateChallenge(tx *gorm.DB, form dto.CreateChallengeForm) (model.Challenge, model.RetVal) {
	var result model.Challenge
	ret := db.WithTransactionDB(tx, func(tx *gorm.DB) model.RetVal {
		challengeRepo, challengeFlagRepo := db.InitChallengeRepo(tx), db.InitChallengeFlagRepo(tx)
		hidden := form.ContestID != 0
		if form.Hidden != nil {
			hidden = *form.Hidden
		}
		var attempt int64
		if form.Attempt != nil {
			attempt = *form.Attempt
		}
		options := model.Challenge{
			RandID:          utils.UUID(),
			ContestID:       sql.Null[uint]{V: form.ContestID, Valid: form.ContestID > 0},
			Name:            form.Name,
			Description:     form.Description,
			Type:            form.Type,
			Category:        form.Category,
			GeneratorImage:  form.GeneratorImage,
			NetworkPolicies: form.NetworkPolicies,
			Hidden:          hidden,
			Attempt:         attempt,
			Hints:           form.Hints,
			Tags:            form.Tags,
		}
		var podFlagOptions []model.ChallengeFlag
		if form.Type == model.PodsChallengeType {
			template, flags, rangeConfig, ret := buildChallengeTemplate(form.DockerCompose)
			if !ret.OK {
				return ret
			}
			options.Template = template
			options.RangeConfig = rangeConfig
			podFlagOptions = flags
		}
		challenge, ret := challengeRepo.Create(options)
		if !ret.OK {
			return ret
		}
		switch form.Type {
		case model.StaticChallengeType, model.DynamicChallengeType:
			for _, flag := range form.Flags {
				if _, ret = challengeFlagRepo.Create(newChallengeFlag(challenge.ID, flag)); !ret.OK {
					return ret
				}
			}
		case model.PodsChallengeType:
			for _, flag := range podFlagOptions {
				if _, ret = challengeFlagRepo.Create(model.NewChallengeFlag(challenge.ID, flag.Value, flag.Binding)); !ret.OK {
					return ret
				}
			}
		default:
			return model.FailRetVal(i18n.Model.Challenge.InvalidType, "Challenge", fmt.Sprintf("challenge_id=%d,type=%s", challenge.ID, form.Type), nil)
		}
		warmChallengeImages(challenge)
		result, ret = challengeRepo.GetByID(challenge.ID, db.GetOptions{
			Preloads: map[string]db.GetOptions{"ChallengeFlags": {}},
		})
		return ret
	})
	return result, ret
}

// newChallengeFlag 返回带默认计分参数的 flag。
func newChallengeFlag(challengeID uint, value string) model.ChallengeFlag {
	return model.NewChallengeFlag(challengeID, value, model.FlagBinding{})
}

func UpdateChallenge(tx *gorm.DB, challenge model.Challenge, form dto.UpdateChallengeForm) model.RetVal {
	challenge, ret := GetChallengeWithFlags(tx, challenge)
	if !ret.OK {
		return ret
	}
	contest := model.Contest{}
	if challenge.ContestID.Valid {
		contest, ret = db.InitContestRepo(tx).GetByID(challenge.ContestID.V)
		if !ret.OK {
			return ret
		}
	}
	return db.WithTransactionDB(tx, func(tx *gorm.DB) (result model.RetVal) {
		defer func() {
			if result.OK {
				if updated, ret := db.InitChallengeRepo(tx).GetByID(challenge.ID); ret.OK {
					warmChallengeImages(updated)
				}
			}
		}()
		switch challenge.Type {
		case model.StaticChallengeType, model.DynamicChallengeType:
			if ret := syncChallengeFlags(tx, contest, challenge, form.Flags); !ret.OK {
				return ret
			}
			return db.InitChallengeRepo(tx).Update(challenge.ID, db.UpdateChallengeOptions{
				Name:           form.Name,
				Description:    form.Description,
				Category:       form.Category,
				GeneratorImage: form.GeneratorImage,
				Hidden:         form.Hidden,
				Attempt:        form.Attempt,
				Hints:          form.Hints,
				Tags:           form.Tags,
			})
		case model.PodsChallengeType:
			if form.DockerCompose != nil {
				template, flags, rangeConfig, ret := buildChallengeTemplate(*form.DockerCompose)
				if !ret.OK {
					return ret
				}
				if ret = db.InitChallengeRepo(tx).Update(challenge.ID, db.UpdateChallengeOptions{
					Name:            form.Name,
					Description:     form.Description,
					Category:        form.Category,
					NetworkPolicies: form.NetworkPolicies,
					Template:        &template,
					RangeConfig:     &rangeConfig,
					Hidden:          form.Hidden,
					Attempt:         form.Attempt,
					Hints:           form.Hints,
					Tags:            form.Tags,
				}); !ret.OK {
					return ret
				}
				return ReconcileChallengeFlags(tx, challenge, flags)
			}
			return db.InitChallengeRepo(tx).Update(challenge.ID, db.UpdateChallengeOptions{
				Name:            form.Name,
				Description:     form.Description,
				Category:        form.Category,
				NetworkPolicies: form.NetworkPolicies,
				Hidden:          form.Hidden,
				Attempt:         form.Attempt,
				Hints:           form.Hints,
				Tags:            form.Tags,
			})
		default:
			return model.FailRetVal(i18n.Model.Challenge.InvalidType, "Challenge", fmt.Sprintf("challenge_id=%d,type=%s", challenge.ID, challenge.Type), nil)
		}
	})
}

// syncChallengeFlags 让题目的 flag 集合与提交结果保持一致。
// 值变化时保留 flag id 并推进代次，未解出队伍的答案按新模板重新渲染。
func syncChallengeFlags(tx *gorm.DB, contest model.Contest, challenge model.Challenge, flags []struct {
	ID    uint   `form:"id" json:"id"`
	Value string `form:"value" json:"value"`
}) model.RetVal {
	repo := db.InitChallengeFlagRepo(tx)
	existing := make(map[uint]model.ChallengeFlag, len(challenge.ChallengeFlags))
	for _, flag := range challenge.ChallengeFlags {
		existing[flag.ID] = flag
	}
	kept := make(map[uint]struct{}, len(flags))
	for _, flag := range flags {
		old, ok := existing[flag.ID]
		if !ok {
			if _, ret := repo.Create(newChallengeFlag(challenge.ID, flag.Value)); !ret.OK {
				return ret
			}
			continue
		}
		kept[flag.ID] = struct{}{}
		if old.Value == flag.Value {
			continue
		}
		generation := old.Generation + 1
		value := flag.Value
		if ret := repo.Update(old.ID, db.UpdateChallengeFlagOptions{
			Value:      &value,
			Generation: &generation,
		}); !ret.OK {
			return ret
		}
		if contest.ID == 0 {
			continue
		}
		if ret := RerenderTeamFlagValues(tx, contest, old, value); !ret.OK {
			return ret
		}
	}
	removed := make([]uint, 0)
	for id := range existing {
		if _, ok := kept[id]; !ok {
			removed = append(removed, id)
		}
	}
	return repo.Delete(removed...)
}
