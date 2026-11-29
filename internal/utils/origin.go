package utils

import (
	"net/url"
	"strings"
)

// NormalizeOrigin 归一化来源地址, 去掉末尾斜杠。
// 浏览器发送的 Origin 不带路径, 配置里常常带斜杠, 两者必须按同一形态比较。
func NormalizeOrigin(origin string) string {
	parsed, err := url.Parse(origin)
	if err != nil {
		return strings.Trim(origin, "/")
	}
	return strings.Trim(parsed.String(), "/")
}

// NormalizeOrigins 归一化允许来源列表, 无法解析的条目会被丢弃。
func NormalizeOrigins(origins []string) []string {
	normalized := make([]string, 0, len(origins))
	for _, origin := range origins {
		if _, err := url.Parse(origin); err != nil {
			continue
		}
		normalized = append(normalized, NormalizeOrigin(origin))
	}
	return normalized
}
