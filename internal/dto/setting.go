package dto

import "CBCTF/internal/config"

type UpdateSettingForm struct {
	PublicURL *string `form:"public_url" json:"public_url" binding:"omitempty,url"`

	AsynqLogLevel              *string `form:"asynq_log_level" json:"asynq_log_level" binding:"omitempty,oneof=DEBUG INFO WARNING ERROR debug info warning error"`
	AsynqVictimConcurrency     *int    `form:"asynq_victim_concurrency" json:"asynq_victim_concurrency" binding:"omitempty,gte=1"`
	AsynqTrafficConcurrency    *int    `form:"asynq_traffic_concurrency" json:"asynq_traffic_concurrency" binding:"omitempty,gte=1"`
	AsynqGeneratorConcurrency  *int    `form:"asynq_generator_concurrency" json:"asynq_generator_concurrency" binding:"omitempty,gte=1"`
	AsynqAttachmentConcurrency *int    `form:"asynq_attachment_concurrency" json:"asynq_attachment_concurrency" binding:"omitempty,gte=1"`
	AsynqEmailConcurrency      *int    `form:"asynq_email_concurrency" json:"asynq_email_concurrency" binding:"omitempty,gte=1"`
	AsynqWebhookConcurrency    *int    `form:"asynq_webhook_concurrency" json:"asynq_webhook_concurrency" binding:"omitempty,gte=1"`
	AsynqImageConcurrency      *int    `form:"asynq_image_concurrency" json:"asynq_image_concurrency" binding:"omitempty,gte=1"`

	GinMode                  *string   `form:"gin_mode" json:"gin_mode" binding:"omitempty,oneof=DEBUG TEST RELEASE debug test release"`
	GinUploadPictureMiB      *int      `form:"gin_upload_picture_mib" json:"gin_upload_picture_mib" binding:"omitempty,gte=1"`
	GinUploadChallengeMiB    *int      `form:"gin_upload_challenge_mib" json:"gin_upload_challenge_mib" binding:"omitempty,gte=1"`
	GinUploadWriteupMiB      *int      `form:"gin_upload_writeup_mib" json:"gin_upload_writeup_mib" binding:"omitempty,gte=1"`
	GinTrustedProxies        *[]string `form:"gin_trusted_proxies" json:"gin_trusted_proxies" binding:"omitempty,dive,ip|cidr"`
	GinAllowedOrigins        *[]string `form:"gin_allowed_origins" json:"gin_allowed_origins" binding:"omitempty,dive,url"`
	GinAccessLogExcludePaths *[]string `form:"gin_access_log_exclude_paths" json:"gin_access_log_exclude_paths" binding:"omitempty,dive,uri"`
	GinJWTSecret             *string   `form:"gin_jwt_secret" json:"gin_jwt_secret" binding:"omitempty,min=11"`
	GinMetricsAllowIPs       *[]string `form:"gin_metrics_allow_ips" json:"gin_metrics_allow_ips" binding:"omitempty,dive,ip|cidr"`
	GinPProfAllowIPs         *[]string `form:"gin_pprof_allow_ips" json:"gin_pprof_allow_ips" binding:"omitempty,dive,ip|cidr"`

	K8SNamespace         *string              `form:"k8s_namespace" json:"k8s_namespace" binding:"omitempty,min=1,max=63"`
	K8SCaptureImage      *string              `form:"k8s_capture_image" json:"k8s_capture_image" binding:"omitempty,min=1"`
	K8SCaptureEnabled    *bool                `form:"k8s_capture_enabled" json:"k8s_capture_enabled"`
	K8SGeneratorImage    *string              `form:"k8s_generator_image" json:"k8s_generator_image" binding:"omitempty,min=1"`
	K8SGeneratorPoolSize *int                 `form:"k8s_generator_pool_size" json:"k8s_generator_pool_size" binding:"omitempty,gte=0"`
	K8SFrpEnabled        *bool                `form:"k8s_frp_enabled" json:"k8s_frp_enabled"`
	K8SFrpFrpcImage      *string              `form:"k8s_frp_frpc_image" json:"k8s_frp_frpc_image" binding:"omitempty,min=1"`
	K8SFrpNginxImage     *string              `form:"k8s_frp_nginx_image" json:"k8s_frp_nginx_image" binding:"omitempty,min=1"`
	K8SFrpFrps           *[]config.FrpsConfig `form:"k8s_frp_frps" json:"k8s_frp_frps" binding:"omitempty,dive"`

	K8SVictimTimeoutPod *int `form:"k8s_victim_timeout_pod" json:"k8s_victim_timeout_pod" binding:"omitempty,gte=1"`
	K8SVictimTimeoutVPC *int `form:"k8s_victim_timeout_vpc" json:"k8s_victim_timeout_vpc" binding:"omitempty,gte=1"`

	GeoCityDBURL             *string   `form:"geocity_db_url" json:"geocity_db_url" binding:"omitempty,url|len=0"`
	CheatIPExclude           *[]string `form:"cheat_ip_exclude" json:"cheat_ip_exclude" binding:"omitempty,dive,ip|cidr"`
	WebhookAllowedTargets    *[]string `form:"webhook_allowed_targets" json:"webhook_allowed_targets" binding:"omitempty,dive,ip|cidr|hostname|hostname_port"`
	RegistrationEnabled      *bool     `form:"registration_enabled" json:"registration_enabled"`
	RegistrationDefaultGroup *uint     `form:"registration_default_group" json:"registration_default_group" binding:"omitempty,gte=0"`
}
