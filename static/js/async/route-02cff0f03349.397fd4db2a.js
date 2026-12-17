"use strict";(self.rspackChunkcbctf_docs=self.rspackChunkcbctf_docs||[]).push([["0m"],{Gg(e,d,r){r.N(d);var s=r.r("A"),i=r.r("R");function h(e){let d={a:"a",code:"code",h1:"h1",h2:"h2",li:"li",ol:"ol",p:"p",table:"table",tbody:"tbody",td:"td",th:"th",thead:"thead",tr:"tr",ul:"ul",...i.R(),...e.components};return(0,s.jsxs)(s.Fragment,{children:[(0,s.jsxs)(d.h1,{id:"用户与分组",children:[(0,s.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#用户与分组",children:"#"}),"用户与分组"]}),`
`,(0,s.jsx)(d.p,{children:"在「管理后台 → RBAC」切换用户、分组、角色和权限标签页，维护账号与授权。"}),`
`,(0,s.jsxs)(d.h2,{id:"创建与授权",children:[(0,s.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#创建与授权",children:"#"}),"创建与授权"]}),`
`,(0,s.jsxs)(d.ol,{children:[`
`,(0,s.jsx)(d.li,{children:"在用户标签页创建账号，填写用户名、邮箱、密码、简介，以及已验证、隐藏、封禁状态。"}),`
`,(0,s.jsx)(d.li,{children:"在分组标签页创建或选择分组，指定其角色。"}),`
`,(0,s.jsx)(d.li,{children:"打开分组成员管理，从可用用户中选择并添加成员；移除成员会撤销该分组带来的权限。"}),`
`]}),`
`,(0,s.jsxs)(d.p,{children:["管理员创建用户不受 ",(0,s.jsx)(d.code,{children:"registration.enabled"})," 限制，也不会自动使用公开注册默认分组。创建后应显式加入合适分组。一个用户可属于多个分组，获得各组角色权限的并集。"]}),`
`,(0,s.jsxs)(d.h2,{id:"注册与默认分组",children:[(0,s.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#注册与默认分组",children:"#"}),"注册与默认分组"]}),`
`,(0,s.jsx)(d.p,{children:"在「系统管理 → 注册配置」设置："}),`
`,(0,s.jsxs)(d.ul,{children:[`
`,(0,s.jsxs)(d.li,{children:[(0,s.jsx)(d.code,{children:"registration.enabled"}),"：控制本地自助注册入口。"]}),`
`,(0,s.jsxs)(d.li,{children:[(0,s.jsx)(d.code,{children:"registration.default_group"}),"：本地注册用户自动加入的分组 ID。",(0,s.jsx)(d.code,{children:"0"})," 表示不加入任何分组，不是默认授予 ",(0,s.jsx)(d.code,{children:"user"})," 角色。"]}),`
`]}),`
`,(0,s.jsxs)(d.p,{children:["先从 RBAC 页面查看 ",(0,s.jsx)(d.code,{children:"user"})," 分组的 ID，再配置默认分组。OAuth/CAS 提供商有独立的默认分组设置，需要分别配置。"]}),`
`,(0,s.jsxs)(d.h2,{id:"用户状态",children:[(0,s.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#用户状态",children:"#"}),"用户状态"]}),`
`,(0,s.jsxs)(d.table,{children:[(0,s.jsx)(d.thead,{children:(0,s.jsxs)(d.tr,{children:[(0,s.jsx)(d.th,{children:"信息"}),(0,s.jsx)(d.th,{children:"含义"})]})}),(0,s.jsxs)(d.tbody,{children:[(0,s.jsxs)(d.tr,{children:[(0,s.jsx)(d.td,{children:"用户名"}),(0,s.jsx)(d.td,{children:"本地登录使用的账号"})]}),(0,s.jsxs)(d.tr,{children:[(0,s.jsx)(d.td,{children:"邮箱"}),(0,s.jsx)(d.td,{children:"接收验证、密码找回及通知邮件"})]}),(0,s.jsxs)(d.tr,{children:[(0,s.jsx)(d.td,{children:"已验证"}),(0,s.jsx)(d.td,{children:"邮箱验证状态，参赛前需完成验证"})]}),(0,s.jsxs)(d.tr,{children:[(0,s.jsx)(d.td,{children:"隐藏"}),(0,s.jsx)(d.td,{children:"隐藏展示，账号仍可按原有权限操作"})]}),(0,s.jsxs)(d.tr,{children:[(0,s.jsx)(d.td,{children:"封禁"}),(0,s.jsx)(d.td,{children:"限制账号使用"})]}),(0,s.jsxs)(d.tr,{children:[(0,s.jsx)(d.td,{children:"头像与简介"}),(0,s.jsx)(d.td,{children:"用户展示信息"})]})]})]}),`
`,(0,s.jsx)(d.p,{children:"修改邮箱会清除已验证状态；若管理员需重新确认新邮箱，可在邮箱保存后再设置已验证。"}),`
`,(0,s.jsxs)(d.h2,{id:"邮箱验证与密码",children:[(0,s.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#邮箱验证与密码",children:"#"}),"邮箱验证与密码"]}),`
`,(0,s.jsxs)(d.p,{children:["配置可用 ",(0,s.jsx)(d.a,{href:"/admin/smtp.html",children:"SMTP"})," 后，本地注册会发送验证邮件。用户打开邮件中的链接即可完成验证，也可在个人设置中重新发送；重新发送需要 ",(0,s.jsx)(d.code,{children:"self:activate"})," 权限。"]}),`
`,(0,s.jsx)(d.p,{children:"管理员可在编辑用户时设置新密码，无需原密码。普通用户在个人设置修改密码需验证原密码，也可在登录页使用“忘记密码”通过邮箱重置。修改 RBAC 后若导航未更新，可重新登录刷新权限列表。"}),`
`,(0,s.jsxs)(d.h2,{id:"ip-信息",children:[(0,s.jsx)(d.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#ip-信息",children:"#"}),"IP 信息"]}),`
`,(0,s.jsxs)(d.p,{children:["在「系统管理」上传 GeoLite2-City 数据库，或由 ",(0,s.jsx)(d.code,{children:"UpdateGeoCityDB"})," 定时任务自动下载更新后，可查询 IP 的地理位置、时区及坐标；页面同时显示数据库的最近更新时间。需要核查账号活动时，结合队伍提交、作弊详情和平台请求记录分析。"]})]})}function n(){let e=arguments.length>0&&void 0!==arguments[0]?arguments[0]:{},{wrapper:d}={...i.R(),...e.components};return d?(0,s.jsx)(d,{...e,children:(0,s.jsx)(h,{...e})}):h(e)}n.__RSPRESS_PAGE_META={},n.__RSPRESS_PAGE_META["admin%2Fusers.md"]={toc:[{id:"创建与授权",text:"创建与授权",depth:2},{id:"注册与默认分组",text:"注册与默认分组",depth:2},{id:"用户状态",text:"用户状态",depth:2},{id:"邮箱验证与密码",text:"邮箱验证与密码",depth:2},{id:"ip-信息",text:"IP 信息",depth:2}],title:"用户与分组",headingTitle:"用户与分组",frontmatter:{title:"用户与分组",description:"在 RBAC 页面创建和维护用户、配置分组授权、注册默认分组、邮箱验证和密码。"}},r.d(d,{},{default:n})}}]);