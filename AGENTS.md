# AGENTS.md

CBCTF is a Kubernetes-native CTF platform, not a challenge repo: Go/Gin backend plus React frontend embedded into the Go binary.

## Commands

- Frontend build must run before local Go release builds: `cd frontend && pnpm install && pnpm build` creates `frontend/dist/`, which `frontend/dist.go` embeds.
- Backend release build requires Go 1.27.x plus CGO/libpcap: `CGO_ENABLED=1 go build -ldflags="-s -w" -trimpath -o CBCTF .`.
- Docker performs both build stages with Node 24, Go 1.27, `build-base`, and `libpcap-dev`: `docker build -t cbctf .`.
- Frontend uses pnpm 12.26.0: `cd frontend && pnpm dev`, `pnpm lint` (`eslint . --fix`), `pnpm build`.
- Docs use pnpm, not npm: `cd docs && pnpm install && pnpm build`; use `DOCS_BASE=/CBCTF/ pnpm build` for GitHub Project Pages-style subpaths.
- The Helm chart depends on the upstream `valkey` chart (`https://valkey.io/valkey-helm/`). `chart/Chart.lock` is committed but `chart/charts/` is not, so run `helm dependency build chart/` before `helm template`, `helm install`, or `go test ./chart/...`; those tests skip with that instruction when the dependency is absent. The chart release workflow runs `helm dependency build` itself.
- Go tests are committed next to the code they cover (`chart/render_test.go`, `internal/**/*_test.go`); the frontend suite runs with `cd frontend && pnpm test`. Use focused `go test ./...`, `pnpm lint`, and builds only when relevant.
- The backend check runs on a clean checkout: `frontend/dist/.gitkeep` keeps `//go:embed dist/*` compilable, so `go build ./...`, `go vet ./...` and `go test ./...` need no frontend build. `pnpm build` recreates the placeholder.
- `gofmt -l .` and `go mod tidy -diff` print nothing on a healthy tree; `cd docs && pnpm check` validates frontmatter, local links and sidebar entries.

## Language And Dependencies

- A change speaks the language version the project targets: Go 1.27 for the backend, the React 19 / Vite 8 / current browser baseline for the frontend. A construct that a newer release of the language, of the standard library or of a dependency already replaced does not come back.
- The standard library wins over a helper it now provides: `slices` and `maps` over `sort` and hand-written loops, `any` over `interface{}`, `errors.Is` and `errors.As` over comparing error strings, `context` over a background call.
- A dependency is used through its current recommended entry point: React 19 takes `ref` as a prop instead of `forwardRef`, `useEffectEvent` instead of a ref that mirrors state into an effect, `createRoot` instead of the legacy render call.
- A call the toolchain marks as deprecated is replaced in the change that surfaces it, not deferred to a later release.
- The build is the check: `go build ./...` and `go vet ./...` for the backend, `pnpm lint:check` and `pnpm build` for the frontend. A warning about a deprecated call or a chunk that no longer splits is a defect to fix, not noise to ignore.

## Backend

- Entry flow is `main.go` -> `cmd.Cmd()` -> `preInit()` -> `run()` in `cmd/run.go`.
- Startup is intentionally two-phase: config/log/db from file first, then DB-backed system settings reload log/db before Redis, Kubernetes clients, email, webhook, Asynq tasks, cron, and Gin router start.
- Routes are registered centrally in `internal/router/router.go`; per-domain router files call service packages, which use GORM models in `internal/model`.
- An import keeps the name of its package. A rename is only for a name that would collide with another import or a local identifier, and the Kubernetes API groups keep the `corev1` style aliases.
- A route behind the permission check declares its permission in `model.RoutePermissions`. A test pins that table against the registered routes, so a route without a declaration fails the build instead of answering 403 for everybody.
- DB init in `internal/db/db.go` auto-runs `AutoMigrate`, sets join tables, ensures `pg_trgm`, applies the pending migrations, then seeds settings, branding, permissions, roles, groups, cron jobs, admin, and default OAuth providers.
- Asynq workers live in `internal/task`; queue names/concurrency come from `asynq.concurrency` config.
- Kubernetes code assumes either in-cluster config or `k8s.config` kubeconfig, then initializes Kubernetes, Multus NetworkAttachmentDefinition, Kube-OVN, and KubeVirt clients.
- A flag that reaches the database takes its scoring defaults from `model.NewChallengeFlag`. The create, copy and reconcile paths call it instead of spelling the struct out, or the score curve depends on how the flag was born.
- The compose YAML is the source of truth of a pods challenge: the template keeps the volumes and the cloud-init files verbatim, and the flag rows are derived from it. The YAML is restored from the template and never rebuilt from the flag rows, or the content around a flag and the volumes without one are lost.
- A Pod spec that comes from the database can carry no container, so every `Containers[0]` is guarded.
- A victim releases every resource it reserved (FRPS port, VPC) on every error path, or the port stays blocked for the rest of the contest.

