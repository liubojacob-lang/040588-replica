#!/usr/bin/env python3
"""
开源趋势雷达 数据管道（860608.xyz）
================================================
抓取 GitHub Trending（日/周榜）+ 搜索 API（月榜近似），
生成与前端约定格式的 JSON：

  data/index.json             { latest, updated_at, dates[] }
  data/latest.json            最新一期
  data/archive/YYYY-MM-DD.json 历史归档

数据源（全部公开，无需密钥）：
  1. github.com/trending?since=daily|weekly   （HTML 解析）
  2. api.github.com/search/repositories       （月榜近似：近 30 天新建高星仓库）
  3. api.github.com/repos/{o}/{r}/contributors（built_by，失败自动降级为空）

用法：
  python3 build_radar.py            # 抓今天
  python3 build_radar.py --no-contributors
  python3 build_radar.py --date 2026-12-31
"""

import argparse
import html
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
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
    safe_hex_color,
    safe_http_url,
    validate_date,
)

DATA_DIR = os.path.join(BASE_DIR, "data")
ARCHIVE_DIR = os.path.join(DATA_DIR, "archive")
MAX_ARCHIVES = 45

UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 aureole-radar/1.0"
# 站点对外基准 URL（生成 rss.xml 的 <link> 用；部署到正式域名后可通过环境变量覆盖）
DEFAULT_SITE_BASE = "http://localhost:8643/860608-radar"


def github_headers():
    return _github_headers(UA)


