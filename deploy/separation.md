> For AI agents: the complete documentation index is available at /llms.txt, the full documentation bundle is available at /llms-full.txt.

# 前后端分离部署

CBCTF 默认由同一个服务地址提供页面和 API。需要把页面托管到 CDN、静态站点或其他域名时，可以按本文部署。推荐做法是保持页面和 API 使用同一个公开域名，由反向代理将 `/platform/` 转发到静态站点，其余路径转发到 API 服务。

## 1. 准备前端静态资源

前端资源需要从与后端相同版本的源码构建。构建前设置 API 地址：`BASE_URL` 为空表示页面与 API 使用同一域名；页面独立域名部署时，填写 API 服务的完整地址，例如 `https://api.ctf.example.com`，末尾不附加路径。

配置文件位于 `frontend/src/api/config.js`。构建并取得 `dist/` 目录：

```bash
cd frontend
pnpm install
pnpm build
```

将 `dist/` 中的文件部署到静态站点的 `/platform/` 路径。页面使用 Hash 路由，例如比赛列表为 `/platform/#/games`，请保留 `/platform/` 路径，确保资源与链接正常加载。

## 2. 配置后端

后端需要知道公开访问地址，并允许页面的浏览器来源跨域访问。`config.yaml` 示例：

```yaml
public_url: https://api.ctf.example.com

gin:
  allowed_origins:
    - https://ctf.example.com
```

- `public_url` 填写后端真实对外地址，OAuth 回调与邮件链接都会使用它。
- `gin.allowed_origins` 必须包含前端独立域名对应的浏览器 `Origin`，否则跨域请求和认证 Cookie 无法正常工作。
- 使用 Helm 部署时，在 `values.yaml` 的 `cbctf.public_url` 与 `cbctf.gin.allowed_origins` 中设置。已有数据库的部署请在「系统管理」页面修改，修改后重启平台使 CORS 配置生效。

## 3. 配置反向代理

页面和 API 使用同一公开域名时，把 `/platform/` 转发到静态站点，其余路径转发到 CBCTF API：

```nginx
server {
    listen 443 ssl;
    server_name ctf.example.com;

    location /platform/ {
        alias /var/www/cbctf/;
        try_files $uri $uri/ /platform/index.html;
    }

    location / {
        proxy_pass http://cbctf.cbctf.svc.cluster.local:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

此时前端构建时 `BASE_URL` 保持为空。继续配置 `/oauth/` 等后端路径转发到 API 服务即可。

页面和 API 分别使用独立域名时，需要为两个域名启用 HTTPS，并允许浏览器携带登录 Cookie。浏览器限制第三方 Cookie 时，跨站点登录可能失败，因此更推荐使用同一公开域名。

## 4. 检查 OAuth 与邮件链接

页面独立域名部署时，OAuth 流程为：

1. 第三方回调到后端 `https://api.ctf.example.com/oauth/{uri}/callback`。
2. 后端完成登录后重定向到 `https://api.ctf.example.com/platform/#/oauth/callback?...`。

:::warning
`public_url` 域名下的 `/platform/` 页面必须可访问，第三方登录完成后会返回这里。页面托管在独立域名时，可通过反向代理将该路径转发到静态站点。
:::

邮箱验证与密码重置链接也使用 `public_url` 域名下的页面。部署完成后请使用普通账号完整走一遍注册、登录和 OAuth 流程。
