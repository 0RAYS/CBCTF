package router

import (
	"context"
	"net/http"
	"time"

	"github.com/gin-gonic/gin"

	"CBCTF/internal/db"
	"CBCTF/internal/redis"
)

// Health reports the state of the server and of the services it depends on.
// The response carries nothing but the state of every part.
func Health(ctx *gin.Context) {
	checkCtx, cancel := context.WithTimeout(ctx.Request.Context(), 2*time.Second)
	defer cancel()

	status := gin.H{
		"server":   true,
		"valkey":   valkeyAlive(checkCtx),
		"postgres": postgresAlive(checkCtx),
	}
	code := http.StatusOK
	if !status["valkey"].(bool) || !status["postgres"].(bool) {
		code = http.StatusServiceUnavailable
	}
	ctx.JSON(code, status)
}

// valkeyAlive reports whether the cache answers.
func valkeyAlive(ctx context.Context) bool {
	if redis.RDB == nil {
		return false
	}
	return redis.RDB.Ping(ctx).Err() == nil
}

// postgresAlive reports whether the database answers.
func postgresAlive(ctx context.Context) bool {
	if db.DB == nil {
		return false
	}
	sqlDB, err := db.DB.DB()
	if err != nil {
		return false
	}
	return sqlDB.PingContext(ctx) == nil
}
