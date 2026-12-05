package ratelimit

import (
	"testing"
	"time"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"

	"CBCTF/internal/model"
)

func TestAllowlistMatchesAddressesAndPrefixes(t *testing.T) {
	list := newAllowlist([]string{"127.0.0.1", "::1", "10.0.0.0/8", "192.168.1.0/24", "not-an-ip", "300.0.0.1"})
	for _, ip := range []string{"127.0.0.1", "::1", "::ffff:127.0.0.1", "10.1.2.3", "::ffff:10.1.2.3", "192.168.1.7"} {
		if !list.Contains(ip) {
			t.Errorf("%s must be allowed", ip)
		}
	}
	for _, ip := range []string{"192.168.2.7", "8.8.8.8", "2001:db8::1", "", "garbage"} {
		if list.Contains(ip) {
			t.Errorf("%s must not be allowed", ip)
		}
	}
}

func TestResolvePrefersTheStoredOverride(t *testing.T) {
	mu.Lock()
	previous := overrides
	overrides = map[string]Rule{
		model.RouteKey("POST", "/login"): {Limit: 3, Window: time.Minute, Subject: model.RateLimitSubjectIP},
	}
	mu.Unlock()
	t.Cleanup(func() {
		mu.Lock()
		overrides = previous
		mu.Unlock()
	})

	rule, ok := Resolve("POST", "/login")
	if !ok || rule.Limit != 3 || rule.Subject != model.RateLimitSubjectIP {
		t.Fatalf("override: %+v, ok=%v", rule, ok)
	}
	rule, ok = Resolve("GET", "/captcha")
	if !ok || rule.Limit != 20 || rule.Subject != model.RateLimitSubjectAuto {
		t.Fatalf("declared default: %+v, ok=%v", rule, ok)
	}
	if _, ok := Resolve("GET", "/unknown"); ok {
		t.Fatal("a route without a declared limit must not resolve")
	}
}

func TestReloadWithoutDatabaseFails(t *testing.T) {
	if ret := Reload(nil); ret.OK {
		t.Fatal("a reload without a database must fail")
	}
}

func TestReloadWithoutStoredRowsRestoresTheDefaults(t *testing.T) {
	database, err := gorm.Open(postgres.Open("host=127.0.0.1 dbname=test"), &gorm.Config{
		DryRun: true, DisableAutomaticPing: true, SkipDefaultTransaction: true, Logger: logger.Default.LogMode(logger.Silent),
	})
	if err != nil {
		t.Fatal(err)
	}
	mu.Lock()
	previousOverrides, previousGlobal, previousAllowed := overrides, global, allowed
	overrides = map[string]Rule{model.RouteKey("GET", "/captcha"): {Limit: 1}}
	global = Rule{Limit: 1}
	allowed = newAllowlist(nil)
	mu.Unlock()
	t.Cleanup(func() {
		mu.Lock()
		overrides, global, allowed = previousOverrides, previousGlobal, previousAllowed
		mu.Unlock()
	})

	if ret := Reload(database); !ret.OK {
		t.Fatalf("reload: %s", ret.Msg)
	}
	if Global() != ruleOf(model.RouteRateLimitGlobalDefault) {
		t.Fatalf("global limit after reload: %+v", Global())
	}
	rule, ok := Resolve("GET", "/captcha")
	if !ok || rule.Limit != 20 {
		t.Fatalf("route limit after reload: %+v, ok=%v", rule, ok)
	}
	if !Allowed("127.0.0.1") || Allowed("8.8.8.8") {
		t.Fatal("the exempt addresses after reload are not the declared ones")
	}
}
