#!/usr/bin/env python3
"""
AI Radar 数据管道（860608.xyz）
================================
每日抓取真实数据，生成与前端约定格式的 JSON：

  data/index.json          { latest, updated_at, dates[] }
  data/latest.json         最新一期完整数据
  data/archive/YYYY-MM-DD.json  历史归档（每期一份）

数据源（全部为公开 API，无需密钥）：
  1. HuggingFace Daily Papers  https://huggingface.co/api/daily_papers
  2. GitHub Search API         https://api.github.com/search/repositories
  3. GitHub Trending（HTML 抓取，失败自动降级）
  4. MyMemory 免费翻译（有每日匿名配额，自动缓存；失败回退英文）

用法：
  python3 build_data.py                 # 抓今天的数据
  python3 build_data.py --no-translate  # 跳过翻译（纯英文）
  python3 build_data.py --translate-all # 翻译所有仓库描述（费配额）

建议每天定时运行一次（cron / launchd），归档会自动累积。
"""

import argparse
import html
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
import urllib.error
from datetime import datetime, timedelta

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.dirname(BASE_DIR)
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from tools.pipeline_common import (  # noqa: E402
    TZ,
    atomic_write_json,
    atomic_write_text,
    compute_retained_dates,
    get_github_token,
    github_get_json,
    github_headers as _github_headers,
    inject_html_block,
    load_index_dates,
    prune_archives,
    retry_after_seconds,
    rfc822 as _rfc822,
    safe_http_url,
    validate_date,
)

DATA_DIR = os.path.join(BASE_DIR, "data")
ARCHIVE_DIR = os.path.join(DATA_DIR, "archive")
CACHE_FILE = os.path.join(DATA_DIR, ".translate_cache.json")
MAX_ARCHIVES = 60

UA = "aureole-ai-radar/1.0 (+https://860608.xyz/ai-radar/)"
# 站点对外基准 URL（生成 rss.xml 的 <link> 用；部署到正式域名后可通过环境变量覆盖）
DEFAULT_SITE_BASE = "http://localhost:8643/ai-radar"


def github_headers():
    return _github_headers(UA)


def write_rss(edition, out_path):
    """由当期数据生成 RSS 2.0 订阅源（item 严格置于 channel 内）。"""
    from xml.sax.saxutils import escape
    site_base = os.environ.get("AI_RADAR_SITE_BASE", DEFAULT_SITE_BASE).rstrip("/")
    try:
        pub = datetime.strptime((edition.get("updated_at") or "")[:19], "%Y-%m-%d %H:%M:%S").replace(tzinfo=TZ)
    except Exception:  # noqa: BLE001
        pub = datetime.now(TZ)
    date_str = edition.get("date", "")
    lines = ['<?xml version="1.0" encoding="UTF-8"?>',
             '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
             '  <channel>',
             '    <title>AI 智讯雷达 · Aureole AI</title>',
             f'    <link>{escape(site_base)}/</link>',
             f'    <atom:link href="{escape(site_base)}/rss.xml" rel="self" type="application/rss+xml" />',
             '    <description>每日精选 AI 前沿论文、Agent Skills 与 MCP 生态双语速览。</description>',
             '    <language>zh-CN</language>',
             f'    <lastBuildDate>{_rfc822(pub)}</lastBuildDate>']
    for p in edition.get("papers", []):
        title = f"[Paper] {p.get('title_zh') or p.get('title', '')}"
        link = p.get("arxiv_url") or p.get("hf_url", "")
        desc = (p.get("summary_zh") or p.get("summary", ""))[:300]
        lines += ['    <item>',
                  f'      <title>{escape(title)}</title>',
                  f'      <link>{escape(link)}</link>',
                  f'      <guid isPermaLink="false">ai-paper-{escape(date_str)}-{escape(str(p.get("id", "")))}</guid>',
                  f'      <pubDate>{_rfc822(pub)}</pubDate>',
                  f'      <category>{escape(p.get("category", ""))}</category>',
                  f'      <description>{escape(desc)}</description>',
                  '    </item>']
    lines += ['  </channel>', '</rss>']
    atomic_write_text(out_path, "\n".join(lines) + "\n")


