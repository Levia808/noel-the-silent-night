# NOËL · 圣诞 · 寂静之夜

[进入湖畔雪山](https://merrychristmas.cc.cd/) · [English](README.md) · [实机短片](showcases/Noel.mp4) · [制作说明](docs/production.md) · [验收记录](docs/validation.md)

[私人礼物](https://merrychristmas.cc.cd/#secret) · [工作室使用说明](docs/atelier-guide.zh-CN.md) · [私人电影实录](showcases/atelier/secret-gift.mp4)

![勃朗峰前的金色圣诞树与冬夜湖面倒影](showcases/noel.jpg)

全片 79 秒，分五幕。从勃朗峰湖面的倒影，穿过针叶间的积雪和玻璃挂球，来到树下。缎带滑落，盒中升起星尘，镜头随之抬向树顶。整棵树解构为流动的星尘，汇聚后留下祝福。点击右上角的“中”切换界面。

## 使用

- 点选雪地礼盒或从礼物菜单中选一件。可以暂停、拖动进度、重播、转动水晶、播放音乐盒或拆开信封。[交互实录](showcases/Unwrap.mp4) · [丝带慢放](showcases/Silk-quarter-speed.mp4) · [近景对比](docs/close-up-quality-report.md)
- 拖动或方向键环绕，滚轮、双指或加减键缩放。轻触树枝可拨动星尘。点击“电影”可回到时间轴。
- 页面空格暂停，S 切换星尘，M 播放高潮，H 隐藏或恢复界面，Esc 返回。也可在时间轴上跳转、跳过或重播。
- 默认开启声音，浏览器允许时自动播放 Anson Seabra 的《Christmas List》，受限时首次交互后播放。减少动态模式保持安静，可独立调整音乐与环境音。79 秒电影结束时音乐继续播放，整曲结束后循环。录音单独授权，不适用 MIT。设置里可选安静模式、陀螺仪和画质。切换画质会重新构建场景并保留当前相机。
- 摄影模式可调整画幅、视场角、距离、焦点、虚化、曝光和调色。照片由场景重新渲染为 PNG，录像取自当前画布，最长 30 秒。需要录入配乐时先开声音。
- 可在“寄出祝福”里保存草稿、复制链接和导出图片。链接本身含祝福原文，持有者都能读到，请勿填写敏感信息。设置中的清除按钮会清除本网站保存的草稿和偏好。

## 快速启动与开发

使用 Node 24 与 npm。浏览器需要通过 localhost 或 HTTPS 访问。

```sh
npm ci
npm run dev -- --host 127.0.0.1 --port 5190
```

打开[本地预览](http://127.0.0.1:5190/)。地址后加 `?gl` 可检查 WebGL 2。若两种后端都无法渲染，仍可使用静态贺卡和低画质重试。

```sh
npm run check
npm run lint
npm test
npm run build
npm run preview
npm run e2e
```

浏览器测试使用已安装的 Chrome 和独立临时配置，通过 5187 端口验证生产子路径。在 PowerShell 中可先设置 `$env:CHANNEL='msedge'` 以测试 Edge。

- 入口和交互在 `src/main.ts`，渲染管理在 `world.ts`，时间轴在 `story.ts`，主树和粒子在 `src/scene/`。文案、相机和贺卡协议可独立维护。
- `production/` 含纹理源程序、几何转换脚本和 Blender 工程。`showcases/` 保存实机截图、横竖贺卡、GIF 与 MP4。这些文件不会进入网站构建。
- 部署到其他仓库时，将 Pages 发布源设为 GitHub Actions，更新 `index.html` 的分享封面域名和 README 链接，再推送 main。流水线只发布 `dist/`。
- 原创代码和艺术资产用 [MIT](LICENSE) 发布。地形、岩石与积雪纹理按其各自许可证分发。详见[第三方资产与地形授权](THIRD_PARTY_NOTICES.md)及[地形来源说明](production/terrain/README.md)。