def write_rss(edition, out_path):
    """由当期日榜数据生成 RSS 2.0 订阅源（item 严格置于 channel 内）。"""
    from xml.sax.saxutils import escape
    site_base = os.environ.get("RADAR_SITE_BASE", DEFAULT_SITE_BASE).rstrip("/")
    try:
        pub = datetime.strptime((edition.get("updated_at") or "")[:19], "%Y-%m-%d %H:%M:%S").replace(tzinfo=TZ)
    except Exception:  # noqa: BLE001
        pub = datetime.now(TZ)
    date_str = edition.get("date", "")
    lines = ['<?xml version="1.0" encoding="UTF-8"?>',
             '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
             '  <channel>',
             '    <title>开源趋势雷达 · Aureole Radar</title>',
             f'    <link>{escape(site_base)}/</link>',
             f'    <atom:link href="{escape(site_base)}/rss.xml" rel="self" type="application/rss+xml" />',
             '    <description>每日自动同步 GitHub Trending 日榜、周榜、月榜与多维度趋势分析。</description>',
             '    <language>zh-CN</language>',
             f'    <lastBuildDate>{_rfc822(pub)}</lastBuildDate>']
    for repo in (edition.get("periods", {}).get("daily", [])):
        gain = repo.get("stars_period", 0)
        title = f"#{repo.get('rank', 0):02d} {repo.get('full_name', '')} (+{gain:,} ★)"
        desc = (f"[{repo.get('language', '—')}] ★ {repo.get('stars', 0):,} "
                f"(+{gain:,} today) — {repo.get('description', '')}")[:300]
        lines += ['    <item>',
                  f'      <title>{escape(title)}</title>',
                  f'      <link>{escape(repo.get("url", ""))}</link>',
                  f'      <guid isPermaLink="false">radar-{escape(date_str)}-{escape(repo.get("full_name", ""))}</guid>',
                  f'      <pubDate>{_rfc822(pub)}</pubDate>',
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
    """将当期 GitHub 日榜同步至 index.html 的 SSR 爬虫快照区。"""
    daily = (edition.get("periods") or {}).get("daily") or []
    if not daily:
        return False
    rows = []
    for idx, repo in enumerate(daily[:15], 1):
        rank = int(repo.get("rank") or idx)
        href = html.escape(safe_http_url(repo.get("url")), quote=True)
        name = html.escape(_clean_text(repo.get("full_name") or ""))
        lang = html.escape(_clean_text(repo.get("language") or "—"))
        color = safe_hex_color(repo.get("language_color"))
        desc = html.escape(_clean_text(repo.get("description") or "", 360))
        gain = int(repo.get("stars_period") or 0)
        stars = int(repo.get("stars") or 0)
        forks = int(repo.get("forks") or 0)
        rows.append(
            f'<div class="rank-row">'
            f'<div class="rank-num">{rank:02d}</div>'
            f'<div><a class="rank-repo-link" href="{href}" target="_blank" rel="noopener noreferrer">{name}</a>'
            f'<div class="rank-lang-meta"><span class="swatch-dot" style="background:{color};"></span><span>{lang}</span></div></div>'
            f'<div class="rank-desc-col">{desc}</div>'
            f'<div class="rank-stat-col"><span class="gain-highlight">今日 +{gain:,}</span>'
            f'<span style="color:var(--ink-600);">★ {stars:,} · ⑂ {forks:,}</span></div>'
            f'<div class="rank-act-col"><a class="mini-pill-btn" href="{href}" target="_blank" rel="noopener noreferrer">↗</a></div>'
            f'</div>'
        )
    inner = "\n" + "\n".join(rows) + "\n"
    return inject_html_block(html_path, "<!-- SSR_SNAPSHOT_START -->", "<!-- SSR_SNAPSHOT_END -->", inner)

LANG_COLORS = {
    "Python": "#3572A5", "TypeScript": "#3178C6", "JavaScript": "#f1e05a",
    "Rust": "#dea584", "Go": "#00ADD8", "Java": "#b07219", "C++": "#f34b7d",
    "C": "#555555", "C#": "#178600", "Ruby": "#701516", "PHP": "#4F5D95",
    "Swift": "#F05138", "Kotlin": "#A97BFF", "Shell": "#89e051",
    "Jupyter Notebook": "#DA5B0B", "Dart": "#00B4AB", "Lua": "#000080",
    "Zig": "#ec915c", "Elixir": "#6e4a7e", "Haskell": "#5e5086",
    "Scala": "#c22d40", "R": "#198CE7", "Vue": "#41b883", "Nix": "#7e7eff",
    "OCaml": "#ef7a08", "Erlang": "#B83998", "Clojure": "#db5855",
}


def strip_tags(s):
    return re.sub(r"<[^>]+>", "", s).strip()


def clean_ws(s):
    return re.sub(r"\s+", " ", s).strip()


# ---------------------------------------------------------------- Trending 抓取

def fetch_trending_page(since="daily", timeout=25):
    url = f"https://github.com/trending?since={since}"
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read().decode("utf-8", "ignore")


def parse_trending(html, since):
    """解析 trending 页的 article.Box-row 块。"""
    repos = []
    period_re = re.compile(r"([\d,]+)\s+stars?\s+(?:today|this week|this month)", re.I)
    for art in re.findall(r'<article class="Box-row">(.*?)</article>', html, re.S):
        # 仓库全名：h2 标题里的链接
        h2 = re.search(r'<h2[^>]*>.*?<a[^>]+href="/([^"]+)"', art, re.S)
        if not h2:
            continue
        full = h2.group(1).strip("/")
        if full.count("/") != 1:
            continue

        m = period_re.search(art)
        stars_period = int(m.group(1).replace(",", "")) if m else 0

        lang_m = re.search(r'itemprop="programmingLanguage">([^<]+)<', art)
        language = clean_ws(lang_m.group(1)) if lang_m else ""

        stars_m = re.search(r'href="/' + re.escape(full) + r'/stargazers"[^>]*>(.*?)</a>', art, re.S)
        stars = int(re.sub(r"[^\d]", "", strip_tags(stars_m.group(1)) or "0") or 0) if stars_m else 0

        forks_m = re.search(r'href="/' + re.escape(full) + r'/forks"[^>]*>(.*?)</a>', art, re.S)
        forks = int(re.sub(r"[^\d]", "", strip_tags(forks_m.group(1)) or "0") or 0) if forks_m else 0

        desc_m = re.search(r'<p class="col-9[^"]*">(.*?)</p>', art, re.S)
        description = clean_ws(strip_tags(desc_m.group(1))) if desc_m else ""

        repos.append({
            "full_name": full,
            "owner": full.split("/")[0],
            "repo": full.split("/")[1],
            "url": f"https://github.com/{full}",
            "description": description,
            "language": language,
            "language_color": LANG_COLORS.get(language, "#4C82C4"),
            "stars": stars,
            "forks": forks,
            "stars_period": stars_period,
            "_since": since,
        })
    return repos


def period_text(since, n):
    n_s = f"{n:,}"
    return {"daily": f"{n_s} stars today", "weekly": f"{n_s} stars this week",
            "monthly": f"{n_s} stars (new in 30d)"}.get(since, f"{n_s} stars")


# ---------------------------------------------------------------- GitHub API

def api_get_json(path, timeout=25, retries=2):
    url = path if path.startswith("http") else "https://api.github.com" + path
    if url.startswith("https://api.github.com"):
        return github_get_json(url, UA, timeout=timeout, retries=retries)
    last = None
    for attempt in range(retries + 1):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            last = e
            if e.code in (403, 429) and attempt < retries:
                time.sleep(retry_after_seconds(e, 25 * (attempt + 1)))
                continue
            raise
        except Exception as e:  # noqa: BLE001
            last = e
            if attempt < retries:
                time.sleep(3 * (attempt + 1))
                continue
            raise
    raise RuntimeError(f"API failed: {url} ({last})")


def fetch_monthly(limit=18):
    """月榜近似：近 30 天创建的高星仓库（Trending 无月榜视图）。"""
    since = (datetime.now(TZ) - timedelta(days=30)).strftime("%Y-%m-%d")
    q = urllib.parse.urlencode({
        "q": f"created:>{since} stars:>50", "sort": "stars", "order": "desc", "per_page": limit})
    data = api_get_json("/search/repositories?" + q)
    out = []
    for it in data.get("items", []):
        lang = it.get("language") or ""
        out.append({
            "full_name": it["full_name"],
            "owner": it["owner"]["login"],
            "repo": it["name"],
            "url": it["html_url"],
            "description": (it.get("description") or "").strip(),
            "language": lang,
            "language_color": LANG_COLORS.get(lang, "#4C82C4"),
            "stars": it.get("stargazers_count", 0),
            "forks": it.get("forks_count", 0),
            "stars_period": it.get("stargazers_count", 0),
            "_since": "monthly",
        })
    return out


def fetch_contributors(full, cache, verbose=False, rate_limit_state=None):
    """仓库前 4 位贡献者；命中缓存直接复用；遇 403/429 熔断跳过后续未缓存仓库。"""
    if full in cache:
        return cache[full]
    if rate_limit_state and rate_limit_state.get("limited"):
        cache[full] = []
        return []
    result = []
    try:
        items = api_get_json(f"/repos/{full}/contributors?per_page=4", timeout=15, retries=0)
        if isinstance(items, list):
            result = [{
                "username": c.get("login", ""),
                "avatar": c.get("avatar_url", ""),
                "url": c.get("html_url", ""),
            } for c in items if c.get("type") != "Anonymous"]
        time.sleep(0.15 if get_github_token() else 0.8)
    except urllib.error.HTTPError as e:
        if e.code in (403, 429) and rate_limit_state is not None:
            if not rate_limit_state.get("limited"):
                print(f"  [contributors] 触发 GitHub 限流 (HTTP {e.code})，熔断跳过其余未缓存仓库", file=sys.stderr)
            rate_limit_state["limited"] = True
        elif verbose:
            print(f"  [contributors] {full} 失败: {e}", file=sys.stderr)
    except Exception as e:  # noqa: BLE001
        if verbose:
            print(f"  [contributors] {full} 失败: {e}", file=sys.stderr)
    cache[full] = result
    return result


# ---------------------------------------------------------------- 组装

def finalize(repo, contributors):
    repo = dict(repo)
    repo["stars_period_text"] = period_text(repo.pop("_since"), repo.get("stars_period", 0))
    repo["built_by"] = contributors
    return repo


def rank_list(repos):
    for i, r in enumerate(repos):
        r["rank"] = i + 1
    return repos


def compute_stats(daily, weekly, monthly):
    langs = {}
    for r in daily:
        if r.get("language"):
            langs[r["language"]] = langs.get(r["language"], 0) + 1
    top_languages = [{"name": k, "count": v} for k, v in
                     sorted(langs.items(), key=lambda x: -x[1])[:6]]
    return {
        "daily_count": len(daily),
        "weekly_count": len(weekly),
        "monthly_count": len(monthly),
        "daily_stars_sum": sum(r.get("stars_period", 0) for r in daily),
        "top_languages": top_languages,
    }


def main():
    ap = argparse.ArgumentParser(description="开源趋势雷达数据管道")
    ap.add_argument("--date", default=None)
    ap.add_argument("--no-contributors", action="store_true")
    ap.add_argument("--monthly-limit", type=int, default=18)
    ap.add_argument("--allow-empty", action="store_true", help="允许空榜单覆盖写入（默认拒绝以保护现有数据）")
    ap.add_argument("-v", "--verbose", action="store_true")
    args = ap.parse_args()

    date_str = validate_date(args.date or datetime.now(TZ).strftime("%Y-%m-%d"))
    print(f"  GitHub API: {'已认证' if get_github_token() else '匿名模式'}")
    contrib_cache = {}

    print("→ 抓取 GitHub Trending 日榜 ...")
    daily = parse_trending(fetch_trending_page("daily"), "daily")
    print(f"  日榜 {len(daily)} 个仓库")
    if not daily:
        print("  [warn] 日榜为空（页面结构可能变化或网络异常）", file=sys.stderr)

    print("→ 抓取 GitHub Trending 周榜 ...")
    weekly = parse_trending(fetch_trending_page("weekly"), "weekly")
    print(f"  周榜 {len(weekly)} 个仓库")

    print("→ 月榜（近 30 天新建高星仓库近似）...")
    try:
        monthly = fetch_monthly(args.monthly_limit)
    except Exception as e:  # noqa: BLE001
        print(f"  [warn] 月榜失败: {e}", file=sys.stderr)
        monthly = []
    print(f"  月榜 {len(monthly)} 个仓库")

    if not args.allow_empty and len(daily) == 0:
        print("✗ 错误：日榜为空，已中止落盘以保护现有数据（如需强制写入请加 --allow-empty）", file=sys.stderr)
        sys.exit(2)

    if not args.no_contributors:
        print("→ 抓取贡献者信息（built_by）...")
        rate_limit_state = {"limited": False}
        for r in daily + weekly + monthly:
            r["built_by"] = list(fetch_contributors(r["full_name"], contrib_cache, args.verbose, rate_limit_state))
        print(f"  覆盖 {len(contrib_cache)} 个去重仓库")
    else:
        for r in daily + weekly + monthly:
            r["built_by"] = []

    daily = rank_list([finalize(r, r.get("built_by", [])) for r in daily])
    weekly = rank_list([finalize(r, r.get("built_by", [])) for r in weekly])
    monthly = rank_list([finalize(r, r.get("built_by", [])) for r in monthly])

    now_str = datetime.now(TZ).strftime("%Y-%m-%d %H:%M:%S")
    edition = {
        "date": date_str,
        "updated_at": now_str,
        "timezone": "+08:00",
        "stats": compute_stats(daily, weekly, monthly),
        "periods": {"daily": daily, "weekly": weekly, "monthly": monthly},
    }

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

    print(f"✓ 完成：{date_str}  日榜 {len(daily)} · 周榜 {len(weekly)} · 月榜 {len(monthly)}")
    print(f"  当日新增 Star 合计: {edition['stats']['daily_stars_sum']:,}")
    if is_latest:
        print(f"  输出: {DATA_DIR}/latest.json + archive/{date_str}.json")
    else:
        print(f"  输出: {ARCHIVE_DIR}/{date_str}.json（index.json 已同步）")


if __name__ == "__main__":
    main()