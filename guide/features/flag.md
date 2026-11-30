> For AI agents: the complete documentation index is available at /llms.txt, the full documentation bundle is available at /llms-full.txt.

# Flag 规则

CBCTF 支持三种 flag 类型，每道题可配置多个 flag，每个 flag 独立计分。

## Flag 类型

| 类型   | 配置格式                | 生成结果（前缀 `CBCTF`）                              | 特点                  |
| ---- | ------------------- | --------------------------------------------- | ------------------- |
| 静态   | `static{content}`   | `CBCTF{content}`                              | 所有队伍相同              |
| 动态   | `leet{hello_world}` | `CBCTF{h3LLo-W0rLd}`                          | 按字符随机变体，不保证不同队伍绝不碰撞 |
| UUID | `uuid{}`            | `CBCTF{550e8400-e29b-41d4-a716-446655440000}` | 每队不同，标准 UUID 格式     |

:::info
flag 的实际前缀由比赛配置中的 `prefix` 字段决定，而非固定为 `CBCTF`。
:::

## 静态 Flag

```text
配置: static{this_is_a_static_flag}
生成: CBCTF{this_is_a_static_flag}
```

所有队伍的 flag 内容相同。适用于所有题目类型。

## 动态 Flag

```text
配置: leet{this_is_a_leet_flag}
生成: CBCTF{Th1S-iS_4_l33T_fL@g}
```

`leet` 会随机替换字母大小写、相似字符及 `_` / `-`，保持模板内容的长度，再加上比赛前缀和花括号。模板中可变化的字符太少时，不同队伍可能得到相同结果；需要更强随机性时可使用 `uuid{}`。

## UUID Flag

```text
配置: uuid{}
生成: CBCTF{550e8400-e29b-41d4-a716-446655440000}
```

标准 UUID v4 格式，长度固定，每队不同。

## Flag 注入方式

**动态附件题**

### 动态附件题

平台自动调用生成器容器中的 `/root/run.sh` 脚本，将 flag 作为参数传入：

```bash
/root/run.sh {team_id} {base64(base64(flag1),base64(flag2),...)}
```

示例（team_id=1，两个 flag）：

```bash
FLAGS=$(printf '%s,%s' "$(printf 'CBCTF{flag1}' | base64 | tr -d '\n')" "$(printf 'CBCTF{flag2}' | base64 | tr -d '\n')" | base64 | tr -d '\n')
/root/run.sh 1 "$FLAGS"
```

其中第二个参数为 `base64(base64("CBCTF{flag1}") + "," + base64("CBCTF{flag2}"))` 的结果。

**容器题：环境变量**

### 容器题：环境变量注入

环境变量名必须以 `FLAG` 为前缀，平台在启动容器时替换 flag 值：

```yaml
x-mode: pod
services:
  web:
    image: nginx:latest
    environment:
      - FLAG_1=leet{this_is_a_dynamic_flag}
      - FLAG_2=static{this_is_a_static_flag}
      - FLAG_3=uuid{}
    ports:
      - "80:80"
```

键不以 `FLAG` 开头的变量不会被渲染，也不会注册成题目的 flag。

**容器题：文件**

### 容器题：文件注入

通过 service 下的 `x-volumes` 配置文件路径和内容。`content` 中可同时包含多个 Flag 模板和普通文本，实例启动时会写入指定路径：

```yaml
x-mode: pod
services:
  web:
    image: nginx:1.25
    x-isvm: false
    x-volumes:
      - path: /flag
        content: uuid{}
      - path: /etc/app/config.env
        content: |
          APP_MODE=prod
          SECRET_KEY=static{shared_secret}
          FLAG=leet{another_flag}
      - path: /home/ctf/readme.txt
        content: |
          Welcome to the challenge!
          The flag is hidden somewhere on this machine.
    ports:
      - "80:80"
```

每个 `x-volumes` 条目对应容器内一个文件。`content` 中出现的 `static{}`、`leet{}` 或 `uuid{}` 会被识别为 flag
模板并在启动时替换为实际 flag 值，其余内容原样写入文件。

## 声明 Flag

环境里本来就有 Flag 时，用 service 上的 `x-flag` 申明，平台不注入任何内容：

```yaml
x-mode: pod
services:
  vault:
    image: registry.example.com/challenges/vault:latest
    x-flag:
      - name: vault-token
        value: vault-token-9f3a
```

申明值就是环境里已经存在的那段文本，可以写成 `flag{...}` 这样的完整 flag，也可以是普通文本；写成 `static{...}` 时取花括号里的字面量。声明 Flag 只支持静态取值，`leet{}` 与 `uuid{}` 会被拒绝。队伍提交的答案就是这段文本，比赛中不加比赛前缀。

## Flag 的落点

| 绑定方式             | 落点                 | 生效条件                        |
| ---------------- | ------------------ | --------------------------- |
| 环境变量             | 节点的容器环境变量          | 只有 `FLAG` 前缀的键会被渲染并注册成 flag |
| `x-volumes` 文件   | 挂进容器的文件内容          | 容器节点；内容里的模板按片段替换            |
| `x-cloudinit` 文件 | 写进虚拟机 guest 的文件    | 只有 `x-isvm` 的节点会渲染并注册成 flag |
| `x-flag`         | 不注入，只申明环境里已有的 flag | 答案就是申明值                     |

环境变量的值整体被 flag 覆盖，文件内容里的模板是片段替换，前后的普通文本保留。

虚拟机节点没有环境变量与卷挂载，写在这两处的 flag 模板不会注册成题目的 flag，队伍在 guest 里也拿不到它们。

## Flag 与实例回收

队伍解出一道题的全部生效 flag 后，平台销毁该队伍在这道题上的实例，容器题与靶场题都一样。判定按队伍逐题进行，一道题的 flag 没有全部解出，实例继续保留。

## Flag 生成时机

队伍 Flag 在题目初始化、重置，以及管理员批量预启动等需要初始化的流程中生成；容器单纯停止再启动不重新生成 Flag。

- 选手重启容器不会改变 flag
- 选手执行「重置题目」时重新生成团队 Flag 并清理该题提交记录；动态题重新生成附件，容器题停止旧实例。静态 Flag 的值仍相同，leet 变体也可能碰撞
- 题目测试模式不产生正式 TeamFlag，但容器中会注入以 `flag` 为前缀的测试值；动态附件测试传入原始模板

## 多 Flag 配置

每道题可配置多个 flag，每个 flag 独立计分。选手提交其中任一 flag 即可获得对应分数，提交所有 flag 可获得该题目的全部分数。

Flag 前缀由所在比赛的 `prefix` 字段配置，不同比赛可以使用不同前缀（如 `flag`、`CTF`、`CBCTF`）。
