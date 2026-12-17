"use strict";(self.rspackChunkcbctf_docs=self.rspackChunkcbctf_docs||[]).push([["iq"],{PC(e,i,s){s.N(i);var d=s.r("A"),r=s.r("R");function c(e){let i={a:"a",code:"code",h1:"h1",h2:"h2",li:"li",ol:"ol",p:"p",pre:"pre",span:"span",ul:"ul",...r.R(),...e.components};return(0,d.jsxs)(d.Fragment,{children:[(0,d.jsxs)(i.h1,{id:"常见问题",children:[(0,d.jsx)(i.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#常见问题",children:"#"}),"常见问题"]}),`
`,(0,d.jsxs)(i.h2,{id:"健康检查",children:[(0,d.jsx)(i.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#健康检查",children:"#"}),"健康检查"]}),`
`,(0,d.jsxs)(i.p,{children:[(0,d.jsx)(i.code,{children:"GET /health"})," 返回平台与依赖服务的连接状态，响应只包含各部分的状态："]}),`
`,(0,d.jsx)(d.Fragment,{children:(0,d.jsx)(i.pre,{className:"shiki css-variables",tabIndex:"0",lang:"json",children:(0,d.jsx)(i.code,{children:(0,d.jsxs)(i.span,{className:"line",children:[(0,d.jsx)(i.span,{children:"{ "}),(0,d.jsx)(i.span,{children:'"server"'}),(0,d.jsx)(i.span,{children:":"}),(0,d.jsx)(i.span,{children:" true"}),(0,d.jsx)(i.span,{children:","}),(0,d.jsx)(i.span,{children:' "valkey"'}),(0,d.jsx)(i.span,{children:":"}),(0,d.jsx)(i.span,{children:" true"}),(0,d.jsx)(i.span,{children:","}),(0,d.jsx)(i.span,{children:' "postgres"'}),(0,d.jsx)(i.span,{children:":"}),(0,d.jsx)(i.span,{children:" true"}),(0,d.jsx)(i.span,{children:" }"})]})})})}),`
`,(0,d.jsxs)(i.p,{children:["该路由不受频率限制约束，可直接用于存活与就绪探针。数据库或 Valkey 不可用时，对应的值为 ",(0,d.jsx)(i.code,{children:"false"}),"，响应状态码为 ",(0,d.jsx)(i.code,{children:"503"}),"。"]}),`
`,(0,d.jsxs)(i.h2,{id:"服务启动失败",children:[(0,d.jsx)(i.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#服务启动失败",children:"#"}),"服务启动失败"]}),`
`,(0,d.jsx)(i.p,{children:"排查顺序："}),`
`,(0,d.jsxs)(i.ol,{children:[`
`,(0,d.jsxs)(i.li,{children:["查看应用日志：",(0,d.jsx)(i.code,{children:"kubectl logs -n cbctf deployment/cbctf"})]}),`
`,(0,d.jsx)(i.li,{children:"检查 PostgreSQL 和 Valkey Pod 是否 Ready"}),`
`,(0,d.jsx)(i.li,{children:"检查应用配置 Secret 中的数据库、Valkey、JWT 配置是否正确"}),`
`,(0,d.jsx)(i.li,{children:"检查应用 ServiceAccount 是否同时绑定 Chart 的 Role 和 ClusterRole"}),`
`,(0,d.jsx)(i.li,{children:"如果使用 VPC 网络，检查 Kube-OVN 和 Multus"}),`
`,(0,d.jsx)(i.li,{children:"如果使用 VM 靶机，检查 KubeVirt 组件、CRD 和节点虚拟化能力"}),`
`]}),`
`,(0,d.jsxs)(i.h2,{id:"数据库连接失败",children:[(0,d.jsx)(i.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#数据库连接失败",children:"#"}),"数据库连接失败"]}),`
`,(0,d.jsxs)(i.p,{children:["关闭内置 PostgreSQL/Valkey 后，请填写相应的 ",(0,d.jsx)(i.code,{children:"externalHost"}),"，并检查应用配置中的地址能否从平台 Pod 访问。"]}),`
`,(0,d.jsx)(i.p,{children:"常见原因："}),`
`,(0,d.jsxs)(i.ul,{children:[`
`,(0,d.jsx)(i.li,{children:"PostgreSQL Pod 未启动或 Service 名称不可解析"}),`
`,(0,d.jsxs)(i.li,{children:[(0,d.jsx)(i.code,{children:"postgres.auth.password"})," 与应用配置 Secret 中的密码不一致"]}),`
`,(0,d.jsx)(i.li,{children:"数据库 PVC 损坏、容量不足或权限异常"}),`
`,(0,d.jsx)(i.li,{children:"修改了 values 密码，但已有 PostgreSQL 数据目录中的角色密码未变更"}),`
`,(0,d.jsxs)(i.li,{children:["外部数据库要求 SSL，但 ",(0,d.jsx)(i.code,{children:"database.postgres.sslmode"})," 未设置为 ",(0,d.jsx)(i.code,{children:"true"})]}),`
`]}),`
`,(0,d.jsx)(i.p,{children:"应用启动时会自动迁移数据库。如果迁移失败，服务会退出，需要先修复数据库连接或权限问题。"}),`
`,(0,d.jsxs)(i.h2,{id:"valkey-连接失败",children:[(0,d.jsx)(i.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#valkey-连接失败",children:"#"}),"Valkey 连接失败"]}),`
`,(0,d.jsx)(i.p,{children:"Valkey 用于缓存和后台任务队列，兼容 Redis 协议。连接失败会影响登录状态、限流、后台任务、邮件、Webhook、动态附件和靶机操作。"}),`
`,(0,d.jsx)(i.p,{children:"排查方向："}),`
`,(0,d.jsxs)(i.ul,{children:[`
`,(0,d.jsxs)(i.li,{children:["Valkey Pod、Service 是否正常，内置实例名为 ",(0,d.jsx)(i.code,{children:"{release}-valkey"})]}),`
`,(0,d.jsxs)(i.li,{children:[(0,d.jsx)(i.code,{children:"valkey.auth.aclUsers.default.password"})," 是否与应用配置 Secret 中的密码一致；使用外部服务或 ",(0,d.jsx)(i.code,{children:"valkey.auth.usersExistingSecret"})," 时改为检查 ",(0,d.jsx)(i.code,{children:"valkey.password"})]}),`
`,(0,d.jsx)(i.li,{children:"网络策略或命名空间 DNS 是否阻断访问"}),`
`,(0,d.jsx)(i.li,{children:"Valkey PVC 是否容量不足"}),`
`]}),`
`,(0,d.jsxs)(i.h2,{id:"前端页面无法访问",children:[(0,d.jsx)(i.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#前端页面无法访问",children:"#"}),"前端页面无法访问"]}),`
`,(0,d.jsxs)(i.p,{children:["平台页面位于 ",(0,d.jsx)(i.code,{children:"/platform/"}),"，登录页地址为 ",(0,d.jsx)(i.code,{children:"/platform/#/login"}),"。请确认反向代理正确转发该路径及其静态资源。"]}),`
`,(0,d.jsx)(i.p,{children:"排查方向："}),`
`,(0,d.jsxs)(i.ul,{children:[`
`,(0,d.jsxs)(i.li,{children:["访问路径是否包含 ",(0,d.jsx)(i.code,{children:"/platform/"})]}),`
`,(0,d.jsxs)(i.li,{children:["Ingress 是否把 ",(0,d.jsx)(i.code,{children:"/"})," 路径转发到应用 Service"]}),`
`,(0,d.jsxs)(i.li,{children:[(0,d.jsx)(i.code,{children:"cbctf.public_url"})," 是否为实际外部地址，且没有尾部 ",(0,d.jsx)(i.code,{children:"/"})]}),`
`,(0,d.jsx)(i.li,{children:"浏览器控制台是否有 CORS 或资源加载错误"}),`
`]}),`
`,(0,d.jsxs)(i.h2,{id:"helm-部署后无法访问",children:[(0,d.jsx)(i.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#helm-部署后无法访问",children:"#"}),"Helm 部署后无法访问"]}),`
`,(0,d.jsx)(i.p,{children:"排查方向："}),`
`,(0,d.jsxs)(i.ul,{children:[`
`,(0,d.jsxs)(i.li,{children:[(0,d.jsx)(i.code,{children:"kubectl get ingress -n cbctf"})," 查看 Ingress 是否生成"]}),`
`,(0,d.jsx)(i.li,{children:"检查 IngressClass、域名解析、TLS Secret 和负载均衡地址"}),`
`,(0,d.jsxs)(i.li,{children:["检查 Service 端口是否为 ",(0,d.jsx)(i.code,{children:"8000"}),"，应用容器端口是否为 ",(0,d.jsx)(i.code,{children:"cbctf.gin.port"})]}),`
`,(0,d.jsxs)(i.li,{children:["使用 ",(0,d.jsx)(i.code,{children:"kubectl port-forward -n cbctf svc/cbctf 8000:8000"})," 判断应用本身是否正常"]}),`
`]}),`
`,(0,d.jsxs)(i.h2,{id:"登录或-oauth-跳转异常",children:[(0,d.jsx)(i.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#登录或-oauth-跳转异常",children:"#"}),"登录或 OAuth 跳转异常"]}),`
`,(0,d.jsx)(i.p,{children:"排查方向："}),`
`,(0,d.jsxs)(i.ul,{children:[`
`,(0,d.jsxs)(i.li,{children:[(0,d.jsx)(i.code,{children:"cbctf.public_url"})," 必须是用户浏览器可访问的外部地址"]}),`
`,(0,d.jsxs)(i.li,{children:["OAuth 提供商回调地址应指向后端的 ",(0,d.jsx)(i.code,{children:"/oauth/{provider}/callback"})]}),`
`,(0,d.jsxs)(i.li,{children:["如果前后端分离，当前 OAuth 登录完成后仍默认跳回后端 ",(0,d.jsx)(i.code,{children:"/platform/#/oauth/callback"})," 页面"]}),`
`,(0,d.jsxs)(i.li,{children:["检查 ",(0,d.jsx)(i.code,{children:"gin.allowed_origins"})," 是否包含前端页面发起请求时的 ",(0,d.jsx)(i.code,{children:"Origin"})]}),`
`,(0,d.jsxs)(i.li,{children:["检查浏览器是否保存认证 Cookie：同源 HTTP 应为 ",(0,d.jsx)(i.code,{children:"SameSite=Lax"}),"，跨域登录为 ",(0,d.jsx)(i.code,{children:"SameSite=None; Secure"}),"，后者需要 HTTPS"]}),`
`,(0,d.jsxs)(i.li,{children:["新用户登录后接口提示权限不足：检查是否加入了带 ",(0,d.jsx)(i.code,{children:"user"})," 角色的分组；",(0,d.jsx)(i.code,{children:"registration.default_group: 0"})," 不自动授权"]}),`
`,(0,d.jsx)(i.li,{children:"注册或加入队伍失败：检查账号是否验证邮箱，SMTP 是否可用"}),`
`]}),`
`,(0,d.jsxs)(i.h2,{id:"修改-values-后配置没有变化",children:[(0,d.jsx)(i.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#修改-values-后配置没有变化",children:"#"}),"修改 values 后配置没有变化"]}),`
`,(0,d.jsxs)(i.p,{children:[(0,d.jsx)(i.code,{children:"public_url"}),"、JWT、注册策略、Gin 运行策略及 Kubernetes 运行参数在首次启动后保存在数据库。检查「系统管理」中读取的实际值，保存后按",(0,d.jsx)(i.a,{href:"/deploy/settings.html",children:"生效时机"}),"重启。数据库连接、监听地址、数据路径和共享 PVC 来自部署文件，应重建 Pod。"]}),`
`,(0,d.jsxs)(i.h2,{id:"上传失败",children:[(0,d.jsx)(i.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#上传失败",children:"#"}),"上传失败"]}),`
`,(0,d.jsx)(i.p,{children:"排查方向："}),`
`,(0,d.jsxs)(i.ul,{children:[`
`,(0,d.jsxs)(i.li,{children:["对应的 ",(0,d.jsx)(i.code,{children:"gin.upload.picture_mib"})," / ",(0,d.jsx)(i.code,{children:"gin.upload.challenge_mib"})," / ",(0,d.jsx)(i.code,{children:"gin.upload.writeup_mib"})," 是否小于上传请求大小（MiB）"]}),`
`,(0,d.jsx)(i.li,{children:"Ingress 或反向代理是否有更小的 body size 限制"}),`
`,(0,d.jsxs)(i.li,{children:[(0,d.jsx)(i.code,{children:"/app/data"})," PVC 是否可写、容量是否充足"]}),`
`,(0,d.jsx)(i.li,{children:"管理员或用户是否具备对应上传权限"}),`
`,(0,d.jsxs)(i.li,{children:["Writeup 只接受 ",(0,d.jsx)(i.code,{children:".pdf"}),"、",(0,d.jsx)(i.code,{children:".doc"}),"、",(0,d.jsx)(i.code,{children:".docx"}),"；ZIP 是管理员导出整场题解的格式"]}),`
`]}),`
`,(0,d.jsxs)(i.h2,{id:"靶机无法启动",children:[(0,d.jsx)(i.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#靶机无法启动",children:"#"}),"靶机无法启动"]}),`
`,(0,d.jsx)(i.p,{children:"排查方向："}),`
`,(0,d.jsxs)(i.ul,{children:[`
`,(0,d.jsx)(i.li,{children:"应用日志和任务日志是否有 Kubernetes API 错误"}),`
`,(0,d.jsx)(i.li,{children:"ServiceAccount 是否有创建、读取、监听和清理 Pod，以及管理 Service、NetworkPolicy、Job、Multus、KubeVirt、Kube-OVN 资源的权限"}),`
`,(0,d.jsx)(i.li,{children:"题目镜像是否存在、tag 是否正确、节点是否能拉取"}),`
`,(0,d.jsx)(i.li,{children:"集群 CPU、内存、存储或配额是否不足"}),`
`,(0,d.jsx)(i.li,{children:"题目端口、资源、环境变量和 Flag 注入配置是否正确"}),`
`,(0,d.jsx)(i.li,{children:"VPC 模式是否安装 Kube-OVN/Multus，并配置节点标签"}),`
`,(0,d.jsxs)(i.li,{children:["VM 模式是否安装 KubeVirt，service 是否配置 ",(0,d.jsx)(i.code,{children:"x-isvm: true"}),"、",(0,d.jsx)(i.code,{children:"mem_limit"}),"、VPC 网络、静态 IP 和 MAC 地址"]}),`
`,(0,d.jsx)(i.li,{children:"FRP 模式是否配置可用 FRPS、token 和端口池"}),`
`,(0,d.jsx)(i.li,{children:"启用 FRP 但没有配置 FRPS 时，靶机按未启用 FRP 启动（NodePort 暴露），系统配置保持不变，系统日志中会有一条警告"}),`
`]}),`
`,(0,d.jsxs)(i.h2,{id:"抓包容器退出--没有-pcap",children:[(0,d.jsx)(i.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#抓包容器退出--没有-pcap",children:"#"}),"抓包容器退出 / 没有 pcap"]}),`
`,(0,d.jsxs)(i.p,{children:["抓包容器（",(0,d.jsx)(i.code,{children:"capture"}),"）异常退出时，靶机通常会被判定启动失败并回收。先看容器日志："]}),`
`,(0,d.jsx)(d.Fragment,{children:(0,d.jsx)(i.pre,{className:"shiki css-variables",tabIndex:"0",lang:"bash",children:(0,d.jsx)(i.code,{children:(0,d.jsxs)(i.span,{className:"line",children:[(0,d.jsx)(i.span,{children:"kubectl"}),(0,d.jsx)(i.span,{children:" logs"}),(0,d.jsx)(i.span,{children:" -n"}),(0,d.jsx)(i.span,{children:" cbctf"}),(0,d.jsx)(i.span,{children:" <"}),(0,d.jsx)(i.span,{children:"victim-po"}),(0,d.jsx)(i.span,{children:"d"}),(0,d.jsx)(i.span,{children:">"}),(0,d.jsx)(i.span,{children:" -c"}),(0,d.jsx)(i.span,{children:" capture"})]})})})}),`
`,(0,d.jsx)(i.p,{children:"常见报错与处理："}),`
`,(0,d.jsxs)(i.ul,{children:[`
`,(0,d.jsxs)(i.li,{children:[(0,d.jsx)(i.code,{children:"failed to prepare runtime outputs"})," 且提示 ",(0,d.jsx)(i.code,{children:"output directory is owned or writable by an untrusted user"}),"：抓包镜像为 rustnet 1.7 及以上版本，它在打开 pcap 前会校验输出路径上每个目录的属主，只接受 root 或「调用者」属主的目录。平台已通过 ",(0,d.jsx)(i.code,{children:"SUDO_UID"}),"/",(0,d.jsx)(i.code,{children:"SUDO_GID"})," 声明降权身份，若仍报错，检查该镜像是否为 1.7 之前的老版本或被改过的镜像。"]}),`
`,(0,d.jsxs)(i.li,{children:[(0,d.jsx)(i.code,{children:"interactive mode requires a terminal"}),"：抓包容器缺少终端。平台已为抓包容器开启 ",(0,d.jsx)(i.code,{children:"stdin"})," 与 ",(0,d.jsx)(i.code,{children:"tty"}),"，若镜像版本较老不支持该组合，请升级镜像。"]}),`
`,(0,d.jsxs)(i.li,{children:["流量目录里没有 ",(0,d.jsx)(i.code,{children:"pod-*.pcap"}),"：确认共享卷可写、抓包容器未被 OOMKilled，以及抓包镜像中的二进制路径仍为 ",(0,d.jsx)(i.code,{children:"/usr/local/bin/rustnet"}),"。"]}),`
`]}),`
`,(0,d.jsxs)(i.p,{children:["镜像版本要求：平台已验证 rustnet 1.3–1.7。抓包镜像通过「系统管理」中的 ",(0,d.jsx)(i.code,{children:"k8s.capture.image"})," 设置修改，该设置保存在数据库中，优先于配置文件与 Chart 的取值。"]}),`
`,(0,d.jsxs)(i.h2,{id:"kubevirt-vm-启动失败",children:[(0,d.jsx)(i.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#kubevirt-vm-启动失败",children:"#"}),"KubeVirt VM 启动失败"]}),`
`,(0,d.jsx)(i.p,{children:"排查方向："}),`
`,(0,d.jsxs)(i.ul,{children:[`
`,(0,d.jsxs)(i.li,{children:[(0,d.jsx)(i.code,{children:"kubectl get vm -n cbctf"})," 查看 ",(0,d.jsx)(i.code,{children:"VirtualMachine"})," 是否创建"]}),`
`,(0,d.jsxs)(i.li,{children:[(0,d.jsx)(i.code,{children:"kubectl describe vm <name> -n cbctf"})," 和 ",(0,d.jsx)(i.code,{children:"kubectl describe vmi <name> -n cbctf"})," 查看 KubeVirt 事件"]}),`
`,(0,d.jsxs)(i.li,{children:["检查 ",(0,d.jsx)(i.code,{children:"kubevirt.io/virtualmachines"})," RBAC 是否包含 ",(0,d.jsx)(i.code,{children:"create"}),"、",(0,d.jsx)(i.code,{children:"get"}),"、",(0,d.jsx)(i.code,{children:"deletecollection"})]}),`
`,(0,d.jsxs)(i.li,{children:["检查 VM 镜像是否是可启动的 KubeVirt ",(0,d.jsx)(i.code,{children:"containerDisk"})," 镜像"]}),`
`,(0,d.jsxs)(i.li,{children:["检查节点是否支持虚拟化，KubeVirt 组件和 ",(0,d.jsx)(i.code,{children:"virt-launcher"})," Pod 是否正常"]}),`
`,(0,d.jsxs)(i.li,{children:["检查 compose 是否使用 VPC 网络，并为每张 VM 网卡配置合法的 ",(0,d.jsx)(i.code,{children:"ipv4_address"})," 和 ",(0,d.jsx)(i.code,{children:"mac_address"})]}),`
`,(0,d.jsxs)(i.li,{children:["如果 cloud-init 未生效，检查镜像内是否安装并启用 cloud-init，",(0,d.jsx)(i.code,{children:"x-cloudinit.write_files"})," 路径和权限是否正确"]}),`
`]}),`
`,(0,d.jsxs)(i.h2,{id:"启动时报缺少-kubernetes-权限",children:[(0,d.jsx)(i.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#启动时报缺少-kubernetes-权限",children:"#"}),"启动时报缺少 Kubernetes 权限"]}),`
`,(0,d.jsxs)(i.p,{children:["如果启动日志出现 ",(0,d.jsx)(i.code,{children:"Missing K8s permissions"})," 或 ",(0,d.jsx)(i.code,{children:"Insufficient K8s permissions"}),"，请检查平台 ServiceAccount 是否具有所选题型需要的集群权限。"]}),`
`,(0,d.jsx)(i.p,{children:"排查方向："}),`
`,(0,d.jsxs)(i.ul,{children:[`
`,(0,d.jsx)(i.li,{children:"使用 Helm Chart 的 ServiceAccount、Role/RoleBinding 和 ClusterRole/ClusterRoleBinding，或完整同步两组规则到自定义 RBAC"}),`
`,(0,d.jsxs)(i.li,{children:["确认 ",(0,d.jsx)(i.code,{children:"pods"})," 包含 ",(0,d.jsx)(i.code,{children:"watch"}),"，否则创建 Pod 后无法等待 Running 状态"]}),`
`,(0,d.jsxs)(i.li,{children:["确认 ",(0,d.jsx)(i.code,{children:"authorization.k8s.io/selfsubjectaccessreviews"})," 包含 ",(0,d.jsx)(i.code,{children:"create"}),"，否则启动自检本身无法执行"]}),`
`,(0,d.jsxs)(i.li,{children:["VPC 模式需要 ",(0,d.jsx)(i.code,{children:"k8s.cni.cncf.io/network-attachment-definitions"})," 和 ",(0,d.jsx)(i.code,{children:"kubeovn.io/subnets"}),"、",(0,d.jsx)(i.code,{children:"vpcs"}),"、",(0,d.jsx)(i.code,{children:"ips"})," 权限"]}),`
`,(0,d.jsxs)(i.li,{children:["VM 模式需要 ",(0,d.jsx)(i.code,{children:"kubevirt.io/virtualmachines"})," 的 ",(0,d.jsx)(i.code,{children:"create"}),"、",(0,d.jsx)(i.code,{children:"get"}),"、",(0,d.jsx)(i.code,{children:"list"}),"、",(0,d.jsx)(i.code,{children:"watch"}),"、",(0,d.jsx)(i.code,{children:"deletecollection"})]}),`
`]}),`
`,(0,d.jsxs)(i.h2,{id:"镜像拉取失败",children:[(0,d.jsx)(i.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#镜像拉取失败",children:"#"}),"镜像拉取失败"]}),`
`,(0,d.jsx)(i.p,{children:"排查方向："}),`
`,(0,d.jsxs)(i.ul,{children:[`
`,(0,d.jsx)(i.li,{children:"镜像仓库地址、tag、平台架构是否正确"}),`
`,(0,d.jsxs)(i.li,{children:["平台 Pod 的私有仓库检查 ",(0,d.jsx)(i.code,{children:"imagePullSecrets"}),"；题目、生成器和预热 Pod 使用 ",(0,d.jsx)(i.code,{children:"{namespace}-runtime"})," ServiceAccount，凭据挂在该 ServiceAccount 上"]}),`
`,(0,d.jsx)(i.li,{children:"节点是否可以访问镜像仓库"}),`
`,(0,d.jsx)(i.li,{children:"是否达到镜像仓库限流"}),`
`]}),`
`,(0,d.jsxs)(i.h2,{id:"邮件发送失败",children:[(0,d.jsx)(i.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#邮件发送失败",children:"#"}),"邮件发送失败"]}),`
`,(0,d.jsx)(i.p,{children:"排查方向："}),`
`,(0,d.jsxs)(i.ul,{children:[`
`,(0,d.jsx)(i.li,{children:"后台 SMTP 配置是否正确"}),`
`,(0,d.jsx)(i.li,{children:"Valkey 和邮件任务队列是否正常"}),`
`,(0,d.jsx)(i.li,{children:"SMTP 服务是否允许集群出口访问"}),`
`,(0,d.jsx)(i.li,{children:"发件账号、密码、TLS/端口设置是否符合服务商要求"}),`
`]}),`
`,(0,d.jsxs)(i.h2,{id:"动态附件一直未就绪",children:[(0,d.jsx)(i.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#动态附件一直未就绪",children:"#"}),"动态附件一直未就绪"]}),`
`,(0,d.jsxs)(i.ul,{children:[`
`,(0,d.jsx)(i.li,{children:"在比赛的「生成器」页面确认实例 Ready；全局测试生成器不供比赛队伍使用"}),`
`,(0,d.jsxs)(i.li,{children:["平台与生成器必须挂载同一个 PVC，卷名固定为 ",(0,d.jsx)(i.code,{children:"{namespace}-shared-volume"}),"；确认 Chart 与应用镜像版本匹配"]}),`
`,(0,d.jsx)(i.li,{children:"平台必须能够连接 generator Pod IP 的 TCP 8080"}),`
`,(0,d.jsxs)(i.li,{children:["查看生成器日志与任务日志，检查 ",(0,d.jsx)(i.code,{children:"/root/run.sh"})," 可执行、依赖已安装，且在一分钟内同步写出有效 ZIP"]}),`
`,(0,d.jsxs)(i.li,{children:[(0,d.jsx)(i.code,{children:"generator.zip"})," 必须以脚本/资源为根目录，而不是再套一层目录；重复测试可清理脚本自己的临时文件，避免复用上个团队产物"]}),`
`]}),`
`,(0,d.jsxs)(i.h2,{id:"webhook-失败",children:[(0,d.jsx)(i.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#webhook-失败",children:"#"}),"Webhook 失败"]}),`
`,(0,d.jsx)(i.p,{children:"排查方向："}),`
`,(0,d.jsxs)(i.ul,{children:[`
`,(0,d.jsxs)(i.li,{children:["Webhook 目标是否在 ",(0,d.jsx)(i.code,{children:"webhook.allowed_targets"})," 允许范围内"]}),`
`,(0,d.jsx)(i.li,{children:"集群是否能访问目标地址"}),`
`,(0,d.jsx)(i.li,{children:"目标服务是否返回非 2xx 状态"}),`
`,(0,d.jsx)(i.li,{children:"查看后台 Webhook 历史记录和任务日志"}),`
`]}),`
`,(0,d.jsxs)(i.h2,{id:"安全建议",children:[(0,d.jsx)(i.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#安全建议",children:"#"}),"安全建议"]}),`
`,(0,d.jsx)(i.p,{children:":::warning"}),`
`,(0,d.jsxs)(i.ul,{children:[`
`,(0,d.jsxs)(i.li,{children:["首次登录后立即修改 ",(0,d.jsx)(i.code,{children:"admin"})," 密码"]}),`
`,(0,d.jsxs)(i.li,{children:[(0,d.jsx)(i.code,{children:"gin.jwt.secret"})," 首次启动自动生成并写入数据库；轮换使用「系统管理」页面，修改部署配置无效"]}),`
`,(0,d.jsx)(i.li,{children:"数据库、Valkey、SMTP、OAuth、FRP 使用强密码或随机密钥"}),`
`,(0,d.jsx)(i.li,{children:"使用 HTTPS，并正确配置 Ingress TLS"}),`
`,(0,d.jsx)(i.li,{children:"限制管理后台访问来源，按角色授予最小权限"}),`
`,(0,d.jsx)(i.li,{children:"Kubernetes RBAC 只授予平台运行所需的权限"}),`
`,(0,d.jsx)(i.li,{children:"为题目容器设置 CPU、内存、网络和命名空间隔离"}),`
`,(0,d.jsxs)(i.li,{children:["定期备份 PostgreSQL 和 ",(0,d.jsx)(i.code,{children:"/app/data"})]}),`
`,(0,d.jsxs)(i.li,{children:[(0,d.jsx)(i.code,{children:"config.yaml"}),`、kubeconfig、私有镜像凭据和含敏感信息的日志不对外公开
:::`]}),`
`]})]})}function l(){let e=arguments.length>0&&void 0!==arguments[0]?arguments[0]:{},{wrapper:i}={...r.R(),...e.components};return i?(0,d.jsx)(i,{...e,children:(0,d.jsx)(c,{...e})}):c(e)}l.__RSPRESS_PAGE_META={},l.__RSPRESS_PAGE_META["deploy%2Ftroubleshooting.md"]={toc:[{id:"健康检查",text:"健康检查",depth:2},{id:"服务启动失败",text:"服务启动失败",depth:2},{id:"数据库连接失败",text:"数据库连接失败",depth:2},{id:"valkey-连接失败",text:"Valkey 连接失败",depth:2},{id:"前端页面无法访问",text:"前端页面无法访问",depth:2},{id:"helm-部署后无法访问",text:"Helm 部署后无法访问",depth:2},{id:"登录或-oauth-跳转异常",text:"登录或 OAuth 跳转异常",depth:2},{id:"修改-values-后配置没有变化",text:"修改 values 后配置没有变化",depth:2},{id:"上传失败",text:"上传失败",depth:2},{id:"靶机无法启动",text:"靶机无法启动",depth:2},{id:"抓包容器退出--没有-pcap",text:"抓包容器退出 / 没有 pcap",depth:2},{id:"kubevirt-vm-启动失败",text:"KubeVirt VM 启动失败",depth:2},{id:"启动时报缺少-kubernetes-权限",text:"启动时报缺少 Kubernetes 权限",depth:2},{id:"镜像拉取失败",text:"镜像拉取失败",depth:2},{id:"邮件发送失败",text:"邮件发送失败",depth:2},{id:"动态附件一直未就绪",text:"动态附件一直未就绪",depth:2},{id:"webhook-失败",text:"Webhook 失败",depth:2},{id:"安全建议",text:"安全建议",depth:2}],title:"常见问题",headingTitle:"常见问题",frontmatter:{title:"常见问题",description:"排查 CBCTF 部署、集群组件、容器靶机、动态附件和网络访问问题。"}},s.d(i,{},{default:l})}}]);