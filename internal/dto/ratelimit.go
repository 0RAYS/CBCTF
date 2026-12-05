package dto

// RouteRateLimitRef identifies the route a rate limit belongs to.
type RouteRateLimitRef struct {
	Method string `form:"method" json:"method" binding:"required"`
	Path   string `form:"path" json:"path" binding:"required,max=255"`
}

// UpdateRouteRateLimitForm carries the rate limit of one route. The window is
// counted in seconds.
type UpdateRouteRateLimitForm struct {
	RouteRateLimitRef
	Limit   int64  `form:"limit" json:"limit" binding:"gte=0,lte=1000000"`
	Window  int64  `form:"window" json:"window" binding:"gte=0,lte=86400"`
	Subject string `form:"subject" json:"subject" binding:"required,oneof=auto ip"`
}

// ResetRouteRateLimitForm identifies the route whose stored rate limit is
// dropped, so the route keeps the default the code declares.
type ResetRouteRateLimitForm struct {
	RouteRateLimitRef
}

// UpdateGlobalRouteRateLimitForm carries the global rate limit, the one that
// counts the requests of every route together, and the clients that skip every
// limit. The window is counted in seconds.
type UpdateGlobalRouteRateLimitForm struct {
	Limit     int64    `form:"limit" json:"limit" binding:"gte=0,lte=1000000"`
	Window    int64    `form:"window" json:"window" binding:"gte=0,lte=86400"`
	ExemptIPs []string `form:"exempt_ips" json:"exempt_ips" binding:"omitempty,dive,ip|cidr"`
}
