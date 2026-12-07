# 霜蓝粒子圣诞树

一棵可以转动、拆散和重新聚拢的 Three.js 圣诞树。细小的冰蓝粒子构成树冠，树顶有缓慢旋转的 14 针星芒，树脚的光纹向外荡开。点开枝间的冬景卡片，也可以换成自己的照片。[在线体验](https://ethang20261213-png.github.io/frost-blue-christmas/)

| 桌面 | 手机竖屏 |
| --- | --- |
| <img src="docs/desktop.webp" alt="桌面宽幅画面中的霜蓝粒子树、星芒和地面涟漪" width="680"> | <img src="docs/mobile.webp" alt="手机竖屏中的完整树冠和触控按钮" width="174"> |

## 体验与操作

- **观察树体**。拖动旋转视角，使用鼠标滚轮或双指缩放。GLSL 着色器负责粒子明暗、聚散和地面涟漪，手机竖屏会调整取景与部分粒子层的采样密度。
- **切换场景**。左下的树、星尘和放大镜按钮分别用于聚拢、散开和查看卡片。点击树上的卡片可放大，再次点击照片或按 Esc 返回。
- **替换卡片**。通过 Upload photos 选择图片，支持的桌面浏览器也可用 Select folder。照片只在当前页面内解码和显示，刷新后恢复默认冬景。
- **背景音乐**。页面会尝试自动播放。浏览器限制自动播放时，支持首次交互唤醒 / 轻触唤醒。音乐按钮和 M 键可切换播放状态。

## 快速开始

使用支持 WebGL 2 的现代浏览器，开启硬件加速。网页直接使用仓库内的 Three.js，无需安装前端依赖。在仓库根目录启动静态服务器：

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Windows 安装了 Python 启动器时可使用 `py -m http.server 8000 --bind 127.0.0.1`。浏览器打开 [本地预览](http://127.0.0.1:8000/)。

## 修改画面与素材

| 想修改的内容 | 从哪里改 |
| --- | --- |
| 树冠配色 | [scenery.js](scenery.js) 顶部的 `palette` 使用 0～1 的 RGB 分量。树冠层在 `treeLayer()` 中取色，星芒和地环另有自己的材质。 |
| 树形与粒子密度 | [scenery.js](scenery.js) 的 `height`、`radius` 控制树冠尺寸。`treeLayer(orbs)` 的两层默认分别使用 2,520 个光珠和 45,000 个细点。`points()` 中的 `drawCount` 控制触屏小视口的降采样，默认比例为 0.52，标为保留细节的层除外。 |
| 树体与星芒转速 | [tree.js](tree.js) 的 `animate()` 中，`tree.rotation.y` 的增量系数为 0.103，`crown.rig.rotation.y` 的时间系数为 0.215，单位均为弧度/秒。星芒针数和长短在 [scenery.js](scenery.js) 的 `star()` 中。 |
| 地面涟漪 | [scenery.js](scenery.js) 的 `ground()` 定义地面着色器。相位表达式中的 `distance / 2.02` 与 `t / 4.65` 分别影响环间距与推进节奏。 |
| 默认照片与挂点 | 默认冬景由 [scenery.js](scenery.js) 的 `winterPrint(i)` 绘制。要永久更换默认画面，可改这个函数返回的画布；十张卡片的位置在 [tree.js](tree.js) 的 `mounts` 中。临时选图可直接用页面按钮。 |
| 背景音乐 | 用有权使用的 MP3 替换 [audio/bgm.mp3](audio/bgm.mp3)，保留文件名即可。`index.html` 中的音频元素控制循环，[tree.js](tree.js) 的 `setupMusic()` 负责首次交互唤醒、音量过渡和前后台切换。 |
| 标题、控件、手机布局 | [style.css](style.css) 的 `h1`、`.tools` 和底部媒体查询控制文字、按钮和安全区；[tree.js](tree.js) 的 `resize()` 控制相机取景。 |

## 构建单文件离线版

安装 Node.js 18 或更高版本，在仓库根目录运行：

```sh
npm run build:single
```

无需执行 `npm install`。输出为 `dist/Merry Christmas.html`，可单独复制并离线打开。[构建脚本](scripts/build-singlefile.mjs) 按原顺序内嵌 Three.js、场景脚本和交互脚本，同时内嵌样式与 MP3。替换音乐或修改源码后重新构建即可。相同输入生成相同字节的 HTML，构建产物由 Git 忽略。

GitHub Pages 直接发布 `main` 根目录。线上入口是 [index.html](index.html)，发布网页无需运行单文件构建。

## 许可与第三方素材

[MIT License](LICENSE) 仅覆盖本项目的原创代码与样式。Three.js 遵循其[原版 MIT 许可](vendor/THREE-LICENSE.txt)，版权与许可头保留在分发文件中。

第三方背景音乐不在本项目 MIT 授权范围内。**二次分发前请自行替换为已取得相应授权的音频**，包括单文件 HTML 中内嵌的音轨。自行导入并对外分享的照片也须具备相应使用权。