## Config And Secrets

- Default config is embedded from `internal/config/default.yaml`; `./CBCTF -c <path>` selects a config file.
- A missing config file aborts startup; the file is merged over the embedded defaults, so it only carries the keys that differ.
- Environment variables do not override config keys.
- Do not commit local runtime material: root `config.yaml`, `admin.yaml`, `docker-compose.yaml`, `build.sh`, `data/`, `logs/`, `uploads/`, and `frontend/dist/*` are gitignored.
- Root `AGENTS.md` applies to the whole repository; subdirectory `AGENTS.md` files apply only inside their directories.

## Data Compatibility And Migration

- Every change considers the data of the deployments that run an older release. A renamed or removed config key, database column, settings key, API field or route needs a migration; the codebase itself only speaks the new shape.
- Migrations live in `internal/migration`, one entry per release that introduces the change. They run at startup in version order, each one once, and the applied versions are recorded in the `cbctf_migrations` table.
- A migration has to be idempotent, because a fresh database runs it as well, and it has to clean up what the new release does not use: dropped columns, tables, indexes, settings keys and stored rows.
- After an upgrade the database looks like the one of a fresh deployment of the same release: no leftover columns, no obsolete settings, no stale indexes. The platform removes the obsolete settings itself, everything else belongs to a migration.
- The startup drops every settings key the running release does not declare, so a renamed key keeps its value only through `migration.RenameSetting`. The removed keys are logged, and that log line means a migration is missing.
- The version of a migration is the release it ships with. A release never carries a version lower than the highest migration version, otherwise the migration waits for a release that never comes.
- Only forward: there is no downgrade and no data rollback. A deployment that runs a release older than its database is repaired by hand.

## Frontend

- Trust `frontend/package.json`, not stale `frontend/README.md`: current stack is React 19, Vite 8, Tailwind CSS 4, React Router 7, Redux Toolkit 2, i18next 27, ECharts 6, Monaco, and motion 15.
- Vite serves the platform under `base: '/platform/'`; the Go router redirects `/` to `/platform` and serves embedded static files at `/platform`.
- App routing uses `HashRouter`; route definitions are in `frontend/src/routes`, with Redux stores in `frontend/src/store` and API wrappers in `frontend/src/api`.
- Frontend imports use the `@` alias for `frontend/src` (e.g. `@/components/common`); relative import paths are not used.
- API wrappers use `frontend/src/api/config.js`; there is no Vite proxy config, and `API_CONFIG.BASE_URL` is currently hardcoded.
- ESLint runs with `--fix`; Prettier is enforced as warnings with single quotes, semicolons, trailing commas, width 120, and `endOfLine: auto`.
- Hooks rules are disabled in the current ESLint config; do not assume lint catches invalid hook usage.
- UI must remain bilingual: frontend i18n supports `en` and `zh-CN`; CJK text length and wrapping are first-class constraints. A date picker that spells the month or the weekday in the source language breaks that rule, the names come from i18n.
- A list request carries a generation. A response of an older generation never writes the state, and a page change is never dropped by the guard of a running poll. `useRequestScope` provides that generation.
- `List` renders the actions column only when it gets `actionsColumn`; `getRowActions` alone fills the context menu.

## Comments

