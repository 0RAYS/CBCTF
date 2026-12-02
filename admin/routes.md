> For AI agents: the complete documentation index is available at /llms.txt, the full documentation bundle is available at /llms-full.txt.

# 路由管理

「路由管理」页面集中管理平台 API 的请求频率限制。页面顶部是全局限流，统计所有路由的请求总量；下方列表按路由列出限流规则。

## 全局限流

全局限流按客户端 IP 统计平台所有路由的请求总量，规则由限制次数和时间窗组成。

## 路由限流

列表列出平台服务的每一条 API 路由：

| 列    | 说明                   |
| ---- | -------------------- |
| 方法   | 路由的 HTTP 方法          |
| 路径   | 路由的路径，路径参数以 `:名称` 表示 |
| 限制   | 时间窗内允许的请求数，`0` 表示不限流 |
| 时间窗  | 计数窗口的长度              |
| 计数维度 | 按客户端 IP 计数，或自动选择     |
| 来源   | 内置默认，或管理员自定义         |

「来源」为「默认」时，平台使用代码中声明的限流规则；为「自定义」时，管理员修改过的规则覆盖默认规则。

计数维度为「自动」时，需要登录的路由按用户计数，同一用户的请求互不影响；其余请求按客户端 IP 计数。

## 修改与生效

点击列表中的路由行即可修改它的限流规则，右键菜单提供修改和恢复默认。全局限流的修改入口在页面顶部。

保存后规则立即生效，无需重启平台。规则保存在数据库中，升级平台不会丢失已有配置。

被删除的路由不再占用限流配置，平台启动时会清理这些残留记录。

## 接口

路由管理的接口位于 `/admin/route/ratelimits`：

| 方法       | 路径                               | 说明          |
| -------- | -------------------------------- | ----------- |
| `GET`    | `/admin/route/ratelimits`        | 查看全局与各路由的限流 |
| `PUT`    | `/admin/route/ratelimits`        | 修改一条路由的限流   |
| `DELETE` | `/admin/route/ratelimits`        | 恢复一条路由的默认限流 |
| `PUT`    | `/admin/route/ratelimits/global` | 修改全局限流      |
| `DELETE` | `/admin/route/ratelimits/global` | 恢复全局默认限流    |

## 权限

| 权限                             | 说明          |
| ------------------------------ | ----------- |
| `admin:route_ratelimit:read`   | 查看路由频率限制    |
| `admin:route_ratelimit:update` | 修改和重置路由频率限制 |

限流白名单由 `gin.ratelimit.whitelist` 配置，详见[部署配置](/deploy/settings.md)。
