"use strict";

const FRIEREN_WALLS = [
  "frieren-01.jpg", "frieren-02.jpg", "frieren-03.jpg", "frieren-04.jpg", "frieren-05.jpg",
  "frieren-06.jpg", "frieren-07.jpg", "frieren-08.jpg", "frieren-09.jpg", "frieren-10.jpg",
  "frieren-11.jpg", "frieren-12.jpg", "frieren-13.jpg", "frieren-14.jpg", "frieren-15.jpg",
  "frieren-16.jpg", "frieren-17.jpg", "frieren-18.jpg", "frieren-19.jpg", "frieren-20.jpg",
  "frieren-21.jpg", "frieren-22.jpg", "frieren-23.jpg", "frieren-24.jpg", "frieren-25.jpg",
  "frieren-26.jpg", "frieren-27.jpg", "frieren-28.jpg", "frieren-29.jpg", "frieren-30.jpg"
];
const ASSET_PREFIX = "../../assets/frieren/";
const layerA = document.getElementById("bgLayerA");
const layerB = document.getElementById("bgLayerB");
let activeLayer = 0;
let wallIdx = 0;
try {
  wallIdx = Number(localStorage.getItem("blog_frieren_wall") ?? 0);
} catch {}
if (isNaN(wallIdx) || wallIdx < 0 || wallIdx >= FRIEREN_WALLS.length) wallIdx = 0;

function updateWpLabel(i) {
  const lbl = document.getElementById("wpLabel");
  if (lbl) lbl.textContent = `壁纸 ${String(i + 1).padStart(2, "0")}/${FRIEREN_WALLS.length}`;
}

function applyWall(idx, immediate = false) {
  wallIdx = (idx + FRIEREN_WALLS.length) % FRIEREN_WALLS.length;
  try {
    localStorage.setItem("blog_frieren_wall", String(wallIdx));
  } catch {}
  const url = ASSET_PREFIX + FRIEREN_WALLS[wallIdx];
  updateWpLabel(wallIdx);

  if (immediate) {
    if (layerA) {
      layerA.style.backgroundImage = `url('${url}')`;
      layerA.classList.add("active");
    }
    layerB?.classList.remove("active");
    return;
  }

  const pre = new Image();
  pre.onload = () => {
    const nextEl = activeLayer === 0 ? layerB : layerA;
    const curEl = activeLayer === 0 ? layerA : layerB;
    if (!nextEl || !curEl) return;
    nextEl.style.backgroundImage = `url('${url}')`;
    nextEl.classList.add("active");
    curEl.classList.remove("active");
    activeLayer = activeLayer === 0 ? 1 : 0;
  };
  pre.src = url;
}

applyWall(wallIdx, true);

let wallTimer = null;
function startWallTimer() {
  if (wallTimer !== null) clearInterval(wallTimer);
  wallTimer = document.hidden ? null : setInterval(() => applyWall(wallIdx + 1), 25000);
}
startWallTimer();
document.addEventListener("visibilitychange", startWallTimer);

const switchBtn = document.getElementById("wpSwitchBtn");
if (switchBtn) {
  switchBtn.addEventListener("click", () => {
    applyWall(wallIdx + 1);
    startWallTimer();
  });
}

const portalDropdown = document.getElementById("portalDropdown");
const portalMenuBtn = document.getElementById("portalMenuBtn");
const mobileNavDropdown = document.getElementById("mobileNavDropdown");
const mobileNavBtn = document.getElementById("mobileNavBtn");
const navDropdowns = [
  [portalDropdown, portalMenuBtn],
  [mobileNavDropdown, mobileNavBtn],
];
let navMenuOpenY = 0;
let navTouch = null;
let navTouchInScrollable = false;

function getOpenNavDropdown() {
  for (const [dd] of navDropdowns) {
    if (dd?.classList.contains("open")) return dd;
  }
  return null;
}

function closeAllNavMenus(except = null) {
  navTouch = null;
  navTouchInScrollable = false;
  for (const [dd, btn] of navDropdowns) {
    if (dd && dd !== except) {
      dd.classList.remove("open");
      btn?.setAttribute("aria-expanded", "false");
    }
  }
}

for (const [dd, btn] of navDropdowns) {
  if (!dd || !btn) continue;
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    const willOpen = !dd.classList.contains("open");
    closeAllNavMenus(dd);
    dd.classList.toggle("open", willOpen);
    btn.setAttribute("aria-expanded", String(willOpen));
    if (willOpen) navMenuOpenY = window.scrollY;
  });
  dd.querySelectorAll(".nav-dd-item").forEach((a) => {
    a.addEventListener("click", () => closeAllNavMenus());
  });
}

