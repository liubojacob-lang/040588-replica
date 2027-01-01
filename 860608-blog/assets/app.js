const FRIEREN_WALLS = ["frieren-01.jpg", "frieren-02.jpg", "frieren-03.jpg", "frieren-04.jpg", "frieren-05.jpg", "frieren-06.jpg", "frieren-07.jpg", "frieren-08.jpg", "frieren-09.jpg", "frieren-10.jpg", "frieren-11.jpg", "frieren-12.jpg", "frieren-13.jpg", "frieren-14.jpg", "frieren-15.jpg", "frieren-16.jpg", "frieren-17.jpg", "frieren-18.jpg", "frieren-19.jpg", "frieren-20.jpg", "frieren-21.jpg", "frieren-22.jpg", "frieren-23.jpg", "frieren-24.jpg", "frieren-25.jpg", "frieren-26.jpg", "frieren-27.jpg", "frieren-28.jpg", "frieren-29.jpg", "frieren-30.jpg"];
    const ASSET_PREFIX = './assets/frieren/';
    const layerA = document.getElementById('bgLayerA');
    const layerB = document.getElementById('bgLayerB');
    let activeLayer = 0;
    let wallIdx = 0;
    try { wallIdx = Number(localStorage.getItem('blog_frieren_wall') ?? 0); } catch {}
    if (isNaN(wallIdx) || wallIdx < 0 || wallIdx >= FRIEREN_WALLS.length) wallIdx = 0;

    function updateWpLabel(i) {
      const lbl = document.getElementById('wpLabel');
      if (lbl) lbl.textContent = `壁纸 ${String(i + 1).padStart(2, '0')}/${FRIEREN_WALLS.length}`;
    }

    function applyWall(idx, immediate = false) {
      wallIdx = (idx + FRIEREN_WALLS.length) % FRIEREN_WALLS.length;
      try { localStorage.setItem('blog_frieren_wall', String(wallIdx)); } catch {}
      const url = ASSET_PREFIX + FRIEREN_WALLS[wallIdx];
      updateWpLabel(wallIdx);

      if (immediate) {
        layerA.style.backgroundImage = `url('${url}')`;
        layerA.classList.add('active');
        layerB.classList.remove('active');
        return;
      }

      const pre = new Image();
      pre.onload = () => {
        const nextEl = activeLayer === 0 ? layerB : layerA;
        const curEl = activeLayer === 0 ? layerA : layerB;
        nextEl.style.backgroundImage = `url('${url}')`;
        nextEl.classList.add('active');
        curEl.classList.remove('active');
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
    document.addEventListener('visibilitychange', startWallTimer);
      const switchBtn = document.getElementById('wpSwitchBtn');
      if (switchBtn) {
        switchBtn.addEventListener('click', () => {
          applyWall(wallIdx + 1);
          startWallTimer();
        });
      }

      const navBtn = document.getElementById('navDrawerBtn');
      const navDrawer = document.getElementById('navDrawer');
      const navBackdrop = document.getElementById('navBackdrop');
      const navClose = document.getElementById('navDrawerClose');
      let drawerOpenY = 0;
      let drawerTouch = null;
      let drawerTouchInScrollable = false;
      function openDrawer() {
        drawerOpenY = window.scrollY;
        navDrawer?.classList.add('open');
        navBackdrop?.classList.add('open');
        navDrawer?.setAttribute('aria-hidden', 'false');
        navBtn?.setAttribute('aria-expanded', 'true');
      }
      function closeDrawer() {
        drawerTouch = null;
        drawerTouchInScrollable = false;
        navDrawer?.classList.remove('open');
        navBackdrop?.classList.remove('open');
        navDrawer?.setAttribute('aria-hidden', 'true');
        navBtn?.setAttribute('aria-expanded', 'false');
      }
      navBtn?.addEventListener('click', () => {
        if (navDrawer?.classList.contains('open')) closeDrawer();
        else openDrawer();
      });
      navClose?.addEventListener('click', closeDrawer);
      navBackdrop?.addEventListener('click', closeDrawer);
      navDrawer?.querySelectorAll('a').forEach(a => a.addEventListener('click', closeDrawer));
      document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDrawer(); });
      document.addEventListener('touchstart', e => {
        if (!navDrawer?.classList.contains('open') || e.touches.length !== 1) return;
        const t = e.touches[0];
        if (!navDrawer.contains(e.target)) {
          drawerTouchInScrollable = false;
          drawerTouch = { x: t.clientX, y: t.clientY, inside: false, scrollable: false };
        } else {
          const scrollable = navDrawer.scrollHeight > navDrawer.clientHeight + 2;
          drawerTouchInScrollable = scrollable;
          drawerTouch = { x: t.clientX, y: t.clientY, inside: true, scrollable };
        }
      }, { passive: true });
      document.addEventListener('touchmove', e => {
        if (!drawerTouch || e.touches.length !== 1) return;
        if (!navDrawer?.classList.contains('open')) {
          drawerTouch = null;
          drawerTouchInScrollable = false;
          return;
        }
        const t = e.touches[0];
        const dx = t.clientX - drawerTouch.x;
        const dy = t.clientY - drawerTouch.y;
        if (!drawerTouch.inside) {
          if (Math.hypot(dx, dy) >= 12) closeDrawer();
        } else if (!drawerTouch.scrollable) {
          if (Math.hypot(dx, dy) >= 18) closeDrawer();
        } else if (dx > 36 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          closeDrawer();
        }
      }, { passive: true });
      const resetDrawerTouch = () => {
        drawerTouch = null;
        drawerTouchInScrollable = false;
      };
      document.addEventListener('touchend', resetDrawerTouch, { passive: true });
      document.addEventListener('touchcancel', resetDrawerTouch, { passive: true });
      document.querySelectorAll('[data-scroll-top]').forEach(el => {
        el.addEventListener('click', e => {
          e.preventDefault();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        });
      });

      const siteNav = document.querySelector('.site-nav');
      const syncSiteNav = () => {
        if (navDrawer?.classList.contains('open') && !drawerTouchInScrollable && Math.abs(window.scrollY - drawerOpenY) >= 8) {
          closeDrawer();
        }
        siteNav?.classList.toggle('is-scrolled', window.scrollY > 40);
      };
      window.addEventListener('scroll', syncSiteNav, { passive: true });
      syncSiteNav();
    

    const POSTS = (window.POSTS || []).slice();
    let activeCat = 'ALL';
    let searchKw = '';

    const listEl = document.getElementById('journalList');
    const escHtml = s => String(s || '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));

    function renderJournal() {
      const kw = searchKw.trim().toLowerCase();
      const filtered = POSTS.filter(p => {
        if (activeCat !== 'ALL' && p.category !== activeCat) return false;
        if (!kw) return true;
        return p.title.toLowerCase().includes(kw) || p.excerpt.toLowerCase().includes(kw) || p.category.toLowerCase().includes(kw);
      });

      if (!filtered.length) {
        listEl.innerHTML = `<div style="padding:48px 0;text-align:center;color:var(--brown-60);">未找到匹配“${escHtml(searchKw)}”的文章，可切换分类或清空搜索词。</div>`;
        return;
      }

      listEl.innerHTML = filtered.map(p => {
        const wall = FRIEREN_WALLS.includes(p.wallpaper) ? p.wallpaper : FRIEREN_WALLS[0];
        return `
        <article class="journal-row">
          <div class="journal-left">
            <a class="journal-title" href="./archives/${escHtml(encodeURIComponent(p.slug))}/">${escHtml(p.title)}</a>
            <p class="journal-excerpt">${escHtml(p.excerpt)}</p>
            <div class="journal-foot">
              <div class="journal-meta-group">
                <span>${escHtml(p.category)}</span>
                <span>·</span>
                <span>${escHtml(p.readMins)} min read</span>
                <span>·</span>
                <span>${escHtml(p.date)}</span>
              </div>
              <a class="cta-pill outline-brown" href="./archives/${escHtml(encodeURIComponent(p.slug))}/">
                <span>阅读全文</span>
                <span class="cta-circle" aria-hidden="true">
                  <span class="cta-arrow first">↗</span>
                  <span class="cta-arrow second">↗</span>
                </span>
              </a>
            </div>
          </div>
          <a class="journal-thumb" href="./archives/${escHtml(encodeURIComponent(p.slug))}/">
            <img src="./assets/frieren/${escHtml(wall)}" alt="${escHtml(p.title)}" loading="lazy" />
          </a>
        </article>
      `;
      }).join('');
    }

    document.querySelectorAll('#catChips [data-cat]').forEach(btn => {
      btn.addEventListener('click', () => {
        activeCat = btn.dataset.cat;
        document.querySelectorAll('#catChips [data-cat]').forEach(b => b.classList.toggle('active', b === btn));
        renderJournal();
      });
    });

    document.querySelectorAll('[data-pick-cat]').forEach(card => {
      card.addEventListener('click', () => {
        activeCat = card.dataset.pickCat;
        document.querySelectorAll('#catChips [data-cat]').forEach(b => b.classList.toggle('active', b.dataset.cat === activeCat));
        renderJournal();
      });
    });

    document.getElementById('journalSearch').addEventListener('input', e => {
      searchKw = e.target.value;
      renderJournal();
    });

    // 横向轮播控制与 1px 进度条联动
    const rail = document.getElementById('insightsRail');
    const railBar = document.getElementById('railBar');
    function syncRailBar() {
      const max = Math.max(1, rail.scrollWidth - rail.clientWidth);
      const pct = rail.scrollLeft / max;
      railBar.style.transform = `translateX(${pct * 194}%)`;
    }
    rail.addEventListener('scroll', syncRailBar, { passive: true });
    document.getElementById('railPrev').addEventListener('click', () => rail.scrollBy({ left: -320, behavior: 'smooth' }));
    document.getElementById('railNext').addEventListener('click', () => rail.scrollBy({ left: 320, behavior: 'smooth' }));
