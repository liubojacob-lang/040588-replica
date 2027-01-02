#!/usr/bin/env python3
"""
AI 安全与 CVE 雷达 数据管道（860608.xyz）
====================================================
每日聚合五路公开数据源，生成前端所需的 JSON 数据：

  data/manifest.json              { updated_at, dates[] }
  data/latest.json                最新一期
  data/archive/YYYY-MM-DD.json    历史归档（保留 60 期）
  rss.xml                         订阅源

数据源（全部公开、无需密钥）：
  1. CISA KEV            https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json
  2. GitHub Advisories   https://api.github.com/advisories        （AI 生态漏洞，关键词过滤）
  3. NVD API 2.0         https://services.nvd.nist.gov/rest/json/cves/2.0 （近期 CRITICAL/HIGH 通告）
  4. FIRST EPSS          https://api.first.org/data/v1/epss       （ exploitation 概率与分位）
  5. arXiv               http://export.arxiv.org/api/query        （AI 安全论文）

用法：
  python3 build_sec.py                 # 抓今天（东八区）
  python3 build_sec.py --date 2026-12-31
  python3 build_sec.py --no-translate  # 跳过翻译（中文档回退英文）
  python3 build_sec.py -v              # 详细输出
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
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone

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
CACHE_PATH = os.path.join(DATA_DIR, ".translate_cache.json")
MAX_ARCHIVES = 60

UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 aureole-sec-radar/1.0"
DEFAULT_SITE_BASE = "http://localhost:8643/sec"

SOURCES = ["CISA KEV", "GitHub Advisory (GHSA)", "NVD API 2.0", "FIRST EPSS", "arXiv cs.CR / cs.AI"]

KEV_URL = "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json"
GHSA_URL = "https://api.github.com/advisories"
NVD_URL = "https://services.nvd.nist.gov/rest/json/cves/2.0"
EPSS_URL = "https://api.first.org/data/v1/epss"
ARXIV_URL = "http://export.arxiv.org/api/query"

LIMITS = {"ai_vulns": 24, "kev": 20, "high_cves": 24, "papers": 14}


def github_headers():
    return _github_headers(UA)


def get_nvd_api_key():
    return os.environ.get("NVD_API_KEY", "").strip()


def nvd_headers():
    """仅用于 NVD API 2.0 请求头。"""
    h = {"User-Agent": UA}
    key = get_nvd_api_key()
    if key:
        h["apiKey"] = key
    return h


# ---------------------------------------------------------------- 分类启发式
def _compile_word_re(words):
    return re.compile(
        r"(?<![a-z0-9])(?:" + "|".join(re.escape(w) for w in words) + r")(?![a-z0-9])",
        re.I,
    )


AI_MCP_WORDS = (
    "mcp", "model context protocol", "ai agent", "ai agents", "coding agent", "coding agents",
    "agentic", "enclave-vm", "claude", "claude code", "openai", "copilot", "cursor",
    "langchain", "llamaindex", "dify", "coze", "ollama", "vllm", "lm studio", "fastmcp",
)
AI_FRAME_WORDS = (
    "langchain", "llama", "llama.cpp", "llamacpp", "transformers", "tensorflow", "torch",
    "pytorch", "huggingface", "vllm", "ollama", "onnx", "safetensors", "comfyui", "llm", "llms",
    "sglang", "gradio", "litellm", "autogen", "crewai", "open-webui", "openwebui", "mlflow",
    "ray", "kubeflow", "triton", "deepspeed", "keras", "chromadb", "milvus", "qdrant",
    "weaviate", "pinecone", "faiss",
)
MODEL_WEIGHT_WORDS = (
    "model weight", "model weights", "quantization", "model checkpoint", "lora",
    "prompt injection", "jailbreak", "ai model", "ml model", "llm model", "language model",
    "foundation model", "vector db", "vector database", "vector store", "vectordb", "rag",
    "gguf", "diffusion", "embeddings", "inference engine", "inference server",
)
MODEL_CLASSIFY_EXTRA = ("backdoor", "adversarial", "inference")
INFRA_WORDS = (
    "kernel", "linux", "docker", "kubernetes", "kube", "nginx", "systemd", "windows",
    "bios", "firmware", "chipset", "driver", "openssl", "busybox", "glibc", "sudo",
)

_AI_MCP_RE = _compile_word_re(AI_MCP_WORDS)
_AI_FRAME_RE = _compile_word_re(AI_FRAME_WORDS)
_MODEL_WEIGHT_RE = _compile_word_re(MODEL_WEIGHT_WORDS)
_MODEL_CLASSIFY_RE = _compile_word_re(MODEL_WEIGHT_WORDS + MODEL_CLASSIFY_EXTRA)
_INFRA_RE = _compile_word_re(INFRA_WORDS)
_AI_ALL_RE = _compile_word_re(AI_MCP_WORDS + AI_FRAME_WORDS + MODEL_WEIGHT_WORDS)


def classify(text):
    t = text or ""
    if _AI_MCP_RE.search(t):
        return "Agent & MCP"
    if _MODEL_CLASSIFY_RE.search(t):
        return "模型与权重安全"
    if _AI_FRAME_RE.search(t):
        return "AI/LLM 框架"
    if _INFRA_RE.search(t):
        return "基础设施 / 内核"
    return "Web / RCE"


def is_ai_text(text):
    return bool(_AI_ALL_RE.search(text or ""))


# ---------------------------------------------------------------- HTTP 工具
def http_get(url, headers=None, timeout=30, retries=2):
    last = None
    for attempt in range(retries + 1):
        try:
            req = urllib.request.Request(url, headers=headers or {"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return resp.read()
        except urllib.error.HTTPError as e:
            last = e
            if e.code in (403, 429, 500, 502, 503) and attempt < retries:
                time.sleep(retry_after_seconds(e, 8 * (attempt + 1)))
                continue
            raise
        except Exception as e:  # noqa: BLE001
            last = e
            if attempt < retries:
                time.sleep(4 * (attempt + 1))
                continue
            raise
    raise RuntimeError(f"GET failed: {url} ({last})")


def http_get_json(url, headers=None, timeout=30, retries=2):
    return json.loads(http_get(url, headers, timeout, retries).decode("utf-8", "ignore"))


# ---------------------------------------------------------------- 翻译（MyMemory + 本地缓存）
class Translator:
    """MyMemory 匿名免费接口；配额耗尽或失败时回退英文，缓存避免重复耗配额。"""

    def __init__(self, enabled=True, verbose=False):
        self.enabled = enabled
        self.verbose = verbose
        self.cache = {}
        if os.path.exists(CACHE_PATH):
            try:
                with open(CACHE_PATH, encoding="utf-8") as f:
                    self.cache = json.load(f)
            except Exception:  # noqa: BLE001
                self.cache = {}
        self.ok = 0
        self.fallback = 0

    def zh(self, text):
        text = (text or "").strip()
        if not text:
            return ""
        if not self.enabled:
            self.fallback += 1
            return text
        if text in self.cache:
            return self.cache[text]
        url = ("https://api.mymemory.translated.net/get?q=" + urllib.parse.quote(text) +
               "&langpair=en|zh-CN")
        try:
            # retries=0：MyMemory 的 429 表示当日配额耗尽，重试无意义，快速失败回退英文
            data = http_get_json(url, timeout=20, retries=0)
            out = (data.get("responseData") or {}).get("translatedText") or ""
            if out and out.lower() != text.lower():
                self.cache[text] = out
                self.ok += 1
                time.sleep(0.4)
                return out
        except Exception as e:  # noqa: BLE001
            if self.verbose:
                print(f"  [translate] 失败回退: {e}", file=sys.stderr)
        self.fallback += 1
        return text

    def save(self):
        atomic_write_json(CACHE_PATH, self.cache, indent=1)


# ---------------------------------------------------------------- 数据源抓取
def fetch_kev(keep_days=30):
    data = http_get_json(KEV_URL, timeout=40)
    cutoff = (datetime.now(TZ) - timedelta(days=keep_days)).strftime("%Y-%m-%d")
    out = [v for v in data.get("vulnerabilities", []) if (v.get("dateAdded") or "") >= cutoff]
    out.sort(key=lambda v: v.get("dateAdded") or "", reverse=True)
    return out[:LIMITS["kev"]]


def fetch_ghsa():
    """分别抓取 CRITICAL 与 HIGH 级别已审阅通告并按 ghsa_id 去重，避免前 100 条被中低危占满。"""
    merged = {}
    errors = []
    for sev in ("critical", "high"):
        params = urllib.parse.urlencode({"type": "reviewed", "severity": sev, "per_page": 100})
        try:
            items = github_get_json(f"{GHSA_URL}?{params}", UA, timeout=40, retries=2)
            if isinstance(items, list):
                for adv in items:
                    gid = adv.get("ghsa_id")
                    if gid and gid not in merged:
                        merged[gid] = adv
        except Exception as e:  # noqa: BLE001
            errors.append(f"{sev}: {e}")
            print(f"  [ghsa] {sev} 抓取失败: {e}", file=sys.stderr)
    if not merged and len(errors) == 2:
        raise RuntimeError("GHSA 全部失败: " + "; ".join(errors))
    return list(merged.values())


def fetch_nvd(severity, days=4, results=100):
    end = datetime.now(timezone.utc)
    start = end - timedelta(days=days)
    fmt = "%Y-%m-%dT%H:%M:%S.000"
    params = {
        "cvssV3Severity": severity,
        "pubStartDate": start.strftime(fmt),
        "pubEndDate": end.strftime(fmt),
        "resultsPerPage": results,
    }
    data = http_get_json(NVD_URL + "?" + urllib.parse.urlencode(params), headers=nvd_headers(), timeout=45, retries=3)
    return data.get("vulnerabilities", [])


def fetch_epss(cves):
    """FIRST EPSS 批量查询（逗号拼接），转换为 0~100 百分比口径。"""
    out = {}
    cves = [c for c in dict.fromkeys(cves) if c]
    for i in range(0, len(cves), 60):
        chunk = cves[i:i + 60]
        params = urllib.parse.urlencode({"cve": ",".join(chunk)})
        try:
            data = http_get_json(EPSS_URL + "?" + params, timeout=30, retries=2)
            for it in data.get("data", []):
                out[it.get("cve")] = {
                    "epss": round(float(it.get("epss") or 0) * 100, 2),
                    "epss_percentile": round(float(it.get("percentile") or 0) * 100, 2),
                }
        except Exception as e:  # noqa: BLE001
            print(f"  [epss] 批次失败: {e}", file=sys.stderr)
        time.sleep(1)
    return out


def fetch_arxiv(max_results=None):
    max_results = max_results or LIMITS["papers"]
    query = ('(cat:cs.CR) AND (abs:agent OR abs:llm OR abs:mcp OR abs:adversarial '
             'OR abs:backdoor OR abs:prompt OR abs:security)')
    params = {
        "search_query": query,
        "sortBy": "submittedDate",
        "sortOrder": "descending",
        "max_results": max_results,
    }
    raw = http_get(ARXIV_URL + "?" + urllib.parse.urlencode(params), timeout=40)
    ns = {"a": "http://www.w3.org/2005/Atom"}
    root = ET.fromstring(raw)
    entries = []
    for e in root.findall("a:entry", ns):
        entries.append({
            "id": (e.findtext("a:id", "", ns) or "").split("/abs/")[-1].strip(),
            "title": re.sub(r"\s+", " ", e.findtext("a:title", "", ns) or "").strip(),
            "summary": re.sub(r"\s+", " ", e.findtext("a:summary", "", ns) or "").strip(),
            "authors": [a.findtext("a:name", "", ns) for a in e.findall("a:author", ns)],
            "published": (e.findtext("a:published", "", ns) or "")[:10],
        })
    return entries


# ---------------------------------------------------------------- NVD 单条查询（KEV 补 cvss）
def nvd_by_cve(cve):
    try:
        data = http_get_json(NVD_URL + "?cveId=" + cve, headers=nvd_headers(), timeout=25, retries=1)
        vulns = data.get("vulnerabilities", [])
        if not vulns:
            return None
        c = vulns[0].get("cve", {})
        metrics = c.get("metrics", {})
        for key in ("cvssMetricV40", "cvssMetricV31", "cvssMetricV30"):
            lst = metrics.get(key) or []
            if lst:
                cd = lst[0].get("cvssData", {})
                return {"cvss": cd.get("baseScore"), "severity": (cd.get("baseSeverity") or "").upper()}
        return None
    except Exception:  # noqa: BLE001
        return None


def sev_from_epss(pct):
    if pct >= 90:
        return "CRITICAL"
    if pct >= 70:
        return "HIGH"
    return "MEDIUM"


def risk_score(cvss, epss_pct, kev=False, ransom=False):
    score = (cvss or 0) * 6 + (epss_pct or 0) * 0.3 + (12 if kev else 0) + (6 if ransom else 0)
    return round(min(100.0, score), 1)


def remediation_zh(item):
    patched = item.get("patched_version")
    if patched:
        return f"升级 {item.get('package') or '该组件'} 至 {patched} 及以上版本。"
    if item.get("kev"):
        return "按 CISA KEV 要求动作尽快缓解，并跟踪厂商公告。"
    return "关注厂商公告并按建议版本修复。"


# ---------------------------------------------------------------- 组装条目
def base_fields(tr, title_en, summary_en, category, is_ai):
    return {
        "title_en": title_en,
        "title_zh": tr.zh(title_en) if title_en else "",
        "summary_en": summary_en,
        "summary_zh": tr.zh(summary_en) if summary_en else "",
        "category": category,
        "is_ai": is_ai,
    }


def attach_epss(item, epss_map):
    e = epss_map.get(item.get("cve") or item.get("id"))
    item["epss"] = e["epss"] if e else None
    item["epss_percentile"] = e["epss_percentile"] if e else None
    return item


def build_ai_vulns(ghsa_list, epss_map, tr, verbose):
    out = []
    for adv in ghsa_list:
        text = " ".join(filter(None, [adv.get("summary"), adv.get("description"),
                                      (adv.get("credits") and "") or ""]))
        pkgs = [v.get("package", {}) or {} for v in adv.get("vulnerabilities", []) or []]
        pkg_text = " ".join((p.get("name") or "") for p in pkgs)
        blob = f"{pkg_text} {text}"
        if not is_ai_text(blob):
            continue
        sev = (adv.get("severity") or "").upper()
        if sev not in ("CRITICAL", "HIGH"):
            continue
        cve = adv.get("cve_id") or ""
        cvss = None
        top_score = (adv.get("cvss") or {}).get("score")
        if top_score:
            cvss = top_score
        if cvss is None:
            sevs = adv.get("cvss_severities") or {}
            for key in ("cvss_v4", "cvss_v3"):
                s = (sevs.get(key) or {}).get("score")
                if s:
                    cvss = s
                    break
        if cvss is None:
            for v in adv.get("vulnerabilities", []) or []:
                s = (v.get("cvss", {}) or {}).get("score")
                if s:
                    cvss = s
                    break
        item = {
            "id": cve or adv.get("ghsa_id"),
            "cve": cve,
            "ghsa": adv.get("ghsa_id"),
            "package": (pkgs[0].get("name") if pkgs else "") or "",
            "ecosystem": (pkgs[0].get("ecosystem") if pkgs else "") or "",
            "affected_range": ((adv.get("vulnerabilities") or [{}])[0].get("vulnerable_version_range") or ""),
            "patched_version": ((adv.get("vulnerabilities") or [{}])[0].get("first_patched_version") or ""),
            "cvss": cvss,
            "severity": sev,
            "kev": False,
            "published": (adv.get("published_at") or "")[:10],
            "url": adv.get("html_url") or f"https://github.com/advisories/{adv.get('ghsa_id')}",
        }
        item.update(base_fields(tr, item.get("package") and f"{item['package']}: {adv.get('summary')}" or adv.get("summary"),
                                 adv.get("description") or "", classify(blob), True))
        attach_epss(item, epss_map)
        item["risk_score"] = risk_score(item["cvss"], item["epss_percentile"])
        item["remediation_zh"] = remediation_zh(item)
        out.append(item)
        if verbose:
            print(f"  [ai_vuln] {item['id']} {item['package']} {sev}")
        if len(out) >= LIMITS["ai_vulns"]:
            break
    return out


def build_nvd_metrics_map(nvd_results):
    out = {}
    for res in nvd_results or []:
        cve_obj = res.get("cve", {})
        cve = cve_obj.get("id") or ""
        if not cve:
            continue
        metrics = cve_obj.get("metrics", {})
        for key in ("cvssMetricV40", "cvssMetricV31", "cvssMetricV30"):
            lst = metrics.get(key) or []
            if lst:
                cd = lst[0].get("cvssData", {})
                out[cve] = {"cvss": cd.get("baseScore"), "severity": (cd.get("baseSeverity") or "").upper()}
                break
    return out


def build_kev(kev_list, epss_map, tr, verbose, with_nvd=True, nvd_map=None):
    out = []
    nvd_map = nvd_map or {}
    sleep_s = 0.65 if get_nvd_api_key() else 6.2
    for v in kev_list:
        cve = v.get("cveID") or ""
        nvd = nvd_map.get(cve)
        if not nvd and with_nvd:
            nvd = nvd_by_cve(cve)
            time.sleep(sleep_s)
        e = epss_map.get(cve) or {"epss": None, "epss_percentile": None}
        cvss = nvd["cvss"] if nvd else None
        sev = nvd["severity"] if nvd and nvd["severity"] else sev_from_epss(e["epss_percentile"] or 0)
        ransom = (v.get("knownRansomwareCampaignUse") or "") == "Known"
        title = v.get("vulnerabilityName") or cve
        item = {
            "id": cve,
            "vendor": v.get("vendorProject") or "",
            "product": v.get("product") or "",
            "cvss": cvss,
            "severity": sev,
            "epss": e["epss"],
            "epss_percentile": e["epss_percentile"],
            "kev": True,
            "required_action": v.get("requiredAction") or "",
            "date_added": v.get("dateAdded") or "",
            "due_date": v.get("dueDate") or "",
            "published": v.get("dateAdded") or "",
            "ransomware_use": ransom,
            "url": f"https://nvd.nist.gov/vuln/detail/{cve}",
        }
        item.update(base_fields(tr, title, v.get("shortDescription") or "", classify(title + " " + (v.get("shortDescription") or "")), is_ai_text(title)))
        item["risk_score"] = risk_score(cvss, e["epss_percentile"], kev=True, ransom=ransom)
        item["remediation_zh"] = remediation_zh(item)
        out.append(item)
        if verbose:
            print(f"  [kev] {cve} {sev}")
    return out


def build_high_cves(nvd_results, ghsa_map, epss_map, tr, verbose):
    out = []
    seen = set()
    for res in nvd_results:
        cve_obj = res.get("cve", {})
        cve = cve_obj.get("id") or ""
        if not cve or cve in seen:
            continue
        seen.add(cve)
        metrics = cve_obj.get("metrics", {})
        cvss, sev = None, ""
        for key in ("cvssMetricV40", "cvssMetricV31", "cvssMetricV30"):
            lst = metrics.get(key) or []
            if lst:
                cd = lst[0].get("cvssData", {})
                cvss, sev = cd.get("baseScore"), (cd.get("baseSeverity") or "").upper()
                break
        if sev not in ("CRITICAL", "HIGH"):
            continue
        desc = ""
        for d in cve_obj.get("descriptions", []) or []:
            if d.get("lang") == "en":
                desc = d.get("value") or ""
                break
        g = ghsa_map.get(cve) or {}
        title = g.get("title") or desc.split(".")[0][:120] or cve
        item = {
            "id": cve,
            "cve": cve,
            "ghsa": g.get("ghsa") or "",
            "package": g.get("package") or "",
            "ecosystem": g.get("ecosystem") or "",
            "affected_range": g.get("affected_range") or "",
            "patched_version": g.get("patched_version") or "",
            "cvss": cvss,
            "severity": sev,
            "kev": False,
            "published": (cve_obj.get("published") or "")[:10],
            "url": f"https://nvd.nist.gov/vuln/detail/{cve}",
        }
        item.update(base_fields(tr, title, desc[:400], classify(f"{title} {desc}"), is_ai_text(f"{title} {desc}")))
        attach_epss(item, epss_map)
        item["risk_score"] = risk_score(cvss, item["epss_percentile"])
        item["remediation_zh"] = remediation_zh(item)
        out.append(item)
        if len(out) >= LIMITS["high_cves"]:
            break
    if verbose:
        print(f"  [high_cves] {len(out)} 条")
    return out


def build_papers(arxiv_entries, tr, verbose):
    out = []
    for a in arxiv_entries:
        cat = classify(a["title"] + " " + a["summary"])
        item = {
            "id": a["id"] if a["id"].startswith("arXiv:") else f"arXiv:{a['id']}",
            "authors": a["authors"],
            "venue": "arXiv",
            "published": a["published"],
            "tags": ["AI Security", "arXiv"],
            "url": f"https://arxiv.org/abs/{a['id'].replace('arXiv:', '')}",
        }
        item.update(base_fields(tr, a["title"], a["summary"][:400], cat, None))
        out.append(item)
        if verbose:
            print(f"  [paper] {a['id']}")
    return out


# ---------------------------------------------------------------- RSS
def write_rss(edition, out_path):
    """生成 RSS 2.0 订阅源（item 严格置于 channel 内，日期不受系统 locale 影响）。"""
    from xml.sax.saxutils import escape
    site_base = os.environ.get("SEC_SITE_BASE", DEFAULT_SITE_BASE).rstrip("/")
    updated_raw = (edition.get("meta", {}).get("updated_at") or "")[:19]
    try:
        pub = datetime.strptime(updated_raw, "%Y-%m-%d %H:%M:%S").replace(tzinfo=TZ)
    except Exception:  # noqa: BLE001
        pub = datetime.now(TZ)
    pub_rfc = _rfc822(pub)
    date_str = edition.get("meta", {}).get("date", "")
    lines = ['<?xml version="1.0" encoding="UTF-8"?>',
             '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">',
             '  <channel>',
             '    <title>AI 安全与 CVE 雷达 · Aureole Sec</title>',
             f'    <link>{escape(site_base)}/</link>',
             f'    <atom:link href="{escape(site_base)}/rss.xml" rel="self" type="application/rss+xml" />',
             '    <description>每日聚合 CISA KEV、GHSA、NVD 高危通告、FIRST EPSS 与 arXiv AI 安全论文。</description>',
             '    <language>zh-CN</language>',
             f'    <lastBuildDate>{pub_rfc}</lastBuildDate>']
    pool = (edition.get("ai_vulns", [])[:8] + edition.get("kev_items", [])[:6] +
            edition.get("high_cves", [])[:6])
    for it in pool:
        sev = it.get("severity") or "—"
        title = f"[{sev}] {it.get('title_zh') or it.get('title_en') or it.get('id')}"
        desc = (it.get("summary_zh") or it.get("summary_en") or it.get("required_action") or "")[:300]
        lines += ['    <item>',
                  f'      <title>{escape(title)}</title>',
                  f'      <link>{escape(it.get("url") or "")}</link>',
                  f'      <guid isPermaLink="false">sec-{escape(date_str)}-{escape(it.get("id") or "")}</guid>',
                  f'      <pubDate>{pub_rfc}</pubDate>',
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
    """将当期安全情报同步至 index.html 的隐藏 SSR 爬虫快照区。"""
    date_str = _clean_text((edition.get("meta") or {}).get("date") or "")
    pool = (
        (edition.get("ai_vulns") or [])[:8]
        + (edition.get("kev_items") or [])[:8]
        + (edition.get("high_cves") or [])[:8]
        + (edition.get("sec_papers") or [])[:8]
    )
    if not pool:
        return False
    items = []
    for it in pool:
        item_id = _clean_text(it.get("id") or "")
        title = _clean_text(it.get("title_en") or it.get("title_zh") or it.get("package") or "", 200)
        label = f"{item_id}: {title}" if (item_id and title) else (item_id or title)
        if not label:
            continue
        href = safe_http_url(it.get("url"), fallback="")
        if href:
            items.append(
                f'<li><a href="{html.escape(href, quote=True)}" target="_blank" rel="noopener noreferrer">{html.escape(label)}</a></li>'
            )
        else:
            items.append(f"<li>{html.escape(label)}</li>")
    if not items:
        return False
    heading = html.escape(f"AI 安全与 CVE 雷达快照 ({date_str})" if date_str else "AI 安全与 CVE 雷达快照")
    inner = (
        f'\n  <section class="sr-only" id="ssr-sec-snapshot" aria-hidden="true">'
        f'<h2>{heading}</h2><ul>{"".join(items)}</ul></section>\n  '
    )
    return inject_html_block(html_path, "<!-- SSR_SEC_SNAPSHOT_START -->", "<!-- SSR_SEC_SNAPSHOT_END -->", inner)


# ---------------------------------------------------------------- 主流程
def main():
    ap = argparse.ArgumentParser(description="AI 安全与 CVE 雷达 数据管道")
    ap.add_argument("--date", default=datetime.now(TZ).strftime("%Y-%m-%d"))
    ap.add_argument("--no-translate", action="store_true")
    ap.add_argument("--no-kev-cvss", action="store_true", help="跳过 KEV 的 NVD 逐条补 cvss（更快）")
    ap.add_argument("--allow-empty", action="store_true", help="允许空数据覆盖写入（默认拒绝以保护现有数据）")
    ap.add_argument("-v", "--verbose", action="store_true")
    args = ap.parse_args()

    date_str = validate_date(args.date)
    print(f"  GitHub API: {'已认证' if get_github_token() else '匿名模式'} · "
          f"NVD API: {'已认证' if get_nvd_api_key() else '匿名模式'}")
    tr = Translator(enabled=not args.no_translate, verbose=args.verbose)

    print(f"→ 抓取数据源（{date_str}）...")
    try:
        kev_list = fetch_kev()
        print(f"  KEV 近 30 天: {len(kev_list)} 条")
    except Exception as e:  # noqa: BLE001
        print(f"  ! KEV 失败: {e}", file=sys.stderr)
        kev_list = []
    try:
        ghsa_list = fetch_ghsa()
        print(f"  GHSA: {len(ghsa_list)} 条")
    except Exception as e:  # noqa: BLE001
        print(f"  ! GHSA 失败: {e}", file=sys.stderr)
        ghsa_list = []

    # NVD：先 CRITICAL，不足补 HIGH
    nvd_results = []
    try:
        nvd_results = fetch_nvd("CRITICAL", days=4)
        if len(nvd_results) < 30:
            nvd_results += fetch_nvd("HIGH", days=4)
        print(f"  NVD: {len(nvd_results)} 条")
    except Exception as e:  # noqa: BLE001
        print(f"  ! NVD 失败: {e}", file=sys.stderr)

    # EPSS 批量（候选 CVE 合集）
    cves = set()
    for v in kev_list:
        cves.add(v.get("cveID"))
    for adv in ghsa_list:
        if adv.get("cve_id"):
            cves.add(adv.get("cve_id"))
    for r in nvd_results:
        cves.add(r.get("cve", {}).get("id"))
    epss_map = fetch_epss(sorted(c for c in cves if c)) if cves else {}
    print(f"  EPSS: {len(epss_map)} 条")

    try:
        arxiv_entries = fetch_arxiv()
        print(f"  arXiv: {len(arxiv_entries)} 篇")
    except Exception as e:  # noqa: BLE001
        print(f"  ! arXiv 失败: {e}", file=sys.stderr)
        arxiv_entries = []

    ghsa_map = {}
    for adv in ghsa_list:
        for v in adv.get("vulnerabilities", []) or []:
            pkg = (v.get("package") or {}).get("name")
            if adv.get("cve_id"):
                ghsa_map[adv["cve_id"]] = {
                    "ghsa": adv.get("ghsa_id"),
                    "package": pkg or "",
                    "ecosystem": (v.get("package") or {}).get("ecosystem") or "",
                    "affected_range": v.get("vulnerable_version_range") or "",
                    "patched_version": v.get("first_patched_version") or "",
                    "title": adv.get("summary") or "",
                }

    print("→ 组装条目...")
    nvd_map = build_nvd_metrics_map(nvd_results)
    ai_vulns = build_ai_vulns(ghsa_list, epss_map, tr, args.verbose)
    kev_items = build_kev(kev_list, epss_map, tr, args.verbose, with_nvd=not args.no_kev_cvss, nvd_map=nvd_map)
    high_cves = build_high_cves(nvd_results, ghsa_map, epss_map, tr, args.verbose)
    papers = build_papers(arxiv_entries, tr, args.verbose)

    if not args.allow_empty and (len(ai_vulns) + len(kev_items) + len(high_cves) == 0):
        tr.save()
        print("✗ 错误：漏洞与通告条目全部为空，已中止落盘以保护现有数据（如需强制写入请加 --allow-empty）", file=sys.stderr)
        sys.exit(2)

    max_epss = max([i.get("epss") or 0 for i in ai_vulns + kev_items + high_cves] or [0])
    now_dt = datetime.now(TZ)
    edition = {
        "meta": {
            "date": date_str,
            "updated_at": now_dt.strftime("%Y-%m-%d %H:%M:%S CST"),
            "archive_dates": [],
            "sources": SOURCES,
            "stats": {
                "ai_vulns": len(ai_vulns),
                "kev_count": len(kev_items),
                "high_cves": len(high_cves),
                "sec_papers": len(papers),
                "max_epss": round(max_epss, 1),
            },
        },
        "ai_vulns": ai_vulns,
        "kev_items": kev_items,
        "high_cves": high_cves,
        "sec_papers": papers,
    }

    # 计算归档索引（降序保留 MAX_ARCHIVES 期）
    manifest_path = os.path.join(DATA_DIR, "manifest.json")
    existing_dates = load_index_dates(manifest_path)
    dates = compute_retained_dates(existing_dates, date_str, MAX_ARCHIVES)
    edition["meta"]["archive_dates"] = dates

    os.makedirs(ARCHIVE_DIR, exist_ok=True)
    if date_str in dates:
        atomic_write_json(os.path.join(ARCHIVE_DIR, f"{date_str}.json"), edition, indent=1)
    is_latest = dates[0] == date_str
    if is_latest:
        atomic_write_json(os.path.join(DATA_DIR, "latest.json"), edition, indent=1)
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

    atomic_write_json(manifest_path, {"updated_at": now_dt.strftime("%Y-%m-%d %H:%M CST"), "dates": dates})
    removed = prune_archives(ARCHIVE_DIR, dates)
    if removed:
        print(f"  已清理 {removed} 份超期归档")

    tr.save()
    print(f"✓ 完成：{date_str}  AI 漏洞 {len(ai_vulns)} · KEV {len(kev_items)} · 高危 CVE {len(high_cves)} · 论文 {len(papers)}")
    print(f"  翻译统计: ok={tr.ok} fallback={tr.fallback}")


if __name__ == "__main__":
    main()