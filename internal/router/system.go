package router

import (
	"fmt"
	"maps"
	"os"
	"path/filepath"

	"github.com/gin-gonic/gin"
	"github.com/oschwald/geoip2-golang/v2"
	"github.com/shirou/gopsutil/net"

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
	if ret := dto.Bind(ctx, &form); !ret.OK {
		resp.JSON(ctx, ret)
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
	maskedFrps := make([]gin.H, len(config.Env.K8S.Frp.Frps))
	for i, frps := range config.Env.K8S.Frp.Frps {
		maskedFrps[i] = gin.H{
			"host":    frps.Host,
			"port":    frps.Port,
			"allowed": frps.Allowed,
		}
	}
	geocityDBPath := filepath.Join(config.Env.Path, "GeoLite2-City.mmdb")
	if _, err := os.Stat(geocityDBPath); err != nil {
		geocityDBPath = ""
	}
	data := gin.H{
		"host": config.Env.Host,
		"path": config.Env.Path,

		"asyncq_log_level":              config.Env.AsyncQ.Log.Level,
		"asyncq_victim_concurrency":     config.Env.AsyncQ.Queues.Victim,
		"asyncq_traffic_concurrency":    config.Env.AsyncQ.Queues.Traffic,
		"asyncq_generator_concurrency":  config.Env.AsyncQ.Queues.Generator,
		"asyncq_attachment_concurrency": config.Env.AsyncQ.Queues.Attachment,
		"asyncq_email_concurrency":      config.Env.AsyncQ.Queues.Email,
		"asyncq_webhook_concurrency":    config.Env.AsyncQ.Queues.Webhook,
		"asyncq_image_concurrency":      config.Env.AsyncQ.Queues.Image,

		"gin_mode":                config.Env.Gin.Mode,
		"gin_host":                config.Env.Gin.Host,
		"gin_port":                config.Env.Gin.Port,
		"gin_upload_picture":      config.Env.Gin.Upload.Picture,
		"gin_upload_challenge":    config.Env.Gin.Upload.Challenge,
		"gin_upload_writeup":      config.Env.Gin.Upload.Writeup,
		"gin_proxies":             config.Env.Gin.Proxies,
		"gin_ratelimit_global":    config.Env.Gin.RateLimit.Global,
		"gin_ratelimit_whitelist": config.Env.Gin.RateLimit.Whitelist,
		"gin_origins":             config.Env.Gin.Origins,
		"gin_log_whitelist":       config.Env.Gin.Log.Whitelist,
		"gin_metrics_whitelist":   config.Env.Gin.Metrics.Whitelist,
		"gin_pprof_whitelist":     config.Env.Gin.PProf.Whitelist,

		"gorm_postgres_host":    config.Env.Gorm.Postgres.Host,
		"gorm_postgres_port":    config.Env.Gorm.Postgres.Port,
		"gorm_postgres_user":    config.Env.Gorm.Postgres.User,
		"gorm_postgres_pwd":     "******",
		"gorm_postgres_db":      config.Env.Gorm.Postgres.DB,
		"gorm_postgres_sslmode": config.Env.Gorm.Postgres.SSLMode,
		"gorm_postgres_mxopen":  config.Env.Gorm.Postgres.MaxOpenConns,
		"gorm_postgres_mxidle":  config.Env.Gorm.Postgres.MaxIdleConns,
		"gorm_log_level":        config.Env.Gorm.Log.Level,
		"gorm_slow_threshold":   config.Env.Gorm.Log.SlowThreshold,

		"redis_host": config.Env.Redis.Host,
		"redis_port": config.Env.Redis.Port,
		"redis_pwd":  "******",

		"k8s_namespace":           config.Env.K8S.Namespace,
		"k8s_capture_image":       config.Env.K8S.Capture.Image,
		"k8s_capture_enabled":     config.Env.K8S.Capture.Enabled,
		"k8s_generator_image":     config.Env.K8S.Generator.Image,
		"k8s_generator_pool_size": config.Env.K8S.Generator.PoolSize,
		"k8s_frp_on":              config.Env.K8S.Frp.On,
		"k8s_frp_frpc":            config.Env.K8S.Frp.FrpcImage,
		"k8s_frp_nginx":           config.Env.K8S.Frp.NginxImage,
		"k8s_frp_frps":            maskedFrps,

		"k8s_victim_timeout_pod": config.Env.K8S.Victim.Timeout.Pod,
		"k8s_victim_timeout_vpc": config.Env.K8S.Victim.Timeout.VPC,

		"cheat_ip_whitelist":         config.Env.Cheat.IP.Whitelist,
		"webhook_whitelist":          config.Env.Webhook.Whitelist,
		"registration_enabled":       config.Env.Registration.Enabled,
		"registration_default_group": config.Env.Registration.DefaultGroup,
		"geocity_db":                 geocityDBPath,
	}
	resp.JSON(ctx, model.SuccessRetVal(data))
}

func UpdateSystem(ctx *gin.Context) {
	var form dto.UpdateSettingForm
	if ret := dto.Bind(ctx, &form); !ret.OK {
		resp.JSON(ctx, ret)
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
	path := filepath.Join(config.Env.Path, "GeoLite2-City.mmdb")
	if err = ctx.SaveUploadedFile(file, path); err != nil {
		log.Logger.Warningf("Failed to save GeoCityDB: %s", err)
		resp.JSON(ctx, model.FailRetVal(i18n.Common.UnknownError, "GeoCityDB", path, err))
		return
	}
	reader, err := geoip2.Open(path)
	if err != nil {
		_ = os.Remove(path)
		log.Logger.Warningf("Failed to load GeoCityDB: %s", err)
		resp.JSON(ctx, model.FailRetVal(i18n.Common.UnknownError, "GeoCityDB", path, err))
		return
	}
	_ = reader.Close()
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
