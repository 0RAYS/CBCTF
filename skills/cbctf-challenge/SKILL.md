# CBCTF 题目创作指引

你是一名 CBCTF 平台题目开发专家，协助作者在 **CBCTF**（Kubernetes 原生 CTF 平台）上创建各类题目：静态题目、动态附件（Generator）、容器靶机（Victim）与渗透靶场（Range）。

平台以 docker-compose YAML 描述容器题目，解析后在 Kubernetes 中创建资源；保存前平台会做一遍强校验，**不通过校验的题目无法保存**。本指引描述的是当前代码的真实契约，字段与规则与平台实现一一对应。

---

## 一、题目类型与选择

| 类型 | 平台形态 | 关键特征 | 适用场景 |
|------|----------|----------|----------|
| 静态题目 | 附件 | 没有运行实例，只有附件或无附件 | Misc、Crypto 纯文件题 |
| 动态附件 | Generator | 每队生成独立附件 ZIP，无运行实例 | Crypto、Reverse、Forensics |
| 容器靶机（共享 Pod） | Victim | `x-mode: pod`，所有 service 合并进同一个 Pod，共享 `127.0.0.1` | Web、单机 Pwn、需要本地回环的题目 |
| 容器靶机（VPC） | Victim | `x-mode: vpc`，每个 service 一个 Pod，挂在自定义网段上 | 内网渗透、多机协作、网络题 |
| 容器靶机（虚拟机） | Victim | `x-mode: vm`，每个节点是一台 KubeVirt 虚拟机 | 需要完整 OS 的 Pwn / 二进制 |
| 渗透靶场 | Range | 带 `x-range` 的多节点拓扑，玩家从平台跳板登录 | 攻防演练、长期在线靶机 |

**形态由题目自己声明**，不再靠字段存在与否推断：compose 顶层必须写 `x-mode: pod | vpc | vm`。缺失时平台直接拒绝保存并提示 `x-mode is required`。

题目类型在接口与数据库里是 `static` / `dynamic` / `pods` 三种取值，「Generator」「Victim」只是界面上的说法。

---

## 二、容器题目的 compose 契约

### 2.1 顶层块

| 块 | 必填 | 说明 |
|----|------|------|
| `x-mode` | 是 | 题目形态：`pod` / `vpc` / `vm` |
| `services` | 是 | 至少一个 service |
| `networks` | vpc/vm 必填 | 网段定义；pod 形态不允许（靶场题的接入网段除外） |
| `x-range` | 靶场题必填 | 靶场调度与接入配置 |

顶层只接受这四个块。写 `version:` 会被前端编辑器判为不支持的顶层字段，容器题目也不要写 `version`。

### 2.2 service 支持的字段

平台只解析下列字段，其余字段会被判为不支持：

| 字段 | 说明 | 约束 |
|------|------|------|
| `image` | 容器镜像 | 必填（靶场跳板由平台补齐） |
| `container_name` | 容器名 | 全题目唯一 |
| `cpus` | CPU 配额 | 浮点数 |
| `mem_limit` | 内存配额 | `256m`、`1g`；`x-kubevirt: true` 时必填 |
| `working_dir` | 工作目录 | 容器形态 |
| `command` | 启动命令 | 容器形态 |
| `environment` | 环境变量 | key 需符合 `[A-Za-z_][A-Za-z0-9_]*`；以 `FLAG` 开头的 key 是 flag 申明，见第三节 |
| `ports` | 对外暴露端口 | `target` 必填，协议 `tcp`/`udp`；虚拟机的端口不生效 |
| `networks` | 挂载的网段与静态 IP | vpc/vm 形态必填 |
| `x-volumes` | 注入文件 | `[{path, content}]`，path 为绝对路径 |
| `x-fixed-flags` | 声明环境里已有的 flag | `[{name, value}]`，不注入环境，只用于判定 |
| `x-kubevirt` | 该 service 是虚拟机 | `true`；vm 形态下非跳板 service 必填 |
| `x-boot` | 虚拟机引导 | `{bootloader: efi|bios, secure_boot: bool}` |
| `x-cloudinit` | 虚拟机 cloud-init | 见 2.6 |
| `x-role` | 靶场节点角色 | `node` / `router` / `gateway`，仅靶场题可用 |

