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
  const PIECES = [
    () => CL.h('div.blend-bar', { style: { width: '28px', height: '200px', background: blend } }),
    ...['', '.is-loading'].map((busy) => () => CL.h('div.ex-preview' + busy, { 'data-format': 'png', style: { width: '480px', height: '560px' } }, picture())),
    () => CL.h('div.pp', { style: { width: '300px' } }, CL.h('div.pp-area'), CL.h('input.pp-hue', { type: 'range' })),
    () => CL.h('div.studio-upload-dropzone', { style: { width: '300px', height: '120px' } }),
    () => CL.h('div', { html: gizmo }),
    // the signs of turn and width are in none of the site's faces: the browser looks through the device's for them
    () => CL.h('b', { text: '∠↔', style: { fontSize: '13px' } }),
  ];

  const left = PIECES.slice(); // once in the life of the page
  CL.studio.firstPaint = async (rest, here, also = []) => {
    if (!left.length || document.documentElement.classList.contains('is-lite')) return; // all met, or drawn by the processor: nothing to learn
    const frame = () => new Promise((r) => requestAnimationFrame(r));
    const lay = (piece) => () => {
      const sheet = CL.h('div', { inert: true, 'aria-hidden': 'true', style: { position: 'fixed', top: '80px', left: '40px', zIndex: 99, opacity: FAINT, pointerEvents: 'none', willChange: 'opacity' } }, piece());
      document.body.append(sheet);
      return () => sheet.remove();
    };
    const show = async (piece) => {
      const away = piece();
      await frame();
      await new Promise((r) => setTimeout(r, 120)); // the picture is made a frame or two after it is asked for
      if (away) away();
    };
    for (const piece of also) {
      await rest();
      if (!here()) return;
      await show(piece);
    }
    while (left.length) {
      await rest();
      if (!here()) return;
      await show(lay(left.shift()));
    }
  };
  CL.studio.firstPaint.FAINT = FAINT;
})(window.CL);
