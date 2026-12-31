# 图片目录说明

## 当前启用的图：`../frieren/`

站点当前默认使用位于 `assets/frieren/` 的 **5 张芙莉莲主题图**，
由 `data.js` 的 `gallery[].img`、`site.grimoireBg`、`site.archImage` 驱动：

| 文件 | 用在哪 |
| --- | --- |
| `cottage-meadow.jpg` | Hero 场景 By Meadow + 画廊画框 1 |
| `hero-dawn.jpg` | Hero 场景 By Dawn + 画廊画框 2 |
| `bluemoon-hill.jpg` | Hero 场景 By Blue Moon + 画廊画框 3 + Grimoire 磨砂背景 |
| `frieren-himmel.jpg` | 画廊画框 4 + 拱门画框 |
| `frieren-flower.jpg` | 画廊画框 5 |

> 说明：主题插画仅作个人非商业展示使用；如需替换无版权图片，可使用下方 `alt/` 目录中的程序化生成风景图。

## 本目录（`assets/scenes/`）：自定义覆盖插槽

放一张与壁纸 ID 同名的图片（`.jpg`/`.png`/`.webp`），会**覆盖** data.js 里的默认图：

```
assets/scenes/cottage-meadow.jpg   → 覆盖画框 1
assets/scenes/grimoire-bg.jpg      → 覆盖 Grimoire 磨砂背景
assets/scenes/arch.jpg             → 覆盖拱门画框
```

ID 即 `data.js` 中 `gallery[].id` 的值。放置覆盖图后，需将 `data.js` 中的 `site.enableSceneOverrides` 设为 `true`（默认 `false`，避免未放覆盖图时触发 404 探测）；删除覆盖图并恢复 `false` 即回到 `data.js` 默认。

## `alt/` 子目录：程序化生成的原创备用图

`alt/` 里是早前用 `tools/gen_scenes.py` 代码绘制的**无版权原创风景图**
（分层天空/星野/山脊/花田/萤火）。如需启用某张，把 `alt/` 里对应文件
复制回本目录并改成上表的 ID 文件名即可；或用 `tools/gen_scenes.py` 重新生成/调整。