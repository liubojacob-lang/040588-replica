#!/usr/bin/env python3
"""
Aureole Journal 静态博客构建脚本（仅 Python 3 标准库）
=======================================================
从 860608-blog/content/*.md 读取 Markdown 原文与 frontmatter，
自动生成并同步以下文件：
  - 860608-blog/archives/<slug>/index.html（清理不再存在的旧目录）
  - 860608-blog/assets/posts.js
  - 860608-blog/index.html
  - 860608-blog/rss.xml

用法：
  python3 tools/build_blog.py
"""

import html
import json
import os
import re
import shutil
import sys
from datetime import datetime
from xml.sax.saxutils import escape as xml_escape

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)

from tools.pipeline_common import TZ, atomic_write_text, rfc822  # noqa: E402

SITE_ORIGIN = "https://860608.xyz"
BLOG_BASE_URL = f"{SITE_ORIGIN}/860608-blog"
AUTHOR_NAME = "liubojacob"
AUTHOR_EMAIL = "liubojacob@gmail.com"
BLOG_TITLE = "Aureole Journal · 葬送的芙莉莲"
BLOG_DESC = (
    "Aureole Journal（860608.xyz/860608-blog）— 葬送的芙莉莲主题纯静态技术博客，"
    "专注静态系统工程、AI 安全漏洞复盘、Agent 应用工程与大模型推理底层原理。"
)
CSP_META = (
    "default-src 'self'; script-src 'self'; "
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
    "font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; "
    "connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'"
)
GOOGLE_FONTS_HREF = (
    "https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,400;"
    "0,9..144,500;1,9..144,400;1,9..144,500&family=JetBrains+Mono:wght@400;500&"
    "family=Noto+Sans+SC:wght@400;500;600&family=Noto+Serif+SC:wght@400;500&"
    "family=Plus+Jakarta+Sans:wght@400;500;600&family=Sacramento&display=swap"
)

CSS_VER = "20270101a"
POSTS_VER = "20261231h"
APP_VER = "20270101b"
ARTICLE_VER = "20270101b"

BLOG_DIR = os.path.join(ROOT_DIR, "860608-blog")
CONTENT_DIR = os.path.join(BLOG_DIR, "content")
ARCHIVES_DIR = os.path.join(BLOG_DIR, "archives")
FRIEREN_DIR = os.path.join(BLOG_DIR, "assets", "frieren")
POSTS_JS_PATH = os.path.join(BLOG_DIR, "assets", "posts.js")
INDEX_HTML_PATH = os.path.join(BLOG_DIR, "index.html")
RSS_XML_PATH = os.path.join(BLOG_DIR, "rss.xml")

CATEGORIES = [
    {
        "name": "AI项目",
        "wallpaper": "frieren-01.jpg",
        "desc": "拆解自研站点架构、零依赖数据管道与 WebGL 3D 工程的一手实现细节。",
    },
    {
        "name": "AI安全",
        "wallpaper": "frieren-02.jpg",
        "desc": "复盘推理集群、MCP 服务、模型仓库与 Agent 沙盒的真实漏洞边界与加固清单。",
    },
    {
        "name": "AI应用",
        "wallpaper": "frieren-03.jpg",
        "desc": "围绕 Coding Agent 门禁、任务评测基准与复杂文档解析管线，算清工程与成本账。",
    },
    {
        "name": "AI原理",
        "wallpaper": "frieren-04.jpg",
        "desc": "从字节账与 Roofline 模型出发，解析 KV Cache 压缩、MLA 与推理加速上限。",
    },
]
CATEGORY_NAMES = [c["name"] for c in CATEGORIES]
SLUG_RE = re.compile(r"^[a-z0-9-]+$")
LEAF_ICON_SVG = (
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
    'stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">'
    '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/>'
    '<path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>'
)
STAR_ICON_SVG = (
    '<svg width="16" height="16" viewBox="0 0 40 40" fill="none">'
    '<path d="M20 3 C22 14, 26 18, 37 20 C26 22, 22 26, 20 37 '
    'C18 26, 14 22, 3 20 C14 18, 18 14, 20 3 Z" stroke="currentColor" stroke-width="1.9"/>'
    '<circle cx="20" cy="20" r="2.4" fill="currentColor"/></svg>'
)
CHEVRON_DOWN_SVG = (
    '<svg class="nav-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" '
    'stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" '
    'aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'
)


def esc(text):
    return html.escape(str(text), quote=True)