def _clean_text(text, max_len=0):
    s = re.sub(r"\s+", " ", html.unescape(str(text or ""))).strip()
    if max_len and len(s) > max_len:
        s = s[:max_len].rstrip() + "..."
    return s


def write_ssr_snapshot(edition, html_path):
    """将当期核心内容同步至 index.html 的 SSR 爬虫快照区，供无 JS 爬虫与首屏读取。"""
    cards = []
    for p in (edition.get("papers") or [])[:12]:
        cat = html.escape(_clean_text(p.get("category") or "AI 前沿"))
        upvotes = int(p.get("upvotes") or 0)
        href = html.escape(safe_http_url(p.get("arxiv_url") or p.get("hf_url")), quote=True)
        title_en = _clean_text(p.get("title") or "")
        title_main = _clean_text(p.get("title_zh") or title_en)
        summary = _clean_text(p.get("summary_zh") or p.get("summary") or "", 380)
        sub_html = f'<div class="card-sub-title">{html.escape(title_en)}</div>' if title_en else ""
        cards.append(
            f'<article class="bento-card">'
            f'<div class="card-top-row"><span class="cat-tag">{cat}</span><span class="cat-tag">▲ {upvotes:,}</span></div>'
            f'<h3 class="card-title"><a href="{href}" target="_blank" rel="noopener noreferrer">{html.escape(title_main)}</a></h3>'
            f'{sub_html}'
            f'<p class="card-summary">{html.escape(summary)}</p>'
            f'</article>'
        )
    for label, key in (("Agent Skill", "skills"), ("MCP Server", "mcp")):
        for r in (edition.get(key) or [])[:6]:
            stars = int(r.get("stars") or 0)
            href = html.escape(safe_http_url(r.get("url")), quote=True)
            name = html.escape(_clean_text(r.get("full_name") or ""))
            desc = html.escape(_clean_text(r.get("description_zh") or r.get("description") or "", 320))
            cards.append(
                f'<article class="bento-card">'
                f'<div class="card-top-row"><span class="cat-tag">{label}</span><span class="cat-tag">★ {stars:,}</span></div>'
                f'<h3 class="card-title"><a href="{href}" target="_blank" rel="noopener noreferrer">{name}</a></h3>'
                f'<p class="card-summary">{desc}</p>'
                f'</article>'
            )
    if not cards:
        return False
    inner = "\n" + "\n".join(cards) + "\n"
    return inject_html_block(html_path, "<!-- SSR_SNAPSHOT_START -->", "<!-- SSR_SNAPSHOT_END -->", inner)

# ---------------------------------------------------------------- 工具函数

def http_get(url, headers=None, timeout=25, retries=2):
    """带重试的 GET，返回 bytes。"""
    h = {"User-Agent": UA}
    if headers:
        h.update(headers)
    last_err = None
    for attempt in range(retries + 1):
        try:
            req = urllib.request.Request(url, headers=h)
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read()
        except Exception as e:  # noqa: BLE001
            last_err = e
            if attempt < retries:
                time.sleep(1.5 * (attempt + 1))
    raise RuntimeError(f"GET failed: {url} ({last_err})")


def http_get_json(url, headers=None, timeout=25, retries=2):
    return json.loads(http_get(url, headers=headers, timeout=timeout, retries=retries).decode("utf-8"))


def load_cache():
    if os.path.exists(CACHE_FILE):
        try:
            with open(CACHE_FILE, encoding="utf-8") as f:
                return json.load(f)
        except Exception:  # noqa: BLE001
            pass
    return {}


def save_cache(cache):
    atomic_write_json(CACHE_FILE, cache)


# ---------------------------------------------------------------- 翻译（MyMemory + 缓存）

