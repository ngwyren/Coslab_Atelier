/* ==========================================================
   COSLAB Studio — step 01: photos of the customer's lipstick on each of the twelve shapes
   Taken with the 3D view's own renderer (CL.photoBooth, js/render/hq-render.js), beforehand: once the Studio has
   opened and after every change, so they are ready when the step opens. That is done off the page, by a worker: a
   shape that has no photo at all yet gets it at once, another one as soon as nothing on the stage moves. Where the
   page has to take them itself, each holds it up for about a twentieth of a second, so it waits until nothing is
   pressed and the pointer rests, and no view is turning. The photo of the shape the lipstick has comes first, a third of a second after the change; a
   kind of surface the camera has not seen yet a little later (its first photo takes up to half a second); the
   other shapes after a second. In the step, photos are taken only while the row is at rest (while it moves only those
   that fill an empty place in sight; one that may take long not before the caption has settled either), with a pause between two for the hand. Each stands in the middle of its photo, at its true size. Until the first ones are there, the
   row shows the empty containers (assets/models/photos), or nothing (stock: the Studio's own row, whose others
   come out only with their photos: shape-carousel.js, wait).

   The same serves the row of sizes of a box on its own, with a camera of its own (js/studio/box-stage.js).

   CL.studio.shapePhotos({ wear, show, order, still, waits, busy, camera, kind, stock, live }) → { want, later, hurry, shot, dispose }
     wear(id)      the design on a shape: { design, front }; front: seen straight on
     camera(w, h, card)  another camera than the lipstick's: resolves { shoot(id) → a canvas, or a list of them (it and its
                   three looks beside the middle one, for a card `card` px wide: CL.booth.beside), dispose() }
     kind(id)      what its first photo is slow for, as a text (the lipstick's: its kind of surface)
     stock(id)     the photo a shape has until its own is taken, or null (the empty container)
     live          the camera is quick and never holds the page up: every change is on all the photos a moment later, on phones too
     show(id, url, old) puts a photo in the row, or its four looks in a list (CL.shapeCarousel, photo) (null: the one there no longer shows the lipstick as it is, and goes:
                   the row never opens with a look of before; once open it keeps that one until the new one is there. old: nor does this one). May resolve false: the picture could not be shown
     order()       the shapes, the one in the middle first
     still(loose)  null while the step is closed, else whether the row is at rest
     waits()       the row is open and a place in sight has no photo: it is taken at once, even while the row moves (any place, if left out)
     busy()        something on the stage is moving by itself: no photo now
     want(key)     what the lipstick looks like now, as a text: photos of another look are taken again. A promise: all
                   are there
     later(fn)     calls fn once nothing has been pressed for a moment. Not on phones: there the photos of a new
                   look wait for the step (but `live`)
     hurry()       the pointer is on the step's button: what later() still has to call is called now (eager)
     shot(id)      what the lipstick's own camera takes of a shape: { design, opts } (CL.photoBooth, CL.shotPose)
   ========================================================== */
