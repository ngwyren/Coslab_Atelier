/* ==========================================================
   COSLAB — Home Page
   The name, a line saying what the site is and the way in; six lipsticks of the Archive; a few words
   on what can be done here.
   ========================================================== */
(function (CL) {
  CL.pages = CL.pages || {};
  const PICKS = ['pastel-prism', 'crimson-no7', 'melon-water', 'cute-bloom', 'sunset-soda', 'neon-orchid'];

  CL.pages.home = {
    titleKey: 'nav.home',
    appMode: false,

    render(container, ctx = {}) {
      const still = ctx.rerender || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches;
      // what is further down rises into place as it comes on screen; side by side, one after another
      const eye = still ? null : new IntersectionObserver((seen) => seen.filter((e) => e.isIntersecting).forEach((e, n) => {
        eye.unobserve(e.target);
        e.target.style.setProperty('--rd', n * 90 + 'ms');
        e.target.classList.add('is-in');
      }), { rootMargin: '0px 0px -6% 0px' });
      const back = !!container.closest('.is-carried'); // the Studio's lipstick is on its way to its card here: they all stand there already
      const rise = (el) => { if (eye) { el.classList.add('sc-rise'); eye.observe(el); } return el; };

      const shapeOf = new Map(CL.templates.SAMPLES); // the container each is pictured in
      /** One of the lipsticks: a press takes it into the Studio (js/components/flight.js), as Customize in the Archive does. */
      const pick = (id) => {
        const design = CL.templates.createDesign(id, shapeOf.get(id)), name = t('templates.' + id);
        design.name = `${name} (${CL.models.getModel(design.model).name})`;
        const img = CL.h('img', { src: CL.templates.photo(id), alt: '', decoding: 'async' });
        const card = CL.h('a.sc-card', { href: '#/editor', 'data-key': 'home:' + id, onauxclick: (e) => { if (e.button === 1) CL.store.saveDraft(design); }, onclick: (e) => {
          CL.store.saveDraft(design);
          if (e.ctrlKey || e.metaKey || e.shiftKey) return; // another tab: the link goes there by itself, as with the middle button
          e.preventDefault();
          CL.flight.take({ design, card, img });
          CL.go('#/editor');
        } }, CL.h('div.sc-media', null, CL.h('div.sc-tube', null, img)), CL.h('div.sc-bar', null, CL.h('h2', { text: name })));
        card._stand = () => CL.flight.stand(card, CL.templates.photo(id));
        card._design = design;
        // the Studio is fetched as a press comes near, if it is not here yet (ready, below); its letters' faces before that, once the pictures are in
        card.addEventListener('pointerenter', () => { CL.flight.ground(card); CL.loadStudio().catch(() => {}); }, { once: true });
        const faces = () => (window.requestIdleCallback || setTimeout)(() => design.layers.forEach((l) => { if (l.type === 'text' && card.isConnected) CL.fonts.ready(l.text).catch(() => {}); }));
        if (document.readyState === 'complete') faces(); else addEventListener('load', faces, { once: true });
        if (back) CL.ahead(img.decode()).then(() => CL.flight.ground(card), () => {});
        else if (!img.complete) { // it comes softly over the paper it stands on
          img.style.opacity = 0;
          const here = () => { CL.flight.ground(card); img.style.opacity = ''; if (!still) img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: 'ease' }); };
          CL.ahead(img.decode()).then(here, here);
        }
        return back ? card : rise(card);
      };

      // One of them is in sight and the page is left alone for a moment: the Studio is fetched, and in the next such
      // moment the way into it is made ready, so the first press sets off as quickly as any other (on a phone it took
      // half a second). Never both at once: a phone being scrolled just then stood still.
      let hush = 0, gone = false;
      const ready = () => {
        const card = [...container.querySelectorAll('.lp-picks .sc-card')].find((c) => { const r = c.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight * 0.8; });
        if (!card || CL.slowNet()) return;
        if (!CL.pages.editor) { CL.loadStudio().then(touched, () => {}); return; }
        listen(false);
        if (!still) CL.flight.ready(card._design, card, 0);
      };
      const touched = () => { clearTimeout(hush); if (!gone) hush = setTimeout(ready, 900); };
      const listen = (on) => ['scroll', 'pointerdown'].forEach((e) => window[on ? 'addEventListener' : 'removeEventListener'](e, touched, { passive: true }));
      listen(true);
      CL.shown.then(() => { if (container.querySelector('.lp-picks')) touched(); });

      const words = (tag, key) => CL.h(tag, { 'data-i18n': 'home.' + key, text: t('home.' + key) });
      container.appendChild(CL.h('div.page', null,
        CL.h('section.container.lp-hero', null,
          // Two words as separate spans: one line on desktop, stacked on phones (css/home.css)
          CL.h('h1.lp-title', null,
            CL.h('span.lp-title-word', { text: 'Coslab' }), ' ', CL.h('span.lp-title-word', { text: 'Atelier' })),
          CL.h('div.lp-line', null,
            CL.h('p', null, words('span', 'what'), words('span', 'how')),
            CL.h('a.lp-start', { href: '#/design', 'aria-label': t('nav.start'), onclick: (e) => { if (!(e.ctrlKey || e.metaKey || e.shiftKey)) e.currentTarget.classList.add('is-on'); } },
              CL.h('span', { 'aria-hidden': 'true' }, CL.h('span', { text: t('nav.start') }), CL.h('span', { text: t('nav.start') }))))),
        CL.h('section.container', null, CL.h('div.gallery-grid.is-wide.lp-picks', null, ...PICKS.map(pick))),
        CL.h('section.container.lp-words', null,
          rise(words('p', 'about')),
          CL.h('dl', null, ...['design', 'box'].map((k) => rise(CL.h('div', null, words('dt', k), words('dd', k + 'Text'))))))));
      return () => { if (eye) eye.disconnect(); gone = true; clearTimeout(hush); listen(false); };
    },
  };
})(window.CL);
