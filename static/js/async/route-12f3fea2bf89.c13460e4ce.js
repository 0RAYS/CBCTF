"use strict";(self.rspackChunkcbctf_docs=self.rspackChunkcbctf_docs||[]).push([["q"],{LD(e,t,d){d.N(t);var l=d.r("A"),r=d.r("R");function s(e){let t={a:"a",code:"code",h1:"h1",h2:"h2",li:"li",p:"p",table:"table",tbody:"tbody",td:"td",th:"th",thead:"thead",tr:"tr",ul:"ul",...r.R(),...e.components};return(0,l.jsxs)(l.Fragment,{children:[(0,l.jsxs)(t.h1,{id:"题目类型",children:[(0,l.jsx)(t.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#题目类型",children:"#"}),"题目类型"]}),`
`,(0,l.jsx)(t.p,{children:"CBCTF 支持三种题目类型，覆盖从传统静态题到复杂网络靶机的完整场景。"}),`
`,(0,l.jsxs)(t.h2,{id:"类型概览",children:[(0,l.jsx)(t.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#类型概览",children:"#"}),"类型概览"]}),`
`,(0,l.jsxs)(t.table,{children:[(0,l.jsx)(t.thead,{children:(0,l.jsxs)(t.tr,{children:[(0,l.jsx)(t.th,{children:"特性"}),(0,l.jsx)(t.th,{style:{textAlign:"center"},children:"静态题"}),(0,l.jsx)(t.th,{style:{textAlign:"center"},children:"动态附件题"}),(0,l.jsx)(t.th,{style:{textAlign:"center"},children:"容器题"})]})}),(0,l.jsxs)(t.tbody,{children:[(0,l.jsxs)(t.tr,{children:[(0,l.jsx)(t.td,{children:"类型标识"}),(0,l.jsx)(t.td,{style:{textAlign:"center"},children:(0,l.jsx)(t.code,{children:"static"})}),(0,l.jsx)(t.td,{style:{textAlign:"center"},children:(0,l.jsx)(t.code,{children:"dynamic"})}),(0,l.jsx)(t.td,{style:{textAlign:"center"},children:(0,l.jsx)(t.code,{children:"pods"})})]}),(0,l.jsxs)(t.tr,{children:[(0,l.jsx)(t.td,{children:"静态附件"}),(0,l.jsx)(t.td,{style:{textAlign:"center"},children:"✓"}),(0,l.jsx)(t.td,{style:{textAlign:"center"},children:"—"}),(0,l.jsx)(t.td,{style:{textAlign:"center"},children:"✓"})]}),(0,l.jsxs)(t.tr,{children:[(0,l.jsx)(t.td,{children:"动态附件"}),(0,l.jsx)(t.td,{style:{textAlign:"center"},children:"—"}),(0,l.jsx)(t.td,{style:{textAlign:"center"},children:"✓"}),(0,l.jsx)(t.td,{style:{textAlign:"center"},children:"—"})]}),(0,l.jsxs)(t.tr,{children:[(0,l.jsx)(t.td,{children:"静态 Flag"}),(0,l.jsx)(t.td,{style:{textAlign:"center"},children:"✓"}),(0,l.jsx)(t.td,{style:{textAlign:"center"},children:"✓"}),(0,l.jsx)(t.td,{style:{textAlign:"center"},children:"✓"})]}),(0,l.jsxs)(t.tr,{children:[(0,l.jsx)(t.td,{children:"动态 Flag"}),(0,l.jsx)(t.td,{style:{textAlign:"center"},children:"✓*"}),(0,l.jsx)(t.td,{style:{textAlign:"center"},children:"✓"}),(0,l.jsx)(t.td,{style:{textAlign:"center"},children:"✓"})]}),(0,l.jsxs)(t.tr,{children:[(0,l.jsx)(t.td,{children:"UUID Flag"}),(0,l.jsx)(t.td,{style:{textAlign:"center"},children:"✓*"}),(0,l.jsx)(t.td,{style:{textAlign:"center"},children:"✓"}),(0,l.jsx)(t.td,{style:{textAlign:"center"},children:"✓"})]}),(0,l.jsxs)(t.tr,{children:[(0,l.jsx)(t.td,{children:"容器靶机"}),(0,l.jsx)(t.td,{style:{textAlign:"center"},children:"—"}),(0,l.jsx)(t.td,{style:{textAlign:"center"},children:"—"}),(0,l.jsx)(t.td,{style:{textAlign:"center"},children:"✓"})]}),(0,l.jsxs)(t.tr,{children:[(0,l.jsx)(t.td,{children:"运行题目实例"}),(0,l.jsx)(t.td,{style:{textAlign:"center"},children:"—"}),(0,l.jsx)(t.td,{style:{textAlign:"center"},children:"✓"}),(0,l.jsx)(t.td,{style:{textAlign:"center"},children:"✓"})]})]})]}),`
`,(0,l.jsxs)(t.h2,{id:"静态题static",children:[(0,l.jsx)(t.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#静态题static",children:"#"}),"静态题（static）"]}),`
`,(0,l.jsx)(t.p,{children:"静态题共享同一份附件，通常使用所有队伍相同的静态 Flag。"}),`
`,(0,l.jsxs)(t.ul,{children:[`
`,(0,l.jsx)(t.li,{children:"上传静态附件，所有队伍共享下载"}),`
`,(0,l.jsxs)(t.li,{children:["flag 使用 ",(0,l.jsx)(t.code,{children:"static{}"})," 类型（所有队伍相同），也支持 ",(0,l.jsx)(t.code,{children:"leet{}"})," 和 ",(0,l.jsx)(t.code,{children:"uuid{}"}),"（每队不同，但无法通过附件向选手传达个人 flag）"]}),`
`,(0,l.jsx)(t.li,{children:"无需启动题目实例；平台本身仍需部署在 Kubernetes 集群中"}),`
`]}),`
`,(0,l.jsxs)(t.p,{children:[(0,l.jsx)(t.code,{children:"*"})," 共享附件不会为每队改写内容，因此静态题通常选择 ",(0,l.jsx)(t.code,{children:"static"})," Flag。"]}),`
`,(0,l.jsxs)(t.h2,{id:"动态附件题dynamic",children:[(0,l.jsx)(t.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#动态附件题dynamic",children:"#"}),"动态附件题（dynamic）"]}),`
`,(0,l.jsx)(t.p,{children:"动态附件题为每支队伍独立生成附件，通常配合动态 flag 使用，防止抄答案。"}),`
`,(0,l.jsxs)(t.ul,{children:[`
`,(0,l.jsx)(t.li,{children:"需要出题人编写生成器 Docker 镜像，平台在 Kubernetes 中运行生成器容器"}),`
`,(0,l.jsx)(t.li,{children:"附件按队伍独立生成，每支队伍下载不同的 zip"}),`
`,(0,l.jsxs)(t.li,{children:["flag 类型支持 ",(0,l.jsx)(t.code,{children:"static{}"}),"、",(0,l.jsx)(t.code,{children:"leet{}"}),"、",(0,l.jsx)(t.code,{children:"uuid{}"})]}),`
`,(0,l.jsx)(t.li,{children:"需要 Kubernetes 集群"}),`
`]}),`
`,(0,l.jsxs)(t.p,{children:["详见",(0,l.jsx)(t.a,{href:"/guide/features/attachment.html",children:"动态附件生成"}),"。"]}),`
`,(0,l.jsxs)(t.h2,{id:"容器题pods",children:[(0,l.jsx)(t.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#容器题pods",children:"#"}),"容器题（pods）"]}),`
`,(0,l.jsxs)(t.p,{children:["容器题为每支队伍部署独立的靶机容器，由出题人编写 ",(0,l.jsx)(t.code,{children:"docker-compose.yaml"})," 配置。"]}),`
`,(0,l.jsxs)(t.ul,{children:[`
`,(0,l.jsx)(t.li,{children:"每队拥有独立的容器实例，互不干扰"}),`
`,(0,l.jsx)(t.li,{children:"支持 Pod 网络模式（简单多容器）、VPC 网络模式（复杂网络拓扑）和 KubeVirt VM 模式"}),`
`,(0,l.jsxs)(t.li,{children:[(0,l.jsx)(t.code,{children:"docker-compose.yaml"})," 支持 service 级扩展字段 ",(0,l.jsx)(t.code,{children:"x-isvm: true"}),`，用于标记该 service 按 KubeVirt VM 配置处理；可配合
`,(0,l.jsx)(t.code,{children:"x-boot"})," 和 ",(0,l.jsx)(t.code,{children:"x-cloudinit"})," 传递启动与 cloud-init 字段配置"]}),`
`,(0,l.jsx)(t.li,{children:"flag 通过环境变量或文件 volume 注入容器"}),`
`,(0,l.jsx)(t.li,{children:"需要 Kubernetes 集群（VPC 模式还需要 Kube-OVN + Multus，VM 模式还需要 KubeVirt）"}),`
`]}),`
`,(0,l.jsxs)(t.p,{children:["详见",(0,l.jsx)(t.a,{href:"/guide/features/container.html",children:"动态靶机"}),"。"]}),`
`,(0,l.jsxs)(t.p,{children:["环境本身包含复杂网络拓扑时，把容器题配置成",(0,l.jsx)(t.a,{href:"/guide/features/range.html",children:"渗透靶场"}),"：平台给每队投放一份独立的拓扑实例，Flag 落在实例环境里，选手从入口容器进入拓扑，实例用完即销毁。"]}),`
`,(0,l.jsxs)(t.h2,{id:"题目测试模式",children:[(0,l.jsx)(t.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#题目测试模式",children:"#"}),"题目测试模式"]}),`
`,(0,l.jsx)(t.p,{children:"管理员可在将题目加入比赛之前，通过题目测试模式启动/停止容器靶机进行验证，无需创建队伍。"}),`
`,(0,l.jsxs)(t.p,{children:["详见",(0,l.jsx)(t.a,{href:"/admin/challenges.html#%E6%B5%8B%E8%AF%95",children:"题目管理 - 测试"}),"。"]})]})}function i(){let e=arguments.length>0&&void 0!==arguments[0]?arguments[0]:{},{wrapper:t}={...r.R(),...e.components};return t?(0,l.jsx)(t,{...e,children:(0,l.jsx)(s,{...e})}):s(e)}i.__RSPRESS_PAGE_META={},i.__RSPRESS_PAGE_META["guide%2Ffeatures%2Fchallenge.md"]={toc:[{id:"类型概览",text:"类型概览",depth:2},{id:"静态题static",text:"静态题（static）",depth:2},{id:"动态附件题dynamic",text:"动态附件题（dynamic）",depth:2},{id:"容器题pods",text:"容器题（pods）",depth:2},{id:"题目测试模式",text:"题目测试模式",depth:2}],title:"题目类型",headingTitle:"题目类型",frontmatter:{title:"题目类型",description:"介绍 CBCTF 静态题、动态附件题、动态容器题和多 Flag 题目的配置方式。"}},d.d(t,{},{default:i})}}]);