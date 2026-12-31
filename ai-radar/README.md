# AI Radar · 智讯雷达

每日精选前沿 AI 论文、Agent Skills 与 MCP 生态项目的纯静态聚合站（860608.xyz/ai-radar），数据抓取管道与前端交互独立维护，内置 30 张主题壁纸与 8 首钢琴 BGM。

## 功能

- **三大板块**：AI Papers（HuggingFace 每日论文，含中文翻译）、Agent Skills、MCP 生态（GitHub 真实仓库数据）
- **双语切换**：双语 / 中文 / EN 三种显示模式
- **背景轮换与钢琴 BGM**：30 张 `assets/frieren-ai/` 壁纸交叉淡入轮换 + 8 首 `assets/audio/` 钢琴曲播放列表
- **每日焦点**：最高赞论文 + 最高 Star 项目 + 高频主题跑马灯
- **筛选与搜索**：分类 pills、仅看开源代码 / Trending、三种排序、即时搜索
- **数据看板**：条目总数、开源代码比例、社区点赞、Trending 交集、领域分布、关键词云、机构榜
- **跨期历史检索**：在全部历史归档中搜索，一键跳转对应日期
- **详情弹层**：论文摘要 / 作者 / 全链接；仓库描述 / Star / 安装命令
- **RSS 订阅**：每次构建同步生成合规的 `rss.xml`（可通过 `AI_RADAR_SITE_BASE` 指定域名）

## 快速开始

在仓库根目录起静态服务即可（数据站依赖 `fetch()`，需通过 HTTP 访问）：

```bash
# 1. 生成或更新数据（也可以直接运行根目录的 python3 tools/update_all.py）
python3 ai-radar/build_data.py

# 2. 起整组静态服务
python3 -m http.server 8643

# 3. 浏览器打开 http://127.0.0.1:8643/ai-radar/
```

每天运行一次 `build_data.py`（或交由仓库 `.github/workflows/daily-update.yml` 自动运行）即可累积归档（`data/archive/` 最多保留 60 期，超期日期归档自动清理）。

## build_data.py 参数与环境变量

| 参数 / 环境变量 | 说明 |
| --- | --- |
| `--date YYYY-MM-DD` | 指定数据日期（默认今天，东八区；补录旧日期不覆盖 `latest.json` 与 `rss.xml`） |
| `--no-translate` | 跳过翻译（纯英文，不耗翻译配额） |
| `--translate-all` | 翻译所有仓库描述（耗 MyMemory 配额，默认只翻译论文标题/摘要） |
| `--papers-limit / --skills-limit / --mcp-limit` | 各板块条数上限 |
| `--allow-empty` | 允许空关键板块覆盖落盘（默认拒绝以保护现有数据） |
| `-v` | 详细输出 |
| `GITHUB_TOKEN`（回退 `GH_TOKEN`） | 可选，仅发往 `api.github.com`，显著提升仓库抓取限额 |
| `AI_RADAR_SITE_BASE` | 可选，覆盖生成的 `rss.xml` 基准 URL |

翻译走 MyMemory 免费匿名接口（每日约 5000 字符配额，自动缓存到 `data/.translate_cache.json`，失败自动回退英文）。

## 目录结构

```
ai-radar/
├── index.html          # 页面骨架
├── rss.xml             # RSS 2.0 订阅源（随数据构建更新）
├── assets/
│   ├── styles.css      # 全部样式
│   ├── app.js          # 全部交互逻辑
│   ├── frieren-ai/     # 30 张壁纸
│   └── audio/          # 钢琴 BGM mp3 与 playlist.json
├── build_data.py       # 数据管道（仅用 Python 标准库，复用 tools/pipeline_common.py）
└── data/               # 生成产物
    ├── index.json      # 日期索引
    ├── latest.json     # 最新一期
    ├── archive/        # 历史归档（最多保留 60 期）
    └── .translate_cache.json  # 翻译缓存
```

## 数据源

| 数据 | 来源 | 密钥 |
| --- | --- | --- |
| 论文 | `huggingface.co/api/daily_papers` | 无需 |
| Skills / MCP 仓库 | `api.github.com/search/repositories` | 无需（支持 `GITHUB_TOKEN` 提额） |
| Trending 交集 | `github.com/trending` HTML 抓取 | 无需（失败自动降级） |
| 中文翻译 | `api.mymemory.translated.net` | 无需（有配额，带回退） |

## 实现说明

- 仓库排序采用综合热度启发式（Star 体量 × 新锐加成 × Trending 加成 × 更新新鲜度）
- 论文关键词采用领域词典 + 词频统计自动提取
- 内置主题壁纸（`assets/frieren-ai/`）与钢琴 BGM（`assets/audio/`）仅用于个人学习与非商业展示，公开二次分发请自行确认素材授权