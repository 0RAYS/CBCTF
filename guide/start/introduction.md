> For AI agents: the complete documentation index is available at /llms.txt, the full documentation bundle is available at /llms-full.txt.

# 介绍

CBCTF 是由 [0RAYS](https://github.com/0RAYS) 维护的 CTF 竞赛平台，原生支持 Kubernetes 编排。平台支持动态附件生成、动态容器分发、容器与虚拟机混合部署以及网络渗透场景构建。

<img src="/img/homepage.png" width="100%" alt="首页" />

## 适用场景

- **线上或线下 CTF 比赛**：从出题、报名、组队、提交到排行榜、公告和 Writeup 的完整流程。
- **动态题目**：每支队伍获得独立的 Flag 与附件，或独立的容器、虚拟机目标。
- **网络渗透与靶场题**：用多容器、多子网和虚拟机组合出可交互的内网拓扑。
- **作弊排查**：结合共用 IP、跨队 Flag 提交、流量捕获和 GeoIP 定位复核可疑行为。

## 题目类型

| 类型 | 说明 |
| - | - |
| **静态题目** | 所有队伍共用附件，Flag 相同 |
| **动态附件** | 容器为每个队伍独立生成附件，Flag 各不相同 |
| **动态容器 · Pod 模式** | 多个容器共享同一个 Pod 网络，通过 `localhost` 通信 |
| **动态容器 · VPC 模式** | 每个容器独立 Pod，使用 Kube-OVN 自定义网段与静态 IP |
| **虚拟机靶机** | 在 VPC 模式中将 service 声明为 KubeVirt 虚拟机 |
| **渗透靶场** | 多个容器、网段和虚拟机组成可按队伍启动的网络拓扑 |

每道题目均可配置多个 Flag，每个 Flag 独立计分。

<img src="/img/challenges.png" width="100%" alt="题目列表" />

## Flag 类型

Flag 前缀可在比赛设置中自定义（默认 `CBCTF`）：

| 类型 | 原始值 | 实际 Flag |
| - | - | - |
| `static` | `static{this_is_a_flag}` | `CBCTF{this_is_a_flag}` |
| `leet` | `leet{this_is_a_flag}` | `CBCTF{ThiS-ls_4-fIaG}` |
| `uuid` | `uuid{}` | `CBCTF{1301ea62-ccd2-4543-b663-993f87b6d44a}` |

## 平台能力

- **动态分值**：支持静态、线性、对数计分曲线和三血奖励。
- **多种题型**：静态题、动态附件、容器题、虚拟机题和渗透靶场。
- **网络与流量**：FRP 端口转发、网络策略、靶机抓包与流量回放。
- **作弊检测**：共用 IP、跨队 Flag 提交等检测与人工复核。
- **赛事管理**：比赛、队伍、提交、排行榜、公告、Writeup、提示和批量操作。
- **认证与集成**：本地账号、邮箱验证、OAuth2 / OIDC、CAS、RBAC、Webhook 和 SMTP。
- **平台运维**：镜像预热与检测、任务队列、定时任务、Prometheus 指标、在线系统设置与中英文界面。

<img src="/img/dashboard.png" width="100%" alt="管理后台" />
<img src="/img/contest.png" width="100%" alt="比赛详情" />
<img src="/img/leaderboard-1.png" width="100%" alt="排行榜" />
<img src="/img/settings.png" width="100%" alt="系统设置" />

## 文档导航

- **部署平台**：按[快速上手](/guide/start/quick-start.md)准备集群、安装平台并创建第一场比赛；集群组件见[K8s 集群搭建](/deploy/cluster.md)，配置项见 [Helm 部署](/deploy/helm.md)。
- **出题与办赛**：阅读[题目管理](/admin/challenges.md)、[比赛管理](/admin/contests.md)和[功能指南](/guide/features/challenge.md)。
- **选手参赛**：阅读[选手操作流程](/guide/features/playing.md)。
- **日常运维**：阅读[工作负载调度](/deploy/workloads.md)、[监控与日志](/admin/monitoring.md)和[故障排查](/deploy/troubleshooting.md)。

## 运行依赖

平台部署在 Kubernetes 集群内，使用 PostgreSQL、Valkey 和支持多节点读写的共享存储。动态容器题额外依赖以下组件：

| 组件 | 用途 |
| - | - |
| [Kube-OVN](https://kubeovn.github.io/docs/stable/start/prepare/) | VPC 题目的网络隔离 |
| [Multus CNI](https://github.com/k8snetworkplumbingwg/multus-cni) | VPC/VM 题目的多网络接口 |
| [KubeVirt](https://kubevirt.io/) | VM 题目的虚拟机调度 |

## 许可证

本项目采用 [GNU Affero General Public License v3.0](https://github.com/0RAYS/CBCTF?tab=AGPL-3.0-1-ov-file) 开源协议。
