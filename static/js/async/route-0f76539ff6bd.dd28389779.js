"use strict";(self.rspackChunkcbctf_docs=self.rspackChunkcbctf_docs||[]).push([["qy"],{Pb(e,d,r){r.N(d);var s=r.r("A"),l=r.r("R");function c(e){let d={a:"a",code:"code",h1:"h1",h2:"h2",li:"li",ol:"ol",p:"p",strong:"strong",table:"table",tbody:"tbody",td:"td",th:"th",thead:"thead",tr:"tr",ul:"ul",...l.R(),...e.components};return(0,s.jsxs)(s.Fragment,{children:[(0,s.jsxs)(d.h1,{id:"题目管理",children:[(0,s.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#题目管理",children:"#"}),"题目管理"]}),`
`,(0,s.jsxs)(d.p,{children:["入口：「管理后台 → 题目管理」，对应 ",(0,s.jsx)(d.code,{children:"/platform/#/admin/challenges"}),"。"]}),`
`,(0,s.jsxs)(d.h2,{id:"题库与比赛题目",children:[(0,s.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#题库与比赛题目",children:"#"}),"题库与比赛题目"]}),`
`,(0,s.jsx)(d.p,{children:"平台只有一种题目。题目直接在某场比赛中创建，也可以创建为不归属任何比赛的独立题目；「题目管理」页是跨比赛的聚合视图，可以按题目名、描述和比赛名称搜索，查看所有比赛的题目以及未归属比赛的题目。"}),`
`,(0,s.jsxs)(d.p,{children:["比赛内的「题目」页可以直接新建题目，或从题库中",(0,s.jsx)(d.strong,{children:"复制"}),"已有题目。复制得到的是一条独立记录：名称、描述、分类、题型、Compose、网络策略、Flag 模板与注入绑定、附件文件、提示、标签和提交次数全部复制一份，但两个题目之间没有任何关联。此后修改源题目不会影响复制品，修改复制品也不会回写源题目。复制品默认隐藏，解题记录、分数与 Flag 计分参数都重置为默认值。"]}),`
`,(0,s.jsx)(d.p,{children:"删除题目会级联清理它自己的 Flag、提交记录、队伍解题记录、靶机与生成器，不影响任何其他题目。归属比赛在创建后不能更改，需要放到其他比赛请用复制。"}),`
`,(0,s.jsx)(d.p,{children:"每个 Flag 都可以独立选择计分方式并调整分值参数，修改 Flag 模板后应重新测试 Flag 注入和服务访问。"}),`
`,(0,s.jsxs)(d.h2,{id:"创建题目",children:[(0,s.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#创建题目",children:"#"}),"创建题目"]}),`
`,(0,s.jsxs)(d.ol,{children:[`
`,(0,s.jsx)(d.li,{children:"选择静态题、动态附件题或容器题。题型创建后不能更改。"}),`
`,(0,s.jsx)(d.li,{children:"选择归属比赛，或选择不归属任何比赛。归属比赛创建后不可更改。"}),`
`,(0,s.jsx)(d.li,{children:"填写名称、分类和 Markdown 描述。"}),`
`,(0,s.jsxs)(d.li,{children:["静态题和动态附件题填写 Flag 模板列表，例如 ",(0,s.jsx)(d.code,{children:"static{hello}"}),"、",(0,s.jsx)(d.code,{children:"leet{hello_world}"})," 或 ",(0,s.jsx)(d.code,{children:"uuid{}"}),"。"]}),`
`,(0,s.jsxs)(d.li,{children:["动态附件题必须填写生成器镜像；容器题必须提供 Compose，顶层用 ",(0,s.jsx)(d.code,{children:"x-mode"})," 声明题目形态（",(0,s.jsx)(d.code,{children:"pod"}),"/",(0,s.jsx)(d.code,{children:"vpc"}),"），Flag 从环境变量、",(0,s.jsx)(d.code,{children:"x-volumes"}),"、",(0,s.jsx)(d.code,{children:"x-cloudinit.write_files"})," 或 ",(0,s.jsx)(d.code,{children:"x-flag"})," 提取。"]}),`
`,(0,s.jsx)(d.li,{children:"保存题目后上传附件并测试。"}),`
`]}),`
`,(0,s.jsxs)(d.p,{children:["容器编辑器支持表单和 YAML 配置。普通容器题至少开放一个端口，Compose 配置项以编辑器支持的为准。网络、文件注入和 VM 设置见",(0,s.jsx)(d.a,{href:"/guide/features/container.html",children:"动态靶机"}),"。"]}),`
`,(0,s.jsxs)(d.p,{children:["表单按 ",(0,s.jsx)(d.code,{children:"x-mode"})," 只显示该形态用得上的配置项：共享 Pod 形态不提供自定义网段，VPC 形态提供网段、静态地址与网段互通。共享 Pod 形态的靶场题需要在 YAML 模式里配置。"]}),`
`,(0,s.jsx)(d.p,{children:"虚拟机是 VPC 形态下单个 service 的开关，需要完整 OS 的节点在 service 上勾选「虚拟机」。虚拟机节点不对外暴露端口，选手经入口容器接入。"}),`
`,(0,s.jsxs)(d.h2,{id:"附件",children:[(0,s.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#附件",children:"#"}),"附件"]}),`
`,(0,s.jsxs)(d.table,{children:[(0,s.jsx)(d.thead,{children:(0,s.jsxs)(d.tr,{children:[(0,s.jsx)(d.th,{children:"题型"}),(0,s.jsx)(d.th,{children:"上传内容与下载行为"})]})}),(0,s.jsxs)(d.tbody,{children:[(0,s.jsxs)(d.tr,{children:[(0,s.jsx)(d.td,{children:"静态题 / 容器题"}),(0,s.jsx)(d.td,{children:"所有队伍共享一个附件，下载时使用上传文件名"})]}),(0,s.jsxs)(d.tr,{children:[(0,s.jsx)(d.td,{children:"动态附件题"}),(0,s.jsxs)(d.td,{children:["可选上传 ZIP 源文件，保存为 ",(0,s.jsx)(d.code,{children:"generator.zip"}),"，由生成器运行时解压到 ",(0,s.jsx)(d.code,{children:"/root"}),"；每队下载按 Flag 和源文件版本生成的 ZIP"]})]})]})]}),`
`,(0,s.jsxs)(d.p,{children:["静态附件可按题目需要选择文件格式，动态生成器源文件需打包为有效 ZIP。上传大小由「系统管理」中的题目附件限制控制（",(0,s.jsx)(d.code,{children:"gin.upload.challenge_mib"}),"）。上传完成即保存，取消编辑不会撤销附件上传。"]}),`
`,(0,s.jsxs)(d.h2,{id:"测试",children:[(0,s.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#测试",children:"#"}),"测试"]}),`
`,(0,s.jsx)(d.p,{children:"在题目列表/详情进入测试操作："}),`
`,(0,s.jsxs)(d.ul,{children:[`
`,(0,s.jsx)(d.li,{children:"静态题：检查附件下载和内容。"}),`
`,(0,s.jsxs)(d.li,{children:["动态附件题：先在全局「生成器」页为该题启动测试生成器，再测试下载生成结果。测试使用 ",(0,s.jsx)(d.code,{children:"team_id=0"})," 和题目的原始 Flag 模板，与比赛队伍的最终 Flag 不同。"]}),`
`,(0,s.jsx)(d.li,{children:"容器题：启动测试实例，等待 Running，核对端点、服务、环境变量/文件和资源限制，测试后停止。"}),`
`,(0,s.jsx)(d.li,{children:"靶场题：不需要比赛和队伍，题库里就能直接起一套拓扑。测试实例跑的是题目声明的完整节点与网段，就绪后面板给出实例地址，用它进入入口容器验证各层可达性。"}),`
`]}),`
`,(0,s.jsxs)(d.p,{children:["测试实例使用独立的测试 Flag，通常为 ",(0,s.jsx)(d.code,{children:"flag{...}"}),"，不影响正式队伍。VM 需要可启动的 containerDisk 镜像、VPC、内存、静态 IP 与 MAC，访问入口需按题目设计配置。"]}),`
`,(0,s.jsxs)(d.p,{children:["查看测试状态和下载附件需要 ",(0,s.jsx)(d.code,{children:"admin:challenge:read"}),"；启动或停止测试需要 ",(0,s.jsx)(d.code,{children:"admin:challenge:test"}),"。动态测试还需要可用的全局生成器。"]}),`
`,(0,s.jsxs)(d.h2,{id:"归属比赛与发布",children:[(0,s.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#归属比赛与发布",children:"#"}),"归属比赛与发布"]}),`
`,(0,s.jsx)(d.p,{children:"在「比赛 → 题目」页可以直接新建题目，或从题库中复制已有题目。复制来的题目默认隐藏，先检查 Flag 和分数，再取消隐藏。可调整："}),`
`,(0,s.jsxs)(d.table,{children:[(0,s.jsx)(d.thead,{children:(0,s.jsxs)(d.tr,{children:[(0,s.jsx)(d.th,{children:"设置"}),(0,s.jsx)(d.th,{children:"说明"})]})}),(0,s.jsxs)(d.tbody,{children:[(0,s.jsxs)(d.tr,{children:[(0,s.jsx)(d.td,{children:"名称与描述"}),(0,s.jsx)(d.td,{children:"比赛内展示内容，描述支持 Markdown"})]}),(0,s.jsxs)(d.tr,{children:[(0,s.jsx)(d.td,{children:"标签与提示"}),(0,s.jsx)(d.td,{children:"题目分类标签及解题提示"})]}),(0,s.jsxs)(d.tr,{children:[(0,s.jsx)(d.td,{children:"隐藏题目"}),(0,s.jsx)(d.td,{children:"准备完成后取消隐藏"})]}),(0,s.jsxs)(d.tr,{children:[(0,s.jsx)(d.td,{children:"提交次数"}),(0,s.jsxs)(d.td,{children:["每队提交次数上限，",(0,s.jsx)(d.code,{children:"0"})," 不限制"]})]})]})]}),`
`,(0,s.jsx)(d.p,{children:"归属比赛创建后不可更改；需要把题目放到其他比赛时，从题库复制一份。"}),`
`,(0,s.jsxs)(d.p,{children:["每个 Flag 可独立选择计分方式，并设置初始分值、最低分值和衰减参数。使用分数曲线预览检查效果，详见",(0,s.jsx)(d.a,{href:"/guide/features/scoring.html",children:"计分系统"}),"。"]}),`
`,(0,s.jsx)(d.p,{children:"修改 Flag 模板时，已解出的队伍保留解题记录与得分，未解出的队伍会自动拿到按新模板渲染的答案，Flag 列表会显示当前代次。"}),`
`,(0,s.jsx)(d.p,{children:"「重置本题解题记录」是唯一的破坏性操作：它清空本题所有队伍的解题记录与对应提交，并重算队伍分数与排名，操作前需要二次确认。"}),`
`,(0,s.jsxs)(d.h2,{id:"网络策略",children:[(0,s.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#网络策略",children:"#"}),"网络策略"]}),`
`,(0,s.jsx)(d.p,{children:"网络策略按容器配置，编辑器右侧的拓扑图按容器网卡展示连通性与策略结果。"}),`
`,(0,s.jsxs)(d.p,{children:[(0,s.jsx)(d.strong,{children:"出网"}),"：所有模式默认拒绝全部出站。开启「允许访问公网」后放行 ",(0,s.jsx)(d.code,{children:"0.0.0.0/0"})," 扣除下列网段的公网地址：",(0,s.jsx)(d.code,{children:"10.0.0.0/8"}),"、",(0,s.jsx)(d.code,{children:"172.16.0.0/12"}),"、",(0,s.jsx)(d.code,{children:"192.168.0.0/16"}),"（RFC1918 私网）、",(0,s.jsx)(d.code,{children:"100.64.0.0/10"}),"（CGNAT，运营商级 NAT）、",(0,s.jsx)(d.code,{children:"100.100.0.0/16"}),"（阿里云 100.100 内网，含元数据服务 ",(0,s.jsx)(d.code,{children:"100.100.100.200"}),"）、",(0,s.jsx)(d.code,{children:"169.254.0.0/16"}),"（链路本地，云厂商元数据服务 ",(0,s.jsx)(d.code,{children:"169.254.169.254"}),"）、",(0,s.jsx)(d.code,{children:"192.0.0.0/24"}),"、",(0,s.jsx)(d.code,{children:"192.0.2.0/24"}),"、",(0,s.jsx)(d.code,{children:"198.18.0.0/15"}),"、",(0,s.jsx)(d.code,{children:"198.51.100.0/24"}),"、",(0,s.jsx)(d.code,{children:"203.0.113.0/24"}),"、",(0,s.jsx)(d.code,{children:"240.0.0.0/4"}),"（保留与文档网段）。编辑器会按类别列出这些已排除网段。私网地址不会自动放行，需要访问时在「额外允许的出网范围」中手动添加网段，例如集群 DNS 地址（依集群而异）。"]}),`
`,(0,s.jsxs)(d.p,{children:[(0,s.jsx)(d.strong,{children:"容器互通"}),"：",(0,s.jsx)(d.code,{children:"x-mode: vpc"})," 时每个容器独占一个 Pod 并使用静态 IP。使用了同一 subnet 的容器默认互通，跨 subnet 的组合需要在容器卡片中勾选「允许互通」才会放行。",(0,s.jsx)(d.code,{children:"x-mode: pod"})," 时所有容器共享同一个 Pod，通过 127.0.0.1 天然互通，出网策略对整个 Pod 生效。"]}),`
`,(0,s.jsxs)(d.p,{children:[(0,s.jsx)(d.strong,{children:"靶场互通"}),"：渗透靶场题在每个网段上用 ",(0,s.jsx)(d.code,{children:"x-peers"})," 声明它要连通的对端网段，平台据此同时放行路由与策略，不使用上面的「允许互通」勾选。选手从入口容器进入拓扑，入口容器与普通容器题一样暴露端口。Flag 落在实例环境里，环境里本来就有的 Flag 用 service 上的 ",(0,s.jsx)(d.code,{children:"x-flag"})," 申明。配置方式见",(0,s.jsx)(d.a,{href:"/guide/features/range.html",children:"渗透靶场"}),"。"]}),`
`,(0,s.jsxs)(d.p,{children:[(0,s.jsx)(d.strong,{children:"入站"}),"：容器默认接受集群外部的访问，题目 VPC 内的容器按互通规则放行。填写「自定义入站 CIDR」后只有这些来源可以访问该容器，互通容器与同 subnet 的容器仍然可达。同一实例的 frpc Pod 始终放行，否则 FRP 反向代理的流量无法到达容器；因此自定义入站 CIDR 无法限制 FRP 暴露的端口。"]}),`
`,(0,s.jsxs)(d.p,{children:[(0,s.jsx)(d.strong,{children:"高级规则"}),"：自定义入站与出站 CIDR 及排除网段，用于覆盖以上几项无法表达的目标。"]}),`
`,(0,s.jsx)(d.p,{children:"平台为每个实例创建的 NetworkPolicy 固定包含 Egress 与 Ingress 策略类型，未放行的出站目标一律不可达。平台不校验 CNI 是否真正执行 NetworkPolicy，请确认集群 CNI 支持网络策略。"}),`
`,(0,s.jsxs)(d.p,{children:["保存题目后会开始镜像预热，进度查看方法见",(0,s.jsx)(d.a,{href:"/deploy/workloads.html",children:"工作负载调度"}),"。"]})]})}function i(){let e=arguments.length>0&&void 0!==arguments[0]?arguments[0]:{},{wrapper:d}={...l.R(),...e.components};return d?(0,s.jsx)(d,{...e,children:(0,s.jsx)(c,{...e})}):c(e)}i.__RSPRESS_PAGE_META={},i.__RSPRESS_PAGE_META["admin%2Fchallenges.md"]={toc:[{id:"题库与比赛题目",text:"题库与比赛题目",depth:2},{id:"创建题目",text:"创建题目",depth:2},{id:"附件",text:"附件",depth:2},{id:"测试",text:"测试",depth:2},{id:"归属比赛与发布",text:"归属比赛与发布",depth:2},{id:"网络策略",text:"网络策略",depth:2}],title:"题目管理",headingTitle:"题目管理",frontmatter:{title:"题目管理",description:"创建和测试静态题、动态附件题与容器题，管理附件并将题目发布到比赛。"}},r.d(d,{},{default:i})}}]);