- Comments carry only what the code cannot: intent, non-obvious constraints, and pitfalls. Everything else is noise.
- A comment documents the code, never the request that produced it. When a change request states a reason, implement the change and leave the reason out of the source, the UI and the docs unless it is a durable constraint of the domain.
- Never narrate the edit history: no "used to", "no longer", "now we", "kept for compatibility" remarks about how the code changed. State the current behavior instead.
- Keep comments short. One or two lines at the point of use beats a paragraph block; split long explanations into bullets only when the content is genuinely a list of rules.
- No agent-style instruction blocks: do not address the reader imperatively ("you must", "ensure that", "never do X"), and do not explain steps the code already shows.
- No large pasted payloads: do not inline JSON request/response samples or API schemas in comments. Keep a single descriptive line per exported function.
- No commented-out code. Delete it; version control keeps the history.
- No boilerplate doc comments on interface implementations (e.g. `// SourceID 实现 GeneratorSource`). Document the interface once, then let the compiler speak.
- Struct definitions carry no comments inside the body. A comment about a field belongs above the `type ... struct` line, as part of the type's doc comment.
- Keep the long English explanations of non-obvious mechanics (Kubernetes capability requirements, kubelet image-list truncation, cache-key derivation, traffic-analysis invariants). Those are the comments worth reading.
- Frontend API wrappers (`frontend/src/api`) get one short line per function; do not duplicate response shapes there.

## Functions And Structure

- Keep the call graph shallow: a reader should reach the behavior of a code path in one or two hops, not through a chain of single-expression wrappers.
- Write an expression where it is used instead of wrapping it in a function that only restates it.
- When the data a function returns grows, extend that function. A second function whose name encodes the new data splits one operation into two implementations that drift apart.
- Chainable configurators that build a value (`WithX`) are exempt: they belong to the construction API of that value.
- A helper is justified when it names a domain concept, removes duplication, or isolates logic worth testing.
- A switch over a domain enum has one home, next to the type it switches on. A second copy drifts as soon as a member is added, and the drift shows up as lost data rather than as a compile error.

## Traps

The traps below cost debugging time once; they come back in the same shape.

- A column default and the value the code writes are two defaults. The column default only applies on the path that leaves the field empty, so the divergence hides in the least used branch and the score curve depends on the path.
- A row that is written from several places takes its defaults from one constructor. Every place that leaves a field empty picks a value on its own, and the picks disagree.
- A value that is stored twice drifts. One of the copies is the source of truth and the other is rebuilt from it, never the other way round.
- A rename and a delete look the same to a cleanup routine. A cleanup that removes what it does not recognize destroys a renamed value, so the rename happens before the cleanup and the cleanup reports what it removed.
- An index into a slice that comes from the database is a panic waiting for the row that is short.
- A resource that is reserved before a step that can fail is released on every path out, including the early return.
- A file that is rewritten in place is written to a temporary name and renamed over the original, so a failed write leaves the original intact. A backup copy that is never deleted leaks a file per call.
- A guard that drops the request instead of superseding it loses the page the user asked for. A guard that lets every response through loses the page the user is looking at.
- A config struct tag is a config key. Renaming a key in `default.yaml`, the chart and the docs leaves the `mapstructure`/`json` tag behind, and the struct silently reads zero values (`asynq.queues` → `asynq.concurrency`).
- A chart value nobody renders is a lie to the operator. A values key, a documented key and the template that reads it are changed together.
- Three copies of one shape drift silently; the third copy is where the bug hides. A helper that assembles the same struct in three call sites belongs in one function.
- A loop over a map decides the order of a response. Anything the client may compare element by element is sorted before it is returned.

## Docs

- Docs are an Rspress 2 site in `docs/`; source pages are under `docs/docs`, build output is `docs/doc_build/` and should not be committed.
- Every docs page needs `title` and `description` frontmatter for SEO, local search, and generated `llms.txt` output.
- Navigation/sidebar order is controlled by `_nav.json` and `_meta.json`, not filename prefixes.
- The docs site follows the platform frontend: dark only, the neutral surface scale and the geek accent, with the theme tokens in `docs/styles/global.css`.
- `docs/AGENTS.md` applies inside `docs/`; keep it in sync with root docs guidance if present.
- A dependency version an install command or example pins in the docs or a README moves to the newest version whenever one is released, so the pages never keep advertising a version several releases behind.

## CTF/Kubernetes Domain Rules

