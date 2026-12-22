/* ==========================================================
   COSLAB — Gallery page: K-Beauty Liptint Archive (4-Column Grid)
   ========================================================== */
(function (CL) {
  const mixSeeds = new Map(); // history entry -> the Archive order shown there
  CL.pages = CL.pages || {};

  CL.pages.gallery = {
    titleKey: 'nav.gallery',
    appMode: false,

    render(container, ctx = {}) {
      const root = CL.h('div.page.container.gallery-page', { style: { paddingBottom: '72px' } });

      // Two collections under one title row: the house Archive, and Community (designs visitors
      // added from the Render dialog or on leaving the Studio, with their author: js/core/community.js)
      const grid = CL.h('div.gallery-grid.grid-4#galleryGrid');
      const ownGrid = CL.h('div.gallery-grid.grid-4');
      const empty = CL.h('p.gallery-empty', { text: t('gallery.communityEmpty') });
      const own = CL.h('div', null, ownGrid, empty);
      // a real heading for the page (screen readers list it; a tablist cannot be one), and tabs that
      // move with the arrow keys, Home and End, one stop in the Tab order (WAI-ARIA tabs pattern)
      grid.id = 'galleryGrid'; own.id = 'galleryOwn';
      [grid, own].forEach((panel, i) => { panel.setAttribute('role', 'tabpanel'); panel.setAttribute('aria-labelledby', i ? 'galleryTabCommunity' : 'galleryTabArchive'); });
      const tabs = [['archive', t('gallery.title'), 'galleryGrid'], ['community', t('gallery.community'), 'galleryOwn']].map(([id, label, panel]) =>
        CL.h('button.gallery-tab', { type: 'button', role: 'tab', id: id === 'archive' ? 'galleryTabArchive' : 'galleryTabCommunity', 'aria-controls': panel, 'data-id': id, onclick: () => show(id) }, label));
      const onTabKey = (e) => {
        const at = tabs.indexOf(document.activeElement);
        if (at < 0) return;
        const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        const next = tabs[(to + tabs.length) % tabs.length];
        next.focus();
        show(next.dataset.id);
      };
      const head = CL.h('div.page-head', null,
        CL.h('h1.sr-only', { text: t('gallery.title') }),
        CL.h('div.gallery-tabs', { role: 'tablist', 'aria-label': t('gallery.title'), onkeydown: onTabKey }, ...tabs));
      function show(id) {
        tabs.forEach((b) => {
          const on = b.dataset.id === id;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-selected', String(on));
          b.tabIndex = on ? 0 : -1;
        });
        grid.hidden = id !== 'archive';
        own.hidden = id !== 'community';
        if (!own.hidden) { own.style.animation = 'none'; void own.offsetWidth; own.style.animation = ''; }
        if (!grid.hidden) { grid.style.animation = 'none'; void grid.offsetWidth; grid.style.animation = ''; }
        try { sessionStorage.setItem('coslab.galleryTab', id); } catch (e) { /* private mode */ }
      }

      root.append(head, grid, own);
      container.appendChild(root);

      // Scrolling down, the cards rise into place as they come on screen, a row's cards one after another
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const revealer = !still && 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
        let n = 0;
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          revealer.unobserve(e.target);
          e.target.style.setProperty('--rd', `${Math.min(n++, 6) * 70}ms`);
          e.target.classList.add('is-in');
        });
      }, { rootMargin: '0px 0px -6% 0px' }) : null;
      const reveal = (box) => {
        if (!revealer || ctx.rerender) return; // a language change redraws the cards in place: no rise again
        box.querySelectorAll('.sc-card:not(.sc-rise)').forEach((c) => { c.classList.add('sc-rise'); revealer.observe(c); });
      };

      const photo = (id) => `assets/archive/${id}.webp?v=37`, photo4k = (id) => `assets/archive/4k/${id}.webp?v=1`;

      let cardsTurn = 0; // a newer drawing of the cards stops an older one still adding its batches
      function renderCards() {
        grid.innerHTML = '';
        const turn = ++cardsTurn;
        // the first row or two at once and first in line; the rest are fetched while the page is idle,
        // so they are there before they are scrolled to (each is about 10 KB)
        // a new mix each time the Archive is opened; the same one when it is come back to (Back), so
        // the place scrolled to is still there
        const entry = history.state && history.state.id;
        let seed = entry && mixSeeds.get(entry);
        const back = !!seed; // come back to (Back): every card at once, so the place scrolled to is there to restore
        if (!seed) { seed = (Math.random() * 2 ** 31) | 0 || 1; if (entry) mixSeeds.set(entry, seed); }
        const all = CL.templates.mixedSamples(seed);
        const build = (from, to) => {
          const part = document.createDocumentFragment();
          all.slice(from, to).forEach(([tplId, modelId], k) => {
            const design = CL.templates.createDesign(tplId, modelId);
            const m = CL.models.getModel(modelId);
            design.name = `${t('templates.' + tplId)} (${m.name})`;
            part.appendChild(makeCard({ design, title: t('templates.' + tplId), img: photo(tplId), large: photo4k(tplId), first: from + k < 8, archiveId: tplId, shots: (CL.templates.boxOf(tplId) || {}).at }));
          });
          grid.appendChild(part);
          reveal(grid);
        };
        // The cards in sight are built with the page; the rest a few at a time, one batch a frame.
        // All 134 at once held the page's entrance about 50-75 ms (a fast desktop; far more on a phone).
        const FIRST = back || ctx.rerender ? all.length : 16, STEP = 18;
        build(0, FIRST);
        let at = FIRST;
        const more = () => {
          if (turn !== cardsTurn || !grid.isConnected) return;
          build(at, at + STEP);
          at += STEP;
          if (at < all.length) requestAnimationFrame(more);
          else (window.requestIdleCallback || ((f) => setTimeout(f, 300)))(() => grid.querySelectorAll('.sc-tube img[loading="lazy"]').forEach((im) => { im.loading = 'eager'; }));
        };
        if (at < all.length) requestAnimationFrame(() => requestAnimationFrame(more)); // after the entrance's first frames
        renderOwn();
      }

      // this browser's own designs (still in review, or kept here only without a server) come first,
      // then the approved ones everyone sees; only one's own can be deleted here (the owner reviews in #/admin)
      let drawn = 0, gone = false;
      async function renderOwn() {
        const turn = ++drawn;
        const mine = CL.community.mine();
        const draw = (shared) => {
          if (turn !== drawn || gone) return;
          const mineIds = new Set(mine.map((e) => e.id)), sharedIds = new Set(shared.map((e) => e.id));
          const list = [...mine.filter((e) => !sharedIds.has(e.id)), ...shared];
          ownGrid.hidden = !list.length;
          empty.hidden = !!list.length;
          // one card that cannot be built is left out; it does not take the others with it
          const card = (e) => {
            try {
              return makeCard({
                design: e.design, title: e.name || t('gallery.community'), img: e.image, author: e.author,
                load: () => CL.community.design(e),
                pending: e.pending && !sharedIds.has(e.id),
                onRemove: mineIds.has(e.id) ? () => CL.community.remove(e.id).catch(() => CL.toast(t('ui.toArchiveOffline'), 'close')) : null,
              });
            } catch (err) { console.warn('[gallery] skipped a community design', e.id, err); return null; }
          };
          ownGrid.replaceChildren(...list.map(card).filter(Boolean));
          reveal(ownGrid);
        };
        draw([]);
        draw(await CL.community.shared().catch(() => []));
      }
      // once per visit: designs of this browser that were approved or deleted in review
      if (CL.community.server()) CL.community.refresh();

      // designs already in Saved, read once per visit: their bookmark shows filled and a tap makes no
      // second copy, also after a reload. An Archive card is known by its own id (kept with the copy as
      // design.archive), so it is found again in any language; a Community card by its name.
      let keptSet = null;
      const keyOf = (archiveId, name, model) => (archiveId ? 'a:' + archiveId : 'n:' + name) + '|' + model;
      const isKept = (archiveId, name, model) => {
        if (!keptSet) {
          keptSet = new Set();
          try { CL.store.listDesigns().forEach((d) => { keptSet.add(keyOf(typeof d.archive === 'string' ? d.archive : null, d.name, d.model)); }); } catch (e) { /* none shown as kept */ }
        }
        return keptSet.has(keyOf(archiveId, name, model));
      };

      /** One Archive card: picture, name bar, and the details that open over it. */
      function makeCard({ design, title, img, large, author, pending, onRemove, first, load, archiveId, shots }) {
          const m = CL.models.getModel(design.model) || CL.models.getModel('cl-sc01');

          /* Showcase card: closed = image + overlaid name bar with "+";
             open = card grows and spec rows rise in one after another. */
          const P = design.parts;
          const swatch = (part) => {
            const f = P[part] && P[part].fill;
            const bg = !f ? '#ccc' : f.type === 'linear'
              ? `linear-gradient(135deg, ${f.stops.map((s) => s.c).join(', ')})` : f.color;
            return CL.h('i.sc-swatch', { style: { background: bg }, title: t('editor.partsShort.' + part) });
          };
          // a community card holds only its summary: the full design is fetched on the first tap
          let busy = false;
          const withFull = (fn) => async () => {
            if (busy) return;
            busy = true;
            const at = location.hash;
            let d;
            try { d = load ? await load() : design; }
            catch (err) { CL.toast(t('gallery.loadFail'), 'close'); return; }
            finally { busy = false; }
            // a slow fetch: whoever left the Archive meanwhile is not pulled into the Studio later
            if (location.hash === at && card.isConnected) fn(d);
          };
          const openStudio = withFull((d) => { CL.store.saveDraft(d); CL.go('#/editor'); });

          const row = (label, ...value) => CL.h('div.sc-row', null,
            CL.h('span.sc-label', { text: label }), CL.h('span.sc-value', null, ...value));

          let expand, glass; // the details block and the glass over the picture, set where the card tree builds them
          // The same photo blurred, frosting the glass of an open card (and only the glass: blurring the
          // whole picture looked like a broken photo). Made the first time a card is about to open (a
          // pointer on it, or the tap itself), not for every card up front: a wide blur on each of the
          // dozens of cards made the page stall coming in, and on iPhone and iPad kept a blurred layer
          // per card in graphics memory.
          let blur = null;
          const makeBlur = () => {
            if (blur) return false;
            blur = CL.h('img.sc-blur', { src: shot ? shot[1] : img, alt: '', 'aria-hidden': 'true', decoding: 'async' });
            glass.prepend(blur);
            return true;
          };
          // A design with a paper box: a switch between the lipstick, the box, and both. The pictures
          // fade over one another; the two not shown first are fetched when the pointer comes near.
          const pics = shots ? [['tube', photo(archiveId + '-tube'), photo4k(archiveId + '-tube')], ['box', photo(archiveId + '-box'), photo4k(archiveId + '-box')], ['set', img, large]] : [];
          let shot = pics[2], shotImgs = null, shown = 2, moving = null, z = 1;
          const loadShots = () => {
            if (shotImgs || !shots) return;
            shotImgs = pics.map(([, src]) => CL.h('img.sc-shot', { src, alt: '', decoding: 'async' }));
            card.querySelector('.sc-tube').append(...shotImgs);
          };
          // How far (in % of the picture) the lipstick and the box stand from the middle in the picture of both.
          // The pictures travel by that much, so the lipstick glides to its place beside the box, not two of it.
          const [tubeAt, boxAt] = shots || [];
          const glide = async () => {
            if (moving) { moving.forEach((m) => m.updatePlaybackRate(2.5)); return; } // the last pick follows at once
            const i = pics.indexOf(shot), from = shown;
            if (i === from) return;
            const dx = i === 2 ? [tubeAt, boxAt][from] : from === 2 ? -[tubeAt, boxAt][i] : i === 0 ? -tubeAt : -boxAt;
            const next = shotImgs[i], old = shotImgs[from];
            moving = [];
            try { await Promise.all([next.decode(), old.decode()]); } catch { moving = null; return; } // no such picture: the one on show stays
            const o = { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 700, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', fill: 'both' };
            const x = (v) => `translate3d(${v}%, 0, 0)`;
            old.style.opacity = 1;
            next.style.zIndex = ++z;
            moving = [
              old.animate({ transform: [x(0), x(dx)] }, o),
              next.animate({ transform: [x(-dx), x(0)] }, o),
              next.animate({ opacity: [0, 1] }, { ...o, easing: 'ease-in-out' }),
            ];
            if (shot !== pics[i]) moving.forEach((m) => m.updatePlaybackRate(2.5));
            await Promise.all(moving.map((m) => m.finished)).catch(() => {});
            next.style.opacity = 1;
            old.style.opacity = 0;
            moving.forEach((m) => m.cancel());
            shown = i;
            moving = null;
            glide();
          };
          const pickShot = (i) => {
            loadShots();
            shot = pics[i];
            shotBar.querySelectorAll('button').forEach((b, k) => { b.classList.toggle('is-active', k === i); b.setAttribute('aria-pressed', String(k === i)); });
            if (blur) blur.src = shot[1];
            glide();
          };
          const shotBar = shots ? CL.h('div.segmented.sc-shots', { role: 'group', 'aria-label': title, onclick: (e) => e.stopPropagation() },
            ...['gallery.shotTube', 'gallery.shotBox', 'gallery.shotSet'].map((k, i) =>
              CL.h('button' + (i === 2 ? '.is-active' : ''), { type: 'button', 'aria-pressed': String(i === 2), text: t(k), onclick: () => pickShot(i) }))) : null;

          const toggle = CL.h('button.sc-toggle', {
            type: 'button',
            'aria-expanded': 'false',
            'aria-label': title,
            html: '<i></i><i></i>',
            onclick: (e) => { e.stopPropagation(); setOpen(!card.classList.contains('is-open')); },
          });

          /* The name sits on a glass pill over the picture. Opening it, the glass grows upward over
             the picture (which blurs behind it) and the details rise into it; the card keeps its size. */
          const card = CL.h('article.sc-card' + (isKept(archiveId, title, design.model) ? '.is-kept' : ''), null,
            CL.h('div.sc-media', {
              style: { '--tint': CL.render.tintOf(design, 0.8) },
              onclick: () => setOpen(!card.classList.contains('is-open')),
            },
              CL.h('div.sc-tube', null,
                CL.h('img', { src: img, alt: title, loading: first ? 'eager' : 'lazy', fetchpriority: first ? 'high' : null, decoding: 'async' })),
              shotBar,
              // still in review: only this browser shows it, with this tag
              pending ? CL.h('span.sc-pending', { text: t('gallery.pending') }) : null,
              glass = CL.h('div.sc-glass', null,
                expand = CL.h('div.sc-expand', { onclick: (e) => e.stopPropagation() },
                  CL.h('div.sc-inner', null,
                    // name and size as two pieces: when the row is narrow the size drops to its own line, not cut off
                    row(t('pdf.model'), CL.h('span.sc-nw', { text: m.name }), CL.h('span.sc-nw.sc-size', { text: CL.models.sizeLabel(m) })),
                    row(t('editor.tabs.colors'), swatch('cap'), swatch('base')),
                    CL.h('div.sc-actions', null,
                      CL.h('button.btn.btn-primary.btn-sm', {
                        type: 'button',
                        text: t('gallery.editAsTemplate'),
                        onclick: openStudio,
                      }),
                      // kept in Saved as it is, to open later (Customize opens it in the Studio at once)
                      CL.h('button.icon-btn.sm.sc-save', {
                        type: 'button',
                        title: t('editor.save'),
                        'aria-label': t('editor.save'),
                        html: CL.icon('bookmark'),
                        onclick: withFull((d) => {
                          if (card._kept || isKept(archiveId, title, d.model)) { card.classList.add('is-kept'); CL.toast(t('editor.saved')); return; } // once: no second copy
                          const kept = CL.store.saveDesign(Object.assign(CL.clone(d), { name: title }, archiveId ? { archive: archiveId } : null));
                          if (!kept) { CL.toast(t('editor.quotaWarning'), 'close'); return; }
                          card._kept = kept.id;
                          if (keptSet) keptSet.add(keyOf(archiveId, title, d.model));
                          card.classList.add('is-kept');
                          CL.toast(t('editor.saved'));
                        }),
                      }),
                      CL.h('button.icon-btn.sm', {
                        type: 'button',
                        title: t('common.download'),
                        html: CL.icon('download'),
                        // the card's photo can be saved too (in 4K where that picture exists)
                        onclick: withFull((d) => CL.openExport(d, { photo: shot ? shot[1] : img, photoLarge: shot ? shot[2] : large, name: title })),
                      }),
                      onRemove ? CL.h('button.icon-btn.sm', {
                        type: 'button',
                        title: t('gallery.removeMine'),
                        'aria-label': t('gallery.removeMine'),
                        html: CL.icon('trash'),
                        onclick: onRemove,
                      }) : null
                    )
                  )
                ),
                CL.h('div.sc-bar', null,
                  CL.h('div.sc-title', null,
                    CL.h('h2', { text: title }),
                    author ? CL.h('p.sc-by', null, CL.h('span', { html: CL.icon('user'), 'aria-hidden': 'true' }), CL.h('span', { text: author })) : null
                  ),
                  toggle
                )
              )
            )
          );

          // closed, the details are only faded and clipped: inert keeps their buttons out of the Tab order
          expand.inert = true;

          function setOpen(open) {
            // one card open at a time
            if (open) root.querySelectorAll('.sc-card.is-open').forEach((c) => { if (c !== card) c._close(); });
            if (!open && expand.contains(document.activeElement)) toggle.focus({ preventScroll: true });
            expand.inert = !open;
            // Customize is one tap away now: fetch the Studio meanwhile, so it opens at once
            if (open && CL.loadStudio) CL.loadStudio().catch(() => {});
            if (open && load) load().catch(() => {}); // and a community design, so both are ready
            // a blur made just now is drawn once at nothing, so it still fades in
            if (open && makeBlur()) { void blur.offsetWidth; requestAnimationFrame(() => { if (!expand.inert) card.classList.add('is-open'); }); }
            else card.classList.toggle('is-open', open);
            toggle.setAttribute('aria-expanded', String(open));
          }
          card._close = () => setOpen(false);
          card.addEventListener('pointerenter', makeBlur, { once: true });
          if (shots) card.addEventListener('pointerenter', loadShots, { once: true });
          return card;
      }

      renderCards();
      let lastTab = null;
      try { lastTab = sessionStorage.getItem('coslab.galleryTab'); } catch (e) { /* storage blocked */ }
      show(lastTab === 'community' ? 'community' : 'archive');

      // a click anywhere outside the open card (or Escape) folds it again
      const closeOpen = () => root.querySelectorAll('.sc-card.is-open').forEach((c) => c._close());
      const onOutside = (e) => {
        const open = root.querySelector('.sc-card.is-open');
        if (open && !open.contains(e.target)) closeOpen();
      };
      const onKey = (e) => { if (e.key === 'Escape') closeOpen(); };
      document.addEventListener('click', onOutside);
      document.addEventListener('keydown', onKey);
      window.addEventListener('coslab:community', renderOwn);

      return () => {
        document.removeEventListener('click', onOutside);
        document.removeEventListener('keydown', onKey);
        window.removeEventListener('coslab:community', renderOwn);
        gone = true;
        if (revealer) revealer.disconnect();
      };
    },
  };
})(window.CL);