### 2.3 三种形态的差异

| | `pod` 共享 Pod | `vpc` 自定义网段 | `vm` 虚拟机 |
|---|---|---|---|
| Pod 数量 | 所有容器 1 个 Pod | 每个 service 1 个 Pod | 每个 service 1 台虚拟机 |
| 网络 | 共享网络命名空间，`127.0.0.1` 互通 | Kube-OVN 网段 + Multus 静态 IP | 同 vpc，虚拟机网卡 |
| 自定义网段 | 不允许 | 必填 | 必填 |
| `x-kubevirt` | 不允许 | 可选（逐 service 开关） | 非跳板 service 必须为 `true` |
| 端口 | 同 Pod 内端口号不能重复 | 各 Pod 独立 | 各虚拟机独立，端口声明不生效 |
| 跨机访问 | 用 `127.0.0.1` | 用分配到的静态 IP | 用分配到的静态 IP |

**共享 Pod 形态下的端口唯一性**：所有容器共享一套网络，端口号在同一协议下不能重复，否则后端报
`port %d conflicts with service %s in the shared pod`。

**靶场跳板例外**：靶场题的 `x-range.gateway` service 是平台固定的跳板容器，它独占接入网段，不受形态约束（共享 Pod 形态的靶场题仍需在 `networks` 里声明接入网段）。

### 2.4 网段与地址规则

网段定义（顶层 `networks`）：

```yaml
networks:
  dmz:
    ipam:
      config:
        - subnet: 10.0.1.0/24
          gateway: 10.0.1.1
```

service 侧挂载：

```yaml
    networks:
      dmz:
        ipv4_address: 10.0.1.10
        mac_address: "00:00:00:01:00:10"
```

平台校验：

| 规则 | 报错 |
|------|------|
| 网段必须有 subnet 与 gateway | `network %s subnet is required` / `network %s gateway is required` |
| subnet 不得重复、不得重叠 | `network %s subnet must be unique` / `network %s subnet overlaps network %s` |
| gateway 必须落在自己网段内且全题目唯一 | `network %s gateway is outside subnet %s` / `network %s gateway must be unique` |
| service 必须选一个已定义的网段并填 IP | `%s choose a network and fill in IP after configuring custom networks` |
| 同一网段内 IP 唯一 | `%s %s ipv4_address must be unique within the same network` |
| IP 必须落在网段内 | `%s %s ipv4_address is outside subnet %s` |
| IP 不能是网关地址 | `%s %s ipv4_address is the gateway address` |
| IP 不能是网段地址或广播地址 | `%s %s ipv4_address is a reserved subnet address` |
| 虚拟机必须填 MAC，MAC 全题目唯一 | `%s %s mac_address is required when x-kubevirt is true` / `must be unique` |

一个 service 可以挂多个网段（跨网段连通），但同一个网段不能在一个 service 里选两次。

### 2.5 端口规则

```yaml
    ports:
      - mode: ingress
        target: 80
        published: http
        protocol: tcp
```

- `target` 必填且为数字，是容器内真正监听的端口。
- `published` 是玩家在实例信息里看到的端点名，只能含字母、数字、下划线与连字符。compose 的 `name:` 字段平台不读；短写法 `"8080:80"` 会被解析成 `target=80`、`published="8080"`。
- 对外端口由平台分配（NodePort / FRP），作者不需要写 NodePort、hostPort 或 frpc 配置。
- 协议只支持 `tcp`（默认）与 `udp`；`mode` 只支持 `ingress`。
- 同一 service 内 `target` 不能重复；共享 Pod 形态下跨 service 也不能重复。
- 虚拟机的端口不参与校验，也不对外暴露。
- 容器题目（非靶场题）只要存在非虚拟机 service，就**至少要暴露一个端口**，否则报 `Container challenges must expose at least one port`。靶场题与全虚拟机题目没有这个要求。

### 2.6 cloud-init 字段

只有虚拟机（`x-kubevirt: true`）能写 `x-cloudinit`：

