package service

import (
	"errors"
	"slices"
	"strings"
	"sync"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"
	"k8s.io/apimachinery/pkg/util/validation"

	"CBCTF/internal/config"
	"CBCTF/internal/db"
	"CBCTF/internal/dto"
	"CBCTF/internal/i18n"
	"CBCTF/internal/model"
	"CBCTF/internal/redis"
	"CBCTF/internal/resp"
	"CBCTF/internal/version"
)

func GetHomePageData(tx *gorm.DB) gin.H {
	data := gin.H{}
	if branding, ret := GetDefaultBranding(tx); ret.OK {
		data["branding"] = resp.GetBrandingResp(branding)
	}
	upcoming := make([]gin.H, 0, 3)
	stats := make([]gin.H, 0, 4)
	repo := db.InitContestRepo(tx)
	contests, count, ret := repo.List(-1, -1, db.GetOptions{Sort: []string{"start ASC"}})
	if ret.OK {
		contestIDs := make([]uint, 0, len(contests))
		for _, contest := range contests {
			contestIDs = append(contestIDs, contest.ID)
		}
		userCountMap, userRet := repo.CountUsersMap(contestIDs...)
		teamCountMap, teamRet := repo.CountTeamsMap(contestIDs...)
		limit := min(len(contests), 3)
		for i := range limit {
			contest := contests[i]
			var users, teams any
			if userRet.OK {
				users = userCountMap[contest.ID]
			}
			if teamRet.OK {
				teams = teamCountMap[contest.ID]
			}
			upcoming = append(upcoming, gin.H{
				"name":     contest.Name,
				"start":    contest.Start,
				"duration": int64(contest.Duration.Seconds()),
				"users":    users,
				"teams":    teams,
				"picture":  contest.Picture,
			})
		}
		stats = append(stats, gin.H{"label": "CTF Events", "value": count})
	}
	appendCount := func(label string, count int64, ret model.RetVal) {
		var value any
		if ret.OK {
			value = count
		}
		stats = append(stats, gin.H{"label": label, "value": value})
	}
	count, ret = db.InitUserRepo(tx).Count()
	appendCount("Activate CTFers", count, ret)
	count, ret = db.InitChallengeRepo(tx).Count()
	appendCount("Challenges", count, ret)
	count, ret = db.InitSubmissionRepo(tx).Count()
	appendCount("Submissions", count, ret)
	users, _, _ := GetUserRanking(tx, 5, 0, false)
	leaderboard := make([]gin.H, 0, len(users))
	for _, user := range users {
		leaderboard = append(leaderboard, gin.H{
			"name":   user.Name,
			"score":  user.Score,
			"solved": user.Solved,
		})
	}
	data["upcoming"] = upcoming
	data["stats"] = stats
	data["leaderboard"] = leaderboard
	return data
}

func GetSystemStatus(tx *gorm.DB) map[string]any {
	ret := make(map[string]any)
	unavailable := make([]string, 0)
	metrics, skipped, metricRet := redis.GetMetrics(tx.Statement.Context)
	ret["metrics"], ret["metrics_skipped"] = metrics, skipped
	if !metricRet.OK {
		unavailable = append(unavailable, "metrics")
	}
	setCount := func(name string, value int64, result model.RetVal) {
		if result.OK {
			ret[name] = value
		} else {
			ret[name] = nil
			unavailable = append(unavailable, name)
		}
	}
	count, result := db.InitUserRepo(tx).Count()
	setCount("users", count, result)
	count, result = db.InitContestRepo(tx).Count()
	setCount("contests", count, result)
	count, result = db.InitRequestRepo(tx).CountIP()
	setCount("ip", count, result)
	count, result = db.InitChallengeRepo(tx).Count()
	setCount("challenges", count, result)
	count, result = db.InitSubmissionRepo(tx).Count(db.CountOptions{Deleted: true})
	setCount("submissions", count, result)
	count, result = db.InitVictimRepo(tx).Count(db.CountOptions{Deleted: true})
	setCount("victims", count, result)
	count, result = db.InitRequestRepo(tx).Count(db.CountOptions{Deleted: true})
	setCount("requests", count, result)

	cache, err := redis.Count(tx.Statement.Context)
	if err == nil {
		ret["cache"] = cache
	} else {
		ret["cache"] = nil
		unavailable = append(unavailable, "cache")
	}
	ret["unavailable"] = unavailable
	return ret
}

// resolveFrpsTokens keeps stored tokens for unchanged host:port entries and
// clears them when explicitly requested; a new server never inherits a token
// from another server by list position.
func resolveFrpsTokens(servers, existing []config.FrpsConfig) []config.FrpsConfig {
	resolved := slices.Clone(servers)
	for i := range resolved {
		if resolved[i].ClearToken {
			resolved[i].Token = ""
			resolved[i].ClearToken = false
			continue
		}
		resolved[i].ClearToken = false
		if resolved[i].Token != "" {
			continue
		}
		for _, old := range existing {
			if old.Host == resolved[i].Host && old.Port == resolved[i].Port {
				resolved[i].Token = old.Token
				break
			}
		}
	}
	return resolved
}

