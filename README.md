# Balatro Parallax Card Studio

零构建原生 **WebGL2 / GLSL + Three.js** 交互式 3D 视差珍藏卡与 Balatro 实时流体着色器工作台。无需任何打包器，直接静态部署即可运行，完整支持桌面端实时调参、3D Stencil Portal 传送门剖面演示，以及 **iPhone Safari 陀螺仪手牌赏析**与网页 `<iframe>` 嵌入。

## 在线体验（GitHub Pages · HTTPS）

| 模块 | 在线地址 | 说明 |
| --- | --- | --- |
| **iPhone 陀螺仪手牌赏析（移动端推荐）** | [mobile-deck.html](https://noah-wu0.github.io/balatro-parallax-card/mobile-deck.html) | Card Dealer 弧线发牌、4 张扇形手牌轻扫放大、长按进入 3D 陀螺仪赏析（背景模糊 + 其余手牌下收）、轻点 180° 翻面看实时 Balatro 卡背、向下轻扫回手牌 |
| **纯净嵌入模式（iframe / WebView）** | [mobile-deck.html?embed=1](https://noah-wu0.github.io/balatro-parallax-card/mobile-deck.html?embed=1) | 隐藏返回按钮，开放 `postMessage` 与 `window.__setGyro` 外部控制接口 |
| **3D 视差空间传送门 & 原理剖面** | [portal-demo.html](https://noah-wu0.github.io/balatro-parallax-card/portal-demo.html) | Three.js 三通道 Stencil Buffer 传送门卡牌、半圆穹顶与射线视锥剖面示意图、支持自定义 `.glb` 模型拖入 |
| **Balatro 着色器 & 经典卡背工作台** | [index.html](https://noah-wu0.github.io/balatro-parallax-card/) | Balatro 原作精度双 Pass WebGL2 着色器（`background.fs` + `CRT.fs`）、59:86 经典物理卡背与弯曲空间有机黑洞、7 套预设、1180×1720 透明卡背 PNG 导出 |

---

## 核心特性

### 1. 移动端 Card Dealer + 3D 陀螺仪赏析 (`mobile-deck.html`)
- **Card Dealer 弧线发牌**：4 张卡开场从左上角牌堆错峰沿抛物弧线飞出并在空中 3D 翻面落成扇形手牌；点击左上角「重发」可收牌重发。
- **手牌轻扫微放大**：手指左右掠过 4 张扇形手牌，经过的卡牌逐个柔和抬升并微放大，相邻牌顺势让位。
- **长按进入单卡 3D 赏析**：长按任意手牌（带卡边蓄力进度光环），其余 3 张卡缩小收到屏幕下方、背景实时高斯模糊，选中卡无缝交棒给真 3D Three.js Stencil Portal 立体渲染。
- **陀螺仪 + 翻面 + 下滑回手牌**：
  - 支持 iOS 13+ `DeviceOrientationEvent.requestPermission()` 授权与当前握持角一键校准；
  - 赏析态下**轻点卡片** 180° 翻转查看实时流动的 Balatro 黑洞卡背；
  - **向下轻扫** 1:1 跟手下拉，背景模糊随下拉消退、底部其余 3 张手牌同步探头浮出归位。

### 2. 3D 视差空间传送门 (`portal-demo.html`)
- 复刻 Blender `Ray Portal BSDF` 视觉原理的 WebGL 三通道 **Stencil Buffer Portal**：
  1. Pass 1：渲染物理卡牌外框、实时 Balatro 动态卡背，并向卡牌正面窗口写入 `stencilRef = 1`；
  2. Pass 2：清除深度缓冲，在 `EqualStencilFunc` 约束下渲染内部 3D 模型、半圆漩涡穹顶与景深粒子；
  3. Pass 3：叠加前景高光层与卡牌 UI 玻璃层。
- 支持一键切换 **原理剖面示意图（Cutaway Schematic）**，直观展示半圆穹顶与传送门观察视锥。

### 3. Balatro 原作精度着色器工作台 (`index.html`)
- 完整还原 Balatro `background.fs` 5 轮域扭曲算法与 `CRT.fs` 后处理管线。
- 物理弹簧阻尼 3D 倾斜卡背（`59:86` 经典 TCG 比例），采用弯曲流体空间喉部运算生成自然卷曲的中心黑洞漩涡。
- 支持实时调参、卡背锁定切换、一键导出 `1180×1720` 高清透明圆角卡背 PNG，以及复制 GLSL / JSON 参数。

---

## 网页 `<iframe>` 嵌入与通信协议

在任意 HTTPS 网页或移动端 WebView 中嵌入（需声明 `gyroscope; accelerometer` 权限）：

```html
<iframe
  src="https://noah-wu0.github.io/balatro-parallax-card/mobile-deck.html?embed=1"
  allow="gyroscope; accelerometer"
  style="width:100%;height:100dvh;border:0;display:block;background:#07080d;"
></iframe>
```

支持的 `postMessage` 控制指令：

```js
// 触发重发 / 聚焦第 i 张 / 进入第 i 张 3D 赏析 / 翻面 / 回到手牌 / 校准陀螺仪
iframe.contentWindow.postMessage({ type: 'deal' }, '*');
iframe.contentWindow.postMessage({ type: 'focus', index: 1 }, '*');
iframe.contentWindow.postMessage({ type: 'inspect', index: 1 }, '*');
iframe.contentWindow.postMessage({ type: 'flip' }, '*');
iframe.contentWindow.postMessage({ type: 'dismiss' }, '*');
iframe.contentWindow.postMessage({ type: 'recenter' }, '*');
```

原生 iOS `WKWebView` 也可直接注入陀螺仪姿态角（单位：度）：

```js
window.__setGyro(rxDeg, ryDeg);
```

---

## 本地运行

项目为零构建纯静态资源，任意静态服务器即可启动：

```bash
python3 -m http.server 8789
# 打开 http://127.0.0.1:8789/index.html
# 或   http://127.0.0.1:8789/portal-demo.html
# 或   http://127.0.0.1:8789/mobile-deck.html
```

> **提示**：iOS Safari 仅允许在 **HTTPS** 环境下请求陀螺仪权限。真机调试推荐直接访问上方 GitHub Pages 链接，或使用 `cloudflared` / `ssh` 临时 HTTPS 隧道转发本地端口。

---

## 目录结构

```text
.
├── index.html               # Balatro 着色器与经典卡背定制台
├── styles.css
├── portal-demo.html         # 3D Stencil Portal 传送门与原理剖面示意图
├── portal.css
├── mobile-deck.html         # iPhone Card Dealer 手牌与陀螺仪赏析页
├── mobile-deck.css
├── js/
│   ├── shaders.js           # Balatro 原作精度双 Pass GLSL 着色器
│   ├── presets.js           # 7 套经典配色与参数预设
│   ├── engine.js            # WebGL2 双 Pass FBO 渲染引擎
│   ├── app.js               # 卡背工作台交互、PNG / GLSL 导出
│   ├── portal-app.js        # Three.js 三通道 Stencil Portal 渲染器
│   └── mobile-deck.js       # 移动端 Card Dealer 物理发牌、手势与 3D 交棒引擎
└── assets/
    └── models/
        ├── ho-oh.glb        # 3D 凤王模型（Draco 压缩 GLB）
        └── Parrot.glb       # Three.js 官方开源骨骼振翅飞鸟模型
```

## 致谢与参考

- **Balatro** 原作背景着色器算法思路（`background.fs` & `CRT.fs`）
- **Three.js**（`Parrot.glb` 示例模型及 WebGL / Draco 加载器）
- **@beui/tilt-card** 与 **@beui/card-dealer** 的物理弹簧倾斜与弧线发牌交互灵感

## License

[MIT](./LICENSE)
