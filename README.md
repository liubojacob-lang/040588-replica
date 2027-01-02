# Aureole · 旅の栞

> 以《葬送的芙莉莲》为视觉灵感的个人纯静态站点群——集个人导航、AI 论文与 Skills 雷达、GitHub 开源趋势、技术手记与 AI 安全/CVE 预警于一体（另保留 WebGL 3D 实验场景直链）。

- **在线访问**：[https://860608.xyz/](https://860608.xyz/)
- **技术特点**：纯静态前端、零第三方依赖的 Python 标准库数据管道、GitHub Actions 每日自动抓取并部署至 GitHub Pages、全站响应式适配桌面与移动端、全数据站内置 RSS 2.0 订阅。

---

## 站点一览

| 站点 | 目录 | 在线入口 | 说明 / 数据更新 |
| --- | --- | --- | --- |
| **旅の栞 · 导航站** | `/` | [进入导航站](https://860608.xyz/) | 站点群总入口，聚合搜索引擎、首屏场景切换、魔导书书签与站点群实时探测（`data.js` 驱动） |
| **AI Radar · 智讯雷达** | `ai-radar/` | [进入 AI 雷达](https://860608.xyz/ai-radar/) | 每日精选 HuggingFace AI 论文、Agent Skills 与 MCP 生态项目（`python3 ai-radar/build_data.py`） |
| **Aureole Radar · 开源趋势** | `860608-radar/` | [进入趋势雷达](https://860608.xyz/860608-radar/) | GitHub Trending 日 / 周 / 月趋势榜单、语言分布与增长可视化（`python3 860608-radar/build_radar.py`） |
| **Aureole Journal · 技术手记** | `860608-blog/` | [进入技术博客](https://860608.xyz/860608-blog/) | 8 篇原创技术文章（大模型推理、量化、Agent 与 AI 安全），支持专题筛选与全文检索（`python3 tools/build_blog.py`） |
| **AI 安全与 CVE 雷达** | `sec/` | [进入安全雷达](https://860608.xyz/sec/) | 每日聚合 CISA KEV、GHSA、NVD、FIRST EPSS 与 arXiv AI 安全论文（`python3 sec/build_sec.py`） |
| **连续 3D 世界（隐藏入口）** | `test/` | [直链访问](https://860608.xyz/test/) | 已从各站导航隐藏，保留直链；基于 WebGL 的连续 3D 大陆漫游体验，含 19 个 GLB 模型与昼夜切换 |

---

## 核心特性

- **零后端依赖**：全部页面均为纯静态资源，直接托管于 GitHub Pages 或任意静态托管服务即可运行，且所有资源均采用相对路径，兼容根路径与子路径部署。
- **自动化数据管道**：三个雷达站的数据抓取脚本仅依赖 Python 3 标准库（共享 [`tools/pipeline_common.py`](tools/pipeline_common.py)），支持原子写入、空数据保护、历史补录防覆盖及超期归档自动清理。
- **每日自动同步与发布**：内置 GitHub Actions 定时任务与 Pages 发布流水线，无需维护服务器即可保持每日数据与 RSS 2.0 订阅源持续更新。
- **移动端适配**：全站支持桌面与移动视口自适应布局（含折叠导航、16px 防缩放输入与 3D 场景移动 HUD 折叠）。

---

## 本地运行

在仓库根目录启动本地静态服务器即可预览完整站点群（数据驱动子站依赖 `fetch()`，请通过 HTTP 访问而非 `file://`）：

```bash
python3 -m http.server 8643
# 浏览器打开 http://127.0.0.1:8643/
```

---

## 数据更新与自动化

### 一键更新全部数据站

```bash
# 同时更新 AI 雷达 / 开源趋势雷达 / AI 安全与 CVE 雷达
python3 tools/update_all.py

# 仅更新指定站点、跳过翻译，或指定 RSS 基准 URL
python3 tools/update_all.py --only ai,sec --no-translate
python3 tools/update_all.py --site-base https://860608.xyz
```

### 单站单独运行

```bash
python3 ai-radar/build_data.py        # AI 论文 + Skills + MCP（含中文翻译）
python3 860608-radar/build_radar.py   # GitHub Trending 日/周/月榜
python3 sec/build_sec.py              # CISA KEV + GHSA + NVD + EPSS + arXiv
```

### 可选环境变量

所有数据脚本均可匿名直接运行；配置以下环境变量可提升接口限额或定制 RSS 地址：

| 变量 | 用途 |
| --- | --- |
| `GITHUB_TOKEN`（回退 `GH_TOKEN`） | 仅发往 `api.github.com`，避免匿名限流导致仓库信息 / GHSA 抓取受限 |
| `NVD_API_KEY` | 仅发往 NVD API 2.0，提升安全雷达漏洞详情补全速率 |
| `AI_RADAR_SITE_BASE` / `RADAR_SITE_BASE` / `SEC_SITE_BASE` | 覆盖对应站点 `rss.xml` 中的 `<link>` 基准 URL |

### GitHub Actions 自动调度与部署

- **定时更新**：[`.github/workflows/daily-update.yml`](.github/workflows/daily-update.yml) 每天北京时间 `08:15` 自动运行 `tools/update_all.py`，提交各站 `data/` 与 `rss.xml` 变更并自动触发部署，同时支持手动 `workflow_dispatch`。
- **自动部署**：[`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) 在推送到 `main` 或由每日更新调用时自动构建并发布到 GitHub Pages。
- 可在仓库 **Variables** 中配置 `SITE_BASE`（留空则自动使用 GitHub Pages 地址），在 **Secrets** 中配置 `NVD_API_KEY`。

如需本机 `cron` 调度，可参考：

```cron
15 8 * * * cd /path/to/your-repo && python3 tools/update_all.py >> data_update.log 2>&1
```

> 数据管道默认拒绝异常空结果覆盖落盘（可加 `--allow-empty` 强制写入），补录历史日期时不会覆盖 `latest.json` 与 `rss.xml`。更多参数说明见 [`ai-radar/README.md`](ai-radar/README.md)。

---

## 目录结构

```text
.
├── index.html                  # 导航站总入口
├── data.js                     # 导航站配置（书签、搜索引擎、子站链接与主题图）
├── assets/                     # 导航站样式、交互脚本与场景壁纸
│   └── scenes/alt/             # tools/gen_scenes.py 生成的原创程序化风景图
├── ai-radar/                   # AI 论文与 Skills 雷达（含 build_data.py、data/、rss.xml）
├── 860608-radar/               # GitHub 开源趋势雷达（含 build_radar.py、data/、rss.xml）
├── 860608-blog/                # 技术博客（首页、rss.xml、content/*.md 源码与自动生成的 archives/<slug>/）
├── sec/                        # AI 安全与 CVE 雷达（含 build_sec.py、data/、rss.xml）
├── test/                       # 连续 3D 世界（隐藏导航入口，保留直链；GLB 模型、PBR 贴图与字体）
├── tools/                      # 统一更新入口、公共管道工具、build_blog.py 与程序化场景生成脚本
└── .github/workflows/          # 每日自动抓取与 GitHub Pages 部署流水线
```

---

## 自定义配置

- **导航站链接与书签**：直接编辑 [`data.js`](data.js) 中的 `bookmarks`、`searchEngines` 及 `site.*Url` 即可生效。
- **自定义壁纸覆盖**：默认关闭 `assets/scenes/` 自动探测以避免无图时触发 404；如需放自定义图片覆盖场景，请将 `data.js` 中的 `site.enableSceneOverrides` 设为 `true`，用法见 [`assets/scenes/README.md`](assets/scenes/README.md)。
- **无版权程序化风景图**：[`assets/scenes/alt/`](assets/scenes/alt/) 附带由 [`tools/gen_scenes.py`](tools/gen_scenes.py) 生成的原创程序化风景图，可按需替换使用。

---

## 致谢与说明

- 本项目由 liubojacob 维护，数据抓取管道、自动化部署流程及移动端适配均为独立工程实现。
- 项目数据全部来自公开 API 与页面实时抓取（HuggingFace、GitHub、CISA KEV、GHSA、NVD、FIRST EPSS、arXiv）；其中开源趋势雷达「月榜」基于近 30 天新建高星仓库构建，安全雷达分类与风险评分采用规则启发式计算。
- 仓库中的主题插画、壁纸与钢琴音频素材仅作个人学习与非商业展示使用；如需二次公开分发，请自行确认相关素材授权或替换为 `assets/scenes/alt/` 中的程序化生成图片。
