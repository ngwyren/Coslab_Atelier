/* ==========================================================
   COSLAB — The menu: a round button at the end of the bar opens it downwards, on every screen
   (css/layout.css). The brand's name at the start of the bar is the way Home.
   ========================================================== */
(function (CL) {
  // what the open menu lies over is out of reach meanwhile (Tab, screen readers)
  const BEHIND = ['.skip-link', '#app', '#siteFooter'];
  let toggle, menu, isOpen = false;

  const say = () => {
    toggle.setAttribute('aria-expanded', String(isOpen));
    toggle.setAttribute('aria-label', t(isOpen ? 'common.close' : 'ui.menu'));
  };

  /** Shut, it lies above its place, laid out and out of reach: made at the press, a phone stood still before it came. */
  const layReady = () => { menu.hidden = false; menu.inert = !isOpen; };
  const going = () => document.body.classList.contains('nav-going');

  function show(on) {
    if (on === isOpen) return;
    isOpen = on;
    if (on) {
      const fresh = menu.hidden;
      layReady();
      if (fresh) void menu.offsetWidth; // it opens from where it is, not from nowhere
      document.body.classList.remove('nav-going');
    } else {
      if (menu.contains(document.activeElement)) toggle.focus({ preventScroll: true });
      layReady();
    }
    document.body.classList.toggle('nav-open', on);
    // (the whole page is looked through for this: once the sheet has set off)
    requestAnimationFrame(() => setTimeout(() => BEHIND.forEach((s) => { document.querySelector(s).inert = isOpen && !going(); })));
    say();
  }

  /** The page on show or being gone to, by its name in the menu (Home has none there). */
  function mark(route) {
    menu.querySelectorAll('[data-route]').forEach((a) => {
      if (a.dataset.route === route) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  /** Another page is on its way: an open menu stays, over the whole window, until that one is there (close). */
  function leave() {
    if (!isOpen) return;
    document.body.classList.add('nav-going');
    BEHIND.forEach((s) => { document.querySelector(s).inert = false; });
  }

  function init() {
    toggle = document.getElementById('navToggle');
    menu = document.getElementById('siteMenu');
    const langs = I18N.LANGS.map((l) => CL.h('button', { type: 'button', title: l.name, text: l.code.toUpperCase(), 'data-lang': l.code, onclick: () => pick(l.code) }));
    menu.querySelector('.site-menu-langs').append(...langs);
    const press = (code) => langs.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === code)));
    const speak = () => { press(I18N.lang); say(); };
    // the page is built anew in it, which takes a phone a while: the press is seen first
    const pick = (code) => { press(code); requestAnimationFrame(() => setTimeout(() => CL.setLang(code))); };
    speak();
    // the menu says it in the new language before it goes up: shut with the change, it went up empty
    I18N.onChange(() => { speak(); requestAnimationFrame(() => setTimeout(() => show(false), 160)); });
    toggle.addEventListener('click', () => show(!isOpen));
    // a press beside the sheet, or on the page that is on show already
    document.getElementById('siteHeader').addEventListener('click', (e) => {
      const a = e.target.closest('a');
      if (e.target === menu || (a && a.hash === (location.hash || '#/'))) show(false);
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') show(false); });
    CL.shown.then(() => (window.requestIdleCallback || setTimeout)(layReady));
  }

  CL.nav = { init, mark, going: leave, close: () => show(false), get isOpen() { return isOpen; } };
})(window.CL);
