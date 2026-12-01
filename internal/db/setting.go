package db

import (
	"encoding/json"
	"fmt"
	"reflect"
	"strings"

	"gorm.io/gorm"

	"CBCTF/internal/config"
	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
	"CBCTF/internal/utils"
)

type SettingRepo struct {
	BaseRepo[model.Setting]
}

type UpdateSettingOptions struct {
	Value *model.SettingValue
}

func (u UpdateSettingOptions) Convert2Map() map[string]any {
	options := make(map[string]any)
	if u.Value != nil {
		options["value"] = *u.Value
	}
	return options
}

func InitSettingRepo(tx *gorm.DB) *SettingRepo {
	return &SettingRepo{
		DB: tx,
	}
}

func (s *SettingRepo) Get(key string, optionsL ...GetOptions) (model.Setting, model.RetVal) {
	return s.GetByUniqueField("key", key, optionsL...)
}

func (s *SettingRepo) Update(key string, options UpdateSettingOptions) model.RetVal {
	var count uint
	data := options.Convert2Map()
	if value, ok := data["value"]; !ok || value == nil || absentSettingValue(value.(model.SettingValue).V) {
		return model.SuccessRetVal()
	}
	target := fmt.Sprintf("key=%s", key)
	for {
		count++
		if count > 10 {
			log.Logger.Warningf("Failed to update Setting: too many times failed due to optimistic lock (target=%s)", target)
			return model.FailRetVal(i18n.Model.Setting.DeadLock, "Setting", target, nil)
		}
		m, ret := s.Get(key)
		if !ret.OK {
			return ret
		}
		res := s.DB.Model(&m).Where("id = ?", m.ID).Updates(data)
		if res.Error != nil {
			log.Logger.Warningf("Failed to update Setting: %s (target=%s)", res.Error, target)
			return model.FailRetVal(i18n.Model.Setting.UpdateError, "Setting", target, res.Error)
		}
		if res.RowsAffected == 0 {
			continue
		}
		break
	}
	return model.SuccessRetVal()
}

func absentSettingValue(value any) bool {
	rv := reflect.ValueOf(value)
	if !rv.IsValid() {
		return true
	}
	switch rv.Kind() {
	case reflect.Chan, reflect.Func, reflect.Interface, reflect.Map, reflect.Pointer, reflect.Slice:
		return rv.IsNil()
	default:
		return false
	}
}

func (s *SettingRepo) InitSettings() model.RetVal {
	defaults := defaultSettings()
	for _, setting := range defaults {
		if _, ret := s.Create(model.Setting{
			Key:   setting.Key,
			Value: setting.Value,
		}); !ret.OK && ret.Msg != i18n.Model.DuplicateKeyValue {
			return ret
		}
	}
	if err := s.removeObsoleteSettings(defaults); err != nil {
		log.Logger.Warningf("Failed to remove the obsolete settings: %s", err)
	}
	return s.ReadSettings()
}

