package view

import "time"

// RouteRateLimitView is the rate limit of one route with the default it
// replaces.
type RouteRateLimitView struct {
	Method         string
	Path           string
	Limit          int64
	Window         time.Duration
	Subject        string
	Whitelist      []string
	Customized     bool
	DefaultLimit   int64
	DefaultWindow  time.Duration
	DefaultSubject string
}

// RouteRateLimitsView holds the global rate limit and the rate limit of every
// route the platform serves.
type RouteRateLimitsView struct {
	Global      RouteRateLimitView
	RouteLimits []RouteRateLimitView
}
