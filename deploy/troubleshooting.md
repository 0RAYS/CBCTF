> For AI agents: the complete documentation index is available at /llms.txt, the full documentation bundle is available at /llms-full.txt.

# 常见问题

## 健康检查

`GET /health` 返回平台与依赖服务的连接状态，响应只包含各部分的状态：

```json
{ "server": true, "valkey": true, "postgres": true }
```

该路由不受频率限制约束，可直接用于存活与就绪探针。数据库或 Valkey 不可用时，对应的值为 `false`，响应状态码为 `503`。

## 服务启动失败

排查顺序：

1. 查看应用日志：`kubectl logs -n cbctf deployment/cbctf`
2. 检查 PostgreSQL 和 Valkey Pod 是否 Ready
3. 检查应用配置 Secret 中的数据库、Valkey、JWT 配置是否正确
4. 检查应用 ServiceAccount 是否同时绑定 Chart 的 Role 和 ClusterRole
5. 如果使用 VPC 网络，检查 Kube-OVN 和 Multus
6. 如果使用 VM 靶机，检查 KubeVirt 组件、CRD 和节点虚拟化能力

## 数据库连接失败

关闭内置 PostgreSQL/Valkey 后，请填写相应的 `externalHost`，并检查应用配置中的地址能否从平台 Pod 访问。

常见原因：

- PostgreSQL Pod 未启动或 Service 名称不可解析
- `postgres.auth.password` 与应用配置 Secret 中的密码不一致
- 数据库 PVC 损坏、容量不足或权限异常
- 修改了 values 密码，但已有 PostgreSQL 数据目录中的角色密码未变更
- 外部数据库要求 SSL，但 `database.postgres.sslmode` 未设置为 `true`

应用启动时会自动迁移数据库。如果迁移失败，服务会退出，需要先修复数据库连接或权限问题。

## Valkey 连接失败

Valkey 用于缓存和后台任务队列，兼容 Redis 协议。连接失败会影响登录状态、限流、后台任务、邮件、Webhook、动态附件和靶机操作。

排查方向：

- Valkey Pod、Service 是否正常，内置实例名为 `{release}-valkey`
- `valkey.auth.aclUsers.default.password` 是否与应用配置 Secret 中的密码一致；使用外部服务或 `valkey.auth.usersExistingSecret` 时改为检查 `valkey.password`
- 网络策略或命名空间 DNS 是否阻断访问
- Valkey PVC 是否容量不足

## 前端页面无法访问

平台页面位于 `/platform/`，登录页地址为 `/platform/#/login`。请确认反向代理正确转发该路径及其静态资源。

排查方向：

- 访问路径是否包含 `/platform/`
- Ingress 是否把 `/` 路径转发到应用 Service
- `cbctf.public_url` 是否为实际外部地址，且没有尾部 `/`
- 浏览器控制台是否有 CORS 或资源加载错误

## Helm 部署后无法访问

排查方向：

- `kubectl get ingress -n cbctf` 查看 Ingress 是否生成
- 检查 IngressClass、域名解析、TLS Secret 和负载均衡地址
- 检查 Service 端口是否为 `8000`，应用容器端口是否为 `cbctf.gin.port`
- 使用 `kubectl port-forward -n cbctf svc/cbctf 8000:8000` 判断应用本身是否正常

## 登录或 OAuth 跳转异常

排查方向：

- `cbctf.public_url` 必须是用户浏览器可访问的外部地址
- OAuth 提供商回调地址应指向后端的 `/oauth/{provider}/callback`
- 如果前后端分离，当前 OAuth 登录完成后仍默认跳回后端 `/platform/#/oauth/callback` 页面
- 检查 `gin.allowed_origins` 是否包含前端页面发起请求时的 `Origin`
- 检查浏览器是否保存认证 Cookie：同源 HTTP 应为 `SameSite=Lax`，跨域登录为 `SameSite=None; Secure`，后者需要 HTTPS
- 新用户登录后接口提示权限不足：检查是否加入了带 `user` 角色的分组；`registration.default_group: 0` 不自动授权
- 注册或加入队伍失败：检查账号是否验证邮箱，SMTP 是否可用

## 修改 values 后配置没有变化

`public_url`、JWT、注册策略、Gin 运行策略及 Kubernetes 运行参数在首次启动后保存在数据库。检查「系统管理」中读取的实际值，保存后按[生效时机](/deploy/settings.md)重启。数据库连接、监听地址、数据路径和共享 PVC 来自部署文件，应重建 Pod。

## 上传失败

排查方向：

- 对应的 `gin.upload.picture_mib` / `gin.upload.challenge_mib` / `gin.upload.writeup_mib` 是否小于上传请求大小（MiB）
- Ingress 或反向代理是否有更小的 body size 限制
- `/app/data` PVC 是否可写、容量是否充足
- 管理员或用户是否具备对应上传权限
- Writeup 只接受 `.pdf`、`.doc`、`.docx`；ZIP 是管理员导出整场题解的格式

## 靶机无法启动

排查方向：

- 应用日志和任务日志是否有 Kubernetes API 错误
- ServiceAccount 是否有创建、读取、监听和清理 Pod，以及管理 Service、NetworkPolicy、Job、Multus、KubeVirt、Kube-OVN 资源的权限
- 题目镜像是否存在、tag 是否正确、节点是否能拉取
- 集群 CPU、内存、存储或配额是否不足
- 题目端口、资源、环境变量和 Flag 注入配置是否正确
- VPC 模式是否安装 Kube-OVN/Multus，并配置节点标签
- VM 模式是否安装 KubeVirt，service 是否配置 `x-isvm: true`、`mem_limit`、VPC 网络、静态 IP 和 MAC 地址
- FRP 模式是否配置可用 FRPS、token 和端口池
- 启用 FRP 但没有配置 FRPS 时，靶机按未启用 FRP 启动（NodePort 暴露），系统配置保持不变，系统日志中会有一条警告

