"use strict";(self.rspackChunkcbctf_docs=self.rspackChunkcbctf_docs||[]).push([["y"],{f1(e,d,r){r.N(d);var i=r.r("A"),h=r.r("R");function l(e){let d={a:"a",code:"code",h1:"h1",h2:"h2",li:"li",ol:"ol",p:"p",table:"table",tbody:"tbody",td:"td",th:"th",thead:"thead",tr:"tr",ul:"ul",...h.R(),...e.components};return(0,i.jsxs)(i.Fragment,{children:[(0,i.jsxs)(d.h1,{id:"容器流量分析",children:[(0,i.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#容器流量分析",children:"#"}),"容器流量分析"]}),`
`,(0,i.jsx)(d.p,{children:"启用抓包后，可以从「靶机」列表或比赛队伍详情打开流量窗口，查看网络拓扑、回放连接活动、分析可疑内容，并下载原始抓包文件。"}),`
`,(0,i.jsxs)(d.h2,{id:"打开流量记录",children:[(0,i.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#打开流量记录",children:"#"}),"打开流量记录"]}),`
`,(0,i.jsxs)(d.ol,{children:[`
`,(0,i.jsx)(d.li,{children:"在「系统管理 → Kubernetes 配置」启用抓包，再启动需要观察的靶机。设置只影响新建实例。"}),`
`,(0,i.jsxs)(d.li,{children:["找到目标靶机，选择「查看流量」。全局流量查看需要 ",(0,i.jsx)(d.code,{children:"admin:traffic:read"}),"，比赛内查看需要 ",(0,i.jsx)(d.code,{children:"admin:contest_traffic:read"}),"。"]}),`
`,(0,i.jsx)(d.li,{children:"在「拓扑与回放」中选择回放时段，点击节点或连线查看地址、端口、协议、地域和流量。"}),`
`,(0,i.jsx)(d.li,{children:"在「分析与证据」中查看统计图表与 Flag、攻击线索、HTTP、DNS、会话或客户端 IP 证据。搜索框按字段和地址过滤，点击证据的回放按钮可跳回对应时段。"}),`
`]}),`
`,(0,i.jsx)(d.p,{children:"运行中的报告可能延迟约 15 秒；需要最新结果时使用「刷新分析」。实例停止并完成归档后，可继续查看报告和下载抓包。"}),`
`,(0,i.jsxs)(d.h2,{id:"跨队伍访问-ip",children:[(0,i.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#跨队伍访问-ip",children:"#"}),"跨队伍访问 IP"]}),`
`,(0,i.jsx)(d.p,{children:"「跨队伍重叠」列出比赛期间从同一公网 IP 访问不同队伍靶机的记录，包含队伍、靶机和首次访问时间。它统计的是客户端来源地址；访问相同 DNS 或下载站点不会因此被列为重叠。"}),`
`,(0,i.jsx)(d.p,{children:"此列表覆盖整场比赛，不受当前回放时段或节点筛选影响。运行中的靶机需先生成或刷新分析报告，相关访问记录才会参与比较。"}),`
`,(0,i.jsxs)(d.p,{children:["私网及特殊用途地址、",(0,i.jsx)(d.code,{children:"cheat.ip.exclude"})," 中的地址不参与比较。共用校园网、比赛场地网络或 VPN 都可能产生重叠，请结合提交记录和流量内容复核。具体处置见",(0,i.jsx)(d.a,{href:"/admin/cheat.html",children:"作弊检测"}),"。"]}),`
`,(0,i.jsx)(d.p,{children:"客户端地址主要来自连接建立记录或 FRP 转发信息。仅抓到连接中段、UDP 流量或缺少代理信息时，客户端列表可能不完整。"}),`
`,(0,i.jsxs)(d.h2,{id:"内网拓扑回放",children:[(0,i.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#内网拓扑回放",children:"#"}),"内网拓扑回放"]}),`
`,(0,i.jsxs)(d.ul,{children:[`
`,(0,i.jsx)(d.li,{children:"顶部汇总当前窗口的流量、报文、连接数和关联进程，并用堆叠条展示入站、出站、内部和外部流量的方向占比。"}),`
`,(0,i.jsx)(d.li,{children:"在时间轴上点击或拖动定位回放窗口，方向键逐帧切换；轴上的标记指向已发现的 Flag 与攻击线索。时间片提供常用预设，也可自定义毫秒数，回放支持调整速度。"}),`
`,(0,i.jsx)(d.li,{children:"使用滚轮缩放，按住鼠标拖动画布。点击节点或连线聚焦并查看详情，再次点击取消聚焦。连线箭头区分通信方向。"}),`
`,(0,i.jsx)(d.li,{children:"协议筛选用于缩小拓扑范围；分析面板可另选「当前回放时段」或「仅选中节点 / 连线」。"}),`
`,(0,i.jsx)(d.li,{children:"拓扑下方列出传输层协议、应用层协议、热点服务端口、GeoIP 来源地域、热点节点和热点连接排行。"}),`
`,(0,i.jsx)(d.li,{children:"入站、出站、内部和外部流量分别表示外部访问靶机、靶机访问外部、题目内部节点之间的通信，以及不涉及靶机网络的通信。地址信息不足的节点可能显示为外部节点。"}),`
`,(0,i.jsx)(d.li,{children:"内网节点在没有流量的时段仍可能显示。连接数按地址、端口和协议归并，不等同于请求次数。"}),`
`]}),`
`,(0,i.jsxs)(d.h2,{id:"内容与-flag",children:[(0,i.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#内容与-flag",children:"#"}),"内容与 flag"]}),`
`,(0,i.jsx)(d.p,{children:"「分析与证据」页顶部展示已确认与待确认 Flag、攻击线索、HTTP、DNS、会话和客户端 IP 的数量，并按需给出攻击线索类型、HTTP 方法 / 状态码分类 / 主机、DNS 类型 / 域名、各方向会话流量、热点客户端 IP 和 Flag 编码方式排行。"}),`
`,(0,i.jsxs)(d.table,{children:[(0,i.jsx)(d.thead,{children:(0,i.jsxs)(d.tr,{children:[(0,i.jsx)(d.th,{children:"标签页"}),(0,i.jsx)(d.th,{children:"查看内容"})]})}),(0,i.jsxs)(d.tbody,{children:[(0,i.jsxs)(d.tr,{children:[(0,i.jsx)(d.td,{children:"Flag"}),(0,i.jsx)(d.td,{children:"发现的值、编码方式、是否匹配已知 Flag，以及对应流量"})]}),(0,i.jsxs)(d.tr,{children:[(0,i.jsx)(d.td,{children:"攻击线索"}),(0,i.jsx)(d.td,{children:"命中的特征、摘要及对应证据"})]}),(0,i.jsxs)(d.tr,{children:[(0,i.jsx)(d.td,{children:"HTTP"}),(0,i.jsx)(d.td,{children:"请求方法、域名、路径、响应状态和内容类型"})]}),(0,i.jsxs)(d.tr,{children:[(0,i.jsx)(d.td,{children:"DNS"}),(0,i.jsx)(d.td,{children:"查询域名、记录类型及请求或响应"})]}),(0,i.jsxs)(d.tr,{children:[(0,i.jsx)(d.td,{children:"会话"}),(0,i.jsx)(d.td,{children:"通信双方、流量、报文数和连接状态信息"})]}),(0,i.jsxs)(d.tr,{children:[(0,i.jsx)(d.td,{children:"客户端 IP"}),(0,i.jsx)(d.td,{children:"访问靶机的来源地址及发现方式"})]}),(0,i.jsxs)(d.tr,{children:[(0,i.jsx)(d.td,{children:"跨队伍重叠"}),(0,i.jsx)(d.td,{children:"同一公网 IP 访问多个队伍靶机的记录"})]})]})]}),`
`,(0,i.jsx)(d.p,{children:"平台会尝试识别明文以及常见编码、压缩内容中的 Flag。「与已知 flag 精确匹配」表示内容与该队伍的 Flag 或题库静态 Flag 一致；「候选 flag」还需人工确认。是否成功解题，以提交记录为准。"}),`
`,(0,i.jsx)(d.p,{children:"证据附有文件、地址、端口、协议和时间范围。回放时段可能涵盖整个连接的一部分，请结合前后流量查看。分析报告统计多个采集点的记录，因此报文数和流量可能高于拓扑中的统计。"}),`
`,(0,i.jsxs)(d.h2,{id:"攻击线索与边界",children:[(0,i.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#攻击线索与边界",children:"#"}),"攻击线索与边界"]}),`
`,(0,i.jsx)(d.p,{children:"线索包括 SQL 注入、目录穿越、命令执行、模板注入、端口扫描、重复连接、连接重置、较长 DNS 查询及较大出站传输。它们用于定位值得复核的流量，不能单独证明攻击成功。"}),`
`,(0,i.jsxs)(d.h2,{id:"分析不完整时",children:[(0,i.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#分析不完整时",children:"#"}),"分析不完整时"]}),`
`,(0,i.jsxs)(d.ul,{children:[`
`,(0,i.jsx)(d.li,{children:"出现「部分文件未完成分析」时，展开查看具体文件和错误，再刷新重试。其他文件的结果仍可查看。"}),`
`,(0,i.jsx)(d.li,{children:"出现分析限制时，部分内容可能因缺包、数据量过大或格式不支持而遗漏。TLS、SSH 等加密内容无法直接查看明文。"}),`
`,(0,i.jsx)(d.li,{children:"没有匹配记录时，先取消筛选并确认抓包时段；空结果不能用于排除相关行为。"}),`
`,(0,i.jsx)(d.li,{children:"需要完整核查时，下载原始 PCAP/PCAPNG，在 Wireshark 等工具中继续分析。"}),`
`]})]})}function s(){let e=arguments.length>0&&void 0!==arguments[0]?arguments[0]:{},{wrapper:d}={...h.R(),...e.components};return d?(0,i.jsx)(d,{...e,children:(0,i.jsx)(l,{...e})}):l(e)}s.__RSPRESS_PAGE_META={},s.__RSPRESS_PAGE_META["admin%2Ftraffic.md"]={toc:[{id:"打开流量记录",text:"打开流量记录",depth:2},{id:"跨队伍访问-ip",text:"跨队伍访问 IP",depth:2},{id:"内网拓扑回放",text:"内网拓扑回放",depth:2},{id:"内容与-flag",text:"内容与 flag",depth:2},{id:"攻击线索与边界",text:"攻击线索与边界",depth:2},{id:"分析不完整时",text:"分析不完整时",depth:2}],title:"容器流量分析",headingTitle:"容器流量分析",frontmatter:{title:"容器流量分析",description:"使用客户端访问证据、内网拓扑回放、CTF flag 提取和攻击线索分析靶机流量。"}},r.d(d,{},{default:s})}}]);