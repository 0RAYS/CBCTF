package middleware

import (
	"strconv"

	"github.com/gin-gonic/gin"

	"CBCTF/internal/i18n"
	"CBCTF/internal/model"
	"CBCTF/internal/prometheus"
	"CBCTF/internal/ratelimit"
	"CBCTF/internal/redis"
	"CBCTF/internal/resp"
)

// GlobalRateLimit counts the requests of every route against the global limit,
// the one that bounds the requests of a single client on the whole platform.
func GlobalRateLimit() gin.HandlerFunc {
	return func(ctx *gin.Context) {
		rule := ratelimit.Global()
		subject := redis.RateLimitSubject{
			Key:      "ip:" + ctx.ClientIP(),
			ClientIP: ctx.ClientIP(),
		}
		if !allowRequest(ctx, redis.RateLimitRule{
			Name:   "globals",
			Limit:  rule.Limit,
			Window: rule.Window,
		}, subject) {
			return
		}
		ctx.Next()
	}
}

// RouteRateLimit counts the requests of a route against the limit configured
// for it. The limit of a route nobody configured is the default the code
// declares.
func RouteRateLimit() gin.HandlerFunc {
	return func(ctx *gin.Context) {
		method, path := ctx.Request.Method, ctx.FullPath()
		rule, ok := ratelimit.Resolve(method, path)
		if !ok {
			ctx.Next()
			return
		}
		name := model.RouteKey(method, path)
		subject := redis.RateLimitSubject{
			Key:      rateLimitSubject(ctx, rule.Subject),
			ClientIP: ctx.ClientIP(),
		}
		if !allowRequest(ctx, redis.RateLimitRule{
			Name:   name,
			Limit:  rule.Limit,
			Window: rule.Window,
		}, subject) {
			return
		}
		ctx.Next()
	}
}

// rateLimitSubject picks the bucket a request counts against. The automatic
// subject counts the callers of a protected route per user and every other
// caller per IP.
func rateLimitSubject(ctx *gin.Context, subject string) string {
	if subject == model.RateLimitSubjectIP || !model.IsProtectedRoute(ctx.Request.Method, ctx.FullPath()) {
		return "ip:" + ctx.ClientIP()
	}
	if userID := requestUserID(ctx); userID != 0 {
		return "user:" + strconv.Itoa(int(userID))
	}
	return "ip:" + ctx.ClientIP()
}

// allowRequest counts the request against the rule and writes the rejection
// when the limit is reached.
func allowRequest(ctx *gin.Context, rule redis.RateLimitRule, subject redis.RateLimitSubject) bool {
	if ratelimit.Allowed(ctx.ClientIP()) {
		return true
	}
	decision, err := redis.RateLimiter.Allow(ctx.Request.Context(), rule, subject)
	if err != nil {
		resp.AbortJSON(ctx, model.FailRetVal(i18n.Redis.SetError, "Cache", rule.Name, err))
		return false
	}
	if decision.Allowed {
		return true
	}
	retryAfterSeconds := (decision.RetryAfter.Milliseconds() + 999) / 1000
	if retryAfterSeconds <= 0 {
		retryAfterSeconds = 1
	}
	prometheus.RecordRateLimitHit(rule.Name)
	resp.AbortJSON(ctx, model.FailRetVal(i18n.Response.TooManyRequests, "RateLimit", rule.Name, nil).
		WithAttrs(map[string]any{"Seconds": retryAfterSeconds}))
	return false
}