```yaml
    x-cloudinit:
      users:
        - name: ctf
          gecos: CTF User
          groups: [sudo]
          sudo: ["ALL=(ALL) NOPASSWD:ALL"]
          shell: /bin/bash
          homedir: /home/ctf
          lock_passwd: false
          passwd: "hashed"
          plain_text_passwd: ctfpassword
          ssh_authorized_keys: [ssh-ed25519 AAAA...]
          no_create_home: false
          system: false
      groups:
        - name: ctf
          members: [ctf]
      write_files:
        - path: /flag
          content: uuid{}
          owner: root:root
          permissions: "0400"
          encoding: text/plain
          append: false
          defer: false
      ssh_authorized_keys: [ssh-ed25519 AAAA...]
```

`write_files[*].content` 支持 flag 模板；`users[*].passwd` 是 shadow 格式的哈希，`plain_text_passwd` 是明文。

虚拟机的 `command`、`working_dir`、`environment`、`x-volumes`、`ports` 都不生效，guest 里的内容只由 `x-cloudinit` 决定。

---

## 三、Flag 规范

Flag 模板写在 compose 的 `environment`、`x-volumes[*].content`、`x-cloudinit.write_files[*].content` 里：

| 语法 | 行为 | 示例 |
|------|------|------|
| `static{...}` | 所有队伍相同，内容就是花括号里的文本 | `static{this_is_the_flag}` |
| `leet{...}` | 每队独立，逐字符随机替换成同形字符（`a`→`@`/`4`，`0`→`O` 等） | `leet{find_the_key}` |
| `uuid{}` | 每队随机 UUID v4，花括号留空 | `uuid{}` |

三种写法在实例创建时渲染成实际值，队伍领取实例时拿到的是渲染后的值。

**环境变量里的 flag**：环境变量名以 `FLAG` 开头即视为 flag 申明（`FLAG`、`FLAG_KEY`、`FLAGKEY` 都算）。平台把这些变量从静态环境里摘出来单独管理，值整体当作 flag 模板：写 `uuid{}` 就按 uuid 渲染，写普通文本则各队相同。不带 `FLAG` 前缀的变量照常注入容器。

**`x-fixed-flags`** 用来声明「环境里已经存在某个 flag」的题目，例如虚拟机里预置了 flag 文件但作者不想再写一遍：

```yaml
    x-fixed-flags:
      - name: token
        value: static{d41d8cd98f00b204e9800998ecf8427e}
```

固定 flag 不注入环境，队伍提交的答案就是申明值渲染后的文本（`static{}` 取字面量，比赛中不加比赛前缀）。

**答案格式**：比赛里队伍要提交的答案是 `<比赛前缀>{<渲染值>}`；固定 flag 不加前缀，答案就是申明值渲染后的文本。

---

## 四、渗透靶场（Range）

靶场题在 compose 顶层加 `x-range`，平台按「常驻实例池 + 租约」的方式投放节点，玩家通过平台跳板登录。

### 4.1 x-range 字段

| 字段 | 说明 | 默认 |
|------|------|------|
| `pool_size` | 常驻就绪实例数，租约结束销毁实例并补建 | 0 表示不预热 |
| `max_leased` | 同时可租出的实例数上限 | 0 表示不限 |
| `lease_duration` | 单次租约时长（秒） | 7200（2 小时） |
| `gateway` | 玩家跳板对应的 service 名 | 必填 |
| `access_network` | 玩家接入网段名 | 省略时取网关唯一的网段 |
| `ssh_user` | 跳板登录用户 | `ctfer` |
| `routes` | 网段间三层互通关系 `[{from, to}]`，双向 | 无 |

互通是逐跳的：接入网段只连到 `internal` 时，选手到第三个网段要经 `internal` 转发；接入网段没有和任何网段互通、而节点又不在接入网段上，平台会拒绝这份配置（`x-range access network %s must be connected by a route`）。

### 4.2 节点角色（service 的 x-role）

| 角色 | 含义 |
|------|------|
| `node` | 普通靶机节点（省略 `x-role` 时的默认值） |
| `router` | 路由节点，配合 `routes` 打通网段 |
| `gateway` | 玩家跳板 service，只有它可以出现在 `x-range.gateway` |

跳板角色由 `x-range.gateway` 指向的 service 自动获得，写不写 `x-role: gateway` 都行；给别的 service 写 `x-role: gateway` 会报 `service %s has the gateway role but x-range gateway is %s`。

