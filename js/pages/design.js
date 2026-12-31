/* ==========================================================
   COSLAB — Design route: choose one of the twelve containers
   The same row of photos as step 01 of the Studio (js/components/shape-carousel.js), here of the empty clear
   containers. A press on the one in the middle, Enter or "Design" opens the Studio with it. One screen, no footer.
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
      // starts on the container of the current draft when there is one
      const draft = CL.store.getDraft();
      let id = CL.models.getModel(draft && draft.model).id;

      const row = CL.shapeCarousel({ onPick: (now) => { id = now; }, onNext: start });
      const page = CL.h('div.page.design-pick', null,
        CL.h('h1.sr-only', { text: t('flow.pickShape') }),
        row.el,
        CL.h('button.btn.btn-primary.design-go', { type: 'button', text: t('nav.design'), onclick: start }));

      /** What a design shows, without the ids of its layers (made anew each time a sample is made). */
      const look = (x) => JSON.stringify({ parts: x.parts, layers: (x.layers || []).map(({ id, ...rest }) => rest), box: x.box || null });
      /** A draft that is not the user's own work: an Archive or Home sample opened and left as it came, or a saved design as it was
       *  saved (it is kept in Saved). Carried on here, Let's Create opened the Studio on that sample, not on a new design. */
      async function untouched(d) {
        if (d.id) { const kept = await CL.store.getDesign(d.id); return !!kept && look(kept) === look(d); }
        if (!d.templateId) return false;
        const sample = CL.clone(CL.templates.createDesign(d.templateId, d.model));
        CL.pantone.normalizeDesign(sample); // as the Studio keeps it
        return look(sample) === look(d);
      }

      async function start() {
        row.land(); // pressed while the row still glides: the container it is going to
        // Keep the user's work if a draft exists — only swap its container; otherwise start from the clear container
        const d = CL.store.getDraft();
        const edited = d && d.parts && d.parts.cap && ((d.layers || []).length
          || JSON.stringify(d.parts) !== JSON.stringify(CL.templates.createForModel(d.model).parts))
          && !(await untouched(d).catch(() => false));
        if (!page.isConnected) return; // (left meanwhile)
        if (edited) { d.model = id; delete d.focus; CL.store.saveDraft(d); } // on to the lipstick, not its box
        else CL.store.saveDraft(CL.templates.createForModel(id));
        CL.go('#/editor');
      }

      const onKey = (e) => {
        // only from the page itself (or nothing focused): the arrows must not change the choice
        // while focus is in the header or the language menu
        if (e.ctrlKey || e.metaKey || e.altKey || (e.target !== document.body && !page.contains(e.target))) return;
        const n = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
        if (n) row.step(n);
        else if (e.key === 'Enter' && !e.target.closest('button, a')) start();
        else return;
        e.preventDefault();
      };
      window.addEventListener('keydown', onKey);

      container.append(page);
      // the one in the middle first; one that did not come is asked for again
      const show = (m, again = 3) => row.photo(m, CL.models.photo(m)).then((there) => { if (there === false && again && page.isConnected) setTimeout(() => show(m, again - 1), 1500); });
      row.order(id).forEach((m) => show(m));
      row.open(id);

      return () => {
        clearTimeout(warmStudio);
        window.removeEventListener('keydown', onKey);
        row.dispose();
      };
    },
  };
})(window.CL);
