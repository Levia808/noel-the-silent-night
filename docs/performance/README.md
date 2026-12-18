# NOËL 加载、网络与部署验收

2026-12-18 · [正式站](https://merrychristmas.cc.cd/) · [低流量](https://merrychristmas.cc.cd/?data=low) · [公开镜像](https://noel-silent-night.pages.dev/) · [工作室](https://noel-atelier.noel-the-silent-night.workers.dev/admin/)

**维持 GitHub Pages 主站。** 两端公开清单 SHA-256 相同。正式域名的 DNS、HTTPS 和所有权验证保持原样。访客调用优先走 Pages 绑定到既有 Worker，原地址回退。工作室不经过镜像。没有新增数据库或购买服务。

## 版本与体积

| 指标 | 原版 564074b | 发布版 4b865f0 |
|---|---:|---:|
| 默认核心三维文件 | 12.47 至 14.27 MB | 7.126 MB |
| 轻量三维文件 | 无独立网络档 | 2.966 MB |
| 完整静态发布包 | 34.995 MB | 37.934 MB |
| 桌面冷启动首帧前同源传输 | 13.673 MB | 6.420 MB |
| 模拟竖屏冷启动首帧前同源传输 | 12.405 MB | 默认 6.396 MB，低流量 2.555 MB |

1 MB 为 1,000,000 字节。公开包因新增多套 LOD 和缓存脚本增加约 2.94 MB，原高精度资产保留。完整静态包不计 Pages 专用服务函数。旧版用原提交重建，资源观察值来自上线前正式站。三维体积按独立文件求和，不含字体和运行库。浏览器数据按导航和首帧前已完成请求的 transferSize 计算，未计在途字节、后台 Service Worker 独立请求或随后下载的特写。初始 HTML 和序章背景传输约 36 KB。原始 HAR 仅本机保留。

## 浏览器实测

Windows、RTX 5080、Chrome 158.0.8127.108。桌面 1280×768，内部 1562×936。竖屏模拟 390×844。自动画质 WebGPU。每行 3 个独立浏览器上下文，各冷启动及同上下文热重载一次。表中为中位秒数，最后一列为冷启动最近秩 P95，三次样本即最大值。全部导航成功。热缓存包含浏览器缓存和新版 SW。公网测试没有锁定同一个边缘节点、线路或时间段。

| 版本与站点 | 冷 TTFB | 冷 FCP | 冷场景标记 | 冷可交互 | 热可交互 | 冷交互 P95 |
|---|---:|---:|---:|---:|---:|---:|
| 旧版桌面 GitHub | 0.088 | 0.256 | 8.220* | 8.220* | 1.908* | 24.487 |
| 最终桌面 GitHub | 0.073 | 0.200 | 5.035 | 5.516 | 2.117 | 6.170 |
| 最终桌面 Cloudflare | 0.408 | 0.520 | 8.549 | 9.035 | 2.255 | 9.837 |
| 旧版竖屏 GitHub | 0.116 | 0.228 | 1.948* | 1.948* | 1.550* | 3.187 |
| 最终竖屏 GitHub | 0.098 | 0.440 | 5.411 | 5.899 | 1.922 | 8.612 |
| 最终竖屏 Cloudflare | 0.469 | 0.640 | 4.747 | 5.234 | 2.040 | 5.272 |
| 最终竖屏 GitHub 低流量 | 0.247 | 0.392 | 3.370 | 3.855 | 1.798 | 5.645 |

星号表示旧版只提供 backend 标记，当时已绑定输入并提交绘制，未等待 GPU 完成。新版还等 GPU 完成和界面交接。竖屏与热启动线上指标有退步，不能用不同采样时段推断所有访客提速。上一轮同资产版本 e5af3e3127fec87e 的桌面冷可交互中位数为 GitHub 4.754 秒，Cloudflare 3.704 秒，排名与最终轮相反。两轮原始数据均保留。

**同条件复测** 用 tests/shaped.mjs 分别运行原版及 e5af3e3127fec87e 的独立构建目录。10 Mbps 下行，85 ms 延迟，不做 CPU 节流。两侧都等 WebGPU 队列完成，每组 3 次取中位数。最终版只更改访客传输模块及入口引用，以下数字属于上一轮构建。

| 构图 | 旧版冷 GPU 就绪 | 新版冷 GPU 就绪 | 旧版热 GPU 就绪 | 新版热 GPU 就绪 |
|---|---:|---:|---:|---:|
| 桌面 | 14.457 s | 8.250 s | 2.942 s | 2.003 s |
| 模拟竖屏 | 12.893 s | 8.012 s | 2.703 s | 1.749 s |

热启动时 GPU 队列仍占明显时间。例如首轮 GitHub 桌面热样本在 0.600 秒提交，1.985 秒完成。这个差值包含排队、驱动和浏览器开销，不能解释成纯 GPU 着色时间。未测设备能耗、真实手机、Safari、完整显存峰值与跨运营商 3D 交互耗时。

## 大陆与海外网络

[公网采样](../../artifacts/performance/live-network.csv) 使用 Globalping，三轮 HTTPS GET 首页。每个地区和 ASN 组合的探针可能变化，记录成功请求中位总时间，失败单独计入分母。公开探针不运行 Three.js。采样发生在接口调整前的首轮双部署。美国、日本、德国均各三次。未将云端探针标为家宽或真实手机。

| 网络 | GitHub 成功 | 成功中位数 | Cloudflare 成功 | 成功中位数 |
|---|---:|---:|---:|---:|
| 电信 AS4134，杭州、东莞 | 5/6 | 1880 ms | 6/6 | 890 ms |
| 联通 AS4808、4837，北京、西安或南宁 | 5/6 | 961 ms | 3/6 | 908 ms |
| 移动 AS9808、24445，广州、郑州 | 0/6 | 无 | 6/6 | 714 ms |
| 大陆合计 | 10/18 | 1003 ms | 15/18 | 840 ms |
| 海外合计 | 9/9 | 245 ms | 9/9 | 173 ms |

[服务探测](../../artifacts/performance/services-network.csv) 使用无身份信息的 /api/v1/health。大陆直连 workers.dev 成功 0/18，Pages 服务绑定成功 16/18，成功中位 1790 ms。这只能证明连通性。未让公共探针提交凭证、正文或兑换码。原服务本机 5 次健康检查均成功，TTFB 中位 169 ms。正式站没有变更访问 origin，原 IndexedDB 恢复凭证继续有效。

[静态文件测试](../../artifacts/performance/http.csv) 对同一 1.628 MB 山体文件各 GET 五次。GitHub 首次 MISS 后四次 HIT，速率中位 13.79 MB/s。Cloudflare 中位 8.27 MB/s，未返回可辨认的命中头，不推断命中率。浏览器两端观测 h2，Cloudflare 广告 h3，未实测 h3 成功协商。GitHub 返回 gzip 和 600 秒缓存，Pages 脚本观察到 br，哈希目录一年 immutable。两者对二进制的压缩不同，桌面 Cloudflare 首帧传输 7.573 MB。没有开通 China Network，海外边缘不能保证大陆全网可用。

## 验收索引

- [管线与恢复说明](pipeline.md) · [部署和回滚](deployment.md) · [专项覆盖](coverage.md) · [历史私人系统验收](../test-report.md)
- [序章录屏](../../artifacts/performance/prologue.mp4) · [桌面就绪](../../artifacts/performance/ready.jpg) · [中文竖屏](../../artifacts/performance/mobile-ready.jpg) · [轻量场景](../../artifacts/performance/mobile-light.jpg) · [失败重试](../../artifacts/performance/retry.jpg)
- [原始测量与截图](../../artifacts/performance/) 中 baseline 为原版，github、cloudflare、low 为首轮，final 为最终部署。shaped.json 保存同条件复测。库存按前后首轮 HAR 交叉检查，最终版本只变更两个脚本及入口引用，精确哈希见 [线上 manifest](https://merrychristmas.cc.cd/manifest.json)。