(function (CL) {
  CL.studio = CL.studio || {};

  // ms without a press, a key or the wheel before a photo is taken beforehand: of the shape the lipstick has, of
  // that shape in a kind of surface new to the camera, of the other shapes; and how long the pointer has rested
  const SOON = 350, SLOW = 600, REST = 1000, PAUSE = 150;
  const AGAIN = 500; // … before photos are taken again of a lipstick that has one: fonts and colours are tried one after another
  const LIVE = 100; // … before a `live` camera takes them all
  const BREATH = 90; // ms between two photos the page takes in the step
  const HANDS = ['pointerdown', 'pointermove', 'wheel', 'keydown'];
  const PAPER = ['#ffffff', '#ebebea']; // the wall of the 3D stage, the middle and the corners (css: .studio-wall, .shape-step.is-own)
  const MIDDLE = 0.6627 / 2; // half the tallest one's height in the photo, as a share of the photo's (shape-carousel.js)

  CL.studio.shapePhotos = ({ wear, show, order, still, waits = () => still() !== null, busy = () => false, camera, kind, stock = CL.models.photo, live }) => {
    const small = matchMedia('(hover: none) and (pointer: coarse)').matches;
    const W = innerWidth < 760 ? 720 : 900, H = (W * 4) / 3;
    const tallest = Math.max(...CL.models.MODELS.map((m) => m.h));
    const have = {}, urls = {}, failed = {}; // by shape: the look on its photo, the photo, how often it could not be shown
    let key = null, running = null, known = false, gone = false, timer = 0, touched = performance.now(), held = touched;
    let pending = null; // what later() still has to call
    let booth = null; // kept for the next look; not on a phone, whose graphics memory is small
    // what a look is made of, its colours left out: the first photo of each is slow (the graphics card is taught it)
    const seen = new Set(), made = (d) => JSON.stringify([d.parts, (d.layers || []).map((l) => [l.part, l.type])]).replace(/#[0-9a-f]{3,8}\b/gi, '#').replace(/"pantone":"[^"]*"/g, '') + ['cap', 'base'].some((k) => CL.pantone.metalOf(d.parts[k]));
    // the lipstick's own camera, and what it takes of a shape
    const shot = (id) => {
      const { design, front } = wear(id), size = CL.models.getModel(id).h / tallest;
      // lift: a shorter one would stand on the tallest one's line, so it is raised to the middle
      return { design, opts: { backdrop: PAPER, fill: 0.66, size, lift: MIDDLE * (1 - size), yaw: front ? 0 : undefined } };
    };
    /** The page is not held up by a photo. */
    const free = camera ? () => !!live : () => (booth ? booth.away : CL.photoBooth.away);
    const card = small ? 0.62 * innerWidth : 430; // how wide the middle card is, about
    camera = camera || (async (w, h) => {
      const b = await CL.photoBooth(w, h, card);
      return { get away() { return b.away; }, shoot(id, rest) { const { design, opts } = shot(id); return b.shoot(design, Object.assign(opts, { rest })); }, dispose: b.dispose };
    });
    kind = kind || ((id) => made(wear(id).design));
    const quick = () => { const id = order()[0]; return !!booth && !!id && seen.has(kind(id)); };
    // touched: the pointer moved too. held: something was pressed, dragged, typed or scrolled
    const touch = (e) => { touched = performance.now(); if (e.type !== 'pointermove' || e.buttons) held = touched; };
    HANDS.forEach((e) => addEventListener(e, touch, { capture: true, passive: true }));

    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const missing = () => order().filter((id) => have[id] !== key);
    /** Waits until a photo holds nothing up. `first()`: it is the one in the middle. */
    async function quiet(first) {
      const ready = () => {
        if (gone) return true;
        if (CL.Preview3D && CL.Preview3D.hold) return false; // a window is open over the Studio
        const rest = still(free() || quick()), now = performance.now(), next = missing()[0];
        if (free() && next && !urls[next] && ((!live && !known) || waits())) return true; // its place is empty
        if (rest !== null) return rest;
        if (document.hidden) return false;
        if (free()) return !busy();
        return now - held > (first() ? (quick() ? SOON : SLOW) : REST) && now - touched > PAUSE && !busy();
      };
      // after a press it is looked at a moment later: a step that is opening is open by then
      do await wait(still() === null && !free() && performance.now() - held < 500 ? 60 : 16); while (!ready());
    }
    const drop = (list) => list.forEach((u) => { if (!u.getContext) URL.revokeObjectURL(u); });
    async function filed(shot) {
      const files = Array.isArray(shot) ? shot : [await new Promise((r) => shot.toBlob(r, 'image/jpeg', 0.92))]; // (a JPEG is made several times sooner)
      if (!files[0]) throw new Error('no picture');
      const url = files.map((f) => URL.createObjectURL(f)), img = new Image();
      img.src = url[0];
      try { await img.decode(); } catch (e) { /* the row waits for it itself */ }
      return url;
    }
    /** The picture is encoded and decoded off the page's own thread, while the next one is taken. Canvases with their looks are shown
     *  as they are: that took five times as long as drawing them. */
    async function develop(shot, id, look) {
      const url = shot[0] && shot[0].getContext ? shot : await filed(shot);
      if (gone || look !== key) { drop(url); return; }
      if ((await show(id, url)) === false && (failed[id] = (failed[id] || 0) + 1) < 3) { drop(url); return; } // taken again
      if (urls[id]) drop(urls[id]);
      urls[id] = url;
      have[id] = look;
    }
    async function run() {
      let taken = {}, last = null; // shape → the look being developed
      try {
        while (!gone) {
          const left = () => missing().filter((id) => taken[id] !== key);
          if (!left().length) {
            await last;
            if (!missing().length) { known = true; break; }
            taken = {}; // the look changed meanwhile
            continue;
          }
          const first = () => left()[0] === order()[0];
          await quiet(first);
          const id = left()[0];
          if (gone || !id) continue;
          // Taken by the page, the first photo is three long pieces of work: the 3D library arrives, the camera is set up, and the
          // graphics card learns what a lipstick is made of (a kind of surface at a time). Each gets a moment of
          // rest of its own: in one go they held the page for a second and more on a first visit.
          if (!booth) {
            if (!free() && !window.THREE && CL.loadThree) { await CL.loadThree().catch(() => {}); continue; }
            booth = await camera(W, H, card);
            continue;
          }
          const look = key, what = kind(id);
          const shot = await booth.shoot(id, () => quiet(first));
          taken[id] = look;
          seen.add(what);
          // one photo that fails does not end the others
          last = Promise.all([last, develop(shot, id, look).catch((e) => console.warn('Shape photo:', id, e))]);
          await wait(still() === null || free() ? 0 : BREATH);
        }
      } catch (e) { console.warn('Shape photos:', e); }
      if (booth && ((small && !live) || gone)) { booth.dispose(); booth = null; }
      running = null;
    }

    order().forEach((id) => show(id, stock(id), true));

    return {
      want(now) {
        if (now !== key) {
          key = now;
          order().forEach((id) => {
            if (have[id] === key || still() !== null || !urls[id]) return; // it is there still, or stays until the new one is
            show(id, null);
            drop(urls[id]);
            delete urls[id];
            delete have[id];
          });
        }
        return (running = running || run());
      },
      later(fn) {
        clearTimeout(timer);
        if (small && !live) return;
        pending = fn;
        const look = () => {
          if (gone) return;
          const now = performance.now(), left = live ? LIVE - now + held : urls[order()[0]] ? Math.max(AGAIN - now + held, PAUSE - now + touched) : SOON - now + held;
          if (left > 0) timer = setTimeout(look, left + 20); else { pending = null; fn(); }
        };
        timer = setTimeout(look, live ? LIVE : SOON);
      },
      hurry() {
        if (!booth || (small && !live) || !pending) return; // a camera still to be set up would hold the press itself up
        clearTimeout(timer);
        const fn = pending;
        pending = null;
        fn();
      },
      shot,
      dispose() {
        gone = true;
        clearTimeout(timer);
        HANDS.forEach((e) => removeEventListener(e, touch, { capture: true }));
        Object.values(urls).forEach(drop);
        if (booth && !running) { booth.dispose(); booth = null; }
      },
    };
  };
})(window.CL);
