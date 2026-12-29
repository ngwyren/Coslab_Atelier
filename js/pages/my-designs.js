/* ==========================================================
   My Designs page: client workspace of locally saved lipstick designs
   ========================================================== */
(function (CL) {
  CL.pages = CL.pages || {};

  CL.pages['my-designs'] = {
    titleKey: 'nav.myDesigns',
    appMode: false,

    render(container) {

      /** What the saved designs are drawn with; the page comes on show with it. Only the faces they are lettered in: every
       *  lettering face there is, 2 700 rules of them, held the page for a moment as it rose in. */
      function readyFor(list) {
        const faces = new Map();
        list.forEach((dsn) => (dsn.layers || []).forEach((l) => {
          if (l.type === 'text' && l.visible !== false && l.text) faces.set(`${l.text.font}|${l.text.weight || 400}|${l.text.italic ? 1 : 0}`, l.text);
        }));
        // a box is drawn by the Studio's scripts: read before the page shows too, not in the middle of its entrance
        const box = list.some((dsn) => dsn.focus === 'box' && dsn.box);
        return Promise.all([...[...faces.values()].map((tx) => CL.fonts.ready(tx)), box && CL.loadStudio()]).catch(() => {});
      }
      const shown = CL.shown; // this page on show
      const root = CL.h('div.page.container', { style: { paddingBottom: '80px' } });

      const head = CL.h('div.page-head', null,
        CL.h('div.page-head-row', null,
          CL.h('div', null,
            CL.h('h1', { text: t('myDesigns.title') })
          ),
          CL.h('div', null,
            CL.h('a.btn.btn-primary', { href: '#/design', html: CL.icon('plus') + `<span>${t('myDesigns.newDesign')}</span>` })
          )
        )
      );

      const content = CL.h('div#myDesignsContent');
      root.append(head, content);
      container.appendChild(root);

      /* Card pictures: the flat drawing shows at once, then the 3D picture of the same design
         takes its place. 3D pictures are made one at a time and kept for the visit. */
      const shots = CL._shots3d || (CL._shots3d = new Map());
      const shotKey = (dsn) => `${dsn.id}:${dsn.updatedAt || 0}`;
      const shotImg = (url) => CL.h('img.gallery-shot', { src: url, alt: '', draggable: 'false' });
      let pass = 0, queue = [];
      // A moment of rest: a frame has been drawn, nobody has touched the page for 300 ms and nothing on it moves
      // by itself (what turns for ever is not waited for). The 3D pictures are made in such moments only, a piece at a time.
      let touched = performance.now();
      const touch = () => { touched = performance.now(); };
      const hands = ['pointerdown', 'pointermove', 'wheel', 'scroll', 'keydown', 'touchstart', 'touchmove'];
      hands.forEach((e) => window.addEventListener(e, touch, { capture: true, passive: true }));
      const moving = () => document.getAnimations().some((a) => a.playState === 'running' && a.effect && a.effect.getComputedTiming().endTime !== Infinity);
      const rest = async (id) => {
        await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
        while (id === pass && (document.hidden || performance.now() - touched < 300 || moving())) await new Promise((r) => setTimeout(r, 100));
      };
      /** A card's flat drawing. Its lettering stays unseen until its own faces are here and is then laid out
       *  in them: drawn in a stand-in face first, it was seen to change shape when its own arrived. (Faces
       *  that take over three seconds are not waited for any longer: a stand-in, rather than no letters.) */
      function lettered(el, draw, faces) {
        draw();
        if (!faces.length) return;
        el.classList.add('is-lettering');
        setTimeout(() => el.classList.remove('is-lettering'), 3000);
        Promise.all(faces.map(CL.fonts.ready)).catch(() => {}).then(() => {
          if (!el.isConnected || el.classList.contains('is-3d')) return;
          draw();
          // a frame later, so the new letters begin unseen and fade in (css/pages.css)
          requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('is-lettering')));
        });
      }
      /** A design made for its box: the box, drawn standing. */
      function boxOf(dsn) {
        const el = CL.h('div.gallery-tube.is-box');
        CL.loadStudio().then(() => {
          const box = CL.box.of(dsn);
          lettered(el, () => { el.innerHTML = CL.box.standSVG(box, dsn.model); }, CL.box.faces(box));
        }).catch((e) => console.warn(e));
        return el;
      }
      function tubeOf(dsn) {
        if (dsn.focus === 'box' && dsn.box) return boxOf(dsn);
        const url = shots.get(shotKey(dsn));
        if (url) return CL.h('div.gallery-tube.is-3d', null, shotImg(url));
        const el = CL.h('div.gallery-tube');
        lettered(el, () => { el.innerHTML = CL.render.renderTight(dsn, { width: 120 }); },
          (dsn.layers || []).filter((l) => l.type === 'text' && l.visible !== false && l.text).map((l) => l.text));
        queue.push([dsn, el]);
        return el;
      }
      // (encoded off the page's own thread: toDataURL held it for ~75 ms a card)
      const picture = (c) => new Promise((done) => c.toBlob((b) => done(b ? URL.createObjectURL(b) : ''), 'image/webp', 0.9));
      /* Nothing of this while the page comes in, and then each heavy piece by itself, at a moment of rest:
         the 3D library, the view (a browser just opened takes half a second to give one), each design, and
         each kind of surface a picture draws for the first time (exporter.js shotFrom). Started with the
         page and run in one go, they held a first visit still for 0.9 s, 1 s and 0.9 s in its first four seconds. */
      async function fillShots(jobs, id) {
        // one off-screen view for the whole queue (a new one per card cost ~200 ms of blocked page each)
        let shot = null;
        const mine = () => id === pass;
        try {
          await shown;
          for (const [dsn, el] of jobs) {
            await rest(id);
            if (!mine()) return;
            if (!el.isConnected) continue; // deleted meanwhile: the others still get theirs
            if (!shot) {
              try {
                await Promise.all([CL.loadThree(), CL.loadMaker()]);
                await rest(id);
                if (!mine()) return;
                shot = await CL.exporter.openShotView({ pixelRatio: 0.6 });
              } catch (e) {
                return; // no 3D on this device: the flat drawings stay
              }
              await rest(id);
              if (!mine()) return;
              if (!el.isConnected) continue;
            }
            try {
              const url = await picture(await CL.exporter.shotFrom(shot.view, dsn, null, () => rest(id), mine));
              if (!url) continue;
              shots.set(shotKey(dsn), url);
              // only a picture just made fades in; cached ones (tubeOf) appear at once on every rebuild
              const img = shotImg(url);
              img.classList.add('is-new');
              await img.decode().catch(() => {}); // ready to be drawn: the flat drawing is not taken away for an empty card
              if (!mine()) return;
              if (!el.isConnected) continue;
              el.replaceChildren(img);
              el.classList.add('is-3d');
            } catch (e) {
              // this one has no 3D picture: its flat drawing stays
            }
          }
        } finally {
          if (shot) shot.close();
        }
      }

      const still = matchMedia('(prefers-reduced-motion: reduce)').matches || !root.animate;
      /** A deleted design's card shrinks away where it stands, and the ones after it slide into its place. */
      async function takeOut(card) {
        const grid = card.parentNode;
        card.inert = true;
        if (!still) await card.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.86)' }], { duration: 220, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' }).finished.catch(() => {});
        if (!card.isConnected) return; // the list was built again meanwhile
        const cards = [...grid.children], at = cards.indexOf(card), rest = cards.filter((c) => c !== card);
        const was = still ? [] : rest.map((c) => c.getBoundingClientRect());
        card.remove();
        if (!rest.length) { renderList({}); return; }
        if (!still) {
          const now = rest.map((c) => c.getBoundingClientRect());
          rest.forEach((c, i) => {
            const x = was[i].left - now[i].left, y = was[i].top - now[i].top;
            if (x || y) c.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
          });
        }
        rest[Math.min(at, rest.length - 1)].querySelector('[data-act="edit"]').focus({ preventScroll: true });
      }

      // focus: where keyboard focus goes once the list is built again, so a copy does not drop it to the
      // top of the page: { id, act }, a card's button
      async function renderList(focus) {
        const id = ++pass, list = await CL.store.listDesigns();
        if (id !== pass) return list;
        const now = new Set(list.map(shotKey)); // the pictures of what was deleted, or saved anew, are let go
        shots.forEach((url, key) => { if (!now.has(key)) { URL.revokeObjectURL(url); shots.delete(key); } });
        content.innerHTML = '';
        queue = [];

        if (!list.length) {
          const none = CL.h('p.vault-empty', { text: t('myDesigns.emptyTitle'), tabindex: '-1' });
          content.appendChild(none);
          if (focus && !still) none.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease' }); // its last card has just gone
          if (focus) none.focus();
          return list;
        }

        const grid = CL.h('div.gallery-grid.is-wide'); // the Archive's grid: same gap and breakpoints
        list.forEach((dsn) => {
          const name = dsn.name || t('editor.untitled');
          // each button says which design it acts on (a screen reader lists them all, out of their cards)
          const act = (key, label) => ({ 'data-act': key, title: label, 'aria-label': `${label}: ${name}` });
          const card = CL.h('div.gallery-card', { 'data-id': dsn.id },
            CL.h('div.gallery-media', {
              title: t('myDesigns.editDesign'),
              style: { '--tint': CL.render.tintOf(dsn) },
              onclick: () => {
                CL.store.saveDraft(dsn);
                CL.go('#/editor');
              },
            },
              tubeOf(dsn)
            ),
            CL.h('div.gallery-body', null,
              CL.h('div.gallery-meta', null,
                CL.h('h2', { text: name, title: dsn.name || null }), // full name when cut short
                CL.h('p', { text: t('myDesigns.lastModified', { date: CL.formatDate(dsn.updatedAt || dsn.createdAt || Date.now()) }) })
              ),
              CL.h('div.gallery-actions', null,
                CL.h('button.icon-btn.sm', {
                  ...act('edit', t('common.edit')),
                  html: CL.icon('edit'),
                  onclick: () => {
                    CL.store.saveDraft(dsn);
                    CL.go('#/editor');
                  },
                }),
                CL.h('button.icon-btn.sm', {
                  ...act('copy', t('common.copy')),
                  html: CL.icon('copy'),
                  onclick: async () => {
                    if (await CL.store.duplicateDesign(dsn.id)) CL.toast(t('myDesigns.duplicated'));
                    else CL.toast(t('editor.quotaWarning'), 'info');
                    renderList({ id: dsn.id, act: 'copy' });
                  },
                }),
                CL.h('button.icon-btn.sm', {
                  ...act('download', t('common.download')),
                  html: CL.icon('download'),
                  onclick: () => {
                    CL.openExport(dsn);
                  },
                }),
                CL.h('button.icon-btn.sm', {
                  ...act('delete', t('common.delete')),
                  html: CL.icon('trash'),
                  onclick: async () => {
                    const ok = await CL.confirm({
                      title: t('common.delete'),
                      message: t('myDesigns.deleteConfirm'),
                      okText: t('common.delete'),
                      danger: true,
                    });
                    if (ok) {
                      await CL.store.deleteDesign(dsn.id);
                      CL.toast(t('myDesigns.deleted'));
                      takeOut(card);
                    } else if (card.isConnected) card.querySelector('[data-act="delete"]').focus();
                  },
                })
              )
            )
          );
          grid.appendChild(card);
        });
        content.appendChild(grid);
        fillShots(queue, id);
        if (focus) {
          const target = grid.querySelector(`.gallery-card[data-id="${CSS.escape(focus.id)}"] [data-act="${focus.act}"]`);
          if (target) target.focus({ preventScroll: false });
        }
        return list;
      }

      CL.ahead(renderList().then(readyFor));

      return () => {
        pass++;
        hands.forEach((e) => window.removeEventListener(e, touch, { capture: true }));
      };
    },
  };
})(window.CL);
