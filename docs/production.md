# 制作与部署

先阅读 [运行说明](../README.zh-CN.md)。Node 24 与 npm ci 足以构建网页。美术源文件和验证录像保留在仓库中，Vite 仅发布 dist。Blender、Python、FFmpeg 只在重新制作资产或录屏时需要。

| 内容 | 对应资料 |
| --- | --- |
| 环境 | [构图](visual-design-system.md) · [地形](terrain-pipeline.md) · [星空](sky-and-lighting.md) · [湖面](water-reflection.md) · [渲染](rendering-pipeline.md) |
| 近景 | [制作方法](hero-asset-pipeline.md) · [材质](texture-detail-system.md) · [验收](close-up-quality-report.md) |
| 运镜 | [拍摄系统](cinematic-camera-system.md) · [镜头表](cinematic-shot-design.md) · [控制权](cinematic-state-machine.md) |
| 礼物 | [模型](gift-asset-pipeline.md) · [布局](gift-placement.md) · [选择](gift-interaction-system.md) · [开盒](gift-animation.md) · [内容](gift-content-guide.md) · [贺卡](greeting-animation.md) |
| 丝带 | [布光](satin-material-system.md) · [解算](ribbon-cloth-simulation.md) · [动画](ribbon-animation-pipeline.md) |
| 交付 | [授权](asset-licenses.md) · [检查记录](validation.md) · [性能](performance-report.md) · [限制](known-limitations.md) |

## 发布流程

在 GitHub 仓库 Pages 选择 GitHub Actions。主分支工作流以 Node 24 运行 npm ci、类型检查、Lint、单测和构建。上传 dist 后由独立作业以 pages:write 与 id-token:write 部署。发布到其他仓库时先修改 index.html 的分享封面绝对地址，页面资产路径保持相对。

发生加载错误时检查网络面板里的相对资源和大小写。`?gl` 强制 WebGL 2。两条路径均不可用时显示静态图和重试按钮。运行时没有资产 CDN、跨站音频请求或用户文本上传。
