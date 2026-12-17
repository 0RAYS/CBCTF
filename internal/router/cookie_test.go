package router

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"

	"CBCTF/internal/config"
	"CBCTF/internal/i18n"
	"CBCTF/internal/utils"
)

func TestAuthCookieOriginPolicy(t *testing.T) {
	i18n.Init()
	previous := config.Get()
	t.Cleanup(func() { config.Set(previous) })
	for _, test := range []struct {
		name, host, origin string
		origins            []string
		secure             bool
		sameSite           http.SameSite
	}{
		{name: "chart HTTP", host: "http://cbctf.local", origin: "http://cbctf.local", origins: []string{"http://cbctf.local"}, secure: false, sameSite: http.SameSiteLaxMode},
		{name: "same-origin HTTPS", host: "https://ctf.example.com", origin: "https://ctf.example.com", origins: []string{"https://ctf.example.com"}, secure: true, sameSite: http.SameSiteLaxMode},
		{name: "cross-origin HTTPS", host: "https://ctf.example.com", origin: "https://api.example.com", origins: []string{"https://api.example.com"}, secure: true, sameSite: http.SameSiteNoneMode},
		{name: "cross-origin HTTPS with trailing slash", host: "https://ctf.example.com", origin: "https://api.example.com", origins: []string{"https://api.example.com/"}, secure: true, sameSite: http.SameSiteNoneMode},
		{name: "no Origin", host: "http://cbctf.local", origin: "", origins: []string{"http://cbctf.local"}, secure: false, sameSite: http.SameSiteLaxMode},
	} {
		t.Run(test.name, func(t *testing.T) {
			config.Set(&config.Config{PublicURL: test.host})
			config.Get().Gin.AllowedOrigins = test.origins
			for _, logout := range []bool{false, true} {
				recorder := httptest.NewRecorder()
				ctx, _ := gin.CreateTestContext(recorder)
				ctx.Request = httptest.NewRequest(http.MethodPost, "/login", nil)
				ctx.Request.Header.Set("Origin", test.origin)
				if logout {
					Logout(ctx)
				} else {
					setAuthCookie(ctx, "token")
				}
				cookies := recorder.Result().Cookies()
				if len(cookies) != 1 || cookies[0].Secure != test.secure || cookies[0].SameSite != test.sameSite {
					t.Fatalf("logout=%v: unexpected cookies: %+v", logout, cookies)
				}
				// 登录 cookie 的有效期必须覆盖令牌有效期, 否则令牌仍然有效时用户也会被登出。
				if !logout && cookies[0].MaxAge != int(utils.TokenTTL.Seconds()) {
					t.Fatalf("unexpected cookie max age: %d", cookies[0].MaxAge)
				}
			}
		})
	}
}
