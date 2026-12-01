package router

import (
	"testing"

	"CBCTF/internal/model"
)

func TestRunLogRoutesRequireTheirOwnPermission(t *testing.T) {
	global, ok := model.RoutePermissions["GET /admin/victims/run-logs"]
	if !ok || global == "" {
		t.Fatal("the system-wide run log route has no permission")
	}
	contest, ok := model.RoutePermissions["GET /admin/contests/:contestID/victims/:victimID/run-logs"]
	if !ok || contest == "" {
		t.Fatal("the contest run log route has no permission")
	}
	if global == contest {
		t.Fatalf("the system-wide and the contest run log share the permission %s", global)
	}
}

func TestRunLogRoutesOfEveryTargetAreRegistered(t *testing.T) {
	routes := []string{
		"GET /admin/victims/run-logs",
		"GET /admin/generators/run-logs",
		"GET /admin/victims/:victimID/run-logs",
		"GET /admin/challenges/:challengeID/test/run-logs",
		"GET /admin/generators/:generatorID/run-logs",
		"GET /admin/contests/:contestID/generators/:generatorID/run-logs",
	}
	for _, route := range routes {
		permission, ok := model.RoutePermissions[route]
		if !ok || permission == "" {
			t.Fatalf("the route %s has no permission", route)
		}
	}
}

// 集合路径与实例路径住在同一个资源下，路由树要能同时挂住两者。
func TestRunLogRoutesAreRegisteredOnTheirResource(t *testing.T) {
	engine := newRouteTestEngine(t)
	registered := make(map[string]struct{})
	for _, route := range engine.Routes() {
		registered[route.Method+" "+route.Path] = struct{}{}
	}
	for _, route := range []string{
		"GET /admin/victims/run-logs",
		"GET /admin/victims/:victimID/run-logs",
		"GET /admin/generators/run-logs",
		"GET /admin/generators/:generatorID/run-logs",
	} {
		if _, ok := registered[route]; !ok {
			t.Errorf("the route %s is not registered", route)
		}
	}
}
