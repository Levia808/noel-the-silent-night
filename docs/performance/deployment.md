# 发布与回滚

## 当前路径

正式域名 merrychristmas.cc.cd 的 CNAME 仍指向 levia808.github.io。GitHub 返回域名已验证，强制 HTTPS 已启用，A 与 AAAA 均可解析。PSL 列有 cc.cd。没有确认 DNSHE 提供完整的 NS 委派或该域在 Cloudflare 的 apex 绑定资格，没有改动 DNS、CAA、所有权 TXT 或 Cloudflare zone。没有启用付费 China Network 或 partial zone。Pages 公开镜像只承担静态托管和 /api/* 下的受限访客服务；请求会使用现有 Workers 额度。未获得实时剩余额度，见 [Pages 限额](https://developers.cloudflare.com/pages/platform/limits/) 和 [Workers 限额](https://developers.cloudflare.com/workers/platform/limits/)。

[GitHub Actions 50239755254](https://github.com/Levia808/noel-the-silent-night/actions/runs/50239755254) 发布 4b865f0。最终公开构建 13c567d7c3db002f，Cloudflare Pages 部署 144dddf7。前一版 e93c18f 由 Actions 50108549379 发布，镜像 0526a0af。初次镜像因缺 index.html 返回 404，现将入口显式列入打包并断言存在。Windows 下旧 dist 内有历史文件，发布目录按清单单独生成。最终 GitHub 压缩包下载耗时过长，改用本地构建逐文件核对线上 SHA-256，并使用线上 SW 与清单、相同许可文件。两端返回的 manifest.json 完全相同。

## 再发布

1. 审核主分支及 Actions 的构建、测试和发布结果。GitHub Actions 只上传当次 .work/publish-构建号，镜像通过单独的授权 Direct Upload 更新，不在 PR 放入 Cloudflare 密钥。
2. 在已授权终端运行 `gh run download <run-id> -n github-pages -D .work/release`。将 artifact.tar 解到独立目录，例如 .work/extracted。核对 manifest.json 后运行 `node scripts/mirror.mjs .work/extracted`。脚本对照所有公开文件摘要并生成独立的 .work/edge-构建号/site 以及服务绑定配置。同构建已生成时复核现有目录，避免混入旧文件。
3. 在项目根执行 `npx wrangler pages deploy --cwd .work/edge-构建号 --project-name noel-silent-night --branch main`。核对静态文件与函数路由，勿直接上传包含工作室或源工程的目录。首次提交函数前需要 pages:write 权限。使用 Wrangler 官方设备登录规避 Windows 本机 8976 端口冲突。
4. 核对正式站与镜像的清单和 HTTPS、访客 OPTIONS、/api/v1/health、离线重载、正式站私礼入口及公开交互。两个来源的本机缓存与用户授权相互独立。镜像不提供私人输入，在正式域名领取。

## 回滚

- 如访客路径异常，先将前端恢复到 e93c18f 的已验证版本，使其重新直接访问原 Worker。可在独立修复分支还原对应 src/secret/transport.ts，再经测试合入。保留 Pages 函数供已有页面继续使用，核对新旧会话兼容。不要回滚 D1 或重置密钥。
- 如静态发布异常，优先使用已验证的同版页面、清单、脚本及 SW 整包重新发布。回到 564074b 时需另行提供同 scope 的 SW 退役脚本，仅清理 noel-shell- 与 noel-public-media-v1，不能删除私人 IndexedDB。不得强刷正在读信或录像的页面。
- 目前无需 DNS 回滚。将来如经所有者单独批准试切，先确认 Pages 正式自定义域绑定、NS 资格和证书、保留 GitHub 自定义域与验证 TXT，保存 DNSHE 原值和 TTL，再按 Cloudflare 控制面指定目标修改项目域名。TLS、访问率或私人流程退化时恢复原 CNAME，检查解析、证书、重定向、跨域白名单和恢复流程。若产品判定为 apex 且无 NS 权限，继续现有路径。
