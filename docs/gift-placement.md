# 雪地布置

`src/scene/gifts.ts` 中的 placement 按 x、z、统一缩放和绕 Y 轴偏角记录七个可交互礼物。decor 增加十个装饰位置，其中两个位置上方叠放小盒，共十九个盒体。前排盒盖需要留出向后打开的空间。叠放底盒保留平整顶面。

位置从地形采样后压低 0.009，接触阴影略高于雪面。雪地代理和地形取样为近似值。改动布局后优先检查 [低视角](../showcases/review/low.jpg)、[接触](../showcases/review/contact.jpg)与[顶视](../showcases/review/overhead.jpg)。
