> For AI agents: the complete documentation index is available at /llms.txt, the full documentation bundle is available at /llms-full.txt.

# 动态靶机

容器题类型为 `pods`。选手启动题目后，平台会为队伍创建独立的 Kubernetes 资源，并在页面返回可访问端点。管理员可以在后台查看、预热、停止靶机，并下载流量文件。

需要把一整套网络拓扑交给队伍时，可以把容器题配置成[渗透靶场](/guide/features/range.md)。

## 形态声明

容器题必须用 Compose 顶层的 `x-mode` 显式声明形态，缺失时平台拒绝保存题目：

| `x-mode` | 说明                                                 |
| -------- | -------------------------------------------------- |
| `pod`    | 所有 service 合并进同一个 Pod，共享网络命名空间，容器间用 `127.0.0.1` 通信 |
| `vpc`    | 每个 service 一个 Pod，挂在自定义网段上，需要静态 IP                 |

`pod` 形态不允许自定义网段，`vpc` 形态要求每个 service 都选网段并填 IP。`vpc` 形态下单个 service 可以再声明 `x-isvm: true` 变成虚拟机。

## 基础要求

| 要求         | 说明                                                                                          |
| ---------- | ------------------------------------------------------------------------------------------- |
| Kubernetes | 动态靶机由 Kubernetes 调度                                                                         |
| 命名空间       | `k8s.namespace` 必须存在，Helm 部署时为 Release namespace                                            |
| RBAC       | 应用需要创建/删除 Pod、Service、NetworkPolicy、Job、Multus、Kube-OVN 和 KubeVirt `VirtualMachine` 相关资源的权限 |
| 镜像拉取       | 集群节点必须能拉取题目镜像、流量捕获镜像和 FRP 镜像                                                                |
| 存储         | 题目附件、流量文件、动态附件依赖 `/app/data` 数据卷                                                            |
| 可选网络组件     | VPC 模式需要 Kube-OVN 和 Multus CNI，VM 模式额外需要 KubeVirt                                           |

## Pod 网络模式

在「题目管理」创建 `pods` 类型，使用容器配置编辑器或 YAML 模式保存以下示例：

```yaml
x-mode: pod
services:
  web:
    image: nginx:alpine
    cpus: 0.5
    mem_limit: 128m
    ports:
      - "80:80"
    x-volumes:
      - path: /usr/share/nginx/html/flag.txt
        content: static{hello}
```

这里的 `80:80` 指定容器服务端口，对外端口由平台分配，启动后请使用页面显示的访问地址。题目需使用已构建的镜像；平台支持的 Compose 配置不包含 `build` 和宿主机本地卷。

Pod 模式的所有容器在同一个 Kubernetes Pod 中运行，容器之间通过 `localhost:port`
通信。出网策略对这个 Pod 内的所有容器统一生效，默认拒绝全部出站，配置方式见[网络策略](/admin/challenges.md)。

适用场景：

- 简单 Web、Pwn、Misc 服务
- 多个辅助容器需要共享本地网络
- 不需要为每个容器配置静态 IP

:::tip
容器间不应依赖 Docker Compose 的服务名访问，应使用 `localhost`。
:::

## VPC 网络模式

VPC 模式适合需要多子网、静态 IP、网络隔离或模拟内网拓扑的题目。平台会基于 Kube-OVN 和 Multus 为队伍创建独立网络资源。

VPC 形态在 Compose 顶层写 `x-mode: vpc`，每个 service 都要选一个已定义的网段并填静态 IP。

使用 VPC 模式前需要：

- 安装 Kube-OVN
- 安装 Multus CNI

:::tip
须为每个容器配置静态 IP，容器间通信通过配置的 IP 进行访问
:::

VPC 模式下使用了同一 subnet 的容器默认互通，跨 subnet 的容器需要在「网络策略」中勾选允许互通，配置方式见[网络策略](/admin/challenges.md)。
渗透靶场用网段上的 `x-peers` 声明互通，平台据此同时放行路由与策略，详见[渗透靶场](/guide/features/range.md)。

## KubeVirt VM 模式

KubeVirt VM 模式用于把某个 `docker-compose.yaml` service 按 KubeVirt `VirtualMachine` 创建，而不是创建普通 Kubernetes
Pod。

在 Compose 中为 service 设置 `x-isvm: true` 启用 VM 模式，并按下表填写：

VM 模式只在 `x-mode: vpc` 形态下可用，写 `x-isvm: true` 的 service 按虚拟机创建，其余 service 仍是普通容器。

| 字段                        | 要求                                   |
| ------------------------- | ------------------------------------ |
| `networks`                | 必须选择自定义 VPC 网络，不能只使用默认网络             |
| `networks.*.ipv4_address` | 必填，且必须在对应网络 `subnet` 范围内             |
| `networks.*.mac_address`  | VM 模式必填，格式必须是合法且单播的 MAC 地址           |
| `mem_limit`               | VM 模式必填，会映射到 VM 内存限制                 |
| `cpus`                    | 可选，会换算为 CPU milli limit              |
| `x-boot.bootloader`       | 可选，只支持 `bios` 或 `efi`                |
| `x-boot.secure_boot`      | 可选，仅 `bootloader: efi` 时有意义          |
| `x-cloudinit`             | 可选，会渲染为 `CloudInitNoCloud` user data |