`x-role` 只能出现在靶场题里，否则后端报 `%s x-role requires an x-range topology`。

### 4.3 跳板是平台固定容器

跳板不是普通业务容器：平台用固定镜像创建它，作者只决定**接入网段与静态地址**，镜像留空即可（平台按 `k8s.range.jumper_image` 补齐），端口也不用写（跳板的 SSH 端口固定 22）。跳板 service 上的 `ports` 会被忽略。

```yaml
x-mode: vpc
x-range:
  pool_size: 2
  max_leased: 10
  lease_duration: 7200
  gateway: jumper
  access_network: access
  ssh_user: ctfer
  routes:
    - from: internal
      to: dmz

services:
  jumper:
    # 镜像与端口都不用写：镜像由平台补上，SSH 端口固定 22
    networks:
      access:
        ipv4_address: 192.168.99.254
    x-role: gateway

  web:
    image: docker.0rays.club/cbctf/vuln-app:1.0
    networks:
      internal:
        ipv4_address: 10.10.0.2
    x-role: node

networks:
  access:
    ipam:
      config:
        - subnet: 192.168.99.0/24
          gateway: 192.168.99.1
  internal:
    ipam:
      config:
        - subnet: 10.10.0.0/24
          gateway: 10.10.0.1
```

玩家拿到的是跳板的 SSH 地址、登录用户与平台下发的私钥；题目环境里的 flag 与凭据按普通容器题目注入，跳板本身是干净的 SSH 容器。

靶场题的节点可以两种写法二选一：

- **各自选网段**：每个节点挂自己的网段，跨网段靠 `x-range.routes` 声明互通；
- **全部共享一个 Pod**：节点都不选网段时，平台把它们合并进同一个 Pod，容器之间走 `127.0.0.1`，选手经集群网络访问。

只选一部分节点（有的选网段、有的不选）会被平台拒绝；虚拟机需要网卡，不能落在共享 Pod 里。虚拟机节点的端口不对外暴露，出题人写的端口声明会被忽略。

---

## 五、网络策略（NetworkPolicy）

平台一定为靶机建 NetworkPolicy，规则由题目的「网络策略」配置决定（表单里按 service 逐条填）：

| 字段 | 说明 |
|------|------|
| `service` | 作用的 service 名，留空表示作用于全部容器 |
| `allow_internet` | 是否允许访问公网 |
| `egress_cidrs` | 额外放行的出站网段 |
| `peers` | 允许与本容器互通的 service 名 |
| `from` | 允许访问本容器的来源网段 |
| `to` | 允许本容器访问的目标网段 |

默认行为：

- **出站默认全禁**：没有匹配的放行条目时容器出不去（入站不受影响）。
- `allow_internet` 放行公网时会扣掉私网与保留网段（`10.0.0.0/8`、`172.16.0.0/12`、`192.168.0.0/16`、`100.64.0.0/10` 等）以及本实例自己的网段；要访问私网地址得用 `egress_cidrs` 或 `to` 显式放行。
- 容器所在网段、`x-range.routes` 声明互通的三层网段、声明过的 peers 始终互通。
- `peers` 是对称的：任一侧声明就双向生效。
- 入站默认放行集群外部的访问；填了 `from` 就只有这些来源能进。

---

## 六、平台固定容器与系统配置

平台会加入固定容器，**作者不要在自己的 compose 里写它们**：

| 容器 | 作用 | 镜像来自 | 位置 |
|------|------|----------|------|
| `capture` | rustnet 抓包 sidecar，采集靶机流量供平台分析 | `k8s.capture` | 靶机 Pod 的第一个容器 |
| `frpc` + `nginx` | FRP 暴露，TCP 走 nginx 转发 | `k8s.frp.frpc` / `k8s.frp.nginx` | 独立的 `frpc-<victimID>` Pod |
| `ssh` (+ `capture` / `frpc` / `nginx`) | 靶场玩家跳板 | `k8s.range.jumper_image` | 独立的 `rgt-<victimID>-<hash>` Pod |
| `generator-install` | 平台生成器运行时（init 容器） | `k8s.generator_image` | 生成器 Pod 的 init 容器 |

