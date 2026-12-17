package model

import (
	"bytes"
	"database/sql/driver"
	"encoding/json"
	"fmt"
)

const (
	PublicURLSettingKey = "public_url"

	AsynqLogLevelSettingKey       = "asynq.log.level"
	AsynqVictimConcurrencyKey     = "asynq.concurrency.victim"
	AsynqTrafficConcurrencyKey    = "asynq.concurrency.traffic"
	AsynqGeneratorConcurrencyKey  = "asynq.concurrency.generator"
	AsynqAttachmentConcurrencyKey = "asynq.concurrency.attachment"
	AsynqEmailConcurrencyKey      = "asynq.concurrency.email"
	AsynqWebhookConcurrencyKey    = "asynq.concurrency.webhook"
	AsynqImageConcurrencyKey      = "asynq.concurrency.image"

	GinModeSettingKey                  = "gin.mode"
	GinUploadPictureMiBSettingKey      = "gin.upload.picture_mib"
	GinUploadChallengeMiBSettingKey    = "gin.upload.challenge_mib"
	GinUploadWriteupMiBSettingKey      = "gin.upload.writeup_mib"
	GinTrustedProxiesSettingKey        = "gin.trusted_proxies"
	GinAllowedOriginsSettingKey        = "gin.allowed_origins"
	GinAccessLogExcludePathsSettingKey = "gin.access_log.exclude_paths"
	GinJWTSecretSettingKey             = "gin.jwt.secret"
	GinMetricsAllowIPsSettingKey       = "gin.metrics.allow_ips"
	GinPProfAllowIPsSettingKey         = "gin.pprof.allow_ips"

	K8SNamespaceSettingKey         = "k8s.namespace"
	K8SCaptureImageSettingKey      = "k8s.capture.image"
	K8SCaptureEnabledSettingKey    = "k8s.capture.enabled"
	K8SGeneratorImageSettingKey    = "k8s.generator.image"
	K8SGeneratorPoolSizeSettingKey = "k8s.generator.pool_size"
	K8SFrpEnabledSettingKey        = "k8s.frp.enabled"
	K8SFrpFrpcImageSettingKey      = "k8s.frp.frpc_image"
	K8SFrpNginxImageSettingKey     = "k8s.frp.nginx_image"
	K8SFrpFrpsSettingKey           = "k8s.frp.frps"

	K8SVictimTimeoutPodSettingKey = "k8s.victim.timeout.pod"
	K8SVictimTimeoutVPCSettingKey = "k8s.victim.timeout.vpc"

	GeoCityDBURLSettingKey             = "geocity_db.url"
	CheatIPExcludeSettingKey           = "cheat.ip.exclude"
	WebhookAllowedTargetsSettingKey    = "webhook.allowed_targets"
	RegistrationEnabledSettingKey      = "registration.enabled"
	RegistrationDefaultGroupSettingKey = "registration.default_group"
)

type Setting struct {
	Key   string       `gorm:"size:255;uniqueIndex" json:"key"`
	Value SettingValue `gorm:"type:jsonb" json:"value"`
	BaseModel
}

type SettingValue struct {
	V any
}

func (s SettingValue) Value() (driver.Value, error) {
	if s.V == nil {
		return nil, nil
	}
	return json.Marshal(s.V)
}

func (s *SettingValue) Scan(value any) error {
	if value == nil {
		s.V = nil
		return nil
	}
	bs, err := scanBytes(value)
	if err != nil {
		return fmt.Errorf("failed to scan SettingValue value")
	}
	decoder := json.NewDecoder(bytes.NewReader(bs))
	decoder.UseNumber()
	var data any
	if err = decoder.Decode(&data); err != nil {
		return err
	}
	s.V = data
	return nil
}
