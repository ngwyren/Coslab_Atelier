/* ==========================================================
   COSLAB — A lipstick carried between its Archive card and the Studio
   Customize: the lipstick leaves its card and stands on the Studio's stage; the way back: it goes home to that
   card. There is one lipstick all the way. It leaves as what is there (the card's photo cut out along the outline the
   container has in it, or the Studio's drawing) and turns into the other on its way, so where it stands still nothing is
   seen to change. The photo is taken a little from the side: a square container shows one more face and is wider in it.
   The drawing is made as wide, and its lettering lies exactly where the photo's is, while the one gives way to the other
   (two outlines or two words, half seen, were a ghost); from there both glide to their own shape, as if the lipstick
   turned its face to the visitor. Out of the 3D view it turns on its way home to how the photo shows it, and then is the photo.
   Only a design left as it came goes home: an edited one is not the card's any more, and the Studio gives way to the
   Archive as to any page (leaving).
   Under it the card opens out into the Studio's empty room, and the room closes into that card again: one plain sheet in one
   tone, the card's own backdrop turning into the stage's (parts of the Studio drawn on it were seen as frames within
   the frame). It hides what is under it, so no page is ever seen half through another. Once it covers the window the
   next page is built behind it. The Studio's panel and top bar slide in over that room from the window's edges, and out again before
   the lipstick goes home (doors): whole, never half through. Only what floats over the stage fades.
   What travels moves as on a spring: off at once, and slower and slower to its place.
   A box, or the row of shapes: the same without a lipstick. What stands in the card goes and comes back whole behind a line
   (lid, rising), what stands on the stage grows out of its middle, the row slides (doors).

   CL.flight.ready(design, card)                      a card has been opened
   CL.flight.ground(card, wide)                       a card may be pressed soon: its backdrop is made ready (wide: a box stands in the picture)
   CL.flight.take({ design, card, img, shift })       the press on Customize (js/pages/gallery.js)
   CL.flight.stage = { svg(), lift(), design(), look() }   the Studio: its drawing, if that is what stands on the stage; or its lipstick in 3D, taken off
                                                      the stage as a picture that turns to a pose, lift(pose, ms) → { pic, rect: where the drawing would be, turned: a promise }; its design, and that to compare
   CL.flight.leaving(page), CL.flight.arrive()        the router, as a page goes and once the next is drawn (js/app.js).
                                                      leaving() returns a promise when a room comes up over the page: it is hidden by then
   CL.flight.landed()                                 a promise while the way into the Studio lasts: it is there; else null
   ========================================================== */
