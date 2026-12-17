package router

import (
	"fmt"
	"maps"
	"os"
	"time"

	"github.com/gin-gonic/gin"
	"github.com/shirou/gopsutil/v4/net"

	"CBCTF/internal/config"
	"CBCTF/internal/db"
	"CBCTF/internal/dto"
	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/middleware"
	"CBCTF/internal/model"
	"CBCTF/internal/redis"
	"CBCTF/internal/resp"
	"CBCTF/internal/service"
	"CBCTF/internal/sys"
	"CBCTF/internal/version"
)

func HomePage(ctx *gin.Context) {
	resp.JSON(ctx, model.SuccessRetVal(service.GetHomePageData(db.DB.WithContext(ctx.Request.Context()))))
}

func PublicSystemConfig(ctx *gin.Context) {
	resp.JSON(ctx, model.SuccessRetVal(service.GetPublicSystemConfig()))
}

func SystemStatus(ctx *gin.Context) {
	ret := make(map[string]any)

	ioStats, err := net.IOCounters(false)
	if err != nil || len(ioStats) == 0 {
		ret["io"] = 0
		ret["sent"] = 0
		ret["recv"] = 0
	} else {
		ret["io"] = ioStats[0].BytesSent + ioStats[0].BytesRecv
		ret["sent"] = ioStats[0].BytesSent
		ret["recv"] = ioStats[0].BytesRecv
	}

	maps.Copy(ret, service.GetSystemStatus(db.DB.WithContext(ctx.Request.Context())))
	ret["version"] = version.Version
	ret["commit"] = version.Commit
	ret["log_write_failures"] = redis.LogWriteFailures()
	requests := middleware.TotalRequests.Load()
	if requests == 0 {
		ret["duration"] = 0
	} else {
		ret["duration"] = middleware.TotalDuration.Load() / requests
	}
	resp.JSON(ctx, model.SuccessRetVal(ret))
}

func GetLogs(ctx *gin.Context) {
	var form dto.ListLogForm
	if !bindForm(ctx, &form) {
		return
	}
	data, ret := redis.GetLogs(ctx.Request.Context(), int64(form.Offset), int64(form.Offset+form.Limit-1), form.Level)
	if !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	resp.JSON(ctx, model.SuccessRetVal(data))
}

func SystemConfig(ctx *gin.Context) {
	// The form edits the servers it reads and submits them back, so the response
	// carries the update shape with the token blanked; an empty token keeps the stored one.
	maskedFrps := make([]config.FrpsConfig, len(config.Get().K8S.Frp.Frps))
	for i, frps := range config.Get().K8S.Frp.Frps {
		frps.Token = ""
		maskedFrps[i] = frps
	}
	geocityDBPath := ""
	geocityDBUpdatedAt := ""
	if modified := service.GeoCityDBModifiedAt(); !modified.IsZero() {
		geocityDBPath = service.GeoCityDBPath()
		geocityDBUpdatedAt = modified.Format(time.RFC3339)
	}
	data := gin.H{
		"public_url": config.Get().PublicURL,

		"asynq_log_level":              config.Get().Asynq.Log.Level,
		"asynq_victim_concurrency":     config.Get().Asynq.Concurrency.Victim,
		"asynq_traffic_concurrency":    config.Get().Asynq.Concurrency.Traffic,
		"asynq_generator_concurrency":  config.Get().Asynq.Concurrency.Generator,
		"asynq_attachment_concurrency": config.Get().Asynq.Concurrency.Attachment,
		"asynq_email_concurrency":      config.Get().Asynq.Concurrency.Email,
		"asynq_webhook_concurrency":    config.Get().Asynq.Concurrency.Webhook,
		"asynq_image_concurrency":      config.Get().Asynq.Concurrency.Image,

		"gin_mode":                     config.Get().Gin.Mode,
		"gin_host":                     config.Get().Gin.Host,
		"gin_port":                     config.Get().Gin.Port,
		"gin_upload_picture_mib":       config.Get().Gin.Upload.PictureMiB,
		"gin_upload_challenge_mib":     config.Get().Gin.Upload.ChallengeMiB,
		"gin_upload_writeup_mib":       config.Get().Gin.Upload.WriteupMiB,
		"gin_trusted_proxies":          config.Get().Gin.TrustedProxies,
		"gin_allowed_origins":          config.Get().Gin.AllowedOrigins,
		"gin_access_log_exclude_paths": config.Get().Gin.AccessLog.ExcludePaths,
		"gin_metrics_allow_ips":        config.Get().Gin.Metrics.AllowIPs,
		"gin_pprof_allow_ips":          config.Get().Gin.PProf.AllowIPs,

		"database_postgres_host":           config.Get().Database.Postgres.Host,
		"database_postgres_port":           config.Get().Database.Postgres.Port,
		"database_postgres_user":           config.Get().Database.Postgres.User,
		"database_postgres_pwd":            "******",
		"database_postgres_db":             config.Get().Database.Postgres.DB,
		"database_postgres_sslmode":        config.Get().Database.Postgres.SSLMode,
		"database_postgres_max_open_conns": config.Get().Database.Postgres.MaxOpenConns,
		"database_postgres_max_idle_conns": config.Get().Database.Postgres.MaxIdleConns,
		"database_log_level":               config.Get().Database.Log.Level,
		"database_slow_threshold":          config.Get().Database.Log.SlowThreshold,

		"valkey_host": config.Get().Valkey.Host,
		"valkey_port": config.Get().Valkey.Port,
		"valkey_pwd":  "******",

		"k8s_namespace":           config.Get().K8S.Namespace,
		"k8s_capture_image":       config.Get().K8S.Capture.Image,
		"k8s_capture_enabled":     config.Get().K8S.Capture.Enabled,
		"k8s_generator_image":     config.Get().K8S.Generator.Image,
		"k8s_generator_pool_size": config.Get().K8S.Generator.PoolSize,
		"k8s_frp_enabled":         config.Get().K8S.Frp.Enabled,
		"k8s_frp_frpc_image":      config.Get().K8S.Frp.FrpcImage,
		"k8s_frp_nginx_image":     config.Get().K8S.Frp.NginxImage,
		"k8s_frp_frps":            maskedFrps,

		"k8s_victim_timeout_pod": config.Get().K8S.Victim.Timeout.Pod,
		"k8s_victim_timeout_vpc": config.Get().K8S.Victim.Timeout.VPC,

		"cheat_ip_exclude":           config.Get().Cheat.IP.Exclude,
		"webhook_allowed_targets":    config.Get().Webhook.AllowedTargets,
		"registration_enabled":       config.Get().Registration.Enabled,
		"registration_default_group": config.Get().Registration.DefaultGroup,
		"geocity_db":                 geocityDBPath,
		"geocity_db_url":             config.Get().GeoCityDB.URL,
		"geocity_db_updated_at":      geocityDBUpdatedAt,
	}
	resp.JSON(ctx, model.SuccessRetVal(data))
}

