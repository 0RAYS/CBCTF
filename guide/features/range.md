> For AI agents: the complete documentation index is available at /llms.txt, the full documentation bundle is available at /llms-full.txt.

# 渗透靶场

渗透靶场是容器题的一种形态：一整套复杂网络拓扑打包成一个实例，用完即删。出题人只负责设计环境与拓扑，平台负责启停实例并把环境分发给选手。

靶场的调度与普通容器题一致：每队一份实例，按需创建，镜像预热、批量开题、时长与启停都走同一套流程。与普通容器题的区别只有拓扑与入口：

| 维度   |    普通容器题   |        渗透靶场       |
| ---- | :--------: | :---------------: |
| 实例数量 |  每队一份，按需创建 |     每队一份，按需创建     |
| Flag |   写进实例环境   |   写进实例环境，取值按队伍渲染  |
| 对外入口 | 每个暴露端口一个端点 |     入口容器暴露的端口     |
| 使用后  |  停止或超时即销毁  |      停止或超时即销毁     |
| 网络   |  可选 VPC 模式 | 多网段 + 三层互通 + 静态地址 |

## 概念

| 概念   | 载体                        | 说明               |
| ---- | ------------------------- | ---------------- |
| 靶场题  | `challenges.range_config` | 出题人声明的网段互通关系     |
| 靶场实例 | `victims`，`kind=range`    | 一套跑起来的拓扑，归属于一个队伍 |
| 玩家入口 | 题目里的一个普通容器                | 暴露端口，选手从它进入拓扑    |

靶场题没有平台提供的固定跳板。选手怎么进入拓扑由出题人自己决定：写一个普通的入口容器，用普通端口暴露逻辑，平台按普通容器题的规则为它开 NodePort 或 FRP 隧道。入口容器与题目里的其他容器没有区别，镜像、端口、环境变量都由出题人自己写。

拓扑里的节点不需要对外暴露端口，选手在入口容器里横向移动到各个网段即可。

实例用完即销毁，不做回收复用：渗透过程会改环境（留后门、改配置），复用就不再是同一套环境。

## 出题人配置

靶场题仍是 `pods` 类型，在 Compose 顶层用 `x-mode` 声明形态。节点各自选网段时用 `x-mode: vpc`，节点全部共享一个 Pod 时用 `x-mode: pod`。

网段之间的三层互通写在网段自己的 `x-peers` 里，列出它要连的对端网段：

```yaml
x-mode: vpc

services:
  entry:
    image: registry.example.com/challenges/entry:latest
    ports:
      - mode: ingress
        target: 8080
        published: entry
        protocol: tcp
    networks:
      mgmt:
        ipv4_address: 192.168.99.254

  web:
    image: registry.example.com/challenges/web:latest
    networks:
      internal:
        ipv4_address: 10.10.0.2

  db:
    image: registry.example.com/challenges/db:latest
    networks:
      dmz:
        ipv4_address: 10.20.0.2

networks:
  mgmt:
    ipam:
      config:
        - subnet: 192.168.99.0/24
          gateway: 192.168.99.1
    x-peers:
      - internal
  internal:
    ipam:
      config:
        - subnet: 10.10.0.0/24
          gateway: 10.10.0.1
    x-peers:
      - dmz
  dmz:
    ipam:
      config:
        - subnet: 10.20.0.0/24
          gateway: 10.20.0.1
```

`x-peers` 的规则：

| 规则        | 说明                        |
| --------- | ------------------------- |
| 对端网段必须已定义 | 引用未定义的网段会被平台拒绝            |
| 不能指向自己    | 自环没有意义，会被拒绝               |
| 互通是双向的    | 两侧都写时只算一条，平台的路由与策略按一对网段处理 |

互通是逐跳的：`mgmt` 只连到 `internal` 时，选手从 `mgmt` 到 `dmz` 要经 `internal` 转发；没有声明互通的网段之间一律不通。

## 共享 Pod 的节点

节点全都不选网段时，平台把它们合并进同一个 Pod，容器之间共享网络命名空间，形态与普通容器题的共享 Pod 网络一致。共享 Pod 形态没有网段，也就没有 `x-peers`，所有容器在同一个网络命名空间里直接互通。

```yaml
x-mode: pod
services:
  entry:
    image: nginx:alpine
    ports:
      - mode: ingress
        target: 80
        published: entry
        protocol: tcp
  web:
    image: nginx:alpine
```

节点要么各自选网段，要么全部共享一个 Pod，只选一部分的写法会被平台拒绝。虚拟机需要网卡，不能落在共享 Pod 里。

## 虚拟机节点

节点可以是容器，也可以是虚拟机。声明 `x-isvm: true` 的 service 用 KubeVirt 起一台虚拟机，镜像需要是容器磁盘格式的 guest 系统，例如 `quay.io/kubevirt/fedora-cloud-container-disk-demo`。虚拟机节点的端口不对外暴露，选手进入虚拟机的路径是经过入口容器。

