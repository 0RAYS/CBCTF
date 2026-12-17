"use strict";(self.rspackChunkcbctf_docs=self.rspackChunkcbctf_docs||[]).push([[9],{Ui(s,e,n){n.N(e);var r=n.r("A"),i=n.r("R");function d(s){let e={a:"a",blockquote:"blockquote",code:"code",h1:"h1",h2:"h2",h3:"h3",img:"img",li:"li",p:"p",pre:"pre",span:"span",strong:"strong",table:"table",tbody:"tbody",td:"td",th:"th",thead:"thead",tr:"tr",ul:"ul",...i.R(),...s.components};return(0,r.jsxs)(r.Fragment,{children:[(0,r.jsxs)(e.h1,{id:"介绍",children:[(0,r.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#介绍",children:"#"}),"介绍"]}),`
`,(0,r.jsxs)(e.p,{children:["CBCTF 是由 ",(0,r.jsx)(e.a,{href:"https://github.com/0RAYS",rel:"noopener noreferrer",target:"_blank",children:"0RAYS"}),` 维护的 CTF 竞赛平台，原生支持 Kubernetes
编排。平台支持动态附件生成、动态容器分发、容器与虚拟机混合部署、网络渗透场景构建等特性。`]}),`
`,(0,r.jsx)(e.img,{src:"/img/homepage.png",width:"100%",alt:"首页"}),`
`,(0,r.jsxs)(e.h2,{id:"功能特性",children:[(0,r.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#功能特性",children:"#"}),"功能特性"]}),`
`,(0,r.jsxs)(e.h3,{id:"题目类型",children:[(0,r.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#题目类型",children:"#"}),"题目类型"]}),`
`,(0,r.jsxs)(e.table,{children:[(0,r.jsx)(e.thead,{children:(0,r.jsxs)(e.tr,{children:[(0,r.jsx)(e.th,{children:"类型"}),(0,r.jsx)(e.th,{children:"说明"})]})}),(0,r.jsxs)(e.tbody,{children:[(0,r.jsxs)(e.tr,{children:[(0,r.jsx)(e.td,{children:(0,r.jsx)(e.strong,{children:"静态题目"})}),(0,r.jsx)(e.td,{children:"所有队伍共用附件，flag 相同"})]}),(0,r.jsxs)(e.tr,{children:[(0,r.jsx)(e.td,{children:(0,r.jsx)(e.strong,{children:"动态附件"})}),(0,r.jsx)(e.td,{children:"容器为每个队伍独立生成附件，flag 各不相同"})]}),(0,r.jsxs)(e.tr,{children:[(0,r.jsx)(e.td,{children:(0,r.jsx)(e.strong,{children:"动态容器 · Pod 模式"})}),(0,r.jsxs)(e.td,{children:["多容器共享同一 Pod 网络，容器间通过 ",(0,r.jsx)(e.code,{children:"localhost"})," 通信"]})]}),(0,r.jsxs)(e.tr,{children:[(0,r.jsx)(e.td,{children:(0,r.jsx)(e.strong,{children:"动态容器 · VPC 模式"})}),(0,r.jsx)(e.td,{children:"每个容器独立 Pod，须分配静态 IP，适合渗透场景"})]})]})]}),`
`,(0,r.jsx)(e.p,{children:"每道题目均可配置多个 flag，每个 flag 独立计分。"}),`
`,(0,r.jsx)(e.img,{src:"/img/challenges.png",width:"100%",alt:"题目列表"}),`
`,(0,r.jsxs)(e.h3,{id:"flag-类型",children:[(0,r.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#flag-类型",children:"#"}),"Flag 类型"]}),`
`,(0,r.jsxs)(e.p,{children:["flag 前缀可在赛事设置中自定义（默认 ",(0,r.jsx)(e.code,{children:"CBCTF"}),"）："]}),`
`,(0,r.jsxs)(e.table,{children:[(0,r.jsx)(e.thead,{children:(0,r.jsxs)(e.tr,{children:[(0,r.jsx)(e.th,{children:"类型"}),(0,r.jsx)(e.th,{children:"原始值"}),(0,r.jsx)(e.th,{children:"实际 Flag"})]})}),(0,r.jsxs)(e.tbody,{children:[(0,r.jsxs)(e.tr,{children:[(0,r.jsx)(e.td,{children:(0,r.jsx)(e.code,{children:"static"})}),(0,r.jsx)(e.td,{children:(0,r.jsx)(e.code,{children:"static{this_is_a_flag}"})}),(0,r.jsx)(e.td,{children:(0,r.jsx)(e.code,{children:"CBCTF{this_is_a_flag}"})})]}),(0,r.jsxs)(e.tr,{children:[(0,r.jsx)(e.td,{children:(0,r.jsx)(e.code,{children:"leet"})}),(0,r.jsx)(e.td,{children:(0,r.jsx)(e.code,{children:"leet{this_is_a_flag}"})}),(0,r.jsx)(e.td,{children:(0,r.jsx)(e.code,{children:"CBCTF{ThiS-ls_4-fIaG}"})})]}),(0,r.jsxs)(e.tr,{children:[(0,r.jsx)(e.td,{children:(0,r.jsx)(e.code,{children:"uuid"})}),(0,r.jsx)(e.td,{children:(0,r.jsx)(e.code,{children:"uuid{}"})}),(0,r.jsx)(e.td,{children:(0,r.jsx)(e.code,{children:"CBCTF{1301ea62-ccd2-4543-b663-993f87b6d44a}"})})]})]})]}),`
`,(0,r.jsxs)(e.h3,{id:"平台能力",children:[(0,r.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#平台能力",children:"#"}),"平台能力"]}),`
`,(0,r.jsxs)(e.ul,{children:[`
`,(0,r.jsxs)(e.li,{children:[(0,r.jsx)(e.strong,{children:"动态分值"})," — 一二三血额外获得题目分值的 5% / 3% / 1%"]}),`
`,(0,r.jsxs)(e.li,{children:[(0,r.jsx)(e.strong,{children:"Frp 内网穿透"})," — 容器端口转发，保留原始客户端 IP"]}),`
`,(0,r.jsxs)(e.li,{children:[(0,r.jsx)(e.strong,{children:"SMTP 邮件验证"})," — 注册验证与密码找回"]}),`
`,(0,r.jsxs)(e.li,{children:[(0,r.jsx)(e.strong,{children:"Writeup 管理"})," — 支持收集与批量下载"]}),`
`,(0,r.jsxs)(e.li,{children:[(0,r.jsx)(e.strong,{children:"OAuth / OIDC"})," — 第三方认证，支持用户组自动分配"]}),`
`,(0,r.jsxs)(e.li,{children:[(0,r.jsx)(e.strong,{children:"平台品牌化"})," — Logo、名称、首页文案等全局配置"]}),`
`,(0,r.jsxs)(e.li,{children:[(0,r.jsx)(e.strong,{children:"可重载配置"})," — 多数运行配置可在线保存，并通过管理后台重启重载"]}),`
`,(0,r.jsxs)(e.li,{children:[(0,r.jsx)(e.strong,{children:"Webhook"})," — GET / POST"]}),`
`,(0,r.jsxs)(e.li,{children:[(0,r.jsx)(e.strong,{children:"国际化（i18n）"})," — 多语言界面支持"]}),`
`,(0,r.jsxs)(e.li,{children:[(0,r.jsx)(e.strong,{children:"Prometheus 监控"})," — 完整的运行时指标暴露"]}),`
`,(0,r.jsxs)(e.li,{children:[(0,r.jsx)(e.strong,{children:"Valkey 缓存 / 任务队列"})," + ",(0,r.jsx)(e.strong,{children:"PostgreSQL 数据存储"})," + ",(0,r.jsx)(e.strong,{children:"NFS 网络存储"})]}),`
`]}),`
`,(0,r.jsx)(e.img,{src:"/img/dashboard.png",width:"100%",alt:"管理后台"}),`
`,(0,r.jsx)(e.img,{src:"/img/contest.png",width:"100%",alt:"比赛详情"}),`
`,(0,r.jsx)(e.img,{src:"/img/leaderboard-1.png",width:"100%",alt:"排行榜"}),`
`,(0,r.jsx)(e.img,{src:"/img/leaderboard-2.png",width:"100%",alt:"排行榜（图表）"}),`
`,(0,r.jsx)(e.img,{src:"/img/contest-settings.png",width:"100%",alt:"比赛设置"}),`
`,(0,r.jsx)(e.img,{src:"/img/settings.png",width:"100%",alt:"系统设置"}),`
`,(0,r.jsx)(e.img,{src:"/img/branding.png",width:"100%",alt:"品牌化配置"}),`
`,(0,r.jsx)(e.img,{src:"/img/log.png",width:"100%",alt:"日志"}),`
`,(0,r.jsxs)(e.h2,{id:"开始使用",children:[(0,r.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#开始使用",children:"#"}),"开始使用"]}),`
`,(0,r.jsxs)(e.p,{children:["管理员可按",(0,r.jsx)(e.a,{href:"/guide/start/quick-start.html",children:"快速上手"}),"准备集群、安装平台并创建第一场比赛。已加入平台的选手可直接阅读",(0,r.jsx)(e.a,{href:"/guide/features/playing.html",children:"选手操作流程"}),"。"]}),`
`,(0,r.jsxs)(e.h2,{id:"动态容器",children:[(0,r.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#动态容器",children:"#"}),"动态容器"]}),`
`,(0,r.jsxs)(e.h3,{id:"网络模式",children:[(0,r.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#网络模式",children:"#"}),"网络模式"]}),`
`,(0,r.jsx)(e.p,{children:"创建容器题时，通过 Compose 配置选择网络模式："}),`
`,(0,r.jsxs)(e.table,{children:[(0,r.jsx)(e.thead,{children:(0,r.jsxs)(e.tr,{children:[(0,r.jsx)(e.th,{children:"模式"}),(0,r.jsx)(e.th,{children:"声明方式"}),(0,r.jsx)(e.th,{children:"说明"})]})}),(0,r.jsxs)(e.tbody,{children:[(0,r.jsxs)(e.tr,{children:[(0,r.jsx)(e.td,{children:(0,r.jsx)(e.strong,{children:"Pod"})}),(0,r.jsx)(e.td,{children:(0,r.jsx)(e.code,{children:"x-mode: pod"})}),(0,r.jsx)(e.td,{children:"所有容器在同一个 Pod 内运行，共享网络命名空间"})]}),(0,r.jsxs)(e.tr,{children:[(0,r.jsx)(e.td,{children:(0,r.jsx)(e.strong,{children:"VPC"})}),(0,r.jsx)(e.td,{children:(0,r.jsx)(e.code,{children:"x-mode: vpc"})}),(0,r.jsx)(e.td,{children:"基于 Kube-OVN 的 VPC 网络隔离，需手动指定 IP"})]})]})]}),`
`,(0,r.jsxs)(e.p,{children:["形态由 Compose 顶层的 ",(0,r.jsx)(e.code,{children:"x-mode"})," 显式声明，缺失时平台拒绝保存题目。"]}),`
`,(0,r.jsxs)(e.h3,{id:"配置示例",children:[(0,r.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#配置示例",children:"#"}),"配置示例"]}),`
`,(0,r.jsx)(e.p,{children:(0,r.jsx)(e.strong,{children:"Pod 模式"})}),`
`,(0,r.jsx)(r.Fragment,{children:(0,r.jsx)(e.pre,{className:"shiki css-variables",tabIndex:"0",lang:"yaml",children:(0,r.jsxs)(e.code,{children:[(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"x-mode"}),(0,r.jsx)(e.span,{children:":"}),(0,r.jsx)(e.span,{children:" pod"})]}),`
`,(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"services"}),(0,r.jsx)(e.span,{children:":"})]}),`
`,(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"  web"}),(0,r.jsx)(e.span,{children:":"})]}),`
`,(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"    image"}),(0,r.jsx)(e.span,{children:":"}),(0,r.jsx)(e.span,{children:" nginx:alpine"})]}),`
`,(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"    ports"}),(0,r.jsx)(e.span,{children:":"})]}),`
`,(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"      - "}),(0,r.jsx)(e.span,{children:'"80:80"'})]})]})})}),`
`,(0,r.jsxs)(e.blockquote,{children:[`
`,(0,r.jsxs)(e.p,{children:["完整示例：",(0,r.jsx)(e.a,{href:"https://github.com/0RAYS/CBCTF/blob/main/example/pods/pod/docker-compose.yaml",rel:"noopener noreferrer",target:"_blank",children:"example/pods/pod/docker-compose.yaml"})]}),`
`]}),`
`,(0,r.jsx)(e.p,{children:(0,r.jsx)(e.strong,{children:"VPC 模式（含 KubeVirt 虚拟机）"})}),`
`,(0,r.jsx)(r.Fragment,{children:(0,r.jsx)(e.pre,{className:"shiki css-variables",tabIndex:"0",lang:"yaml",children:(0,r.jsxs)(e.code,{children:[(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"x-mode"}),(0,r.jsx)(e.span,{children:":"}),(0,r.jsx)(e.span,{children:" vpc"})]}),`
`,(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"services"}),(0,r.jsx)(e.span,{children:":"})]}),`
`,(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"  web"}),(0,r.jsx)(e.span,{children:":"})]}),`
`,(0,r.jsx)(e.span,{className:"line",children:(0,r.jsx)(e.span,{children:"    # 替换为自行制作的可启动 containerDisk 镜像，普通 nginx 镜像不能启动虚拟机"})}),`
`,(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"    image"}),(0,r.jsx)(e.span,{children:":"}),(0,r.jsx)(e.span,{children:" registry.example.com/challenges/vm-web:v1"})]}),`
`,(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"    mem_limit"}),(0,r.jsx)(e.span,{children:":"}),(0,r.jsx)(e.span,{children:" 512m"})]}),`
`,(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"    x-isvm"}),(0,r.jsx)(e.span,{children:":"}),(0,r.jsx)(e.span,{children:" true"})]}),`
`,(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"    x-boot"}),(0,r.jsx)(e.span,{children:":"})]}),`
`,(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"      bootloader"}),(0,r.jsx)(e.span,{children:":"}),(0,r.jsx)(e.span,{children:" efi"})]}),`
`,(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"      secure_boot"}),(0,r.jsx)(e.span,{children:":"}),(0,r.jsx)(e.span,{children:" false"})]}),`
`,(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"    x-cloudinit"}),(0,r.jsx)(e.span,{children:":"})]}),`
`,(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"      users"}),(0,r.jsx)(e.span,{children:":"})]}),`
`,(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"        - "}),(0,r.jsx)(e.span,{children:"name"}),(0,r.jsx)(e.span,{children:":"}),(0,r.jsx)(e.span,{children:" root"})]}),`
`,(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"    networks"}),(0,r.jsx)(e.span,{children:":"})]}),`
`,(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"      vpc"}),(0,r.jsx)(e.span,{children:":"})]}),`
`,(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"        ipv4_address"}),(0,r.jsx)(e.span,{children:":"}),(0,r.jsx)(e.span,{children:" 192.168.1.10"})]}),`
`,(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"        mac_address"}),(0,r.jsx)(e.span,{children:":"}),(0,r.jsx)(e.span,{children:' "00:00:00:00:01:01"'})]}),`
`,(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"networks"}),(0,r.jsx)(e.span,{children:":"})]}),`
`,(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"  vpc"}),(0,r.jsx)(e.span,{children:":"})]}),`
`,(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"    ipam"}),(0,r.jsx)(e.span,{children:":"})]}),`
`,(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"      config"}),(0,r.jsx)(e.span,{children:":"})]}),`
`,(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"        - "}),(0,r.jsx)(e.span,{children:"subnet"}),(0,r.jsx)(e.span,{children:":"}),(0,r.jsx)(e.span,{children:" 192.168.1.0/24"})]}),`
`,(0,r.jsxs)(e.span,{className:"line",children:[(0,r.jsx)(e.span,{children:"          gateway"}),(0,r.jsx)(e.span,{children:":"}),(0,r.jsx)(e.span,{children:" 192.168.1.1"})]})]})})}),`
`,(0,r.jsxs)(e.blockquote,{children:[`
`,(0,r.jsxs)(e.p,{children:["完整示例：",(0,r.jsx)(e.a,{href:"https://github.com/0RAYS/CBCTF/blob/main/example/pods/vpc/docker-compose.yaml",rel:"noopener noreferrer",target:"_blank",children:"example/pods/vpc/docker-compose.yaml"})]}),`
`]}),`
`,(0,r.jsx)(e.img,{src:"/img/docker-compose.png",width:"100%",alt:"容器配置"}),`
`,(0,r.jsx)(e.img,{src:"/img/vm.png",width:"100%",alt:"虚拟机"}),`
`,(0,r.jsx)(e.img,{src:"/img/victims-1.png",width:"100%",alt:"靶机列表"}),`
`,(0,r.jsx)(e.img,{src:"/img/victims-2.png",width:"100%",alt:"靶机详情"}),`
`,(0,r.jsxs)(e.h2,{id:"动态附件",children:[(0,r.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#动态附件",children:"#"}),"动态附件"]}),`
`,(0,r.jsx)(e.p,{children:"基于 Kubernetes 容器化生成，支持上传 Python 脚本，在隔离环境中为每个队伍生成唯一附件。"}),`
`,(0,r.jsx)(e.p,{children:(0,r.jsx)(e.strong,{children:"出题准备："})}),`
`,(0,r.jsxs)(e.ul,{children:[`
`,(0,r.jsxs)(e.li,{children:["容器必须包含 ",(0,r.jsx)(e.code,{children:"sleep"})," 和 ",(0,r.jsx)(e.code,{children:"unzip"})]}),`
`,(0,r.jsxs)(e.li,{children:["脚本路径固定为 ",(0,r.jsx)(e.code,{children:"/root/run.sh <team_id> <base64_encoded_flags>"})]}),`
`,(0,r.jsxs)(e.li,{children:["产物须写入 ",(0,r.jsx)(e.code,{children:"/root/mnt/attachments/{id}.zip"})]}),`
`,(0,r.jsx)(e.li,{children:"脚本完成后，队伍可在题目页面下载生成的附件"}),`
`,(0,r.jsx)(e.li,{children:"建议使用固定镜像版本或 digest，保持比赛期间的环境一致"}),`
`]}),`
`,(0,r.jsxs)(e.blockquote,{children:[`
`,(0,r.jsxs)(e.p,{children:["完整示例：",(0,r.jsx)(e.a,{href:"https://github.com/0RAYS/CBCTF/blob/main/example/dynamic/README.md",rel:"noopener noreferrer",target:"_blank",children:"example/dynamic/README.md"})]}),`
`]}),`
`,(0,r.jsxs)(e.h2,{id:"kubernetes-依赖",children:[(0,r.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#kubernetes-依赖",children:"#"}),"Kubernetes 依赖"]}),`
`,(0,r.jsx)(e.p,{children:"平台部署在 Kubernetes 集群内，额外组件按题型选择："}),`
`,(0,r.jsxs)(e.table,{children:[(0,r.jsx)(e.thead,{children:(0,r.jsxs)(e.tr,{children:[(0,r.jsx)(e.th,{children:"组件"}),(0,r.jsx)(e.th,{children:"用途"})]})}),(0,r.jsxs)(e.tbody,{children:[(0,r.jsxs)(e.tr,{children:[(0,r.jsx)(e.td,{children:(0,r.jsx)(e.a,{href:"https://kubeovn.github.io/docs/stable/start/prepare/",rel:"noopener noreferrer",target:"_blank",children:"Kube-OVN"})}),(0,r.jsx)(e.td,{children:"VPC 题目的网络隔离"})]}),(0,r.jsxs)(e.tr,{children:[(0,r.jsx)(e.td,{children:(0,r.jsx)(e.a,{href:"https://github.com/k8snetworkplumbingwg/multus-cni",rel:"noopener noreferrer",target:"_blank",children:"Multus CNI"})}),(0,r.jsx)(e.td,{children:"VPC/VM 题目的多网络接口"})]}),(0,r.jsxs)(e.tr,{children:[(0,r.jsx)(e.td,{children:(0,r.jsx)(e.a,{href:"https://kubevirt.io/",rel:"noopener noreferrer",target:"_blank",children:"KubeVirt"})}),(0,r.jsx)(e.td,{children:"VM 题目的虚拟机调度"})]})]})]}),`
`,(0,r.jsxs)(e.h2,{id:"许可证",children:[(0,r.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#许可证",children:"#"}),"许可证"]}),`
`,(0,r.jsxs)(e.p,{children:["本项目采用 ",(0,r.jsx)(e.a,{href:"https://github.com/0RAYS/CBCTF?tab=AGPL-3.0-1-ov-file",rel:"noopener noreferrer",target:"_blank",children:"GNU Affero General Public License v3.0"})," 开源协议。"]})]})}function l(){let s=arguments.length>0&&void 0!==arguments[0]?arguments[0]:{},{wrapper:e}={...i.R(),...s.components};return e?(0,r.jsx)(e,{...s,children:(0,r.jsx)(d,{...s})}):d(s)}l.__RSPRESS_PAGE_META={},l.__RSPRESS_PAGE_META["guide%2Fstart%2Fintroduction.md"]={toc:[{id:"功能特性",text:"功能特性",depth:2},{id:"题目类型",text:"题目类型",depth:3},{id:"flag-类型",text:"Flag 类型",depth:3},{id:"平台能力",text:"平台能力",depth:3},{id:"开始使用",text:"开始使用",depth:2},{id:"动态容器",text:"动态容器",depth:2},{id:"网络模式",text:"网络模式",depth:3},{id:"配置示例",text:"配置示例",depth:3},{id:"动态附件",text:"动态附件",depth:2},{id:"kubernetes-依赖",text:"Kubernetes 依赖",depth:2},{id:"许可证",text:"许可证",depth:2}],title:"介绍",headingTitle:"介绍",frontmatter:{title:"介绍",description:"了解 CBCTF 的题型、赛事管理能力、动态靶机和附件生成，选择适合的部署方式。"}},n.d(e,{},{default:l})}}]);