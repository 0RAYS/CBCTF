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

CBCTF 是由 [0RAYS](https://github.com/0RAYS) 维护的 CTF 竞赛平台，原生运行在 Kubernetes 上。平台覆盖出题、办赛、参赛和赛后复盘的完整流程：支持静态题、动态附件题、动态容器题和虚拟机靶机，也支持多 Flag 计分、队伍管理、作弊检测、流量回放与在线运维配置。

<img src="docs/docs/public/img/homepage.png" width="100%" alt="首页" />

## 快速开始

### 部署平台

准备一个可用的 Kubernetes 集群和 Helm，然后安装 CBCTF：

```bash
helm repo add cbctf https://cbctf.0rays.club
helm repo update
helm show values cbctf/cbctf > values.yaml
# 按需修改 values.yaml，至少设置公开地址、访问来源、域名与存储
helm upgrade --install cbctf cbctf/cbctf \
  -n cbctf --create-namespace -f values.yaml --wait --timeout 10m
```

首次启动后，从日志获取初始管理员密码：

```bash
kubectl logs -n cbctf deployment/cbctf | grep "Init Admin"
```

完整的集群准备、Helm 配置和初始设置步骤见[快速上手](docs/docs/guide/start/quick-start.mdx)。

### 组织比赛

1. 进入管理后台，完成 SMTP 和注册默认分组设置。
2. 在「题目管理」创建题目，配置 Flag、附件、生成器或容器环境。
3. 在「比赛管理」创建比赛，设置时间、队伍人数和规则，并加入题目。
4. 开赛前用普通账号检查报名、题目可见性和靶机访问。

详见[比赛管理](docs/docs/admin/contests.md)和[题目管理](docs/docs/admin/challenges.md)。

### 参加比赛

选手登录后验证邮箱，创建或加入队伍，在比赛页面初始化题目、下载附件、启动靶机并提交 Flag。详见[选手操作流程](docs/docs/guide/features/playing.md)。

## 功能概览

- **多种题型**：静态题、每队独立生成附件的动态题、共享 Pod 网络的容器题、基于 Kube-OVN VPC 的隔离容器题，以及 KubeVirt 虚拟机靶机。
- **多 Flag 与计分**：单题支持多个 Flag 独立计分，支持静态、线性和对数计分曲线与三血奖励。
- **网络与流量**：支持 FRP 端口转发、网络策略和渗透靶场拓扑；可捕获靶机流量并在线回放、检索 Flag。
- **作弊检测**：内置共用 IP、跨队 Flag 提交检测，提供证据链和管理员复核流程。
- **赛事管理**：题目、比赛、队伍、提交、排行榜、公告、Writeup、提示与批量操作。
- **账号与集成**：本地账号、邮箱验证、OAuth2 / OIDC、CAS、RBAC、Webhook 和 SMTP。
- **运维能力**：镜像预热与检测、生成器与靶机管理、任务队列、定时任务、Prometheus 指标、在线系统设置与中英文界面。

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
