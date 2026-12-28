/* ==========================================================
   COSLAB — A lipstick carried between its Archive card and the Studio
   Customize: the lipstick leaves its card and stands on the Studio's stage; the way back: it goes home to that
   card. There is one lipstick all the way. It leaves as what is there (the card's photo cut out along the
   container's outline, or the Studio's drawing) and turns into the other while it is fastest: both have the same
   outline, so where it stands still nothing is seen to change.
   A box, a view in 3D, a design changed meanwhile: no flight, the pages change as they always do.

   CL.flight.ready(design, card)                      a card has been opened
   CL.flight.take({ design, card, img, shift })       the press on Customize (js/pages/gallery.js)
   CL.flight.stage = { svg(), look() }                the Studio: its drawing, if that is what stands on the stage; its design, to compare
   CL.flight.leaving(page), CL.flight.arrive()        the router, as a page goes and once the next is drawn (js/app.js)
   ========================================================== */
(function (CL) {
  const MS = 640, WAIT = 60, EASE = 'cubic-bezier(0.5, 0, 0.1, 1)'; // slow away, fast in the middle, a soft landing
  // WAIT: it stands still for a moment first, while the one under it goes: never two of them side by side
  const FILL = 0.585, LIFT = 0.0765; // how the Archive's pictures are framed (docs/archive-renders.md)
  const app = document.getElementById('app');
  const SCENE = CL.models.SCENE;
  let trip = null; // the flight under way: { el, cut, at, to, lettered } (make), out: into the Studio, aim and moved (fly), done: what to put right after it
  let home = null; // the card the Studio was opened from: { entry (of the history), key, design, photo, look (the design as the Studio opened it) }

  // A place is where the drawing's scene lies on the screen: its corner (x, y) and its size (k px to a unit).
  /** The place where the drawing covers the lipstick of an Archive photo shown at r. shift: how far that one stands from the middle (of the photo's width). */
  function inPhoto(r, model, shift) {
    const L = CL.models.layout(model), foot = L.baseShell.y + L.baseShell.h;
    const tallest = Math.max(...CL.models.MODELS.map((m) => m.h));
    const k = (r.height * FILL * (CL.models.getModel(model).h / tallest)) / (foot - L.capShell.y);
    return { x: r.left + r.width * (0.5 + shift) - SCENE.cx * k, y: r.top + r.height * (0.5 + FILL / 2 - LIFT) - foot * k, k };
  }
  /** The place of a drawing whose svg is shown at r. */
  function inFrame(r) {
    const k = Math.min(r.width / SCENE.w, r.height / SCENE.h);
    return { x: r.left + (r.width - SCENE.w * k) / 2, y: r.top + (r.height - SCENE.h * k) / 2, k };
  }
  /** Where the Studio will show its drawing: its page, empty, laid out for a moment in its own styles. */
  function stageRect() {
    const holder = CL.h('div#canvasSvgHolder');
    const page = CL.h('div.editor-layout', { style: { position: 'fixed', top: 0, left: 0, width: '100vw', visibility: 'hidden' } },
      CL.h('div.editor-topbar', null, // (on a phone two rows, as high as what is in them)
        CL.h('div.editor-topbar-left', null, CL.h('a.studio-back-link', { text: 'A' })),
        CL.h('div.editor-topbar-center', null, CL.h('div.studio-steppers', null, CL.h('nav.studio-stepper', null, CL.h('button.studio-step-pill', null, CL.h('span', { text: 'A' }))))),
        CL.h('div.editor-topbar-right', null, CL.h('button.btn.btn-sm.btn-second', { text: 'A' }))),
      CL.h('div.studio-workspace', null, CL.h('div.editor-canvas-container', null, CL.h('div.canvas-viewport', null, holder)), CL.h('aside.studio-panel')));
    document.body.append(page);
    const r = holder.getBoundingClientRect();
    page.remove();
    return r;
  }

  /** The lipstick in flight, laid out where it stands in the Studio (base: its svg there) and moved from that by a transform:
   *  once there it is moved by nothing, and drawn on the very same pixels (placed by a transform, its letters gave a jerk at the end). */
  function make(design, base, photo) {
    const b = inFrame(base), ox = b.x - base.left, oy = b.y - base.top, L = CL.models.layout(design.model), id = CL.uid('fl');
    const flat = CL.h('div.flight-flat'), size = { left: base.left + 'px', top: base.top + 'px', width: base.width + 'px', height: base.height + 'px' };
    const draw = (d) => { flat.innerHTML = CL.render.renderSVG(d, { width: base.width, height: base.height }); };
    // its letters come with their own face only
    const words = (design.layers || []).filter((l) => l.type === 'text' && l.visible !== false && l.text);
    if (words.length) draw(Object.assign({}, design, { layers: design.layers.filter((l) => l.type !== 'text') }));
    const lettered = Promise.race([Promise.all(words.map((l) => CL.fonts.ready(l.text))), new Promise((r) => setTimeout(r, 1500))]).catch(() => {}).then(() => draw(design));
    const s = b.k / photo.at.k, r = photo.rect;
    const cut = CL.h('div.flight-photo', { style: { clipPath: `url(#${id})` } }, CL.h('img', { src: photo.src, alt: '', decoding: 'sync', style: {
      left: ox + (r.left - photo.at.x) * s + 'px', top: oy + (r.top - photo.at.y) * s + 'px', width: r.width * s + 'px', height: r.height * s + 'px' } }));
    const el = CL.h('div.flight', { inert: true, 'aria-hidden': 'true', style: size, html:
      `<svg width="0" height="0"><clipPath id="${id}"><path transform="translate(${ox} ${oy}) scale(${b.k})" d="${L.capShell.d} ${L.baseShell.d}"/></clipPath></svg>` });
    el.append(flat, cut);
    document.body.append(el);
    const to = (p) => { const z = p.k / b.k; return `translate(${p.x - ox * z - base.left}px, ${p.y - oy * z - base.top}px) scale(${z})`; };
    return { el, cut, at: b, to, lettered };
  }
  /** Fly to a place. Once more on the way, if it turns out to be another one: what is missing is added to the flight,
   *  which goes on as it was (taken over from where it seemed to be, it jumped back by as long as the page was busy). */
  function fly(t, place, first) {
    const [was, now] = [t.aim, place].map((p) => p && new DOMMatrix(t.to(p)));
    if (was && Math.abs(was.e - now.e) + Math.abs(was.f - now.f) < 0.6 && Math.abs(was.a / now.a - 1) < 0.002) return t.moved;
    t.aim = place;
    const run = first
      ? t.el.animate([{ transform: t.to(first) }, { transform: t.to(place) }], { duration: MS, delay: WAIT, easing: EASE, fill: 'both' })
      : t.el.animate([{ transform: 'matrix(1, 0, 0, 1, 0, 0)' }, { transform: String(was.inverse().multiply(now)) }], { duration: MS / 2, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'both', composite: 'add' });
    if (run.persist) run.persist(); // a browser drops a finished animation once another moves the same thing, also when that one only adds to it
    t.moved = Promise.all([t.moved, run.finished]).catch(() => {});
    return t.moved;
  }
  const turn = (t, frames) => t.cut.animate(frames, { duration: MS, delay: WAIT, fill: 'both' });
  function begin(t) {
    trip = t;
    app.classList.add('is-carried');
    t.late = setTimeout(() => clear(160), 9000);
    return t;
  }
  function clear(ms) {
    const t = trip;
    if (!t) return;
    trip = null;
    clearTimeout(t.late);
    app.classList.remove('is-carried');
    if (t.done) t.done();
    if (ms) t.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, fill: 'forwards' }).finished.then(() => t.el.remove(), () => t.el.remove());
    else t.el.remove();
  }
  /** Once the page it lands on is on show and stands still. */
  const settled = () => CL.shown.then(() => new Promise((r) => requestAnimationFrame(r))).then(() => Promise.all(app.getAnimations().map((a) => a.finished))).catch(() => {});
  const HANDS = ['pointerdown', 'keydown', 'wheel', 'touchmove'];

  let met = false;
  /** A card has been opened, Customize is a press away: its letters' faces are asked for. And once a visit the
   *  flight's kind of drawing is met, unseen, at rest: a browser stands still the first time it draws one. */
  function ready(design, card) {
    (design.layers || []).forEach((l) => { if (l.type === 'text' && l.text) CL.fonts.ready(l.text).catch(() => {}); });
    if (met) return;
    setTimeout(() => {
      const { src, rect, shift } = card._stand();
      if (met || trip || !card.isConnected || !card.matches('.is-open')) return;
      met = true;
      const at = inPhoto(rect, design.model, shift), t = make(design, stageRect(), { src, rect, at });
      t.el.style.opacity = 0.004;
      t.cut.style.opacity = 0.5;
      t.el.animate([{ transform: t.to(at) }, { transform: t.to(t.at) }], { duration: 1000 });
      setTimeout(() => t.el.remove(), 200);
    }, 700);
  }

  function take({ design, card, img, shift = 0 }) {
    clear();
    home = null;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden || !img || !img.naturalWidth) return;
    const rect = img.getBoundingClientRect(), base = stageRect();
    if (!rect.width || !base.width) return;
    const photo = { src: img.currentSrc || img.src, rect, at: inPhoto(rect, design.model, shift) };
    const t = begin(make(design, base, photo));
    t.out = true;
    t.el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 70 }); // the part the card's glass covered
    turn(t, [{ opacity: 1 }, { opacity: 1, offset: 0.3 }, { opacity: 0, offset: 0.43 }, { opacity: 0 }]);
    fly(t, t.at, photo.at);
    card.classList.add('is-away');
    // where it comes home to: the card as it is when closed, with the picture it shows first
    const shut = card._stand();
    home = { entry: history.state && history.state.id, key: card.dataset.key, design, photo: { src: shut.src, rect: shut.rect, at: inPhoto(shut.rect, design.model, shut.shift) } };
  }

  function leaving(page) {
    if (trip && trip.out && page === 'editor') return; // on its way there
    clear();
    const { stage } = CL.flight, back = page === 'gallery' && stage && home && home.entry && history.state && history.state.id === home.entry;
    const svg = back && home.look === stage.look() && stage.svg(); // the design is still what that card shows
    if (!svg || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const base = svg.getBoundingClientRect(), t = begin(make(home.design, base, home.photo));
    svg.closest('.canvas-viewport').classList.add('is-awaited');
    turn(t, [{ opacity: 0 }, { opacity: 0, offset: 0.3 }, { opacity: 1, offset: 0.43 }, { opacity: 1 }]);
    fly(t, home.photo.at, t.at);
  }

  function arrive() {
    const t = trip;
    if (!t) return;
    const mine = () => trip === t;
    if (t.out) {
      const { stage } = CL.flight, svg = stage && stage.svg();
      if (!stage) return; // its scripts are still on their way: this is called again with them
      if (!svg) { clear(160); return; }
      home.look = stage.look();
      const view = svg.closest('.canvas-viewport');
      view.classList.add('is-awaited');
      t.done = () => view.classList.remove('is-awaited');
      fly(t, inFrame(svg.getBoundingClientRect()));
      Promise.all([t.moved, t.lettered, settled()]).then(() => { if (mine()) clear(); });
    } else {
      const card = document.querySelector(`.sc-card[data-key="${CSS.escape(home.key)}"]`), at = card && card._stand();
      if (!at || at.rect.bottom < 0 || at.rect.top > window.innerHeight) { clear(160); return; }
      // it stands where it will stay at once: neither its own rise nor its list's
      card.classList.remove('sc-rise');
      card.closest('.gallery-page').querySelectorAll(':scope > div').forEach((el) => el.getAnimations().forEach((a) => a.finish()));
      card.classList.add('is-away');
      t.done = () => card.classList.remove('is-away');
      const spot = () => { const s = card._stand(); return inPhoto(s.rect, home.design.model, s.shift); };
      fly(t, spot());
      // the photo comes back under it, then it goes: they are the same picture
      Promise.all([t.moved, settled()]).then(() => mine() && fly(t, spot())).then(() => { if (mine()) { t.done(); setTimeout(() => mine() && clear(120), 170); } });
    }
    // whoever takes hold of the page meanwhile has it at once
    const hand = () => { if (mine()) clear(t.out ? 0 : 120); HANDS.forEach((e) => window.removeEventListener(e, hand, true)); };
    CL.shown.then(() => { if (mine()) HANDS.forEach((e) => window.addEventListener(e, hand, { capture: true, passive: true })); });
  }

  CL.flight = { ready, take, leaving, arrive, stage: null };
})(window.CL);
