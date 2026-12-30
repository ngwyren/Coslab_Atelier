/* ==========================================================
   COSLAB Studio — its panels' and windows' kinds of drawing, met once ahead
   A new browser stands still for each kind of drawing the first time it meets it (the graphics card's program is
   made): a quarter of a second for the colour bar of a gradient or for the export window, right at the press that
   opened them. So one of each is laid on the page, all but clear, while nobody touches it and nothing on it moves.
   They are the Studio's own pieces, by their classes in css/: another drawing, however alike, does not serve
   (where even a copy does not, js/pages/editor.js shows the thing itself: faint3D, faintNumber, faintFonts).
   Later visits find the programs kept by the browser, and this costs them nothing.

   CL.studio.firstPaint(rest, here, also) → a promise
     rest()   resolves once nothing moves and nothing has been touched for a moment
     here()   false once the Studio has been left
     also     more to show: functions that show a thing and return how to put it away again
   CL.studio.firstPaint.way(rest, here) → a promise: the Studio as it opens, for the pages that lead to it (js/app.js)
   ========================================================== */
(function (CL) {
  CL.studio = CL.studio || {};
  const FAINT = 0.004; // drawn, and not seen

  /** A gradient of more colours than the browser draws in its plain way (a blend's bar has 21). */
  const blend = `linear-gradient(to top, ${Array.from({ length: 21 }, (_, i) => `rgb(${80 + i * 8} ${50 + i * 9} ${40 + i * 10}) ${i * 5}%`).join()})`;
  /** A drawn canvas shown smaller than it is, as the export window's. */
  const picture = () => {
    const c = CL.h('canvas', { width: '900', height: '1200' }), g = c.getContext('2d');
    g.fillStyle = '#a33';
    g.fillRect(300, 200, 300, 800);
    return c;
  };
  const gizmo = `<svg width="220" height="220" viewBox="0 0 200 200"><g class="cl-transform-gizmo" transform="translate(100 110) rotate(90)">
    <rect class="gizmo-hit" x="-50" y="-20" width="100" height="40" fill="rgba(13,153,255,0.03)"/><rect class="gizmo-box-halo" x="-50" y="-20" width="100" height="40" rx="2" fill="none"/>
    <rect class="gizmo-box-main" x="-50" y="-20" width="100" height="40" rx="2" fill="none"/><line class="gizmo-stem-halo" y1="-20" y2="-44"/><line class="gizmo-stem-main" y1="-20" y2="-44"/>
    <rect class="gizmo-corner" x="-54" y="-24" width="8" height="8" rx="1.5"/><circle class="gizmo-rot-bg" cy="-44" r="9"/>
    <path class="gizmo-rot-icon" transform="translate(0 -44)" d="M -3.2 -1.2 A 3.8 3.8 0 1 1 -1 3.4 M -4.8 -2.8 L -3.3 -1 L -1.6 -2.5" fill="none" stroke="#0d99ff" stroke-width="1.4" stroke-linecap="round"/></g></svg>`;
  // (a flat colour alone is not drawn as a picture is: a letter in it)
  const plain = (style, ...inside) => CL.h('div', { style: Object.assign({ width: '300px', height: '120px' }, style) }, ...inside);
  /** The colour board as its tiles come in one after another (panelIn in js/pages/editor.js): each a layer of its own under the round corners. */
  const board = () => {
    const tiles = Array.from({ length: 18 }, (_, i) => CL.h('i.tone', { style: { '--c': `rgb(${200 - i * 6} 90 100)` } }));
    tiles.forEach((tile, i) => tile.animate && tile.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400 + i * 20 }));
    return CL.h('div.board', { style: { width: '387px' } }, tiles);
  };
  /** A lipstick's plastic: a blend of many colours in a curved outline, a sheen of a few along its edge. */
  const tube = `<svg width="120" height="260"><linearGradient id="fpBlend" x2="0" y2="1">${Array.from({ length: 21 }, (_, i) => `<stop offset="${i / 20}" stop-color="rgb(${80 + i * 8} ${50 + i * 9} ${40 + i * 10})"/>`).join('')}</linearGradient>
    <linearGradient id="fpSheen"><stop stop-color="#fff" stop-opacity="0.2"/><stop offset="0.5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0.2"/></linearGradient>
    <path d="M10 20 Q60 0 110 20 V240 Q60 260 10 240 Z" fill="url(#fpBlend)" stroke="url(#fpSheen)" stroke-width="2"/></svg>`;
  const bar = () => CL.h('div.blend-bar', { style: { width: '28px', height: '200px', background: blend } });
  const drop = () => CL.h('div.studio-upload-dropzone', { style: { width: '300px', height: '120px' } });
  const shadow = () => CL.h('div.box-shadow', { style: { position: 'static', margin: 0, transform: 'translate(20.3px, 0.4px) scale(1.37, 0.51)' } }); // as it lies under a box: not on whole pixels
  const PIECES = [
    bar,
    board,
    () => CL.h('div', { html: tube }), // a visit that begins at the box has not drawn it
    ...['', '.is-loading'].map((busy) => () => CL.h('div.ex-preview' + busy, { 'data-format': 'png', style: { width: '480px', height: '560px' } }, picture())),
    () => CL.h('div.pp', { style: { width: '300px' } }, CL.h('div.pp-area'), CL.h('input.pp-hue', { type: 'range' })),
    drop,
    () => CL.h('div', { html: gizmo }),
    shadow,
    () => plain({ opacity: 0.5 }, CL.h('div.studio-wall', { style: { opacity: 1 } })), // the 3D view's wall half way
    () => plain({ borderRadius: '22px', overflow: 'hidden', opacity: 0.5, willChange: 'opacity' }, plain({ background: '#ccc', willChange: 'transform' }, 'a')), // a window leaving, its picture in it
    () => CL.h('div.modal', { style: { width: '300px', animation: 'none' } }),
    // the signs of turn and width are in none of the site's faces: the browser looks through the device's for them
    () => CL.h('b', { text: '∠↔', style: { fontSize: '13px' } }),
  ];

  /** The export and render windows over the page, as they come up: the page blurred behind them, the window growing. On the page itself:
   *  inside a sheet of its own there is nothing behind it to blur. */
  const overPage = () => {
    const win = CL.h('div.modal.ex-modal.hq-modal', null, CL.h('div.ex-preview.hq-stage'), CL.h('div.ex-side', null, CL.h('h3', { text: 'A' }), CL.h('div.hq-bar', null, CL.h('i.hq-bar-fill'))));
    const back = CL.h('div.modal-backdrop', { inert: true, 'aria-hidden': 'true', style: { opacity: FAINT, animation: 'none', pointerEvents: 'none' } }, win);
    document.body.append(back);
    if (win.animate) win.animate([{ transform: 'translate(300px, -200px) scale(0.2, 0.1)', opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: 'none', opacity: 1 }], { duration: 300 });
    return () => back.remove();
  };

  /* The Studio as it opens, by its own classes, a part at a time. All of it met at once, at the first press on Customize, a new
     browser showed an empty page for most of a second longer. The parts are as large as they will be: how a stretch of the page
     is drawn depends on what lies on it. (No lettering of a design: its fonts would be fetched for nothing.) */
  const sign = () => CL.h('span', { html: '<svg class="ic" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5 10 17 19 7"/><circle cx="12" cy="12" r="8"/></svg>' });
  const pill = () => CL.h('i.slide-pill', { style: { background: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,0.06), 0 3px 10px rgba(0,0,0,0.1)', borderRadius: '999px', width: '90px', height: '34px', transform: 'translate(5px, 5px)' } });
  const drawn = (id, width, height) => CL.h('span', { html: CL.render.renderSVG(Object.assign(CL.templates.createDesign(id), { layers: [] }), { width, height }) });
  const row = { style: { position: 'relative', display: 'flex' } };
  const stage = (...on) => CL.h('div.editor-layout', null, CL.h('div.studio-workspace', null, CL.h('div.editor-canvas-container', null, on)));
  const panel = (...on) => CL.h('div.editor-layout', null, CL.h('div.studio-workspace', null, CL.h('div.editor-canvas-container'), CL.h('aside.studio-panel', null, CL.h('div.studio-step-body', null, on))));
  /** A lipstick as it flies there from its card (js/components/flight.js): a picture cut to a curved outline, letters and a blend in curves on the same sheet. */
  const flown = () => CL.h('div', { style: { width: '240px', height: '300px' }, html: `<svg width="0" height="0"><clipPath id="fpCut"><path clip-rule="evenodd" d="M10 20Q60 0 110 20V240Q60 260 10 240z M30 60h20v20h-20z"/></clipPath></svg>
    <svg width="120" height="260"><linearGradient id="fpSkin"><stop stop-color="#fff" stop-opacity="0.2"/><stop offset="0.5" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0.2"/></linearGradient><path d="M10 20Q60 0 110 20V240Q60 260 10 240z" fill="url(#fpSkin)"/><text x="20" y="90">Aa</text></svg>` },
  CL.h('div', { style: { position: 'absolute', inset: 0, clipPath: 'url(#fpCut)' } }, [document.querySelector('#app img[src]')].filter(Boolean).map((im) => CL.h('img', { src: im.currentSrc || im.src, alt: '', style: { position: 'absolute', left: '0.3px', top: '0.4px', width: '200.6px', height: '250.7px', maxWidth: 'none' } }))));
  const WAY = [
    flown,
    () => stage(CL.h('div.studio-wall', { style: { opacity: 1 } })),
    () => stage(CL.h('div.canvas-viewport', null, drawn('cherry-jelly', 440, 600))),
    () => stage(
      CL.h('div.canvas-top', null,
        CL.h('div.canvas-part-Quickbar', row, pill(), CL.h('button.canvas-part-chip.is-active', null, CL.h('span.part-tab-dot', { style: { background: 'linear-gradient(135deg, transparent 49%, #e0352b 49%, #e0352b 51%, transparent 51%), #fff' } }), 'Aa')),
        CL.h('div.canvas-hud', null, CL.h('button.hud-reset', null, sign(), 'Aa'))),
      CL.h('div.canvas-floating-controls', null, CL.h('button.icon-btn.sm', null, sign()), '100%'),
      CL.h('button.canvas-help', null, sign())),
    () => panel(CL.h('div.combo-grid', null, ['cherry-jelly', 'pastel-prism', 'clear-mono'].map((id) => CL.h('button.surface-card', null, CL.h('span.surface-thumb', null, drawn(id, 60, 84)))))),
    () => panel(CL.h('div.fg-seg', row, pill(), CL.h('button.fg-seg-btn.is-active', { text: 'Aa' })), CL.h('i.cl-swatch', { style: { background: '#a2e4b8' } }), board()),
    () => panel(CL.h('div.pp-wrap', null, CL.h('label.pp-type-row', null, CL.h('i.pp-type-dot')), CL.h('details.pp', { open: true }, CL.h('summary', null, CL.h('i')),
      CL.h('div.pp-body', null, CL.h('div.pp-inner', null, CL.h('div.pp-area', null, CL.h('i.pp-dot')), CL.h('input.pp-hue', { type: 'range' })))))),
    () => CL.h('div.editor-layout', null, CL.h('header.editor-topbar', null, CL.h('a.studio-back-link', null, sign(), 'Aa'),
      CL.h('nav.studio-stepper', row, pill(), ['.is-done', '.is-active', ''].map((at) => CL.h('button.studio-step-pill' + at, null, CL.h('span.step-num', { text: '01' }), 'Aa'))))),
    bar,
    // the menu of languages as it rolls down: the device is looked through for the letters of three of the names
    () => CL.h('div.menu.menu-simple-lang', { style: { position: 'static', '--shut': '0 0 100% 0' } }, window.I18N.LANGS.map((l) => CL.h('button.menu-lang-opt', null, CL.h('span.lang-opt-name', { lang: l.code, text: l.name })))),
  ];

  const SOON = { color: [bar], box: [drop, shadow] }; // what a likely first press on that step needs
  const left = new Set(PIECES); // once in the life of the page
  const allMet = () => !left.size || document.documentElement.classList.contains('is-lite'); // (or drawn by the processor: nothing to learn)
  /** A piece on the page → how to take it away. */
  const lay = (piece, met = piece) => {
    left.delete(met);
    const sheet = CL.h('div', { inert: true, 'aria-hidden': 'true', style: { position: 'fixed', top: '80px', left: '40px', zIndex: 99, opacity: FAINT, pointerEvents: 'none', willChange: 'opacity' } }, piece());
    document.body.append(sheet);
    return () => sheet.remove();
  };
  const show = async (piece) => {
    const away = piece();
    await new Promise((r) => requestAnimationFrame(r));
    await new Promise((r) => setTimeout(r, 120)); // the picture is made a frame or two after it is asked for
    if (away) away();
  };
  CL.studio.firstPaint = async (rest, here, also = []) => {
    if (allMet()) return;
    const meet = async (piece) => { await rest(); return here() && (await show(piece), true); };
    for (const piece of [...also, overPage]) if (!await meet(piece)) return;
    while (left.size) if (!await meet(() => lay([...left][0]))) return;
  };
  CL.studio.firstPaint.way = async (rest, here) => {
    for (const piece of WAY) {
      await rest();
      if (!here()) return;
      await show(() => lay(() => CL.h('div', { style: { position: 'fixed', inset: 0 } }, piece()), piece));
    }
  };
  /** Those of one step at once (and also: as above), for a press that may come before all are met. */
  CL.studio.firstPaint.soon = (step, also = []) => Promise.all([...(allMet() ? [] : (SOON[step] || []).filter((p) => left.has(p)).map((p) => () => lay(p))), ...also].map(show));
  CL.studio.firstPaint.FAINT = FAINT;
})(window.CL);