## 抓包容器退出 / 没有 pcap

抓包容器（`capture`）异常退出时，靶机通常会被判定启动失败并回收。先看容器日志：

```bash
kubectl logs -n cbctf <victim-pod> -c capture
```

常见报错与处理：

- `failed to prepare runtime outputs` 且提示 `output directory is owned or writable by an untrusted user`：抓包镜像为 rustnet 1.7 及以上版本，它在打开 pcap 前会校验输出路径上每个目录的属主，只接受 root 或「调用者」属主的目录。平台已通过 `SUDO_UID`/`SUDO_GID` 声明降权身份，若仍报错，检查该镜像是否为 1.7 之前的老版本或被改过的镜像。
- `interactive mode requires a terminal`：抓包容器缺少终端。平台已为抓包容器开启 `stdin` 与 `tty`，若镜像版本较老不支持该组合，请升级镜像。
- 流量目录里没有 `pod-*.pcap`：确认共享卷可写、抓包容器未被 OOMKilled，以及抓包镜像中的二进制路径仍为 `/usr/local/bin/rustnet`。

镜像版本要求：平台已验证 rustnet 1.3–1.7。抓包镜像通过「系统管理」中的 `k8s.capture.image` 设置修改，该设置保存在数据库中，优先于配置文件与 Chart 的取值。

## KubeVirt VM 启动失败

排查方向：

- `kubectl get vm -n cbctf` 查看 `VirtualMachine` 是否创建
- `kubectl describe vm <name> -n cbctf` 和 `kubectl describe vmi <name> -n cbctf` 查看 KubeVirt 事件
- 检查 `kubevirt.io/virtualmachines` RBAC 是否包含 `create`、`get`、`deletecollection`
- 检查 VM 镜像是否是可启动的 KubeVirt `containerDisk` 镜像
- 检查节点是否支持虚拟化，KubeVirt 组件和 `virt-launcher` Pod 是否正常
- 检查 compose 是否使用 VPC 网络，并为每张 VM 网卡配置合法的 `ipv4_address` 和 `mac_address`
- 如果 cloud-init 未生效，检查镜像内是否安装并启用 cloud-init，`x-cloudinit.write_files` 路径和权限是否正确

## 启动时报缺少 Kubernetes 权限

如果启动日志出现 `Missing K8s permissions` 或 `Insufficient K8s permissions`，请检查平台 ServiceAccount 是否具有所选题型需要的集群权限。

排查方向：

- 使用 Helm Chart 的 ServiceAccount、Role/RoleBinding 和 ClusterRole/ClusterRoleBinding，或完整同步两组规则到自定义 RBAC
- 确认 `pods` 包含 `watch`，否则创建 Pod 后无法等待 Running 状态
- 确认 `authorization.k8s.io/selfsubjectaccessreviews` 包含 `create`，否则启动自检本身无法执行
- VPC 模式需要 `k8s.cni.cncf.io/network-attachment-definitions` 和 `kubeovn.io/subnets`、`vpcs`、`ips` 权限
- VM 模式需要 `kubevirt.io/virtualmachines` 的 `create`、`get`、`list`、`watch`、`deletecollection`

## 镜像拉取失败

排查方向：

- 镜像仓库地址、tag、平台架构是否正确
- 平台 Pod 的私有仓库检查 `imagePullSecrets`；题目、生成器和预热 Pod 使用 `{namespace}-runtime` ServiceAccount，凭据挂在该 ServiceAccount 上
- 节点是否可以访问镜像仓库
- 是否达到镜像仓库限流

## 邮件发送失败

排查方向：

- 后台 SMTP 配置是否正确
- Valkey 和邮件任务队列是否正常
- SMTP 服务是否允许集群出口访问
- 发件账号、密码、TLS/端口设置是否符合服务商要求

## 动态附件一直未就绪

- 在比赛的「生成器」页面确认实例 Ready；全局测试生成器不供比赛队伍使用
- 平台与生成器必须挂载同一个 PVC，卷名固定为 `{namespace}-shared-volume`；确认 Chart 与应用镜像版本匹配
- 平台必须能够连接 generator Pod IP 的 TCP 8080
- 查看生成器日志与任务日志，检查 `/root/run.sh` 可执行、依赖已安装，且在一分钟内同步写出有效 ZIP
- `generator.zip` 必须以脚本/资源为根目录，而不是再套一层目录；重复测试可清理脚本自己的临时文件，避免复用上个团队产物

## Webhook 失败

排查方向：

- Webhook 目标是否在 `webhook.allowed_targets` 允许范围内
- 集群是否能访问目标地址
- 目标服务是否返回非 2xx 状态
- 查看后台 Webhook 历史记录和任务日志

## 安全建议

:::warning

- 首次登录后立即修改 `admin` 密码
- `gin.jwt.secret` 首次启动自动生成并写入数据库；轮换使用「系统管理」页面，修改部署配置无效
- 数据库、Valkey、SMTP、OAuth、FRP 使用强密码或随机密钥
- 使用 HTTPS，并正确配置 Ingress TLS
- 限制管理后台访问来源，按角色授予最小权限
- Kubernetes RBAC 只授予平台运行所需的权限
- 为题目容器设置 CPU、内存、网络和命名空间隔离
- 定期备份 PostgreSQL 和 `/app/data`
- `config.yaml`、kubeconfig、私有镜像凭据和含敏感信息的日志不对外公开
  :::
