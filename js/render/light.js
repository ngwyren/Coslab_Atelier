/* ==========================================================
   COSLAB — the studio light of the HQ render, worked out from a photo studio's panorama (assets/hdri)
   Plain sums over half a million pixels, which held the page for a third of a second as the Render window opened.
   So they are done in the worker that reads the files (js/render/parsers.js, 'light'), or here where it cannot run.

   CL.light.studio(src, { turn, level, warm, facing }) → a light      src: the panorama as parsers.js reads it
   CL.light.plain(facing) → a light with no picture: for when that cannot be loaded
     turn, level, warm   the look's own (LOOKS, js/render/hq-render.js); facing: the camera's angle
     a light: { w, h, data, tables, floor }
       data     the panorama for the tracer: half floats, rows from the ground up to straight overhead
       tables   { marginal, conditional, sum }: where in it the light is, for the tracer's rays (its own
                updateFrom made them on the page: see "COSLAB patch" in vendor/pathtracer)
       floor    what it throws on the floor (floorLight)
   ========================================================== */
(function (scope) {
  'use strict';
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), { PI } = Math;

  // Dark flags: to the left and right, out of frame, the wall gives off much less light (as black
  // cards do in a studio). A white part then gets a darker edge and clear plastic a darker rim,
  // which is what lets either be read against a light backdrop. FLAG is the light the wall keeps
  // there; between the two angles (from straight behind the product, radians) it fades down to it.
  // Kept fairly light: darker flags showed as black arcs on the rounded rim of a clear cap.
  const FLAG = 0.7, FLAG_FROM = 0.5, FLAG_TO = 1.15;
  const flag = (a) => { const t = clamp((a - FLAG_FROM) / (FLAG_TO - FLAG_FROM), 0, 1); return 1 - (1 - FLAG) * t * t * (3 - 2 * t); };

  // The backdrop's wall: how far behind the product it stands and how high it is (in tube heights),
  // and how much of the circle it takes.
  const SWEEP = { rad: 5, wall: 2.5, span: PI * 1.1 };

  /** How much light a panorama throws on a level floor: { all } as one brightness (1 = an even sky
   *  of brightness 1) and { rgb } for each colour. Given the camera's angle, the part of the panorama
   *  that the backdrop wall hides is left out, and { wall } says how much of the sky that is. */
  function floorLight(data, w, h, facing) {
    const s = [0, 0, 0], top = Math.atan(SWEEP.wall / SWEEP.rad), edge = Math.cos(PI - SWEEP.span / 2);
    // by column: the (flagged) glow of the wall where it is in the way, else 0
    const glow = new Float64Array(w);
    if (facing != null) for (let x = 0; x < w; x++) {
      const c = Math.cos(((x + 0.5) / w) * PI * 2 - PI - (PI / 2 - facing));
      if (c < edge) glow[x] = flag(Math.acos(clamp(-c, -1, 1)));
    }
    let wall = 0;
    for (let y = h >> 1; y < h; y++) {
      const up = ((y + 0.5) / h - 0.5) * PI, k = Math.sin(up) * Math.cos(up), low = up < top;
      for (let x = 0; x < w; x++) {
        if (low && glow[x]) { wall += k * glow[x]; continue; }
        const i = (y * w + x) * 4;
        s[0] += data[i] * k; s[1] += data[i + 1] * k; s[2] += data[i + 2] * k;
      }
    }
    const unit = (2 * PI) / (w * h), rgb = s.map((v) => v * unit);
    return { all: 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2], rgb, wall: wall * unit };
  }

  /** One soft light from above, on the camera's left: it is what throws the light, soft-edged
   *  shadow beside the product. It stands high, so the sides of a container never mirror it.
   *  Its strength is a set share of the light the panorama itself throws on the floor. */
  const KEY_UP = 0.96, KEY_SIDE = 1.0, KEY_SOFT = [0.2, 0.5], KEY_SHARE = 0.35; // radians, and its share
  function addKey(data, w, h, facing) {
    const sky = floorLight(data, w, h).all, cE = Math.cos(KEY_UP), sE = Math.sin(KEY_UP), c0 = Math.cos(KEY_SOFT[0]), c1 = Math.cos(KEY_SOFT[1]);
    const lobe = new Float32Array(w * h), side = new Float64Array(w);
    for (let x = 0; x < w; x++) side[x] = Math.cos(((x + 0.5) / w) * PI * 2 - PI - (PI / 2 - facing) - KEY_SIDE); // the angle from the camera, positive = left
    let own = 0;
    for (let y = h >> 1; y < h; y++) { // the half that is overhead
      const up = ((y + 0.5) / h - 0.5) * PI, cu = Math.cos(up), su = Math.sin(up);
      for (let x = 0; x < w; x++) {
        const t = clamp((cu * cE * side[x] + su * sE - c1) / (c0 - c1), 0, 1);
        if (!t) continue;
        const v = t * t * (3 - 2 * t); // full in the middle, fading to nothing at its edge
        lobe[y * w + x] = v;
        own += v * su * cu;
      }
    }
    own *= (2 * PI) / (w * h); // what the lobe throws on the floor at strength 1
    const k = own > 0 ? (KEY_SHARE * sky) / own : 0;
    for (let i = 0; i < lobe.length; i++) {
      if (!lobe[i]) continue;
      const v = lobe[i] * k, j = i * 4;
      data[j] += v; data[j + 1] += v; data[j + 2] += v;
    }
  }

  const f32 = new Float32Array(1), bits = new Uint32Array(f32.buffer);
  /** A number of light as a half float (0 … 65504; below 1/16384 it is nothing). */
  const half = (v) => { if (v < 6.104e-5) return 0; f32[0] = Math.min(v, 65504); return (bits[0] - 0x38000000) >> 13; };

  /** Rows and, in each row, columns by how much of the light has gone by: a random number read in them lands on a bright place
   *  as often as it is bright. */
  function tablesOf(data, w, h) {
    const marginal = new Uint16Array(h), conditional = new Uint16Array(w * h), rows = new Float64Array(h), gone = new Float64Array(w);
    let sum = 0;
    for (let y = 0; y < h; y++) {
      let row = 0;
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        row += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
        gone[x] = row;
      }
      for (let x = 0, at = 0; x < w; x++) {
        while (at < w - 1 && gone[at] < ((x + 1) / w) * row) at++;
        conditional[y * w + x] = half((at + 0.5) / w);
      }
      rows[y] = sum += row;
    }
    for (let y = 0, at = 0; y < h; y++) {
      while (at < h - 1 && rows[at] < ((y + 1) / h) * sum) at++;
      marginal[y] = half((at + 0.5) / h);
    }
    return { marginal, conditional, sum };
  }

  const made = (data, w, h, facing) => ({ w, h, floor: floorLight(data, w, h, facing), tables: tablesOf(data, w, h), data: Uint16Array.from(data, half) });

  /** Plain studio light (no file needed): an even, soft sky, a little brighter overhead. */
  function plain(facing) {
    const w = 128, h = 64, data = new Float32Array(w * h * 4);
    for (let y = 0; y < h; y++) {
      const l = 1.12 + 0.12 * Math.sin(Math.max(((y + 0.5) / h - 0.5) * PI, 0));
      for (let x = 0; x < w; x++) data.set([l, l, l, 1], (y * w + x) * 4);
    }
    addKey(data, w, h, facing);
    return made(data, w, h, facing);
  }

  const LEVEL = 0.95; // first rough levelling of a studio picture (sets where lamps are capped)
  const TONE = 1.0; // average light every look is scaled to: the shared, bright tone
  const GREY = 0.75; // how much of the studio's own colour cast is removed (a little warmth stays)
  const WARM = [1.01, 1, 0.975]; // warm looks: how much each colour of the light is turned (its brightness stays)

  /** Studio light for one look, turned to keep its place relative to the camera.
   *  The picture is levelled to one overall brightness, its colour cast is mostly taken out (so
   *  Pantone colours stay true) and bare lamps are capped (no sparkle noise).
   *  It is hung upside down on purpose: the file's first row (the studio ceiling) goes in as the
   *  renderer's ground row. The studio's floor, one broad and even bounce, becomes the light from
   *  above, and the lamps end up below the set, where the floor hides them. That is what gives the
   *  soft, streak-free light; the right way up, bare lamps mirror in every glossy cap. */
  function studio({ w, h, rgb }, { turn, level = 1, warm, facing = 0 }) {
    const data = new Float32Array(w * h * 4), lum = new Float32Array(w * h);
    const cos = Float64Array.from({ length: h }, (_, y) => Math.cos((0.5 - (y + 0.5) / h) * PI)); // how much of the sky a row is
    let sum = 0, wt = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 3, l = 0.2126 * rgb[o] + 0.7152 * rgb[o + 1] + 0.0722 * rgb[o + 2];
      lum[y * w + x] = l; sum += Math.min(l, 50) * cos[y]; wt += cos[y];
    }
    // level by the room, not by its lamps: average again with everything far above the first average held down
    const m0 = sum / wt || 1;
    let s2 = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) s2 += Math.min(lum[y * w + x], m0 * 2) * cos[y];
    const gain = LEVEL / (s2 / wt || 1), cap = LEVEL * 14;
    // the camera sits at panorama angle (PI/2 - facing); bring the look's own front there
    const shift = Math.round(((turn - (PI / 2 - facing)) / (PI * 2)) * w);
    let green = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const sx = (((x + shift) % w) + w) % w, o = (y * w + sx) * 3, i = (y * w + x) * 4;
      const l = lum[y * w + sx], s = gain * (l * gain > cap ? cap / (l * gain) : 1);
      for (let c = 0; c < 3; c++) data[i + c] = s * (l * GREY + rgb[o + c] * (1 - GREY));
      data[i + 3] = 1;
      green += data[i + 1] * cos[y];
    }
    // same tone in every studio: scale so the total light of the room, lamps included, is equal
    // (that is what sets the brightness of the backdrop); only highlights and shadow then differ
    const tone = (TONE * level) / (green / wt || 1), scale = (k) => { for (let i = 0; i < data.length; i += 4) { data[i] *= k[0]; data[i + 1] *= k[1]; data[i + 2] *= k[2]; } };
    scale([tone, tone, tone]);
    addKey(data, w, h, facing);
    // a warm look: the light itself turns warm (the floor is balanced against the light's colour, so the
    // backdrop still shows one colour)
    if (warm) scale(WARM);
    return made(data, w, h, facing);
  }

  (scope.CL = scope.CL || {}).light = { studio, plain, flag, SWEEP };
})(self);
