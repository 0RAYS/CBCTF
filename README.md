<div align="center">

# CBCTF

**基于 Kubernetes 的现代化 CTF 竞赛平台**

[![Go Version](https://img.shields.io/badge/Go-1.27+-00ADD8?style=flat-square&logo=go&logoColor=white)](https://golang.org)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev)
[![Kubernetes](https://img.shields.io/badge/Kubernetes-1.20+-326CE5?style=flat-square&logo=kubernetes&logoColor=white)](https://kubernetes.io)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18+-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org)
[![Valkey](https://img.shields.io/badge/Valkey-7.2+-DC382D?style=flat-square&logo=valkey&logoColor=white)](https://valkey.io)
[![License](https://img.shields.io/badge/License-AGPL%20v3-597ef7?style=flat-square)](LICENSE)

[English](README-EN.md) · 简体中文

</div>

---

CBCTF 是由 [0RAYS](https://github.com/0RAYS) 维护、基于 Go 构建并原生运行在 Kubernetes 上的 CTF 竞赛平台。平台覆盖出题、办赛、参赛和赛后复盘的完整流程，支持静态题、动态附件题、动态容器题和虚拟机靶机，以及多 Flag 计分、队伍管理、作弊检测、流量回放与在线运维配置。

<img src="docs/docs/public/img/homepage.png" width="100%" alt="首页" />

## 功能特性

### 题目类型

| 类型 | 说明 |
| --- | --- |
| **静态题目** | 所有队伍共用附件，Flag 相同 |
| **动态附件** | 容器为每支队伍独立生成附件，Flag 各不相同 |
| **动态容器 · Pod 模式** | 多个容器共享同一 Pod 网络，容器间通过 `localhost` 通信 |
| **动态容器 · VPC 模式** | 每个容器独立 Pod 并分配静态 IP，适合渗透和网络靶场场景 |
| **虚拟机靶机** | 基于 KubeVirt 运行虚拟机，支持云初始化配置和独立网络 |

每道题目均可配置多个 Flag，每个 Flag 独立计分。

<img src="docs/docs/public/img/challenges.png" width="100%" alt="题目列表" />

### Flag 类型

Flag 前缀可在赛事设置中自定义（默认 `CBCTF`）：

| 类型 | 原始值 | 实际 Flag |
| --- | --- | --- |
| `static` | `static{this_is_a_flag}` | `CBCTF{this_is_a_flag}` |
| `leet` | `leet{this_is_a_flag}` | `CBCTF{ThiS-ls_4-fIaG}` |
| `uuid` | `uuid{}` | `CBCTF{1301ea62-ccd2-4543-b663-993f87b6d44a}` |

### 平台能力

- **动态计分**：支持静态、线性和对数计分曲线，一二三血额外获得题目分值的 5% / 3% / 1%
- **网络与流量**：FRP 端口转发保留原始客户端 IP，支持网络策略、渗透靶场拓扑、流量捕获回放与 Flag 检索
- **作弊检测**：内置共用 IP、跨队 Flag 提交检测，提供证据链和管理员复核流程
- **赛事管理**：题目、比赛、队伍、提交、排行榜、公告、Writeup、提示与批量操作
- **账号与集成**：本地账号、邮箱验证、OAuth2 / OIDC、CAS、RBAC、Webhook 和 SMTP
- **平台品牌化**：Logo、名称、主题色等全局配置
- **在线配置**：在后台维护运行设置和路由频率限制，按配置项要求保存或重启生效
- **运维能力**：镜像预热与检测、生成器与靶机管理、任务队列、定时任务、Prometheus 指标和日志
- **国际化**：中英文界面
- **基础设施**：Valkey 缓存 / 任务队列、PostgreSQL 数据存储与共享网络存储

<img src="docs/docs/public/img/dashboard.png" width="100%" alt="管理后台" />
<img src="docs/docs/public/img/contest.png" width="100%" alt="比赛详情" />
<img src="docs/docs/public/img/leaderboard-1.png" width="100%" alt="排行榜" />
<img src="docs/docs/public/img/leaderboard-2.png" width="100%" alt="排行榜（图表）" />
<img src="docs/docs/public/img/victims-1.png" width="100%" alt="靶机列表" />
<img src="docs/docs/public/img/victims-2.png" width="100%" alt="靶机详情" />
<img src="docs/docs/public/img/docker-compose.png" width="100%" alt="容器配置" />
<img src="docs/docs/public/img/settings.png" width="100%" alt="系统设置" />

## 开始使用

- **部署平台**：按[快速上手](docs/docs/guide/start/quick-start.mdx)准备 Kubernetes 集群，并使用 Helm 安装；完整的集群准备和配置说明见[Helm 部署](docs/docs/deploy/helm.md)。
- **组织比赛**：阅读[比赛管理](docs/docs/admin/contests.md)和[题目管理](docs/docs/admin/challenges.md)，创建比赛、添加题目并检查选手访问。
- **参加比赛**：阅读[选手操作流程](docs/docs/guide/features/playing.md)，完成邮箱验证、组队、初始化题目和提交 Flag。
- **深入了解**：出题格式、动态容器、靶场拓扑、流量分析等功能见[功能指南](docs/docs/guide/features/challenge.md)。

## 文档

| 文档 | 内容 |
| --- | --- |
| [介绍](docs/docs/guide/start/introduction.md) | 平台能力与适用场景 |
| [快速上手](docs/docs/guide/start/quick-start.mdx) | 从集群准备到完成第一场比赛 |
| [集群搭建](docs/docs/deploy/cluster.mdx) | 准备 K3S、Kube-OVN、Multus、KubeVirt 与存储 |
| [Helm 部署](docs/docs/deploy/helm.md) | 安装、配置、持久化与外部数据库 |
| [升级与版本](docs/docs/deploy/release.md) | 选择版本、升级与回滚 |
| [功能指南](docs/docs/guide/features/challenge.md) | 出题、计分、容器、靶场、认证等使用教程 |
| [管理员指南](docs/docs/admin/overview.mdx) | 后台各页面与常用管理流程 |
| [故障排查](docs/docs/deploy/troubleshooting.md) | 常见部署与运行问题 |

## 运行依赖

平台部署在 Kubernetes 集群内，使用 PostgreSQL 18、Valkey 9 和共享存储。动态容器题依赖 Kube-OVN 与 Multus CNI，虚拟机题目额外依赖 KubeVirt；使用 FRP 端口转发时需要自行部署 FRPS。

## 许可证

本项目采用 [GNU Affero General Public License v3.0](LICENSE) 开源协议。
