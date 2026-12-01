package router

import (
	"github.com/gin-gonic/gin"

	"CBCTF/internal/db"
	"CBCTF/internal/middleware"
	"CBCTF/internal/model"
	"CBCTF/internal/resp"
	"CBCTF/internal/service"
)

func GetTestChallengeStatus(ctx *gin.Context) {
	status := service.GetTestChallengeStatus(
		db.DB.WithContext(ctx.Request.Context()),
		middleware.GetChallenge(ctx),
	)
	resp.JSON(ctx, model.SuccessRetVal(resp.GetChallengeStatusResp(status)))
}

func StartTestVictim(ctx *gin.Context) {
	ctx.Set(middleware.CTXEventTypeKey, model.StartVictimEventType)
	challenge := middleware.GetChallenge(ctx)
	selfID := middleware.GetSelf(ctx).ID
	tx := db.DB.WithContext(ctx.Request.Context())
	ret := service.StartVictim(tx, service.VictimStart{UserID: selfID, ChallengeID: challenge.ID})
	if ret.OK {
		ctx.Set(middleware.CTXEventSuccessKey, true)
	}
	resp.JSON(ctx, ret)
}

func StopTestVictim(ctx *gin.Context) {
	ctx.Set(middleware.CTXEventTypeKey, model.StopVictimEventType)
	ret := service.StopTestVictim(
		db.DB.WithContext(ctx.Request.Context()),
		middleware.GetChallenge(ctx),
	)
	if !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	ctx.Set(middleware.CTXEventSuccessKey, true)
	resp.JSON(ctx, ret)
}