class Translator:
    """MyMemory 免费匿名翻译，带本地缓存与配额保护。失败一律回退原文。"""

    def __init__(self, enabled=True, verbose=False):
        self.enabled = enabled
        self.verbose = verbose
        self.cache = load_cache()
        self.stats = {"cache_hits": 0, "mymemory_ok": 0, "fallback_en": 0}
        self._last_call = 0.0

    def zh(self, text):
        """返回中文译文；失败返回空字符串（前端自动回退英文）。"""
        text = (text or "").strip()
        if not text or not self.enabled or len(text) > 480:
            if text:
                self.stats["fallback_en"] += 1
            return ""
        key = text.lower()
        if key in self.cache:
            self.stats["cache_hits"] += 1
            return self.cache[key]
        # 简单限速，避免触发 429
        wait = 1.05 - (time.time() - self._last_call)
        if wait > 0:
            time.sleep(wait)
        self._last_call = time.time()
        url = ("https://api.mymemory.translated.net/get?" + urllib.parse.urlencode(
            {"q": text[:480], "langpair": "en|zh-CN"}))
        try:
            data = http_get_json(url, timeout=15, retries=1)
            out = (data.get("responseData") or {}).get("translatedText", "")
            status = data.get("responseStatus")
            if out and status == 200 and "MYMEMORY WARNING" not in out.upper() and "QUERY LENGTH" not in out.upper():
                out = out.replace("&#39;", "'").replace("&amp;", "&")
                self.stats["mymemory_ok"] += 1
                self.cache[key] = out
                return out
        except Exception as e:  # noqa: BLE001
            if self.verbose:
                print(f"  [translate] fail: {e}", file=sys.stderr)
        self.stats["fallback_en"] += 1
        return ""


# ---------------------------------------------------------------- HuggingFace 论文

HF_PAPERS_API = "https://huggingface.co/api/daily_papers?limit=40"

# 关键词词典 → 分类（按命中权重归类）
CATEGORY_RULES = [
    ("AI 安全与对齐", ["safety", "alignment", "jailbreak", "red team", "privacy", "backdoor", "adversarial", "hallucination"]),
    ("Agent 与编排", ["agent", "multi-agent", "tool use", "orchestration", "planning", "workflow", "assistant"]),
    ("Coding Skills", ["code generation", "code model", "program synthesis", "repository", "commit", "pull request", "software engineering", "debugging"]),
    ("多模态与视觉", ["multimodal", "vision", "image", "video", "visual", "diffusion", "3d", "speech", "audio"]),
    ("训练与微调", ["fine-tuning", "pretraining", "reinforcement learning", "rlhf", "distillation", "training", "quantization", "efficiency"]),
    ("大模型与推理", ["reasoning", "llm", "language model", "chain-of-thought", "inference", "benchmark", "evaluation"]),
]

KEYWORD_TERMS = [
    "reasoning", "multimodal", "agent", "reinforcement learning", "diffusion",
    "transformer", "benchmark", "code generation", "retrieval", "alignment",
    "safety", "hallucination", "fine-tuning", "quantization", "attention",
    "vision-language", "speech", "robotics", "planning", "tool use",
    "knowledge", "distillation", "mixture-of-experts", "long context",
    "evaluation", "generation", "segmentation", "detection", "translation",
]


def classify_paper(text):
    t = text.lower()
    best, best_hits = "大模型与推理", 0
    for cat, terms in CATEGORY_RULES:
        hits = sum(1 for w in terms if w in t)
        if hits > best_hits:
            best, best_hits = cat, hits
    return best


def extract_keywords(text, limit=5):
    t = text.lower()
    found = [k for k in KEYWORD_TERMS if k in t]
    # 再补几个高频实词
    if len(found) < limit:
        words = re.findall(r"[a-z][a-z\-]{3,}", t)
        stop = {"that", "this", "with", "from", "these", "those", "they", "their",
                "which", "have", "been", "were", "are", "can", "propose", "present",
                "show", "using", "used", "new", "approach", "method", "results",
                "model", "models", "paper", "work", "state", "art", "large"}
        freq = {}
        for w in words:
            if w not in stop:
                freq[w] = freq.get(w, 0) + 1
        for w, _ in sorted(freq.items(), key=lambda x: -x[1]):
            if len(found) >= limit:
                break
            if w not in found and not any(w in f for f in found):
                found.append(w)
    return found[:limit]


