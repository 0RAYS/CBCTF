"use strict";(self.rspackChunkcbctf_docs=self.rspackChunkcbctf_docs||[]).push([["t"],{zr(s,n,e){e.N(n);var l=e.r("A"),i=e.r("R");function a(s){let n={a:"a",code:"code",h1:"h1",h2:"h2",li:"li",ol:"ol",p:"p",pre:"pre",span:"span",table:"table",tbody:"tbody",td:"td",th:"th",thead:"thead",tr:"tr",...i.R(),...s.components};return(0,l.jsxs)(l.Fragment,{children:[(0,l.jsxs)(n.h1,{id:"渗透靶场",children:[(0,l.jsx)(n.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#渗透靶场",children:"#"}),"渗透靶场"]}),`
`,(0,l.jsx)(n.p,{children:"渗透靶场是容器题的一种形态：一整套复杂网络拓扑打包成一个实例，用完即删。出题人只负责设计环境与拓扑，平台负责启停实例并把环境分发给选手。"}),`
`,(0,l.jsx)(n.p,{children:"靶场的调度与普通容器题一致：每队一份实例，按需创建，镜像预热、批量开题、时长与启停都走同一套流程。与普通容器题的区别只有拓扑与入口："}),`
`,(0,l.jsxs)(n.table,{children:[(0,l.jsx)(n.thead,{children:(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.th,{children:"维度"}),(0,l.jsx)(n.th,{style:{textAlign:"center"},children:"普通容器题"}),(0,l.jsx)(n.th,{style:{textAlign:"center"},children:"渗透靶场"})]})}),(0,l.jsxs)(n.tbody,{children:[(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.td,{children:"实例数量"}),(0,l.jsx)(n.td,{style:{textAlign:"center"},children:"每队一份，按需创建"}),(0,l.jsx)(n.td,{style:{textAlign:"center"},children:"每队一份，按需创建"})]}),(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.td,{children:"Flag"}),(0,l.jsx)(n.td,{style:{textAlign:"center"},children:"写进实例环境"}),(0,l.jsx)(n.td,{style:{textAlign:"center"},children:"写进实例环境，取值按队伍渲染"})]}),(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.td,{children:"对外入口"}),(0,l.jsx)(n.td,{style:{textAlign:"center"},children:"每个暴露端口一个端点"}),(0,l.jsx)(n.td,{style:{textAlign:"center"},children:"入口容器暴露的端口"})]}),(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.td,{children:"使用后"}),(0,l.jsx)(n.td,{style:{textAlign:"center"},children:"停止或超时即销毁"}),(0,l.jsx)(n.td,{style:{textAlign:"center"},children:"停止或超时即销毁"})]}),(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.td,{children:"网络"}),(0,l.jsx)(n.td,{style:{textAlign:"center"},children:"可选 VPC 模式"}),(0,l.jsx)(n.td,{style:{textAlign:"center"},children:"多网段 + 三层互通 + 静态地址"})]})]})]}),`
`,(0,l.jsxs)(n.h2,{id:"概念",children:[(0,l.jsx)(n.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#概念",children:"#"}),"概念"]}),`
`,(0,l.jsxs)(n.table,{children:[(0,l.jsx)(n.thead,{children:(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.th,{children:"概念"}),(0,l.jsx)(n.th,{children:"载体"}),(0,l.jsx)(n.th,{children:"说明"})]})}),(0,l.jsxs)(n.tbody,{children:[(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.td,{children:"靶场题"}),(0,l.jsx)(n.td,{children:"题目的网段互通配置"}),(0,l.jsx)(n.td,{children:"出题人声明的网段互通关系"})]}),(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.td,{children:"靶场实例"}),(0,l.jsx)(n.td,{children:"靶机列表中的靶场条目"}),(0,l.jsx)(n.td,{children:"一套跑起来的拓扑，归属于一个队伍"})]}),(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.td,{children:"玩家入口"}),(0,l.jsx)(n.td,{children:"题目里的一个普通容器"}),(0,l.jsx)(n.td,{children:"暴露端口，选手从它进入拓扑"})]})]})]}),`
`,(0,l.jsx)(n.p,{children:"靶场题没有平台提供的固定跳板。选手怎么进入拓扑由出题人自己决定：写一个普通的入口容器，用普通端口暴露逻辑，平台按普通容器题的规则为它开 NodePort 或 FRP 隧道。入口容器与题目里的其他容器没有区别，镜像、端口、环境变量都由出题人自己写。"}),`
`,(0,l.jsx)(n.p,{children:"拓扑里的节点不需要对外暴露端口，选手在入口容器里横向移动到各个网段即可。"}),`
`,(0,l.jsx)(n.p,{children:"实例用完即销毁，不做回收复用：渗透过程会改环境（留后门、改配置），复用就不再是同一套环境。"}),`
`,(0,l.jsxs)(n.h2,{id:"出题人配置",children:[(0,l.jsx)(n.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#出题人配置",children:"#"}),"出题人配置"]}),`
`,(0,l.jsxs)(n.p,{children:["靶场题仍是 ",(0,l.jsx)(n.code,{children:"pods"})," 类型，在 Compose 顶层用 ",(0,l.jsx)(n.code,{children:"x-mode"})," 声明形态。节点各自选网段时用 ",(0,l.jsx)(n.code,{children:"x-mode: vpc"}),"，节点全部共享一个 Pod 时用 ",(0,l.jsx)(n.code,{children:"x-mode: pod"}),"。"]}),`
`,(0,l.jsxs)(n.p,{children:["网段之间的三层互通写在网段自己的 ",(0,l.jsx)(n.code,{children:"x-peers"})," 里，列出它要连的对端网段："]}),`
`,(0,l.jsx)(l.Fragment,{children:(0,l.jsx)(n.pre,{className:"shiki css-variables",tabIndex:"0",lang:"yaml",children:(0,l.jsxs)(n.code,{children:[(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"x-mode"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" vpc"})]}),`
`,(0,l.jsx)(n.span,{className:"line"}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"services"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"  entry"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    image"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" registry.example.com/challenges/entry:latest"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    ports"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      - "}),(0,l.jsx)(n.span,{children:"mode"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" ingress"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        target"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" 8080"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        published"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" entry"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        protocol"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" tcp"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    networks"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      mgmt"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        ipv4_address"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" 192.168.99.254"})]}),`
`,(0,l.jsx)(n.span,{className:"line"}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"  web"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    image"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" registry.example.com/challenges/web:latest"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    networks"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      internal"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        ipv4_address"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" 10.10.0.2"})]}),`
`,(0,l.jsx)(n.span,{className:"line"}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"  db"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    image"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" registry.example.com/challenges/db:latest"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    networks"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      dmz"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        ipv4_address"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" 10.20.0.2"})]}),`
`,(0,l.jsx)(n.span,{className:"line"}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"networks"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"  mgmt"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    ipam"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      config"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        - "}),(0,l.jsx)(n.span,{children:"subnet"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" 192.168.99.0/24"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"          gateway"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" 192.168.99.1"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    x-peers"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      - "}),(0,l.jsx)(n.span,{children:"internal"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"  internal"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    ipam"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      config"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        - "}),(0,l.jsx)(n.span,{children:"subnet"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" 10.10.0.0/24"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"          gateway"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" 10.10.0.1"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    x-peers"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      - "}),(0,l.jsx)(n.span,{children:"dmz"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"  dmz"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    ipam"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      config"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        - "}),(0,l.jsx)(n.span,{children:"subnet"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" 10.20.0.0/24"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"          gateway"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" 10.20.0.1"})]})]})})}),`
`,(0,l.jsxs)(n.p,{children:[(0,l.jsx)(n.code,{children:"x-peers"})," 的规则："]}),`
`,(0,l.jsxs)(n.table,{children:[(0,l.jsx)(n.thead,{children:(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.th,{children:"规则"}),(0,l.jsx)(n.th,{children:"说明"})]})}),(0,l.jsxs)(n.tbody,{children:[(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.td,{children:"对端网段必须已定义"}),(0,l.jsx)(n.td,{children:"引用未定义的网段会被平台拒绝"})]}),(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.td,{children:"不能指向自己"}),(0,l.jsx)(n.td,{children:"自环没有意义，会被拒绝"})]}),(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.td,{children:"互通是双向的"}),(0,l.jsx)(n.td,{children:"两侧都写时只算一条，平台的路由与策略按一对网段处理"})]})]})]}),`
`,(0,l.jsxs)(n.p,{children:["互通是逐跳的：",(0,l.jsx)(n.code,{children:"mgmt"})," 只连到 ",(0,l.jsx)(n.code,{children:"internal"})," 时，选手从 ",(0,l.jsx)(n.code,{children:"mgmt"})," 到 ",(0,l.jsx)(n.code,{children:"dmz"})," 要经 ",(0,l.jsx)(n.code,{children:"internal"})," 转发；没有声明互通的网段之间一律不通。"]}),`
`,(0,l.jsxs)(n.h2,{id:"共享-pod-的节点",children:[(0,l.jsx)(n.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#共享-pod-的节点",children:"#"}),"共享 Pod 的节点"]}),`
`,(0,l.jsxs)(n.p,{children:["节点全都不选网段时，平台把它们合并进同一个 Pod，容器之间共享网络命名空间，形态与普通容器题的共享 Pod 网络一致。共享 Pod 形态没有网段，也就没有 ",(0,l.jsx)(n.code,{children:"x-peers"}),"，所有容器在同一个网络命名空间里直接互通。"]}),`
`,(0,l.jsx)(l.Fragment,{children:(0,l.jsx)(n.pre,{className:"shiki css-variables",tabIndex:"0",lang:"yaml",children:(0,l.jsxs)(n.code,{children:[(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"x-mode"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" pod"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"services"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"  entry"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    image"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" nginx:alpine"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    ports"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      - "}),(0,l.jsx)(n.span,{children:"mode"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" ingress"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        target"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" 80"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        published"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" entry"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        protocol"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" tcp"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"  web"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    image"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" nginx:alpine"})]})]})})}),`
`,(0,l.jsx)(n.p,{children:"节点要么各自选网段，要么全部共享一个 Pod，只选一部分的写法会被平台拒绝。虚拟机需要网卡，不能落在共享 Pod 里。"}),`
`,(0,l.jsxs)(n.h2,{id:"虚拟机节点",children:[(0,l.jsx)(n.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#虚拟机节点",children:"#"}),"虚拟机节点"]}),`
`,(0,l.jsxs)(n.p,{children:["节点可以是容器，也可以是虚拟机。声明 ",(0,l.jsx)(n.code,{children:"x-isvm: true"})," 的 service 用 KubeVirt 起一台虚拟机，镜像需要是容器磁盘格式的 guest 系统，例如 ",(0,l.jsx)(n.code,{children:"quay.io/kubevirt/fedora-cloud-container-disk-demo"}),"。虚拟机节点的端口不对外暴露，选手进入虚拟机的路径是经过入口容器。"]}),`
`,(0,l.jsxs)(n.p,{children:["guest 里的初始状态由 ",(0,l.jsx)(n.code,{children:"x-cloudinit"})," 声明："]}),`
`,(0,l.jsxs)(n.table,{children:[(0,l.jsx)(n.thead,{children:(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.th,{children:"字段"}),(0,l.jsx)(n.th,{children:"作用"})]})}),(0,l.jsxs)(n.tbody,{children:[(0,l.jsxs)(n.tr,{children:[(0,l.jsxs)(n.td,{children:[(0,l.jsx)(n.code,{children:"users"})," / ",(0,l.jsx)(n.code,{children:"groups"})]}),(0,l.jsx)(n.td,{children:"guest 里的用户、用户组、sudo 权限与登录口令"})]}),(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.td,{children:(0,l.jsx)(n.code,{children:"write_files"})}),(0,l.jsx)(n.td,{children:"写进 guest 的文件，路径、内容、权限与属主"})]}),(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.td,{children:(0,l.jsx)(n.code,{children:"ssh_authorized_keys"})}),(0,l.jsx)(n.td,{children:"guest 用户的公钥"})]})]})]}),`
`,(0,l.jsx)(n.p,{children:"平台按出题人规划的静态地址与路由渲染 cloud-init 的 network-data：网卡按 MAC 匹配，地址与拓扑一致，到互通网段的下一跳是本网段网关。guest 里只有靶场网卡，没有集群默认路由可用，跨网段可达性完全取决于这些静态路由。"}),`
`,(0,l.jsxs)(n.p,{children:[(0,l.jsx)(n.code,{children:"write_files"})," 中的文件属主由平台在用户创建之后补写，因此可以在文件内容里直接声明 ",(0,l.jsx)(n.code,{children:"owner"}),"，不必担心用户尚未存在。"]}),`
`,(0,l.jsx)(n.p,{children:"三层递进的完整例子：选手先进入入口容器，入口容器落在接入网段上，再从入口容器进对外层的堡垒机，堡垒机给出内网核心机的口令，核心机再给出保险箱的口令，每层只在上一层拿到的网段里可达。"}),`
`,(0,l.jsx)(l.Fragment,{children:(0,l.jsx)(n.pre,{className:"shiki css-variables",tabIndex:"0",lang:"yaml",children:(0,l.jsxs)(n.code,{children:[(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"x-mode"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" vpc"})]}),`
`,(0,l.jsx)(n.span,{className:"line"}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"services"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"  entry"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    image"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" registry.example.com/challenges/entry:latest"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    ports"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      - "}),(0,l.jsx)(n.span,{children:"mode"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" ingress"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        target"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" 8080"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        published"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" entry"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        protocol"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" tcp"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    networks"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      access"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        ipv4_address"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" 192.168.99.254"})]}),`
`,(0,l.jsx)(n.span,{className:"line"}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"  edge"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    image"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" quay.io/kubevirt/fedora-cloud-container-disk-demo:latest"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    x-isvm"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" true"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    x-cloudinit"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      users"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        - "}),(0,l.jsx)(n.span,{children:"name"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" ctf"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"          groups"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" ["}),(0,l.jsx)(n.span,{children:"sudo"}),(0,l.jsx)(n.span,{children:"]"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"          sudo"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" ["}),(0,l.jsx)(n.span,{children:'"ALL=(ALL) NOPASSWD:ALL"'}),(0,l.jsx)(n.span,{children:"]"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"          shell"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" /bin/bash"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"          plain_text_passwd"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" edge-pass"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      write_files"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        - "}),(0,l.jsx)(n.span,{children:"path"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" /home/ctf/hint.txt"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"          owner"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" ctf:ctf"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"          permissions"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:' "0644"'})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"          content"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" |"})]}),`
`,(0,l.jsx)(n.span,{className:"line",children:(0,l.jsx)(n.span,{children:"            第二层在内网段 10.20.0.0/24,堡垒机 10.20.0.2,用户 ctf,口令 bastion-pass"})}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    networks"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      dmz"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        ipv4_address"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" 10.10.0.2"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        mac_address"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:' "00:00:5e:00:02:01"'})]}),`
`,(0,l.jsx)(n.span,{className:"line"}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"  bastion"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    image"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" quay.io/kubevirt/fedora-cloud-container-disk-demo:latest"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    x-isvm"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" true"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    x-cloudinit"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      users"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        - "}),(0,l.jsx)(n.span,{children:"name"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" ctf"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"          plain_text_passwd"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" bastion-pass"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      write_files"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        - "}),(0,l.jsx)(n.span,{children:"path"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" /home/ctf/hint.txt"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"          owner"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" ctf:ctf"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"          permissions"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:' "0644"'})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"          content"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" |"})]}),`
`,(0,l.jsx)(n.span,{className:"line",children:(0,l.jsx)(n.span,{children:"            核心层 10.30.0.0/24,核心机 10.30.0.2,用户 ctf,口令 vault-pass"})}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    networks"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      core"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        ipv4_address"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" 10.20.0.2"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        mac_address"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:' "00:00:5e:00:03:01"'})]}),`
`,(0,l.jsx)(n.span,{className:"line"}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"  vault"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    image"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" quay.io/kubevirt/fedora-cloud-container-disk-demo:latest"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    x-isvm"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" true"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    x-cloudinit"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      users"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        - "}),(0,l.jsx)(n.span,{children:"name"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" ctf"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"          plain_text_passwd"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" vault-pass"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      write_files"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        - "}),(0,l.jsx)(n.span,{children:"path"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" /home/ctf/asset.txt"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"          owner"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" ctf:ctf"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"          permissions"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:' "0644"'})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"          content"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" |"})]}),`
`,(0,l.jsx)(n.span,{className:"line",children:(0,l.jsx)(n.span,{children:"            内网核心资产:core-asset-9f3a"})}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    networks"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      vault"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        ipv4_address"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" 10.30.0.2"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        mac_address"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:' "00:00:5e:00:04:01"'})]}),`
`,(0,l.jsx)(n.span,{className:"line"}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"networks"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"  access"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    ipam"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      config"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        - "}),(0,l.jsx)(n.span,{children:"subnet"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" 192.168.99.0/24"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"          gateway"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" 192.168.99.1"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    x-peers"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      - "}),(0,l.jsx)(n.span,{children:"dmz"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"  dmz"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    ipam"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      config"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        - "}),(0,l.jsx)(n.span,{children:"subnet"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" 10.10.0.0/24"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"          gateway"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" 10.10.0.1"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    x-peers"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      - "}),(0,l.jsx)(n.span,{children:"core"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"  core"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    ipam"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      config"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        - "}),(0,l.jsx)(n.span,{children:"subnet"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" 10.20.0.0/24"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"          gateway"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" 10.20.0.1"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    x-peers"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      - "}),(0,l.jsx)(n.span,{children:"vault"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"  vault"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    ipam"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      config"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        - "}),(0,l.jsx)(n.span,{children:"subnet"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" 10.30.0.0/24"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"          gateway"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" 10.30.0.1"})]})]})})}),`
`,(0,l.jsxs)(n.p,{children:["这份配置里 ",(0,l.jsx)(n.code,{children:"dmz"})," 与 ",(0,l.jsx)(n.code,{children:"core"})," 互通、",(0,l.jsx)(n.code,{children:"core"})," 与 ",(0,l.jsx)(n.code,{children:"vault"})," 互通，但 ",(0,l.jsx)(n.code,{children:"dmz"})," 与 ",(0,l.jsx)(n.code,{children:"vault"})," 之间没有声明互通，因此两层之间只能一跳一跳地走。"]}),`
`,(0,l.jsxs)(n.p,{children:["虚拟机起得比容器慢，实例就绪的超时按 ",(0,l.jsx)(n.code,{children:"k8s.victim.timeout.vpc"})," 计。"]}),`
`,(0,l.jsxs)(n.h2,{id:"启动与回收",children:[(0,l.jsx)(n.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#启动与回收",children:"#"}),"启动与回收"]}),`
`,(0,l.jsxs)(n.ol,{children:[`
`,(0,l.jsx)(n.li,{children:"队伍在题目页点「启动」。平台按普通容器题的流程为队伍创建一份实例并排队启动。"}),`
`,(0,l.jsx)(n.li,{children:"实例就绪后平台按普通端口暴露的规则处理入口容器：启用 FRP 时由 frpc 与 nginx 把端口经 frps 对外暴露，未启用 FRP 时开一个 NodePort。"}),`
`,(0,l.jsx)(n.li,{children:"页面返回实例的地址。队伍连进入口容器，再从入口容器进入拓扑。拓扑里的节点本身不对外暴露，选手只能在拓扑内访问它们。"}),`
`,(0,l.jsx)(n.li,{children:"队伍解出该题的全部 flag 后平台销毁该队伍在这道题上的实例；队伍主动停止或实例超时同样销毁实例。"}),`
`]}),`
`,(0,l.jsx)(n.p,{children:"靶场题的实例与普通容器题共用同一套调度：镜像预热、批量开题、时长与启停都走靶机队列，实例时长取比赛批量开题的时长，未指定时为 2 小时，可在题目页延长。靶机列表里标出「靶场」，与容器靶机一起观测。"}),`
`,(0,l.jsx)(n.p,{children:"靶场题也可以在题库里直接测试，不需要比赛和队伍：题库的测试面板起一个专属实例，跑的是题目声明的完整拓扑，就绪后面板给出实例地址。测试实例归属发起测试的管理员，按同样的时长回收。"}),`
`,(0,l.jsxs)(n.h2,{id:"flag-与登录凭据",children:[(0,l.jsx)(n.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#flag-与登录凭据",children:"#"}),"Flag 与登录凭据"]}),`
`,(0,l.jsx)(n.p,{children:"靶场题的 Flag 落在实例环境里，注入规则与普通容器题一致："}),`
`,(0,l.jsxs)(n.table,{children:[(0,l.jsx)(n.thead,{children:(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.th,{children:"绑定方式"}),(0,l.jsx)(n.th,{children:"落点"})]})}),(0,l.jsxs)(n.tbody,{children:[(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.td,{children:"环境变量"}),(0,l.jsx)(n.td,{children:"节点的容器环境变量"})]}),(0,l.jsxs)(n.tr,{children:[(0,l.jsxs)(n.td,{children:[(0,l.jsx)(n.code,{children:"x-volumes"})," 文件"]}),(0,l.jsx)(n.td,{children:"挂进容器的文件内容"})]}),(0,l.jsxs)(n.tr,{children:[(0,l.jsxs)(n.td,{children:[(0,l.jsx)(n.code,{children:"x-cloudinit"})," 文件"]}),(0,l.jsx)(n.td,{children:"写进虚拟机 guest 的文件"})]}),(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.td,{children:(0,l.jsx)(n.code,{children:"x-flag"})}),(0,l.jsx)(n.td,{children:"只申明环境里已有的 Flag，平台不注入，答案就是申明值"})]})]})]}),`
`,(0,l.jsxs)(n.p,{children:["取值在队伍创建答案时渲染并写进实例：",(0,l.jsx)(n.code,{children:"static{}"})," 所有队伍相同，",(0,l.jsx)(n.code,{children:"leet{}"})," 按队伍变形，",(0,l.jsx)(n.code,{children:"uuid{}"})," 每队不同。队伍提交的答案与实例环境里看到的文本始终一致。"]}),`
`,(0,l.jsxs)(n.p,{children:["环境变量的值整体被 flag 覆盖，键必须以 ",(0,l.jsx)(n.code,{children:"FLAG"})," 开头才会被渲染，其它键保持原样；文件内容里的模板是片段替换，前后的普通文本保留。"]}),`
`,(0,l.jsxs)(n.p,{children:["虚拟机节点没有环境变量与卷挂载，只有 ",(0,l.jsx)(n.code,{children:"x-cloudinit"})," 的 ",(0,l.jsx)(n.code,{children:"write_files"})," 内容会被渲染，写在 ",(0,l.jsx)(n.code,{children:"environment"})," 与 ",(0,l.jsx)(n.code,{children:"x-volumes"})," 里的 flag 模板不会注册成题目的 flag。"]}),`
`,(0,l.jsx)(n.p,{children:"登录凭据由出题人自己在环境里安排：入口容器写什么口令、什么密钥，题目环境里就有什么，平台不额外生成。"}),`
`,(0,l.jsxs)(n.p,{children:[(0,l.jsx)(n.code,{children:"x-flag"})," 用于环境里本来就有 Flag 的场景，例如虚拟机启动脚本自己写出的凭据。申明后平台不注入，队伍提交的答案就是申明值（只支持静态取值，比赛中不加比赛前缀）："]}),`
`,(0,l.jsx)(l.Fragment,{children:(0,l.jsx)(n.pre,{className:"shiki css-variables",tabIndex:"0",lang:"yaml",children:(0,l.jsxs)(n.code,{children:[(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"x-mode"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" vpc"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"services"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"  vault"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    image"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" registry.example.com/challenges/vault:latest"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    x-flag"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      - "}),(0,l.jsx)(n.span,{children:"name"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" vault-token"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        value"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" vault-token-9f3a"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"    networks"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"      vault"}),(0,l.jsx)(n.span,{children:":"})]}),`
`,(0,l.jsxs)(n.span,{className:"line",children:[(0,l.jsx)(n.span,{children:"        ipv4_address"}),(0,l.jsx)(n.span,{children:":"}),(0,l.jsx)(n.span,{children:" 10.30.0.2"})]})]})})}),`
`,(0,l.jsxs)(n.h2,{id:"网络拓扑",children:[(0,l.jsx)(n.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#网络拓扑",children:"#"}),"网络拓扑"]}),`
`,(0,l.jsx)(n.p,{children:"靶场实例的每个网段是一个 Kube-OVN 子网，每个节点在网段里有一个静态地址。跨网段的可达性由两层机制共同决定："}),`
`,(0,l.jsxs)(n.table,{children:[(0,l.jsx)(n.thead,{children:(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.th,{children:"机制"}),(0,l.jsx)(n.th,{children:"作用"})]})}),(0,l.jsxs)(n.tbody,{children:[(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.td,{children:"静态路由"}),(0,l.jsx)(n.td,{children:"节点到互通网段的下一跳是本网段的网关（VPC 逻辑路由器）"})]}),(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.td,{children:"NetworkPolicy"}),(0,l.jsx)(n.td,{children:"闸门在策略层：只有声明互通的网段 CIDR 才会被双向放行，其余一律拒绝"})]})]})]}),`
`,(0,l.jsxs)(n.p,{children:["平台不给靶场子网设置 ACL，跨网段转发由 VPC 逻辑路由器完成；真正挡住不该互通的方向是平台生成的 NetworkPolicy。删掉 ",(0,l.jsx)(n.code,{children:"x-peers"})," 里的声明后重建实例，节点之间就不再互通。"]}),`
`,(0,l.jsx)(n.p,{children:"靶场网段一律以附加网卡的形式接入，默认路由仍属于集群网络，跨网段只依赖上面那条静态路由。因此 Kube-OVN 作主 CNI 或副 CNI 时行为一致，靶场节点也不会因为网络实现不同而改变可达范围。平台在实例就绪前会比对 Pod 各网卡的实际地址，与出题人规划的静态地址不符即判定启动失败，避免拓扑静默跑偏。"}),`
`,(0,l.jsxs)(n.h2,{id:"容量与调参",children:[(0,l.jsx)(n.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#容量与调参",children:"#"}),"容量与调参"]}),`
`,(0,l.jsxs)(n.table,{children:[(0,l.jsx)(n.thead,{children:(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.th,{children:"配置"}),(0,l.jsx)(n.th,{children:"默认值"}),(0,l.jsx)(n.th,{children:"说明"})]})}),(0,l.jsx)(n.tbody,{children:(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.td,{children:(0,l.jsx)(n.code,{children:"k8s.victim.timeout.vpc"})}),(0,l.jsx)(n.td,{children:"600"}),(0,l.jsx)(n.td,{children:"实例就绪超时（秒），含 VM 启动时间"})]})})]}),`
`,(0,l.jsxs)(n.p,{children:["Helm 对应 ",(0,l.jsx)(n.code,{children:"cbctf.k8s.victim.timeout.vpc"}),"。"]}),`
`,(0,l.jsx)(n.p,{children:"集群压力由同时运行的实例数决定：每个实例的节点数、CPU 与内存之和乘以同时开题的队伍数就是峰值开销。靶场实例与容器靶机共用同一个启停队列，批量开题时按顺序排队。"}),`
`,(0,l.jsxs)(n.h2,{id:"排查",children:[(0,l.jsx)(n.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#排查",children:"#"}),"排查"]}),`
`,(0,l.jsxs)(n.table,{children:[(0,l.jsx)(n.thead,{children:(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.th,{children:"问题"}),(0,l.jsx)(n.th,{children:"排查方向"})]})}),(0,l.jsxs)(n.tbody,{children:[(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.td,{children:"队伍启动后一直排队"}),(0,l.jsx)(n.td,{children:"实例按需创建，节点多或带虚拟机时启动慢，检查就绪超时与节点资源"})]}),(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.td,{children:"入口地址打不开"}),(0,l.jsx)(n.td,{children:"检查入口容器的 Pod 是否就绪；未启用 FRP 时检查 NodePort 是否被节点放行、集群 CNI 是否支持 NodePort 到靶场网段的转发"})]}),(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.td,{children:"节点之间不通"}),(0,l.jsxs)(n.td,{children:["检查两个网段是否有一侧声明了 ",(0,l.jsx)(n.code,{children:"x-peers"}),"；互通是显式声明的，不是自动的"]})]}),(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.td,{children:"实例启动失败"}),(0,l.jsx)(n.td,{children:"检查应用日志中的地址校验结果，静态地址没被 CNI 采纳时实例不会进入就绪态"})]}),(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.td,{children:"Flag 拿不到"}),(0,l.jsx)(n.td,{children:"Flag 落在实例环境里，检查节点容器的环境变量、挂载文件与 guest 文件；固定 Flag 核对申明值"})]}),(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.td,{children:"虚拟机节点起不来"}),(0,l.jsxs)(n.td,{children:["查虚拟机 Pod 的 ",(0,l.jsx)(n.code,{children:"guest-console-log"})," 容器日志，guest 的启动过程都在这里"]})]}),(0,l.jsxs)(n.tr,{children:[(0,l.jsx)(n.td,{children:"guest 里用户没建出来"}),(0,l.jsxs)(n.td,{children:["查 guest 的 ",(0,l.jsx)(n.code,{children:"/var/log/cloud-init.log"}),"，确认 ",(0,l.jsx)(n.code,{children:"x-cloudinit"})," 的用户与文件声明格式正确"]})]})]})]})]})}function c(){let s=arguments.length>0&&void 0!==arguments[0]?arguments[0]:{},{wrapper:n}={...i.R(),...s.components};return n?(0,l.jsx)(n,{...s,children:(0,l.jsx)(a,{...s})}):a(s)}c.__RSPRESS_PAGE_META={},c.__RSPRESS_PAGE_META["guide%2Ffeatures%2Frange.md"]={toc:[{id:"概念",text:"概念",depth:2},{id:"出题人配置",text:"出题人配置",depth:2},{id:"共享-pod-的节点",text:"共享 Pod 的节点",depth:2},{id:"虚拟机节点",text:"虚拟机节点",depth:2},{id:"启动与回收",text:"启动与回收",depth:2},{id:"flag-与登录凭据",text:"Flag 与登录凭据",depth:2},{id:"网络拓扑",text:"网络拓扑",depth:2},{id:"容量与调参",text:"容量与调参",depth:2},{id:"排查",text:"排查",depth:2}],title:"渗透靶场",headingTitle:"渗透靶场",frontmatter:{title:"渗透靶场",description:"说明 CBCTF 渗透靶场的实例调度、网段互通、玩家入口与出题人配置方式。"}},e.d(n,{},{default:c})}}]);