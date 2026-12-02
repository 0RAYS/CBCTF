package router

import (
	"github.com/gin-gonic/gin"

	"CBCTF/internal/db"
	"CBCTF/internal/dto"
	"CBCTF/internal/middleware"
	"CBCTF/internal/model"
	"CBCTF/internal/resp"
	"CBCTF/internal/service"
)

// limitedRoutes holds the routes the rate limit middleware covers.
var limitedRoutes []gin.RouteInfo

// RateLimitedRoutes returns the routes the rate limit middleware covers.
func RateLimitedRoutes() []gin.RouteInfo {
	return limitedRoutes
}

// GetRouteRateLimits returns the rate limit of every route the platform serves.
func GetRouteRateLimits(ctx *gin.Context) {
	routeRateLimits, ret := service.ListRouteRateLimits(db.DB.WithContext(ctx.Request.Context()), limitedRoutes)
	if !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	resp.JSON(ctx, model.SuccessRetVal(resp.GetRouteRateLimitsResp(routeRateLimits)))
}

// UpdateRouteRateLimit stores the rate limit of a route.
func UpdateRouteRateLimit(ctx *gin.Context) {
	var form dto.UpdateRouteRateLimitForm
	if !bindForm(ctx, &form) {
		return
	}
	ctx.Set(middleware.CTXEventTypeKey, model.UpdateRouteRateLimitEventType)
	routeRateLimit, ret := service.SetRouteRateLimit(db.DB.WithContext(ctx.Request.Context()), limitedRoutes, form)
	if !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	ctx.Set(middleware.CTXEventSuccessKey, true)
	resp.JSON(ctx, model.SuccessRetVal(resp.GetRouteRateLimitResp(routeRateLimit)))
}

// ResetRouteRateLimit drops the stored rate limit of a route, so the route
// keeps the default the code declares.
func ResetRouteRateLimit(ctx *gin.Context) {
	var form dto.ResetRouteRateLimitForm
	if !bindForm(ctx, &form) {
		return
	}
	ctx.Set(middleware.CTXEventTypeKey, model.ResetRouteRateLimitEventType)
	ret := service.ResetRouteRateLimit(db.DB.WithContext(ctx.Request.Context()), limitedRoutes, form)
	if !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	ctx.Set(middleware.CTXEventSuccessKey, true)
	resp.JSON(ctx, model.SuccessRetVal())
}

// UpdateGlobalRouteRateLimit stores the global rate limit, the one that counts
// the requests of every route together.
func UpdateGlobalRouteRateLimit(ctx *gin.Context) {
	var form dto.UpdateGlobalRouteRateLimitForm
	if !bindForm(ctx, &form) {
		return
	}
	ctx.Set(middleware.CTXEventTypeKey, model.UpdateGlobalRouteRateLimitEventType)
	routeRateLimit, ret := service.SetGlobalRouteRateLimit(db.DB.WithContext(ctx.Request.Context()), form)
	if !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	ctx.Set(middleware.CTXEventSuccessKey, true)
	resp.JSON(ctx, model.SuccessRetVal(resp.GetRouteRateLimitResp(routeRateLimit)))
}

// ResetGlobalRouteRateLimit drops the stored global rate limit, so the
// platform keeps the default the code declares.
func ResetGlobalRouteRateLimit(ctx *gin.Context) {
	ctx.Set(middleware.CTXEventTypeKey, model.ResetGlobalRouteRateLimitEventType)
	ret := service.ResetGlobalRouteRateLimit(db.DB.WithContext(ctx.Request.Context()))
	if !ret.OK {
		resp.JSON(ctx, ret)
		return
	}
	ctx.Set(middleware.CTXEventSuccessKey, true)
	resp.JSON(ctx, model.SuccessRetVal())
}

// routeKeySet returns the keys of the registered routes.
func routeKeySet(router *gin.Engine) map[string]bool {
	keys := make(map[string]bool)
	for _, route := range router.Routes() {
		keys[model.RouteKey(route.Method, route.Path)] = true
	}
	return keys
}

// collectLimitedRoutes returns the routes registered behind the rate limit
// middleware. The middleware comes after the static files, the metrics and the
// pprof endpoints, so those routes are not rate limited.
func collectLimitedRoutes(router *gin.Engine, before map[string]bool) []gin.RouteInfo {
	routes := make([]gin.RouteInfo, 0)
	for _, route := range router.Routes() {
		if before[model.RouteKey(route.Method, route.Path)] {
			continue
		}
		routes = append(routes, route)
	}
	return routes
}
