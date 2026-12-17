---
title: 配置说明
description: 说明 CBCTF 配置来源、Helm values、配置文件和数据库运行时设置。
---

# 配置说明

CBCTF 从内置默认值和 `config.yaml` 读取配置。Helm 会把 values 渲染成 `/app/config.yaml`，优先级高于内置默认值。

启动前请准备可读的配置文件，默认路径为 `config.yaml`，也可通过 `-c <文件>` 指定。使用 Helm 时通过 values 配置；应用设置不支持用环境变量覆盖。

以下项目需通过部署配置修改：

- 数据库连接配置：`database.*`
- 缓存与任务队列连接信息：`valkey.*`
- Gin 监听地址和端口：`gin.host`、`gin.port`

数据目录固定为相对工作目录的 `data`（容器内为 `/app/data`），平台日志固定写入相对工作目录的 `logs`（容器内为 `/app/logs`）。

:::info
内置服务由官方 [Valkey Chart](https://valkey.io/valkey-helm/) 部署，Helm values 使用 `valkey.*`。
Chart 只负责把 `valkey.*` 的地址、端口和密码写入配置文件的 `valkey.*` 段。
:::

可在线修改的运行设置在首次启动时采用配置文件中的初始值，之后通过「系统管理」维护。升级 Helm values 不会覆盖已经保存的在线设置，在线修改也不会写回配置文件。

设置项保存在数据库中，只保留当前版本认识的键；启动时删除无法识别的设置项，与全新部署保持一致。版本之间的数据变化由[发布与版本](./release)中的迁移处理。

数据库和后台任务日志级别分别使用 `database.log.level`、`asynq.log.level`，慢查询阈值使用 `database.log.slow_threshold`。应用日志固定按 `DEBUG` 级别记录，后台日志页按所选级别过滤。平台日志的查看与长期留存见[监控与日志](../admin/monitoring)。

## 保存与生效

在「系统管理」保存后，不同设置的生效时机如下：

| 设置 | 生效时机 |
| --- | --- |
| 注册开关、默认分组、公开地址、Webhook 允许目标、作弊排除 IP、GeoCityDB 下载地址 | 当前平台实例的后续操作或下一次任务执行使用新值 |
| 抓包开关、生成器镜像、生成器池容量、FRP 镜像等 | 后续新建工作负载使用；已有实例不自动重建 |
| Gin 模式、可信代理、CORS、上传限制；任务并发；Kubernetes 命名空间 | 需要在后台执行「重启」 |
| 固定部署配置 | 修改文件/values 后重新创建 Pod；后台重启不会重新读取配置文件 |

迁移命名空间时，请同时准备目标命名空间的授权、PVC，并安排已有靶机与生成器的清理；Helm 部署通常使用 Release 所在命名空间。

图片、题目附件和题解分别通过 `gin.upload.picture_mib`、`gin.upload.challenge_mib`、`gin.upload.writeup_mib` 设置大小上限。

## 常用配置项

| 配置项                          | 说明                                         | 示例                          |
|------------------------------|--------------------------------------------|-----------------------------|
| `public_url`               | 平台对外访问地址，用于根路径跳转、邮件链接、OAuth 回调等，不带尾部 `/`   | `https://ctf.example.com`   |
| `gin.mode`                   | Gin 模式                                     | `release`                   |
| `gin.host`                   | HTTP 监听地址                                  | `0.0.0.0`                   |
| `gin.port`                   | HTTP 监听端口                                  | `8000`                      |
| `gin.trusted_proxies`                | 可信代理 IP 或 CIDR                             | `10.244.0.0/16`             |
| `gin.upload.picture_mib`         | 图片上传大小限制，单位 MiB                            | `8`                         |
| `gin.upload.challenge_mib`       | 题目附件上传大小限制，单位 MiB                          | `8`                         |
| `gin.upload.writeup_mib`         | 题解上传大小限制，单位 MiB                            | `8`                         |
| `gin.allowed_origins`                | 允许的浏览器请求 Origin，用于跨域请求与认证 cookie 判断         | `https://ctf.example.com`   |
| `gin.jwt.secret`             | JWT 签名密钥。首次启动自动生成随机值写入数据库，此后一律以数据库为准；轮换请使用「系统管理」页面 | （自动生成） |
| `gin.metrics.allow_ips`      | 允许访问 `/metrics` 的 IP 或 CIDR                | `10.0.0.0/8`                |
| `gin.pprof.allow_ips`        | 允许访问 `/debug/pprof/*` 的 IP 或 CIDR           | `127.0.0.1`                 |
| `database.log.level`             | 数据库日志级别，`INFO`/`WARNING`/`ERROR`/`SILENT`        | `silent`                    |
| `database.log.slow_threshold`    | 慢查询阈值，超时的 SQL 按警告输出                      | `500ms`                     |
| `database.postgres.host`         | PostgreSQL 地址                              | `postgres.cbctf.svc`        |
| `database.postgres.port`         | PostgreSQL 端口                              | `5432`                      |
| `database.postgres.user`         | PostgreSQL 用户名                             | `cbctf`                     |
| `database.postgres.pwd`          | PostgreSQL 密码                              | `example-postgres-password` |
| `database.postgres.db`           | PostgreSQL 数据库名                            | `cbctf`                     |
| `database.postgres.sslmode`      | 布尔值，`false` 为 `disable`，`true` 为 `require` | `false`                     |
| `valkey.host`                 | 缓存与任务队列地址，由 Chart 从 `valkey.*` 渲染            | `cbctf-valkey.cbctf.svc`   |
| `valkey.port`                 | 缓存与任务队列端口                               | `6379`                      |
| `valkey.pwd`                  | 缓存与任务队列密码                               | `example-valkey-password`   |
| `geocity_db.url`             | GeoCityDB 自动更新下载地址，留空关闭定时下载；首次启动后以「系统管理」中的设置为准 | `https://cdn.jsdelivr.net/npm/geolite2-city/GeoLite2-City.mmdb.gz` |
| `registration.enabled`       | 是否允许公开注册                                   | `true`                      |
| `registration.default_group` | 新用户默认分组 ID，`0` 表示不指定                       | `0`                         |

## 异步任务配置

Valkey 同时用于缓存和后台任务队列。以下配置影响后台任务并发：

| 配置项                       | 说明            | 示例        |
|---------------------------|---------------|-----------|
| `asynq.log.level`         | 后台任务日志级别    | `warning` |
| `asynq.concurrency.victim`     | 靶机启动、停止各自的任务并发 | `8`       |
| `asynq.concurrency.traffic`    | 靶机流量解析任务并发    | `2`       |
| `asynq.concurrency.generator`  | 动态附件生成器启停任务并发 | `3`       |
| `asynq.concurrency.attachment` | 附件任务分发并发上限 | `32`      |
| `asynq.concurrency.email`      | 邮件任务并发        | `10`      |
| `asynq.concurrency.webhook`    | Webhook 任务并发  | `15`      |
| `asynq.concurrency.image`      | 图片处理任务并发      | `10`      |

当靶机启动、附件生成或邮件发送堆积时，先检查 Valkey 状态和任务日志，再根据资源情况调整对应队列并发。

## Kubernetes 配置

| 配置项             | 说明                                          | 示例                                |
|-----------------|---------------------------------------------|-----------------------------------|
| `k8s.namespace` | 靶机、生成器等资源所在命名空间                             | `cbctf`                           |
| `k8s.capture.image`   | 流量捕获 sidecar 镜像                             | `ghcr.io/domcyrus/rustnet:latest` |
| `k8s.capture.enabled` | 是否创建抓包容器及相关挂载 | `true` |
| `k8s.generator.image` | 含 `/app/generator` 的独立生成器镜像 | `ghcr.io/0rays/cbctf-generator:latest` |
| `k8s.generator.pool_size` | 每比赛、每动态题的 generator 目标池容量 | `2` |
| `k8s.victim.timeout.pod` | Pod 形态靶机从启动到就绪的时限，秒 | `240` |
| `k8s.victim.timeout.vpc` | VPC 与靶场形态靶机从启动到就绪的时限，秒 | `600` |
| `k8s.frp.enabled`    | 是否启用 FRP 暴露靶机端口                             | `false`                           |
| `k8s.frp.frpc_image`  | FRP client 镜像                               | `ghcr.io/fatedier/frpc:v0.72.0`   |
| `k8s.frp.nginx_image` | FRP 辅助 Nginx 镜像                             | `nginx:latest`                    |
| `k8s.frp.frps`  | FRPS 地址、端口、token、端口池                        | `host: frps.example.com`          |

抓包开关、生成器镜像与生成器池容量均可在「系统管理 → Kubernetes 配置」中查看和修改，保存到数据库后供后续新建实例使用。已有实例不会自动重建或缩容。

私有镜像仓库的拉取凭据不在后台配置：运行时 Pod 使用 Helm 写入的 ServiceAccount `{namespace}-runtime`，它带着 Chart 的 `imagePullSecrets`；平台读取仓库摘要时使用 Helm 写入的 `k8s.image_pull_secret`。

预热、调度、缓存与回收机制见[工作负载调度](./workloads)。启用 FRP 时使用 ClusterIP，否则使用 NodePort。启用 FRP 但没有配置 FRPS 时，靶机按未启用 FRP 启动，系统配置不变，系统日志中会有一条警告。FRPS 服务端的最小配置见 [example/frp/frps.toml](https://github.com/0RAYS/CBCTF/blob/main/example/frp/frps.toml)。

## Helm 与配置文件的关系

Helm 会把以下值渲染进应用配置 Secret：

| Values                       | 说明       |
|------------------------------|----------|
| `postgres.auth.password`     | 数据库密码    |
| `valkey.auth.aclUsers.default.password` | 内置 Valkey 密码 |
| `valkey.password`           | 外部 Valkey 或使用 `usersExistingSecret` 时的密码 |

上述值保存在应用配置 Secret 中，请妥善限制其访问权限。镜像仓库拉取凭据另由 Secret 管理。

## 首次启动行为

- 自动准备平台所需的数据表和初始设置
- 提供默认品牌、角色、分组、定时任务和第三方登录配置
- 管理员组中没有用户时，创建 `admin` 账号并在日志中输出初始密码；首次登录后请修改密码

## 在线配置

管理后台会展示固定部署参数；数据库连接、Valkey、监听地址和监听端口只能通过部署配置修改。

GeoLite2-City 数据库保存在 `data/GeoLite2-City.mmdb`，可在「系统管理」查看数据库路径和最近更新时间。数据库既可通过管理后台上传，也可由 `UpdateGeoCityDB` 定时任务按「GeoCityDB 下载地址」自动下载更新；地址默认为 `https://cdn.jsdelivr.net/npm/geolite2-city/GeoLite2-City.mmdb.gz`，留空后定时任务跳过下载，手动上传仍可用。上传和下载支持原始 `.mmdb` 以及 `.gz`、`.zip`、`.tar`、`.tar.gz`、`.bz2` 压缩包，会按文件内容选择解压方式并校验新数据库；无效文件不会替换当前数据库。

固定部署参数修改后需要重新创建 Pod。`registration.default_group: 0` 表示不指定注册用户组；应先到 RBAC 页面查看实际分组 ID，再选择普通用户分组，避免新用户没有参赛权限。

## 安全配置建议

:::warning

- `gin.jwt.secret` 首次启动自动生成并写入数据库，无需手动设置；轮换请通过「系统管理」页面进行（修改配置文件无效）
- 数据库、Valkey、SMTP、OAuth、FRP token 使用强密码或随机密钥
- `public_url`、Ingress 域名应与用户访问地址一致，`gin.allowed_origins` 应包含前端页面的实际 `Origin`
- 部署在反向代理后时正确设置 `gin.trusted_proxies`
- `/metrics` 只允许 Prometheus 或可信来源访问
- 只将必要的目标加入 `webhook.allowed_targets`
  :::