(function (CL) {
  /** A spring without an overshoot, as motion.dev makes it from the time it seems to take (visual, s), for { duration, easing }.
   *  Sampled into linear(), stretched to end exactly there; a browser without that has the nearest curve. */
  const spring = (visual, ms) => {
    const w = (2 * Math.PI) / (visual * 1.2), at = (s) => 1 - Math.exp(-w * s) * (1 + w * s), n = Math.round(ms / 16), all = at(ms / 1000);
    const curve = `linear(${Array.from({ length: n + 1 }, (_, i) => +(at((i / n) * (ms / 1000)) / all).toFixed(4)).join()})`;
    return { duration: ms, easing: window.CSS && CSS.supports('transition-timing-function', curve) ? curve : 'cubic-bezier(0.22, 0.8, 0.3, 1)' };
  };
  const MS = 720, FLY = spring(0.46, MS), SLIDE = spring(0.38, 560);
  // WAIT: it stands still for a moment first, while the one under it goes: never two of them side by side. LID: the glass over the
  // card's picture is gone as the sheet sets off, or it stayed behind on it. HOME: from the Studio there is nothing to wait for
  // LINE: where more stands in the picture than the lipstick that flies (a box), all that goes behind a line first, and comes back behind one:
  // never half seen
  // SPIN: out of the 3D view it turns this long to how its photo shows it
  const WAIT = 110, LID = 130, HOME = 30, LINE = 170, SPIN = 300;
  // over: the room is larger than the window by this share of it on each side, so it covers it well before it stands still (cover, ms)
  const ROOM = { in: 200, out: 260, over: 0.04, cover: 350, full: 0.999 }; // full: not quite, or the browser would not draw the page behind it until it is gone
  // How the Archive's pictures are framed (docs/archive-renders.md), and from where they are taken (aimShot, js/render/booth.js)
  const SHADE = { x: 0.32, y: 0.1 }; // how far about its foot a lipstick's shadow is seen in them, in shares of the picture
  const FILL = 0.585, LIFT = 0.0765, YAW = 0.28, RISE = 0.09, LENS = 2 * Math.tan((13 * Math.PI) / 180);
  const tallest = Math.max(...CL.models.MODELS.map((m) => m.h));
  const CORNER = 0.24; // how far, in shares of its width, the drawing's edge draws in for its corners to be gone behind the photo's outline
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
  /** The camera of those photos, for the 3D view (Preview3D.lift), where every container is as high as the tallest. */
  function poseIn(design) {
    const pose = CL.shotPose(design, { fill: FILL, lift: LIFT }), size = CL.models.getModel(design.model).h / tallest;
    return { yaw: pose.yaw, y: pose.y / size, far: pose.far / size };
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
  /** The backdrop of a card's picture without what stands on it, for the sheet that opens out of it: a small canvas. A few pixels say it
   *  all: it is soft and even, and in the columns something stands in it goes over from the one side to the other. Asked for ahead (CL.flight.ground):
   *  the picture is read off the page, which on the press itself stood still for it. wide: more than a liptint stands there. */
  const grounds = new Map();
  function backdrop(card, wide) {
    const { src, frame, rect, shift } = card._stand(), n = 32;
    if (grounds.has(src)) return grounds.get(src);
    const c = CL.h('canvas', { width: n, height: n }), img = [...card.querySelectorAll('.sc-tube img')].find((i) => i.naturalWidth && (i.currentSrc || i.src) === new URL(src, document.baseURI).href);
    if (!img || !window.createImageBitmap || !frame.width) return null;
    grounds.set(src, c);
    const W = img.naturalWidth / rect.width, H = img.naturalHeight / rect.height, [from, to] = wide || shift ? [3, n - 4] : [8, n - 8];
    createImageBitmap(img, Math.round((frame.left - rect.left) * W), Math.round((frame.top - rect.top) * H), Math.round(frame.width * W), Math.round(frame.height * H), { resizeWidth: n, resizeHeight: n, resizeQuality: 'medium' }).then((small) => {
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(small, 0, 0);
      const all = g.getImageData(0, 0, n, n), at = (x, y) => (y * n + x) * 4;
      for (let y = 0; y < n; y++) for (let x = from + 1; x < to; x++) for (let i = 0; i < 3; i++) {
        const k = (x - from) / (to - from);
        all.data[at(x, y) + i] = all.data[at(from, y) + i] * (1 - k) + all.data[at(to, y) + i] * k;
      }
      g.putImageData(all, 0, 0);
    }).catch(() => { c.width = n; }); // (another site's picture cannot be read: the paper's own tone, css/layout.css)
    return c;
  }
  /** The Studio's empty room over the page, a sheet in the stage's tone: { el, paper: the card's own backdrop over it, rect: where the Studio
   *  will show its drawing, onto(r): the transform that makes it the picture of a card at r }. */
  function emptyRoom(ground) {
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
    const q = page.querySelector('.studio-panel').getBoundingClientRect(); // (the ring of a slow first visit turns there)
    const paper = CL.h('div.flight-paper', null, ground || null);
    const el = CL.h('div.flight-room', { inert: true, 'aria-hidden': 'true', style: { left: 0, top: 0, width: px(W), height: px(h), opacity: 0,
      background: getComputedStyle(page.querySelector('.editor-canvas-container')).backgroundColor } },
    CL.h('div.flight-panel', { style: { left: px(q.left), top: px(q.top), width: px(q.width), height: px(q.height) } }), paper);
    probe.remove();
    document.body.append(el);
    const o = ROOM.over;
    return { el, paper, rect, wide: `translate(${-o * W}px, ${-o * h}px) scale(${1 + 2 * o})`, onto: (r) => `translate(${r.left}px, ${r.top}px) scale(${r.width / W}, ${r.height / h})` };
  }
  /** The room opens out of the card's picture at r, or closes into it (home). */
  function swing(t, r, home) {
    const { el, paper, onto, wide } = t.room, ways = [{ transform: onto(r) }, { transform: wide }], tones = [{ opacity: 1 }, { opacity: 0, offset: 0.5 }, { opacity: 0 }];
    const run = { duration: SLIDE.duration, delay: home ? 0 : t.wait, fill: 'both' };
    paper.animate(home ? [{ opacity: 0 }, { opacity: 1, offset: 0.4 }, { opacity: 1 }] : tones, run);
    return el.animate(home ? ways.reverse() : ways, Object.assign({}, run, SLIDE));
  }
  /** The Studio's panel and top bar slide in over the empty room from the edges they stand at, and out again (open: false), and the row of
   *  shapes from below; what floats over its stage comes up from under a veil in the stage's tone. What stands on the stage (a box), if
   *  nothing is carried there (alone), grows out of its middle and back into it. A promise once they stand there; null where there is no Studio. */
  function doors(open, alone) {
    const [bar, stage, panel] = ['.editor-topbar', '.editor-canvas-container', '.studio-panel'].map((s) => app.querySelector(s));
    if (!bar || !stage || !panel) return null;
    const row = app.querySelector('.shape-step:not(.is-off)'), seen = (el) => { const c = el && getComputedStyle(el); return c && c.display !== 'none' && c.visibility !== 'hidden' && c.opacity > 0; };
    const it = alone && !row && ['.box-stage', '.preview-3d-host', '.canvas-viewport'].map((s) => stage.querySelector(s)).find(seen);
    const r = panel.getBoundingClientRect(), W = window.innerWidth, veil = CL.h('div.flight-veil');
    const aside = r.width > W * 0.9 ? 'translateY(102%)' : `translateX(${r.left > W / 2 ? '' : '-'}102%)`; // (102: its shadow too)
    stage.append(veil);
    app.classList.add('is-parted');
    if (it) it.classList.add('is-raised');
    const runs = [[panel, { transform: aside }, { transform: row ? aside : 'none' }], row && [row, { transform: 'translateY(102%)' }, { transform: 'none' }], it && [it, { scale: 0 }, { scale: 1 }], [bar, { transform: 'translateY(-102%)' }, { transform: 'none' }], [veil, { opacity: ROOM.full }, { opacity: 0 }]].filter(Boolean)
      .map(([el, ...ways]) => el.animate(open ? ways : ways.reverse(), Object.assign({ fill: 'both' }, !open ? { duration: 220, easing: el === veil ? 'ease-out' : 'cubic-bezier(0.4, 0, 0.9, 0.6)' }
        : el === veil ? { duration: ROOM.out, easing: 'cubic-bezier(0.33, 0, 0.67, 1)' } : SLIDE)));
    return Promise.all(runs.map((a) => a.finished)).catch(() => {}).then(() => {
      if (!open) return; // (that page goes)
      runs.forEach((a) => a.cancel());
      veil.remove();
      app.classList.remove('is-parted');
      if (it) it.classList.remove('is-raised');
    });
  }
  const GONE = 'inset(100% 0px 0px)', LINES = 'cubic-bezier(0.4, 0, 0.6, 1)';
  /** A piece of the card's picture, as it is, laid over the page in its place. */
  function copyOf(card, cls, ...parts) {
    const r = card.querySelector('.sc-media').getBoundingClientRect(), copies = parts.map((p) => p.cloneNode(true));
    const el = CL.h('div.sc-card.flight-lid' + cls, { inert: true, 'aria-hidden': 'true', style: { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' } }, ...copies);
    el.querySelectorAll('img').forEach((img) => { img.decoding = 'sync'; img.loading = 'eager'; img.classList.remove('is-coming'); });
    document.body.append(el);
    return { el, copies };
  }
  /** The card's picture comes up over the sheet closing on it, from its foot, once that has all but come: { el, up: there } */
  function rising(card) {
    const { el } = copyOf(card, '.is-under', card.querySelector('.sc-tube'));
    return { el, up: el.animate([{ clipPath: GONE }, { clipPath: 'inset(0px)' }], { duration: 280, delay: 230, easing: LINES, fill: 'both' }).finished.catch(() => {}) };
  }
  /** What lies over the card's picture (its glass), laid over the flight as it is: it slides down and away, and the lipstick behind it is
   *  seen whole. whole: more than that lipstick stands in the picture, so all of it lies under the glass and goes the same way. */
  function lid(card, whole) {
    const glass = card.querySelector('.sc-glass'), open = getComputedStyle(glass).clipPath;
    const { el, copies: [copy, tube] } = copyOf(card, '.is-open', glass, ...(whole ? [card.querySelector('.sc-tube')] : []));
    if (tube) el.prepend(tube);
    const runs = [copy.animate([{ clipPath: open }, { clipPath: GONE }], { duration: LID, easing: LINES, fill: 'both' })];
    if (tube) runs.push(tube.animate([{ clipPath: 'inset(0px)' }, { clipPath: GONE }], { duration: LINE, easing: LINES, fill: 'both' }));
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
   *  lifted: in place of the drawing, the picture of it as the 3D view shows it, { pic }. */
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
    // the floor round its foot out of that photo, its shadow on it: it comes home with the lipstick (arrive)
    const floor = { x: px + (0.5 + photo.shift) * pw - SHADE.x * pw, y: py + (0.5 + FILL / 2 - LIFT - SHADE.y) * ph }, shade = CL.h('div.flight-shade', null, CL.h('div', { style: {
      left: floor.x + 'px', top: floor.y + 'px', width: 2 * SHADE.x * pw + 'px', height: 2 * SHADE.y * ph + 'px' } }, CL.h('img', { src: photo.src, alt: '', decoding: 'sync', style: {
      left: px - floor.x + 'px', top: py - floor.y + 'px', width: pw + 'px', height: ph + 'px' } })));
    // (all but that outline: a hair within it, or a pale line was seen between the two)
    const own = CL.models.getModel(photo.model), at = seenBox(own), mid = [(at.x + at.w / 2) * 1920, (at.y + at.h / 2) * 2400];
    const el = CL.h('div.flight', { inert: true, 'aria-hidden': 'true', style: size, html:
      `<svg width="0" height="0">${[['', ''], ['-rest', `translate(${mid}) scale(0.97 0.99) translate(${mid.map((v) => -v)})`, 'M-4000 -4000H6000V7000H-4000z']].map(([of, less, all = '']) =>
        `<clipPath id="${id}${of}"><path clip-rule="evenodd" transform="translate(${px + photo.shift * pw} ${py}) scale(${pw / 1920} ${ph / 2400}) ${less}" d="${all}${own.seen}"/></clipPath>`).join('')}</svg>` });
    // the drawing in the photo's shape, in two: the little that sticks out of that outline (its corners), and what lies in it
    const shaped = CL.h('div.flight-flat', null, ['-rest', ''].map((of) => CL.h('div.flight-flat', { style: { clipPath: `url(#${id}${of})` } })));
    const [old, now] = [lifted ? [lifted.pic] : [flat, shaped, art], [cut]].map((what) => CL.h('div.flight-part', null, CL.h('div', null, ...what)));
    el.append(shade, old, now);
    document.body.append(el);
    // as wide and as high as the photo shows its container
    const side = Math.min(L.capShell.x, L.baseShell.x), top = L.capShell.y;
    const there = { x: px + (photo.shift + at.x) * pw, y: py + at.y * ph, w: at.w * pw, h: at.h * ph };
    const here = { x: ox + b.k * side, y: oy + b.k * top, w: b.k * 2 * (SCENE.cx - side), h: b.k * (L.baseShell.y + L.baseShell.h - top) };
    // (less: that much smaller about its middle, in shares of its width)
    const swollen = (less = 0) => {
      const cut = less * there.w, wide = (there.w - cut) / here.w, high = (there.h - 2 * cut) / here.h;
      return `matrix(${wide}, 0, 0, ${high}, ${there.x + cut / 2 - wide * here.x}, ${there.y + cut - high * here.y})`;
    };
    if (!lifted) for (const part of shaped.children) { const again = flat.cloneNode(true); again.style.transform = swollen(); part.append(again); }
    const shapes = lifted ? [] : [[flat, swollen()], [art, asInPhoto(L, b, ox, oy)]];
    const to = (p) => { const z = p.k / b.k; return `translate(${p.x - ox * z - base.left}px, ${p.y - oy * z - base.top}px) scale(${z})`; };
    return { el, shade, old, cut, flat, shaped, corners: [shaped.firstChild.firstChild, swollen(), swollen(CORNER)], shapes, at: b, to, lettered, spot: (rect, shift) => inPhoto(rect, design.model, shift) };
  }
  /** Fly to a place. Once more on the way, if it turns out to be another one: what is missing is added to the flight,
   *  which goes on as it was (taken over from where it seemed to be, it jumped back by as long as the page was busy). */
  function fly(t, place, first) {
    const [was, now] = [t.aim, place].map((p) => p && new DOMMatrix(t.to(p)));
    if (was && Math.abs(was.e - now.e) + Math.abs(was.f - now.f) < 0.6 && Math.abs(was.a / now.a - 1) < 0.002) return t.moved;
    t.aim = place;
    const run = first
      ? t.el.animate([{ transform: t.to(first) }, { transform: t.to(place) }], Object.assign({ delay: t.wait, fill: 'both' }, FLY))
      : t.el.animate([{ transform: 'matrix(1, 0, 0, 1, 0, 0)' }, { transform: String(was.inverse().multiply(now)) }], { duration: MS / 2, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'both', composite: 'add' });
    if (run.persist) run.persist(); // a browser drops a finished animation once another moves the same thing, also when that one only adds to it
    t.moved = Promise.all([t.moved, run.finished]).catch(() => {});
    return t.moved;
  }
  /** The photo gives way to the drawing on the way in, and the other way round on the way home. One at a time: while both are seen they have
   *  one outline and one lettering, and only the drawing changes its shape, alone. What it has outside that outline, its corners, grows out
   *  from behind it and draws in again, whole: half seen it was a pale strip under the lipstick. */
  function turn(t, home) {
    const run = { duration: MS, delay: t.wait, fill: 'both' }, glide = 'cubic-bezier(0.35, 0, 0.15, 1)';
    // from one opacity to the other between two moments, or at once
    const pass = (el, a, b, from, to) => el.animate([{ opacity: a }, { opacity: a, offset: from }, { opacity: b, offset: to }, { opacity: b }], run);
    const cutOver = (el, a, b, when) => pass(el, a, b, when - 0.001, when), [corners, out, gone] = t.corners;
    const grow = (a, b, from, to) => corners && corners.animate([{ transform: a }, { transform: a, offset: from, easing: 'ease-in-out' }, { transform: b, offset: to }, { transform: b }], run);
    if (!home) {
      cutOver(t.old, 0, 1, 0.06);
      pass(t.cut, 1, 0, 0.06, 0.3);
      grow(gone, out, 0.06, 0.3);
      cutOver(t.shaped, 1, 0, 0.3);
      cutOver(t.flat, 0, 1, 0.3);
      // in their own place they are drawn anew, as sharp as the Studio's
      t.shapes.forEach(([el, there]) => { const a = el.animate([{ transform: there }, { transform: there, offset: 0.3, easing: glide }, { transform: 'none' }], run); a.finished.then(() => a.cancel(), () => {}); });
      return;
    }
    t.shapes.forEach(([el, there]) => el.animate([{ transform: 'none', easing: glide }, { transform: there, offset: 0.54 }, { transform: there }], run));
    cutOver(t.flat, 1, 0, 0.54);
    cutOver(t.shaped, 0, 1, 0.54);
    grow(out, gone, 0.54, 0.7);
    pass(t.cut, 0, 1, 0.54, 0.76);
    cutOver(t.old, 1, 0, 0.761);
  }
  function begin(t) {
    trip = t;
    t.wait = HOME;
    app.classList.add('is-carried');
    t.late = setTimeout(() => clear(160), 9000);
    t.over = new Promise((r) => { t.end = r; });
    return t;
  }
  /** The empty room comes up over the page. Once it is there (the promise) the next page can be built behind it. */
  function cover(t) {
    t.room = emptyRoom();
    app.classList.add('is-behind');
    const shut = doors(false, !t.el);
    t.covered = shut ? shut.then(() => { t.room.el.style.opacity = ROOM.full; }) : t.room.el.animate([{ opacity: 0 }, { opacity: ROOM.full }], { duration: ROOM.in, delay: 30, easing: 'cubic-bezier(0.33, 0, 0.67, 1)', fill: 'both' }).finished.catch(() => {});
    return t.covered;
  }
  const fade = (el, ms) => el.animate([{ opacity: getComputedStyle(el).opacity }, { opacity: 0 }], { duration: ms, easing: 'cubic-bezier(0.33, 0, 0.67, 1)', fill: 'forwards' }).finished.catch(() => {}).then(() => el.remove());
  function clear(ms) {
    const t = trip;
    if (!t) return;
    trip = null;
    clearTimeout(t.late);
    app.classList.remove('is-carried', 'is-behind');
    if (!t.out) app.classList.remove('is-parted');
    if (t.done) t.done();
    if (!t.bare) { if (ms === 0) t.room.el.remove(); else fade(t.room.el, ms || 160); }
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
      const at = inPhoto(rect, design.model, shift), room = emptyRoom(backdrop(card)), t = make(design, room.rect, { src, rect, at, shift, model: design.model });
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
    const shut = card._stand(), room = emptyRoom(backdrop(card, !img)), rect = img && img.naturalWidth && room.rect.width && img.getBoundingClientRect();
    const photo = rect && { src: img.currentSrc || img.src, rect, at: inPhoto(rect, design.model, shift), shift, model: design.model };
    const t = begin(photo ? make(design, room.rect, photo) : {});
    const whole = !photo || !!shift; // (Home's cards have no glass, and one lipstick each)
    t.out = true;
    t.wait = whole ? LINE : WAIT;
    t.room = room;
    if (card.querySelector('.sc-glass')) t.done = lid(card, whole);
    app.classList.add('is-behind');
    const over = t.wait + ROOM.cover;
    // it is there before anything moves: only the shadow at the lipstick's foot is seen to go
    room.el.animate([{ opacity: whole ? 1 : 0 }, { opacity: 1, offset: WAIT / over }, { opacity: 1, offset: 0.98 }, { opacity: ROOM.full }], { duration: over, fill: 'both' });
    t.covered = swing(t, from).ready.then(() => new Promise((r) => setTimeout(r, over))).catch(() => {});
    if (photo) { turn(t); fly(t, t.at, photo.at); }
    // where it comes home to: the card as it is when closed, with the picture it shows first
    home = { entry: history.state && history.state.id, key: card.dataset.key, photo: Object.assign(shut, { model: photo && design.model }) };
  }

  function leaving(page) {
    if (trip && trip.out && page === 'editor') return trip.covered; // on its way there
    clear();
    const { stage } = CL.flight, out = page === 'editor' && !!app.querySelector('.gallery-page');
    const back = !out && stage && home && home.entry && history.state && history.state.id === home.entry && home.look === stage.look(); // left as it came
    if (!(out || (stage && (page === 'gallery' || (page === 'home' && back)))) || matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
    const known = back && home.photo.model, svg = known && stage.svg(), design = known && stage.design(), lifted = known && !svg && stage.lift(poseIn(design), SPIN);
    if (!svg && !lifted) return cover(begin({ out, back }));
    const at = inPhoto(home.photo.rect, design.model, home.photo.shift);
    const t = begin(make(design, svg ? svg.getBoundingClientRect() : lifted.rect, Object.assign({ at }, home.photo), lifted));
    t.back = back;
    if (svg) svg.closest('.canvas-viewport').classList.add('is-awaited');
    turn(t, true);
    fly(t, at, t.at);
    const covered = cover(t);
    return lifted ? Promise.all([covered, lifted.turned]) : covered; // (the page it turns on goes then)
  }

  function arrive() {
    const t = trip;
    if (!t) return;
    const mine = () => trip === t, { stage } = CL.flight, wait = !!t.out && !stage;
    t.room.el.classList.toggle('is-waiting', wait);
    if (wait) return; // the Studio's scripts are still on their way: this is called again with them
    if (t.out && home) home.look = stage.look();
    if (!t.out) { // the page as it was left: what is in sight stands there at once, neither the cards nor their list rise
      [...app.querySelectorAll('.sc-rise')].filter((c) => { const r = c.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < window.innerHeight + 40; })
        .forEach((c) => c.classList.remove('sc-rise'));
      app.querySelectorAll('.gallery-page > div, .lp-hero > *').forEach((el) => el.getAnimations().forEach((a) => a.finish()));
    }
    // where the lipstick lands, if there is one, or the card the room closes into
    const svg = t.out && t.el && stage.svg();
    const card = t.back && document.querySelector(`.sc-card[data-key="${CSS.escape(home.key)}"]`), at = card && card._stand();
    if (!svg && !(at && at.frame.bottom > 0 && at.frame.top < window.innerHeight)) { CL.shown.then(() => { if (mine()) clear(t.out && doors(true, true) ? 0 : ROOM.out); }); return; }
    // the page is drawn behind the room: that gives way to it. (The Studio's own stage looks as the room does: that goes at once, unseen)
    const whole = card && (!t.el || !!at.shift); // more than the lipstick comes home: the card's picture (copy) comes up over the sheet
    let copy = null;
    const bare = CL.shown.then(() => {
      if (!mine()) return null;
      if (card) {
        const closed = swing(t, card._stand().frame, true).finished;
        // the sheet has the backdrop's tone: the shadow comes up while the lipstick sets its foot down. Left to the card's own picture, it came a moment after
        if (t.el && !whole) t.shade.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, delay: 140, easing: 'ease-in-out', fill: 'both' });
        return whole ? Promise.all([closed, (copy = rising(card)).up]) : closed;
      }
      t.bare = true;
      const open = doors(true);
      if (open) t.room.el.remove();
      return open || fade(t.room.el, ROOM.out);
    });
    if (svg) {
      const view = svg.closest('.canvas-viewport');
      view.classList.add('is-awaited');
      t.done = () => view.classList.remove('is-awaited');
      fly(t, inFrame(svg.getBoundingClientRect()));
      Promise.all([t.moved, t.lettered, bare, settled()]).then(() => { if (mine()) clear(); });
    } else {
      t.room.paper.append(backdrop(card, !home.photo.model) || '');
      card.classList.add('is-away'); // a pointer over it does not move its picture until the lipstick is gone from above it
      t.done = () => { if (copy) copy.el.remove(); setTimeout(() => card.classList.remove('is-away'), 160); };
      const pic = card.querySelector('.sc-tube > img'), there = Promise.race([pic && pic.decode ? pic.decode().catch(() => {}) : null, new Promise((r) => setTimeout(r, 1500))]); // the card's own picture
      const land = () => { const s = card._stand(); return t.el && fly(t, t.spot(s.rect, s.shift)); };
      land();
      // the sheet lies on the card and gives way to it, then the lipstick goes: they are the same picture, but for what lies around the
      // outline (its shadow, the edges nearest to the camera), which so comes softly
      Promise.all([t.moved, bare, there, settled()]).then(() => mine() && land()).then(() => {
        if (!mine()) return;
        t.bare = true;
        if (whole) { t.room.el.remove(); clear(t.el ? 120 : 0); return; } // (it is all there already)
        fade(t.room.el, 200).then(() => mine() && clear(120));
      });
    }
    // whoever takes hold of the page meanwhile has it at once
    const hand = () => { if (mine()) clear(t.out || copy ? 0 : 120); HANDS.forEach((e) => window.removeEventListener(e, hand, true)); };
    CL.shown.then(() => { if (mine()) HANDS.forEach((e) => window.addEventListener(e, hand, { capture: true, passive: true })); });
  }

  const landed = () => (trip && trip.out ? trip.over : null);

  CL.flight = { ready, ground: backdrop, stand, take, leaving, arrive, landed, stage: null };
})(window.CL);