最小示例：

```yaml
x-mode: vpc
services:
  vm1:
    image: registry.example.com/challenges/vm-web:latest
    cpus: 0.5
    mem_limit: 512m
    x-isvm: true
    x-boot:
      bootloader: efi
      secure_boot: false
    x-cloudinit:
      users:
        - name: ctf
          groups:
            - sudo
          sudo:
            - ALL=(ALL) NOPASSWD:ALL
          shell: /bin/bash
          plain_text_passwd: changeme
      write_files:
        - path: /etc/motd
          content: |
            Welcome to CBCTF VM.
    networks:
      network1:
        ipv4_address: 192.168.0.2
        mac_address: "00:00:00:00:01:01"

networks:
  network1:
    ipam:
      config:
        - subnet: 192.168.0.0/24
          gateway: 192.168.0.1
```

:::warning\{title="VM 模式注意事项"}
`command`、`working_dir`、普通环境变量和 `x-volumes` 不会被注入到 KubeVirt VM，文件与 Flag 通过 `x-cloudinit.write_files` 写入

`x-cloudinit.write_files[*].content` 中出现的 `static{}`、`leet{}` 或 `uuid{}` 会被识别为 flag 模板并在启动时替换为实际值

写在 `environment` 与 `x-volumes` 里的 flag 模板不会注册成题目的 flag，队伍在 guest 里也拿不到它们

`ports` 不被使用，虚拟机不可直接暴露端口，访问路径需按题目设计单独设计

VM 必须接入至少一个 VPC 网络
:::

## 端口暴露

| 模式         | 说明                                                              |
| ---------- | --------------------------------------------------------------- |
| 默认暴露       | 普通 Pod service 创建 Kubernetes Service，并返回可访问端点                   |
| FRP 暴露     | 当 `k8s.frp.enabled` 为 `true` 时，通过 FRPS 服务端和分配端口暴露普通 Pod service |
| VM service | 不创建 Service、NodePort、FRP 转发或访问端点                                |

## 流量捕获

`k8s.capture.enabled` 控制是否创建抓包 sidecar，镜像由 `k8s.capture.image` 指定，Helm 对应 `cbctf.k8s.capture.enabled` / `cbctf.k8s.capture.image`。管理员可在靶机或队伍详情查看并下载抓包产物。关闭后新实例不再挂载抓包所需共享卷，已有实例不会自动重建。

## FRP 配置

平台不会部署 FRPS。先自行运行 FRPS，再在「系统管理 → Kubernetes」设置启用、服务器地址、控制端口、token 和允许分配的外部端口范围。仓库里的 [example/frp/frps.toml](https://github.com/0RAYS/CBCTF/blob/main/example/frp/frps.toml) 是一份最小的 FRPS 服务端配置，部署时把其中的 token 和端口范围换成与平台设置一致的值：

```yaml
k8s:
  frp:
    enabled: true
    frpc_image: ghcr.io/fatedier/frpc:v0.72.0
    nginx_image: nginx:latest
    frps:
      - host: frps.example.com
        port: 7000
        token: replace-with-frps-token
        allowed:
          - from: 10000
            to: 20000
            exclude: [15000]
```

Helm 的层级为 `cbctf.k8s.frp`。FRPS 服务器的配置和防火墙需允许同一端口池；7000 是控制端口，不是选手访问题目的端口。未启用 FRP 时使用 NodePort，选手网络必须能访问平台返回的节点地址与分配端口。

## 常见问题

| 问题          | 排查方向                                                                 |
| ----------- | -------------------------------------------------------------------- |
| 靶机启动失败      | 查看应用日志、任务日志和对应 Kubernetes Pod/Event                                  |
| 提示权限不足      | 检查 ServiceAccount、ClusterRole、ClusterRoleBinding 是否存在                |
| 镜像拉取失败      | 检查镜像名、tag、架构、网络、私有仓库凭据和 `imagePullSecrets`                           |
| Pod Pending | 检查节点资源、调度约束、PVC、镜像拉取和资源限制                                            |
| VM 创建失败     | 检查 KubeVirt 是否安装、`virtualmachines` RBAC、节点虚拟化能力和 containerDisk 镜像    |
| 页面没有访问地址    | 普通 Pod 题检查暴露端口、Service、FRP 配置；VM 题不会由 `ports` 自动生成访问地址               |
| VPC/VM 模式失败 | 检查 Kube-OVN、Multus、KubeVirt、静态 IP 和 MAC 地址                           |
| 靶场节点之间不通    | 检查这两个网段是否有一侧声明了 `x-peers`，互通是显式声明的，见[渗透靶场](/guide/features/range.md) |

## 运维建议

- 为题目容器设置合理 CPU 和内存，避免单个队伍耗尽集群资源
- 为 VM 题设置更保守的资源限制，并在比赛前压测节点可承载的 VM 数量
- 比赛前预热镜像和关键靶机，确认普通 Pod 端口、VPC 网络和 KubeVirt VM 启动正常
- 比赛期间监控 Pod Pending、ImagePullBackOff、OOMKilled 和任务队列积压
- 比赛结束后清理靶机、检查 PVC 容量并备份必要文件