def json_ld_tag(obj):
    raw = json.dumps(obj, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")
    return f'<script type="application/ld+json">{raw}</script>'


def is_safe_url(url):
    u = url.strip()
    if not u:
        return False
    low = u.lower()
    if low.startswith(("https://", "http://", "./", "../", "/", "#", "mailto:")):
        return True
    return False


def strip_inline_md(text):
    s = re.sub(r"`([^`]+)`", r"\1", text)
    s = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", s)
    s = re.sub(r"\*\*([^*]+)\*\*", r"\1", s)
    s = re.sub(r"(?<!\*)\*([^*]+)\*(?!\*)", r"\1", s)
    return s.strip()


def render_inline(text):
    code_spans = []

    def stash_code(m):
        idx = len(code_spans)
        code_spans.append(f"<code>{html.escape(m.group(1), quote=False)}</code>")
        return f"\x00CODE{idx}\x00"

    protected = re.sub(r"`([^`]+)`", stash_code, text)
    escaped = html.escape(protected, quote=True)

    def render_link(m):
        label = m.group(1)
        raw_url = html.unescape(m.group(2)).strip()
        if not is_safe_url(raw_url):
            return label
        safe_href = html.escape(raw_url, quote=True)
        if raw_url.lower().startswith(("http://", "https://")):
            return f'<a href="{safe_href}" target="_blank" rel="noopener noreferrer">{label}</a>'
        return f'<a href="{safe_href}">{label}</a>'

    escaped = re.sub(r"\[([^\]]+)\]\(([^)\s]+)\)", render_link, escaped)
    escaped = re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", escaped)
    escaped = re.sub(r"(?<!\*)\*([^*\n]+)\*(?!\*)", r"<em>\1</em>", escaped)

    for idx, code_html in enumerate(code_spans):
        escaped = escaped.replace(f"\x00CODE{idx}\x00", code_html)
    return escaped


def split_table_row(line):
    """按未转义且不在行内反引号中的 | 拆分 GFM 表格行。"""
    s = line.strip()
    if s.startswith("|"):
        s = s[1:]
    if s.endswith("|"):
        s = s[:-1]
    cells = []
    buf = []
    in_code = False
    i = 0
    while i < len(s):
        ch = s[i]
        if ch == "\\" and i + 1 < len(s) and s[i + 1] == "|":
            buf.append("|")
            i += 2
            continue
        if ch == "`":
            in_code = not in_code
            buf.append(ch)
            i += 1
            continue
        if ch == "|" and not in_code:
            cells.append("".join(buf).strip())
            buf = []
            i += 1
            continue
        buf.append(ch)
        i += 1
    cells.append("".join(buf).strip())
    return cells


def is_table_separator(line):
    s = line.strip()
    if "|" not in s:
        return False
    cells = split_table_row(s)
    if not cells:
        return False
    return all(re.match(r"^:?-{3,}:?$", c.strip()) for c in cells)


def markdown_to_html(md_text):
    lines = md_text.replace("\r\n", "\n").replace("\r", "\n").split("\n")
    out = []
    toc = []
    h2_idx = 0
    h3_idx = 0
    i = 0
    n = len(lines)

    while i < n:
        line = lines[i]
        stripped = line.strip()

        if not stripped:
            i += 1
            continue

        # Fenced code block
        if stripped.startswith("```"):
            code_lines = []
            i += 1
            while i < n and not lines[i].strip().startswith("```"):
                code_lines.append(lines[i])
                i += 1
            if i < n:
                i += 1
            code_body = html.escape("\n".join(code_lines), quote=False)
            out.append(f"<pre><code>{code_body}</code></pre>")
            continue

        # Headings (## / ###)
        m_h = re.match(r"^(#{2,3})\s+(.+?)\s*$", stripped)
        if m_h:
            level = len(m_h.group(1))
            raw_title = m_h.group(2)
            plain_title = strip_inline_md(raw_title)
            if level == 2:
                h2_idx += 1
                h3_idx = 0
                hid = f"sec-{h2_idx}"
                toc.append((2, hid, plain_title))
                out.append(f'<h2 id="{hid}">{render_inline(raw_title)}</h2>')
            else:
                if h2_idx == 0:
                    h2_idx = 1
                h3_idx += 1
                hid = f"sec-{h2_idx}-{h3_idx}"
                toc.append((3, hid, plain_title))
                out.append(f'<h3 id="{hid}">{render_inline(raw_title)}</h3>')
            i += 1
            continue

        # GFM pipe table
        if "|" in stripped and i + 1 < n and is_table_separator(lines[i + 1]):
            headers = split_table_row(lines[i])
            i += 2
            rows = []
            while i < n and lines[i].strip() and "|" in lines[i]:
                rows.append(split_table_row(lines[i]))
                i += 1
            thead = "".join(f"<th>{render_inline(h)}</th>" for h in headers)
            tbody_rows = []
            for row in rows:
                padded = row + [""] * (len(headers) - len(row))
                tds = "".join(f"<td>{render_inline(cell)}</td>" for cell in padded[: len(headers)])
                tbody_rows.append(f"<tr>{tds}</tr>")
            out.append(
                '<div class="table-scroll"><table>'
                f"<thead><tr>{thead}</tr></thead>"
                f"<tbody>{''.join(tbody_rows)}</tbody>"
                "</table></div>"
            )
            continue

        # Blockquote
        if stripped.startswith(">"):
            quote_lines = []
            while i < n and lines[i].strip().startswith(">"):
                quote_lines.append(re.sub(r"^\s*>\s?", "", lines[i]))
                i += 1
            paragraphs = []
            cur = []
            for ql in quote_lines:
                if not ql.strip():
                    if cur:
                        paragraphs.append(" ".join(cur))
                        cur = []
                else:
                    cur.append(ql.strip())
            if cur:
                paragraphs.append(" ".join(cur))
            q_html = "".join(f"<p>{render_inline(p)}</p>" for p in paragraphs)
            out.append(f"<blockquote>{q_html}</blockquote>")
            continue

        # Unordered list
        if re.match(r"^[-*]\s+", stripped):
            items = []
            while i < n:
                s = lines[i].strip()
                m_li = re.match(r"^[-*]\s+(.+)$", s)
                if m_li:
                    items.append(m_li.group(1).strip())
                    i += 1
                elif s and items and lines[i].startswith(("  ", "\t")) and not re.match(r"^\d+\.\s+", s):
                    items[-1] += " " + s
                    i += 1
                else:
                    break
            li_html = "".join(f"<li>{render_inline(it)}</li>" for it in items)
            out.append(f"<ul>\n{li_html}\n</ul>")
            continue

        # Ordered list
        if re.match(r"^\d+\.\s+", stripped):
            items = []
            while i < n:
                s = lines[i].strip()
                m_ol = re.match(r"^\d+\.\s+(.+)$", s)
                if m_ol:
                    items.append(m_ol.group(1).strip())
                    i += 1
                elif s and items and lines[i].startswith(("  ", "\t")) and not re.match(r"^[-*]\s+", s):
                    items[-1] += " " + s
                    i += 1
                else:
                    break
            li_html = "".join(f"<li>{render_inline(it)}</li>" for it in items)
            out.append(f"<ol>\n{li_html}\n</ol>")
            continue

        # Paragraph
        p_lines = []
        while i < n:
            cur_line = lines[i]
            cur_s = cur_line.strip()
            if not cur_s:
                break
            if (
                cur_s.startswith(("```", ">"))
                or re.match(r"^#{2,3}\s+", cur_s)
                or re.match(r"^[-*]\s+", cur_s)
                or re.match(r"^\d+\.\s+", cur_s)
                or ("|" in cur_s and i + 1 < n and is_table_separator(lines[i + 1]))
            ):
                break
            p_lines.append(cur_s)
            i += 1
        out.append(f"<p>{render_inline(' '.join(p_lines))}</p>")

    return "\n\n".join(out), toc


def count_chars(md_text):
    s = re.sub(r"```[a-zA-Z0-9_-]*", "", md_text)
    s = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", s)
    s = re.sub(r"^#{1,6}\s+", "", s, flags=re.MULTILINE)
    s = re.sub(r"^[-*>]\s*", "", s, flags=re.MULTILINE)
    s = re.sub(r"^\d+\.\s+", "", s, flags=re.MULTILINE)
    s = re.sub(r"^\|?[\s:|-]{3,}\|?$", "", s, flags=re.MULTILINE)
    s = re.sub(r"[|`*_]", "", s)
    s = re.sub(r"\s+", "", s)
    return len(s)


def parse_tags(raw):
    s = raw.strip()
    if s.startswith("[") and s.endswith("]"):
        s = s[1:-1]
    tags = [t.strip().strip('"').strip("'") for t in s.split(",")]
    return [t for t in tags if t]


def parse_frontmatter(text, source_path):
    normalized = text.replace("\r\n", "\n").replace("\r", "\n")
    if not normalized.startswith("---\n"):
        raise SystemExit(f"错误：{source_path} 缺少 YAML frontmatter 起始分隔线 ---")
    end = normalized.find("\n---\n", 4)
    if end == -1:
        raise SystemExit(f"错误：{source_path} 缺少 YAML frontmatter 结束分隔线 ---")
    fm_block = normalized[4:end]
    body = normalized[end + 5 :].strip()

    meta = {}
    for line in fm_block.split("\n"):
        s = line.strip()
        if not s or s.startswith("#"):
            continue
        if ":" not in s:
            raise SystemExit(f"错误：{source_path} 无法解析 frontmatter 行：{line}")
        k, v = s.split(":", 1)
        val = v.strip()
        if len(val) >= 2 and val[0] == val[-1] and val[0] in ('"', "'"):
            val = val[1:-1]
        meta[k.strip()] = val

    stem = os.path.splitext(os.path.basename(source_path))[0]
    slug = (meta.get("slug") or stem).strip()
    if not SLUG_RE.match(slug):
        raise SystemExit(f"错误：{source_path} 的 slug '{slug}' 仅允许小写字母、数字和连字符")

    for req in ("title", "date", "category", "wallpaper", "excerpt"):
        if not meta.get(req):
            raise SystemExit(f"错误：{source_path} 缺少必填字段 '{req}'")

    try:
        datetime.strptime(meta["date"], "%Y-%m-%d")
    except ValueError as e:
        raise SystemExit(f"错误：{source_path} 的 date '{meta['date']}' 不是合法的 YYYY-MM-DD") from e

    if meta["category"] not in CATEGORY_NAMES:
        raise SystemExit(
            f"错误：{source_path} 的 category '{meta['category']}' 必须是 {CATEGORY_NAMES} 之一"
        )

    wall_path = os.path.join(FRIEREN_DIR, meta["wallpaper"])
    if not os.path.isfile(wall_path):
        raise SystemExit(f"错误：{source_path} 指定的壁纸不存在：{wall_path}")

    body_html, toc = markdown_to_html(body)
    chars = count_chars(body)
    read_mins = max(2, round(chars / 420))

    return {
        "slug": slug,
        "title": meta["title"],
        "date": meta["date"],
        "category": meta["category"],
        "tags": parse_tags(meta.get("tags", "")),
        "excerpt": meta["excerpt"],
        "wallpaper": meta["wallpaper"],
        "chars": chars,
        "readMins": read_mins,
        "body_html": body_html,
        "toc": toc,
    }


def render_header(total_posts, prefix="./", is_article=False):
    root_prefix = f"{prefix}../"
    section_prefix = prefix if is_article else ""
    nav_cls = "site-nav is-article" if is_article else "site-nav"
    return f"""    <header class="{nav_cls}" id="siteNav">
      <div class="site-nav-inner">
        <a class="nav-brand" href="{prefix}" title="返回博客首页" aria-label="Aureole Journal Home">
          <span class="nav-brand-mark" aria-hidden="true">{STAR_ICON_SVG}</span>
          <span class="nav-brand-name">Aureole Journal</span>
        </a>

        <nav class="nav-desktop" aria-label="页面导航">
          <a class="nav-link" href="{section_prefix}#topics">专题分类</a>
          <a class="nav-link" href="{section_prefix}#insights">近期精选</a>
          <a class="nav-link" href="{section_prefix}#journal">全部文章 <span class="nav-link-count">({total_posts})</span></a>
          <span class="nav-sep" aria-hidden="true"></span>
          <div class="nav-dropdown" id="portalDropdown">
            <button class="nav-dd-btn" id="portalMenuBtn" type="button" aria-haspopup="menu" aria-expanded="false" aria-controls="portalMenu">
              <span>站点</span>
              {CHEVRON_DOWN_SVG}
            </button>
            <div class="nav-dd-menu" id="portalMenu" role="menu" aria-label="生态子站">
              <a class="nav-dd-item" href="{root_prefix}" role="menuitem"><span>主导航 · 葬送のフリーレン</span><span class="nav-dd-arrow" aria-hidden="true">↗</span></a>
              <a class="nav-dd-item" href="{root_prefix}860608-radar/" role="menuitem"><span>GitHub 趋势雷达</span><span class="nav-dd-arrow" aria-hidden="true">↗</span></a>
              <a class="nav-dd-item" href="{root_prefix}ai-radar/" role="menuitem"><span>AI 论文与 Skills 雷达</span><span class="nav-dd-arrow" aria-hidden="true">↗</span></a>
              <a class="nav-dd-item" href="{root_prefix}sec/" role="menuitem"><span>AI 安全与 CVE 雷达</span><span class="nav-dd-arrow" aria-hidden="true">↗</span></a>
              <a class="nav-dd-item" href="{root_prefix}test/" role="menuitem"><span>连续 3D 世界</span><span class="nav-dd-arrow" aria-hidden="true">↗</span></a>
              <div class="nav-dd-divider" role="separator"></div>
              <a class="nav-dd-item" href="{prefix}rss.xml" role="menuitem"><span>RSS 订阅</span><span class="nav-dd-arrow" aria-hidden="true">↗</span></a>
            </div>
          </div>
        </nav>

        <div class="nav-mobile-wrap" id="mobileNavDropdown">
          <button class="nav-mobile-btn" id="mobileNavBtn" type="button" aria-haspopup="menu" aria-expanded="false" aria-controls="mobileNavMenu" aria-label="打开导航菜单">
            <span>菜单</span>
            {CHEVRON_DOWN_SVG}
          </button>
          <nav class="nav-dd-menu nav-mobile-menu" id="mobileNavMenu" role="menu" aria-label="站点导航">
            <div class="nav-dd-group-label">Journal</div>
            <a class="nav-dd-item" href="{section_prefix}#hero" role="menuitem"><span>首页</span><span class="nav-dd-arrow" aria-hidden="true">→</span></a>
            <a class="nav-dd-item" href="{section_prefix}#topics" role="menuitem"><span>专题分类</span><span class="nav-dd-arrow" aria-hidden="true">→</span></a>
            <a class="nav-dd-item" href="{section_prefix}#insights" role="menuitem"><span>近期精选</span><span class="nav-dd-arrow" aria-hidden="true">→</span></a>
            <a class="nav-dd-item" href="{section_prefix}#journal" role="menuitem"><span>全部文章 ({total_posts})</span><span class="nav-dd-arrow" aria-hidden="true">→</span></a>
            <div class="nav-dd-divider" role="separator"></div>
            <div class="nav-dd-group-label">Aureole 生态</div>
            <a class="nav-dd-item" href="{root_prefix}" role="menuitem"><span>主导航 · 葬送のフリーレン</span><span class="nav-dd-arrow" aria-hidden="true">↗</span></a>
            <a class="nav-dd-item" href="{root_prefix}860608-radar/" role="menuitem"><span>GitHub 趋势雷达</span><span class="nav-dd-arrow" aria-hidden="true">↗</span></a>
            <a class="nav-dd-item" href="{root_prefix}ai-radar/" role="menuitem"><span>AI 论文与 Skills 雷达</span><span class="nav-dd-arrow" aria-hidden="true">↗</span></a>
            <a class="nav-dd-item" href="{root_prefix}sec/" role="menuitem"><span>AI 安全与 CVE 雷达</span><span class="nav-dd-arrow" aria-hidden="true">↗</span></a>
            <a class="nav-dd-item" href="{root_prefix}test/" role="menuitem"><span>连续 3D 世界</span><span class="nav-dd-arrow" aria-hidden="true">↗</span></a>
          </nav>
        </div>
      </div>
    </header>"""


def render_footer(total_posts, prefix="./", is_article=False):
    root_prefix = f"{prefix}../"
    section_prefix = prefix if is_article else ""
    return f"""    <footer class="footer-band" id="footer">
      <div class="prefooter">
        <h2 class="prefooter-h2">Beyond Journey’s End.</h2>
        <div style="display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap;">
          <a class="cta-pill ivory-solid" href="#top" data-scroll-top>
            <span>回到顶部</span>
            <span class="cta-circle" aria-hidden="true">
              <span class="cta-arrow first">↑</span>
              <span class="cta-arrow second">↑</span>
            </span>
          </a>
          <a class="cta-pill dark-glass" href="{section_prefix}#journal">
            <span>回到文章目录</span>
            <span class="cta-circle" aria-hidden="true">
              <span class="cta-arrow first">↗</span>
              <span class="cta-arrow second">↗</span>
            </span>
          </a>
        </div>
      </div>

      <div class="footer-card">
        <div class="footer-top">
          <div>
            <div class="footer-brand">Aureole Journal</div>
            <p style="margin-top:10px;font-size:13px;line-height:1.7;color:var(--white-70);max-width:340px;">
              葬送のフリーレン · 旅途魔导技术手记。<br/>专注于静态工程实践、AI 安全复盘、Agent 应用与推理系统原理。
            </p>
            <div style="margin-top:14px;display:flex;align-items:center;gap:8px;font-size:12.5px;color:var(--white-70);">
              <span style="font-family:var(--font-mono);font-size:10.5px;letter-spacing:0.14em;text-transform:uppercase;opacity:0.75;">CONTACT</span>
              <a href="mailto:{AUTHOR_EMAIL}" style="color:var(--ivory);text-decoration:none;border-bottom:1px solid var(--white-30);padding-bottom:1px;">{AUTHOR_EMAIL}</a>
            </div>
          </div>
          <div>
            <div class="footer-col-title">站点索引</div>
            <div class="footer-links">
              <a href="#top" data-scroll-top>回到顶部</a>
              <a href="{section_prefix}#topics">专题分类</a>
              <a href="{section_prefix}#insights">近期精选</a>
              <a href="{section_prefix}#journal">全部文章 ({total_posts})</a>
            </div>
          </div>
          <div>
            <div class="footer-col-title">生态链接</div>
            <div class="footer-links">
              <a href="{root_prefix}">主导航 · 葬送のフリーレン ↗</a>
              <a href="{root_prefix}860608-radar/">GitHub 趋势雷达 ↗</a>
              <a href="{root_prefix}ai-radar/">AI 论文与 Skills 雷达 ↗</a>
              <a href="{root_prefix}sec/">AI 安全与 CVE 雷达 ↗</a>
              <a href="{root_prefix}test/">连续 3D 世界 ↗</a>
              <a href="{prefix}rss.xml">RSS 订阅 ↗</a>
            </div>
          </div>
        </div>

        <div class="footer-bottom">
          <span>© 2026 860608.xyz/860608-blog · Made By {AUTHOR_NAME}</span>
          <a href="mailto:{AUTHOR_EMAIL}">Contact · {AUTHOR_EMAIL}</a>
        </div>
      </div>
    </footer>"""


def pick_related(post, all_posts, limit=3):
    same_cat = [p for p in all_posts if p["slug"] != post["slug"] and p["category"] == post["category"]]
    others = [p for p in all_posts if p["slug"] != post["slug"] and p["category"] != post["category"]]
    return (same_cat + others)[:limit]


def render_article_html(post, all_posts):
    total_posts = len(all_posts)
    canonical = f"{BLOG_BASE_URL}/archives/{post['slug']}/"
    og_img = f"{BLOG_BASE_URL}/assets/frieren/{post['wallpaper']}"
    schema = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "BlogPosting",
                "mainEntityOfPage": {"@type": "WebPage", "@id": f"../{post['slug']}/"},
                "headline": post["title"],
                "description": post["excerpt"],
                "image": f"../../assets/frieren/{post['wallpaper']}",
                "datePublished": post["date"],
                "dateModified": post["date"],
                "inLanguage": "zh-CN",
                "articleSection": post["category"],
                "keywords": ", ".join(post["tags"]),
                "author": {
                    "@type": "Person",
                    "name": AUTHOR_NAME,
                    "url": "../../../",
                    "email": f"mailto:{AUTHOR_EMAIL}",
                },
                "publisher": {"@type": "Person", "name": AUTHOR_NAME, "url": "../../"},
            },
            {
                "@type": "BreadcrumbList",
                "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": "Aureole Journal", "item": "../../"},
                    {"@type": "ListItem", "position": 2, "name": post["category"], "item": "../../#journal"},
                    {"@type": "ListItem", "position": 3, "name": post["title"], "item": f"../{post['slug']}/"},
                ],
            },
        ],
    }

    toc_html = "\n".join(
        f'<a class="toc-link{" sub" if lvl == 3 else ""}" href="#{hid}">{esc(label)}</a>'
        for lvl, hid, label in post["toc"]
    )

    related_html = "\n\n".join(
        f"""            <a class="continue-card" href="../../archives/{esc(rel['slug'])}/">
              <img src="../../assets/frieren/{esc(rel['wallpaper'])}" alt="{esc(rel['title'])}" loading="lazy" />
              <div class="continue-card-body">
                <div class="continue-card-meta">{esc(rel['category'])} · {esc(rel['date'])}</div>
                <div class="continue-card-title">{esc(rel['title'])}</div>
              </div>
            </a>"""
        for rel in pick_related(post, all_posts, limit=3)
    )

    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{esc(post['title'])} · Aureole Journal</title>
  <meta name="description" content="{esc(post['excerpt'])}" />
  <meta name="author" content="{AUTHOR_NAME}" />
  <meta name="theme-color" content="#1A2639" />
  <meta name="referrer" content="strict-origin-when-cross-origin" />
  <meta http-equiv="Content-Security-Policy" content="{CSP_META}" />
  <link rel="canonical" href="{esc(canonical)}" />
  <link rel="icon" type="image/svg+xml" href="../../favicon.svg" />
  <link rel="icon" href="../../favicon.ico" sizes="any" />
  <link rel="apple-touch-icon" href="../../apple-touch-icon.png" />
  <link rel="alternate" type="application/rss+xml" title="Aureole Journal RSS" href="../../rss.xml" />
  <meta property="og:type" content="article" />
  <meta property="og:site_name" content="{BLOG_TITLE}" />
  <meta property="og:locale" content="zh_CN" />
  <meta property="og:title" content="{esc(post['title'])}" />
  <meta property="og:description" content="{esc(post['excerpt'])}" />
  <meta property="og:url" content="{esc(canonical)}" />
  <meta property="og:image" content="{esc(og_img)}" />
  <meta property="article:published_time" content="{esc(post['date'])}" />
  <meta property="article:section" content="{esc(post['category'])}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="{esc(post['title'])}" />
  <meta name="twitter:description" content="{esc(post['excerpt'])}" />
  <meta name="twitter:image" content="{esc(og_img)}" />
  {json_ld_tag(schema)}
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="{GOOGLE_FONTS_HREF}" rel="stylesheet" />
  <link rel="stylesheet" href="../../assets/styles.css?v={CSS_VER}" />
