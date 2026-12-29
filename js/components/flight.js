/* ==========================================================
   COSLAB — A lipstick carried between its Archive card and the Studio
   Customize: the lipstick leaves its card and stands on the Studio's stage; the way back: it goes home to that
   card. There is one lipstick all the way. It leaves as what is there (the card's photo cut out along the outline the
   container has in it, or the Studio's drawing) and turns into the other on its way, so where it stands still nothing is
   seen to change. The photo is taken a little from the side: a square container shows one more face and is wider in it.
   The drawing is made as wide, and its lettering lies exactly where the photo's is, while the one gives way to the other
   (two outlines or two words, half seen, were a ghost); from there both glide to their own shape, as if the lipstick
   turned its face to the visitor. Home again it may look different from its card's (edited, or seen in 3D): then the
   two are never blended, the one takes the other's place along a line that runs up the lipstick.
   Under it the card opens out into the Studio's empty room (its stage, bar and panel, flat), and the room closes into
   that card again: one sheet that hides what is under it, so no page is ever seen half through another. Once it
   covers the window the next page is built behind it. Of the Studio only what stands in the room fades in and out.
   A box on the stage or in the card: the same without a lipstick.

   CL.flight.ready(design, card)                      a card has been opened
   CL.flight.take({ design, card, img, shift })       the press on Customize (js/pages/gallery.js)
   CL.flight.stage = { svg(), lift(), design(), look() }   the Studio: its drawing, if that is what stands on the stage; or its lipstick in 3D,
                                                      taken off the stage as a picture { pic, rect: where the drawing would be, box: what it fills of that }; its design, and that to compare
   CL.flight.leaving(page), CL.flight.arrive()        the router, as a page goes and once the next is drawn (js/app.js).
                                                      leaving() returns a promise when a room comes up over the page: it is hidden by then
   CL.flight.landed()                                 a promise while the way into the Studio lasts: it is there; else null
   ========================================================== */
