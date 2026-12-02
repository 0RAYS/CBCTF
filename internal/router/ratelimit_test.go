package router

import (
	"testing"

	"CBCTF/internal/model"
)

// 每个声明了默认频率限制的路由都要真实存在, 路由改名后留下的旧声明会一直挂着。
func TestDefaultRouteRateLimitsMatchRegisteredRoutes(t *testing.T) {
	engine := newRouteTestEngine(t)
	registered := make(map[string]struct{})
	for _, route := range engine.Routes() {
		registered[model.RouteKey(route.Method, route.Path)] = struct{}{}
	}
	for _, routeLimit := range model.RouteRateLimits {
		key := model.RouteKey(routeLimit.Method, routeLimit.Path)
		if _, ok := registered[key]; !ok {
			t.Errorf("the default rate limit of %s matches no registered route", key)
		}
	}
}

// 声明了默认频率限制的路由都要在频率限制中间件之后注册, 否则限制不会生效。
func TestDefaultRouteRateLimitsAreCoveredByTheMiddleware(t *testing.T) {
	newRouteTestEngine(t)
	covered := make(map[string]struct{})
	for _, route := range limitedRoutes {
		covered[model.RouteKey(route.Method, route.Path)] = struct{}{}
	}
	for _, routeLimit := range model.RouteRateLimits {
		key := model.RouteKey(routeLimit.Method, routeLimit.Path)
		if _, ok := covered[key]; !ok {
			t.Errorf("the route %s is not rate limited", key)
		}
	}
}