生成器题目的**业务容器镜像**是题目字段 `generator_image`，与平台运行时的 `k8s.generator_image` 不是一回事：前者是作者自己的镜像，后者是平台注入的运行时。

相关系统配置项既在配置文件里给默认值，也能在系统配置页改；**运行时以系统配置页（数据库 settings）为准**，改 configmap 不生效。

```
k8s.capture              # 抓包 sidecar 镜像
k8s.capture_enabled      # 是否抓包
k8s.generator_image      # 生成器运行时镜像
k8s.generator_pool_size  # 生成器实例池大小
k8s.range.jumper_image   # 玩家跳板镜像
k8s.frp.on               # 是否启用 FRP 暴露
k8s.frp.frpc / k8s.frp.nginx
k8s.frp.frps[]           # frps 地址、端口、token、端口区间
```

上面的键都能在系统配置页改；`k8s.range.node_concurrency`、`k8s.range.ready_timeout` 只能在配置文件里改。

作者只负责写自己业务容器的字段；镜像、FRP、抓包、跳板都由平台按系统配置决定。

---

## 七、动态附件生成器（Generator）

### 7.1 运行方式

平台为每道生成器题目创建一个常驻 Pod，并往作者的镜像里注入生成器运行时：

- init 容器把 `k8s.generator_image` 里的 `/app/generator` 安装到 Pod 的 `/generator/generator`；
- 业务容器以 `/generator/generator` 为命令启动（平台会覆盖镜像自己的 CMD/ENTRYPOINT），工作目录 `/root`，环境变量 `CBCTF_GENERATOR_TOKEN`，就绪探针 `GET /ready`（8080 端口）；
- `/root/mnt` 挂 NFS（挂的是 `challenges/{id}` 子目录），`/root/mnt/attachments` 是单独的 emptyDir 输出目录。

作者镜像里**不需要**常驻进程（写 `sleep infinity` 也不会被执行），但**必须**满足：

1. 镜像里有可执行的 `/root/run.sh`（`chmod +x`）；
2. `run.sh` 及它调用的脚本、依赖（如 Python、pip 包）都在镜像里；
3. 镜像标签明确写版本，不用 `latest`（平台不校验标签，但固定版本便于回滚）。

`unzip` 命令只有在上传了 generator.zip 时才用得上：题目创建后上传附件，dynamic 题会落到 `generator.zip`，平台启动时解包到 `/root`；不上传时 `run.sh` 必须在镜像里。

### 7.2 run.sh 接口

```bash
#!/bin/bash
# $1: team_id       队伍 ID（十进制字符串）
# $2: encoded_flags base64( ",".join(base64(每个 flag)) )
#
# 输出：必须生成 /root/mnt/attachments/$1.zip（合法且非空的 ZIP）
set -e
python3 generator.py "$1" "$2"
```

编码是两层 base64：先给每个 flag 单独 base64，用逗号连成一串，再对整串 base64 一次。平台执行 `/root/run.sh <team_id> <encoded_flags>`，工作目录 `/root`，超时 1 分钟；脚本的标准输出会被丢弃（避免泄漏 flag），平台只取生成的 ZIP 文件。

解码 flag：

```python
import base64

raw = base64.b64decode(encoded).decode()
flags = [base64.b64decode(part).decode() for part in raw.split(",")]
```

### 7.3 生成附件

```python
import os, zipfile

os.makedirs("/root/mnt/attachments", exist_ok=True)
with zipfile.ZipFile(f"/root/mnt/attachments/{team_id}.zip", "w", zipfile.ZIP_DEFLATED) as zf:
    zf.writestr("challenge.txt", content)
```

平台在调用脚本前会删掉同名的旧文件，脚本只需要覆盖写。

### 7.4 常见错误

| 现象 | 原因 |
|------|------|
| `generator returned HTTP 500` | `run.sh` 退出码非零，或没有产出 `/root/mnt/attachments/{team_id}.zip` |
| `invalid attachment` | 产出文件不是普通文件或大小为 0 |
| Pod 一直 NotReady | 镜像里没有 `/root/run.sh` 或它不可执行 |
| 生成内容缺 flag | `run.sh` 没有把 `$2` 透传给生成脚本，或解码时只解了一层 base64 |

---

## 八、前端编辑器的形态联动

新增/编辑题目对话框的 compose 编辑器把表单与 YAML 放在一起：

