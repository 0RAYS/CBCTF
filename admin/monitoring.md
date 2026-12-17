> For AI agents: the complete documentation index is available at /llms.txt, the full documentation bundle is available at /llms-full.txt.

# 监控与日志

## 系统状态

「仪表盘」展示系统资源、网络收发、平均请求耗时和用户、比赛、提交等统计，查看需要 `admin:system:status` 权限。部分统计暂不可用时，可稍后刷新；持续异常则检查应用日志和对应服务的状态。

## 任务队列

在「任务队列」切换历史记录和实时队列，查看排队、正在执行、重试及已结束的任务，需要 `admin:task:read` 权限。批量操作部分失败时，可结合提示消息中的失败数量和任务日志排查。

## 定时任务

在后台「定时任务」页面可查看任务的执行次数和最近成功、失败时间，调整运行间隔，以及设置是否在服务器启动时立即执行一次。启动执行设置仅在下一次启动时生效，保存配置不会立即运行任务。详见[定时任务](/guide/features/cronjobs.md)。

## Prometheus 监控

### 配置采集

平台在 `/metrics` 端点暴露 Prometheus 格式的指标数据。先配置允许访问的 IP 或网段：

```yaml
gin:
  metrics:
    allow_ips:
      - 127.0.0.1
      - 10.0.0.0/8    # Prometheus 所在网段
```

不在列表内的 IP 访问 `/metrics` 会返回 `403 Forbidden`。Helm 部署时对应 `cbctf.gin.metrics.allow_ips`。

Prometheus 采集示例：

```yaml
scrape_configs:
  - job_name: cbctf
    metrics_path: /metrics
    static_configs:
      - targets: ['cbctf.cbctf.svc.cluster.local:8000']
```

### 指标概览

平台自身指标使用 `cbctf_` 前缀，数据库与连接池指标使用 `postgres_`、`gorm_` 前缀。官方仓库提供配套的 Grafana 仪表盘，可直接导入使用。主要指标分组：

| 分组 | 可观测内容 |
| - | - |
| 服务状态 | 构建版本、运行时长、PostgreSQL/Valkey/Kubernetes 依赖就绪状态和各采集器是否成功 |
| HTTP 请求 | 请求计数、耗时、请求与响应大小、在途请求和捕获的 panic |
| CTF 业务 | Flag 提交、解题耗时、一血事件、比赛与队伍统计、靶机和生成器状态 |
| 作弊检测 | 检测事件、复核动作和待复核数量 |
| 靶机生命周期 | 状态跃迁、就绪耗时、就绪失败和 Kubernetes 操作错误 |
| 用户与集成 | 注册、登录、密码重置、文件上传、邮件、Webhook 和限流命中 |
| 任务与定时任务 | 入队、处理、耗时、重试、队列深度、等待时间和内存占用 |
| 依赖组件 | PostgreSQL 数据库与连接池统计、Valkey 连接池与命令耗时 |

完整指标名和标签可在 Grafana 仪表盘或 `/metrics` 输出中查看。

## PProf 诊断

需要定位 CPU 或内存异常时，运维人员可访问 `/debug/pprof/*` 获取性能诊断数据。通过 `gin.pprof.allow_ips` 限制可信来源：

```yaml
gin:
  pprof:
    allow_ips:
      - 127.0.0.1
      - 10.0.0.0/8    # 运维或跳板机网段
```

不在列表内的 IP 访问 `/debug/pprof/*` 会返回 `403 Forbidden`。

## 日志

### 后台日志

管理后台「日志」可在线查看平台近期运行记录，需要 `admin:log:read` 权限。页面按所选级别精确筛选，选择「全部」可查看所有级别；加载失败时可使用刷新重新读取。

数据库日志级别通过 `database.log.level` 设置，后台任务日志级别通过 `asynq.log.level` 设置。

### 日志文件

平台把每条日志按本地日期追加到工作目录下的 `logs/YYYY-MM-DD.log`（容器内为 `/app/logs/YYYY-MM-DD.log`，不含颜色），文件不会自动删除。需要赛后审计或长期检索时，可归档这些文件或接入集群日志采集服务。也可以通过 Kubernetes 查看应用容器日志。

### 访问日志

访问日志记录请求方法、路径、状态码和耗时，用于定位失败请求或较慢的操作。通过 `gin.access_log.exclude_paths` 排除不需要记录的路径：

```yaml
gin:
  access_log:
    exclude_paths:
      - /metrics
      - /platform/*filepath
      - /admin/system/status
      - /health
```

## 文件管理

在「文件」页面查看和管理平台文件，需要 `admin:file:list` 权限，包括：

- 题目附件（`attachment.zip`、`generator.zip`）
- 流量捕获文件（`.pcap`）
- 选手 Writeup（PDF/DOC/DOCX）

支持在线下载（`admin:file:read`）和删除（`admin:file:delete`）。

## 系统运行时设置

在「系统管理」修改并保存运行配置。查看、修改和后台重启分别需要 `admin:system:read`、`admin:system:update`、`admin:system:restart` 权限。

数据库连接、Valkey、监听地址和监听端口在页面中只读，只能通过部署配置修改。共享 PVC 固定为 `{namespace}-shared-volume`，同样由部署决定，修改后需要重新创建平台 Pod。后台「重启」用于重新加载在线设置，不会重新读取磁盘配置文件。各项设置的生效方式见[配置说明](/deploy/settings.md)。

:::warning
重启会短暂中断服务。正式比赛期间谨慎使用。
:::
