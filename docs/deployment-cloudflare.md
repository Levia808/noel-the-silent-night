# Cloudflare 部署

生产使用 https://noel-atelier.noel-the-silent-night.workers.dev ，登录回调为同源 /api/v1/auth/github/callback。生产允许的访客 Origin 仅为 https://merrychristmas.cc.cd 。测试地址为 https://noel-atelier-staging.noel-the-silent-night.workers.dev ，允许本地 http://127.0.0.1:5190 。测试库与生产库、密钥分开使用，测试环境没有配置生产 GitHub 登录应用。

在仓库根目录先执行 npm ci、npm run check、npm run lint、npm test、npm run atelier。通过 npx wrangler whoami 确认账号。已有密钥无需重设。配置文件均启用 run_worker_first 并关闭预览 URL。先用 npx wrangler deploy --config service/staging.json 更新测试环境，确认健康、无会话保护和 CORS，再用 npx wrangler deploy --config service/wrangler.json 发布。

回滚前用 npx wrangler deployments list --config service/wrangler.json 查看版本。选取已验证版本并确认兼容当前 D1 结构。Worker 回滚不能撤销 DNS、数据库和已下载内容。生产部署前确认额度，避免自动购买资源。
