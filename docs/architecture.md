# NOËL 的发布边界

GitHub Pages 仅托管根目录的 Vite 产物 dist。公共电影、七种普通礼物、贺卡 Hash 和照片导出均在本地渲染，无需 Worker。生产分享以 https://merrychristmas.cc.cd/ 为起点。旧 github.io 来源不启用私人领取。

Worker 的 ASSETS 指向 atelier/dist。所有请求先经过 service/index.ts，匿名访问只得到登录页、登录跳转或受限 API。受保护的预览 iframe 与工作室同源，使用 postMessage 传递通过共享 schema 校验的草稿。预览不调用兑换接口。主站 Bearer 与管理员 Cookie 相互隔离。

service/migrations 定义 SQLite 表。礼物草稿、不可变版本、历史码与领取记录分开保存。D1 唯一索引及写入条件处理竞争。管理写入用 revision 和 batch 做乐观并发控制。当前部署没有启用读副本。

运行 npm ci、npm run check、npm run lint、npm test、npm run build、npm run atelier。浏览器验收见 [test-report.md](test-report.md)。
