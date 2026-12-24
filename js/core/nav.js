/* ==========================================================
   COSLAB — Navigation
   Desktop: floating pill nav with a sliding white indicator
            (stays on the active route; hover only changes the text colour,
            keyboard focus still moves it so the focused item is visible).
   Mobile:  "Menu" button opens a full-screen overlay with
            large numbered links and a language row.
   ========================================================== */
(function (CL) {
  const LINKS = [
    { href: '#/', route: 'home', key: 'nav.home' },
    { href: '#/gallery', route: 'gallery', key: 'nav.gallery' },
    { href: '#/design', route: 'design', key: 'nav.design' },
    { href: '#/my-designs', route: 'my-designs', key: 'nav.myDesigns' },
  ];

  let nav, indicator, toggle, overlay, isOpen = false, lastFocus = null, hideT;

  /* ---------- Desktop sliding indicator ---------- */
  function moveIndicatorTo(el, instant) {
    if (!indicator) return;
    if (!el || nav.offsetParent === null) {
      // nothing to sit under (menu hidden, e.g. in the Studio): no white text on the light pill either
      indicator.style.opacity = '0';
      nav.querySelectorAll('a').forEach((a) => a.classList.remove('is-lit'));
      return;
    }
    const navBox = nav.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    if (indicator.style.opacity !== '1') instant = true; // it was hidden: appear in place, do not slide in from where it last was
    // placed at once (first paint, a refresh, a resize): the pill and its white label appear together,
    // with no fade (the label went white before the pill was dark, and blinked)
    if (instant) { indicator.classList.add('no-anim'); nav.classList.add('no-anim'); }
    indicator.style.opacity = '1';
    const [mid, endA, endB] = indicator.children;
    const h = indicator.offsetHeight, x = box.left - navBox.left - nav.clientLeft, w = box.width;
    endA.style.width = endB.style.width = h + 'px';
    endA.style.transform = `translateX(${x}px)`;
    endB.style.transform = `translateX(${x + w - h}px)`;
    mid.style.transform = `translateX(${x + h / 2}px) scaleX(${Math.max(w - h, 0) / 100})`; // from one end's middle to the other's
    nav.querySelectorAll('a').forEach((a) => a.classList.toggle('is-lit', a === el));
    if (instant) { void indicator.offsetWidth; indicator.classList.remove('no-anim'); nav.classList.remove('no-anim'); }
  }
  const activeLink = () => nav && nav.querySelector('a.is-active');

  function sync(instant) {
    moveIndicatorTo(activeLink(), instant);
    if (overlay) {
      const route = activeLink()?.dataset.route;
      overlay.querySelectorAll('.nav-ov-link').forEach((a) => a.classList.toggle('is-active', a.dataset.route === route));
    }
  }

  /* ---------- Mobile overlay ---------- */
  function buildOverlay() {
    const route = activeLink()?.dataset.route;
    overlay.innerHTML = '';
    const list = CL.h('nav.nav-ov-links', { 'aria-label': t('ui.mainNav') },
      LINKS.map((l, i) =>
        CL.h('a.nav-ov-link' + (l.route === route ? '.is-active' : ''), {
          href: l.href,
          'data-route': l.route,
          style: { '--i': String(i) },
          onclick: () => close(),
        },
          CL.h('span.nav-ov-text', { text: t(l.key) })
        ))
    );
    const langs = CL.h('div.nav-ov-langs', null,
      I18N.LANGS.map((l) =>
        CL.h('button.nav-ov-lang' + (l.code === I18N.lang ? '.is-active' : ''), {
          type: 'button',
          title: l.name,
          text: l.code.toUpperCase(),
          onclick: () => CL.setLang(l.code),
        }))
    );
    const foot = CL.h('div.nav-ov-foot', null,
      langs
    );
    overlay.append(list, foot);
  }

  function setToggleUI() {
    toggle.setAttribute('aria-expanded', String(isOpen));
    toggle.setAttribute('aria-label', isOpen ? t('common.close') : t('ui.menu'));
    toggle.classList.toggle('is-open', isOpen);
    const label = toggle.querySelector('.nav-toggle-label');
    if (label) label.textContent = t('ui.menu');
    overlay.setAttribute('aria-label', t('ui.menu'));
  }

  // While the menu covers the page, what is behind it is out of reach (Tab, screen readers); the
  // header stays live, since its toggle closes the menu
  const BEHIND = ['.skip-link', '#app', '#siteFooter'];
  const setBehindInert = (on) => BEHIND.forEach((sel) => { const el = document.querySelector(sel); if (el) el.inert = on; });

  function open() {
    if (isOpen) return;
    clearTimeout(hideT);
    isOpen = true;
    lastFocus = document.activeElement;
    buildOverlay();
    overlay.hidden = false;
    void overlay.offsetWidth; // start transition from closed state
    document.body.classList.add('nav-ov-open');
    setBehindInert(true);
    setToggleUI();
    setTimeout(() => overlay.querySelector('.nav-ov-link')?.focus({ preventScroll: true }), 120);
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    document.body.classList.remove('nav-ov-open');
    setBehindInert(false);
    setToggleUI();
    // wait out the 0.55s clip-path close (layout.css); a reopen clears this timer
    clearTimeout(hideT);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    hideT = setTimeout(() => { if (!isOpen) overlay.hidden = true; }, reduce ? 0 : 580);
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus({ preventScroll: true });
  }

  function init() {
    nav = document.getElementById('mainNav');
    toggle = document.getElementById('navToggle');
    if (!nav || !toggle) return;

    // a stretching middle and two round ends (see the stylesheet for why it is in pieces)
    indicator = CL.h('span.nav-indicator', { 'aria-hidden': 'true' }, CL.h('i.ni-mid'), CL.h('i.ni-end'), CL.h('i.ni-end'));
    nav.prepend(indicator);
    nav.querySelectorAll('a').forEach((a) => {
      a.addEventListener('focus', () => moveIndicatorTo(a));
    });
    nav.addEventListener('focusout', (e) => { if (!nav.contains(e.relatedTarget)) sync(); });

    toggle.innerHTML = '<span class="nav-toggle-label"></span><span class="nav-toggle-bars"><i></i><i></i></span>';
    toggle.setAttribute('aria-controls', 'navOverlay');
    toggle.addEventListener('click', () => (isOpen ? close() : open()));

    overlay = CL.h('div.nav-overlay#navOverlay', { hidden: true, role: 'dialog' });
    document.body.appendChild(overlay);
    setToggleUI(); // the label in the page's language

    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen) close(); });
    window.addEventListener('resize', CL.debounce(() => {
      sync(true);
      if (isOpen && window.innerWidth > 960) close();
    }, 120), { passive: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => sync(true));
    I18N.onChange(() => {
      requestAnimationFrame(() => sync(true));
      if (isOpen) buildOverlay();
      setToggleUI();
    });
  }

  CL.nav = { init, sync, close };
})(window.CL);
