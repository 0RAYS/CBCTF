package model

import "time"

// The subject a rate limit counts the requests of.
const (
	// RateLimitSubjectAuto counts the requests of an authenticated caller per
	// user and the requests of an anonymous one per IP.
	RateLimitSubjectAuto = "auto"
	// RateLimitSubjectIP counts the requests of every caller per IP.
	RateLimitSubjectIP = "ip"
)

// The global rate limit counts the requests of every route together. It has
// no route of its own, so it is stored under a scope no HTTP method uses.
const (
	RateLimitGlobalMethod = "*"
	RateLimitGlobalPath   = "*"
)

// RouteRateLimitGlobalDefault is the global rate limit a deployment starts
// from.
var RouteRateLimitGlobalDefault = RouteRateLimit{
	Method:    RateLimitGlobalMethod,
	Path:      RateLimitGlobalPath,
	Limit:     100,
	Window:    time.Minute,
	Subject:   RateLimitSubjectIP,
	ExemptIPs: []string{"::1", "127.0.0.1"},
}

// RouteRateLimit is the rate limit of one API route. A route without a stored
// row keeps the default the code declares. The exempt IPs of the global scope
// hold the clients that skip every limit.
type RouteRateLimit struct {
	Method    string        `gorm:"size:10;not null;uniqueIndex:idx_route_rate_limits_route,where:deleted_at IS NULL" json:"method"`
	Path      string        `gorm:"size:255;not null;uniqueIndex:idx_route_rate_limits_route,where:deleted_at IS NULL" json:"path"`
	Limit     int64         `gorm:"not null;default:0" json:"limit"`
	Window    time.Duration `gorm:"not null;default:0" json:"window"`
	Subject   string        `gorm:"size:16;not null;default:'auto'" json:"subject"`
	ExemptIPs []string      `gorm:"serializer:json;type:jsonb;default:'[]'" json:"exempt_ips"`
	BaseModel
}

// RouteRateLimits declares the rate limit every limited route gets when no
// administrator configured one.
var RouteRateLimits = []RouteRateLimit{
	{Method: "GET", Path: "/captcha", Limit: 20, Window: time.Minute, Subject: RateLimitSubjectAuto},
	{Method: "POST", Path: "/register", Limit: 1, Window: time.Minute, Subject: RateLimitSubjectAuto},
	{Method: "POST", Path: "/login", Limit: 10, Window: time.Minute, Subject: RateLimitSubjectAuto},
	{Method: "POST", Path: "/password/forgot", Limit: 1, Window: time.Minute, Subject: RateLimitSubjectAuto},
	{Method: "POST", Path: "/password/reset", Limit: 1, Window: time.Minute, Subject: RateLimitSubjectAuto},
	{Method: "POST", Path: "/verify", Limit: 5, Window: time.Minute, Subject: RateLimitSubjectAuto},
	{Method: "POST", Path: "/me/activate", Limit: 1, Window: time.Minute, Subject: RateLimitSubjectAuto},
	{Method: "POST", Path: "/contests/:contestID/challenges/:challengeID/init", Limit: 1, Window: time.Minute, Subject: RateLimitSubjectAuto},
	{Method: "GET", Path: "/contests/:contestID/challenges/:challengeID/attachment", Limit: 10, Window: time.Minute, Subject: RateLimitSubjectAuto},
	{Method: "POST", Path: "/contests/:contestID/challenges/:challengeID/reset", Limit: 1, Window: time.Minute, Subject: RateLimitSubjectAuto},
	{Method: "POST", Path: "/contests/:contestID/challenges/:challengeID/start", Limit: 1, Window: time.Minute, Subject: RateLimitSubjectAuto},
	{Method: "POST", Path: "/contests/:contestID/challenges/:challengeID/submit", Limit: 1, Window: time.Second, Subject: RateLimitSubjectAuto},
	{Method: "GET", Path: "/admin/challenges/:challengeID/test/attachment", Limit: 10, Window: time.Minute, Subject: RateLimitSubjectAuto},
	{Method: "POST", Path: "/admin/challenges/:challengeID/test/start", Limit: 10, Window: time.Minute, Subject: RateLimitSubjectAuto},
	{Method: "POST", Path: "/admin/generators", Limit: 1, Window: time.Minute, Subject: RateLimitSubjectAuto},
	{Method: "POST", Path: "/admin/images", Limit: 1, Window: time.Minute, Subject: RateLimitSubjectAuto},
	{Method: "POST", Path: "/admin/images/detect", Limit: 1, Window: time.Minute, Subject: RateLimitSubjectAuto},
	{Method: "POST", Path: "/admin/contests/:contestID/images", Limit: 5, Window: time.Minute, Subject: RateLimitSubjectAuto},
	{Method: "POST", Path: "/admin/contests/:contestID/images/detect", Limit: 5, Window: time.Minute, Subject: RateLimitSubjectAuto},
	{Method: "POST", Path: "/admin/contests/:contestID/victims", Limit: 5, Window: time.Minute, Subject: RateLimitSubjectAuto},
	{Method: "POST", Path: "/admin/contests/:contestID/generators", Limit: 5, Window: time.Minute, Subject: RateLimitSubjectAuto},
}

var defaultRouteRateLimits = routeRateLimitDefaults()

func routeRateLimitDefaults() map[string]RouteRateLimit {
	defaults := make(map[string]RouteRateLimit, len(RouteRateLimits))
	for _, routeLimit := range RouteRateLimits {
		defaults[RouteKey(routeLimit.Method, routeLimit.Path)] = routeLimit
	}
	return defaults
}

// DefaultRouteRateLimit returns the rate limit the code declares for a route.
func DefaultRouteRateLimit(key string) (RouteRateLimit, bool) {
	routeLimit, ok := defaultRouteRateLimits[key]
	return routeLimit, ok
}

// IsGlobalRouteRateLimit reports whether the rate limit is the global one.
func IsGlobalRouteRateLimit(method, path string) bool {
	return method == RateLimitGlobalMethod && path == RateLimitGlobalPath
}
