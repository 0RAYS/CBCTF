package router

import (
	"github.com/gin-gonic/gin"
	prom "github.com/prometheus/client_golang/prometheus"
	"github.com/prometheus/client_golang/prometheus/collectors"
	"github.com/prometheus/client_golang/prometheus/promhttp"

	"CBCTF/internal/middleware"
	"CBCTF/internal/prometheus"
	"CBCTF/internal/task"
)

func RegisterMetricsRouter(router *gin.Engine) {
	// 不使用默认 registry, 防止重启时重复注册导致 panic
	var (
		registry                   = prom.NewRegistry()
		registerer prom.Registerer = registry
		gatherer   prom.Gatherer   = registry
	)

	// 注册 DB 驱动的自定义 Collector
	registerer.MustRegister(prometheus.NewCTFCollector())
	registerer.MustRegister(prometheus.NewGormCollector())
	registerer.MustRegister(prometheus.NewPostgresCollector())
	registerer.MustRegister(prometheus.NewRedisCollector())
	registerer.MustRegister(prometheus.NewBuildCollector())
	registerer.MustRegister(prometheus.NewDependencyCollector())
	registerer.MustRegister(task.NewQueueCollector())

	// 注册 HTTP 基础指标
	registerer.MustRegister(prometheus.HttpRequestsTotal)
	registerer.MustRegister(prometheus.HttpRequestDuration)
	registerer.MustRegister(prometheus.HttpResponseSize)
	registerer.MustRegister(prometheus.HttpRequestSize)
	registerer.MustRegister(prometheus.HttpPanicsTotal)
	registerer.MustRegister(prometheus.InFlightRequests)

	// 注册 CTF 业务事件指标
	registerer.MustRegister(prometheus.FlagSubmissionsTotal)
	registerer.MustRegister(prometheus.FlagSolveDuration)
	registerer.MustRegister(prometheus.BloodTotal)
	registerer.MustRegister(prometheus.UserRegistrationTotal)
	registerer.MustRegister(prometheus.UserLoginTotal)
	registerer.MustRegister(prometheus.PasswordResetTotal)
	registerer.MustRegister(prometheus.FileUploadTotal)
	registerer.MustRegister(prometheus.FileUploadSize)
	registerer.MustRegister(prometheus.EmailSentTotal)
	registerer.MustRegister(prometheus.WebhookDeliveriesTotal)
	registerer.MustRegister(prometheus.WebhookDeliveryDuration)
	registerer.MustRegister(prometheus.RateLimitHits)
	registerer.MustRegister(prometheus.CheatDetectionsTotal)
	registerer.MustRegister(prometheus.CheatReviewsTotal)

	// 注册靶机与 Kubernetes 指标
	registerer.MustRegister(prometheus.VictimTransitionsTotal)
	registerer.MustRegister(prometheus.VictimLifecycleDuration)
	registerer.MustRegister(prometheus.VictimReadinessFailuresTotal)
	registerer.MustRegister(prometheus.K8sOperationErrorsTotal)

	// 注册 Cron Job 指标
	registerer.MustRegister(prometheus.CronJobDuration)
	registerer.MustRegister(prometheus.CronJobRunsTotal)

	// 注册异步任务指标
	registerer.MustRegister(prometheus.TaskEnqueuedTotal)
	registerer.MustRegister(prometheus.TaskProcessedTotal)
	registerer.MustRegister(prometheus.TaskProcessingDuration)
	registerer.MustRegister(prometheus.TaskRetriesTotal)
	registerer.MustRegister(prometheus.TaskQueueDepth)
	registerer.MustRegister(prometheus.TaskQueueLatency)
	registerer.MustRegister(prometheus.TaskQueueMemory)

	// 注册 Valkey/Redis 指标
	registerer.MustRegister(prometheus.RedisCommandDuration)
	registerer.MustRegister(prometheus.RedisCommandErrorsTotal)

	// 注册 Go 运行时指标
	registerer.MustRegister(collectors.NewGoCollector())
	registerer.MustRegister(collectors.NewProcessCollector(collectors.ProcessCollectorOpts{}))

	router.GET("/metrics", middleware.MetricsWhitelist, gin.WrapH(promhttp.InstrumentMetricHandler(
		registerer, promhttp.HandlerFor(gatherer, promhttp.HandlerOpts{}),
	)))
}
