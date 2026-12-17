# 实机视觉审查

Chrome 使用开发页固定片时并读取实际姿态。`tests/visual.mjs` 留存 81 张截图和[相机日志](../showcases/review/cameras.json)。另有 14 张无特效检查和 27 张独立布料检查。录屏来自浏览器实际画布和 Playwright 页面录像。手机项均为桌面浏览器模拟尺寸。

| 检查点 | 证据与结论 |
| --- | --- |
| 远景 | [片头](../showcases/review/opening.jpg)与[全景](../showcases/review/wide.jpg)保留开阔两侧，主树与冷色峰脊分离 |
| 湖面 | [倒影](../showcases/review/reflection.jpg)、[冰岸](../showcases/review/bank.jpg)及[无雾](../showcases/review/no-fog.jpg)可区分远山、浮冰质感与实际岸线 |
| 纪念碑构图 | [仰拍](../showcases/review/spire.jpg)强调树高，近镜有意让部分湖面出画 |
| 微距 | [雪冠](../showcases/review/balsam.jpg)、[玻璃](../showcases/review/glass.jpg)和[织物](../showcases/review/silk.jpg)各自有不同的轮廓及高光 |
| 高潮 | [星体](../showcases/review/crown.jpg)、[解构](../showcases/review/climax.jpg)、[重聚](../showcases/review/returned.jpg)分开达到亮度峰值 |
| 横竖屏 | [桌面](../showcases/review/poster.jpg)、[竖屏](../showcases/review/phone.jpg)、[竖屏倒影](../showcases/review/mobile-9.jpg)及[竖屏丝带](../showcases/review/mobile-40.jpg) |
| WebGL 2 | [主画面](../showcases/review/webgl.jpg)和[音乐盒](../showcases/review/webgl-gift.jpg)可正常呈现 |

第一轮竖屏倒影的相机曾沉入水面。修复后五种画幅的最低净空为 0.46，超宽屏最远机位限制到 z=47。重新放宽了开盖镜位，保留盒底和布料落点。电影全长采样检查覆盖 12 个镜头，镜头内相邻 1/30 秒的最大姿态变化约为 0.34°。详见[路径检查结果](../showcases/review/paths.json)。
