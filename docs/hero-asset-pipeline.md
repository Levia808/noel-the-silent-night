# 近景资产生产与调度

## 从镜头确定建模范围

电影第 21 至 32 秒使用一组固定在主树上的冷杉枝、雪冠、玻璃挂球和铜丝灯串。枝梗从树内伸至挂点。整树沿用种子 1225 和批量实例。主干单独使用多段锥面与树皮置换。特写时隐藏远景叶片，保留空间针叶与真实枝簇。

| 层次 | 数据 | 调度 |
| --- | --- | --- |
| 微距 | Balsam.blend → bough.glb、活动缎带 | 特写、足够大的投影或礼物激活 |
| 近景 | bough-lite.glb、Close needles | 未收到高模时继续显示，距世界原点 15 以内或第五档启用整树几何针叶 |
| 常规 | 松针图集、闭合盒批次、简化绑带 | 共享材质和几何 |
| 远景 | 分区树线、低档地形 | 视锥及档位决定，反射沿用当前资产 |

这是按部件分层。没有给每件装饰强行制作四份拷贝。`src/scene/detail.ts` 将挂球半径 0.17 投影至实际像素。大于 21 px 或预载窗口触发获取和解码，入场 52 px、退场 35 px，离开窗口且低于 12 px 才释放。最低档保留紧凑枝簇。镜头通过 `compileAsync` 预热，高模未完成时继续画同锚点的代理。基础材质缓存随世界销毁。

## 重建

在仓库根使用 Blender 4.5、Node 24 和锁文件依赖。

```sh
node production/tree-source.mjs
blender -b --factory-startup --python production/blender.py
blender -b --factory-startup --python production/hero/branch.py
node node_modules/gltfpack/cli.js -i .work/bough.glb -o public/detail/bough.glb -kv -vtf -cc -km -vp 16 -vn 12
node node_modules/gltfpack/cli.js -i .work/bough.glb -o public/detail/bough-lite.glb -kv -vtf -cc -km -si 0.27 -se 0.003
```

`production/Noel.blend` 是主树几何装配和少量针叶实例研究，`production/hero/Balsam.blend` 单独保存微距枝簇。导出后运行 [浏览器近景检查](close-up-quality-report.md)。
