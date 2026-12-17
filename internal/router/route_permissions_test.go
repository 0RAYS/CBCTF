package router

import (
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"

	"CBCTF/internal/config"
	"CBCTF/internal/db"
	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
)

// publicRoutes 是免鉴权的路由,其余路由都要在 RoutePermissions 里声明权限,
// 否则 CheckPermission 会把请求全部拒掉。
var publicRoutes = map[string]bool{
	"GET /":                      true,
	"GET /assets":                true,
	"GET /branding":              true,
	"GET /captcha":               true,
	"GET /config":                true,
	"GET /contests":              true,
	"GET /health":                true,
	"GET /metrics":               true,
	"GET /oauth":                 true,
	"GET /oauth/token":           true,
	"GET /oauth/:oauth":          true,
	"GET /oauth/:oauth/callback": true,
	"GET /pictures/:fileID":      true,
	"GET /platform/*filepath":    true,
	"HEAD /platform/*filepath":   true,
	"GET /stats":                 true,
	"POST /login":                true,
	"POST /password/forgot":      true,
	"POST /password/reset":       true,
	"POST /register":             true,
	"POST /verify":               true,
	"DELETE /logout":             true,
}

// publicRoutePrefixes 是免鉴权的路由前缀。
var publicRoutePrefixes = []string{"/debug/pprof"}

// newRouteTestEngine 构造一个注册了全部路由的引擎。
// 路由注册只需要一个连不上的数据库,OAuth 提供方的预取失败后不影响注册。
func newRouteTestEngine(t *testing.T) *gin.Engine {
	t.Helper()
	log.Init()
	i18n.Init()
	previousEnv := config.Get()
	config.Init("")
	previousDB := db.DB
	db.DB, _ = gorm.Open(
		postgres.New(postgres.Config{DSN: "postgres://cbctf:cbctf@127.0.0.1:1/cbctf"}),
		&gorm.Config{DisableAutomaticPing: true},
	)
	t.Cleanup(func() {
		config.Set(previousEnv)
		db.DB = previousDB
	})
	return Init()
}

func isPublicRoute(method, path string) bool {
	if publicRoutes[method+" "+path] {
		return true
	}
	for _, prefix := range publicRoutePrefixes {
		if strings.HasPrefix(path, prefix) {
			return true
		}
	}
	return false
}

// 需要鉴权的路由都要有权限声明,少了声明的路由对任何人都返回 403。
func TestProtectedRoutesDeclareTheirPermission(t *testing.T) {
	engine := newRouteTestEngine(t)
	for _, route := range engine.Routes() {
		if isPublicRoute(route.Method, route.Path) {
			continue
		}
		key := route.Method + " " + route.Path
		if _, ok := model.RoutePermissions[key]; !ok {
			t.Errorf("route %s has no permission in RoutePermissions", key)
		}
	}
}

// 权限声明都要对应一个真实存在的路由,路由改名后留下的旧声明会一直挂着。
func TestPermissionEntriesMatchRegisteredRoutes(t *testing.T) {
	engine := newRouteTestEngine(t)
	registered := make(map[string]struct{})
	for _, route := range engine.Routes() {
		registered[route.Method+" "+route.Path] = struct{}{}
	}
	for key := range model.RoutePermissions {
		if _, ok := registered[key]; !ok {
			t.Errorf("RoutePermissions entry %s matches no registered route", key)
		}
	}
}
