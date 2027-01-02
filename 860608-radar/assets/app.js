const SWATCHES = ["#f76c46", "#bacfa3", "#85a1c5", "#c6af88", "#e9e778", "#d2cdc4"];
    const DAILY_SORT_OPTS = [
      { value: "rank", label: "默认热度排序" },
      { value: "period", label: "今日新增星标降序" },
      { value: "stars", label: "总星标数降序" },
      { value: "forks", label: "Fork 数降序" }
    ];
    const WEEKLY_SORT_OPTS = [
      { value: "rank", label: "默认周榜热度" },
      { value: "period", label: "本周新增星标降序" },
      { value: "stars", label: "总星标数降序" }
    ];

    let state = {
      data: null,
      dates: [],
      selectedDate: "latest",
      lang: "All",
      search: "",
      dailySort: "rank",
      weeklySort: "rank",
      analyticsPeriod: "daily",
      donutMetric: "count",
      compareMode: "cross"
    };
    let inspectMap = {};
    const historyCache = {};

    const PERIOD_LABELS = { daily: "今日", weekly: "本周", monthly: "本月" };
    const CHART_PALETTE = ["#f76c46", "#81a86f", "#6489ba", "#c6af88", "#d7c947", "#7c8d96", "#a89f99"];

    const fmt = n => Number(n || 0).toLocaleString("en-US");
    const fmtCompact = n => {
      const v = Number(n || 0);
      if (v >= 1000000) return (v / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
      if (v >= 1000) return (v / 1000).toFixed(v >= 10000 ? 0 : 1).replace(/\.0$/, "") + "K";
      return String(v);
    };
    const esc = s => String(s || "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]));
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
    const safeColor = (c, fallback = "#85a1c5") => /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(String(c || "").trim()) ? String(c).trim() : fallback;

    const chartTipEl = document.getElementById("chartTooltip");
    function positionChartTip(evt) {
      if (!chartTipEl) return;
      const pad = 14;
      const rect = chartTipEl.getBoundingClientRect();
      let left = evt.clientX + 14;
      let top = evt.clientY - rect.height - 12;
      if (left + rect.width > window.innerWidth - pad) left = evt.clientX - rect.width - 14;
      if (left < pad) left = pad;
      if (top < pad) top = evt.clientY + 16;
      if (top + rect.height > window.innerHeight - pad) top = window.innerHeight - rect.height - pad;
      chartTipEl.style.left = left + "px";
      chartTipEl.style.top = top + "px";
    }
    function showChartTip(evt, html) {
      if (!chartTipEl) return;
      chartTipEl.innerHTML = html;
      chartTipEl.classList.add("show");
      positionChartTip(evt);
    }
    function hideChartTip() {
      if (chartTipEl) chartTipEl.classList.remove("show");
    }

    function sortList(list, mode) {
      const a = [...list];
      if (mode === "period") return a.sort((x, y) => y.stars_period - x.stars_period);
      if (mode === "stars") return a.sort((x, y) => y.stars - x.stars);
      if (mode === "forks") return a.sort((x, y) => y.forks - x.forks);
      return a.sort((x, y) => x.rank - y.rank);
    }

    function filterList(list, useLang = true) {
      const kw = state.search.trim().toLowerCase();
      return list.filter(r => {
        if (useLang && state.lang !== "All" && r.language !== state.lang) return false;
        if (!kw) return true;
        return r.full_name.toLowerCase().includes(kw) || r.description.toLowerCase().includes(kw) || r.language.toLowerCase().includes(kw);
      });
    }

    let dropdownOpenY = 0;
    let ddTouch = null;
    let ddTouchInScrollable = false;

    function closeAllDropdowns(exceptEl = null) {
      ddTouch = null;
      ddTouchInScrollable = false;
      document.querySelectorAll(".fl-dropdown.open").forEach(dd => {
        if (dd !== exceptEl) {
          dd.classList.remove("open");
          dd.querySelector(".fl-dd-btn")?.setAttribute("aria-expanded", "false");
        }
      });
    }

    document.querySelectorAll(".fl-dropdown .fl-dd-btn").forEach(btn => {
      btn.addEventListener("click", e => {
        e.stopPropagation();
        const dd = btn.closest(".fl-dropdown");
        const willOpen = !dd.classList.contains("open");
        closeAllDropdowns(dd);
        dd.classList.toggle("open", willOpen);
        if (willOpen) dropdownOpenY = window.scrollY;
        btn.setAttribute("aria-expanded", String(willOpen));
      });
    });

    document.addEventListener("click", () => closeAllDropdowns());
    window.addEventListener("scroll", () => {
      if (document.querySelector(".fl-dropdown.open") && !ddTouchInScrollable && Math.abs(window.scrollY - dropdownOpenY) >= 8) {
        closeAllDropdowns();
      }
    }, { passive: true });
    document.addEventListener("touchstart", e => {
      const openDd = document.querySelector(".fl-dropdown.open");
      if (!openDd || e.touches.length !== 1) return;
      const t = e.touches[0];
      if (openDd.contains(e.target)) {
        const menuEl = e.target.closest(".fl-dd-menu");
        ddTouchInScrollable = Boolean(menuEl && menuEl.scrollHeight > menuEl.clientHeight + 2);
        ddTouch = null;
      } else {
        ddTouchInScrollable = false;
        ddTouch = { x: t.clientX, y: t.clientY };
      }
    }, { passive: true });
    document.addEventListener("touchmove", e => {
      if (!ddTouch || e.touches.length !== 1) return;
      if (!document.querySelector(".fl-dropdown.open")) {
        ddTouch = null;
        return;
      }
      const t = e.touches[0];
      if (Math.hypot(t.clientX - ddTouch.x, t.clientY - ddTouch.y) >= 12) {
        closeAllDropdowns();
      }
    }, { passive: true });
    const resetDdTouch = () => {
      ddTouch = null;
      ddTouchInScrollable = false;
    };
    document.addEventListener("touchend", resetDdTouch, { passive: true });
    document.addEventListener("touchcancel", resetDdTouch, { passive: true });

    function renderSortMenus() {
      const dMenu = document.getElementById("dailySortMenu");
      const dOpt = DAILY_SORT_OPTS.find(o => o.value === state.dailySort);
      document.getElementById("dailySortLabel").textContent = dOpt.label;
      dMenu.innerHTML = DAILY_SORT_OPTS.map(o => `
        <button type="button" class="fl-dd-item ${o.value === state.dailySort ? "active" : ""}" data-dsort="${o.value}">
          <span>${o.label}</span>
          ${o.value === state.dailySort ? "<span>✓</span>" : ""}
        </button>
      `).join("");
      dMenu.querySelectorAll("[data-dsort]").forEach(btn => {
        btn.addEventListener("click", () => {
          state.dailySort = btn.dataset.dsort;
          closeAllDropdowns();
          renderSortMenus();
          renderAll();
        });
      });

      const wMenu = document.getElementById("weeklySortMenu");
      const wOpt = WEEKLY_SORT_OPTS.find(o => o.value === state.weeklySort);
      document.getElementById("weeklySortLabel").textContent = wOpt.label;
      wMenu.innerHTML = WEEKLY_SORT_OPTS.map(o => `
        <button type="button" class="fl-dd-item ${o.value === state.weeklySort ? "active" : ""}" data-wsort="${o.value}">
          <span>${o.label}</span>
          ${o.value === state.weeklySort ? "<span>✓</span>" : ""}
        </button>
      `).join("");
      wMenu.querySelectorAll("[data-wsort]").forEach(btn => {
        btn.addEventListener("click", () => {
          state.weeklySort = btn.dataset.wsort;
          closeAllDropdowns();
          renderSortMenus();
          renderAll();
        });
      });
    }

    const drawerBackdrop = document.getElementById("langDrawerBackdrop");
    const drawerPanel = document.getElementById("langDrawerPanel");

    function openLangDrawer() {
      closeAllDropdowns();
      drawerBackdrop.classList.add("open");
      drawerPanel.classList.add("open");
    }

    function closeLangDrawer() {
      drawerBackdrop.classList.remove("open");
      drawerPanel.classList.remove("open");
    }

    document.getElementById("openLangDrawerBtn")?.addEventListener("click", openLangDrawer);
    document.getElementById("dailyLangTrigger").addEventListener("click", openLangDrawer);
    document.getElementById("navLangDrawerBtn").addEventListener("click", openLangDrawer);
    document.getElementById("mobileLangDrawerBtn")?.addEventListener("click", openLangDrawer);
    document.getElementById("mobileNavDropdown")?.querySelectorAll("a.fl-dd-item").forEach(a => {
      a.addEventListener("click", () => closeAllDropdowns());
    });
    document.getElementById("closeLangDrawer").addEventListener("click", closeLangDrawer);
    drawerBackdrop.addEventListener("click", closeLangDrawer);

    document.getElementById("resetLangBtn").addEventListener("click", () => {
      state.lang = "All";
      renderAll();
    });

    function openModal(r) {
      document.getElementById("modalMeta").textContent = `排名 #${String(r.rank).padStart(2, "0")} · ${r.language}`;
      document.getElementById("modalTitle").textContent = r.full_name;
      document.getElementById("modalDesc").textContent = r.description || "暂无项目简介。";
      document.getElementById("modalStats").innerHTML = `
        <span class="swatch-pill">★ ${fmt(r.stars)} 星标</span>
        <span class="swatch-pill">⑂ ${fmt(r.forks)} 分支</span>
        <span class="gain-highlight">+${fmt(r.stars_period)} (${esc(r.stars_period_text || "近期增长")})</span>
      `;
      document.getElementById("modalClone").textContent = `git clone https://github.com/${r.full_name}.git`;
      document.getElementById("modalOpenGh").href = safeUrl(r.url);
      document.getElementById("copyBtn").textContent = "复制命令";
      document.getElementById("repoModal").classList.add("open");
    }

    document.getElementById("closeModal").addEventListener("click", () => document.getElementById("repoModal").classList.remove("open"));
    document.getElementById("repoModal").addEventListener("click", e => { if (e.target.id === "repoModal") e.target.classList.remove("open"); });
    document.getElementById("copyBtn").addEventListener("click", () => {
      navigator.clipboard?.writeText(document.getElementById("modalClone").textContent);
      document.getElementById("copyBtn").textContent = "已复制 ✓";
    });

    document.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        closeAllDropdowns();
        closeLangDrawer();
        document.getElementById("repoModal").classList.remove("open");
      }
    });

    function renderAll() {
      const d = state.data;
      if (!d) return;
      inspectMap = {};

      document.getElementById("heroUpdated").textContent = `更新于 ${d.updated_at.slice(5, 16)}`;
      document.getElementById("archiveLabel").textContent = d.date;
      document.getElementById("statDate").textContent = d.date;
      document.getElementById("statDailyCount").textContent = `${d.stats.daily_count} 项`;
      document.getElementById("statDailyStars").textContent = "+" + fmt(d.stats.daily_stars_sum);
      document.getElementById("statTopLang").textContent = d.stats.top_languages[0]?.name || "综合";
      const langTotalEl = document.getElementById("langTotalCount");
      if (langTotalEl) langTotalEl.textContent = String(d.stats.top_languages.length);

      const isAll = state.lang === "All";
      document.getElementById("activeLangLabel").textContent = isAll ? `全部 (${d.periods.daily.length})` : state.lang;
      document.getElementById("resetLangBtn").style.display = isAll ? "none" : "inline-flex";

      const top3 = d.periods.daily.slice(0, 3);
      const chipBg = ["var(--coral)", "var(--celadon)", "var(--vista)"];
      document.getElementById("top3Grid").innerHTML = top3.map((r, i) => {
        const key = `t3_${i}`;
        inspectMap[key] = r;
        return `
          <article class="cat-float-card" data-inspect="${key}">
            <div>
              <div class="cat-float-top">
                <span class="rank-chip" style="background:${chipBg[i]};color:${i === 0 ? '#fff' : '#241f21'};">0${i + 1} · 热门</span>
                <span class="gain-tag">今日 +${fmt(r.stars_period)}</span>
              </div>
              <div style="margin-top:16px;">
                <div class="float-repo-owner">${esc(r.owner)} /</div>
                <div class="float-repo-name">${esc(r.repo)}</div>
              </div>
              <p class="float-repo-desc">${esc(r.description || "今日 GitHub 热门飙升项目。")}</p>
            </div>
            <div class="float-card-foot">
              <span style="display:inline-flex;align-items:center;gap:6px;">
                <span class="swatch-dot" style="background:${safeColor(r.language_color)};"></span>
                ${esc(r.language)}
              </span>
              <span>★ ${fmt(r.stars)} · ⑂ ${fmt(r.forks)}</span>
            </div>
          </article>
        `;
      }).join("");

      const langs = [{ name: "All", display: "全部语言", count: d.periods.daily.length }, ...d.stats.top_languages.map(l => ({ ...l, display: l.name }))];
      document.getElementById("drawerLangList").innerHTML = langs.map((l, idx) => `
        <button type="button" class="drawer-lang-row ${state.lang === l.name ? "active" : ""}" style="--i:${idx}" data-pick-lang="${esc(l.name)}">
          <span class="drawer-lang-left">
            <span class="col-swatch-box" style="background:${idx === 0 ? 'var(--yellow)' : SWATCHES[(idx - 1) % SWATCHES.length]};">
              ${idx === 0 ? "ALL" : esc(l.name.slice(0, 2).toUpperCase())}
            </span>
            <span class="drawer-lang-name">${esc(l.display)}</span>
          </span>
          <span class="drawer-lang-count">${l.count} 个项目</span>
        </button>
      `).join("");

      document.querySelectorAll("[data-pick-lang]").forEach(btn => {
        btn.addEventListener("click", () => {
          state.lang = btn.dataset.pickLang;
          closeLangDrawer();
          renderAll();
          document.getElementById("daily").scrollIntoView({ behavior: "smooth" });
        });
      });

      const dailyList = sortList(filterList(d.periods.daily, true), state.dailySort);
      document.getElementById("dailyList").innerHTML = dailyList.length ? dailyList.map((r, i) => {
        const key = `d_${i}`;
        inspectMap[key] = r;
        return `
          <div class="rank-row">
            <div class="rank-num">${String(r.rank).padStart(2, "0")}</div>
            <div>
              <a class="rank-repo-link" href="${esc(safeUrl(r.url))}" target="_blank" rel="noopener noreferrer">${esc(r.full_name)}</a>
              <div class="rank-lang-meta">
                <span class="swatch-dot" style="background:${safeColor(r.language_color)};"></span>
                <span>${esc(r.language)}</span>
              </div>
            </div>
            <div class="rank-desc-col">${esc(r.description || "暂无项目简介。")}</div>
            <div class="rank-stat-col">
              <span class="gain-highlight">今日 +${fmt(r.stars_period)}</span>
              <span style="color:var(--ink-600);">★ ${fmt(r.stars)} · ⑂ ${fmt(r.forks)}</span>
            </div>
            <div class="rank-act-col">
              <button class="mini-pill-btn" type="button" data-inspect="${key}">查看详情</button>
              <a class="mini-pill-btn" href="${esc(safeUrl(r.url))}" target="_blank" rel="noopener noreferrer">↗</a>
            </div>
          </div>
        `;
      }).join("") : `<div style="padding:36px 0;text-align:center;color:var(--ink-600);">暂无匹配项目，可点击「重置全部」查看所有项目。</div>`;

      const weeklyList = sortList(filterList(d.periods.weekly, false), state.weeklySort);
      document.getElementById("weeklyGrid").innerHTML = weeklyList.map((r, i) => {
        const key = `w_${i}`;
        inspectMap[key] = r;
        return `
          <article class="trip-card" data-inspect="${key}">
            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
                <span style="font-family:var(--font-mono);font-size:11px;color:var(--ink-500);">#${String(r.rank).padStart(2, "0")} · 周榜</span>
                <span class="gain-highlight">本周 +${fmt(r.stars_period)}</span>
              </div>
              <div class="trip-title">${esc(r.full_name)}</div>
              <p class="trip-desc">${esc(r.description || "本周 GitHub 热门飙升项目。")}</p>
            </div>
            <div class="float-card-foot">
              <span style="display:inline-flex;align-items:center;gap:6px;">
                <span class="swatch-dot" style="background:${safeColor(r.language_color)};"></span>
                ${esc(r.language)}
              </span>
              <span>★ ${fmt(r.stars)}</span>
            </div>
          </article>
        `;
      }).join("");

      const monthlyList = filterList(d.periods.monthly, false);
      document.getElementById("monthlyList").innerHTML = monthlyList.map((r, i) => {
        const key = `m_${i}`;
        inspectMap[key] = r;
        return `
          <div class="forest-row">
            <div style="font-family:var(--font-mono);font-size:13px;opacity:.7;">${String(r.rank).padStart(2, "0")}</div>
            <div>
              <a class="forest-repo" href="${esc(safeUrl(r.url))}" target="_blank" rel="noopener noreferrer">${esc(r.full_name)}</a>
              <div style="margin-top:4px;font-family:var(--font-mono);font-size:11px;opacity:.68;">${esc(r.language)} · ★ ${fmt(r.stars)}</div>
            </div>
            <div class="forest-desc">${esc(r.description || "—")}</div>
            <div class="forest-stat">本月 +${fmt(r.stars_period)}</div>
            <div class="forest-act" style="text-align:right;">
              <button class="forest-pill" type="button" data-inspect="${key}">查看详情</button>
            </div>
          </div>
        `;
      }).join("");

      document.querySelectorAll("[data-inspect]").forEach(el => {
        el.addEventListener("click", () => {
          const item = inspectMap[el.dataset.inspect];
          if (item) openModal(item);
        });
      });

      renderAnalytics();
    }

    function renderDonutChart(list) {
      const box = document.getElementById("chartDonutBox");
      if (!list || !list.length) {
        box.innerHTML = `<div style="text-align:center;color:var(--ink-600);">暂无可用数据</div>`;
        return;
      }

      const byLang = new Map();
      list.forEach(r => {
        const lang = r.language || "Unknown";
        const prev = byLang.get(lang) || { name: lang, count: 0, stars: 0 };
        prev.count += 1;
        prev.stars += Number(r.stars_period || 0);
        byLang.set(lang, prev);
      });

      const isStars = state.donutMetric === "stars";
      const sorted = Array.from(byLang.values())
        .sort((a, b) => (isStars ? b.stars - a.stars : b.count - a.count) || b.count - a.count);

      const topSlices = sorted.slice(0, 6).map((item, idx) => ({
        name: item.name,
        val: isStars ? item.stars : item.count,
        count: item.count,
        stars: item.stars,
        color: CHART_PALETTE[idx % CHART_PALETTE.length],
        isOther: false
      }));

      if (sorted.length > 6) {
        const rest = sorted.slice(6);
        topSlices.push({
          name: "其他",
          val: rest.reduce((s, x) => s + (isStars ? x.stars : x.count), 0),
          count: rest.reduce((s, x) => s + x.count, 0),
          stars: rest.reduce((s, x) => s + x.stars, 0),
          color: "#988f8b",
          isOther: true
        });
      }

      const totalVal = Math.max(1, topSlices.reduce((s, x) => s + x.val, 0));
      const R = 76;
      const C = 2 * Math.PI * R;
      const gap = topSlices.length > 1 ? 3 : 0;
      let offset = 0;

      const arcsSvg = topSlices.map((s, idx) => {
        const pct = s.val / totalVal;
        const len = Math.max(1, pct * C - gap);
        const dashOffset = -offset;
        offset += pct * C;
        return `<circle class="donut-arc" data-slice="${idx}" cx="110" cy="110" r="${R}" fill="none" stroke="${s.color}" stroke-width="24" stroke-dasharray="${len.toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${dashOffset.toFixed(2)}" transform="rotate(-90 110 110)"/>`;
      }).join("");

      const defaultCenterVal = isStars ? "+" + fmtCompact(totalVal) : String(list.length);
      const defaultCenterLbl = isStars ? `${PERIOD_LABELS[state.analyticsPeriod]}总新增 Star` : `${PERIOD_LABELS[state.analyticsPeriod]}上榜总数`;

      const legHtml = topSlices.map((s, idx) => {
        const pctNum = ((s.val / totalVal) * 100).toFixed(1);
        const statText = isStars ? `+${fmtCompact(s.val)} (${pctNum}%)` : `${s.count} 项 (${pctNum}%)`;
        return `
          <button type="button" class="donut-leg-row" data-slice="${idx}" ${s.isOther ? 'title="包含长尾编程语言"' : `title="点击按 ${esc(s.name)} 筛选今日榜单"`}>
            <span class="swatch-dot" style="background:${s.color};width:10px;height:10px;"></span>
            <span class="donut-leg-name">
              <span>${esc(s.name)}</span>
              <span class="donut-leg-bar"><span class="donut-leg-fill" style="width:${pctNum}%;background:${s.color};"></span></span>
            </span>
            <span class="donut-leg-stat">${statText}</span>
          </button>
        `;
      }).join("");

      box.innerHTML = `
        <div class="donut-layout">
          <div class="donut-stage">
            <svg class="donut-svg" viewBox="0 0 220 220" aria-label="编程语言占比环形图">${arcsSvg}</svg>
            <div class="donut-center">
              <div class="donut-center-val" id="donutCenterVal">${defaultCenterVal}</div>
              <div class="donut-center-lbl" id="donutCenterLbl">${defaultCenterLbl}</div>
            </div>
          </div>
          <div class="donut-legend">${legHtml}</div>
        </div>
      `;

      const cValEl = document.getElementById("donutCenterVal");
      const cLblEl = document.getElementById("donutCenterLbl");
      box.querySelectorAll("[data-slice]").forEach(el => {
        const idx = Number(el.dataset.slice);
        const s = topSlices[idx];
        el.addEventListener("mouseenter", evt => {
          const pct = ((s.val / totalVal) * 100).toFixed(1) + "%";
          cValEl.textContent = pct;
          cLblEl.textContent = `${s.name} · ${s.count} 项`;
          box.querySelectorAll(`.donut-leg-row[data-slice="${idx}"]`).forEach(r => r.classList.add("is-hover"));
          showChartTip(evt, `<strong>${esc(s.name)}</strong><br/>上榜项目：${s.count} 个<br/>新增星标：+${fmt(s.stars)}<br/>当前占比：${pct}`);
        });
        el.addEventListener("mousemove", evt => {
          if (chartTipEl.classList.contains("show")) positionChartTip(evt);
        });
        el.addEventListener("mouseleave", () => {
          cValEl.textContent = defaultCenterVal;
          cLblEl.textContent = defaultCenterLbl;
          box.querySelectorAll(".donut-leg-row.is-hover").forEach(r => r.classList.remove("is-hover"));
          hideChartTip();
        });
        el.addEventListener("click", () => {
          if (s.isOther) return;
          hideChartTip();
          state.lang = s.name;
          renderAll();
          document.getElementById("daily").scrollIntoView({ behavior: "smooth" });
        });
      });
    }

    function renderTopBarsChart(list) {
      const box = document.getElementById("chartBarsBox");
      if (!list || !list.length) {
        box.innerHTML = `<div style="text-align:center;color:var(--ink-600);">暂无可用数据</div>`;
        return;
      }

      const top8 = [...list].sort((a, b) => (b.stars_period || 0) - (a.stars_period || 0)).slice(0, 8);
      const maxGain = Math.max(1, top8[0]?.stars_period || 1);

      box.innerHTML = `<div class="hbar-list">${top8.map((r, i) => {
        const pct = Math.max(8, ((r.stars_period || 0) / maxGain) * 100).toFixed(1);
        const color = CHART_PALETTE[i % CHART_PALETTE.length];
        return `
          <div class="hbar-row" data-bar-idx="${i}">
            <div class="hbar-label">
              <span class="swatch-dot" style="background:${safeColor(r.language_color)};flex-shrink:0;"></span>
              <span class="hbar-label-text" title="${esc(r.full_name)}">${esc(r.repo)}</span>
            </div>
            <div class="hbar-track">
              <div class="hbar-fill" style="width:${pct}%;background:${color};"></div>
            </div>
            <div class="hbar-val">+${fmt(r.stars_period)}</div>
          </div>
        `;
      }).join("")}</div>`;

      box.querySelectorAll("[data-bar-idx]").forEach(row => {
        const r = top8[Number(row.dataset.barIdx)];
        const ratio = r.stars ? ((r.stars_period / r.stars) * 100).toFixed(1) + "%" : "—";
        row.addEventListener("mouseenter", evt => {
          showChartTip(evt, `<strong>${esc(r.full_name)}</strong> (${esc(r.language)})<br/>${PERIOD_LABELS[state.analyticsPeriod]}新增：+${fmt(r.stars_period)} ★<br/>总星标：${fmt(r.stars)} · Fork：${fmt(r.forks)}<br/>周期增速占比：${ratio}`);
        });
        row.addEventListener("mousemove", evt => positionChartTip(evt));
        row.addEventListener("mouseleave", hideChartTip);
        row.addEventListener("click", () => { hideChartTip(); openModal(r); });
      });
    }

    function renderScatterChart(list) {
      const box = document.getElementById("chartScatterBox");
      if (!list || !list.length) {
        box.innerHTML = `<div style="text-align:center;color:var(--ink-600);">暂无可用数据</div>`;
        return;
      }

      const W = 560, H = 290;
      const pad = { l: 50, r: 22, t: 24, b: 36 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;

      const pts = list.map((r, idx) => ({
        repo: r,
        idx,
        lx: Math.log10(Math.max(Number(r.stars || 10), 10)),
        y: Number(r.stars_period || 0)
      }));

      const lxs = pts.map(p => p.lx);
      const ys = pts.map(p => p.y);
      let xMin = Math.floor(Math.min(...lxs) * 2) / 2 - 0.15;
      let xMax = Math.ceil(Math.max(...lxs) * 2) / 2 + 0.15;
      if (xMax - xMin < 1) { xMin = Math.max(1, xMin - 0.5); xMax = xMin + 2; }
      const yMin = 0;
      const yMax = Math.max(20, Math.max(...ys) * 1.15);

      const sortedX = [...lxs].sort((a, b) => a - b);
      const sortedY = [...ys].sort((a, b) => a - b);
      const xMed = sortedX[Math.floor(sortedX.length / 2)];
      const yMed = sortedY[Math.floor(sortedY.length / 2)];

      const sx = v => pad.l + ((v - xMin) / (xMax - xMin)) * pw;
      const sy = v => pad.t + ph - ((v - yMin) / (yMax - yMin)) * ph;

      let gridSvg = "";
      for (let i = 0; i <= 4; i++) {
        const yv = (yMax / 4) * i;
        const py = sy(yv).toFixed(1);
        gridSvg += `<line x1="${pad.l}" y1="${py}" x2="${W - pad.r}" y2="${py}" stroke="rgba(36,31,33,0.08)" stroke-width="1"/>`;
        gridSvg += `<text x="${pad.l - 8}" y="${Number(py) + 4}" text-anchor="end" font-size="10" fill="#7a716d" font-family="JetBrains Mono, monospace">${fmtCompact(Math.round(yv))}</text>`;
      }

      for (let d = Math.ceil(xMin); d <= Math.floor(xMax); d++) {
        const px = sx(d).toFixed(1);
        gridSvg += `<line x1="${px}" y1="${pad.t}" x2="${px}" y2="${H - pad.b}" stroke="rgba(36,31,33,0.06)" stroke-width="1"/>`;
        gridSvg += `<text x="${px}" y="${H - 14}" text-anchor="middle" font-size="10" fill="#7a716d" font-family="JetBrains Mono, monospace">${fmtCompact(Math.pow(10, d))}</text>`;
      }

      const mx = sx(xMed).toFixed(1);
      const my = sy(yMed).toFixed(1);
      const crossSvg = `
        <line x1="${mx}" y1="${pad.t}" x2="${mx}" y2="${H - pad.b}" stroke="rgba(36,31,33,0.22)" stroke-dasharray="4 4" stroke-width="1"/>
        <line x1="${pad.l}" y1="${my}" x2="${W - pad.r}" y2="${my}" stroke="rgba(36,31,33,0.22)" stroke-dasharray="4 4" stroke-width="1"/>
        <text x="${pad.l + 8}" y="${pad.t + 14}" font-size="10.5" font-weight="600" fill="rgba(247,108,70,0.88)">黑马新星</text>
        <text x="${W - pad.r - 8}" y="${pad.t + 14}" text-anchor="end" font-size="10.5" font-weight="600" fill="rgba(4,45,43,0.85)">顶流领跑</text>
        <text x="${pad.l + 8}" y="${H - pad.b - 8}" font-size="10" fill="#988f8b">潜力萌芽</text>
        <text x="${W - pad.r - 8}" y="${H - pad.b - 8}" text-anchor="end" font-size="10" fill="#988f8b">稳健常青</text>
      `;

      const dotsSvg = pts.map((p, i) => {
        const r = p.repo;
        const rad = (5.5 + Math.min(12.5, Math.sqrt(Math.max(r.forks || 0, 1)) * 0.13)).toFixed(1);
        const cx = sx(p.lx).toFixed(1);
        const cy = sy(p.y).toFixed(1);
        const fill = CHART_PALETTE[i % CHART_PALETTE.length];
        return `<circle class="scatter-dot" data-sc-idx="${i}" cx="${cx}" cy="${cy}" r="${rad}" fill="${fill}" fill-opacity="0.78" stroke="#241f21" stroke-opacity="0.42" stroke-width="1.2"/>`;
      }).join("");

      box.innerHTML = `
        <div class="chart-svg-wrap">
          <svg viewBox="0 0 ${W} ${H}" width="100%" aria-label="星标规模与增长象限散点图">
            ${gridSvg}
            ${crossSvg}
            ${dotsSvg}
            <text x="${W - pad.r}" y="${H - 3}" text-anchor="end" font-size="10" fill="#988f8b">总 Star 数（对数刻度） →</text>
          </svg>
        </div>
      `;

      box.querySelectorAll("[data-sc-idx]").forEach(dot => {
        const r = pts[Number(dot.dataset.scIdx)].repo;
        dot.addEventListener("mouseenter", evt => {
          showChartTip(evt, `<strong>${esc(r.full_name)}</strong> (${esc(r.language)})<br/>总星标：${fmt(r.stars)}<br/>${PERIOD_LABELS[state.analyticsPeriod]}新增：+${fmt(r.stars_period)}<br/>Fork 数：${fmt(r.forks)}（点击查看详情）`);
        });
        dot.addEventListener("mousemove", evt => positionChartTip(evt));
        dot.addEventListener("mouseleave", hideChartTip);
        dot.addEventListener("click", () => { hideChartTip(); openModal(r); });
      });
    }

    async function renderCompareChart(data) {
      const box = document.getElementById("chartCompareBox");
      const subEl = document.getElementById("compareSub");
      if (!data) return;

      if (state.compareMode === "cross") {
        subEl.textContent = "对比日榜、周榜、月榜热门语言的分布变化";
        const pDaily = data.periods.daily || [];
        const pWeekly = data.periods.weekly || [];
        const pMonthly = data.periods.monthly || [];

        const avg = arr => arr.length ? Math.round(arr.reduce((s, x) => s + Number(x.stars_period || 0), 0) / arr.length) : 0;

        const langMap = new Map();
        const addPeriod = (arr, key) => {
          arr.forEach(r => {
            const lang = r.language || "Unknown";
            if (lang === "Unknown") return;
            const cur = langMap.get(lang) || {
              name: lang,
              daily: { c: 0, s: 0 },
              weekly: { c: 0, s: 0 },
              monthly: { c: 0, s: 0 }
            };
            cur[key].c += 1;
            cur[key].s += Number(r.stars_period || 0);
            langMap.set(lang, cur);
          });
        };
        addPeriod(pDaily, "daily");
        addPeriod(pWeekly, "weekly");
        addPeriod(pMonthly, "monthly");

        const topLangs = Array.from(langMap.values())
          .sort((a, b) => (b.daily.c + b.weekly.c + b.monthly.c) - (a.daily.c + a.weekly.c + a.monthly.c))
          .slice(0, 6);

        const maxCnt = Math.max(1, ...topLangs.flatMap(l => [l.daily.c, l.weekly.c, l.monthly.c]));
        const W = 560, H = 200;
        const pad = { l: 34, r: 14, t: 18, b: 32 };
        const pw = W - pad.l - pad.r;
        const ph = H - pad.t - pad.b;

        let gridSvg = "";
        for (let i = 0; i <= 3; i++) {
          const v = (maxCnt / 3) * i;
          const py = (pad.t + ph - (v / maxCnt) * ph).toFixed(1);
          gridSvg += `<line x1="${pad.l}" y1="${py}" x2="${W - pad.r}" y2="${py}" stroke="rgba(36,31,33,0.08)" stroke-width="1"/>`;
          gridSvg += `<text x="${pad.l - 6}" y="${Number(py) + 4}" text-anchor="end" font-size="10" fill="#7a716d" font-family="JetBrains Mono, monospace">${Math.round(v)}</text>`;
        }

        const slotW = pw / Math.max(1, topLangs.length);
        const barW = Math.min(14, (slotW - 18) / 3);
        const seriesMeta = [
          { key: "daily", label: "日榜", color: "#f76c46" },
          { key: "weekly", label: "周榜", color: "#81a86f" },
          { key: "monthly", label: "月榜", color: "#6489ba" }
        ];

        const barsSvg = topLangs.map((lang, gi) => {
          const cx = pad.l + gi * slotW + slotW / 2;
          const groupW = barW * 3 + 6;
          const x0 = cx - groupW / 2;
          const rects = seriesMeta.map((sm, si) => {
            const cnt = lang[sm.key].c;
            const bh = (cnt / maxCnt) * ph;
            const bx = (x0 + si * (barW + 3)).toFixed(1);
            const by = (pad.t + ph - bh).toFixed(1);
            return `<rect class="compare-bar-rect" data-cmp-gi="${gi}" data-cmp-sk="${sm.key}" x="${bx}" y="${by}" width="${barW}" height="${Math.max(2, bh).toFixed(1)}" rx="4" fill="${sm.color}"/>`;
          }).join("");
          const lbl = lang.name.length > 10 ? lang.name.slice(0, 9) + "…" : lang.name;
          return `${rects}<text x="${cx.toFixed(1)}" y="${H - 10}" text-anchor="middle" font-size="10.5" font-weight="600" fill="#524945">${esc(lbl)}</text>`;
        }).join("");

        box.innerHTML = `
          <div>
            <div class="compare-kpi-strip">
              <div class="compare-kpi-pill">
                <div class="compare-kpi-k"><span class="swatch-dot" style="background:#f76c46;"></span>日榜均增</div>
                <div class="compare-kpi-v">+${fmt(avg(pDaily))}</div>
              </div>
              <div class="compare-kpi-pill">
                <div class="compare-kpi-k"><span class="swatch-dot" style="background:#81a86f;"></span>周榜均增</div>
                <div class="compare-kpi-v">+${fmt(avg(pWeekly))}</div>
              </div>
              <div class="compare-kpi-pill">
                <div class="compare-kpi-k"><span class="swatch-dot" style="background:#6489ba;"></span>月榜均增</div>
                <div class="compare-kpi-v">+${fmt(avg(pMonthly))}</div>
              </div>
            </div>
            <div class="chart-svg-wrap">
              <svg viewBox="0 0 ${W} ${H}" width="100%" aria-label="三榜语言对比柱状图">
                ${gridSvg}
                ${barsSvg}
              </svg>
            </div>
            <div class="chart-legend-inline">
              ${seriesMeta.map(sm => `<span class="chart-legend-item"><span class="swatch-dot" style="background:${sm.color};"></span>${sm.label}项目数</span>`).join("")}
            </div>
          </div>
        `;

        box.querySelectorAll("[data-cmp-gi]").forEach(rect => {
          const lang = topLangs[Number(rect.dataset.cmpGi)];
          const sk = rect.dataset.cmpSk;
          const sTitle = { daily: "日榜", weekly: "周榜", monthly: "月榜" }[sk];
          rect.addEventListener("mouseenter", evt => {
            showChartTip(evt, `<strong>${esc(lang.name)} · ${sTitle}</strong><br/>上榜项目数：${lang[sk].c} 个<br/>累计周期新增：+${fmt(lang[sk].s)} ★`);
          });
          rect.addEventListener("mousemove", evt => positionChartTip(evt));
          rect.addEventListener("mouseleave", hideChartTip);
        });
        return;
      }

      // History trend mode
      subEl.textContent = "汇总历次归档快照的每日新增星标总额走势";
      historyCache[data.date] = data;
      const targetDates = (state.dates && state.dates.length ? state.dates : [data.date]).filter(isValidDate).slice(0, 14);
      const chronDates = [...targetDates].reverse();

      box.innerHTML = `<div style="text-align:center;color:var(--ink-600);font-size:13px;">正在读取历史归档走势...</div>`;
      const points = [];
      for (const dt of chronDates) {
        try {
          if (!historyCache[dt]) {
            const res = await fetch(`./data/archive/${encodeURIComponent(dt)}.json`, { cache: "no-cache" });
            if (res.ok) historyCache[dt] = await res.json();
          }
          if (historyCache[dt]) {
            const snap = historyCache[dt];
            points.push({
              date: snap.date,
              stars: Number(snap.stats?.daily_stars_sum || 0),
              count: Number(snap.stats?.daily_count || 0),
              topLang: snap.stats?.top_languages?.[0]?.name || "—",
              topRepo: snap.periods?.daily?.[0]?.full_name || "—"
            });
          }
        } catch { /* skip missing archive */ }
      }

      if (state.compareMode !== "history") return;
      if (!points.length) {
        box.innerHTML = `<div style="text-align:center;color:var(--ink-600);">暂无历史归档数据</div>`;
        return;
      }

      const W = 560, H = 228;
      const pad = { l: 54, r: 24, t: 26, b: 36 };
      const pw = W - pad.l - pad.r;
      const ph = H - pad.t - pad.b;
      const maxVal = Math.max(100, ...points.map(p => p.stars)) * 1.18;

      const gx = i => points.length === 1 ? pad.l + pw / 2 : pad.l + (i / (points.length - 1)) * pw;
      const gy = v => pad.t + ph - (v / maxVal) * ph;

      let gridSvg = "";
      for (let i = 0; i <= 3; i++) {
        const yv = (maxVal / 3) * i;
        const py = gy(yv).toFixed(1);
        gridSvg += `<line x1="${pad.l}" y1="${py}" x2="${W - pad.r}" y2="${py}" stroke="rgba(36,31,33,0.08)" stroke-width="1"/>`;
        gridSvg += `<text x="${pad.l - 8}" y="${Number(py) + 4}" text-anchor="end" font-size="10" fill="#7a716d" font-family="JetBrains Mono, monospace">${fmtCompact(Math.round(yv))}</text>`;
      }

      let pathSvg = "";
      if (points.length > 1) {
        const coords = points.map((p, i) => `${gx(i).toFixed(1)},${gy(p.stars).toFixed(1)}`).join(" ");
        const areaCoords = `${gx(0).toFixed(1)},${pad.t + ph} ${coords} ${gx(points.length - 1).toFixed(1)},${pad.t + ph}`;
        pathSvg = `
          <polygon points="${areaCoords}" fill="url(#radarHistGrad)" />
          <polyline fill="none" stroke="#042d2b" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" points="${coords}"/>
        `;
      }

      const stepLbl = Math.max(1, Math.ceil(points.length / 6));
      const nodesSvg = points.map((p, i) => {
        const cx = gx(i).toFixed(1);
        const cy = gy(p.stars).toFixed(1);
        const showLbl = i === 0 || i === points.length - 1 || i % stepLbl === 0;
        return `
          ${showLbl ? `<text x="${cx}" y="${H - 12}" text-anchor="middle" font-size="10" fill="#524945" font-family="JetBrains Mono, monospace">${esc(String(p.date || "").slice(5))}</text>` : ""}
          <circle class="scatter-dot" data-hist-idx="${i}" cx="${cx}" cy="${cy}" r="${points.length === 1 ? 8 : 5.5}" fill="#f76c46" stroke="#241f21" stroke-width="1.6"/>
          ${points.length === 1 ? `<text x="${cx}" y="${Number(cy) - 16}" text-anchor="middle" font-size="12" font-weight="700" fill="#241f21">+${fmt(p.stars)} ★</text>` : ""}
        `;
      }).join("");

      box.innerHTML = `
        <div>
          <div class="chart-svg-wrap">
            <svg viewBox="0 0 ${W} ${H}" width="100%" aria-label="历史每日新增星标走势图">
              <defs>
                <linearGradient id="radarHistGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#f76c46" stop-opacity="0.32"/>
                  <stop offset="100%" stop-color="#e9e778" stop-opacity="0.02"/>
                </linearGradient>
              </defs>
              ${gridSvg}
              ${pathSvg}
              ${nodesSvg}
            </svg>
          </div>
          <div class="history-note">
            ${points.length === 1 ? "当前已收录 1 期快照（" + esc(points[0].date) + "），后续每日归档将自动连成多日趋势曲线" : `已加载最近 ${points.length} 期历史归档（${esc(points[0].date)} ~ ${esc(points[points.length - 1].date)}）`}
          </div>
        </div>
      `;

      box.querySelectorAll("[data-hist-idx]").forEach(node => {
        const p = points[Number(node.dataset.histIdx)];
        node.addEventListener("mouseenter", evt => {
          showChartTip(evt, `<strong>${esc(p.date)}</strong><br/>日榜总新增：+${fmt(p.stars)} ★ (${p.count} 项)<br/>最热语言：${esc(p.topLang)}<br/>榜首：${esc(p.topRepo)}`);
        });
        node.addEventListener("mousemove", evt => positionChartTip(evt));
        node.addEventListener("mouseleave", hideChartTip);
      });
    }

    function renderAnalytics() {
      const d = state.data;
      if (!d || !d.periods) return;
      const list = d.periods[state.analyticsPeriod] || [];
      renderDonutChart(list);
      renderTopBarsChart(list);
      renderScatterChart(list);
      renderCompareChart(d);
    }

    document.querySelectorAll("[data-aperiod]").forEach(btn => {
      btn.addEventListener("click", () => {
        state.analyticsPeriod = btn.dataset.aperiod;
        document.querySelectorAll("[data-aperiod]").forEach(b => b.classList.toggle("active", b === btn));
        renderAnalytics();
      });
    });

    document.querySelectorAll("[data-dmetric]").forEach(btn => {
      btn.addEventListener("click", () => {
        state.donutMetric = btn.dataset.dmetric;
        document.querySelectorAll("[data-dmetric]").forEach(b => b.classList.toggle("active", b === btn));
        renderAnalytics();
      });
    });

    document.querySelectorAll("[data-cmode]").forEach(btn => {
      btn.addEventListener("click", () => {
        state.compareMode = btn.dataset.cmode;
        document.querySelectorAll("[data-cmode]").forEach(b => b.classList.toggle("active", b === btn));
        renderCompareChart(state.data);
      });
    });

    async function loadEdition(dateStr = "latest") {
      if (dateStr !== "latest" && !isValidDate(dateStr)) return;
      const url = dateStr === "latest" ? "./data/latest.json" : `./data/archive/${encodeURIComponent(dateStr)}.json`;
      const res = await fetch(url, { cache: "no-cache" });
      state.data = await res.json();
      state.selectedDate = state.data.date;
      renderArchiveMenu();
      renderAll();
    }

    function renderArchiveMenu() {
      const menu = document.getElementById("archiveMenu");
      menu.innerHTML = state.dates.filter(isValidDate).map((dt, idx) => `
        <button type="button" class="fl-dd-item ${dt === state.selectedDate ? "active" : ""}" data-dt="${esc(dt)}">
          <span style="font-family:var(--font-mono);">${esc(dt)}</span>
          <span class="fl-dd-badge">${idx === 0 ? "最新" : "归档"}</span>
        </button>
      `).join("");
      menu.querySelectorAll("[data-dt]").forEach(btn => {
        btn.addEventListener("click", () => {
          closeAllDropdowns();
          loadEdition(btn.dataset.dt);
        });
      });
    }

    const pillNav = document.getElementById("pillNav");
    const pillSlider = document.getElementById("pillSlider");
    pillNav.querySelectorAll(".pill-nav-link").forEach(link => {
      link.addEventListener("mouseenter", () => {
        pillSlider.style.opacity = "1";
        pillSlider.style.left = link.offsetLeft + "px";
        pillSlider.style.width = link.offsetWidth + "px";
      });
    });
    pillNav.addEventListener("mouseleave", () => { pillSlider.style.opacity = "0"; });

    document.getElementById("globalSearch").addEventListener("input", e => {
      state.search = e.target.value;
      renderAll();
    });

    const header = document.getElementById("flHeader");
    const toned = document.querySelectorAll("[data-tone]");
    function onScroll() {
      header.classList.toggle("scrolled", window.scrollY > 36);
      let inForest = false;
      toned.forEach(el => {
        const r = el.getBoundingClientRect();
        if (r.top <= 60 && r.bottom >= 60 && el.dataset.tone === "forest") inForest = true;
      });
      header.classList.toggle("on-forest", inForest);
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    document.querySelectorAll("[data-scroll-top]").forEach(el => {
      el.addEventListener("click", e => {
        e.preventDefault();
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });

    const io = new IntersectionObserver(entries => {
      entries.forEach(ent => {
        if (ent.isIntersecting) { ent.target.classList.add("in"); io.unobserve(ent.target); }
      });
    }, { threshold: 0.08 });
    document.querySelectorAll(".reveal").forEach(el => io.observe(el));

    (async () => {
      // 10 张自然风光壁纸轮播逻辑（每次访问自动顺延，每 25 秒平滑淡切）
      const NATURE_BGS = [
        "./assets/nature/nature-01.jpg",
        "./assets/nature/nature-02.jpg",
        "./assets/nature/nature-03.jpg",
        "./assets/nature/nature-04.jpg",
        "./assets/nature/nature-05.jpg",
        "./assets/nature/nature-06.jpg",
        "./assets/nature/nature-07.jpg",
        "./assets/nature/nature-08.jpg",
        "./assets/nature/nature-09.jpg",
        "./assets/nature/nature-10.jpg"
      ];
      const layerA = document.getElementById("bgLayerA");
      const layerB = document.getElementById("bgLayerB");
      const bgLabel = document.getElementById("bgIndexLabel");
      let activeLayer = 0;
      let bgIdx = (Number(localStorage.getItem("radar_nature_idx") ?? -1) + 1) % NATURE_BGS.length;
      if (isNaN(bgIdx) || bgIdx < 0) bgIdx = 0;

      function updateBgLabel(i) {
        bgLabel.textContent = `风景 ${String(i + 1).padStart(2, "0")}/${NATURE_BGS.length} · 换一张 ↻`;
      }

      function applyNatureBg(idx, immediate = false) {
        bgIdx = (idx + NATURE_BGS.length) % NATURE_BGS.length;
        localStorage.setItem("radar_nature_idx", String(bgIdx));
        const url = NATURE_BGS[bgIdx];
        updateBgLabel(bgIdx);

        if (immediate) {
          layerA.style.backgroundImage = `url('${url}')`;
          layerA.classList.add("active");
          layerB.classList.remove("active");
          return;
        }

        const pre = new Image();
        pre.onload = () => {
          const nextEl = activeLayer === 0 ? layerB : layerA;
          const curEl = activeLayer === 0 ? layerA : layerB;
          nextEl.style.backgroundImage = `url('${url}')`;
          nextEl.classList.add("active");
          curEl.classList.remove("active");
          activeLayer = activeLayer === 0 ? 1 : 0;
        };
        pre.src = url;
      }

      applyNatureBg(bgIdx, true);
      let rotateTimer = null;
      const stopRotate = () => {
        if (rotateTimer !== null) {
          clearInterval(rotateTimer);
          rotateTimer = null;
        }
      };
      const startRotate = () => {
        stopRotate();
        if (!document.hidden) {
          rotateTimer = setInterval(() => applyNatureBg(bgIdx + 1), 25000);
        }
      };
      startRotate();
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) stopRotate();
        else startRotate();
      });
      document.getElementById("nextBgBtn").addEventListener("click", () => {
        applyNatureBg(bgIdx + 1);
        startRotate();
      });

      renderSortMenus();
      try {
        const r = await fetch("./data/index.json", { cache: "no-cache" });
        const idx = await r.json();
        state.dates = idx.dates || [];
      } catch { state.dates = []; }
      await loadEdition("latest");
      onScroll();
    })();
