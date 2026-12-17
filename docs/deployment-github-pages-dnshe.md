# GitHub Pages 与 DNSHE

仓库 Levia808/noel-the-silent-night 的 main 分支通过 .github/workflows/pages.yml 构建。仅 dist 上传 Pages，工作室独立构建和部署。Vite 使用相对资源路径。正式域名为 merrychristmas.cc.cd，仓库使用 GitHub Pages 自定义域配置，未采用 URL 转发。

| 主机 | 类型 | 目标 |
| --- | --- | --- |
| _github-pages-challenge-Levia808 | TXT | 保留 GitHub 账户设置给出的实际验证值 |
| @ | CNAME | levia808.github.io |

变更前公开 DNS 查询未见 A、AAAA、CNAME、MX、CAA、NS 或 TXT 根记录。所有者操作 DNSHE，GitHub 个人域状态已核实为 verified。Google 和 Cloudflare 公共解析器均已查到 CNAME。DNSHE 续期时间请以账号面板为准。

用 gh api repos/Levia808/noel-the-silent-night/pages 和同路径的 /health 查看状态。证书签发后使用 gh api --method PUT repos/Levia808/noel-the-silent-night/pages -F https_enforced=true，验证 HTTPS 首页、HTTP 跳转和静态资源。不要关闭证书验证，也不要反复解除绑定。

浏览器存储按 Origin 隔离。旧域名上没有生产领取，迁移不传输令牌。如果以后切换域名，需预先通知收件人、安排重发并重新评估 CORS。回退页面代码时保留已验证域名和 DNS，避免悬空 CNAME。
