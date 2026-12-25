/* ==========================================================
   COSLAB — Gallery page: K-Beauty Liptint Archive (4-Column Grid)
   ========================================================== */
(function (CL) {
  const mixSeeds = new Map(); // history entry -> the Archive order shown there
  const seen = { open: false, glide: false }; // what this visit has already drawn once, unseen (rehearseOpen, rehearse)
  CL.pages = CL.pages || {};

  CL.pages.gallery = {
    titleKey: 'nav.gallery',
    appMode: false,

    render(container, ctx = {}) {
      const root = CL.h('div.page.container.gallery-page', { style: { paddingBottom: '72px' } });

      // Two collections under one title row: the house Archive, and Community (designs visitors
      // added from the Render dialog or on leaving the Studio, with their author: js/core/community.js).
      // The Archive has three parts, named at the other end of that row: the liptints, the packaging
      // (paper boxes), and the concepts (a liptint with its box). Each is drawn when first asked for.
      const KINDS = ['liptint', 'packaging', 'concept'];
      const grids = KINDS.map(() => CL.h('div.gallery-grid.grid-4', { hidden: true }));
      const grid = CL.h('div', null, ...grids);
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
      const kindBtns = KINDS.map((k, i) => CL.h('button.gallery-tab', { type: 'button', text: t('gallery.' + k), onclick: () => showKind(i) }));
      const kindBar = CL.h('div.gallery-tabs.gallery-kinds', { role: 'group', 'aria-label': t('gallery.title') }, ...kindBtns);
      const head = CL.h('div.page-head', null,
        CL.h('h1.sr-only', { text: t('gallery.title') }),
        CL.h('div.gallery-heads', null,
          CL.h('div.gallery-tabs', { role: 'tablist', 'aria-label': t('gallery.title'), onkeydown: onTabKey }, ...tabs), kindBar));
      // One list gives way to another: the new one melts in over the old, which stays where it stands until it is
      // covered, so the page is never white between them. It begins once the pictures in sight are here (half a
      // second at most). Pressed back meanwhile, it melts away again.
      let turn = null; // { low, high, up: which of them stays, fade }
      const settle = () => {
        if (!turn) return;
        const { low, high, up, fade } = turn;
        turn = null;
        high.classList.remove('is-over', 'is-awaited');
        if (fade) { fade.onfinish = null; fade.cancel(); }
        ['position', 'left', 'top', 'width'].forEach((k) => { low.style[k] = ''; });
        low.inert = high.inert = false;
        (up ? low : high).hidden = true;
      };
      const swap = (from, to, draw) => {
        if (turn && ((turn.low === from && turn.high === to) || (turn.low === to && turn.high === from))) {
          turn.up = to === turn.high;
          turn.low.inert = turn.up;
          turn.high.inert = !turn.up;
          if (turn.fade) turn.fade.reverse(); else if (!turn.up) settle();
          return;
        }
        settle();
        to.style.animation = 'none'; // the page's own entrance (gallery-in) is for the first one only
        if (still || !to.animate) { from.hidden = true; to.hidden = false; draw(); return; }
        const { offsetLeft: x, offsetTop: y, offsetWidth: w } = from;
        Object.assign(from.style, { position: 'absolute', left: x + 'px', top: y + 'px', width: w + 'px' });
        from.inert = true;
        to.hidden = false;
        to.classList.add('is-over', 'is-awaited');
        draw();
        const me = turn = { low: from, high: to, up: true, fade: null };
        const pics = [...to.querySelectorAll('.sc-tube > img')].slice(0, 24).filter((pic) => { const r = pic.closest('.sc-card').getBoundingClientRect(); return r.width && r.top < window.innerHeight; });
        Promise.race([Promise.all(pics.map((pic) => pic.decode().catch(() => {}))), new Promise((late) => setTimeout(late, 500))]).then(() => {
          if (turn !== me) return;
          to.classList.remove('is-awaited');
          me.fade = to.animate([{ opacity: 0.004 }, { opacity: 1 }], { duration: 360, easing: 'ease', fill: 'both' });
          me.fade.onfinish = settle;
        });
      };
      let tabAt = null, kindAt = -1;
      function show(id) {
        tabs.forEach((b) => {
          const on = b.dataset.id === id;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-selected', String(on));
          b.tabIndex = on ? 0 : -1;
        });
        const [from, to] = id === 'archive' ? [own, grid] : [grid, own];
        if (tabAt === null) { from.hidden = true; to.hidden = false; } else if (tabAt !== id) swap(from, to, () => {});
        tabAt = id;
        kindBar.inert = to !== grid; // the three parts are the Archive's: faded out over Community
        try { sessionStorage.setItem('coslab.galleryTab', id); } catch (e) { /* private mode */ }
      }
      function showKind(i) {
        kindBtns.forEach((b, k) => { b.classList.toggle('is-active', k === i); b.setAttribute('aria-pressed', String(k === i)); });
        if (i === kindAt) return;
        const from = grids[kindAt], draw = () => { if (!grids[i].firstChild) renderCards(i, !!from); };
        kindAt = i;
        if (from) swap(from, grids[i], draw); else { grids[i].hidden = false; draw(); }
        try { sessionStorage.setItem('coslab.galleryKind', KINDS[i]); } catch (e) { /* private mode */ }
      }

      root.append(head, grid, own);
      container.appendChild(root);

      // Scrolling down, the cards rise into place as they come on screen, a row's cards one after another. Scrolled
      // fast (RUSH), those of the next screens are there at once: each waiting for its turn left the page white.
      const RUSH = 1.5; // px per ms
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      const whenIdle = window.requestIdleCallback ? (fn) => requestIdleCallback(() => fn()) : (fn) => setTimeout(fn, 300);
      const revealer = !still && 'IntersectionObserver' in window ? new IntersectionObserver((entries) => {
        let n = 0;
        entries.forEach((e) => {
          if (!e.isIntersecting) return;
          revealer.unobserve(e.target);
          e.target.style.setProperty('--rd', `${Math.min(n++, 6) * 45}ms`);
          // with its picture: risen before that was here (a first visit), the card was a plain sheet at first
          const pic = e.target.querySelector('.is-coming'), rise = () => { soon.unobserve(e.target); waiting.delete(e.target); e.target.classList.add('is-in'); };
          if (pic) Promise.race([pic._here, new Promise((late) => setTimeout(late, 1800))]).then(rise); else rise();
          // a concept's other two pictures, once it has risen: the first press then does not wait for them
          // (one card after another: all those of a screen in one go made a frame of 0.15 s)
          if (e.target._near) setTimeout(() => whenIdle(e.target._near), 1200 + n * 110);
        });
      }, { rootMargin: '0px 0px -2% 0px' }) : null;
      const waiting = new Set(); // cards yet to rise, in the next two screens
      const soon = revealer && new IntersectionObserver((entries) => entries.forEach((e) => {
        waiting[e.isIntersecting ? 'add' : 'delete'](e.target);
        if (e.isIntersecting) e.target.classList.add('is-drawn');
      }), { rootMargin: '0px 0px 200% 0px' });
      let lastY = window.scrollY, lastAt = 0;
      const onScroll = () => {
        const y = window.scrollY, at = performance.now(), fast = Math.abs(y - lastY) > RUSH * Math.min(100, Math.max(8, at - lastAt));
        lastY = y; lastAt = at;
        if (!fast) return;
        waiting.forEach((c) => { soon.unobserve(c); c.classList.add('is-in'); });
        waiting.clear();
        root.querySelectorAll('.sc-rise.is-in').forEach((c) => c.classList.remove('sc-rise')); // those on their way too
      };
      if (revealer) window.addEventListener('scroll', onScroll, { passive: true });
      const reveal = (box, there) => {
        if (!revealer || ctx.rerender) return; // a language change redraws the cards in place: no rise again
        const fresh = [...box.querySelectorAll('.sc-card:not(.sc-rise, .is-in)')];
        // there: those in sight come with their list (swap), only the ones further down rise
        const inSight = there ? fresh.filter((c) => c.getBoundingClientRect().top < window.innerHeight) : [];
        inSight.forEach((c) => c.classList.add('is-in', 'is-drawn'));
        fresh.filter((c) => !inSight.includes(c)).forEach((c) => { c.classList.add('sc-rise'); revealer.observe(c); soon.observe(c); });
      };

      const photo = (id) => `assets/archive/${id}.webp?v=44`, photo4k = (id) => `assets/archive/4k/${id}.webp?v=7`;
      // A picture that is not here yet (a first visit) melts in when it comes, over its card's own colour; one the
      // browser has already is simply there, and so is one that came before its card did. (As a CSS transition the
      // melting waited for the card to come near, content-visibility: scrolled to, it was a plain colour at first.)
      const coming = (pic) => {
        if (pic.complete) return pic;
        pic.classList.add('is-coming');
        let arrived;
        pic._here = new Promise((r) => { arrived = r; });
        const here = () => {
          arrived();
          pic.classList.remove('is-coming');
          if (!still && pic.closest('.is-in') && !pic.closest('.is-awaited')) pic.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: 'ease' });
        };
        pic.addEventListener('load', () => (pic.decode ? pic.decode().then(here, here) : here()), { once: true });
        pic.addEventListener('error', here, { once: true });
        return pic;
      };
      // A visit's first card opened stood still for 0.2-0.3 s as it began: a browser makes the means to draw a
      // thing the first time it draws one (the frosted copy of the picture, the details, a swatch running from
      // one colour to another: that one alone was 0.2 s). It meets them here instead, unseen: a copy of the
      // first card, drawn at almost nothing over it, is opened and closed once while the page is at rest.
      // (Its promise: the copy's open state has been drawn, so what had to be made, is.)
      const rehearseOpen = (card) => new Promise((done) => {
        if (seen.open || !card || !card.isConnected || !card.querySelector('.sc-glass')) { done(); return; }
        const r = card.getBoundingClientRect();
        if (!r.width || r.bottom < 0 || r.top > window.innerHeight) { done(); return; } // out of sight nothing is drawn
        seen.open = true;
        const ghost = card.cloneNode(true);
        ghost.className = 'sc-card sc-ghost';
        ghost.inert = true;
        ghost.setAttribute('aria-hidden', 'true');
        Object.assign(ghost.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
        // every kind of swatch there is: this card's own, and two to five colours running into each other
        const sw = ghost.querySelector('.sc-swatch');
        if (sw) [2, 3, 4, 5].forEach((n) => sw.parentNode.appendChild(CL.h('i.sc-swatch', { style: { background: `linear-gradient(135deg, ${['#111', '#eee', '#c33', '#39c', '#fc3'].slice(0, n).join(', ')})` } })));
        const pic = card.querySelector('.sc-tube img');
        if (pic && !ghost.querySelector('.sc-blur')) ghost.querySelector('.sc-glass').prepend(CL.h('img.sc-blur', { src: pic.currentSrc || pic.src, alt: '' }));
        const frames = (n, fn) => requestAnimationFrame(() => (n > 1 ? frames(n - 1, fn) : fn()));
        const go = () => {
          document.body.appendChild(ghost);
          frames(2, () => {
            ghost.classList.add('is-open');
            frames(3, done);
            setTimeout(() => { ghost.classList.remove('is-open'); setTimeout(() => ghost.remove(), 800); }, 900);
          });
        };
        // with its picture, if that is here within a moment: the frosted copy is made of it
        const here = pic && pic.decode ? pic.decode().catch(() => {}) : Promise.resolve();
        Promise.race([here, new Promise((late) => setTimeout(late, 250))]).then(go);
      });
      // A visit's first glide from one picture of a concept to another stopped for 0.1-0.2 s as it began: the
      // first time a browser draws a picture melting while it moves, it has to make the means for it. It
      // meets that here instead, unseen: the two waiting pictures of the first concept in sight are drawn at
      // almost nothing and moved a hair, once. A press meanwhile ends it (endRehearsal).
      let endRehearsal = null;
      const rehearse = (concept, els) => {
        if (seen.glide || !concept || !concept.isConnected) return;
        const r = concept.getBoundingClientRect();
        if (r.bottom < 0 || r.top > window.innerHeight) return; // out of sight nothing is drawn: a later card does it
        seen.glide = true;
        const hid = els.filter((el) => !el.classList.contains('is-on'));
        let moved = [], timer = 0;
        endRehearsal = () => {
          clearTimeout(timer);
          moved.forEach(([el, at, to]) => { el.style.opacity = ''; if (el.style.transform === to) el.style.transform = at; });
          endRehearsal = null;
        };
        concept.classList.add('is-near');
        requestAnimationFrame(() => requestAnimationFrame(() => {
          if (!endRehearsal) return;
          moved = hid.map((el) => {
            const at = el.style.transform;
            el.style.opacity = '0.006';
            el.style.transform = at + ' translateX(0.6px) scale(1.004)';
            return [el, at, el.style.transform];
          });
          timer = setTimeout(() => {
            if (endRehearsal) endRehearsal();
            setTimeout(() => { if (!concept.matches(':hover')) concept.classList.remove('is-near'); }, 700);
          }, 520);
        }));
      };

      // the order of this visit to the Archive: a new mix each time it is opened; the same one when it is come
      // back to (Back), so the place scrolled to is still there
      const entry = history.state && history.state.id, back = mixSeeds.has(entry);
      const seed = mixSeeds.get(entry) || (Math.random() * 2 ** 31) | 0 || 1;
      if (entry) mixSeeds.set(entry, seed);
      const END = ['', '-box', '-set']; // which of a design's pictures

      function renderCards(kind, there) {
        const box = grids[kind], boxed = kind > 0;
        // the first row or two at once and first in line; the rest are fetched while the page is idle,
        // so they are there before they are scrolled to (each is about 10 KB)
        const all = CL.templates.mixedSamples(seed, boxed), end = END[kind];
        const build = (from, to) => {
          const part = document.createDocumentFragment();
          all.slice(from, to).forEach(([tplId, modelId], k) => {
            const design = CL.templates.createDesign(tplId, modelId);
            const m = CL.models.getModel(modelId);
            design.name = `${t('templates.' + tplId)} (${m.name})`;
            part.appendChild(makeCard({ design, title: t('templates.' + tplId), img: photo(tplId + end), large: photo4k(tplId + end), first: from + k < 8, archiveId: tplId, boxed, shots: kind === 2 }));
          });
          box.appendChild(part);
          reveal(box, there && !from);
        };
        // The cards in sight are built with the page; the rest a few at a time, one batch a frame.
        // All 134 at once held the page's entrance about 50-75 ms (a fast desktop; far more on a phone).
        // (Come back to: every card at once, so the place scrolled to is there to restore.)
        const FIRST = (back && !there) || ctx.rerender ? all.length : 16, STEP = 18;
        build(0, FIRST);
        let at = FIRST;
        // a screen and a half of them at once, whatever the screen: the rest come only after the entrance
        while (at < all.length && box.isConnected && box.lastElementChild.getBoundingClientRect().bottom < window.innerHeight * 1.5) { build(at, at + STEP); at += STEP; }
        // While the page is not on show yet, which then waits for it (CL.ahead); else once it is at rest.
        if (!seen.open) {
          const unseen = !document.documentElement.classList.contains('has-face') || !!box.closest('#app.is-entering');
          if (unseen) CL.ahead(rehearseOpen(box.querySelector('.sc-card')));
          else setTimeout(() => whenIdle(() => { if (box.isConnected && !box.hidden) rehearseOpen(box.querySelector('.sc-card')); }), 1500);
        }
        const more = () => {
          if (!box.isConnected) return;
          build(at, at + STEP);
          at += STEP;
          if (at < all.length) requestAnimationFrame(more);
          else whenIdle(() => box.querySelectorAll('.sc-tube img[loading="lazy"]').forEach((im) => { im.loading = 'eager'; }));
        };
        if (at >= all.length) return;
        // The rest wait until the first cards have risen, or the visitor scrolls: built in the frames of
        // the page's entrance, they made those frames late (a first visit most of all).
        let begun = false;
        const begin = () => { if (begun) return; begun = true; window.removeEventListener('scroll', begin); requestAnimationFrame(more); };
        window.addEventListener('scroll', begin, { passive: true });
        CL.shown.then(() => setTimeout(begin, 750));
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

      /** One Archive card: picture, name bar, and the details that open over it.
       *  boxed: it opens in the Studio with its paper box; shots: its picture can also show the liptint or the box alone. */
      function makeCard({ design, title, img, large, author, pending, onRemove, first, load, archiveId, boxed, shots }) {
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
            try { d = load ? await load() : boxed ? await withBox() : design; }
            catch (err) { CL.toast(t('gallery.loadFail'), 'close'); return; }
            finally { busy = false; }
            // a slow fetch: whoever left the Archive meanwhile is not pulled into the Studio later
            if (location.hash === at && card.isConnected) fn(d);
          };
          const withBox = async () => {
            await CL.loadStudio();
            // a box on its own (Packaging) opens on the box, and is pictured by it in Saved
            return Object.assign({}, design, { box: (await CL.box.sampleBox(archiveId)) || CL.box.fromDesign(design) }, shots ? null : { focus: 'box' });
          };
          const savedAs = archiveId && archiveId + (shots ? '-set' : boxed ? '-box' : ''); // the lipstick, its box and both are three designs in Saved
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
          // A concept: a switch between the liptint, both and the box, in the order they stand in the
          // picture; both are on show first.
          const pics = shots ? [['gallery.shotTube', photo(archiveId), photo4k(archiveId)], ['gallery.shotSet', img, large], ['gallery.shotBox', photo(archiveId + '-box'), photo4k(archiveId + '-box')]] : [];
          const SET = 1;
          let shot = pics[SET], shotEls = null;
          // The three pictures lie exactly over one another and move as one, so the liptint or the box glides to
          // the middle while the other fades. How each lies over the picture of both: [sideways, down (% of the
          // picture), larger], measured on the renders, which are all taken alike (the box stands 5 mm further
          // back beside the liptint, so it is a touch larger alone).
          // Each picture goes on past both its sides, mirrored (WIDE: of its width): sliding, it used to uncover
          // the edge of the card, where the shadow of the picture under it showed as a dark line.
          const WIDE = 1.6;
          // DRAWN: the places were measured when a picture filled 68% of its frame; since 23/12 it fills
          // 58.5% (hq-render.js and tools/render, `fill`), so every place is that much nearer the middle.
          // Left at the old places, the liptint and the box stood beside themselves while one picture
          // melted into the other. A new `fill` in the renders needs its number here.
          const DRAWN = 0.585 / 0.68;
          const LIES = [[(4.01 + 0.5207 * m.w) * DRAWN, 0, 1], [0, 0, 1], [-(2.45 + 0.43 * m.w) * DRAWN, 0.3 * DRAWN, 1.0153]];
          const layShots = (i) => shotEls.forEach((el, k) => {
            const larger = LIES[i][2] / LIES[k][2], by = (axis) => LIES[i][axis] - LIES[k][axis] * larger;
            el.style.transform = `translate3d(${(by(0) / WIDE).toFixed(3)}%, ${by(1).toFixed(3)}%, 0) scale(${larger.toFixed(5)})`;
            el.classList.toggle('is-on', k === SET || k === i); // the picture of both stays under the other two
          });
          // fetched and decoded ahead (the card is in view, or the pointer comes near), so a press answers at once
          const loadShots = () => {
            if (shotEls || !shots) return;
            const pic = (src) => CL.h('img', { src, alt: '', decoding: 'async' });
            shotEls = pics.map(([, src], k) => CL.h('div.sc-shot', { style: { zIndex: k === SET ? 0 : 1 } }, pic(src), pic(src), pic(src)));
            layShots(SET);
            card.querySelector('.sc-tube').append(...shotEls);
            Promise.all(shotEls.map((el) => el.lastChild.decode())).then(() => rehearse(card.parentNode, shotEls), () => {});
          };
          const pickShot = async (i) => {
            if (endRehearsal) endRehearsal();
            loadShots();
            shot = pics[i];
            shotBar.querySelectorAll('button').forEach((b, k) => { b.classList.toggle('is-active', k === i); b.setAttribute('aria-pressed', String(k === i)); });
            if (blur) blur.src = shot[1];
            try { await Promise.all([shotEls[SET], shotEls[i]].map((el) => el.lastChild.decode())); } catch { return; } // no such picture: the one on show stays
            if (shot !== pics[i]) return; // another one was picked meanwhile
            void shotEls[SET].offsetWidth; // pictures added just now glide from their place too
            layShots(i);
          };
          const shotBar = shots ? CL.h('div.segmented.sc-shots', { role: 'group', 'aria-label': title },
            ...pics.map(([k], i) =>
              CL.h('button' + (i === SET ? '.is-active' : ''), { type: 'button', 'aria-pressed': String(i === SET), text: t(k), onclick: () => pickShot(i) }))) : null;

          const toggle = CL.h('button.sc-toggle', {
            type: 'button',
            'aria-expanded': 'false',
            'aria-label': title,
            html: '<i></i><i></i>',
            onclick: (e) => { e.stopPropagation(); setOpen(!card.classList.contains('is-open')); },
          });

          /* The name sits on a glass pill over the picture. Opening it, the glass grows upward over
             the picture (which blurs behind it) and the details rise into it; the card keeps its size. */
          const card = CL.h('article.sc-card' + (isKept(savedAs, title, design.model) ? '.is-kept' : ''), null,
            CL.h('div.sc-media', {
              onclick: () => setOpen(!card.classList.contains('is-open')),
            },
              CL.h('div.sc-tube', null, coming(
                CL.h('img', { src: img, alt: title, loading: first ? 'eager' : 'lazy', fetchpriority: first ? 'high' : null, decoding: 'async' }))),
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
                          if (card._kept || isKept(savedAs, title, d.model)) { card.classList.add('is-kept'); CL.toast(t('editor.saved')); return; } // once: no second copy
                          const kept = CL.store.saveDesign(Object.assign(CL.clone(d), { name: title }, savedAs ? { archive: savedAs } : null));
                          if (!kept) { CL.toast(t('editor.quotaWarning'), 'close'); return; }
                          card._kept = kept.id;
                          if (keptSet) keptSet.add(keyOf(savedAs, title, d.model));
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
          if (!shots) return card;
          // the switch stands under the card: over the picture it hid the caps of the tallest containers
          card._near = loadShots;
          // is-near: the browser draws the waiting pictures while the pointer is on its way, not at the press (css/pages.css)
          const near = (on) => { loadShots(); concept.classList.toggle('is-near', on); };
          const concept = CL.h('div.sc-concept', { onpointerenter: () => near(true), onpointerleave: () => near(false) }, card, shotBar);
          return concept;
      }

      renderOwn();
      let lastTab = null, lastKind = null;
      try { lastTab = sessionStorage.getItem('coslab.galleryTab'); lastKind = sessionStorage.getItem('coslab.galleryKind'); } catch (e) { /* storage blocked */ }
      showKind(Math.max(0, KINDS.indexOf(lastKind)));
      show(lastTab === 'community' ? 'community' : 'archive');
      // the first pictures of the other two parts, fetched at rest: the first press on their names finds them here
      const net = navigator.connection;
      if (!net || !(net.saveData || /2g$/.test(net.effectiveType || ''))) {
        CL.shown.then(() => setTimeout(() => whenIdle(() => {
          if (root.isConnected) KINDS.forEach((_, k) => { if (!grids[k].firstChild) CL.templates.mixedSamples(seed, k > 0).slice(0, 12).forEach(([id]) => { new Image().src = photo(id + END[k]); }); });
        }), 1800));
      }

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
        if (revealer) { revealer.disconnect(); soon.disconnect(); window.removeEventListener('scroll', onScroll); }
      };
    },
  };
})(window.CL);