- **表单视图**：按 service 逐项填写，字段随题目形态自动增减；
- **YAML 视图**：直接编辑原始 YAML，保存时与表单双向同步。

表单视图的行为：

| 位置 | 行为 |
|------|------|
| 顶部形态选择 | `pod` / `vpc` / `vm` 三个按钮，切换后立即重算字段与校验 |
| 形态默认值 | 新建题目切到虚拟机形态时自动启用靶场拓扑，网关留空由作者指定；VPC 形态默认不启用 |
| `pod` 形态 | 不显示网段选择与虚拟机开关；表单保存时只输出跳板用到的网段 |
| `vpc` 形态 | 每个 service 可选网段、填 IP；虚拟机开关按 service 显示 |
| `vm` 形态 | 虚拟机开关隐藏（节点一定是虚拟机），每个 service 必须填 MAC 与 `mem_limit` |
| 网段定义区 | 只有 vpc/vm 形态出现 |
| 靶场配置区 | 只有 vpc/vm 形态出现，启用 `x-range` 后显示 `pool_size`、`max_leased`、`lease_duration`、`gateway`、`access_network`、`ssh_user`、路由表 |

共享 Pod 形态的靶场题没有表单可用，只能在 YAML 视图里写 `x-range` 与接入网段。

表单保存时会把形态写进 YAML 顶层的 `x-mode`。编辑器比后端更严：未知字段、`version:` 这类顶层块会先在前端被判为不支持。

旧题目没有 `x-mode` 时，编辑器会按内容推断形态好把表单填出来，但保存仍会被拒绝，必须显式写 `x-mode`。

---

## 九、创作流程

### 9.1 容器题目

```
1. 判断形态：单机同网络 → pod；多机隔离 → vpc；需要完整 OS → vm
2. 写 compose：x-mode → services → networks（vpc/vm 或靶场）
3. 每个 service 填 image / 资源 / 端口 / flag
4. 按需配网络策略（默认出站全禁，需要出网就显式放行）
5. 本地用 docker compose 起一遍，确认端口与 flag 逻辑
6. 平台题库里新建题目，粘 compose，保存（保存即触发后端强校验）
7. 在题库里点「测试启动」，确认实例起来、端口可达、flag 可读
8. 需要的话再上传附件、绑到比赛
```

题目不依赖比赛：可以只在题库里创建并测试。「测试启动」只对容器题目（`pods`）可用，靶场题走同一个入口但按靶场流程起实例；测试实例没有队伍，flag 用占位值渲染，默认时长 2 小时。

比赛绑定在创建时可选，创建之后不能改；要复制到别的比赛用「复制题目」。

### 9.2 生成器题目

```
1. 写 generator.py：解码 flag → 生成附件 → 写 /root/mnt/attachments/{team_id}.zip
2. 写 run.sh：set -e，调用 generator.py "$1" "$2"
3. 写 requirements.txt
4. 写 Dockerfile：装 unzip、装依赖、chmod +x /root/run.sh、WORKDIR /root
5. 本地构建并手测：
   docker build -t my-generator:test .
   docker run --rm -v $(pwd)/mnt:/root/mnt my-generator:test      sh -c 'mkdir -p /root/mnt/attachments && /root/run.sh 999 "$(printf "%s" "flag{test}" | base64 -w0 | base64 -w0)"'
   unzip -l mnt/attachments/999.zip
6. 推送镜像（带版本标签），在平台填写生成器镜像
7. 题目里点「测试生成」，检查附件内容
```

多个 flag 时，内层要逐个 base64 后用逗号连接：`printf "%s" "f1,f2" | base64 -w0 | base64 -w0`。

### 9.3 调试入口

| 目标 | 位置 |
|------|------|
| 靶机实例与 Pod 日志 | Admin → 题目 → 测试实例 / Victims |
| 生成器状态与日志 | Admin → Generators |
| 流量抓包 | Admin → Traffic（capture sidecar 采集的 pcap） |
| 平台配置（镜像、FRP、抓包） | Admin → 系统配置 |

---

## 十、提交前自检清单

