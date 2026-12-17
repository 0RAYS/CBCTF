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

CBCTF is a CTF competition platform maintained by [0RAYS](https://github.com/0RAYS) and built for Kubernetes. It covers the full contest workflow: authoring challenges, running contests, playing, and reviewing results. It supports static challenges, per-team dynamic attachments, dynamic containers and virtual-machine targets, along with multi-flag scoring, teams, cheat detection, traffic replay, and online administration.

<img src="docs/docs/public/img/homepage.png" width="100%" alt="Homepage" />

## Quick Start

### Deploy the platform

Prepare a Kubernetes cluster and Helm, then install CBCTF:

```bash
helm repo add cbctf https://cbctf.0rays.club
helm repo update
helm show values cbctf/cbctf > values.yaml
# Adjust values.yaml: set the public URL, allowed origins, hostname and storage
helm upgrade --install cbctf cbctf/cbctf \
  -n cbctf --create-namespace -f values.yaml --wait --timeout 10m
```

Read the generated administrator password from the log:

```bash
kubectl logs -n cbctf deployment/cbctf | grep "Init Admin"
```

See the [Quick Start](docs/docs/guide/start/quick-start.mdx) for cluster prerequisites, Helm values, and initial setup. The guides are currently available in Chinese.

### Run a contest

1. Configure SMTP and the default registration group in the admin panel.
2. Create challenges with flags, attachments, generators or container environments.
3. Create a contest with its schedule, team size and rules, then add challenges.
4. Verify registration, challenge visibility and target access with a regular account before the contest starts.

See [Contest Management](docs/docs/admin/contests.md) and [Challenge Management](docs/docs/admin/challenges.md) (Chinese).

### Play

Players verify their email, create or join a team, initialize challenges, download attachments, start targets and submit flags. See the [Player Guide](docs/docs/guide/features/playing.md) (Chinese).

## Features

- **Challenge types**: static challenges, dynamic attachments generated per team, shared-Pod containers, isolated Kube-OVN VPC containers, and KubeVirt virtual machines.
- **Flags and scoring**: multiple independently scored flags per challenge, static/linear/logarithmic score curves and blood bonuses.
- **Networking and traffic**: FRP port forwarding, network policies and penetration-range topologies; traffic capture with online replay and flag search.
- **Cheat detection**: shared-IP and cross-team flag submissions with evidence chains and admin review.
- **Contest management**: challenges, contests, teams, submissions, leaderboards, announcements, writeups, hints and bulk actions.
- **Accounts and integrations**: local accounts, email verification, OAuth2 / OIDC, CAS, RBAC, webhooks and SMTP.
- **Operations**: image prewarming and detection, generator and target management, task queues, cron jobs, Prometheus metrics, online settings and a bilingual interface.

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
