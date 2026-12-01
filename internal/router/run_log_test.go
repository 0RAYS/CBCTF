package router

import (
	"testing"

	"CBCTF/internal/model"
)

func TestRunLogRoutesRequireTheirOwnPermission(t *testing.T) {
	global, ok := model.RoutePermissions["GET /admin/run-logs/victims"]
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
		"GET /admin/run-logs/generators",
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
