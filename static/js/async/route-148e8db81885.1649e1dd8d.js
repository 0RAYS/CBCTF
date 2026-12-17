"use strict";(self.rspackChunkcbctf_docs=self.rspackChunkcbctf_docs||[]).push([["h"],{Dm(s,e,n){n.N(e);var c=n.r("A"),r=n.r("R");function l(s){let e={a:"a",code:"code",h1:"h1",h2:"h2",li:"li",ol:"ol",p:"p",pre:"pre",span:"span",ul:"ul",...r.R(),...s.components};return(0,c.jsxs)(c.Fragment,{children:[(0,c.jsxs)(e.h1,{id:"升级与版本",children:[(0,c.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#升级与版本",children:"#"}),"升级与版本"]}),`
`,(0,c.jsxs)(e.p,{children:["CBCTF 通过 Helm 仓库 ",(0,c.jsx)(e.code,{children:"https://cbctf.0rays.club"})," 发布 Chart，通过 ",(0,c.jsx)(e.code,{children:"ghcr.io/0rays/cbctf"})," 发布平台镜像。每个版本对应一份不可变镜像和一份固定版本的 Chart，升级时只需指定 Chart 版本。"]}),`
`,(0,c.jsxs)(e.h2,{id:"升级前准备",children:[(0,c.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#升级前准备",children:"#"}),"升级前准备"]}),`
`,(0,c.jsxs)(e.ol,{children:[`
`,(0,c.jsxs)(e.li,{children:[`
`,(0,c.jsx)(e.p,{children:"阅读目标版本的 GitHub Release 说明。破坏性变更会单独列出，涉及配置项、数据库列、设置键或接口字段的改名与移除。"}),`
`]}),`
`,(0,c.jsxs)(e.li,{children:[`
`,(0,c.jsxs)(e.p,{children:["备份数据库。升级会执行数据迁移，且平台不支持降级或数据回滚。使用外部 PostgreSQL 时用 ",(0,c.jsx)(e.code,{children:"pg_dump"})," 导出；使用 Chart 内置 PostgreSQL 时先备份数据卷或使用独立的客户端 Pod 导出，避免在数据库容器内执行导出导致内存不足。"]}),`
`]}),`
`,(0,c.jsxs)(e.li,{children:[`
`,(0,c.jsx)(e.p,{children:"备份平台使用的共享 PVC 中需要保留的文件，例如题目附件、Writeup 和抓包文件。"}),`
`]}),`
`,(0,c.jsxs)(e.li,{children:[`
`,(0,c.jsx)(e.p,{children:"记录当前版本和 Helm 修订号，便于核对："}),`
`,(0,c.jsx)(c.Fragment,{children:(0,c.jsx)(e.pre,{className:"shiki css-variables",tabIndex:"0",lang:"bash",children:(0,c.jsx)(e.code,{children:(0,c.jsxs)(e.span,{className:"line",children:[(0,c.jsx)(e.span,{children:"helm"}),(0,c.jsx)(e.span,{children:" history"}),(0,c.jsx)(e.span,{children:" cbctf"}),(0,c.jsx)(e.span,{children:" -n"}),(0,c.jsx)(e.span,{children:" cbctf"})]})})})}),`
`]}),`
`]}),`
`,(0,c.jsxs)(e.h2,{id:"升级平台",children:[(0,c.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#升级平台",children:"#"}),"升级平台"]}),`
`,(0,c.jsx)(e.p,{children:"更新仓库并升级到指定版本："}),`
`,(0,c.jsx)(c.Fragment,{children:(0,c.jsx)(e.pre,{className:"shiki css-variables",tabIndex:"0",lang:"bash",children:(0,c.jsxs)(e.code,{children:[(0,c.jsxs)(e.span,{className:"line",children:[(0,c.jsx)(e.span,{children:"helm"}),(0,c.jsx)(e.span,{children:" repo"}),(0,c.jsx)(e.span,{children:" update"})]}),`
`,(0,c.jsxs)(e.span,{className:"line",children:[(0,c.jsx)(e.span,{children:"helm"}),(0,c.jsx)(e.span,{children:" upgrade"}),(0,c.jsx)(e.span,{children:" cbctf"}),(0,c.jsx)(e.span,{children:" cbctf/cbctf"}),(0,c.jsx)(e.span,{children:" -n"}),(0,c.jsx)(e.span,{children:" cbctf"}),(0,c.jsx)(e.span,{children:" -f"}),(0,c.jsx)(e.span,{children:" values.yaml"}),(0,c.jsx)(e.span,{children:" --version"}),(0,c.jsx)(e.span,{children:" 0.7.0"}),(0,c.jsx)(e.span,{children:" --wait"}),(0,c.jsx)(e.span,{children:" --timeout"}),(0,c.jsx)(e.span,{children:" 10m"})]})]})})}),`
`,(0,c.jsxs)(e.p,{children:["不指定 ",(0,c.jsx)(e.code,{children:"--version"})," 时会安装仓库中的最新版本。生产环境建议固定版本，便于确认升级内容与回滚。"]}),`
`,(0,c.jsx)(e.p,{children:"升级完成后检查："}),`
`,(0,c.jsx)(c.Fragment,{children:(0,c.jsx)(e.pre,{className:"shiki css-variables",tabIndex:"0",lang:"bash",children:(0,c.jsxs)(e.code,{children:[(0,c.jsxs)(e.span,{className:"line",children:[(0,c.jsx)(e.span,{children:"kubectl"}),(0,c.jsx)(e.span,{children:" get"}),(0,c.jsx)(e.span,{children:" pods"}),(0,c.jsx)(e.span,{children:" -n"}),(0,c.jsx)(e.span,{children:" cbctf"})]}),`
`,(0,c.jsxs)(e.span,{className:"line",children:[(0,c.jsx)(e.span,{children:"kubectl"}),(0,c.jsx)(e.span,{children:" logs"}),(0,c.jsx)(e.span,{children:" -n"}),(0,c.jsx)(e.span,{children:" cbctf"}),(0,c.jsx)(e.span,{children:" deployment/cbctf"})]})]})})}),`
`,(0,c.jsx)(e.p,{children:"在管理后台「系统管理」页面确认版本号，并检查仪表盘、题目、靶机和任务队列是否正常。"}),`
`,(0,c.jsxs)(e.h2,{id:"数据迁移",children:[(0,c.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#数据迁移",children:"#"}),"数据迁移"]}),`
`,(0,c.jsx)(e.p,{children:"平台启动时自动执行当前版本需要的数据迁移。升级完成后，数据库结构与设置项与同版本的全新部署一致。"}),`
`,(0,c.jsxs)(e.ul,{children:[`
`,(0,c.jsx)(e.li,{children:"迁移失败时平台不会启动，日志中会记录失败原因。修复问题后重新启动即可，已完成的迁移不会重复执行。"}),`
`,(0,c.jsx)(e.li,{children:"平台只支持向前升级。回滚 Chart 只切换镜像与模板，数据库仍保持升级后的结构。"}),`
`]}),`
`,(0,c.jsxs)(e.h2,{id:"回滚",children:[(0,c.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#回滚",children:"#"}),"回滚"]}),`
`,(0,c.jsx)(e.p,{children:"如果新版本运行异常，可以回到上一个 Helm 修订："}),`
`,(0,c.jsx)(c.Fragment,{children:(0,c.jsx)(e.pre,{className:"shiki css-variables",tabIndex:"0",lang:"bash",children:(0,c.jsxs)(e.code,{children:[(0,c.jsxs)(e.span,{className:"line",children:[(0,c.jsx)(e.span,{children:"helm"}),(0,c.jsx)(e.span,{children:" history"}),(0,c.jsx)(e.span,{children:" cbctf"}),(0,c.jsx)(e.span,{children:" -n"}),(0,c.jsx)(e.span,{children:" cbctf"})]}),`
`,(0,c.jsxs)(e.span,{className:"line",children:[(0,c.jsx)(e.span,{children:"helm"}),(0,c.jsx)(e.span,{children:" rollback"}),(0,c.jsx)(e.span,{children:" cbctf"}),(0,c.jsx)(e.span,{children:" <"}),(0,c.jsx)(e.span,{children:"修订"}),(0,c.jsx)(e.span,{children:"号"}),(0,c.jsx)(e.span,{children:">"}),(0,c.jsx)(e.span,{children:" -n"}),(0,c.jsx)(e.span,{children:" cbctf"}),(0,c.jsx)(e.span,{children:" --wait"}),(0,c.jsx)(e.span,{children:" --timeout"}),(0,c.jsx)(e.span,{children:" 10m"})]})]})})}),`
`,(0,c.jsx)(e.p,{children:"回滚适用于镜像和配置层面的恢复。如果新版本已经执行了数据库迁移，回滚后的旧版本可能无法使用新的数据库结构，此时应从升级前的备份恢复数据库，或升级到修复版本。"})]})}function i(){let s=arguments.length>0&&void 0!==arguments[0]?arguments[0]:{},{wrapper:e}={...r.R(),...s.components};return e?(0,c.jsx)(e,{...s,children:(0,c.jsx)(l,{...s})}):l(s)}i.__RSPRESS_PAGE_META={},i.__RSPRESS_PAGE_META["deploy%2Frelease.md"]={toc:[{id:"升级前准备",text:"升级前准备",depth:2},{id:"升级平台",text:"升级平台",depth:2},{id:"数据迁移",text:"数据迁移",depth:2},{id:"回滚",text:"回滚",depth:2}],title:"升级与版本",headingTitle:"升级与版本",frontmatter:{title:"升级与版本",description:"选择 CBCTF 版本，执行升级、验证与回滚，并了解数据迁移和备份注意事项。"}},n.d(e,{},{default:i})}}]);