# NOËL 加载管线与验收边界

## 资产生产与版本

- 原始工程在 production/terrain、production/hero 与 production/gifts。第三方授权延续 [来源和署名](../../THIRD_PARTY_NOTICES.md)。新增两套山脉都使用相同 Copernicus DEM 派生网格及原有 CC0 纹理，保留原始高精度版本、方位和湖岸。许可证随部署分发。
- 在生成原始 alpine-ranges-low.glb 后运行 `python scripts/proxies.py`。依赖 Pillow、numpy、ffmpeg 和锁定的 gltfpack。生成 Meshopt 网格及 1536 与 384 限长山体图、轻量 WebP、RGBE 天光和 17 帧差分丝带。首末形态和 UV 拓扑一致，高清使用原 129 帧缓存。低流量会损失中间褶皱精度。天空与积雪仍用浏览器原生纹理解码，本次没有部署 KTX2。序章背景由 `python scripts/horizon.py` 独立绘制。
- `npm ci`、`npm run check`、`npm run lint`、`npm test`、`npm run atelier`、`npm run build`。Vite 构建时内嵌公开媒体清单，避免再等一次网络往返。scripts/release.mjs 组合当次构建清单、入口和受检的 public 文件，生成 .work/publish-构建号。仅发布这个目录。未将工作室、源资产、调试录屏或原始 HAR 复制到站点。
- [在线清单](https://merrychristmas.cc.cd/manifest.json) 有 build、profiles 和 assets。每个逻辑路径对应版本化 URL、SHA-256、字节数和期望 MIME。内容摘要前 16 位组成媒体目录，完整摘要用于验证。运行时按字节流检查长度和摘要，Vite 本地缺失 HDR 类型时仍须通过校验。脚本与字体由 Vite 负责编址。
- 加载依赖由 src/loading/plan.ts 和 src/world.ts 表达。核心下载与运行库导入并行。解码地形及基础贴图后建立山体、树和光照，再并行组装近景树枝和礼物。主材质与天空、山体和礼物共用原有反射管线。后续镜头按时长、相机投影和交互预热。低流量关闭高清自动补全，可从设置重新打开。快速进入会继续准备高清。

## 真实进度

首屏范围仅包含选定方案。8% 对应启动，47% 按解压后实际字节，15% 按成功解码的核心文件，后续通过真实渲染里程碑推进。着色器阶段没有可独立计数的进度。GPU 提交后仍需等待，WebGPU 使用队列完成信号，WebGL 2 使用提交后的动画帧。首帧画布接入、导航绑定、核心解码完成后才显示 100%。手动进入与自动过渡结束分别控制界面交互解锁。音轨复用原 AudioContext，默认开启，自动播放受限时等首次交互，影片结束继续播放。

序章固定种子、单画布，按已显示进度激活星尘。最高 580 点，低档 135 点。后台暂停绘制，减少动态时只随进度更新。真实树顶与树脚投影用于过渡。阶段标记包含 bootstrap-ready、critical-download-ready、renderer-ready、critical-decode-ready、first-frame-submitted、scene-ready、transition-finished、interactive-ready 和 shot-hero-ready。速度取可测的大文件样本，用于估算剩余下载时间，不能估算 GPU 完成时间。

## 缓存与故障恢复

- 网络提示选取默认方案，2 至 5 个并发槽，后台材质保留前台槽。请求去重，传输停滞 18 秒后取消，最多 3 次。429 尊重 Retry-After，较长退避转为人工重试。正式站的临时网络故障可在末次尝试使用同摘要镜像。404 与摘要失败不会无限重试。通过校验的文件可复用，恢复粒度为单个文件。未拼接 Range 分片。
- 只有哈希清单中的公开媒体可进入 noel-public-media-v1。Service Worker 仅预存经完整性检查的入口、运行库、样式、字体与序章素材，版本随构建更新。导航优先联网，断网取规范化入口。不会主动跳过等待或强制刷新。媒体与恢复凭证分别清除，删除凭证需要额外确认。
- 无缓存的首次离线不能呈现场景。缓存不足时继续在线加载。已缓存的普通礼盒可离线使用，尚未下载的信封、音轨、高清细节等需要网络。私人访问始终重新校验。浏览器配额及主动驱逐可能导致离线资源不完整。
- 私人接口仅接受正式 Origin。Pages 只为 /api/* 调用函数，五个访客端点使用 RECIPIENT 服务绑定，另有无数据健康检查。固定上游、4 KB 上限、方法白名单、无查询字符串、无 Cookie 转发、无重定向、private/no-store。网络错误或 5xx 可以串行回退原地址一次，使用完全相同的请求体和访问凭证。403、429 等业务拒绝不会回退。管理员、OAuth 和两个 D1 维持原配置。页面不会将私人响应加入 Cache Storage 或后台同步。
