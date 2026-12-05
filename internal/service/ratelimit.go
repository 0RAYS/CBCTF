package service

import (
	"time"

	"github.com/gin-gonic/gin"
	"gorm.io/gorm"

	"CBCTF/internal/db"
	"CBCTF/internal/dto"
	"CBCTF/internal/i18n"
	"CBCTF/internal/model"
	"CBCTF/internal/ratelimit"
	"CBCTF/internal/view"
)

// ListRouteRateLimits returns the global rate limit and the rate limit of
// every route the platform serves.
func ListRouteRateLimits(tx *gorm.DB, routes []gin.RouteInfo) (view.RouteRateLimitsView, model.RetVal) {
	stored, ret := db.InitRouteRateLimitRepo(tx).ListAll()
	if !ret.OK {
		return view.RouteRateLimitsView{}, ret
	}
	overrides := make(map[string]model.RouteRateLimit, len(stored))
	global := model.RouteRateLimitGlobalDefault
	globalCustomized := false
	for _, routeLimit := range stored {
		if model.IsGlobalRouteRateLimit(routeLimit.Method, routeLimit.Path) {
			global = routeLimit
			globalCustomized = true
			continue
		}
		overrides[model.RouteKey(routeLimit.Method, routeLimit.Path)] = routeLimit
	}
	routeLimits := make([]view.RouteRateLimitView, 0, len(routes))
	for _, route := range routes {
		if routeLimit, ok := overrides[model.RouteKey(route.Method, route.Path)]; ok {
			routeLimits = append(routeLimits, routeLimitView(routeLimit))
			continue
		}
		routeLimits = append(routeLimits, defaultRouteLimitView(route.Method, route.Path))
	}
	globalView := routeLimitView(global)
	globalView.Customized = globalCustomized
	return view.RouteRateLimitsView{
		Global:      globalView,
		RouteLimits: routeLimits,
	}, model.SuccessRetVal()
}

// defaultRouteLimitView builds the view of a route without a stored override.
func defaultRouteLimitView(method, path string) view.RouteRateLimitView {
	routeRateLimitView := view.RouteRateLimitView{
		Method:  method,
		Path:    path,
		Subject: model.RateLimitSubjectAuto,
	}
	if routeLimitDefault, ok := model.DefaultRouteRateLimit(model.RouteKey(method, path)); ok {
		routeRateLimitView.Limit = routeLimitDefault.Limit
		routeRateLimitView.Window = routeLimitDefault.Window
		routeRateLimitView.Subject = routeLimitDefault.Subject
		fillRouteRateLimitDefaults(&routeRateLimitView, routeLimitDefault)
	}
	return routeRateLimitView
}

// routeLimitView builds the view of one stored rate limit.
func routeLimitView(routeLimit model.RouteRateLimit) view.RouteRateLimitView {
	routeRateLimitView := view.RouteRateLimitView{
		Method:     routeLimit.Method,
		Path:       routeLimit.Path,
		Limit:      routeLimit.Limit,
		Window:     routeLimit.Window,
		Subject:    routeLimit.Subject,
		ExemptIPs:  routeLimit.ExemptIPs,
		Customized: true,
	}
	if model.IsGlobalRouteRateLimit(routeLimit.Method, routeLimit.Path) {
		fillRouteRateLimitDefaults(&routeRateLimitView, model.RouteRateLimitGlobalDefault)
		return routeRateLimitView
	}
	if routeLimitDefault, ok := model.DefaultRouteRateLimit(model.RouteKey(routeLimit.Method, routeLimit.Path)); ok {
		fillRouteRateLimitDefaults(&routeRateLimitView, routeLimitDefault)
	}
	return routeRateLimitView
}

// fillRouteRateLimitDefaults records the default the code declares next to the effective limit.
func fillRouteRateLimitDefaults(routeRateLimitView *view.RouteRateLimitView, routeLimitDefault model.RouteRateLimit) {
	routeRateLimitView.DefaultLimit = routeLimitDefault.Limit
	routeRateLimitView.DefaultWindow = routeLimitDefault.Window
	routeRateLimitView.DefaultSubject = routeLimitDefault.Subject
}