</head>
<body id="top">
  <div class="frieren-bg-stage" aria-hidden="true">
    <div class="frieren-bg-layer active" id="bgLayerA"></div>
    <div class="frieren-bg-layer" id="bgLayerB"></div>
  </div>
  <div class="page-shell">

{render_header(total_posts, prefix="../../", is_article=True)}

    <main class="article-shell">
      <div class="wrap">
        <div class="article-breadcrumb">
          <a href="../../">Journal</a>
          <span>/</span>
          <a href="../../#journal">{esc(post['category'])}</a>
          <span>/</span>
          <span>{esc(post['title'])}</span>
        </div>

        <header class="article-header">
          <h1 class="article-h1">{esc(post['title'])}</h1>
          <div class="article-byline">
            <span class="article-pill-tag">{esc(post['category'])}</span>
            <span>Published {esc(post['date'])}</span>
            <span>·</span>
            <span>约 {post['chars']} 字</span>
            <span>·</span>
            <span>{post['readMins']} min read</span>
            <button class="wp-switch-btn" id="wpSwitchBtn" type="button" style="height:32px;padding:0 12px;background:rgba(75,62,54,0.72);font-size:11px;font-style:normal;">
              <span id="wpLabel">壁纸</span> ↻
            </button>
          </div>
        </header>

        <div class="article-hero-banner">
          <img src="../../assets/frieren/{esc(post['wallpaper'])}" alt="{esc(post['title'])}" />
        </div>

        <div class="article-layout">
          <aside class="toc-aside" aria-label="文章目录">
            <div class="toc-label">On this page · 目录</div>
            <nav class="toc-list" id="tocList">
{toc_html}
            </nav>
          </aside>

          <div>
            <article class="prose-card">
              <div class="article-prose" id="articleProse">
{post['body_html']}
              </div>

              <div class="moss-callout">
                <div class="moss-callout-title">Key Summary · 本文提要</div>
                <p>{esc(post['excerpt'])}</p>
              </div>
            </article>

            <section style="margin-top:54px;">
              <div class="leaf-rule">
                {LEAF_ICON_SVG}
                <span>Continue Reading · 延伸阅读</span>
              </div>
              <div class="continue-grid">
{related_html}
              </div>
            </section>
          </div>
        </div>
      </div>
    </main>

