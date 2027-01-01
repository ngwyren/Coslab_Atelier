/* ==========================================================
   App bootstrap: router, header, language switcher
   ========================================================== */
(function (CL) {
  CL.pages = CL.pages || {};
  // stylesheets loaded without holding up the first paint (media="print" until now): switched on
  // here instead of an onload="" attribute, which the Content Security Policy does not allow
  document.querySelectorAll('link[data-async-css]').forEach((l) => {
    if (l.sheet) l.media = 'all'; else l.addEventListener('load', () => { l.media = 'all'; }, { once: true });
  });
  // A first visit: the words wait for their face (css/base.css, "faceWait"), so none is drawn in a
  // stand-in face and then seen to change shape, as the top bar's names did on every first load.
  // At most a second: then they show anyway (the stylesheet lets them in by itself a little later).
  const html = document.documentElement, faces = document.fonts && document.fonts.load ? document.fonts : null;
  const uiFace = (text) => (faces ? Promise.all(['400', '500', '600', '700'].map((w) => faces.load(w + ' 13px "Plus Jakarta Sans"', text))).catch(() => {
    // its files are not where css/tokens.css says: Google's own stylesheet knows
    if (!document.getElementById('uiFace')) document.head.append(CL.h('link#uiFace', { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap' }));
  }) : Promise.resolve());
  // css/editor.css is in use (index.html). Only the home page can be drawn without it; any other waits.
  const moreStyles = document.getElementById('moreStyles');
  let dressed = !moreStyles || (!!moreStyles.sheet && !moreStyles.lost);
  const dress = dressed ? Promise.resolve() : new Promise((done) => {
    const over = () => { dressed = true; done(); };
    // lost on the way (.lost: before this script ran, index.html): asked for twice more. Without it the Studio is a heap of bare words
    const waitFor = (link, tries) => {
      const again = () => {
        if (!tries) { over(); return; }
        setTimeout(() => { const next = link.cloneNode(); link.replaceWith(next); waitFor(next, tries - 1); }, tries > 1 ? 600 : 1500);
      };
      link.addEventListener('load', () => { link.media = 'all'; over(); }, { once: true });
      if (link.lost) again(); else link.addEventListener('error', again, { once: true });
    };
    waitFor(moreStyles, 2);
  });
  let wordsIn = false, nowShown;
  // CL.shown: the page now being built is on show (a first page: below; one after another: comeIn).
  // What is meant to be seen from its start, or to wait until the entrance is over, waits for it.
  CL.shown = new Promise((done) => { nowShown = done; });
  // CL.ahead(promise): something a page draws ahead, unseen, before it comes on show (a rehearsal of
  // what the visitor will open: js/pages/gallery.js). The page waits for it, within its limit.
  const ahead = new Set();
  CL.ahead = (work) => { const over = () => ahead.delete(work); ahead.add(work); work.then(over, over); return work; };
  const showWords = () => {
    if (wordsIn) return;
    wordsIn = true;
    // still held back by the stylesheet: they come in with a short fade (later, they are there already)
    if (performance.now() < 2800) { html.classList.add('face-in'); setTimeout(() => html.classList.remove('face-in'), 500); }
    html.classList.add('has-face');
    nowShown();
  };
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  // the letters are waited for until a second after the visit began, no longer
  const lettersBy = wait(Math.max(0, 1000 - performance.now()));
  setTimeout(showWords, 2500); // whatever happens
  // Until then the page draws itself unseen (css/base.css, faceWait), and it is shown once its frames
  // come evenly: none late for CALM ms and nothing still drawn ahead, waited for at most SETTLE ms
  // after the page is built. Shown the moment the letters were in, a new visitor's page stood still
  // two to four times in its first half second (the browser making what it draws for the first
  // time), in the middle of its entrance. A page that comes after another does the same (comeIn).
  // Late: over twice the shortest frame seen (a slow device's own pace is not lateness), 34 ms at least.
  const CALM = 50, SETTLE = 700, ENTER = 500;
  const calm = (most) => Promise.race([wait(most), new Promise((done) => {
    let last = 0, since = 0, pace = 17; // counted from the first frame after the page is built
    const look = (now) => {
      const took = last ? now - last : 0;
      if (took > 4 && took < pace) pace = took;
      if (!last || ahead.size || took > Math.max(34, pace * 2.2)) since = now;
      last = now;
      if (now - since >= CALM) done(); else requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  })]);
  // A picture of the site that did not come (a lost answer on a busy first visit) is asked for again,
  // a few times: it used to stay an empty card until the page was loaded again
  document.addEventListener('error', (e) => {
    const im = e.target;
    if (!im || im.tagName !== 'IMG') return;
    const src = im.getAttribute('src') || '', n = +im.dataset.again || 0;
    if (n >= 3 || /^(blob|data):/.test(src) || !src) return;
    im.dataset.again = n + 1;
    setTimeout(() => { if (im.isConnected && im.getAttribute('src') === src) { im.removeAttribute('src'); im.src = src; } }, 500 * (n + 1) * (n + 1));
  }, true);
  const app = document.getElementById('app');
  let cleanup = null;
  let current = null;
  let redrawn = 0;
  // Scroll position per history entry, so Back/Forward return to where the visitor was. The browser's
  // own restoration runs before the faded-out page is rebuilt (and clamps to the old page's height).
  const scrollPos = new Map();
  let curId = null;
  function entryId() {
    if (!(history.state && history.state.id)) {
      try { history.replaceState(Object.assign({}, history.state, { id: CL.uid('h') }), ''); } catch (e) { return null; }
    }
    return history.state.id;
  }

  // The 3D view and the export, for the Studio and for the pictures and files the other pages make
  const MAKER = [
    'js/render/parsers.js?v=2',
    'js/render/preview3d.js?v=135',
    'js/render/print-guide.js?v=5',
    'js/render/exporter.js?v=38',
  ];
  // asked for together, run one by one in order
  const fetchAhead = (list) => list.forEach((src) => { if (!document.querySelector(`link[href="${src}"]`)) document.head.append(CL.h('link', { rel: 'preload', as: 'script', href: src })); });
  const runAll = (list, first) => list.reduce((p, src) => p.then(() => CL.loadScript(src)), first);
  /** Lettering into outlines, for an SVG file (exporter.js saveSVG). */
  CL.loadOutline = () => CL.loadScript('js/data/font-files.js?v=1').then(() => CL.loadScript('js/render/outline.js?v=1'));
  let makerLoad = null;
  CL.loadMaker = () => {
    if (!makerLoad) {
      fetchAhead(MAKER);
      makerLoad = runAll(MAKER, Promise.resolve()).catch((err) => { makerLoad = null; throw err; }); // a failed load may be tried again
    }
    return makerLoad;
  };

  // The Studio's scripts, loaded in this order the first time the Studio opens (raise a file's ?v= here
  // when it changes, as for the scripts in index.html). Other pages do not pay for them: about 100 KB
  // compressed that every visit used to download and parse before the home page could start
  const FIRST_PAINT = 'js/studio/first-paint.js?v=8';
  const STUDIO = [
    'js/render/light.js?v=1',
    'js/render/box.js?v=27',
    'js/render/booth.js?v=5',
    'js/render/hq-render.js?v=195',
    'js/render/logo-vector.js?v=4',
    'js/components/pantone-picker.js?v=31',
    'js/studio/fields.js?v=3',
    'js/studio/leave-dialog.js?v=12',
    'js/studio/tour.js?v=4',
    'js/studio/fit.js?v=8',
    FIRST_PAINT,
    'js/studio/shape-photos.js?v=17',
    'js/studio/box-stage.js?v=27',
    'js/studio/box-panel.js?v=26',
    'js/pages/editor.js?v=256',
  ];
  let studioLoad = null;
  CL.loadStudio = () => {
    if (!studioLoad) {
      // (the 3D library with them: the Studio makes its 3D view as it opens)
      fetchAhead([...MAKER, ...STUDIO, ...(CL.slowNet() ? [] : ['vendor/three.min.js'])]);
      studioLoad = runAll(STUDIO, CL.loadMaker())
        .catch((err) => { studioLoad = null; throw err; }); // a failed load may be tried again
    }
    return studioLoad;
  };

  const ROUTES = {
    '': { page: 'home', nav: 'home' },
    design: { page: 'design', nav: 'design' },
    editor: { page: 'editor', nav: 'design', studio: true, appMode: true },
    gallery: { page: 'gallery', nav: 'gallery' },
    'my-designs': { page: 'my-designs', nav: 'my-designs' },
    admin: { page: 'admin', nav: 'gallery' }, // the owner's review of community designs (not in the menu)
  };

  function parse() {
    const raw = location.hash.replace(/^#\/?/, '');
    const [pathPart, qs] = raw.split('?');
    const segs = pathPart.split('/').filter(Boolean);
    const query = Object.fromEntries(new URLSearchParams(qs || ''));
    return { segs, key: segs[0] || '', sub: segs[1] || '', query };
  }

  /** Split a link's words into letters that roll up on hover (the link keeps its name for screen readers). */
  CL.rollLetters = (root = document) => {
    root.querySelectorAll('a.roll-me').forEach((a) => {
      const text = a.textContent.trim();
      if (!text || a.querySelector('.roll')) return; // already split (a language change puts plain text back)
      a.setAttribute('aria-label', text);
      const roll = document.createElement('span');
      roll.className = 'roll';
      roll.setAttribute('aria-hidden', 'true');
      // the wave takes at most a quarter second to cross a long line (an email): 30ms a letter for short
      // words, less for long ones, so the last letters are not still waiting when the pointer moves on
      const step = CL.round(Math.min(30, 240 / Math.max(1, text.length - 1)), 1);
      roll.style.setProperty('--step', step + 'ms');
      // A roll that has started plays through before it rolls back: passing quickly from one line to
      // the next, the first finishes its wave and returns, instead of half its letters turning back
      // mid-way (it looked stuck). Hovering again in the meantime keeps it up.
      const wave = 300 + step * (text.length - 1);
      [...text].forEach((c, i) => {
        const ch = document.createElement('span');
        ch.className = 'roll-ch';
        ch.style.setProperty('--i', i);
        const glyph = c === ' ' ? '\u00a0' : c;
        ch.innerHTML = '<span></span><span></span>';
        ch.firstChild.textContent = glyph;
        ch.lastChild.textContent = glyph;
        roll.append(ch);
      });
      a.replaceChildren(roll);
      a._rollWave = wave;
      if (a._rollWired) return; // split anew: it listens already
      a._rollWired = true;
      let since = 0, backT = 0;
      a.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'touch') return;
        clearTimeout(backT);
        if (!a.classList.contains('is-rolled')) { since = performance.now(); a.classList.add('is-rolled'); }
      });
      a.addEventListener('pointerleave', () => {
        clearTimeout(backT);
        backT = setTimeout(() => a.classList.remove('is-rolled'), Math.max(0, a._rollWave - (performance.now() - since)));
      });
    });
  };

  /** Change the page in one go and let the browser blend the old look into the new one
   *  (light/dark, another language). Where the browser can't, the change is simply made. */
  CL.smoothly = (change, until, from) => {
    const root = document.documentElement;
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden) { change(); return; }
    // measured before anything changes: after, the whole page was laid out for it
    const r = from && from.getBoundingClientRect(), x = r && r.left + r.width / 2, y = r && r.top + r.height / 2;
    const far = r && Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    // until: the new picture is shown only once this is over (the old one stands meanwhile)
    // from: an element. The new look spreads from it as a circle, whole at every point, instead of blending in (base.css)
    const vt = document.startViewTransition(() => {
      // (with the change itself: a class of the whole page has all of it looked through again)
      root.classList.toggle('is-new-words', !!until); // other words: the old ones go quickly, not to be read through the new (base.css)
      root.classList.toggle('is-at-once', document.body.classList.contains('nav-open')); // the menu's large words: never two at one place
      root.classList.toggle('is-spreading', !!from);
      change();
      return until && until();
    });
    if (from) {
      vt.ready.then(() => root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] },
        { duration: 640, easing: CL.curve('move'), fill: 'both', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
    }
    // a quick second change cuts the first blend short: that is fine, not an error
    [vt.ready, vt.finished, vt.updateCallbackDone].forEach((p) => p.catch(() => {}));
  };

  // Back to the page this one was opened from, as it was left (its scroll, the Archive's order); false if that is not the one before
  const cameFrom = new Map(); // history entry -> the page it was opened from
  CL.goBack = (hash) => {
    if (!curId || cameFrom.get(curId) !== hash) return false;
    history.back();
    return true;
  };
  CL.go = (hash) => { if (location.hash !== hash) location.hash = hash; }; // (pressed twice: once is enough)

  // Page change: fade the old page out, then build the new one and let it rise in
  let leaving = 0;
  // Leaving the Studio with unsaved edits asks first, whatever the way out (browser Back, menu, links).
  // The page registers CL.leaveGuard(toHash): true to go at once, or a promise of true/false.
  let guarding = false;
  // Back/Forward lands on an entry seen before (it carries an id); a link makes a new one (no state).
  const traversed = () => !!(history.state && history.state.id);
  // The page stays up, so its address goes back (neither call fires a hashchange). After Back/Forward
  // the target entry must survive: the page is pushed just after it instead of written over it, so
  // going on is one step back onto the very entry (its scroll spot included).
  function stay() {
    const st = curId ? { id: curId } : null;
    if (traversed()) history.pushState(st, '', current.hash); else history.replaceState(st, '', current.hash);
    CL.nav.mark(current.route.nav);
  }
  /** Back with something open over the page (a dialog, the menu) shuts that, and the page stays. */
  function shutOver() {
    if (!current || guarding || CL.leaveGuardPass || !traversed()) return false;
    if (!CL.nav.isOpen && !CL.backFromDialog()) return false;
    CL.nav.close();
    stay();
    return true;
  }
  function guardLeave() {
    const next = ROUTES[parse().key] || ROUTES[''];
    if (!current || current.route.page !== 'editor' || next.page === 'editor' || typeof CL.leaveGuard !== 'function') return false;
    if (CL.leaveGuardPass) { CL.leaveGuardPass = false; return false; }
    const to = location.hash, back = traversed();
    if (guarding) { stay(); return true; } // the question is already open
    const ok = CL.leaveGuard(to);
    if (ok === true) return false;
    stay();
    guarding = true;
    Promise.resolve(ok).then((go) => {
      guarding = false;
      if (!go) return;
      CL.leaveGuardPass = true;
      if (back) history.back(); else location.hash = to;
    });
    return true;
  }

  function navigate() {
    // keep the outgoing page's spot (curId is still its entry; scroll events can lag a frame behind)
    if (curId) scrollPos.set(curId, window.scrollY);
    if (shutOver() || guardLeave()) return;
    const nextRoute = ROUTES[parse().key] || ROUTES[''];
    const covered = CL.flight.leaving(nextRoute.page); // the Studio's room comes up over the page, which then stays as it is
    CL.nav.mark(nextRoute.nav);
    CL.nav.going();
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const body = document.body;
    body.classList.remove('route-leaving', 'route-entering');
    if (reduce || !app.firstChild) { render(); CL.nav.close(); return; }
    const id = ++leaving;
    app.classList.add('is-leaving');
    // the header and footer live outside #app: when the Studio's app-mode is about to hide or show
    // them, fade them with the page instead of letting them pop at the swap (layout.css)
    const nextPage = CL.pages[nextRoute.page];
    const modeFlips = !!(nextPage ? nextPage.appMode : nextRoute.appMode) !== body.classList.contains('app-mode');
    if (modeFlips && !covered) body.classList.add('route-leaving');
    // swap once the old page has fully faded (#app's 0.28 s opacity transition, layout.css), not
    // on a fixed timer that cut the last ~15% to blank in one frame; 320 ms covers a missed event
    let swapped = false, timer = 0;
    const onEnd = (e) => { if (e.target === app && e.propertyName === 'opacity') swap(); };
    const swap = () => {
      if (swapped) return;
      if (!dressed && nextRoute.page !== 'home') { dress.then(swap); return; } // its styles are nearly here
      swapped = true;
      clearTimeout(timer);
      app.removeEventListener('transitionend', onEnd);
      if (id !== leaving) return;
      app.classList.remove('is-leaving');
      if (body.classList.contains('route-leaving')) body.classList.replace('route-leaving', 'route-entering');
      comeIn(render, () => body.classList.remove('route-entering'));
    };
    if (covered) covered.then(swap); else app.addEventListener('transitionend', onEnd);
    timer = setTimeout(swap, covered ? 700 : 320);
  }

  // A page that comes after another: built and drawn unseen first (#app.is-entering: almost nothing,
  // css/layout.css), it rises once its frames come evenly (calm), ENTER ms at most. A browser makes what
  // it draws the first time it meets it: rising at once, a page new to it stood still two to four times
  // on its way in.
  let entering = 0;
  function comeIn(draw, then) {
    const mine = ++entering;
    let on;
    CL.shown = new Promise((done) => { on = done; });
    app.classList.add('is-entering');
    draw();
    CL.flight.arrive();
    calm(ENTER).then(() => {
      if (mine === entering) { app.classList.remove('is-entering'); CL.nav.close(); if (then) then(); }
      on();
    });
  }

  function render(opts = {}) {
    const r = parse();
    // an unknown or removed page (old #/settings bookmarks) shows Home: make the address say so
    // (replaceState fires no hashchange, so this does not render twice)
    if (!ROUTES[r.key] && location.hash) {
      try { history.replaceState(history.state, '', location.pathname + location.search + '#/'); } catch (e) { /* the page still shows Home */ }
    }
    const route = ROUTES[r.key] || ROUTES[''];
    if (!dressed && route.page !== 'home') { // its styles are still on their way: the page comes with them
      const want = location.hash;
      if (route.studio) CL.loadStudio().catch(() => {}); // (its scripts beside them)
      dress.then(() => { if (location.hash === want) render(opts); });
      return;
    }
    const page = CL.pages[route.page];
    if (!page && route.studio) {
      // the Studio's scripts are not loaded yet: the old page goes, then the Studio comes once they are
      if (typeof cleanup === 'function') { try { cleanup(); } catch (e) { console.error(e); } }
      cleanup = null;
      // Meanwhile the page is already the Studio's: no menu or footer (they came back with the menu on
      // Design, as if the way in stopped there), and a quiet ring if the wait is long. The Studio then
      // rises in as any page does.
      document.body.classList.toggle('app-mode', !!route.appMode);
      CL.nav.mark(route.nav);
      curId = null; // the old page's place is kept: the short page of the ring is not it
      app.replaceChildren(CL.h('div.studio-wait', { role: 'status', 'aria-label': 'Studio' }));
      const want = location.hash, draft = CL.store.getDraft();
      const scripts = CL.loadStudio();
      if (draft && draft.model && !CL.slowNet()) CL.loadMaker().then(() => CL.Preview3D.preload(CL.models.getModel(draft.model).id), () => {}); // its 3D file beside the rest of the scripts
      scripts.then(
        () => {
          if (location.hash !== want) return;
          comeIn(() => render(opts), () => document.body.classList.remove('route-entering')); // (the way in that began before the scripts were here ends with this one)
        },
        (err) => {
          console.error('[router] the Studio could not load', err);
          if (location.hash !== want) return;
          CL.flight.leaving('');
          // the menu back, so there is a way on
          document.body.classList.remove('app-mode');
          CL.nav.mark(route.nav);
          app.replaceChildren(CL.h('div.page.container', { style: { padding: '120px 0', textAlign: 'center' } },
            CL.h('p', { text: t('ui.studioFail') }),
            CL.h('p', null, CL.h('button.btn.btn-second', { type: 'button', text: 'Studio', onclick: () => render(opts) }))));
        });
      return;
    }
    const opened = !(history.state && history.state.id) && current && !opts.rerender; // by a press, not come back to
    curId = entryId();
    if (opened) cameFrom.set(curId, current.hash);
    const savedY = opts.rerender ? null : scrollPos.get(curId) || 0;
    if (typeof cleanup === 'function') { try { cleanup(); } catch (e) { console.error(e); } }
    cleanup = null;
    CL.closeMenu();
    // jump to the top while #app is empty and faded out: otherwise the footer becomes the scroll
    // anchor, the new page is built above it, and the smooth page scroll glides through it
    // (the Studio never scrolls: asked all the same, the browser laid all of it out once more, only to be thrown away)
    if (!opts.rerender && !(current && current.route.studio)) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    // a language change keeps the place scrolled to: the emptied page would be a short one, and the scroll
    // would slip to its top (a phone's long Archive went back to the start), so its height is held meanwhile
    const stay = opts.rerender ? window.scrollY : 0;
    if (stay) app.style.minHeight = app.offsetHeight + 'px';
    app.innerHTML = '';
    // a language change redraws the page where it stands: nothing rises in again, the words change in
    // place (layout.css); the mark goes once every such entrance would be long over
    clearTimeout(redrawn);
    app.classList.toggle('is-redrawn', !!opts.rerender);
    if (opts.rerender) redrawn = setTimeout(() => app.classList.remove('is-redrawn'), 2500);
    document.body.classList.toggle('app-mode', !!page.appMode);
    CL.nav.mark(route.nav);
    // the Studio remembers which page it was opened from: its way back leads there
    if (route.page === 'editor' && current && current.route.page !== 'editor') {
      CL.studioOrigin = { hash: ROUTES[current.r.key] ? '#/' + current.r.key : '#/', nav: current.route.nav };
      CL.store.saveTab('studioOrigin', CL.studioOrigin);
    }
    // only the very first page rises on its own (.page animation); later pages ride #app's rise and
    // re-renders (language) just blend, so the two rises never stack
    const routed = !!current;
    if (routed) document.documentElement.classList.add('is-routed');
    current = { route, r, hash: location.hash || '#/' };
    CL.leaveGuardPass = false;
    try {
      cleanup = page.render(app, { query: r.query, sub: r.sub, rerender: !!opts.rerender, y: savedY || 0 });
    } catch (err) {
      // a page that fails to build leaves a way on instead of a blank screen
      console.error('[router] page failed to render', route.page, err);
      cleanup = null;
      app.replaceChildren(CL.h('div.page.container', { style: { padding: '120px 0', textAlign: 'center' } },
        CL.h('h1', { text: 'Coslab Atelier' }),
        CL.h('p', null, CL.h('a.btn.btn-second', { href: '#/', text: t('nav.home') }))));
    }
    I18N.apply(document);
    if (stay) {
      app.style.minHeight = '';
      if (Math.abs(window.scrollY - stay) > 1) window.scrollTo({ top: stay, left: 0, behavior: 'instant' });
    }
    CL.rollLetters();
    document.title = route.page === 'home' ? `Coslab Atelier — ${t('home.what')}` : `${t(page.titleKey || 'nav.home')} — Coslab Atelier`;
    if (!opts.rerender) {
      // after a route change, move focus to the new page's heading so screen readers announce it
      // and Tab starts from the page, not from the nav link that was used (the first load keeps focus)
      if (routed) {
        const h = app.querySelector('h1');
        if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); } else app.focus({ preventScroll: true });
      }
      // a new page opens at the top; Back/Forward return to the saved spot ('instant': not html's smooth scroll)
      const to = () => window.scrollTo({ top: savedY, left: 0, behavior: 'instant' });
      to();
      // once more after layout settles, in case the page was still too short to reach it
      if (savedY) { requestAnimationFrame(to); setTimeout(to, 120); }
    }
  }

  /* ---------- Language switcher (Minimalist K-Beauty Style) ---------- */
  // a language picked from the menu: the switch is built anew in it, and keyboard focus goes back to
  // the new button instead of falling to the top of the page
  let langRefocus = false;
  function buildLangSwitch() {
    const host = document.getElementById('langSwitch');
    if (!host) return;
    host.innerHTML = '';
    const meta = I18N.meta;
    const btn = CL.h('button.lang-btn', {
      type: 'button',
      'aria-haspopup': 'menu',
      'aria-expanded': 'false',
      'aria-label': `${t('ui.language')}: ${meta.name}`,
      html: `<span class="lang-code-pill">${meta.code.toUpperCase()}</span><span class="lang-label">${meta.name}</span><svg class="lang-chevron" viewBox="0 0 10 6" fill="none"><path d="M1 1L5 5L9 1" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`
    });
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      CL.menu(btn, I18N.LANGS.map((l) => ({
        label: l.name,
        code: l.code.toUpperCase(),
        active: l.code === I18N.lang,
        onClick: () => { langRefocus = true; CL.setLang(l.code); },
      })));
      // their words are here by the time one is picked, one language after another once the menu is down
      if (!CL.slowNet()) wait(420).then(async () => { for (const l of I18N.LANGS) { await I18N.load(l.code); await wait(30); } }).catch(() => {});
    });
    host.appendChild(btn);
    if (langRefocus) { langRefocus = false; btn.focus({ preventScroll: true }); }
  }

  // Korean, Chinese and Japanese UI text needs the Noto faces (index.html loads only Latin ones)
  const INTL_LANGS = ['ko', 'zh', 'ja'];
  const intlFonts = (code) => (INTL_LANGS.includes(code) && CL.fonts && CL.fonts.loadIntl ? CL.fonts.loadIntl() : null);

  // The words of a new language are shown once their letters are here (a moment's wait at most): Vietnamese
  // marks and the Korean, Chinese and Japanese faces come as files of their own, and a word drawn in a
  // stand-in face first is seen to shift when its own arrives.
  const lettersIn = (sheet) => new Promise((done) => {
    const loading = () => !!document.fonts && [...document.fonts].some((f) => f.status === 'loading');
    let over = false, looks = 0;
    const end = () => { over = true; done(); };
    const look = () => {
      if (over) return;
      void document.body.offsetWidth; // the new words laid out: the files of their letters are asked for
      if (looks++ && !loading()) end(); else setTimeout(look, 40);
    };
    setTimeout(end, 700);
    Promise.resolve(sheet).then(() => setTimeout(look, 0));
  });
  // Vietnamese marks are a small file of the page's own face: here before the language menu shows its
  // "Tiếng Việt" or the page turns Vietnamese, so neither is drawn twice
  const viLetters = () => { if (document.fonts && document.fonts.load) ['400', '500', '600', '700'].forEach((w) => document.fonts.load(w + ' 12px "Plus Jakarta Sans"', 'ếệ').catch(() => {})); };

  let picked = '';
  CL.setLang = (code) => {
    const sheet = intlFonts(code);
    CL.store.saveSettings({ lang: code });
    picked = code;
    const change = () => { if (picked === code) CL.smoothly(() => I18N.setLang(code), () => lettersIn(sheet)); }; // (not if another was picked while its words came)
    if (I18N.has(code)) change(); else I18N.load(code).then(change);
  };

  /** What a new browser stops for on its way into the Studio is drawn ahead, all but clear, on the pages that lead there: a part
   *  at each moment of rest (js/studio/first-paint.js). One that has been there before has it all, and loses nothing. */
  function meetStudio() {
    if (CL.slowNet() || html.classList.contains('is-lite')) return;
    let touched = performance.now();
    const touch = () => { touched = performance.now(); }, hands = ['pointerdown', 'pointermove', 'wheel', 'scroll', 'keydown', 'touchstart'];
    const here = () => !!current && !current.route.studio;
    const moving = () => document.getAnimations().some((a) => a.playState === 'running' && a.effect && a.effect.getComputedTiming().endTime !== Infinity);
    const rest = async () => { do await wait(100); while (here() && (document.hidden || performance.now() - touched < 500 || moving())); };
    hands.forEach((e) => window.addEventListener(e, touch, { capture: true, passive: true }));
    CL.shown.then(() => dress).then(() => wait(900)).then(() => here() && CL.loadScript(FIRST_PAINT).then(() => CL.studio.firstPaint.way(rest, here)))
      .catch((e) => console.warn('[first paint]', e)).then(() => hands.forEach((e) => window.removeEventListener(e, touch, { capture: true })));
  }

  function init() {
    document.getElementById('year').textContent = new Date().getFullYear();
    // Set the language before any change listener exists: the first page is then built once, below
    I18N.setLang(CL.store.settings.lang || 'vi');
    // the first words wait for the letters of their language (Vietnamese marks are a file of their own)
    const sheet = intlFonts(I18N.lang);
    const letters = Promise.all([uiFace(I18N.lang === 'vi' ? 'Aế' : 'A'), sheet && lettersIn(sheet)]).catch(() => {});
    // (a page other than Home is built once its styles are here: it is waited for too)
    const settled = (ROUTES[parse().key] || ROUTES['']).page === 'home' ? calm(SETTLE) : dress.then(() => calm(SETTLE));
    Promise.all([Promise.race([letters, lettersBy]), settled]).then(showWords, showWords);
    // scroll is restored per history entry by render(), after the page is rebuilt
    try { history.scrollRestoration = 'manual'; } catch (e) { /* older browsers keep their own */ }
    window.addEventListener('scroll', () => { if (curId) scrollPos.set(curId, window.scrollY); }, { passive: true });
    CL.nav.init();
    meetStudio();
    // Mail and phone links: open the mail app or the dialler if there is one, and always copy the
    // address or number (as written on the page) with a short note
    document.querySelectorAll('a[data-copy-mail], a[data-copy-tel]').forEach((a) => a.addEventListener('click', (e) => {
      const tel = a.hasAttribute('data-copy-tel');
      // a computer has no dialler: the number is only copied (a phone still calls)
      if (tel && matchMedia('(hover: hover) and (pointer: fine)').matches) e.preventDefault();
      const text = tel ? (a.getAttribute('aria-label') || a.textContent).trim() : a.getAttribute('href').replace('mailto:', '');
      const done = () => CL.toast && CL.toast(tel ? t('ui.phoneCopied', { tel: text }) : t('ui.emailCopied', { mail: text }));
      if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, done); else done();
    }));
    // the ring of what has the focus is for the keyboard (css/base.css)
    document.addEventListener('pointerdown', () => html.classList.add('by-pointer'), true);
    document.addEventListener('keydown', (e) => { if (e.key === 'Tab' || e.key.startsWith('Arrow')) html.classList.remove('by-pointer'); }, true);
    CL.footer.init();
    // footer address lines (index.html holds the English): the leading words follow the language
    const info = [...document.querySelectorAll('.site-footer [data-info]')].map((el) => ({ el, v: el.dataset.v || el.textContent.replace(/^[^:]*:\s*/, '') }));
    const sayInfo = () => info.forEach(({ el, v }) => { el.textContent = t('footer.' + el.dataset.info, { v }); });
    sayInfo();
    I18N.onChange(sayInfo);
    (window.requestIdleCallback || ((fn) => setTimeout(fn, 1200)))(viLetters);
    const header = document.getElementById('siteHeader');
    window.addEventListener('scroll', () => header.classList.toggle('scrolled', window.scrollY > 4), { passive: true });

    // Light / dark, remembered. Every .theme-btn switches it: the header's, and the one the Studio
    // puts in its own top bar (CL.themeButton), where the header is not on screen.
    const savedTheme = () => (CL.store.settings.theme === 'dark' ? 'dark' : 'light');
    const paintThemeBtn = (btn, mode) => {
      btn.innerHTML = CL.icon(mode === 'dark' ? 'sun' : 'moon');
      btn.setAttribute('aria-label', t(mode === 'dark' ? 'ui.lightTheme' : 'ui.darkTheme'));
      btn.title = btn.getAttribute('aria-label');
      return btn;
    };
    const setTheme = (mode) => {
      document.documentElement.setAttribute('data-theme', mode);
      document.querySelectorAll('.theme-btn').forEach((btn) => paintThemeBtn(btn, mode));
      // the browser's own bar (a phone's top bar) in the page's background, not the device's light or dark
      const bar = document.querySelector('meta[name="theme-color"]');
      if (bar) bar.content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || (mode === 'dark' ? '#0b0b0b' : '#ffffff');
    };
    /** A theme button for a page that hides the header; `cls`: more classes, e.g. '.icon-btn.sm'. */
    CL.themeButton = (cls = '') => paintThemeBtn(CL.h('button.theme-btn' + cls, { type: 'button' }), savedTheme());
    setTheme(savedTheme());
    // relabel the theme buttons when the language changes
    I18N.onChange(() => setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'));
    document.addEventListener('click', (e) => {
      const btn = e.target.closest && e.target.closest('.theme-btn');
      if (!btn) return;
      // from the saved choice, not the page: during the blend the page still shows the old one
      const next = savedTheme() === 'dark' ? 'light' : 'dark';
      CL.store.saveSettings({ theme: next });
      CL.smoothly(() => setTheme(next), null, btn);
    });
    I18N.onChange(() => {
      buildLangSwitch();
      I18N.apply(document);
      render({ rerender: true });
    });
    window.addEventListener('hashchange', navigate);
    // Skip link: move focus into the page here; following href="#app" would make the router read 'app' as a page and open Home
    const skip = document.querySelector('.skip-link');
    if (skip) skip.addEventListener('click', (e) => { e.preventDefault(); app.focus({ preventScroll: true }); });

    if (!I18N.LANGS.length) return;
    buildLangSwitch();
    render();
  }

  // (another language than the site's first may still be on its way: js/i18n/i18n.js)
  document.addEventListener('DOMContentLoaded', () => { const lang = CL.store.settings.lang; if (!lang || I18N.has(lang)) init(); else I18N.load(lang).then(init); });

  // Keeps the site's files on the device between visits (sw.js). Only on the real site: on a
  // computer running it locally, kept copies would hide the edits being made
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  }
})(window.CL);
