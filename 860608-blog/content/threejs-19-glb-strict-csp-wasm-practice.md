---
slug: threejs-19-glb-strict-csp-wasm-practice
title: 在严格 CSP 下渲染 19 个 GLB 模型：Three.js、Meshopt WASM 与移动端 HUD 降级实践
date: 2026-12-26
category: AI项目
tags: [Three.js, WebGL, CSP, WebAssembly]
wallpaper: frieren-06.jpg
excerpt: 拆解 860608.xyz/test/ 连续 3D 世界的前端安全与体验实践：18.14 MB 场景资产如何在零 'unsafe-eval' 的严格 CSP 下通过 'wasm-unsafe-eval' 解码，以及如何零侵入完成移动端 HUD 折叠降级。
---

绝大多数 WebGL 展示页在上线部署时，遇到 Content Security Policy（CSP）报错的第一反应就是图省事加上 `'unsafe-eval'`，甚至把整个 `default-src` 放开成通配符。但 [连续 3D 世界（test/）](../../../test/) 作为 `860608.xyz` 六大子站之一，坚持和门户、雷达站保持同等级的严格安全基线——**既要流畅加载 19 个 `.glb` 三维模型与多套昼夜光照，又绝不把页面暴露在任意字符串代码执行的风险里。**

这篇文章复盘 `test/` 子站的真实资源体量、CSP 每一条指令的精确职责，以及我们在不重新编译 Three.js bundle 的前提下，怎么用 7 行原生 JS 完成移动端 HUD 折叠降级。

## 场景体量与核心交互设计

整个 3D 场景还原了一块 **`480m × 760m` 的无缝连续大陆**，串联了六个主题区域，支持拖拽环视、滚轮贴地缩放、一镜到底北行飞跃、`WASD` 街巷漫步（带 `Shift` 加速与 `Q/E` 升降）、俯瞰全大陆、`H` 键纯净视角，以及 `auto / day / dusk / night` 四档天色切换。

磁盘上的 19 个 `.glb` 世界模型合计约 **18.14 MB**，按体积排序靠前的主力资产如下：

| 模型文件 | 体积 | 场景作用 |
| --- | --- | --- |
| `winter_pine.glb` | 3,177.5 KB | 北方雪松植被（高频实例化复用） |
| `ausserst_castle.glb` | 2,504.7 KB | 魔法都市奥伊萨斯特主城堡 |
| `ende_castle.glb` | 1,823.4 KB | 北方高原恩德城堡地标 |
| `house_b.glb` | 1,772.5 KB | 城邦民居建筑变体 B |
| `house_a.glb` | 1,376.7 KB | 城邦民居建筑变体 A |
| `oak_tree.glb` | 1,149.8 KB | 丘陵与街景橡树 |
| `stall.glb` | 1,028.4 KB | 集市摊位前景细节 |
| `cart.glb` | 935.5 KB | 街巷木车道具 |

其余 11 个 `.glb` 资产补齐了植被、装饰与建筑细节。为了不让首屏在 18 MB 资产流式加载期间变成一块漆黑或卡死的画布，`test/index.html` 在最顶层铺设了半透明羊皮纸风格的 `#loader` 进度幕布，实时更新加载进度条与当前阶段文案，所有模型就绪后再平滑淡出。

## 为什么必须精确锁定 `'wasm-unsafe-eval'`

这是整个 `test/` 子站最容易被后来者误改的一行配置。`test/index.html` 中的 CSP 策略如下：

```html
<meta http-equiv="Content-Security-Policy"
      content="default-src 'self';
               script-src 'self' 'wasm-unsafe-eval';
               style-src 'self' 'unsafe-inline';
               font-src 'self' data:;
               img-src 'self' data: blob:;
               media-src 'self' blob:;
               connect-src 'self' data: blob:;
               worker-src 'self' blob:;
               object-src 'none';
               base-uri 'self'" />
```

把它拆开来看，每一条放行都有不可替代的原因，也划清了最小权限边界：

