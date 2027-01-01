---
slug: zero-framework-ai-radar-architecture
title: 零框架、零第三方依赖：用纯静态前端 + Python 标准库打造每日自动更新的 AI 情报站
date: 2026-12-31
category: AI项目
tags: [静态架构, Python标准库, GitHub Actions, CSS]
wallpaper: frieren-01.jpg
excerpt: 复盘 860608.xyz 六大子站的真实工程取舍：如何不引入任何前端打包器与 pip 依赖，靠原子写入、严格 CSP、Node 24 工作流以及 ::before 毛玻璃修复，长期稳定跑起每日自动更新的情报站群。
---

做一个每天自动抓取论文、开源趋势和安全漏洞的个人站点群，最容易走偏的方向不是功能不够炫，而是基础设施过重：为了展示几个 JSON 列表，提前引入 React 打包链、后端数据库、定时容器与一堆第三方爬虫包，半年后光是升级依赖和修构建告警就消耗掉全部维护热情。

`860608.xyz` 走了另一条克制的路线：**前端完全不经构建直接托管纯原生 HTML/CSS/ES JS，数据管道严格限定在 Python 3 标准库，定时抓取与发布全部交给 GitHub Actions 与 GitHub Pages。** 这篇文章把整套方案的模块划分、可靠性防线与几个真实踩过的坑完整复盘一遍。

## 为什么放弃打包链与第三方依赖

一套个人情报站群真正的长期成本不在首次开发，而在一年后的免维护率。把六个职能不同的子站放进同一个仓库，边界非常清晰：

| 子站路径 | 核心定位 | 运行时数据与资源 | 自动化方式 |
| --- | --- | --- | --- |
| `/` | 个人导航门户与壁纸画廊 | `data.js` 与 `assets/` 静态资源 | 手动维护 |
| `ai-radar/` | HuggingFace 论文、Agent Skills 与 MCP 雷达 | `data/latest.json` 与 `rss.xml` | 每日自动抓取 |
| `860608-radar/` | GitHub Trending 日/周/月趋势 | `data/latest.json` 与 `rss.xml` | 每日自动抓取 |
| `sec/` | CISA KEV、GHSA、NVD、EPSS 与安全论文 | `data/latest.json` 与 `rss.xml` | 每日自动抓取 |
| `860608-blog/` | 原创技术手记与静态归档 | `content/*.md` 编译生成 | `tools/build_blog.py` |
| `test/` | Three.js 连续 3D 场景展示 | 19 个 `.glb` 模型与 PBR 贴图 | 手动维护 |

这套取舍带来的直接收益很务实：任何一台装有 Python 3.12 的机器都能在几秒内启动预览或跑通全量脚本，不必创建虚拟环境，也不用担心某个上游 pip 包突然破坏 API 兼容。静态资源推送到 `main` 后直接作为 Pages 产物上传，没有 `node_modules` 缓存膨胀，也不存在构建版本漂移。

需要入口体验时，可以直接跳到 [AI 雷达](../../../ai-radar/)、[GitHub 趋势雷达](../../../860608-radar/) 和 [AI 安全雷达](../../../sec/) 对照最终呈现效果。

## 零依赖数据管道的四道可靠性防线

三个雷达子站分别由 `ai-radar/build_data.py`、`860608-radar/build_radar.py`、`sec/build_sec.py` 负责抓取，统一由 `tools/update_all.py` 调度，并复用公共模块 `tools/pipeline_common.py`。外部 API 随时可能超时、返回空体或触发限流，因此公共模块从第一天起就围绕四条原则设计。

### 1. 同目录原子写入，杜绝半成品 JSON

直接用 `open(path, "w")` 覆盖 `latest.json` 时，只要中途抛异常或进程被终止，线上就会出现截断的损坏 JSON。`atomic_write_text` 的做法是在目标文件的**同一目录**创建临时文件，完整落盘后再调用 `os.replace` 切换目录项：

```python
def atomic_write_text(path, text):
    parent = os.path.dirname(os.path.abspath(path))
    os.makedirs(parent, exist_ok=True)
    fd, tmp_path = tempfile.mkstemp(prefix=".tmp_", dir=parent)
    try:
        with os.fdopen(fd, "w", encoding="utf-8") as f:
            f.write(text)
        os.replace(tmp_path, path)
    except Exception:
        try:
            os.unlink(tmp_path)
        except OSError:
            pass
        raise
```

同目录保证了临时文件与目标文件处于同一文件系统，在 POSIX 语义下 `os.replace` 是原子操作；失败路径顺手清理 `.tmp_` 前缀文件，不会在工作树里留下垃圾。

### 2. 正则守卫归档清理与空数据保护

历史归档目录按日期保留，清理超期文件时绝不能做宽泛的通配删除。`prune_archives` 用 `^\d{4}-\d{2}-\d{2}\.json$` 严格匹配文件名，只清理不在 `keep_dates` 集合中的期次。同时，各抓取脚本默认拒绝把异常空结果覆盖写入 `latest.json` 与 `rss.xml`，只有在显式传入 `--allow-empty` 时才允许空覆写；历史日期补录也不会误覆盖当前最新快照。

### 3. 限流自适应与与系统 locale 无关的日期

GitHub API 在本地匿名调试时很容易撞上 HTTP 403/429。`github_get_json` 在遇到限流且未配置 `GITHUB_TOKEN` 时，会自动检查本机是否安装了已登录的 `gh` CLI，并在当前进程内切换为 `gh api` 降级通道，全程不读取也不打印任何凭据文件。另外，RSS 2.0 的 `pubDate` 要求英文星期和月份缩写，若直接调用 `strftime("%a, %d %b")` 会在非英文 locale 下出错，因此 `rfc822` 用固定英文数组拼装 `+0800` 时间戳。

