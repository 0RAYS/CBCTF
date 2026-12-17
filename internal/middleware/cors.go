package middleware

import (
	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"

	"CBCTF/internal/config"
	"CBCTF/internal/utils"
)

// Cors 只放行配置里列出的来源。
func Cors() gin.HandlerFunc {
	origins := utils.NormalizeOrigins(config.Get().Gin.AllowedOrigins)
	conf := cors.Config{
		AllowOrigins: origins,
		AllowMethods: []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowHeaders: []string{
			"Origin", "X-Requested-With", "Content-Type", "Accept", "Authorization", "Connection", "Upgrade",
		},
		ExposeHeaders: []string{
			"Content-Length", "Access-Control-Allow-Origin", "Access-Control-Allow-Headers", "Cache-Control",
			"Content-Language", "Content-Type", "Authorization", "File",
		},
		AllowCredentials: true,
	}
	return cors.New(conf)
}
