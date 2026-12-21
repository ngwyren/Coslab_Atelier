/* ==========================================================
   COSLAB Studio — first-visit tour, one hint at a time (like the first-time hints in a game)
   Everything dims except the control a hint is about; a card beside it says what it is for.
   CL.studio.tour({ root, helpBtn, steps, onOpen })
   - steps: [{ els, title, body, pad }] in the order of the work. els: what the light falls on
     (their box together); pad: how far it reaches past them (inside them when negative)
   - onOpen(close): called with the tour's close function while it is on show, then with null
   Shown once (settings.seenTour); the "?" in the stage's corner and #/editor?tour=1 show it again.
   Look: css/editor.css, .tip-*
   ========================================================== */
(function (CL) {
  CL.studio = CL.studio || {};

  function tour(opts) {
    const { root, helpBtn, onOpen } = opts;
    if (!root.isConnected || document.querySelector('.modal-backdrop, .tip-veil')) return; // something else has the stage: next visit
    const app = document.getElementById('app');
    if (app && (app.classList.contains('is-entering') || app.getAnimations().some((a) => a.playState === 'running'))) {
      // the page is still rising in (translateY): measure once it has come to rest
      requestAnimationFrame(() => setTimeout(() => tour(opts), 120));
      return;
    }
    const onShow = (el) => !!el && el.isConnected && el.offsetWidth > 0 && el.offsetHeight > 0;
    const steps = opts.steps.filter((s) => s.els.every(onShow)); // a hint whose control is not on show is left out
    if (!steps.length) return;
    CL.store.saveSettings({ seenTour: true }); // shown once, whatever the visitor does with it
    const back = document.activeElement; // where the keyboard was (the "?" when it was pressed)

    const hole = CL.h('div.tip-hole');
    const veil = CL.h('div.tip-veil', null, hole);
    document.body.append(veil);
    let at = -1, card = null, shownAt = 0, open = true, raf = 0;

    const close = (instant) => {
      if (!open) return;
      open = false;
      onOpen(null);
      cancelAnimationFrame(raf);
      watch.disconnect();
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('hashchange', onLeave);
      if (instant === true) { veil.remove(); return; }
      veil.classList.add('is-leaving');
      setTimeout(() => veil.remove(), 220);
      // the keyboard goes back where it was; a tour that came by itself ends with a ring around
      // the "?", which is where it is from now on
      if (back && back !== document.body && back.isConnected) back.focus({ preventScroll: true });
      if (back !== helpBtn) { helpBtn.classList.remove('is-ping'); void helpBtn.offsetWidth; helpBtn.classList.add('is-ping'); }
    };

    /** Puts the light on the hint's control and its card beside it. */
    const place = () => {
      const s = steps[at];
      if (!s.els.every(onShow)) { close(); return; } // its control left the page (the window turned or shrank)
      const rs = s.els.map((el) => el.getBoundingClientRect());
      // the ring (4 px out from the light) must stay on screen: a control near the edge gets a tighter light
      const edge = Math.min(...rs.map((r) => Math.min(r.left, r.top, window.innerWidth - r.right, window.innerHeight - r.bottom)));
      const pad = Math.max(2, Math.min(s.pad ?? 6, edge - 7));
      const x0 = Math.min(...rs.map((r) => r.left)) - pad, y0 = Math.min(...rs.map((r) => r.top)) - pad;
      const x1 = Math.max(...rs.map((r) => r.right)) + pad, y1 = Math.max(...rs.map((r) => r.bottom)) + pad;
      const w = x1 - x0, h = y1 - y0, W = window.innerWidth, H = window.innerHeight;
      // the control's own corner, wider by the gap (concentric); a pill stays a pill
      const own = parseFloat(getComputedStyle(s.els[0]).borderTopLeftRadius) || 0;
      const rad = Math.min(Math.max(own + pad, 14), Math.min(w, h) / 2);
      Object.assign(hole.style, { transform: `translate(${CL.round(x0, 1)}px, ${CL.round(y0, 1)}px)`, width: `${CL.round(w, 1)}px`, height: `${CL.round(h, 1)}px`, borderRadius: `${CL.round(rad, 1)}px` });
      // the ring round it: the hole's corner wider by the ring's gap, so the two stay concentric
      hole.style.setProperty('--rad', `${CL.round(rad, 1)}px`);
      // the card: under the control, else over it, else beside it where there is more room
      const cw = card.offsetWidth, ch = card.offsetHeight, gap = 14, m = 12;
      const side = y1 + gap + ch <= H - m ? 'below' : y0 - gap - ch >= m ? 'above' : x0 >= W - x1 ? 'left' : 'right';
      let left, top, arrow;
      if (side === 'below' || side === 'above') {
        left = CL.clamp(x0 + w / 2 - cw / 2, m, Math.max(m, W - cw - m));
        top = side === 'below' ? y1 + gap : y0 - gap - ch;
        arrow = CL.clamp(x0 + w / 2 - left, 22, cw - 22);
      } else {
        left = CL.clamp(side === 'left' ? x0 - gap - cw : x1 + gap, m, Math.max(m, W - cw - m));
        top = CL.clamp(y0 + 28, m, Math.max(m, H - ch - m));
        arrow = CL.clamp(y0 + 58 - top, 22, ch - 22);
      }
      card.dataset.side = side; // which way its arrow points, and where it rises in from (CSS)
      Object.assign(card.style, { left: `${Math.round(left)}px`, top: `${Math.round(top)}px` });
      card.style.setProperty('--arrow', `${Math.round(arrow)}px`);
    };

    const show = (n) => {
      at = n;
      const s = steps[at], last = at === steps.length - 1, first = !card;
      // the card before fades away where it is; the next one comes in beside its own control
      if (card) { const old = card; old.classList.add('is-leaving'); old.inert = true; setTimeout(() => old.remove(), 180); }
      const nextBtn = CL.h('button.btn.btn-primary', { type: 'button', text: t(last ? 'ui.tourDone' : 'ui.tourNext'), onclick: () => (last ? close() : show(at + 1)) });
      card = CL.h('div.tip-card' + (first ? '' : '.is-next'), { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': `tipTitle${at}`, 'aria-describedby': `tipBody${at}` },
        CL.h(`h4#tipTitle${at}`, { text: t(s.title) }),
        CL.h(`p#tipBody${at}`, { text: t(s.body) }),
        CL.h('div.tip-actions', null,
          // where the visitor is in the tour
          CL.h('div.tip-dots', { role: 'img', 'aria-label': `${at + 1} / ${steps.length}` }, steps.map((_, k) => CL.h(k === at ? 'i.is-on' : 'i'))),
          last ? null : CL.h('button.btn.btn-ghost', { type: 'button', text: t('ui.tourSkip'), onclick: () => close() }),
          nextBtn));
      veil.append(card);
      place();
      if (!open) return;
      watch.disconnect();
      s.els.forEach((el) => watch.observe(el));
      if (first) { hole.getBoundingClientRect(); hole.classList.add('is-gliding'); } // from the second hint on, the light glides over
      shownAt = performance.now();
      nextBtn.focus({ preventScroll: true });
    };

    const onLeave = () => close();
    const onResize = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (open) place(); }); };
    // the control itself changes size under the light (its label's web font arrives): follow it
    const watch = new ResizeObserver(onResize);
    const onKey = (e) => {
      e.stopPropagation(); // the Studio's own keys (undo, nudging, delete) stay out of it meanwhile
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      if (e.key !== 'Tab') return;
      // Tab stays in the card: the page under the veil is not in use
      const btns = [...card.querySelectorAll('button')], i = btns.indexOf(document.activeElement);
      const from = i < 0 ? (e.shiftKey ? 0 : -1) : i;
      e.preventDefault();
      btns[(from + (e.shiftKey ? -1 : 1) + btns.length) % btns.length].focus({ preventScroll: true });
    };
    veil.addEventListener('click', (e) => {
      if (e.target.closest('.tip-card')) return;
      // a click anywhere else, the lit control too, goes on to the next hint; not within a
      // blink of the last one (the second click of a double click)
      if (performance.now() - shownAt > 350) { if (at < steps.length - 1) show(at + 1); else close(); return; }
      const b = card.querySelector('.btn-primary');
      if (b) b.focus({ preventScroll: true });
    });
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onResize);
    window.addEventListener('hashchange', onLeave);
    onOpen(close);
    show(0);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(onResize); // the bars settle once the fonts are in
  }

  CL.studio.tour = tour;
})(window.CL);
