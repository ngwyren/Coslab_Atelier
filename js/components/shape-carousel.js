/* ==========================================================
   COSLAB — the twelve shapes as a row of photos: the Design page, and step 01 of the Studio (of the lipstick,
   and of a box on its own: its twelve sizes)
   The chosen shape stands large in the middle, its name and size under it; the others stand small beside it and go
   out of focus with distance (the empty containers of the Design page grey, a design in its own colours: live). While the row moves the caption is a flicker of signs,
   from which it is spelt out, left to right, as the row comes to rest. A drag, a flick, the scroll wheel, the arrows or a press
   on a photo moves the row, which has no end. A press on the one in the middle goes on to the next step.
   In the Studio the lipstick itself carries over: it leaves the stage and shrinks into the photo in the middle
   while that photo comes up around it, and it goes back the same way.

   CL.shapeCarousel({ onPick, onNext, label, caption, tall, wait, live }) → { el, open, close, step, land, photo, order, still, waits, warm, dispose }
     el        the element, for the page
     label     what the row is, for a screen reader (the shapes, if left out)
     caption(m)  the two lines under the photo in the middle: [name, size] (the shape's own, if left out)
     tall(m)   how tall the thing in photo m is, in mm (the container, if left out): the tallest fills TALL of its photo
     wait      ms: a row that opens before the photos beside the middle one are there keeps the others behind it
               until they are, this long at most once the lipstick has come (a row that shows nothing but photos)
     live      the others are in their own colours too, and a photo that no longer shows the thing as it is goes at once
     onPick(id)  another shape stands in the middle and the row has come to rest
     onNext()    the photo in the middle was pressed
     open(id, stage)  shows the row with this shape in the middle; already open, it moves there (undo)
     close(stage, done)   hides it; done(): the lipstick stands on the stage again
               stage: the lipstick as it stands there, { node, x, y, h, cut, over }: a picture of it that lies exactly
               where the stage shows it (position: absolute; px from el's corner), its middle and its height; cut: the
               stage's window [left, top, right, bottom], if the lipstick reaches out of it (zoomed in); over(v): how much
               the stage's own controls show, 1 … 0, as they stand above the lipstick. Without a stage: a plain fade
               Or the lipstick goes itself, no picture of it: { fly, land, rest, x, y, h, over }. fly({ x, y, h, o, dt, z })
               is told at every frame where its middle is to be and how tall it is (px from el's corner), how much of
               it shows (o), how long the frame is (s) and how far it is from its photo (z, 1 on the stage); it answers whether it stands as in its photo yet: only then
               does the photo take over. land(): its picture as it stands on its card, { node, x, y, h } as above, to
               wait there for a photo still to come. rest(): it is no longer on its way. near(): on its way back, it
               is nearly on the stage (what it does next there may begin). folds: on its way back it does not
               stay as in its photo (from z 0.14 on), so it takes over from the photo at once
     step(n)   n shapes on
     land()    does not wait for the row to come to rest: onPick now, if there is anything to pick
     photo(id, url, old)  the photo of a shape (3:4), or a list: it and its three other looks, ready made (CL.booth.beside), as addresses or as canvases. old: it does not show the lipstick as it is now, so it stays
               grey even in the middle; url null: the one there has become old. Resolves false if the picture
               could not be shown
     order(id) the shapes, the one in the middle first (this one while closed); still(loose): null while closed, else
               whether the row is at rest (loose: the caption may still flicker)
     waits()   the row is open and a place in sight has no photo yet
     warm()    draws every photo once, unseen: the first time takes the browser a moment
   A card says where it is: .is-mid in the middle, .is-held while the lipstick is on it or on its way to it,
   .is-blank while it has no photo (the row's own classes .is-bare and .is-own: what such a card shows).
   Moving only changes transform and opacity: a photo's grey and blurred looks are pictures of their own, drawn once.
   Look: css/editor.css, .shape-*.
   ========================================================== */
