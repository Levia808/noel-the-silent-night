# 星图和照明

星图使用 NASA SVS 的 [Deep Star Maps 2020](https://science.nasa.gov/svs/deep-star-maps-2020/)，作者 Ernie Wright。用 Python 安装 OpenEXR、NumPy、Pillow 后运行 `python production/sky.py path/to/starmap_2020_4k.exr`。原始 EXR 的[下载链接](../THIRD_PARTY_NOTICES.md)随项目提供，运行时读取线性 WebP。

Poly Haven 的 Rogland Moonlit Night 用于环境照明。月亮方向由 1024 × 512 图上的亮点定位，HDR 通道在内存限制到 6。冷色半球和方向光搭配树内暖光、轮廓光与前方补光。近景减弱暖光以减少包装纸过曝。指数雾和漂移透明薄雾叠片模拟谷间散射。
