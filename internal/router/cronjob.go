package router

import (
	"github.com/gin-gonic/gin"

	"CBCTF/internal/cron"
	"CBCTF/internal/db"
	"CBCTF/internal/dto"
	"CBCTF/internal/middleware"
	"CBCTF/internal/model"
	"CBCTF/internal/resp"
	"CBCTF/internal/service"
)

func GetCronJobs(ctx *gin.Context) {
	var form dto.ListModelsForm
	if ret := dto.Bind(ctx, &form); !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	cronJobs, count, ret := service.ListCronJobs(db.DB.WithContext(ctx.Request.Context()), form)
	if !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	data := make([]gin.H, 0, len(cronJobs))
	for _, cronJob := range cronJobs {
		data = append(data, cronJobResp(cronJob))
	}
	resp.JSON(ctx, model.SuccessRetVal(gin.H{"cronjobs": data, "count": count}))
}

func GetCronJob(ctx *gin.Context) {
	resp.JSON(ctx, model.SuccessRetVal(cronJobResp(middleware.GetCronJob(ctx))))
}

func UpdateCronJob(ctx *gin.Context) {
	var form dto.UpdateCronJobForm
	if ret := dto.Bind(ctx, &form); !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	ctx.Set(middleware.CTXEventTypeKey, model.UpdateCronJobEventType)
	cronJob, ret := service.UpdateCronJob(db.DB.WithContext(ctx.Request.Context()), middleware.GetCronJob(ctx), form)
	if !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	if form.Schedule != nil {
		if ret = cron.ReloadCronJob(cronJob.Name); !ret.OK {
			resp.JSON(ctx, ret)
			return
		}
	}
	ctx.Set(middleware.CTXEventSuccessKey, true)
	resp.JSON(ctx, model.SuccessRetVal(cronJobResp(cronJob)))
}

// cronJobResp adds the live execution state of the task to its payload.
func cronJobResp(cronJob model.CronJob) gin.H {
	payload := resp.GetCronJobResp(cronJob)
	payload["running"] = cron.IsRunning(cronJob.Name)
	return payload
}

// RunCronJob 立即执行一次定时任务
func RunCronJob(ctx *gin.Context) {
	ctx.Set(middleware.CTXEventTypeKey, model.RunCronJobEventType)
	ret := cron.RunNow(middleware.GetCronJob(ctx).Name)
	ctx.Set(middleware.CTXEventSuccessKey, ret.OK)
	resp.JSON(ctx, ret)
}