// defaultSettings lists the settings the running release knows, with the
// values a fresh deployment starts from.
func defaultSettings() []model.Setting {
	return []model.Setting{
		{Key: model.HostSettingKey, Value: model.SettingValue{V: config.Env.Host}},

		{Key: model.AsyncQLogLevelSettingKey, Value: model.SettingValue{V: config.Env.AsyncQ.Log.Level}},
		{Key: model.AsyncQVictimConcurrencyKey, Value: model.SettingValue{V: config.Env.AsyncQ.Queues.Victim}},
		{Key: model.AsyncQTrafficConcurrencyKey, Value: model.SettingValue{V: config.Env.AsyncQ.Queues.Traffic}},
		{Key: model.AsyncQGeneratorConcurrencyKey, Value: model.SettingValue{V: config.Env.AsyncQ.Queues.Generator}},
		{Key: model.AsyncQAttachmentConcurrencyKey, Value: model.SettingValue{V: config.Env.AsyncQ.Queues.Attachment}},
		{Key: model.AsyncQEmailConcurrencyKey, Value: model.SettingValue{V: config.Env.AsyncQ.Queues.Email}},
		{Key: model.AsyncQWebhookConcurrencyKey, Value: model.SettingValue{V: config.Env.AsyncQ.Queues.Webhook}},
		{Key: model.AsyncQImageConcurrencyKey, Value: model.SettingValue{V: config.Env.AsyncQ.Queues.Image}},

		{Key: model.GinModeSettingKey, Value: model.SettingValue{V: config.Env.Gin.Mode}},
		{Key: model.GinUploadPictureSettingKey, Value: model.SettingValue{V: config.Env.Gin.Upload.Picture}},
		{Key: model.GinUploadChallengeSettingKey, Value: model.SettingValue{V: config.Env.Gin.Upload.Challenge}},
		{Key: model.GinUploadWriteupSettingKey, Value: model.SettingValue{V: config.Env.Gin.Upload.Writeup}},
		{Key: model.GinProxiesSettingKey, Value: model.SettingValue{V: config.Env.Gin.Proxies}},
		{Key: model.GinRateLimitGlobalSettingKey, Value: model.SettingValue{V: config.Env.Gin.RateLimit.Global}},
		{Key: model.GinRateLimitWhitelistSettingKey, Value: model.SettingValue{V: config.Env.Gin.RateLimit.Whitelist}},
		{Key: model.GinOriginsSettingKey, Value: model.SettingValue{V: config.Env.Gin.Origins}},
		{Key: model.GinLogWhitelistSettingKey, Value: model.SettingValue{V: config.Env.Gin.Log.Whitelist}},
		{Key: model.GinJWTSecretSettingKey, Value: model.SettingValue{V: utils.UUID()}},
		{Key: model.GinMetricsWhitelistSettingKey, Value: model.SettingValue{V: config.Env.Gin.Metrics.Whitelist}},
		{Key: model.GinPProfWhitelistSettingKey, Value: model.SettingValue{V: config.Env.Gin.PProf.Whitelist}},

		{Key: model.K8SNamespaceSettingKey, Value: model.SettingValue{V: config.Env.K8S.Namespace}},
		{Key: model.K8SCaptureImageSettingKey, Value: model.SettingValue{V: config.Env.K8S.Capture.Image}},
		{Key: model.K8SCaptureEnabledSettingKey, Value: model.SettingValue{V: config.Env.K8S.Capture.Enabled}},
		{Key: model.K8SGeneratorImageSettingKey, Value: model.SettingValue{V: config.Env.K8S.Generator.Image}},
		{Key: model.K8SGeneratorPoolSizeSettingKey, Value: model.SettingValue{V: config.Env.K8S.Generator.PoolSize}},
		{Key: model.K8SFrpOnSettingKey, Value: model.SettingValue{V: config.Env.K8S.Frp.On}},
		{Key: model.K8SFrpFrpcImageSettingKey, Value: model.SettingValue{V: config.Env.K8S.Frp.FrpcImage}},
		{Key: model.K8SFrpNginxImageSettingKey, Value: model.SettingValue{V: config.Env.K8S.Frp.NginxImage}},
		{Key: model.K8SFrpFrpsSettingKey, Value: model.SettingValue{V: config.Env.K8S.Frp.Frps}},

		{Key: model.K8SVictimTimeoutPodSettingKey, Value: model.SettingValue{V: config.Env.K8S.Victim.Timeout.Pod}},
		{Key: model.K8SVictimTimeoutVPCSettingKey, Value: model.SettingValue{V: config.Env.K8S.Victim.Timeout.VPC}},

		{Key: model.CheatIPWhitelistSettingKey, Value: model.SettingValue{V: config.Env.Cheat.IP.Whitelist}},
		{Key: model.WebhookWhitelistSettingKey, Value: model.SettingValue{V: config.Env.Webhook.Whitelist}},
		{Key: model.RegistrationEnabledSettingKey, Value: model.SettingValue{V: config.Env.Registration.Enabled}},
		{Key: model.RegistrationDefaultGroupSettingKey, Value: model.SettingValue{V: config.Env.Registration.DefaultGroup}},
	}
}

