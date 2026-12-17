"use strict";(self.rspackChunkcbctf_docs=self.rspackChunkcbctf_docs||[]).push([["qzy"],{ur(e,s,d){d.N(s);var n=d.r("A"),r=d.r("R");function c(e){let s={a:"a",code:"code",h1:"h1",h2:"h2",h3:"h3",li:"li",ol:"ol",p:"p",pre:"pre",span:"span",table:"table",tbody:"tbody",td:"td",th:"th",thead:"thead",tr:"tr",ul:"ul",...r.R(),...e.components};return(0,n.jsxs)(n.Fragment,{children:[(0,n.jsxs)(s.h1,{id:"工作负载调度",children:[(0,n.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#工作负载调度",children:"#"}),"工作负载调度"]}),`
`,(0,n.jsxs)(s.h2,{id:"镜像预热",children:[(0,n.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#镜像预热",children:"#"}),"镜像预热"]}),`
`,(0,n.jsx)(s.p,{children:"镜像预热将题目及辅助服务所需镜像提前拉取到节点，可减少开赛时的等待。题目创建、更新、加入比赛及发布时会自动提交预热任务；也可在「镜像」页面手动预热。"}),`
`,(0,n.jsxs)(s.ol,{children:[`
`,(0,n.jsx)(s.li,{children:"选择需要预热的节点和镜像，或输入镜像名称。"}),`
`,(0,n.jsxs)(s.li,{children:["选择拉取策略：",(0,n.jsx)(s.code,{children:"IfNotPresent"})," 拉取缺失镜像，",(0,n.jsx)(s.code,{children:"Always"})," 重新检查镜像仓库。"]}),`
`,(0,n.jsx)(s.li,{children:"提交后提示消息给出本次预热的成功与失败数量。部分提交失败时，核对失败和未执行项后重试。"}),`
`,(0,n.jsx)(s.li,{children:"在「任务队列」查看预热执行结果，并在镜像页刷新节点清单。预热过程中每个节点的处理进展记录在镜像页的日志面板中。"}),`
`]}),`
`,(0,n.jsxs)(s.p,{children:["预热面向 Ready、未暂停调度且没有 ",(0,n.jsx)(s.code,{children:"NoSchedule"})," / ",(0,n.jsx)(s.code,{children:"NoExecute"})," 污点的节点。",(0,n.jsx)(s.code,{children:"WarmChallengeImages"})," 定时任务默认每 15 分钟复查未结束比赛的题目，包括尚未开始的比赛和隐藏题目，也会覆盖新加入的节点。"]}),`
`,(0,n.jsxs)(s.p,{children:["出现 ",(0,n.jsx)(s.code,{children:"ErrImagePull"}),"、",(0,n.jsx)(s.code,{children:"ImagePullBackOff"})," 或 ",(0,n.jsx)(s.code,{children:"InvalidImageName"})," 时，检查镜像名称、仓库连通性和拉取凭据。平台会避开该镜像已确认拉取失败的节点；修复后手动预热或等待周期复查，成功后节点可重新参与调度。所有节点均不可用时，靶机会等待至启动超时。"]}),`
`,(0,n.jsx)(s.p,{children:"预热任务最长等待约 10 分钟，结束后会清理临时 Job 和 Pod，历史结果可在任务队列查看。节点磁盘清理、重建或镜像版本变化后可能需要重新拉取；比赛镜像建议固定版本或 digest。"}),`
`,(0,n.jsxs)(s.h2,{id:"镜像检测",children:[(0,n.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#镜像检测",children:"#"}),"镜像检测"]}),`
`,(0,n.jsx)(s.p,{children:"镜像检测确认每个节点是否持有目标镜像，检测结果保存在一份通用缓存中，系统级镜像页与各比赛的镜像页读取同一份结果，各自只显示关心的镜像。"}),`
`,(0,n.jsxs)(s.p,{children:["检测结果来自节点上报的镜像清单、正在运行的 Pod 和 ",(0,n.jsx)(s.code,{children:"imagePullPolicy: Never"})," 的探针，不会拉取镜像，也不会改变节点。",(0,n.jsx)(s.code,{children:"DetectImages"})," 定时任务默认每 30 分钟检测一次题库与未结束比赛题目的镜像，包括尚未开始的比赛；也可以在「镜像」页面手动检测。"]}),`
`,(0,n.jsx)(s.p,{children:"探针等待约 2 分钟后仍未回答的镜像记为未验证，检测结果照常上报，探针 Job 也会随之清理，不会一直占用节点。"}),`
`,(0,n.jsx)(s.p,{children:"一次检测只更新它探测到的镜像，其余镜像保留上一次的结果。缓存中的结果至少保留 24 小时，每次检测都会为其续期；节点加入、节点重建或镜像版本变化后，重新检测即可刷新。"}),`
`,(0,n.jsxs)(s.p,{children:["检测同时比较节点上镜像的摘要与镜像仓库当前提供的摘要，节点清单与所需镜像状态使用同一套状态：「最新」表示节点上的镜像就是仓库当前提供的镜像，「有更新」表示仓库已经提供了新的镜像而节点上仍是旧的，「已存在」表示节点持有该镜像但无法与仓库比较（节点没有上报摘要，或仓库没有提供该标签），「仓库不可达」表示镜像仓库没有应答，「缺失」表示节点不持有该镜像，「未验证」表示探针没有回答，节点的持有情况未知。所需镜像状态中每个镜像的标签是所有节点中最严重的那一个。",(0,n.jsx)(s.code,{children:"latest"})," 这类浮动标签最容易出现「有更新」，此时用 ",(0,n.jsx)(s.code,{children:"Always"})," 策略重新预热即可更新节点上的镜像。"]}),`
`,(0,n.jsxs)(s.p,{children:["「仓库不可达」说明平台到镜像仓库的链路不通，通常是出口网络或代理的问题：Chart 的 ",(0,n.jsx)(s.code,{children:"proxy.httpsProxy"})," 为平台 Pod 指定仓库代理。"]}),`
`,(0,n.jsx)(s.p,{children:"状态来自最近一次检测，页面打开时不会重新查询镜像仓库；想知道仓库当前提供了什么版本，重新检测一次即可。"}),`
`,(0,n.jsxs)(s.h2,{id:"检测与预热日志",children:[(0,n.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#检测与预热日志",children:"#"}),"检测与预热日志"]}),`
`,(0,n.jsx)(s.p,{children:"「镜像」页面底部显示最近一次检测和预热的过程日志，逐行给出节点、镜像和执行结果，运行中的任务会持续追加，直到任务结束。日志按页面分开保存：系统级镜像页与各比赛的镜像页各自保留自己的日志，不会互相覆盖。"}),`
`,(0,n.jsx)(s.p,{children:"每次检测或预热都会重写该页面的日志，日志只反映最近一次运行。日志随缓存保留 24 小时，之后需要重新检测或预热才能再次看到。"}),`
`,(0,n.jsxs)(s.h2,{id:"靶机与生成器启停日志",children:[(0,n.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#靶机与生成器启停日志",children:"#"}),"靶机与生成器启停日志"]}),`
`,(0,n.jsx)(s.p,{children:"平台的启动与停止过程逐行记录在缓存中，用于排查 Kubernetes 资源的创建与释放是否出错。日志覆盖选手靶机、后台测试靶机和附件生成器，随缓存保留 24 小时。"}),`
`,(0,n.jsx)(s.p,{children:"日志按目标和操作分别保存，一次运行只记录它自己的行，不会与之前的运行混在一起；同一目标同一操作再次运行时，日志被新的运行覆盖，只反映最近一次运行。"}),`
`,(0,n.jsx)(s.p,{children:"查看位置："}),`
`,(0,n.jsxs)(s.ul,{children:[`
`,(0,n.jsx)(s.li,{children:"靶机详情对话框和生成器详情对话框中的启停日志面板，分「启动」与「停止」两栏。"}),`
`,(0,n.jsx)(s.li,{children:"题目后台测试实例的启停日志面板，在题目的测试对话框中。"}),`
`,(0,n.jsx)(s.li,{children:"「靶机」和「生成器」页面底部的最近运行列表，按时间倒序列出最近的运行及其末尾几行。"}),`
`]}),`
`,(0,n.jsx)(s.p,{children:"每行给出时间、级别和内容：资源创建、Pod 就绪、VPC 与地址释放、FRPS 端口回收等步骤都会出现，失败步骤以错误级别标出。运行中的日志会持续追加，任务结束或超过 15 分钟没有新行时不再显示为运行中。"}),`
`,(0,n.jsx)(s.p,{children:"后台测试实例按题目归档，实例停止后日志依然可以查看；选手靶机的日志随实例保留，实例被删除后不再显示。"}),`
`,(0,n.jsx)(s.p,{children:"对应的接口按资源划分，无需查询参数："}),`
`,(0,n.jsxs)(s.table,{children:[(0,n.jsx)(s.thead,{children:(0,n.jsxs)(s.tr,{children:[(0,n.jsx)(s.th,{children:"接口"}),(0,n.jsx)(s.th,{children:"内容"})]})}),(0,n.jsxs)(s.tbody,{children:[(0,n.jsxs)(s.tr,{children:[(0,n.jsx)(s.td,{children:(0,n.jsx)(s.code,{children:"GET /admin/victims/run-logs"})}),(0,n.jsx)(s.td,{children:"最近的靶机与测试实例运行记录"})]}),(0,n.jsxs)(s.tr,{children:[(0,n.jsx)(s.td,{children:(0,n.jsx)(s.code,{children:"GET /admin/victims/:victimID/run-logs"})}),(0,n.jsx)(s.td,{children:"指定靶机实例的启停日志"})]}),(0,n.jsxs)(s.tr,{children:[(0,n.jsx)(s.td,{children:(0,n.jsx)(s.code,{children:"GET /admin/challenges/:challengeID/test/run-logs"})}),(0,n.jsx)(s.td,{children:"指定题目的后台测试实例启停日志"})]}),(0,n.jsxs)(s.tr,{children:[(0,n.jsx)(s.td,{children:(0,n.jsx)(s.code,{children:"GET /admin/generators/run-logs"})}),(0,n.jsx)(s.td,{children:"最近的生成器运行记录"})]}),(0,n.jsxs)(s.tr,{children:[(0,n.jsx)(s.td,{children:(0,n.jsx)(s.code,{children:"GET /admin/generators/:generatorID/run-logs"})}),(0,n.jsx)(s.td,{children:"指定生成器实例的启停日志"})]})]})]}),`
`,(0,n.jsxs)(s.p,{children:["比赛范围内的实例另有对应的比赛级接口，权限见",(0,n.jsx)(s.a,{href:"/admin/rbac.html",children:"角色权限"}),"。"]}),`
`,(0,n.jsxs)(s.h2,{id:"靶机创建与就绪",children:[(0,n.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#靶机创建与就绪",children:"#"}),"靶机创建与就绪"]}),`
`,(0,n.jsxs)(s.table,{children:[(0,n.jsx)(s.thead,{children:(0,n.jsxs)(s.tr,{children:[(0,n.jsx)(s.th,{children:"状态"}),(0,n.jsx)(s.th,{children:"含义与操作"})]})}),(0,n.jsxs)(s.tbody,{children:[(0,n.jsxs)(s.tr,{children:[(0,n.jsx)(s.td,{children:(0,n.jsx)(s.code,{children:"waiting"})}),(0,n.jsx)(s.td,{children:"启动任务正在排队，可查看任务队列是否积压"})]}),(0,n.jsxs)(s.tr,{children:[(0,n.jsx)(s.td,{children:(0,n.jsx)(s.code,{children:"pending"})}),(0,n.jsx)(s.td,{children:"正在准备网络、拉取镜像或启动服务，可打开实例状态和日志查看进度"})]}),(0,n.jsxs)(s.tr,{children:[(0,n.jsx)(s.td,{children:(0,n.jsx)(s.code,{children:"running"})}),(0,n.jsx)(s.td,{children:"实例已就绪，使用页面提供的地址访问"})]}),(0,n.jsxs)(s.tr,{children:[(0,n.jsx)(s.td,{children:(0,n.jsx)(s.code,{children:"terminating"})}),(0,n.jsx)(s.td,{children:"正在停止并释放资源，等待清理完成"})]})]})]}),`
`,(0,n.jsxs)(s.p,{children:["启动失败或等待超过就绪时限后，平台会停止该实例。就绪时限按实例形态区分：Pod 形态取 ",(0,n.jsx)(s.code,{children:"k8s.victim.timeout.pod"}),"，默认 240 秒；VPC 与靶场形态取 ",(0,n.jsx)(s.code,{children:"k8s.victim.timeout.vpc"}),"，默认 600 秒。长时间处于 ",(0,n.jsx)(s.code,{children:"pending"})," 时，依次检查镜像拉取、节点剩余资源、存储挂载以及题目进程日志。平台重启后会继续检查未完成的启动。"]}),`
`,(0,n.jsxs)(s.p,{children:[(0,n.jsx)(s.code,{children:"asynq.concurrency.victim"})," 默认是 ",(0,n.jsx)(s.code,{children:"8"}),"，分别控制启动和停止任务的并发数。大量选手同时启动时，可结合节点容量调整；提高并发不会加快题目进程自身的初始化。"]}),`
`,(0,n.jsxs)(s.h3,{id:"资源与抓包配置",children:[(0,n.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#资源与抓包配置",children:"#"}),"资源与抓包配置"]}),`
`,(0,n.jsxs)(s.ul,{children:[`
`,(0,n.jsxs)(s.li,{children:["在题目模板中填写 CPU、内存限制，调度时也会预留相同资源；未指定时默认预留 ",(0,n.jsx)(s.code,{children:"100m"})," CPU 和 ",(0,n.jsx)(s.code,{children:"64Mi"})," 内存。"]}),`
`,(0,n.jsxs)(s.li,{children:["抓包、FRPC、nginx 辅助容器各预留 ",(0,n.jsx)(s.code,{children:"10m"})," CPU 和 ",(0,n.jsx)(s.code,{children:"32Mi"})," 内存，上限为 ",(0,n.jsx)(s.code,{children:"500m"})," / ",(0,n.jsx)(s.code,{children:"256Mi"}),"，规划容量时需一并计入。"]}),`
`,(0,n.jsxs)(s.li,{children:[(0,n.jsx)(s.code,{children:"k8s.capture.enabled: false"})," 关闭新实例的抓包。已有实例保持原设置。"]}),`
`,(0,n.jsxs)(s.li,{children:[(0,n.jsx)(s.code,{children:"x-volumes"})," 适合小型配置和 Flag 文件；大型文件请放入镜像或题目附件。"]}),`
`]}),`
`,(0,n.jsxs)(s.h2,{id:"网络暴露",children:[(0,n.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#网络暴露",children:"#"}),"网络暴露"]}),`
`,(0,n.jsxs)(s.p,{children:["未启用 FRP 时，普通容器通过 NodePort 暴露服务。启用 ",(0,n.jsx)(s.code,{children:"k8s.frp.enabled"})," 后，访问地址使用 FRPS 的地址和分配端口；需事先部署 FRPS，并配置服务器地址、认证 token 和允许分配的端口范围。"]}),`
`,(0,n.jsxs)(s.p,{children:["靶机就绪后，以页面显示的访问地址为准。VM 的访问入口需在题目中单独设计，详见",(0,n.jsx)(s.a,{href:"/guide/features/container.html",children:"动态靶机"}),"。"]}),`
`,(0,n.jsxs)(s.h2,{id:"附件生成器容量",children:[(0,n.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#附件生成器容量",children:"#"}),"附件生成器容量"]}),`
`,(0,n.jsx)(s.p,{children:"动态附件题加入比赛或发布时，会提前启动生成器。选手初始化题目后，由空闲生成器制作该队附件；繁忙时任务排队等待。"}),`
`,(0,n.jsxs)(s.table,{children:[(0,n.jsx)(s.thead,{children:(0,n.jsxs)(s.tr,{children:[(0,n.jsx)(s.th,{children:"设置"}),(0,n.jsx)(s.th,{children:"用途"})]})}),(0,n.jsxs)(s.tbody,{children:[(0,n.jsxs)(s.tr,{children:[(0,n.jsx)(s.td,{children:(0,n.jsx)(s.code,{children:"k8s.generator.pool_size"})}),(0,n.jsxs)(s.td,{children:["每场比赛、每道动态题预建的生成器数量，默认 ",(0,n.jsx)(s.code,{children:"2"}),"；设为 ",(0,n.jsx)(s.code,{children:"0"})," 时由管理员手动启动"]})]}),(0,n.jsxs)(s.tr,{children:[(0,n.jsx)(s.td,{children:(0,n.jsx)(s.code,{children:"asynq.concurrency.generator"})}),(0,n.jsxs)(s.td,{children:["生成器启停任务并发数，默认 ",(0,n.jsx)(s.code,{children:"3"})]})]}),(0,n.jsxs)(s.tr,{children:[(0,n.jsx)(s.td,{children:(0,n.jsx)(s.code,{children:"asynq.concurrency.attachment"})}),(0,n.jsxs)(s.td,{children:["平台同时处理附件生成任务的上限，默认 ",(0,n.jsx)(s.code,{children:"32"})]})]}),(0,n.jsxs)(s.tr,{children:[(0,n.jsx)(s.td,{children:(0,n.jsx)(s.code,{children:"k8s.generator.image"})}),(0,n.jsxs)(s.td,{children:["附件执行服务镜像，默认使用 ",(0,n.jsx)(s.code,{children:"ghcr.io/0rays/cbctf-generator"})]})]})]})]}),`
`,(0,n.jsx)(s.p,{children:"比赛前在「比赛 → 生成器」确认实例已就绪，并根据脚本耗时和参赛队伍数增加实例。全局生成器用于题库测试，不能代替比赛专用生成器。"}),`
`,(0,n.jsx)(s.p,{children:"生成失败时，检查："}),`
`,(0,n.jsxs)(s.ol,{children:[`
`,(0,n.jsxs)(s.li,{children:["平台和生成器使用同一共享 PVC，卷名固定为 ",(0,n.jsx)(s.code,{children:"{namespace}-shared-volume"}),"。"]}),`
`,(0,n.jsx)(s.li,{children:"节点能拉取题目镜像和生成器镜像，平台可访问生成器 Pod 的 TCP 8080 端口。"}),`
`,(0,n.jsxs)(s.li,{children:["生成脚本在 1 分钟内完成，并输出有效 ZIP。入口和参数见",(0,n.jsx)(s.a,{href:"/guide/features/attachment.html",children:"动态附件生成"}),"。"]}),`
`]}),`
`,(0,n.jsx)(s.p,{children:"同一队伍重复请求可复用已有附件。重置 Flag 或更新题目源文件后会生成相应的新附件，选手应重新下载。"}),`
`,(0,n.jsxs)(s.h3,{id:"nfs-参数",children:[(0,n.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#nfs-参数",children:"#"}),"NFS 参数"]}),`
`,(0,n.jsx)(s.p,{children:"题目源文件和最终附件存放在挂载到工作负载的存储上。使用 NFS 时，在 PV 或 StorageClass 中配置挂载参数，而不是在 PVC 中配置。例如："}),`
`,(0,n.jsx)(n.Fragment,{children:(0,n.jsx)(s.pre,{className:"shiki css-variables",tabIndex:"0",lang:"yaml",children:(0,n.jsxs)(s.code,{children:[(0,n.jsxs)(s.span,{className:"line",children:[(0,n.jsx)(s.span,{children:"mountOptions"}),(0,n.jsx)(s.span,{children:":"})]}),`
`,(0,n.jsxs)(s.span,{className:"line",children:[(0,n.jsx)(s.span,{children:"  - "}),(0,n.jsx)(s.span,{children:"actimeo=1"})]}),`
`,(0,n.jsxs)(s.span,{className:"line",children:[(0,n.jsx)(s.span,{children:"  - "}),(0,n.jsx)(s.span,{children:"lookupcache=positive"})]})]})})}),`
`,(0,n.jsxs)(s.p,{children:[(0,n.jsx)(s.code,{children:"noac"})," 会影响整个挂载的属性缓存和写入行为，需要结合附件大小与存储吞吐选择。Chart 使用已有 StorageClass/PVC，不会修改其挂载策略。"]}),`
`,(0,n.jsxs)(s.h2,{id:"停止与清理",children:[(0,n.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#停止与清理",children:"#"}),"停止与清理"]}),`
`,(0,n.jsxs)(s.p,{children:["停止实例后，平台先关闭 Pod/VM，再释放网络和地址。列表显示 ",(0,n.jsx)(s.code,{children:"terminating"})," 时，清理尚未完成。"]}),`
`,(0,n.jsxs)(s.p,{children:["长时间未结束时，查看任务日志、Pod/VM 的删除状态以及 CNI 组件状态。清理失败的资源会保留待重试；定时任务也会检查超时或失控实例。排障方法见",(0,n.jsx)(s.a,{href:"/deploy/troubleshooting.html",children:"故障排查"}),"。"]}),`
`,(0,n.jsxs)(s.h2,{id:"helm-配置示例",children:[(0,n.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#helm-配置示例",children:"#"}),"Helm 配置示例"]}),`
`,(0,n.jsx)(n.Fragment,{children:(0,n.jsx)(s.pre,{className:"shiki css-variables",tabIndex:"0",lang:"yaml",children:(0,n.jsxs)(s.code,{children:[(0,n.jsxs)(s.span,{className:"line",children:[(0,n.jsx)(s.span,{children:"image"}),(0,n.jsx)(s.span,{children:":"})]}),`
`,(0,n.jsxs)(s.span,{className:"line",children:[(0,n.jsx)(s.span,{children:"  repository"}),(0,n.jsx)(s.span,{children:":"}),(0,n.jsx)(s.span,{children:" ghcr.io/0rays/cbctf"})]}),`
`,(0,n.jsxs)(s.span,{className:"line",children:[(0,n.jsx)(s.span,{children:"  tag"}),(0,n.jsx)(s.span,{children:":"}),(0,n.jsx)(s.span,{children:" your-build-tag"})]}),`
`,(0,n.jsx)(s.span,{className:"line"}),`
`,(0,n.jsxs)(s.span,{className:"line",children:[(0,n.jsx)(s.span,{children:"cbctf"}),(0,n.jsx)(s.span,{children:":"})]}),`
`,(0,n.jsxs)(s.span,{className:"line",children:[(0,n.jsx)(s.span,{children:"  k8s"}),(0,n.jsx)(s.span,{children:":"})]}),`
`,(0,n.jsxs)(s.span,{className:"line",children:[(0,n.jsx)(s.span,{children:"    capture"}),(0,n.jsx)(s.span,{children:":"})]}),`
`,(0,n.jsxs)(s.span,{className:"line",children:[(0,n.jsx)(s.span,{children:"      enabled"}),(0,n.jsx)(s.span,{children:":"}),(0,n.jsx)(s.span,{children:" false"})]}),`
`,(0,n.jsxs)(s.span,{className:"line",children:[(0,n.jsx)(s.span,{children:"    generator"}),(0,n.jsx)(s.span,{children:":"})]}),`
`,(0,n.jsxs)(s.span,{className:"line",children:[(0,n.jsx)(s.span,{children:"      image"}),(0,n.jsx)(s.span,{children:":"}),(0,n.jsx)(s.span,{children:" ghcr.io/0rays/cbctf-generator:your-tag"})]}),`
`,(0,n.jsxs)(s.span,{className:"line",children:[(0,n.jsx)(s.span,{children:"      pool_size"}),(0,n.jsx)(s.span,{children:":"}),(0,n.jsx)(s.span,{children:" 4"})]}),`
`,(0,n.jsxs)(s.span,{className:"line",children:[(0,n.jsx)(s.span,{children:"  asynq"}),(0,n.jsx)(s.span,{children:":"})]}),`
`,(0,n.jsxs)(s.span,{className:"line",children:[(0,n.jsx)(s.span,{children:"    concurrency"}),(0,n.jsx)(s.span,{children:":"})]}),`
`,(0,n.jsxs)(s.span,{className:"line",children:[(0,n.jsx)(s.span,{children:"      victim"}),(0,n.jsx)(s.span,{children:":"}),(0,n.jsx)(s.span,{children:" 8"})]}),`
`,(0,n.jsxs)(s.span,{className:"line",children:[(0,n.jsx)(s.span,{children:"      generator"}),(0,n.jsx)(s.span,{children:":"}),(0,n.jsx)(s.span,{children:" 3"})]}),`
`,(0,n.jsxs)(s.span,{className:"line",children:[(0,n.jsx)(s.span,{children:"      attachment"}),(0,n.jsx)(s.span,{children:":"}),(0,n.jsx)(s.span,{children:" 32"})]})]})})}),`
`,(0,n.jsxs)(s.p,{children:["Chart 将 ",(0,n.jsx)(s.code,{children:"cbctf.k8s.generator.image"})," 写入 ",(0,n.jsx)(s.code,{children:"k8s.generator.image"}),"，生成器镜像的仓库和版本独立于主程序镜像。配置文件提供初始值，随后以数据库设置为准。抓包开关、生成器镜像和池容量可在「系统管理 → Kubernetes 配置」中修改，对后续新建实例及补池生效；不会自动重建或停止已有实例。"]}),`
`,(0,n.jsx)(s.p,{children:"开赛前建议按预计并发启动一批测试实例，检查镜像拉取、附件耗时和资源占用，再确定池容量与队列并发。"})]})}function i(){let e=arguments.length>0&&void 0!==arguments[0]?arguments[0]:{},{wrapper:s}={...r.R(),...e.components};return s?(0,n.jsx)(s,{...e,children:(0,n.jsx)(c,{...e})}):c(e)}i.__RSPRESS_PAGE_META={},i.__RSPRESS_PAGE_META["deploy%2Fworkloads.md"]={toc:[{id:"镜像预热",text:"镜像预热",depth:2},{id:"镜像检测",text:"镜像检测",depth:2},{id:"检测与预热日志",text:"检测与预热日志",depth:2},{id:"靶机与生成器启停日志",text:"靶机与生成器启停日志",depth:2},{id:"靶机创建与就绪",text:"靶机创建与就绪",depth:2},{id:"资源与抓包配置",text:"资源与抓包配置",depth:3},{id:"网络暴露",text:"网络暴露",depth:2},{id:"附件生成器容量",text:"附件生成器容量",depth:2},{id:"nfs-参数",text:"NFS 参数",depth:3},{id:"停止与清理",text:"停止与清理",depth:2},{id:"helm-配置示例",text:"Helm 配置示例",depth:2}],title:"工作负载调度",headingTitle:"工作负载调度",frontmatter:{title:"工作负载调度",description:"配置镜像预热、靶机启动、附件生成器容量和资源清理，排查等待、超时与生成失败。"}},d.d(s,{},{default:i})}}]);