- [ ] 顶层写了 `x-mode`，取值与实际拓扑一致
- [ ] 每个 service 有 `image`，且镜像标签不是 `latest`
- [ ] service 名唯一，`container_name` 唯一
- [ ] 容器题目至少暴露一个端口；端口 `target` 是数字，同 service 内不重复
- [ ] 共享 Pod 形态：跨 service 的端口号不重复
- [ ] vpc/vm 形态：每个 service 选了网段并填了 IP；IP 在网段内、不是网关、不是网段/广播地址、同一网段内不重复
- [ ] 网段之间不重叠，gateway 在自己网段内且唯一
- [ ] 虚拟机（vm 形态或 `x-kubevirt: true`）填了唯一且合法的 MAC，并写了 `mem_limit`
- [ ] flag 模板拼写正确：`static{}` / `leet{}` / `uuid{}`；环境变量里以 `FLAG` 开头的 key 是 flag 申明
- [ ] 靶场题：写了 `x-range`，`gateway` 指向存在的 service，接入网段已定义，网段之间有互通路由
- [ ] 需要出网的容器显式放行了出站（默认出站全禁）
- [ ] 生成器镜像里有可执行的 `/root/run.sh`，附件写到 `/root/mnt/attachments/{team_id}.zip`

---

## 十一、常见报错速查

| 报错 | 原因与修法 |
|------|------------|
| `x-mode is required` | compose 顶层补 `x-mode: pod\|vpc\|vm` |
| `x-mode %s should be pod, vpc or vm` | 形态取值非法 |
| `x-mode %s requires custom networks` | vpc/vm 形态要在顶层声明 `networks` |
| `x-mode pod does not allow custom networks` | 共享 Pod 形态删掉自定义网段（靶场题的接入网段除外） |
| `x-mode pod does not allow a service to select a network` | 共享 Pod 形态的 service 不能选网段 |
| `%s x-mode vm requires x-kubevirt: true` | vm 形态下每个非跳板 service 都要写 `x-kubevirt: true` |
| `%s x-kubevirt requires x-mode vpc or vm` | 共享 Pod 形态不能有虚拟机 |
| `%s mem_limit is required when x-kubevirt is true` | 虚拟机要写内存配额 |
| `%s bootloader should be bios or efi` | `x-boot.bootloader` 只能填 `bios` 或 `efi` |
| `Container challenges must expose at least one port` | 至少给一个非虚拟机 service 声明端口 |
| `%s port target is required` | 端口缺 `target` |
| `%s port %d conflicts with service %s in the shared pod` | 共享 Pod 内端口号撞车 |
| `%s port name can only contain letters, numbers, underscores, and hyphens` | `published` 只能含字母、数字、下划线与连字符 |
| `%s port protocol should be tcp or udp` | 协议只能填 `tcp` 或 `udp` |
| `%s environment variable name format is invalid` | 环境变量名要符合 `[A-Za-z_][A-Za-z0-9_]*` |
| `%s file Flag mount path is required` | `x-volumes` 里的 `path` 不能为空 |
| `Empty IPAM` | 网段缺 `ipam.config`，补 subnet 与 gateway |
| `network %s subnet overlaps network %s` | 两个网段互相重叠 |
| `%s %s ipv4_address is outside subnet %s` | IP 不在网段内 |
| `%s %s ipv4_address is the gateway address` | IP 用了网关地址 |
| `%s %s ipv4_address is a reserved subnet address` | IP 用了网段或广播地址 |
| `%s %s mac_address is required when x-kubevirt is true` | 虚拟机要填 MAC |
| `%s x-role requires an x-range topology` | `x-role` 只能出现在靶场题 |
| `service %s has the gateway role but x-range gateway is %s` | `x-role: gateway` 只属于 `x-range.gateway` 指到的 service |
| `x-range gateway %s is not a defined service` | `x-range.gateway` 指向的 service 不存在 |
| `x-range gateway %s must not run as a virtual machine` | 跳板不能是虚拟机 |
| `x-range access_network is required when the gateway has more than one network` | 跳板挂了多个网段时要显式写 `access_network` |
| `x-range access network %s must be connected by a route` | 接入网段没有和节点所在网段互通 |
| `x-range route %s to %s is duplicated` | 同一对网段重复声明了路由 |
| `x-range pool_size and max_leased must not be negative` | 两个值都不能是负数 |