// removeObsoleteSettings drops the settings of the older releases, so an
// upgraded database carries the same configuration as a fresh one.
// A renamed key loses its value here, so the removed keys are reported.
func (s *SettingRepo) removeObsoleteSettings(defaults []model.Setting) error {
	keys := make([]string, 0, len(defaults))
	for _, setting := range defaults {
		keys = append(keys, setting.Key)
	}
	var obsolete []model.Setting
	if err := s.DB.Unscoped().Where("key NOT IN ?", keys).Find(&obsolete).Error; err != nil {
		return err
	}
	if len(obsolete) == 0 {
		return nil
	}
	if err := s.DB.Unscoped().Where("key NOT IN ?", keys).Delete(&model.Setting{}).Error; err != nil {
		return err
	}
	removed := make([]string, 0, len(obsolete))
	for _, setting := range obsolete {
		removed = append(removed, setting.Key)
	}
	log.Logger.Warningf("Removed the obsolete settings, rename them with a migration to keep the value: %s", strings.Join(removed, ", "))
	return nil
}

func (s *SettingRepo) ReadSettings() model.RetVal {
	next, ret := s.ReadSnapshot()
	if ret.OK {
		config.Env = next
	}
	return ret
}

// ReadSnapshot Build a complete candidate without modifying the running configuration.
// Callers updating settings use their transaction here and publish after commit.
func (s *SettingRepo) ReadSnapshot() (*config.Config, model.RetVal) {
	next := *config.Env
	ret := s.readSettingsInto(&next)
	return &next, ret
}

