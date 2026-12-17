# CBCTF

Helm Charts

The chart renders `.Values.cbctf` into `/app/config.yaml`, kept in a Secret because it carries the database and cache passwords. Change default passwords before production use.

These fields are deployment-only:

- PostgreSQL connection: `database.postgres.*`
- Cache and task queue connection: `valkey.*` in the generated `/app/config.yaml`,
  populated from `valkey.*` (see below)
- Gin listen address and port: `gin.host`, `gin.port`
- Runtime shared PVC: `{namespace}-shared-volume`, named after the namespace
- Runtime ServiceAccount: `{namespace}-runtime`, named after the namespace

Runtime settings are seeded only once and subsequently read from the database. Changing Helm values does not overwrite saved settings; use the system settings page and restart initialized components when needed. The Deployment uses one replica with `Recreate`, not a rolling update.

## Startup order and probes

The platform connects to PostgreSQL and Valkey while starting and exits when
either is unreachable. An init container holds the Pod until both accept
connections, so the app starts against a ready database instead of
crash-looping through the kubelet backoff. It gives up after five minutes.

Liveness probes the HTTP port every 5 seconds and readiness every 3 seconds;
`startupProbe` still gates both until the platform finished its startup.

## Valkey

The cache and Asynq task queue are deployed by the upstream
[Valkey chart](https://valkey.io/valkey-helm/), pulled in as a chart dependency.
This repository no longer contains Redis templates; `valkey.*` values are that
chart's own, so its documentation covers everything beyond the defaults below.

```bash
helm repo add valkey https://valkey.io/valkey-helm/
helm dependency build chart/
```

`helm dependency build` is required before `helm template` or `helm install` from
this directory. The chart release workflow resolves the dependencies itself.

| Value | Purpose |
| --- | --- |
| `valkey.enabled` | Deploy the bundled Valkey; `false` requires `valkey.externalHost` |
| `valkey.externalHost` | External server address, used verbatim without the release namespace |
| `valkey.password` | Password written into the platform configuration; required for an external server, and when `valkey.auth.usersExistingSecret` supplies the bundled credentials |
| `valkey.auth.aclUsers.default.password` | Inline password for the bundled instance, and the single source the platform configuration reads |
| `valkey.service.port` | Service port, also used for the external server |
| `valkey.persistence.*` | `enabled`, `size`, `storageClass`, `accessModes`, `keepOnUninstall` |

The defaults keep `appendonly yes`, so queued Asynq work survives a Pod
replacement, and mark the volume `helm.sh/resource-policy: keep`. The chart
refuses to render `persistence.enabled: false` while `persistence.size` is still
set, so clearing the size is part of switching persistence off.

Everything the Valkey chart supports beyond the defaults is available, notably
`valkey.replica.*` with Sentinel, `valkey.tls.*`, `valkey.metrics.*`,
`valkey.networkPolicy`, `valkey.podDisruptionBudget` and `valkey.extraConfig`.

## PostgreSQL

The database is deployed by the upstream
[Bitnami postgresql chart](https://github.com/bitnami/charts/tree/main/bitnami/postgresql),
declared as a dependency under the alias `postgres`, so the bundled resources are
named `<release>-postgres`. Every `postgres.*` value except `enabled` and
`externalHost` is that chart's own; its README covers replication, TLS, the
metrics exporter and backups.

| Value | Purpose |
| --- | --- |
| `postgres.enabled` | Deploy the bundled PostgreSQL; `false` requires `postgres.externalHost` |
| `postgres.externalHost` | External server address, used verbatim without the release namespace |
| `postgres.auth.database` / `username` / `password` | Database and application role created on first boot |
| `postgres.primary.persistence.*` | `enabled`, `size`, `storageClass` |
| `postgres.primary.extendedConfiguration` | Appended to the generated `postgresql.conf` |
| `postgres.service.ports.postgresql` | Service port, also used for the external server |
| `postgres.global.imagePullSecrets` | Pull secrets for the bundled database Pod, because the subchart renders it |

The bundled image is `bitnami/postgresql:latest`: Bitnami publishes only the
`latest` tag and digest tags for its freely available images. `latest` follows
the newest major, so an upgrade can start a newer PostgreSQL major against an
existing data directory; back up the PVC first, pin `postgres.image.tag` to a
digest, or run an external database when the major has to stay fixed. The
application role is not a superuser, so `CREATE EXTENSION pg_trgm` is skipped
with a warning unless the operator creates the extension with the `postgres`
superuser whose password is in the rendered Secret.

A release that still ran the chart's own PostgreSQL StatefulSet cannot be upgraded
in place: delete that StatefulSet and its claim `data-<release>-postgres-0`
before the upgrade, the Bitnami chart starts from an empty data directory.

## Outbound proxy

The platform asks the image registries which digest a tag points to, and a
registry the cluster cannot reach leaves every image of it in the state
"registry unreachable". `proxy.*` points the platform Pod at a proxy that
reaches the registries.

| Value | Purpose |
| --- | --- |
| `proxy.httpProxy` | Proxy for plain HTTP requests of the platform Pod |
| `proxy.httpsProxy` | Proxy for HTTPS requests; the registry lookups are HTTPS, and an empty value falls back to `proxy.httpProxy` |
| `proxy.noProxy` | Hosts that bypass the proxy; the defaults keep the loopback and the in-cluster service names out of it |

The proxy covers the platform Pod only: the runtime workloads pull their images
through the kubelet, which uses the proxy configuration of the node.

## Storage and external services

- Disable `postgres.enabled` / `valkey.enabled` and set the corresponding `externalHost` to use external services. Hostnames and IPs are used verbatim; credentials and ports remain under `auth` and `service.ports.postgresql` / `service.port`.
- Disabling the bundled PostgreSQL's persistence uses `emptyDir`; so does `valkey.persistence.enabled: false` together with an empty `valkey.persistence.size`. Their data is lost on Pod replacement.
- The shared PVC is always named `{namespace}-shared-volume` and the runtime ServiceAccount `{namespace}-runtime`. The backend resolves both by name, so they are not configurable.
- The platform stores its data in `/app/data` on the shared PVC and writes the daily log files to `/app/logs` on a separate `emptyDir` volume.
- `imagePullSecrets` applies to the chart-managed application Pod. The bundled Valkey and PostgreSQL are rendered by their upstream charts and read `valkey.imagePullSecrets` (plus `valkey.global.*`) and `postgres.global.imagePullSecrets` instead. The runtime workloads the backend creates — victims, generators, FRPC pods and the image jobs — run under the ServiceAccount `cbctf.runtimeServiceAccountName` (`{namespace}-runtime`), which carries the same pull secrets and mounts no token.
- `cbctf.k8s.image_pull_secret` names a Secret of the release namespace that the operator provides. The backend reads it to resolve the digests the registries serve, and the Role grants access to that Secret alone. The only Secret the chart creates holds the application configuration; the named Secret also joins the pull secrets of the application Pod and of the runtime ServiceAccount.
- The `cbctf.log.level` / `cbctf.log.save` values are gone; the application always records at `DEBUG` and the admin log page filters by level. The daily files under `/app/logs` live on an `emptyDir` and vanish with the Pod, like the container output; archive `/app/logs` or collect container output for long-term retention.
- `cbctf.geocity_db.url` seeds the GeoLite2-City download URL used by the `UpdateGeoCityDB` cron job. The default points at the jsDelivr `geolite2-city` package; leaving it empty disables scheduled updates while manual upload remains available. Change it later from the admin system settings page, because saved settings win over Helm values.
- Changing `postgres.auth.password` does not change the password inside an already initialized PostgreSQL data directory.

`cbctf.gin.pprof.allow_ips` controls the IP/CIDR sources allowed to access `/debug/pprof/*`. Keep it limited to loopback or trusted operator networks in production.

`cbctf.database.postgres.sslmode` is a boolean value.

- `false` maps to PostgreSQL DSN `sslmode=disable`
- `true` maps to PostgreSQL DSN `sslmode=require`

## Kubernetes RBAC

The application runs a startup SelfSubjectAccessReview check and exits if required Kubernetes permissions are missing. Namespaced runtime permissions are granted by a **Role + RoleBinding only in the
release namespace**. The ClusterRole/ClusterRoleBinding retain only namespace GET
(restricted to the release namespace), node discovery, self-access reviews and
Kube-OVN cluster-scoped resources. No wildcard permissions are used. The backend's
self-check uses separate resource/subresource fields for `pods/log`.

The combined runtime permissions are:

| API group | Resources | Verbs |
| --- | --- | --- |
| core | `pods` | `create`, `get`, `list`, `watch`, `delete`, `deletecollection` |
| core | `pods/log` | `get` |
| core | `services` | `create`, `list`, `delete` |
| core | `configmaps` | `create`, `get`, `list`, `watch`, `delete`, `deletecollection` |
| core | `persistentvolumeclaims` | `get` |
| core | `namespaces` | `get` |
| core | `nodes` | `list` |
| `batch` | `jobs` | `create` |
| `networking.k8s.io` | `networkpolicies` | `create`, `deletecollection` |
| `discovery.k8s.io` | `endpointslices` | `deletecollection` |
| `authorization.k8s.io` | `selfsubjectaccessreviews` | `create` |
| `k8s.cni.cncf.io` | `network-attachment-definitions` | `create`, `get`, `deletecollection` |
| `kubevirt.io` | `virtualmachines` | `create`, `get`, `list`, `watch`, `deletecollection` |
| `kubevirt.io` | `virtualmachineinstances` | `get`, `list`, `watch` |
| `kubeovn.io` | `subnets` | `create`, `get`, `deletecollection` |
| `kubeovn.io` | `vpcs` | `create`, `get`, `list`, `watch`, `delete`, `deletecollection` |
| `kubeovn.io` | `ips` | `deletecollection` |

## Scheduling rollout notes (0.0.24)

- Upgrade the chart RBAC and backend together. Older binaries self-check subresources
  incorrectly and cannot use the namespace-name-restricted GET rule reliably.
- Cluster-scoped Kube-OVN deletecollection cannot be confined by label in RBAC. Use a
  dedicated platform namespace/cluster and keep the application SA out of challenge
  Pods; the backend also validates deletion selectors.
- `startupProbe` defaults to a five-minute initialization allowance. Override it for
  large DB migrations; liveness/readiness are gated until startup succeeds.
- `terminationGracePeriodSeconds` defaults to 120. HTTP drains for at most 30 seconds,
  and task workers have a 30-second shutdown allowance. Running cron/DB operations
  can still extend shutdown; this is not a hard bound on the entire process.
- Start/stop workers use a separate PostgreSQL advisory-lock pool. Budget additional
  connections (up to the same configured maximum as the task query pool). Direct or
  session-pooled PostgreSQL is required; transaction-mode PgBouncer is unsupported.
- A process crash can still leave pending resources; inspect the admin diagnostics and
  reconcile explicitly. This release does not implement a durable DB/queue outbox.