- Dynamic container modes are declared by compose YAML: `x-mode: pod` means a shared Pod network, `x-mode: vpc` means Kube-OVN VPC mode with static IPs; `x-isvm: true` enables VM-backed services.
- Compose parsing uses `compose-go` with known extensions from `internal/model/spec.go` (`x-volumes`, `x-isvm`, `x-boot`, `x-cloudinit`, `x-peers`, `x-flag`, `x-mode`); preserve those names in challenge YAML examples. `x-peers` lives on a network and lists its peer networks.
- Dynamic attachment generators must provide `sleep` and `unzip`, run `/root/run.sh <team_id> <base64_encoded_flags>`, and write `/root/mnt/attachments/{id}.zip`.
- Flag raw forms are `static{...}`, `leet{...}`, and `uuid{}`; leet mutation is implemented in `internal/utils/flag.go`.
- Platform runtime depends on PostgreSQL, Valkey, Kubernetes, Kube-OVN, Multus, and optionally KubeVirt/FRP; the Helm chart in `chart/` deploys app, PostgreSQL 18, and Valkey 9 through the upstream `valkey` chart at `https://valkey.io/valkey-helm/`.

## Git

- Commit after every finished step. One logical change per commit, the scope in the subject: `fix(challenge): ...`, `docs(flag): ...`, `refactor(frontend): ...`.
- Stage by path and hunk. A shared workspace carries the edits of other sessions, so a path-scoped `git add` can still sweep in work that is not yours.
- Commit messages carry no assistant attribution.
- Never commit local runtime material or credentials.

## CI And Design

- `.github/workflows/ci.yml` runs on every pull request and on pushes to `main`: `go mod tidy -diff`, `go build ./...`, `go vet ./...`, `go test ./...` against a PostgreSQL 18 service (`CBCTF_TEST_POSTGRES_DSN`), the frontend `pnpm lint:check` / `pnpm test` / `pnpm build`, the docs `pnpm check` / `pnpm build`, and a chart job that runs `helm dependency build chart/`, `helm lint chart/`, `go test ./chart/...` and the Helm RBAC self-check. A change that breaks one of them does not merge.
- The docs workflow installs the pnpm version of `docs/package.json` (`package_json_file`), never a pinned major that contradicts `packageManager`.

- The release workflow builds the images and nothing else does: it publishes `ghcr.io/0rays/cbctf:v<version>` and `ghcr.io/0rays/cbctf-generator:v<version>` and points both `latest` tags at the very same manifests. A push to `main` builds no image. The docs deployment is a separate `main` workflow scoped to `docs/**`.
- The release workflow is scoped to `chart/Chart.yaml`, because the chart version is the only source of truth of a release.
- `chart/Chart.yaml` is the chart version source of truth; update it with chart changes.

## Release

- A release is a deployable batch: the migrations it needs are written and tested, and the docs are updated. No image is built between releases, so a fix reaches a deployment with the next release.
- Versions are `0.MINOR.PATCH`; a feature bumps `MINOR`, a fix, refactor, docs or test change bumps `PATCH`. Removing or renaming a config key, database column, setting key or API field bumps `MINOR` and is called out in the release notes.
- `chart/Chart.yaml` carries both numbers: `version` for the chart and `appVersion` for the image tag. A release commit bumps both, for example `0.5.0` and `v0.5.0`.
- A release produces the immutable image `ghcr.io/0rays/cbctf:v<version>`, the chart package `cbctf-<version>` and the GitHub release `cbctf-<version>`; the release workflow refuses to publish a version that is not newer than the released one, so the version must change.
- The release workflow runs in four jobs: it verifies the version, builds the release images, points the `latest` tags at them, then publishes the chart and the release notes. The release images are also the `latest` images. A published version tag is never rebuilt.
- A manual run of the release workflow with `republish` restores the images of the listed versions: it builds each of them from the commit of its release and republishes the tags that exist, and it leaves the chart and the release notes alone.
- The published images are never cleaned up. On the registry the platform manifest inside a release index is an untagged version of the package, so deleting the untagged versions of the package deletes the image of every release and leaves its tag pointing at a manifest that is gone.
- The release notes are the changelog of the version: `.github/scripts/release_notes.py` groups the commits between the previous release tag and the new one by their conventional commit type. A commit that breaks the compatibility belongs to the `破坏性变更` section, so it has to be marked with a `!` after the type or with a `BREAKING CHANGE:` paragraph.
- The generator image is published with the same version tag on every release, and its `latest` tag points at the manifest of that release, so the chart keeps it on `latest` and deploys the generator of its own version.
- `chart/values.yaml` leaves `image.tag` empty so the chart renders the `appVersion` tag.
- The backend reports `version` and `commit` in `/admin/system/status` and in `cbctf_build_info`; the admin system page shows them. The generator binary carries the same identity and prints it with `--version`.

