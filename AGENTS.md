# AGENTS.md — Aureole 静态站点套件（860608.xyz）

> 本文件面向后续维护者、AI 编程工具与新会话，提供项目结构、部署状态与核心工程约定。

## 1. 项目概览

- **GitHub 仓库**：`https://github.com/liubojacob-lang/web`（默认分支：`main`）
- **线上地址**：`https://860608.xyz/`（GitHub Pages via GitHub Actions，已开启强制 HTTPS）
  - DNS 说明：当前仅配置根域名 `@` 的 A 记录，`www.860608.xyz` 暂未配置 CNAME。
- **维护者**：`liubojacob`（GitHub：`liubojacob-lang`），邮箱：`liubojacob@gmail.com`
- **视觉系列名**：`Aureole`（《葬送的芙莉莲》主题）
- **技术栈**：纯原生静态前端（HTML / CSS / ES JS + Three.js WebGL）+ Python 3 标准库数据管道 + GitHub Actions 自动更新与发布（无前端打包框架、无第三方 pip 依赖）

---

## 2. 六大子站与目录速查

| 路径 | 线上入口 | 说明 |
| --- | --- | --- |
| `/`（`index.html`, `data.js`, `robots.txt`, `sitemap.xml`, `assets/`） | `https://860608.xyz/` | 个人导航门户（`旅の栞 · 导航站`）：聚合搜索、首屏场景切换、Grimoire 书签库、5 卡片站点总览（`SG_SITES` 预览图规格 `900×521` RGB JPEG），含 SEO `robots.txt`（屏蔽 `/test/`）与自动维护的 `sitemap.xml` |
| `ai-radar/` | `https://860608.xyz/ai-radar/` | 每日 HuggingFace AI 论文、Agent Skills 与 MCP Server 雷达；含中英双语切换、30 张壁纸、8 首钢琴 BGM 自适应播放器与 `rss.xml` |
| `860608-radar/` | `https://860608.xyz/860608-radar/` | GitHub Trending 日 / 周 / 月趋势雷达、语言分布与增长图表、`rss.xml` |
| `860608-blog/` | `https://860608.xyz/860608-blog/` | 原创技术文章（`content/*.md` + `tools/build_blog.py` 自动生成 `archives/<slug>/`、`posts.js`、`index.html`、`rss.xml` 与 `sitemap.xml`） |
| `sec/` | `https://860608.xyz/sec/` | AI 安全与 CVE 情报雷达：聚合 CISA KEV、GHSA、NVD、FIRST EPSS、arXiv（cs.CR/cs.AI），含首屏 `#ssr-sec-snapshot` 与 `rss.xml` |
| `test/` | `https://860608.xyz/test/` | Three.js / WebGL 连续 3D 场景（当前已从各站导航与 Site Group 隐藏入口，并在 `robots.txt` / `sitemap.xml` 排除索引，目录保留可直链访问）：19 个 `.glb` 模型、PBR 贴图、昼夜切换与移动端折叠 HUD（`test/assets/mobile-hud.js`） |
| `tools/` | — | `pipeline_common.py`（共享标准库工具与 `sitemap.xml` / SSR 注入辅助）、`update_all.py`（三站默认并行统一更新入口，支持 `--sequential`）、`build_blog.py`（纯标准库博客静态生成脚本）、`gen_scenes.py`（程序化风景图生成） |
| `.github/workflows/` | — | `deploy-pages.yml`（推送至 `main` 自动部署）与 `daily-update.yml`（每日 UTC 00:15 / 北京时间 08:15 自动并行抓取三站雷达数据、同步 SSR 快照与 `sitemap.xml`、提交并触发部署） |

### GitHub Actions 版本约定

两个工作流均使用兼容 Node 24 的最新官方 Action 版本，请勿降级回已弃用的 Node 20 版本：

- `actions/checkout@v7`
- `actions/setup-python@v7`
- `actions/configure-pages@v6`
- `actions/upload-pages-artifact@v5`
- `actions/deploy-pages@v5`

---

## 3. 关键工程约定与防踩坑指南

### 3.1 缓存版本参数（Cache-Busting）

修改任何 CSS / JS / 图片资源后，务必同步更新对应 HTML 中的 `?v=...` 查询参数，防止桌面与 iOS Safari 命中旧缓存。当前最新参数：