func (s *SettingRepo) readSettingsInto(next *config.Config) model.RetVal {
	var ret model.RetVal

	if next.Host, ret = GetValue[string](s, model.HostSettingKey); !ret.OK {
		return ret
	}

	if next.AsyncQ.Log.Level, ret = GetValue[string](s, model.AsyncQLogLevelSettingKey); !ret.OK {
		return ret
	}
	if next.AsyncQ.Queues.Victim, ret = GetValue[int](s, model.AsyncQVictimConcurrencyKey); !ret.OK {
		return ret
	}
	if next.AsyncQ.Queues.Traffic, ret = GetValue[int](s, model.AsyncQTrafficConcurrencyKey); !ret.OK {
		return ret
	}
	if next.AsyncQ.Queues.Generator, ret = GetValue[int](s, model.AsyncQGeneratorConcurrencyKey); !ret.OK {
		return ret
	}
	if next.AsyncQ.Queues.Attachment, ret = GetValue[int](s, model.AsyncQAttachmentConcurrencyKey); !ret.OK {
		return ret
	}
	if next.AsyncQ.Queues.Email, ret = GetValue[int](s, model.AsyncQEmailConcurrencyKey); !ret.OK {
		return ret
	}
	if next.AsyncQ.Queues.Webhook, ret = GetValue[int](s, model.AsyncQWebhookConcurrencyKey); !ret.OK {
		return ret
	}
	if next.AsyncQ.Queues.Image, ret = GetValue[int](s, model.AsyncQImageConcurrencyKey); !ret.OK {
		return ret
	}

	if next.Gin.Mode, ret = GetValue[string](s, model.GinModeSettingKey); !ret.OK {
		return ret
	}
	if next.Gin.Upload.Picture, ret = GetValue[int](s, model.GinUploadPictureSettingKey); !ret.OK {
		return ret
	}
	if next.Gin.Upload.Challenge, ret = GetValue[int](s, model.GinUploadChallengeSettingKey); !ret.OK {
		return ret
	}
	if next.Gin.Upload.Writeup, ret = GetValue[int](s, model.GinUploadWriteupSettingKey); !ret.OK {
		return ret
	}
	if next.Gin.Proxies, ret = GetValue[[]string](s, model.GinProxiesSettingKey); !ret.OK {
		return ret
	}
	if next.Gin.RateLimit.Global, ret = GetValue[int](s, model.GinRateLimitGlobalSettingKey); !ret.OK {
		return ret
	}
	if next.Gin.RateLimit.Whitelist, ret = GetValue[[]string](s, model.GinRateLimitWhitelistSettingKey); !ret.OK {
		return ret
	}
	if next.Gin.Origins, ret = GetValue[[]string](s, model.GinOriginsSettingKey); !ret.OK {
		return ret
	}
	if next.Gin.Log.Whitelist, ret = GetValue[[]string](s, model.GinLogWhitelistSettingKey); !ret.OK {
		return ret
	}
	if next.Gin.JWT.Secret, ret = GetValue[string](s, model.GinJWTSecretSettingKey); !ret.OK {
		return ret
	}
	if next.Gin.Metrics.Whitelist, ret = GetValue[[]string](s, model.GinMetricsWhitelistSettingKey); !ret.OK {
		return ret
	}
	if next.Gin.PProf.Whitelist, ret = GetValue[[]string](s, model.GinPProfWhitelistSettingKey); !ret.OK {
		return ret
	}

	if next.K8S.Namespace, ret = GetValue[string](s, model.K8SNamespaceSettingKey); !ret.OK {
		return ret
	}
	if next.K8S.Capture.Image, ret = GetValue[string](s, model.K8SCaptureImageSettingKey); !ret.OK {
		return ret
	}
	if next.K8S.Capture.Enabled, ret = GetValue[bool](s, model.K8SCaptureEnabledSettingKey); !ret.OK {
		return ret
	}
	if next.K8S.Generator.Image, ret = GetValue[string](s, model.K8SGeneratorImageSettingKey); !ret.OK {
		return ret
	}
	if next.K8S.Generator.PoolSize, ret = GetValue[int](s, model.K8SGeneratorPoolSizeSettingKey); !ret.OK {
		return ret
	}
	if next.K8S.Victim.Timeout.Pod, ret = GetValue[int](s, model.K8SVictimTimeoutPodSettingKey); !ret.OK {
		return ret
	}
	if next.K8S.Victim.Timeout.VPC, ret = GetValue[int](s, model.K8SVictimTimeoutVPCSettingKey); !ret.OK {
		return ret
	}
	if next.K8S.Frp.On, ret = GetValue[bool](s, model.K8SFrpOnSettingKey); !ret.OK {
		return ret
	}
	if next.K8S.Frp.FrpcImage, ret = GetValue[string](s, model.K8SFrpFrpcImageSettingKey); !ret.OK {
		return ret
	}
	if next.K8S.Frp.NginxImage, ret = GetValue[string](s, model.K8SFrpNginxImageSettingKey); !ret.OK {
		return ret
	}
	if next.K8S.Frp.Frps, ret = GetValue[[]config.FrpsConfig](s, model.K8SFrpFrpsSettingKey); !ret.OK {
		return ret
	}

	if next.Cheat.IP.Whitelist, ret = GetValue[[]string](s, model.CheatIPWhitelistSettingKey); !ret.OK {
		return ret
	}

	if next.Webhook.Whitelist, ret = GetValue[[]string](s, model.WebhookWhitelistSettingKey); !ret.OK {
		return ret
	}

	if next.Registration.Enabled, ret = GetValue[bool](s, model.RegistrationEnabledSettingKey); !ret.OK {
		return ret
	}
	if next.Registration.DefaultGroup, ret = GetValue[uint](s, model.RegistrationDefaultGroupSettingKey); !ret.OK {
		return ret
	}

	return model.SuccessRetVal()
}

func GetValue[T any](s *SettingRepo, key string) (T, model.RetVal) {
	data, ret := s.Get(key)
	if !ret.OK {
		var zero T
		return zero, ret
	}

	var zero T
	targetType := reflect.TypeOf(zero)

	var out T
	bytes, err := json.Marshal(data.Value.V)
	if err != nil {
		return zero, model.FailRetVal(i18n.Model.Setting.InvalidType, "Setting", fmt.Sprintf("key=%s", data.Key), err).
			WithAttrs(map[string]any{
				"Key":         data.Key,
				"Type":        targetType.String(),
				"InvalidType": reflect.TypeOf(data.Value.V).String(),
			})
	}
	if err = json.Unmarshal(bytes, &out); err != nil {
		return zero, model.FailRetVal(i18n.Model.Setting.InvalidType, "Setting", fmt.Sprintf("key=%s", data.Key), err).
			WithAttrs(map[string]any{
				"Key":         data.Key,
				"Type":        targetType.String(),
				"InvalidType": reflect.TypeOf(data.Value.V).String(),
			})
	}

	return out, model.SuccessRetVal()
}
