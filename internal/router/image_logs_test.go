package router

import (
	"testing"

	"CBCTF/internal/model"
)

func TestImageLogRoutesRequireTheirOwnPermission(t *testing.T) {
	global, ok := model.RoutePermissions["GET /admin/images/logs"]
	if !ok || global == "" {
		t.Fatal("the system-wide image log route has no permission")
	}
	contest, ok := model.RoutePermissions["GET /admin/contests/:contestID/images/logs"]
	if !ok || contest == "" {
		t.Fatal("the contest image log route has no permission")
	}
	if global == contest {
		t.Fatalf("the system-wide and the contest image log share the permission %s", global)
	}
}
