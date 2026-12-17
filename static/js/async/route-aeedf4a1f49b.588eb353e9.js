"use strict";(self.rspackChunkcbctf_docs=self.rspackChunkcbctf_docs||[]).push([[2],{q9(e,s,n){n.N(s);var d=n.r("A"),r=n.r("R"),i=n.r("Sf");function c(e){let s={a:"a",code:"code",h1:"h1",h2:"h2",h3:"h3",li:"li",p:"p",pre:"pre",span:"span",table:"table",tbody:"tbody",td:"td",th:"th",thead:"thead",tr:"tr",ul:"ul",...r.R(),...e.components};return(0,d.jsxs)(d.Fragment,{children:[(0,d.jsxs)(s.h1,{id:"监控与日志",children:[(0,d.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#监控与日志",children:"#"}),"监控与日志"]}),`
`,(0,d.jsxs)(s.h2,{id:"系统状态",children:[(0,d.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#系统状态",children:"#"}),"系统状态"]}),`
`,(0,d.jsxs)(s.p,{children:["「仪表盘」展示系统资源、网络收发、平均请求耗时和用户、比赛、提交等统计，查看需要 ",(0,d.jsx)(s.code,{children:"admin:system:status"})," 权限。部分统计暂不可用时，可稍后刷新；持续异常则检查应用日志和对应服务的状态。"]}),`
`,(0,d.jsxs)(s.h2,{id:"任务队列",children:[(0,d.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#任务队列",children:"#"}),"任务队列"]}),`
`,(0,d.jsxs)(s.p,{children:["在「任务队列」切换历史记录和实时队列，查看排队、正在执行、重试及已结束的任务，需要 ",(0,d.jsx)(s.code,{children:"admin:task:read"})," 权限。批量操作部分失败时，可结合提示消息中的失败数量和任务日志排查。"]}),`
`,(0,d.jsxs)(s.h2,{id:"定时任务",children:[(0,d.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#定时任务",children:"#"}),"定时任务"]}),`
`,(0,d.jsxs)(s.p,{children:["在后台「定时任务」页面可查看任务的执行次数和最近成功、失败时间，调整运行间隔，以及设置是否在服务器启动时立即执行一次。启动执行设置仅在下一次启动时生效，保存配置不会立即运行任务。详见",(0,d.jsx)(s.a,{href:"/guide/features/cronjobs.html",children:"定时任务"}),"。"]}),`
`,(0,d.jsxs)(s.h2,{id:"prometheus-监控",children:[(0,d.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#prometheus-监控",children:"#"}),"Prometheus 监控"]}),`
`,(0,d.jsxs)(s.h3,{id:"配置采集",children:[(0,d.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#配置采集",children:"#"}),"配置采集"]}),`
`,(0,d.jsxs)(s.p,{children:["平台在 ",(0,d.jsx)(s.code,{children:"/metrics"})," 端点暴露 Prometheus 格式的指标数据。先配置允许访问的 IP 或网段："]}),`
`,(0,d.jsx)(d.Fragment,{children:(0,d.jsx)(s.pre,{className:"shiki css-variables",tabIndex:"0",lang:"yaml",children:(0,d.jsxs)(s.code,{children:[(0,d.jsxs)(s.span,{className:"line",children:[(0,d.jsx)(s.span,{children:"gin"}),(0,d.jsx)(s.span,{children:":"})]}),`
`,(0,d.jsxs)(s.span,{className:"line",children:[(0,d.jsx)(s.span,{children:"  metrics"}),(0,d.jsx)(s.span,{children:":"})]}),`
`,(0,d.jsxs)(s.span,{className:"line",children:[(0,d.jsx)(s.span,{children:"    allow_ips"}),(0,d.jsx)(s.span,{children:":"})]}),`
`,(0,d.jsxs)(s.span,{className:"line",children:[(0,d.jsx)(s.span,{children:"      - "}),(0,d.jsx)(s.span,{children:"127.0.0.1"})]}),`
`,(0,d.jsxs)(s.span,{className:"line",children:[(0,d.jsx)(s.span,{children:"      - "}),(0,d.jsx)(s.span,{children:"10.0.0.0/8"}),(0,d.jsx)(s.span,{children:"    # Prometheus 所在网段"})]})]})})}),`
`,(0,d.jsxs)(s.p,{children:["不在列表内的 IP 访问 ",(0,d.jsx)(s.code,{children:"/metrics"})," 会返回 ",(0,d.jsx)(s.code,{children:"403 Forbidden"}),"。Helm 部署时对应 ",(0,d.jsx)(s.code,{children:"cbctf.gin.metrics.allow_ips"}),"。"]}),`
`,(0,d.jsx)(s.p,{children:"Prometheus 采集示例："}),`
`,(0,d.jsx)(d.Fragment,{children:(0,d.jsx)(s.pre,{className:"shiki css-variables",tabIndex:"0",lang:"yaml",children:(0,d.jsxs)(s.code,{children:[(0,d.jsxs)(s.span,{className:"line",children:[(0,d.jsx)(s.span,{children:"scrape_configs"}),(0,d.jsx)(s.span,{children:":"})]}),`
`,(0,d.jsxs)(s.span,{className:"line",children:[(0,d.jsx)(s.span,{children:"  - "}),(0,d.jsx)(s.span,{children:"job_name"}),(0,d.jsx)(s.span,{children:":"}),(0,d.jsx)(s.span,{children:" cbctf"})]}),`
`,(0,d.jsxs)(s.span,{className:"line",children:[(0,d.jsx)(s.span,{children:"    metrics_path"}),(0,d.jsx)(s.span,{children:":"}),(0,d.jsx)(s.span,{children:" /metrics"})]}),`
`,(0,d.jsxs)(s.span,{className:"line",children:[(0,d.jsx)(s.span,{children:"    static_configs"}),(0,d.jsx)(s.span,{children:":"})]}),`
`,(0,d.jsxs)(s.span,{className:"line",children:[(0,d.jsx)(s.span,{children:"      - "}),(0,d.jsx)(s.span,{children:"targets"}),(0,d.jsx)(s.span,{children:":"}),(0,d.jsx)(s.span,{children:" ["}),(0,d.jsx)(s.span,{children:"'cbctf.cbctf.svc.cluster.local:8000'"}),(0,d.jsx)(s.span,{children:"]"})]})]})})}),`
`,(0,d.jsxs)(s.h3,{id:"指标概览",children:[(0,d.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#指标概览",children:"#"}),"指标概览"]}),`
`,(0,d.jsxs)(s.p,{children:["平台自身指标使用 ",(0,d.jsx)(s.code,{children:"cbctf_"})," 前缀，数据库与连接池指标使用 ",(0,d.jsx)(s.code,{children:"postgres_"}),"、",(0,d.jsx)(s.code,{children:"gorm_"})," 前缀。官方仓库提供配套的 Grafana 仪表盘，可直接导入使用。主要指标分组："]}),`
`,(0,d.jsxs)(s.table,{children:[(0,d.jsx)(s.thead,{children:(0,d.jsxs)(s.tr,{children:[(0,d.jsx)(s.th,{children:"分组"}),(0,d.jsx)(s.th,{children:"可观测内容"})]})}),(0,d.jsxs)(s.tbody,{children:[(0,d.jsxs)(s.tr,{children:[(0,d.jsx)(s.td,{children:"服务状态"}),(0,d.jsx)(s.td,{children:"构建版本、运行时长、PostgreSQL/Valkey/Kubernetes 依赖就绪状态和各采集器是否成功"})]}),(0,d.jsxs)(s.tr,{children:[(0,d.jsx)(s.td,{children:"HTTP 请求"}),(0,d.jsx)(s.td,{children:"请求计数、耗时、请求与响应大小、在途请求和捕获的 panic"})]}),(0,d.jsxs)(s.tr,{children:[(0,d.jsx)(s.td,{children:"CTF 业务"}),(0,d.jsx)(s.td,{children:"Flag 提交、解题耗时、一血事件、比赛与队伍统计、靶机和生成器状态"})]}),(0,d.jsxs)(s.tr,{children:[(0,d.jsx)(s.td,{children:"作弊检测"}),(0,d.jsx)(s.td,{children:"检测事件、复核动作和待复核数量"})]}),(0,d.jsxs)(s.tr,{children:[(0,d.jsx)(s.td,{children:"靶机生命周期"}),(0,d.jsx)(s.td,{children:"状态跃迁、就绪耗时、就绪失败和 Kubernetes 操作错误"})]}),(0,d.jsxs)(s.tr,{children:[(0,d.jsx)(s.td,{children:"用户与集成"}),(0,d.jsx)(s.td,{children:"注册、登录、密码重置、文件上传、邮件、Webhook 和限流命中"})]}),(0,d.jsxs)(s.tr,{children:[(0,d.jsx)(s.td,{children:"任务与定时任务"}),(0,d.jsx)(s.td,{children:"入队、处理、耗时、重试、队列深度、等待时间和内存占用"})]}),(0,d.jsxs)(s.tr,{children:[(0,d.jsx)(s.td,{children:"依赖组件"}),(0,d.jsx)(s.td,{children:"PostgreSQL 数据库与连接池统计、Valkey 连接池与命令耗时"})]})]})]}),`
`,(0,d.jsxs)(s.p,{children:["完整指标名和标签可在 Grafana 仪表盘或 ",(0,d.jsx)(s.code,{children:"/metrics"})," 输出中查看。"]}),`
`,(0,d.jsxs)(s.h2,{id:"pprof-诊断",children:[(0,d.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#pprof-诊断",children:"#"}),"PProf 诊断"]}),`
`,(0,d.jsxs)(s.p,{children:["需要定位 CPU 或内存异常时，运维人员可访问 ",(0,d.jsx)(s.code,{children:"/debug/pprof/*"})," 获取性能诊断数据。通过 ",(0,d.jsx)(s.code,{children:"gin.pprof.allow_ips"})," 限制可信来源："]}),`
`,(0,d.jsx)(d.Fragment,{children:(0,d.jsx)(s.pre,{className:"shiki css-variables",tabIndex:"0",lang:"yaml",children:(0,d.jsxs)(s.code,{children:[(0,d.jsxs)(s.span,{className:"line",children:[(0,d.jsx)(s.span,{children:"gin"}),(0,d.jsx)(s.span,{children:":"})]}),`
`,(0,d.jsxs)(s.span,{className:"line",children:[(0,d.jsx)(s.span,{children:"  pprof"}),(0,d.jsx)(s.span,{children:":"})]}),`
`,(0,d.jsxs)(s.span,{className:"line",children:[(0,d.jsx)(s.span,{children:"    allow_ips"}),(0,d.jsx)(s.span,{children:":"})]}),`
`,(0,d.jsxs)(s.span,{className:"line",children:[(0,d.jsx)(s.span,{children:"      - "}),(0,d.jsx)(s.span,{children:"127.0.0.1"})]}),`
`,(0,d.jsxs)(s.span,{className:"line",children:[(0,d.jsx)(s.span,{children:"      - "}),(0,d.jsx)(s.span,{children:"10.0.0.0/8"}),(0,d.jsx)(s.span,{children:"    # 运维或跳板机网段"})]})]})})}),`
`,(0,d.jsxs)(s.p,{children:["不在列表内的 IP 访问 ",(0,d.jsx)(s.code,{children:"/debug/pprof/*"})," 会返回 ",(0,d.jsx)(s.code,{children:"403 Forbidden"}),"。"]}),`
`,(0,d.jsxs)(s.h2,{id:"日志",children:[(0,d.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#日志",children:"#"}),"日志"]}),`
`,(0,d.jsxs)(s.h3,{id:"后台日志",children:[(0,d.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#后台日志",children:"#"}),"后台日志"]}),`
`,(0,d.jsxs)(s.p,{children:["管理后台「日志」可在线查看平台近期运行记录，需要 ",(0,d.jsx)(s.code,{children:"admin:log:read"})," 权限。页面按所选级别精确筛选，选择「全部」可查看所有级别；加载失败时可使用刷新重新读取。"]}),`
`,(0,d.jsxs)(s.p,{children:["数据库日志级别通过 ",(0,d.jsx)(s.code,{children:"database.log.level"})," 设置，后台任务日志级别通过 ",(0,d.jsx)(s.code,{children:"asynq.log.level"})," 设置。"]}),`
`,(0,d.jsxs)(s.h3,{id:"日志文件",children:[(0,d.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#日志文件",children:"#"}),"日志文件"]}),`
`,(0,d.jsxs)(s.p,{children:["平台把每条日志按本地日期追加到工作目录下的 ",(0,d.jsx)(s.code,{children:"logs/YYYY-MM-DD.log"}),"（容器内为 ",(0,d.jsx)(s.code,{children:"/app/logs/YYYY-MM-DD.log"}),"，不含颜色），文件不会自动删除。需要赛后审计或长期检索时，可归档这些文件或接入集群日志采集服务。也可以通过 Kubernetes 查看应用容器日志。"]}),`
`,(0,d.jsxs)(s.h3,{id:"访问日志",children:[(0,d.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#访问日志",children:"#"}),"访问日志"]}),`
`,(0,d.jsxs)(s.p,{children:["访问日志记录请求方法、路径、状态码和耗时，用于定位失败请求或较慢的操作。通过 ",(0,d.jsx)(s.code,{children:"gin.access_log.exclude_paths"})," 排除不需要记录的路径："]}),`
`,(0,d.jsx)(d.Fragment,{children:(0,d.jsx)(s.pre,{className:"shiki css-variables",tabIndex:"0",lang:"yaml",children:(0,d.jsxs)(s.code,{children:[(0,d.jsxs)(s.span,{className:"line",children:[(0,d.jsx)(s.span,{children:"gin"}),(0,d.jsx)(s.span,{children:":"})]}),`
`,(0,d.jsxs)(s.span,{className:"line",children:[(0,d.jsx)(s.span,{children:"  access_log"}),(0,d.jsx)(s.span,{children:":"})]}),`
`,(0,d.jsxs)(s.span,{className:"line",children:[(0,d.jsx)(s.span,{children:"    exclude_paths"}),(0,d.jsx)(s.span,{children:":"})]}),`
`,(0,d.jsxs)(s.span,{className:"line",children:[(0,d.jsx)(s.span,{children:"      - "}),(0,d.jsx)(s.span,{children:"/metrics"})]}),`
`,(0,d.jsxs)(s.span,{className:"line",children:[(0,d.jsx)(s.span,{children:"      - "}),(0,d.jsx)(s.span,{children:"/platform/*filepath"})]}),`
`,(0,d.jsxs)(s.span,{className:"line",children:[(0,d.jsx)(s.span,{children:"      - "}),(0,d.jsx)(s.span,{children:"/admin/system/status"})]}),`
`,(0,d.jsxs)(s.span,{className:"line",children:[(0,d.jsx)(s.span,{children:"      - "}),(0,d.jsx)(s.span,{children:"/health"})]})]})})}),`
`,(0,d.jsxs)(s.h2,{id:"文件管理",children:[(0,d.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#文件管理",children:"#"}),"文件管理"]}),`
`,(0,d.jsxs)(s.p,{children:["在「文件」页面查看和管理平台文件，需要 ",(0,d.jsx)(s.code,{children:"admin:file:list"})," 权限，包括："]}),`
`,(0,d.jsxs)(s.ul,{children:[`
`,(0,d.jsxs)(s.li,{children:["题目附件（",(0,d.jsx)(s.code,{children:"attachment.zip"}),"、",(0,d.jsx)(s.code,{children:"generator.zip"}),"）"]}),`
`,(0,d.jsxs)(s.li,{children:["流量捕获文件（",(0,d.jsx)(s.code,{children:".pcap"}),"）"]}),`
`,(0,d.jsx)(s.li,{children:"选手 Writeup（PDF/DOC/DOCX）"}),`
`]}),`
`,(0,d.jsxs)(s.p,{children:["支持在线下载（",(0,d.jsx)(s.code,{children:"admin:file:read"}),"）和删除（",(0,d.jsx)(s.code,{children:"admin:file:delete"}),"）。"]}),`
`,(0,d.jsxs)(s.h2,{id:"系统运行时设置",children:[(0,d.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#系统运行时设置",children:"#"}),"系统运行时设置"]}),`
`,(0,d.jsxs)(s.p,{children:["在「系统管理」修改并保存运行配置。查看、修改和后台重启分别需要 ",(0,d.jsx)(s.code,{children:"admin:system:read"}),"、",(0,d.jsx)(s.code,{children:"admin:system:update"}),"、",(0,d.jsx)(s.code,{children:"admin:system:restart"})," 权限。"]}),`
`,(0,d.jsxs)(s.p,{children:["数据库连接、Valkey、监听地址和监听端口在页面中只读，只能通过部署配置修改。共享 PVC 固定为 ",(0,d.jsx)(s.code,{children:"{namespace}-shared-volume"}),"，同样由部署决定，修改后需要重新创建平台 Pod。后台「重启」用于重新加载在线设置，不会重新读取磁盘配置文件。各项设置的生效方式见",(0,d.jsx)(s.a,{href:"/deploy/settings.html",children:"配置说明"}),"。"]}),`
`,(0,d.jsx)(i.P,{type:"warning",title:"Warning",children:(0,d.jsx)(s.p,{children:`
重启会短暂中断服务。正式比赛期间谨慎使用。`})})]})}function a(){let e=arguments.length>0&&void 0!==arguments[0]?arguments[0]:{},{wrapper:s}={...r.R(),...e.components};return s?(0,d.jsx)(s,{...e,children:(0,d.jsx)(c,{...e})}):c(e)}a.__RSPRESS_PAGE_META={},a.__RSPRESS_PAGE_META["admin%2Fmonitoring.md"]={toc:[{id:"系统状态",text:"系统状态",depth:2},{id:"任务队列",text:"任务队列",depth:2},{id:"定时任务",text:"定时任务",depth:2},{id:"prometheus-监控",text:"Prometheus 监控",depth:2},{id:"配置采集",text:"配置采集",depth:3},{id:"指标概览",text:"指标概览",depth:3},{id:"pprof-诊断",text:"PProf 诊断",depth:2},{id:"日志",text:"日志",depth:2},{id:"后台日志",text:"后台日志",depth:3},{id:"日志文件",text:"日志文件",depth:3},{id:"访问日志",text:"访问日志",depth:3},{id:"文件管理",text:"文件管理",depth:2},{id:"系统运行时设置",text:"系统运行时设置",depth:2}],title:"监控与日志",headingTitle:"监控与日志",frontmatter:{title:"监控与日志",description:"使用仪表盘、任务队列、日志和 Prometheus 指标检查平台运行状态并排查问题。"}},n.d(s,{},{default:a})}}]);