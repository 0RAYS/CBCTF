package router

import (
	"fmt"
	"net/http"
	"net/url"
	"slices"
	"strings"

	"github.com/gin-gonic/gin"

	"CBCTF/internal/config"
	"CBCTF/internal/db"
	"CBCTF/internal/dto"
	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/middleware"
	"CBCTF/internal/model"
	"CBCTF/internal/oa"
	"CBCTF/internal/prometheus"
	"CBCTF/internal/redis"
	"CBCTF/internal/resp"
	"CBCTF/internal/service"
	"CBCTF/internal/utils"
)

func authCookiePolicy(ctx *gin.Context) (bool, http.SameSite) {
	secure := strings.HasPrefix(config.Env.Host, "https://")
	sameSite := http.SameSiteLaxMode
	origin := ctx.GetHeader("Origin")
	publicURL, err := url.Parse(config.Env.Host)
	if err == nil && origin != "" &&
		utils.NormalizeOrigin(origin) != utils.NormalizeOrigin(publicURL.Scheme+"://"+publicURL.Host) &&
		slices.Contains(utils.NormalizeOrigins(config.Env.Gin.Origins), utils.NormalizeOrigin(origin)) {
		sameSite = http.SameSiteNoneMode
	}
	return secure || sameSite == http.SameSiteNoneMode, sameSite
}

// Same-origin HTTP must not receive a Secure cookie just because its Origin is allowed.
func setAuthCookie(ctx *gin.Context, token string) {
	secure, sameSite := authCookiePolicy(ctx)
	http.SetCookie(ctx.Writer, &http.Cookie{
		Name:     middleware.TokenCookieName,
		Value:    token,
		MaxAge:   int(utils.TokenTTL.Seconds()),
		Path:     "/",
		Secure:   secure,
		HttpOnly: true,
		SameSite: sameSite,
	})
}

// issueToken signs the login token of the user and aborts the request when the
// token cannot be issued.
func issueToken(ctx *gin.Context, user model.User) (string, bool) {
	token, err := utils.GenerateToken(user.ID, user.Name, config.Env.Gin.JWT.Secret, user.TokenGeneration)
	if err != nil {
		log.Logger.Warningf("Failed to generate token: %s", err)
		resp.JSON(ctx, model.FailRetVal(i18n.Common.UnknownError, "Token", fmt.Sprintf("user_id=%d", user.ID), err))
		return "", false
	}
	return token, true
}

func GetCaptcha(ctx *gin.Context) {
	id, image, answer, err := utils.GenerateCaptcha()
	if err != nil {
		log.Logger.Warningf("Failed to generate captcha: %s", err)
		resp.JSON(ctx, model.FailRetVal(i18n.Common.UnknownError, "Captcha", "", err))
		return
	}
	if ret := redis.SetCaptchaAnswer(ctx.Request.Context(), id, answer); !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	resp.JSON(ctx, model.SuccessRetVal(gin.H{"id": id, "image": image}))
}

func Register(ctx *gin.Context) {
	if !config.Env.Registration.Enabled {
		resp.JSON(ctx, model.FailRetVal(i18n.Model.User.NotAllowedRegister, "User", "", nil))
		return
	}
	var form dto.RegisterForm
	if ret := dto.Bind(ctx, &form); !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	if ret := redis.VerifyCaptcha(ctx.Request.Context(), form.CaptchaID, form.Captcha); !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	ctx.Set(middleware.CTXEventTypeKey, model.RegisterEventType)
	user, ret := service.RegisterUser(db.DB.WithContext(ctx.Request.Context()), form)
	if !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	if ret = service.SendEmail(user); !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	token, ok := issueToken(ctx, user)
	if !ok {
		return
	}
	ctx.Set("Self", user)
	log.Logger.Infof("%s:%d register", user.Name, user.ID)
	setAuthCookie(ctx, token)
	prometheus.RecordUserRegister(oa.LocalProvider)
	ctx.Set(middleware.CTXEventSuccessKey, true)
	resp.JSON(ctx, model.SuccessRetVal(resp.GetUserResp(service.BuildUserView(db.DB.WithContext(ctx.Request.Context()), user, false), false)))
}

