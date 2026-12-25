/* ==========================================================
   COSLAB — High quality render (path tracing in the browser)
   The same container meshes as the live 3D view, traced like an offline renderer
   (Blender Cycles / Cinema 4D style): real refraction through the clear acrylic,
   a lacquered top coat on gloss parts, studio softboxes and soft floor shadows.
   Runs on its own copy of three.js (vendor/pathtracer: three r162, three-mesh-bvh 0.7.8,
   three-gpu-pathtracer 0.0.23, all MIT) so the live view keeps its own version.
   ========================================================== */
(function (CL) {
  let mods = null;
  // The second three.js copy is on purpose (see above); hide the global copy's marker while the
  // modules load so three does not warn about "multiple instances", then put it back.
  const load = () => (mods = mods || (() => {
    const prev = window.__THREE__;
    delete window.__THREE__;
    return Promise.all([
      import(new URL('vendor/pathtracer/three.module.js', document.baseURI).href),
      // ?v=: the copy here is patched (NaN test that survives Safari's GPU, see the file); a phone
      // holding the unpatched one rendered clear and glossy parts black
      import(new URL('vendor/pathtracer/three-gpu-pathtracer.module.js?v=2', document.baseURI).href),
      import(new URL('vendor/pathtracer/Pass.js', document.baseURI).href),
      import(new URL('vendor/pathtracer/three-mesh-bvh.module.js', document.baseURI).href),
    ]).finally(() => { if (prev === undefined) delete window.__THREE__; else window.__THREE__ = prev; })
      .then(([T, PT, Pass, BVH]) => ({ T, PT, Pass, BVH }))
      // a load that failed (a dropped connection) is tried again by the next render
      .catch((e) => { mods = null; throw e; });
  })());

  /** The path tracer's BVH, built in a worker (js/render/bvh-worker.js) so the page does not freeze
   *  while it is made (a second or more on a phone). Same interface as three-mesh-bvh's own worker. */
  let bvhWorker = null;
  function bvhBuilder(T, BVH) {
    if (bvhWorker) return bvhWorker;
    const worker = new Worker(new URL('js/render/bvh-worker.js', document.baseURI).href, { type: 'module' });
    const waiting = new Map();
    let next = 0;
    worker.onmessage = ({ data }) => {
      const job = waiting.get(data.id);
      if (!job) return;
      waiting.delete(data.id);
      if (data.error) return job.reject(new Error(data.error));
      const bvh = BVH.MeshBVH.deserialize({ roots: data.roots, indirectBuffer: data.indirectBuffer, index: null }, job.geometry, { setIndex: false });
      job.geometry.boundingBox = bvh.getBoundingBox(new T.Box3());
      job.resolve(bvh);
    };
    // a browser that cannot run module workers: every waiting build fails, and the next render builds in place
    worker.onerror = (e) => { e.preventDefault(); waiting.forEach((j) => j.reject(new Error('BVH worker unavailable'))); waiting.clear(); bvhWorker = null; worker.terminate(); };
    bvhWorker = {
      generate(geometry, options = {}) {
        const id = next++;
        const index = geometry.index ? geometry.index.array.slice() : null;
        const opts = Object.assign({}, options, { onProgress: null, groups: geometry.groups.map((g) => ({ ...g })) });
        delete opts.onProgress;
        return new Promise((resolve, reject) => {
          waiting.set(id, { geometry, resolve, reject });
          worker.postMessage({ id, position: geometry.attributes.position.array.slice(), index, options: opts });
        });
      },
    };
    return bvhWorker;
  }


  /** Lighting looks: real photo-studio panoramas (HDRI, CC0 from Poly Haven). Each render uses one
   *  (opts.look, or the one that goes with the backdrop chosen for the product, see SETS), so a set of pictures does not repeat the same
   *  highlights. Four studios with neutral light, and two more turned the other way round with
   *  warm light and a cream backdrop (warm: true), all levelled to one brightness.
   *  turn: which part of the studio faces the camera (radians); level: fine trim of
   *  its brightness so every look gives the same tone. */
  const LOOKS = {
    studioA: { file: 'studio_small_05', turn: 0, level: 1 },
    studioB: { file: 'studio_small_06', turn: 0, level: 0.68 },
    studioC: { file: 'studio_small_08', turn: 0, level: 1.08 },
    studioD: { file: 'studio_small_09', turn: 0, level: 0.95 },
    studioE: { file: 'studio_small_05', turn: Math.PI, level: 1, warm: true },
    studioF: { file: 'studio_small_08', turn: Math.PI, level: 1.08, warm: true },
  };

  const hdris = new Map(); // file -> Promise<{ w, h, rgb }>
  const loadHDR = (file) => {
    if (!hdris.has(file)) {
      // read off the page (js/render/parsers.js): here it held the page about 0.1 s
      const job = CL.parseFile('hdr', `assets/hdri/${file}.hdr`);
      job.catch(() => hdris.delete(file));
      hdris.set(file, job);
    }
    return hdris.get(file);
  };

  // Dark flags: to the left and right, out of frame, the wall gives off much less light (as black
  // cards do in a studio). A white part then gets a darker edge and clear plastic a darker rim,
  // which is what lets either be read against a light backdrop. FLAG is the light the wall keeps
  // there; between the two angles (from straight behind the product, radians) it fades down to it.
  // Kept fairly light: darker flags showed as black arcs on the rounded rim of a clear cap.
  const FLAG = 0.7, FLAG_FROM = 0.5, FLAG_TO = 1.15;
  const flag = (a) => { const t = CL.clamp((a - FLAG_FROM) / (FLAG_TO - FLAG_FROM), 0, 1); return 1 - (1 - FLAG) * t * t * (3 - 2 * t); };

  // The backdrop's wall: how far behind the product it stands and how high it is (in tube heights),
  // and how much of the circle it takes.
  const SWEEP = { rad: 5, wall: 2.5, span: Math.PI * 1.1 };

  /** How much light a panorama throws on a level floor: { all } as one brightness (1 = an even sky
   *  of brightness 1) and { rgb } for each colour. The renderer reads the rows from the ground
   *  (first) up to straight overhead (last). Given the camera's angle, the part of the panorama
   *  that the backdrop wall hides is left out, and { wall } says how much of the sky that is. */
  const floorLight = (data, W, H, facing) => {
    const s = [0, 0, 0], top = Math.atan(SWEEP.wall / SWEEP.rad), front = Math.PI / 2 - (facing || 0);
    const edge = Math.cos(Math.PI - SWEEP.span / 2);
    let wall = 0;
    for (let y = H >> 1; y < H; y++) {
      const up = ((y + 0.5) / H - 0.5) * Math.PI, k = Math.sin(up) * Math.cos(up);
      for (let x = 0; x < W; x++) {
        if (facing != null && up < top) {
          const c = Math.cos(((x + 0.5) / W) * Math.PI * 2 - Math.PI - front);
          if (c < edge) { wall += k * flag(Math.acos(CL.clamp(-c, -1, 1))); continue; } // the wall is in the way: it counts with its own (flagged) glow
        }
        const i = (y * W + x) * 4;
        s[0] += data[i] * k; s[1] += data[i + 1] * k; s[2] += data[i + 2] * k;
      }
    }
    const unit = (2 * Math.PI) / (W * H), rgb = s.map((v) => v * unit);
    return { all: 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2], rgb, wall: wall * unit };
  };

  /** One soft light from above, on the camera's left: it is what throws the light, soft-edged
   *  shadow beside the product. It stands high, so the sides of a container never mirror it.
   *  Its strength is a set share of the light the panorama itself throws on the floor. */
  const KEY_UP = 0.96, KEY_SIDE = 1.0, KEY_SOFT = [0.2, 0.5], KEY_SHARE = 0.35; // radians, and its share
  function addKey(data, W, H, facing) {
    const front = Math.PI / 2 - facing, sky = floorLight(data, W, H).all;
    const cE = Math.cos(KEY_UP), sE = Math.sin(KEY_UP), c0 = Math.cos(KEY_SOFT[0]), c1 = Math.cos(KEY_SOFT[1]);
    const lobe = new Float32Array(W * H);
    let own = 0;
    for (let y = H >> 1; y < H; y++) { // the half that is overhead (rows run from the ground up)
      const up = ((y + 0.5) / H - 0.5) * Math.PI, cu = Math.cos(up), su = Math.sin(up);
      for (let x = 0; x < W; x++) {
        const rel = ((x + 0.5) / W) * Math.PI * 2 - Math.PI - front; // angle from the camera, positive = left
        const t = CL.clamp((cu * cE * Math.cos(rel - KEY_SIDE) + su * sE - c1) / (c0 - c1), 0, 1);
        if (!t) continue;
        lobe[y * W + x] = t * t * (3 - 2 * t); // full in the middle, fading to nothing at its edge
        own += lobe[y * W + x] * su * cu;
      }
    }
    own *= (2 * Math.PI) / (W * H); // what the lobe throws on the floor at strength 1
    const k = own > 0 ? (KEY_SHARE * sky) / own : 0;
    for (let i = 0; i < lobe.length; i++) {
      if (!lobe[i]) continue;
      const v = lobe[i] * k, j = i * 4;
      data[j] += v; data[j + 1] += v; data[j + 2] += v;
    }
  }

  const panorama = (T, data, W, H, facing) => {
    const tex = new T.DataTexture(data, W, H, T.RGBAFormat, T.FloatType);
    tex.mapping = T.EquirectangularReflectionMapping;
    tex.minFilter = tex.magFilter = T.LinearFilter;
    tex.needsUpdate = true;
    tex.userData.floor = floorLight(data, W, H, facing); // the set is balanced against it
    return tex;
  };

  /** Plain studio light (no file needed): an even, soft sky, a little brighter overhead. Used when
   *  the studio picture cannot be loaded. */
  function plainEnv(T, facing) {
    const W = 128, H = 64, data = new Float32Array(W * H * 4);
    for (let y = 0; y < H; y++) {
      const up = ((y + 0.5) / H - 0.5) * Math.PI; // rows run from the ground to straight overhead
      const l = 1.12 + 0.12 * Math.sin(Math.max(up, 0));
      for (let x = 0; x < W; x++) {
        const i = (y * W + x) * 4;
        data[i] = data[i + 1] = data[i + 2] = l;
        data[i + 3] = 1;
      }
    }
    addKey(data, W, H, facing);
    return panorama(T, data, W, H, facing);
  }

  /** Studio light for one look, as an HDR panorama turned to keep its place relative to the camera.
   *  The picture is levelled to one overall brightness, its colour cast is mostly taken out (so
   *  Pantone colours stay true) and bare lamps are capped (no sparkle noise).
   *  It is hung upside down on purpose: the file's first row (the studio ceiling) goes in as the
   *  renderer's ground row. The studio's floor, one broad and even bounce, becomes the light from
   *  above, and the lamps end up below the set, where the floor hides them. That is what gives the
   *  soft, streak-free light; the right way up, bare lamps mirror in every glossy cap. */
  async function studioEnv(T, look, facing = 0) {
    let src;
    try { src = await loadHDR(LOOKS[look].file); } catch (e) { console.warn(e); return plainEnv(T, facing); }
    const { w, h, rgb } = src, data = new Float32Array(w * h * 4);
    const lum = new Float32Array(w * h);
    let sum = 0, wt = 0;
    for (let y = 0; y < h; y++) {
      const k = Math.cos((0.5 - (y + 0.5) / h) * Math.PI);
      for (let x = 0; x < w; x++) {
        const o = (y * w + x) * 3, l = 0.2126 * rgb[o] + 0.7152 * rgb[o + 1] + 0.0722 * rgb[o + 2];
        lum[y * w + x] = l; sum += Math.min(l, 50) * k; wt += k;
      }
    }
    // level by the room, not by its lamps: average again with everything far above the first average held down
    const m0 = sum / wt || 1;
    let s2 = 0;
    for (let y = 0; y < h; y++) {
      const k = Math.cos((0.5 - (y + 0.5) / h) * Math.PI);
      for (let x = 0; x < w; x++) s2 += Math.min(lum[y * w + x], m0 * 2) * k;
    }
    const gain = ENV_LEVEL / (s2 / wt || 1), cap = ENV_LEVEL * 14;
    // the camera sits at panorama angle (PI/2 - facing); bring the look's own front there
    const shift = Math.round(((LOOKS[look].turn - (Math.PI / 2 - facing)) / (Math.PI * 2)) * w);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const sx = (((x + shift) % w) + w) % w, o = (y * w + sx) * 3, i = (y * w + x) * 4;
        const l = lum[y * w + sx], s = gain * (l * gain > cap ? cap / (l * gain) : 1);
        for (let c = 0; c < 3; c++) data[i + c] = s * (l * ENV_GREY + rgb[o + c] * (1 - ENV_GREY));
        data[i + 3] = 1;
      }
    }
    // same tone in every studio: scale so the total light of the room, lamps included, is equal
    // (that is what sets the brightness of the backdrop); only highlights and shadow then differ
    let fl = 0, fw = 0;
    for (let y = 0; y < h; y++) {
      const k = Math.cos((0.5 - (y + 0.5) / h) * Math.PI);
      for (let x = 0; x < w; x++) fl += data[(y * w + x) * 4 + 1] * k;
      fw += k * w;
    }
    const tone = (ENV_TONE * (LOOKS[look].level || 1)) / (fl / fw || 1);
    for (let i = 0; i < data.length; i += 4) { data[i] *= tone; data[i + 1] *= tone; data[i + 2] *= tone; }
    addKey(data, w, h, facing);
    // a warm look: the light itself turns warm (the floor is balanced against the light's colour, so the
    // backdrop still shows one colour)
    const tint = LOOKS[look].warm ? WARM_LIGHT : [1, 1, 1];
    if (LOOKS[look].warm) for (let i = 0; i < data.length; i += 4) { data[i] *= tint[0]; data[i + 1] *= tint[1]; data[i + 2] *= tint[2]; }
    return panorama(T, data, w, h, facing);
  }
  const ENV_LEVEL = 0.95; // first rough levelling of a studio picture (sets where lamps are capped)
  const ENV_TONE = 1.0; // average light every look is scaled to: the shared, bright tone
  const ENV_GREY = 0.75; // how much of the studio's own colour cast is removed (a little warmth stays)

  // Backdrop paper gives off its own even light, so wall and floor show exactly one colour under
  // any studio (a sweep that is only lit goes darker up the wall and to one side). PAPER_SHADOW:
  // round the product the floor takes this share of its light from the studio instead, which is
  // what draws the real, soft shadow.
  const PAPER_SHADOW = 0.75;

  /** The light a surface has to give off to be shown in exactly this colour: the renderer's tone
   *  mapping (Khronos Neutral, which holds bright values back) worked backwards. */
  function paperLight(T, hex) {
    const o = new T.Color(hex), out = Math.max(o.r, o.g, o.b), start = 0.76, d = 1 - start;
    let c = [o.r, o.g, o.b];
    if (out > start) {
      const peak = (d * d) / (1 - Math.min(out, 0.995)) - d + start; // undo the shoulder
      const g = 1 - 1 / (0.15 * (peak - out) + 1); // and the slight pull towards white
      c = c.map((v) => ((v - g * out) / (1 - g)) * (peak / out));
    }
    return new T.Color(c[0] + 0.04, c[1] + 0.04, c[2] + 0.04); // the mapping takes 0.04 off first
  }
  // Warm looks: how much each colour of the light is turned (its brightness stays), and the warm,
  // soft grey-cream the backdrop is shown in. PLAIN_PAPER: the light warm grey of the other looks
  // (a shade under white, so that white parts stand out from it). WHITE_PAPER: the warmer cream
  // put behind a product that is itself white.
  const WARM_LIGHT = [1.01, 1, 0.975], WARM_PAPER = '#e6e3de', PLAIN_PAPER = '#e8e6e2', WHITE_PAPER = '#e5dfd4';

  /** A grey map of values from 0 to 1 (u, v run 0..1), stored so the renderer reads them back as they are. */
  function greyMap(T, w, h, value) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d'), img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const lin = CL.clamp(value((x + 0.5) / w, (y + 0.5) / h), 0, 1);
      const v = Math.round(255 * (lin <= 0.0031308 ? lin * 12.92 : 1.055 * Math.pow(lin, 1 / 2.4) - 0.055));
      img.data.set([v, v, v, 255], (y * w + x) * 4);
    }
    ctx.putImageData(img, 0, 0);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    return map;
  }

  /** Two round maps for the floor: how much studio light it takes (all of its share near the
   *  middle, none towards the rim) and how much it glows by itself (the rest, so that open floor
   *  keeps one tone from the product out to the wall). */
  function floorMaps(T, albedo, share) {
    const lit = (u, v) => { const t = CL.clamp((Math.hypot(u - 0.5, v - 0.5) * 2 - 0.25) / 0.6, 0, 1); return 1 - t * t * (3 - 2 * t); };
    return [greyMap(T, 256, 256, (u, v) => albedo * lit(u, v)), greyMap(T, 256, 256, (u, v) => 1 - share * lit(u, v))];
  }

  // Clear plastic: clear all the way through. Its edges show because of the dark flags (see FLAG).
  const ACRYLIC = { transmission: 1, ior: 1.49, roughness: 0.03, metalness: 0, thickness: 0.3 };
  const FINISH = {
    gloss: { roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.03 },
    satin: { roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.25 },
    matte: { roughness: 0.85 },
    metallic: { roughness: 0.3, metalness: 0.85 },
  };

  /** Geometry from the raw container data (same format the live view reads). */
  function geometry(T, raw) {
    const g = new T.BufferGeometry();
    const n = raw.q.length / 3;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
    for (let i = 0; i < pos.length; i++) pos[i] = raw.q[i] / 200;
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) nor[i * 3 + k] = raw.n[i * 4 + k] / 127;
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.BufferAttribute(nor, 3));
    g.setIndex(new T.BufferAttribute(Uint32Array.from(raw.x), 1));
    return g;
  }

  /** Cuts a geometry at the height Y: [the part below, the part above], each without an index.
   *  Long triangles run across the seam (the bore of the body's neck goes from inside the body up
   *  into the cap in one piece), so sorting whole triangles left them standing in the cap. */
  function cutAt(T, geo, Y) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    const names = Object.keys(g.attributes), src = names.map((n) => g.attributes[n]), P = names.indexOf('position');
    const out = [names.map(() => []), names.map(() => [])]; // below, above: per attribute, flat values
    const vert = (i) => src.map((a) => Array.from(a.array.subarray(i * a.itemSize, (i + 1) * a.itemSize)));
    const lerp = (A, B, t) => A.map((a, j) => a.map((x, k) => x + (B[j][k] - x) * t));
    const push = (side, V) => V.forEach((vals, j) => out[side][j].push(...vals));
    const y = (V) => V[P][1];
    for (let i = 0; i < g.attributes.position.count; i += 3) {
      const tri = [vert(i), vert(i + 1), vert(i + 2)], up = tri.map((V) => y(V) > Y), n = up.filter(Boolean).length;
      if (n === 0 || n === 3) { tri.forEach((V) => push(n ? 1 : 0, V)); continue; }
      // the corner alone on its side first, the winding kept
      const lone = up.findIndex((u) => up.filter((x) => x === u).length === 1);
      const [a, b, c] = [tri[lone], tri[(lone + 1) % 3], tri[(lone + 2) % 3]];
      const ab = lerp(a, b, (Y - y(a)) / (y(b) - y(a))), ac = lerp(a, c, (Y - y(a)) / (y(c) - y(a)));
      const s = up[lone] ? 1 : 0;
      [a, ab, ac].forEach((V) => push(s, V));
      [ab, b, c, ab, c, ac].forEach((V) => push(1 - s, V));
    }
    return out.map((side) => {
      const r = new T.BufferGeometry();
      names.forEach((nm, j) => r.setAttribute(nm, new T.BufferAttribute(new Float32Array(side[j]), src[j].itemSize)));
      return r;
    });
  }

  /** Which ends of a part's gradient are Transparent: [bottom, top]. */
  const clearEnds = (part) => CL.Preview3D.internals.colorsOf(part && part.fill).map((c) => CL.pantone.nearest(c).code === 'Clear');

  /** Clear plastic whose gradient runs from a colour into Transparent: the plastic itself stays
   *  clear, and a thin skin of solid coloured plastic over its outside fades out across the blend
   *  (fully there at the coloured end, gone at the clear end), as in the live view. Light passing
   *  through the clear part is then not tinted (a tinted, half see-through wall turns muddy).
   *  Returns that skin as a mesh, or null for plastic that is clear (or tinted) all over. */
  // The colour thins out along CL.render.clearFade, the one curve shared with the blend bar in the
  // colour panel, the 2D drawing and the live 3D view. Those blend on screen (in display values);
  // this render mixes real light, where half a coat of colour looks paler than half-way on the bar,
  // so the coat is made that much denser (SKIN_GAIN, set by measuring renders against the bar).
  // Over the white lining (see the parts loop) it sits on white as the 2D drawing sits on the page
  // and needs much less (SKIN_LINED, measured against the 2D drawing); in between it goes by the
  // lining's share.
  const SKIN_GAIN = 1.9, SKIN_LINED = 1.6;
  // the white lining's own brightness (it is self-lit, see the parts loop): this keeps dense colour
  // over it as it was with a lit white lining (measured on peach-fizz: within 4 of 255)
  const LINING_GLOW = 0.8;
  // a fading cap's clear plastic: no refraction, a glossy coat for its edges (see the parts loop)
  const CAP_CLEAR = { ior: 1, clearcoat: 1, clearcoatRoughness: 0.03 };
  /* The walls have vertices only near their ends, so anything set per vertex (colour, or a uv that
     already holds the blend) was spread evenly over the whole wall, losing the blend's range and
     midpoint. The uv now only says the height, which interpolates exactly, and the blend is baked
     into a map of BLEND_ROWS rows (read at the row centres: the half-row inset). */
  const BLEND_ROWS = 512;
  const inset = (h) => (0.5 + CL.clamp(h, 0, 1) * (BLEND_ROWS - 1)) / BLEND_ROWS;
  /** Map row (greyMap's v, row 0 at the top) → height 0 … 1, the inverse of inset. */
  const rowHeight = (v) => CL.clamp(((1 - v) * BLEND_ROWS - 0.5) / (BLEND_ROWS - 1), 0, 1);
  /** uv.v = inset height along y0 … y1. */
  function heightUV(T, g, y0, y1) {
    const pos = g.attributes.position, uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) { uv[i * 2] = 0.5; uv[i * 2 + 1] = inset((pos.getY(i) - y0) / (y1 - y0)); }
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    return g;
  }
  /** A colour map over the height (rows as in greyMap), colourAt(h) a hex for height 0 … 1. */
  function colourMap(T, colourAt) {
    const c = document.createElement('canvas');
    c.width = 4; c.height = BLEND_ROWS;
    const ctx = c.getContext('2d');
    for (let y = 0; y < BLEND_ROWS; y++) { ctx.fillStyle = colourAt(rowHeight((y + 0.5) / BLEND_ROWS)); ctx.fillRect(0, y, 4, 1); }
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace;
    return map;
  }
  /** The coat's opacity at t (0 the coloured end … 1 the clear end), `open` the share of the lining gone. */
  const skinAlpha = (t, open) => 1 - Math.pow(1 - CL.render.clearFade(t), SKIN_LINED + (SKIN_GAIN - SKIN_LINED) * open);
  /** Height y0 + h (y1 - y0) as the veil reads it: the body's top row stays the body's. */
  const veilY = (key, y0, y1, h) => y0 + h * (y1 - y0) - (key === 'body' ? 0.001 : 0);
  function fadeSkin(T, src, part, y0, y1, finish, tex, key, m, P) {
    const ends = clearEnds(part);
    if (ends[0] === ends[1]) return null;
    const I = CL.Preview3D.internals;
    const g = geometry(T, src);
    const [ra, rb] = I.rangeOf(part.fill);
    heightUV(T, g, y0, y1);
    const pos = g.attributes.position, nor = g.attributes.normal;
    // The body's wall stops just short of the seam (its shoulder turns in under the cap). When the
    // cap is coated too, the body's coat runs on up to the seam and the two coats meet: through the
    // gap a thin light line showed across the colour where the two blends join.
    const capEnds = I.isClear(P.cap) ? clearEnds(P.cap) : [false, false];
    const meet = key === 'body' && capEnds[0] !== capEnds[1];
    for (let i = 0; i < pos.count; i++) {
      let y = pos.getY(i);
      if (meet && Math.abs(nor.getY(i)) < 0.5 && y < y1 && y > y1 - 0.2) y = y1;
      // just outside the clear wall, flat faces too: a coat in the same plane as the plastic (and
      // the lining) was hit at random by the tracer, a speckled light line along the shoulder
      pos.setXYZ(i, pos.getX(i) + nor.getX(i) * 0.012, y + nor.getY(i) * 0.012, pos.getZ(i) + nor.getZ(i) * 0.012);
    }
    // The outside skin only. The inner walls come first (up to src.outer); the stretch after them
    // also holds the body's fine bore, its neck, the cap's thread socket and ledges (I.skinOf tells
    // them apart): a coat on those lined the cavity with colour and tinted the thread.
    const flags = I.skinOf(src, key === 'body' ? m.body : m.cap, y0, y1, (m.shape || m.silhouette) === 'square');
    const skin = [];
    flags.forEach((on, t) => { if (on) { const i = src.outer + t * 3; skin.push(src.x[i], src.x[i + 1], src.x[i + 2]); } });
    g.setIndex(skin);
    // skinAlpha(t): t is 0 at the coloured end and 1 at the clear end; range and midpoint per row.
    // The lining's share goes by the part's own blend (veilAt's `own`), as the lining itself does.
    const V = I.veilOf(P, m);
    tex['__fade_' + key] = greyMap(T, 4, BLEND_ROWS, (u, v) => {
      const h = rowHeight(v), t = CL.render.midWarp((h - ra) / (rb - ra), part.fill);
      return skinAlpha(ends[1] ? t : 1 - t, I.veilAt(V, veilY(key, y0, y1, h), true));
    });
    const solid = I.colorsOf(part.fill)[ends[0] ? 1 : 0];
    // the colour runs towards white, the clear stop's colour, as it thins (CL.render.fadeColour)
    tex['__fadeColour_' + key] = colourMap(T, (h) => {
      const t = CL.render.midWarp((h - ra) / (rb - ra), part.fill);
      return CL.render.fadeColour(solid, ends[1] ? t : 1 - t);
    });
    return new T.Mesh(g, new T.MeshPhysicalMaterial(Object.assign({ color: 0xffffff, map: tex['__fadeColour_' + key], transparent: true, alphaMap: tex['__fade_' + key] }, finish)));
  }

  /** For what stands inside the body (the wand, its tip, the lip colour): a map over the tube's
   *  height, 1 where it shows and 0 where the body's fading colour still covers it. They stay hidden
   *  under the colour and come up softly where the plastic clears, over the same stretch as in the
   *  live view (veilAt in preview3d.js). Without it the inside showed through the thinning colour all
   *  the way down. Inside a cap that fades (from the seam on) the stopper, the wand, the body's neck
   *  and the cap's thread socket go the same way: its plastic is no longer refracted (CAP_CLEAR), so
   *  it no longer carries the coat's colour down into the clear end like a light guide, and the
   *  coat's thinner stretch let the neck and thread show through. null when neither fades. */
  function insideMap(T, m, P, tex, below = 0) {
    const I = CL.Preview3D.internals;
    const veil = I.veilOf(P, m);
    if (!veil) return null;
    const key = below ? '__insideLip' : '__inside';
    tex[key] = greyMap(T, 4, BLEND_ROWS, (u, v) => {
      const y = rowHeight(v) * m.h; // rows run top to bottom (byHeight reads them with the same inset)
      return y < below ? 0 : I.veilAt(veil, y);
    });
    return tex[key];
  }

  /** The part's colour: the design colours (or the clear tint), with the gradient range and midpoint.
   *  Returns material options: a colour map over the height for a blend, vertex colours otherwise. */
  function paint(T, g, part, y0, y1, clear, tex, key) {
    const I = CL.Preview3D.internals;
    // a colour that fades into Transparent is a skin over clear plastic (fadeSkin): the plastic stays white
    const fading = clear && clearEnds(part).some(Boolean);
    const tint = (c) => (CL.pantone.nearest(c).code === 'Clear' || fading ? '#ffffff' : clear ? CL.color.mix(c, '#ffffff', 0.3) : c);
    const [cA, cB] = I.colorsOf(part && part.fill).map(tint);
    const surface = part && part.surface;
    if (cA !== cB && (clear || surface === 'solid-gradient' || surface === 'shimmer')) {
      const [ra, rb] = I.rangeOf(part.fill);
      // the opaque blend follows the 2D drawing's curve (CL.render.solidMix); shimmer and clear tints blend straight
      const share = surface === 'solid-gradient' ? CL.render.solidMix : CL.render.midWarp;
      heightUV(T, g, y0, y1);
      tex['__blend_' + key] = colourMap(T, (h) => CL.color.mix(cA, cB, share((h - ra) / (rb - ra), part.fill)));
      return { map: tex['__blend_' + key] };
    }
    const c = new T.Color(cA), pos = g.attributes.position, out = new Float32Array(pos.count * 4);
    for (let i = 0; i < pos.count; i++) out.set([c.r, c.g, c.b, 1], i * 4);
    g.setAttribute('color', new T.BufferAttribute(out, 4));
    return { vertexColors: true };
  }

  /** Artwork for cap and base, clipped to the safe zone like the live view. */
  async function artTextures(T, design, L) {
    const fonts = await CL.exporter.fontCSS(design).catch(() => '');
    const tex = {};
    for (const p of ['cap', 'base']) {
      if (!(design.layers || []).some((l) => l.part === p && l.visible !== false)) continue;
      const c = await CL.exporter.renderArtCanvas(design, p, { scale: 6, fonts });
      const t = new T.CanvasTexture(c);
      t.colorSpace = T.SRGBColorSpace;
      tex[p] = t;
    }
    return tex;
  }

  async function buildScene(T, design, backdrop, facing = 0, light = { rgb: [1, 1, 1], wall: 0 }, size = 1, box = null, shot = 'set') {
    const I = CL.Preview3D.internals;
    const L = CL.models.layout(design.model);
    const m = L.model;
    const raw = await I.loadModel(m.id);
    const tex = await artTextures(T, design, L);
    const P = design.parts;
    const scene = new T.Scene();
    const tube = new T.Group();
    tube.scale.setScalar((I.TUBE_H / m.h) * size); // size 1: the container fills the frame height it is given
    scene.add(tube);
    const mat = (o) => new T.MeshPhysicalMaterial(Object.assign({ color: 0xffffff }, o));
    const add = (geo, material) => { const mesh = new T.Mesh(geo, material); tube.add(mesh); return mesh; };

    // what stands inside: hidden where a fading colour still covers it (insideMap)
    const veil = insideMap(T, m, P, tex);
    /** Gives a geometry the height-based uv the veil map is read with. */
    const byHeight = (g) => {
      const pos = g.attributes.position, uv = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) { uv[i * 2] = 0.5; uv[i * 2 + 1] = inset(pos.getY(i) / m.h); }
      g.setAttribute('uv', new T.BufferAttribute(uv, 2));
      return g;
    };
    const inside = (g, o, map = veil) => add(veil ? byHeight(g) : g, mat(veil ? Object.assign({ transparent: true, alphaMap: map }, o) : o));
    // the brush (wand and applicator) is always in the tube; a lip colour fills round it and hides it
    const lip = I.isClear(P.base) && P.base.product && P.base.product.color;
    // Under a fade the lip is itself see-through by the veil's share, so rays passing it would still
    // hit the brush behind. Inside the lip (below the cavity's top) the brush is cut out instead.
    const enclosed = lip && veil ? insideMap(T, m, P, tex, Math.max(...m.cavity.map((c) => c[0]))) : veil;
    // a cap whose colour fades into Transparent (its clear plastic is not refracted, see CAP_CLEAR).
    // Everything inside it stays whole: cutting away what the coat covered left the cut ends showing
    // through the clearer part as dark marks.
    const capEnds = I.isClear(P.cap) ? clearEnds(P.cap) : [false, false];
    const capFades = capEnds[0] !== capEnds[1];
    inside(geometry(T, raw.wand), Object.assign({}, ACRYLIC, { color: 0xf2f5f9 }), enclosed);
    inside(geometry(T, raw.foot), { color: new T.Color('#efe5d2'), roughness: 0.95, sheen: 1, sheenRoughness: 0.6, sheenColor: new T.Color('#ffffff') }, enclosed);
    inside(geometry(T, raw.wiper), { color: new T.Color('#f6f4ee'), roughness: 0.42, sheen: 0.3, sheenColor: new T.Color('#ffffff') }); // milky-white stopper (R12)

    // the lip colour filling the body: seen through clear plastic, and through a colour that fades
    // into Transparent where that has cleared
    if (lip) {
      const cav = m.cavity.map(([z, r]) => new T.Vector2(Math.max(r - 0.06, 0.01), z));
      const prof = [new T.Vector2(0, cav[0].y), ...cav, new T.Vector2(0, cav[cav.length - 1].y)];
      inside(new T.LatheGeometry(prof, 128), { color: new T.Color(P.base.product.color), roughness: 0.22, clearcoat: 0.5, clearcoatRoughness: 0.1 });
    }

    [['body', P.base, 'base', 0, m.seam, m.artBody], ['cap', P.cap, 'cap', m.seam, m.h, m.artCap]].forEach(([key, part, texKey, y0, y1, art]) => {
      const clear = I.isClear(part);
      // an opaque part has the slot at the seam closed and a fine groove in its place (seamGroove in
      // preview3d.js): the render's light shows it as a fine line in a deeper tone of the colour
      let geo = geometry(T, clear ? raw[key] : I.seamGroove(raw[key], key, m));
      const colour = paint(T, geo, part, y0, y1, clear, tex, key);
      let f = clear ? ACRYLIC : FINISH[(part && part.finish) || 'gloss'] || FINISH.gloss;
      // A mirror-smooth coat showed the studio's floor as a hard light block across the lower part
      // of a cap (square faces and round tubes alike: a solid black cap came out black above, grey
      // below, and read as a gradient). The coat reflects little and softly, so a solid colour
      // reads as one colour.
      if (!clear && f.clearcoat) {
        f = Object.assign({}, f, { roughness: Math.max(f.roughness, 0.4), clearcoat: Math.min(f.clearcoat, 0.3), clearcoatRoughness: Math.max(f.clearcoatRoughness, 0.35) });
      }
      // A cap fading into Transparent is a thick block of clear plastic over a coloured coat: with
      // refraction, light got trapped bouncing inside it and its top corners and rim came out dark
      // red (even bent only slightly). It is not bent at all; a clear gloss coat keeps its edges.
      if (clear && capFades && key === 'cap') f = Object.assign({}, f, CAP_CLEAR);
      // What stands inside a fading cap fades out under its colour with the wand (veil): the body
      // from the seam up (its neck, thread and bore, cut off right at the seam: whole triangles
      // sorted by height left the bore standing in the cap as a darker block) and the cap's inner
      // walls, thread socket and ledges (all but its outside skin).
      if (capFades && veil) {
        let hid = null;
        if (key === 'body') {
          [geo, hid] = cutAt(T, geo, m.seam);
        } else {
          const idx = Array.from(geo.index.array), keep = [], out = [];
          const flags = I.skinOf(raw.cap, m.cap, y0, y1, (m.shape || m.silhouette) === 'square');
          out.push(...idx.slice(0, raw.cap.outer));
          flags.forEach((on, t) => (on ? keep : out).push(...idx.slice(raw.cap.outer + t * 3, raw.cap.outer + t * 3 + 3)));
          if (out.length) { hid = geo.clone(); hid.setIndex(out); geo.setIndex(keep); }
        }
        if (hid && hid.attributes.position.count) {
          // the veil map takes the uv; a blend map (a solid gradient body) gives way to its top colour
          let c2 = colour;
          if (colour.map) {
            const d = colour.map.image.getContext('2d').getImageData(1, 0, 1, 1).data;
            c2 = { color: new T.Color(`rgb(${d[0]},${d[1]},${d[2]})`) };
          }
          inside(hid, Object.assign({}, c2, f));
        }
      }
      add(geo, mat(Object.assign(colour, f)));
      const skin = clear && fadeSkin(T, raw[key], part, y0, y1, FINISH[(part && part.finish) || 'gloss'] || FINISH.gloss, tex, key, m, P);
      if (skin) tube.add(skin);
      // Where a part's colour is still there nothing inside may show ("there is colour there"): the
      // coat lets some light through, so the neck, the thread or just the dark of the bore stood in
      // it. A white lining just under the coat (between it and the clear wall) covers what is inside,
      // like the white page under the 2D drawing and under Illustrator's gradient, and thins away
      // with the same veil as in the live view (veilAt): fully there under dense colour, gone where
      // the colour has cleared, so what is inside comes up there softly. It reads the part's own
      // blend (`own`), in the cap too: run on to the cap's edge like the veil over what stands
      // inside, it stayed after a short blend had cleared and the cap's clear end came out frosted
      // white, where the body's is clear (and so are the 2D drawing's and the live view's).
      if (skin) {
        const V = I.veilOf(P, m);
        const g = skin.geometry.clone(), pos = g.attributes.position, nor = g.attributes.normal;
        for (let i = 0; i < pos.count; i++) {
          pos.setXYZ(i, pos.getX(i) - nor.getX(i) * 0.006, pos.getY(i) - nor.getY(i) * 0.006, pos.getZ(i) - nor.getZ(i) * 0.006);
        }
        const lining = '__lining_' + key;
        tex[lining] = greyMap(T, 4, BLEND_ROWS, (u, v) => 1 - I.veilAt(V, veilY(key, y0, y1, rowHeight(v)), true));
        // The lining shines evenly by itself, like the page under the 2D drawing. Lit by the studio,
        // the light it gave back fell away within a few pixels at one height down the body, and the
        // blend had a darker step about a third of the way in (peach-fizz with a body fading into
        // Clear: G 121 → 114 and R 182 → 172 over 12 px, where coat and lining change evenly).
        tube.add(new T.Mesh(g, mat({ color: 0x000000, emissive: 0xffffff, emissiveIntensity: LINING_GLOW, roughness: 1, transparent: true, alphaMap: tex[lining] })));
      }
      if (tex[texKey]) {
        const src = raw['art_' + key];
        const g = geometry(T, src);
        const pos = g.attributes.position, nor = g.attributes.normal;
        const uv = new Float32Array(pos.count * 2);
        const tw = tex[texKey].image.width, th = tex[texKey].image.height;
        const texel = (v, n) => (0.5 + CL.clamp(v, 0, 1) * (n - 1)) / n;
        for (let i = 0; i < pos.count; i++) {
          // half a texel in from the edges: the path tracer samples every map with repeat wrap
          uv[i * 2] = texel(pos.getX(i) / m.w + 0.5, tw);
          uv[i * 2 + 1] = texel((pos.getY(i) - art[0]) / (art[1] - art[0]), th);
          pos.setXYZ(i, pos.getX(i) + nor.getX(i) * 0.02, pos.getY(i), pos.getZ(i) + nor.getZ(i) * 0.02);
        }
        g.setAttribute('uv', new T.BufferAttribute(uv, 2));
        const front = [];
        for (let i = 0; i < src.x.length; i += 3) {
          const t = [src.x[i], src.x[i + 1], src.x[i + 2]];
          if (t.every((v) => nor.getZ(v) > 0.02)) front.push(...t);
        }
        g.setIndex(front);
        add(g, mat({ map: tex[texKey], transparent: true, roughness: 0.55 }));
      }
    });

    if (box && shot !== 'tube') {
      const b = await CL.box.mesh(T, box, m.id);
      tex.__box = b.texture;
      CL.box.place(tube, b.mesh, m.id, facing, shot === 'box');
      scene.add(b.mesh);
      if (shot === 'box') scene.remove(tube);
    }

    // photo-studio sweep: a round floor that curves up into a wall behind the product (seen from
    // the camera), so there is no horizon line; the front is open to the studio light
    const TH = I.TUBE_H, rad = TH * SWEEP.rad, cove = TH, wallH = TH * SWEEP.wall;
    const prof2 = [new T.Vector2(rad - cove, 0)];
    for (let i = 1; i <= 24; i++) {
      const a = (i / 24) * Math.PI / 2;
      prof2.push(new T.Vector2(rad - cove + Math.sin(a) * cove, cove - Math.cos(a) * cove));
    }
    prof2.push(new T.Vector2(rad, wallH));
    const tone = paperLight(T, backdrop || '#f0f0f0'); // the light that shows as the backdrop colour
    const far = mat({ color: 0x000000, emissive: tone, roughness: 1, side: T.DoubleSide });
    tex.__flag = greyMap(T, 256, 4, (u) => flag(Math.abs(u - 0.5) * SWEEP.span)); // full behind the product, dark to the sides
    const wall = mat({ color: 0x000000, emissive: tone, emissiveMap: tex.__flag, roughness: 1, side: T.DoubleSide });
    const span = SWEEP.span; // a little more than the back half
    scene.add(new T.Mesh(new T.LatheGeometry(prof2, 64, facing + Math.PI - span / 2, span), wall));
    scene.add(new T.Mesh(new T.RingGeometry(rad - cove, rad * 4, 64, 1, facing + Math.PI / 2 + span / 2, Math.PI * 2 - span).rotateX(-Math.PI / 2), far));
    // the floor round the product. What reaches open floor is the studio's light past the wall plus
    // the wall's own glow (`sky`, and `lit` for each colour); balanced against it,
    // the lit share and the floor's own glow add up to exactly the wall's tone
    const lit = light.rgb.map((v, i) => v + (light.wall || 0) * [tone.r, tone.g, tone.b][i]);
    const sky = 0.2126 * lit[0] + 0.7152 * lit[1] + 0.0722 * lit[2];
    const albedo = Math.min(0.9, PAPER_SHADOW / Math.max(sky, 0.05));
    [tex.__lit, tex.__glow] = floorMaps(T, albedo, albedo * sky);
    scene.add(new T.Mesh(new T.CircleGeometry(rad - cove, 96).rotateX(-Math.PI / 2),
      // the lit share is corrected for the colour of the studio's light, so it lands as the paper colour
      mat({ color: new T.Color((tone.r * sky) / lit[0], (tone.g * sky) / lit[1], (tone.b * sky) / lit[2]), map: tex.__lit, emissive: tone, emissiveMap: tex.__glow, roughness: 0.95, side: T.DoubleSide })));
    return { scene, textures: Object.values(tex) };
  }

  /** Does the design have a white (or nearly white) cap or body? Clear plastic does not count. */
  function hasWhite(design) {
    const I = CL.Preview3D.internals;
    return ['cap', 'base'].some((k) => {
      const part = design && design.parts && design.parts[k];
      return !!part && !I.isClear(part) && I.colorsOf(part.fill).some((c) => {
        const { s, v } = CL.color.rgbToHsv(CL.color.hexToRgb(c));
        return v >= 0.9 && s <= 0.1;
      });
    });
  }

  /** Four sets, each a backdrop paper with the studio that lights it: white, ivory, soft yellow
   *  cream and a deeper cream. The set is chosen from the product's own colours, so that it stands
   *  out: white parts go on the deeper cream, dark products on white, yellow and orange ones on
   *  ivory (not yellow on yellow), and pinks, reds and purples on the soft yellow cream. The paper
   *  never takes the product's own colour (a pink product on pink paper was not wanted). */
  const SETS = {
    white: { paper: '#efede9', look: 'studioA' },
    ivory: { paper: '#eeece8', look: 'studioB' },
    cream: { paper: '#edeae3', look: 'studioE' },
    deep: { paper: '#e8e5de', look: 'studioF' },
  };
  function setOf(design) {
    if (hasWhite(design)) return SETS.deep;
    const I = CL.Preview3D.internals;
    const tones = [];
    ['cap', 'base'].forEach((k) => {
      const part = design && design.parts && design.parts[k];
      if (part && !I.isClear(part)) I.colorsOf(part.fill).forEach((c) => tones.push(CL.color.rgbToHsv(CL.color.hexToRgb(c))));
    });
    if (!tones.length) return SETS.ivory; // all clear plastic
    const mean = (key) => tones.reduce((sum, t) => sum + t[key], 0) / tones.length;
    if (mean('v') < 0.45) return SETS.white;
    if (mean('v') > 0.9 && mean('s') < 0.22) return SETS.deep; // very pale products
    const warm = tones.filter((t) => t.s > 0.2 && t.h >= 18 && t.h <= 70).length;
    return warm * 2 >= tones.length ? SETS.ivory : SETS.cream;
  }

  /** Phones, tablets and low-memory devices: the render is sized down so their GPU can finish it. */
  const weakDevice = () => matchMedia('(hover: none) and (pointer: coarse)').matches || (navigator.deviceMemory || 8) <= 2;

  /** No graphics card the path tracer can use: no WebGL 2, WebGL drawn by the processor (SwiftShader,
   *  llvmpipe, Basic Render), or a card that cannot draw into float pictures (the tracer adds its
   *  passes up in them: without, every frame comes out empty). Such a device gets the quick picture. */
  let gpuless = null;
  function noGpu() {
    if (gpuless !== null) return gpuless;
    try {
      const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true });
      if (!gl) return (gpuless = true);
      const info = gl.getExtension('WEBGL_debug_renderer_info');
      const name = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
      gpuless = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name) || !gl.getExtension('EXT_color_buffer_float');
      const lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
    } catch (e) {
      gpuless = true;
    }
    return gpuless;
  }

  /**
   * Render a design. opts: { width, height, samples, camera ({position, quaternion, fov}),
   * onProgress(samples, total, canvas), signal, look (a studio from LOOKS, else one at random),
   * onLook(id), backdrop (paper colour, else the look's own), fill (share of the frame
   * height the container takes), lift (raise it by this share of the frame), size (0..1: its
   * height as a share of the tallest container, for pictures that are compared side by side),
   * box (its paper box, { art, fonts }: js/render/box.js), shot ('tube', 'box', or both side by side) }.
   * Resolves with a 2D canvas of the finished image.
   */
  /** The product angle (radians) a printed design is shot from: the print just right of the middle, like the archive pictures. */
  const PRINT_YAW = -0.28, PRINT_PLAY = 0.04;

  /** Aim a camera for the product shot and return the angle (radians) the product is seen from.
   *  The viewing angle comes from the live view (opts.camera); the distance is set so the container
   *  fills about two thirds of the frame height (opts.fill), with air around it, centred.
   *  Plain numbers, so it serves either copy of three.js: the traced render and the quick picture
   *  each bring a camera of their own and frame the product alike. */
  function aimShot(camera, design, opts, W, H) {
    const TUBE_H = CL.Preview3D.internals.TUBE_H, ty = TUBE_H * 0.5;
    let x = Math.sin(-0.28) * Math.cos(0.09), y = Math.sin(0.09), z = Math.cos(-0.28) * Math.cos(0.09);
    if (opts.camera) {
      const p = opts.camera.position, far = Math.sqrt(p.x * p.x + (p.y - ty) * (p.y - ty) + p.z * p.z);
      // keep the eye close to level, like a product photo
      x = p.x; y = CL.clamp(p.y - ty, -0.05 * far, 0.25 * far); z = p.z;
      const len = Math.sqrt(x * x + y * y + z * z) || 1;
      x /= len; y /= len; z /= len;
    }
    // The live view turns by itself, so the moment of the click could show the print from the
    // side or the back: a design with print is always shot with the printed face to the camera.
    const front = opts.yaw != null; // opts.yaw: this angle and no other (rad, 0 = the front)
    if (front || (design.layers || []).some((l) => l.visible !== false)) {
      const yaw = front ? opts.yaw : CL.clamp(Math.atan2(x, z), PRINT_YAW - PRINT_PLAY, PRINT_YAW + PRINT_PLAY), flat = Math.hypot(x, z);
      x = Math.sin(yaw) * flat;
      z = Math.cos(yaw) * flat;
    }
    const fill = opts.fill || 0.66, tan = Math.tan((camera.fov * Math.PI) / 360);
    const D = (TUBE_H / fill) / (2 * tan);
    // lift: raise the subject by this share of the frame height (room for an overlay at the bottom)
    const aim = ty - (opts.lift || 0) * (TUBE_H / fill);
    // The camera stays level (a shifted lens, as in product photography): it stands a little
    // above the middle of the tube yet looks straight ahead, so the sides of the container stay
    // upright and parallel instead of leaning in; the frame is slid down to keep it centred.
    camera.position.set(x * D, aim + y * D, z * D);
    camera.lookAt(0, aim + y * D, 0);
    camera.aspect = W / H;
    camera.setViewOffset(W, H, 0, Math.round(((H / 2) / tan) * (y / (Math.hypot(x, z) || 1))), W, H);
    camera.updateProjectionMatrix();
    return Math.atan2(x, z);
  }
  /** Where the camera of the quick picture stands (opts as renderQuick), for a view that is to show the product
   *  just as that picture does (the Studio's step 01, Preview3D.shotAt): { yaw, y: its height, far: how far it
   *  is from the product's axis }. It looks at the axis, level. */
  CL.shotPose = (design, opts) => {
    const at = {};
    const camera = { fov: CL.Preview3D.internals.FOV, position: { set(x, y, z) { Object.assign(at, { yaw: Math.atan2(x, z), y, far: Math.hypot(x, z) }); } }, lookAt() {}, setViewOffset() {}, updateProjectionMatrix() {} };
    aimShot(camera, design, opts, 1, 1);
    return at;
  };

  /** How long the tracer's shader may take to start drawing (ms) before the render gives up on it.
   *  Long on purpose: a slow card that does work can need minutes for its first compile (a fast
   *  desktop took one), and only a driver that never comes back should be cut off. */
  const START_MAX = 300000;
  /** Points (from the top left) that show only the backdrop paper in any render: the two top
   *  corners and the middle of each side. */
  const paperPoints = (W, H) => [[2, 2], [W - 3, 2], [2, H >> 1], [W - 3, H >> 1]];
  /** A finished 2D picture that came out black where the light paper should be. */
  function blankCanvas(c, backdrop) {
    if (!(CL.color.luminance(backdrop) > 0.5)) return false;
    try {
      const g = c.getContext('2d');
      return paperPoints(c.width, c.height).some(([x, y]) => { const d = g.getImageData(x, y, 1, 1).data; return Math.max(d[0], d[1], d[2]) < 40; });
    } catch (e) { return false; }
  }
  /** A failure of the tracer itself on this device (not of the network or of one picture). */
  const tracerError = (msg) => Object.assign(new Error(msg), { tracer: true });
  /** The tracer's shader while a render is having it compiled (the next render waits for that one, then finds it made). */
  let brewing = null;

  async function renderHQ(design, opts = {}) {
    // the live view's helpers (veilOf for clear fades) use the global three.js too: a Render
    // started from the 2D view, before that copy was loaded, failed with "THREE is not defined".
    // Loaded first, one after the other, so load() can hide its marker from the second copy.
    await CL.loadThree();
    const { T, PT, Pass, BVH } = await load();
    // a turn of the event loop between the heavy set-up steps, so the page can draw in between
    const breathe = opts.rest || (() => new Promise((r) => setTimeout(r, 0)));
    const W = opts.width || 1080, H = opts.height || 1350, total = opts.samples || 256;
    // only tile counts whose grid fills the frame: an uneven grid leaves the last tile a negative
    // scissor in the path tracer, and the image turned dark and speckled
    const fits = (n) => (n - 1) * Math.ceil(W / n) < W && (n - 1) * Math.ceil(H / n) < H;
    const fitTiles = (n) => { while (n > 1 && !fits(n)) n--; return n; };

    const canvas = document.createElement('canvas');
    canvas.width = W; canvas.height = H;
    const renderer = new T.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
    renderer.toneMapping = T.NeutralToneMapping; // keeps Pantone colours, rolls off only the highlights
    renderer.toneMappingExposure = opts.exposure || 1;
    renderer.setPixelRatio(1);
    renderer.setSize(W, H, false);

    // Everything below holds GPU memory. The clean-up at the end runs however this ends: finished,
    // cancelled, or failed while still setting up (a render cancelled during "Preparing…" used to
    // leave its WebGL context behind; enough of them and the browser shut the Studio's 3D view)
    let env = null, scene = null, textures = [], pt = null, dn = null, linear = null;
    let compiled = null, gone = false; // the tracer's shader being compiled; everything here taken away
    try {
    // product-shot framing (aimShot): the angle from the live view, the container centred in the frame
    const camera = new T.PerspectiveCamera(26, W / H, 0.1, 200);
    const facing = aimShot(camera, design, opts, W, H);

    const set = setOf(design);
    const look = LOOKS[opts.look] ? opts.look : set.look;
    if (opts.onLook) opts.onLook(look);
    const backdrop = opts.backdrop || set.paper;
    env = await studioEnv(T, look, facing);
    await breathe();
    ({ scene, textures } = await buildScene(T, design, backdrop, facing, env.userData.floor, opts.size || 1, opts.box, opts.shot));
    if (opts.dress) opts.dress(scene, T, facing); // something of the caller's own in the set (tools/render/render.js)
    scene.environment = env;
    scene.background = paperLight(T, backdrop); // same as the wall, should the frame ever look past it

    pt = new PT.WebGLPathTracer(renderer);
    // phones and other small GPUs: the same light and print sharpness as a computer (the picture must
    // look the same), only traced in smaller pieces so each one stays short for their GPU
    const weak = weakDevice();
    let tiles = fitTiles(weak ? 16 : 12), lost = false; // starts in tiny pieces, then sized by measured speed (see the loop)
    canvas.addEventListener('webglcontextlost', () => { lost = true; });
    pt.tiles.set(tiles, tiles);
    pt.bounces = 6;
    // light caught inside the cap's thick clear top runs out of bounces and comes out black (dark
    // arcs on its rim): it needs room for many more passes through clear plastic than other paths
    pt.transmissiveBounces = 24;
    pt.filterGlossyFactor = 0.4;
    pt.renderDelay = 0;
    pt.minSamples = 0;
    pt.fadeDuration = 0;
    pt.rasterizeScene = false;
    pt.textureSize.set(2048, 2048);
    pt.renderToCanvas = false; // the denoise pass below draws the frame
    await breathe();
    // the scene's BVH is built in a worker; where that cannot run, in place (the page waits)
    let built = false;
    try {
      pt.setBVHWorker(bvhBuilder(T, BVH));
      await pt.setSceneAsync(scene, camera);
      built = true;
    } catch (e) {
      console.warn('BVH worker:', e && e.message);
    }
    // (a fresh scene generator: the failed one still holds the build that did not come back)
    if (!built) { pt._generator = new PT.PathTracingSceneGenerator(); pt.setScene(scene, camera); }
    if (opts.signal && opts.signal.aborted) throw new DOMException('cancelled', 'AbortError');

    // The tracer's shader is the long wait of a first studio render on a device: half a minute and more
    // where the browser compiles it for Direct3D. The library had it compiled four times over. Its first
    // sample turns three switches of the shader, and each turn started a compile of its own: three at
    // once, two of them of a shader that is never used. All three were made for the screen's colours, so
    // none fitted the picture a sample is really drawn into, and the first sample compiled a fourth in
    // place: the whole browser window stood still until that one was done (40 s on a fast desktop).
    // Now the switches are turned first, with nobody listening, and the shader is compiled once, in the
    // background, for the picture it is drawn into. The page stays free meanwhile.
    {
      const tracer = pt._pathTracer, mat = tracer.material;
      linear = new T.WebGLRenderTarget(1, 1); // stands for the tracer's own picture: linear colours, no tone mapping
      tracer.compileMaterial = () => {
        const was = renderer.getRenderTarget();
        let asked = [];
        renderer.setRenderTarget(linear);
        try { asked = [...renderer.compile(tracer._fsQuad._mesh)]; } finally { renderer.setRenderTarget(was); }
        // (asked by hand: the renderer's own wait trips over a shader taken away meanwhile, a render called off)
        const ready = () => gone || asked.every((m) => { const p = renderer.properties.get(m).currentProgram; return !p || p.isReady(); });
        const mine = new Promise((done) => { (function ask() { if (ready()) done(); else setTimeout(ask, 30); })(); });
        compiled = brewing = mine;
        mine.then(() => { if (brewing === mine) brewing = null; });
        return mine;
      };
      // a render before this one, called off meanwhile, may still be compiling the same shader: two at once
      // only take longer, so this one waits for it and then finds the shader ready-made
      if (brewing) {
        await Promise.race([brewing, new Promise((r) => { setTimeout(r, START_MAX); if (opts.signal) opts.signal.addEventListener('abort', r, { once: true }); })]);
        if (opts.signal && opts.signal.aborted) throw new DOMException('cancelled', 'AbortError');
      }
      mat.removeEventListener('recompilation', tracer._compileFunction);
      mat.onBeforeRender(); // the three switches
      mat.addEventListener('recompilation', tracer._compileFunction);
      mat.needsUpdate = true; // the one compile
    }

    const stop = () => opts.signal && opts.signal.aborted;
    // edge-aware denoise, drawn over every frame shown (not only the finished one); keeps outlines and print sharp
    dn = new Pass.FullScreenQuad(new PT.DenoiseMaterial({ map: pt.target.texture, blending: T.NoBlending }));
    dn.material.kSigma = 1.2;
    // stronger while few passes are in (grainy), down to the fine setting at 256+ passes
    // GPUs without float blending (every iPhone: no EXT_float_blend) make the tracer add its passes
    // up by hand in two pictures that take turns; its .target was read once, before it switched to
    // that, and showed only the latest raw pass: grainy, dark, or black. The finished sum is read here.
    const summed = () => {
      const r = pt._pathTracer;
      return r && r.alpha ? r._blendTargets[Math.floor(pt.samples) % 2 === 1 ? 1 : 0] : pt.target;
    };
    const denoise = () => {
      dn.material.map = summed().texture;
      const k = Math.min(Math.sqrt(256 / Math.max(pt.samples, 1)), 6);
      dn.material.sigma = (opts.denoise ?? 3.4) * Math.min(Math.max(k, 1), 2.6);
      dn.material.threshold = Math.min(0.08 * Math.max(k * k, 1), 0.6);
      renderer.setRenderTarget(null);
      dn.render(renderer);
    };
    { // the render itself
      // The picture is traced in small pieces. A batch of pieces goes to the GPU only after the
      // batch before it is really finished (a fence tells us when), with a pause in between, so
      // the GPU never has a queue of render work in front of the page itself. The fence answers
      // about once per screen frame: a batch that fits in one frame grows, one that takes several
      // shrinks. A GPU where even a single piece is too slow (phones) gets smaller pieces.
      // Timers rather than animation frames, so a background tab keeps rendering.
      const gl = renderer.getContext();
      const now = () => performance.now();
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      // a turn of the event loop without a timer: browsers hold the timers of a tab hidden for
      // minutes back to one a minute, which would freeze the render there
      const tick = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
      const gpuDone = async () => {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        for (const t0 = now(); !lost && !stop() && now() - t0 < 8000;) {
          await sleep(3);
          if (gl.clientWaitSync(sync, 0, 0) !== gl.TIMEOUT_EXPIRED) break;
        }
        gl.deleteSync(sync);
      };
      // Every whole pass must show the backdrop paper beside the product. A card that cannot run the
      // tracer's shader fails without an error and leaves the frame black, and a phone GPU can also
      // turn a frame black later on (a bad sample spreads through the sum): either is caught here
      // instead of being handed over as the render. (A dark backdrop of the caller's own gives
      // nothing to tell by.)
      const blank = () => {
        if (!(CL.color.luminance(backdrop) > 0.5)) return false;
        const px = new Uint8Array(4);
        return paperPoints(W, H).some(([x, y]) => { gl.readPixels(x, H - 1 - y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return Math.max(px[0], px[1], px[2]) < 40; });
      };
      let last = -1, shown = 0, batch = 1, slow = 0;
      const began = now();
      while (true) {
        if (stop()) throw new DOMException('cancelled', 'AbortError');
        // a dialog or card is animating: leave the GPU to it
        while (opts.pause && opts.pause() && !stop()) await sleep(40);
        if (lost) throw new Error('WebGL context lost');
        // its shader is still being compiled: nothing to draw yet, and nothing to ask the graphics card
        if (pt.isCompiling) {
          if (now() - began > START_MAX) throw tracerError('the path tracer did not start');
          await sleep(50);
          continue;
        }
        // light: the render runs in the corner while people keep working, so it rests longer
        // between batches and refreshes the shown frame less often
        const light = !!(opts.light && opts.light());
        // a hidden tab only gets a timer about once a second and nobody is looking at it, so
        // there the pieces go out back to back for a quarter of a second, each waited for in place
        const hidden = document.hidden;
        const before = pt.samples, t0 = now();
        let pieces = 0;
        do {
          pt.renderSample(); pieces++;
          if (hidden) gl.finish();
        } while (pt.samples !== before && !Number.isInteger(pt.samples) && (hidden ? now() - t0 < 250 : pieces < batch));
        if (!hidden) await gpuDone();
        const dt = now() - t0;
        const traced = pt.samples !== before; // false while the shader is still compiling
        // a card whose driver never gets through the tracer's shader: stop waiting for it
        if (!traced && !pt.samples && now() - began > START_MAX) throw tracerError('the path tracer did not start');
        if (traced && hidden) { if (dt / pieces > 70) slow++; }
        else if (traced) {
          if (dt < 24) batch = Math.min(Math.ceil(batch * 1.5), tiles * tiles);
          else if (dt > 45) batch = Math.max(1, Math.floor(batch * 0.6));
          if (pieces === 1 && dt > 70) slow++;
        }
        const passDone = traced && Number.isInteger(pt.samples);
        if (passDone) {
          if (slow > 2 && tiles < 32) {
            const next = fitTiles(Math.min(32, tiles * 2));
            if (next > tiles) { tiles = next; pt.tiles.set(tiles, tiles); batch = 1; }
          }
          slow = 0;
        }
        // Nothing is shown before the first whole pass: until then the frame is still black (the
        // first time on a device the shader takes seconds to minutes to compile, and that black
        // frame stood in the dialog all along, as if the render had failed). The placeholder stays.
        const any = pt.samples >= 1;
        if (any && (passDone || now() - shown > (light ? 1500 : 350))) { denoise(); shown = now(); }
        if (passDone && blank()) throw tracerError('the path tracer drew a black frame');
        const n = Math.floor(pt.samples);
        if (opts.onProgress && any && n !== last) { last = n; opts.onProgress(Math.min(n, total), total, canvas); }
        if (n >= total) break;
        if (hidden) await tick(); else await sleep(light ? Math.max(40, dt * 2) : dt * 0.3);
      }
      denoise();
      const out = document.createElement('canvas');
      out.width = W; out.height = H;
      out.getContext('2d').drawImage(canvas, 0, 0);
      // a phone short of memory can hand the GPU picture over as a black one
      if (blankCanvas(out, backdrop)) throw tracerError('the finished render came out black');
      return out;
    }
    } finally {
      const safe = (fn) => { try { fn(); } catch (e) { /* the library's own clean-up can trip on parts it never built */ } };
      const tidy = () => {
        gone = true;
        if (dn) safe(() => dn.material.dispose());
        if (pt) safe(() => pt.dispose());
        if (env) safe(() => env.dispose());
        if (linear) safe(() => linear.dispose());
        (textures || []).forEach((t) => safe(() => t.dispose()));
        if (scene) scene.traverse((o) => { if (o.geometry) safe(() => o.geometry.dispose()); if (o.material) safe(() => o.material.dispose()); });
        safe(() => renderer.dispose());
        safe(() => renderer.forceContextLoss());
      };
      // The tracer's shader may still be compiling in the background (a render called off or failed
      // meanwhile). A shader taken away in the middle of that is waited for in place by the browser,
      // which holds every page it draws: so the tidying up waits for the compile instead, behind the scenes.
      if (pt && pt.isCompiling && compiled) Promise.race([compiled, new Promise((r) => setTimeout(r, START_MAX))]).then(tidy);
      else tidy();
    }
  }

  CL.renderHQ = renderHQ; // for the tools that render the Archive pictures (docs/archive-renders.md)

  /** The quick picture: the same studio shot drawn by the live 3D view's own renderer, with no path
   *  tracing, for a device that cannot trace (no real graphics card, or the tracer failed on it).
   *  Same frame, angle and backdrop paper as renderHQ, with the live view's flat true colours and
   *  its soft floor shadow. opts: { width, height, camera, signal, backdrop, fill, lift, size,
   *  onProgress }. Resolves with a 2D canvas. */
  async function renderQuick(design, opts = {}) {
    const booth = await quickBooth(opts.width || 1080, opts.height || 1350);
    try { return await booth.shoot(design, opts); } finally { booth.dispose(); }
  }
  /** The backdrop of a quick picture: a colour, or [the middle, the corners], light round the product like the wall of
   *  the Studio's 3D stage (.studio-wall). */
  function layPaper(ctx, design, { backdrop }, W, H) {
    if (Array.isArray(backdrop)) {
      ctx.fillStyle = ctx.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.4, Math.hypot(W / 2, H * 0.6));
      backdrop.forEach((c, i) => ctx.fillStyle.addColorStop(i, c));
    } else ctx.fillStyle = backdrop || setOf(design).paper;
    ctx.fillRect(0, 0, W, H);
  }
  /** The same for several pictures of one size, without setting everything up again for each:
   *  { shoot(design, opts) → a 2D canvas, dispose() }. live: as the 3D view shows it, its colours flat, and nothing
   *  on the floor; else lit like the studio render. */
  async function quickBooth(W, H, live) {
    await CL.loadThree();
    const host = CL.h('div', { 'aria-hidden': 'true', style: { position: 'fixed', left: '-10000px', top: '0', width: `${W}px`, height: `${H}px`, pointerEvents: 'none' } });
    document.body.append(host);
    let view = null, first = true;
    const dispose = () => {
      if (view && view.ok) { try { view.dispose(); } catch (e) { /* a view that never got a context has nothing to free */ } }
      host.remove();
    };
    try {
      view = new CL.Preview3D(host, { autoRotate: false, interactive: false, lit: !live }); // throws where there is no WebGL
      if (!view.ok) throw new Error('3D view unavailable');
    } catch (e) { dispose(); throw e; }
    if (live) view._floor.visible = false;
    cancelAnimationFrame(view._raf); // each picture is drawn by hand below (it drew by itself until the first one)
    const r = view.renderer, gl = r.getContext();
    // drawn at twice the size where the device has the room, then scaled down: cleaner edges and print
    const room = weakDevice() || noGpu() ? 4e6 : 9e6;
    const twice = W * H * 4 <= room && Math.max(W, H) * 2 <= gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);

    async function shoot(design, opts = {}) {
      if (!(await view.setDesign(design))) throw new Error('3D view unavailable');
      if (opts.signal && opts.signal.aborted) throw new DOMException('cancelled', 'AbortError');
      cancelAnimationFrame(view._raf); // the one frame is drawn by hand below, so a hidden tab works too
      r.setPixelRatio(twice ? 2 : 1);
      r.setSize(W, H, false);
      aimShot(view.camera, design, opts, W, H);
      if (first) {
        if (!live) { // the studio room gives the product its shading
          const env = view.scene.environment;
          view.scene.environment = CL.Preview3D.internals.makeEnv(r, true);
          if (env) env.dispose();
        }
        // what the container is made of is learnt a kind at a time, the page given a turn between two (opts.rest
        // waits for more: a moment of rest). Together they held it for over half a second on a first visit.
        await view.learn(opts.rest || (() => new Promise((turn) => setTimeout(turn, 0))));
        if (opts.signal && opts.signal.aborted) throw new DOMException('cancelled', 'AbortError');
      }
      r.render(view.scene, view.camera);
      const out = document.createElement('canvas');
      out.width = W; out.height = H;
      const ctx = out.getContext('2d');
      layPaper(ctx, design, opts, W, H);
      ctx.imageSmoothingQuality = 'high';
      const s = opts.size || 1;
      if (s < 0.999) {
        // a smaller container (opts.size): the shot, scaled about the spot where it stands on the floor
        const foot = view.camera.position.clone().set(0, 0, 0).project(view.camera);
        const fx = ((foot.x + 1) / 2) * W, fy = ((1 - foot.y) / 2) * H;
        ctx.drawImage(r.domElement, fx - fx * s, fy - fy * s, W * s, H * s);
      } else ctx.drawImage(r.domElement, 0, 0, W, H);
      if (gl.isContextLost()) throw new Error('WebGL context lost');
      // the paper is painted first, so black there means the 3D picture itself came out black
      if (first && blankCanvas(out, [].concat(opts.backdrop || setOf(design).paper)[0])) throw new Error('the 3D picture came out black');
      first = false;
      if (opts.onProgress) opts.onProgress(1, 1, out);
      return out;
    }
    return { shoot, dispose };
  }
  CL.renderQuick = renderQuick;

  /** The last resort, for a browser with no WebGL at all: the 2D drawing on the backdrop paper, in
   *  the same frame (the container takes the same share of the height). opts as renderQuick. */
  async function renderFlat(design, opts = {}) {
    const W = opts.width || 1080, H = opts.height || 1350;
    const L = CL.models.layout(design.model);
    const tube = L.baseShell.y + L.baseShell.h - L.capShell.y; // the container's height, in drawing units
    const k1 = (H * (opts.fill || 0.66)) / tube, k = k1 * (opts.size || 1); // pixels per unit (full size, this size)
    // renderTight keeps 34 units free beside the container, 10 above and 22 below
    const vw = L.baseShell.w + 68, vh = tube + 32, w = Math.round(vw * k), h = Math.round((w * vh) / vw);
    const fonts = await CL.exporter.fontCSS(design).catch(() => '');
    if (opts.signal && opts.signal.aborted) throw new DOMException('cancelled', 'AbortError');
    const img = await CL.exporter.rasterize(CL.render.renderTight(design, { width: w, fontCSS: fonts }), w, h);
    const out = document.createElement('canvas');
    out.width = W; out.height = H;
    const ctx = out.getContext('2d');
    layPaper(ctx, design, opts, W, H);
    // where a full-size container would stand: a smaller one (opts.size) stands on the same line
    const floor = H / 2 + (tube * k1) / 2 - (opts.lift || 0) * H;
    ctx.drawImage(img, Math.round((W - w) / 2), Math.round(floor - tube * k - 10 * k));
    if (opts.onProgress) opts.onProgress(1, 1, out);
    return out;
  }

  /** Quick pictures one after the other, for the Studio's step 01 (js/studio/shape-photos.js), on every device and just as the 3D view shows the lipstick:
   *  { shoot(design, opts) → a 2D canvas, dispose() }, opts as renderQuick. */
  CL.photoBooth = async (W, H) => {
    const flat = (design, opts) => renderFlat(design, Object.assign({}, opts, { width: W, height: H }));
    try {
      const booth = await quickBooth(W, H, true);
      return { shoot: (design, opts) => booth.shoot(design, opts).catch((e) => { console.warn('3D picture not possible here, drawing the 2D one:', e); return flat(design, opts); }), dispose: booth.dispose };
    } catch (e) { return { shoot: flat, dispose() {} }; }
  };

  /* A tracer that takes the whole page down with it (a phone that runs out of memory) throws
     nothing to catch. So a trace is counted in this tab's sessionStorage while it runs in a tab
     that is on screen, and the count is cleared when it ends, in any way, with the page still
     alive. A count found at load means the page died in the middle of a trace: after one such
     try on a phone or tablet, two elsewhere, this tab gets the quick picture from then on.
     (Hidden and closing tabs are not counted: browsers end those for reasons of their own.) */
  const TRIES = 'coslab.traceTries';
  let strikes = 0, tracing = 0;
  try { strikes = Number(sessionStorage.getItem(TRIES)) || 0; } catch (e) { /* storage closed: nothing is counted */ }
  const noteTries = () => {
    const n = strikes + (tracing && !document.hidden ? 1 : 0);
    try { if (n) sessionStorage.setItem(TRIES, String(n)); else sessionStorage.removeItem(TRIES); } catch (e) { /* as above */ }
  };
  document.addEventListener('visibilitychange', () => { if (tracing) noteTries(); });
  window.addEventListener('pagehide', () => { if (tracing) { tracing = 0; noteTries(); } });
  // the tracer cannot start on this device, drew nothing or killed the page: it is not tried again on this page
  let traceBroken = strikes >= (weakDevice() ? 1 : 2);
  const canTrace = () => !traceBroken && !noGpu();

  /** A picture on every device. The traced studio render where the device can make it; else the
   *  quick picture from the 3D view; else, with no WebGL at all, the 2D drawing. A tracer that
   *  fails on the way (a set-up error, a lost context, a card that draws nothing) hands over to the
   *  next one instead of ending in "could not render". opts as renderHQ, plus onKind(kind), called
   *  when the picture being made is no longer the studio one: 'quick' | 'flat'. */
  /* The first studio render on a device waits for the browser to compile the path tracer's shader
     (half a minute or more without a shader cache). The browser keeps the compiled shader, so one
     tiny picture (64 x 80, one pass) made unseen once the Studio has settled leaves the real render
     only the light work. It counts as a trace (a page that dies in it gets the quick picture after),
     and a Render clicked meanwhile waits for it rather than racing it for the GPU. rest(): resolves when nothing
     on the page is on its way; its longer pieces wait for that. */
  let warming = null;
  function warmRender(rest) {
    if (warming || !canTrace() || job || document.hidden) return;
    warming = (async () => {
      tracing++;
      noteTries();
      try {
        await renderHQ(CL.templates.createDesign('blank-liptint', 'cl-sc01'), { width: 64, height: 80, samples: 1, look: 'studioB', rest });
      } catch (e) {
        if (e && e.tracer) traceBroken = true;
      } finally {
        tracing = Math.max(0, tracing - 1);
        strikes = 0;
        noteTries();
      }
    })();
  }
  CL.warmRender = warmRender;

  async function renderBest(design, opts = {}) {
    const say = (kind) => { if (opts.onKind) opts.onKind(kind); };
    if (warming) await warming;
    // a failure that came from Cancel stays a cancel
    const pass = (e) => { if ((e && e.name === 'AbortError') || (opts.signal && opts.signal.aborted)) throw new DOMException('cancelled', 'AbortError'); };
    if (canTrace()) {
      tracing++;
      noteTries();
      try {
        return await renderHQ(design, opts);
      } catch (e) {
        pass(e);
        if (e && e.tracer) traceBroken = true;
        console.warn('Studio render not possible here, making the quick picture:', e);
      } finally {
        // the page came through this try, whatever became of the picture
        tracing = Math.max(0, tracing - 1);
        strikes = 0;
        noteTries();
      }
    }
    say('quick');
    try {
      return await renderQuick(design, opts);
    } catch (e) {
      pass(e);
      console.warn('3D picture not possible here, drawing the 2D one:', e);
    }
    say('flat');
    return renderFlat(design, opts);
  }

  /** The picture for an Archive entry sent from the leave dialog: rendered here, unseen, while the
   *  visitor goes on elsewhere (the studio render where the device can, else the quick picture). */
  //  The Archive's own recipe (docs/archive-renders.md): one fixed camera, the tallest container at
  //  58.5% of the frame, all standing on one line, each at its true size. A community card then sits
  //  among the Archive's cards like one of them (the live view's angle and fill are not used).
  CL.renderForArchive = (design) => {
    const tallest = Math.max(...CL.models.MODELS.map((m) => m.h));
    const m = CL.models.getModel(design.model);
    return renderBest(CL.clone(design), { width: 640, height: 800, samples: 96, fill: 0.585, lift: 0.0765, size: m && tallest ? m.h / tallest : 1, light: () => true });
  };

  /* ---------- Render: one job at a time, shown in a dialog or as a small card in a corner ----------
     Leaving the dialog (outside click, Esc, another page, "Run in background") keeps the render
     going in the corner card; only Cancel stops it. */
  /** Address of the render worker (js/core/config.js); empty when the site has none. */
  const aiUrl = () => ((window.COSLAB_CONFIG || {}).renderApi || '').trim();
  const QUALITIES = () => [
    // AI: a quick 3D picture from this device, finished (light, reflections, clean-up) by the render worker
    ...(aiUrl() ? [['ai', 'AI', 1024, 1280, 1]] : []),
    // Draft 1080, Good 2K, Studio 4K (4:5, as the Archive's 4K pictures). Phones and other small
    // GPUs keep Good and Studio at 1280 × 1600: a picture of 2K or more needs more graphics memory
    // than an iPhone lets a tab have. The passes are the same everywhere.
    ['draft', t('ui.draft'), 1080, 1350, 64],
    weakDevice() ? ['good', t('ui.good'), 1280, 1600, 256] : ['good', t('ui.good'), 2048, 2560, 256],
    weakDevice() ? ['studio', t('ui.qualityStudio'), 1280, 1600, 512] : ['studio', t('ui.qualityStudio'), 3072, 3840, 512],
  ];
  let job = null; // { design, cam, q, ctrl, W, H, canvas, result, n, all, t0, state: 'running' | 'done' | 'failed' }
  let mode = null; // 'dialog' | 'dock' | null
  const views = new Set();
  const emit = () => views.forEach((fn) => fn());

  function savePng() {
    if (!job || !job.result) return;
    const a = document.createElement('a');
    a.download = `${(job.design.name || 'COSLAB').replace(/[\/:*?"<>|]+/g, ' ').trim()} - render.png`;
    a.href = job.result.toDataURL('image/png');
    a.click();
  }

  function statusText() {
    if (!job) return '';
    if (job.state === 'failed') return t(job.q === 'ai' ? 'ui.aiFail' : 'ui.renderFail');
    if (job.state === 'done') return `${t('ui.done')} · ${job.W} × ${job.H}px`;
    if (job.q === 'ai') return t('ui.aiWorking');
    if (!job.n) return t(job.kind === 'studio' ? 'ui.preparing' : 'ui.drawing');
    const left = job.n > 2 ? Math.round((((performance.now() - job.t0) / job.n) * (job.all - job.n)) / 1000) : null;
    return t('ui.pass', { n: job.n, all: job.all }) + (left != null ? ' · ' + t('ui.left', { s: left }) : '');
  }
  const isQuick = (j) => j.kind === 'quick' || j.kind === 'flat';
  // (a quick picture that takes the place of one already shown is there in a blink: its bar stays
  // full instead of dropping to nothing and back)
  const progress = () => (!job ? 0 : job.state === 'done' ? 100 : job.q === 'ai' ? (job.canvas ? 60 : 15) : isQuick(job) && job.ghost ? 100 : (job.n / job.all) * 100);
  // glide over about one pass so the bar creeps instead of hopping; jumps (first pass, AI, done) stay quick
  const passMs = () => (job && job.state === 'running' && job.q !== 'ai' && job.n > 1 ? Math.min(4000, (performance.now() - job.t0) / job.n) : 300);
  const paintBar = (bar) => {
    bar.style.setProperty('--hq-pass', `${Math.round(passMs())}ms`);
    bar.style.transform = `scaleX(${progress() / 100})`;
  };

  /** A quick picture of the design from the ordinary (not path traced) 3D view, at the given camera angle. */
  async function snapshot(design, cam, W, H) {
    await CL.loadThree();
    const host = CL.h('div', { 'aria-hidden': 'true', style: { position: 'fixed', left: '-10000px', top: '0', width: `${W / 2}px`, height: `${H / 2}px`, pointerEvents: 'none' } });
    document.body.append(host);
    const view = new CL.Preview3D(host, { autoRotate: false, interactive: false });
    try {
      if (!view.ok || !(await view.setDesign(design))) throw new Error('3D view unavailable');
      cancelAnimationFrame(view._raf); // frames are drawn by hand below, so a hidden tab works too
      if (cam) {
        const d = cam.position.clone().sub(view.target);
        const printed = (design.layers || []).some((l) => l.visible !== false);
        const yaw = Math.atan2(d.x, d.z);
        view.rotY = view.targetRotY = printed ? CL.clamp(yaw, PRINT_YAW - PRINT_PLAY, PRINT_YAW + PRINT_PLAY) : yaw;
        view.rotX = view.targetRotX = CL.clamp(Math.asin(CL.clamp(d.y / (d.length() || 1), -1, 1)), -0.05, 0.25);
      }
      view._resize();
      view._goHome();
      view._loop(0);
      cancelAnimationFrame(view._raf);
      const out = document.createElement('canvas');
      out.width = W; out.height = H;
      const ctx = out.getContext('2d');
      ctx.fillStyle = '#f2f2f2';
      ctx.fillRect(0, 0, W, H);
      ctx.drawImage(view.renderer.domElement, 0, 0, W, H);
      return out;
    } finally {
      view.dispose();
      host.remove();
    }
  }

  /** The finished picture for a quick one, from the render worker. */
  async function aiFinish(base, signal) {
    const res = await fetch(aiUrl(), {
      method: 'POST', signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: base.toDataURL('image/jpeg', 0.9) }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body.image) throw new Error(body.error || `render service ${res.status}`);
    const img = new Image();
    img.src = body.image;
    await img.decode();
    const out = document.createElement('canvas');
    out.width = img.naturalWidth; out.height = img.naturalHeight;
    out.getContext('2d').drawImage(img, 0, 0);
    return out;
  }

  /** wait: ms to leave the page alone first (an opening animation), before the heavy set-up starts.
   *  ghost: the picture this render takes the place of (the same design at another quality): it
   *  stays on the stage until the new one has a first frame. */
  /** What a render can show: the lipstick, its paper box, both. Only the studio render draws a box. */
  const canBox = (design, q) => !!design.box && q !== 'ai' && canTrace();

  async function start(design, cam, q, wait = 0, look = null, ghost = null, shot = 'tube') {
    if (job && job.ctrl) job.ctrl.abort();
    const [, , W, H, total] = QUALITIES().find(([id]) => id === q);
    const ctrl = new AbortController();
    // kind: the picture being made: 'ai' | 'studio' (traced) | 'quick' (the 3D view's) | 'flat' (the 2D drawing)
    if (!canBox(design, q)) shot = 'tube';
    const me = (job = { design, cam, q, shot, kind: q === 'ai' ? 'ai' : canTrace() ? 'studio' : 'quick', ctrl, W, H, look, paper: setOf(design).paper, canvas: null, ghost, result: null, n: 0, all: total, t0: performance.now(), state: 'running' });
    emit();
    try {
      if (wait) { await new Promise((r) => setTimeout(r, wait)); if (job !== me) return; }
      let out;
      if (q === 'ai') {
        const base = await snapshot(design, cam, W, H);
        if (job !== me) return;
        me.canvas = base; // shown while the worker is busy
        me.ghost = null;
        emit();
        out = await aiFinish(base, ctrl.signal);
        if (job !== me) return;
        me.W = out.width; me.H = out.height;
      } else {
        out = await renderBest(design, {
          width: W, height: H, samples: total, camera: cam, signal: ctrl.signal,
          look: look || undefined, onLook: (name) => { me.look = name; },
          ...(shot === 'tube' ? null : { box: CL.box.of(design), shot, fill: shot === 'set' ? 0.66 * CL.box.fitShot(design.model, W / H) : undefined }),
          // this device cannot trace (or the tracer gave up): the bar and the note start over for the quick picture
          onKind: (kind) => { if (job === me) { Object.assign(me, { kind, shot: 'tube', n: 0, all: 1, canvas: null, look: null }); emit(); } },
          // in the corner card (or a hidden tab) the render gives way to the rest of the page
          light: () => mode !== 'dialog' || document.hidden,
          pause: () => performance.now() < busyUntil,
          onProgress: (n, all, canvas) => {
            if (job !== me) return;
            me.n = n; me.all = all; me.canvas = me.live = canvas; me.ghost = null;
            emit();
          },
        });
        if (job !== me) return;
      }
      Object.assign(me, { result: out, canvas: out, ghost: null, state: 'done', ctrl: null });
      emit();
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      console.error(e);
      if (job === me) { Object.assign(me, { state: 'failed', ctrl: null }); emit(); }
    }
  }

  /** Stop (or dismiss) the render and close whatever shows it. */
  function cancel() {
    if (job && job.ctrl) job.ctrl.abort();
    job = null;
    showDialog(false);
    showDock(false);
  }
  /* The dialog and the corner card are two sizes of the same thing: one shrinks or grows into
     the place of the other, instead of one vanishing and the other popping up. */
  const MORPH_MS = 380;
  /** Picking another quality: the work waits this long (ms), so the highlight slides over first. */
  const SWITCH_MS = 260;
  let busyUntil = 0; // until then the render loop rests (see renderHQ's pause)
  const busyFor = (ms) => { busyUntil = Math.max(busyUntil, performance.now() + ms + 80); };
  /** A small still of the render, for the view that is leaving (the live canvas moves to the new one). */
  function ghostOf(canvas, max = 480) {
    if (!canvas || !canvas.width) return null;
    const g = document.createElement('canvas'), k = Math.min(1, max / canvas.width);
    g.width = Math.round(canvas.width * k); g.height = Math.round(canvas.height * k);
    try { g.getContext('2d').drawImage(canvas, 0, 0, g.width, g.height); } catch (e) { return null; }
    return g;
  }
  /** One card turns into the other: a plain shell (the card's paper and the picture, no text) moves
   *  and resizes from one place to the other with its corners kept round, the leaving card's text
   *  fades at once and the arriving card's text fades in when the shell lands. Scaling the two
   *  cards themselves squashed their text and corners and showed both, half see-through. */
  function morph(from, to, fromPic, toPic, ghost) {
    if (!from || !to || !from.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // the cards' own come-and-go animations (a small scale) are off before measuring, or the shell lands 4% off
    from.style.animation = 'none'; to.style.animation = 'none';
    const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
    if (!a.width || !b.width) return;
    const pa = fromPic && fromPic.getBoundingClientRect(), pb = toPic && toPic.getBoundingClientRect();
    const cs = getComputedStyle(to), fs = getComputedStyle(from);
    const box = (r, rad) => ({ left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', borderRadius: rad });
    const ease = 'cubic-bezier(0.32, 0.72, 0, 1)';
    busyFor(MORPH_MS + 200);
    const shell = CL.h('div.hq-morph', { 'aria-hidden': 'true' });
    shell.style.cssText = `position:fixed;z-index:1200;pointer-events:none;overflow:hidden;background:${cs.backgroundColor};box-shadow:${cs.boxShadow};left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px;border-radius:${cs.borderTopLeftRadius}`;
    let pic = null;
    if (pa && pb && pa.width && pb.width) {
      pic = CL.h('div');
      const bg = getComputedStyle(fromPic).backgroundColor;
      pic.style.cssText = `position:absolute;overflow:hidden;background:${bg && bg !== 'rgba(0, 0, 0, 0)' ? bg : '#f0efeb'};left:${pb.left - b.left}px;top:${pb.top - b.top}px;width:${pb.width}px;height:${pb.height}px;border-radius:${getComputedStyle(toPic).borderTopLeftRadius}`;
      if (ghost) { ghost.style.cssText = 'display:block;width:100%;height:100%;object-fit:cover'; pic.append(ghost); }
      shell.append(pic);
    }
    document.body.append(shell);
    // 1) the leaving card's text fades (its picture stays); 2) the shell takes its place and moves;
    // 3) the arriving card, already whole under the shell, shows as the shell fades. Never two
    // half see-through layers at once.
    const D = 60, T = D + MORPH_MS + 140, at = (ms) => Math.min(1, ms / T);
    // only the text and controls fade: a large panel with its own paper (the dialog's side) keeps its paper
    const area = a.width * a.height;
    const fadeText = (el) => {
      for (const kid of el.children) {
        if (fromPic && (kid === fromPic || fromPic.contains(kid))) continue;
        if (fromPic && kid.contains(fromPic)) { fadeText(kid); continue; }
        const r = kid.getBoundingClientRect(), bg = getComputedStyle(kid).backgroundColor;
        const paper = bg && bg !== 'transparent' && !/,\s*0\)$/.test(bg);
        if (paper && r.width * r.height > area * 0.2 && kid.children.length) fadeText(kid);
        else kid.animate([{ opacity: 1 }, { opacity: 0 }], { duration: D, easing: 'ease-in', fill: 'forwards' });
      }
    };
    fadeText(from);
    from.animate([{ opacity: 1 }, { opacity: 1, offset: 0.999 }, { opacity: 0 }], { duration: D, fill: 'forwards' });
    to.animate([{ opacity: 0 }, { opacity: 0, offset: at(D + MORPH_MS - 20) }, { opacity: 1, offset: at(D + MORPH_MS - 19) }, { opacity: 1 }], { duration: T, fill: 'backwards' });
    shell.animate([box(a, fs.borderTopLeftRadius), box(b, cs.borderTopLeftRadius)], { duration: MORPH_MS, delay: D, easing: ease, fill: 'both' });
    if (pic) {
      pic.animate([
        box({ left: pa.left - a.left, top: pa.top - a.top, width: pa.width, height: pa.height }, getComputedStyle(fromPic).borderTopLeftRadius),
        box({ left: pb.left - b.left, top: pb.top - b.top, width: pb.width, height: pb.height }, getComputedStyle(toPic).borderTopLeftRadius),
      ], { duration: MORPH_MS, delay: D, easing: ease, fill: 'both' });
    }
    const out = shell.animate([
      { opacity: 0 }, { opacity: 0, offset: at(D) }, { opacity: 1, offset: at(D) },
      { opacity: 1, offset: at(D + MORPH_MS - 10), easing: 'ease-out' }, { opacity: 0 },
    ], { duration: T, fill: 'forwards' });
    out.onfinish = out.oncancel = () => shell.remove();
  }
  /** The dialog opens out of the button that was pressed. */
  function growFrom(opener, el) {
    if (!opener || !el || !el.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const a = opener.getBoundingClientRect(), b = el.getBoundingClientRect();
    if (!a.width || !b.width) return;
    el.style.transformOrigin = '0 0';
    busyFor(420);
    el.animate([
      { transform: `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${a.width / b.width}, ${a.height / b.height})`, opacity: 0 },
      { opacity: 1, offset: 0.35 },
      { transform: 'none', opacity: 1 },
    ], { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' });
  }
  /** Leave the dialog: a running or finished render goes on in the corner. */
  function toDock() {
    const from = dialogEl && dialogEl.querySelector('.hq-modal'), stage = from && from.querySelector('.hq-pics');
    const ghost = job && ghostOf(job.canvas), shot = job && ghostOf(job.canvas);
    showDialog(false);
    if (job && job.state !== 'failed') {
      showDock(true);
      if (stage && ghost) stage.replaceChildren(ghost);
      morph(from, dockEl, from && from.querySelector('.hq-stage'), dockEl.querySelector('.hq-dock-thumb'), shot);
    } else job = null;
  }
  function toDialog() {
    const from = dockEl, thumb = from && from.querySelector('.hq-dock-thumb');
    const ghost = job && ghostOf(job.canvas), shot = job && ghostOf(job.canvas);
    showDock(false);
    showDialog(true);
    if (thumb && ghost) thumb.replaceChildren(ghost);
    const to = dialogEl && dialogEl.querySelector('.hq-modal');
    morph(from, to, thumb, to && to.querySelector('.hq-stage'), shot);
  }

  /* ---- zoom on the dialog's picture: wheel or pinch toward the pointer, drag to look around, the
     − / % / + pill, keys + - 0, double click 100% <-> 250%. It glides as the Studio's canvas does
     (zoom by ratios, eased each frame), and keeps going while the picture is traced and when the
     quality changes. No will-change, so the picture is drawn sharp at every size. ---- */
  const ZOOM_MAX = 6, ZOOM_STEP = 1.5;
  function zoomable(stage, pics, onKeys) {
    let z = 1, x = 0, y = 0, goal = null, raf = 0;
    const lvl = CL.h('button.hq-zoom-level', { type: 'button', title: t('ui.zoomReset'), 'aria-label': t('ui.zoomReset'), onclick: () => to(1, 0, 0) });
    const outB = CL.h('button.icon-btn.sm', { type: 'button', title: t('ui.zoomOut'), 'aria-label': t('ui.zoomOut'), html: CL.icon('zoomOut'), onclick: () => by(1 / ZOOM_STEP) });
    const inB = CL.h('button.icon-btn.sm', { type: 'button', title: t('ui.zoomIn'), 'aria-label': t('ui.zoomIn'), html: CL.icon('zoomIn'), onclick: () => by(ZOOM_STEP) });
    // full screen: the picture alone on the whole screen (where the browser cannot, e.g. iPhone, it fills the window)
    const isFull = () => document.fullscreenElement === stage || stage.classList.contains('is-full');
    const fullB = CL.h('button.icon-btn.sm.hq-full', { type: 'button' });
    const syncFull = () => {
      const on = isFull(), label = t(on ? 'ui.fullScreenExit' : 'ui.fullScreen');
      fullB.innerHTML = CL.icon(on ? 'shrink' : 'expand');
      fullB.title = label; fullB.setAttribute('aria-label', label);
      to(1, 0, 0, true); // the stage changed size: start again from the whole picture
    };
    const toggleFull = () => {
      if (document.fullscreenElement === stage) document.exitFullscreen();
      else if (stage.classList.contains('is-full')) { stage.classList.remove('is-full'); syncFull(); }
      else if (stage.requestFullscreen) {
        // refused, or left waiting (some in-app browsers): fill the window instead
        const fallback = () => { if (document.fullscreenElement !== stage && !stage.classList.contains('is-full')) { stage.classList.add('is-full'); syncFull(); } };
        stage.requestFullscreen().catch(fallback);
        setTimeout(fallback, 500);
      }
      else { stage.classList.add('is-full'); syncFull(); }
    };
    fullB.addEventListener('click', toggleFull);
    stage.addEventListener('fullscreenchange', () => { if (document.fullscreenElement === stage) stage.classList.remove('is-full'); syncFull(); });
    const pill = CL.h('div.hq-zoom', null, outB, lvl, inB, fullB);
    const clamp = (nz, nx, ny) => {
      const r = stage.getBoundingClientRect(), mx = (nz - 1) * r.width / 2, my = (nz - 1) * r.height / 2;
      return [nz, Math.max(-mx, Math.min(mx, nx)), Math.max(-my, Math.min(my, ny))];
    };
    const apply = () => {
      pics.style.transform = z === 1 && !x && !y ? '' : `translate(${CL.round(x, 2)}px, ${CL.round(y, 2)}px) scale(${CL.round(z, 4)})`;
      const g = goal ? goal[0] : z;
      // the text changed in place, and only when it changes (a new text node every frame made frames wait)
      const pct = Math.round(g * 100) + '%';
      if (lvl.textContent !== pct) { if (lvl.firstChild && lvl.firstChild.nodeType === 3) lvl.firstChild.data = pct; else lvl.textContent = pct; }
      outB.setAttribute('aria-disabled', String(g <= 1.001));
      inB.setAttribute('aria-disabled', String(g >= ZOOM_MAX - 0.001));
      stage.classList.toggle('is-zoomed', g > 1.001);
    };
    const frame = () => {
      raf = 0;
      if (!goal) return;
      const k = 0.25, lz = Math.log(z) + (Math.log(goal[0]) - Math.log(z)) * k;
      z = Math.exp(lz); x += (goal[1] - x) * k; y += (goal[2] - y) * k;
      if (Math.abs(z - goal[0]) < 0.001 && Math.abs(x - goal[1]) < 0.3 && Math.abs(y - goal[2]) < 0.3) { [z, x, y] = goal; goal = null; }
      apply();
      if (goal) raf = requestAnimationFrame(frame);
    };
    const to = (nz, nx, ny, now) => {
      goal = clamp(Math.max(1, Math.min(ZOOM_MAX, nz)), nx, ny);
      if (now || matchMedia('(prefers-reduced-motion: reduce)').matches) { [z, x, y] = goal; goal = null; apply(); return; }
      apply();
      if (!raf) raf = requestAnimationFrame(frame);
    };
    // zoom by a ratio about a point of the stage (from its centre), so that point stays put
    const by = (f, px = 0, py = 0) => {
      const [gz, gx, gy] = goal || [z, x, y];
      const nz = Math.max(1, Math.min(ZOOM_MAX, gz * f)), r = nz / gz;
      to(nz, px - (px - gx) * r, py - (py - gy) * r);
    };
    const at = (e) => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2]; };
    stage.addEventListener('wheel', (e) => {
      e.preventDefault();
      const d = Math.max(-140, Math.min(140, e.deltaMode ? e.deltaY * 33 : e.deltaY));
      by(Math.exp(-d * (e.ctrlKey ? 0.012 : 0.0024)), ...at(e));
    }, { passive: false });
    // drag to look around; two fingers pinch
    const pts = new Map();
    let last = null, pinch = null;
    stage.addEventListener('pointerdown', (e) => {
      if (e.button || e.target.closest('.hq-zoom')) return;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      stage.setPointerCapture(e.pointerId);
      if (goal) { [z, x, y] = goal; goal = null; apply(); }
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, z }; }
      last = [e.clientX, e.clientY];
      if (z > 1) stage.classList.add('is-panning');
    });
    stage.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pinch && pts.size === 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
        const mid = at({ clientX: (a[0] + b[0]) / 2, clientY: (a[1] + b[1]) / 2 });
        const nz = Math.max(1, Math.min(ZOOM_MAX, pinch.z * d / pinch.d)), r = nz / z;
        [z, x, y] = clamp(nz, mid[0] - (mid[0] - x) * r, mid[1] - (mid[1] - y) * r);
        apply();
        return;
      }
      if (z <= 1 || !last) return;
      [z, x, y] = clamp(z, x + e.clientX - last[0], y + e.clientY - last[1]);
      last = [e.clientX, e.clientY];
      apply();
    });
    const up = (e) => {
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = null;
      last = pts.size ? [...pts.values()][0] : null;
      if (!pts.size) stage.classList.remove('is-panning');
    };
    stage.addEventListener('pointerup', up);
    stage.addEventListener('pointercancel', up);
    stage.addEventListener('dblclick', (e) => {
      if (e.target.closest('.hq-zoom')) return;
      const [gz] = goal || [z];
      if (gz > 1.001) to(1, 0, 0); else by(2.5, ...at(e));
    });
    onKeys((e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, textarea')) return;
      if (e.key === '+' || e.key === '=') by(ZOOM_STEP);
      else if (e.key === '-' || e.key === '_') by(1 / ZOOM_STEP);
      else if (e.key === '0') to(1, 0, 0);
      else if (e.key === 'f' || e.key === 'F') toggleFull();
      else return;
      e.preventDefault();
    });
    apply();
    syncFull();
    pill.hidden = true;
    return { pill, show: (on) => { pill.hidden = !on; } };
  }

  /* ---- dialog ---- */
  let dialogEl = null, dialogOpener = null;
  function showDialog(on) {
    const host = document.getElementById('modalHost');
    if (!on) {
      if (dialogEl) {
        views.delete(dialogEl._sync);
        const gone = dialogEl;
        gone.classList.add('is-leaving'); // fades out, then goes
        setTimeout(() => gone.remove(), MORPH_MS);
        dialogEl = null;
        window.removeEventListener('hashchange', toDock);
        if (gone._release) gone._release(false);
        if (dialogOpener && dialogOpener.isConnected) dialogOpener.focus();
      }
      if (mode === 'dialog') mode = null;
      CL.Preview3D.hold = false;
      return;
    }
    mode = 'dialog';
    CL.Preview3D.hold = true; // the live 3D view behind the dialog stops drawing
    dialogOpener = document.activeElement;
    const pics = CL.h('div.hq-pics');
    const stage = CL.h('div.ex-preview.hq-stage', null, pics);
    const bar = CL.h('i.hq-bar-fill');
    const status = CL.h('p.hq-status', { 'aria-live': 'polite' });
    const saveBtn = CL.h('button.btn.btn-primary', { type: 'button', html: CL.icon('download') + `<span>${t('ui.savePng')}</span>`, onclick: savePng });
    const note = CL.h('p.hq-note');
    const bgBtn = CL.h('button.btn.btn-second', { type: 'button', text: t('ui.runInBackground'), onclick: toDock });
    const stopBtn = CL.h('button.btn.btn-ghost', { type: 'button', onclick: cancel });
    // Add to Archive: the side of the dialog turns into a short form (design name, author) and back
    const shareBtn = CL.h('button.btn.btn-second', { type: 'button', text: t('ui.toArchive'), onclick: () => sharing(true) });
    const nameIn = CL.h('input.input', { type: 'text', maxlength: '60', autocomplete: 'off' });
    const authorIn = CL.h('input.input', { type: 'text', maxlength: '16', autocomplete: 'name', 'aria-required': 'true', oninput: () => CL.fieldError(authorIn, null) });
    const field = (label, input) => CL.h('label.field.hq-field', null, CL.h('span.label', { text: label }), input);
    const sendBtn = CL.h('button.btn.btn-primary', { type: 'submit', text: t('ui.send') });
    const form = CL.h('form.hq-share', { hidden: true, novalidate: true, onsubmit: (e) => { e.preventDefault(); send(); } },
      CL.h('p.hq-note', { text: t(CL.community.server() ? 'ui.toArchiveReview' : 'ui.toArchiveNote') }),
      field(t('ui.designName'), nameIn),
      field(t('ui.authorName'), authorIn),
      CL.h('div.modal-actions', null,
        CL.h('button.btn.btn-ghost', { type: 'button', text: t('common.back'), onclick: () => sharing(false) }),
        sendBtn));
    let sent = null; // the result already added, so the same picture is not added twice
    function sharing(on) {
      form.hidden = !on;
      main.hidden = on;
      if (!on) { (shareBtn.hidden ? stopBtn : shareBtn).focus(); return; }
      nameIn.value = nameIn.value || job.design.name || '';
      authorIn.value = authorIn.value || (CL.store.settings.author || {}).name || '';
      CL.fieldError(authorIn, null);
      (authorIn.value ? nameIn : authorIn).focus();
    }
    async function send() {
      const author = authorIn.value.trim();
      if (!author) { CL.fieldError(authorIn, t('ui.authorNeeded')).focus(); return; }
      if (!job || !job.result || sendBtn.disabled) return;
      const result = job.result, design = CL.clone(job.design), name = nameIn.value || job.design.name;
      // the card is pictured the Archive's way (renderForArchive), not with this render's angle and
      // size, so it stands among the Archive's cards at its true size. Made out of sight: the dialog
      // is free at once and a note turns into the answer.
      sent = result;
      CL.store.saveSettings({ author: Object.assign({}, CL.store.settings.author, { name: author }) });
      sharing(false);
      bd._sync();
      const note = CL.toast(t('ui.toArchiveSending'), 'sparkles', true);
      let entry = null;
      try { entry = await CL.community.add({ name, author, design, canvas: await CL.renderForArchive(design) }); }
      catch (e) { console.warn('Archive send failed:', e); }
      if (!entry) { sent = null; bd._sync(); note.update(t(CL.community.server() ? 'ui.toArchiveOffline' : 'ui.toArchiveFail'), 'close'); return; }
      note.update(t(entry.pending ? 'ui.sentForReview' : 'ui.sentToArchive'));
    }
    const stillOf = () => (job.state === 'done' ? job.canvas : ghostOf(job.canvas, 1080) || job.ghost);
    const pick = CL.h('div.segmented.block.hq-quality', { role: 'radiogroup', 'aria-label': t('ui.quality') },
      ...QUALITIES().map(([id, label, w, h]) => CL.h('button', {
        type: 'button', role: 'radio', 'data-id': id, title: `${w} × ${h}px`,
        onclick: () => {
          if (!job || job.q === id) return;
          CL.store.saveSettings({ renderPick: id }); // the visitor's own choice wins over the automatic one
          // Same studio, only the quality changes. The picture on the stage stays until the new one
          // shows: a finished one as it is, one still being traced as a still (its own canvas goes
          // blank when that render is stopped). The work starts once the highlight has slid over.
          start(job.design, job.cam, id, SWITCH_MS, job.look, stillOf(), job.shot);
        },
      }, label)));
    const shots = CL.h('div.segmented.block.hq-quality', { role: 'radiogroup', 'aria-label': t('box.step') },
      ...[['tube', 'gallery.shotTube'], ['set', 'gallery.shotSet'], ['box', 'gallery.shotBox']].map(([id, key]) => CL.h('button', {
        type: 'button', role: 'radio', 'data-id': id, text: t(key),
        onclick: () => { if (job && job.shot !== id) start(job.design, job.cam, job.q, SWITCH_MS, job.look, stillOf(), id); },
      })));
    const main = CL.h('div.hq-main', null,
      note,
      shots,
      pick,
      CL.h('div.hq-bar', null, bar),
      status,
      CL.h('div.modal-actions', null, stopBtn, bgBtn, shareBtn, saveBtn));
    const modal = CL.h('div.modal.ex-modal.hq-modal', { role: 'dialog', 'aria-modal': 'true', 'aria-label': t('ui.renderTitle') },
      stage,
      CL.h('div.ex-side', null,
        CL.h('div.ex-head', null,
          CL.h('h3', { text: t('ui.renderTitle') }),
          // × stops the render and closes it; "Run in background" (and Esc / a click outside) keeps it going in the corner
          CL.h('button.icon-btn.sm.hq-x', { type: 'button', 'aria-label': t('common.close'), title: t('common.close'), html: CL.icon('close'), onclick: cancel })),
        main,
        form));
    const bd = CL.h('div.modal-backdrop', { onclick: (e) => { if (e.target === bd) toDock(); } }, modal);
    const zoom = zoomable(stage, pics, (fn) => modal.addEventListener('keydown', fn));
    stage.append(zoom.pill);
    let shown = false; // the dialog has been drawn once: from then on a new picture fades in
    // Phones show the whole picture, with room at its sides. The render's paper is lit (lighter
    // up top, the floor and its shadow below), so a flat paper colour there showed the picture's
    // edges as a cut. The room is filled with the picture's own outer columns, row by row: the
    // picture runs on to the stage's edges. Read again at most every 1.2 s (a GPU read).
    const EDGE_ROWS = 24, edgeCv = document.createElement('canvas');
    edgeCv.width = 2; edgeCv.height = EDGE_ROWS;
    let edgeOf = null, edgeAt = 0, edgeBg = '';
    const edgeFill = (pic) => {
      if (pic === edgeOf && performance.now() - edgeAt < 1200) return edgeBg;
      try {
        const g = edgeCv.getContext('2d', { willReadFrequently: true });
        g.drawImage(pic, 0, 0, 1, pic.height, 0, 0, 1, EDGE_ROWS);
        g.drawImage(pic, pic.width - 1, 0, 1, pic.height, 1, 0, 1, EDGE_ROWS);
        const d = g.getImageData(0, 0, 2, EDGE_ROWS).data;
        const side = (x) => 'linear-gradient(' + Array.from({ length: EDGE_ROWS }, (_, y) => {
          const i = (y * 2 + x) * 4;
          return `rgb(${d[i]},${d[i + 1]},${d[i + 2]}) ${CL.round(((y + 0.5) / EDGE_ROWS) * 100, 2)}%`;
        }).join(',') + ')';
        edgeBg = `${side(0)} left / 50% 100% no-repeat, ${side(1)} right / 50% 100% no-repeat`;
      } catch (e) { edgeBg = ''; }
      edgeOf = pic; edgeAt = performance.now();
      return edgeBg;
    };
    bd._sync = () => {
      if (!job) return;
      // not the studio render after all: the one line that says so shows on phones too (editor.css)
      const quick = isQuick(job);
      note.textContent = t(job.q === 'ai' ? 'ui.aiNote' : quick ? 'ui.quickNote' : 'ui.renderNote');
      note.classList.toggle('is-quick', quick);
      [[pick, job.q], [shots, job.shot]].forEach(([el, id]) => el.querySelectorAll('button').forEach((b) => { const on = b.dataset.id === id; b.classList.toggle('is-active', on); b.setAttribute('aria-checked', String(on)); }));
      shots.hidden = quick || !canBox(job.design, job.q);
      // The stage is never empty between two renders of one design: the picture that was there
      // (job.ghost) stays until the new one has a first frame, which then fades in over it.
      // (Not when a traced render ends: its finished copy takes the place of the canvas it was
      // traced on, job.live, which goes blank at that moment. A fade there dipped to nothing.)
      const pic = job.state === 'failed' ? null : job.canvas || job.ghost;
      // where the picture does not fill the stage (phones show all of it, with room at the sides),
      // the room around it is its own backdrop paper: no dark bars beside a light picture
      stage.style.background = pic ? (edgeFill(pic) || job.paper) : '';
      zoom.show(!!pic);
      if (!pic) pics.replaceChildren();
      else if (pic.parentNode !== pics) {
        const top = pics.lastElementChild;
        if (shown && pic === job.canvas && !(top && top === job.live) && pic.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          pics.append(pic);
          pic.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' })
            .finished.then(() => { while (pic.previousElementSibling) pic.previousElementSibling.remove(); }, () => {});
        } else pics.replaceChildren(pic);
      }
      shown = true;
      paintBar(bar);
      // which studio lit this picture (one is picked at random for every render)
      status.textContent = statusText() + (job.look && job.kind === 'studio' ? ' · ' + job.look.replace('studio', t('ui.qualityStudio') + ' ') : '');
      // running: Cancel + Run in background; done: Close + Save. A quick picture is there in a blink,
      // so its row is the finished one from the start (no other pair of buttons flashing by): Save
      // answers as soon as the picture is in.
      const busy = job.state === 'running' && !quick;
      saveBtn.hidden = job.state === 'failed' || busy;
      bgBtn.hidden = !busy;
      // only a finished picture goes to the Archive, once (the form closes if the picture changes)
      shareBtn.hidden = saveBtn.hidden || !job.result || job.design.focus === 'box'; // the Archive pictures the lipstick
      shareBtn.disabled = !!job.result && sent === job.result;
      shareBtn.textContent = shareBtn.disabled ? t('ui.sent') : t('ui.toArchive');
      if (!form.hidden && (job.state !== 'done' || !job.result)) sharing(false);
      stopBtn.textContent = busy ? t('common.cancel') : t('common.close');
    };
    dialogEl = bd;
    views.add(bd._sync);
    window.addEventListener('hashchange', toDock);
    host.replaceChildren(bd);
    // keys stay in the dialog: Tab loops, Escape docks, Studio shortcuts wait (focus goes back above)
    bd._release = CL.trapModal(modal, toDock);
    bd._sync();
    (!bgBtn.hidden ? bgBtn : !saveBtn.hidden ? saveBtn : stopBtn).focus();
  }

  /* ---- corner card ---- */
  let dockEl = null;
  function showDock(on) {
    if (!on) {
      if (dockEl) {
        const gone = dockEl;
        views.delete(gone._sync);
        gone.classList.add('is-leaving'); // slides out, then goes
        setTimeout(() => gone.remove(), MORPH_MS);
        dockEl = null;
      }
      if (mode === 'dock') mode = null;
      return;
    }
    mode = 'dock';
    if (dockEl) { dockEl._sync(); return; }
    const thumb = CL.h('button.hq-dock-thumb', { type: 'button', title: t('ui.openRender'), 'aria-label': t('ui.openRender'), onclick: toDialog });
    const bar = CL.h('i.hq-bar-fill');
    const status = CL.h('span.hq-dock-status', { 'aria-live': 'polite' });
    const saveBtn = CL.h('button.icon-btn.sm', { type: 'button', title: t('ui.savePng'), 'aria-label': t('ui.savePng'), html: CL.icon('download'), onclick: savePng });
    const openBtn = CL.h('button.icon-btn.sm', { type: 'button', title: t('ui.openRender'), 'aria-label': t('ui.openRender'), html: CL.icon('image'), onclick: toDialog });
    const closeBtn = CL.h('button.icon-btn.sm', { type: 'button', html: CL.icon('close'), onclick: cancel });
    const el = CL.h('aside.hq-dock', { 'aria-label': t('ui.renderTitle') },
      thumb,
      CL.h('div.hq-dock-body', null,
        CL.h('div.hq-dock-head', null, CL.h('strong', { text: t('ui.renderTitle') }), openBtn, saveBtn, closeBtn),
        CL.h('div.hq-bar', null, bar),
        status));
    el._sync = () => {
      if (!job) return;
      if (job.canvas && job.canvas.parentNode !== thumb) thumb.replaceChildren(job.canvas);
      paintBar(bar);
      status.textContent = statusText();
      saveBtn.hidden = job.state !== 'done';
      const stopLabel = job.state === 'running' ? t('common.cancel') : t('common.close');
      closeBtn.title = stopLabel;
      closeBtn.setAttribute('aria-label', stopLabel);
      el.classList.toggle('is-done', job.state === 'done');
    };
    // the whole card opens the dialog again, not only the thumbnail
    el.addEventListener('click', (e) => { if (!e.target.closest('button')) toDialog(); });
    dockEl = el;
    views.add(el._sync);
    document.body.append(el);
    el._sync();
  }

  /** Render dialog: pick a quality, watch the image clear up, then save the PNG.
   *  shot: what to picture first when the design has a box, 'tube' | 'box' | 'set'. */
  CL.openRender = function (source, camera, shot = 'tube') {
    const design = CL.clone(source);
    const pressed = document.activeElement && document.activeElement.closest && document.activeElement.closest('button, a');
    // Without a choice of their own: devices without a real GPU (or phones) send the work to the
    // render worker, devices with one render here.
    let q = CL.store.settings.renderPick;
    if (!QUALITIES().some(([id]) => id === q)) q = aiUrl() && (noGpu() || weakDevice()) ? 'ai' : 'good';
    const cam = camera ? { position: camera.position.clone(), quaternion: camera.quaternion.clone(), fov: camera.fov } : null;
    showDock(false);
    start(design, cam, q, 460, null, null, shot); // the dialog opens first, then the work begins
    showDialog(true);
    growFrom(pressed, dialogEl && dialogEl.querySelector('.hq-modal'));
  };
})(window.CL);
