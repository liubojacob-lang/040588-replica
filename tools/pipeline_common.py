"""
数据管道公共工具模块（仅 Python 标准库）
========================================
供 ai-radar/build_data.py、860608-radar/build_radar.py、sec/build_sec.py
与 tools/update_all.py 共同复用，避免重复维护日期、原子写、归档清理与请求头逻辑。
"""

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

TZ = timezone(timedelta(hours=8))  # Asia/Shanghai
RSS_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]
RSS_MONS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
ARCHIVE_NAME_RE = re.compile(r"^\d{4}-\d{2}-\d{2}\.json$")
_GH_FALLBACK_ACTIVE = False


def rfc822(dt):
    """生成与系统 locale 无关的英文 RFC 822 日期字符串（+0800）。"""
    return (
        f"{RSS_DAYS[dt.weekday()]}, {dt.day:02d} {RSS_MONS[dt.month - 1]} {dt.year} "
        f"{dt.hour:02d}:{dt.minute:02d}:{dt.second:02d} +0800"
    )


def atomic_write_text(path, text):
    """原子写入文本文件：同目录临时文件写完后 os.replace，避免半成品文件。"""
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


def atomic_write_json(path, obj, indent=None):
    atomic_write_text(path, json.dumps(obj, ensure_ascii=False, indent=indent))


def validate_date(date_str):
    try:
        datetime.strptime(date_str, "%Y-%m-%d")
    except ValueError as e:
        raise SystemExit(f"错误：无效日期格式 '{date_str}'，应为 YYYY-MM-DD") from e
    return date_str


def load_index_dates(index_path, key="dates"):
    """读取索引文件中的日期列表；缺失或解析失败时返回空列表。"""
    if not os.path.exists(index_path):
        return []
    try:
        with open(index_path, encoding="utf-8") as f:
            dates = json.load(f).get(key, [])
        return dates if isinstance(dates, list) else []
    except Exception:  # noqa: BLE001
        return []


def compute_retained_dates(existing_dates, date_str, max_archives):
    """合并去重并按降序截断至最近 max_archives 期。"""
    return sorted(set(existing_dates) | {date_str}, reverse=True)[:max_archives]


def prune_archives(archive_dir, keep_dates):
    """仅删除严格匹配 YYYY-MM-DD.json 且不在 keep_dates 内的超期归档。"""
    if not os.path.isdir(archive_dir):
        return 0
    keep_set = {f"{d}.json" for d in keep_dates}
    removed = 0
    for name in os.listdir(archive_dir):
        if ARCHIVE_NAME_RE.match(name) and name not in keep_set:
            try:
                os.unlink(os.path.join(archive_dir, name))
                removed += 1
            except OSError:
                pass
    return removed


def get_github_token():
    return (os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN") or "").strip()


def github_headers(user_agent):
    """仅用于 api.github.com 请求头，严禁传递给其他第三方站点。"""
    h = {
        "Accept": "application/vnd.github+json",
        "User-Agent": user_agent,
        "X-GitHub-Api-Version": "2022-11-28",
    }
    tok = get_github_token()
    if tok:
        h["Authorization"] = f"Bearer {tok}"
    return h


def retry_after_seconds(err, default_wait, cap=60):
    raw = None
    if getattr(err, "headers", None) is not None:
        raw = err.headers.get("Retry-After")
    if raw:
        try:
            return max(1, min(cap, int(raw.strip())))
        except ValueError:
            pass
    return max(1, min(cap, default_wait))


def _can_use_gh_fallback():
    return (
        not get_github_token()
        and os.environ.get("PIPELINE_DISABLE_GH_FALLBACK") != "1"
        and shutil.which("gh") is not None
    )


def _gh_api_endpoint(url_or_path):
    prefix = "https://api.github.com"
    if url_or_path.startswith(prefix):
        ep = url_or_path[len(prefix):]
    else:
        ep = url_or_path
    return ep if ep.startswith("/") else "/" + ep


def gh_cli_get_json(url_or_path, timeout=25):
    """通过已登录的官方 gh api CLI 获取 api.github.com JSON（不接触或打印凭据）。"""
    endpoint = _gh_api_endpoint(url_or_path)
    proc = subprocess.run(
        ["gh", "api", endpoint],
        capture_output=True,
        text=True,
        timeout=timeout,
    )
    if proc.returncode != 0:
        err_msg = (proc.stderr or "").strip().splitlines()[:1]
        detail = err_msg[0] if err_msg else f"exit={proc.returncode}"
        raise RuntimeError(f"gh api failed for {endpoint}: {detail}")
    return json.loads(proc.stdout)


def github_get_json(url_or_path, user_agent, timeout=25, retries=2):
    """
    请求 GitHub REST API JSON。
    优先使用 urllib + github_headers()；当匿名请求遇 HTTP 403/429 且本机 gh CLI 可用
    （且未设置 PIPELINE_DISABLE_GH_FALLBACK=1）时自动降级到 gh api 并缓存本次进程状态。
    """
    global _GH_FALLBACK_ACTIVE
    url = url_or_path if url_or_path.startswith("http") else "https://api.github.com" + (
        url_or_path if url_or_path.startswith("/") else "/" + url_or_path
    )
    if _GH_FALLBACK_ACTIVE and _can_use_gh_fallback():
        return gh_cli_get_json(url, timeout=timeout)

    headers = github_headers(user_agent)
    last = None
    for attempt in range(retries + 1):
        try:
            req = urllib.request.Request(url, headers=headers)
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as e:
            last = e
            if e.code in (403, 429) and _can_use_gh_fallback():
                print(
                    f"  [github] 匿名 API 限流 (HTTP {e.code})，本进程切换至 gh api 降级",
                    file=sys.stderr,
                )
                _GH_FALLBACK_ACTIVE = True
                return gh_cli_get_json(url, timeout=timeout)
            if e.code in (403, 429) and attempt < retries:
                time.sleep(retry_after_seconds(e, 20 * (attempt + 1)))
                continue
            raise
        except Exception as e:  # noqa: BLE001
            last = e
            if attempt < retries:
                time.sleep(3 * (attempt + 1))
                continue
            raise
    raise RuntimeError(f"GitHub API failed: {url} ({last})")
