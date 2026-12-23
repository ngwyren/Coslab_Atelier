/* ==========================================================
   COSLAB Studio — step 01: the same lipstick in all twelve shapes, a row of photos over the whole Studio
   The chosen shape stands large and in colour in the middle, its name and size under it; the others stand small
   and grey beside it and go out of focus with distance. While the row moves the caption is a flicker of signs,
   from which it is spelt out, left to right, as the row comes to rest. A drag, a flick, the scroll wheel, the arrows or a press
   on a photo moves the row, which has no end. A press on the one in the middle goes on to the next step.

   CL.studio.shapeCarousel({ onPick, onNext }) → { el, open, close, step, land, photo, order, still, warm, dispose }
     el        the element, for the Studio's workspace
     onPick(id)  another shape stands in the middle and the row has come to rest
     onNext()    the photo in the middle was pressed
     open(id)  shows the row with this shape in the middle; already open, it moves there (undo)
     close()   hides it; step(n): n shapes on
     land()    does not wait for the row to come to rest: onPick now, if there is anything to pick
     photo(id, url)  the photo of a shape (js/studio/shape-photos.js takes them, 3:4); null: none yet
     order(id) the shapes, the one in the middle first (this one while closed); still(): null while closed, else
               whether the row is at rest
     warm()    draws every photo once, unseen: the first time takes the browser a moment
   Moving only changes transform and opacity: a photo's grey and blurred looks are pictures of their own, drawn once.
   Look: css/editor.css, .shape-*.
   ========================================================== */