func UpdateSystem(ctx *gin.Context) {
	var form dto.UpdateSettingForm
	if !bindForm(ctx, &form) {
		return
	}
	ctx.Set(middleware.CTXEventTypeKey, model.UpdateSettingEventType)
	if ret := service.UpdateSystemSettings(db.DB.WithContext(ctx.Request.Context()), form); !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	ctx.Set(middleware.CTXEventSuccessKey, true)
	resp.JSON(ctx, model.SuccessRetVal())
}

func UploadGeoCityDB(ctx *gin.Context) {
	file, err := ctx.FormFile("file")
	if err != nil {
		resp.JSON(ctx, model.FailRetVal(i18n.Response.BadRequest, "Upload", "GeoCityDB", err))
		return
	}
	ctx.Set(middleware.CTXEventTypeKey, model.UploadGeoCityDBEventType)
	path := service.GeoCityDBPath()
	source, err := file.Open()
	if err != nil {
		log.Logger.Warningf("Failed to open GeoCityDB upload: %s", err)
		resp.JSON(ctx, model.FailRetVal(i18n.Common.UnknownError, "GeoCityDB", path, err))
		return
	}
	defer func() { _ = source.Close() }()
	if err = service.InstallGeoCityDB(source); err != nil {
		log.Logger.Warningf("Failed to install GeoCityDB: %s", err)
		resp.JSON(ctx, model.FailRetVal(i18n.Common.UnknownError, "GeoCityDB", path, err))
		return
	}
	updatedAt := ""
	if modified := service.GeoCityDBModifiedAt(); !modified.IsZero() {
		updatedAt = modified.Format(time.RFC3339)
	}
	ctx.Set(middleware.CTXEventSuccessKey, true)
	resp.JSON(ctx, model.SuccessRetVal(gin.H{"geocity_db": path, "geocity_db_updated_at": updatedAt}))
}

func RestartSystem(ctx *gin.Context) {
	ctx.Set(middleware.CTXEventTypeKey, model.RestartSystemEventType)
	proc, err := os.FindProcess(os.Getpid())
	if err != nil {
		resp.JSON(ctx, model.FailRetVal(i18n.Common.UnknownError, "Process", fmt.Sprintf("pid=%d", os.Getpid()), err))
		return
	}
	go func(proc *os.Process) {
		_ = sys.Restart(proc)
	}(proc)
	ctx.Set(middleware.CTXEventSuccessKey, true)
	resp.JSON(ctx, model.SuccessRetVal())
}