func validateK8sSettings(form dto.UpdateSettingForm) model.RetVal {
	if name := form.K8SNamespace; name != nil {
		if problems := validation.IsDNS1123Label(*name); len(problems) > 0 {
			return model.FailRetVal(i18n.Response.BadRequest, "Setting", "k8s_namespace="+*name, errors.New(strings.Join(problems, "; ")))
		}
	}
	return model.SuccessRetVal()
}

var settingsUpdateMu sync.Mutex

func UpdateSystemSettings(tx *gorm.DB, form dto.UpdateSettingForm) model.RetVal {
	settingsUpdateMu.Lock()
	defer settingsUpdateMu.Unlock()
	if ret := validateK8sSettings(form); !ret.OK {
		return ret
	}
	if form.K8SFrpFrps != nil {
		resolved := resolveFrpsTokens(*form.K8SFrpFrps, config.Get().K8S.Frp.Frps)
		form.K8SFrpFrps = &resolved
	}
	kv := map[string]any{
		model.PublicURLSettingKey: form.PublicURL,

		model.AsynqLogLevelSettingKey:       form.AsynqLogLevel,
		model.AsynqVictimConcurrencyKey:     form.AsynqVictimConcurrency,
		model.AsynqTrafficConcurrencyKey:    form.AsynqTrafficConcurrency,
		model.AsynqGeneratorConcurrencyKey:  form.AsynqGeneratorConcurrency,
		model.AsynqAttachmentConcurrencyKey: form.AsynqAttachmentConcurrency,
		model.AsynqEmailConcurrencyKey:      form.AsynqEmailConcurrency,
		model.AsynqWebhookConcurrencyKey:    form.AsynqWebhookConcurrency,
		model.AsynqImageConcurrencyKey:      form.AsynqImageConcurrency,

		model.GinModeSettingKey:                  form.GinMode,
		model.GinUploadPictureMiBSettingKey:      form.GinUploadPictureMiB,
		model.GinUploadChallengeMiBSettingKey:    form.GinUploadChallengeMiB,
		model.GinUploadWriteupMiBSettingKey:      form.GinUploadWriteupMiB,
		model.GinTrustedProxiesSettingKey:        form.GinTrustedProxies,
		model.GinAllowedOriginsSettingKey:        form.GinAllowedOrigins,
		model.GinAccessLogExcludePathsSettingKey: form.GinAccessLogExcludePaths,
		model.GinJWTSecretSettingKey:             form.GinJWTSecret,
		model.GinMetricsAllowIPsSettingKey:       form.GinMetricsAllowIPs,
		model.GinPProfAllowIPsSettingKey:         form.GinPProfAllowIPs,

		model.K8SNamespaceSettingKey:         form.K8SNamespace,
		model.K8SCaptureImageSettingKey:      form.K8SCaptureImage,
		model.K8SCaptureEnabledSettingKey:    form.K8SCaptureEnabled,
		model.K8SGeneratorImageSettingKey:    form.K8SGeneratorImage,
		model.K8SGeneratorPoolSizeSettingKey: form.K8SGeneratorPoolSize,
		model.K8SFrpEnabledSettingKey:        form.K8SFrpEnabled,
		model.K8SFrpFrpcImageSettingKey:      form.K8SFrpFrpcImage,
		model.K8SFrpNginxImageSettingKey:     form.K8SFrpNginxImage,
		model.K8SFrpFrpsSettingKey:           form.K8SFrpFrps,

		model.K8SVictimTimeoutPodSettingKey: form.K8SVictimTimeoutPod,
		model.K8SVictimTimeoutVPCSettingKey: form.K8SVictimTimeoutVPC,

		model.GeoCityDBURLSettingKey:             form.GeoCityDBURL,
		model.CheatIPExcludeSettingKey:           form.CheatIPExclude,
		model.WebhookAllowedTargetsSettingKey:    form.WebhookAllowedTargets,
		model.RegistrationEnabledSettingKey:      form.RegistrationEnabled,
		model.RegistrationDefaultGroupSettingKey: form.RegistrationDefaultGroup,
	}
	var snapshot *config.Config
	ret := db.WithTransactionDB(tx, func(tx *gorm.DB) model.RetVal {
		if err := tx.Exec("SELECT pg_advisory_xact_lock(hashtextextended(?, 0))", "cbctf:settings").Error; err != nil {
			return model.FailRetVal(i18n.Common.UnknownError, "Setting", "cbctf:settings", err)
		}
		repo := db.InitSettingRepo(tx)
		keys := make([]string, 0, len(kv))
		for key := range kv {
			keys = append(keys, key)
		}
		slices.Sort(keys)
		for _, key := range keys {
			value := kv[key]
			if ret := repo.Update(key, db.UpdateSettingOptions{Value: &model.SettingValue{V: value}}); !ret.OK {
				return ret
			}
		}
		var ret model.RetVal
		snapshot, ret = repo.ReadSnapshot()
		return ret
	})
	if ret.OK {
		config.Set(snapshot)
	}
	return ret
}

func GetPublicSystemConfig() map[string]any {
	return map[string]any{
		"registration_enabled": config.Get().Registration.Enabled,
		"version":              version.Version,
		"commit":               version.Commit,
	}
}