document.addEventListener("click", () => closeAllNavMenus());
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeAllNavMenus();
});
document.addEventListener("touchstart", (e) => {
  const openDd = getOpenNavDropdown();
  if (!openDd || e.touches.length !== 1) return;
  const t = e.touches[0];
  if (openDd.contains(e.target)) {
    const menuEl = e.target.closest(".nav-dd-menu");
    navTouchInScrollable = Boolean(menuEl && menuEl.scrollHeight > menuEl.clientHeight + 2);
    navTouch = null;
  } else {
    navTouchInScrollable = false;
    navTouch = { x: t.clientX, y: t.clientY };
  }
}, { passive: true });
document.addEventListener("touchmove", (e) => {
  if (!navTouch || e.touches.length !== 1) return;
  if (!getOpenNavDropdown()) {
    navTouch = null;
    return;
  }
  const t = e.touches[0];
  if (Math.hypot(t.clientX - navTouch.x, t.clientY - navTouch.y) >= 12) {
    closeAllNavMenus();
  }
}, { passive: true });
const resetNavTouch = () => {
  navTouch = null;
  navTouchInScrollable = false;
};
document.addEventListener("touchend", resetNavTouch, { passive: true });
document.addEventListener("touchcancel", resetNavTouch, { passive: true });
document.querySelectorAll("[data-scroll-top]").forEach((el) => {
  el.addEventListener("click", (e) => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });
});

// 顶栏滚动态柔光背板
const siteNav = document.querySelector(".site-nav");
function syncSiteNav() {
  if (getOpenNavDropdown() && !navTouchInScrollable && Math.abs(window.scrollY - navMenuOpenY) >= 8) {
    closeAllNavMenus();
  }
  siteNav?.classList.toggle("is-scrolled", window.scrollY > 40);
}
window.addEventListener("scroll", syncSiteNav, { passive: true });
syncSiteNav();

// 移动端换行时隐藏孤立分隔符 ·
document.querySelectorAll(".article-byline > span").forEach((sp) => {
  if (sp.textContent.trim() === "·") sp.classList.add("byline-sep");
});

// 为代码块添加一键复制
document.querySelectorAll("#articleProse pre").forEach((pre) => {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "copy-code-btn";
  btn.textContent = "Copy";
  btn.addEventListener("click", () => {
    const code = pre.querySelector("code")?.innerText || pre.innerText.replace(/Copy$/, "");
    navigator.clipboard?.writeText(code);
    btn.textContent = "Copied ✓";
    setTimeout(() => { btn.textContent = "Copy"; }, 1800);
  });
  pre.appendChild(btn);
});

// 目录 Scrollspy + 移动端折叠开关
const tocAside = document.querySelector(".toc-aside");
const tocLinks = Array.from(document.querySelectorAll("#tocList .toc-link"));
if (tocAside && tocLinks.length) {
  const toggleBtn = document.createElement("button");
  toggleBtn.type = "button";
  toggleBtn.className = "toc-mobile-toggle";
  toggleBtn.setAttribute("aria-controls", "tocList");
  toggleBtn.setAttribute("aria-expanded", "false");
  toggleBtn.innerHTML = `<span>On this page · 目录 (${tocLinks.length})</span><span class="toc-mobile-chev" aria-hidden="true">▾</span>`;
  tocAside.insertBefore(toggleBtn, tocAside.firstChild);
  tocAside.classList.add("has-mobile-toggle", "is-collapsed");

  toggleBtn.addEventListener("click", () => {
    const collapsed = tocAside.classList.toggle("is-collapsed");
    toggleBtn.setAttribute("aria-expanded", String(!collapsed));
  });

  tocLinks.forEach((a) => {
    a.addEventListener("click", () => {
      if (window.matchMedia("(max-width: 980px)").matches) {
        tocAside.classList.add("is-collapsed");
        toggleBtn.setAttribute("aria-expanded", "false");
      }
    });
  });
}

const headings = tocLinks.map((a) => document.getElementById(a.getAttribute("href").slice(1))).filter(Boolean);
function updateToc() {
  let activeId = headings[0]?.id || "";
  headings.forEach((h) => {
    if (h.getBoundingClientRect().top <= 130) activeId = h.id;
  });
  tocLinks.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === "#" + activeId));
}
if (headings.length) {
  window.addEventListener("scroll", updateToc, { passive: true });
  updateToc();
}
