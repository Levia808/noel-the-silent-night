# 信封与贺卡

`production/envelope/envelope_master.blend` 保存信封、折页与压印火漆。重建命令如下。

```sh
blender -b --factory-startup --python production/envelope/build.py
node node_modules/gltfpack/cli.js -i .work/envelope.glb -o public/envelope.glb -kv -vtf -cc -kn -km -vp 16
```

直达入口从画面下方托起信封，信件礼物从盒内锚点起步。1.42 秒释放火漆，2.08 秒翻盖，3.13 秒抽出卡片，4.85 秒展开，6.5 秒阅读。翻盖阶段整体后退，为三角形翻盖和纸边留出余量。窄屏显示单页。可读文字通过网页叠层绘制，PNG 导出使用画布排版。

网址片段包含贺卡内容，持有链接即可阅读。草稿保存在本机。长文本和非信任输入由 `src/card.ts` 校验，网页使用 textContent。
