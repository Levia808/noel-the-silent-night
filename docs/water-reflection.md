# 冬湖实时倒影

`src/scene/valley.ts` 使用 Three.js TSL reflector。湖面高程 −0.14。镜像摄像机和独立渲染目标每帧更新，关闭多次反射。当前场景的雪山、天空、树体、粒子和礼物共用同一渲染状态。五档反射线性分辨率比例为 0.25、0.36、0.50、0.65、0.78。

岸线图决定浅水、冰缘和波纹衰减。不同方向的两层波纹扰动反射 UV。视角使用 Schlick 近似，法向反射率 0.02。冰和水深控制透射底色。主视图和倒影共用活动缎带位置。波纹贴图负责小尺度扰动。旧生成器中留存的 reflection.webp 没有作为湖面反射图读取。

验收可比较[倒影镜头](../showcases/review/reflection.jpg)、[湖边](../showcases/review/lake.jpg)和[粒子高潮](../showcases/review/climax.jpg)。
