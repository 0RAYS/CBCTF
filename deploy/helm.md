> For AI agents: the complete documentation index is available at /llms.txt, the full documentation bundle is available at /llms-full.txt.

# Helm 部署

CBCTF 提供官方 Helm Chart，默认会创建应用 Deployment、Service、Ingress、ServiceAccount、ClusterRole、共享 PVC，
以及内置 PostgreSQL 和 Valkey。PostgreSQL 由 Bitnami 的
[postgresql Chart](https://github.com/bitnami/charts/tree/main/bitnami/postgresql) 部署，Valkey 由官方 Chart
[valkey-helm](https://valkey.io/valkey-helm/) 部署，两者都作为子图表引入，Chart 本身不含数据库与缓存模板。

## 前置要求

- Kubernetes 集群可用
- Helm 可用
- 集群可以拉取 `ghcr.io/0rays/cbctf`、`bitnami/postgresql`、`valkey/valkey` 以及题目镜像
- 如启用持久化，集群需要可用 StorageClass
- 动态附件输入与抓包文件需要平台和运行时 Pod 共享同一 PVC；多节点场景使用 `ReadWriteMany`
- VPC 靶机需要提前安装 Kube-OVN 和 Multus CNI
- KubeVirt VM 靶机需要提前安装 KubeVirt，并确认节点支持虚拟化

## 安装

添加 Helm Repo

```bash
helm repo add cbctf https://cbctf.0rays.club
helm repo update
```

**须使用自定义 values**

Helm values 会渲染为容器内 `/app/config.yaml`。应用 Deployment 固定为单副本、`Recreate` 策略；配置 Secret 变化触发 Pod 替换，会有短暂中断，并非滚动更新。

```bash
helm show values cbctf/cbctf > values.yaml
helm upgrade --install cbctf cbctf/cbctf -n cbctf --create-namespace -f values.yaml --wait --timeout 10m
```

:::info
运行时设置首次写入数据库后，以数据库为准。修改 values 中的 `public_url`、JWT、注册、上传限制或 Kubernetes 运行参数再升级，并不会覆盖已经保存的设置；请到「系统管理」修改并按需重启。参见[配置来源与生效时机](/deploy/settings.md)。
:::

## 升级和卸载

```bash
helm upgrade cbctf cbctf/cbctf -n cbctf -f values.yaml --version 0.6.1
helm uninstall cbctf -n cbctf
```

Chart 默认使用 `appVersion` 作为镜像标签，发布版本对应不可变镜像；具体版本与回滚方式见[发布与版本](/deploy/release.md)。

共享 PVC、PostgreSQL PVC 和 Valkey PVC 默认带有保留策略，卸载不会删除其中数据，确认备份后再手动清理。

内置 PostgreSQL 使用 `bitnami/postgresql:latest`，Bitnami 的免费镜像只发布 `latest` 与摘要标签。`latest` 跟随最新主版本，升级前请先备份 PVC；需要固定主版本时把 `postgres.image.tag` 指向摘要标签，或改用外部数据库。

## 常用 Values

| 配置项                           | 说明                                      | 示例                    |
| ----------------------------- | --------------------------------------- | --------------------- |
| `image.repository`            | 应用镜像仓库                                  | `ghcr.io/0rays/cbctf` |
| `image.tag`                   | 应用镜像标签，留空则用 Chart 的 `appVersion`        | `v0.1.0`              |
| `imagePullSecrets`            | 私有镜像拉取 Secret，作用于平台、PostgreSQL 与运行时 Pod | `[{name: regcred}]`   |
| `cbctf.k8s.image_pull_secret` | 运维自带的镜像仓库 Secret，平台读取其中的仓库凭据            | `regcred`             |
| `timezone`                    | 容器时区                                    | `Asia/Shanghai`       |
| `service.type`                | Service 类型                              | `ClusterIP`           |
| `service.port`                | Service 端口                              | `8000`                |
| `ingress.enabled`             | 是否启用 Ingress                            | `true`                |
| `ingress.className`           | IngressClass                            | `nginx`               |
| `ingress.hosts`               | 域名和路径                                   | `ctf.example.com`     |
| `ingress.tls`                 | TLS Secret 配置                           | `cbctf-tls`           |
| `resources`                   | 应用 Pod 资源限制                             | `requests.cpu: 500m`  |
| `persistence.enabled`         | 是否创建共享 PVC                              | `true`                |
| `persistence.storageClass`    | 共享 PVC 的 StorageClass                   | `nfs-client`          |
| `persistence.accessMode`      | 访问模式                                    | `ReadWriteMany`       |
| `persistence.size`            | 共享 PVC 容量                               | `20Gi`                |
| `proxy.httpsProxy`            | 平台访问镜像仓库的代理                             | `http://proxy:3128`   |
| `proxy.noProxy`               | 不走代理的地址                                 | `localhost,127.0.0.1` |

## 出站代理

平台要向镜像仓库查询标签当前指向的摘要，仓库不可达时该镜像在镜像页显示为「仓库不可达」。集群出口不通镜像仓库时，用 `proxy.httpProxy` / `proxy.httpsProxy` 为平台 Pod 指定代理；仓库查询走 HTTPS，`proxy.httpsProxy` 留空时沿用 `proxy.httpProxy`。

`proxy.noProxy` 是不走代理的地址列表，默认保留回环地址与集群内服务名。

代理只作用于平台 Pod：运行时工作负载由 kubelet 拉取镜像，走的是节点的代理配置。

## 应用配置

图片、题目附件和题解的大小限制分别使用 `cbctf.gin.upload.picture_mib`、`cbctf.gin.upload.challenge_mib`、`cbctf.gin.upload.writeup_mib`。

| 配置项                                 | 说明                                | 示例                        |
| ----------------------------------- | --------------------------------- | ------------------------- |
| `cbctf.public_url`                  | 平台公开访问地址，不带尾部 `/`                 | `https://ctf.example.com` |
| `cbctf.database.log.slow_threshold` | 慢查询阈值                             | `500ms`                   |
| `cbctf.gin.mode`                    | Gin 运行模式                          | `release`                 |
| `cbctf.gin.host`                    | 容器内监听地址                           | `0.0.0.0`                 |
| `cbctf.gin.port`                    | 容器内监听端口                           | `8000`                    |
| `cbctf.gin.upload.picture_mib`      | 图片上传大小限制，单位 MiB                   | `8`                       |
| `cbctf.gin.upload.challenge_mib`    | 题目附件上传大小限制，单位 MiB                 | `8`                       |
| `cbctf.gin.upload.writeup_mib`      | 题解上传大小限制，单位 MiB                   | `8`                       |
| `cbctf.gin.trusted_proxies`         | 可信代理 IP 或 CIDR                    | `10.244.0.0/16`           |
| `cbctf.gin.allowed_origins`         | 允许的浏览器请求 Origin                   | `https://ctf.example.com` |
| `cbctf.gin.metrics.allow_ips`       | 允许访问 `/metrics` 的 IP 或 CIDR       | `10.0.0.0/8`              |
| `cbctf.gin.pprof.allow_ips`         | 允许访问 `/debug/pprof/*` 的 IP 或 CIDR | `127.0.0.1`               |
| `cbctf.asynq.concurrency.traffic`   | 靶机流量解析任务并发                        | `2`                       |
| `cbctf.registration.enabled`        | 是否允许公开注册                          | `true`                    |
| `cbctf.registration.default_group`  | 新用户默认分组 ID，`0` 表示不指定              | `0`                       |
| `cbctf.cheat.ip.exclude`            | 作弊检测排除的 IP                        | `10.0.0.0/8`              |
| `cbctf.webhook.allowed_targets`     | Webhook 允许的目标                     | `example.com`             |

PostgreSQL 和 Valkey 密钥会写入 `/app/config.yaml`。JWT 签名密钥在首次启动时自动生成随机值写入数据库，并始终以数据库为准；轮换在「系统管理」页面进行。

管理后台不能修改数据库连接、缓存与任务队列、数据目录、监听地址和监听端口。

## PostgreSQL 和 Valkey

| 配置项                                      | 说明                        | 示例                          |
| ---------------------------------------- | ------------------------- | --------------------------- |
| `postgres.enabled`                       | 是否部署内置 PostgreSQL         | `true`                      |
| `postgres.auth.database`                 | 数据库名                      | `cbctf`                     |
| `postgres.auth.username`                 | 用户名                       | `cbctf`                     |
| `postgres.auth.password`                 | PostgreSQL 密码             | `example-postgres-password` |
| `postgres.primary.persistence.enabled`   | PostgreSQL 数据持久化          | `true`                      |
| `postgres.primary.persistence.size`      | PostgreSQL PVC 容量         | `5Gi`                       |
| `postgres.primary.extendedConfiguration` | 追加到 `postgresql.conf` 的配置 | `max_connections = 500`     |
| `postgres.service.ports.postgresql`      | PostgreSQL 端口             | `5432`                      |
| `postgres.image.*`                       | PostgreSQL 镜像仓库、标签和拉取策略   | `bitnami/postgresql:latest` |
| `postgres.global.imagePullSecrets`       | PostgreSQL 镜像拉取 Secret    | `[regcred]`                 |
| `valkey.enabled`                         | 是否部署内置 Valkey             | `true`                      |
| `valkey.externalHost`                    | 外部 Valkey 地址，关闭内置时必填      | `valkey.example.com`        |
| `valkey.password`                        | 写入平台配置的 Valkey 密码         | `example-valkey-password`   |
| `valkey.auth.aclUsers.default.password`  | 内置 Valkey 的内联密码           | `example-valkey-password`   |
| `valkey.service.port`                    | Valkey 端口                 | `6379`                      |
| `valkey.persistence.enabled`             | Valkey 数据持久化              | `true`                      |
| `valkey.persistence.size`                | Valkey PVC 容量             | `1Gi`                       |
| `valkey.persistence.storageClass`        | Valkey PVC 的 StorageClass | `nfs-client`                |
| `valkey.persistence.keepOnUninstall`     | 卸载时保留 Valkey PVC          | `true`                      |
| `valkey.image.*`                         | Valkey 镜像仓库、标签和拉取策略       | `valkey/valkey:9.1.3`       |
| `valkey.resources`                       | Valkey 资源限制               | `requests.cpu: 500m`        |
| `valkey.imagePullSecrets`                | Valkey 镜像拉取 Secret        | `[regcred]`                 |
| `valkey.extraConfig`                     | 追加到 `valkey.conf` 的配置     | `maxmemory 512mb`           |

`postgres` 下的键即 Bitnami postgresql Chart 自身的 values，`valkey` 下的键即官方 Valkey Chart 自身的 values；
未列出的配置（复制与 Sentinel、TLS、metrics exporter、备份、网络策略等）同样可用，说明见各自的 Chart 文档。

内置 PostgreSQL 的镜像使用 `bitnami/postgresql:latest`，因为 Bitnami 对免费镜像只发布 `latest` 标签。应用使用的数据库角色不是超级用户，
`pg_trgm` 扩展需要用渲染出的 Secret 中的 `postgres` 超级用户创建，否则平台启动时只会记录一条跳过扩展的警告。

内置 Valkey 的地址由 Chart 渲染为 `{release}-valkey.{namespace}`，内置 PostgreSQL 的地址为 `{release}-postgres.{namespace}`；
平台配置中的密码直接取自 `valkey.auth.aclUsers.default.password` 与 `postgres.auth.password`，不存在第二个需要同步的密码字段。
若改用 `valkey.auth.usersExistingSecret` 提供密码，则必须同时填写 `valkey.password`，Chart 会渲染报错而不是静默使用错误的密码。

关闭内置组件时必须设置 `externalHost`，地址按原值使用，不追加命名空间。认证和端口仍使用对应的密码字段与 `service.ports.postgresql` / `service.port`：

```yaml
postgres:
  enabled: false
  externalHost: postgres.example.com
  service:
    ports:
      postgresql: 5432
  auth:
    database: cbctf
    username: cbctf
    password: replace-with-database-password
valkey:
  enabled: false
  externalHost: valkey.example.com
  service:
    port: 6379
  password: replace-with-valkey-password
cbctf:
  database:
    postgres:
      sslmode: true
```

PostgreSQL 需允许安装 `pg_trgm` 扩展，并提供足够的连接数。使用数据库连接代理时，请选择直连或 session pooling；transaction pooling 不适用于平台的任务协调。
Valkey 需提供可直接连接的单实例地址；平台使用与 Redis 协议兼容的客户端，外部服务若启用了 Sentinel 或集群模式，
仍需按单实例地址接入。

内置 PostgreSQL 的 `auth` 变量仅初始化空数据目录；对已有 PVC 修改 values 中的密码不会执行数据库 `ALTER ROLE`，应先协调修改数据库凭据。
关闭 `postgres.primary.persistence.enabled`，或同时将 `valkey.persistence.enabled` 置为 `false` 并清空 `valkey.persistence.size`，会让对应组件使用 `emptyDir`，Pod 重建会丢失数据。

:::warning 升级内置组件
内置 PostgreSQL 由 Bitnami postgresql Chart 部署，数据目录格式与手写 StatefulSet 不兼容：从手写 StatefulSet 部署的实例需先删除该 StatefulSet 与 PVC
`data-<release>-postgres-0`，升级后数据库重新初始化。内置 PostgreSQL 的存储、追加配置与服务端口分别使用 `postgres.primary.persistence.*`、
`postgres.primary.extendedConfiguration`、`postgres.service.ports.postgresql`，Valkey 的存储与追加配置分别使用 `valkey.persistence.*` 与 `valkey.extraConfig`。
:::

## 共享数据卷与镜像凭据

- 平台挂载 `/app/data`，共享 PVC 固定命名为 `{namespace}-shared-volume`，后端的生成器和抓包容器使用同一卷。
- `persistence.enabled: false` 仅使平台数据使用临时卷，不会为运行时 Pod 创建共享 PVC；这不适用于需要动态附件或抓包的部署。
- `imagePullSecrets` 用于 Chart 管理的平台和 PostgreSQL Pod，同时写入运行时 ServiceAccount（默认 `{namespace}-runtime`），因此后端创建的题目、生成器、FRPC 和预热 Job 也能用同一份凭据拉取私有镜像。Valkey 由官方 Chart 渲染，从 Docker Hub 拉取 `valkey/valkey`，私有镜像仓库请使用 `valkey.image.registry` 与 `valkey.imagePullSecrets`。运行时 ServiceAccount 只存在于 release 命名空间，运行命名空间必须与之一致。VM 的 containerDisk 私有镜像还需按 KubeVirt 的拉取凭据机制单独验证。
- `cbctf.k8s.image_pull_secret` 指向运维自带的镜像仓库 Secret，平台读取其中的仓库凭据来比较节点镜像与仓库当前提供的镜像，Chart 只为这一个 Secret 授予读取权限，不创建镜像仓库 Secret。该 Secret 也会加入平台 Pod 与运行时 ServiceAccount 的拉取列表。
- Chart 的 `nodeSelector`、`tolerations`、`affinity`、`resources` 作用于平台 Pod，不等于题目调度和资源配置；题目资源来自 Compose。

## Kubernetes 靶机配置

| 配置项                             | 说明                                   | 示例                                     |
| ------------------------------- | ------------------------------------ | -------------------------------------- |
| `serviceAccount.create`         | 是否创建应用 ServiceAccount                | `true`                                 |
| `cbctf.k8s.capture.image`       | 流量捕获镜像                               | `ghcr.io/domcyrus/rustnet:latest`      |
| `cbctf.k8s.capture.enabled`     | 是否开启抓包容器                             | `true`                                 |
| `cbctf.k8s.generator.image`     | 独立生成器镜像地址，默认 `latest` 指向最近一次发布的生成器镜像 | `ghcr.io/0rays/cbctf-generator:latest` |
| `cbctf.k8s.generator.pool_size` | 每比赛、每动态题的生成器池容量                      | `2`                                    |
| `cbctf.k8s.frp.enabled`         | 是否启用 FRP 端口暴露                        | `false`                                |
| `cbctf.k8s.frp.frpc_image`      | FRP client 镜像                        | `ghcr.io/fatedier/frpc:v0.72.0`        |
| `cbctf.k8s.frp.nginx_image`     | FRP 转发辅助 Nginx 镜像                    | `nginx:latest`                         |
| `cbctf.k8s.frp.frps`            | FRPS 服务端、token 和端口池                  | `host: frps.example.com`               |
| `cbctf.k8s.victim.timeout.pod`  | Pod 形态靶机的就绪时限，秒                      | `240`                                  |
| `cbctf.k8s.victim.timeout.vpc`  | VPC 与靶场形态靶机的就绪时限，秒                   | `600`                                  |

FRPS 服务端的最小配置见 [example/frp/frps.toml](https://github.com/0RAYS/CBCTF/blob/main/example/frp/frps.toml)。

Chart 使用命名空间 Role 管理 Pod、Service、Job、NetworkPolicy、ConfigMap、Multus NAD 和 VM，使用 ClusterRole 管理节点读取及 Kube-OVN 集群级资源。Chart 不会安装 KubeVirt、Kube-OVN 或 Multus，需要时请先在集群层面安装这些组件。

| API group              | Resources                        | Verbs                                                          | 用途                           |
| ---------------------- | -------------------------------- | -------------------------------------------------------------- | ---------------------------- |
| core                   | `pods`                           | `create`, `get`, `list`, `watch`, `delete`, `deletecollection` | 创建靶机、生成器、FRPC Pod，并等待状态和清理   |
| core                   | `pods/log`                       | `get`                                                          | 读取 Pod 日志                    |
| core                   | `services`                       | `create`, `list`, `delete`                                     | 创建 ClusterIP / NodePort 暴露   |
| core                   | `configmaps`                     | `create`, `get`, `list`, `watch`, `delete`, `deletecollection` | 题目文件配置与资源清理                  |
| core                   | `persistentvolumeclaims`         | `get`                                                          | 启动时检查共享 PVC                  |
| core                   | `namespaces`                     | `get`                                                          | 启动时检查靶机命名空间                  |
| core                   | `nodes`                          | `list`                                                         | 枚举节点镜像和预拉取目标节点               |
| `batch`                | `jobs`                           | `create`                                                       | 创建镜像预拉取 Job                  |
| `networking.k8s.io`    | `networkpolicies`                | `create`, `deletecollection`                                   | 创建和清理靶机网络策略                  |
| `discovery.k8s.io`     | `endpointslices`                 | `deletecollection`                                             | 清理 Service 产生的 EndpointSlice |
| `authorization.k8s.io` | `selfsubjectaccessreviews`       | `create`                                                       | 启动时执行权限自检                    |
| `k8s.cni.cncf.io`      | `network-attachment-definitions` | `create`, `get`, `deletecollection`                            | VPC 模式下创建和清理 Multus NAD      |
| `kubevirt.io`          | `virtualmachines`                | `create`, `get`, `list`, `watch`, `deletecollection`           | VM 创建、状态检查及清理                |
| `kubeovn.io`           | `subnets`                        | `create`, `get`, `deletecollection`                            | VPC 模式下创建和清理 Kube-OVN 子网     |
| `kubeovn.io`           | `vpcs`                           | `create`, `get`, `list`, `watch`, `delete`, `deletecollection` | VPC 资源树及级联删除确认               |
| `kubeovn.io`           | `ips`                            | `deletecollection`                                             | 清理 Kube-OVN IP 分配            |

如果使用自定义 ServiceAccount 或外部 RBAC，可以用下面的命令提前检查关键权限：

```bash
kubectl auth can-i create pods -n cbctf --as=system:serviceaccount:cbctf:cbctf
kubectl auth can-i watch pods -n cbctf --as=system:serviceaccount:cbctf:cbctf
kubectl auth can-i create selfsubjectaccessreviews.authorization.k8s.io --as=system:serviceaccount:cbctf:cbctf
kubectl auth can-i create network-attachment-definitions.k8s.cni.cncf.io -n cbctf --as=system:serviceaccount:cbctf:cbctf
kubectl auth can-i create virtualmachines.kubevirt.io -n cbctf --as=system:serviceaccount:cbctf:cbctf
kubectl auth can-i create subnets.kubeovn.io --as=system:serviceaccount:cbctf:cbctf
```

## Ingress 示例

```yaml
cbctf:
  public_url: "https://ctf.example.com"
  gin:
    allowed_origins:
      - "https://ctf.example.com"
    trusted_proxies:
      - "10.244.0.0/16"
    pprof:
      allow_ips:
        - "127.0.0.1"
        - "10.244.0.0/16"

postgres:
  auth:
    password: "replace-with-database-password"
valkey:
  auth:
    aclUsers:
      default:
        password: "replace-with-valkey-password"
persistence:
  storageClass: nfs-client

ingress:
  enabled: true
  className: nginx
  annotations:
    nginx.ingress.kubernetes.io/proxy-body-size: "16m"
  hosts:
    - host: ctf.example.com
      paths:
        - path: /
          pathType: Prefix
  tls:
    - secretName: cbctf-tls
      hosts:
        - ctf.example.com
```

## 安装后检查

```bash
kubectl get pods -n cbctf
kubectl logs -n cbctf deployment/cbctf
kubectl get pvc -n cbctf
kubectl get ingress -n cbctf
```

检查初始管理员密码：

```bash
kubectl logs -n cbctf deployment/cbctf | grep "Init Admin"
```

如果 Pod 反复重启，优先检查日志中的数据库、Valkey、RBAC、PVC、KubeVirt、Kube-OVN/Multus 相关错误。

## 启动时资源检查

Helm 安装后，应用启动时只检查以下资源，不自动创建命名空间或 PVC：

- 命名空间：`{namespace}`
- 共享存储 PVC：`{namespace}-shared-volume`，固定按命名空间命名
- Kubernetes API 权限：上方 RBAC 表中的所有 verbs

:::warning
命名空间或必需 RBAC 缺失会使启动失败；PVC 缺失会记录警告，随后动态附件和启用抓包的靶机可能无法启动。KubeVirt 资源不会在启动时创建，只有启动包含 `x-isvm: true` 的 VM 靶机时才会创建对应
`VirtualMachine`。
:::
