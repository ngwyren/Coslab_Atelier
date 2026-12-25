/* ==========================================================
   COSLAB — Home Page
   Editorial layout: a giant fitted wordmark with a quiet info row,
   then a tight grid of studio renders with labels set on the image.
   Minimal copy throughout.
   ========================================================== */
(function (CL) {
  CL.pages = CL.pages || {};

  // Studio renders shown as an image-only grid (rows of 2, then full-width rows)
  const WORKS = [
    [
      { src: 'assets/home/dmc-12', altKey: 'home.alt1' },
      { src: 'assets/home/dmc-346', max: 2560, altKey: 'home.alt2' },
    ],
    [{ src: 'assets/home/dmc-2355', altKey: 'home.alt3' }],
    [{ src: 'assets/home/dmc-12345', altKey: 'home.alt4' }],
  ];

  CL.pages.home = {
    titleKey: 'nav.home',
    appMode: false,

    render(container) {
      const observers = [];
      const root = CL.h('div.page.page-home.lp');

      /* ---------- 1. Hero ---------- */
      // Two words as separate spans: one line on desktop, stacked on phones (see home.css)
      const title = CL.h('h1.lp-title', { 'aria-label': 'COSLAB ATELIER' },
        // the L gets its own span: with tight tracking its foot would touch the next A
        CL.h('span.lp-title-word', null, 'COS', CL.h('span.lp-kern-l', { text: 'L' }), 'AB'), ' ',
        CL.h('span.lp-title-word', { text: 'ATELIER' }));
      // Full-screen film behind the wordmark: muted, looping, inline on phones. Each screen gets the
      // smallest copy that still fills it sharply: a portrait phone a 540 x 960 cut of the middle
      // (2.8 MB; the sides would be cropped away anyway), a screen up to about 3000 device pixels
      // wide (a 1440 px laptop at 2x) the 1280 copy (6.4 MB; the film is soft focus, so it holds up),
      // only larger ones the full 2048 film (14.7 MB). Its first frame
      // shows at once as the poster (preloaded in index.html) until the film can play.
      const portrait = window.innerHeight > window.innerWidth;
      const wide = window.innerWidth * (window.devicePixelRatio || 1) > 3000;
      const cut = portrait ? '720' : '1280';
      const film = CL.h('video.lp-hero-film', { muted: '', autoplay: '', loop: '', playsinline: '', preload: 'auto', 'aria-hidden': 'true',
        poster: `assets/video/hero-poster-${cut}.jpg?v=1`,
        src: portrait ? 'assets/video/hero-720.mp4?v=1' : wide ? 'assets/video/hero.mp4?v=4' : 'assets/video/hero-1280.mp4?v=1' });
      film.muted = true; // the attribute alone does not satisfy every autoplay policy
      // The film plays forwards then backwards (f0 … fLast … f1), so its end runs straight into its start.
      // Loop without the pause the browser leaves at the end: once the last frame is on show, back to
      // the first (1.5 frames at 60 fps: jumping earlier would skip frames and jolt)
      const rewind = () => {
        if (!film.isConnected) return;
        if (film.duration && film.currentTime > film.duration - 0.025) film.currentTime = 0;
        film.requestVideoFrameCallback ? film.requestVideoFrameCallback(rewind) : requestAnimationFrame(rewind);
      };
      film.addEventListener('loadedmetadata', rewind, { once: true });
      // With "reduce motion" set on the device the film stays on its first frame
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) { film.removeAttribute('autoplay'); film.pause(); }
      let cta;
      const hero = CL.h('section.lp-hero.has-film', null,
        film,
        CL.h('div.container.lp-hero-grid', null,
          title,
          // One quiet action, centred under the wordmark
          CL.h('div.lp-hero-note', null,
            cta = CL.h('a.btn.lp-hero-cta', {
              href: '#/design',
              html: `<span data-i18n="nav.start">${t('nav.start')}</span>`
                + '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true"><path d="M2 8h11M9 4l4 4-4 4"/></svg>',
            })
          )
        )
      );

      /* ---------- 2. Works grid ----------
         Tight gutters, thin page margin, square corners; images only, no labels. */
      const tile = (w, full) => CL.h('figure.lp-work', null,
        // attributes are set in this order, and an <img> starts loading the moment it has a src: so
        // lazy, sizes and srcset come first, or every picture loaded at once (and twice: the src,
        // then the srcset's own pick), even those far below the first screen
        CL.h('img', {
          loading: 'lazy', decoding: 'async', width: 2560, height: 1440, alt: t(w.altKey),
          sizes: full ? '100vw' : '(max-width: 760px) 100vw, 50vw',
          // sharp on retina: 800 (phones) / 1280 / 2560 / 3840 wide (exported from the full-size originals)
          srcset: [800, 1280, 2560, 3840].filter((x) => x <= (w.max || 3840)).map((x) => `${w.src}-${x}.webp ${x}w`).join(', '),
          src: `${w.src}-1280.webp`,
        }));
      const works = CL.h('section.lp-works#worksSection', { 'aria-label': t('home.worksLabel') },
        WORKS.map((row) => CL.h('div.lp-works-row' + (row.length === 1 ? '.is-full' : ''), null, row.map((w) => tile(w, row.length === 1)))));

      if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver((entries) => {
          entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
        }, { threshold: 0.25 }); // reveal only once a quarter of the tile is on screen
        works.querySelectorAll('.lp-work').forEach((el) => io.observe(el));
        observers.push(io);
      } else {
        works.querySelectorAll('.lp-work').forEach((el) => el.classList.add('is-in'));
      }

      // The glass button's light follows the pointer (home.css reads --mx / --my)
      const glint = (e) => {
        const r = cta.getBoundingClientRect();
        cta.style.setProperty('--mx', `${e.clientX - r.left}px`);
        cta.style.setProperty('--my', `${e.clientY - r.top}px`);
      };
      cta.addEventListener('pointermove', glint);
      cta.addEventListener('pointerdown', glint);
      // and light travels round its rim, the film behind bent through it as through a lens (js/components/glass-rim.js)
      // Making it (a graphics context and its program) holds the page for 0.1-0.5 s in a browser that has not
      // made one before: so it waits until the page is on show and at rest. Made while the page was still unseen,
      // it kept a first visit waiting that long. Until the drawn glass melts in, the CSS glass is on show, and
      // it stays where there is no graphics card to draw it (html.is-lite).
      let rim = null, left = false;
      const makeRim = () => { if (!left) rim = CL.glassRim(cta, { backdrop: film }); };
      if (CL.glassRim && !document.documentElement.classList.contains('is-lite')) {
        CL.shown.then(() => setTimeout(() => (window.requestIdleCallback || ((fn) => setTimeout(fn, 200)))(makeRim, { timeout: 1500 }), 1000));
      }

      root.append(hero, works);
      container.appendChild(root);

      // Fit the wordmark to the container width exactly (measure at a reference size, then scale)
      const fitTitle = () => {
        const box = title.parentElement;
        if (!box) return;
        const cs = getComputedStyle(box);
        const avail = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
        title.style.fontSize = '100px';
        const w = title.scrollWidth || 1;
        // a compact wordmark: about half the width on desktop, a bit wider when stacked on phones
        const share = window.innerWidth <= 640 ? 0.56 : 0.42;
        title.style.fontSize = `${Math.max(32, Math.floor((avail / w) * 100 * share))}px`;
      };
      fitTitle();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitTitle);
      const onResize = CL.debounce(fitTitle, 80);
      window.addEventListener('resize', onResize, { passive: true });

      return () => {
        observers.forEach((io) => io && io.disconnect());
        window.removeEventListener('resize', onResize);
        left = true;
        if (rim) rim.stop();
        // a film still downloading goes on taking the line from the next page unless it is let go
        film.pause();
        film.removeAttribute('src');
        film.load();
      };
    },
  };
})(window.CL);
