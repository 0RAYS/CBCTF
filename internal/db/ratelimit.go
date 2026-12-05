package db

import (
	"slices"
	"strings"
	"time"

	"gorm.io/gorm"

	"CBCTF/internal/i18n"
	"CBCTF/internal/log"
	"CBCTF/internal/model"
)

type RouteRateLimitRepo struct {
	BaseRepo[model.RouteRateLimit]
}

type UpdateRouteRateLimitOptions struct {
	Limit     *int64
	Window    *time.Duration
	Subject   *string
	ExemptIPs *[]string
}

func (u UpdateRouteRateLimitOptions) Convert2Map() map[string]any {
	options := make(map[string]any)
	if u.Limit != nil {
		options["limit"] = *u.Limit
	}
	if u.Window != nil {
		options["window"] = *u.Window
	}
	if u.Subject != nil {
		options["subject"] = *u.Subject
	}
	if u.ExemptIPs != nil {
		options["exempt_ips"] = *u.ExemptIPs
	}
	return options
}

func InitRouteRateLimitRepo(tx *gorm.DB) *RouteRateLimitRepo {
	return &RouteRateLimitRepo{
		DB: tx,
	}
}

// ListAll returns every stored rate limit.
func (r *RouteRateLimitRepo) ListAll() ([]model.RouteRateLimit, model.RetVal) {
	return r.FindAll()
}

// GetByRoute returns the stored rate limit of one route.
func (r *RouteRateLimitRepo) GetByRoute(method, path string) (model.RouteRateLimit, model.RetVal) {
	return r.Get(GetOptions{Conditions: map[string]any{"method": method, "path": path}})
}

// Upsert stores the rate limit of a route, replacing the stored one.
func (r *RouteRateLimitRepo) Upsert(routeLimit model.RouteRateLimit) (model.RouteRateLimit, model.RetVal) {
	existing, ret := r.GetByRoute(routeLimit.Method, routeLimit.Path)
	if ret.OK {
		options := UpdateRouteRateLimitOptions{
			Limit:   &routeLimit.Limit,
			Window:  &routeLimit.Window,
			Subject: &routeLimit.Subject,
		}
		if routeLimit.ExemptIPs != nil {
			options.ExemptIPs = &routeLimit.ExemptIPs
		}
		if ret = r.Update(existing.ID, options); !ret.OK {
			return model.RouteRateLimit{}, ret
		}
		return r.GetByID(existing.ID)
	}
	if ret.Msg != i18n.Model.NotFound {
		return model.RouteRateLimit{}, ret
	}
	if routeLimit.ExemptIPs == nil {
		routeLimit.ExemptIPs = []string{}
	}
	return r.Create(routeLimit)
}

// DeleteByRoute drops the stored rate limit of one route, so the route keeps
// the default the code declares.
func (r *RouteRateLimitRepo) DeleteByRoute(method, path string) model.RetVal {
	existing, ret := r.GetByRoute(method, path)
	if !ret.OK {
		if ret.Msg == i18n.Model.NotFound {
			return model.SuccessRetVal()
		}
		return ret
	}
	target := model.RouteKey(method, path)
	if err := r.DB.Unscoped().Delete(&existing).Error; err != nil {
		log.Logger.Warningf("Failed to delete RouteRateLimit: %s (target=%s)", err, target)
		return model.FailRetVal(i18n.Model.DeleteError, model.Name(existing), target, err)
	}
	return model.SuccessRetVal()
}

// RemoveObsolete drops the stored rate limits of the routes the platform does
// not serve anymore, so the database carries no row of a removed route.
func (r *RouteRateLimitRepo) RemoveObsolete(routeKeys []string) model.RetVal {
	stored, ret := r.ListAll()
	if !ret.OK {
		return ret
	}
	removed := make([]string, 0)
	for _, routeLimit := range stored {
		key := model.RouteKey(routeLimit.Method, routeLimit.Path)
		if model.IsGlobalRouteRateLimit(routeLimit.Method, routeLimit.Path) || slices.Contains(routeKeys, key) {
			continue
		}
		if err := r.DB.Unscoped().Delete(&routeLimit).Error; err != nil {
			log.Logger.Warningf("Failed to delete RouteRateLimit: %s (target=%s)", err, key)
			return model.FailRetVal(i18n.Model.DeleteError, model.Name(routeLimit), key, err)
		}
		removed = append(removed, key)
	}
	if len(removed) > 0 {
		log.Logger.Warningf("Removed the obsolete route rate limits, rename them with a migration to keep the value: %s", strings.Join(removed, ", "))
	}
	return model.SuccessRetVal()
}
