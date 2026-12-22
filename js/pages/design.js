/* ==========================================================
   COSLAB — Design route: container picker
   Two short lists (round / square) on one side, the selected container
   in 3D with its catalogue spec on the other. Hover previews, a click locks the choice, ←→
   switch; "Start designing" opens the Studio with that container.
   ========================================================== */
(function (CL) {
  CL.pages = CL.pages || {};

  CL.pages.design = {
    titleKey: 'nav.design',
    appMode: false,

    render(container) {
      // the Studio is the next step from here: its scripts load in the background meanwhile
      // (js/app.js), so it opens at once
      const warmStudio = setTimeout(() => { if (CL.loadStudio) CL.loadStudio().catch(() => {}); }, 1200);
      const FORMS = CL.models.MODELS;
      // Start on the container of the current draft when there is one
      const draft = CL.store.getDraft();
      let active = draft ? FORMS.indexOf(CL.models.getModel(draft.model)) : 0;

      // Renders of the clear 3D containers (same view as the live 3D card)
      const thumbSrc = (m) => `assets/models/thumbs/${m.id}.webp?v=12`;
      let locked = false;

      const looks = FORMS.map((m) => CL.templates.createForModel(m.id));
      const item = (m, i) => CL.h('button.lp-ct', {
        type: 'button',
        role: 'option',
        // Hover previews freely until one is clicked; a click locks it, clicking it again unlocks
        onmouseenter: () => { if (!locked) setActive(i); },
        onclick: (e) => {
          if (e.detail > 1) return; // second click of a double-click
          const same = locked && i === active;
          setActive(i);
          setLocked(!same);
        },
        ondblclick: () => { setActive(i); start(); },
      },
        CL.h('span.lp-ct-thumb', null, CL.h('img', { src: thumbSrc(m), alt: '' })),
        CL.h('span.lp-ct-text', null,
          CL.h('strong', { text: m.name })
        ));
      const items = FORMS.map(item);
      // a listbox may hold option groups, not headings: the label stays visible but names the group
      const group = (shape) => CL.h('div.lp-ct-group', { role: 'group', 'aria-labelledby': 'ct-g-' + shape },
        CL.h('h3', { id: 'ct-g-' + shape, role: 'presentation', text: t('models.' + shape) }),
        FORMS.map((m, i) => (m.shape === shape ? items[i] : null)).filter(Boolean));

      const visual = CL.h('div.lp-ct-visual');
      const still = CL.h('img.lp-ct-still', { alt: '' });
      const glHost = CL.h('div.lp-ct-gl');
      visual.append(still, glHost);
      const name = CL.h('h3.lp-ct-name');
      const specs = CL.h('dl.lp-ct-specs');

      const stage = CL.h('div.lp-ss-stage.is-static', { tabindex: '-1' },
        CL.h('div.lp-ss-side.lp-ct-side', null,
          CL.h('div.lp-ss-head', null,
            CL.h('h1', { text: t('flow.pickShape') })
          ),
          CL.h('div.lp-ct-list', { role: 'listbox', 'aria-label': t('landing.forms') }, group('round'), group('square'))
        ),
        CL.h('div.lp-ss-card.lp-ct-card', null,
          visual,
          CL.h('div.lp-ct-foot', null,
            CL.h('div.lp-ct-info', null, name, specs),
            CL.h('button.lp-ss-cta', {
              type: 'button',
              onclick: () => start(),
              html: `<span>${t('nav.design')}</span>`,
            })
          )
        )
      );

      let preview = null;
      let making = null; // the page's one 3D view, while it is being made
      let shown = -1;
      let timer = 0;
      let alive = true;
      const idle = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 600 }) : setTimeout(r, 120)));

      /** The page's 3D view, made once. Made at once, loading three.js, making the WebGL view and its
       *  light and compiling the shaders stalled the page coming in (about 0.3 s on a fast desktop,
       *  far more on a slow one). The still is up meanwhile, so the view waits for the page to settle,
       *  takes one piece per idle moment, and its first frame is drawn unseen (load3D). */
      function make3D() {
        if (!making) making = (async () => {
          await new Promise((r) => setTimeout(r, 600)); // the page's own entrance first (#app, 0.5 s)
          await idle();
          if (!alive) return null;
          try { await CL.loadThree(); } catch (e) { return null; } // the still stays
          await idle();
          if (!alive) return null;
          try { preview = new CL.Preview3D(glHost, { autoRotate: true }); } catch (e) { preview = { ok: false }; }
          if (!preview.ok) return null;
          preview.paused = true; // still until its first tube has been drawn
          return preview;
        })();
        return making;
      }

      /** Swap the still for the live 3D container once it is ready (the still stays if 3D is unavailable). */
      function load3D(i) {
        clearTimeout(timer);
        timer = setTimeout(async () => {
          if (!alive) return;
          const view = await make3D();
          if (!view || !alive || i !== active) return;
          // another container: the one shown blends into it
          const done = await view.setDesign(looks[i], { fade: visual.classList.contains('is-3d') });
          if (!alive || !done || i !== active) return;
          if (view.paused) {
            // the first frame compiles the shaders: drawn while the still is up, then the view runs
            await idle();
            if (!alive || view._disposed) return;
            view.renderer.render(view.scene, view.camera);
            view.paused = false;
            if (i !== active) return; // a newer choice shows it (its own load3D)
          }
          visual.classList.add('is-3d');
          preloadRest();
        }, shown < 0 ? 0 : 60);
      }

      /** Fetch the other containers one by one while the page is idle, so switching is instant. */
      let preloaded = false;
      async function preloadRest() {
        const net = navigator.connection;
        // ~0.5 MB a model: not on metered or slow links (hovering still loads the one asked for)
        if (preloaded || (net && (net.saveData || /^(slow-2g|2g|3g)$/.test(net.effectiveType || '')))) return;
        preloaded = true;
        // the active container's neighbours first, then outwards
        const n = FORMS.length, order = [];
        for (let d = 1; d < n && order.length < n - 1; d++) {
          for (const i of [active + d, active - d]) {
            const m = FORMS[((i % n) + n) % n];
            if (!order.includes(m) && m !== FORMS[active]) order.push(m);
          }
        }
        for (const m of order) {
          // one at a time, while the page is idle, so it never competes with the visible preview
          await new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 2000 }) : setTimeout(r, 200)));
          if (!alive) return;
          await CL.Preview3D.preload(m.id);
        }
      }

      function setLocked(v) {
        locked = v;
        stage.classList.toggle('is-locked', v);
      }

      function setActive(i) {
        const n = FORMS.length;
        active = ((i % n) + n) % n;
        if (active === shown) return;
        const m = FORMS[active];
        items.forEach((el, k) => {
          el.classList.toggle('is-active', k === active);
          el.setAttribute('aria-selected', String(k === active));
          // one Tab stop for the whole list (roving tabindex); the arrows move inside it
          el.tabIndex = k === active ? 0 : -1;
        });
        // phones: the list is a horizontal strip — keep the selected container in view
        const strip = items[active].closest('.lp-ct-list');
        if (strip && strip.scrollWidth > strip.clientWidth + 4) {
          const a = items[active].getBoundingClientRect(), b = strip.getBoundingClientRect();
          strip.scrollBy({ left: a.left + a.width / 2 - (b.left + b.width / 2), behavior: shown < 0 || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        }
        name.textContent = m.name;
        specs.replaceChildren(...CL.models.specRows(m, true).map(([k, v]) => CL.h('div', null, CL.h('dt.sr-only', { text: k }), CL.h('dd', { text: v }))));
        // the name and sizes rise softly into place instead of flicking over
        if (shown >= 0 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          [name, specs].forEach((el, k) => el.animate(
            [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
            { duration: 360, delay: k * 50, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' }));
        }
        // once 3D runs, the live tube is swapped in place (no jump back to the smaller still)
        if (!visual.classList.contains('is-3d')) still.src = thumbSrc(m);
        load3D(active);
        shown = active;
      }

      function start() {
        const m = FORMS[active];
        // Keep the user's work if a draft exists — only swap its container; otherwise start from the clear container
        const d = CL.store.getDraft();
        const edited = d && d.parts && d.parts.cap && ((d.layers || []).length
          || JSON.stringify(d.parts) !== JSON.stringify(CL.templates.createForModel(d.model).parts));
        if (edited) { d.model = m.id; delete d.focus; CL.store.saveDraft(d); } // on to the lipstick, not its box
        else CL.store.saveDraft(CL.templates.createForModel(m.id));
        CL.go('#/editor');
      }

      const onKey = (e) => {
        if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
        // only from the picker itself (or nothing focused): the arrows must not change the choice
        // while focus is in the header, the language menu or the footer
        if (e.target !== document.body && !stage.contains(e.target)) return;
        const dir = document.dir === 'rtl' ? -1 : 1;
        const inList = items.includes(document.activeElement);
        const move = (to) => { setActive(to); if (inList) items[active].focus({ preventScroll: true }); e.preventDefault(); };
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') move(active + (e.key === 'ArrowRight' ? dir : 1));
        if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') move(active - (e.key === 'ArrowLeft' ? dir : 1));
        if (e.key === 'Enter' && !e.target.closest('button, a')) start();
      };
      window.addEventListener('keydown', onKey);

      container.appendChild(CL.h('div.page.lp.design-pick', null, CL.h('div.container', null, stage)));
      setActive(Math.max(0, active));

      return () => {
        clearTimeout(warmStudio);
        alive = false;
        clearTimeout(timer);
        window.removeEventListener('keydown', onKey);
        if (preview && preview.dispose) preview.dispose();
      };
    },
  };
})(window.CL);
