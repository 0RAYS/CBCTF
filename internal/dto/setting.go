package dto

import "CBCTF/internal/config"

type UpdateSettingForm struct {
	Host *string `form:"host" json:"host" binding:"omitempty,url"`

	AsyncQLogLevel              *string `form:"asyncq_log_level" json:"asyncq_log_level" binding:"omitempty,oneof=DEBUG INFO WARNING ERROR debug info warning error"`
	AsyncQVictimConcurrency     *int    `form:"asyncq_victim_concurrency" json:"asyncq_victim_concurrency" binding:"omitempty,gte=1"`
	AsyncQTrafficConcurrency    *int    `form:"asyncq_traffic_concurrency" json:"asyncq_traffic_concurrency" binding:"omitempty,gte=1"`
	AsyncQGeneratorConcurrency  *int    `form:"asyncq_generator_concurrency" json:"asyncq_generator_concurrency" binding:"omitempty,gte=1"`
	AsyncQAttachmentConcurrency *int    `form:"asyncq_attachment_concurrency" json:"asyncq_attachment_concurrency" binding:"omitempty,gte=1"`
	AsyncQEmailConcurrency      *int    `form:"asyncq_email_concurrency" json:"asyncq_email_concurrency" binding:"omitempty,gte=1"`
	AsyncQWebhookConcurrency    *int    `form:"asyncq_webhook_concurrency" json:"asyncq_webhook_concurrency" binding:"omitempty,gte=1"`
	AsyncQImageConcurrency      *int    `form:"asyncq_image_concurrency" json:"asyncq_image_concurrency" binding:"omitempty,gte=1"`

	GinMode                  *string   `form:"gin_mode" json:"gin_mode" binding:"omitempty,oneof=DEBUG TEST RELEASE debug test release"`
	GinUploadPicture         *int      `form:"gin_upload_picture" json:"gin_upload_picture" binding:"omitempty,gte=1"`
	GinUploadChallenge       *int      `form:"gin_upload_challenge" json:"gin_upload_challenge" binding:"omitempty,gte=1"`
	GinUploadWriteup         *int      `form:"gin_upload_writeup" json:"gin_upload_writeup" binding:"omitempty,gte=1"`
	GinProxies               *[]string `form:"gin_proxies" json:"gin_proxies" binding:"omitempty,dive,ip|cidr"`
	GinOrigins               *[]string `form:"gin_origins" json:"gin_origins" binding:"omitempty,dive,url"`
	GinAccessLogExcludePaths *[]string `form:"gin_access_log_exclude_paths" json:"gin_access_log_exclude_paths" binding:"omitempty,dive,uri"`
	GinJWTSecret             *string   `form:"gin_jwt_secret" json:"gin_jwt_secret" binding:"omitempty,min=11"`
	GinMetricsAllowIPs       *[]string `form:"gin_metrics_allow_ips" json:"gin_metrics_allow_ips" binding:"omitempty,dive,ip|cidr"`
	GinPProfAllowIPs         *[]string `form:"gin_pprof_allow_ips" json:"gin_pprof_allow_ips" binding:"omitempty,dive,ip|cidr"`

	K8SNamespace         *string              `form:"k8s_namespace" json:"k8s_namespace" binding:"omitempty,min=1,max=63"`
	K8SCaptureImage      *string              `form:"k8s_capture_image" json:"k8s_capture_image" binding:"omitempty,min=1"`
	K8SCaptureEnabled    *bool                `form:"k8s_capture_enabled" json:"k8s_capture_enabled"`
	K8SGeneratorImage    *string              `form:"k8s_generator_image" json:"k8s_generator_image" binding:"omitempty,min=1"`
	K8SGeneratorPoolSize *int                 `form:"k8s_generator_pool_size" json:"k8s_generator_pool_size" binding:"omitempty,gte=0"`
	K8SFrpOn             *bool                `form:"k8s_frp_on" json:"k8s_frp_on"`
	K8SFrpFrpcImage      *string              `form:"k8s_frp_frpc" json:"k8s_frp_frpc" binding:"omitempty,min=1"`
	K8SFrpNginxImage     *string              `form:"k8s_frp_nginx" json:"k8s_frp_nginx" binding:"omitempty,min=1"`
	K8SFrpFrps           *[]config.FrpsConfig `form:"k8s_frp_frps" json:"k8s_frp_frps" binding:"omitempty,dive"`

	K8SVictimTimeoutPod *int `form:"k8s_victim_timeout_pod" json:"k8s_victim_timeout_pod" binding:"omitempty,gte=1"`
	K8SVictimTimeoutVPC *int `form:"k8s_victim_timeout_vpc" json:"k8s_victim_timeout_vpc" binding:"omitempty,gte=1"`

	CheatIPExclude           *[]string `form:"cheat_ip_exclude" json:"cheat_ip_exclude" binding:"omitempty,dive,ip|cidr"`
	WebhookAllowedTargets    *[]string `form:"webhook_allowed_targets" json:"webhook_allowed_targets" binding:"omitempty,dive,ip|cidr|hostname|hostname_port"`
	RegistrationEnabled      *bool     `form:"registration_enabled" json:"registration_enabled"`
	RegistrationDefaultGroup *uint     `form:"registration_default_group" json:"registration_default_group" binding:"omitempty,gte=0"`
}