(function (CL) {
  const SMALL = 0.52; // the photos beside the one in the middle, to it
  const FADE = [1, 1, 0.86, 0.74, 0.64, 0.27, 0]; // opacity, by how many places from the middle
  const LOOKS = ['is-colour', 'is-grey', 'is-soft', 'is-softer']; // a photo's look at 0, 1, 2 and 3 places
  const PACE = 7.5; // per second: how fast the row comes to rest
  const OPEN = 7; // … and opens
  const CARRY = 3.8, FIRM = 14; // … and the lipstick goes between the stage and its photo: it sets off softly, and is firmer the longer it is on its way, so it does not creep in
  const NEAR = 0.93; // how far back on the stage it is "nearly there": the row has all but gone
  const SIGNS = [[/[0-9]/, '0123456789'], [/[A-Z]/, 'ACEFHKLNSTVXZ']]; // the units (ml, mm) stay
  // the lipstick stands in the middle of its photo (js/studio/shape-photos.js, tools/render/render.js); how tall the
  // tallest one is there, as a share of the photo's height
  const TALL = 0.6627;

  CL.shapeCarousel = ({ onPick, onNext, label: what, caption, tall, wait, live }) => {
    const { MODELS } = CL.models, N = MODELS.length, heights = MODELS.map(tall || ((m) => m.h)), tallest = Math.max(...heights);
    const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
    const wrap = (d) => ((d % N) + N * 1.5) % N - N / 2; // the short way round, -6 … 6
    const at = (id) => MODELS.findIndex((m) => m.id === id);
    const nth = (n) => ((Math.round(n) % N) + N) % N;
    const says = caption || ((m) => [m.name, CL.models.specRows(m, true).map(([, v]) => v).join(' · ')]);
    const soft = (v, a, b) => { const x = CL.clamp((v - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

    const cards = MODELS.map((m, i) => {
      const looks = LOOKS.map((k) => CL.h('div.shape-look.' + k)), pics = CL.h('div.shape-pics', null, looks.slice().reverse());
      return { looks, pics, turn: 0, fresh: false, el: CL.h('div.shape-photo.is-blank', { 'data-shape': i }, pics) };
    });
    const name = CL.h('span'), size = CL.h('span');
    const label = CL.h('div.shape-label', null, name, size);
    const back = CL.h('div.shape-back');
    const row = CL.h('div.shape-row', { 'aria-hidden': 'true' }, cards.map((c) => c.el), label);
    const el = CL.h('div.shape-step.is-off' + (live ? '.is-live' : ''), { tabindex: '0', role: 'slider', 'aria-label': what || t('flow.pickShape'), 'aria-valuemin': '1', 'aria-valuemax': String(N) }, back, row);

    let on = false, width = 0, gap = 0, room = 0, middle = 0; // px: a large photo, the space between two, the middle to the edge, the row's middle from the top
    let pos = 0, vel = 0, goal = 0; // which shape is in the middle; it runs on past 11, and below 0
    let fan = 0, fanVel = 0; // 0 the photos all behind the middle one, 1 the row open
    let late = false; // they wait behind it until the lipstick has its paper round it
    let shut = null; // … and until their photos are there (wait): { since } when the lipstick had come, ms
    let carry = null; // the lipstick on its way: { ...stage, i its card, z 1 on the stage … 0 in the photo, vel, to, stand, seen, posed, age, done }
    let tick = 0; // s: the frame being drawn
    let raf = 0, last = 0, drag = null, roll = null, named = -1, given = -1;
    let nearly = false; // nothing moves, though it still waits for photos: they may be taken (shape-photos.js)
    let coding = 0, coded = 0, signs = 0; // the caption's flicker: its frame, since when it may settle, its last change

    function measure() {
      const w = el.clientWidth, h = el.clientHeight;
      width = Math.round(Math.min(h * 0.62 * 0.75, w * 0.62));
      gap = w < 760 ? 14 : 22;
      room = w / 2;
      middle = row.offsetTop;
      el.style.setProperty('--w', `${width}px`);
    }
    const pitch = () => (width * (1 + SMALL)) / 2 + gap; // from the middle to the first place beside it
    const far = () => width * SMALL + gap; // from there on, from one place to the next
    /** How many places each side of the middle one the row has room for, a part of a photo counted. */
    const reach = () => 1 + Math.max(0, Math.floor((room + (width * SMALL) / 2 - pitch()) / far()));
    /** The photos up to k places from the middle one are there. */
    const filled = (k) => { const mid = nth(goal); return cards.every((c, i) => Math.abs(wrap(i - mid)) > k || !!c.looks[1].firstChild); };
    const beside = () => filled(Math.min(2, reach()));

    const show = (node, v) => {
      const o = v < 0.004 ? 0 : v > 0.996 ? 1 : CL.round(v, 3);
      if (node.o === o) return;
      node.o = o;
      node.style.opacity = o;
      node.style.visibility = o ? 'visible' : 'hidden';
    };
    function put() {
      const z = carry ? carry.z : 0, way = carry ? along(carry) : { x: 0, y: 0, s: 1 };
      const u = CL.clamp((fan - 0.35) / 0.65, 0, 1), out = late ? u * u * (2 - u) : fan; // how far the others have come out
      const clear = 1 - soft(z, 0.25, 0.5); // the others show once the card in the middle is solid: nothing is seen through it
      const veil = soft(z, 0.5, 1); // the step it leaves is gone before the others come: never two things through one another
      show(back, 1 - veil);
      show(label, 1 - soft(z, 0.02, 0.2)); // once the card no longer lies over it
      if (carry && carry.over) carry.over(veil);
      cards.forEach((c, i) => {
        const d = wrap(i - pos), n = Math.abs(d), near = Math.min(1, n);
        const x = Math.sign(d) * (near * pitch() + (n - near) * far()) * out + way.x, w = 1 - (1 - SMALL) * near;
        const k = Math.min(Math.floor(n), FADE.length - 2);
        const off = Math.abs(x) - (width * w) / 2 > room + far(); // the next one to come in is drawn already
        const v = off ? 0 : (FADE[k] + (FADE[k + 1] - FADE[k]) * (n - k)) * (n < 0.5 ? 1 : late ? Math.min(1, out * 4) * clear : fan);
        show(c.el, v < 0.004 ? 0 : 1); // the card stays whole, only its picture fades: no other photo is seen through it
        const own = carry && carry.i === i; // the lipstick is on this one
        // … and hands over to the photo, or takes over from it, in two halves: the photo comes up under it,
        // then it goes, over the very same picture.
        // Until then the photo is not seen round its edges, only the paper is
        const under = own ? Math.max(CL.clamp(2 - 2 * carry.seen, 0, 1), near) : 1;
        // from one look to the next: the next comes up under the one before, then that one goes, so nothing
        // shows through on the way
        c.looks.forEach((look, j) => {
          const t = n - j, end = j === LOOKS.length - 1;
          const v = j === 0 ? 1 - n : t < 0 ? (j === 1 ? 1 : 2 * (t + 1)) : end ? 1 : 2 - 2 * t;
          show(look, off ? 0 : CL.clamp(v, 0, 1) * (j && under < 1 ? near : under)); // (its grey look is not to show through the coloured one)
        });
        show(c.pics, own ? v * (1 - soft(z, 0.45, 1)) : v);
        if (own) {
          const o = Math.min(1, 2 * carry.seen) * (1 - near);
          if (carry.stand) show(carry.stand, o);
          if (carry.stand && carry.cut) carry.stand.style.clipPath = windowAt(z, carry.cut);
          if (carry.fly) { // itself: where its photo's lipstick is, on this card
            const p = inPhoto(i), s = w * way.s;
            carry.posed = carry.fly({ x: room + x, y: middle + way.y + s * (p.y - p.H / 2), h: p.h * s, o, dt: tick, z });
          }
          c.el.classList.toggle('is-blank', !c.fresh && (n < 0.2 || !c.looks[1].firstChild)); // bare paper under it until its photo is there
        }
        c.el.style.transform = `translate(${CL.round(x, 2)}px, ${CL.round(way.y, 2)}px) scale(${CL.round(own ? w * way.s : w, 4)})`;
        const top = String(20 - Math.round(n * 2));
        if (c.top !== top) c.el.style.zIndex = c.top = top;
        if (c.mid !== n < 0.5) c.el.classList.toggle('is-mid', (c.mid = n < 0.5));
      });
      const mid = nth(pos);
      if (mid !== named) {
        named = mid;
        const lines = says(MODELS[mid]);
        [name, size].forEach((node, i) => node.replaceChildren(...[...lines[i]].map((c) => CL.h('i', { text: c }))));
        if (coding) flicker(true);
        el.setAttribute('aria-valuenow', String(mid + 1));
        el.setAttribute('aria-valuetext', lines.join(', '));
      }
      if (Math.abs(pos - (drag ? Math.round(pos) : goal)) > 0.25) scramble();
    }

    /* ---- the lipstick between the stage and its photo ---- */
    /** The lipstick in photo i: its middle from the photo's top, its height, both px. */
    const inPhoto = (i) => { const H = (width * 4) / 3; return { y: H / 2, h: TALL * (heights[i] / tallest) * H, H }; };
    /** Where that takes its card: from its place in the row (px), and how large. */
    function along(c) {
      const p = inPhoto(c.i), s = Math.pow(c.h / p.h, c.z), off = p.y - p.H / 2;
      return { x: (c.x - room) * c.z, y: (middle + off) * (1 - c.z) + c.y * c.z - s * off - middle, s };
    }
    /** The stage's window, in the lipstick's own measure: it opens as the lipstick leaves. */
    function windowAt(z, [l, t, r, b]) {
      if (z < 0.75) return 'none';
      const e = (1 - soft(z, 0.75, 1)) * room * 2;
      return `polygon(${[[l - e, t - e], [r + e, t - e], [r + e, b + e], [l - e, b + e]].map(([x, y]) => `${CL.round(x, 1)}px ${CL.round(y, 1)}px`).join()})`;
    }
    /** Lays the stage's picture of the lipstick on its card, so that at z = 1 it lies just where the stage shows it. */
    function board(stage, i) {
      const p = inPhoto(i), stand = CL.h('div.shape-stand', null, stage.node);
      stand.style.transform = `translate(${width / 2}px, ${p.y}px) scale(${p.h / stage.h}) translate(${-stage.x}px, ${-stage.y}px)`;
      cards[i].el.append(stand);
      return stand;
    }
    function leave() { // nothing is on its way any more
      if (!carry) return;
      const c = cards[carry.i];
      if (carry.stand) carry.stand.remove();
      if (carry.rest) carry.rest();
      c.el.classList.remove('is-held');
      c.el.classList.toggle('is-blank', !c.looks[1].firstChild);
      carry = null;
    }
    /** Sets the lipstick off, or turns it round on its way. */
    function send(stage, i, to, done) {
      const c = carry && carry.i === i ? carry : null, z = c ? c.z : 1 - to, seen = c ? c.seen : 1 - to;
      const was = c ? c.vel : 0;
      leave();
      carry = { ...stage, i, z, vel: was, to, stand: stage.node ? board(stage, i) : null, seen, posed: !stage.fly, age: 0, done };
      cards[i].el.classList.add('is-held');
      el.classList.add('is-carried');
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
      if (!on && !carry) return;
      const dt = last ? Math.min((ts - last) / 1000, 0.034) : 0.008; // a late frame makes it a little slower, never a jump
      last = ts;
      tick = dt;
      if (shut) {
        if (!shut.since && (!carry || Math.abs(carry.z - carry.to) < 0.02)) shut.since = ts;
        if (!on || beside() || (shut.since && ts - shut.since > wait)) shut = null;
      }
      const wide = on && !shut ? 1 : 0;
      if (!drag) [pos, vel] = spring(pos, vel, goal, PACE, dt);
      [fan, fanVel] = spring(fan, fanVel, wide, OPEN, dt);
      const home = !drag && Math.abs(pos - goal) < 0.0006 && Math.abs(vel) < 0.004, open = Math.abs(wide - fan) < 0.001;
      if (home) { pos = goal; vel = 0; }
      if (open) { fan = wide; fanVel = 0; }
      let there = true;
      if (carry) {
        const c = carry, fresh = cards[c.i].fresh;
        [c.z, c.vel] = spring(c.z, c.vel, c.to, CARRY + FIRM * (c.age += dt), dt);
        there = Math.abs(c.z - c.to) < 0.0012;
        if (there) { c.z = c.to; c.vel = 0; }
        // the stage's lipstick gives way to the photo, once there is one and it stands as the photo shows it; if
        // that comes late, over a third of a second
        const want = c.folds ? soft(c.z, 0.01, 0.19) : c.to || (fresh && c.posed) ? soft(c.z, 0.3, 0.6) : 1; // quickly, and at full speed: no lettering is seen twice
        c.seen = c.to ? Math.max(c.seen, want) : Math.max(want, c.seen - dt / 0.3);
        if (there && c.to) { landed(c); return; }
        if (c.to && c.near && c.z > NEAR) { const near = c.near; c.near = null; near(); }
        if (there && !c.seen) leave();
        else if (there && c.fly && c.posed && !fresh) wait(c);
        else if (fresh || !c.posed) there = false; // else it waits on its card for the photo
      }
      nearly = home && open && (!carry || carry.z === carry.to);
      put();
      tick = 0;
      if (!home || !open || !there || shut) { run(); return; }
      last = 0; // at rest: nothing runs
      if (!carry) el.classList.remove('is-carried');
      land();
    }
    /** The lipstick itself has come to its card before its photo: a picture of it waits there in its place. */
    function wait(c) {
      const still = c.land();
      c.rest();
      c.fly = c.land = c.rest = null;
      if (!still) { leave(); return; }
      c.stand = board(still, c.i);
      c.posed = true;
    }
    /** Back on the stage: the stage's own lipstick is under it to the pixel, and the row goes in one step. */
    function landed(c) {
      el.classList.add('is-off');
      last = fan = fanVel = 0;
      pos = goal;
      leave();
      put();
      if (c.done) c.done();
      requestAnimationFrame(() => { if (!carry) el.classList.remove('is-carried'); });
    }
    const run = () => { if (!raf) raf = requestAnimationFrame(frame); };
    /** No motion wanted: straight there. */
    const settle = () => { if (!calm()) { run(); return; } pos = goal; vel = fanVel = 0; fan = 1; put(); land(); };
    function land() {
      if (!on || drag || nth(goal) === given) return;
      given = nth(goal);
      onPick(MODELS[given].id);
    }

    function open(id, stage) {
      const i = at(id);
      given = i;
      if (on) { if (nth(goal) !== i) { goal += wrap(i - goal); settle(); } return; }
      const turn = carry && nth(goal) === i; // pressed again on its way out: it turns round
      on = true;
      el.classList.remove('is-off');
      el.inert = false;
      if (!turn) {
        leave();
        pos = goal = i;
        vel = fan = fanVel = last = 0;
      }
      measure();
      late = !!stage && !calm();
      shut = wait && !calm() && !beside() ? { since: 0 } : null;
      if (late) send(stage, i, 0); else { leave(); el.classList.remove('is-carried'); }
      put();
      scramble();
      settle();
    }
    function close(stage, done) {
      if (!on) return;
      on = false;
      drag = shut = null;
      el.classList.remove('is-dragging');
      el.inert = true;
      if (stage && !calm()) { late = true; send(stage, nth(goal), 1, done); run(); return; }
      leave();
      el.classList.remove('is-carried');
      el.classList.add('is-off', 'is-going'); // is-going: the row that was up, while it goes (css/editor.css, rowGo)
      setTimeout(() => el.classList.remove('is-going'), 520);
      if (done) done();
    }
    async function photo(id, url, old) {
      const i = at(id), c = cards[i], turn = ++c.turn;
      if (!url) {
        c.fresh = false;
        if (live) { c.looks.forEach((look) => look.replaceChildren()); c.el.classList.add('is-blank'); } else c.looks[0].replaceChildren(); // grey until its new photo is there
        return;
      }
      // a photo comes in from the edge in its blurred look, which may be a moment late; no frame waits for it
      const src = [].concat(url);
      const imgs = c.looks.map((look, j) => (old && !j ? null : src[j] && src[j].getContext ? Object.assign(src[j], { className: 'is-made' }) : CL.h(j && src[j] ? 'img.is-made' : 'img', { alt: '', draggable: 'false', decoding: j < 2 ? 'sync' : 'async', src: src[j] || src[0] })));
      // a picture the browser would not decode ahead (it happens on a busy machine) is shown as soon as it has loaded
      if (imgs[1].decode) try { await imgs[1].decode(); } catch (e) {
        const there = await new Promise((r) => { const img = imgs[1]; if (img.complete) r(img.naturalWidth > 0); else { img.onload = () => r(true); img.onerror = () => r(false); } });
        if (!there) return false;
      }
      if (turn !== c.turn) return true;
      const held = carry && carry.i === i; // the lipstick stands over it: the photo is there at once, and it gives way
      // a card that was not there at all (.is-bare) comes in whole, its paper with its photo
      const whole = !held && on && !calm() && !c.mid && c.el.classList.contains('is-blank') && el.classList.contains('is-bare');
      c.fresh = !old;
      if (!held || !old) c.el.classList.remove('is-blank');
      if (whole) c.pics.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease' });
      imgs.forEach((img, j) => {
        if (!img) return;
        const under = [...c.looks[j].children], bare = () => under.forEach((n) => { n.remove(); if (n.getContext) n.width = 0; }); // (its memory is free at once)
        c.looks[j].append(img);
        if (held || whole || calm() || !on) bare();
        else img.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease' }).onfinish = bare;
      });
      if (held && on) run();
      return true;
    }
    const order = (id) => { const mid = on ? nth(goal) : at(id); return MODELS.map((m, i) => [Math.abs(wrap(i - mid)), m.id]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); };
    const still = (loose) => (on ? (!raf || nearly) && !drag && (loose || !coding) : null);
    async function warm() {
      const frames = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const idle = () => !on && !carry;
      if (!idle()) return;
      el.classList.add('is-warming');
      measure();
      fan = 1;
      for (let i = 0; i < N && idle(); i += 1) { pos = i; put(); await frames(); } // every place: each photo in each of its looks
      el.classList.remove('is-warming');
    }
    function step(n) { if (on && !drag) { shut = null; goal += n; settle(); } }

    /* ---- by hand ---- */
    function down(e) {
      if (!on || e.button !== 0 || drag) return;
      const hit = e.target.closest('.shape-photo');
      drag = { id: e.pointerId, x: e.clientX, last: null, hit: hit ? +hit.dataset.shape : -1, track: [{ t: e.timeStamp, x: e.clientX }] };
      vel = 0;
      shut = null; // the hand has the row now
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
    const ro = new ResizeObserver(() => { if (on || carry) { measure(); put(); } });
    ro.observe(el);
    el.inert = true;

    return { el, open, close, step, land, photo, order, still, waits: () => on && !filled(reach()), warm, dispose() { on = false; carry = null; ro.disconnect(); } };
  };
  CL.shapeCarousel.TALL = TALL;
})(window.CL);