{render_footer(total_posts, prefix="../../", is_article=True)}

  </div>

  <script src="../../assets/article.js?v={ARTICLE_VER}"></script>
</body>
</html>
"""


def render_index_html(posts):
    total_posts = len(posts)
    cat_counts = {c["name"]: 0 for c in CATEGORIES}
    for p in posts:
        cat_counts[p["category"]] += 1

    featured = posts[0]
    insight_posts = posts[:8]

    schema = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "Blog",
                "@id": "./#blog",
                "url": "./",
                "name": BLOG_TITLE,
                "description": BLOG_DESC,
                "inLanguage": "zh-CN",
                "author": {"@id": "../#author"},
            },
            {
                "@type": "Person",
                "@id": "../#author",
                "name": AUTHOR_NAME,
                "url": "../",
                "email": f"mailto:{AUTHOR_EMAIL}",
                "sameAs": ["../", "./", "../860608-radar/", "../ai-radar/", "../sec/"],
            },
        ],
    }

    topic_cards_html = "\n\n".join(
        f"""        <a class="fa-card" href="#journal" data-pick-cat="{esc(cat['name'])}">
          <div class="fa-card-bg" style="background-image:url('./assets/frieren/{esc(cat['wallpaper'])}');"></div>
          <div class="fa-card-head">
            <div class="fa-icon-cell">{LEAF_ICON_SVG}</div>
            <div class="fa-title-cell">
              <h3>{esc(cat['name'])}</h3>
              <span>{cat_counts[cat['name']]} 篇文章 · 点击筛选</span>
            </div>
          </div>
          <div class="fa-card-foot">
            {esc(cat['desc'])}
          </div>
        </a>"""
        for cat in CATEGORIES
    )

    insight_cards_html = "\n\n".join(
        f"""        <a class="insight-card" href="./archives/{esc(p['slug'])}/">
          <div class="insight-thumb">
            <img src="./assets/frieren/{esc(p['wallpaper'])}" alt="{esc(p['title'])}" loading="lazy" />
            <span class="insight-pill">{esc(p['category'])}</span>
          </div>
          <div class="insight-title">{esc(p['title'])}</div>
          <div class="insight-meta">{esc(p['date'])} · {p['readMins']} min read</div>
        </a>"""
        for p in insight_posts
    )

    cat_chips_html = "\n".join(
        [f'<button type="button" class="cat-chip active" data-cat="ALL">全部文章 ({total_posts})</button>']
        + [
            f'<button type="button" class="cat-chip" data-cat="{esc(c["name"])}">{esc(c["name"])} ({cat_counts[c["name"]]})</button>'
            for c in CATEGORIES
        ]
    )

    journal_rows_html = "\n\n".join(
        f"""        <article class="journal-row" data-cat="{esc(p['category'])}">
          <div class="journal-left">
            <a class="journal-title" href="./archives/{esc(p['slug'])}/">{esc(p['title'])}</a>
            <p class="journal-excerpt">{esc(p['excerpt'])}</p>
            <div class="journal-foot">
              <div class="journal-meta-group">
                <span>{esc(p['category'])}</span>
                <span>·</span>
                <span>{p['readMins']} min read</span>
                <span>·</span>
                <span>{esc(p['date'])}</span>
              </div>
              <a class="cta-pill outline-brown" href="./archives/{esc(p['slug'])}/">
                <span>阅读全文</span>
                <span class="cta-circle" aria-hidden="true">
                  <span class="cta-arrow first">↗</span>
                  <span class="cta-arrow second">↗</span>
                </span>
              </a>
            </div>
          </div>
          <a class="journal-thumb" href="./archives/{esc(p['slug'])}/">
            <img src="./assets/frieren/{esc(p['wallpaper'])}" alt="{esc(p['title'])}" loading="lazy" />
          </a>
        </article>"""
        for p in posts
    )

    return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>{BLOG_TITLE} | 大模型推理、Agent 工程与 AI 安全原创手记</title>
  <meta name="description" content="{esc(BLOG_DESC)}" />
  <meta name="author" content="{AUTHOR_NAME}" />
  <meta name="theme-color" content="#1A2639" />
  <meta name="referrer" content="strict-origin-when-cross-origin" />
  <meta http-equiv="Content-Security-Policy" content="{CSP_META}" />
  <link rel="canonical" href="{BLOG_BASE_URL}/" />
  <link rel="icon" type="image/svg+xml" href="./favicon.svg" />
  <link rel="icon" href="./favicon.ico" sizes="any" />
  <link rel="apple-touch-icon" href="./apple-touch-icon.png" />
  <link rel="alternate" type="application/rss+xml" title="Aureole Journal RSS" href="./rss.xml" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="{BLOG_TITLE}" />
  <meta property="og:locale" content="zh_CN" />
  <meta property="og:title" content="{BLOG_TITLE} | 大模型推理、Agent 工程与 AI 安全原创手记" />
  <meta property="og:description" content="{esc(BLOG_DESC)}" />
  <meta property="og:url" content="{BLOG_BASE_URL}/" />
  <meta property="og:image" content="{BLOG_BASE_URL}/assets/frieren/frieren-01.jpg" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="{BLOG_TITLE}" />
  <meta name="twitter:description" content="{esc(BLOG_DESC)}" />
  <meta name="twitter:image" content="{BLOG_BASE_URL}/assets/frieren/frieren-01.jpg" />
  {json_ld_tag(schema)}
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="{GOOGLE_FONTS_HREF}" rel="stylesheet" />
  <link rel="stylesheet" href="./assets/styles.css?v={CSS_VER}" />
</head>
<body id="top">
  <div class="frieren-bg-stage" aria-hidden="true">
    <div class="frieren-bg-layer active" id="bgLayerA"></div>
    <div class="frieren-bg-layer" id="bgLayerB"></div>
  </div>
  <div class="page-shell">

{render_header(total_posts, prefix="./", is_article=False)}

    <!-- 1. HERO: 葬送的芙莉莲全景壁纸 + 社论主视觉 -->
    <section class="va-hero" id="hero">
      <div class="wrap" style="width:100%;">
        <div class="hero-top">
          <div class="hero-kicker">
            {LEAF_ICON_SVG}
            <span>Aureole Journal · 葬送のフリーレン</span>
          </div>
          <h1 class="hero-h1">Quiet notes crafted<br />along a long journey.</h1>
        </div>

        <div class="hero-bottom">
          <div class="hero-cta-panel">
            <p class="hero-signature">Made By {AUTHOR_NAME}</p>
            <div class="hero-actions">
              <a class="cta-pill ivory-solid" href="#journal">
                <span>浏览全部文章</span>
                <span class="cta-circle" aria-hidden="true">
                  <span class="cta-arrow first">↓</span>
                  <span class="cta-arrow second">↓</span>
                </span>
              </a>
              <button class="wp-switch-btn" id="wpSwitchBtn" type="button" title="切换背景壁纸">
                <span id="wpLabel">壁纸 01/30</span>
                <span>↻</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- 过渡动画 1：Hero -> 专题 -->
      <div class="sec-trans over-hero" aria-hidden="true">
        <svg viewBox="0 0 1440 84" preserveAspectRatio="none">
          <defs>
            <linearGradient id="goldSilkGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="rgba(250,248,246,0)" />
              <stop offset="50%" stop-color="rgba(198,164,109,0.95)" />
              <stop offset="100%" stop-color="rgba(250,248,246,0)" />
            </linearGradient>
          </defs>
          <path class="arch-mist-breath" d="M0,66 C360,18 1080,18 1440,66 L1440,84 L0,84 Z" fill="rgba(236, 231, 227, 0.36)" />
          <path d="M0,74 C380,26 1060,26 1440,74 L1440,84 L0,84 Z" fill="rgba(236, 231, 227, 0.82)" />
          <path class="arch-filament" d="M0,74 C380,26 1060,26 1440,74" />
        </svg>
      </div>
    </section>

    <!-- 2. 专题概览：四栏 Split-Header 摄影卡片 -->
    <section class="parchment-band" id="topics">
      <div class="wrap">
        <div class="leaf-rule">
          {LEAF_ICON_SVG}
          <span>Curated Topics · 专题导览</span>
        </div>
        <h2 class="section-h2">Focused Reading for<br /><em>Every Technical Inquiry</em></h2>
        <p class="section-sub">点击下方任意专题卡片，即可直达对应分类的全部文章清单。</p>

        <div class="fa-grid">
{topic_cards_html}
        </div>
      </div>
    </section>

    <!-- 过渡动画 2：专题 -> 午夜精选 -->
    <div class="sec-trans" aria-hidden="true">
      <div class="flow-track tide-reverse">
        <svg viewBox="0 0 2880 76" preserveAspectRatio="none">
          <path d="M0,38 C360,70 360,70 720,38 C1080,6 1080,6 1440,38 C1800,70 1800,70 2160,38 C2520,6 2520,6 2880,38 L2880,0 L0,0 Z" fill="rgba(236, 231, 227, 0.45)" />
        </svg>
      </div>
      <div class="flow-track tide-fast">
        <svg viewBox="0 0 2880 76" preserveAspectRatio="none">
          <path d="M0,38 C360,8 360,8 720,38 C1080,68 1080,68 1440,38 C1800,8 1800,8 2160,38 C2520,68 2520,68 2880,38 L2880,0 L0,0 Z" fill="rgba(236, 231, 227, 0.82)" />
          <path d="M0,38 C360,8 360,8 720,38 C1080,68 1080,68 1440,38 C1800,8 1800,8 2160,38 C2520,68 2520,68 2880,38 L2880,76 L0,76 Z" fill="rgba(24, 29, 59, 0.90)" />
          <path d="M0,38 C360,8 360,8 720,38 C1080,68 1080,68 1440,38 C1800,8 1800,8 2160,38 C2520,68 2520,68 2880,38" fill="none" stroke="rgba(250, 248, 246, 0.45)" stroke-width="1.4" />
        </svg>
      </div>
    </div>

    <!-- 3. 午夜靛蓝横向轮播带 (#181D3B) -->
    <section class="navy-band" id="insights">
      <div class="wrap">
        <div class="leaf-rule on-dark">
          {LEAF_ICON_SVG}
          <span>Recent Insights · 近期精选导读</span>
        </div>

        <div class="navy-split">
          <div>
            <h2 class="navy-heading">
              Notes from
              <em>the Horizon</em>
            </h2>
            <p class="navy-desc">
              精选近期原创发布的 {len(insight_posts)} 篇深度笔记，覆盖零依赖工程实践、AI 安全漏洞复盘、Agent 护栏与推理显存数学账。
            </p>
            <div style="margin-top:24px;">
              <a class="cta-pill ivory-solid" href="#journal">
                <span>进入完整文章库</span>
                <span class="cta-circle" aria-hidden="true">
                  <span class="cta-arrow first">→</span>
                  <span class="cta-arrow second">→</span>
                </span>
              </a>
            </div>
          </div>

          <div style="min-width:0;">
            <div class="insights-rail" id="insightsRail">
{insight_cards_html}
            </div>
            <div class="carousel-controls">
              <div class="carousel-progress">
                <div class="carousel-progress-bar" id="railBar"></div>
              </div>
              <div class="square-btns">
                <button class="sq-btn" id="railPrev" type="button" aria-label="向左滚动">←</button>
                <button class="sq-btn" id="railNext" type="button" aria-label="向右滚动">→</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 过渡动画 3：午夜精选 -> 文章归档 -->
    <div class="sec-trans" aria-hidden="true">
      <svg class="harmonic-breath" viewBox="0 0 1440 76" preserveAspectRatio="none">
        <path d="M0,42 C240,10 480,72 720,38 C960,4 1200,66 1440,34 L1440,0 L0,0 Z" fill="rgba(24, 29, 59, 0.90)" />
        <path d="M0,42 C240,10 480,72 720,38 C960,4 1200,66 1440,34 L1440,76 L0,76 Z" fill="rgba(236, 231, 227, 0.82)" />
        <path d="M0,42 C240,10 480,72 720,38 C960,4 1200,66 1440,34" fill="none" stroke="rgba(75, 62, 54, 0.24)" stroke-width="1.2" />
        <path class="harmonic-beam-a" d="M0,42 C240,10 480,72 720,38 C960,4 1200,66 1440,34" />
        <path class="harmonic-beam-b" d="M0,42 C240,10 480,72 720,38 C960,4 1200,66 1440,34" />
      </svg>
    </div>

    <!-- 4. 精选横幅 + 完整文章目录 (#journal) -->
    <section class="parchment-band" id="journal">
      <div class="wrap">
        <div class="leaf-rule">
          {LEAF_ICON_SVG}
          <span>The Journal · 全部文章归档</span>
        </div>

        <a class="featured-banner" href="./archives/{esc(featured['slug'])}/">
          <div class="featured-banner-bg" style="background-image:url('./assets/frieren/frieren-03.jpg');"></div>
          <div class="featured-top">
            <span class="featured-tag">最新置顶 · {esc(featured['category'])}</span>
          </div>
          <div class="featured-body">
            <h2 class="featured-title">{esc(featured['title'])}</h2>
            <p class="featured-excerpt">{esc(featured['excerpt'])}</p>
          </div>
          <div class="featured-foot">
            <span class="cta-pill ivory-solid">
              <span>阅读这篇长文</span>
              <span class="cta-circle" aria-hidden="true">
                <span class="cta-arrow first">↗</span>
                <span class="cta-arrow second">↗</span>
              </span>
            </span>
            <div class="featured-meta">{esc(featured['date'])} · {featured['readMins']} min read · 约 {featured['chars']} 字</div>
          </div>
        </a>

        <div class="filter-toolbar">
          <div class="cat-radio-row" id="catChips">
{cat_chips_html}
          </div>
          <input class="search-box" id="journalSearch" type="text" placeholder="搜索文章标题或摘要..." autocomplete="off" />
        </div>

        <div class="journal-list" id="journalList">
{journal_rows_html}
        </div>
      </div>
    </section>

    <!-- 过渡动画 4：文章归档 -> 黄昏页脚 -->
    <div class="sec-trans" aria-hidden="true">
      <div class="flow-track scallop-drift">
        <svg viewBox="0 0 2880 76" preserveAspectRatio="none">
          <path d="M0,34 Q360,64 720,34 T1440,34 T2160,34 T2880,34 L2880,0 L0,0 Z" fill="rgba(236, 231, 227, 0.82)" />
          <path d="M0,34 Q360,64 720,34 T1440,34 T2160,34 T2880,34 L2880,76 L0,76 Z" fill="rgba(26, 21, 16, 0.68)" />
          <path d="M0,34 Q360,64 720,34 T1440,34 T2160,34 T2880,34" fill="none" stroke="rgba(198, 164, 109, 0.56)" stroke-width="1.5" />
        </svg>
      </div>
    </div>

{render_footer(total_posts, prefix="./", is_article=False)}

  </div>

  <script src="./assets/posts.js?v={POSTS_VER}"></script>
  <script src="./assets/app.js?v={APP_VER}"></script>
</body>
</html>
"""


