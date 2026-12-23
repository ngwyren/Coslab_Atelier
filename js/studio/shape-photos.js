/* ==========================================================
   COSLAB Studio — step 01: photos of the customer's lipstick on each of the twelve shapes
   Taken here with the 3D view's own renderer (CL.photoBooth, js/render/hq-render.js), about a twentieth of a second
   each: beforehand while nobody touches anything, so they are ready when the step opens, and in the step only
   while the row is at rest. Each stands in the middle of its photo, at its true size. Until the first ones are there, the row shows
   the empty containers (assets/models/photos).

   CL.studio.shapePhotos({ wear, show, order, still }) → { want, later, dispose }
     wear(id)      the design on a shape: { design, front }; front: seen straight on
     show(id, url, old) puts a photo in the row (null: the one there no longer shows the lipstick as it is; old: nor
                   does this one)
     order()       the shapes, the one in the middle first
     still()       null while the step is closed, else whether the row is at rest
     want(key)     what the lipstick looks like now, as a text: photos of another look are taken again. A promise: all
                   are there
     later(fn)     calls fn once nothing has been touched for a while. Not on phones: there the photos of a new
                   look wait for the step
   ========================================================== */
(function (CL) {
  CL.studio = CL.studio || {};

  const QUIET = 2000; // ms without a touch before a photo is taken beforehand
  const HANDS = ['pointerdown', 'pointermove', 'wheel', 'keydown'];
  const PAPER = '#f5f4f2'; // of the empty containers' photos too (tools/render/render.js)
  const MIDDLE = 0.6627 / 2; // half the tallest one's height in the photo, as a share of the photo's (shape-carousel.js)

  CL.studio.shapePhotos = ({ wear, show, order, still }) => {
    const small = matchMedia('(hover: none) and (pointer: coarse)').matches;
    const W = innerWidth < 760 ? 720 : 900, H = (W * 4) / 3;
    const tallest = Math.max(...CL.models.MODELS.map((m) => m.h));
    const have = {}, urls = {}; // by shape: the look on its photo, the photo
    let key = null, running = null, gone = false, timer = 0, touched = performance.now();
    let booth = null; // kept for the next look; not on a phone, whose graphics memory is small
    const touch = () => { touched = performance.now(); };
    HANDS.forEach((e) => addEventListener(e, touch, { capture: true, passive: true }));

    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const missing = () => order().filter((id) => have[id] !== key);
    async function quiet() {
      const free = () => gone || (still() === null ? performance.now() - touched > QUIET && !document.hidden : still());
      do await wait(still() === null ? 60 : 16); while (!free());
    }
    /** The picture is encoded and decoded off the page's own thread, while the next one is taken. */
    async function develop(canvas, id, look) {
      const blob = await new Promise((r) => canvas.toBlob(r, 'image/webp', 0.92));
      const url = URL.createObjectURL(blob), img = new Image();
      img.src = url;
      await img.decode();
      if (gone || look !== key) { URL.revokeObjectURL(url); return; }
      show(id, url);
      if (urls[id]) URL.revokeObjectURL(urls[id]);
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
            if (!missing().length) break;
            taken = {}; // the look changed meanwhile
            continue;
          }
          await quiet();
          const id = left()[0];
          if (gone || !id) continue;
          booth = booth || await CL.photoBooth(W, H);
          const look = key, { design, front } = wear(id);
          const size = CL.models.getModel(id).h / tallest;
          // lift: a shorter one would stand on the tallest one's line, so it is raised to the middle
          const canvas = await booth.shoot(design, { backdrop: PAPER, fill: 0.66, size, lift: MIDDLE * (1 - size), yaw: front ? 0 : undefined });
          taken[id] = look;
          const before = last;
          last = Promise.all([before, develop(canvas, id, look)]);
          await wait(0);
        }
      } catch (e) { console.warn('Shape photos:', e); }
      if (booth && (small || gone)) { booth.dispose(); booth = null; }
      running = null;
    }

    order().forEach((id) => show(id, CL.models.photo(id), true));

    return {
      want(now) {
        if (now !== key) {
          key = now;
          order().forEach((id) => show(id, have[id] === key ? urls[id] : null));
        }
        return (running = running || run());
      },
      later(fn) {
        clearTimeout(timer);
        if (small) return;
        const look = () => { if (gone) return; const left = QUIET - (performance.now() - touched); if (left > 0) timer = setTimeout(look, left + 20); else fn(); };
        timer = setTimeout(look, QUIET);
      },
      dispose() {
        gone = true;
        clearTimeout(timer);
        HANDS.forEach((e) => removeEventListener(e, touch, { capture: true }));
        Object.values(urls).forEach((u) => URL.revokeObjectURL(u));
        if (booth && !running) { booth.dispose(); booth = null; }
      },
    };
  };
})(window.CL);
