# 布料模拟

所有源文件位于 [production/blender/gifts](../production/blender/gifts)。用 Blender 4.5 依次运行以下两个脚本。

```sh
blender -b --factory-startup --python-exit-code 1 -P production/blender/gifts/bake_ribbon_animation.py
blender -b --factory-startup --python-exit-code 1 -P production/blender/gifts/export_ribbon.py
```

第一步生成 `ribbon_cloth_test.blend` 和 `cloth.npz`。原始缓存为 77 帧 × 46 行 × 7 列 × XYZ，48 Hz。条带长 0.62 m，宽 0.116 m，首行固定，重力 9.81。盒身、盒盖、雪面及邻盒提供碰撞代理，并开启自碰撞、风场和空气阻力。参数保存在 `ribbon_animation_config.json`。中心线采样长度约为 0.6213 至 0.6221 m。

第二步生成 `ribbon_materials.blend`、`ribbon_master.blend`、`ribbon_unwrap.blend`。分别用于材质样本、初始网格和每隔一帧记录形态键的解带预览。母版的滑动、结形变化、余长弯折由曲线和接触约束引导。两侧自由端的坠落和衰减取自同一条 Blender 模拟，左右略错时。只有这一段来自布料求解器。解结和积聚阶段没有完全的自碰撞或严格的长度守恒。
