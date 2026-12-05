---
title: 发布与版本
description: CBCTF 的版本产物、版本选择方式，以及升级与回滚时的数据处理。
---

# 发布与版本

CBCTF 的镜像只在发布时构建：一次发布会产出平台镜像与生成器镜像两份不可变镜像，让两者的 `latest` 都指向它们，
同时发布一个带版本号的 Chart，让部署方可以固定在某个确定的版本上。

## 版本产物

一次发布会包含：

| 产物                    | 位置                                    |
|-----------------------|---------------------------------------|
| 不可变镜像                | `ghcr.io/0rays/cbctf:v<版本号>`             |
| 不可变生成器镜像             | `ghcr.io/0rays/cbctf-generator:v<版本号>`     |
| Chart 包                | Helm 仓库 `https://cbctf.0rays.club`         |
| 版本说明                | GitHub Release `cbctf-<版本号>`             |
| Chart 包附件              | Release `cbctf-<版本号>` 的附件              |

Chart 默认使用 `appVersion` 作为镜像标签，发布后部署方拿到的 Chart 会固定在对应的镜像上。
发布后 `latest` 与 `v<版本号>` 指向同一份镜像，跟随最新版本的部署方拿到的就是这次发布的内容。
生成器镜像 `ghcr.io/0rays/cbctf-generator` 在每次发布时同样打上版本标签，`latest` 指向该版本的镜像清单，
Chart 仍使用 `latest`，拿到的就是最近一次发布的生成器镜像。

版本号遵循语义化版本 `0.MINOR.PATCH`。删除或改名了配置项、数据库列、设置键、接口字段的版本会递增 `MINOR`，
这类破坏性变更会在版本说明中单独列出，升级前请先阅读对应版本的 Release 说明。

## 选择版本

不指定版本时安装的是仓库里最新的 Chart：平台镜像固定在该 Chart 的 `appVersion` 上，生成器镜像取 `latest`，
也就是最近一次发布的生成器镜像。需要可固定、可回滚的版本时，在升级命令中指定 `--version`，例如 `--version 0.6.0`。

## 数据迁移

平台在启动时按版本号顺序执行尚未执行的数据迁移，执行过的版本记录在数据库的迁移记录表中，每个迁移只执行一次。

- 迁移的版本号即它所属的发布版本。版本号高于运行中版本的迁移会等待对应的发布，不会提前执行。
- 升级完成后，数据库结构、设置项与该版本的全新部署保持一致：多余的列、表、索引和设置项都会被清理。
- 只向前升级。平台不支持降级，也不提供数据回滚；`helm rollback` 只会把镜像和 Chart 换回旧版本，数据库保持在新版本的结构上。
- 迁移失败时平台不会启动，日志中会记录失败的迁移与原因。修复后重新启动即可，已完成的迁移不会重复执行。

## 升级与回滚

升级到指定版本，Chart 会拉取对应的不可变镜像：

```bash
helm repo update
helm upgrade cbctf cbctf/cbctf -n cbctf -f values.yaml --version 0.6.0 --wait --timeout 10m
```

回滚到上一个版本：

```bash
helm history cbctf -n cbctf
helm rollback cbctf <修订号> -n cbctf --wait --timeout 10m
```

回滚只切换镜像和 Chart，数据库不会回退；跨版本的数据库改动需要人工处理。