| CSP 指令 | 取值 | 为什么需要 | 为什么不放得更宽 |
| --- | --- | --- | --- |
| `script-src` | `'self' 'wasm-unsafe-eval'` | Three.js 内置的 meshopt WebAssembly 解码器需要编译并实例化 WASM 模块 | **绝不放宽为 `'unsafe-eval'`**，后者会同时解封 JS 的 `eval()` 与 `new Function()` |
| `img-src` / `media-src` | `'self' data: blob:` | 解析 `.glb` 内嵌纹理贴图与音频时，浏览器会创建内存 `blob:` URL | 禁止任意外链域名图片与媒体，避免隐私外泄或第三方资源劫持 |
| `connect-src` | `'self' data: blob:` | 支持 `fetch` 拉取同源 `.glb` 二进制、`data:` 内联 WASM 与 `blob:` 资源 | 阻断脚本向未知外部主机发起静默请求 |
| `worker-src` | `'self' blob:` | 兼容多线程解码或后台资产处理创建的 Blob Worker | 防止拉起外站 Worker 脚本 |
| `object-src` / `base-uri` | `'none'` / `'self'` | 封死传统插件对象注入与 `<base>` 标签劫持相对路径 | 保持与全站其余页面完全一致的安全底线 |

尤其要注意 `'wasm-unsafe-eval'` 这个容易踩坑的点：**删除它，19 个压缩后的 `.glb` 模型在 Chrome、Firefox 与 Safari 下会直接解码失败，页面永远卡在加载幕布；放宽成 `'unsafe-eval'`，又白白丢掉了防范动态脚本执行的核心屏障。** 保留且仅保留 `'wasm-unsafe-eval'`，是现代 WebGL 站点兼顾性能与安全的最优解。

另外，由于 Meta 标签版的 CSP 不支持 `frame-ancestors`，我们同样遵守全站约定不在 `<meta>` 里写无效指令。

## 零侵入的移动端 HUD 降级方案

在桌面宽屏上，左下角的 `.region-hud` 城邦详情卡片（包含区域名、时代背景、建筑介绍、引语与飞跃按钮）和底部导航 dock 共存非常舒服；但一到手机竖屏，这块常驻卡片就会把三分之一的 3D 画面遮得严严实实。

更棘手的是，Three.js 主逻辑已经被打包为现成的 ES 模块（`./assets/index-CcpfsMQD.js`）。为了一个初始折叠态就去重搭构建环境并反改 bundle 显然不划算。我们的做法是在 HTML 尾部外置引入一个极小的 `defer` 脚本 `test/assets/mobile-hud.js`：

```javascript
(function () {
  if (!window.matchMedia("(max-width: 960px)").matches) return;
  var hud = document.getElementById("region-hud");
  var btn = document.getElementById("btn-toggle-hud");
  if (hud) hud.classList.add("is-collapsed");
  if (btn) btn.textContent = "+";
})();
```

配合 `viewport-fit=cover` 与主样式表里的 `.region-hud.is-collapsed` 规则，桌面端（`> 960px`）行为丝毫不变；移动端与竖屏平板（`≤ 960px`）打开即默认收起卡片、把按钮图标切成 `+`，把 3D 视野完整还给用户，点一下依然随时展开。因为脚本是外部文件而非内联 `<script>`，也完全契合严格 CSP。

## 回顾与自检要点

如果你也要往静态站点里塞进重型 Three.js / WebGL 子站，推荐先核对这几件事：

1. **先盘点解码器依赖**：使用了 meshopt 或 Draco 压缩的 `.glb` 时，提前在 `script-src` 中精确开启 `'wasm-unsafe-eval'`，并在无痕窗口验证加载幕布是否能正常消失、控制台有无 CSP 拒绝告警。
2. **用 `blob:` 兜住内嵌纹理而非放开 `*`**：尽量把模型、贴图与音频全部同源托管，只额外开放必要的 `data:` / `blob:`。
3. **小屏首屏先让出画布**：3D 体验的核心是视口占比；哪怕不动主 bundle，也可以用几行外置 `defer` 脚本 + `matchMedia` 优雅折叠信息卡片，同时保留随时展开的交互入口。

想直接感受四档天色切换和 19 个模型的连续大陆漫游，欢迎打开 [葬送的芙莉莲 · 连续 3D 世界](../../../test/) 亲自飞一圈。
