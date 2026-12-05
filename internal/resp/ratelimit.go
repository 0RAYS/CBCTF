package resp

import (
	"github.com/gin-gonic/gin"

	"CBCTF/internal/view"
)

// GetRouteRateLimitResp returns the rate limit of one route.
func GetRouteRateLimitResp(routeRateLimit view.RouteRateLimitView) gin.H {
	return gin.H{
		"method":          routeRateLimit.Method,
		"path":            routeRateLimit.Path,
		"limit":           routeRateLimit.Limit,
		"window":          int64(routeRateLimit.Window.Seconds()),
		"subject":         routeRateLimit.Subject,
		"exempt_ips":      routeRateLimit.ExemptIPs,
		"customized":      routeRateLimit.Customized,
		"default_limit":   routeRateLimit.DefaultLimit,
		"default_window":  int64(routeRateLimit.DefaultWindow.Seconds()),
		"default_subject": routeRateLimit.DefaultSubject,
	}
}

// GetRouteRateLimitsResp returns the global rate limit and the rate limit of
// every route the platform serves.
func GetRouteRateLimitsResp(routeRateLimits view.RouteRateLimitsView) gin.H {
	routes := make([]gin.H, 0, len(routeRateLimits.RouteLimits))
	for _, routeRateLimit := range routeRateLimits.RouteLimits {
		routes = append(routes, GetRouteRateLimitResp(routeRateLimit))
	}
	return gin.H{
		"global":            GetRouteRateLimitResp(routeRateLimits.Global),
		"route_rate_limits": routes,
		"count":             len(routes),
	}
}
