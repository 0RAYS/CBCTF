"use strict";(self.rspackChunkcbctf_docs=self.rspackChunkcbctf_docs||[]).push([[0],{h(e,d,r){r.N(d);var s=r.r("A"),h=r.r("R");function i(e){let d={a:"a",code:"code",h1:"h1",h2:"h2",li:"li",ol:"ol",p:"p",table:"table",tbody:"tbody",td:"td",th:"th",thead:"thead",tr:"tr",ul:"ul",...h.R(),...e.components};return(0,s.jsxs)(s.Fragment,{children:[(0,s.jsxs)(d.h1,{id:"邮件配置",children:[(0,s.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#邮件配置",children:"#"}),"邮件配置"]}),`
`,(0,s.jsx)(d.p,{children:"平台通过 SMTP 发送邮箱验证、密码重置和管理员测试邮件。入口为「管理后台 → SMTP」。"}),`
`,(0,s.jsxs)(d.h2,{id:"配置步骤",children:[(0,s.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#配置步骤",children:"#"}),"配置步骤"]}),`
`,(0,s.jsxs)(d.ol,{children:[`
`,(0,s.jsx)(d.li,{children:"创建 SMTP，填写邮箱、服务器地址、端口及密码或授权码。"}),`
`,(0,s.jsx)(d.li,{children:"如需参与自动发信，勾选「启用」。平台从启用且成功连接的账号池中随机选择发件账号。"}),`
`,(0,s.jsx)(d.li,{children:"保存后使用「测试」，填写收件邮箱，确认实际收信。"}),`
`,(0,s.jsx)(d.li,{children:"查看该配置或全局邮件历史，再用普通账号验证注册邮件与密码找回。"}),`
`]}),`
`,(0,s.jsx)(d.p,{children:"测试邮件使用指定 SMTP 直接发信，不经过随机账号池，也不要求该配置已启用。测试成功不等于其他启用账号都可用。"}),`
`,(0,s.jsxs)(d.h2,{id:"账号设置",children:[(0,s.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#账号设置",children:"#"}),"账号设置"]}),`
`,(0,s.jsxs)(d.table,{children:[(0,s.jsx)(d.thead,{children:(0,s.jsxs)(d.tr,{children:[(0,s.jsx)(d.th,{children:"设置"}),(0,s.jsx)(d.th,{children:"说明"})]})}),(0,s.jsxs)(d.tbody,{children:[(0,s.jsxs)(d.tr,{children:[(0,s.jsx)(d.td,{children:"邮箱"}),(0,s.jsxs)(d.td,{children:["发件邮箱，同时用作 SMTP 登录账号，例如 ",(0,s.jsx)(d.code,{children:"noreply@example.com"})]})]}),(0,s.jsxs)(d.tr,{children:[(0,s.jsx)(d.td,{children:"服务器"}),(0,s.jsxs)(d.td,{children:["SMTP 服务器主机名，例如 ",(0,s.jsx)(d.code,{children:"smtp.example.com"})]})]}),(0,s.jsxs)(d.tr,{children:[(0,s.jsx)(d.td,{children:"端口"}),(0,s.jsx)(d.td,{children:"通常为 465 或 587，按服务商要求填写"})]}),(0,s.jsxs)(d.tr,{children:[(0,s.jsx)(d.td,{children:"密码"}),(0,s.jsx)(d.td,{children:"邮箱密码或服务商提供的应用授权码；编辑时留空保留原密码"})]}),(0,s.jsxs)(d.tr,{children:[(0,s.jsx)(d.td,{children:"启用"}),(0,s.jsx)(d.td,{children:"允许此账号参与平台自动发信"})]})]})]}),`
`,(0,s.jsxs)(d.h2,{id:"验证与密码找回",children:[(0,s.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#验证与密码找回",children:"#"}),"验证与密码找回"]}),`
`,(0,s.jsxs)(d.ul,{children:[`
`,(0,s.jsxs)(d.li,{children:["本地注册自动提交验证邮件任务；个人设置可重新发送，需 ",(0,s.jsx)(d.code,{children:"self:activate"})," 权限。"]}),`
`,(0,s.jsx)(d.li,{children:"用户打开验证邮件中的链接即可完成邮箱验证。"}),`
`,(0,s.jsx)(d.li,{children:"登录页「忘记密码」会发送重置链接；成功重置密码后，邮箱也会标记为已验证。"}),`
`,(0,s.jsxs)(d.li,{children:[(0,s.jsx)(d.code,{children:"host"})," 必须是收件人可访问的地址。注册成功或任务入队不表示邮件已送达，需要检查任务和邮件历史。"]}),`
`]}),`
`,(0,s.jsxs)(d.h2,{id:"权限与排查",children:[(0,s.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#权限与排查",children:"#"}),"权限与排查"]}),`
`,(0,s.jsxs)(d.p,{children:["创建配置需要 ",(0,s.jsx)(d.code,{children:"admin:smtp:create"}),"，发送测试邮件需要 ",(0,s.jsx)(d.code,{children:"admin:smtp:test"}),"，查看配置列表需要 ",(0,s.jsx)(d.code,{children:"admin:smtp:list"}),"。可从配置行的操作菜单查看该账号的邮件历史，或查看全局邮件历史。"]}),`
`,(0,s.jsx)(d.p,{children:"若测试成功但验证邮件失败，检查 Valkey、邮件任务队列、SMTP 启用状态，以及其他启用账号是否连接成功。若账号池为空，可修复配置后重新保存启用状态或重启服务以重新连接。"})]})}function l(){let e=arguments.length>0&&void 0!==arguments[0]?arguments[0]:{},{wrapper:d}={...h.R(),...e.components};return d?(0,s.jsx)(d,{...e,children:(0,s.jsx)(i,{...e})}):i(e)}l.__RSPRESS_PAGE_META={},l.__RSPRESS_PAGE_META["admin%2Fsmtp.md"]={toc:[{id:"配置步骤",text:"配置步骤",depth:2},{id:"账号设置",text:"账号设置",depth:2},{id:"验证与密码找回",text:"验证与密码找回",depth:2},{id:"权限与排查",text:"权限与排查",depth:2}],title:"邮件配置",headingTitle:"邮件配置",frontmatter:{title:"邮件配置",description:"在管理后台配置 SMTP、测试发信，并排查邮箱验证、密码找回和发送历史。"}},r.d(d,{},{default:l})}}]);