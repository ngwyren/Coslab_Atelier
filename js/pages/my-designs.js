/* ==========================================================
   My Designs page: client workspace of locally saved lipstick designs
   ========================================================== */
(function (CL) {
  CL.pages = CL.pages || {};

  CL.pages['my-designs'] = {
    titleKey: 'nav.myDesigns',
    appMode: false,

    render(container) {

      CL.fonts.load();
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
      /** A design made for its box: the box, drawn standing; again once its lettering's own fonts are here. */
      function boxOf(dsn) {
        const el = CL.h('div.gallery-tube.is-box');
        CL.loadStudio().then(async () => {
          const box = CL.box.of(dsn), draw = () => { if (el.isConnected) el.innerHTML = CL.box.standSVG(box, dsn.model); };
          draw();
          await Promise.all(CL.box.faces(box).map(CL.fonts.ready));
          draw();
        }).catch((e) => console.warn(e));
        return el;
      }
      function tubeOf(dsn) {
        if (dsn.focus === 'box' && dsn.box) return boxOf(dsn);
        const url = shots.get(shotKey(dsn));
        if (url) return CL.h('div.gallery-tube.is-3d', null, shotImg(url));
        const el = CL.h('div.gallery-tube', { html: CL.render.renderTight(dsn, { width: 120 }) });
        queue.push([dsn, el]);
        return el;
      }
      async function fillShots(jobs, id) {
        // one off-screen view for the whole queue (a new one per card cost ~200 ms of blocked page each)
        let shot = null, broken = false;
        try {
          for (const [dsn, el] of jobs) {
            if (id !== pass || !el.isConnected) return;
            if (!shot) {
              try { shot = await CL.exporter.openShotView({ pixelRatio: 0.6 }); } catch (e) { broken = true; }
              if (broken) return; // no 3D on this device: the flat drawings stay
              if (id !== pass || !el.isConnected) return;
            }
            try {
              const c = await CL.exporter.shotFrom(shot.view, dsn);
              const url = c.toDataURL('image/webp', 0.9);
              shots.set(shotKey(dsn), url);
              if (id !== pass || !el.isConnected) return;
              // only a picture just made fades in; cached ones (tubeOf) appear at once on every rebuild
              const img = shotImg(url);
              img.classList.add('is-new');
              el.replaceChildren(img);
              el.classList.add('is-3d');
            } catch (e) {
              // this one has no 3D picture: its flat drawing stays
            }
            // let clicks and scrolling run between cards
            await new Promise((r) => setTimeout(r, 0));
          }
        } finally {
          if (shot) shot.close();
        }
      }

      // focus: where keyboard focus goes once the list is built again, so a copy or a delete does not
      // drop it to the top of the page: { id, act } a card's button, or { at } the card in that place
      function renderList(focus) {
        content.innerHTML = '';
        queue = [];
        const id = ++pass;
        const list = CL.store.listDesigns();

        if (!list || !list.length) {
          const none = CL.h('p.vault-empty', { text: t('myDesigns.emptyTitle'), tabindex: '-1' });
          content.appendChild(none);
          if (focus) none.focus();
          return;
        }

        const grid = CL.h('div.gallery-grid.grid-4'); // the Archive's grid: same gap and breakpoints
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
                  onclick: () => {
                    if (CL.store.duplicateDesign(dsn.id)) CL.toast(t('myDesigns.duplicated'));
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
                      const at = [...content.querySelectorAll('.gallery-card')].findIndex((c) => c.dataset.id === dsn.id);
                      CL.store.deleteDesign(dsn.id);
                      CL.toast(t('myDesigns.deleted'));
                      renderList({ at });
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
          const cards = [...grid.children];
          const target = focus.id
            ? grid.querySelector(`.gallery-card[data-id="${CSS.escape(focus.id)}"] [data-act="${focus.act}"]`)
            : (cards[Math.min(focus.at, cards.length - 1)] || cards[0]).querySelector('[data-act="edit"]');
          if (target) target.focus({ preventScroll: false });
        }
      }

      renderList();

      return () => { pass++; };
    },
  };
})(window.CL);
