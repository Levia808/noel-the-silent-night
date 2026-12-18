# 验收记录

Windows，Node 24.11.1，Blender 4.5。`npm run check`、`npm run lint`、`npm test` 和 `npm run build` 依次验证类型、静态规则、7 个测试及生产包。`npm run e2e` 使用安装的 Chrome，环境变量 CHANNEL 设为 msedge 时使用 Edge。自动化访问带仓库名的子路径并检查资源与页面错误。

## 复现

先启动本地开发服务并保持 5190 端口可访问。以下视觉脚本会重写对应的审核截图或影片。

```sh
node tests/path.mjs showcases/review/paths.json
node tests/recovery.mjs
node tests/audio.mjs
node tests/closeups.mjs
node tests/fabric.mjs
node tests/visual.mjs
node tests/record.mjs
node scripts/gallery.mjs
node scripts/film.mjs
ffmpeg -i .work/film.webm -c:v libx264 -crf 21 -preset fast -maxrate 3200k -bufsize 6M -pix_fmt yuv420p -c:a aac -b:a 160k -movflags +faststart showcases/Noel.mp4
```

Chrome 158 和 Edge 159 均已通过页面回归。覆盖时间轴、跳过与暂停、鼠标拖动、摄影导出与短片下载、礼物中断、手动操作、手机视口拆信、安静模式、禁用存储、WebGL 2、加载失败和重试。拖动进度中切换画质后保留暂停位。重播断言等待下一帧的界面更新。另在开发环境模拟快速切档、丢失设备回调与标签可见性变化，均可继续播放。模拟回调没有重置物理设备。

[近景质量](close-up-quality-report.md) · [构图记录](visual-review-report.md) · [性能记录](performance-report.md) · [限制](known-limitations.md) · [发布工作流](https://github.com/Levia808/noel-the-silent-night/actions)

## 配乐检查

`tests/audio.mjs` 测试默认开启声音。设置环境变量 AUTOPLAY=blocked 可验证浏览器拦截时会等首次交互再播放。开启后约 1.8 秒淡入，暂停和关声经过 0.65 秒淡出，快速开关不会留下旧的延时暂停。八音盒播放时暂让主配乐，停下后继续。跨过 79 秒时播放位置连续前进，增益保持 1。切章、重播或进入祝福页不重置歌曲，完整录音结束后循环。成片约 201 秒，第 78、79、80 秒的声道与原曲仍具有连续的相关峰值。
