> For AI agents: the complete documentation index is available at /llms.txt, the full documentation bundle is available at /llms-full.txt.

# 升级与版本

CBCTF 通过 Helm 仓库 `https://cbctf.0rays.club` 发布 Chart，通过 `ghcr.io/0rays/cbctf` 发布平台镜像。每个版本对应一份不可变镜像和一份固定版本的 Chart，升级时只需指定 Chart 版本。

## 升级前准备

1. 阅读目标版本的 GitHub Release 说明。破坏性变更会单独列出，涉及配置项、数据库列、设置键或接口字段的改名与移除。
2. 备份数据库。升级会执行数据迁移，且平台不支持降级或数据回滚。使用外部 PostgreSQL 时用 `pg_dump` 导出；使用 Chart 内置 PostgreSQL 时先备份数据卷或使用独立的客户端 Pod 导出，避免在数据库容器内执行导出导致内存不足。
3. 备份平台使用的共享 PVC 中需要保留的文件，例如题目附件、Writeup 和抓包文件。
4. 记录当前版本和 Helm 修订号，便于核对：

   ```bash
   helm history cbctf -n cbctf
   ```

## 升级平台

更新仓库并升级到指定版本：

```bash
helm repo update
helm upgrade cbctf cbctf/cbctf -n cbctf -f values.yaml --version 0.7.0 --wait --timeout 10m
```

不指定 `--version` 时会安装仓库中的最新版本。生产环境建议固定版本，便于确认升级内容与回滚。

升级完成后检查：

```bash
kubectl get pods -n cbctf
kubectl logs -n cbctf deployment/cbctf
```

在管理后台「系统管理」页面确认版本号，并检查仪表盘、题目、靶机和任务队列是否正常。

## 数据迁移

平台启动时自动执行当前版本需要的数据迁移。升级完成后，数据库结构与设置项与同版本的全新部署一致。

- 迁移失败时平台不会启动，日志中会记录失败原因。修复问题后重新启动即可，已完成的迁移不会重复执行。
- 平台只支持向前升级。回滚 Chart 只切换镜像与模板，数据库仍保持升级后的结构。

## 回滚

如果新版本运行异常，可以回到上一个 Helm 修订：

```bash
helm history cbctf -n cbctf
helm rollback cbctf <修订号> -n cbctf --wait --timeout 10m
```

回滚适用于镜像和配置层面的恢复。如果新版本已经执行了数据库迁移，回滚后的旧版本可能无法使用新的数据库结构，此时应从升级前的备份恢复数据库，或升级到修复版本。