guest 里的初始状态由 `x-cloudinit` 声明：

| 字段                    | 作用                          |
| --------------------- | --------------------------- |
| `users` / `groups`    | guest 里的用户、用户组、sudo 权限与登录口令 |
| `write_files`         | 写进 guest 的文件，路径、内容、权限与属主    |
| `ssh_authorized_keys` | guest 用户的公钥                 |

平台按出题人规划的静态地址与路由渲染 cloud-init 的 network-data：网卡按 MAC 匹配，地址与拓扑一致，到互通网段的下一跳是本网段网关。guest 里只有靶场网卡，没有集群默认路由可用，跨网段可达性完全取决于这些静态路由。

写文件的属主由平台放到 cloud-init 的 `runcmd` 里用 `chown` 设置，而不是写进 `write_files`：`write-files` 在部分镜像里先于 `users-groups` 执行，那时目标用户还不存在，cloud-init 会因为改不了属主让整个模块报错，连用户都不会被创建。用户主目录同样会补一次 `chown`，避免被提前建出来的目录留在 root 名下。

三层递进的完整例子：选手先进入入口容器，入口容器落在接入网段上，再从入口容器进对外层的堡垒机，堡垒机给出内网核心机的口令，核心机再给出保险箱的口令，每层只在上一层拿到的网段里可达。

```yaml
x-mode: vpc

services:
  entry:
    image: registry.example.com/challenges/entry:latest
    ports:
      - mode: ingress
        target: 8080
        published: entry
        protocol: tcp
    networks:
      access:
        ipv4_address: 192.168.99.254

  edge:
    image: quay.io/kubevirt/fedora-cloud-container-disk-demo:latest
    x-isvm: true
    x-cloudinit:
      users:
        - name: ctf
          groups: [sudo]
          sudo: ["ALL=(ALL) NOPASSWD:ALL"]
          shell: /bin/bash
          plain_text_passwd: edge-pass
      write_files:
        - path: /home/ctf/hint.txt
          owner: ctf:ctf
          permissions: "0644"
          content: |
            第二层在内网段 10.20.0.0/24,堡垒机 10.20.0.2,用户 ctf,口令 bastion-pass
    networks:
      dmz:
        ipv4_address: 10.10.0.2
        mac_address: "00:00:5e:00:02:01"

  bastion:
    image: quay.io/kubevirt/fedora-cloud-container-disk-demo:latest
    x-isvm: true
    x-cloudinit:
      users:
        - name: ctf
          plain_text_passwd: bastion-pass
      write_files:
        - path: /home/ctf/hint.txt
          owner: ctf:ctf
          permissions: "0644"
          content: |
            核心层 10.30.0.0/24,核心机 10.30.0.2,用户 ctf,口令 vault-pass
    networks:
      core:
        ipv4_address: 10.20.0.2
        mac_address: "00:00:5e:00:03:01"

  vault:
    image: quay.io/kubevirt/fedora-cloud-container-disk-demo:latest
    x-isvm: true
    x-cloudinit:
      users:
        - name: ctf
          plain_text_passwd: vault-pass
      write_files:
        - path: /home/ctf/asset.txt
          owner: ctf:ctf
          permissions: "0644"
          content: |
            内网核心资产:core-asset-9f3a
    networks:
      vault:
        ipv4_address: 10.30.0.2
        mac_address: "00:00:5e:00:04:01"

networks:
  access:
    ipam:
      config:
        - subnet: 192.168.99.0/24
          gateway: 192.168.99.1
    x-peers:
      - dmz
  dmz:
    ipam:
      config:
        - subnet: 10.10.0.0/24
          gateway: 10.10.0.1
    x-peers:
      - core
  core:
    ipam:
      config:
        - subnet: 10.20.0.0/24
          gateway: 10.20.0.1
    x-peers:
      - vault
  vault:
    ipam:
      config:
        - subnet: 10.30.0.0/24
          gateway: 10.30.0.1
```

这份配置里 `dmz` 与 `core` 互通、`core` 与 `vault` 互通，但 `dmz` 与 `vault` 之间没有声明互通，因此两层之间只能一跳一跳地走。

虚拟机起得比容器慢，实例就绪的超时按 `k8s.victim.timeout.vpc` 计。

## 启动与回收

1. 队伍在题目页点「启动」。平台按普通容器题的流程为队伍创建一份实例并排队启动。
2. 实例就绪后平台按普通端口暴露的规则处理入口容器：启用 FRP 时由 frpc 与 nginx 把端口经 frps 对外暴露，未启用 FRP 时开一个 NodePort。
3. 页面返回实例的地址。队伍连进入口容器，再从入口容器进入拓扑。拓扑里的节点本身不对外暴露，选手只能在拓扑内访问它们。
4. 队伍解出该题的全部 flag 后平台销毁该队伍在这道题上的实例；队伍主动停止或实例超时同样销毁实例。

靶场题的实例与普通容器题共用同一套调度：镜像预热、批量开题、时长与启停都走靶机队列，实例时长取比赛批量开题的时长，未指定时为 2 小时，可在题目页延长。靶机列表里标出「靶场」，与容器靶机一起观测。