def fetch_papers(tr, limit=24, verbose=False):
    print("→ 抓取 HuggingFace Daily Papers ...")
    items = http_get_json(HF_PAPERS_API)
    papers = []
    for it in items:
        if len(papers) >= limit:
            break
        p = it.get("paper") or {}
        arxiv_id = p.get("id") or ""
        if not arxiv_id:
            continue
        title = (p.get("title") or "").strip()
        abstract = re.sub(r"\s+", " ", (p.get("summary") or "").strip())
        if not title:
            continue
        summary = abstract[:240].rsplit(" ", 1)[0] if len(abstract) > 240 else abstract
        org = it.get("organization") or ""
        if isinstance(org, dict):
            org = org.get("name") or org.get("fullname") or ""
        if not org:
            authors = p.get("authors") or []
            if authors:
                a0 = authors[0]
                org = a0 if isinstance(a0, str) else (a0.get("name") or (a0.get("user") or {}).get("fullname") or "")
            else:
                org = ""
        gh = p.get("githubRepo") or ""
        if gh and not gh.startswith("http"):
            gh = "https://github.com/" + gh.lstrip("/")
        papers.append({
            "rank": len(papers) + 1,
            "id": arxiv_id,
            "title": title,
            "title_zh": tr.zh(title),
            "summary": summary,
            "summary_zh": tr.zh(summary),
            "abstract": abstract,
            "upvotes": int(p.get("upvotes") or 0),
            "comments": int(it.get("numComments") or 0),
            "authors": [a if isinstance(a, str) else (a.get("name") or (a.get("user") or {}).get("fullname") or "")
                        for a in (p.get("authors") or [])][:8],
            "author_count": len(p.get("authors") or []),
            "organization": org or "arXiv",
            "published_at": (it.get("publishedAt") or p.get("publishedAt") or "")[:10],
            "keywords": extract_keywords(title + " " + abstract),
            "category": classify_paper(title + " " + abstract),
            "arxiv_url": f"https://arxiv.org/abs/{arxiv_id}",
            "pdf_url": f"https://arxiv.org/pdf/{arxiv_id}",
            "hf_url": f"https://huggingface.co/papers/details/{arxiv_id}",
            "github_url": gh,
            "project_url": p.get("projectPage") or "",
            "has_code": bool(gh),
        })
        if verbose:
            print(f"  · {arxiv_id}  ▲{papers[-1]['upvotes']}  {title[:60]}")
    print(f"  拿到 {len(papers)} 篇论文")
    return papers


# ---------------------------------------------------------------- GitHub 仓库

LANG_COLORS = {
    "Python": "#3572A5", "TypeScript": "#3178C6", "JavaScript": "#f1e05a",
    "Rust": "#dea584", "Go": "#00ADD8", "Java": "#b07219", "C++": "#f34b7d",
    "C": "#555555", "C#": "#178600", "Ruby": "#701516", "PHP": "#4F5D95",
    "Swift": "#F05138", "Kotlin": "#A97BFF", "Shell": "#89e051", "Jupyter Notebook": "#DA5B0B",
    "Dart": "#00B4AB", "Lua": "#000080", "Zig": "#ec915c", "Elixir": "#6e4a7e",
    "Haskell": "#5e5086", "Scala": "#c22d40", "R": "#198CE7", "Vue": "#41b883",
}

# 官方生态白名单（Agent Skills 方向的知名官方仓库）
OFFICIAL_SKILL_REPOS = [
    "anthropics/skills",
    "anthropics/claude-code",
    "microsoft/playwright-mcp",
    "modelcontextprotocol/servers",
    "openai/openai-agents-python",
]

def gh_search(query, per_page=30, sort="stars"):
    url = ("https://api.github.com/search/repositories?" + urllib.parse.urlencode({
        "q": query, "per_page": per_page, "sort": sort, "order": "desc"}))
    data = github_get_json(url, UA, timeout=25, retries=3)
    return data.get("items") or []


