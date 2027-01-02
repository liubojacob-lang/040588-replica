const esc = s => String(s || "").replace(/[&<>"']/g, m => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[m]));

    const safeUrl = u => {
      const s = String(u || "").trim();
      if (!s || /[\s"'<>]/.test(s)) return "";
      try {
        const parsed = new URL(s);
        return (parsed.protocol === "https:" || parsed.protocol === "http:") ? parsed.href : "";
      } catch {
        return "";
      }
    };
    const safeColor = (c, fallback = "#4C82C4") => /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(String(c || "").trim()) ? String(c).trim() : fallback;

    const isValidDate = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ""));
    const fmt = n => Number(n || 0).toLocaleString("en-US");
    const fmtCompact = n => {
      const v = Number(n || 0);
      if (v >= 1000000) return (v / 1000000).toFixed(1).replace(/\.0$/, "") + "M";
      if (v >= 1000) return (v / 1000).toFixed(v >= 10000 ? 0 : 1).replace(/\.0$/, "") + "K";
      return String(v);
    };

    async function copyTextReliable(text) {
      if (navigator.clipboard && window.isSecureContext) {
        try {
          await navigator.clipboard.writeText(text);
          return true;
        } catch {}
      }
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.cssText = "position:fixed;top:-9999px;left:-9999px;opacity:0;";
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand("copy");
        ta.remove();
        return ok;
      } catch {
        return false;
      }
    }

    // =========================================================================
    // 1. Hero 30 张 AI 雷达站专属芙莉莲壁纸平滑轮换 (decode 预解码 + 预载下张 + 后台暂停)
    // =========================================================================
    const FRIEREN_SCENES = Array.from({ length: 30 }, (_, i) => ({
      file: `./assets/frieren-ai/ai-frieren-${String(i + 1).padStart(2, "0")}.jpg?v=2`,
      name: `Scene ${String(i + 1).padStart(2, "0")}`,
    }));

    const bgLayerA = document.getElementById("bgLayerA");
    const bgLayerB = document.getElementById("bgLayerB");
    const sceneSwitcher = document.getElementById("sceneSwitcher");
    const sceneHairline = document.getElementById("sceneHairline");
    const sceneCounterBtn = document.getElementById("sceneCounterBtn");
    let activeBgLayer = 0;
    let wpIdx = Number(localStorage.getItem("ai_radar_scene_idx") ?? 0);
    if (isNaN(wpIdx) || wpIdx < 0 || wpIdx >= FRIEREN_SCENES.length) wpIdx = 0;

    function syncSceneHairline() {
      const activeBtn = sceneSwitcher?.querySelector(".scene-switch-btn.active");
      if (!sceneHairline) return;
      if (!activeBtn) {
        sceneHairline.style.width = "0px";
        return;
      }
      sceneHairline.style.transform = `translate3d(${activeBtn.offsetLeft}px, 0, 0)`;
      sceneHairline.style.width = activeBtn.offsetWidth + "px";
    }

    function preloadNextScene(idx) {
      const nextUrl = FRIEREN_SCENES[(idx + 1) % FRIEREN_SCENES.length].file;
      const img = new Image();
      img.decoding = "async";
      img.src = nextUrl;
    }

    function applyScene(idx, immediate = false) {
      wpIdx = (idx + FRIEREN_SCENES.length) % FRIEREN_SCENES.length;
      try { localStorage.setItem("ai_radar_scene_idx", String(wpIdx)); } catch {}
      const url = FRIEREN_SCENES[wpIdx].file;

      sceneSwitcher?.querySelectorAll(".scene-switch-btn").forEach(b => {
        b.classList.toggle("active", Number(b.dataset.sceneIdx) === wpIdx);
      });
      if (sceneCounterBtn) {
        sceneCounterBtn.textContent = `${String(wpIdx + 1).padStart(2, "0")} / ${FRIEREN_SCENES.length}`;
      }
      syncSceneHairline();
      preloadNextScene(wpIdx);

      if (immediate) {
        bgLayerA.style.backgroundImage = `url('${url}')`;
        bgLayerA.classList.add("active");
        bgLayerB.classList.remove("active");
        return;
      }

      const pre = new Image();
      const swap = () => {
        const nextEl = activeBgLayer === 0 ? bgLayerB : bgLayerA;
        const curEl = activeBgLayer === 0 ? bgLayerA : bgLayerB;
        nextEl.style.backgroundImage = `url('${url}')`;
        requestAnimationFrame(() => {
          nextEl.classList.add("active");
          curEl.classList.remove("active");
          activeBgLayer = activeBgLayer === 0 ? 1 : 0;
        });
      };
      pre.src = url;
      if (typeof pre.decode === "function") {
        pre.decode().then(swap).catch(() => { pre.onload = swap; });
      } else {
        pre.onload = swap;
      }
    }

    sceneSwitcher?.addEventListener("click", e => {
      const btn = e.target.closest("[data-scene-idx]");
      if (!btn) return;
      applyScene(Number(btn.dataset.sceneIdx), false);
    });
    document.getElementById("scenePrevBtn")?.addEventListener("click", () => applyScene(wpIdx - 1, false));
    document.getElementById("sceneNextBtn")?.addEventListener("click", () => applyScene(wpIdx + 1, false));
    sceneCounterBtn?.addEventListener("click", () => applyScene(wpIdx + 1, false));
    applyScene(wpIdx, true);
    setInterval(() => {
      if (!document.hidden && window.scrollY < window.innerHeight * 0.85) {
        applyScene(wpIdx + 1, false);
      }
    }, 28000);

    document.addEventListener("visibilitychange", () => {
      document.documentElement.classList.toggle("page-paused", document.hidden);
    });

    // =========================================================================
    // 2. Application State & Scroll Reveal
    // =========================================================================
    const state = {
      data: null,
      dates: [],
      selectedDate: "latest",
      tab: "papers",
      category: "ALL",
      search: "",
      codeOnly: false,
      sort: "rank",
      langMode: localStorage.getItem("ai_radar_lang") || "bi",
    };

    let spotInspectMap = {};
    let feedInspectMap = {};
    const archiveCache = {};
    let editionReqSeq = 0;
    let archiveSearchSeq = 0;
    let detailOpenedFromArchive = false;
    let lastModalTrigger = null;

    const revealIO = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("in-view");
          revealIO.unobserve(entry.target);
        }
      });
    }, { threshold: 0.06, rootMargin: "0px 0px -16px 0px" });

    function observeReveals(root = document) {
      root.querySelectorAll(".reveal:not(.in-view)").forEach(el => {
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight * 0.96) {
          el.classList.add("in-view");
        } else {
          revealIO.observe(el);
        }
      });
    }

    const searchInputEl = document.getElementById("searchInput");
    const clearSearchBtn = document.getElementById("clearSearchBtn");
    let currentDetailEntry = null;

    const CAT_EN_MAP = {
      "大模型与推理": "LLM & Reasoning",
      "多模态与视觉": "Multimodal & Vision",
      "Agent 与编排": "Agents & Orchestration",
      "训练与微调": "Training & Fine-Tuning",
      "AI 安全与对齐": "AI Safety & Alignment",
      "MCP 生态": "MCP Ecosystem",
      "开源框架与工具": "Frameworks & Tools",
      "检索与记忆": "RAG & Memory",
      "语音与音频": "Speech & Audio",
      "代码与工程": "Code & Engineering",
      "具身与机器人": "Embodied & Robotics",
      "科学计算": "AI for Science",
      "其他": "Other",
    };

    const isEn = () => state.langMode === "en";
    const localizeCat = cat => isEn() ? (CAT_EN_MAP[cat] || cat) : cat;
    const CHANNEL_EN_MAP = {
      "skills.sh": "skills.sh",
      "60天新锐": "Rising 60d",
      "官方生态": "Official Hub",
      "GitHub 社区": "GitHub",
      "MCP 生态": "MCP",
    };
    const localizeChannel = ch => isEn() ? (CHANNEL_EN_MAP[ch] || ch) : ch;

    function applyLangUI() {
      const en = isEn();
      document.documentElement.lang = en ? "en" : "zh-CN";
      const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

      setTxt("brandSub", en
        ? "Signals Across Time · Daily Index"
        : "Signals Across Time · 智讯雷达");
      setTxt("heroSub", en
        ? "Daily curated AI papers, Agent Skills & MCP ecosystem releases"
        : "每日精选前沿 AI 论文、Agent Skills 与 MCP 生态项目");
      if (searchInputEl) {
        searchInputEl.placeholder = en
          ? "Search today's papers, Agent Skills or MCP (e.g. reasoning / claude / mcp)..."
          : "搜索今日论文、Agent Skills 或 MCP（如 reasoning / claude / mcp）...";
      }
      setTxt("clearSearchBtn", en ? "Clear" : "清空");
      setTxt("heroMcpLabel", en ? "MCP Ecosystem" : "MCP 生态");
      setTxt("heroArchiveLabel", en ? "Archive" : "跨期检索");
      setTxt("tabMcpLabel", en ? "MCP Ecosystem" : "MCP 生态");

      setTxt("mobilePortalLabel", en ? "Menu" : "导航");
      setTxt("mobileArchiveTitle", en ? "Archive Search" : "跨期历史检索");
      setTxt("mobileArchiveSub", en ? "Search all historical editions" : "搜索全部历史快照");
      setTxt("mobileHomeTitle", en ? "Main Portal" : "主导航站");
      setTxt("mobileBlogTitle", en ? "Frieren Tech Blog" : "芙莉莲技术博客");
      setTxt("mobileRadarTitle", en ? "GitHub Radar" : "GitHub 趋势雷达");
      setTxt("mobileSecTitle", en ? "AI Security & CVE" : "AI 安全与 CVE 雷达");
      setTxt("mobileSpotTitle", en ? "Daily Spotlight" : "今日焦点");
      setTxt("mobileFeedTitle", en ? "AI Intelligence Feed" : "AI 情报索引");
      setTxt("mobileInsightsTitle", en ? "Data Insights" : "数据概览");
      setTxt("scrolledSpotLabel", en ? "Spotlight" : "今日焦点");
      setTxt("scrolledFeedLabel", en ? "AI Feed" : "情报索引");
      setTxt("scrolledInsightsLabel", en ? "Insights" : "数据概览");

      setTxt("spotlightLead", en
        ? "Highlighting today's top community-voted paper and fastest-growing open-source developer tool."
        : "从社区投票与开发者 Star 增速中提炼当日最值得精读的一篇前沿论文与一套高活跃开源工具。");

      setTxt("sortOptRank", en ? "Featured Rank" : "默认综合热度");
      setTxt("sortOptMetric", en ? "Most Upvoted / Starred" : "按赞数 / Star 降序");
      setTxt("sortOptRecent", en ? "Most Recent First" : "按最新日期优先");
      const activeSortText = {
        rank: en ? "Featured Rank" : "默认综合热度",
        metric: en ? "Most Upvoted / Starred" : "按赞数 / Star 降序",
        recent: en ? "Most Recent First" : "按最新日期优先",
      }[state.sort] || (en ? "Featured Rank" : "默认综合热度");
      setTxt("sortLabel", activeSortText);

      setTxt("activeFilterArchiveBtn", en ? "Search Archives" : "跨期归档搜索");
      setTxt("activeFilterClearBtn", en ? "Clear Filters" : "清空筛选");

      setTxt("kpiSubTotal", en ? "Curated papers & open-source tools today" : "今日精选论文与开源项目");
      setTxt("kpiSubCode", en ? "Papers with open-source code" : "论文附开源代码比例");
      setTxt("kpiSubUpvotes", en ? "Cumulative community upvotes" : "社区累计点赞关注");
      setTxt("kpiSubOverlap", en ? "Overlap with GitHub Trending" : "与 GitHub 热榜交集");
      setTxt("distEyebrow", en ? "Domain Distribution" : "领域热度分布");
      setTxt("openArchiveFromCardLabel", en ? "Search All Historical Archives" : "跨全部历史归档检索");

      setTxt("footerArchiveBtnLabel", en ? "⌕ Archive Search" : "⌕ 跨期历史检索");
      setTxt("footerTopBtnLabel", en ? "↑ Back to Top" : "↑ 回到顶部");
      setTxt("footerLinkHome", en ? "Main Portal ↗" : "主导航站 ↗");
      setTxt("footerLinkBlog", en ? "Tech Blog ↗" : "技术博客 ↗");
      setTxt("footerLinkRadar", en ? "GitHub Radar ↗" : "GitHub 雷达 ↗");
      setTxt("footerLinkContact", "Contact · liubojacob@gmail.com");

      setTxt("archiveModalTitle", en ? "Cross-Archive Search" : "跨期历史归档检索");
      if (archiveInput) {
        archiveInput.placeholder = en
          ? "Search across all editions (e.g. attention / claude / mcp / agent)..."
          : "输入中文或英文关键词（如 attention / claude / mcp / 安全）...";
      }
      setTxt("detailBackBtn", en ? "← Back to Archive Results" : "← 返回跨期检索结果");
      if (typeof syncBgmUI === "function") syncBgmUI();
    }

    function paperTitles(p) {
      const zh = p.title_zh || p.title;
      const en = p.title;
      if (state.langMode === "en") return { primary: en, secondary: "" };
      if (state.langMode === "zh") return { primary: zh, secondary: "" };
      return { primary: zh, secondary: zh !== en ? en : "" };
    }
    function paperSummary(p) {
      if (state.langMode === "en") return p.summary || p.abstract || "";
      return p.summary_zh || p.summary || p.abstract || "";
    }
    function repoDesc(r) {
      if (state.langMode === "en") return r.description || "";
      return r.description_zh || r.description || "";
    }

    function getListByTab(tabName) {
      if (!state.data) return [];
      return state.data[tabName] || [];
    }
    function getActiveList() { return getListByTab(state.tab); }

    function itemMatchesKeyword(item, tabName, kw) {
      if (!kw) return true;
      const hay = tabName === "papers"
        ? `${item.title} ${item.title_zh} ${item.summary} ${item.summary_zh} ${item.organization} ${(item.keywords || []).join(" ")} ${item.category} ${item.id}`
        : `${item.full_name} ${item.description} ${item.description_zh} ${item.language} ${(item.topics || []).join(" ")} ${item.category} ${item.source_channel || ""}`;
      return hay.toLowerCase().includes(kw);
    }

    function countKeywordMatches(tabName, rawKw = state.search) {
      const kw = String(rawKw || "").trim().toLowerCase();
      const list = getListByTab(tabName);
      if (!kw) return list.length;
      let n = 0;
      for (const item of list) {
        if (itemMatchesKeyword(item, tabName, kw)) n++;
      }
      return n;
    }

    function syncTabCounts() {
      if (!state.data) return;
      const pCnt = countKeywordMatches("papers");
      const sCnt = countKeywordMatches("skills");
      const mCnt = countKeywordMatches("mcp");
      document.getElementById("chipPapersCnt").textContent = pCnt;
      document.getElementById("chipSkillsCnt").textContent = sCnt;
      document.getElementById("chipMcpCnt").textContent = mCnt;
      document.getElementById("tabPapersCnt").textContent = pCnt;
      document.getElementById("tabSkillsCnt").textContent = sCnt;
      document.getElementById("tabMcpCnt").textContent = mCnt;
    }

    function pickBestTabForKeyword(rawKw) {
      const counts = [
        { tab: "papers", n: countKeywordMatches("papers", rawKw) },
        { tab: "skills", n: countKeywordMatches("skills", rawKw) },
        { tab: "mcp",    n: countKeywordMatches("mcp", rawKw) },
      ];
      const cur = counts.find(c => c.tab === state.tab);
      if (cur && cur.n > 0) return state.tab;
      counts.sort((a, b) => b.n - a.n);
      return counts[0].n > 0 ? counts[0].tab : state.tab;
    }

    function pickBestTabForCategory(catName) {
      const tabs = ["papers", "skills", "mcp"];
      const counts = tabs.map(tab => ({
        tab,
        n: getListByTab(tab).filter(it => it.category === catName).length
      }));
      const cur = counts.find(c => c.tab === state.tab);
      if (cur && cur.n > 0) return state.tab;
      counts.sort((a, b) => b.n - a.n);
      return counts[0].n > 0 ? counts[0].tab : state.tab;
    }

    function filterAndSort(list, tabName = state.tab) {
      const kw = state.search.trim().toLowerCase();
      const res = list.filter(item => {
        if (state.category !== "ALL" && item.category !== state.category) return false;
        if (tabName === "papers" && state.codeOnly && !item.has_code) return false;
        if (tabName !== "papers" && state.codeOnly && !item.on_trending) return false;
        return itemMatchesKeyword(item, tabName, kw);
      });

      if (state.sort === "metric") {
        res.sort((a, b) => tabName === "papers" ? (b.upvotes - a.upvotes) : (b.stars - a.stars));
      } else if (state.sort === "recent") {
        res.sort((a, b) => String(b.published_at || b.updated_at || "").localeCompare(String(a.published_at || a.updated_at || "")));
      } else {
        res.sort((a, b) => (a.rank || 999) - (b.rank || 999));
      }
      return res;
    }

    // =========================================================================
    // 3. Renderers (Marquee, Spotlight, Feed, Insights)
    // =========================================================================
    function renderMarquee(data) {
      const row1El = document.getElementById("marqueeRow1");
      const row2El = document.getElementById("marqueeRow2");
      if (!row1El || !row2El) return;

      const kws = (data.stats?.hot_keywords || []).map(k => ({ label: k.name, color: "#4C82C4", kind: "kw" }));
      const orgs = (data.stats?.top_orgs || []).map(o => ({ label: o.name, color: "#1A2639", kind: "org" }));
      const cats = (data.stats?.top_categories || []).map(c => ({ label: c.name, color: "#C29E5F", kind: "cat" }));

      const row1Base = [...kws.slice(0, 10), ...orgs.slice(0, 6)];
      const row2Base = [...cats, ...kws.slice(10), { label: "Claude Code", color: "#4C82C4", kind: "kw" }, { label: "MCP Server", color: "#1A2639", kind: "kw" }, { label: "SKILL.md", color: "#C29E5F", kind: "kw" }];

      const buildRow = arr => {
        const safeArr = arr.length ? arr : [{ label: "AI Agents", color: "#4C82C4", kind: "kw" }, { label: "Reasoning", color: "#1A2639", kind: "kw" }];
        const html = safeArr.map(item => `
          <button type="button" class="marquee-pill" data-marquee-q="${esc(item.label)}" data-marquee-kind="${esc(item.kind)}">
            <span class="marquee-dot" style="background:${safeColor(item.color)};"></span>
            <span>${esc(item.kind === "cat" ? localizeCat(item.label) : item.label)}</span>
          </button>
        `).join("");
        return html + html;
      };

      row1El.innerHTML = buildRow(row1Base);
      row2El.innerHTML = buildRow(row2Base);
    }

    function renderSpotlight(data) {
      if (!data) return;
      spotInspectMap = {};
      const topPaper = (data.papers || [])[0];
      const topSkill = (data.skills || [])[0] || (data.mcp || [])[0];
      const topRepoKind = (data.skills || [])[0] ? "skill" : "mcp";
      const box = document.getElementById("spotlightContent");
      let html = "";

      if (topPaper) {
        spotInspectMap["spot_paper"] = { type: "paper", item: topPaper };
        const t = paperTitles(topPaper);
        html += `
          <article class="spot-card" data-inspect="spot_paper" tabindex="0" role="button">
            <div>
              <div class="spot-top">
                <span class="spot-badge paper">AI Paper · #01</span>
                <span class="spot-metric">▲ ${fmt(topPaper.upvotes)} · arXiv:${esc(topPaper.id)}</span>
              </div>
              <h3 class="spot-title">${esc(t.primary)}</h3>
              ${t.secondary ? `<div class="spot-en-sub">${esc(t.secondary)}</div>` : ""}
              <p class="spot-summary">${esc(paperSummary(topPaper))}</p>
              ${(topPaper.keywords || []).length ? `<div class="card-keywords" style="margin-top:14px;margin-bottom:0;">${topPaper.keywords.slice(0, 3).map(k => `<span class="kw-chip">${esc(k)}</span>`).join("")}</div>` : ""}
            </div>
            <div>
              <div class="card-rule"></div>
              <div class="spot-foot">
                <span>${esc(topPaper.organization || localizeCat(topPaper.category))}${topPaper.has_code ? " · Open Code" : ""}</span>
                <span class="link-arrow-cta">${isEn() ? "Read Summary →" : "精读摘要 →"}</span>
              </div>
            </div>
          </article>
        `;
      }

      if (topSkill) {
        spotInspectMap["spot_skill"] = { type: "repo", repoKind: topRepoKind, item: topSkill };
        html += `
          <article class="spot-card" data-inspect="spot_skill" tabindex="0" role="button">
            <div>
              <div class="spot-top">
                <span class="spot-badge skill">${topRepoKind === "mcp" ? "MCP Server" : "Agent Skill"} · #01</span>
                <span class="spot-metric">★ ${fmtCompact(topSkill.stars)} · ${esc(topSkill.language)}</span>
              </div>
              <h3 class="spot-title">${esc(topSkill.full_name)}</h3>
              ${state.langMode === "bi" && topSkill.description_zh && topSkill.description_zh !== topSkill.description ? `<div class="spot-en-sub">${esc(topSkill.description)}</div>` : ""}
              <p class="spot-summary">${esc(repoDesc(topSkill))}</p>
              ${(topSkill.topics || []).length ? `<div class="card-keywords" style="margin-top:14px;margin-bottom:0;">${topSkill.topics.slice(0, 4).map(tp => `<span class="kw-chip">#${esc(tp)}</span>`).join("")}</div>` : ""}
            </div>
            <div style="display:flex;flex-direction:column;gap:14px;">
              <div class="cli-bar">
                <code class="cli-code">$ ${esc(topSkill.install_cmd)}</code>
                <button type="button" class="cli-copy" data-copy-text="${esc(topSkill.install_cmd)}">${isEn() ? "Copy Cmd" : "复制命令"}</button>
              </div>
              <div>
                <div class="card-rule"></div>
                <div class="spot-foot">
                  <span>${topSkill.on_trending ? "Trending · " : ""}${isEn() ? "Updated" : "更新于"} ${esc(topSkill.updated_at)}</span>
                  <span class="link-arrow-cta">${isEn() ? "View Details →" : "查看详情 →"}</span>
                </div>
              </div>
            </div>
          </article>
        `;
      }

      box.innerHTML = html;
    }

    function renderCategoryPills() {
      const list = getActiveList();
      const kw = state.search.trim().toLowerCase();
      const filteredBase = kw ? list.filter(it => itemMatchesKeyword(it, state.tab, kw)) : list;
      const counts = new Map();
      filteredBase.forEach(it => counts.set(it.category, (counts.get(it.category) || 0) + 1));
      const cats = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);

      if (state.category !== "ALL" && !counts.has(state.category)) {
        state.category = "ALL";
      }

      const pills = [{ name: "ALL", label: `${isEn() ? "All" : "全部"} (${filteredBase.length})` }, ...cats.map(([c, n]) => ({ name: c, label: `${localizeCat(c)} (${n})` }))];
      document.getElementById("catPills").innerHTML = pills.map(p => `
        <button type="button" class="cat-pill ${state.category === p.name ? "active" : ""}" data-cat="${esc(p.name)}">${esc(p.label)}</button>
      `).join("");
    }

    function updateActiveFilterBar(hitCount) {
      const bar = document.getElementById("activeFilterBar");
      const textEl = document.getElementById("activeFilterText");
      const archiveBtn = document.getElementById("activeFilterArchiveBtn");
      const kw = state.search.trim();
      const en = isEn();
      const parts = [];
      if (kw) parts.push(en ? `Query "${kw}"` : `关键词「${kw}」`);
      if (state.category !== "ALL") parts.push(en ? `Category "${localizeCat(state.category)}"` : `分类「${state.category}」`);
      if (state.codeOnly) parts.push(state.tab === "papers"
        ? (en ? "Open Code Only" : "仅看附开源代码")
        : (en ? "Trending Only" : "仅看 Trending 交集"));

      if (!parts.length) {
        bar.classList.remove("show");
        return;
      }

      textEl.textContent = en
        ? `Active Filter: ${parts.join(" · ")} — ${hitCount} matches`
        : `当前筛选：${parts.join(" · ")} — 命中 ${hitCount} 条`;
      archiveBtn.style.display = kw ? "inline-flex" : "none";
      bar.classList.add("show");
    }

    function renderFeed(animate = false) {
      const d = state.data;
      if (!d) return;

      feedInspectMap = {};
      syncTabCounts();

      const en = isEn();
      const meta = {
        papers: {
          kicker: "02 · HuggingFace Daily Papers",
          heading: "AI Papers",
          script: state.langMode === "en" ? "Research Frontier" : (state.langMode === "zh" ? "Chinese Digest" : "Bilingual Intelligence"),
          codeLabel: en ? "Open Code Only" : "仅看附开源代码"
        },
        skills: {
          kicker: "02 · GitHub Agent Skills",
          heading: "Agent Skills",
          script: "Crafted Workflows",
          codeLabel: en ? "Trending Only" : "仅看 Trending 交集"
        },
        mcp: {
          kicker: "02 · Model Context Protocol",
          heading: "MCP Ecosystem",
          script: "Tools & Bridges",
          codeLabel: en ? "Trending Only" : "仅看 Trending 交集"
        },
      }[state.tab];

      document.getElementById("feedKicker").textContent = meta.kicker;
      document.getElementById("feedHeading").textContent = meta.heading;
      document.getElementById("feedSubScript").textContent = meta.script;
      const codeBtn = document.getElementById("codeOnlyBtn");
      codeBtn.textContent = meta.codeLabel;
      codeBtn.classList.toggle("active", state.codeOnly);

      renderCategoryPills();

      const list = filterAndSort(getActiveList(), state.tab);
      updateActiveFilterBar(list.length);

      const grid = document.getElementById("bentoGrid");
      if (animate) {
        grid.classList.remove("slide-fade-run");
        void grid.offsetWidth;
        grid.classList.add("slide-fade-run");
      }

      if (!list.length) {
        const kw = state.search.trim();
        const otherTabHint = kw ? ["papers", "skills", "mcp"]
          .filter(t => t !== state.tab)
          .map(t => ({ t, n: countKeywordMatches(t, kw) }))
          .filter(x => x.n > 0) : [];
        const labelMap = { papers: "AI Papers", skills: "Agent Skills", mcp: en ? "MCP Ecosystem" : "MCP 生态" };

        grid.innerHTML = `
          <div class="empty-state">
            <div class="empty-state-title">${en ? "No matching entries in this section" : "当前板块未找到匹配条目"}</div>
            <div>${otherTabHint.length
              ? (en
                  ? `Matches found in other sections: ${otherTabHint.map(x => `${labelMap[x.t]} (${x.n})`).join(", ")}. Switch below or search all archives.`
                  : `其他板块有匹配结果：${otherTabHint.map(x => `${labelMap[x.t]} (${x.n})`).join("、")}，点击下方一键切换或跨历史归档检索。`)
              : (en
                  ? `Clear filters, switch sections, or search across all ${state.dates.length || 1} archived editions.`
                  : `可以清空搜索词、切换板块，或跨全部 ${state.dates.length || 1} 期历史快照进行检索。`)}</div>
            <div class="empty-state-actions">
              ${otherTabHint.map(x => `<button type="button" class="filter-mini-btn" data-switch-tab="${x.t}">${en ? "Switch to" : "切换到"} ${labelMap[x.t]} (${x.n})</button>`).join("")}
              <button type="button" class="wipe-btn on-light sm" data-action="open-archive"><span>${en ? "Search Archives" : "跨期历史检索"}</span></button>
              <button type="button" class="filter-mini-btn" data-action="reset-filters">${en ? "Reset Filters" : "重置全部筛选"}</button>
            </div>
          </div>
        `;
        refreshScrollMetrics();
        return;
      }

      if (state.tab === "papers") {
        grid.innerHTML = list.map((p, i) => {
          const key = `p_${i}`;
          feedInspectMap[key] = { type: "paper", item: p };
          const t = paperTitles(p);
          return `
            <article class="bento-card" data-inspect="${key}" tabindex="0" role="button">
              <div>
                <div class="card-top-row">
                  <div class="card-num-group">
                    <span class="card-index-num">${String(p.rank ?? (i + 1)).padStart(2, "0")}</span>
                    <span class="cat-tag">${esc(localizeCat(p.category))}</span>
                    ${p.has_code ? `<span class="code-tag">Open Code</span>` : ""}
                  </div>
                  <div class="card-stat-pills">
                    <span>▲ ${fmt(p.upvotes)}</span>
                    ${p.comments ? `<span>💬 ${fmt(p.comments)}</span>` : ""}
                  </div>
                </div>
                <h3 class="card-title">${esc(t.primary)}</h3>
                ${t.secondary ? `<div class="card-title-alt">${esc(t.secondary)}</div>` : ""}
                <p class="card-desc">${esc(paperSummary(p))}</p>
              </div>
              <div>
                ${(p.keywords || []).length ? `<div class="card-keywords">${p.keywords.slice(0, 4).map(k => `<span class="kw-chip">${esc(k)}</span>`).join("")}</div>` : ""}
                <div class="card-rule"></div>
                <div class="card-foot">
                  <span class="card-meta-left">${esc(p.organization || (p.authors || [])[0] || "arXiv")} · ${esc(p.id)}</span>
                  <span class="link-arrow-cta">${en ? "Inspect →" : "翻阅详情 →"}</span>
                </div>
              </div>
            </article>
          `;
        }).join("");
      } else {
        const currentRepoKind = state.tab === "mcp" ? "mcp" : "skill";
        grid.innerHTML = list.map((r, i) => {
          const key = `r_${i}`;
          feedInspectMap[key] = { type: "repo", repoKind: currentRepoKind, item: r };
          return `
            <article class="bento-card" data-inspect="${key}" tabindex="0" role="button">
              <div>
                <div class="card-top-row">
                  <div class="card-num-group">
                    <span class="card-index-num">${String(r.rank ?? (i + 1)).padStart(2, "0")}</span>
                    <span class="cat-tag">${esc(localizeCat(r.category))}</span>
                    ${r.source_channel && r.source_channel !== "MCP 生态" ? `<span class="code-tag">${esc(localizeChannel(r.source_channel))}</span>` : ""}
                    ${r.on_trending ? `<span class="trending-tag">Trending</span>` : ""}
                  </div>
                  <div class="card-stat-pills">
                    <span>★ ${fmtCompact(r.stars)}</span>
                    <span>⑂ ${fmtCompact(r.forks)}</span>
                  </div>
                </div>
                <h3 class="card-title">${esc(r.full_name)}</h3>
                ${state.langMode === "bi" && r.description_zh && r.description_zh !== r.description ? `<div class="card-title-alt">${esc(r.description)}</div>` : ""}
                <p class="card-desc">${esc(repoDesc(r))}</p>
              </div>
              <div>
                ${(r.topics || []).length ? `<div class="card-keywords">${r.topics.slice(0, 4).map(t => `<span class="kw-chip">#${esc(t)}</span>`).join("")}</div>` : ""}
                <div class="card-rule"></div>
                <div class="card-foot">
                  <span class="card-meta-left">
                    <span class="marquee-dot" style="background:${safeColor(r.language_color, "#4C82C4")};"></span>
                    <span>${esc(r.language)} · ${en ? "Updated" : "更新于"} ${esc(r.updated_at)}</span>
                  </span>
                  <span class="link-arrow-cta">${en ? "View Details →" : "查看详情 →"}</span>
                </div>
              </div>
            </article>
          `;
        }).join("");
      }

      refreshScrollMetrics();
    }

    function renderInsights(data) {
      const s = data.stats || {};
      const totalItems = (s.papers_count || 0) + (s.skills_count || 0) + (s.mcp_count || 0);
      document.getElementById("kpiTotalNum").textContent = `${totalItems}+`;
      document.getElementById("kpiCodeRatio").textContent = `${s.papers_code_ratio || 0}%`;
      document.getElementById("kpiUpvotes").textContent = fmtCompact(s.papers_upvotes_sum || 0);
      document.getElementById("kpiTrendingOverlap").textContent = String(s.trending_overlap_count || 0);

      const topCats = (s.top_categories || []).slice(0, 5);
      const maxCnt = Math.max(1, ...topCats.map(c => c.count));
      const en = isEn();
      if (topCats.length) {
        const c0 = localizeCat(topCats[0].name);
        const c1 = topCats[1] ? localizeCat(topCats[1].name) : "";
        document.getElementById("briefingTitle").textContent = en
          ? `Today's momentum centers on ${c0}${c1 ? ` and ${c1}` : ""}, spanning ${totalItems} curated updates.`
          : `今日焦点集中在「${topCats[0].name}」${topCats[1] ? `与「${topCats[1].name}」` : ""}，覆盖 ${totalItems} 项前沿动态。`;
      }
      document.getElementById("catBars").innerHTML = topCats.map(c => {
        const pct = Math.max(12, Math.round((c.count / maxCnt) * 100));
        return `
          <div class="cat-bar-row">
            <span>${esc(localizeCat(c.name))}</span>
            <div class="cat-bar-track"><div class="cat-bar-fill" style="width:${pct}%;"></div></div>
            <span style="text-align:right;font-family:var(--font-mono);">${c.count}</span>
          </div>
        `;
      }).join("");
    }

    function renderAll(animateFeed = false) {
      const d = state.data;
      if (!d) return;
      document.getElementById("dateLabel").textContent = d.date || "latest";
      syncTabCounts();
      renderMarquee(d);
      renderSpotlight(d);
      renderFeed(animateFeed);
      renderInsights(d);
      observeReveals();
      refreshScrollMetrics();
    }

    // =========================================================================
    // 4. Detail Modal & Cross-Archive Search Modal (Seamless Handoff)
    // =========================================================================
    const detailModal = document.getElementById("detailModal");
    const detailBackWrap = document.getElementById("detailBackWrap");
    const detailBackBtn = document.getElementById("detailBackBtn");
    const archiveModal = document.getElementById("archiveModal");
    const archiveInput = document.getElementById("archiveSearchInput");
    const archiveResults = document.getElementById("archiveResults");
    const archiveStatus = document.getElementById("archiveStatus");
    let archiveHitMap = {};

    function syncBodyScrollLock() {
      const anyOpen = detailModal.classList.contains("open") || archiveModal.classList.contains("open");
      if (anyOpen) {
        if (!document.documentElement.classList.contains("modal-locked")) {
          const sbw = window.innerWidth - document.documentElement.clientWidth;
          document.documentElement.classList.add("modal-locked");
          if (sbw > 0) document.body.style.paddingRight = sbw + "px";
        }
      } else {
        document.documentElement.classList.remove("modal-locked");
        document.body.style.paddingRight = "";
      }
    }

    function openDetail(entry, { fromArchive = false, triggerEl = null } = {}) {
      if (!entry) return;
      currentDetailEntry = entry;
      detailOpenedFromArchive = Boolean(fromArchive);
      if (!fromArchive) lastModalTrigger = triggerEl || document.activeElement;
      detailBackWrap.style.display = detailOpenedFromArchive ? "block" : "none";

      const en = isEn();
      const badgesEl = document.getElementById("modalBadges");
      const title1El = document.getElementById("modalTitlePrimary");
      const title2El = document.getElementById("modalTitleSecondary");
      const bodyEl = document.getElementById("modalBody");
      const datePill = entry.date ? `<span class="cat-tag">${en ? "Archive" : "归档"} ${esc(entry.date)}</span>` : "";

      if (entry.type === "paper") {
        const p = entry.item;
        const bibtex = `@article{arxiv${String(p.id || "").replace(/[^0-9]/g, "")},\n  title={${p.title}},\n  author={${(p.authors || ["Unknown"]).join(" and ")}},\n  year={${(p.published_at || "2026").slice(0, 4)}},\n  eprint={${p.id}},\n  archivePrefix={arXiv}\n}`;
        badgesEl.innerHTML = `
          <span class="spot-badge paper">AI Paper${p.rank != null ? ` · #${esc(p.rank)}` : ""}</span>
          ${datePill}
          <span class="cat-tag">${esc(localizeCat(p.category))}</span>
          <span class="cat-tag">▲ ${fmt(p.upvotes)} Upvotes</span>
          ${p.has_code ? `<span class="code-tag">${en ? "Open Code" : "含开源代码"}</span>` : ""}
        `;
        const t = paperTitles(p);
        title1El.textContent = t.primary;
        title2El.textContent = t.secondary || `arXiv:${p.id} · ${p.organization || p.source}`;

        const pdfUrl = safeUrl(p.pdf_url);
        const arxivUrl = safeUrl(p.arxiv_url);
        const hfUrl = safeUrl(p.hf_url);
        const ghUrl = safeUrl(p.github_url);
        const projUrl = safeUrl(p.project_url);

        bodyEl.innerHTML = `
          ${!en && p.summary_zh ? `<div class="modal-section-label">中文核心速览</div><div class="modal-prose">${esc(p.summary_zh)}</div>` : ""}
          ${state.langMode !== "zh" || !p.summary_zh ? `<div class="modal-section-label">${en ? "Original Abstract" : "Original Abstract · 英文原版摘要"}</div><div class="modal-prose">${esc(p.abstract || p.summary)}</div>` : ""}
          <div class="modal-section-label">${en ? "Authors & Affiliation" : "作者与机构"}</div>
          <div style="font-size:13.5px;color:var(--navy-soft);line-height:1.6;">
            ${esc((p.authors || []).join(en ? ", " : "、") || (en ? "Unknown" : "未知"))}${p.author_count > 5 ? (en ? ` + ${p.author_count - 5} more` : ` 等 ${p.author_count} 位作者`) : ""}
            ${p.organization ? ` · <strong style="color:var(--navy);">${esc(p.organization)}</strong>` : ""}
          </div>
          <div class="modal-section-label">${en ? "Quick Citation (BibTeX)" : "一键引用 (BibTeX)"}</div>
          <div class="modal-code-box">
            <pre style="margin:0;white-space:pre-wrap;font-size:11.5px;">${esc(bibtex)}</pre>
            <button type="button" class="copy-mini-btn" data-copy-text="${esc(bibtex)}">${en ? "Copy BibTeX" : "复制 BibTeX"}</button>
          </div>
          <div class="modal-actions">
            ${pdfUrl ? `<a class="modal-link-btn primary" href="${esc(pdfUrl)}" target="_blank" rel="noopener noreferrer">${en ? "Read PDF ↗" : "阅读 PDF ↗"}</a>` : ""}
            ${arxivUrl ? `<a class="modal-link-btn" href="${esc(arxivUrl)}" target="_blank" rel="noopener noreferrer">${en ? "arXiv Page ↗" : "arXiv 原页 ↗"}</a>` : ""}
            ${hfUrl ? `<a class="modal-link-btn" href="${esc(hfUrl)}" target="_blank" rel="noopener noreferrer">${en ? "HF Discussion ↗" : "HF 讨论页 ↗"}</a>` : ""}
            ${ghUrl ? `<a class="modal-link-btn" href="${esc(ghUrl)}" target="_blank" rel="noopener noreferrer">${en ? "GitHub Code ↗" : "GitHub 源码 ↗"}</a>` : ""}
            ${projUrl ? `<a class="modal-link-btn" href="${esc(projUrl)}" target="_blank" rel="noopener noreferrer">${en ? "Project Page ↗" : "项目主页 ↗"}</a>` : ""}
          </div>
        `;
      } else {
        const r = entry.item;
        const isMcp = entry.repoKind === "mcp" || r.category === "MCP 生态";
        badgesEl.innerHTML = `
          <span class="spot-badge skill">${isMcp ? "MCP Server" : "Agent Skill"}${r.rank != null ? ` · #${esc(r.rank)}` : ""}</span>
          ${datePill}
          ${r.source_channel && r.source_channel !== "MCP 生态" ? `<span class="code-tag">${esc(localizeChannel(r.source_channel))}</span>` : ""}
          <span class="cat-tag">${esc(r.language)}</span>
          <span class="cat-tag">★ ${fmt(r.stars)}</span>
          <span class="cat-tag">⑂ ${fmt(r.forks)}</span>
          ${r.on_trending ? `<span class="trending-tag">Trending</span>` : ""}
        `;
        title1El.textContent = r.full_name;
        title2El.textContent = `${en ? "Last active: " : "最近活跃："}${r.updated_at || (en ? "Recently" : "近期")}`;

        const ghUrl = safeUrl(r.url);
        const homeUrl = safeUrl(r.homepage);

        bodyEl.innerHTML = `
          ${!en && r.description_zh ? `<div class="modal-section-label">中文简介</div><div class="modal-prose">${esc(r.description_zh)}</div>` : ""}
          ${state.langMode !== "zh" || !r.description_zh ? `<div class="modal-section-label">Original Description</div><div class="modal-prose">${esc(r.description)}</div>` : ""}
          <div class="modal-section-label">${en ? "Quick Install / Clone Command" : "快捷安装 / 克隆命令"}</div>
          <div class="modal-code-box">
            <code>${esc(r.install_cmd)}</code>
            <button type="button" class="copy-mini-btn" data-copy-text="${esc(r.install_cmd)}">${en ? "Copy Cmd" : "复制命令"}</button>
          </div>
          ${r.install_cmd !== r.clone_cmd ? `
          <div class="modal-code-box" style="margin-top:8px;">
            <code>${esc(r.clone_cmd)}</code>
            <button type="button" class="copy-mini-btn" data-copy-text="${esc(r.clone_cmd)}">${en ? "Copy Clone" : "复制 Clone"}</button>
          </div>` : ""}
          <div class="modal-actions">
            ${ghUrl ? `<a class="modal-link-btn primary" href="${esc(ghUrl)}" target="_blank" rel="noopener noreferrer">${en ? "Open GitHub Repo ↗" : "前往 GitHub 仓库 ↗"}</a>` : ""}
            ${homeUrl ? `<a class="modal-link-btn" href="${esc(homeUrl)}" target="_blank" rel="noopener noreferrer">${en ? "Docs / Homepage ↗" : "官方文档 / 主页 ↗"}</a>` : ""}
          </div>
        `;
      }

      const cardEl = document.getElementById("detailModalCard");
      if (cardEl) cardEl.scrollTop = 0;

      detailModal.classList.add("open");
      detailModal.setAttribute("aria-hidden", "false");
      if (fromArchive) {
        archiveModal.classList.remove("open");
        archiveModal.setAttribute("aria-hidden", "true");
      }
      syncBodyScrollLock();
      requestAnimationFrame(() => {
        document.getElementById("closeDetailModal")?.focus({ preventScroll: true });
      });
    }

    function closeDetail({ restoreArchive = true } = {}) {
      if (!detailModal.classList.contains("open")) return;
      const shouldReturn = restoreArchive && detailOpenedFromArchive;
      detailOpenedFromArchive = false;

      if (shouldReturn) {
        archiveModal.classList.add("open");
        archiveModal.setAttribute("aria-hidden", "false");
        detailModal.classList.remove("open");
        detailModal.setAttribute("aria-hidden", "true");
        syncBodyScrollLock();
        requestAnimationFrame(() => archiveInput.focus({ preventScroll: true }));
        return;
      }

      detailModal.classList.remove("open");
      detailModal.setAttribute("aria-hidden", "true");
      syncBodyScrollLock();
      if (lastModalTrigger && typeof lastModalTrigger.focus === "function") {
        lastModalTrigger.focus({ preventScroll: true });
        lastModalTrigger = null;
      }
    }

    async function loadAllArchives() {
      if (state.data?.date) archiveCache[state.data.date] = state.data;
      const dates = state.dates.filter(isValidDate);
      const missing = dates.filter(dt => !archiveCache[dt]);
      if (missing.length) {
        await Promise.all(missing.map(async dt => {
          try {
            const res = await fetch(`./data/archive/${encodeURIComponent(dt)}.json`, { cache: "no-cache" });
            if (res.ok) archiveCache[dt] = await res.json();
          } catch {}
        }));
      }
      return dates.map(dt => archiveCache[dt]).filter(Boolean);
    }

    async function runArchiveSearch(rawKw) {
      const mySeq = ++archiveSearchSeq;
      const kw = String(rawKw || "").trim().toLowerCase();
      archiveHitMap = {};

      const en = isEn();
      if (!kw) {
        archiveStatus.textContent = en
          ? `${state.dates.length || 1} archived editions indexed · Enter a keyword to search`
          : `已收录 ${state.dates.length || 1} 期归档快照 · 请输入关键词开始跨期检索`;
        archiveResults.innerHTML = `<div style="text-align:center;padding:30px;color:var(--navy-muted);font-size:13.5px;">${en
          ? "Search by paper title, arXiv ID, repository name, or topic tag."
          : "支持按中文译名、英文标题、arXiv ID、仓库名或领域标签检索。"}</div>`;
        return;
      }

      archiveStatus.textContent = en ? "Searching all historical archives..." : "正在检索全部历史归档...";
      const snaps = await loadAllArchives();
      if (mySeq !== archiveSearchSeq) return;

      const seen = new Map();
      for (const snap of snaps) {
        const dt = snap.date || "";
        for (const p of (snap.papers || [])) {
          const hay = `${p.title} ${p.title_zh} ${p.summary} ${p.summary_zh} ${p.id} ${(p.keywords || []).join(" ")} ${p.organization || ""}`.toLowerCase();
          if (hay.includes(kw) && !seen.has("p:" + p.id)) {
            seen.set("p:" + p.id, { type: "paper", item: p, date: dt });
          }
        }
        for (const r of (snap.skills || [])) {
          const hay = `${r.full_name} ${r.description} ${r.description_zh} ${(r.topics || []).join(" ")} ${r.language || ""}`.toLowerCase();
          if (hay.includes(kw) && !seen.has("r:" + r.full_name.toLowerCase())) {
            seen.set("r:" + r.full_name.toLowerCase(), { type: "repo", repoKind: "skill", item: r, date: dt });
          }
        }
        for (const r of (snap.mcp || [])) {
          const hay = `${r.full_name} ${r.description} ${r.description_zh} ${(r.topics || []).join(" ")} ${r.language || ""}`.toLowerCase();
          if (hay.includes(kw) && !seen.has("r:" + r.full_name.toLowerCase())) {
            seen.set("r:" + r.full_name.toLowerCase(), { type: "repo", repoKind: "mcp", item: r, date: dt });
          }
        }
      }

      const hits = Array.from(seen.values()).slice(0, 60);
      archiveStatus.textContent = en
        ? `Scanned ${snaps.length} archive editions · ${hits.length} deduplicated results`
        : `已扫描 ${snaps.length} 期归档 · 命中 ${hits.length} 条去重结果`;
      if (!hits.length) {
        archiveResults.innerHTML = `<div style="text-align:center;padding:30px;color:var(--navy-muted);">${en
          ? `No matches found for "${esc(rawKw.trim())}" across all archived editions.`
          : `所有历史归档中均未找到与「${esc(rawKw.trim())}」匹配的条目。`}</div>`;
        return;
      }

      archiveResults.innerHTML = hits.map((h, i) => {
        const k = `ah_${i}`;
        archiveHitMap[k] = h;
        const isPaper = h.type === "paper";
        const badgeText = isPaper ? "AI Paper" : (h.repoKind === "mcp" ? "MCP Server" : "Agent Skill");
        const title = isPaper ? paperTitles(h.item).primary : h.item.full_name;
        const desc = isPaper ? paperSummary(h.item) : repoDesc(h.item);
        return `
          <div class="archive-hit" data-archive-hit="${k}" tabindex="0" role="button">
            <div style="display:flex;justify-content:space-between;gap:10px;align-items:center;margin-bottom:6px;">
              <span class="spot-badge ${isPaper ? "paper" : "skill"}">${esc(badgeText)}</span>
              <span style="font-family:var(--font-mono);font-size:11px;color:var(--navy-muted);">${esc(h.date)}</span>
            </div>
            <div style="font-weight:600;font-size:14.5px;color:var(--navy);">${esc(title)}</div>
            <div style="font-size:12.5px;color:var(--navy-soft);margin-top:4px;line-height:1.55;">${esc(String(desc || "").slice(0, 140))}</div>
          </div>
        `;
      }).join("");
    }

    function openArchiveModal(initialKw = state.search) {
      lastModalTrigger = document.activeElement;
      detailOpenedFromArchive = false;
      archiveInput.value = initialKw || "";
      archiveModal.classList.add("open");
      archiveModal.setAttribute("aria-hidden", "false");
      syncBodyScrollLock();
      requestAnimationFrame(() => archiveInput.focus({ preventScroll: true }));
      runArchiveSearch(archiveInput.value);
    }

    function closeArchiveModal() {
      if (!archiveModal.classList.contains("open")) return;
      archiveModal.classList.remove("open");
      archiveModal.setAttribute("aria-hidden", "true");
      syncBodyScrollLock();
      if (lastModalTrigger && typeof lastModalTrigger.focus === "function") {
        lastModalTrigger.focus({ preventScroll: true });
        lastModalTrigger = null;
      }
    }

    // =========================================================================
    // 5. Edition Loader, Dropdowns & Event Wiring
    // =========================================================================
    function renderDateMenu() {
      const validDates = state.dates.filter(isValidDate);
      const en = isEn();
      document.getElementById("dateMenu").innerHTML = validDates.map((dt, idx) => `
        <button type="button" class="date-item ${dt === state.selectedDate ? "active" : ""}" data-pick-date="${esc(dt)}">
          <span>${esc(dt)}</span>
          <span style="font-size:10px;opacity:0.75;">${idx === 0 ? (en ? "Latest" : "最新") : (en ? "Archive" : "归档")}</span>
        </button>
      `).join("");
    }

    async function loadEdition(dateStr = "latest") {
      const reqId = ++editionReqSeq;
      const safeDate = dateStr === "latest" || isValidDate(dateStr) ? dateStr : "latest";

      if (safeDate !== "latest" && archiveCache[safeDate]) {
        state.data = archiveCache[safeDate];
        state.selectedDate = state.data.date || safeDate;
        renderDateMenu();
        renderAll(true);
        return;
      }

      const dateLabelEl = document.getElementById("dateLabel");
      const prevLabel = dateLabelEl.textContent;
      dateLabelEl.textContent = "加载中...";

      try {
        const url = safeDate === "latest" ? "./data/latest.json" : `./data/archive/${encodeURIComponent(safeDate)}.json`;
        const res = await fetch(url, { cache: "no-cache" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        (data.papers || []).forEach((p, idx) => { if (p.rank == null) p.rank = idx + 1; });
        (data.skills || []).forEach((r, idx) => { if (r.rank == null) r.rank = idx + 1; });
        (data.mcp || []).forEach((r, idx) => { if (r.rank == null) r.rank = idx + 1; });
        if (reqId !== editionReqSeq) return;
        state.data = data;
        state.selectedDate = data.date || safeDate;
        if (data.date) archiveCache[data.date] = data;
        renderDateMenu();
        renderAll(true);
      } catch (err) {
        if (reqId !== editionReqSeq) return;
        dateLabelEl.textContent = state.data?.date || prevLabel || "latest";
        if (!state.data) throw err;
      }
    }

    const dateDropdown = document.getElementById("dateDropdown");
    const dateBtn = document.getElementById("dateBtn");
    const sortDropdown = document.getElementById("sortDropdown");
    const sortBtn = document.getElementById("sortBtn");
    const sortLabel = document.getElementById("sortLabel");
    const sortMenu = document.getElementById("sortMenu");
    const mobilePortalDropdown = document.getElementById("mobilePortalDropdown");
    const mobilePortalBtn = document.getElementById("mobilePortalBtn");

    let dropdownOpenY = 0;
    let ddTouch = null;
    let ddTouchInScrollable = false;

    function getOpenDropdown() {
      for (const dd of [dateDropdown, sortDropdown, mobilePortalDropdown]) {
        if (dd?.classList.contains("open")) return dd;
      }
      return null;
    }

    function closeAllDropdowns(except = null) {
      ddTouch = null;
      ddTouchInScrollable = false;
      for (const [dd, btn] of [
        [dateDropdown, dateBtn],
        [sortDropdown, sortBtn],
        [mobilePortalDropdown, mobilePortalBtn],
      ]) {
        if (dd && dd !== except) {
          dd.classList.remove("open");
          if (btn) btn.setAttribute("aria-expanded", "false");
        }
      }
    }

    function switchTab(tabName, { targetCategory = "ALL", keepCodeOnly = false, animate = true } = {}) {
      if (!["papers", "skills", "mcp"].includes(tabName)) return;
      state.tab = tabName;
      state.category = targetCategory;
      if (!keepCodeOnly) state.codeOnly = false;
      document.querySelectorAll("[data-view-tab]").forEach(b => b.classList.toggle("active", b.dataset.viewTab === tabName));
      document.querySelectorAll("[data-mode-tab]").forEach(b => b.classList.toggle("active", b.dataset.modeTab === tabName));
      renderFeed(animate);
    }

    function scrollToSection(id) {
      const target = document.getElementById(id);
      if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
    }

    document.querySelectorAll("[data-lang-mode]").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.langMode === state.langMode);
      btn.addEventListener("click", () => {
        if (state.langMode === btn.dataset.langMode) return;
        state.langMode = btn.dataset.langMode;
        try { localStorage.setItem("ai_radar_lang", state.langMode); } catch {}
        document.querySelectorAll("[data-lang-mode]").forEach(b => b.classList.toggle("active", b === btn));
        applyLangUI();
        renderDateMenu();
        if (state.data) {
          renderMarquee(state.data);
          renderSpotlight(state.data);
          renderFeed(true);
          renderInsights(state.data);
        }
        if (detailModal.classList.contains("open") && currentDetailEntry) {
          openDetail(currentDetailEntry, { fromArchive: detailOpenedFromArchive });
        }
        if (archiveModal.classList.contains("open")) {
          runArchiveSearch(archiveInput.value);
        }
      });
    });

    dateBtn.addEventListener("click", e => {
      e.stopPropagation();
      closeAllDropdowns(dateDropdown);
      const open = dateDropdown.classList.toggle("open");
      if (open) dropdownOpenY = window.scrollY;
      dateBtn.setAttribute("aria-expanded", String(open));
    });
    document.getElementById("dateMenu").addEventListener("click", e => {
      const btn = e.target.closest("[data-pick-date]");
      if (!btn) return;
      closeAllDropdowns();
      loadEdition(btn.dataset.pickDate);
    });

    sortBtn.addEventListener("click", e => {
      e.stopPropagation();
      closeAllDropdowns(sortDropdown);
      const open = sortDropdown.classList.toggle("open");
      if (open) dropdownOpenY = window.scrollY;
      sortBtn.setAttribute("aria-expanded", String(open));
    });
    sortMenu.addEventListener("click", e => {
      const opt = e.target.closest("[data-sort-val]");
      if (!opt) return;
      state.sort = opt.dataset.sortVal;
      sortLabel.textContent = opt.querySelector("span")?.textContent || opt.textContent.trim();
      sortMenu.querySelectorAll("[data-sort-val]").forEach(o => o.classList.toggle("active", o === opt));
      closeAllDropdowns();
      renderFeed(true);
    });

    mobilePortalBtn?.addEventListener("click", e => {
      e.stopPropagation();
      closeAllDropdowns(mobilePortalDropdown);
      const open = mobilePortalDropdown.classList.toggle("open");
      if (open) dropdownOpenY = window.scrollY;
      mobilePortalBtn.setAttribute("aria-expanded", String(open));
    });

    document.getElementById("mobileArchiveBtn")?.addEventListener("click", () => {
      closeAllDropdowns();
      openArchiveModal(state.search);
    });
    document.getElementById("openArchiveHeaderBtn").addEventListener("click", () => openArchiveModal(state.search));
    document.getElementById("openArchiveSearchBtn").addEventListener("click", () => openArchiveModal(state.search));
    document.getElementById("openArchiveFromCard").addEventListener("click", () => openArchiveModal(state.search));

    document.addEventListener("click", () => closeAllDropdowns());
    window.addEventListener("scroll", () => {
      if (getOpenDropdown() && !ddTouchInScrollable && Math.abs(window.scrollY - dropdownOpenY) >= 8) {
        closeAllDropdowns();
      }
    }, { passive: true });
    document.addEventListener("touchstart", e => {
      const openDd = getOpenDropdown();
      if (!openDd || e.touches.length !== 1) return;
      const t = e.touches[0];
      if (openDd.contains(e.target)) {
        const menuEl = e.target.closest(".date-menu, .sort-menu, .portal-menu");
        ddTouchInScrollable = Boolean(menuEl && menuEl.scrollHeight > menuEl.clientHeight + 2);
        ddTouch = null;
      } else {
        ddTouchInScrollable = false;
        ddTouch = { x: t.clientX, y: t.clientY };
      }
    }, { passive: true });
    document.addEventListener("touchmove", e => {
      if (!ddTouch || e.touches.length !== 1) return;
      if (!getOpenDropdown()) {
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

    document.querySelectorAll("[data-view-tab]").forEach(btn => {
      btn.addEventListener("click", () => switchTab(btn.dataset.viewTab));
    });
    document.querySelectorAll("[data-mode-tab]").forEach(btn => {
      btn.addEventListener("click", () => {
        switchTab(btn.dataset.modeTab);
        scrollToSection("radarFeed");
      });
    });
    document.querySelectorAll("[data-jump-tab]").forEach(link => {
      link.addEventListener("click", e => {
        e.preventDefault();
        switchTab(link.dataset.jumpTab);
        scrollToSection("radarFeed");
      });
    });
    document.querySelectorAll("[data-nav-scroll]").forEach(link => {
      link.addEventListener("click", e => {
        e.preventDefault();
        closeAllDropdowns();
        scrollToSection(link.dataset.navScroll);
      });
    });

    document.getElementById("catPills").addEventListener("click", e => {
      const btn = e.target.closest("[data-cat]");
      if (!btn) return;
      state.category = btn.dataset.cat;
      renderFeed(true);
    });

    document.getElementById("codeOnlyBtn").addEventListener("click", () => {
      state.codeOnly = !state.codeOnly;
      renderFeed(true);
    });

    let liveSearchTimer = null;
    searchInputEl.addEventListener("input", e => {
      state.search = e.target.value;
      clearSearchBtn.classList.toggle("show", Boolean(state.search.trim()));
      clearTimeout(liveSearchTimer);
      liveSearchTimer = setTimeout(() => renderFeed(false), 110);
    });

    function submitHeroSearch() {
      clearTimeout(liveSearchTimer);
      const kw = state.search.trim();
      if (!kw) {
        openArchiveModal("");
        return;
      }
      const bestTab = pickBestTabForKeyword(kw);
      if (bestTab !== state.tab) {
        switchTab(bestTab, { targetCategory: "ALL", animate: true });
      } else {
        renderFeed(true);
      }
      scrollToSection("radarFeed");
    }

    document.getElementById("heroSearchForm").addEventListener("submit", e => {
      e.preventDefault();
      submitHeroSearch();
    });

    function clearAllFilters() {
      clearTimeout(liveSearchTimer);
      state.search = "";
      state.category = "ALL";
      state.codeOnly = false;
      searchInputEl.value = "";
      clearSearchBtn.classList.remove("show");
      renderFeed(true);
    }
    clearSearchBtn.addEventListener("click", clearAllFilters);
    document.getElementById("activeFilterClearBtn").addEventListener("click", clearAllFilters);
    document.getElementById("activeFilterArchiveBtn").addEventListener("click", () => openArchiveModal(state.search));
    document.getElementById("footerArchiveBtn")?.addEventListener("click", () => openArchiveModal(""));
    document.getElementById("footerTopBtn")?.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

    document.getElementById("closeDetailModal").addEventListener("click", () => closeDetail({ restoreArchive: true }));
    detailBackBtn.addEventListener("click", () => closeDetail({ restoreArchive: true }));
    detailModal.addEventListener("click", e => { if (e.target === detailModal) closeDetail({ restoreArchive: true }); });
    document.getElementById("closeArchiveModal").addEventListener("click", closeArchiveModal);
    archiveModal.addEventListener("click", e => { if (e.target === archiveModal) closeArchiveModal(); });

    let asTimer = null;
    archiveInput.addEventListener("input", e => {
      clearTimeout(asTimer);
      asTimer = setTimeout(() => runArchiveSearch(e.target.value), 140);
    });

    function openArchiveHitEl(hit) {
      if (!hit) return;
      const entry = archiveHitMap[hit.dataset.archiveHit];
      if (entry) openDetail(entry, { fromArchive: true, triggerEl: hit });
    }
    archiveResults.addEventListener("click", e => openArchiveHitEl(e.target.closest("[data-archive-hit]")));
    archiveResults.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") {
        const hit = e.target.closest("[data-archive-hit]");
        if (hit) {
          e.preventDefault();
          openArchiveHitEl(hit);
        }
      }
    });

    function lookupInspect(key) {
      return spotInspectMap[key] || feedInspectMap[key] || null;
    }

    document.addEventListener("click", e => {
      const copyBtn = e.target.closest("[data-copy-text]");
      if (copyBtn) {
        e.stopPropagation();
        if (!copyBtn.dataset.origText) copyBtn.dataset.origText = copyBtn.textContent;
        copyTextReliable(copyBtn.dataset.copyText).then(ok => {
          copyBtn.textContent = ok ? "已复制 ✓" : "复制失败";
          clearTimeout(copyBtn._copyTimer);
          copyBtn._copyTimer = setTimeout(() => {
            copyBtn.textContent = copyBtn.dataset.origText;
          }, 1500);
        });
        return;
      }

      const mq = e.target.closest("[data-marquee-q]");
      if (mq) {
        clearTimeout(liveSearchTimer);
        const q = mq.dataset.marqueeQ;
        const kind = mq.dataset.marqueeKind;
        if (kind === "cat") {
          state.search = "";
          searchInputEl.value = "";
          clearSearchBtn.classList.remove("show");
          const bestTab = pickBestTabForCategory(q);
          switchTab(bestTab, { targetCategory: q, animate: true });
        } else {
          state.search = q;
          searchInputEl.value = q;
          clearSearchBtn.classList.add("show");
          const bestTab = pickBestTabForKeyword(q);
          switchTab(bestTab, { targetCategory: "ALL", animate: true });
        }
        scrollToSection("radarFeed");
        return;
      }

      const swBtn = e.target.closest("[data-switch-tab]");
      if (swBtn) {
        switchTab(swBtn.dataset.switchTab, { targetCategory: "ALL", animate: true });
        return;
      }

      const act = e.target.closest("[data-action]");
      if (act) {
        if (act.dataset.action === "open-archive") openArchiveModal(state.search);
        if (act.dataset.action === "reset-filters") clearAllFilters();
        return;
      }

      const card = e.target.closest("[data-inspect]");
      if (card) {
        const entry = lookupInspect(card.dataset.inspect);
        if (entry) openDetail(entry, { fromArchive: false, triggerEl: card });
      }
    });

    document.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        if (detailModal.classList.contains("open")) {
          closeDetail({ restoreArchive: true });
        } else if (archiveModal.classList.contains("open")) {
          closeArchiveModal();
        }
        closeAllDropdowns();
        return;
      }
      if ((e.key === "Enter" || e.key === " ") && document.activeElement?.matches("[data-inspect]")) {
        e.preventDefault();
        const card = document.activeElement;
        const entry = lookupInspect(card.dataset.inspect);
        if (entry) openDetail(entry, { fromArchive: false, triggerEl: card });
      }
    });

    // =========================================================================
    // 6. Scroll Rail + Auto Ink Inversion (Zero Layout Thrash rAF Loop)
    // =========================================================================
    const siteHeader = document.getElementById("siteHeader");
    const scrollRail = document.getElementById("scrollRail");
    const bgmDock = document.getElementById("bgmDock");
    const footerEl = document.querySelector(".band-mist-footer");
    const scrollPct = document.getElementById("scrollPct");
    const scrollThumb = document.getElementById("scrollThumb");
    const scrollLabel = document.getElementById("scrollLabel");
    const heroEl = document.getElementById("hero");
    let cachedMaxScroll = 1;
    let cachedHeroHeight = 760;
    let scrollTicking = false;

    function refreshScrollMetrics() {
      cachedMaxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      if (heroEl) cachedHeroHeight = heroEl.offsetHeight || window.innerHeight;
      syncSceneHairline();
      applyScrollVisuals();
    }

    function applyScrollVisuals() {
      const y = window.scrollY;
      const darkInk = y > cachedHeroHeight - 90;
      siteHeader.classList.toggle("is-dark-ink", darkInk);
      if (scrollRail) scrollRail.classList.toggle("is-dark-ink", darkInk);
      if (bgmDock) {
        const footerTop = footerEl ? footerEl.offsetTop : Infinity;
        const bgmOnLight = darkInk && (y + window.innerHeight - 60 < footerTop + 240);
        bgmDock.classList.toggle("is-dark-ink", bgmOnLight);
      }

      if (scrollPct || scrollThumb || scrollLabel) {
        const ratio = Math.min(1, Math.max(0, y / cachedMaxScroll));
        const pct = Math.round(ratio * 100);
        if (scrollPct) scrollPct.textContent = String(pct).padStart(2, "0");
        if (scrollThumb) scrollThumb.style.transform = `translate3d(0, ${(ratio * 74).toFixed(1)}px, 0)`;
        if (scrollLabel) scrollLabel.textContent = pct >= 85 ? "TO TOP" : "SCROLL";
      }
    }

    if (scrollLabel) {
      scrollLabel.addEventListener("click", () => {
        window.scrollTo({ top: window.scrollY > 300 ? 0 : cachedHeroHeight, behavior: "smooth" });
      });
    }

    window.addEventListener("scroll", () => {
      if (!scrollTicking) {
        scrollTicking = true;
        requestAnimationFrame(() => {
          applyScrollVisuals();
          scrollTicking = false;
        });
      }
    }, { passive: true });

    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(refreshScrollMetrics, 120);
    }, { passive: true });
    requestAnimationFrame(refreshScrollMetrics);

    // =========================================================================
    // 6.5 Ambient BGM Player (playlist.json + 平滑淡入淡出 + 首屏零预载)
    // =========================================================================
    let bgmPlaylist = [
      { src: "./assets/audio/01-time-flows-ever-onward-piano.mp3", title_zh: "时光依旧流淌 · 芙莉莲钢琴", title_en: "Time Flows Ever Onward (Piano)", artist: "Evan Call / maats" },
      { src: "./assets/audio/02-where-the-blue-moon-weed-grows-piano.mp3", title_zh: "苍月草绽放之处 · 钢琴版", title_en: "Where the Blue-Moon Weed Grows (Piano)", artist: "Evan Call / maats" },
      { src: "./assets/audio/03-one-last-adventure-piano.mp3", title_zh: "最后的冒险 · 柔音钢琴", title_en: "One Last Adventure (Piano)", artist: "Evan Call / maats" },
      { src: "./assets/audio/04-headpats-and-praise-piano.mp3", title_zh: "轻抚与赞美 · 温柔日常", title_en: "Headpats and Praise (Piano)", artist: "Evan Call / maats" },
      { src: "./assets/audio/05-kokoro-ni-nukumori-wo.mp3", title_zh: "心间暖意 · 芙莉莲原声", title_en: "Kokoro ni Nukumori wo (Frieren OST)", artist: "Evan Call" },
      { src: "./assets/audio/06-anytime-anywhere-piano.mp3", title_zh: "Anytime Anywhere · 钢琴纯音", title_en: "Anytime Anywhere (Piano Ver.)", artist: "Piano Echoes" },
      { src: "./assets/audio/07-zoltraak-piano.mp3", title_zh: "一般攻击魔法 · 柔音钢琴", title_en: "Zoltraak (Felt Piano)", artist: "Evan Call / maats" },
      { src: "./assets/audio/08-bliss-piano.mp3", title_zh: "bliss · 芙莉莲钢琴变奏", title_en: "bliss (From Frieren - Piano Ver.)", artist: "Ru's Piano" }
    ];

    const bgmAudio = document.getElementById("bgmAudio");
    const bgmPlayBtn = document.getElementById("bgmPlayBtn");
    const bgmPanelPlayBtn = document.getElementById("bgmPanelPlayBtn");
    const bgmExpandBtn = document.getElementById("bgmExpandBtn");
    const bgmCloseBtn = document.getElementById("bgmCloseBtn");
    const bgmBackdrop = document.getElementById("bgmBackdrop");
    const bgmListToggleBtn = document.getElementById("bgmListToggleBtn");
    const bgmTrackList = document.getElementById("bgmTrackList");
    const bgmMuteBtn = document.getElementById("bgmMuteBtn");
    const bgmPanel = document.getElementById("bgmPanel");
    const bgmVolSlider = document.getElementById("bgmVolSlider");
    const bgmVolPct = document.getElementById("bgmVolPct");
    const bgmProgress = document.getElementById("bgmProgress");
    const bgmProgressFill = document.getElementById("bgmProgressFill");
    const bgmTimeCur = document.getElementById("bgmTimeCur");
    const bgmTimeDur = document.getElementById("bgmTimeDur");
    let bgmIdx = 0;
    let bgmTargetVol = 0.36;
    try {
      bgmIdx = Number(localStorage.getItem("ai_radar_bgm_idx") ?? 0);
      bgmTargetVol = Math.min(1, Math.max(0, Number(localStorage.getItem("ai_radar_bgm_vol") ?? 0.36)));
    } catch {}
    if (isNaN(bgmIdx)) bgmIdx = 0;
    if (isNaN(bgmTargetVol)) bgmTargetVol = 0.36;
    let bgmPrevVol = bgmTargetVol > 0.02 ? bgmTargetVol : 0.36;
    let bgmFadeRaf = 0;
    let bgmIsPlaying = false;
    let bgmLoadedSrc = "";

    function fmtBgmTime(sec) {
      if (!Number.isFinite(sec) || sec < 0) return "--:--";
      const total = Math.floor(sec);
      const m = Math.floor(total / 60);
      const s = total % 60;
      return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    }

    function syncBgmVolUI() {
      const pct = Math.round(bgmTargetVol * 100);
      if (bgmVolSlider) {
        bgmVolSlider.value = String(bgmTargetVol);
        bgmVolSlider.style.setProperty("--vol-pct", `${pct}%`);
      }
      if (bgmVolPct) {
        bgmVolPct.textContent = `${pct}%`;
      }
      if (bgmMuteBtn) {
        const muted = bgmTargetVol <= 0.001;
        bgmMuteBtn.classList.toggle("is-muted", muted);
        bgmMuteBtn.setAttribute("aria-pressed", String(muted));
      }
    }

    function syncBgmTimeUI() {
      if (!bgmAudio || !bgmAudio.duration || !Number.isFinite(bgmAudio.duration)) {
        if (bgmTimeCur) bgmTimeCur.textContent = "00:00";
        if (bgmTimeDur) bgmTimeDur.textContent = "--:--";
        return;
      }
      if (bgmTimeCur) bgmTimeCur.textContent = fmtBgmTime(bgmAudio.currentTime);
      if (bgmTimeDur) bgmTimeDur.textContent = fmtBgmTime(bgmAudio.duration);
    }

    function renderBgmTracklist() {
      if (!bgmTrackList) return;
      const en = isEn();
      bgmTrackList.innerHTML = bgmPlaylist.map((tr, i) => {
        const title = en ? (tr.title_en || tr.title_zh) : (tr.title_zh || tr.title_en);
        const active = i === bgmIdx;
        return `<button type="button" role="listitem" class="bgm-track-item${active ? " is-active" : ""}" data-bgm-idx="${i}">
          <span class="bgm-track-num">${String(i + 1).padStart(2, "0")}</span>
          <span class="bgm-track-name">${esc(title)}</span>
        </button>`;
      }).join("");
    }

    function setBgmPanelOpen(open) {
      if (!bgmDock) return;
      bgmDock.classList.toggle("panel-open", open);
      bgmExpandBtn?.setAttribute("aria-expanded", String(open));
      bgmPanel?.setAttribute("aria-hidden", String(!open));
    }

    function currentBgmTrack() {
      if (!bgmPlaylist.length) return null;
      bgmIdx = ((bgmIdx % bgmPlaylist.length) + bgmPlaylist.length) % bgmPlaylist.length;
      return bgmPlaylist[bgmIdx];
    }

    function syncBgmUI() {
      const t = currentBgmTrack();
      if (!t) return;
      const en = isEn();
      const title = en ? (t.title_en || t.title_zh) : (t.title_zh || t.title_en);
      const pillEl = document.getElementById("bgmPillLabel");
      const titleEl = document.getElementById("bgmPanelTitle");
      const artistEl = document.getElementById("bgmPanelArtist");
      const idxEl = document.getElementById("bgmTrackIdx");
      if (pillEl) pillEl.textContent = bgmIsPlaying ? title : (en ? "Frieren BGM" : "芙莉莲纯音乐");
      if (titleEl) titleEl.textContent = title;
      if (artistEl) artistEl.textContent = t.artist || "";
      if (idxEl) idxEl.textContent = `${String(bgmIdx + 1).padStart(2, "0")} / ${String(bgmPlaylist.length).padStart(2, "0")}`;
      if (bgmDock) bgmDock.classList.toggle("is-playing", bgmIsPlaying);
      if (bgmPlayBtn) {
        bgmPlayBtn.setAttribute("aria-pressed", String(bgmIsPlaying));
        bgmPlayBtn.setAttribute("aria-label", bgmIsPlaying ? (en ? "Pause music" : "暂停背景音乐") : (en ? "Play music" : "播放背景音乐"));
      }
      if (bgmPanelPlayBtn) {
        bgmPanelPlayBtn.setAttribute("aria-label", bgmIsPlaying ? (en ? "Pause music" : "暂停背景音乐") : (en ? "Play music" : "播放背景音乐"));
      }
      syncBgmVolUI();
      renderBgmTracklist();
    }

    function fadeBgmVolume(from, to, durationMs, onDone) {
      cancelAnimationFrame(bgmFadeRaf);
      const start = performance.now();
      const step = now => {
        const p = Math.min(1, (now - start) / durationMs);
        bgmAudio.volume = Math.min(1, Math.max(0, from + (to - from) * p));
        if (p < 1) {
          bgmFadeRaf = requestAnimationFrame(step);
        } else if (onDone) {
          onDone();
        }
      };
      bgmFadeRaf = requestAnimationFrame(step);
    }

    async function playBgmTrack(idx = bgmIdx) {
      if (!bgmAudio || !bgmPlaylist.length) return;
      bgmIdx = ((idx % bgmPlaylist.length) + bgmPlaylist.length) % bgmPlaylist.length;
      try { localStorage.setItem("ai_radar_bgm_idx", String(bgmIdx)); } catch {}
      const t = currentBgmTrack();
      if (bgmLoadedSrc !== t.src) {
        bgmAudio.src = t.src;
        bgmLoadedSrc = t.src;
        if (bgmProgressFill) bgmProgressFill.style.width = "0%";
        if (bgmTimeCur) bgmTimeCur.textContent = "00:00";
        if (bgmTimeDur) bgmTimeDur.textContent = "--:--";
        bgmProgress?.setAttribute("aria-valuenow", "0");
      }
      bgmAudio.volume = 0;
      try {
        await bgmAudio.play();
        bgmIsPlaying = true;
        syncBgmUI();
        fadeBgmVolume(0, bgmTargetVol, 850);
      } catch {
        bgmIsPlaying = false;
        syncBgmUI();
      }
    }

    function pauseBgm() {
      if (!bgmAudio || !bgmIsPlaying) return;
      bgmIsPlaying = false;
      syncBgmUI();
      fadeBgmVolume(bgmAudio.volume, 0, 320, () => {
        if (!bgmIsPlaying) bgmAudio.pause();
      });
    }

    function toggleBgm() {
      if (bgmIsPlaying) pauseBgm();
      else playBgmTrack(bgmIdx);
    }

    syncBgmVolUI();
    renderBgmTracklist();

    bgmPlayBtn?.addEventListener("click", toggleBgm);
    bgmPanelPlayBtn?.addEventListener("click", toggleBgm);
    document.getElementById("bgmPrevBtn")?.addEventListener("click", () => playBgmTrack(bgmIdx - 1));
    document.getElementById("bgmNextBtn")?.addEventListener("click", () => playBgmTrack(bgmIdx + 1));

    bgmExpandBtn?.addEventListener("click", e => {
      e.stopPropagation();
      setBgmPanelOpen(!bgmDock?.classList.contains("panel-open"));
    });
    bgmCloseBtn?.addEventListener("click", () => setBgmPanelOpen(false));
    bgmBackdrop?.addEventListener("click", () => setBgmPanelOpen(false));
    bgmListToggleBtn?.addEventListener("click", () => {
      if (!bgmTrackList) return;
      const show = bgmTrackList.hidden;
      bgmTrackList.hidden = !show;
      bgmListToggleBtn.setAttribute("aria-expanded", String(show));
    });
    bgmTrackList?.addEventListener("click", e => {
      const btn = e.target.closest("[data-bgm-idx]");
      if (!btn) return;
      const idx = Number(btn.getAttribute("data-bgm-idx"));
      if (Number.isInteger(idx)) playBgmTrack(idx);
    });
    document.addEventListener("click", e => {
      if (bgmDock && !bgmDock.contains(e.target) && bgmDock.classList.contains("panel-open")) {
        setBgmPanelOpen(false);
      }
    });
    document.addEventListener("keydown", e => {
      if (e.key === "Escape" && bgmDock?.classList.contains("panel-open")) {
        setBgmPanelOpen(false);
      }
    });

    bgmMuteBtn?.addEventListener("click", () => {
      if (bgmTargetVol > 0.001) {
        bgmPrevVol = bgmTargetVol;
        bgmTargetVol = 0;
      } else {
        bgmTargetVol = bgmPrevVol > 0.02 ? bgmPrevVol : 0.36;
      }
      try { localStorage.setItem("ai_radar_bgm_vol", String(bgmTargetVol)); } catch {}
      cancelAnimationFrame(bgmFadeRaf);
      if (bgmAudio) bgmAudio.volume = bgmTargetVol;
      syncBgmVolUI();
    });

    bgmVolSlider?.addEventListener("input", e => {
      bgmTargetVol = Math.min(1, Math.max(0, Number(e.target.value)));
      if (bgmTargetVol > 0.02) bgmPrevVol = bgmTargetVol;
      try { localStorage.setItem("ai_radar_bgm_vol", String(bgmTargetVol)); } catch {}
      cancelAnimationFrame(bgmFadeRaf);
      if (bgmAudio) bgmAudio.volume = bgmTargetVol;
      syncBgmVolUI();
    });

    let bgmScrubbing = false;
    function seekBgmFromClientX(clientX) {
      if (!bgmProgress || !bgmAudio || !bgmAudio.duration || !Number.isFinite(bgmAudio.duration)) return;
      const rect = bgmProgress.getBoundingClientRect();
      if (!rect.width) return;
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      bgmAudio.currentTime = ratio * bgmAudio.duration;
      const pct = ratio * 100;
      if (bgmProgressFill) bgmProgressFill.style.width = `${pct.toFixed(1)}%`;
      bgmProgress.setAttribute("aria-valuenow", String(Math.round(pct)));
      syncBgmTimeUI();
    }
    bgmProgress?.addEventListener("pointerdown", e => {
      if (!bgmAudio || !bgmAudio.duration || !Number.isFinite(bgmAudio.duration)) return;
      bgmScrubbing = true;
      try { bgmProgress.setPointerCapture(e.pointerId); } catch {}
      seekBgmFromClientX(e.clientX);
    });
    bgmProgress?.addEventListener("pointermove", e => {
      if (!bgmScrubbing) return;
      seekBgmFromClientX(e.clientX);
    });
    function endBgmScrub(e) {
      if (!bgmScrubbing) return;
      bgmScrubbing = false;
      try { bgmProgress?.releasePointerCapture(e.pointerId); } catch {}
    }
    bgmProgress?.addEventListener("pointerup", endBgmScrub);
    bgmProgress?.addEventListener("pointercancel", endBgmScrub);
    bgmProgress?.addEventListener("keydown", e => {
      if (!bgmAudio || !bgmAudio.duration || !Number.isFinite(bgmAudio.duration)) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        const delta = e.key === "ArrowRight" ? 5 : -5;
        bgmAudio.currentTime = Math.min(bgmAudio.duration, Math.max(0, bgmAudio.currentTime + delta));
        syncBgmTimeUI();
      }
    });

    bgmAudio?.addEventListener("loadedmetadata", syncBgmTimeUI);
    bgmAudio?.addEventListener("timeupdate", () => {
      if (bgmScrubbing || !bgmAudio.duration || !Number.isFinite(bgmAudio.duration)) return;
      const pct = Math.min(100, (bgmAudio.currentTime / bgmAudio.duration) * 100);
      if (bgmProgressFill) bgmProgressFill.style.width = `${pct.toFixed(1)}%`;
      bgmProgress?.setAttribute("aria-valuenow", String(Math.round(pct)));
      syncBgmTimeUI();
    });
    bgmAudio?.addEventListener("ended", () => playBgmTrack(bgmIdx + 1));

    // =========================================================================
    // 7. Initial Boot
    // =========================================================================
    (async () => {
      applyLangUI();
      observeReveals();
      fetch("./assets/audio/playlist.json", { cache: "no-cache" })
        .then(r => r.ok ? r.json() : null)
        .then(list => {
          if (Array.isArray(list) && list.length) {
            bgmPlaylist = list;
            syncBgmUI();
          }
        })
        .catch(() => {});
      try {
        const idxRes = await fetch("./data/index.json", { cache: "no-cache" });
        if (idxRes.ok) {
          const idx = await idxRes.json();
          state.dates = idx.dates || [];
        }
      } catch {}
      try {
        await loadEdition("latest");
      } catch (err) {
        document.getElementById("bentoGrid").innerHTML = `
          <div class="empty-state">
            <div class="empty-state-title">数据正在初始化中</div>
            <div>请稍后刷新页面，或检查 <code>./data/latest.json</code> 是否已生成。</div>
          </div>
        `;
      }
    })();