靶场题也可以在题库里直接测试，不需要比赛和队伍：题库的测试面板起一个专属实例，跑的是题目声明的完整拓扑，就绪后面板给出实例地址。测试实例归属发起测试的管理员，按同样的时长回收。

## Flag 与登录凭据

靶场题的 Flag 落在实例环境里，注入规则与普通容器题一致：

| 绑定方式             | 落点                           |
| ---------------- | ---------------------------- |
| 环境变量             | 节点的容器环境变量                    |
| `x-volumes` 文件   | 挂进容器的文件内容                    |
| `x-cloudinit` 文件 | 写进虚拟机 guest 的文件              |
| `x-flag`         | 只申明环境里已有的 Flag，平台不注入，答案就是申明值 |

取值在队伍创建答案时渲染并写进实例：`static{}` 所有队伍相同，`leet{}` 按队伍变形，`uuid{}` 每队不同。队伍提交的答案与实例环境里看到的文本始终一致。

环境变量的值整体被 flag 覆盖，键必须以 `FLAG` 开头才会被渲染，其它键保持原样；文件内容里的模板是片段替换，前后的普通文本保留。

虚拟机节点没有环境变量与卷挂载，只有 `x-cloudinit` 的 `write_files` 内容会被渲染，写在 `environment` 与 `x-volumes` 里的 flag 模板不会注册成题目的 flag。

登录凭据由出题人自己在环境里安排：入口容器写什么口令、什么密钥，题目环境里就有什么，平台不额外生成。

`x-flag` 用于环境里本来就有 Flag 的场景，例如虚拟机启动脚本自己写出的凭据。申明后平台不注入，队伍提交的答案就是申明值（只支持静态取值，比赛中不加比赛前缀）：

```yaml
x-mode: vpc
services:
  vault:
    image: registry.example.com/challenges/vault:latest
    x-flag:
      - name: vault-token
        value: vault-token-9f3a
    networks:
      vault:
        ipv4_address: 10.30.0.2
```

## 网络拓扑

靶场实例的每个网段是一个 Kube-OVN 子网，每个节点在网段里有一个静态地址。跨网段的可达性由两层机制共同决定：

| 机制            | 作用                                   |
| ------------- | ------------------------------------ |
| 静态路由          | 节点到互通网段的下一跳是本网段的网关（VPC 逻辑路由器）        |
| NetworkPolicy | 闸门在策略层：只有声明互通的网段 CIDR 才会被双向放行，其余一律拒绝 |

平台不给靶场子网设置 ACL，跨网段转发由 VPC 逻辑路由器完成；真正挡住不该互通的方向是平台生成的 NetworkPolicy。删掉 `x-peers` 里的声明后重建实例，节点之间就不再互通。

靶场网段一律以附加网卡的形式接入，默认路由仍属于集群网络，跨网段只依赖上面那条静态路由。因此 Kube-OVN 作主 CNI 或副 CNI 时行为一致，靶场节点也不会因为网络实现不同而改变可达范围。平台在实例就绪前会比对 Pod 各网卡的实际地址，与出题人规划的静态地址不符即判定启动失败，避免拓扑静默跑偏。

## 容量与调参

| 配置                       | 默认值 | 说明                  |
| ------------------------ | --- | ------------------- |
| `k8s.victim.timeout.vpc` | 600 | 实例就绪超时（秒），含 VM 启动时间 |

Helm 对应 `cbctf.k8s.victim.timeout.vpc`。

集群压力由同时运行的实例数决定：每个实例的节点数、CPU 与内存之和乘以同时开题的队伍数就是峰值开销。靶场实例与容器靶机共用同一个启停队列，批量开题时按顺序排队。

## 排查

| 问题            | 排查方向                                                                        |
| ------------- | --------------------------------------------------------------------------- |
| 队伍启动后一直排队     | 实例按需创建，节点多或带虚拟机时启动慢，检查就绪超时与节点资源                                             |
| 入口地址打不开       | 检查入口容器的 Pod 是否就绪；未启用 FRP 时检查 NodePort 是否被节点放行、集群 CNI 是否支持 NodePort 到靶场网段的转发 |
| 节点之间不通        | 检查两个网段是否有一侧声明了 `x-peers`；互通是显式声明的，不是自动的                                     |
| 实例启动失败        | 检查应用日志中的地址校验结果，静态地址没被 CNI 采纳时实例不会进入就绪态                                      |
| Flag 拿不到      | Flag 落在实例环境里，检查节点容器的环境变量、挂载文件与 guest 文件；固定 Flag 核对申明值                       |
| 虚拟机节点起不来      | 查虚拟机 Pod 的 `guest-console-log` 容器日志，guest 的启动过程都在这里                         |
| guest 里用户没建出来 | 查 guest 的 `/var/log/cloud-init.log`，`config-write-files` 报错说明模块顺序与属主声明冲突    |