def fetch_trending_repos(verbose=False):
    """抓 GitHub Trending 页面拿当日热门仓库名单；失败返回空集合。"""
    try:
        html = http_get("https://github.com/trending?since=daily", timeout=20).decode("utf-8", "ignore")
        repos = set(re.findall(r'<a[^>]+href="/([^/"\s]+/[^/"\s]+)"[^>]*>\s*<svg', html))
        repos |= set(re.findall(r'href="/([^/"\s]+/[^/"\s]+)"[^>]*class="[^"]*Link--primary', html))
        repos = {r for r in repos if "/" in r and not r.endswith(("/stargazers", "/forks"))}
        if verbose:
            print(f"  trending 抓到 {len(repos)} 个仓库")
        return repos
    except Exception as e:  # noqa: BLE001
        if verbose:
            print(f"  trending 抓取失败（忽略）: {e}", file=sys.stderr)
        return set()


def repo_to_item(it, category, channel, trending_set, tr, translate_desc, verbose=False):
    owner = it["owner"]["login"]
    repo = it["name"]
    full = f"{owner}/{repo}"
    desc = (it.get("description") or "").strip()
    topics = (it.get("topics") or [])[:8]
    lang = it.get("language") or ""
    created = (it.get("created_at") or "")[:10]
    updated = (it.get("updated_at") or "")[:10]
    age_days = max(1, (datetime.now(TZ) - datetime.strptime(created, "%Y-%m-%d").replace(tzinfo=TZ)).days) if created else 999
    is_rising = age_days <= 60
    desc_zh = tr.zh(desc) if (translate_desc and desc) else ""
    if desc and not desc_zh:
        pass
    install = f"npx skills add {owner}/{repo}" if channel == "skills.sh" else f"git clone https://github.com/{full}.git"
    return {
        "full_name": full,
        "owner": owner,
        "repo": repo,
        "url": it.get("html_url") or f"https://github.com/{full}",
        "homepage": it.get("homepage") or "",
        "description": desc,
        "description_zh": desc_zh,
        "language": lang,
        "language_color": LANG_COLORS.get(lang, "#4C82C4"),
        "stars": int(it.get("stargazers_count") or 0),
        "forks": int(it.get("forks_count") or 0),
        "topics": topics,
        "updated_at": updated,
        "created_at": created,
        "category": category,
        "source_channel": channel,
        "is_rising": is_rising,
        "install_cmd": install,
        "clone_cmd": f"git clone https://github.com/{full}.git",
        "on_trending": full in trending_set,
        "_age_days": age_days,
    }


def rank_score(item):
    """综合热度：Star 体量 + 新锐加成 + 更新新鲜度。"""
    s = item["stars"]
    score = s ** 0.85
    if item["is_rising"]:
        score *= 1.6
    if item["on_trending"]:
        score *= 1.35
    try:
        upd = (datetime.now(TZ) - datetime.strptime(item["updated_at"], "%Y-%m-%d").replace(tzinfo=TZ)).days
        if upd <= 3:
            score *= 1.15
    except Exception:  # noqa: BLE001
        pass
    return score


def fetch_github_list(queries, official, category, channel_default, cap, trending_set, tr,
                      translate_desc, verbose=False):
    """按多路查询抓 GitHub 仓库，去重后按综合热度排序截断。"""
    print(f"→ 抓取 GitHub 仓库（{category}）...")
    seen, items = set(), []
    pace = 0.15 if get_github_token() else 0.4
    search_pace = 0.4 if get_github_token() else 1.2
    # 官方白名单
    for full in official:
        try:
            it = github_get_json(f"https://api.github.com/repos/{full}", UA, timeout=25, retries=2)
            if "full_name" in it and it["full_name"] not in seen:
                seen.add(it["full_name"])
                items.append(repo_to_item(it, category, "官方生态", trending_set, tr, translate_desc, verbose))
            time.sleep(pace)
        except Exception as e:  # noqa: BLE001
            if verbose:
                print(f"  官方仓库 {full} 失败: {e}", file=sys.stderr)
    # 主题搜索
    for q in queries:
        try:
            for it in gh_search(q, per_page=30):
                full = it["full_name"]
                if full in seen:
                    continue
                seen.add(full)
                channel = channel_default
                if it.get("topics") and "skills.sh" in (it.get("topics") or []):
                    channel = "skills.sh"
                items.append(repo_to_item(it, category, channel, trending_set, tr, translate_desc, verbose))
            time.sleep(search_pace)
        except Exception as e:  # noqa: BLE001
            if verbose:
                print(f"  查询「{q}」失败: {e}", file=sys.stderr)
    # 60 天新锐
    since = (datetime.now(TZ) - timedelta(days=60)).strftime("%Y-%m-%d")
    try:
        for it in gh_search(f"created:>{since} " + queries[0], per_page=20):
            full = it["full_name"]
            if full in seen:
                continue
            seen.add(full)
            items.append(repo_to_item(it, category, "60天新锐", trending_set, tr, translate_desc, verbose))
    except Exception as e:  # noqa: BLE001
        if verbose:
            print(f"  新锐查询失败: {e}", file=sys.stderr)

    items.sort(key=rank_score, reverse=True)
    out = items[:cap]
    for i, r in enumerate(out):
        r["rank"] = i + 1
        r.pop("_age_days", None)
    print(f"  拿到 {len(out)} 个仓库")
    return out