def render_posts_js(posts):
    payload = [
        {
            "slug": p["slug"],
            "title": p["title"],
            "date": p["date"],
            "category": p["category"],
            "tags": p["tags"],
            "excerpt": p["excerpt"],
            "readMins": p["readMins"],
            "chars": p["chars"],
            "wallpaper": p["wallpaper"],
        }
        for p in posts
    ]
    return (
        f"/* {len(posts)} 篇原创技术文章元数据；正文由 tools/build_blog.py 生成于 archives/<slug>/ */\n"
        f"window.POSTS = {json.dumps(payload, ensure_ascii=False, indent=1)};\n"
    )


def render_rss_xml(posts):
    newest_dt = datetime.strptime(posts[0]["date"], "%Y-%m-%d").replace(hour=8, tzinfo=TZ)
    items = []
    for p in posts:
        pub_dt = datetime.strptime(p["date"], "%Y-%m-%d").replace(hour=8, tzinfo=TZ)
        link = f"{BLOG_BASE_URL}/archives/{p['slug']}/"
        items.append(
            "    <item>\n"
            f"      <title>{xml_escape(p['title'])}</title>\n"
            f"      <link>{xml_escape(link)}</link>\n"
            f"      <guid isPermaLink=\"false\">blog-{xml_escape(p['slug'])}</guid>\n"
            f"      <pubDate>{rfc822(pub_dt)}</pubDate>\n"
            f"      <description>{xml_escape(p['excerpt'])}</description>\n"
            "    </item>"
        )
    return (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n'
        "  <channel>\n"
        f"    <title>{xml_escape(BLOG_TITLE)}</title>\n"
        f"    <link>{BLOG_BASE_URL}/</link>\n"
        f'    <atom:link href="{BLOG_BASE_URL}/rss.xml" rel="self" type="application/rss+xml" />\n'
        f"    <description>{xml_escape(BLOG_DESC)}</description>\n"
        "    <language>zh-CN</language>\n"
        f"    <managingEditor>{AUTHOR_EMAIL} ({AUTHOR_NAME})</managingEditor>\n"
        f"    <lastBuildDate>{rfc822(newest_dt)}</lastBuildDate>\n"
        + "\n".join(items)
        + "\n  </channel>\n</rss>\n"
    )