func Login(ctx *gin.Context) {
	var form dto.LoginForm
	if ret := dto.Bind(ctx, &form); !ret.OK {
		prometheus.RecordUserLogin(oa.LocalProvider, false)
		resp.JSON(ctx, ret)
		return
	}
	if form.CaptchaID == "" || form.Captcha == "" {
		prometheus.RecordUserLogin(oa.LocalProvider, false)
		resp.JSON(ctx, model.FailRetVal(i18n.Model.User.CaptchaRequired, "Captcha", "", nil))
		return
	}
	if ret := redis.VerifyCaptcha(ctx.Request.Context(), form.CaptchaID, form.Captcha); !ret.OK {
		prometheus.RecordUserLogin(oa.LocalProvider, false)
		resp.JSON(ctx, ret)
		return
	}
	ctx.Set(middleware.CTXEventTypeKey, model.LoginEventType)
	user, ret := service.VerifyUser(db.DB.WithContext(ctx.Request.Context()), form)
	if !ret.OK {
		prometheus.RecordUserLogin(oa.LocalProvider, false)
		resp.JSON(ctx, ret)
		return
	}
	token, ok := issueToken(ctx, user)
	if !ok {
		return
	}
	ctx.Set("Self", user)
	log.Logger.Infof("%s:%d login", user.Name, user.ID)
	setAuthCookie(ctx, token)
	prometheus.RecordUserLogin(oa.LocalProvider, true)
	ctx.Set(middleware.CTXEventSuccessKey, true)
	resp.JSON(ctx, model.SuccessRetVal(resp.GetUserResp(service.BuildUserView(db.DB.WithContext(ctx.Request.Context()), user, false), false)))
}

func Logout(ctx *gin.Context) {
	ctx.Set(middleware.CTXEventTypeKey, model.LogoutEventType)
	secure, sameSite := authCookiePolicy(ctx)
	http.SetCookie(ctx.Writer, &http.Cookie{
		Name:     middleware.TokenCookieName,
		Value:    "",
		MaxAge:   -1,
		Path:     "/",
		Secure:   secure,
		HttpOnly: true,
		SameSite: sameSite,
	})
	ctx.Set(middleware.CTXEventSuccessKey, true)
	resp.JSON(ctx, model.SuccessRetVal())
}

// ForgotPassword 接收邮箱地址，发送密码重置链接
func ForgotPassword(ctx *gin.Context) {
	var form dto.ForgotPasswordForm
	if ret := dto.Bind(ctx, &form); !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	if ret := redis.VerifyCaptcha(ctx.Request.Context(), form.CaptchaID, form.Captcha); !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	// 无论邮箱是否存在均返回成功，防止用户枚举
	if ret := service.SendPasswordResetEmail(db.DB.WithContext(ctx.Request.Context()), form); !ret.OK {
		log.Logger.Warningf("Failed to send password reset email: %v", ret)
	}
	resp.JSON(ctx, model.SuccessRetVal())
}

// ResetPassword 验证重置 token 并设置新密码，同时将邮箱置为已验证
func ResetPassword(ctx *gin.Context) {
	var form dto.ResetPasswordForm
	if ret := dto.Bind(ctx, &form); !ret.OK {
		prometheus.RecordPasswordReset(false)
		resp.JSON(ctx, ret)
		return
	}
	ret := service.ResetUserPassword(db.DB.WithContext(ctx.Request.Context()), form)
	if !ret.OK {
		prometheus.RecordPasswordReset(false)
		resp.JSON(ctx, ret)
		return
	}
	log.Logger.Info("Password reset via email token")
	prometheus.RecordPasswordReset(true)
	resp.JSON(ctx, model.SuccessRetVal())
}
