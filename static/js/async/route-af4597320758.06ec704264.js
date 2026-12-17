"use strict";(self.rspackChunkcbctf_docs=self.rspackChunkcbctf_docs||[]).push([["v"],{Dy(s,e,n){n.N(e);var l=n.r("A"),c=n.r("R"),a=n.r("Sf");function i(s){let e={a:"a",code:"code",h1:"h1",h2:"h2",li:"li",ol:"ol",p:"p",pre:"pre",span:"span",ul:"ul",...c.R(),...s.components};return(0,l.jsxs)(l.Fragment,{children:[(0,l.jsxs)(e.h1,{id:"前后端分离部署",children:[(0,l.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#前后端分离部署",children:"#"}),"前后端分离部署"]}),`
`,(0,l.jsxs)(e.p,{children:["CBCTF 默认由同一个服务地址提供页面和 API。需要把页面托管到 CDN、静态站点或其他域名时，可以按本文部署。推荐做法是保持页面和 API 使用同一个公开域名，由反向代理将 ",(0,l.jsx)(e.code,{children:"/platform/"})," 转发到静态站点，其余路径转发到 API 服务。"]}),`
`,(0,l.jsxs)(e.h2,{id:"1-准备前端静态资源",children:[(0,l.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#1-准备前端静态资源",children:"#"}),"1. 准备前端静态资源"]}),`
`,(0,l.jsxs)(e.p,{children:["前端资源需要从与后端相同版本的源码构建。构建前设置 API 地址：",(0,l.jsx)(e.code,{children:"BASE_URL"})," 为空表示页面与 API 使用同一域名；页面独立域名部署时，填写 API 服务的完整地址，例如 ",(0,l.jsx)(e.code,{children:"https://api.ctf.example.com"}),"，末尾不附加路径。"]}),`
`,(0,l.jsxs)(e.p,{children:["配置文件位于 ",(0,l.jsx)(e.code,{children:"frontend/src/api/config.js"}),"。构建并取得 ",(0,l.jsx)(e.code,{children:"dist/"})," 目录："]}),`
`,(0,l.jsx)(l.Fragment,{children:(0,l.jsx)(e.pre,{className:"shiki css-variables",tabIndex:"0",lang:"bash",children:(0,l.jsxs)(e.code,{children:[(0,l.jsxs)(e.span,{className:"line",children:[(0,l.jsx)(e.span,{children:"cd"}),(0,l.jsx)(e.span,{children:" frontend"})]}),`
`,(0,l.jsxs)(e.span,{className:"line",children:[(0,l.jsx)(e.span,{children:"pnpm"}),(0,l.jsx)(e.span,{children:" install"})]}),`
`,(0,l.jsxs)(e.span,{className:"line",children:[(0,l.jsx)(e.span,{children:"pnpm"}),(0,l.jsx)(e.span,{children:" build"})]})]})})}),`
`,(0,l.jsxs)(e.p,{children:["将 ",(0,l.jsx)(e.code,{children:"dist/"})," 中的文件部署到静态站点的 ",(0,l.jsx)(e.code,{children:"/platform/"})," 路径。页面使用 Hash 路由，例如比赛列表为 ",(0,l.jsx)(e.code,{children:"/platform/#/games"}),"，请保留 ",(0,l.jsx)(e.code,{children:"/platform/"})," 路径，确保资源与链接正常加载。"]}),`
`,(0,l.jsxs)(e.h2,{id:"2-配置后端",children:[(0,l.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#2-配置后端",children:"#"}),"2. 配置后端"]}),`
`,(0,l.jsxs)(e.p,{children:["后端需要知道公开访问地址，并允许页面的浏览器来源跨域访问。",(0,l.jsx)(e.code,{children:"config.yaml"})," 示例："]}),`
`,(0,l.jsx)(l.Fragment,{children:(0,l.jsx)(e.pre,{className:"shiki css-variables",tabIndex:"0",lang:"yaml",children:(0,l.jsxs)(e.code,{children:[(0,l.jsxs)(e.span,{className:"line",children:[(0,l.jsx)(e.span,{children:"public_url"}),(0,l.jsx)(e.span,{children:":"}),(0,l.jsx)(e.span,{children:" https://api.ctf.example.com"})]}),`
`,(0,l.jsx)(e.span,{className:"line"}),`
`,(0,l.jsxs)(e.span,{className:"line",children:[(0,l.jsx)(e.span,{children:"gin"}),(0,l.jsx)(e.span,{children:":"})]}),`
`,(0,l.jsxs)(e.span,{className:"line",children:[(0,l.jsx)(e.span,{children:"  allowed_origins"}),(0,l.jsx)(e.span,{children:":"})]}),`
`,(0,l.jsxs)(e.span,{className:"line",children:[(0,l.jsx)(e.span,{children:"    - "}),(0,l.jsx)(e.span,{children:"https://ctf.example.com"})]})]})})}),`
`,(0,l.jsxs)(e.ul,{children:[`
`,(0,l.jsxs)(e.li,{children:[(0,l.jsx)(e.code,{children:"public_url"})," 填写后端真实对外地址，OAuth 回调与邮件链接都会使用它。"]}),`
`,(0,l.jsxs)(e.li,{children:[(0,l.jsx)(e.code,{children:"gin.allowed_origins"})," 必须包含前端独立域名对应的浏览器 ",(0,l.jsx)(e.code,{children:"Origin"}),"，否则跨域请求和认证 Cookie 无法正常工作。"]}),`
`,(0,l.jsxs)(e.li,{children:["使用 Helm 部署时，在 ",(0,l.jsx)(e.code,{children:"values.yaml"})," 的 ",(0,l.jsx)(e.code,{children:"cbctf.public_url"})," 与 ",(0,l.jsx)(e.code,{children:"cbctf.gin.allowed_origins"})," 中设置。已有数据库的部署请在「系统管理」页面修改，修改后重启平台使 CORS 配置生效。"]}),`
`]}),`
`,(0,l.jsxs)(e.h2,{id:"3-配置反向代理",children:[(0,l.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#3-配置反向代理",children:"#"}),"3. 配置反向代理"]}),`
`,(0,l.jsxs)(e.p,{children:["页面和 API 使用同一公开域名时，把 ",(0,l.jsx)(e.code,{children:"/platform/"})," 转发到静态站点，其余路径转发到 CBCTF API："]}),`
`,(0,l.jsx)(l.Fragment,{children:(0,l.jsx)(e.pre,{className:"shiki css-variables",tabIndex:"0",lang:"nginx",children:(0,l.jsxs)(e.code,{children:[(0,l.jsxs)(e.span,{className:"line",children:[(0,l.jsx)(e.span,{children:"server"}),(0,l.jsx)(e.span,{children:" {"})]}),`
`,(0,l.jsxs)(e.span,{className:"line",children:[(0,l.jsx)(e.span,{children:"    listen "}),(0,l.jsx)(e.span,{children:"443"}),(0,l.jsx)(e.span,{children:" ssl;"})]}),`
`,(0,l.jsxs)(e.span,{className:"line",children:[(0,l.jsx)(e.span,{children:"    server_name "}),(0,l.jsx)(e.span,{children:"ctf.example.com;"})]}),`
`,(0,l.jsx)(e.span,{className:"line"}),`
`,(0,l.jsxs)(e.span,{className:"line",children:[(0,l.jsx)(e.span,{children:"    location"}),(0,l.jsx)(e.span,{children:" /platform/ {"})]}),`
`,(0,l.jsxs)(e.span,{className:"line",children:[(0,l.jsx)(e.span,{children:"        alias "}),(0,l.jsx)(e.span,{children:"/var/www/cbctf/;"})]}),`
`,(0,l.jsxs)(e.span,{className:"line",children:[(0,l.jsx)(e.span,{children:"        try_files "}),(0,l.jsx)(e.span,{children:"$uri $uri/ /platform/index.html;"})]}),`
`,(0,l.jsx)(e.span,{className:"line",children:(0,l.jsx)(e.span,{children:"    }"})}),`
`,(0,l.jsx)(e.span,{className:"line"}),`
`,(0,l.jsxs)(e.span,{className:"line",children:[(0,l.jsx)(e.span,{children:"    location"}),(0,l.jsx)(e.span,{children:" / {"})]}),`
`,(0,l.jsxs)(e.span,{className:"line",children:[(0,l.jsx)(e.span,{children:"        proxy_pass "}),(0,l.jsx)(e.span,{children:"http://cbctf.cbctf.svc.cluster.local:8000;"})]}),`
`,(0,l.jsxs)(e.span,{className:"line",children:[(0,l.jsx)(e.span,{children:"        proxy_set_header "}),(0,l.jsx)(e.span,{children:"Host $host;"})]}),`
`,(0,l.jsxs)(e.span,{className:"line",children:[(0,l.jsx)(e.span,{children:"        proxy_set_header "}),(0,l.jsx)(e.span,{children:"X-Forwarded-Proto $scheme;"})]}),`
`,(0,l.jsxs)(e.span,{className:"line",children:[(0,l.jsx)(e.span,{children:"        proxy_set_header "}),(0,l.jsx)(e.span,{children:"X-Real-IP $remote_addr;"})]}),`
`,(0,l.jsx)(e.span,{className:"line",children:(0,l.jsx)(e.span,{children:"    }"})}),`
`,(0,l.jsx)(e.span,{className:"line",children:(0,l.jsx)(e.span,{children:"}"})})]})})}),`
`,(0,l.jsxs)(e.p,{children:["此时前端构建时 ",(0,l.jsx)(e.code,{children:"BASE_URL"})," 保持为空。继续配置 ",(0,l.jsx)(e.code,{children:"/oauth/"})," 等后端路径转发到 API 服务即可。"]}),`
`,(0,l.jsx)(e.p,{children:"页面和 API 分别使用独立域名时，需要为两个域名启用 HTTPS，并允许浏览器携带登录 Cookie。浏览器限制第三方 Cookie 时，跨站点登录可能失败，因此更推荐使用同一公开域名。"}),`
`,(0,l.jsxs)(e.h2,{id:"4-检查-oauth-与邮件链接",children:[(0,l.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#4-检查-oauth-与邮件链接",children:"#"}),"4. 检查 OAuth 与邮件链接"]}),`
`,(0,l.jsx)(e.p,{children:"页面独立域名部署时，OAuth 流程为："}),`
`,(0,l.jsxs)(e.ol,{children:[`
`,(0,l.jsxs)(e.li,{children:["第三方回调到后端 ",(0,l.jsx)(e.code,{children:"https://api.ctf.example.com/oauth/{uri}/callback"}),"。"]}),`
`,(0,l.jsxs)(e.li,{children:["后端完成登录后重定向到 ",(0,l.jsx)(e.code,{children:"https://api.ctf.example.com/platform/#/oauth/callback?..."}),"。"]}),`
`]}),`
`,(0,l.jsx)(a.P,{type:"warning",title:"Warning",children:(0,l.jsxs)(e.p,{children:[`
`,(0,l.jsx)(e.code,{children:"public_url"})," 域名下的 ",(0,l.jsx)(e.code,{children:"/platform/"})," 页面必须可访问，第三方登录完成后会返回这里。页面托管在独立域名时，可通过反向代理将该路径转发到静态站点。"]})}),`
`,(0,l.jsxs)(e.p,{children:["邮箱验证与密码重置链接也使用 ",(0,l.jsx)(e.code,{children:"public_url"})," 域名下的页面。部署完成后请使用普通账号完整走一遍注册、登录和 OAuth 流程。"]})]})}function r(){let s=arguments.length>0&&void 0!==arguments[0]?arguments[0]:{},{wrapper:e}={...c.R(),...s.components};return e?(0,l.jsx)(e,{...s,children:(0,l.jsx)(i,{...s})}):i(s)}r.__RSPRESS_PAGE_META={},r.__RSPRESS_PAGE_META["deploy%2Fseparation.md"]={toc:[{id:"1-准备前端静态资源",text:"1. 准备前端静态资源",depth:2},{id:"2-配置后端",text:"2. 配置后端",depth:2},{id:"3-配置反向代理",text:"3. 配置反向代理",depth:2},{id:"4-检查-oauth-与邮件链接",text:"4. 检查 OAuth 与邮件链接",depth:2}],title:"前后端分离部署",headingTitle:"前后端分离部署",frontmatter:{title:"前后端分离部署",description:"将 CBCTF 页面托管到 CDN 或独立域名，配置后端跨域、OAuth 回调与反向代理。"}},n.d(e,{},{default:r})}}]);