<div align="center">

# CBCTF

**A Kubernetes-Native Modern CTF Competition Platform**

[![Go Version](https://img.shields.io/badge/Go-1.27+-00ADD8?style=flat-square&logo=go&logoColor=white)](https://golang.org)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev)
[![Kubernetes](https://img.shields.io/badge/Kubernetes-1.20+-326CE5?style=flat-square&logo=kubernetes&logoColor=white)](https://kubernetes.io)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-18+-4169E1?style=flat-square&logo=postgresql&logoColor=white)](https://www.postgresql.org)
[![Valkey](https://img.shields.io/badge/Valkey-7.2+-DC382D?style=flat-square&logo=valkey&logoColor=white)](https://valkey.io)
[![License](https://img.shields.io/badge/License-AGPL%20v3-597ef7?style=flat-square)](LICENSE)

English · [简体中文](README.md)

</div>

---

CBCTF is a CTF competition platform maintained by [0RAYS](https://github.com/0RAYS), built with Go and natively orchestrated on Kubernetes. It covers the full contest workflow: authoring challenges, running contests, playing, and reviewing results. It supports static challenges, per-team dynamic attachments, dynamic containers and virtual-machine targets, along with multi-flag scoring, teams, cheat detection, traffic replay, and online administration.

<img src="docs/docs/public/img/homepage.png" width="100%" alt="Homepage" />

## Features

### Challenge Types

| Type | Description |
| --- | --- |
| **Static** | All teams share the same attachment and flag |
| **Dynamic Attachment** | A container generates unique attachments per team, each with a different flag |
| **Dynamic Container · Pod Mode** | Multiple containers share one Pod network and communicate via `localhost` |
| **Dynamic Container · VPC Mode** | Each container runs in its own Pod with a static IP, ideal for penetration and network ranges |
| **Virtual Machine Target** | KubeVirt-backed virtual machines with cloud-init configuration and isolated networking |

Each challenge supports multiple flags scored independently.

<img src="docs/docs/public/img/challenges.png" width="100%" alt="Challenge List" />

### Flag Types

The flag prefix is configurable in event settings (default: `CBCTF`):

| Type | Raw Value | Actual Flag |
| --- | --- | --- |
| `static` | `static{this_is_a_flag}` | `CBCTF{this_is_a_flag}` |
| `leet` | `leet{this_is_a_flag}` | `CBCTF{ThiS-ls_4-fIaG}` |
| `uuid` | `uuid{}` | `CBCTF{1301ea62-ccd2-4543-b663-993f87b6d44a}` |

### Platform Capabilities

- **Dynamic Scoring** — static, linear and logarithmic score curves; 1st/2nd/3rd blood earn an additional 5% / 3% / 1% of the challenge score
- **Networking and Traffic** — FRP port forwarding preserving client IPs, network policies, penetration-range topologies, traffic capture with online replay and flag search
- **Cheat Detection** — shared-IP and cross-team flag submission detection with evidence chains and admin review
- **Contest Management** — challenges, contests, teams, submissions, leaderboards, announcements, writeups, hints and bulk actions
- **Accounts and Integrations** — local accounts, email verification, OAuth2 / OIDC, CAS, RBAC, webhooks and SMTP
- **Platform Branding** — global configuration for logo, name, theme color, and more
- **Online Settings** — runtime settings and per-route rate limits managed in the admin panel, applied on save or after a restart as required
- **Operations** — image prewarming and detection, generator and target management, task queues, cron jobs, Prometheus metrics and logs
- **Internationalization** — Chinese and English interface
- **Infrastructure** — Valkey cache / task queue, PostgreSQL storage and shared network storage

<img src="docs/docs/public/img/dashboard.png" width="100%" alt="Admin Dashboard" />
<img src="docs/docs/public/img/contest.png" width="100%" alt="Contest" />
<img src="docs/docs/public/img/leaderboard-1.png" width="100%" alt="Leaderboard" />
<img src="docs/docs/public/img/leaderboard-2.png" width="100%" alt="Leaderboard (Chart)" />
<img src="docs/docs/public/img/victims-1.png" width="100%" alt="Victim List" />
<img src="docs/docs/public/img/victims-2.png" width="100%" alt="Victim Detail" />
<img src="docs/docs/public/img/docker-compose.png" width="100%" alt="Container Config" />
<img src="docs/docs/public/img/settings.png" width="100%" alt="System Settings" />

## Getting Started

- **Deploy the platform**: prepare a Kubernetes cluster and install with Helm following the [Quick Start](docs/docs/guide/start/quick-start.mdx); see [Helm Deployment](docs/docs/deploy/helm.md) for cluster setup and configuration details.
- **Organize a contest**: read [Contest Management](docs/docs/admin/contests.md) and [Challenge Management](docs/docs/admin/challenges.md) to create contests, add challenges and verify participant access.
- **Participate**: follow the [Player Guide](docs/docs/guide/features/playing.md) to verify email, join a team, initialize challenges and submit flags.
- **Go deeper**: see the [Feature Guides](docs/docs/guide/features/challenge.md) for authoring formats, dynamic containers, range topologies and traffic analysis.

The guides are currently available in Chinese.

## Documentation

| Guide | Contents |
| --- | --- |
| [Introduction](docs/docs/guide/start/introduction.md) | Capabilities and use cases |
| [Quick Start](docs/docs/guide/start/quick-start.mdx) | From cluster preparation to the first contest |
| [Cluster Setup](docs/docs/deploy/cluster.mdx) | K3S, Kube-OVN, Multus, KubeVirt and storage |
| [Helm Deployment](docs/docs/deploy/helm.md) | Installation, configuration, persistence and external databases |
| [Upgrades and Versions](docs/docs/deploy/release.md) | Choosing versions, upgrading and rolling back |
| [Feature Guides](docs/docs/guide/features/challenge.md) | Authoring, scoring, containers, ranges and authentication |
| [Admin Guide](docs/docs/admin/overview.mdx) | Admin pages and common workflows |
| [Troubleshooting](docs/docs/deploy/troubleshooting.md) | Common deployment and runtime issues |

## Runtime Dependencies

CBCTF runs on Kubernetes with PostgreSQL 18, Valkey 9 and shared storage. Dynamic container challenges require Kube-OVN and Multus CNI; virtual-machine targets additionally require KubeVirt. FRP port forwarding requires a separately deployed FRPS.

## License

This project is licensed under the [GNU Affero General Public License v3.0](LICENSE).