## Audit Record (2026-12-05)

The audit located the problems below and the cleanup fixed the behavior-preserving ones. The record stays so the next change starts from the findings instead of rediscovering them; delete an entry when it is fixed.

### What The Cleanup Established

- Text files are LF in every checkout (`.gitattributes`), so `gofmt -l .` and `go mod tidy -diff` no longer drown in line-ending noise.
- `frontend/dist/.gitkeep` is committed and the Vite build recreates it (`frontend/build/keepPlaceholder.js`), so the Go check works on a clean checkout and a build never stages the deletion of the placeholder.
- One definition per concept: instance status normalization (`frontend/src/utils/instanceStatus.js`), captcha drawing (`drawCaptcha`), the shared volume (`nfsVolume`), run log assembly (`fillRunLogFromHash`, `loadRunLogDetails`), rate limit defaults, upload file info, the captain check, the email-verification reset, the challenge update options, the image job chunk size (`imageJobChunkSize`), the registry host mapping (`registry.Host`).
- Dead code removed: `frontend/.../editor/containerFields.js`, `cron.orphanVictimIDs`, the captcha background fields, the repeated hidden-challenge test in the leaderboard matrix.
- `ci.yml` verifies what this file calls the check; `docs.yml` runs `pnpm check`; the Helm RBAC self-check skips like the chart suite when the dependencies are not vendored.
- Docs name the keys the chart renders (`cbctf.database.postgres.sslmode`, `cbctf.asynq.concurrency.*`, `{namespace}-runtime`).
- `asynq` turns a panic in a task handler into a task error, so a worker handler needs no `recover`; `pcapgo` under `WantMixedLinkType` always exposes the link type as `ci.AncillaryData[0]`.
- Every declared message key is classified as a dependency failure or a domain error in `internal/i18n/dependency.go`; a new key without an entry fails `TestEveryMessageKeyIsClassified`.
- `FlagBindingType` is enumerated once, by `FlagBindingType.Site` in `internal/model/spec.go`; the victim spec and the compose YAML restore switch on the site, and neither drops an unregistered type silently.
- The two OAuth protocols share `dto.OauthProviderForm`/`dto.OauthProviderUpdate`, and the shared-IP cheat scans share `scanSharedIPs` and `sharedIPCheat`; a protocol-specific field stays in its own function.
- `useRequestScope` invalidates every in-flight request of its scope on unmount, so a scope guard also drops a response that arrives after the component is gone; a page whose flows overlap gives each flow its own scope.
- `eslint.config.js` declares `settings.react.version: '19.0'`; `detect` crashes `eslint-plugin-react` 7.37.5 under ESLint 10.
- `eslint.config.js` enforces `react-hooks/exhaustive-deps` and `react-hooks/set-state-in-effect`; only `rules-of-hooks` stays off in the config, and `pnpm lint:check` turns it on. No effect sets state synchronously: a loading flag is derived from the request its result belongs to (`UserLeaderboardPage`, `useGroupMembers`, `ContestSearchSelect`, `GameLeaderboardPage`), state that resets on a changed prop is adjusted during render (`DateTimeInput`, `useContextMenu`), and a function an effect only calls is a `useEffectEvent`. A toast that reads `t` goes through an effect event as well, so switching the language never re-runs a request.
- The Node test suite replaces React with `tests/helpers/pollingHookHarness.js`; a hook a page imports and the harness does not re-export fails the import of the module under test, so a harness is updated with the hook a page starts to use.
- The Redux store carries only what a selector reads: the `app` slice is gone, the user slice has no `token` or `error`, and the branding and public-config slices keep only `data`; `tests/store.test.js` pins the shape.
- `formatBytes` and `formatTimeLeft` have one definition in `frontend/src/utils/format.js`; the traffic labels pass their own precision instead of keeping a copy.
- The victim and generator filter dropdowns share `Admin/useFilterSearch.js`, which owns the debounce timer, the per-list request generation and the outside-click clearing. The debounced loads that are not filter dropdowns (`ContestSearchSelect`, `useGroupMembers`) keep `useDebounce` and a `cancelled` guard and derive their loading state from the request.
- `frontend/tests/pure-modules.test.js` covers the pure modules that had none: compose network validation, compose YAML helpers, cheat formatting, victim mode and run status.
- The example generator decodes the two base64 layers `generator.EncodeFlags` sends, and the example composes declare `x-boot`/`x-cloudinit` only on `x-isvm` services; `internal/generator/example_test.go` and `internal/service/example_compose_test.go` pin both.
- The rendered `/app/config.yaml` is a Secret (`chart/templates/secret.yaml`), because it carries the database and Valkey passwords; `TestApplicationConfigurationIsASecret` pins the kind and the mount.
- `chart/values.yaml` carries no `cbctf` key that the configuration does not render; `TestEveryPlatformValueReachesTheConfig` fails on one. The removed `cbctf.victim.timeout` makes the release that carries it a `MINOR` bump.
- The bundled PostgreSQL image stays on `bitnami/postgresql:latest`, because Bitnami publishes no version tag for it; `chart/README.md` and the deploy guide tell the operator to back up the PVC or pin a digest before an upgrade. The docs and this file name the bundled major (18).
- `internal/middleware`, `internal/ratelimit` and `internal/log` have unit tests: the URI loaders with fake repositories, the contest and challenge guards, the token and rate-limit subject, the upload limit, recovery, CORS, the exempt-address allowlist and the log formatter. `internal/sys` is covered by a child process that `Restart` has to stop and, on Unix, by delivering each registered signal to the test process.
- The release workflow runs from `main` only, shares one build cache scope per image, fails instead of publishing when the docs deployment cannot be read, and bounds every job with `timeout-minutes`.
- The backend job of `ci.yml` runs a PostgreSQL 18 service and exports `CBCTF_TEST_POSTGRES_DSN`, so the database-backed tests of `internal/db` and `internal/migration` run on every push instead of skipping. `internal/db` initializes the logger in `TestMain`, so a failing query reports the error instead of panicking on a nil logger.
- `gopsutil` is imported through `github.com/shirou/gopsutil/v4`; `deps_test.go` fails on a requirement that carries a `+incompatible` version of major 2 or higher.
- `internal/email` sends through `github.com/wneessen/go-mail`: opportunistic STARTTLS, implicit TLS on port 465, PLAIN auth only when an address is configured. `TestSendTestEmailViaSMTPDeliversTheMessage` pins the envelope, the credentials and the headers against a stub SMTP server.
- `motion` follows the stable `^15.0.1` line; the frontend lockfile pins no prerelease.
- The screenshots live once, in `docs/docs/public/img`; both READMEs link them there.
- Dead files are gone: `qodana.yaml`, `frontend/.npmrc`, the `.gitignore` negations that match no pattern. `grafana/` and `example/frp/frps.toml` stay, the monitoring page and the FRP pages promise the files.

### Known Issues

Each one changes behavior or needs a decision, so none of them is part of a behavior-preserving cleanup. A fix ships as its own commit with a test.

None.

### Follow-up Constraints

- A fix for a known issue is its own commit with a test that fails before it, and the entry above is deleted in the same commit.
- A renamed config key, settings key, values key or documented key is changed in the struct tag, `default.yaml`, the chart template, the docs and the migration together.
- New behavior-preserving cleanups keep the public surface: no API field, route, settings key, database column or chart value changes; anything else is a release-level decision.
- `utils.GetFieldByJSONTag` reads top-level fields only: a unique field declared inside an embedded struct resolves to nil, so `Create` skips its pre-check and the database index is the only guard.
- A pure frontend module joins the reviewed set in `frontend/tests/architecture.test.js`, and a module deleted from it is removed from the set in the same commit.