- `index.html`：`styles.css?v=20270102a`、`app.js?v=20270102d`、`data.js?v=20270102a`
- `ai-radar/index.html`：`styles.css?v=20270102a`、`app.js?v=20270102c`
- `860608-blog/`：`styles.css?v=20270101a`、`posts.js?v=20261231h`、`app.js?v=20270101b`、`article.js?v=20270101b`
- `860608-radar/`：`styles.css?v=20261231m`、`app.js?v=20270102a`
- `sec/`：`styles.css?v=20270102a`、`app.js?v=20270102a`
- `test/`：`index-CfgQ8tVW.css?v=20261231k`、`mobile-hud.js?v=20261231d`

### 3.2 严格前端安全与 CSP 约束

- 全部 HTML 均配置了 `<meta http-equiv="Content-Security-Policy">` 与 `Referrer-Policy`（勿在 meta CSP 中写入无效的 `frame-ancestors`）。
- 禁止新增非 `application/ld+json` 的内联 `<script>`、`on*=` 内联事件或 `javascript:` 伪协议；交互逻辑统一放在外部 `.js` 文件。
- **`test/index.html` 特例**：必须保留 `script-src 'self' 'wasm-unsafe-eval'`（既不要删除，也不要放宽为 `'unsafe-eval'`），Three.js 内置的 meshopt WebAssembly 解码器依赖该指令加载 19 个 `.glb` 模型。
- 修改渲染或链接逻辑时，继续保持 URL / 颜色 / 日期校验（`safeUrl` / `safeHref` / `safeImgUrl` / `safeColor` / `isValidDate`）、外链 `noopener noreferrer`、`localStorage` 异常捕获以及 `visibilitychange` 后台降频。

### 3.3 零依赖数据管道

- `tools/` 以及三个雷达子站的 `ai-radar/build_data.py`、`860608-radar/build_radar.py`、`sec/build_sec.py` 坚持仅使用 **Python 3 标准库**，不引入第三方 pip 依赖。
- 管道遵循原子写入、空数据保护（默认拒绝异常空结果覆盖落盘）以及历史补录不覆盖 `latest.json`、`rss.xml` 与各站 `index.html` 的 SSR 爬虫快照。
- `tools/update_all.py` 默认使用标准库 `ThreadPoolExecutor` 多站并行抓取，更新完成后自动刷新根目录 `sitemap.xml`（可用 `--sequential` 切回串行）。
- `ai-radar/build_data.py` 输出每篇论文时必须包含 `rank` 字段（前端同时保留基于索引的兜底显示）。

### 3.4 移动端与响应式要点

- **导航门户 `#grimoire`**：在 `≤960px` 下 `.grimoire-top` 纵向堆叠且 `.grimoire-controls` 设置 `flex: none; width: 100%`（避免与标题同行被挤压）；在 `≤640px` 下分类胶囊自然换行。
- **`ai-radar/` BGM 播放器**：
  - 所有控制图标统一使用内联 SVG，避免 iOS 将 Unicode 字符渲染为蓝色 emoji 方块。
  - 移动端（`≤640px`）为居中底部浮动抽屉，带 `#bgmBackdrop` 遮罩（展开时隐藏重复的 `.bgm-pill`）；PC / 平板端（`>640px`）为右下角无遮罩浮层，支持 `Esc` 关闭。
  - 双端进度条均支持 Pointer Events 拖拽调节与键盘方向键 `±5s` 快进/快退。
- **3D 场景 `test/`**：移动端通过 `test/assets/mobile-hud.js` 提供可折叠 HUD。

---

## 4. 本地开发与常用命令

数据子站依赖 `fetch()` 加载本地 JSON，请通过 HTTP 服务预览（勿直接用 `file://` 打开）：

```bash
# 本地启动静态预览服务
python3 -m http.server 8643

# 统一更新三站雷达数据（或使用 --only ai,sec / --no-translate）
python3 tools/update_all.py

# 单独更新单个雷达站
python3 ai-radar/build_data.py
python3 860608-radar/build_radar.py
python3 sec/build_sec.py

# 根据 860608-blog/content/*.md 重新生成博客静态页、posts.js 与 rss.xml
python3 tools/build_blog.py
```

---

## 5. 可选的后续优化方向

- 自定义 `data.js` 中的个人常用书签。
- 在 `860608-blog/` 中持续新增或更新个人原创文章。
- 按需决定是否调整系列视觉名 `Aureole`。
- 如需访问 `www.860608.xyz`，在阿里云 DNS 添加一条 `www` → `liubojacob-lang.github.io` 的 CNAME 记录。
- 如需加快每日 `sec/` 的 NVD 漏洞拉取速度，可在 GitHub 仓库 Secrets 中配置 `NVD_API_KEY`。