(function (CL) {
  CL.studio = CL.studio || {};

  const SMALL = 0.52; // the photos beside the one in the middle, to it
  const FADE = [1, 1, 0.86, 0.74, 0.64, 0.27, 0]; // opacity, by how many places from the middle
  const LOOKS = ['is-colour', 'is-grey', 'is-soft', 'is-softer']; // a photo's look at 0, 1, 2 and 3 places
  const PACE = 7.5; // per second: how fast the row comes to rest
  const OPEN = 7; // … and opens
  const SIGNS = [[/[0-9]/, '0123456789'], [/[A-Z]/, 'ACEFHKLNSTVXZ']]; // the units (ml, mm) stay

  CL.studio.shapeCarousel = ({ onPick, onNext }) => {
    const { MODELS } = CL.models, N = MODELS.length;
    const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    const wrap = (d) => ((d % N) + N * 1.5) % N - N / 2; // the short way round, -6 … 6
    const at = (id) => MODELS.findIndex((m) => m.id === id);
    const nth = (n) => ((Math.round(n) % N) + N) % N;
    const spec = (m) => CL.models.specRows(m, true).map(([, v]) => v).join(' · ');

    const cards = MODELS.map((m, i) => {
      // a photo comes in from the edge in its blurred look, which may be a moment late; no frame waits for it
      const looks = LOOKS.map((k, j) => CL.h('div.shape-look.' + k, null, CL.h('img', { alt: '', draggable: 'false', decoding: j < 2 ? 'sync' : 'async' })));
      return { looks, el: CL.h('div.shape-photo.is-blank', { 'data-shape': i }, looks.slice().reverse()) };
    });
    const name = CL.h('span'), size = CL.h('span');
    const label = CL.h('div.shape-label', null, name, size);
    const el = CL.h('div.shape-step.is-off', { tabindex: '0', role: 'slider', 'aria-label': t('flow.pickShape'), 'aria-valuemin': '1', 'aria-valuemax': String(N) },
      CL.h('div.shape-row', { 'aria-hidden': 'true' }, cards.map((c) => c.el), label));

    let on = false, width = 0, gap = 0, room = 0; // px: a large photo, the space between two, the middle to the edge
    let pos = 0, vel = 0, goal = 0; // which shape is in the middle; it runs on past 11, and below 0
    let fan = 0, fanVel = 0; // 0 the photos all behind the middle one, 1 the row open
    let raf = 0, last = 0, drag = null, roll = null, named = -1, given = -1;
    let coding = 0, coded = 0, signs = 0; // the caption's flicker: its frame, since when it may settle, its last change

    function measure() {
      const w = el.clientWidth, h = el.clientHeight;
      width = Math.round(Math.min(h * 0.62 * 0.75, w * 0.62));
      gap = w < 760 ? 14 : 22;
      room = w / 2;
      el.style.setProperty('--w', `${width}px`);
    }
    const pitch = () => (width * (1 + SMALL)) / 2 + gap; // from the middle to the first place beside it
    const far = () => width * SMALL + gap; // from there on, from one place to the next

    const show = (node, v) => {
      const o = v < 0.004 ? 0 : CL.round(v, 3);
      if (node.o === o) return;
      node.o = o;
      node.style.opacity = o;
      node.style.visibility = o ? 'visible' : 'hidden';
    };
    function put() {
      cards.forEach((c, i) => {
        const d = wrap(i - pos), n = Math.abs(d), near = Math.min(1, n);
        const x = Math.sign(d) * (near * pitch() + (n - near) * far()) * fan, w = 1 - (1 - SMALL) * near;
        const k = Math.min(Math.floor(n), FADE.length - 2);
        const out = Math.abs(x) - (width * w) / 2 > room + far(); // the next one to come in is drawn already
        show(c.el, out ? 0 : (FADE[k] + (FADE[k + 1] - FADE[k]) * (n - k)) * (n < 0.5 ? 1 : fan));
        // from one look to the next: the next comes up under the one before, then that one goes, so nothing
        // shows through on the way
        c.looks.forEach((look, j) => {
          const t = n - j, end = j === LOOKS.length - 1;
          const v = j === 0 ? 1 - n : t < 0 ? (j === 1 ? (n > 0 ? 1 : 0) : 2 * (t + 1)) : end ? 1 : 2 - 2 * t;
          show(look, out ? 0 : CL.clamp(v, 0, 1));
        });
        c.el.style.transform = `translate(${CL.round(x, 2)}px, 0) scale(${CL.round(w, 4)})`;
        const z = String(20 - Math.round(n * 2));
        if (c.z !== z) c.el.style.zIndex = c.z = z;
      });
      const mid = nth(pos);
      if (mid !== named) {
        named = mid;
        [[name, MODELS[mid].name], [size, spec(MODELS[mid])]].forEach(([node, text]) => node.replaceChildren(...[...text].map((c) => CL.h('i', { text: c }))));
        if (coding) flicker(true);
        el.setAttribute('aria-valuenow', String(mid + 1));
        el.setAttribute('aria-valuetext', `${MODELS[mid].name}, ${spec(MODELS[mid])}`);
      }
      if (Math.abs(pos - (drag ? Math.round(pos) : goal)) > 0.25) scramble();
    }

    /** The caption starts to flicker, or goes on: it settles from now. */
    function scramble() {
      if (calm()) return;
      coded = performance.now();
      if (!coding) { flicker(true); coding = requestAnimationFrame(code); }
    }
    function code(ts) {
      coding = 0;
      const turn = ts - signs > 45;
      if (turn) signs = ts;
      if (flicker(turn) && on) coding = requestAnimationFrame(code);
    }
    /** Puts another sign over every letter still unsettled (the letter keeps its place under it, so nothing
     *  shifts). Returns how many there are. */
    function flicker(turn) {
      const t = performance.now() - coded;
      let left = 0;
      [name, size].forEach((node) => [...node.children].forEach((c, i) => {
        const set = SIGNS.find(([is]) => is.test(c.textContent));
        if (!set) return;
        if (t > 60 + i * 26) { if (c.dataset.sign) delete c.dataset.sign; return; }
        left++;
        if (turn || !c.dataset.sign) c.dataset.sign = set[1][Math.floor(Math.random() * set[1].length)];
      }));
      label.classList.toggle('is-coding', left > 0);
      return left;
    }

    // comes home without swinging past it, starting at the speed it has
    const spring = (x, v, home, pace, dt) => {
      const d = x - home, c = v + pace * d, e = Math.exp(-pace * dt);
      return [home + (d + c * dt) * e, (v - c * pace * dt) * e];
    };
    function frame(ts) {
      raf = 0;
      if (!on) return;
      const dt = last ? Math.min((ts - last) / 1000, 0.034) : 0.008; // a late frame makes it a little slower, never a jump
      last = ts;
      if (!drag) [pos, vel] = spring(pos, vel, goal, PACE, dt);
      [fan, fanVel] = spring(fan, fanVel, 1, OPEN, dt);
      const home = !drag && Math.abs(pos - goal) < 0.0006 && Math.abs(vel) < 0.004, open = 1 - fan < 0.001;
      if (home) { pos = goal; vel = 0; }
      if (open) { fan = 1; fanVel = 0; }
      put();
      if (!home || !open) { run(); return; }
      last = 0; // at rest: nothing runs
      land();
    }
    const run = () => { if (!raf) raf = requestAnimationFrame(frame); };
    /** No motion wanted: straight there. */
    const settle = () => { if (!calm()) { run(); return; } pos = goal; vel = fanVel = 0; fan = 1; put(); land(); };
    function land() {
      if (!on || drag || nth(goal) === given) return;
      given = nth(goal);
      onPick(MODELS[given].id);
    }

    function open(id) {
      const i = at(id);
      given = i;
      if (on) { if (nth(goal) !== i) { goal += wrap(i - goal); settle(); } return; }
      on = true;
      el.classList.remove('is-off');
      el.inert = false;
      pos = goal = i;
      vel = fan = fanVel = last = 0;
      measure();
      put();
      scramble();
      settle();
    }
    function close() {
      if (!on) return;
      on = false;
      drag = null;
      el.classList.remove('is-dragging');
      el.classList.add('is-off');
      el.inert = true;
    }
    function photo(id, url) {
      const c = cards[at(id)];
      if (url) c.looks.forEach((l) => { l.firstChild.src = url; });
      c.el.classList.toggle('is-blank', !url);
    }
    const order = (id) => { const mid = on ? nth(goal) : at(id); return MODELS.map((m, i) => [Math.abs(wrap(i - mid)), m.id]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); };
    const still = () => (on ? !raf && !drag && !coding : null);
    async function warm() {
      const frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      if (on) return;
      el.classList.add('is-warming');
      measure();
      fan = 1;
      for (let i = 0.5; i < N && !on; i += 2) { pos = i; put(); await frames(); }
      el.classList.remove('is-warming');
    }
    function step(n) { if (on && !drag) { goal += n; settle(); } }

    /* ---- by hand ---- */
    function down(e) {
      if (!on || e.button !== 0 || drag) return;
      const hit = e.target.closest('.shape-photo');
      drag = { id: e.pointerId, x: e.clientX, last: null, hit: hit ? +hit.dataset.shape : -1, track: [{ t: e.timeStamp, x: e.clientX }] };
      vel = 0;
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* a pointer already up */ }
    }
    function move(e) {
      if (!drag || e.pointerId !== drag.id) return;
      drag.track.push({ t: e.timeStamp, x: e.clientX });
      if (drag.track.length > 10) drag.track.shift();
      if (drag.last === null) { // up to 5 px it may still be a press
        if (Math.abs(e.clientX - drag.x) < 5) return;
        el.classList.add('is-dragging');
      } else pos -= (e.clientX - drag.last) / pitch(); // the photo stays under the finger
      drag.last = e.clientX;
      run();
    }
    function up(e) {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag, tail = d.track[d.track.length - 1], ref = d.track.find((p) => tail.t - p.t <= 90) || tail, done = e.type === 'pointerup';
      drag = null;
      el.classList.remove('is-dragging');
      if (d.last === null) {
        const by = done && d.hit >= 0 ? wrap(d.hit - goal) : 0;
        goal += by;
        settle();
        if (done && d.hit >= 0 && !by) { land(); onNext(); }
        return;
      }
      // a flick carries on: the speed over the last moments, if the pointer was still moving
      vel = done && e.timeStamp - tail.t < 80 && tail.t > ref.t ? CL.clamp((-(tail.x - ref.x) / (tail.t - ref.t) / pitch()) * 1000, -16, 16) : 0;
      goal = CL.clamp(Math.round(pos + vel * 0.16), Math.round(pos) - 3, Math.round(pos) + 3);
      settle();
    }
    function wheel(e) {
      if (e.ctrlKey) return;
      e.preventDefault();
      const px = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 30 : 1);
      // a notch of a mouse wheel is one shape; a trackpad adds up to one
      if (!roll || e.timeStamp - roll.t > 220) roll = { sum: 0, busy: roll ? roll.busy : -1000 };
      roll.t = e.timeStamp;
      roll.sum += px;
      if (Math.abs(roll.sum) < 60 || e.timeStamp - roll.busy < 150) return;
      step(Math.sign(roll.sum));
      roll.sum = 0;
      roll.busy = e.timeStamp;
    }
    [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['wheel', wheel]].forEach(([t, fn]) => el.addEventListener(t, fn, { passive: false }));
    const ro = new ResizeObserver(() => { if (on) { measure(); put(); } });
    ro.observe(el);
    el.inert = true;

    return { el, open, close, step, land, photo, order, still, warm, dispose() { on = false; ro.disconnect(); } };
  };
})(window.CL);
