"use strict";(self.rspackChunkcbctf_docs=self.rspackChunkcbctf_docs||[]).push([["m3"],{Zq(e,d,i){i.N(d);var r=i.r("A"),l=i.r("R");function s(e){let d={a:"a",code:"code",h1:"h1",h2:"h2",li:"li",ol:"ol",p:"p",strong:"strong",table:"table",tbody:"tbody",td:"td",th:"th",thead:"thead",tr:"tr",ul:"ul",...l.R(),...e.components};return(0,r.jsxs)(r.Fragment,{children:[(0,r.jsxs)(d.h1,{id:"比赛管理",children:[(0,r.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#比赛管理",children:"#"}),"比赛管理"]}),`
`,(0,r.jsxs)(d.p,{children:["入口：「管理后台 → 比赛管理」，对应 ",(0,r.jsx)(d.code,{children:"/platform/#/admin/contests"}),"。点击比赛进入该比赛的管理空间。"]}),`
`,(0,r.jsxs)(d.h2,{id:"创建与发布",children:[(0,r.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#创建与发布",children:"#"}),"创建与发布"]}),`
`,(0,r.jsxs)(d.ol,{children:[`
`,(0,r.jsx)(d.li,{children:"创建比赛，填写名称、介绍、开始时间和结束时间。"}),`
`,(0,r.jsx)(d.li,{children:"设置 Flag 前缀、队伍人数、每队靶机上限、三血奖励及是否隐藏。"}),`
`,(0,r.jsxs)(d.li,{children:["如需限制报名，在「比赛验证码」填写字符串。它用于",(0,r.jsx)(d.strong,{children:"创建队伍"}),"；加入已有队伍使用队伍自己的邀请码。"]}),`
`,(0,r.jsx)(d.li,{children:"配置规则列表、奖项和展示时间线。时间线中的“题解截止”等文字仅用于展示，不会自动创建截止规则或定时动作。"}),`
`,(0,r.jsx)(d.li,{children:"在「题目」页新建题目，或从题库中复制已有题目，配置分数并取消题目隐藏。"}),`
`,(0,r.jsx)(d.li,{children:"取消比赛隐藏，使用普通选手账号检查报名、题目可见性与提交。"}),`
`]}),`
`,(0,r.jsx)(d.p,{children:"比赛按时间自动进入未开始、进行中、已结束状态。公开比赛与公开题目是两个独立操作；新创建的题目默认隐藏。隐藏比赛不等于“持链接即可访问的邀请赛”。"}),`
`,(0,r.jsx)(d.p,{children:"比赛封面上传会立即保存，编辑页取消操作不会撤销已经上传的封面。其他基础信息需要保存。"}),`
`,(0,r.jsxs)(d.h2,{id:"比赛控制",children:[(0,r.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#比赛控制",children:"#"}),"比赛控制"]}),`
`,(0,r.jsx)(d.p,{children:"比赛管理首页的「比赛控制」面板提供运行中的干预手段："}),`
`,(0,r.jsxs)(d.ul,{children:[`
`,(0,r.jsx)(d.li,{children:"「暂停比赛」冻结比赛计时并禁止选手访问题目，暂停的时间在恢复时补回比赛时长。暂停期间选手仍可查看排行榜、公告等只读内容。"}),`
`,(0,r.jsx)(d.li,{children:"「排行榜黑灯」开启后，选手看不到排行榜入口与榜单内容，也看不到自己的名次，比赛的最高分同样不再下发。后台排行榜不受影响，关闭开关即刻恢复。"}),`
`]}),`
`,(0,r.jsxs)(d.h2,{id:"比赛题目与计分",children:[(0,r.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#比赛题目与计分",children:"#"}),"比赛题目与计分"]}),`
`,(0,r.jsx)(d.p,{children:"比赛题目可以直接在本比赛新建，也可以从题库中复制。复制时在选择器里跨页勾选题目并按比赛过滤，确认后批量复制到本比赛。复制结果以提示消息汇总成功与失败数量，部分失败时重试剩余题目。"}),`
`,(0,r.jsxs)(d.ul,{children:[`
`,(0,r.jsxs)(d.li,{children:["可编辑名称、描述、标签、提示、隐藏状态和提交次数（",(0,r.jsx)(d.code,{children:"0"})," 为不限制）。归属比赛创建后不可更改。"]}),`
`,(0,r.jsx)(d.li,{children:"每个 Flag 分别设置内容、计分方式、初始分值、最低分值和衰减参数。"}),`
`,(0,r.jsx)(d.li,{children:"单独保存的 Flag 会立即生效，关闭或取消题目编辑不会撤销。「保存更改」可一并保存尚未保存的 Flag 和题目信息。"}),`
`,(0,r.jsxs)(d.li,{children:["复制来的题目计分初值为静态分 ",(0,r.jsx)(d.code,{children:"1000"}),"、最低分 ",(0,r.jsx)(d.code,{children:"100"}),"、衰减参数 ",(0,r.jsx)(d.code,{children:"100"}),"，应按比赛规则主动设置。"]}),`
`,(0,r.jsx)(d.li,{children:"复制得到的是独立题目，与源题目没有任何关联：修改源题目不影响复制品，同一题目可以在同一比赛多次复制。"}),`
`,(0,r.jsx)(d.li,{children:"修改 Flag 模板会保留已解出队伍的解题记录与得分，未解出的队伍自动获得新答案。"}),`
`,(0,r.jsx)(d.li,{children:"「重置本题解题记录」会清空本题所有队伍的解题记录与对应提交，并重算分数与排名，执行前需二次确认。"}),`
`]}),`
`,(0,r.jsxs)(d.p,{children:["详见",(0,r.jsx)(d.a,{href:"/admin/challenges.html",children:"题目管理"}),"和",(0,r.jsx)(d.a,{href:"/guide/features/scoring.html",children:"计分系统"}),"。"]}),`
`,(0,r.jsxs)(d.h2,{id:"队伍与公告",children:[(0,r.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#队伍与公告",children:"#"}),"队伍与公告"]}),`
`,(0,r.jsx)(d.p,{children:"「队伍」页支持搜索、查看成员、提交记录、团队 Flag、题解和靶机历史；编辑队伍可修改名称、描述、队长、邀请码、隐藏及封禁状态。队长必须是队内成员。"}),`
`,(0,r.jsx)(d.p,{children:"隐藏影响展示，封禁影响参赛操作；隐藏队伍默认不参与排行榜排名，其分数与名次都不出现在选手的榜单上，选手可在排行榜页面自行打开「显示隐藏队伍」开关查看。确认作弊记录不会自动替代队伍封禁，需另行操作。「公告」页可创建、修改和删除公告，选手在比赛公告页查看。"}),`
`,(0,r.jsx)(d.p,{children:"「调整分数」可为单个队伍做人工分数变动：变动分数为带符号的数值，正数加分、负数减分，变动原因必须填写。队伍显示分数等于解题分数加上全部人工变动分数之和，排行榜、名次与队伍分数随之更新。变动记录保留分数与原因，可在同一弹窗内查看历史变动；调整次数不受限制，负数变动可用于抵消先前的加分。"}),`
`,(0,r.jsxs)(d.h2,{id:"镜像生成器与靶机预热",children:[(0,r.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#镜像生成器与靶机预热",children:"#"}),"镜像、生成器与靶机预热"]}),`
`,(0,r.jsx)(d.p,{children:"这三种操作的作用不同："}),`
`,(0,r.jsxs)(d.table,{children:[(0,r.jsx)(d.thead,{children:(0,r.jsxs)(d.tr,{children:[(0,r.jsx)(d.th,{children:"页面"}),(0,r.jsx)(d.th,{children:"实际行为"})]})}),(0,r.jsxs)(d.tbody,{children:[(0,r.jsxs)(d.tr,{children:[(0,r.jsx)(d.td,{children:"镜像"}),(0,r.jsx)(d.td,{children:"选择镜像与拉取策略，向可调度节点提交预拉取 Job"})]}),(0,r.jsxs)(d.tr,{children:[(0,r.jsx)(d.td,{children:"生成器"}),(0,r.jsx)(d.td,{children:"为所选动态附件题启动比赛专用生成器；平台也会按池容量自动预建"})]}),(0,r.jsxs)(d.tr,{children:[(0,r.jsx)(d.td,{children:"靶机"}),(0,r.jsx)(d.td,{children:"选择容器题、队伍比例（1–100%）和持续秒数，为随机选择的已有队伍初始化 Flag 并提交启动任务"})]})]})]}),`
`,(0,r.jsx)(d.p,{children:"批量启动按所选题目和队伍比例随机抽取已有队伍，已解题或已有实例的项目可能跳过。提交后查看运行状态，等待实例就绪再访问。部分失败时提示消息给出失败数量，具体原因可在任务日志查看；再次启动会重新随机选择队伍。"}),`
`,(0,r.jsxs)(d.p,{children:["停止时勾选需要关闭的运行中实例，再确认操作。部分停止失败时，列表会保留剩余选择供核对和重试。更多状态说明见",(0,r.jsx)(d.a,{href:"/deploy/workloads.html",children:"工作负载调度"}),"。"]}),`
`,(0,r.jsxs)(d.h2,{id:"排行榜与赛后题解",children:[(0,r.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#排行榜与赛后题解",children:"#"}),"排行榜与赛后题解"]}),`
`,(0,r.jsxs)(d.ul,{children:[`
`,(0,r.jsx)(d.li,{children:"在排行榜查看队伍总分、各题解解出情况，并切换时间线查看分数变化。"}),`
`,(0,r.jsx)(d.li,{children:"排行榜导出为后台功能，在后台排行榜页导出 xlsx；普通选手页面不提供导出。"}),`
`,(0,r.jsx)(d.li,{children:"在队伍详情查看、下载单队题解，或使用比赛题解导出功能下载整场 ZIP。"}),`
`,(0,r.jsx)(d.li,{children:"选手上传格式为 PDF、DOC、DOCX；比赛开始后即允许上传。展示时间线中的截止时间不自动禁止上传。"}),`
`,(0,r.jsx)(d.li,{children:"启用抓包时，在靶机流量详情查看连接与下载抓包产物；未启用抓包的实例没有这些文件。"}),`
`]}),`
`,(0,r.jsxs)(d.h2,{id:"主要权限",children:[(0,r.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#主要权限",children:"#"}),"主要权限"]}),`
`,(0,r.jsxs)(d.p,{children:["比赛管理使用 ",(0,r.jsx)(d.code,{children:"admin:contest:*"}),"；题目使用 ",(0,r.jsx)(d.code,{children:"admin:challenge:*"}),"，题目 Flag 使用 ",(0,r.jsx)(d.code,{children:"admin:challenge:flag:*"}),"。比赛范围的镜像、靶机、生成器分别使用 ",(0,r.jsx)(d.code,{children:"admin:contest_image:pull"}),"、",(0,r.jsx)(d.code,{children:"admin:contest_victim:control"}),"、",(0,r.jsx)(d.code,{children:"admin:contest_generator:control"}),"，与全局权限不同。节点镜像检测使用 ",(0,r.jsx)(d.code,{children:"admin:image:detect"}),"，比赛范围的镜像检测使用 ",(0,r.jsx)(d.code,{children:"admin:contest_image:detect"}),"；检测与预热日志分别使用 ",(0,r.jsx)(d.code,{children:"admin:image:log"})," 和 ",(0,r.jsx)(d.code,{children:"admin:contest_image:log"}),"。"]}),`
`,(0,r.jsxs)(d.p,{children:["题解列表/下载使用 ",(0,r.jsx)(d.code,{children:"admin:team_writeup:list/read"}),"，整场导出使用 ",(0,r.jsx)(d.code,{children:"admin:contest_writeup:export"}),"。完整权限名称可在后台「权限」页查看。"]})]})}function n(){let e=arguments.length>0&&void 0!==arguments[0]?arguments[0]:{},{wrapper:d}={...l.R(),...e.components};return d?(0,r.jsx)(d,{...e,children:(0,r.jsx)(s,{...e})}):s(e)}n.__RSPRESS_PAGE_META={},n.__RSPRESS_PAGE_META["admin%2Fcontests.md"]={toc:[{id:"创建与发布",text:"创建与发布",depth:2},{id:"比赛控制",text:"比赛控制",depth:2},{id:"比赛题目与计分",text:"比赛题目与计分",depth:2},{id:"队伍与公告",text:"队伍与公告",depth:2},{id:"镜像生成器与靶机预热",text:"镜像、生成器与靶机预热",depth:2},{id:"排行榜与赛后题解",text:"排行榜与赛后题解",depth:2},{id:"主要权限",text:"主要权限",depth:2}],title:"比赛管理",headingTitle:"比赛管理",frontmatter:{title:"比赛管理",description:"按实际管理界面创建和发布比赛，维护比赛题目、计分、队伍、公告、预热和题解。"}},i.d(d,{},{default:n})}}]);