# ---------------------------------------------------------------- 统计聚合

def compute_stats(papers, skills, mcp, trending_set):
    top_cats = {}
    for p in papers:
        top_cats[p["category"]] = top_cats.get(p["category"], 0) + 1
    for r in skills + mcp:
        top_cats[r["category"]] = top_cats.get(r["category"], 0) + 1
    top_categories = [{"name": k, "count": v} for k, v in
                      sorted(top_cats.items(), key=lambda x: -x[1])][:7]

    kw = {}
    for p in papers:
        for k in p.get("keywords", []):
            kw[k] = kw.get(k, 0) + 1
    for r in skills + mcp:
        for t in r.get("topics", [])[:4]:
            kw[t] = kw.get(t, 0) + 1
    hot_keywords = [{"name": k, "count": v} for k, v in
                    sorted(kw.items(), key=lambda x: -x[1])[:18]]

    orgs = {}
    for p in papers:
        o = p.get("organization") or ""
        if o and o != "arXiv":
            orgs[o] = orgs.get(o, 0) + 1
    for r in skills + mcp:
        orgs[r["owner"]] = orgs.get(r["owner"], 0) + 1
    top_orgs = [{"name": k, "count": v} for k, v in
                sorted(orgs.items(), key=lambda x: -x[1])[:12]]

    with_code = sum(1 for p in papers if p["has_code"])
    overlap = sum(1 for r in skills + mcp if r.get("on_trending"))
    return {
        "papers_count": len(papers),
        "papers_upvotes_sum": sum(p["upvotes"] for p in papers),
        "papers_with_code_count": with_code,
        "papers_code_ratio": round(with_code / len(papers) * 100) if papers else 0,
        "skills_count": len(skills),
        "skills_stars_sum": sum(r["stars"] for r in skills),
        "mcp_count": len(mcp),
        "mcp_stars_sum": sum(r["stars"] for r in mcp),
        "trending_overlap_count": overlap,
        "top_categories": top_categories,
        "hot_keywords": hot_keywords,
        "top_orgs": top_orgs,
    }


# ---------------------------------------------------------------- 主流程

