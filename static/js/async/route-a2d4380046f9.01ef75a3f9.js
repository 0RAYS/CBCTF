"use strict";(self.rspackChunkcbctf_docs=self.rspackChunkcbctf_docs||[]).push([[5],{JE(e,d,r){r.N(d);var h=r.r("A"),i=r.r("R");function s(e){let d={a:"a",code:"code",h1:"h1",h2:"h2",li:"li",p:"p",table:"table",tbody:"tbody",td:"td",th:"th",thead:"thead",tr:"tr",ul:"ul",...i.R(),...e.components};return(0,h.jsxs)(h.Fragment,{children:[(0,h.jsxs)(d.h1,{id:"选手操作流程",children:[(0,h.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#选手操作流程",children:"#"}),"选手操作流程"]}),`
`,(0,h.jsxs)(d.h2,{id:"注册与登录",children:[(0,h.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#注册与登录",children:"#"}),"注册与登录"]}),`
`,(0,h.jsxs)(d.p,{children:["在 ",(0,h.jsx)(d.code,{children:"/platform/#/login"})," 使用用户名、密码和图形验证码登录。开放注册时可以切换注册表单；已启用的 OAuth/CAS 提供商显示在登录页。"]}),`
`,(0,h.jsx)(d.p,{children:"本地注册后检查邮箱验证邮件，也可以在个人设置重新发送。邮箱验证后仍无法查看题目或加入队伍时，请联系管理员检查账号权限。"}),`
`,(0,h.jsxs)(d.h2,{id:"创建或加入队伍",children:[(0,h.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#创建或加入队伍",children:"#"}),"创建或加入队伍"]}),`
`,(0,h.jsx)(d.p,{children:"从比赛列表打开比赛详情："}),`
`,(0,h.jsxs)(d.ul,{children:[`
`,(0,h.jsx)(d.li,{children:"创建队伍：填写队伍名称、简介；比赛设置了报名验证码时需填写比赛验证码。"}),`
`,(0,h.jsx)(d.li,{children:"加入队伍：使用队伍名称和该队的邀请码。它与比赛验证码、登录图形验证码是三种不同的信息。"}),`
`,(0,h.jsx)(d.li,{children:"每位用户在同一场比赛只能加入一支队伍，人数不得超过比赛上限。"}),`
`,(0,h.jsx)(d.li,{children:"比赛结束前可创建或加入队伍。需要调整成员时，请在开赛前操作：队长可移除成员或解散队伍，普通成员需要退队时可联系管理员。"}),`
`]}),`
`,(0,h.jsx)(d.p,{children:"队伍页提供成员、队伍信息和邀请码；队长可以编辑信息、重置邀请码及转移队长。"}),`
`,(0,h.jsxs)(d.h2,{id:"题目与-flag",children:[(0,h.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#题目与-flag",children:"#"}),"题目与 Flag"]}),`
`,(0,h.jsx)(d.p,{children:"比赛开始后，已加入队伍且未被封禁的用户可以进入题目页，按分类筛选、查看提示、初始化题目或提交 Flag。"}),`
`,(0,h.jsxs)(d.table,{children:[(0,h.jsx)(d.thead,{children:(0,h.jsxs)(d.tr,{children:[(0,h.jsx)(d.th,{children:"题型"}),(0,h.jsx)(d.th,{children:"操作"})]})}),(0,h.jsxs)(d.tbody,{children:[(0,h.jsxs)(d.tr,{children:[(0,h.jsx)(d.td,{children:"静态题"}),(0,h.jsx)(d.td,{children:"下载共享附件，在有初始化提示时先初始化，再提交答案"})]}),(0,h.jsxs)(d.tr,{children:[(0,h.jsx)(d.td,{children:"动态附件题"}),(0,h.jsx)(d.td,{children:"初始化后等待生成任务完成，再下载该队专属附件"})]}),(0,h.jsxs)(d.tr,{children:[(0,h.jsx)(d.td,{children:"容器题"}),(0,h.jsx)(d.td,{children:"初始化后启动实例，等待 Running，再复制页面提供的访问地址"})]})]})]}),`
`,(0,h.jsx)(d.p,{children:"同队共享团队 Flag 和实例。多 Flag 题目需要逐个提交，已解部分与全部完成是不同状态；注意提交次数上限与比赛前缀。"}),`
`,(0,h.jsx)(d.p,{children:"「重置」不是刷新页面：它重新生成团队 Flag、清理该题提交记录，并触发附件重建或停止旧靶机。只在比赛进行中且满足题目未完成等条件时可用。"}),`
`,(0,h.jsxs)(d.h2,{id:"靶机控制",children:[(0,h.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#靶机控制",children:"#"}),"靶机控制"]}),`
`,(0,h.jsx)(d.p,{children:"启动后会先排队并准备环境，显示「运行中」后即可使用访问地址。停止后需要等待资源释放完成。"}),`
`,(0,h.jsx)(d.p,{children:"页面提供启动、停止、延长操作和剩余时间。延长只在比赛进行中可用；每队可同时运行的实例数由比赛设置决定。虚拟机题目请按题目说明中的入口访问。"}),`
`,(0,h.jsx)(d.p,{children:"比赛结束后不能继续初始化、重置或提交 Flag。已有附件仍可按权限下载；已初始化的容器题能否继续启动，取决于实例限额和管理员是否保留相关资源。"}),`
`,(0,h.jsxs)(d.h2,{id:"排行榜公告与题解",children:[(0,h.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#排行榜公告与题解",children:"#"}),"排行榜、公告与题解"]}),`
`,(0,h.jsx)(d.p,{children:"比赛导航可进入排行榜、公告和题解页面。分数受动态计分及周期刷新影响，提交成功后其他队伍总分可能稍后更新。"}),`
`,(0,h.jsx)(d.p,{children:"排行榜页面的「显示隐藏队伍」开关控制被管理员隐藏的队伍是否参与排名。关闭时隐藏队伍连同分数和名次一并移除，可见队伍的名次按当前榜单连续编号；打开后隐藏队伍回到榜单中并按真实名次显示。该选择保存在浏览器本地，排名榜、计分表和上分曲线共用同一设置。"}),`
`,(0,h.jsx)(d.p,{children:"顶部导航的「排行榜」是登录用户的全局总分榜，展示所有用户的累计得分与解题数，隐藏用户同样受「显示隐藏用户」开关控制。"}),`
`,(0,h.jsxs)(d.p,{children:["题解允许 ",(0,h.jsx)(d.code,{children:".pdf"}),"、",(0,h.jsx)(d.code,{children:".doc"}),"、",(0,h.jsx)(d.code,{children:".docx"}),"，上传大小由平台控制。比赛开始后即可上传，上传记录归队伍保存。管理员可以下载单队题解或导出整场 ZIP；请按赛事规则确认截止时间，页面时间线不会自动限制提交。"]})]})}function l(){let e=arguments.length>0&&void 0!==arguments[0]?arguments[0]:{},{wrapper:d}={...i.R(),...e.components};return d?(0,h.jsx)(d,{...e,children:(0,h.jsx)(s,{...e})}):s(e)}l.__RSPRESS_PAGE_META={},l.__RSPRESS_PAGE_META["guide%2Ffeatures%2Fplaying.md"]={toc:[{id:"注册与登录",text:"注册与登录",depth:2},{id:"创建或加入队伍",text:"创建或加入队伍",depth:2},{id:"题目与-flag",text:"题目与 Flag",depth:2},{id:"靶机控制",text:"靶机控制",depth:2},{id:"排行榜公告与题解",text:"排行榜、公告与题解",depth:2}],title:"选手操作流程",headingTitle:"选手操作流程",frontmatter:{title:"选手操作流程",description:"从注册、验证邮箱和加入队伍开始，使用题目附件、靶机、Flag 提交、排行榜与题解上传。"}},r.d(d,{},{default:l})}}]);