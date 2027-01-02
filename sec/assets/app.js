const LANDSCAPES = [
      "../assets/frieren/bluemoon-hill.jpg",
      "../assets/frieren/cottage-meadow.jpg",
      "../assets/frieren/frieren-flower.jpg",
      "../assets/frieren/hero-dawn.jpg",
      "../assets/frieren/frieren-himmel.jpg"
    ];
    const SORT_LABELS = {
      risk: "综合风险",
      epss: "EPSS 优先",
      cvss: "CVSS 优先",
      date: "最新发布"
    };

    let DATA = null;
    let ARCHIVE_DATES = [];
    let CURRENT_DATE = "";
    let ALL_ARCHIVE_CACHE = null;
    let searchAllDates = false;
    let activeTab = "ai_vulns";
    let activeSub = "ALL";
    let activeSort = "risk";
    let langMode = "bi";
    let kw = "";
    let landscapeOpen = false;
    let sceneIdx = 0;

    const esc = s => String(s ?? "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
    const isValidDate = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ""));
    const safeUrl = u => {
      const s = String(u || "").trim();
      if (!s || /[\s"'<>]/.test(s)) return "#";
      try {
        const parsed = new URL(s);
        return (parsed.protocol === "https:" || parsed.protocol === "http:") ? parsed.href : "#";
      } catch {
        return "#";
      }
    };

    const toastEl = document.getElementById("toast");
    let tTimer = null;
    function toast(msg) {
      toastEl.textContent = msg;
      toastEl.classList.add("show");
      clearTimeout(tTimer);
      tTimer = setTimeout(() => toastEl.classList.remove("show"), 1600);
    }

    // =========================================================================
    // 统一 Popover 菜单定位 + 键盘无障碍控制（兼容有无 Anchor Positioning 的浏览器）
    // =========================================================================
    const supportsAnchorPos = CSS.supports("position-area", "block-end");
    function wirePopoverMenu(trigger, menu) {
      let openScrollY = 0;
      let touchState = null;
      let touchInScrollable = false;

      function positionFallback() {
        if (supportsAnchorPos) return;
        const rect = trigger.getBoundingClientRect();
        const menuW = Math.max(menu.offsetWidth || 180, rect.width);
        const left = Math.max(12, Math.min(rect.right - menuW, window.innerWidth - menuW - 12));
        const belowSpace = window.innerHeight - rect.bottom - 12;
        const top = belowSpace >= 160 ? rect.bottom + 6 : Math.max(12, rect.top - (menu.offsetHeight || 200) - 6);
        menu.style.position = "fixed";
        menu.style.left = `${left}px`;
        menu.style.top = `${top}px`;
      }

      function toggleMenu(fromKeyboard = false) {
        if (menu.matches(":popover-open")) {
          menu.hidePopover();
        } else {
          try {
            menu.showPopover({ source: trigger });
          } catch {
            menu.showPopover();
          }
          positionFallback();
          if (fromKeyboard) {
            const first = menu.querySelector("button:not(:disabled)");
            first?.focus();
          }
        }
      }

      trigger.addEventListener("click", () => toggleMenu(false));
      trigger.addEventListener("keydown", e => {
        if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          toggleMenu(true);
        }
      });

      menu.addEventListener("toggle", () => {
        const open = menu.matches(":popover-open");
        trigger.setAttribute("aria-expanded", String(open));
        if (open) {
          openScrollY = window.scrollY;
          positionFallback();
        } else {
          touchState = null;
          touchInScrollable = false;
        }
      });

      window.addEventListener("scroll", () => {
        if (menu.matches(":popover-open") && !touchInScrollable && Math.abs(window.scrollY - openScrollY) >= 8) {
          menu.hidePopover();
        }
      }, { passive: true });
      document.addEventListener("touchstart", e => {
        if (!menu.matches(":popover-open") || e.touches.length !== 1) return;
        const t = e.touches[0];
        if (menu.contains(e.target)) {
          touchInScrollable = menu.scrollHeight > menu.clientHeight + 2;
          touchState = null;
        } else if (trigger.contains(e.target)) {
          touchInScrollable = false;
          touchState = null;
        } else {
          touchInScrollable = false;
          touchState = { x: t.clientX, y: t.clientY };
        }
      }, { passive: true });
      document.addEventListener("touchmove", e => {
        if (!touchState || e.touches.length !== 1) return;
        if (!menu.matches(":popover-open")) {
          touchState = null;
          return;
        }
        const t = e.touches[0];
        if (Math.hypot(t.clientX - touchState.x, t.clientY - touchState.y) >= 12) {
          menu.hidePopover();
        }
      }, { passive: true });
      const resetTouch = () => {
        touchState = null;
        touchInScrollable = false;
      };
      document.addEventListener("touchend", resetTouch, { passive: true });
      document.addEventListener("touchcancel", resetTouch, { passive: true });

      menu.addEventListener("keydown", e => {
        const items = [...menu.querySelectorAll("button:not(:disabled)")];
        if (!items.length) return;
        const idx = items.indexOf(document.activeElement);
        if (e.key === "ArrowDown") {
          e.preventDefault();
          items[(idx + 1 + items.length) % items.length].focus();
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          items[(idx - 1 + items.length) % items.length].focus();
        } else if (e.key === "Home") {
          e.preventDefault();
          items[0].focus();
        } else if (e.key === "End") {
          e.preventDefault();
          items[items.length - 1].focus();
        } else if (e.key === "Escape") {
          menu.hidePopover();
          trigger.focus();
        }
      });
    }

    const sortTrigger = document.getElementById("sortTrigger");
    const sortMenu = document.getElementById("sortMenu");
    const dateTrigger = document.getElementById("dateTrigger");
    const dateMenu = document.getElementById("dateMenu");
    wirePopoverMenu(sortTrigger, sortMenu);
    wirePopoverMenu(dateTrigger, dateMenu);

    const secNavTrigger = document.getElementById("secNavTrigger");
    const secNavMenu = document.getElementById("secNavMenu");
    if (secNavTrigger && secNavMenu) {
      wirePopoverMenu(secNavTrigger, secNavMenu);
      secNavMenu.querySelectorAll("a").forEach(a => {
        a.addEventListener("click", () => {
          if (secNavMenu.matches(":popover-open")) secNavMenu.hidePopover();
        });
      });
    }

    const dwHeader = document.querySelector(".dw-header");
    const syncDwHeader = () => {
      dwHeader?.classList.toggle("is-scrolled", window.scrollY > 24);
    };
    window.addEventListener("scroll", syncDwHeader, { passive: true });
    syncDwHeader();

    // 排序选项点击
    document.querySelectorAll("#sortMenuList [data-sort]").forEach(btn => {
      btn.addEventListener("click", () => {
        activeSort = btn.dataset.sort;
        document.getElementById("sortLabel").textContent = SORT_LABELS[activeSort] || "综合风险";
        document.querySelectorAll("#sortMenuList [data-sort]").forEach(b => b.setAttribute("aria-checked", String(b === btn)));
        sortMenu.hidePopover();
        renderList();
      });
    });

    // "Open the landscape" 展开/收起水彩原野画卷（可选按钮）
    const landscapeBtn = document.getElementById("landscapeBtn");
    const landscapeLabel = document.getElementById("landscapeLabel");
    if (landscapeBtn && landscapeLabel) {
      landscapeBtn.addEventListener("click", () => {
        landscapeOpen = !landscapeOpen;
        document.body.classList.toggle("landscape-open", landscapeOpen);
        landscapeBtn.setAttribute("aria-pressed", String(landscapeOpen));
        if (landscapeOpen) {
          sceneIdx = (sceneIdx + 1) % LANDSCAPES.length;
          document.getElementById("watercolorHorizon").style.backgroundImage = `url('${LANDSCAPES[sceneIdx]}')`;
          landscapeLabel.textContent = "Return to words";
        } else {
          landscapeLabel.textContent = "Open the landscape";
        }
      });
    }

    // 指标卡快捷切换对应情报标签
    document.querySelectorAll("[data-jump-tab]").forEach(btn => {
      btn.addEventListener("click", () => {
        const target = document.querySelector(`.tab-btn[data-tab="${btn.dataset.jumpTab}"]`);
        if (target) target.click();
        document.getElementById("archive")?.scrollIntoView({ behavior: "smooth" });
      });
    });

    // 雾中显影 IntersectionObserver
    const revealEls = [...document.querySelectorAll(".mist-reveal")];
    if (revealEls.length) {
      if ("IntersectionObserver" in window) {
        const io = new IntersectionObserver(entries => {
          entries.forEach(entry => {
            if (entry.isIntersecting) entry.target.classList.add("in-focus");
          });
        }, { threshold: 0.14, rootMargin: "0px 0px -6% 0px" });
        revealEls.forEach((el, idx) => {
          if (idx < 6) setTimeout(() => el.classList.add("in-focus"), 140 + idx * 130);
          else io.observe(el);
        });
      } else {
        revealEls.forEach(el => el.classList.add("in-focus"));
      }
    }

    function renderDateMenu() {
      const listEl = document.getElementById("dateMenuList");
      document.getElementById("dateLabel").textContent = CURRENT_DATE || "最新";
      listEl.innerHTML = ARCHIVE_DATES.filter(isValidDate).map((d, i) => `
        <button type="button" class="dw-menu-item" role="menuitemradio" data-date="${esc(d)}" aria-checked="${d === CURRENT_DATE}">
          <span>${esc(d)}</span>
          <span class="dw-menu-hint">${i === 0 ? "最新" : "归档"}</span>
        </button>
      `).join("");

      listEl.querySelectorAll("[data-date]").forEach(btn => {
        btn.addEventListener("click", async () => {
          const target = btn.dataset.date;
          dateMenu.hidePopover();
          if (target === CURRENT_DATE) return;
          try {
            const res = await fetch(`./data/archive/${encodeURIComponent(target)}.json`, { cache: "no-cache" });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            CURRENT_DATE = target;
            searchAllDates = false;
            document.getElementById("allDatesBtn").setAttribute("aria-pressed", "false");
            renderDateMenu();
            applySnapshot(await res.json());
            toast(`已切换至 ${target} 归档`);
          } catch {
            toast(`归档 ${target} 加载失败`);
          }
        });
      });
    }

    function buildSubFilters() {
      if (!DATA) return;
      const isPaper = activeTab === "sec_papers";
      const items = DATA[activeTab] || [];
      const cats = [...new Set(items.map(i => i.category).filter(Boolean))];
      const options = [{ key: "ALL", label: "全部" }];
      if (!isPaper) {
        options.push({ key: "SEV:CRITICAL", label: "CRITICAL" });
        options.push({ key: "SEV:KEV", label: "仅看 KEV" });
      }
      cats.forEach(c => options.push({ key: `CAT:${c}`, label: c }));

      if (!options.some(o => o.key === activeSub)) activeSub = "ALL";
      const wrap = document.getElementById("subFilters");
      wrap.innerHTML = options.map(o => `
        <button type="button" class="sub-chip" data-sub="${esc(o.key)}" aria-pressed="${o.key === activeSub}">
          ${esc(o.label)}
        </button>
      `).join("");
      wrap.querySelectorAll("[data-sub]").forEach(btn => {
        btn.addEventListener("click", () => {
          activeSub = btn.dataset.sub;
          buildSubFilters();
          renderList();
        });
      });
    }

    function applySnapshot(snap) {
      DATA = snap;
      const stats = snap.meta?.stats || {};
      const aiCount = (snap.ai_vulns || []).length;
      const kevCount = (snap.kev_items || []).length;
      const highCount = (snap.high_cves || []).length;
      const paperCount = (snap.sec_papers || []).length;

      document.getElementById("heroSyncMeta").textContent = `最近同步 · ${snap.meta?.updated_at || snap.meta?.date || "--"}`;
      document.getElementById("pAi").textContent = String(stats.ai_vulns ?? aiCount).padStart(2, "0");
      document.getElementById("pKev").textContent = String(stats.kev_count ?? kevCount).padStart(2, "0");
      document.getElementById("pEpss").textContent = stats.max_epss != null ? `${Number(stats.max_epss).toFixed(1)}%` : "--";
      document.getElementById("pPapers").textContent = String(stats.sec_papers ?? paperCount).padStart(2, "0");

      document.getElementById("cnt-ai").textContent = aiCount;
      document.getElementById("cnt-kev").textContent = kevCount;
      document.getElementById("cnt-high").textContent = highCount;
      document.getElementById("cnt-papers").textContent = paperCount;

      const topAlert = (snap.ai_vulns && snap.ai_vulns[0]) || (snap.kev_items && snap.kev_items[0]) || (snap.high_cves && snap.high_cves[0]);
      if (topAlert) {
        const epssTxt = topAlert.epss != null ? ` · EPSS ${Number(topAlert.epss).toFixed(1)}%` : "";
        const cvssTxt = topAlert.cvss != null ? ` · CVSS ${Number(topAlert.cvss).toFixed(1)}` : "";
        document.getElementById("calloutKicker").textContent = `${topAlert.kev ? "今日最高危 KEV" : "优先排查"} · ${topAlert.id}${cvssTxt}${epssTxt}`;
        document.getElementById("calloutTitle").textContent = topAlert.title_zh || topAlert.title_en;
        document.getElementById("calloutBtn").onclick = () => openDialog(topAlert);
      }

      buildSubFilters();
      renderList();
    }

    async function ensureAllArchivesLoaded() {
      if (ALL_ARCHIVE_CACHE) return ALL_ARCHIVE_CACHE;
      const dates = ARCHIVE_DATES.filter(isValidDate).slice(0, 30);
      const snaps = await Promise.all(
        dates.map(d =>
          fetch(`./data/archive/${encodeURIComponent(d)}.json`, { cache: "force-cache" })
            .then(r => (r.ok ? r.json() : null))
            .catch(() => null)
        )
      );
      const merged = { ai_vulns: [], kev_items: [], high_cves: [], sec_papers: [] };
      const seen = { ai_vulns: new Set(), kev_items: new Set(), high_cves: new Set(), sec_papers: new Set() };
      snaps.filter(Boolean).forEach(s => {
        const sDate = s.meta?.date || "";
        for (const k of Object.keys(merged)) {
          for (const item of s[k] || []) {
            if (!seen[k].has(item.id)) {
              seen[k].add(item.id);
              merged[k].push({ ...item, _archive_date: sDate });
            }
          }
        }
      });
      ALL_ARCHIVE_CACHE = merged;
      return merged;
    }

    function sortItems(arr, isPaper) {
      const copy = [...arr];
      if (isPaper || activeSort === "date") {
        copy.sort((a, b) => String(b.published || b.date_added || "").localeCompare(String(a.published || a.date_added || "")));
      } else if (activeSort === "epss") {
        copy.sort((a, b) => (Number(b.epss ?? -1) - Number(a.epss ?? -1)) || (Number(b.cvss ?? 0) - Number(a.cvss ?? 0)));
      } else if (activeSort === "cvss") {
        copy.sort((a, b) => (Number(b.cvss ?? -1) - Number(a.cvss ?? -1)) || (Number(b.epss ?? 0) - Number(a.epss ?? 0)));
      } else {
        copy.sort((a, b) => (Number(b.risk_score ?? 0) - Number(a.risk_score ?? 0)) || String(b.published || "").localeCompare(String(a.published || "")));
      }
      return copy;
    }

    function renderList() {
      if (!DATA) return;
      const isPaper = activeTab === "sec_papers";
      const sourcePool = searchAllDates && ALL_ARCHIVE_CACHE ? (ALL_ARCHIVE_CACHE[activeTab] || []) : (DATA[activeTab] || []);

      const filtered = sourcePool.filter(item => {
        if (activeSub === "SEV:CRITICAL" && item.severity !== "CRITICAL") return false;
        if (activeSub === "SEV:KEV" && !item.kev) return false;
        if (activeSub.startsWith("CAT:") && item.category !== activeSub.slice(4)) return false;
        if (!kw.trim()) return true;
        const hay = `${item.id || ""} ${item.title_zh || ""} ${item.title_en || ""} ${item.summary_zh || ""} ${item.summary_en || ""} ${item.package || ""} ${item.vendor || ""} ${item.product || ""} ${item.category || ""}`.toLowerCase();
        return hay.includes(kw.trim().toLowerCase());
      });

      const list = sortItems(filtered, isPaper);
      document.getElementById("resultSummary").textContent = searchAllDates
        ? `跨 ${ARCHIVE_DATES.length} 期归档 · 共 ${list.length} 条`
        : `${CURRENT_DATE || "当日"} · 共 ${list.length} 条`;

      const container = document.getElementById("poeticList");
      if (!list.length) {
        container.innerHTML = `<div style="padding:56px 0;text-align:center;color:var(--ink-3);font-family:var(--font-serif);font-size:22px;">雾中暂无与当前检索相符的记录。</div>`;
        return;
      }

      container.innerHTML = list.map((item, idx) => {
        const titleZh = item.title_zh || item.title_en || item.id;
        const titleEn = item.title_en || "";
        const title = langMode === "en" && titleEn ? titleEn : titleZh;
        const subEn = langMode === "bi" && titleEn && titleEn !== titleZh ? titleEn : "";
        const summary = langMode === "en" && item.summary_en ? item.summary_en : (item.summary_zh || item.summary_en || "");

        const metaTags = [];
        if (item.kev) metaTags.push(`<span class="quiet-tag kev">CISA KEV 在野</span>`);
        if (item.severity) metaTags.push(`<span class="quiet-tag ${item.severity === "CRITICAL" ? "kev" : "cat"}">${esc(item.severity)}</span>`);
        if (item.category) metaTags.push(`<span class="quiet-tag cat">${esc(item.category)}</span>`);
        if (item.patched_version) metaTags.push(`<span class="quiet-tag fix">修复 ≥ ${esc(item.patched_version)}</span>`);
        if (searchAllDates && item._archive_date) metaTags.push(`<span class="quiet-tag cat">${esc(item._archive_date)}</span>`);

        const cvssVal = item.cvss != null ? Number(item.cvss) : null;
        const epssVal = item.epss != null ? Number(item.epss) : null;

        const rightBlock = !isPaper ? `
          <div class="score-pair">
            <div><span>CVSS</span><strong class="${cvssVal >= 9 ? "alert" : ""}">${cvssVal != null ? cvssVal.toFixed(1) : "--"}</strong></div>
            <div><span>EPSS 30D</span><strong class="${epssVal >= 50 ? "alert" : ""}">${epssVal != null ? epssVal.toFixed(1) + "%" : "--"}</strong></div>
          </div>
          <div class="score-hairline" aria-hidden="true"><span style="width:${Math.min(100, epssVal ?? (cvssVal ? cvssVal * 10 : 0))}%;"></span></div>
          <div class="row-component">${esc(item.package ? `${item.ecosystem || "pkg"} / ${item.package}${item.affected_range ? ` (${item.affected_range})` : ""}` : `${item.vendor || ""} ${item.product || ""}${item.due_date ? ` · 截止 ${item.due_date}` : ""}`)}</div>
        ` : `
          <div class="row-component">${esc((Array.isArray(item.authors) ? item.authors.join(", ") : item.authors) || "arXiv")}</div>
          <div class="row-component" style="color:var(--ink-2);">${esc(item.venue || item.published || "")}</div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            ${(item.tags || []).slice(0, 3).map(t => `<span class="quiet-tag cat">${esc(t)}</span>`).join("")}
          </div>
        `;

        return `
          <article class="poetic-row">
            <div class="row-main">
              <div class="row-meta-line">
                <button type="button" class="cve-copy-btn" data-copy="${esc(item.id)}" title="点击复制编号">${esc(item.id)}</button>
                ${metaTags.join("")}
              </div>
              <h3 class="row-title">${esc(title)}</h3>
              ${subEn ? `<p class="row-en">${esc(subEn)}</p>` : ""}
              <p class="row-summary">${esc(summary)}</p>
            </div>

            <div class="row-aside">
              ${rightBlock}
              <div class="row-links">
                <button type="button" class="view-action" data-open="${idx}">View · 防卫详单</button>
                <a class="view-action subtle" href="${esc(safeUrl(item.url))}" target="_blank" rel="noopener noreferrer">官方通告 ↗</a>
              </div>
            </div>
          </article>
        `;
      }).join("");

      container.querySelectorAll("[data-copy]").forEach(b => b.addEventListener("click", async () => {
        try { await navigator.clipboard.writeText(b.dataset.copy); } catch {}
        toast(`已复制 ${b.dataset.copy}`);
      }));
      container.querySelectorAll("[data-open]").forEach(b => b.addEventListener("click", () => openDialog(list[Number(b.dataset.open)])));
    }

    // Native Light-Dismiss Dialog + Safari fallback
    const dlg = document.getElementById("dwDialog");
    document.getElementById("dlgClose").addEventListener("click", () => dlg.close());
    if (!("closedBy" in HTMLDialogElement.prototype)) {
      dlg.addEventListener("click", e => {
        if (e.target !== dlg) return;
        const r = dlg.getBoundingClientRect();
        if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right) dlg.close();
      });
    }

    function openDialog(item) {
      const tags = [`<span style="color:var(--ink);font-weight:500;">${esc(item.id)}</span>`];
      if (item.kev) tags.push(`<span class="quiet-tag kev">CISA KEV 在野</span>`);
      if (item.severity) tags.push(`<span class="quiet-tag cat">${esc(item.severity)}${item.cvss != null ? ` · CVSS ${Number(item.cvss).toFixed(1)}` : ""}</span>`);
      if (item.epss != null) tags.push(`<span class="quiet-tag cat">EPSS ${Number(item.epss).toFixed(1)}%</span>`);
      document.getElementById("dlgTags").innerHTML = tags.join("");
      document.getElementById("dlgTitle").textContent = item.title_zh || item.title_en || item.id;
      document.getElementById("dlgEn").textContent = item.title_en && item.title_en !== item.title_zh ? item.title_en : "";
      document.getElementById("dlgSummary").textContent = item.summary_zh || item.summary_en || "";

      const meta = [];
      if (item.package) meta.push(`受影响组件：${item.ecosystem || "pkg"} / ${item.package}${item.affected_range ? ` (${item.affected_range})` : ""}`);
      if (item.patched_version) meta.push(`官方修复版本：>= ${item.patched_version}`);
      if (item.vendor) meta.push(`厂商 / 产品：${item.vendor}${item.product ? ` — ${item.product}` : ""}`);
      if (item.due_date) meta.push(`CISA 修复建议截止日：${item.due_date}`);
      if (item.published) meta.push(`发布日期：${item.published}`);
      const authorsText = Array.isArray(item.authors) ? item.authors.join(", ") : item.authors;
      if (authorsText) meta.push(`作者与出处：${authorsText}${item.venue ? ` · ${item.venue}` : ""}`);
      document.getElementById("dlgMeta").innerHTML = meta.map(l => `<div>${esc(l)}</div>`).join("");

      const remBox = document.getElementById("dlgRemBox");
      if (item.remediation_zh) {
        remBox.hidden = false;
        document.getElementById("dlgRem").textContent = item.remediation_zh;
      } else {
        remBox.hidden = true;
      }
      document.getElementById("dlgExt").href = safeUrl(item.url);
      document.getElementById("dlgCopyBtn").onclick = async () => {
        try { await navigator.clipboard.writeText(item.id); } catch {}
        toast(`已复制 ${item.id}`);
      };
      dlg.showModal();
    }

    // Tabs + keyboard nav
    const tabs = [...document.querySelectorAll(".tab-btn")];
    tabs.forEach((btn, i) => {
      btn.addEventListener("click", () => {
        activeTab = btn.dataset.tab;
        activeSub = "ALL";
        tabs.forEach(t => t.setAttribute("aria-selected", String(t === btn)));
        document.getElementById("poeticList").setAttribute("aria-labelledby", btn.id);
        btn.scrollIntoView({ block: "nearest", inline: "nearest" });
        buildSubFilters();
        renderList();
      });
      btn.addEventListener("keydown", e => {
        if (e.key === "ArrowRight") tabs[(i + 1) % tabs.length].focus();
        if (e.key === "ArrowLeft") tabs[(i - 1 + tabs.length) % tabs.length].focus();
      });
    });

    document.querySelectorAll(".lang-inline button").forEach(btn => btn.addEventListener("click", () => {
      langMode = btn.dataset.lang;
      document.querySelectorAll(".lang-inline button").forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
      renderList();
    }));

    const searchInput = document.getElementById("searchInput");
    searchInput.addEventListener("input", e => {
      kw = e.target.value;
      renderList();
    });

    // 全期检索开关
    const allDatesBtn = document.getElementById("allDatesBtn");
    allDatesBtn.addEventListener("click", async () => {
      searchAllDates = !searchAllDates;
      allDatesBtn.setAttribute("aria-pressed", String(searchAllDates));
      if (searchAllDates) {
        toast("正在汇总全部历史归档...");
        await ensureAllArchivesLoaded();
      }
      renderList();
    });

    // 快捷键 `/` 聚焦搜索框，`Esc` 清空检索
    document.addEventListener("keydown", e => {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT" && !dlg.open) {
        e.preventDefault();
        document.getElementById("archive").scrollIntoView({ behavior: "smooth" });
        searchInput.focus();
      } else if (e.key === "Escape" && document.activeElement === searchInput && searchInput.value) {
        searchInput.value = "";
        kw = "";
        renderList();
      }
    });

    async function bootstrap() {
      try {
        const [latestRes, manRes] = await Promise.all([
          fetch("./data/latest.json", { cache: "no-cache" }),
          fetch("./data/manifest.json", { cache: "no-cache" }).catch(() => null)
        ]);
        if (!latestRes.ok) throw new Error(`HTTP ${latestRes.status}`);
        const latest = await latestRes.json();
        const manifest = manRes && manRes.ok ? await manRes.json() : null;
        ARCHIVE_DATES = (manifest?.dates && manifest.dates.length) ? manifest.dates : (latest.meta?.archive_dates || [latest.meta?.date || "latest"]);
        CURRENT_DATE = ARCHIVE_DATES[0] || latest.meta?.date || "";
        renderDateMenu();
        applySnapshot(latest);
      } catch {
        document.getElementById("poeticList").innerHTML = `<div style="padding:56px 0;text-align:center;color:var(--ink-3);font-family:var(--font-serif);font-size:22px;">情报档案暂未生成，请稍候刷新。</div>`;
      }
    }

    bootstrap();
