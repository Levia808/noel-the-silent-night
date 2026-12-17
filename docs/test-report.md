# NOËL Atelier 验收记录

2026-12-17 · Windows · RTX 5080 · Node 24

## 已运行

- TypeScript 三个项目、ESLint、npm test 9 个测试、公共站和工作室构建均通过。CI 只将公共 dist 上传到 Pages。
- Miniflare 独立 D1 及本地模拟 GitHub 身份。30 个不同恢复凭证并发请求只有一个获准。相同请求重试可恢复。已覆盖预约、过期、错误凭证、版本锁定、主动应用、撤销重发、旧码拒绝、重播去重、备份校验与追加恢复。通过错误数字 ID 拒绝且不创建会话、OAuth 回调一次性消费、缺 CSRF 和缺重认证拒绝检查。
- tests/secret-browser.mjs 在 Chrome 中由中文工作室创建虚构礼物，应用本地隔离 API。预览没有领取记录。浏览器读取带码链接后立即清除 Hash，没有自动领取。跳过、刷新恢复、首次揭示网络中断与重试、重播、退出和还原场景均通过。测试中模拟的一次断网会产生预期 ERR_FAILED。
- 26 秒设定的全片完成等待、实际点击盒体、展开和读信。横屏 WebGPU 与竖屏 WebGL 2 均已运行。[桌面实录](../showcases/atelier/secret-gift.mp4)、[竖屏实录](../showcases/atelier/portrait.mp4)、[开盒慢放](../showcases/atelier/opening-quarter.mp4) 和阶段截图保存在 showcases/atelier。录屏已剪去输入码的画面，信件为虚构样本。审查后修正了湖面占比、标题对比度、开盖裁切与触摸视角。性能和设备范围见 [performance-report.md](performance-report.md)。
- 原站 npm run e2e 在 Chrome 和 Edge 本地生产构建通过。正式域名首次全套测试在 23 秒默认限制内未完成资源加载。仅远端测试改为最长 90 秒，并在刷新后等待真实渲染器就绪。正式站重测通过，包括公开分享链接、横竖屏、WebGL 2、下载、普通礼物、恢复及缺失资源分支。tests/audio.mjs 在本地与正式域通过，影片结束后音轨继续。
- GitHub Pages 地址 https://merrychristmas.cc.cd/ ，GitHub 返回 verified、approved 和 https_enforced=true。浏览器信任链与主机名检查通过。HTTP 和默认 github.io 地址均重定向到此 HTTPS 地址，终点为 200。证书首期到期日 2027-03-17。Worker /api/v1/health 返回 200，匿名会话返回 401，管理路径跳转登录，正式来源预检 204。所有者实际 GitHub 登录已在生产审计中确认。两个 D1 独立应用 0001_atelier.sql。
- 在正式域和生产 D1 上使用独立样本验证创建、发布、领取、等待点击前无 reveal、首次揭示、刷新恢复、再次主动取信。首次重发确认中断后已归档样本。改用显示礼物名称的确认对话框，第二次正式验收完成 GitHub 重认证、重发、拒绝旧权限及自动归档。
- 触摸模拟下浏览器页面缩放比例保持 1。场景相机距离在滚轮输入后从 25 变为约 21.47，按减号后为 23.19，双指拉开后为 10.91。面板可滚动。
- 未使用第二个真实 GitHub 用户，未实测真实手机、Safari、Firefox、Turnstile、完整库灾难还原和长期配额。详见 [known-limitations.md](known-limitations.md)。

## 复现

先 npm run atelier，在另一终端运行 npm run dev -- --host 127.0.0.1 --port 5190，再运行 node tests/secret-browser.mjs。FAST=1 开启中断恢复用例，PREVIEW=1 检查工作室三维预览，MOBILE=1 使用触摸竖屏，VIDEO=1 启用本地录屏。未剪辑视频仅保存在忽略目录，不要上传含输入画面的原片。

tests/production.mjs 仅在所有者明确要求真实生产演练时使用 --owner-check 运行。会在独立 Chrome 窗口中等待所有者本人登录，并创建一个有效期约 15 分钟、可识别的验收样本。不要在 CI 运行。
