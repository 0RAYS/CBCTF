package middleware

import (
	"fmt"
	"strconv"
	"strings"

	"github.com/gin-gonic/gin"

	"CBCTF/internal/config"
	"CBCTF/internal/db"
	"CBCTF/internal/i18n"
	"CBCTF/internal/model"
	"CBCTF/internal/resp"
	"CBCTF/internal/utils"
)

const TokenCookieName = "CBCTF_TOKEN"

// CheckAuth 是否登录, 用户是否被 ban
func CheckAuth(ctx *gin.Context) {
	token := requestToken(ctx)
	if token == "" {
		resp.AbortJSON(ctx, model.FailRetVal(i18n.Response.Unauthorized, "Token", "", nil))
		return
	}
	claims, err := utils.ParseToken(token, config.Get().Gin.JWT.Secret)
	if err != nil {
		resp.AbortJSON(ctx, model.FailRetVal(i18n.Response.Unauthorized, "Token", "", err))
		return
	}
	user, ret := db.InitUserRepo(db.DB.WithContext(ctx.Request.Context())).GetByID(claims.UserID)
	if !ret.OK {
		resp.AbortJSON(ctx, ret)
		return
	}
	if claims.Gen != strconv.FormatUint(user.TokenGeneration, 10) {
		resp.AbortJSON(ctx, model.FailRetVal(i18n.Response.Unauthorized, "Token", fmt.Sprintf("user_id=%d", user.ID), nil))
		return
	}
	if user.Banned {
		resp.AbortJSON(ctx, model.FailRetVal(i18n.Response.Forbidden, "User", fmt.Sprintf("user_id=%d", user.ID), nil))
		return
	}
	ctx.Set("Self", user)
	ctx.Next()
}

// GetSelf 获取当前登录 admin 或 user
func GetSelf(ctx *gin.Context) model.User {
	self, ok := ctx.Get("Self")
	if !ok || self == nil {
		return model.User{}
	}
	return self.(model.User)
}

// requestToken 读取请求携带的令牌, 优先取 httpOnly Cookie, 再回退到 Authorization 请求头。
func requestToken(ctx *gin.Context) string {
	if cookie, err := ctx.Cookie(TokenCookieName); err == nil && cookie != "" {
		return cookie
	}
	auth := strings.Fields(ctx.GetHeader("Authorization"))
	if len(auth) == 2 && auth[0] == "Bearer" {
		return auth[1]
	}
	return ""
}

// requestUserID 返回请求令牌所属的用户。限流中间件跑在鉴权之前, 所以自己解析令牌。
func requestUserID(ctx *gin.Context) uint {
	token := requestToken(ctx)
	if token == "" {
		return 0
	}
	claims, err := utils.ParseToken(token, config.Get().Gin.JWT.Secret)
	if err != nil {
		return 0
	}
	return claims.UserID
}

// CheckCaptain 检查是否为队伍队长, 要求 uri 中必须包含 contestID, admin 路由不能使用
func CheckCaptain(ctx *gin.Context) {
	team := GetTeam(ctx)
	if team.CaptainID != GetSelf(ctx).ID {
		resp.AbortJSON(ctx, model.FailRetVal(i18n.Response.Forbidden, "Team", fmt.Sprintf("team_id=%d", team.ID), nil))
		return
	}
	ctx.Next()
}

// CheckVerified 检查邮箱是否已验证
func CheckVerified(ctx *gin.Context) {
	if !GetSelf(ctx).Verified {
		resp.AbortJSON(ctx, model.FailRetVal(i18n.Model.User.UnverifiedEmail, "User", fmt.Sprintf("user_id=%d", GetSelf(ctx).ID), nil))
		return
	}
	ctx.Next()
}

// CheckBanned 检查队伍是否被封禁
func CheckBanned(ctx *gin.Context) {
	team := GetTeam(ctx)
	if team.Banned {
		resp.AbortJSON(ctx, model.FailRetVal(i18n.Response.Forbidden, "Team", fmt.Sprintf("team_id=%d", team.ID), nil))
		return
	}
	ctx.Next()
}
