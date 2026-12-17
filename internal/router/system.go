package router

import (
	"fmt"
	"maps"
	"os"
	"path/filepath"

	"github.com/gin-gonic/gin"
	"github.com/oschwald/geoip2-golang/v2"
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
	maskedFrps := make([]config.FrpsConfig, len(config.Env.K8S.Frp.Frps))
	for i, frps := range config.Env.K8S.Frp.Frps {
		frps.Token = ""
		maskedFrps[i] = frps
	}
	geocityDBPath := filepath.Join(config.DataDir, "GeoLite2-City.mmdb")
	if _, err := os.Stat(geocityDBPath); err != nil {
		geocityDBPath = ""
	}
	data := gin.H{
		"public_url": config.Env.PublicURL,

		"asynq_log_level":              config.Env.Asynq.Log.Level,
		"asynq_victim_concurrency":     config.Env.Asynq.Concurrency.Victim,
		"asynq_traffic_concurrency":    config.Env.Asynq.Concurrency.Traffic,
		"asynq_generator_concurrency":  config.Env.Asynq.Concurrency.Generator,
		"asynq_attachment_concurrency": config.Env.Asynq.Concurrency.Attachment,
		"asynq_email_concurrency":      config.Env.Asynq.Concurrency.Email,
		"asynq_webhook_concurrency":    config.Env.Asynq.Concurrency.Webhook,
		"asynq_image_concurrency":      config.Env.Asynq.Concurrency.Image,

		"gin_mode":                     config.Env.Gin.Mode,
		"gin_host":                     config.Env.Gin.Host,
		"gin_port":                     config.Env.Gin.Port,
		"gin_upload_picture_mib":       config.Env.Gin.Upload.PictureMiB,
		"gin_upload_challenge_mib":     config.Env.Gin.Upload.ChallengeMiB,
		"gin_upload_writeup_mib":       config.Env.Gin.Upload.WriteupMiB,
		"gin_trusted_proxies":          config.Env.Gin.TrustedProxies,
		"gin_allowed_origins":          config.Env.Gin.AllowedOrigins,
		"gin_access_log_exclude_paths": config.Env.Gin.AccessLog.ExcludePaths,
		"gin_metrics_allow_ips":        config.Env.Gin.Metrics.AllowIPs,
		"gin_pprof_allow_ips":          config.Env.Gin.PProf.AllowIPs,

		"database_postgres_host":           config.Env.Database.Postgres.Host,
		"database_postgres_port":           config.Env.Database.Postgres.Port,
		"database_postgres_user":           config.Env.Database.Postgres.User,
		"database_postgres_pwd":            "******",
		"database_postgres_db":             config.Env.Database.Postgres.DB,
		"database_postgres_sslmode":        config.Env.Database.Postgres.SSLMode,
		"database_postgres_max_open_conns": config.Env.Database.Postgres.MaxOpenConns,
		"database_postgres_max_idle_conns": config.Env.Database.Postgres.MaxIdleConns,
		"database_log_level":               config.Env.Database.Log.Level,
		"database_slow_threshold":          config.Env.Database.Log.SlowThreshold,

		"valkey_host": config.Env.Valkey.Host,
		"valkey_port": config.Env.Valkey.Port,
		"valkey_pwd":  "******",

		"k8s_namespace":           config.Env.K8S.Namespace,
		"k8s_capture_image":       config.Env.K8S.Capture.Image,
		"k8s_capture_enabled":     config.Env.K8S.Capture.Enabled,
		"k8s_generator_image":     config.Env.K8S.Generator.Image,
		"k8s_generator_pool_size": config.Env.K8S.Generator.PoolSize,
		"k8s_frp_enabled":         config.Env.K8S.Frp.Enabled,
		"k8s_frp_frpc_image":      config.Env.K8S.Frp.FrpcImage,
		"k8s_frp_nginx_image":     config.Env.K8S.Frp.NginxImage,
		"k8s_frp_frps":            maskedFrps,

		"k8s_victim_timeout_pod": config.Env.K8S.Victim.Timeout.Pod,
		"k8s_victim_timeout_vpc": config.Env.K8S.Victim.Timeout.VPC,

		"cheat_ip_exclude":           config.Env.Cheat.IP.Exclude,
		"webhook_allowed_targets":    config.Env.Webhook.AllowedTargets,
		"registration_enabled":       config.Env.Registration.Enabled,
		"registration_default_group": config.Env.Registration.DefaultGroup,
		"geocity_db":                 geocityDBPath,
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
	path := filepath.Join(config.DataDir, "GeoLite2-City.mmdb")
	tempPath, err := saveUploadedTemp(file, path)
	if err != nil {
		log.Logger.Warningf("Failed to save GeoCityDB: %s", err)
		resp.JSON(ctx, model.FailRetVal(i18n.Common.UnknownError, "GeoCityDB", path, err))
		return
	}
	defer func() { _ = os.Remove(tempPath) }()
	reader, err := geoip2.Open(tempPath)
	if err != nil {
		log.Logger.Warningf("Failed to load GeoCityDB: %s", err)
		resp.JSON(ctx, model.FailRetVal(i18n.Common.UnknownError, "GeoCityDB", path, err))
		return
	}
	_ = reader.Close()
	if err = os.Rename(tempPath, path); err != nil {
		log.Logger.Warningf("Failed to replace GeoCityDB: %s", err)
		resp.JSON(ctx, model.FailRetVal(i18n.Common.UnknownError, "GeoCityDB", path, err))
		return
	}
	ctx.Set(middleware.CTXEventSuccessKey, true)
	resp.JSON(ctx, model.SuccessRetVal())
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
