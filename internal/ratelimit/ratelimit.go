// Package ratelimit resolves the request rate limit of an API route.
//
// The code declares the default of every limited route, the administrator
// stores an override for the routes he tuned, and the effective limit is the
// override when there is one. The global limit counts the requests of every
// route together.
package ratelimit

import (
	"sync"
	"time"

	"gorm.io/gorm"

	"CBCTF/internal/db"
	"CBCTF/internal/i18n"
	"CBCTF/internal/model"
)

// Rule is the effective rate limit of one scope.
type Rule struct {
	Limit   int64
	Window  time.Duration
	Subject string
}

var (
	mu        sync.RWMutex
	global    = ruleOf(model.RouteRateLimitGlobalDefault)
	overrides = map[string]Rule{}
	allowed   = newAllowlist(model.RouteRateLimitGlobalDefault.ExemptIPs)
)

// Allowed reports whether the client skips the limits.
func Allowed(ip string) bool {
	mu.RLock()
	defer mu.RUnlock()
	return allowed.Contains(ip)
}

// Resolve returns the effective rate limit of a route: the override the
// administrator stored, or the default the code declares.
func Resolve(method, path string) (Rule, bool) {
	key := model.RouteKey(method, path)
	mu.RLock()
	override, ok := overrides[key]
	mu.RUnlock()
	if ok {
		return override, true
	}
	defaultRouteLimit, ok := model.DefaultRouteRateLimit(key)
	if !ok {
		return Rule{}, false
	}
	return ruleOf(defaultRouteLimit), true
}

// Global returns the effective global rate limit, the one that counts the
// requests of every route together.
func Global() Rule {
	mu.RLock()
	defer mu.RUnlock()
	return global
}

// Reload reads the stored overrides from the database.
func Reload(tx *gorm.DB) model.RetVal {
	if tx == nil {
		return model.FailRetVal(i18n.Common.UnknownError, "RateLimit", "", nil)
	}
	stored, ret := db.InitRouteRateLimitRepo(tx).ListAll()
	if !ret.OK {
		return ret
	}
	next := make(map[string]Rule, len(stored))
	nextGlobal := ruleOf(model.RouteRateLimitGlobalDefault)
	nextAllowed := newAllowlist(model.RouteRateLimitGlobalDefault.ExemptIPs)
	for _, routeLimit := range stored {
		if model.IsGlobalRouteRateLimit(routeLimit.Method, routeLimit.Path) {
			nextGlobal = ruleOf(routeLimit)
			nextAllowed = newAllowlist(routeLimit.ExemptIPs)
			continue
		}
		next[model.RouteKey(routeLimit.Method, routeLimit.Path)] = ruleOf(routeLimit)
	}
	mu.Lock()
	global = nextGlobal
	overrides = next
	allowed = nextAllowed
	mu.Unlock()
	return model.SuccessRetVal()
}

// ruleOf turns a stored rate limit into the rule the limiter counts with.
func ruleOf(routeLimit model.RouteRateLimit) Rule {
	return Rule{
		Limit:   routeLimit.Limit,
		Window:  routeLimit.Window,
		Subject: routeLimit.Subject,
	}
}
