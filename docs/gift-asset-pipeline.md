# 礼盒源文件

`production/gifts/gift_master.blend` 包含七种盒型。使用以下命令从参数脚本重建。

```sh
blender -b --factory-startup --python production/gifts/build_gifts.py
node node_modules/gltfpack/cli.js -i .work/gifts.glb -o public/gifts.glb -kv -vtf -cc -kn -ke -km -vp 16
```

保留 GiftRoot、LidPivot、ContentsAnchor、InteractionProxy 与自定义 dimensions。运行时使用新的[丝带母版](ribbon-animation-pipeline.md)替换活动盒的旧包装组。压缩坐标变换在批处理前烘入顶点。纸张法线和粗糙度在浏览器绑定，部分无 UV 面使用局部投影。
