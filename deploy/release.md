> For AI agents: the complete documentation index is available at /llms.txt, the full documentation bundle is available at /llms-full.txt.

# 发布与版本

CBCTF 的日常推送只更新 `latest` 镜像；发布（release）会额外产出一份不可变的镜像和一个带版本号的 Chart，
让部署方可以固定在某个确定的版本上。

## 何时发布

发布是一个可部署的批次，需要同时满足：

- 改动已在目标集群验证通过，题目创建、靶机启动、附件生成等主流程可用；
- 涉及的数据库改动已经写成版本迁移，并写好了发布说明中的破坏性变更；
- 文档已同步，破坏性改动在发布说明中写明；
- Chart 变更已经 bump 版本号。

日常修复不必发布，`latest` 镜像已经包含它们。只有需要给部署方一个可固定、可回滚的版本时才发布。

## 版本号规则

版本号遵循语义化版本 `0.MINOR.PATCH`，`0` 表示项目尚未承诺稳定的公开 API，破坏性改动允许出现在 `MINOR` 递增中。

| 改动类型                    | 版本变化                 |
| ----------------------- | -------------------- |
| 新功能                     | `MINOR` 递增           |
| 缺陷修复                    | `PATCH` 递增           |
| 重构且行为不变                 | `PATCH` 递增           |
| 文档、测试、构建改动              | `PATCH` 递增           |
| 删除或改名了配置项、数据库列、设置键、接口字段 | `MINOR` 递增，并在发布说明中列出 |

版本号在 `chart/Chart.yaml` 中同时写两处：`version` 是 Chart 版本，`appVersion` 是应用镜像标签，必须一起改。

## 发布产物

一次发布包含：

| 产物                 | 位置                                 |
| ------------------ | ---------------------------------- |
| 不可变镜像              | `ghcr.io/0rays/cbctf:v<版本号>`       |
| Chart 包            | Helm 仓库 `https://cbctf.0rays.club` |
| Git 标签与 Release 说明 | `cbctf-<版本号>`                      |
| Chart 包附件          | Release `cbctf-<版本号>` 的附件          |

Chart 默认使用 `appVersion` 作为镜像标签，因此发布后部署方拿到的 Chart 会固定在对应的镜像上，
不再跟随 `latest` 漂移。生成器镜像 `ghcr.io/0rays/cbctf-generator` 在每次发布时同样打上版本标签，但 Chart 仍使用 `latest`。

## 发布流程

1. 在 `chart/Chart.yaml` 中 bump `version` 与 `appVersion`，例如 `0.1.0` 与 `v0.1.0`；
2. 提交并推送到 `main`，提交信息使用 `chore(release): <版本号>`；
3. 发布流水线依次完成：校验版本号、构建并推送 `v<版本号>` 镜像、发布 Chart 与 Git 标签；
4. 流水线生成发布说明并写入 Release，同时把 Chart 包作为附件上传；
5. 确认 Helm 仓库中出现新版本后再通知部署方。

Chart 版本号必须变化：版本号必须比已发布的版本新，流水线会拒绝发布旧版本号，
也不会覆盖已经发布的镜像标签。

## 发布说明

发布说明是这个版本的变更日志，由 `.github/scripts/release_notes.py` 根据两次发布之间的提交生成：

- 提交按约定式提交的类型分组，依次是新增、修复、性能、重构、文档、测试、构建与 CI、杂项、回滚；
- 破坏性变更单独排在最前面，提交信息中类型后带 `!` 或正文中的 `BREAKING CHANGE:` 段落会被归入这一节；
- 说明开头给出与上一个版本的完整对比链接，结尾给出镜像标签、Chart 版本与升级命令。

提交信息按约定式提交书写，发布说明的分组才准确：

```
feat(range): 跳板固定为平台容器

BREAKING CHANGE: 跳板不再注入题目的 flag 与环境变量
```

## 数据迁移

平台在启动时按版本号顺序执行尚未执行的数据迁移，执行过的版本记录在数据库的 `cbctf_migrations` 表中，每个迁移只执行一次。

- 迁移的版本号即它所属的发布版本。版本号高于运行中版本的迁移会等待对应的发布，不会提前执行。
- 升级完成后，数据库结构、设置项与该版本的全新部署保持一致：旧版本遗留的列、表、索引和设置项都会被清理。
- 只向前升级。平台不支持降级，也不提供数据回滚；`helm rollback` 只会把镜像和 Chart 换回旧版本，数据库保持在新版本的结构上。
- 迁移失败时平台不会启动，日志中会记录失败的迁移与原因。修复后重新启动即可，已完成的迁移不会重复执行。

## 升级与回滚

升级时指定版本，Chart 会拉取对应的不可变镜像：

```bash
helm repo update
helm upgrade cbctf cbctf/cbctf -n cbctf -f values.yaml --version 0.2.0 --wait --timeout 10m
```

回滚到上一个版本：

```bash
helm history cbctf -n cbctf
helm rollback cbctf <修订号> -n cbctf --wait --timeout 10m
```

回滚只切换镜像和 Chart，数据库不会回退；跨版本的数据库改动需要人工处理。
