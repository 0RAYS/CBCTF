package router

import (
	"github.com/gin-gonic/gin"

	"CBCTF/internal/middleware"
	"CBCTF/internal/model"
	"CBCTF/internal/resp"
	"CBCTF/internal/service"
)

// GetVictimRunLogs 返回指定靶机实例的启停日志。
func GetVictimRunLogs(ctx *gin.Context) {
	victim := middleware.GetVictim(ctx)
	logs, ret := service.LoadRunLogs(ctx.Request.Context(), victim.RunLogTarget())
	if !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	resp.JSON(ctx, model.SuccessRetVal(gin.H{"logs": logs, "count": len(logs)}))
}

// GetChallengeTestRunLogs 返回某题目后台测试实例的启停日志。
func GetChallengeTestRunLogs(ctx *gin.Context) {
	challenge := middleware.GetChallenge(ctx)
	logs, ret := service.LoadRunLogs(ctx.Request.Context(), model.TestVictimRunLogTarget(challenge.ID))
	if !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	resp.JSON(ctx, model.SuccessRetVal(gin.H{"logs": logs, "count": len(logs)}))
}

// GetGeneratorRunLogs 返回指定生成器实例的启停日志。
func GetGeneratorRunLogs(ctx *gin.Context) {
	generator := middleware.GetGenerator(ctx)
	logs, ret := service.LoadRunLogs(ctx.Request.Context(), generator.RunLogTarget())
	if !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	resp.JSON(ctx, model.SuccessRetVal(gin.H{"logs": logs, "count": len(logs)}))
}

// GetVictimRuns 返回最近的靶机与测试实例运行记录。
func GetVictimRuns(ctx *gin.Context) {
	logs, ret := service.ListRunLogs(ctx.Request.Context(), []string{model.RunKindVictim, model.RunKindTest})
	if !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	resp.JSON(ctx, model.SuccessRetVal(gin.H{"logs": logs, "count": len(logs)}))
}

// GetGeneratorRuns 返回最近的生成器运行记录。
func GetGeneratorRuns(ctx *gin.Context) {
	logs, ret := service.ListRunLogs(ctx.Request.Context(), []string{model.RunKindGenerator})
	if !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	resp.JSON(ctx, model.SuccessRetVal(gin.H{"logs": logs, "count": len(logs)}))
}