def main():
    if not os.path.isdir(CONTENT_DIR):
        raise SystemExit(f"错误：未找到文章源目录 {CONTENT_DIR}")

    md_files = sorted(
        os.path.join(CONTENT_DIR, name)
        for name in os.listdir(CONTENT_DIR)
        if name.endswith(".md") and os.path.isfile(os.path.join(CONTENT_DIR, name))
    )
    if not md_files:
        raise SystemExit(f"错误：{CONTENT_DIR} 中没有 .md 文章，拒绝清空现有站点")

    posts = [parse_frontmatter(open(fp, encoding="utf-8").read(), fp) for fp in md_files]
    slugs = [p["slug"] for p in posts]
    if len(slugs) != len(set(slugs)):
        raise SystemExit("错误：检测到重复的文章 slug，请检查 content/*.md")

    posts.sort(key=lambda p: (p["date"], p["slug"]), reverse=True)
    active_slugs = set(slugs)

    os.makedirs(ARCHIVES_DIR, exist_ok=True)
    for post in posts:
        out_html = os.path.join(ARCHIVES_DIR, post["slug"], "index.html")
        atomic_write_text(out_html, render_article_html(post, posts))

    # 清理不再存在于 content/*.md 的旧归档目录
    removed = 0
    for entry in os.listdir(ARCHIVES_DIR):
        full = os.path.join(ARCHIVES_DIR, entry)
        if os.path.isdir(full) and entry not in active_slugs:
            shutil.rmtree(full)
            removed += 1

    atomic_write_text(POSTS_JS_PATH, render_posts_js(posts))
    atomic_write_text(INDEX_HTML_PATH, render_index_html(posts))
    atomic_write_text(RSS_XML_PATH, render_rss_xml(posts))

    print(
        f"构建完成：共 {len(posts)} 篇文章，清理旧目录 {removed} 个；"
        f"已更新 archives/、assets/posts.js、index.html 与 rss.xml。"
    )


if __name__ == "__main__":
    main()
