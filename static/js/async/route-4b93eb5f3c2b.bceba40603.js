"use strict";(self.rspackChunkcbctf_docs=self.rspackChunkcbctf_docs||[]).push([["k"],{PB(e,s,d){d.N(s);var i=d.r("A"),r=d.r("R"),h=d.r("Sf");function n(e){let s={a:"a",code:"code",h1:"h1",h2:"h2",h3:"h3",li:"li",ol:"ol",p:"p",pre:"pre",span:"span",table:"table",tbody:"tbody",td:"td",th:"th",thead:"thead",tr:"tr",...r.R(),...e.components};return(0,i.jsxs)(i.Fragment,{children:[(0,i.jsxs)(s.h1,{id:"作弊检测",children:[(0,i.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#作弊检测",children:"#"}),"作弊检测"]}),`
`,(0,i.jsx)(s.p,{children:"CBCTF 内置多维度自动作弊检测，管理员可查看、确认或驳回检测结果。"}),`
`,(0,i.jsxs)(s.h2,{id:"检测机制",children:[(0,i.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#检测机制",children:"#"}),"检测机制"]}),`
`,(0,i.jsxs)(s.h3,{id:"1-same_web_ip--多队伍共用-web-ip",children:[(0,i.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#1-same_web_ip--多队伍共用-web-ip",children:"#"}),"1. ",(0,i.jsx)(s.code,{children:"same_web_ip"})," — 多队伍共用 Web IP"]}),`
`,(0,i.jsx)(s.p,{children:"多支队伍的 Web 请求（登录、提交等）来自同一公网 IP，可能存在同场地协作或账号共享。同一 IP 的多个账号若属于同一队伍则视为正常，不记录。"}),`
`,(0,i.jsxs)(s.h3,{id:"2-same_victim_ip--多队伍共用靶机访问-ip",children:[(0,i.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#2-same_victim_ip--多队伍共用靶机访问-ip",children:"#"}),"2. ",(0,i.jsx)(s.code,{children:"same_victim_ip"})," — 多队伍共用靶机访问 IP"]}),`
`,(0,i.jsx)(s.p,{children:"多支队伍访问靶机的 IP 相同（capture 捕获），需要结合公共出口、代理及比赛场地判断。关闭抓包后不会获得这类实例访问流量证据。"}),`
`,(0,i.jsxs)(s.p,{children:["检测比较比赛期间的公网客户端来源 IP，排除特殊用途地址与 ",(0,i.jsx)(s.code,{children:"cheat.ip.exclude"})," 中的地址。查看证据和回放方法见",(0,i.jsx)(s.a,{href:"/admin/traffic.html",children:"容器流量分析"}),"。"]}),`
`,(0,i.jsxs)(s.h3,{id:"3-wrong_flag--跨队-flag-提交",children:[(0,i.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#3-wrong_flag--跨队-flag-提交",children:"#"}),"3. ",(0,i.jsx)(s.code,{children:"wrong_flag"})," — 跨队 flag 提交"]}),`
`,(0,i.jsx)(s.p,{children:"队伍提交了属于另一支队伍的动态 flag，表明存在 flag 共享行为。"}),`
`,(0,i.jsxs)(s.h2,{id:"证据链",children:[(0,i.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#证据链",children:"#"}),"证据链"]}),`
`,(0,i.jsx)(s.p,{children:"每条记录都保存一份与检测类型对应的证据链，记录详情页按类型展开："}),`
`,(0,i.jsxs)(s.table,{children:[(0,i.jsx)(s.thead,{children:(0,i.jsxs)(s.tr,{children:[(0,i.jsx)(s.th,{children:"检测类型"}),(0,i.jsx)(s.th,{children:"证据内容"})]})}),(0,i.jsxs)(s.tbody,{children:[(0,i.jsxs)(s.tr,{children:[(0,i.jsx)(s.td,{children:(0,i.jsx)(s.code,{children:"same_web_ip"})}),(0,i.jsx)(s.td,{children:"共用该 IP 的账号及其所属队伍、请求明细（方法、路径、状态码、耗时、User-Agent）、从该 IP 发起的 flag 提交及其题目、请求总量与观测时间窗"})]}),(0,i.jsxs)(s.tr,{children:[(0,i.jsx)(s.td,{children:(0,i.jsx)(s.code,{children:"same_victim_ip"})}),(0,i.jsx)(s.td,{children:"命中各队靶机的访问明细（时间、队伍、靶机、抓包来源）、涉及的靶机与题目、访问总量与观测时间窗"})]}),(0,i.jsxs)(s.tr,{children:[(0,i.jsx)(s.td,{children:(0,i.jsx)(s.code,{children:"wrong_flag"})}),(0,i.jsx)(s.td,{children:"flag 的合法持有队伍及其解题时间、冒用者的提交记录（时间、队伍、账号、IP）、涉及的题目"})]})]})]}),`
`,(0,i.jsx)(s.p,{children:"证据链还给出统一的度量：参与角色数量、观测事件总数、首末出现时间、时间跨度，以及不同角色相邻事件之间的最小与最大间隔。间隔越小，说明共用行为越紧密。"}),`
`,(0,i.jsx)(s.p,{children:"事件数量超过上限时只保留最早的一批，并在界面上标注，事件总数仍然准确。"}),`
`,(0,i.jsx)(s.p,{children:"同一 IP 的重复检测不会产生重复记录：重新检测只会刷新同一条记录的证据链，管理员的审核状态与备注保持不变。"}),`
`,(0,i.jsxs)(s.h2,{id:"记录详情",children:[(0,i.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#记录详情",children:"#"}),"记录详情"]}),`
`,(0,i.jsx)(s.p,{children:"打开记录后，可查看命中的规则、原因、涉及的 IP、检测时间、证据链和相关队伍。审核状态与管理员备注用于记录复核进度，最后一次给出结论的管理员与时间也会一并记录，方便多人协作与追责。"}),`
`,(0,i.jsxs)(s.h2,{id:"作弊状态",children:[(0,i.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#作弊状态",children:"#"}),"作弊状态"]}),`
`,(0,i.jsxs)(s.table,{children:[(0,i.jsx)(s.thead,{children:(0,i.jsxs)(s.tr,{children:[(0,i.jsx)(s.th,{children:"状态"}),(0,i.jsx)(s.th,{children:"说明"})]})}),(0,i.jsxs)(s.tbody,{children:[(0,i.jsxs)(s.tr,{children:[(0,i.jsx)(s.td,{children:(0,i.jsx)(s.code,{children:"suspicious"})}),(0,i.jsx)(s.td,{children:"系统自动检测，待人工确认"})]}),(0,i.jsxs)(s.tr,{children:[(0,i.jsx)(s.td,{children:(0,i.jsx)(s.code,{children:"cheater"})}),(0,i.jsx)(s.td,{children:"确认为作弊"})]}),(0,i.jsxs)(s.tr,{children:[(0,i.jsx)(s.td,{children:(0,i.jsx)(s.code,{children:"pass"})}),(0,i.jsx)(s.td,{children:"确认为误报"})]})]})]}),`
`,(0,i.jsxs)(s.h2,{id:"管理员处理流程",children:[(0,i.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#管理员处理流程",children:"#"}),"管理员处理流程"]}),`
`,(0,i.jsxs)(s.ol,{children:[`
`,(0,i.jsxs)(s.li,{children:["打开比赛的作弊记录列表，需要 ",(0,i.jsx)(s.code,{children:"admin:cheat:list"})," 权限。"]}),`
`,(0,i.jsx)(s.li,{children:"打开记录详情，查看证据链中的请求、提交、靶机访问与时间间隔。"}),`
`,(0,i.jsx)(s.li,{children:"结合 IP 地理查询、队伍提交和流量回放综合判断。"}),`
`,(0,i.jsxs)(s.li,{children:["在编辑窗口选择「作弊」或「误报」，填写处置说明并标记已审核，需要 ",(0,i.jsx)(s.code,{children:"admin:cheat:update"})," 权限。"]}),`
`]}),`
`,(0,i.jsx)(s.p,{children:"处理作弊记录不自动封禁队伍。需要限制参赛时，在比赛队伍管理中另行设置封禁。"}),`
`,(0,i.jsxs)(s.h2,{id:"重新运行检测",children:[(0,i.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#重新运行检测",children:"#"}),"重新运行检测"]}),`
`,(0,i.jsxs)(s.p,{children:["在比赛作弊记录页选择「检测」，需要 ",(0,i.jsx)(s.code,{children:"admin:cheat:create"})," 权限。赛后可再次检测，复核整场比赛的记录。"]}),`
`,(0,i.jsx)(s.p,{children:"检测部分失败时，提示消息给出失败与未执行的规则数量，失败原因可在应用日志查看。已生成的记录仍会显示在列表中，可先行审核，排除故障后再检测。"}),`
`,(0,i.jsxs)(s.h2,{id:"批量删除",children:[(0,i.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#批量删除",children:"#"}),"批量删除"]}),`
`,(0,i.jsxs)(s.p,{children:["「全部删除」会删除该比赛的所有作弊记录，需要 ",(0,i.jsx)(s.code,{children:"admin:cheat:delete"})," 权限。确认前请检查是否仍需保留审核记录。"]}),`
`,(0,i.jsxs)(s.h2,{id:"排除-ip",children:[(0,i.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#排除-ip",children:"#"}),"排除 IP"]}),`
`,(0,i.jsxs)(s.p,{children:["首次部署可在 ",(0,i.jsx)(s.code,{children:"config.yaml"})," 中配置排除的 IP；已有平台在「系统管理」中更新数据库设置。列表内的 IP 不触发 IP 类作弊检测："]}),`
`,(0,i.jsx)(i.Fragment,{children:(0,i.jsx)(s.pre,{className:"shiki css-variables",tabIndex:"0",lang:"yaml",children:(0,i.jsxs)(s.code,{children:[(0,i.jsxs)(s.span,{className:"line",children:[(0,i.jsx)(s.span,{children:"cheat"}),(0,i.jsx)(s.span,{children:":"})]}),`
`,(0,i.jsxs)(s.span,{className:"line",children:[(0,i.jsx)(s.span,{children:"  ip"}),(0,i.jsx)(s.span,{children:":"})]}),`
`,(0,i.jsxs)(s.span,{className:"line",children:[(0,i.jsx)(s.span,{children:"    exclude"}),(0,i.jsx)(s.span,{children:":"})]}),`
`,(0,i.jsxs)(s.span,{className:"line",children:[(0,i.jsx)(s.span,{children:"      - "}),(0,i.jsx)(s.span,{children:"127.0.0.1"})]}),`
`,(0,i.jsxs)(s.span,{className:"line",children:[(0,i.jsx)(s.span,{children:"      - "}),(0,i.jsx)(s.span,{children:"::1"})]}),`
`,(0,i.jsxs)(s.span,{className:"line",children:[(0,i.jsx)(s.span,{children:"      - "}),(0,i.jsx)(s.span,{children:"10.0.0.0/8"})]}),`
`,(0,i.jsxs)(s.span,{className:"line",children:[(0,i.jsx)(s.span,{children:"      - "}),(0,i.jsx)(s.span,{children:"192.168.0.0/16"})]}),`
`,(0,i.jsxs)(s.span,{className:"line",children:[(0,i.jsx)(s.span,{children:"      - "}),(0,i.jsx)(s.span,{children:"172.16.0.0/12"})]}),`
`,(0,i.jsxs)(s.span,{className:"line",children:[(0,i.jsx)(s.span,{children:"      - "}),(0,i.jsx)(s.span,{children:"100.64.0.0/10"})]})]})})}),`
`,(0,i.jsxs)(s.h2,{id:"误报场景说明",children:[(0,i.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#误报场景说明",children:"#"}),"误报场景说明"]}),`
`,(0,i.jsx)(s.p,{children:"以下场景可能导致误报，管理员应结合实际情况判断："}),`
`,(0,i.jsxs)(s.table,{children:[(0,i.jsx)(s.thead,{children:(0,i.jsxs)(s.tr,{children:[(0,i.jsx)(s.th,{children:"场景"}),(0,i.jsx)(s.th,{children:"可能误报的类型"})]})}),(0,i.jsxs)(s.tbody,{children:[(0,i.jsxs)(s.tr,{children:[(0,i.jsx)(s.td,{children:"大学/公司内网（NAT）"}),(0,i.jsxs)(s.td,{children:[(0,i.jsx)(s.code,{children:"same_web_ip"}),"、",(0,i.jsx)(s.code,{children:"same_victim_ip"})]})]}),(0,i.jsxs)(s.tr,{children:[(0,i.jsx)(s.td,{children:"商业 VPN 服务"}),(0,i.jsx)(s.td,{children:(0,i.jsx)(s.code,{children:"same_web_ip"})})]}),(0,i.jsxs)(s.tr,{children:[(0,i.jsx)(s.td,{children:"比赛现场同一 WiFi"}),(0,i.jsx)(s.td,{children:(0,i.jsx)(s.code,{children:"same_web_ip"})})]})]})]}),`
`,(0,i.jsx)(h.P,{type:"tip",title:"Tip",children:(0,i.jsxs)(s.p,{children:[`
建议将竞赛现场的出口 IP 加入排除列表；Helm 初始配置对应 `,(0,i.jsx)(s.code,{children:"cbctf.cheat.ip.exclude"}),"，已有数据库不会因升级 values 自动覆盖。"]})})]})}function c(){let e=arguments.length>0&&void 0!==arguments[0]?arguments[0]:{},{wrapper:s}={...r.R(),...e.components};return s?(0,i.jsx)(s,{...e,children:(0,i.jsx)(n,{...e})}):n(e)}c.__RSPRESS_PAGE_META={},c.__RSPRESS_PAGE_META["admin%2Fcheat.md"]={toc:[{id:"检测机制",text:"检测机制",depth:2},{id:"1-same_web_ip--多队伍共用-web-ip",text:"1. `same_web_ip` — 多队伍共用 Web IP",depth:3},{id:"2-same_victim_ip--多队伍共用靶机访问-ip",text:"2. `same_victim_ip` — 多队伍共用靶机访问 IP",depth:3},{id:"3-wrong_flag--跨队-flag-提交",text:"3. `wrong_flag` — 跨队 flag 提交",depth:3},{id:"证据链",text:"证据链",depth:2},{id:"记录详情",text:"记录详情",depth:2},{id:"作弊状态",text:"作弊状态",depth:2},{id:"管理员处理流程",text:"管理员处理流程",depth:2},{id:"重新运行检测",text:"重新运行检测",depth:2},{id:"批量删除",text:"批量删除",depth:2},{id:"排除-ip",text:"排除 IP",depth:2},{id:"误报场景说明",text:"误报场景说明",depth:2}],title:"作弊检测",headingTitle:"作弊检测",frontmatter:{title:"作弊检测",description:"查看和处理 CBCTF IP、跨队 Flag 和异常提交记录。"}},d.d(s,{},{default:c})}}]);