/* OPLG International — interactions & motion (vanilla JS, no dependencies) */
(() => {
  'use strict';

  const root = document.documentElement;
  const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const FINE = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeOut = t => 1 - Math.pow(1 - t, 3);
  const easeIO = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const isDesktop = () => innerWidth > 860;

  /* ------------------------------------------------------------------ *
   * Page transitions (curtain)
   * ------------------------------------------------------------------ */
  addEventListener('pageshow', e => { if (e.persisted) root.classList.remove('is-leaving'); });
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href]');
    if (!a || RM || e.defaultPrevented) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    if (a.target === '_blank' || a.hasAttribute('download')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || !/^https?:$/.test(url.protocol)) return;
    if (url.pathname === location.pathname && url.hash) return; // same-page anchor
    if (a.dataset.dragged === '1') { e.preventDefault(); return; }
    e.preventDefault();
    root.classList.remove('menu-open');
    root.classList.add('is-leaving');
    setTimeout(() => { location.href = url.href; }, 640);
  });

  /* ------------------------------------------------------------------ *
   * Header + mobile menu
   * ------------------------------------------------------------------ */
  const header = $('[data-header]');
  const burger = $('.burger');
  const setMenu = open => {
    root.classList.toggle('menu-open', open);
    document.body.style.overflow = open ? 'hidden' : '';
    if (burger) { burger.setAttribute('aria-expanded', String(open)); $('i', burger).textContent = open ? 'Close' : 'Menu'; }
  };
  if (burger) burger.addEventListener('click', () => setMenu(!root.classList.contains('menu-open')));
  addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
  addEventListener('resize', () => { if (innerWidth > 1100) setMenu(false); });

  /* ------------------------------------------------------------------ *
   * Split text into masked words
   * ------------------------------------------------------------------ */
  const splitWords = el => {
    let i = 0;
    const walk = node => {
      Array.from(node.childNodes).forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const w = document.createElement('span'); w.className = 'split-word';
            const inner = document.createElement('i'); inner.style.setProperty('--i', i++); inner.textContent = part;
            w.appendChild(inner); frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1 && n.tagName !== 'BR') walk(n);
      });
    };
    walk(el);
  };
  $$('[data-split]').forEach(splitWords);

  // word-by-word scroll highlight
  const wordEls = $$('[data-words]').map(el => {
    const walk = node => Array.from(node.childNodes).forEach(n => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach(p => {
          if (!p) return;
          if (/^\s+$/.test(p)) return frag.appendChild(document.createTextNode(' '));
          const s = document.createElement('span'); s.className = 'w'; s.textContent = p; frag.appendChild(s);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) walk(n);
    });
    walk(el);
    return { el, words: $$('.w', el), on: -1 };
  });

  /* ------------------------------------------------------------------ *
   * Reveal on scroll
   * ------------------------------------------------------------------ */
  const revealTargets = $$('[data-reveal], [data-split], .line-draw, .tl');
  if ('IntersectionObserver' in window && !RM) {
    // clip-path reveals are fully clipped at rest, which an observer reads as "not visible" —
    // so those are watched through their parent box instead.
    const watch = new Map();
    revealTargets.forEach(t => {
      const w = t.getAttribute('data-reveal') === 'clip' && t.parentElement ? t.parentElement : t;
      if (!watch.has(w)) watch.set(w, []);
      watch.get(w).push(t);
    });
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (!en.isIntersecting) return;
        (watch.get(en.target) || []).forEach(t => t.classList.add('is-in'));
        io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: .06 });
    setTimeout(() => watch.forEach((v, w) => io.observe(w)), 520);
  } else revealTargets.forEach(t => t.classList.add('is-in'));

  /* ------------------------------------------------------------------ *
   * Counters
   * ------------------------------------------------------------------ */
  const countUp = el => {
    const to = parseFloat(el.dataset.count); const t0 = performance.now(); const dur = 1700;
    const tick = now => {
      const p = clamp((now - t0) / dur);
      el.textContent = Math.round(to * (1 - Math.pow(2, -10 * p)) / (1 - Math.pow(2, -10)));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  if ('IntersectionObserver' in window && !RM) {
    const cio = new IntersectionObserver(es => es.forEach(en => { if (en.isIntersecting) { countUp(en.target); cio.unobserve(en.target); } }), { threshold: .6 });
    $$('[data-count]').forEach(el => { el.textContent = '0'; cio.observe(el); });
  }

  /* ------------------------------------------------------------------ *
   * Scroll-linked motion
   * ------------------------------------------------------------------ */
  const bar = $('.progress span');
  const parallax = $$('[data-parallax]').map(el => ({ el, s: parseFloat(el.dataset.parallax) || .1 }));
  const expands = $$('[data-expand]').map(el => ({ el, frame: $('.expand__frame', el), sticky: $('.expand__sticky', el) }));
  const hscrolls = $$('[data-hscroll]').map(el => ({ el, track: $('.hscroll__track', el), count: $('.hscroll__count b', el), panels: $$('.panel', el), x: 0, max: 0 }));
  const timelines = $$('[data-timeline]');
  const marquees = $$('.marquee__track');
  let lastY = scrollY, vel = 0, rate = 1, hiddenAt = 0;

  const measure = () => {
    hscrolls.forEach(h => {
      if (isDesktop() && !RM) {
        h.max = Math.max(0, h.track.scrollWidth - innerWidth);
        h.el.style.height = (h.max + innerHeight) + 'px';
      } else { h.el.style.height = ''; h.track.style.transform = ''; h.max = 0; }
    });
  };
  measure();
  addEventListener('resize', measure);
  addEventListener('load', measure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);

  const frame = () => {
    const y = scrollY, vh = innerHeight, vw = innerWidth;
    const dy = y - lastY; lastY = y;
    vel = lerp(vel, dy, .2);

    // header
    if (header) {
      header.classList.toggle('is-scrolled', y > 24);
      if (dy > 4 && y > 420) hiddenAt = 1; else if (dy < -4 || y < 420) hiddenAt = 0;
      header.classList.toggle('is-hidden', !!hiddenAt && !root.classList.contains('menu-open'));
    }
    // progress
    if (bar) bar.style.transform = `scaleX(${clamp(y / Math.max(1, document.documentElement.scrollHeight - vh))})`;

    if (!RM) {
      // marquee speed follows scroll velocity
      rate = lerp(rate, 1 + Math.min(7, Math.abs(vel) / 9), .08);
      marquees.forEach(m => { const a = m.getAnimations && m.getAnimations()[0]; if (a) a.playbackRate = rate; });

      // parallax
      parallax.forEach(p => {
        const r = p.el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        const c = (r.top + r.height / 2 - vh / 2);
        p.el.style.transform = `translate3d(0, ${(-c * p.s).toFixed(1)}px, 0)`;
      });

      // expanding image
      expands.forEach(ex => {
        const r = ex.el.getBoundingClientRect();
        const p = clamp(-r.top / Math.max(1, r.height - vh));
        const g = easeIO(clamp(p / .62));
        const ix0 = vw > 860 ? 24 : 9, iy0 = vw > 860 ? 17 : 22;
        ex.sticky.style.setProperty('--ix', lerp(ix0, 0, g).toFixed(2) + '%');
        ex.sticky.style.setProperty('--iy', lerp(iy0, 0, g).toFixed(2) + '%');
        ex.sticky.style.setProperty('--r', lerp(28, 0, g).toFixed(1) + 'px');
        ex.sticky.style.setProperty('--s', lerp(1.28, 1, g).toFixed(3));
        ex.sticky.style.setProperty('--o', clamp((p - .5) / .3).toFixed(3));
      });

      // horizontal scroll
      hscrolls.forEach(h => {
        if (!h.max) return;
        const r = h.el.getBoundingClientRect();
        const p = clamp(-r.top / Math.max(1, r.height - vh));
        h.x = lerp(h.x, -p * h.max, .14);
        if (Math.abs(h.x + p * h.max) < .3) h.x = -p * h.max;
        h.track.style.transform = `translate3d(${h.x.toFixed(1)}px,0,0)`;
        let active = 0;
        h.panels.forEach((pn, i) => {
          const pr = pn.getBoundingClientRect();
          const c = (pr.left + pr.width / 2 - vw / 2) / vw;
          pn.style.setProperty('--px', (c * -9).toFixed(2) + '%');
          if (pr.left < vw * .55) active = i;
        });
        if (h.count) h.count.textContent = String(active + 1).padStart(2, '0');
      });

      // timeline
      timelines.forEach(t => {
        const r = t.getBoundingClientRect();
        t.style.setProperty('--p', clamp((vh * .62 - r.top) / Math.max(1, r.height)).toFixed(4));
      });
    }

    // statement words
    wordEls.forEach(w => {
      const r = w.el.getBoundingClientRect();
      const p = RM ? 1 : clamp((vh * .86 - r.top) / (r.height + vh * .42));
      const n = Math.round(p * w.words.length);
      if (n !== w.on) { w.words.forEach((s, i) => s.classList.toggle('on', i < n)); w.on = n; }
    });

    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  /* ------------------------------------------------------------------ *
   * Cursor follower, magnetic buttons, tilt
   * ------------------------------------------------------------------ */
  if (FINE && !RM) {
    const cur = $('.cursor');
    if (cur) {
      const ring = $('.cursor__ring', cur), label = $('em', ring);
      let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my, shown = false;
      root.classList.add('has-cursor');
      cur.classList.add('is-hidden');
      addEventListener('mousemove', e => {
        mx = e.clientX; my = e.clientY;
        if (!shown) { shown = true; rx = mx; ry = my; cur.classList.remove('is-hidden'); }
        const t = e.target;
        const lab = t.closest && t.closest('[data-cursor]');
        const link = t.closest && t.closest('a, button, [role="tab"], label');
        cur.classList.toggle('is-label', !!lab);
        cur.classList.toggle('is-link', !lab && !!link);
        if (lab) label.textContent = lab.dataset.cursor;
        cur.classList.toggle('is-dark', !!(t.closest && t.closest('.dark, .site-footer, .menu, .tile--teal, .expand, .panel--dark')));
      }, { passive: true });
      document.addEventListener('mouseleave', () => cur.classList.add('is-hidden'));
      document.addEventListener('mouseenter', () => cur.classList.remove('is-hidden'));
      const loop = () => {
        rx = lerp(rx, mx, .18); ry = lerp(ry, my, .18);
        ring.style.transform = `translate3d(${rx.toFixed(1)}px, ${ry.toFixed(1)}px, 0)`;
        requestAnimationFrame(loop);
      };
      loop();
    }

    $$('[data-magnetic]').forEach(el => {
      el.addEventListener('mousemove', e => {
        const r = el.getBoundingClientRect();
        el.style.transform = `translate(${((e.clientX - r.left - r.width / 2) * .28).toFixed(1)}px, ${((e.clientY - r.top - r.height / 2) * .4).toFixed(1)}px)`;
      });
      el.addEventListener('mouseleave', () => { el.style.transform = ''; });
    });

    $$('.tilt').forEach(el => {
      el.addEventListener('mousemove', e => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - .5, py = (e.clientY - r.top) / r.height - .5;
        el.style.transform = `perspective(900px) rotateY(${(px * 7).toFixed(2)}deg) rotateX(${(-py * 7).toFixed(2)}deg)`;
      });
      el.addEventListener('mouseleave', () => { el.style.transform = ''; });
    });
  }

  /* ------------------------------------------------------------------ *
   * Hover preview for list rows
   * ------------------------------------------------------------------ */
  $$('[data-peek]').forEach(list => {
    if (!FINE || RM) return;
    const rows = $$('[data-img]', list);
    if (!rows.length) return;
    const peek = document.createElement('div'); peek.className = 'peek'; peek.setAttribute('aria-hidden', 'true');
    const imgs = rows.map(r => { const im = new Image(); im.src = r.dataset.img; im.alt = ''; im.loading = 'lazy'; peek.appendChild(im); return im; });
    document.body.appendChild(peek);
    let tx = 0, ty = 0, x = 0, y = 0, on = false;
    rows.forEach((r, i) => {
      r.addEventListener('mouseenter', () => { imgs.forEach((im, j) => im.classList.toggle('is-on', i === j)); peek.classList.add('is-on'); on = true; });
      r.addEventListener('mouseleave', () => { peek.classList.remove('is-on'); on = false; });
    });
    list.addEventListener('mousemove', e => { tx = e.clientX + 28; ty = e.clientY - peek.offsetHeight / 2; if (!on) { x = tx; y = ty; } }, { passive: true });
    const loop = () => {
      x = lerp(x, tx, .14); y = lerp(y, ty, .14);
      const rot = clamp((tx - x) * .06, -8, 8);
      peek.style.transform = `translate3d(${Math.min(x, innerWidth - peek.offsetWidth - 16).toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
      requestAnimationFrame(loop);
    };
    loop();
  });

  /* ------------------------------------------------------------------ *
   * Drag slider with inertia
   * ------------------------------------------------------------------ */
  $$('.drag').forEach(wrap => {
    const track = $('.drag__track', wrap);
    let x = 0, tx = 0, down = false, sx = 0, st = 0, v = 0, lastX = 0, moved = 0;
    const max = () => Math.max(0, track.scrollWidth - wrap.clientWidth);
    wrap.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      down = true; sx = e.clientX; st = tx; lastX = e.clientX; v = 0; moved = 0;
      wrap.classList.add('is-dragging');
    });
    addEventListener('pointermove', e => {
      if (!down) return;
      const d = e.clientX - sx; moved = Math.max(moved, Math.abs(d));
      tx = st + d; v = e.clientX - lastX; lastX = e.clientX;
      if (moved > 6) $$('a', wrap).forEach(a => { a.dataset.dragged = '1'; });
    });
    const up = () => {
      if (!down) return;
      down = false; wrap.classList.remove('is-dragging'); tx += v * 14;
      setTimeout(() => $$('a', wrap).forEach(a => { delete a.dataset.dragged; }), 60);
    };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
    wrap.addEventListener('dragstart', e => e.preventDefault());
    wrap.addEventListener('wheel', e => {
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { tx -= e.deltaX; e.preventDefault(); }
    }, { passive: false });
    wrap.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') tx -= 340; if (e.key === 'ArrowLeft') tx += 340;
    });
    wrap.addEventListener('focusin', e => {
      const el = e.target.closest('.person'); if (!el) return;
      const off = el.offsetLeft - parseFloat(getComputedStyle(track).paddingLeft);
      tx = -off;
    });
    const loop = () => {
      tx = clamp(tx, -max(), 0);
      x = lerp(x, tx, down ? .5 : .1);
      track.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
      requestAnimationFrame(loop);
    };
    loop();
  });

  /* ------------------------------------------------------------------ *
   * S.E.R.V.E. tabs
   * ------------------------------------------------------------------ */
  $$('[data-serve]').forEach(box => {
    const tabs = $$('[role="tab"]', box), items = $$('.serve__item', box), dots = $$('.serve__dots i', box);
    let idx = 0, timer = null, auto = !RM, visible = false;
    const DUR = 5200;
    const show = (i, user) => {
      idx = (i + tabs.length) % tabs.length;
      tabs.forEach((t, j) => { t.setAttribute('aria-selected', String(j === idx)); t.tabIndex = j === idx ? 0 : -1; });
      items.forEach((it, j) => it.classList.toggle('is-on', j === idx));
      dots.forEach((d, j) => { d.classList.remove('on'); d.classList.toggle('done', j < idx || (!auto && j === idx)); });
      if (user) { auto = false; clearTimeout(timer); dots.forEach((d, j) => d.classList.toggle('done', j <= idx)); return; }
      if (auto && visible) {
        requestAnimationFrame(() => requestAnimationFrame(() => { dots[idx].style.setProperty('--dur', DUR + 'ms'); dots[idx].classList.add('on'); }));
        clearTimeout(timer); timer = setTimeout(() => show(idx + 1), DUR);
      }
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => show(i, true));
      t.addEventListener('mouseenter', () => show(i, true));
      t.addEventListener('keydown', e => {
        if (e.key === 'ArrowRight') { show(idx + 1, true); tabs[idx].focus(); }
        if (e.key === 'ArrowLeft') { show(idx - 1, true); tabs[idx].focus(); }
      });
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(es => es.forEach(en => { visible = en.isIntersecting; if (visible && auto) show(idx); else clearTimeout(timer); }), { threshold: .35 }).observe(box);
    }
    show(0, RM);
  });

  /* ------------------------------------------------------------------ *
   * Copy to clipboard, countdown, year
   * ------------------------------------------------------------------ */
  $$('[data-copy]').forEach(b => b.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(b.dataset.copy);
      const t = b.textContent; b.textContent = 'Copied'; b.classList.add('is-done');
      setTimeout(() => { b.textContent = t; b.classList.remove('is-done'); }, 1600);
    } catch (err) { /* clipboard unavailable */ }
  }));

  $$('[data-countdown]').forEach(el => {
    const target = new Date(el.dataset.countdown).getTime();
    const out = { d: $('[data-d]', el), h: $('[data-h]', el), m: $('[data-m]', el), s: $('[data-s]', el) };
    const tick = () => {
      let diff = Math.max(0, target - Date.now());
      const d = Math.floor(diff / 864e5); diff -= d * 864e5;
      const h = Math.floor(diff / 36e5); diff -= h * 36e5;
      const m = Math.floor(diff / 6e4); diff -= m * 6e4;
      const s = Math.floor(diff / 1e3);
      if (out.d) out.d.textContent = d;
      if (out.h) out.h.textContent = String(h).padStart(2, '0');
      if (out.m) out.m.textContent = String(m).padStart(2, '0');
      if (out.s) out.s.textContent = String(s).padStart(2, '0');
      if (target - Date.now() <= 0) { el.hidden = true; clearInterval(iv); }
    };
    const iv = setInterval(tick, 1000); tick();
  });

  $$('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });

  /* Events tag themselves "Upcoming" or "Past" from data-date (the last day of the event). */
  $$('[data-date]').forEach(el => {
    const end = new Date(el.dataset.date + 'T23:59:59').getTime();
    if (isNaN(end)) return;
    const past = end < Date.now();
    el.classList.toggle('is-past', past);
    $$('[data-tag]', el).forEach(t => { t.textContent = past ? 'Past' : 'Upcoming'; t.classList.toggle('tag--past', past); });
    $$('[data-upcoming-only]', el).forEach(t => { t.hidden = past; });
    $$('[data-past-only]', el).forEach(t => { t.hidden = !past; });
  });

  /* ------------------------------------------------------------------ *
   * Canvas helpers
   * ------------------------------------------------------------------ */
  const whenVisible = (el, cb) => {
    let vis = false;
    if ('IntersectionObserver' in window) new IntersectionObserver(es => es.forEach(en => { vis = en.isIntersecting; cb(vis); })).observe(el);
    else cb(true);
    document.addEventListener('visibilitychange', () => cb(vis && !document.hidden));
  };

  /* ------------------------------------------------------------------ *
   * Dotted globe (hero) — land mask from Natural Earth (public domain)
   * ------------------------------------------------------------------ */
  const LAND = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOA/gP8DAAAAAAAAAAAAAAAAAAAAAAD8/////wcAAAAAAAAHAAAAAAAAAAAAoP/5//8fAPABAAAA4AMAAAAAAAAA4ADMh////wAABgAACABgAAAAAAAAAADw0T8A/v8PAAAAAAwA/n8AOAAAAAAA+JHvD8D/fwAAAAAwIPz//wMDAADAAwD5w/4H/P8HAAAcAIP//////x8AgP///3++8YD/HwAA/B8A///////////w/////x9++B8AAOD/8///////////zP//////+QM/wAcA3+///////////w/w/////xEc8AEAAP7+////////////gP////8HeAAcAADw5////////////ADgAf//f4AvAAAAAH78////////H8QAAAyA//8f+AcAAIBB4/////////8ADwAAAPD//5//AQAAHBz/////////A3AAAAAA/v///T8AAGDz//////////8DAwAAAMD/////AwAA+P//////////PwAAAAAA+P///2MAAAD+//////////8CAAAAAAD///8/CAAA4P//////////LwAAAAAA8P///wcAAAD+/+nz/////38AAAAAAAD///8HAAAA/NgPPP//////MQAAAAAA8P//PwAAAOBH9v/n/////wcBAAAAAAD///8BAAAAPgD7f/7///8xEAAAAAAA4P//DwAAAMB5Iv/v////f8YBAAAAAAD8//8AAAAA+AcA//////8jDwAAAAAAgP//AwAAAMD/Afj/////fxgAAAAAAADw/x8AAAAA/n////////8HAAAAAAAAAP4HAwAAAOD////7////fwAAAAAAAACgHyAAAACA//9/f/////8DAAAAAAAAAPQBAAAAAPz///8v+v//PwAAAAAAAAAAHiAAAADA/////g////8EAAAAAAAAAOAjCAAAAP7//9//4D//AgAAAAAAAAAAPAMGAADA/////Qf84BcAAAAAAAAAAAA/AAAAAPz//78fgAf+QAAAAAAAAAAAAA8AAADg////+wA4gB8EAAAAAAAAAADAAAAAAPz///8BgAP4AQAAAAAAAAAAAAgPAADA////7wAwgAwYAAAAAAAAAAAA/w8AAPj///8HAAcIAAEAAAAAAAAAAID/AQAA////fwBAAAEQAAAAAAAAAAAA+P8AAODj//8DAAA0GAAAAAAAAAAAAID/HwAAAPj/HwAAgMMBAAAAAAAAAAAA/P8BAACA//8AAAA4XwAAAAAAAAAAAMD/fwAAAPz/BwAAAOMFAQAAAAAAAAAA/P8/AACA/z8AAABgbvABAAAAAAAAAOD//w8AAPD/AwAAAAQAfAIAAAAAAAAA/P//AQAA/z8AAACAA4APAAAAAAAAAMD//w8AAPD/AwAAAAAQsAEAAAAAAAAA+P//AAAA/j8AAAAAAAAAAAAAAAAAAAD//wcAAPD/QwAAAACAIwAAAAAAAAAA8P9/AAAA/z8GAAAAAD8GAAAAAAAAAAD8/wcAAPD/cwAAAAD4fwAAAAAAAAAAgP8/AAAA/w8HAAAAgP8PAAAAAAAAAAD4/wMAAOD/MAAAAAD//wEBAAAAAAAAgP8fAAAA/g8DAAAA+P8/AAAAAAAAAAD4PwAAAOB/EAAAAID//wMAAAAAAAAAwP8DAAAA/gMAAAAA+P9/AAAAAAAAAAD8HwAAAMA/AAAAAID//wcAAAAAAAAAwP8BAAAA+AEAAAAA8P9/AAAAAAAAAAD8DwAAAIAPAAAAAAAP/gMAAAAAAAAAwH8AAAAAAAAAAAAAEIAfAAAAAAAAAAD+AwAAAAAAAAAAAAAA8AEgAAAAAAAA4A8AAAAAAAAAAAAAAAAAAAYAAAAAAAB+AAAAAAAAAAAAAAAAgAAwAAAAAAAA4AMAAAAAAAAAAAAAAAAIgAEAAAAAAAAeAAAAAAAAAAAAAAAAAAAMAAAAAAAA8AEAAAAAAAAAAAAAAAAAAAAAAAAAAAAfAAAAAAAAAAAAAAAAAAAAAAAAAAAA8AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAOAAAAAAAAAAAAAAAAAAAAAAAAAAAAwAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAMAAAAAAAB8APD/3/8HAAAAAAAAAAAwAAAAAADA/P/h/////w8AAAAAAAAA4AcAAED6////z///////fwAAAAAAPAb+AADA//////////////8HAAD4/////wMAAP7/////////////HwCA+f////8BAID///////////////8AAPL/////BwAO////////////////DwAA+v/////nePD//////////////38AAOD/////////////////////////H/Af+P//////////////////////////////////////////////////////////////////////////////////////';
  $$('[data-globe]').forEach(cv => {
    const ctx = cv.getContext('2d'); if (!ctx) return;
    const D = Math.PI / 180, MW = 180, MH = 90;
    const bits = atob(LAND);
    const land = (lat, lon) => {
      const x = ((Math.floor((lon + 180) / 360 * MW) % MW) + MW) % MW;
      const yy = clamp(Math.floor((90 - lat) / 180 * MH), 0, MH - 1);
      const i = yy * MW + x; return (bits.charCodeAt(i >> 3) >> (i & 7)) & 1;
    };
    const vec = (lat, lon) => { const a = lat * D, o = lon * D; return [Math.cos(a) * Math.sin(o), Math.sin(a), Math.cos(a) * Math.cos(o)]; };
    const pts = [];
    const step = innerWidth < 860 ? 3 : 2.25;
    for (let lat = -58; lat <= 82; lat += step) {
      const n = Math.max(1, Math.round(360 * Math.cos(lat * D) / step));
      for (let k = 0; k < n; k++) { const lon = -180 + 360 * (k + (Math.round(lat / step) % 2) * .5) / n; if (land(lat, lon)) pts.push(vec(lat, lon)); }
    }
    const places = [
      { n: 'Geneva', lat: 46.2, lon: 6.14, home: true },
      { n: 'Reichenau an der Rax', lat: 47.7, lon: 15.84 },
      { n: 'Kampala', lat: .35, lon: 32.58 },
      { n: 'Gaborone', lat: -24.65, lon: 25.91 }
    ].map(p => Object.assign(p, { v: vec(p.lat, p.lon) }));
    const slerp = (a, b, t) => {
      const dot = clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1), om = Math.acos(dot), so = Math.sin(om) || 1;
      const k1 = Math.sin((1 - t) * om) / so, k2 = Math.sin(t * om) / so, lift = 1 + Math.sin(Math.PI * t) * Math.min(.34, om * .42);
      return [(a[0] * k1 + b[0] * k2) * lift, (a[1] * k1 + b[1] * k2) * lift, (a[2] * k1 + b[2] * k2) * lift];
    };
    const arcs = places.slice(1).map((p, i) => ({ to: p, off: i * .31, pts: Array.from({ length: 49 }, (_, k) => slerp(places[0].v, p.v, k / 48)) }));

    let W = 0, H = 0, R = 0, dpr = 1, base = -16 * D, rot = base, tilt = .36, vr = 0, drag = false, px = 0, py = 0, run = false, t0 = performance.now(), intro = 0;
    const size = () => {
      const r = cv.getBoundingClientRect(); dpr = Math.min(2, devicePixelRatio || 1);
      W = cv.width = Math.round(r.width * dpr); H = cv.height = Math.round(r.height * dpr); R = Math.min(W, H) * .47;
    };
    size(); addEventListener('resize', size);
    const proj = v => {
      const cr = Math.cos(rot), sr = Math.sin(rot), ct = Math.cos(tilt), st = Math.sin(tilt);
      const x = v[0] * cr + v[2] * sr, z0 = -v[0] * sr + v[2] * cr;
      const y = v[1] * ct - z0 * st, z = v[1] * st + z0 * ct;
      return [W / 2 + x * R, H / 2 - y * R, z];
    };
    cv.addEventListener('pointerdown', e => { drag = true; px = e.clientX; py = e.clientY; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - px, dy = e.clientY - py; px = e.clientX; py = e.clientY;
      base += dx * .0045; vr = dx * .0045; tilt = clamp(tilt + dy * .003, -.5, 1);
    });
    const end = () => { drag = false; };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);

    const INK = '20,39,43', TEAL = '12,93,99', AMB = '221,143,37';
    const draw = now => {
      if (!run) return;
      const t = (now - t0) / 1000;
      intro = Math.min(1, intro + .012);
      if (!drag) { base += vr; vr *= .94; }
      rot = base + Math.sin(t * .11) * .62;
      const k = easeOut(intro);
      ctx.clearRect(0, 0, W, H);
      // sphere
      const g = ctx.createRadialGradient(W / 2 - R * .35, H / 2 - R * .4, R * .05, W / 2, H / 2, R);
      g.addColorStop(0, 'rgba(255,253,247,.95)'); g.addColorStop(.7, 'rgba(236,228,212,.75)'); g.addColorStop(1, 'rgba(224,213,191,.9)');
      ctx.beginPath(); ctx.arc(W / 2, H / 2, R * k, 0, 6.2832); ctx.fillStyle = g; ctx.fill();
      ctx.lineWidth = dpr; ctx.strokeStyle = `rgba(${INK},.16)`; ctx.stroke();
      ctx.beginPath(); ctx.arc(W / 2, H / 2, R * 1.07 * k, 0, 6.2832); ctx.setLineDash([2 * dpr, 7 * dpr]); ctx.strokeStyle = `rgba(${INK},.22)`; ctx.stroke(); ctx.setLineDash([]);
      // land dots (4 alpha buckets)
      const buckets = [[], [], [], []];
      for (let i = 0; i < pts.length; i++) { const p = proj(pts[i]); if (p[2] > .02) buckets[Math.min(3, (p[2] * 4) | 0)].push(p); }
      buckets.forEach((b, bi) => {
        ctx.fillStyle = `rgba(${INK},${(.2 + bi * .2) * k})`;
        const s = (1.05 + bi * .42) * dpr;
        for (let i = 0; i < b.length; i++) ctx.fillRect(b[i][0] - s / 2, b[i][1] - s / 2, s, s);
      });
      // arcs
      arcs.forEach(a => {
        const grow = clamp((intro - .35) / .5);
        const nmax = Math.floor(a.pts.length * easeOut(grow));
        ctx.beginPath(); let pen = false;
        for (let i = 0; i < nmax; i++) { const p = proj(a.pts[i]); if (p[2] > -.05) { pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; } else pen = false; }
        ctx.lineWidth = 1.5 * dpr; ctx.strokeStyle = `rgba(${AMB},.9)`; ctx.stroke();
        const tt = (t * .22 + a.off) % 1, pi = a.pts[Math.floor(tt * 48)], pp = proj(pi);
        if (grow >= 1 && pp[2] > 0) { ctx.beginPath(); ctx.arc(pp[0], pp[1], 3.2 * dpr, 0, 6.2832); ctx.fillStyle = `rgb(${AMB})`; ctx.fill(); }
      });
      // places
      ctx.font = `${11 * dpr}px "DM Mono", ui-monospace, monospace`; ctx.textBaseline = 'middle';
      places.forEach((p, i) => {
        const q = proj(p.v); if (q[2] < .05) return;
        const pulse = (t * .7 + i * .27) % 1, col = p.home ? AMB : TEAL;
        ctx.beginPath(); ctx.arc(q[0], q[1], (5 + pulse * 20) * dpr, 0, 6.2832); ctx.strokeStyle = `rgba(${col},${(1 - pulse) * .7 * k})`; ctx.lineWidth = 1.2 * dpr; ctx.stroke();
        ctx.beginPath(); ctx.arc(q[0], q[1], (p.home ? 5.5 : 4) * dpr, 0, 6.2832); ctx.fillStyle = `rgba(${col},${k})`; ctx.fill();
        ctx.beginPath(); ctx.arc(q[0], q[1], (p.home ? 5.5 : 4) * dpr, 0, 6.2832); ctx.strokeStyle = 'rgba(245,240,230,.95)'; ctx.lineWidth = 1.5 * dpr; ctx.stroke();
        if (W / dpr > 520) {
          const label = p.n.toUpperCase(), tw = ctx.measureText(label).width, left = i === 1;
          const lx = left ? q[0] + 12 * dpr : q[0] - tw - 12 * dpr, ly = q[1] + (i === 1 ? -14 : 12) * dpr * (p.home ? -1 : 1);
          ctx.fillStyle = `rgba(245,240,230,${.86 * k * clamp(q[2] * 3)})`; ctx.fillRect(lx - 5 * dpr, ly - 9 * dpr, tw + 10 * dpr, 18 * dpr);
          ctx.fillStyle = `rgba(${INK},${k * clamp(q[2] * 3)})`; ctx.fillText(label, lx, ly + dpr);
        }
      });
      requestAnimationFrame(draw);
    };
    if (RM) { run = true; intro = 1; requestAnimationFrame(now => { draw(now); run = false; }); }
    else whenVisible(cv, v => { if (v && !run) { run = true; requestAnimationFrame(draw); } else if (!v) run = false; });
  });

  /* ------------------------------------------------------------------ *
   * Network canvas (dark sections)
   * ------------------------------------------------------------------ */
  $$('[data-net]').forEach(cv => {
    const ctx = cv.getContext('2d'); if (!ctx || RM) return;
    let W = 0, H = 0, dpr = 1, nodes = [], run = false, mx = -9999, my = -9999;
    const size = () => {
      const r = cv.getBoundingClientRect(); dpr = Math.min(1.75, devicePixelRatio || 1);
      W = cv.width = Math.round(r.width * dpr); H = cv.height = Math.round(r.height * dpr);
      const n = Math.round(clamp(r.width * r.height / 17000, 26, 90));
      nodes = Array.from({ length: n }, (_, i) => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .28 * dpr, vy: (Math.random() - .5) * .28 * dpr, a: i % 7 === 0 }));
    };
    size(); addEventListener('resize', size);
    cv.parentElement.addEventListener('mousemove', e => { const r = cv.getBoundingClientRect(); mx = (e.clientX - r.left) * dpr; my = (e.clientY - r.top) * dpr; }, { passive: true });
    cv.parentElement.addEventListener('mouseleave', () => { mx = my = -9999; });
    const draw = () => {
      if (!run) return;
      ctx.clearRect(0, 0, W, H);
      const L = 150 * dpr;
      for (const n of nodes) {
        n.x += n.vx; n.y += n.vy;
        if (n.x < 0 || n.x > W) n.vx *= -1; if (n.y < 0 || n.y > H) n.vy *= -1;
        const dm = Math.hypot(n.x - mx, n.y - my);
        if (dm < 190 * dpr) { n.x += (n.x - mx) / dm * .7 * dpr; n.y += (n.y - my) / dm * .7 * dpr; }
      }
      ctx.lineWidth = dpr;
      for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i], b = nodes[j], d = Math.hypot(a.x - b.x, a.y - b.y);
        if (d < L) { ctx.strokeStyle = `rgba(${a.a || b.a ? '248,184,78' : '24,168,174'},${(1 - d / L) * .38})`; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
      }
      for (const n of nodes) {
        ctx.fillStyle = n.a ? 'rgba(248,184,78,.95)' : 'rgba(245,240,230,.55)';
        const s = (n.a ? 5 : 3) * dpr; ctx.save(); ctx.translate(n.x, n.y); ctx.rotate(.7854); ctx.fillRect(-s / 2, -s / 2, s, s); ctx.restore();
      }
      requestAnimationFrame(draw);
    };
    whenVisible(cv, v => { if (v && !run) { run = true; requestAnimationFrame(draw); } else if (!v) run = false; });
  });
})();