(function (CL) {
  const MS = 640, WAIT = 60, EASE = 'cubic-bezier(0.5, 0, 0.1, 1)'; // slow away, fast in the middle, a soft landing
  // WAIT: it stands still for a moment first, while the one under it goes: never two of them side by side
  const ROOM = { in: 200, out: 240, open: 420, shut: 440, full: 0.996 }; // full: not quite, or the browser would not draw the page behind it until it is gone
  // How the Archive's pictures are framed (docs/archive-renders.md), and from where they are taken (aimShot, js/render/booth.js)
  const FILL = 0.585, LIFT = 0.0765, YAW = 0.28, RISE = 0.09, LENS = 2 * Math.tan((13 * Math.PI) / 180);
  const tallest = Math.max(...CL.models.MODELS.map((m) => m.h));
  const app = document.getElementById('app');
  const SCENE = CL.models.SCENE;
  let trip = null; // the flight under way: { el, cut, at, to, lettered } (make), out: into the Studio, aim and moved (fly), done: what to put right after it
  let home = null; // the card the Studio was opened from: { entry (of the history), key, photo { src, rect, frame, shift, model: whose outline is in it, if known }, look (the design as the Studio opened it) }

  // A place is where the drawing's scene lies on the screen: its corner (x, y) and its size (k px to a unit).
  /** The place where the drawing covers the lipstick of an Archive photo shown at r. shift: how far that one stands from the middle (of the photo's width). */
  function inPhoto(r, model, shift) {
    const L = CL.models.layout(model), foot = L.baseShell.y + L.baseShell.h;
    const k = (r.height * FILL * (CL.models.getModel(model).h / tallest)) / (foot - L.capShell.y);
    return { x: r.left + r.width * (0.5 + shift) - SCENE.cx * k, y: r.top + r.height * (0.5 + FILL / 2 - LIFT) - foot * k, k };
  }
  /** The place of a drawing whose svg is shown at r. */
  function inFrame(r) {
    const k = Math.min(r.width / SCENE.w, r.height / SCENE.h);
    return { x: r.left + (r.width - SCENE.w * k) / 2, y: r.top + (r.height - SCENE.h * k) / 2, k };
  }
  /** What the photo does to lettering laid flat on the front of the body, as a transform of the flat drawing (b: its place in
   *  that box): it stands nearer to the camera than the axis, turned aside, and is seen from a little above. On a round body
   *  it bends away at both ends: 0.9 keeps the middle and the ends of a name equally near to their places (measured on the photos). */
  function asInPhoto(L, b, ox, oy) {
    const side = Math.sin(YAW) * (L.model.shape === 'round' ? 0.9 : 1);
    const T = tallest * L.scale, far = T / (FILL * LENS), eye = T * (0.5 - LIFT / FILL) + Math.sin(RISE) * far;
    const deep = L.baseShell.w / 2, near = far / (Math.cos(RISE) * far - deep * Math.cos(YAW)), wide = near * Math.cos(YAW);
    const level = oy + b.k * (L.baseShell.y + L.baseShell.h - eye), mid = ox + b.k * SCENE.cx;
    return `matrix(${wide}, 0, 0, ${near}, ${mid * (1 - wide) + b.k * deep * side * near}, ${level * (1 - near)})`;
  }
  /** The Studio's empty room over the page, as flat as a sheet: { el, paper: the card's own tone over it, rect: where the Studio will show
   *  its drawing, onto(r): the transform that makes it the picture of a card at r }. */
  function emptyRoom() {
    const holder = CL.h('div#canvasSvgHolder');
    const page = CL.h('div.editor-layout', null,
      CL.h('div.editor-topbar', null, // (on a phone two rows, as high as what is in them)
        CL.h('div.editor-topbar-left', null, CL.h('a.studio-back-link', { text: 'A' })),
        CL.h('div.editor-topbar-center', null, CL.h('div.studio-steppers', null, CL.h('nav.studio-stepper', null, CL.h('button.studio-step-pill', null, CL.h('span', { text: 'A' }))))),
        CL.h('div.editor-topbar-right', null, CL.h('button.btn.btn-sm.btn-second', { text: 'A' }))),
      CL.h('div.studio-workspace', null, CL.h('div.editor-canvas-container', null, CL.h('div.canvas-viewport', null, holder)), CL.h('aside.studio-panel')));
    const probe = CL.h('div.flight-probe', { inert: true, 'aria-hidden': 'true' }, page);
    document.body.append(probe);
    const rect = holder.getBoundingClientRect(), W = window.innerWidth, H = window.innerHeight, h = H + 90, px = (n) => n + 'px'; // 90: a phone's address bar may go meanwhile
    const el = CL.h('div.flight-room', { inert: true, 'aria-hidden': 'true', style: { left: 0, top: 0, width: px(W), height: px(h), opacity: 0 } });
    ['.editor-canvas-container', '.editor-topbar', '.studio-panel'].forEach((name) => { // what ends at the window's edge goes on to the sheet's
      const part = page.querySelector(name), q = part.getBoundingClientRect();
      el.append(CL.h('div' + (name === '.studio-panel' ? '.flight-panel' : ''), { style: {
        left: px(q.left), top: px(q.top), right: px(W - q.right), bottom: px(q.bottom > H - 1 ? 0 : h - q.bottom), background: getComputedStyle(part).backgroundColor } }));
    });
    probe.remove();
    const paper = CL.h('div.flight-paper');
    el.append(paper);
    document.body.append(el);
    return { el, paper, rect, onto: (r) => `translate(${r.left}px, ${r.top}px) scale(${r.width / W}, ${r.height / h})` };
  }
  /** The room opens out of the card's picture at r, or closes into it (home). */
  function swing(t, r, home) {
    const { el, paper, onto } = t.room, ways = [{ transform: onto(r) }, { transform: 'none' }], tones = [{ opacity: 1 }, { opacity: 1, offset: 0.16 }, { opacity: 0, offset: 0.52 }, { opacity: 0 }];
    const run = { duration: home ? ROOM.shut : ROOM.open, delay: home ? 0 : WAIT, fill: 'both' };
    paper.animate(home ? [{ opacity: 0 }, { opacity: 0, offset: 0.25 }, { opacity: 1, offset: 0.7 }, { opacity: 1 }] : tones, run);
    return el.animate(home ? ways.reverse() : ways, Object.assign({ easing: EASE }, run));
  }
  /** What lies over the card's picture (its glass), laid over the flight as it is: it slides down and away, and the lipstick behind it is
   *  seen whole. bare: there is no lipstick to go on, so the picture lies under the glass and fades. */
  function lid(card, bare) {
    const glass = card.querySelector('.sc-glass'), r = glass.parentNode.getBoundingClientRect(), shut = 'inset(100% 0px 0px)';
    const copy = glass.cloneNode(true), tube = bare && card.querySelector('.sc-tube').cloneNode(true);
    const el = CL.h('div.sc-card.is-open.flight-lid', { inert: true, 'aria-hidden': 'true', style: { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' } }, tube || null, copy);
    el.querySelectorAll('img').forEach((img) => { img.decoding = 'sync'; img.loading = 'eager'; });
    const open = getComputedStyle(glass).clipPath;
    document.body.append(el);
    const runs = [copy.animate([{ clipPath: open }, { clipPath: shut }], { duration: 230, easing: 'cubic-bezier(0.4, 0, 0.3, 1)', fill: 'both' })];
    if (tube) runs.push(tube.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, delay: WAIT, easing: 'ease', fill: 'both' }));
    Promise.all(runs.map((a) => a.finished)).catch(() => {}).then(() => el.remove());
    glass.style.visibility = 'hidden'; // the card's own
    return () => { glass.style.visibility = ''; };
  }

  /** The box a container fills in its photo, in shares of that: { x, y, w, h }. */
  const seenBox = (m) => {
    const n = m.seen.match(/-?\d+/g).map(Number), at = [0, 0], ends = [[Infinity, -Infinity], [Infinity, -Infinity]];
    n.forEach((v, i) => { const a = i % 2; at[a] += v; ends[a] = [Math.min(ends[a][0], at[a]), Math.max(ends[a][1], at[a])]; });
    const [[x, x1], [y, y1]] = ends;
    return { x: x / 1920, y: y / 2400, w: (x1 - x) / 1920, h: (y1 - y) / 2400 };
  };
  /** The lipstick in flight, laid out where it stands in the Studio (base: its svg there) and moved from that by a transform:
   *  once there it is moved by nothing, and drawn on the very same pixels (placed by a transform, its letters gave a jerk at the end).
   *  lifted: in place of the drawing, the picture of it as the 3D view shows it, { pic, box: what it fills of base }. */
  function make(design, base, photo, lifted) {
    const b = inFrame(base), ox = b.x - base.left, oy = b.y - base.top, L = CL.models.layout(design.model), id = CL.uid('fl');
    const flat = CL.h('div.flight-flat'), art = CL.h('div.flight-art'), size = { left: base.left + 'px', top: base.top + 'px', width: base.width + 'px', height: base.height + 'px' };
    const draw = (d) => CL.render.renderSVG(d, { width: base.width, height: base.height });
    if (!lifted) flat.innerHTML = draw(Object.assign({}, design, { layers: [] }));
    // its letters come with their own face only
    const words = lifted ? [] : (design.layers || []).filter((l) => l.type === 'text' && l.visible !== false && l.text);
    const lettered = Promise.race([Promise.all(words.map((l) => CL.fonts.ready(l.text))), new Promise((r) => setTimeout(r, 1500))]).catch(() => {}).then(() => {
      if (lifted) return;
      art.innerHTML = draw(design);
      [...art.firstChild.children].forEach((n) => { if (n.tagName !== 'defs' && !/-safe-/.test(n.getAttribute('clip-path'))) n.remove(); }); // the artwork alone
    });
    // the photo, and in it the outline of its container
    const s = b.k / photo.at.k, r = photo.rect, px = ox + (r.left - photo.at.x) * s, py = oy + (r.top - photo.at.y) * s, pw = r.width * s, ph = r.height * s;
    const cut = CL.h('div.flight-photo', { style: { clipPath: `url(#${id})` } }, CL.h('img', { src: photo.src, alt: '', decoding: 'sync', style: {
      left: px + 'px', top: py + 'px', width: pw + 'px', height: ph + 'px' } }));
    const el = CL.h('div.flight', { inert: true, 'aria-hidden': 'true', style: size, html:
      `<svg width="0" height="0">${['', 'M-4000 -4000H6000V7000H-4000z'].map((all, i) => `<clipPath id="${id}${i ? '-rest' : ''}"><path clip-rule="evenodd" transform="translate(${px + photo.shift * pw} ${py}) scale(${pw / 1920} ${ph / 2400})" d="${all}${CL.models.getModel(photo.model).seen}"/></clipPath>`).join('')}</svg>` });
    // the drawing in the photo's shape, in two: what lies in that outline, and the little that sticks out of it (its corners)
    const rest = CL.h('div.flight-flat', { style: { clipPath: `url(#${id}-rest)` } }), shaped = CL.h('div.flight-flat', null, CL.h('div.flight-flat', { style: { clipPath: `url(#${id})` } }), rest);
    const [old, now] = [lifted ? [lifted.pic] : [flat, shaped, art], [cut]].map((what) => CL.h('div.flight-part', null, CL.h('div', null, ...what)));
    el.append(old, now);
    document.body.append(el);
    // as wide and as high as the photo shows its container (that may be another one: the shape was changed)
    const own = CL.models.getModel(photo.model), at = seenBox(own), side = Math.min(L.capShell.x, L.baseShell.x), top = L.capShell.y;
    const there = { x: px + (photo.shift + at.x) * pw, y: py + at.y * ph, w: at.w * pw, h: at.h * ph };
    const here = lifted ? lifted.box : { x: ox + b.k * side, y: oy + b.k * top, w: b.k * 2 * (SCENE.cx - side), h: b.k * (L.baseShell.y + L.baseShell.h - top) };
    const wide = there.w / here.w, high = there.h / here.h, swollen = `matrix(${wide}, 0, 0, ${high}, ${there.x - wide * here.x}, ${there.y - high * here.y})`;
    if (!lifted) for (const part of shaped.children) { const again = flat.cloneNode(true); again.style.transform = swollen; part.append(again); }
    const shapes = lifted ? [[lifted.pic, swollen]] : [[flat, swollen], [art, own === L.model ? asInPhoto(L, b, ox, oy) : swollen]];
    const to = (p) => { const z = p.k / b.k; return `translate(${p.x - ox * z - base.left}px, ${p.y - oy * z - base.top}px) scale(${z})`; };
    return { el, old, now, cut, flat, shaped, rest, shapes, at: b, to, lettered, spot: (rect, shift) => inPhoto(rect, design.model, shift),
      ends: [Math.max(here.y + here.h, there.y + there.h) + 2, Math.min(here.y, there.y) - 2], high: base.height }; // ends: just past its foot and its top, in both pictures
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
  /** The photo gives way to the drawing on the way in, and the other way round on the way home. One at a time: while both are seen they have
   *  one outline and one lettering (what the drawing has outside that outline comes and goes in the same time), and only the drawing changes
   *  its shape, alone. */
  function turn(t, home, other) {
    const run = { duration: MS, delay: WAIT, fill: 'both' }, glide = 'cubic-bezier(0.35, 0, 0.15, 1)';
    // from one opacity to the other between two moments, or at once
    const pass = (el, a, b, from, to) => el.animate([{ opacity: a }, { opacity: a, offset: from }, { opacity: b, offset: to }, { opacity: b }], run);
    const cutOver = (el, a, b, when) => pass(el, a, b, when - 0.001, when);
    if (!home) {
      cutOver(t.old, 0, 1, 0.14);
      pass(t.cut, 1, 0, 0.14, 0.36);
      pass(t.rest, 0, 1, 0.14, 0.36);
      cutOver(t.shaped, 1, 0, 0.36);
      cutOver(t.flat, 0, 1, 0.36);
      // in their own place they are drawn anew, as sharp as the Studio's
      t.shapes.forEach(([el, there]) => { const a = el.animate([{ transform: there }, { transform: there, offset: 0.36, easing: glide }, { transform: 'none' }], run); a.finished.then(() => a.cancel(), () => {}); });
      return;
    }
    t.shapes.forEach(([el, there]) => el.animate([{ transform: 'none', easing: glide }, { transform: there, offset: other ? 0.4 : 0.54 }, { transform: there }], run));
    if (!other) {
      cutOver(t.flat, 1, 0, 0.54);
      cutOver(t.shaped, 0, 1, 0.54);
      pass(t.rest, 1, 0, 0.54, 0.76);
      pass(t.cut, 0, 1, 0.54, 0.76);
      cutOver(t.old, 1, 0, 0.761);
      return;
    }
    t.shaped.remove();
    // it does not look as in the photo: that comes up from the foot behind a line, and what was there ends at that line
    const line = (el, y) => el.animate([{}, { offset: 0.4, easing: 'cubic-bezier(0.45, 0, 0.55, 1)' }, { offset: 0.78 }, {}].map((step, i) => Object.assign({ transform: `translateY(${y(t.ends[i < 2 ? 0 : 1])}px)` }, step)), run);
    line(t.now, (y) => y); line(t.now.firstChild, (y) => -y);
    line(t.old, (y) => y + 1 - t.high); line(t.old.firstChild, (y) => t.high - 1 - y);
  }
  function begin(t) {
    trip = t;
    app.classList.add('is-carried');
    t.late = setTimeout(() => clear(160), 9000);
    t.over = new Promise((r) => { t.end = r; });
    return t;
  }
  /** The empty room comes up over the page. Once it is there (the promise) the next page can be built behind it. */
  function cover(t) {
    t.room = emptyRoom();
    app.classList.add('is-behind');
    t.covered = t.room.el.animate([{ opacity: 0 }, { opacity: ROOM.full }], { duration: ROOM.in, delay: 30, easing: 'cubic-bezier(0.33, 0, 0.67, 1)', fill: 'both' }).finished.catch(() => {});
    return t.covered;
  }
  const fade = (el, ms) => el.animate([{ opacity: getComputedStyle(el).opacity }, { opacity: 0 }], { duration: ms, easing: 'cubic-bezier(0.33, 0, 0.67, 1)', fill: 'forwards' }).finished.catch(() => {}).then(() => el.remove());
  function clear(ms) {
    const t = trip;
    if (!t) return;
    trip = null;
    clearTimeout(t.late);
    app.classList.remove('is-carried', 'is-behind');
    if (t.done) t.done();
    if (!t.bare) fade(t.room.el, ms || 160);
    if (t.el) { if (ms) fade(t.el, ms); else t.el.remove(); }
    t.end();
  }
  /** Once the page it lands on is on show and stands still. */
  const settled = () => CL.shown.then(() => new Promise((r) => requestAnimationFrame(r))).then(() => Promise.all(app.getAnimations().map((a) => a.finished))).catch(() => {});
  const HANDS = ['pointerdown', 'keydown', 'wheel', 'touchmove'];

  /** The kinds of drawing the Studio opens with that no other page has: the tile of no colour, the colour wheel, small lipsticks in
   *  a blend and in a colour fading into clear. */
  const studioKinds = () => CL.h('div.studio-panel', { style: { position: 'absolute', top: '100px', right: 0 } },
    CL.h('div.board', { style: { width: '80px' } }, CL.h('i.tone.is-none')), CL.h('div.pp', null, CL.h('summary', null, CL.h('i'))),
    ['sunset-soda', 'glass-lychee'].map((id) => CL.h('div', { html: CL.render.renderTight(CL.templates.createDesign(id), { width: 34 }) })));
  let met = false;
  /** A card has been opened, Customize is a press away: its letters' faces are asked for. And once a visit what
   *  is about to be drawn is met, unseen, at rest: a browser stands still the first time it draws a kind of thing.
   *  wait: ms until the page is at rest (0: it is). */
  function ready(design, card, wait = 700) {
    (design.layers || []).forEach((l) => { if (l.type === 'text' && l.text) CL.fonts.ready(l.text).catch(() => {}); });
    if (met) return;
    setTimeout(() => {
      const { src, rect, frame, shift } = card._stand();
      if (met || trip || !card.isConnected || (card.querySelector('.sc-glass') && !card.matches('.is-open')) || app.matches('.is-leaving')) return;
      met = true;
      const at = inPhoto(rect, design.model, shift), room = emptyRoom(), t = make(design, room.rect, { src, rect, at, shift, model: design.model });
      t.el.style.opacity = room.el.style.opacity = 0.004;
      room.el.append(studioKinds());
      room.el.animate([{ transform: room.onto(frame) }, { transform: 'none' }], { duration: 1000 });
      t.cut.style.opacity = 0.5;
      t.el.animate([{ transform: t.to(at) }, { transform: t.to(t.at) }], { duration: 1000 });
      t.shapes.forEach(([el, there]) => el.animate([{ transform: there }, { transform: 'none' }], { duration: 1000 }));
      setTimeout(() => { t.el.remove(); room.el.remove(); }, 200);
    }, wait);
  }

  /** A card as it stands when closed: which picture, the square it is seen in (frame), where all of it would lie (rect: it goes on
   *  above and below that, css/pages.css .sc-tube), and how far the lipstick is from its middle. */
  function stand(card, src, shift = 0) {
    const media = card.querySelector('.sc-media'), frame = media.getBoundingClientRect(), lies = getComputedStyle(media.querySelector('.sc-tube'));
    return { src, frame, rect: new DOMRect(frame.left, frame.top + parseFloat(lies.top), frame.width, parseFloat(lies.height)), shift };
  }

  function take({ design, card, img, shift = 0 }) {
    clear();
    home = null;
    const from = card.querySelector('.sc-media').getBoundingClientRect();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden || !from.width) return;
    const room = emptyRoom(), rect = img && img.naturalWidth && room.rect.width && img.getBoundingClientRect();
    const photo = rect && { src: img.currentSrc || img.src, rect, at: inPhoto(rect, design.model, shift), shift, model: design.model };
    const t = begin(photo ? make(design, room.rect, photo) : {});
    t.out = true;
    t.room = room;
    if (card.querySelector('.sc-glass')) t.done = lid(card, !photo); // (Home's have none)
    app.classList.add('is-behind');
    const over = WAIT + ROOM.open * 0.8; // it covers the window a little before it stands still
    // it is there before anything moves: only the shadow at the lipstick's foot is seen to go
    room.el.animate([{ opacity: 0 }, { opacity: 1, offset: (WAIT + 20) / over }, { opacity: 1, offset: 0.98 }, { opacity: ROOM.full }], { duration: over, fill: 'both' });
    t.covered = swing(t, from).ready.then(() => new Promise((r) => setTimeout(r, over))).catch(() => {});
    if (photo) { turn(t); fly(t, t.at, photo.at); }
    // where it comes home to: the card as it is when closed, with the picture it shows first
    const shut = card._stand();
    home = { entry: history.state && history.state.id, key: card.dataset.key, photo: Object.assign(shut, { model: photo && design.model }) };
  }

  function leaving(page) {
    if (trip && trip.out && page === 'editor') return trip.covered; // on its way there
    clear();
    const { stage } = CL.flight, out = page === 'editor' && !!app.querySelector('.gallery-page');
    const back = !out && home && home.entry && history.state && history.state.id === home.entry;
    if (!(out || (stage && (page === 'gallery' || (page === 'home' && back)))) || matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
    const known = back && home.photo.model, svg = known && stage.svg(), lifted = known && !svg && stage.lift();
    if (!svg && !lifted) return cover(begin({ out, back }));
    const design = stage.design(), at = inPhoto(home.photo.rect, design.model, home.photo.shift);
    const t = begin(make(design, svg ? svg.getBoundingClientRect() : lifted.rect, Object.assign({ at }, home.photo), lifted));
    t.back = back;
    if (svg) svg.closest('.canvas-viewport').classList.add('is-awaited');
    turn(t, true, lifted || home.look !== stage.look());
    fly(t, at, t.at);
    return cover(t);
  }

  function arrive() {
    const t = trip;
    if (!t) return;
    const mine = () => trip === t, { stage } = CL.flight, wait = !!t.out && !stage;
    t.room.el.classList.toggle('is-waiting', wait);
    if (wait) return; // the Studio's scripts are still on their way: this is called again with them
    if (!t.out) { // the page as it was left: what is in sight stands there at once, neither the cards nor their list rise
      [...app.querySelectorAll('.sc-rise')].filter((c) => { const r = c.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < window.innerHeight + 40; })
        .forEach((c) => c.classList.remove('sc-rise'));
      app.querySelectorAll('.gallery-page > div, .lp-hero > *').forEach((el) => el.getAnimations().forEach((a) => a.finish()));
    }
    // where the lipstick lands, if there is one, or the card the room closes into
    const svg = t.out && t.el && stage.svg();
    const card = t.back && document.querySelector(`.sc-card[data-key="${CSS.escape(home.key)}"]`), at = card && card._stand();
    if (!svg && !(at && at.frame.bottom > 0 && at.frame.top < window.innerHeight)) { CL.shown.then(() => { if (mine()) clear(ROOM.out); }); return; }
    // the page is drawn behind the room: that gives way to it
    const bare = CL.shown.then(() => {
      if (!mine()) return null;
      if (card) return swing(t, card._stand().frame, true).finished;
      t.bare = true;
      return fade(t.room.el, ROOM.out);
    });
    if (svg) {
      home.look = stage.look();
      const view = svg.closest('.canvas-viewport');
      view.classList.add('is-awaited');
      t.done = () => view.classList.remove('is-awaited');
      fly(t, inFrame(svg.getBoundingClientRect()));
      Promise.all([t.moved, t.lettered, bare, settled()]).then(() => { if (mine()) clear(); });
    } else {
      card.classList.add('is-away'); // a pointer over it does not move its picture until the lipstick is gone from above it
      t.done = () => setTimeout(() => card.classList.remove('is-away'), 160);
      const land = () => { const s = card._stand(); return t.el && fly(t, t.spot(s.rect, s.shift)); };
      land();
      // the sheet lies on the card and gives way to it, then the lipstick goes: they are the same picture, but for what lies around the
      // outline (its shadow, the edges nearest to the camera), which so comes softly
      Promise.all([t.moved, bare, settled()]).then(() => mine() && land()).then(() => {
        if (!mine()) return;
        t.bare = true;
        fade(t.room.el, 200).then(() => mine() && clear(120));
      });
    }
    // whoever takes hold of the page meanwhile has it at once
    const hand = () => { if (mine()) clear(t.out ? 0 : 120); HANDS.forEach((e) => window.removeEventListener(e, hand, true)); };
    CL.shown.then(() => { if (mine()) HANDS.forEach((e) => window.addEventListener(e, hand, { capture: true, passive: true })); });
  }

  const landed = () => (trip && trip.out ? trip.over : null);

  CL.flight = { ready, stand, take, leaving, arrive, landed, stage: null };
})(window.CL);