### 4. 单站失败不阻塞整批部署

在 `.github/workflows/daily-update.yml` 中，每日 `UTC 00:15`（北京时间 `08:15`）定时触发 `update_all.py`。工作流里给抓取步骤设置了 `continue-on-error: true`，哪怕某个外部源（例如 NVD）偶发抖动导致一个子站失败，已经成功更新的另外两站数据依然会提交并触发 `deploy-pages.yml` 发布；紧接着单独的 `check-status` 任务会检测 `update_failed == 'true'` 并显式报红，既保证站点不断更，也不掩盖告警。

```yaml
# 两个工作流统一采用兼容 Node 24 的官方 Action 版本
- uses: actions/checkout@v7
- uses: actions/setup-python@v7
- uses: actions/configure-pages@v6
- uses: actions/upload-pages-artifact@v5
- uses: actions/deploy-pages@v5
```

同时，仓库里所有 `GITHUB_TOKEN` 请求头严格限制在 `github_headers()` 内，绝不会跟随传递给任何第三方 API 或翻译接口。

## 纯原生前端的安全与缓存纪律

没有构建工具并不意味着可以放松工程规范，相反更需要把安全与缓存约束变成显式规则：

1. **严格 CSP 与无内联脚本**：所有 HTML 页面统一声明 `<meta http-equiv="Content-Security-Policy">` 与 `Referrer-Policy`。交互逻辑全部外置到 `.js` 文件，禁止新增非 `application/ld+json` 的内联 `<script>`、内联 `on*=` 事件或 `javascript:` 伪协议（注意 meta CSP 中不要写无效的 `frame-ancestors`）。
2. **显式 URL 与状态校验**：渲染外部仓库、论文或漏洞链接前统一校验协议，外链必须带 `rel="noopener noreferrer"`；所有 `localStorage` 读写包在 `try/catch` 里，防止隐私模式抛异常中断首屏渲染。
3. **后台标签页降频**：像壁纸轮播这类定时器全部监听 `visibilitychange`，切走标签页时暂停触发，回来后再恢复，减少移动端耗电。
4. **手动查询参数破缓存**：静态文件没有内容哈希文件名，因此每次修改 CSS、JS 或图片后，必须同步更新对应 HTML 的 `?v=YYYYMMDDx` 参数，避免桌面浏览器和 iOS Safari 长期命中旧样式。

## 一次真实踩坑：backdrop-filter 的嵌套失效

在给全站加强毛玻璃质感时，我们遇到过一个很隐蔽的渲染问题：顶栏 `<header>` 滚动后本身呈现了漂亮的磨砂玻璃效果，但当用户在 `ai-radar/` 或导航站里点开顶栏内部挂着的下拉菜单（比如 `.portal-menu`、`.date-menu`、`.fl-dd-menu`）时，菜单背景明明配置了 `backdrop-filter: blur(32px)`，菜单底下的正文文字却依然锐利清晰，完全没有模糊。

根因在 CSS 合成规范：**给元素本身加上 `backdrop-filter` 会让它成为新的 Backdrop Root（背景隔离根）。** 挂在 `<header>` 下面的子菜单，其 `backdrop-filter` 只能采样到 `<header>` 自己的绘制层，而无法穿透 `<header>` 去模糊后面滚动的页面正文。

解法非常干净，只需把顶栏的玻璃背景剥离到伪元素 `::before` 上，让 `<header>` 本体保持透明且不建立 Backdrop Root：

```css
.site-header {
  position: fixed;
  /* 不在 header 本体设置 backdrop-filter 或 background */
}

.site-header::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  background: transparent;
  transition: background 0.35s ease, border-color 0.35s ease;
}

.site-header.is-dark-ink::before {
  background: linear-gradient(180deg, rgba(252, 251, 248, 0.64), rgba(243, 242, 237, 0.50));
  backdrop-filter: blur(28px) saturate(190%);
  -webkit-backdrop-filter: blur(28px) saturate(190%);
  border-bottom: 1px solid rgba(255, 255, 255, 0.64);
}
```

因为 `::before` 与下拉菜单是兄弟层（而非祖先层），`z-index: -1` 把磨砂层牢牢垫在导航链接下方，同时子菜单又能直接采样页面背景完成真模糊。而 `sec/` 子站使用的是浏览器原生顶层 `popover="auto"`，本身脱离了普通层叠上下文，天然不受该问题影响。

## 把博客也纳入零依赖自动化

在此之前，向 `860608-blog/` 加一篇文章需要手工改动文章页 HTML、`posts.js`、首页精选与全文列表以及 `rss.xml` 四个地方，极易漏改计数或断链。随着本次原创重构，我们补齐了 `tools/build_blog.py`——同样只用 Python 3 标准库，从 `860608-blog/content/*.md` 解析 frontmatter 与 Markdown 正文，原子生成全部静态页、分类计数、延伸阅读卡片和 RSS 订阅源。

> 好的个人站点架构不需要追逐最新的元框架；当每一个模块都可以用标准库一眼读完、独立重跑、安全回滚时，你才真正拥有它。

如果你正在搭自己的知识库或情报站，不妨按这套清单自检一遍：

- 数据落盘是否具备临时文件 + 原子替换，而不是直接覆盖线上文件？
- 外部接口失败或返回空数组时，管道是保留昨日快照还是把页面刷空？
- 定时任务发生局部源故障时，是否既不阻塞健康子站发布，又能明确暴露失败状态？
- 静态资源的缓存版本、CSP 策略与 `::before` 磨砂层级是否都经过真机和无缓存检查？
