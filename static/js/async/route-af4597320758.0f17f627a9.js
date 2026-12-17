"use strict";(self.rspackChunkcbctf_docs=self.rspackChunkcbctf_docs||[]).push([["v"],{Dy(e,s,n){n.N(s);var l=n.r("A"),i=n.r("R"),c=n.r("Sf");function d(e){let s={a:"a",code:"code",h1:"h1",h2:"h2",li:"li",ol:"ol",p:"p",pre:"pre",span:"span",ul:"ul",...i.R(),...e.components};return(0,l.jsxs)(l.Fragment,{children:[(0,l.jsxs)(s.h1,{id:"前后端分离",children:[(0,l.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#前后端分离",children:"#"}),"前后端分离"]}),`
`,(0,l.jsx)(s.p,{children:"CBCTF 默认通过同一个服务地址提供页面和 API。如果需要将页面托管到 CDN、静态站点或其他域名，可以采用前后端分离部署。"}),`
`,(0,l.jsxs)(s.h2,{id:"适用场景",children:[(0,l.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#适用场景",children:"#"}),"适用场景"]}),`
`,(0,l.jsxs)(s.ul,{children:[`
`,(0,l.jsx)(s.li,{children:"需要 CDN 加速前端资源"}),`
`,(0,l.jsx)(s.li,{children:"前端需部署到独立域名"}),`
`,(0,l.jsx)(s.li,{children:"希望前后端分别发布"}),`
`]}),`
`,(0,l.jsxs)(s.h2,{id:"前端构建",children:[(0,l.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#前端构建",children:"#"}),"前端构建"]}),`
`,(0,l.jsxs)(s.p,{children:["前端资源由官方仓库的 ",(0,l.jsx)(s.code,{children:"frontend/"})," 目录构建，产物为 ",(0,l.jsx)(s.code,{children:"frontend/dist/"}),"。构建前先在 ",(0,l.jsx)(s.code,{children:"frontend/src/api/config.js"})," 中设置 API 地址：",(0,l.jsx)(s.code,{children:"BASE_URL"})," 为空表示页面与 API 使用同一域名，独立部署时填写 API 服务的完整域名，例如 ",(0,l.jsx)(s.code,{children:"https://api.ctf.example.com"}),"，不附加路径。"]}),`
`,(0,l.jsx)(l.Fragment,{children:(0,l.jsx)(s.pre,{className:"shiki css-variables",tabIndex:"0",lang:"bash",children:(0,l.jsxs)(s.code,{children:[(0,l.jsxs)(s.span,{className:"line",children:[(0,l.jsx)(s.span,{children:"cd"}),(0,l.jsx)(s.span,{children:" frontend"})]}),`
`,(0,l.jsxs)(s.span,{className:"line",children:[(0,l.jsx)(s.span,{children:"pnpm"}),(0,l.jsx)(s.span,{children:" install"})]}),`
`,(0,l.jsxs)(s.span,{className:"line",children:[(0,l.jsx)(s.span,{children:"pnpm"}),(0,l.jsx)(s.span,{children:" build"})]})]})})}),`
`,(0,l.jsxs)(s.p,{children:["将 ",(0,l.jsx)(s.code,{children:"frontend/dist/"})," 部署到静态站点的 ",(0,l.jsx)(s.code,{children:"/platform/"})," 路径。比赛列表地址为 ",(0,l.jsx)(s.code,{children:"/platform/#/games"}),"；请保留这一部署路径，以便页面资源和链接正常加载。"]}),`
`,(0,l.jsxs)(s.h2,{id:"后端配置",children:[(0,l.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#后端配置",children:"#"}),"后端配置"]}),`
`,(0,l.jsxs)(s.p,{children:[(0,l.jsx)(s.code,{children:"config.yaml"})," 示例："]}),`
`,(0,l.jsx)(l.Fragment,{children:(0,l.jsx)(s.pre,{className:"shiki css-variables",tabIndex:"0",lang:"yaml",children:(0,l.jsxs)(s.code,{children:[(0,l.jsxs)(s.span,{className:"line",children:[(0,l.jsx)(s.span,{children:"public_url"}),(0,l.jsx)(s.span,{children:":"}),(0,l.jsx)(s.span,{children:" https://api.ctf.example.com"})]}),`
`,(0,l.jsx)(s.span,{className:"line"}),`
`,(0,l.jsxs)(s.span,{className:"line",children:[(0,l.jsx)(s.span,{children:"gin"}),(0,l.jsx)(s.span,{children:":"})]}),`
`,(0,l.jsxs)(s.span,{className:"line",children:[(0,l.jsx)(s.span,{children:"  allowed_origins"}),(0,l.jsx)(s.span,{children:":"})]}),`
`,(0,l.jsxs)(s.span,{className:"line",children:[(0,l.jsx)(s.span,{children:"    - "}),(0,l.jsx)(s.span,{children:"https://ctf.example.com"})]})]})})}),`
`,(0,l.jsxs)(s.ul,{children:[`
`,(0,l.jsxs)(s.li,{children:[(0,l.jsx)(s.code,{children:"public_url"})," 必须填写后端真实对外地址，OAuth 回调与邮件链接都会使用它"]}),`
`,(0,l.jsxs)(s.li,{children:[(0,l.jsx)(s.code,{children:"gin.allowed_origins"})," 需要包含前端独立域名对应的浏览器 ",(0,l.jsx)(s.code,{children:"Origin"}),"，否则跨域请求和认证 cookie 可能无法正常工作"]}),`
`,(0,l.jsx)(s.li,{children:"现有数据库上的这些值应在「系统管理」修改；CORS 需要重启生效，仅修改 Helm values 不会覆盖数据库。"}),`
`,(0,l.jsx)(s.li,{children:"页面和 API 均需使用 HTTPS，并允许浏览器携带登录 Cookie。浏览器限制第三方 Cookie 时，跨站点登录可能失败，建议使用同一公开域名提供页面和 API。"}),`
`]}),`
`,(0,l.jsxs)(s.h2,{id:"oauth-注意事项",children:[(0,l.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#oauth-注意事项",children:"#"}),"OAuth 注意事项"]}),`
`,(0,l.jsx)(s.p,{children:"前后端分离时，OAuth 回调链路为："}),`
`,(0,l.jsxs)(s.ol,{children:[`
`,(0,l.jsxs)(s.li,{children:["第三方回调到后端 ",(0,l.jsx)(s.code,{children:"https://api.ctf.example.com/oauth/{uri}/callback"})]}),`
`,(0,l.jsxs)(s.li,{children:["后端完成登录后重定向到 ",(0,l.jsx)(s.code,{children:"https://api.ctf.example.com/platform/#/oauth/callback?..."})]}),`
`]}),`
`,(0,l.jsx)(c.P,{type:"warning",title:"Warning",children:(0,l.jsxs)(s.p,{children:[`
`,(0,l.jsx)(s.code,{children:"public_url"})," 域名下的 ",(0,l.jsx)(s.code,{children:"/platform/"})," 页面仍需可访问，第三方登录完成后会返回这里。可通过反向代理将此路径转发到静态站点。"]})}),`
`,(0,l.jsxs)(s.p,{children:["邮箱验证和密码重置也使用 ",(0,l.jsx)(s.code,{children:"public_url"})," 域名下的页面。推荐在同一公开域名上，将 ",(0,l.jsx)(s.code,{children:"/platform/"})," 转发到静态站点，其他路径转发到 API 服务；此时 ",(0,l.jsx)(s.code,{children:"BASE_URL"})," 保持为空即可。"]}),`
`,(0,l.jsxs)(s.h2,{id:"helm-场景",children:[(0,l.jsx)(s.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#helm-场景",children:"#"}),"Helm 场景"]}),`
`,(0,l.jsxs)(s.p,{children:["若后端仍通过 Helm 部署，只需在 ",(0,l.jsx)(s.code,{children:"values.yaml"})," 中设置："]}),`
`,(0,l.jsx)(l.Fragment,{children:(0,l.jsx)(s.pre,{className:"shiki css-variables",tabIndex:"0",lang:"yaml",children:(0,l.jsxs)(s.code,{children:[(0,l.jsxs)(s.span,{className:"line",children:[(0,l.jsx)(s.span,{children:"cbctf"}),(0,l.jsx)(s.span,{children:":"})]}),`
`,(0,l.jsxs)(s.span,{className:"line",children:[(0,l.jsx)(s.span,{children:"  host"}),(0,l.jsx)(s.span,{children:":"}),(0,l.jsx)(s.span,{children:' "https://api.ctf.example.com"'})]}),`
`,(0,l.jsxs)(s.span,{className:"line",children:[(0,l.jsx)(s.span,{children:"  gin"}),(0,l.jsx)(s.span,{children:":"})]}),`
`,(0,l.jsxs)(s.span,{className:"line",children:[(0,l.jsx)(s.span,{children:"    origins"}),(0,l.jsx)(s.span,{children:":"})]}),`
`,(0,l.jsxs)(s.span,{className:"line",children:[(0,l.jsx)(s.span,{children:"      - "}),(0,l.jsx)(s.span,{children:'"https://ctf.example.com"'})]})]})})})]})}function r(){let e=arguments.length>0&&void 0!==arguments[0]?arguments[0]:{},{wrapper:s}={...i.R(),...e.components};return s?(0,l.jsx)(s,{...e,children:(0,l.jsx)(d,{...e})}):d(e)}r.__RSPRESS_PAGE_META={},r.__RSPRESS_PAGE_META["deploy%2Fseparation.md"]={toc:[{id:"适用场景",text:"适用场景",depth:2},{id:"前端构建",text:"前端构建",depth:2},{id:"后端配置",text:"后端配置",depth:2},{id:"oauth-注意事项",text:"OAuth 注意事项",depth:2},{id:"helm-场景",text:"Helm 场景",depth:2}],title:"前后端分离",headingTitle:"前后端分离",frontmatter:{title:"前后端分离",description:"配置 CBCTF 前后端分离部署、反向代理、静态资源和 API 地址。"}},n.d(s,{},{default:r})}}]);