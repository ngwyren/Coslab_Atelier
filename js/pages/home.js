/* ==========================================================
   COSLAB — Home Page
   The name, one button, plain ground. No pictures.
   ========================================================== */
(function (CL) {
  CL.pages = CL.pages || {};

  CL.pages.home = {
    titleKey: 'nav.home',
    appMode: false,

    render(container) {
      // Two words as separate spans: one line on desktop, stacked on phones (css/home.css)
      container.appendChild(CL.h('div.page', null,
        CL.h('section.container.lp-hero', null,
          CL.h('h1.lp-title', { 'aria-label': 'COSLAB ATELIER' },
            // the L gets its own span: with tight tracking its foot would touch the next A
            CL.h('span.lp-title-word', null, 'COS', CL.h('span.lp-kern-l', { text: 'L' }), 'AB'), ' ',
            CL.h('span.lp-title-word', { text: 'ATELIER' })),
          CL.h('a.btn.btn-second.lp-start', { href: '#/design', 'data-i18n': 'nav.start', text: t('nav.start') }))));
    },
  };
})(window.CL);
