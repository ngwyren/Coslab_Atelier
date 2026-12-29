/* ==========================================================
   COSLAB — The menu: a round button at the end of the bar opens it downwards, on every screen
   (css/layout.css). The brand's name at the start of the bar is the way Home.
   ========================================================== */
(function (CL) {
  const SHUT = 420; // ms the sheet takes to go back up (css/layout.css)
  // what the open menu lies over is out of reach meanwhile (Tab, screen readers)
  const BEHIND = ['.skip-link', '#app', '#siteFooter'];
  let toggle, menu, isOpen = false, hideT;

  const say = () => {
    toggle.setAttribute('aria-expanded', String(isOpen));
    toggle.setAttribute('aria-label', t(isOpen ? 'common.close' : 'ui.menu'));
  };

  function show(on) {
    if (on === isOpen) return;
    isOpen = on;
    clearTimeout(hideT);
    if (on) {
      menu.hidden = false;
      void menu.offsetWidth; // it opens from where it is, not from nowhere
      document.body.classList.remove('nav-going');
    } else {
      if (menu.contains(document.activeElement)) toggle.focus({ preventScroll: true });
      hideT = setTimeout(() => { menu.hidden = true; }, SHUT + 40);
    }
    document.body.classList.toggle('nav-open', on);
    BEHIND.forEach((s) => { document.querySelector(s).inert = on; });
    say();
  }

  /** The page on show or being gone to, by its name in the menu (Home has none there). */
  function mark(route) {
    menu.querySelectorAll('[data-route]').forEach((a) => {
      if (a.dataset.route === route) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  /** Another page is on its way: an open menu stays, over the whole window, until that one is there (close). */
  function going() {
    if (!isOpen) return;
    document.body.classList.add('nav-going');
    BEHIND.forEach((s) => { document.querySelector(s).inert = false; });
  }

  function init() {
    toggle = document.getElementById('navToggle');
    menu = document.getElementById('siteMenu');
    const langs = I18N.LANGS.map((l) => CL.h('button', { type: 'button', title: l.name, text: l.code.toUpperCase(), 'data-lang': l.code, onclick: () => CL.setLang(l.code) }));
    menu.querySelector('.site-menu-langs').append(...langs);
    const speak = () => { langs.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === I18N.lang))); say(); };
    speak();
    I18N.onChange(() => { speak(); show(false); });
    toggle.addEventListener('click', () => show(!isOpen));
    // a press beside the sheet, or on the page that is on show already
    document.getElementById('siteHeader').addEventListener('click', (e) => {
      const a = e.target.closest('a');
      if (e.target === menu || (a && a.hash === (location.hash || '#/'))) show(false);
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') show(false); });
  }

  CL.nav = { init, mark, going, close: () => show(false) };
})(window.CL);
