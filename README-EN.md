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

CBCTF is a CTF competition platform maintained by [0RAYS](https://github.com/0RAYS), built with Go and natively
orchestrated on Kubernetes. It supports dynamic attachment generation, dynamic container distribution, hybrid
container/VM deployments, and network penetration scenario construction.

<img src="docs/docs/public/img/homepage.png" width="100%" alt="Homepage" />

## Features

### Challenge Types

| Type                             | Description                                                                                   |
|----------------------------------|-----------------------------------------------------------------------------------------------|
| **Static**                       | All teams share the same attachment and flag                                                  |
| **Dynamic Attachment**           | Containers generate unique attachments per team, each with a different flag                   |
| **Dynamic Container · Pod Mode** | Multiple containers share one Pod network; containers communicate via `localhost`             |
| **Dynamic Container · VPC Mode** | Each container runs in its own Pod with static IP assignment. Ideal for penetration scenarios |

Each challenge supports multiple flags, each scored independently.

<img src="docs/docs/public/img/challenges.png" width="100%" alt="Challenge List" />

### Flag Types

The flag prefix can be customized in event settings (default: `CBCTF`):

| Type     | Raw Value                | Actual Flag                                   |
|----------|--------------------------|-----------------------------------------------|
| `static` | `static{this_is_a_flag}` | `CBCTF{this_is_a_flag}`                       |
| `leet`   | `leet{this_is_a_flag}`   | `CBCTF{ThiS-ls_4-fIaG}`                       |
| `uuid`   | `uuid{}`                 | `CBCTF{1301ea62-ccd2-4543-b663-993f87b6d44a}` |

### Platform Capabilities

- **Dynamic Scoring** — 1st/2nd/3rd blood earn an additional 5% / 3% / 1% of the challenge score
- **Frp Port Forwarding** — Container port tunneling with original client IP preserved
- **SMTP Email Verification** — Registration confirmation and password recovery
- **Writeup Management** — Collection and bulk download support
- **OAuth / OIDC** — Third-party authentication with automatic user group assignment
- **Platform Branding** — Global configuration for logo, name, theme color, etc.
- **Online Settings** — Manage runtime settings in the admin panel; changes apply on save or after a restart, depending on the setting
- **Route Rate Limiting** — Adjust API rate limits per route in the admin panel, effective immediately after saving
- **Webhook** — GET / POST
- **Internationalization (i18n)** — Multi-language interface support
- **Prometheus Metrics** — Full runtime metric exposure
- **Valkey Cache / Task Queue** + **PostgreSQL Storage** + **NFS Network Storage**

<img src="docs/docs/public/img/dashboard.png" width="100%" alt="Admin Dashboard" />
<img src="docs/docs/public/img/contest.png" width="100%" alt="Contest" />
<img src="docs/docs/public/img/leaderboard-1.png" width="100%" alt="Leaderboard" />
<img src="docs/docs/public/img/leaderboard-2.png" width="100%" alt="Leaderboard (Chart)" />
<img src="docs/docs/public/img/contest-settings.png" width="100%" alt="Contest Settings" />
<img src="docs/docs/public/img/settings.png" width="100%" alt="System Settings" />
<img src="docs/docs/public/img/branding.png" width="100%" alt="Branding" />
<img src="docs/docs/public/img/log.png" width="100%" alt="Logs" />

## Getting Started

- **Deploy the platform**: follow the [Quick Start](docs/docs/guide/start/quick-start.mdx) to prepare Kubernetes and install with Helm.
- **Organize a contest**: use the [Contest Management guide](docs/docs/admin/contests.md) to create a contest, add challenges, and check participant access.
- **Participate**: follow the [Player Guide](docs/docs/guide/features/playing.md) for email verification, teams, and challenges.

These guides are currently available in Chinese.

## Dynamic Containers

### Network Modes

Choose the network mode in the challenge's Compose configuration:

| Mode    | Declaration                    | Description                                                            |
|---------|--------------------------------|------------------------------------------------------------------------|
| **Pod** | `x-mode: pod`                  | All services share one Pod; containers can communicate directly        |
| **VPC** | `x-mode: vpc`                  | Kube-OVN VPC network isolation; one Pod per service, IP addresses must be assigned manually |

### Configuration Examples

**Pod Mode**

```yaml
x-mode: pod
services:
  web:
    image: nginx:alpine
    x-isvm: false
    ports:
      - "80:80"
```

> Full example: [example/pods/pod/docker-compose.yaml](example/pods/pod/docker-compose.yaml)

**VPC Mode (with KubeVirt VM)**

```yaml
x-mode: vpc
services:
  web:
    # Use a bootable containerDisk image
    image: registry.example.com/challenges/vm-web:v1
    mem_limit: 512m
    x-isvm: true
    x-boot:
      bootloader: efi
      secure_boot: false
    x-cloudinit:
      users:
        - name: root
    networks:
      vpc:
        ipv4_address: 192.168.1.10
        mac_address: "00:00:00:00:01:01"
networks:
  vpc:
    ipam:
      config:
        - subnet: 192.168.1.0/24
          gateway: 192.168.1.1
```

> Full example: [example/pods/vpc/docker-compose.yaml](example/pods/vpc/docker-compose.yaml)

<img src="docs/docs/public/img/docker-compose.png" width="100%" alt="Container Config" />
<img src="docs/docs/public/img/vm.png" width="100%" alt="Virtual Machine" />
<img src="docs/docs/public/img/victims-1.png" width="100%" alt="Victim List" />
<img src="docs/docs/public/img/victims-2.png" width="100%" alt="Victim Detail" />

## Dynamic Attachment

Containerized generation on Kubernetes. Upload a Python script and the platform runs it in an isolated environment to
produce a unique attachment for each team.

**Preparing a generator:**

- Container must include `sleep` and `unzip`
- Script must be located at `/root/run.sh <team_id> <base64_encoded_flags>`
- Output must be written to `/root/mnt/attachments/{id}.zip`
- Pin an image version or digest to keep the environment consistent throughout the contest

> Full example (RSA crypto challenge): [example/dynamic/README.md](example/dynamic/README.md)

## Kubernetes Dependencies

Dynamic containers and dynamic attachments require the following components:

| Component                                                        | Purpose                            |
|------------------------------------------------------------------|------------------------------------|
| [Kube-OVN](https://kubeovn.github.io/docs/stable/start/prepare/) | VPC network isolation              |
| [Multus CNI](https://github.com/k8snetworkplumbingwg/multus-cni) | Multiple network interface support |
| [KubeVirt](https://kubevirt.io/)                                 | VirtualMachine support             |

## License

This project is licensed under the [GNU Affero General Public License v3.0](LICENSE).
