/* ============================================================
   导航站 · 旅の栞（860608.xyz · liubojacob）
   页面结构：Hero(5 壁纸层) → Waypoints → Grimoire(磨砂章节+筛选) → Gallery(翻页设壁纸) → 页脚
   顶栏：极简透明悬浮，随浅/深板块自动反色；swap-link 纵向双层文字滑动
   内容由 data.js 的 NAV_CONFIG 驱动
   ============================================================ */
"use strict";

const cfg = window.NAV_CONFIG;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeHref = (u, allowRelative = true) => {
  const s = String(u ?? "").trim();
  if (!s || /[\s"'<>]/.test(s)) return "#";
  if (allowRelative && /^(?:\.\/|\.\.\/|\/|#)/.test(s) && !/^\/\//.test(s)) return s;
  try {
    const parsed = new URL(s);
    return (parsed.protocol === "https:" || parsed.protocol === "http:") ? parsed.href : "#";
  } catch {
    return "#";
  }
};
const safeImgUrl = (u) => {
  const s = String(u ?? "").trim();
  if (!s || /[\s'"()\\]/.test(s)) return "";
  if (/^(?:\.\/|\.\.\/|\/)/.test(s) && !/^\/\//.test(s)) return s;
  try {
    const parsed = new URL(s);
    return parsed.protocol === "https:" ? parsed.href : "";
  } catch {
    return "";
  }
};

// ---------------- 五张原创壁纸（SVG，键与 data.js gallery.id 对应） ----------------
const WALLPAPERS = {
  "meadow-dawn": `<svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="wd-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#8FB4D9"/><stop offset="0.55" stop-color="#C9DCE8"/>
      <stop offset="0.8" stop-color="#E9E3D2"/><stop offset="1" stop-color="#DCE4C9"/></linearGradient></defs>
    <rect width="1440" height="900" fill="url(#wd-sky)"/>
    <g fill="#FFFFFF" opacity="0.55"><ellipse cx="340" cy="180" rx="170" ry="30"/><ellipse cx="1080" cy="130" rx="200" ry="34"/><ellipse cx="760" cy="250" rx="130" ry="22"/></g>
    <path d="M0,620 L280,560 L560,610 L880,545 L1180,600 L1440,560 L1440,900 L0,900 Z" fill="#9DB98A" opacity="0.75"/>
    <path d="M0,700 L360,650 L720,700 L1080,645 L1440,695 L1440,900 L0,900 Z" fill="#7FA372"/>
    <path d="M0,790 L480,750 L960,795 L1440,745 L1440,900 L0,900 Z" fill="#648A5C"/>
    <g stroke="#5D7F8F" stroke-width="2.4" fill="none" opacity="0.9">
      <path d="M200,900 L200,810 M200,810 q-26,-14 -30,-44 M200,810 q26,-16 28,-46"/>
      <path d="M480,900 L480,830 M480,830 q-22,-12 -26,-38 M480,830 q22,-14 24,-40"/>
      <path d="M1120,900 L1120,815 M1120,815 q-26,-14 -30,-44 M1120,815 q26,-16 28,-46"/></g>
    <g fill="#7FA8D9"><circle cx="170" cy="762" r="7"/><circle cx="200" cy="752" r="8"/><circle cx="230" cy="764" r="6.5"/>
      <circle cx="452" cy="788" r="6"/><circle cx="480" cy="778" r="7"/><circle cx="508" cy="790" r="5.5"/>
      <circle cx="1092" cy="768" r="7"/><circle cx="1120" cy="758" r="8"/><circle cx="1148" cy="770" r="6"/></g>
    <g fill="#F3F2ED" opacity="0.9"><circle cx="200" cy="752" r="2.6"/><circle cx="480" cy="778" r="2.4"/><circle cx="1120" cy="758" r="2.6"/></g>
    <g fill="#FFF" opacity="0.8"><circle cx="620" cy="120" r="1.6"/><circle cx="900" cy="90" r="1.3"/><circle cx="1260" cy="200" r="1.5"/></g>
  </svg>`,

  "meadow-dusk": `<svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="wk-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#3E4A78"/><stop offset="0.45" stop-color="#7A6A96"/>
      <stop offset="0.72" stop-color="#C08A8E"/><stop offset="1" stop-color="#E8B27C"/></linearGradient>
      <radialGradient id="wk-glow" cx="0.5" cy="0.9" r="0.5">
      <stop offset="0" stop-color="#FFD9A0" stop-opacity="0.6"/><stop offset="1" stop-color="#FFD9A0" stop-opacity="0"/></radialGradient></defs>
    <rect width="1440" height="900" fill="url(#wk-sky)"/>
    <rect width="1440" height="900" fill="url(#wk-glow)"/>
    <g fill="#FFF" opacity="0.8"><circle cx="200" cy="120" r="1.6"/><circle cx="460" cy="70" r="1.2"/><circle cx="780" cy="140" r="1.7"/>
      <circle cx="1060" cy="90" r="1.3"/><circle cx="1300" cy="160" r="1.5"/><circle cx="640" cy="60" r="1.4"/></g>
    <path d="M0,640 L260,570 L540,630 L840,555 L1140,620 L1440,570 L1440,900 L0,900 Z" fill="#5C5478" opacity="0.85"/>
    <path d="M0,730 L340,670 L700,725 L1060,665 L1440,720 L1440,900 L0,900 Z" fill="#48415F"/>
    <path d="M0,820 L460,780 L920,822 L1440,775 L1440,900 L0,900 Z" fill="#37324B"/>
    <g fill="#8FA8D9" opacity="0.9"><circle cx="240" cy="800" r="6.5"/><circle cx="268" cy="790" r="7.5"/><circle cx="296" cy="802" r="6"/>
      <circle cx="1130" cy="795" r="6.5"/><circle cx="1158" cy="785" r="7.5"/><circle cx="1186" cy="797" r="6"/></g>
    <g fill="#FFE9A8"><circle cx="520" cy="740" r="2" opacity="0.8"/><circle cx="880" cy="700" r="1.8" opacity="0.7"/><circle cx="1000" cy="770" r="2.2" opacity="0.85"/></g>
  </svg>`,

  "dawn-hills": `<svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="dh-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#87A5C4"/><stop offset="0.5" stop-color="#E5B9A5"/>
      <stop offset="0.78" stop-color="#F2D3A3"/><stop offset="1" stop-color="#F7E7C6"/></linearGradient>
      <radialGradient id="dh-sun" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#FFF3D6"/><stop offset="0.5" stop-color="#FFD98E" stop-opacity="0.85"/>
      <stop offset="1" stop-color="#FFD98E" stop-opacity="0"/></radialGradient></defs>
    <rect width="1440" height="900" fill="url(#dh-sky)"/>
    <circle cx="720" cy="600" r="290" fill="url(#dh-sun)"/>
    <circle cx="720" cy="600" r="80" fill="#FFEDC4"/>
    <g fill="#FFFFFF" opacity="0.5"><ellipse cx="300" cy="200" rx="150" ry="26"/><ellipse cx="1140" cy="160" rx="180" ry="30"/></g>
    <path d="M0,660 L300,585 L620,655 L920,580 L1220,650 L1440,600 L1440,900 L0,900 Z" fill="#9A7FA0" opacity="0.6"/>
    <path d="M0,750 L360,690 L720,745 L1080,685 L1440,740 L1440,900 L0,900 Z" fill="#77618C" opacity="0.8"/>
    <path d="M0,840 L480,800 L960,842 L1440,795 L1440,900 L0,900 Z" fill="#5C4A72"/>
    <g fill="#7FA8D9" opacity="0.95"><circle cx="240" cy="822" r="6.5"/><circle cx="268" cy="812" r="7.5"/><circle cx="296" cy="824" r="6"/>
      <circle cx="1150" cy="818" r="6.5"/><circle cx="1178" cy="808" r="7.5"/><circle cx="1206" cy="820" r="6"/></g>
  </svg>`,

  "forest-stream": `<svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="fs-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#A8C8B8"/><stop offset="0.5" stop-color="#7FAE96"/><stop offset="1" stop-color="#5E8F78"/></linearGradient>
      <linearGradient id="fs-water" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#BBD8E8"/><stop offset="1" stop-color="#7FA8C9"/></linearGradient></defs>
    <rect width="1440" height="900" fill="url(#fs-sky)"/>
    <g fill="#4E7D66" opacity="0.55">
      <path d="M120,900 L120,560 L60,560 L180,380 L300,560 L240,560 L240,900 Z"/>
      <path d="M1240,900 L1240,540 L1170,540 L1300,350 L1430,540 L1360,540 L1360,900 Z"/></g>
    <g fill="#3D6B55" opacity="0.8">
      <path d="M300,900 L300,520 L230,520 L360,320 L490,520 L420,520 L420,900 Z"/>
      <path d="M1000,900 L1000,560 L940,560 L1050,400 L1160,560 L1100,560 L1100,900 Z"/></g>
    <g fill="#2E5744">
      <path d="M640,900 L640,480 L560,480 L700,260 L840,480 L760,480 L760,900 Z"/>
      <path d="M-40,900 L-40,600 L-100,600 L20,420 L140,600 L80,600 L80,900 Z"/>
      <path d="M1360,900 L1360,620 L1300,620 L1420,440 L1540,620 L1480,620 L1480,900 Z"/></g>
    <path d="M600,900 Q660,760 720,700 Q790,640 900,620 L1020,620 Q880,680 820,760 Q770,830 760,900 Z" fill="url(#fs-water)" opacity="0.9"/>
    <g stroke="#EAF4FA" stroke-width="1.6" opacity="0.55" fill="none">
      <path d="M680,850 Q730,780 800,730"/><path d="M720,880 Q780,800 860,750"/></g>
    <g fill="#FFE9A8"><circle cx="500" cy="700" r="2.2" opacity="0.85"/><circle cx="920" cy="660" r="1.8" opacity="0.7"/><circle cx="360" cy="760" r="1.6" opacity="0.65"/></g>
    <path d="M0,870 L1440,845 L1440,900 L0,900 Z" fill="#254A39"/>
  </svg>`,

  "blue-moon": `<svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="bm-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#101C36"/><stop offset="0.6" stop-color="#1D2F52"/><stop offset="1" stop-color="#2E4670"/></linearGradient>
      <radialGradient id="bm-moon" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#CFE0F5" stop-opacity="0.95"/><stop offset="0.42" stop-color="#9FBCE8" stop-opacity="0.30"/>
      <stop offset="1" stop-color="#9FBCE8" stop-opacity="0"/></radialGradient></defs>
    <rect width="1440" height="900" fill="url(#bm-sky)"/>
    <circle cx="1060" cy="230" r="250" fill="url(#bm-moon)"/>
    <circle cx="1060" cy="230" r="74" fill="#DCE9FA"/>
    <circle cx="1038" cy="210" r="12" fill="#BFD3EC" opacity="0.8"/>
    <circle cx="1084" cy="256" r="8" fill="#BFD3EC" opacity="0.7"/>
    <g fill="#FFF"><circle cx="150" cy="130" r="1.7" opacity="0.9"/><circle cx="380" cy="80" r="1.2" opacity="0.7"/>
      <circle cx="620" cy="170" r="1.5" opacity="0.85"/><circle cx="850" cy="70" r="1.3" opacity="0.75"/>
      <circle cx="1330" cy="110" r="1.6" opacity="0.9"/><circle cx="250" cy="300" r="1.1" opacity="0.6"/>
      <circle cx="520" cy="330" r="1.4" opacity="0.7"/><circle cx="760" cy="270" r="1.2" opacity="0.65"/>
      <circle cx="1250" cy="360" r="1.3" opacity="0.7"/></g>
    <path d="M0,670 L260,590 L520,660 L800,575 L1080,655 L1440,590 L1440,900 L0,900 Z" fill="#182A48"/>
    <path d="M0,770 L340,700 L680,765 L1020,695 L1440,755 L1440,900 L0,900 Z" fill="#12203A"/>
    <path d="M0,900 L0,850 Q360,822 720,850 Q1080,878 1440,842 L1440,900 Z" fill="#0C1729"/>
    <g fill="#7FA8D9" opacity="0.9"><circle cx="220" cy="838" r="6"/><circle cx="246" cy="830" r="7"/><circle cx="272" cy="840" r="5.5"/>
      <circle cx="1160" cy="834" r="6"/><circle cx="1186" cy="826" r="7"/><circle cx="1212" cy="836" r="5.5"/></g>
    <g stroke="#DCE8F5" stroke-width="1.3" opacity="0.3" fill="none"><path d="M0,866 Q360,846 720,864 T1440,856"/></g>
  </svg>`,
};

const GALLERY_ORDER = (cfg.gallery || []).map((g) => g.id);
// id → 画廊配置项（含可选 img 字段）
const GALLERY_ITEM = {};
(cfg.gallery || []).forEach((g) => { GALLERY_ITEM[g.id] = g; });

// ---------------- Hero 壁纸层 ----------------
let wallpaper = GALLERY_ORDER[0] || "";

function renderHeroLayers() {
  $("heroBgLayers").innerHTML = (cfg.gallery || []).map((g) => {
    const on = g.id === wallpaper ? "on" : "";
    const safeBg = safeImgUrl(g.img);
    const bg = safeBg ? ` style="background:url('${esc(safeBg)}') center/cover no-repeat"` : "";
    const art = safeBg ? "" : (WALLPAPERS[g.id] || "");
    return `<div class="hero-bg-layer ${on}" data-wall="${esc(g.id)}"${bg}>${art}</div>`;
  }).join("");
  renderHeroPins();
}

function renderHeroPins() {
  const wrap = $("heroPins");
  // 仅当 data.js 配置了自托管服务时，渲染前 3 个热点 Pin
  const flat = (cfg.services || []).flatMap((g) => g.items.map((it) => ({ ...it, group: g.group })));
  if (!flat.length) { wrap.innerHTML = ""; return; }
  const coords = [
    { left: "14%", top: "64%" },
    { left: "87%", top: "48%" },
    { left: "83%", top: "68%" },
  ];
  wrap.innerHTML = flat.slice(0, 3).map((s, i) => `
    <a class="hotspot-pin" href="${esc(safeHref(s.href))}" target="_blank" rel="noopener noreferrer" style="left:${coords[i].left};top:${coords[i].top};">
      <span class="pin-dot"></span>
      <span class="pin-tag">${esc(s.group)} · ${esc(s.name)}</span>
    </a>`).join("");
}

function setWallpaper(id, persist = true) {
  if (!GALLERY_ORDER.includes(id)) return;
  wallpaper = id;
  document.querySelectorAll(".hero-bg-layer").forEach((el) =>
    el.classList.toggle("on", el.dataset.wall === id));
  document.querySelectorAll(".scene-switch-btn").forEach((b) =>
    b.classList.toggle("active", b.dataset.scene === id));
  updateHairline();
  if (persist) {
    try { localStorage.setItem("nav-wallpaper", id); } catch (e) { /* ignore */ }
  }
  // 切换壁纸后重绘画廊，刷新 ACTIVE HERO ✓ 状态
  renderGallery();
}

function updateHairline() {
  const active = document.querySelector(".scene-switch-btn.active");
  const hair = $("sceneHairline");
  if (active && hair && active.offsetParent) {
    hair.style.left = active.offsetLeft + "px";
    hair.style.width = active.offsetWidth + "px";
  }
}

// ---------------- 搜索引擎 ----------------
let engineIdx = 0;
function updateEnginePlaceholder() {
  const eng = cfg.searchEngines[engineIdx];
  if (!eng) return;
  const isCompact = window.matchMedia("(max-width: 640px), (pointer: coarse)").matches;
  $("searchInput").placeholder = isCompact ? eng.placeholder : (eng.placeholder + "（按 / 聚焦，Tab 切换）");
}
function renderEngines() {
  $("heroEngines").innerHTML = cfg.searchEngines.map((e, i) => `
    <button type="button" class="hero-engine-btn ${i === engineIdx ? "active" : ""}" data-eng="${i}" role="tab">${esc(e.name)}</button>`).join("");
  updateEnginePlaceholder();
}
// hero 搜索框聚焦时按 Tab 轮换搜索引擎
function engineFromTab() { setEngine(engineIdx + 1); }
function setEngine(idx) {
  engineIdx = ((idx % cfg.searchEngines.length) + cfg.searchEngines.length) % cfg.searchEngines.length;
  document.querySelectorAll(".hero-engine-btn").forEach((b) =>
    b.classList.toggle("active", Number(b.dataset.eng) === engineIdx));
  try { localStorage.setItem("nav-engine", String(engineIdx)); } catch (e) { /* ignore */ }
  updateEnginePlaceholder();
}

// ---------------- 02 Grimoire：章节 + 筛选 ----------------
let activeChapter = "all";
let filterText = "";

function faviconUrl(href) {
  try { return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(new URL(href).hostname)}&sz=64`; }
  catch (e) { return ""; }
}

function renderChapters() {
  const stack = $("chapterStack");
  stack.innerHTML = cfg.bookmarks.map((g) => `
    <div class="chapter-row" data-chapter="${esc(g.id)}">
      <div class="chapter-meta">
        <div class="chapter-index">${esc(g.code)}</div>
        <div class="chapter-name">${esc(g.group)}</div>
        <div class="chapter-cn">${esc(g.cn)}</div>
      </div>
      <div class="editorial-bm-grid">
        ${g.items.map((it, i) => {
          let host = "";
          try { host = new URL(it.href).hostname.replace(/^www\./, ""); } catch (e) { host = ""; }
          return `
          <a class="bm-link" href="${esc(safeHref(it.href, false))}" target="_blank" rel="noopener noreferrer"
             style="--i:${i}" data-search="${esc((it.name + " " + host + " " + (it.abbr || "")).toLowerCase())}">
            <span class="bm-icon" data-fav="${esc(faviconUrl(it.href))}">${esc(it.abbr || "◆")}</span>
            <span class="bm-text">
              <span class="bm-label">${esc(it.name)}</span>
            </span>
          </a>`;
        }).join("")}
      </div>
    </div>`).join("");

  // favicon 懒加载
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const el = en.target;
      io.unobserve(el);
      const url = el.dataset.fav;
      if (!url) return;
      const img = new Image();
      img.onload = () => { el.textContent = ""; el.appendChild(img); };
      img.src = url;
    });
  }, { rootMargin: "200px" });
  document.querySelectorAll(".bm-icon[data-fav]").forEach((el) => io.observe(el));

  // 章节级联荡出：进入视口时加 .in-view
  const cascadeIO = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (en.isIntersecting) {
        en.target.classList.add("in-view");
        cascadeIO.unobserve(en.target);
      }
    });
  }, { threshold: 0.15 });
  document.querySelectorAll(".chapter-row").forEach((el) => cascadeIO.observe(el));

  observeReveals();
}

function renderCatPills() {
  const wrap = $("catPills");
  const total = cfg.bookmarks.reduce((s, g) => s + g.items.length, 0);
  wrap.innerHTML =
    `<button type="button" class="cat-pill ${activeChapter === "all" ? "active" : ""}" data-chap="all">全部 <b>${total}</b></button>` +
    cfg.bookmarks.map((g) =>
      `<button type="button" class="cat-pill ${activeChapter === g.id ? "active" : ""}" data-chap="${esc(g.id)}">${esc(g.cn)} <b>${g.items.length}</b></button>`
    ).join("");
}

function applyChapterFilter() {
  const kw = filterText.trim().toLowerCase();
  document.querySelectorAll(".chapter-row").forEach((ch) => {
    const chapOk = activeChapter === "all" || ch.dataset.chapter === activeChapter;
    let visibleInChap = 0;
    ch.querySelectorAll(".bm-link").forEach((link) => {
      const ok = !kw || (link.dataset.search || "").includes(kw);
      link.hidden = !ok;
      if (ok) visibleInChap++;
    });
    ch.hidden = !chapOk || visibleInChap === 0;
    if (chapOk && visibleInChap > 0) ch.classList.add("in-view");
  });
}

// ---------------- 01 Waypoints：路标列表 ----------------
function renderWaypointList() {
  $("waypointList").innerHTML = cfg.bookmarks.map((g) => `
    <a class="waypoint-item" href="#grimoire" data-waypoint-chap="${esc(g.id)}">
      <span class="wp-code">${esc(g.code)}</span>
      ${esc(g.cn)}
      <span class="wp-en">${esc(g.group)}</span>
    </a>`).join("");
}

// ---------------- 03 Gallery：双画框（tall + staggered）翻页换对 ----------------
let galleryStart = 0;
function renderGallery() {
  const wrap = $("dualGallery");
  const idxEl = $("galleryIndex");
  const order = GALLERY_ORDER;
  if (!wrap || !order.length) return;
  const firstId = order[galleryStart % order.length];
  const secondId = order[(galleryStart + 1) % order.length];
  if (idxEl) {
    idxEl.textContent =
      `${String(galleryStart + 1).padStart(2, "0")} — ${String(order.length).padStart(2, "0")}`;
  }
  const card = (g, cls) => {
    const src = SCENE_URLS[g.id] || g.img;
    const thumb = src
      ? `<img src="${esc(src)}" alt="${esc(g.name)}" loading="lazy">`
      : (WALLPAPERS[g.id] || "");
    const active = wallpaper === g.id;
    return `
    <article class="gallery-card ${cls}" data-wall="${esc(g.id)}" role="button" tabindex="0"
             aria-label="${active ? "当前首屏壁纸" : "设为首屏壁纸"}：${esc(g.cn)}">
      <div class="gallery-thumb">${thumb}</div>
      <div class="gallery-meta-row">
        <div>
          <div class="gallery-meta-title">${esc(g.name)}</div>
          <div class="gallery-meta-sub">${esc(g.cn)}</div>
        </div>
        <span class="wipe-btn on-light gallery-set-btn" aria-hidden="true"><span>${active ? "ACTIVE HERO ✓" : "SET AS HERO"}</span></span>
      </div>
    </article>`;
  };
  wrap.innerHTML =
    card(GALLERY_ITEM[firstId], "tall reveal sway-left") +
    card(GALLERY_ITEM[secondId], "staggered reveal sway-right");
  observeReveals(wrap);
}

// 翻页只换展示的一对画框（不直接改首屏壁纸）
function pageGallery(dir) {
  galleryStart = ((galleryStart + dir) % GALLERY_ORDER.length + GALLERY_ORDER.length) % GALLERY_ORDER.length;
  renderGallery();
}

// ---------------- 编辑台时钟 ----------------
function getSiteUrl(key, fallback) {
  const raw = cfg.site && cfg.site[key + "Url"];
  const val = typeof raw === "string" ? raw.trim() : "";
  return val || fallback;
}
function joinSitePath(base, rel) {
  const b = String(base || "./");
  return (b.endsWith("/") ? b : b + "/") + String(rel || "").replace(/^\/+/, "");
}
function syncConfiguredSiteLinks() {
  const defaults = {
    blog: "./860608-blog/",
    radar: "./860608-radar/",
    ai: "./ai-radar/",
    sec: "./sec/",
    test: "./test/",
  };
  document.querySelectorAll("[data-site-link]").forEach((el) => {
    const key = el.dataset.siteLink;
    if (key && defaults[key]) el.href = safeHref(getSiteUrl(key, defaults[key]));
  });
}

const BLOG_URL = getSiteUrl("blog", "./860608-blog/");
const RADAR_URL = getSiteUrl("radar", "./860608-radar/");
const AI_URL = getSiteUrl("ai", "./ai-radar/");
const SEC_URL = getSiteUrl("sec", "./sec/");

const SG_SITES = [
  { key: "portal", name: "旅の栞 · 导航站", url: "./", thumb: "./assets/sitegroup/portal.jpg?v=20261231f", dir: "根目录", entry: "根 URL 总入口", fresh: "static" },
  { key: "ai", name: "智讯雷达 · AI Radar", url: AI_URL, thumb: "./assets/sitegroup/ai.jpg?v=20261231f", dir: "ai-radar/", entry: "顶栏 AI Papers", fresh: joinSitePath(AI_URL, "data/index.json") },
  { key: "radar", name: "开源趋势雷达", url: RADAR_URL, thumb: "./assets/sitegroup/radar.jpg?v=20261231f", dir: "860608-radar/", entry: "顶栏 Radar", fresh: joinSitePath(RADAR_URL, "data/index.json") },
  { key: "blog", name: "Aureole Journal · 博客", url: BLOG_URL, thumb: "./assets/sitegroup/blog.jpg?v=20261231f", dir: "860608-blog/", entry: "顶栏 Blog", fresh: "static" },
  { key: "sec", name: "AI 安全与 CVE 雷达", url: SEC_URL, thumb: "./assets/sitegroup/sec.jpg?v=20261231f", dir: "sec/", entry: "AI Radar 顶栏 AI Sec", fresh: joinSitePath(SEC_URL, "data/manifest.json") },
];
function renderSiteGroup() {
  $("sgGrid").innerHTML = SG_SITES.map((s) => `
    <article class="sg-card reveal${s.off ? " off" : ""}" data-key="${s.key}" tabindex="0" role="link" aria-label="${esc(s.name)}（点击打开）">
      <div class="sg-thumb">
        ${s.thumb ? `<img src="${s.thumb}" alt="${esc(s.name)} 首屏缩略图" loading="lazy">` : `<div class="sg-thumb-off">—</div>`}
        <span class="sg-name"><i data-sg="${s.key}"></i>${esc(s.name)}</span>
      </div>
      <div class="sg-body">
        <div class="sg-row"><span class="k">目录</span><span class="v">${esc(s.dir)}</span></div>
        <div class="sg-row"><span class="k">入口</span><span class="v sg-v-sans">${esc(s.entry)}</span></div>
        <div class="sg-row"><span class="k">数据</span><span class="v" data-sgf="${s.key}">${s.fresh === "static" ? "静态站" : s.fresh === "off" ? "暂停" : "读取中…"}</span></div>
        <div class="sg-acts">
          <button class="wipe-btn on-light" type="button" data-sgo="${s.key}"><span>打开站点 ↗</span></button>
          <button class="wipe-btn on-light" type="button" data-sgc="${s.key}"><span>复制</span></button>
        </div>
      </div>
    </article>`).join("");
  observeReveals($("sgGrid"));
  probeSiteGroup();
}
async function probeAlive(url) {
  let res = await fetch(url, { method: "HEAD", cache: "no-store" });
  if (res.status === 405 || res.status === 501) {
    res = await fetch(url, { cache: "no-store" });
  }
  return res.ok;
}
async function probeSiteGroup() {
  await Promise.all(SG_SITES.map(async (s) => {
    const dot = document.querySelector(`[data-sg="${s.key}"]`);
    const fr = document.querySelector(`[data-sgf="${s.key}"]`);
    if (!dot) return;
    if (s.fresh === "off") { dot.className = "dead"; return; }
    const aliveTask = probeAlive(s.url)
      .then((ok) => { dot.className = ok ? "live" : "dead"; })
      .catch(() => { dot.className = "dead"; });
    const freshTask = (s.fresh === "static" || !fr)
      ? Promise.resolve()
      : fetch(s.fresh, { cache: "no-store" })
          .then(async (r) => {
            if (!r.ok) { fr.textContent = "待首轮构建"; fr.className = "v stale"; return; }
            const j = await r.json();
            const date = j.latest || j.updated_at || "";
            const days = date ? Math.floor((Date.now() - new Date(date.slice(0, 10) + "T00:00:00+08:00").getTime()) / 864e5) : -1;
            fr.textContent = date ? `截至 ${date.slice(0, 10)}${days > 0 ? `（${days} 天前）` : ""}` : "—";
            fr.className = "v " + (days >= 0 && days <= 2 ? "fresh" : "stale");
          })
          .catch(() => { fr.textContent = "待首轮构建"; fr.className = "v stale"; });
    await Promise.all([aliveTask, freshTask]);
  }));
}

// ---------------- 编辑台时钟（原注释保留锚点） ----------------
function tickClock() {
  const now = new Date();
  const p = (n) => String(n).padStart(2, "0");
  const wk = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  $("editorialClock").textContent = `${p(now.getHours())}:${p(now.getMinutes())}`;
  $("editorialDate").textContent = `${now.getFullYear()}.${p(now.getMonth() + 1)}.${p(now.getDate())} · ${wk[now.getDay()]}`;
}

// ---------------- 拱形画框：配置图优先，回退原创苍月草花畑 SVG ----------------
function renderArchImage() {
  const cfgImg = safeImgUrl((cfg.site && cfg.site.archImage) || "");
  if (cfgImg) {
    $("archImage").style.background = `url("${cfgImg}") center / cover no-repeat`;
    return;
  }
  $("archImage").innerHTML = `<svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="arch-sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#5A6E9E"/><stop offset="0.5" stop-color="#8E9CC4"/>
        <stop offset="0.78" stop-color="#C9B8CE"/><stop offset="1" stop-color="#E8D3C2"/>
      </linearGradient>
      <radialGradient id="arch-glow" cx="0.5" cy="0.82" r="0.55">
        <stop offset="0" stop-color="#FFE9C9" stop-opacity="0.55"/><stop offset="1" stop-color="#FFE9C9" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="400" height="500" fill="url(#arch-sky)"/>
    <rect width="400" height="500" fill="url(#arch-glow)"/>
    <g fill="#FFF" opacity="0.85">
      <circle cx="60" cy="70" r="1.5"/><circle cx="150" cy="40" r="1.1"/><circle cx="250" cy="90" r="1.6"/>
      <circle cx="330" cy="55" r="1.2"/><circle cx="200" cy="140" r="1"/><circle cx="90" cy="160" r="1.2"/>
      <circle cx="310" cy="170" r="1.1"/>
    </g>
    <circle cx="318" cy="108" r="34" fill="#F2EAD8" opacity="0.9"/>
    <circle cx="308" cy="100" r="6" fill="#DDD2BC" opacity="0.7"/>
    <path d="M0,330 Q100,300 200,325 Q300,350 400,315 L400,500 L0,500 Z" fill="#5E7A64" opacity="0.8"/>
    <path d="M0,380 Q120,352 240,378 Q330,396 400,368 L400,500 L0,500 Z" fill="#4A6552"/>
    <path d="M0,440 Q140,418 280,440 Q350,450 400,432 L400,500 L0,500 Z" fill="#3B5343"/>
    <g stroke="#3E5A48" stroke-width="1.6" fill="none" opacity="0.9">
      <path d="M70,500 L70,420 M70,420 q-14,-8 -16,-26 M70,420 q14,-9 15,-27"/>
      <path d="M180,500 L180,435 M180,435 q-12,-7 -14,-22 M180,435 q12,-8 13,-23"/>
      <path d="M300,500 L300,425 M300,425 q-14,-8 -16,-26 M300,425 q14,-9 15,-27"/>
    </g>
    <g>
      <g fill="#7FA8D9">
        <circle cx="58" cy="392" r="5.4"/><circle cx="70" cy="384" r="6.4"/><circle cx="82" cy="393" r="5"/>
        <circle cx="168" cy="408" r="4.8"/><circle cx="180" cy="400" r="5.8"/><circle cx="192" cy="409" r="4.4"/>
        <circle cx="288" cy="398" r="5.4"/><circle cx="300" cy="390" r="6.4"/><circle cx="312" cy="399" r="5"/>
        <circle cx="120" cy="440" r="4.6"/><circle cx="240" cy="448" r="4.2"/><circle cx="350" cy="436" r="4.8"/>
      </g>
      <g fill="#F3F2ED" opacity="0.95">
        <circle cx="70" cy="384" r="2"/><circle cx="180" cy="400" r="1.9"/><circle cx="300" cy="390" r="2"/>
        <circle cx="120" cy="440" r="1.6"/><circle cx="240" cy="448" r="1.5"/><circle cx="350" cy="436" r="1.7"/>
      </g>
    </g>
    <g fill="#FFE9A8">
      <circle cx="140" cy="360" r="1.8" opacity="0.8"/><circle cx="260" cy="345" r="1.5" opacity="0.7"/>
      <circle cx="90" cy="340" r="1.4" opacity="0.65"/><circle cx="330" cy="368" r="1.6" opacity="0.75"/>
    </g>
  </svg>`;
}

// ---------------- 落花动画 ----------------
// 16 片苍月草蓝色花瓣（bezier 花瓣形 · 正弦摆动 · DPR 适配），开关状态本地记忆
const petals = { on: false, items: [], rafId: 0, sync: null };
function initPetals() {
  const canvas = $("petalsCanvas");
  const ctx = canvas.getContext("2d");
  let W = 0, H = 0;
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = document.documentElement.clientWidth || window.innerWidth; H = window.innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = "100%"; canvas.style.height = "100%";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize);

  for (let i = 0; i < 16; i++) {
    petals.items.push({
      x: Math.random() * W, y: Math.random() * H,
      s: 4 + Math.random() * 4.5,
      vx: 0.15 + Math.random() * 0.4,
      vy: 0.32 + Math.random() * 0.48,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.02,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.25 + Math.random() * 0.35,
    });
  }

  function frame() {
    petals.rafId = 0;
    if (!petals.on) {
      ctx.clearRect(0, 0, W, H);
      return;
    }
    if (document.hidden) return;
    ctx.clearRect(0, 0, W, H);
    for (const p of petals.items) {
      p.phase += 0.015;
      p.x += p.vx + Math.sin(p.phase) * 0.32;
      p.y += p.vy;
      p.rot += p.vrot;
      if (p.y > H + 16) { p.y = -16; p.x = Math.random() * W; }
      if (p.x > W + 16) p.x = -16;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = `rgba(155, 204, 248, ${p.alpha})`;
      ctx.beginPath();
      ctx.moveTo(0, -p.s);
      ctx.bezierCurveTo(p.s * 0.78, -p.s * 0.35, p.s * 0.7, p.s * 0.6, 0, p.s);
      ctx.bezierCurveTo(-p.s * 0.7, p.s * 0.6, -p.s * 0.78, -p.s * 0.35, 0, -p.s);
      ctx.fill();
      ctx.restore();
    }
    if (petals.on && !document.hidden) {
      petals.rafId = requestAnimationFrame(frame);
    }
  }

  function sync() {
    if (petals.on && !document.hidden) {
      if (!petals.rafId) petals.rafId = requestAnimationFrame(frame);
    } else {
      if (petals.rafId) {
        cancelAnimationFrame(petals.rafId);
        petals.rafId = 0;
      }
      if (!petals.on) ctx.clearRect(0, 0, W, H);
    }
  }

  petals.sync = sync;
  document.addEventListener("visibilitychange", sync);
  sync();
}

// ---------------- reveal 观察器（in-view + animationend 后 sway-settled 落定） ----------------
let revealIO = null;
function observeReveals(scope = document) {
  if (!revealIO) {
    revealIO = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        const el = en.target;
        el.classList.add("in-view");
        el.addEventListener("animationend", () => el.classList.add("sway-settled"), { once: true });
        revealIO.unobserve(el);
      });
    }, { threshold: 0.06, rootMargin: "0px 0px -30px 0px" });
  }
  scope.querySelectorAll(".reveal:not(.in-view)").forEach((el) => {
    const rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight * 0.96 && rect.bottom > 0) {
      // 已在视口内：立即荡出（快速路径）
      requestAnimationFrame(() => {
        el.classList.add("in-view");
        el.addEventListener("animationend", () => el.classList.add("sway-settled"), { once: true });
      });
    } else {
      revealIO.observe(el);
    }
  });
}

// ---------------- 顶栏反色 ----------------
function updateHeaderInk() {
  const probeY = 60; // 顶栏视觉中心
  const themed = [...document.querySelectorAll("[data-header-theme]")];
  if (!themed.length) return;
  let current = themed[0];
  for (const el of themed) {
    const r = el.getBoundingClientRect();
    if (r.top <= probeY) current = el;
    else break;
  }
  const darkInk = current && current.dataset.headerTheme === "dark";
  $("siteHeader").classList.toggle("is-dark-ink", !!darkInk);
  const rail = $("scrollRail");
  if (rail) rail.classList.toggle("is-dark-ink", !!darkInk);
}

// ---------------- 图片插槽机制 ----------------
// assets/scenes/ 下放有与壁纸 ID 同名的图片（.jpg/.png/.webp）时自动启用真实图片，
// 未放置时回退到内置原创 SVG 场景。用法见 assets/scenes/README.md
const IMG_EXTS = [".jpg", ".png", ".webp"];
// 探测到的自定义场景图地址（翻页后的画框也能复用）
const SCENE_URLS = {};

function probeSceneImage(id) {
  const tryExt = (i) => new Promise((resolve) => {
    if (i >= IMG_EXTS.length) return resolve(null);
    const url = `./assets/scenes/${id}${IMG_EXTS[i]}`;
    const img = new Image();
    img.onload = () => resolve(url);
    img.onerror = () => resolve(tryExt(i + 1));
    img.src = url;
  });
  return tryExt(0);
}

function applySceneImage(id, url) {
  const cleanUrl = safeImgUrl(url);
  if (!cleanUrl) return;
  SCENE_URLS[id] = cleanUrl;
  const layer = document.querySelector(`.hero-bg-layer[data-wall="${id}"]`);
  if (layer) {
    layer.innerHTML = "";
    layer.style.background = `url("${cleanUrl}") center / cover no-repeat`;
  }
  const card = document.querySelector(`.gallery-card[data-wall="${id}"]`);
  if (card) {
    const thumb = card.querySelector(".gallery-thumb");
    if (thumb) {
      const img = thumb.querySelector("img");
      if (img) img.src = cleanUrl;
      else { thumb.innerHTML = ""; thumb.style.background = `url("${cleanUrl}") center / cover no-repeat`; }
    }
  }
}

async function applyCustomImages() {
  if (!(cfg.site && cfg.site.enableSceneOverrides)) return;
  const tasks = GALLERY_ORDER.map(async (id) => {
    const url = await probeSceneImage(id);
    if (url) applySceneImage(id, url);
  });
  // Grimoire 磨砂玻璃背景
  tasks.push((async () => {
    const gb = await probeSceneImage("grimoire-bg");
    if (gb) {
      const safeGb = safeImgUrl(gb);
      if (safeGb) {
        const el = $("grimoireBgPhoto");
        el.innerHTML = "";
        el.style.background = `url("${safeGb}") center / cover no-repeat`;
      }
    }
  })());
  // 拱形画框
  tasks.push((async () => {
    const arch = await probeSceneImage("arch");
    if (arch) {
      const safeArch = safeImgUrl(arch);
      if (safeArch) {
        const el = $("archImage");
        el.innerHTML = "";
        el.style.background = `url("${safeArch}") center / cover no-repeat`;
      }
    }
  })());
  await Promise.all(tasks);
}

// ---------------- 事件与启动 ----------------
function bindEvents() {
  // 搜索引擎
  $("heroEngines").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-eng]");
    if (btn) setEngine(Number(btn.dataset.eng));
  });

  // 搜索提交
  $("searchForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const q = $("searchInput").value.trim();
    if (!q) { $("searchInput").focus(); return; }
    const eng = cfg.searchEngines[engineIdx];
    const targetUrl = safeHref(eng.url + encodeURIComponent(q), false);
    if (targetUrl !== "#") window.open(targetUrl, "_blank", "noopener,noreferrer");
  });

  // 「/」回顶部聚焦首屏搜索框；搜索框聚焦时 Tab 轮换搜索引擎
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement !== $("searchInput") && document.activeElement !== $("inlineFilter")) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: "smooth" });
      $("searchInput").focus();
    } else if (e.key === "Tab" && document.activeElement === $("searchInput")) {
      e.preventDefault();
      engineFromTab();
    }
  });
  $("quickSearchBtn").addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    setTimeout(() => $("searchInput").focus(), 380);
  });

  // 场景切换（映射到壁纸）
  document.querySelectorAll(".scene-switch-btn").forEach((b) =>
    b.addEventListener("click", () => setWallpaper(b.dataset.scene)));

  // 章节筛选
  $("catPills").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-chap]");
    if (!btn) return;
    activeChapter = btn.dataset.chap;
    renderCatPills();
    applyChapterFilter();
  });

  // 01 Waypoints 路标点击：自动切到对应书签分类
  const waypointListEl = $("waypointList");
  if (waypointListEl) {
    waypointListEl.addEventListener("click", (e) => {
      const item = e.target.closest("[data-waypoint-chap]");
      if (!item) return;
      activeChapter = item.dataset.waypointChap;
      filterText = "";
      if ($("inlineFilter")) $("inlineFilter").value = "";
      renderCatPills();
      applyChapterFilter();
    });
  }

  // 内联筛选（磨砂玻璃搜索框）
  $("inlineFilter").addEventListener("input", (e) => {
    filterText = e.target.value;
    applyChapterFilter();
  });

  // 画廊：点卡片设为首屏壁纸并平滑回顶；翻页换一对画框（可选区块）
  const dualGalleryEl = $("dualGallery");
  if (dualGalleryEl) {
    const pickCard = (target) => {
      const card = target && target.closest ? target.closest(".gallery-card") : null;
      if (!card) return;
      setWallpaper(card.dataset.wall);
      window.scrollTo({ top: 0, behavior: "smooth" });
    };
    dualGalleryEl.addEventListener("click", (e) => pickCard(e.target));
    dualGalleryEl.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      pickCard(e.target);
    });
  }
  const prevGalleryBtn = $("prevGallery");
  if (prevGalleryBtn) prevGalleryBtn.addEventListener("click", () => pageGallery(-1));
  const nextGalleryBtn = $("nextGallery");
  if (nextGalleryBtn) nextGalleryBtn.addEventListener("click", () => pageGallery(1));

  // 站点群卡片：打开 / 复制地址（事件委托）
  $("sgGrid").addEventListener("click", (e) => {
    const sgo = e.target.closest("[data-sgo]");
    const sgc = e.target.closest("[data-sgc]");
    const card = e.target.closest(".sg-card");
    if (!card) return;
    const s = SG_SITES.find((x) => x.key === card.dataset.key);
    if (!s) return;
    if (sgc) {
      navigator.clipboard?.writeText(new URL(s.url, location.href).href);
      const label = sgc.querySelector("span");
      label.textContent = "已复制 ✓";
      setTimeout(() => { label.textContent = "复制"; }, 1400);
      return;
    }
    const siteUrl = safeHref(s.url);
    if (siteUrl !== "#") window.open(siteUrl, "_blank", "noopener,noreferrer");
  });
  $("sgGrid").addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const card = e.target.closest(".sg-card");
    if (!card) return;
    e.preventDefault();
    const s = SG_SITES.find((x) => x.key === card.dataset.key);
    if (s) { const siteUrl = safeHref(s.url); if (siteUrl !== "#") window.open(siteUrl, "_blank", "noopener,noreferrer"); }
  });

  // 落花开关（桌面 swap-link + 手机菜单共用）
  const syncPetalsUI = () => {
    const label = $("petalsStateLabel");
    if (label) label.textContent = petals.on ? "Petals: On" : "Petals: Off";
    const mobileLabel = $("mobilePetalsState");
    if (mobileLabel) mobileLabel.textContent = petals.on ? "开启" : "关闭";
  };
  const togglePetals = () => {
    petals.on = !petals.on;
    syncPetalsUI();
    if (petals.sync) petals.sync();
    try { localStorage.setItem("nav-petals", petals.on ? "1" : "0"); } catch (e2) { /* ignore */ }
  };
  $("togglePetalsLink").addEventListener("click", (e) => {
    e.preventDefault();
    togglePetals();
  });

  // 手机端极简顶栏：搜索快捷按钮 + 折叠导航菜单
  const mobileSearchBtn = $("mobileSearchBtn");
  if (mobileSearchBtn) {
    mobileSearchBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
      setTimeout(() => $("searchInput").focus(), 380);
    });
  }
  const mobileNavDropdown = $("mobileNavDropdown");
  const mobileNavBtn = $("mobileNavBtn");
  const mobileNavMenu = $("mobileNavMenu");
  let mobileNavOpenY = 0;
  let mobileNavTouch = null;
  let mobileNavTouchInScrollable = false;
  const closeMobileNav = () => {
    mobileNavTouch = null;
    mobileNavTouchInScrollable = false;
    if (!mobileNavDropdown || !mobileNavBtn) return;
    mobileNavDropdown.classList.remove("open");
    mobileNavBtn.setAttribute("aria-expanded", "false");
  };
  if (mobileNavDropdown && mobileNavBtn && mobileNavMenu) {
    mobileNavBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const willOpen = !mobileNavDropdown.classList.contains("open");
      mobileNavDropdown.classList.toggle("open", willOpen);
      mobileNavBtn.setAttribute("aria-expanded", String(willOpen));
      if (willOpen) {
        mobileNavOpenY = window.scrollY;
      } else {
        mobileNavTouch = null;
        mobileNavTouchInScrollable = false;
      }
    });
    mobileNavMenu.addEventListener("click", (e) => {
      if (e.target.closest("a.mobile-nav-item")) closeMobileNav();
    });
    document.addEventListener("click", (e) => {
      if (!mobileNavDropdown.contains(e.target)) closeMobileNav();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeMobileNav();
    });
    document.addEventListener("touchstart", (e) => {
      if (!mobileNavDropdown.classList.contains("open") || e.touches.length !== 1) return;
      const t = e.touches[0];
      if (mobileNavDropdown.contains(e.target)) {
        const scrollable = mobileNavMenu.contains(e.target) && mobileNavMenu.scrollHeight > mobileNavMenu.clientHeight + 2;
        mobileNavTouchInScrollable = scrollable;
        mobileNavTouch = null;
      } else {
        mobileNavTouchInScrollable = false;
        mobileNavTouch = { x: t.clientX, y: t.clientY };
      }
    }, { passive: true });
    document.addEventListener("touchmove", (e) => {
      if (!mobileNavTouch || e.touches.length !== 1) return;
      if (!mobileNavDropdown.classList.contains("open")) {
        mobileNavTouch = null;
        return;
      }
      const t = e.touches[0];
      if (Math.hypot(t.clientX - mobileNavTouch.x, t.clientY - mobileNavTouch.y) >= 12) {
        closeMobileNav();
      }
    }, { passive: true });
    const resetMobileNavTouch = () => {
      mobileNavTouch = null;
      mobileNavTouchInScrollable = false;
    };
    document.addEventListener("touchend", resetMobileNavTouch, { passive: true });
    document.addEventListener("touchcancel", resetMobileNavTouch, { passive: true });
  }
  const mobileTogglePetalsBtn = $("mobileTogglePetalsBtn");
  if (mobileTogglePetalsBtn) {
    mobileTogglePetalsBtn.addEventListener("click", () => {
      togglePetals();
      closeMobileNav();
    });
  }

  // 滚动进度 + 顶栏反色
  const scrollPct = $("scrollPct");
  const scrollThumb = $("scrollThumb");
  const scrollLabel = $("scrollLabel");
  const onScroll = () => {
    if (mobileNavDropdown?.classList.contains("open") && !mobileNavTouchInScrollable && Math.abs(window.scrollY - mobileNavOpenY) >= 8) {
      closeMobileNav();
    }
    if (scrollPct || scrollThumb || scrollLabel) {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const ratio = max > 0 ? Math.min(Math.max(window.scrollY / max, 0), 1) : 0;
      const pct = Math.round(ratio * 100);
      if (scrollPct) scrollPct.textContent = String(pct).padStart(2, "0");
      if (scrollThumb) scrollThumb.style.transform = `translateY(${ratio * 74}px)`;
      if (scrollLabel) scrollLabel.textContent = pct >= 96 ? "TO TOP ↑" : "SCROLL";
    }
    updateHeaderInk();
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // 标尺文字点击：≥96% 回到顶部，否则跳到 Waypoints
  if (scrollLabel) {
    const onScrollLabel = () => {
      if (scrollLabel.textContent.includes("TOP")) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      } else {
        $("waypoints").scrollIntoView({ behavior: "smooth" });
      }
    };
    scrollLabel.addEventListener("click", onScrollLabel);
    scrollLabel.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onScrollLabel(); }
    });
  }

  window.addEventListener("resize", () => { updateHairline(); renderHeroPins(); updateHeaderInk(); updateEnginePlaceholder(); });
}

(function init() {
  // 站点信息
  $("heroMasthead").textContent = cfg.site.title;
  $("footerMotto").textContent = cfg.site.title;

  // 恢复偏好
  try {
    const w = localStorage.getItem("nav-wallpaper");
    if (w && GALLERY_ORDER.includes(w)) wallpaper = w;
    const e = localStorage.getItem("nav-engine");
    if (e !== null) engineIdx = Math.min(Number(e), cfg.searchEngines.length - 1);
    const p = localStorage.getItem("nav-petals");
    if (p === "1") petals.on = true;
    else if (p === "0") petals.on = false;
  } catch (err) { /* ignore */ }

  syncConfiguredSiteLinks();
  renderHeroLayers();
  setWallpaper(wallpaper, false);
  renderEngines();
  renderArchImage();
  renderChapters();
  renderCatPills();
  renderWaypointList();
  renderSiteGroup();

  // Grimoire 磨砂背景：配置图优先（bluemoon-hill），回退内置 SVG（仅桌面端由 CSS 启用 background-attachment: fixed）
  const gbCfg = safeImgUrl((cfg.site && cfg.site.grimoireBg) || "");
  if (gbCfg) {
    $("grimoireBgPhoto").style.background = `url("${gbCfg}") center / cover no-repeat`;
  } else {
    $("grimoireBgPhoto").innerHTML = WALLPAPERS["blue-moon"] || "";
  }

  const totalBm = cfg.bookmarks.reduce((s, g) => s + g.items.length, 0);
  $("bookmarkCount").textContent = String(totalBm);

  // 联系方式（配置驱动，留空不显示）
  const mail = (cfg.site.contactEmail || "").trim();
  if (mail) {
    $("footerContact").hidden = false;
    $("footerContactMail").textContent = mail;
    $("footerContactMail").href = "mailto:" + mail;
  }

  bindEvents();
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) initPetals();
  $("petalsStateLabel").textContent = petals.on ? "Petals: On" : "Petals: Off";
  const mobilePetalsState = $("mobilePetalsState");
  if (mobilePetalsState) mobilePetalsState.textContent = petals.on ? "开启" : "关闭";

  tickClock();
  setInterval(tickClock, 1000);
  observeReveals();
  applyCustomImages();
})();
