package router

import (
	"github.com/gin-gonic/gin"

	"CBCTF/internal/dto"
	"CBCTF/internal/resp"
)

// bindForm 解析请求体,解析失败时写出错误响应。
func bindForm[T any](ctx *gin.Context, form *T) bool {
	ret := dto.Bind(ctx, form)
	if !ret.OK {
		resp.JSON(ctx, ret)
		return false
	}
	return true
}
