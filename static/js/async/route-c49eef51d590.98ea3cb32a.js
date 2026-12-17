"use strict";(self.rspackChunkcbctf_docs=self.rspackChunkcbctf_docs||[]).push([["rp"],{uY(s,e,n){n.N(e);var d=n.r("A"),l=n.r("R"),r=n.r("Sf");function i(s){let e={a:"a",code:"code",h1:"h1",h2:"h2",li:"li",p:"p",pre:"pre",span:"span",table:"table",tbody:"tbody",td:"td",th:"th",thead:"thead",tr:"tr",ul:"ul",...l.R(),...s.components};return(0,d.jsxs)(d.Fragment,{children:[(0,d.jsxs)(e.h1,{id:"动态靶机",children:[(0,d.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#动态靶机",children:"#"}),"动态靶机"]}),`
`,(0,d.jsxs)(e.p,{children:["容器题类型为 ",(0,d.jsx)(e.code,{children:"pods"}),"。选手启动题目后，平台会为队伍创建独立的 Kubernetes 资源，并在页面返回可访问端点。管理员可以在后台查看、预热、停止靶机，并下载流量文件。"]}),`
`,(0,d.jsxs)(e.p,{children:["需要把一整套网络拓扑交给队伍时，可以把容器题配置成",(0,d.jsx)(e.a,{href:"/guide/features/range.html",children:"渗透靶场"}),"。"]}),`
`,(0,d.jsxs)(e.h2,{id:"形态声明",children:[(0,d.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#形态声明",children:"#"}),"形态声明"]}),`
`,(0,d.jsxs)(e.p,{children:["容器题必须用 Compose 顶层的 ",(0,d.jsx)(e.code,{children:"x-mode"})," 显式声明形态，缺失时平台拒绝保存题目："]}),`
`,(0,d.jsxs)(e.table,{children:[(0,d.jsx)(e.thead,{children:(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.th,{children:(0,d.jsx)(e.code,{children:"x-mode"})}),(0,d.jsx)(e.th,{children:"说明"})]})}),(0,d.jsxs)(e.tbody,{children:[(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.td,{children:(0,d.jsx)(e.code,{children:"pod"})}),(0,d.jsxs)(e.td,{children:["所有 service 合并进同一个 Pod，共享网络命名空间，容器间用 ",(0,d.jsx)(e.code,{children:"127.0.0.1"})," 通信"]})]}),(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.td,{children:(0,d.jsx)(e.code,{children:"vpc"})}),(0,d.jsx)(e.td,{children:"每个 service 一个 Pod，挂在自定义网段上，需要静态 IP"})]})]})]}),`
`,(0,d.jsxs)(e.p,{children:[(0,d.jsx)(e.code,{children:"pod"})," 形态不允许自定义网段，",(0,d.jsx)(e.code,{children:"vpc"})," 形态要求每个 service 都选网段并填 IP。",(0,d.jsx)(e.code,{children:"vpc"})," 形态下单个 service 可以再声明 ",(0,d.jsx)(e.code,{children:"x-isvm: true"})," 变成虚拟机。"]}),`
`,(0,d.jsxs)(e.h2,{id:"基础要求",children:[(0,d.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#基础要求",children:"#"}),"基础要求"]}),`
`,(0,d.jsxs)(e.table,{children:[(0,d.jsx)(e.thead,{children:(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.th,{children:"要求"}),(0,d.jsx)(e.th,{children:"说明"})]})}),(0,d.jsxs)(e.tbody,{children:[(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.td,{children:"Kubernetes"}),(0,d.jsx)(e.td,{children:"动态靶机由 Kubernetes 调度"})]}),(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.td,{children:"命名空间"}),(0,d.jsxs)(e.td,{children:[(0,d.jsx)(e.code,{children:"k8s.namespace"})," 必须存在，Helm 部署时为 Release namespace"]})]}),(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.td,{children:"RBAC"}),(0,d.jsxs)(e.td,{children:["应用需要创建/删除 Pod、Service、NetworkPolicy、Job、Multus、Kube-OVN 和 KubeVirt ",(0,d.jsx)(e.code,{children:"VirtualMachine"})," 相关资源的权限"]})]}),(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.td,{children:"镜像拉取"}),(0,d.jsx)(e.td,{children:"集群节点必须能拉取题目镜像、流量捕获镜像和 FRP 镜像"})]}),(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.td,{children:"存储"}),(0,d.jsxs)(e.td,{children:["题目附件、流量文件、动态附件依赖 ",(0,d.jsx)(e.code,{children:"/app/data"})," 数据卷"]})]}),(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.td,{children:"可选网络组件"}),(0,d.jsx)(e.td,{children:"VPC 模式需要 Kube-OVN 和 Multus CNI，VM 模式额外需要 KubeVirt"})]})]})]}),`
`,(0,d.jsxs)(e.h2,{id:"pod-网络模式",children:[(0,d.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#pod-网络模式",children:"#"}),"Pod 网络模式"]}),`
`,(0,d.jsxs)(e.p,{children:["在「题目管理」创建 ",(0,d.jsx)(e.code,{children:"pods"})," 类型，使用容器配置编辑器或 YAML 模式保存以下示例："]}),`
`,(0,d.jsx)(d.Fragment,{children:(0,d.jsx)(e.pre,{className:"shiki css-variables",tabIndex:"0",lang:"yaml",children:(0,d.jsxs)(e.code,{children:[(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"x-mode"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" pod"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"services"}),(0,d.jsx)(e.span,{children:":"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"  web"}),(0,d.jsx)(e.span,{children:":"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"    image"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" nginx:alpine"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"    cpus"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" 0.5"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"    mem_limit"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" 128m"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"    ports"}),(0,d.jsx)(e.span,{children:":"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"      - "}),(0,d.jsx)(e.span,{children:'"80:80"'})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"    x-volumes"}),(0,d.jsx)(e.span,{children:":"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"      - "}),(0,d.jsx)(e.span,{children:"path"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" /usr/share/nginx/html/flag.txt"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"        content"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" static{hello}"})]})]})})}),`
`,(0,d.jsxs)(e.p,{children:["这里的 ",(0,d.jsx)(e.code,{children:"80:80"})," 指定容器服务端口，对外端口由平台分配，启动后请使用页面显示的访问地址。题目需使用已构建的镜像；平台支持的 Compose 配置不包含 ",(0,d.jsx)(e.code,{children:"build"})," 和宿主机本地卷。"]}),`
`,(0,d.jsxs)(e.p,{children:["Pod 模式的所有容器在同一个 Kubernetes Pod 中运行，容器之间通过 ",(0,d.jsx)(e.code,{children:"localhost:port"}),`
通信。出网策略对这个 Pod 内的所有容器统一生效，默认拒绝全部出站，配置方式见`,(0,d.jsx)(e.a,{href:"/admin/challenges.html",children:"网络策略"}),"。"]}),`
`,(0,d.jsx)(e.p,{children:"适用场景："}),`
`,(0,d.jsxs)(e.ul,{children:[`
`,(0,d.jsx)(e.li,{children:"简单 Web、Pwn、Misc 服务"}),`
`,(0,d.jsx)(e.li,{children:"多个辅助容器需要共享本地网络"}),`
`,(0,d.jsx)(e.li,{children:"不需要为每个容器配置静态 IP"}),`
`]}),`
`,(0,d.jsx)(r.P,{type:"tip",title:"Tip",children:(0,d.jsxs)(e.p,{children:[`
容器间不应依赖 Docker Compose 的服务名访问，应使用 `,(0,d.jsx)(e.code,{children:"localhost"}),"。"]})}),`
`,(0,d.jsxs)(e.h2,{id:"vpc-网络模式",children:[(0,d.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#vpc-网络模式",children:"#"}),"VPC 网络模式"]}),`
`,(0,d.jsx)(e.p,{children:"VPC 模式适合需要多子网、静态 IP、网络隔离或模拟内网拓扑的题目。平台会基于 Kube-OVN 和 Multus 为队伍创建独立网络资源。"}),`
`,(0,d.jsxs)(e.p,{children:["VPC 形态在 Compose 顶层写 ",(0,d.jsx)(e.code,{children:"x-mode: vpc"}),"，每个 service 都要选一个已定义的网段并填静态 IP。"]}),`
`,(0,d.jsx)(e.p,{children:"使用 VPC 模式前需要："}),`
`,(0,d.jsxs)(e.ul,{children:[`
`,(0,d.jsx)(e.li,{children:"安装 Kube-OVN"}),`
`,(0,d.jsx)(e.li,{children:"安装 Multus CNI"}),`
`]}),`
`,(0,d.jsx)(r.P,{type:"tip",title:"Tip",children:(0,d.jsx)(e.p,{children:`
须为每个容器配置静态 IP，容器间通信通过配置的 IP 进行访问`})}),`
`,(0,d.jsxs)(e.p,{children:["VPC 模式下使用了同一 subnet 的容器默认互通，跨 subnet 的容器需要在「网络策略」中勾选允许互通，配置方式见",(0,d.jsx)(e.a,{href:"/admin/challenges.html",children:"网络策略"}),`。
渗透靶场用网段上的 `,(0,d.jsx)(e.code,{children:"x-peers"})," 声明互通，平台据此同时放行路由与策略，详见",(0,d.jsx)(e.a,{href:"/guide/features/range.html",children:"渗透靶场"}),"。"]}),`
`,(0,d.jsxs)(e.h2,{id:"kubevirt-vm-模式",children:[(0,d.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#kubevirt-vm-模式",children:"#"}),"KubeVirt VM 模式"]}),`
`,(0,d.jsxs)(e.p,{children:["KubeVirt VM 模式用于把某个 ",(0,d.jsx)(e.code,{children:"docker-compose.yaml"})," service 按 KubeVirt ",(0,d.jsx)(e.code,{children:"VirtualMachine"}),` 创建，而不是创建普通 Kubernetes
Pod。`]}),`
`,(0,d.jsxs)(e.p,{children:["在 Compose 中为 service 设置 ",(0,d.jsx)(e.code,{children:"x-isvm: true"})," 启用 VM 模式，并按下表填写："]}),`
`,(0,d.jsxs)(e.p,{children:["VM 模式只在 ",(0,d.jsx)(e.code,{children:"x-mode: vpc"})," 形态下可用，写 ",(0,d.jsx)(e.code,{children:"x-isvm: true"})," 的 service 按虚拟机创建，其余 service 仍是普通容器。"]}),`
`,(0,d.jsxs)(e.table,{children:[(0,d.jsx)(e.thead,{children:(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.th,{children:"字段"}),(0,d.jsx)(e.th,{children:"要求"})]})}),(0,d.jsxs)(e.tbody,{children:[(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.td,{children:(0,d.jsx)(e.code,{children:"networks"})}),(0,d.jsx)(e.td,{children:"必须选择自定义 VPC 网络，不能只使用默认网络"})]}),(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.td,{children:(0,d.jsx)(e.code,{children:"networks.*.ipv4_address"})}),(0,d.jsxs)(e.td,{children:["必填，且必须在对应网络 ",(0,d.jsx)(e.code,{children:"subnet"})," 范围内"]})]}),(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.td,{children:(0,d.jsx)(e.code,{children:"networks.*.mac_address"})}),(0,d.jsx)(e.td,{children:"VM 模式必填，格式必须是合法且单播的 MAC 地址"})]}),(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.td,{children:(0,d.jsx)(e.code,{children:"mem_limit"})}),(0,d.jsx)(e.td,{children:"VM 模式必填，会映射到 VM 内存限制"})]}),(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.td,{children:(0,d.jsx)(e.code,{children:"cpus"})}),(0,d.jsx)(e.td,{children:"可选，会换算为 CPU milli limit"})]}),(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.td,{children:(0,d.jsx)(e.code,{children:"x-boot.bootloader"})}),(0,d.jsxs)(e.td,{children:["可选，只支持 ",(0,d.jsx)(e.code,{children:"bios"})," 或 ",(0,d.jsx)(e.code,{children:"efi"})]})]}),(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.td,{children:(0,d.jsx)(e.code,{children:"x-boot.secure_boot"})}),(0,d.jsxs)(e.td,{children:["可选，仅 ",(0,d.jsx)(e.code,{children:"bootloader: efi"})," 时有意义"]})]}),(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.td,{children:(0,d.jsx)(e.code,{children:"x-cloudinit"})}),(0,d.jsxs)(e.td,{children:["可选，会渲染为 ",(0,d.jsx)(e.code,{children:"CloudInitNoCloud"})," user data"]})]})]})]}),`
`,(0,d.jsx)(e.p,{children:"最小示例："}),`
`,(0,d.jsx)(d.Fragment,{children:(0,d.jsx)(e.pre,{className:"shiki css-variables",tabIndex:"0",lang:"yaml",children:(0,d.jsxs)(e.code,{children:[(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"x-mode"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" vpc"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"services"}),(0,d.jsx)(e.span,{children:":"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"  vm1"}),(0,d.jsx)(e.span,{children:":"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"    image"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" registry.example.com/challenges/vm-web:latest"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"    cpus"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" 0.5"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"    mem_limit"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" 512m"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"    x-isvm"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" true"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"    x-boot"}),(0,d.jsx)(e.span,{children:":"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"      bootloader"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" efi"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"      secure_boot"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" false"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"    x-cloudinit"}),(0,d.jsx)(e.span,{children:":"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"      users"}),(0,d.jsx)(e.span,{children:":"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"        - "}),(0,d.jsx)(e.span,{children:"name"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" ctf"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"          groups"}),(0,d.jsx)(e.span,{children:":"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"            - "}),(0,d.jsx)(e.span,{children:"sudo"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"          sudo"}),(0,d.jsx)(e.span,{children:":"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"            - "}),(0,d.jsx)(e.span,{children:"ALL=(ALL) NOPASSWD:ALL"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"          shell"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" /bin/bash"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"          plain_text_passwd"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" changeme"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"      write_files"}),(0,d.jsx)(e.span,{children:":"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"        - "}),(0,d.jsx)(e.span,{children:"path"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" /etc/motd"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"          content"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" |"})]}),`
`,(0,d.jsx)(e.span,{className:"line",children:(0,d.jsx)(e.span,{children:"            Welcome to CBCTF VM."})}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"    networks"}),(0,d.jsx)(e.span,{children:":"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"      network1"}),(0,d.jsx)(e.span,{children:":"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"        ipv4_address"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" 192.168.0.2"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"        mac_address"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:' "00:00:00:00:01:01"'})]}),`
`,(0,d.jsx)(e.span,{className:"line"}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"networks"}),(0,d.jsx)(e.span,{children:":"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"  network1"}),(0,d.jsx)(e.span,{children:":"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"    ipam"}),(0,d.jsx)(e.span,{children:":"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"      config"}),(0,d.jsx)(e.span,{children:":"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"        - "}),(0,d.jsx)(e.span,{children:"subnet"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" 192.168.0.0/24"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"          gateway"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" 192.168.0.1"})]})]})})}),`
`,(0,d.jsxs)(r.P,{type:"warning",title:"VM 模式注意事项",children:[(0,d.jsxs)(e.p,{children:[`
`,(0,d.jsx)(e.code,{children:"command"}),"、",(0,d.jsx)(e.code,{children:"working_dir"}),"、普通环境变量和 ",(0,d.jsx)(e.code,{children:"x-volumes"})," 不会被注入到 KubeVirt VM，文件与 Flag 通过 ",(0,d.jsx)(e.code,{children:"x-cloudinit.write_files"})," 写入"]}),(0,d.jsxs)(e.p,{children:[(0,d.jsx)(e.code,{children:"x-cloudinit.write_files[*].content"})," 中出现的 ",(0,d.jsx)(e.code,{children:"static{}"}),"、",(0,d.jsx)(e.code,{children:"leet{}"})," 或 ",(0,d.jsx)(e.code,{children:"uuid{}"})," 会被识别为 flag 模板并在启动时替换为实际值"]}),(0,d.jsxs)(e.p,{children:["写在 ",(0,d.jsx)(e.code,{children:"environment"})," 与 ",(0,d.jsx)(e.code,{children:"x-volumes"})," 里的 flag 模板不会注册成题目的 flag，队伍在 guest 里也拿不到它们"]}),(0,d.jsxs)(e.p,{children:[(0,d.jsx)(e.code,{children:"ports"})," 不被使用，虚拟机不可直接暴露端口，访问路径需按题目设计单独设计"]}),(0,d.jsx)(e.p,{children:"VM 必须接入至少一个 VPC 网络"})]}),`
`,(0,d.jsxs)(e.h2,{id:"端口暴露",children:[(0,d.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#端口暴露",children:"#"}),"端口暴露"]}),`
`,(0,d.jsxs)(e.table,{children:[(0,d.jsx)(e.thead,{children:(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.th,{children:"模式"}),(0,d.jsx)(e.th,{children:"说明"})]})}),(0,d.jsxs)(e.tbody,{children:[(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.td,{children:"默认暴露"}),(0,d.jsx)(e.td,{children:"普通 Pod service 创建 Kubernetes Service，并返回可访问端点"})]}),(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.td,{children:"FRP 暴露"}),(0,d.jsxs)(e.td,{children:["当 ",(0,d.jsx)(e.code,{children:"k8s.frp.enabled"})," 为 ",(0,d.jsx)(e.code,{children:"true"})," 时，通过 FRPS 服务端和分配端口暴露普通 Pod service"]})]}),(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.td,{children:"VM service"}),(0,d.jsx)(e.td,{children:"不创建 Service、NodePort、FRP 转发或访问端点"})]})]})]}),`
`,(0,d.jsxs)(e.h2,{id:"流量捕获",children:[(0,d.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#流量捕获",children:"#"}),"流量捕获"]}),`
`,(0,d.jsxs)(e.p,{children:[(0,d.jsx)(e.code,{children:"k8s.capture.enabled"})," 控制是否创建抓包 sidecar，镜像由 ",(0,d.jsx)(e.code,{children:"k8s.capture.image"})," 指定，Helm 对应 ",(0,d.jsx)(e.code,{children:"cbctf.k8s.capture.enabled"})," / ",(0,d.jsx)(e.code,{children:"cbctf.k8s.capture.image"}),"。管理员可在靶机或队伍详情查看并下载抓包产物。关闭后新实例不再挂载抓包所需共享卷，已有实例不会自动重建。"]}),`
`,(0,d.jsxs)(e.h2,{id:"frp-配置",children:[(0,d.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#frp-配置",children:"#"}),"FRP 配置"]}),`
`,(0,d.jsxs)(e.p,{children:["平台不会部署 FRPS。先自行运行 FRPS，再在「系统管理 → Kubernetes」设置启用、服务器地址、控制端口、token 和允许分配的外部端口范围。仓库里的 ",(0,d.jsx)(e.a,{href:"https://github.com/0RAYS/CBCTF/blob/main/example/frp/frps.toml",rel:"noopener noreferrer",target:"_blank",children:"example/frp/frps.toml"})," 是一份最小的 FRPS 服务端配置，部署时把其中的 token 和端口范围换成与平台设置一致的值："]}),`
`,(0,d.jsx)(d.Fragment,{children:(0,d.jsx)(e.pre,{className:"shiki css-variables",tabIndex:"0",lang:"yaml",children:(0,d.jsxs)(e.code,{children:[(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"k8s"}),(0,d.jsx)(e.span,{children:":"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"  frp"}),(0,d.jsx)(e.span,{children:":"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"    enabled"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" true"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"    frpc_image"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" ghcr.io/fatedier/frpc:v0.72.0"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"    nginx_image"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" nginx:latest"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"    frps"}),(0,d.jsx)(e.span,{children:":"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"      - "}),(0,d.jsx)(e.span,{children:"host"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" frps.example.com"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"        port"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" 7000"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"        token"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" replace-with-frps-token"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"        allowed"}),(0,d.jsx)(e.span,{children:":"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"          - "}),(0,d.jsx)(e.span,{children:"from"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" 10000"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"            to"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" 20000"})]}),`
`,(0,d.jsxs)(e.span,{className:"line",children:[(0,d.jsx)(e.span,{children:"            exclude"}),(0,d.jsx)(e.span,{children:":"}),(0,d.jsx)(e.span,{children:" ["}),(0,d.jsx)(e.span,{children:"15000"}),(0,d.jsx)(e.span,{children:"]"})]})]})})}),`
`,(0,d.jsxs)(e.p,{children:["Helm 的层级为 ",(0,d.jsx)(e.code,{children:"cbctf.k8s.frp"}),"。FRPS 服务器的配置和防火墙需允许同一端口池；7000 是控制端口，不是选手访问题目的端口。未启用 FRP 时使用 NodePort，选手网络必须能访问平台返回的节点地址与分配端口。"]}),`
`,(0,d.jsxs)(e.h2,{id:"常见问题",children:[(0,d.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#常见问题",children:"#"}),"常见问题"]}),`
`,(0,d.jsxs)(e.table,{children:[(0,d.jsx)(e.thead,{children:(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.th,{children:"问题"}),(0,d.jsx)(e.th,{children:"排查方向"})]})}),(0,d.jsxs)(e.tbody,{children:[(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.td,{children:"靶机启动失败"}),(0,d.jsx)(e.td,{children:"查看应用日志、任务日志和对应 Kubernetes Pod/Event"})]}),(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.td,{children:"提示权限不足"}),(0,d.jsx)(e.td,{children:"检查 ServiceAccount、ClusterRole、ClusterRoleBinding 是否存在"})]}),(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.td,{children:"镜像拉取失败"}),(0,d.jsxs)(e.td,{children:["检查镜像名、tag、架构、网络、私有仓库凭据和 ",(0,d.jsx)(e.code,{children:"imagePullSecrets"})]})]}),(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.td,{children:"Pod Pending"}),(0,d.jsx)(e.td,{children:"检查节点资源、调度约束、PVC、镜像拉取和资源限制"})]}),(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.td,{children:"VM 创建失败"}),(0,d.jsxs)(e.td,{children:["检查 KubeVirt 是否安装、",(0,d.jsx)(e.code,{children:"virtualmachines"})," RBAC、节点虚拟化能力和 containerDisk 镜像"]})]}),(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.td,{children:"页面没有访问地址"}),(0,d.jsxs)(e.td,{children:["普通 Pod 题检查暴露端口、Service、FRP 配置；VM 题不会由 ",(0,d.jsx)(e.code,{children:"ports"})," 自动生成访问地址"]})]}),(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.td,{children:"VPC/VM 模式失败"}),(0,d.jsx)(e.td,{children:"检查 Kube-OVN、Multus、KubeVirt、静态 IP 和 MAC 地址"})]}),(0,d.jsxs)(e.tr,{children:[(0,d.jsx)(e.td,{children:"靶场节点之间不通"}),(0,d.jsxs)(e.td,{children:["检查这两个网段是否有一侧声明了 ",(0,d.jsx)(e.code,{children:"x-peers"}),"，互通是显式声明的，见",(0,d.jsx)(e.a,{href:"/guide/features/range.html",children:"渗透靶场"})]})]})]})]}),`
`,(0,d.jsxs)(e.h2,{id:"运维建议",children:[(0,d.jsx)(e.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#运维建议",children:"#"}),"运维建议"]}),`
`,(0,d.jsxs)(e.ul,{children:[`
`,(0,d.jsx)(e.li,{children:"为题目容器设置合理 CPU 和内存，避免单个队伍耗尽集群资源"}),`
`,(0,d.jsx)(e.li,{children:"为 VM 题设置更保守的资源限制，并在比赛前压测节点可承载的 VM 数量"}),`
`,(0,d.jsx)(e.li,{children:"比赛前预热镜像和关键靶机，确认普通 Pod 端口、VPC 网络和 KubeVirt VM 启动正常"}),`
`,(0,d.jsx)(e.li,{children:"比赛期间监控 Pod Pending、ImagePullBackOff、OOMKilled 和任务队列积压"}),`
`,(0,d.jsx)(e.li,{children:"比赛结束后清理靶机、检查 PVC 容量并备份必要文件"}),`
`]})]})}function c(){let s=arguments.length>0&&void 0!==arguments[0]?arguments[0]:{},{wrapper:e}={...l.R(),...s.components};return e?(0,d.jsx)(e,{...s,children:(0,d.jsx)(i,{...s})}):i(s)}c.__RSPRESS_PAGE_META={},c.__RSPRESS_PAGE_META["guide%2Ffeatures%2Fcontainer.md"]={toc:[{id:"形态声明",text:"形态声明",depth:2},{id:"基础要求",text:"基础要求",depth:2},{id:"pod-网络模式",text:"Pod 网络模式",depth:2},{id:"vpc-网络模式",text:"VPC 网络模式",depth:2},{id:"kubevirt-vm-模式",text:"KubeVirt VM 模式",depth:2},{id:"端口暴露",text:"端口暴露",depth:2},{id:"流量捕获",text:"流量捕获",depth:2},{id:"frp-配置",text:"FRP 配置",depth:2},{id:"常见问题",text:"常见问题",depth:2},{id:"运维建议",text:"运维建议",depth:2}],title:"动态靶机",headingTitle:"动态靶机",frontmatter:{title:"动态靶机",description:"说明 CBCTF 动态容器、Pod 模式、VPC 模式、端口转发和 KubeVirt VM 靶机。"}},n.d(e,{},{default:c})}}]);