// SetRouteRateLimit stores the rate limit of a route.
func SetRouteRateLimit(tx *gorm.DB, routes []gin.RouteInfo, form dto.UpdateRouteRateLimitForm) (view.RouteRateLimitView, model.RetVal) {
	if !servesRoute(routes, form.Method, form.Path) {
		return view.RouteRateLimitView{}, model.FailRetVal(
			i18n.Model.RouteRateLimit.UnknownRoute, "RouteRateLimit", model.RouteKey(form.Method, form.Path), nil,
		)
	}
	routeLimit, ret := db.InitRouteRateLimitRepo(tx).Upsert(model.RouteRateLimit{
		Method:  form.Method,
		Path:    form.Path,
		Limit:   form.Limit,
		Window:  time.Duration(form.Window) * time.Second,
		Subject: form.Subject,
	})
	if !ret.OK {
		return view.RouteRateLimitView{}, ret
	}
	if ret = ratelimit.Reload(tx); !ret.OK {
		return view.RouteRateLimitView{}, ret
	}
	return routeLimitView(routeLimit), model.SuccessRetVal()
}

// ResetRouteRateLimit drops the stored rate limit of a route, so the route
// keeps the default the code declares.
func ResetRouteRateLimit(tx *gorm.DB, routes []gin.RouteInfo, form dto.ResetRouteRateLimitForm) model.RetVal {
	if !servesRoute(routes, form.Method, form.Path) {
		return model.FailRetVal(
			i18n.Model.RouteRateLimit.UnknownRoute, "RouteRateLimit", model.RouteKey(form.Method, form.Path), nil,
		)
	}
	if ret := db.InitRouteRateLimitRepo(tx).DeleteByRoute(form.Method, form.Path); !ret.OK {
		return ret
	}
	return ratelimit.Reload(tx)
}

// SetGlobalRouteRateLimit stores the global rate limit, the one that counts
// the requests of every route together, and the clients that skip every limit.
func SetGlobalRouteRateLimit(tx *gorm.DB, form dto.UpdateGlobalRouteRateLimitForm) (view.RouteRateLimitView, model.RetVal) {
	routeLimit, ret := db.InitRouteRateLimitRepo(tx).Upsert(model.RouteRateLimit{
		Method:    model.RateLimitGlobalMethod,
		Path:      model.RateLimitGlobalPath,
		Limit:     form.Limit,
		Window:    time.Duration(form.Window) * time.Second,
		Subject:   model.RateLimitSubjectIP,
		ExemptIPs: form.ExemptIPs,
	})
	if !ret.OK {
		return view.RouteRateLimitView{}, ret
	}
	if ret = ratelimit.Reload(tx); !ret.OK {
		return view.RouteRateLimitView{}, ret
	}
	return routeLimitView(routeLimit), model.SuccessRetVal()
}

// ResetGlobalRouteRateLimit drops the stored global rate limit, so the
// platform keeps the default the code declares.
func ResetGlobalRouteRateLimit(tx *gorm.DB) model.RetVal {
	if ret := db.InitRouteRateLimitRepo(tx).DeleteByRoute(model.RateLimitGlobalMethod, model.RateLimitGlobalPath); !ret.OK {
		return ret
	}
	return ratelimit.Reload(tx)
}

// SyncRouteRateLimits drops the stored rate limits of the routes the platform
// does not serve anymore and loads the stored overrides.
func SyncRouteRateLimits(tx *gorm.DB, routes []gin.RouteInfo) model.RetVal {
	keys := make([]string, 0, len(routes))
	for _, route := range routes {
		keys = append(keys, model.RouteKey(route.Method, route.Path))
	}
	if ret := db.InitRouteRateLimitRepo(tx).RemoveObsolete(keys); !ret.OK {
		return ret
	}
	return ratelimit.Reload(tx)
}

// servesRoute reports whether the platform serves the route.
func servesRoute(routes []gin.RouteInfo, method, path string) bool {
	for _, route := range routes {
		if route.Method == method && route.Path == path {
			return true
		}
	}
	return false
}