def main():
    ap = argparse.ArgumentParser(description="AI Radar 数据管道")
    ap.add_argument("--date", default=None, help="数据日期 YYYY-MM-DD（默认今天，东八区）")
    ap.add_argument("--no-translate", action="store_true", help="跳过翻译")
    ap.add_argument("--translate-all", action="store_true", help="翻译所有仓库描述（费配额）")
    ap.add_argument("--papers-limit", type=int, default=24)
    ap.add_argument("--skills-limit", type=int, default=30)
    ap.add_argument("--mcp-limit", type=int, default=20)
    ap.add_argument("--allow-empty", action="store_true", help="允许空数据覆盖写入（默认拒绝以保护现有数据）")
    ap.add_argument("-v", "--verbose", action="store_true")
    args = ap.parse_args()

    date_str = validate_date(args.date or datetime.now(TZ).strftime("%Y-%m-%d"))
    print(f"  GitHub API: {'已认证' if get_github_token() else '匿名模式'}")
    tr = Translator(enabled=not args.no_translate, verbose=args.verbose)

    trending = fetch_trending_repos(args.verbose)

    papers = fetch_papers(tr, args.papers_limit, args.verbose)

    skills = fetch_github_list(
        queries=["topic:agent-skills", "topic:claude-skills", "topic:ai-agents-skills"],
        official=OFFICIAL_SKILL_REPOS,
        category="Agent 与编排",
        channel_default="GitHub 社区",
        cap=args.skills_limit,
        trending_set=trending, tr=tr,
        translate_desc=args.translate_all, verbose=args.verbose,
    )
    # skills 列表里补一个 Coding Skills 子类标记（按 topics 粗分）
    for r in skills:
        tps = " ".join(r.get("topics", [])).lower()
        if any(w in tps for w in ("coding", "code-review", "dev", "programming")):
            r["category"] = "Coding Skills"

    mcp = fetch_github_list(
        queries=["topic:mcp-server", "topic:mcp", "topic:model-context-protocol"],
        official=["modelcontextprotocol/servers", "modelcontextprotocol/python-sdk",
                  "modelcontextprotocol/typescript-sdk"],
        category="MCP 生态",
        channel_default="MCP 生态",
        cap=args.mcp_limit,
        trending_set=trending, tr=tr,
        translate_desc=args.translate_all, verbose=args.verbose,
    )

    if not args.allow_empty and (len(papers) == 0 or (len(skills) == 0 and len(mcp) == 0)):
        save_cache(tr.cache)
        print(
            f"✗ 错误：关键板块为空 (papers={len(papers)}, skills={len(skills)}, mcp={len(mcp)})，"
            "已中止落盘以保护现有数据（如需强制写入请加 --allow-empty）",
            file=sys.stderr,
        )
        sys.exit(2)

    stats = compute_stats(papers, skills, mcp, trending)
    now_str = datetime.now(TZ).strftime("%Y-%m-%d %H:%M:%S")
    edition = {
        "date": date_str,
        "updated_at": now_str,
        "timezone": "+08:00",
        "translation_stats": tr.stats,
        "stats": stats,
        "papers": papers,
        "skills": skills,
        "mcp": mcp,
    }

    # 计算归档索引（保留最近 MAX_ARCHIVES 期，降序）
    index_file = os.path.join(DATA_DIR, "index.json")
    existing_dates = load_index_dates(index_file)
    dates = compute_retained_dates(existing_dates, date_str, MAX_ARCHIVES)

    os.makedirs(ARCHIVE_DIR, exist_ok=True)
    if date_str in dates:
        atomic_write_json(os.path.join(ARCHIVE_DIR, f"{date_str}.json"), edition)
    is_latest = dates[0] == date_str
    if is_latest:
        atomic_write_json(os.path.join(DATA_DIR, "latest.json"), edition)
        try:
            write_rss(edition, os.path.join(BASE_DIR, "rss.xml"))
        except Exception as e:  # noqa: BLE001
            print(f"  [warn] rss.xml 生成失败: {e}", file=sys.stderr)
        try:
            write_ssr_snapshot(edition, os.path.join(BASE_DIR, "index.html"))
        except Exception as e:  # noqa: BLE001
            print(f"  [warn] index.html SSR 快照同步失败: {e}", file=sys.stderr)
    else:
        print(f"  [info] 历史日期补录 ({date_str} < {dates[0]})：保留现有 latest.json、rss.xml 与 SSR 快照")

    atomic_write_json(index_file, {"latest": dates[0], "updated_at": now_str, "dates": dates})
    removed = prune_archives(ARCHIVE_DIR, dates)
    if removed:
        print(f"  已清理 {removed} 份超期归档")

    save_cache(tr.cache)
    print(f"✓ 完成：{date_str}  论文 {len(papers)} · Skills {len(skills)} · MCP {len(mcp)}")
    print(f"  翻译统计: {tr.stats}")
    if is_latest:
        print(f"  输出: {DATA_DIR}/latest.json + archive/{date_str}.json")
    else:
        print(f"  输出: {ARCHIVE_DIR}/{date_str}.json（index.json 已同步）")


if __name__ == "__main__":
    main()
