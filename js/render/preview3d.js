/* ==========================================================
   COSLAB — 3D preview (Three.js)
   Shows the real container meshes exported from the Blender file
   (assets/models/*.bin, loaded on demand). Colour, gradient and clear
   plastic are driven by the design; artwork is projected on the front.
   ========================================================== */
(function (CL) {
  const TUBE_H = 5.4; // every container is scaled to this height in the scene
  const FOV = 26, TURN_MS = 1000; // the camera's lens; how long the 2D drawing takes to turn into the 3D view
  // A computer without a graphics card (html.is-lite, see index.html) draws 3D with the CPU: the live
  // views there draw 30 frames a second, which leaves the CPU time for the rest of the page. Edge
  // smoothing stays on: without it the seam between cap and body breaks up into dots.
  const LITE = document.documentElement.classList.contains('is-lite');

  const FINISH = {
    matte: { roughness: 0.85, metalness: 0, specularIntensity: 0.15 },
    satin: { roughness: 0.4, metalness: 0, specularIntensity: 0.35 },
    gloss: { roughness: 0.16, metalness: 0, specularIntensity: 0.5 },
    metallic: { roughness: 0.38, metalness: 0.75 },
  };

  // how much tinted clear plastic keeps its own colour over the lights (0 = fully lit, 1 = flat)
  const TRUE_COLOR = '0.4';
  // Coloured parts show their own colour flat, with no lighting at all: no shading, no highlights
  // or light streaks, so the colour reads the same all over the tube (the HQ render keeps the lights)
  // lit: a still (the quick picture) keeps the lights, like the HQ render
  const trueColor = (m, key, lit) => {
    if (lit) { m.customProgramCacheKey = () => 'clLit-' + key; return m; }
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <output_fragment>', `
          outgoingLight = diffuseColor.rgb;
          #include <output_fragment>`);
    };
    m.customProgramCacheKey = () => 'clFlat-' + key;
    return m;
  };

  const MODEL_VERSION = 16;
  const modelCache = new Map();

  /** Load one container: { body, cap, wand, foot, wiper, art_body, art_cap } as raw attributes (mm, y-up).
   *  Read off the page (js/render/parsers.js): reading it here held the page about 0.1 s. */
  function loadModel(id) {
    if (!modelCache.has(id)) {
      const m = CL.models.getModel(id);
      const meta = m && { square: (m.shape || m.silhouette) === 'square', bore: m.cavity[m.cavity.length - 1][1], seam: m.seam };
      const p = CL.parseFile('model', `assets/models/${id}.bin?v=${MODEL_VERSION}`, meta);
      p.catch(() => modelCache.delete(id)); // allow a retry after a network error
      modelCache.set(id, p);
    }
    return modelCache.get(id);
  }

  /* Where cap meets body. The models leave a slot between the body's shoulder and the cap's bottom
     face, 0.08 mm high and about 5 mm deep. No light gets into it, so the HQ render drew it as a
     broken, near-black line round the tube (on a pale tube, a dark scratch), and the live view, all
     flat colour, showed no seam at all. An opaque part has the slot closed and a small groove in its
     place: the edge at the seam is cut back SEAM_BEVEL of the container's height along the wall and
     SEAM_DEPTH times that into the part (each container fills the frame, so the groove is the same
     few pixels in every picture), and its flat face under the cap (on the cap, over the body) moves
     up against the other part. In the render the groove takes the light in and shows as one fine,
     even line in a deeper tone of the part's own colour, like the seam the 2D drawing draws; the
     live view paints it so (_opaque): SEAM_TONE times the colour itself, at least SEAM_FLOOR of it
     (a dark part gets a softer line, as in the render), fully at the bottom of the groove and
     fading out to the wall's edge, so it is as fine as the render's. Clear plastic lets the light
     into the slot, so it keeps the model as it is. */
  // the size and tone are shared with the 2D drawing, which paints the same line (lipstick-svg.js)
  const { SEAM_BEVEL, SEAM_TONE, SEAM_FLOOR } = CL.render, SEAM_DEPTH = 2;
  const grooved = new WeakMap();
  /** A copy of a part's raw data (raw.body or raw.cap) with the seam closed and grooved; its corners
   *  from `seam` on are the groove's, by twos: on the wall's edge, then at the bottom of the groove.
   *  Positions are in 1/200 mm: the faces end one unit from the seam (a 0.01 mm gap, nothing to see). */
  function seamGroove(raw, key, m) {
    if (grooved.has(raw)) return grooved.get(raw);
    const S = Math.round(m.seam * 200), b = Math.max(4, Math.round(SEAM_BEVEL * m.h * 200));
    const side = key === 'body' ? -1 : 1; // the part lies below (body) or above (cap) the seam
    const { q, n, x } = raw, nv = q.length / 3;
    const at = (i) => q[i * 3] + ',' + q[i * 3 + 1] + ',' + q[i * 3 + 2];
    // the outside skin's corners within 0.3 mm of the seam: its wall (normal level and turned out)
    // and the flat face turned to the other part (up on the body, down on the cap)
    const walls = [], faces = [], wallAt = new Map();
    new Set(x.subarray(raw.outer)).forEach((i) => {
      if (Math.abs(q[i * 3 + 1] - S) > 60) return;
      const ny = n[i * 4 + 1] / 127;
      if (Math.abs(ny) < 0.5 && n[i * 4] * q[i * 3] + n[i * 4 + 2] * q[i * 3 + 2] > 0) { walls.push(i); wallAt.set(at(i), i); }
      else if (ny * side < -0.9) faces.push(i);
    });
    // the face's corners on the outside edge share their place with a corner of the wall
    const rim = new Map();
    faces.forEach((f) => { const w = wallAt.get(at(f)); if (w !== undefined) rim.set(f, w); });
    if (!rim.size) { grooved.set(raw, raw); return raw; }
    const cols = new Set([...rim.values()].map((w) => q[w * 3] + ',' + q[w * 3 + 2]));
    // every edge between two rim corners that only one face triangle has: the outside edge
    const edges = new Map();
    for (let t = raw.outer; t < x.length; t += 3) {
      for (let k = 0; k < 3; k++) {
        const a = x[t + k], c = x[t + (k + 1) % 3];
        if (!rim.has(a) || !rim.has(c)) continue;
        const id = Math.min(a, c) + ',' + Math.max(a, c);
        const e = edges.get(id);
        if (e) e.count++; else edges.set(id, { a, c, count: 1 });
      }
    }
    const Q = new Int16Array((nv + rim.size * 2) * 3), N = new Int8Array((nv + rim.size * 2) * 4);
    Q.set(q); N.set(n);
    // the wall runs on to the groove; the face closes the slot
    walls.forEach((w) => {
      if (!cols.has(q[w * 3] + ',' + q[w * 3 + 2])) return;
      const y = q[w * 3 + 1];
      if (side < 0 ? y > S - b && y <= S + 2 : y < S + b && y >= S - 2) Q[w * 3 + 1] = S + side * b;
    });
    // (the body's shoulder rises to just under the seam; the cap's face, level with it at the
    // edge, steps just clear of it)
    faces.forEach((f) => {
      const d = (Q[f * 3 + 1] - S) * side; // how far into its own part
      if (side < 0 ? d > 1 : d < 1) Q[f * 3 + 1] = S + side;
    });
    // the face's edge moves in by the groove's depth, along the wall's normal; each rim corner gets
    // two new corners for the groove's side (on the wall's edge and on the face's), with its normal
    const extra = new Map();
    let k = nv;
    rim.forEach((w, f) => {
      const wx = n[w * 4], wz = n[w * 4 + 2], l = Math.hypot(wx, wz) || 1;
      Q[f * 3] = Math.round(q[f * 3] - (b * SEAM_DEPTH * wx) / l);
      Q[f * 3 + 2] = Math.round(q[f * 3 + 2] - (b * SEAM_DEPTH * wz) / l);
      const bx = wx / l, by = -side * SEAM_DEPTH, bz = wz / l, bl = Math.hypot(bx, by, bz);
      const nb = [Math.round((127 * bx) / bl), Math.round((127 * by) / bl), Math.round((127 * bz) / bl), 0];
      extra.set(f, [k, k + 1]);
      for (const [src, dst] of [[w, k], [f, k + 1]]) { Q.set(Q.subarray(src * 3, src * 3 + 3), dst * 3); N.set(nb, dst * 4); }
      k += 2;
    });
    const add = [];
    const P = (i) => [Q[i * 3], Q[i * 3 + 1], Q[i * 3 + 2]];
    edges.forEach(({ a, c, count }) => {
      if (count !== 1) return;
      const [wa, fa] = extra.get(a), [wc, fc] = extra.get(c);
      // turned outwards, the same way as the groove side's normal
      const A = P(wa), B = P(wc), C = P(fc);
      const u = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], v = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
      const cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const outward = cr[0] * N[wa * 4] + cr[1] * N[wa * 4 + 1] + cr[2] * N[wa * 4 + 2] > 0;
      add.push(...(outward ? [wa, wc, fc, wa, fc, fa] : [wa, fc, wc, wa, fa, fc]));
    });
    const X = new Uint32Array(x.length + add.length);
    X.set(x); X.set(add, x.length);
    const out = { q: Q, n: N, x: X, outer: raw.outer, seam: nv };
    grooved.set(raw, out);
    return out;
  }

  function makeGeometry(raw) {
    const g = new THREE.BufferGeometry();
    const n = raw.q.length / 3;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < pos.length; i++) pos[i] = raw.q[i] / 200;
    const nor = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) nor[i * 3 + k] = raw.n[i * 4 + k] / 127;
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setIndex(new THREE.BufferAttribute(raw.x, 1));
    return g;
  }

  /** Half-width of a part's front profile ([[height, half-width], …], rising) at height y. */
  function profileAt(profile, y) {
    if (y <= profile[0][0]) return profile[0][1];
    for (let i = 1; i < profile.length; i++) {
      if (y <= profile[i][0]) {
        const a = profile[i - 1], b = profile[i];
        return a[1] + (b[1] - a[1]) * ((y - a[0]) / Math.max(b[0] - a[0], 1e-6));
      }
    }
    return profile[profile.length - 1][1];
  }

  /** The outside skin of a part, told apart from the rest of its mesh: one flag per triangle of
   *  the stretch that starts at raw.outer. That stretch also holds the body's fine bore, its neck
   *  with the thread, the cap's thread socket and its inner ledges. Whatever belongs on the skin
   *  alone (a fading coat of colour, glitter) has to leave those out: under a fading colour they
   *  doubled it inside or showed as tinted patches around the thread.
   *  A triangle is skin when it does not face the tube's axis and lies on the part's front profile
   *  (or closes the part: bottom, top, rim), between y0 and y1 (so the body's neck is not skin). */
  function skinOf(raw, profile, y0, y1, square) {
    if (raw._skin) return raw._skin;
    const n = (raw.x.length - raw.outer) / 3, flags = new Uint8Array(n);
    for (let t = 0; t < n; t++) {
      const i = raw.outer + t * 3;
      let cx = 0, cy = 0, cz = 0, nx = 0, ny = 0, nz = 0;
      for (let k = 0; k < 3; k++) {
        const v = raw.x[i + k];
        cx += raw.q[v * 3]; cy += raw.q[v * 3 + 1]; cz += raw.q[v * 3 + 2];
        nx += raw.n[v * 4]; ny += raw.n[v * 4 + 1]; nz += raw.n[v * 4 + 2];
      }
      cx /= 600; cy /= 600; cz /= 600; // centre of the triangle, in mm
      if (cy < y0 - 0.1 || cy > y1 + 0.1) continue;
      const len = Math.hypot(nx, ny, nz) || 1, rad = Math.hypot(cx, cz);
      if (rad > 1e-6 && (nx * cx + nz * cz) / (rad * len) < -0.3) continue; // faces the axis: a cavity wall
      const reach = square ? Math.max(Math.abs(cx), Math.abs(cz)) : rad;
      const closes = Math.abs(ny) / len > 0.8 && (cy < y0 + 0.3 || cy > y1 - 0.3);
      if (closes || reach >= profileAt(profile, cy) - 1) flags[t] = 1;
    }
    raw._skin = flags;
    return flags;
  }
  /** The same per corner, for the shaders: 1 on the outside skin, 0 on everything inside. */
  function skinAttribute(raw, flags) {
    const a = new Float32Array(raw.q.length / 3);
    for (let t = 0; t < flags.length; t++) {
      if (!flags[t]) continue;
      const i = raw.outer + t * 3;
      a[raw.x[i]] = a[raw.x[i + 1]] = a[raw.x[i + 2]] = 1;
    }
    return a;
  }

  const linear = (hex) => new THREE.Color(hex).convertSRGBToLinear();

  function colorsOf(fill) {
    if (fill && fill.type === 'linear' && fill.stops && fill.stops.length) {
      return [fill.stops[0].c, fill.stops[fill.stops.length - 1].c];
    }
    const c = (fill && fill.color) || '#dedad2';
    return [c, c];
  }

  /** Where the blend starts and ends (0 = bottom, 1 = top), from the gradient slider. */
  function rangeOf(fill) {
    const st = fill && fill.type === 'linear' && fill.stops;
    if (!st || !st.length) return [0, 1];
    const a = CL.clamp(+st[0].o || 0, 0, 1), last = st[st.length - 1].o;
    return [a, Math.max(CL.clamp(last == null ? 1 : +last, 0, 1), a + 0.01)];
  }

  /** Vertex colours for an opaque part (a gradient is blended per pixel in _opaque; these stay as a fallback). */
  function paintGeometry(g, part, y0, y1) {
    const [a, b] = colorsOf(part && part.fill).map(linear);
    const surface = (part && part.surface) || 'solid';
    const pos = g.attributes.position;
    const out = new Float32Array(pos.count * 4);
    const mix = new THREE.Color();
    const [ra, rb] = rangeOf(part && part.fill);
    for (let i = 0; i < pos.count; i++) {
      const u = CL.render.midWarp(((pos.getY(i) - y0) / (y1 - y0) - ra) / (rb - ra), part && part.fill);
      mix.copy(a).lerp(b, surface === 'solid-gradient' || surface === 'shimmer' ? u : 0);
      out.set([mix.r, mix.g, mix.b, 1], i * 4);
    }
    g.setAttribute('color', new THREE.BufferAttribute(out, 4));
  }

  /** Per-pixel version of the clear gradient (the decimated walls have too few vertices for a smooth one). */
  function patchClearGradient(sh, part, y0, y1) {
    const cols = colorsOf(part.fill);
    // a transparent end ("Clear") fades out in the other end's tint; the dense end sits on the coloured side
    const clearEnd = cols.map((c) => CL.pantone.nearest(c).code === 'Clear');
    const flip = clearEnd[0] && !clearEnd[1] ? 1 : 0;
    let [a, b] = cols.map(linear);
    if (flip) a = b.clone(); else if (clearEnd[1] && !clearEnd[0]) b = a.clone();
    // one end coloured, the other Transparent: towards the clear end the tint goes as well as the
    // density, so that end is colourless clear plastic (no pink left on its rims and inner walls)
    const fade = clearEnd[0] !== clearEnd[1] ? 1 : 0;
    Object.assign(sh.uniforms, { clA: { value: a }, clB: { value: b }, clY: { value: new THREE.Vector2(y0, y1) }, clR: { value: new THREE.Vector2(...rangeOf(part.fill)) }, clP: { value: CL.render.midPow(part.fill) }, clFlip: { value: flip }, clFade: { value: fade }, clN: { value: linear('#e9edf1') }, clK: { value: new THREE.Vector3(...[1, 3, 5].map((i) => parseInt(CL.render.CLEAR_INK.slice(i, i + 2), 16) / 255)) } });
    sh.vertexShader = 'varying float vClY;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vClY = position.y;\n#include <begin_vertex>');
    sh.fragmentShader = 'varying float vClY; uniform vec3 clA; uniform vec3 clB; uniform vec2 clY; uniform vec2 clR; uniform float clP; uniform float clFlip; uniform float clFade; uniform vec3 clN; uniform vec3 clK;\n' + sh.fragmentShader.replace('#include <color_fragment>', `
      float clU = clamp(((vClY - clY.x) / (clY.y - clY.x) - clR.x) / (clR.y - clR.x), 0.0, 1.0);
      clU = pow(clU, clP); // the blend's midpoint (CL.render.midWarp)
      diffuseColor.rgb = mix(clA, clB, min(clU / 0.55, 1.0));
      float clV = mix(clU, 1.0 - clU, clFlip);
      // the coloured end is solid plastic (nothing inside shows through); over the blend it clears up
      // along CL.render.clearFade, the one curve shared with the blend bar in the colour panel, the 2D
      // drawing and the HQ render: it eases at both ends, so no edge shows
      float clClear = ${CL.render.clearedGLSL('clV')};
      // above the part's own stretch (the body's neck, inside the cap) a fading part is plain clear
      // plastic whichever end the colour sits on: the coat of colour stops where the part does
      if (clFade > 0.5 && vClY > clY.y + 0.05) clClear = 1.0;
      diffuseColor.a = mix(1.0, 0.06, clClear);
      // the colour runs towards white, the clear stop's colour, while it thins
      // (CL.render.fadeColour, mixed in sRGB like the 2D drawing; clK is that colour, in sRGB)
      if (clFade > 0.5) {
        vec3 clS = 1.055 * pow(max(diffuseColor.rgb, vec3(0.0)), vec3(1.0 / 2.4)) - 0.055;
        clS = mix(clS, clK, clClear);
        diffuseColor.rgb = pow((clS + 0.055) / 1.055, vec3(2.4));
      }
      // and at the very end it is colourless clear plastic: over the last fifth, so no hard white
      // band prints at the clear end (a short stretch did)
      diffuseColor.rgb = mix(diffuseColor.rgb, clN, clFade * smoothstep(0.8, 1.0, clClear));`);
  }

  const { isClear } = CL.render;
  const isClearMaterial = (part) => isClear(part) && colorsOf(part.fill).every((c) => CL.pantone.nearest(c).code === 'Clear');

  /* What stands inside the tube (the wand, its tip, the stopper, the cavity floor) under a part whose
     colour fades into Transparent: as on a real spray-faded tube it sinks into the colour little by
     little. It is fully there where almost no colour is left and gone where the colour is nearly
     solid (VEIL: between these shares of colour left), a long soft stretch and never a line.
     The HQ render hides it over the same stretch (insideMap in hq-render.js). */
  const VEIL = [0.1, 0.75];
  // Inside the cap stand wide things with hard edges: the body's neck with its thread, the white
  // stopper, the top of the wand. Coming up as early as the slim wand does, they stood in the cap's
  // blend like a bar and cut it short. Up there (from the seam on) what is inside stays hidden while
  // the colour is still dense and comes up as it thins out (VEIL_NECK, shares of colour left), and
  // that over the whole way from the coloured end of the blend to the cap's clear edge, however
  // short the blend is set on the bar: a short blend ended right above the neck, and the neck's top
  // edge then stood out as a hard line below the colour. (This view only: the HQ render keeps them,
  // since taking them away there shows a block of colour in the cap's clear end, see insideMap.)
  const VEIL_NECK = [0, 0.4];
  /** Shader values for that, from the body's and the cap's blends; null when neither fades. */
  function veilOf(P, m) {
    const span = (part, y0, y1) => {
      const ends = isClear(part) ? colorsOf(part.fill).map((c) => CL.pantone.nearest(c).code === 'Clear') : [false, false];
      const [ra, rb] = rangeOf(part && part.fill);
      // on: 0 = no fade here, 1 = clears towards the top, -1 = clears towards the bottom
      return { v: new THREE.Vector4(y0, y1, ra, rb), p: CL.render.midPow(part && part.fill), on: ends[0] === ends[1] ? 0 : ends[1] ? 1 : -1 };
    };
    const a = span(P.base, 0, m.seam), b = span(P.cap, m.seam, m.h);
    if (!a.on && !b.on) return null;
    return { clVeilA: { value: a.v }, clVeilB: { value: b.v }, clVeilOn: { value: new THREE.Vector2(a.on, b.on) }, clVeilP: { value: new THREE.Vector2(a.p, b.p) }, clSeam: { value: m.seam } };
  }
  /** How much of something inside shows at height y (0 hidden … 1 fully there); the shader below does the same per pixel.
   *  `own`: over the part's own blend only, as the colour itself clears (the HQ render's white lining
   *  under the coat), not on past it to the cap's edge. */
  function veilAt(veil, y, own = false) {
    if (!veil) return 1;
    const body = y < veil.clSeam.value;
    const s = (body ? veil.clVeilA : veil.clVeilB).value, on = body ? veil.clVeilOn.value.x : veil.clVeilOn.value.y;
    if (!on) return 1;
    const p = body ? veil.clVeilP.value.x : veil.clVeilP.value.y;
    let h = (y - s.x) / (s.y - s.x);
    // the colour follows the blend's midpoint (as patchClearGradient does). In the cap x runs on past
    // the blend to the cap's edge, so the warp is applied to the height inside the blend first.
    const past = !body && !own;
    if (past) {
      const t = Math.pow(CL.clamp((h - s.z) / (s.w - s.z), 0, 1), p);
      if (on > 0 && h < s.w) h = s.z + (s.w - s.z) * t;
      else if (on < 0 && h > s.z) h = s.w - (s.w - s.z) * (1 - t);
    }
    // x: 0 at the coloured end, 1 at the clear end (in the cap: at the cap's edge on the clear side)
    const len = !past ? s.w - s.z : on > 0 ? 1 - s.z : s.w;
    let x = CL.clamp(on > 0 ? (h - s.z) / len : (s.w - h) / len, 0, 1);
    if (!past) x = on > 0 ? Math.pow(x, p) : 1 - Math.pow(1 - x, p);
    const range = body ? VEIL : VEIL_NECK;
    const e = CL.clamp((CL.render.clearFade(x) - range[0]) / (range[1] - range[0]), 0, 1);
    return 1 - e * e * (3 - 2 * e);
  }
  /** GLSL: the share of something inside that shows at height `y` (see veilAt), from the veil's uniforms. */
  const VEIL_GLSL = `
    uniform vec4 clVeilA; uniform vec4 clVeilB; uniform vec2 clVeilOn; uniform vec2 clVeilP; uniform float clSeam;
    float clVeilShare(float y) {
      bool body = y < clSeam;
      vec4 s = body ? clVeilA : clVeilB;
      float on = body ? clVeilOn.x : clVeilOn.y;
      if (on == 0.0) return 1.0;
      float p = body ? clVeilP.x : clVeilP.y;
      float h = (y - s.x) / (s.y - s.x);
      if (!body) {
        float t = pow(clamp((h - s.z) / (s.w - s.z), 0.0, 1.0), p);
        if (on > 0.0 && h < s.w) h = s.z + (s.w - s.z) * t;
        else if (on < 0.0 && h > s.z) h = s.w - (s.w - s.z) * (1.0 - t);
      }
      float len = body ? s.w - s.z : on > 0.0 ? 1.0 - s.z : s.w;
      float x = clamp(on > 0.0 ? (h - s.z) / len : (s.w - h) / len, 0.0, 1.0);
      if (body) x = on > 0.0 ? pow(x, p) : 1.0 - pow(1.0 - x, p);
      // the share of colour left over this height (CL.render.clearFade)
      float left = 1.0 - ${CL.render.clearedGLSL('x')};
      return 1.0 - (body ? smoothstep(${VEIL[0].toFixed(2)}, ${VEIL[1].toFixed(2)}, left) : smoothstep(${VEIL_NECK[0].toFixed(2)}, ${VEIL_NECK[1].toFixed(2)}, left));
    }\n`;
  /** Makes a material of something inside the tube follow the veil (its geometry's y is the height in the tube). */
  function applyVeil(sh, veil) {
    Object.assign(sh.uniforms, veil);
    sh.vertexShader = 'varying float vVeilY;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vVeilY = position.y;\n#include <begin_vertex>');
    sh.fragmentShader = 'varying float vVeilY;' + VEIL_GLSL + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.a *= clVeilShare(vVeilY);
      if (diffuseColor.a < 0.02) discard;`);
  }

  function makeContactShadowTexture() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d', { willReadFrequently: true }); // drawn by the processor: see rasterize (exporter.js)
    const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 245);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.35)');
    grad.addColorStop(0.25, 'rgba(0, 0, 0, 0.20)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.08)');
    grad.addColorStop(0.85, 'rgba(0, 0, 0, 0.02)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);
    const tx = new THREE.CanvasTexture(c);
    return tx;
  }

  /**
   * Daylight beside a large window: bright overhead, softer floor bounce, one broad window lobe
   * on the left and a faint fill on the right. The brightness changes smoothly everywhere, so
   * reflections stay soft (no light strips) and neutral white keeps the product's colour.
   */
  function makeEnv(renderer, studio) {
    const pm = new THREE.PMREMGenerator(renderer);
    const env = new THREE.Scene();
    const geo = new THREE.SphereGeometry(10, 96, 64);
    const pos = geo.attributes.position;
    const rgb = new Float32Array(pos.count * 3);
    const win = new THREE.Vector3(-0.62, 0.5, 0.6).normalize();
    const fill = new THREE.Vector3(0.75, 0.15, 0.6).normalize();
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).normalize();
      // studio: the quick picture's still, with a darker room and a stronger window, so the product
      // shows its round shape like the studio render instead of the live view's even light
      const sky = studio ? (v.y > 0 ? 0.42 + 0.3 * v.y : 0.42 + 0.12 * v.y) : v.y > 0 ? 0.8 + 0.32 * v.y : 0.8 + 0.18 * v.y;
      const l = sky + (studio ? 1.7 : 0.75) * Math.pow(Math.max(0, v.dot(win)), studio ? 3 : 4) + (studio ? 0.3 : 0.22) * Math.pow(Math.max(0, v.dot(fill)), 3);
      rgb.set([l, l, l], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, toneMapped: false });
    env.add(new THREE.Mesh(geo, mat));
    // at this cube size a sigma above ~0.04 needs more than three.js's 20 PMREM samples (clipped, with a warning)
    const tex = pm.fromScene(env, 0.04).texture;
    geo.dispose();
    mat.dispose();
    pm.dispose();
    return tex;
  }


  class Preview3D {
    constructor(container, opts = {}) {
      this.container = container;
      this.opts = Object.assign({ interactive: true, env: true }, opts);
      // the OS asks for less motion: no endless spin (dragging still works)
      this._reduceMQ = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
      this.ok = !!window.THREE;

      if (!this.ok) {
        container.innerHTML = '<div class="ph" style="height:100%"><span class="ph-label">3D WebGL unavailable</span></div>';
        return;
      }

      const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }));
      r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      r.outputEncoding = THREE.sRGBEncoding;
      // no tone curve: surfaces must stay close to their Pantone screen colour
      r.toneMapping = THREE.NoToneMapping;

      container.appendChild(r.domElement);
      r.domElement.classList.add('three-canvas');

      this.scene = new THREE.Scene();
      // "PBR Reflections": environment map drives glass/chrome reflections
      // ('later': by light(), which learn() asks for)
      this.scene.environment = this.opts.env && this.opts.env !== 'later' ? makeEnv(r) : null;

      this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
      this.target = new THREE.Vector3(0, 2.8, 0);
      this.pan = new THREE.Vector3(); // middle-button move, eased towards targetPan
      this.targetPan = new THREE.Vector3();
      this.dist = 14;
      this.targetDist = 14;
      this.rotY = -0.35;
      this.rotX = 0.08;
      this.targetRotY = -0.35;
      this.targetRotX = 0.08;
      this._speed = {}; // of each of these, a second
      this.stood = 1; // 0: exactly over the 2D drawing, 1: the free 3D view (turnTo)
      this.shotK = 0; // 0: the free view … 1: as its product photo shows it (shotAt)
      this.shade = 1; // how much of its shadow shows: none in its photo, nor on most of the way there (editor.js onStage)
      this.foldK = 0; // from that pose, 1: straight in front and flat, as the 2D drawing (set with shotK 1)

      // K-Beauty Studio Lights & Softbox Highlights
      const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 0.03);
      this.scene.add(hemi);

      const key = new THREE.DirectionalLight(0xffffff, 0.06);
      key.position.set(-4, 9, 6);
      this.scene.add(key);

      // Vertical softbox strip light (creates the iconic specular streak on tube curves)
      const softbox = new THREE.DirectionalLight(0xffffff, 0.02);
      softbox.position.set(6, 4, 3);
      this.scene.add(softbox);

      // Back rim light to separate the silhouette from the white background
      const rim = new THREE.DirectionalLight(0xffffff, 0.03);
      rim.position.set(0, 6, -7);
      this.scene.add(rim);

      // Gentle floor bounce light
      const bounce = new THREE.DirectionalLight(0xffffff, 0.02);
      bounce.position.set(0, -3, 2);
      this.scene.add(bounce);

      // Realistic Soft Radial Contact Shadow
      const shadowTex = makeContactShadowTexture();
      const shadowMat = new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.45,
      });
      const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), shadowMat);
      shadowPlane.rotation.x = -Math.PI / 2;
      shadowPlane.position.y = 0.005;
      this._shadow = shadowMat;
      this._floor = shadowPlane;
      this.scene.add(shadowPlane);

      this.group = new THREE.Group();
      this.scene.add(this.group);

      this.disposables = [];
      this._dirty = true; // draw the first frame
      this._bind();
      this._resize();
      this._loop = this._loop.bind(this);
      this._raf = requestAnimationFrame(this._loop);
    }

    _bind() {
      const el = this.renderer.domElement;
      // hidden (the 2D drawing is on show) it keeps its size: made anew at every press, that held the first picture up
      this.ro = new ResizeObserver(() => { if (this.container.clientWidth && this._misfit()) this._resize(); });
      this.ro.observe(this.container);
      // `idleSpin` (ms): the lipstick turns by itself from the start; any click or key on the
      // page stops it at once, and it turns again once nothing has been touched for that long (it goes on while zoomed)
      if (this.opts.idleSpin) {
        this._touchAt = -Infinity;
        this._onTouch = () => { this._touchAt = performance.now(); };
        ['pointerdown', 'keydown'].forEach((t) => window.addEventListener(t, this._onTouch, { capture: true, passive: true }));
      }
      // a restored context starts blank: draw again even when nothing moves, and what is mirrored in it is made anew
      el.addEventListener('webglcontextrestored', () => { this._made = null; if (this.opts.env) this.scene.environment = makeEnv(this.renderer); this._dirty = true; });

      if (!this.opts.interactive) return;

      let drag = null;
      el.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.button !== 1) return;
        e.preventDefault();
        drag = { x: e.clientX, y: e.clientY, t: performance.now(), moved: 0, ry: this.targetRotY, rx: this.targetRotX, pan: e.button === 1 ? this.targetPan.clone() : null };
        el.setPointerCapture(e.pointerId);
        this.idleAt = performance.now();
        this._dirty = true;
        el.classList.add('grabbing');
      });

      // the mouse resting on lettering or a logo says that it can be pressed (onWord: is there one at this place?)
      let resting = 0;
      const rest = (e) => {
        clearTimeout(resting);
        if (this.opts.onWord && e.pointerType === 'mouse') resting = setTimeout(() => { const hit = !drag && this.partAt(e.clientX, e.clientY); el.classList.toggle('is-on-word', !!(hit && hit.at && this.opts.onWord(hit.at))); }, 60);
      };
      el.addEventListener('pointermove', (e) => {
        if (!drag) { rest(e); return; }
        this._dirty = true;
        drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.x, e.clientY - drag.y));
        if (drag.pan) {
          // middle button: move the view freely, 1:1 with the pointer
          const unit = (2 * this.dist * Math.tan((FOV * Math.PI) / 360)) / (el.clientHeight || 1);
          const right = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
          const up = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
          this.targetPan.copy(drag.pan)
            .addScaledVector(right, -(e.clientX - drag.x) * unit)
            .addScaledVector(up, (e.clientY - drag.y) * unit)
            .clampLength(0, 6);
          this.idleAt = performance.now();
          return;
        }
        this.targetRotY = drag.ry + (e.clientX - drag.x) * 0.008;
        this.targetRotX = CL.clamp(drag.rx + (e.clientY - drag.y) * 0.004, 0.03, 0.5);
        this.idleAt = performance.now();
      });

      const end = (e) => {
        // a tap (no drag, short press) on the cap or the body: tell the page which part it was, and where on it
        const tap = drag && !drag.pan && e && e.type === 'pointerup' && drag.moved < 6 && performance.now() - drag.t < 500;
        drag = null;
        this._dirty = true;
        el.classList.remove('grabbing');
        if (tap && this.opts.onPick) {
          const hit = this.partAt(e.clientX, e.clientY);
          if (hit) this.opts.onPick(hit.part, hit.at);
        }
      };

      // no browser autoscroll / paste on the middle button; double-click puts the view back
      el.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); });
      el.addEventListener('auxclick', (e) => e.preventDefault());
      el.addEventListener('dblclick', () => { this.targetPan.set(0, this._home().panY, 0); this._dirty = true; });

      el.addEventListener('pointerup', end);
      el.addEventListener('pointercancel', end);

      el.addEventListener('wheel', (e) => {
        e.preventDefault();
        // scale by the scroll amount so trackpads (many tiny events) and mice (big notches) zoom at
        // similar speed: a 120px notch is about 8.8%, a 3px trackpad step about 0.2%
        const px = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1);
        this.zoomBy(Math.exp(-CL.clamp(px, -150, 150) * 0.0007));
      }, { passive: false });
    }

    /**
     * Starting distance and height: the whole container fits between the Studio's top row (the part
     * chips) and the bottom of the view, with a small gap, instead of running under the row.
     */
    _home() {
      const h = this.container.clientHeight || 0;
      const below = 0.05; // the gap under the container, as a share of the height
      // the Body / Cap switch sits over the top of the view in the Studio: keep the cap clear of it.
      // It stands in the stage's top row, a positioned box of its own, whose offset is added.
      const stage = this.container.parentElement;
      const bar = stage && stage.querySelector('.canvas-part-Quickbar');
      const row = bar && bar.offsetParent && bar.offsetParent !== stage ? bar.offsetParent.offsetTop : 0;
      const top = h > 120 && bar && bar.offsetHeight ? (row + bar.offsetTop + bar.offsetHeight + 14) / h : 0.05;
      const band = Math.max(0.5, 1 - below - top);
      const tan = Math.tan((FOV * Math.PI) / 360);
      const dist = CL.clamp((TUBE_H * 1.3) / (band * 2 * tan), 8, 26); // the container fills about three quarters of the free height
      const up = 0.5 - (top + band / 2); // the band's centre above the middle of the view, as a share of its height
      return { dist, panY: -up * 2 * dist * tan };
    }

    /** Nearer (f over 1) or further off. */
    zoomBy(f) {
      // the start framing on a short stage can sit beyond 22: zooming out must never pull the camera in
      this.targetDist = CL.clamp(this.targetDist / f, 8, Math.max(22, (this._homeDist || 0) * 1.1));
      this._dirty = true;
    }

    /** Back to the starting angle, distance and centre (eases there, the short way round). */
    resetView() {
      const turn = Math.PI * 2;
      let d = (-0.35 - this.targetRotY) % turn;
      if (d > Math.PI) d -= turn; else if (d < -Math.PI) d += turn;
      this.targetRotY += d;
      this.targetRotX = 0.08;
      const home = this._home();
      this.targetDist = this._homeDist = home.dist;
      this.targetPan.set(0, home.panY, 0);
      this.idleAt = performance.now();
      this._dirty = true;
    }

    _misfit() { return this.container.clientWidth !== this._w || this.container.clientHeight !== this._h; }
    _resize() {
      // made while it is hidden, it has the size of the stage it will fill
      const box = this.container.clientWidth ? this.container : this.container.parentElement || this.container;
      const w = box.clientWidth || 300, h = box.clientHeight || 300;
      this._w = w; this._h = h;
      if (this._shot) this._shot.home = this._home();
      this.renderer.setSize(w, h, false);
      this._dirty = true; // a resize clears the canvas
      this.renderer.domElement.style.width = '100%';
      this.renderer.domElement.style.height = '100%';
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      if (this._framed && !this.idleAt) this._goHome(); // not moved by hand yet: keep the start framing for the new size
    }

    _goHome() {
      const home = this._home();
      this.dist = this.targetDist = this._homeDist = home.dist;
      this.pan.set(0, home.panY, 0);
      this.targetPan.copy(this.pan);
      this._dirty = true;
    }

    _loop(ts) {
      this._raf = requestAnimationFrame(this._loop);
      // something in front needs the GPU (the render dialog); stills made off screen still draw
      if (Preview3D.hold && this.opts.interactive) { this._lastTs = null; return; }
      if (this.paused) { this._lastTs = null; return; } // its owner has it hidden (the Studio in 2D)
      if (LITE && this.opts.interactive && this._lastTs != null && ts - this._lastTs < 30) return; // 30 a second (dt keeps the speeds)
      // The steps below were tuned per 60 Hz frame; dt (in 60 Hz frames) keeps the speed and the
      // easing the same on 120/144 Hz screens. Capped so a resumed tab does not jump.
      const dt = this._lastTs == null || !(ts > this._lastTs) ? 1 : Math.min((ts - this._lastTs) / 16.667, 4);
      this._lastTs = ts;
      const still = this._reduceMQ && this._reduceMQ.matches;
      const idle = this.opts.idleSpin && !still && (this.stood === 1 || this._turn) && performance.now() - this._touchAt > this.opts.idleSpin;
      if (idle) this.targetRotY += 0.0075 * dt; // one turn in about 14 s (the Studio)

      // it follows the hand with some weight, sets off softly and comes to rest (put there at once, it stands)
      const go = (key, at, to, pace) => { const [x, v] = at === to ? [to, 0] : CL.spring(at, this._speed[key] || 0, to, pace, dt / 60); this._speed[key] = v; return x; };
      this.rotY = go('rotY', this.rotY, this.targetRotY, 11.5);
      this.rotX = go('rotX', this.rotX, this.targetRotX, 11.5);
      this.dist = go('dist', this.dist, this.targetDist, 13);
      for (const n of ['x', 'y', 'z']) this.pan[n] = go(n, this.pan[n], this.targetPan[n], 30);
      const turning = this._turn, freeing = this._free;
      if (freeing) { // out of its photo's pose (shotFree), in a third of a second
        this.shotK = Math.max(0, this.shotK - dt / 22);
        if (!this.shotK) this._shot = this._free = null;
      }
      if (turning) this._turnStep(ts); else this._aim();
      // An identical picture is not drawn again: the Studio view sits still most of the time, and the
      // canvas keeps its last frame (preserveDrawingBuffer). Snapshots (not interactive) draw on every call.
      const moving = Math.abs(this.targetRotY - this.rotY) > 1e-4 || Math.abs(this.targetRotX - this.rotX) > 1e-4 ||
        Math.abs(this.targetDist - this.dist) > 1e-4 || this.pan.distanceToSquared(this.targetPan) > 1e-8;
      if (this.opts.interactive && !idle && !moving && !turning && !freeing && !this._dirty) return;
      this._dirty = false;
      this.renderer.render(this.scene, this.camera);
    }

    /** Puts the camera where the view stands. On the way from the 2D drawing (stood 0) it starts straight in
     *  front with a lens so long that the tube looks flat, exactly as large and where the drawing is. */
    _aim() {
      // its size and place go first; the turning (angle, lens, tilt) follows once the 2D drawing over it has gone thin
      const p = CL.ease(this.stood), turn = CL.ease(this.stood, 0.2), cam = this.camera, half = (deg) => Math.tan((deg * Math.PI) / 360);
      let { rotY, rotX, dist } = this, fov = FOV;
      const pan = this.pan.clone();
      this._shadow.opacity = 0.45 * turn * this.shade; // seen edge-on it was a dark line across the stage
      this._floor.scale.setScalar(1.45 - 0.45 * this.shade); // wider as it goes
      if (this.stood < 1 && this._flat) {
        const { x, y, h } = this._flat, H = this.container.clientHeight || 1;
        const s2 = h / TUBE_H, s3 = H / (2 * dist * half(FOV)), s = Math.pow(s2, 1 - p) * Math.pow(s3, p); // pixels to the unit
        rotY = this._front + (rotY - this._front) * turn;
        rotX *= turn;
        fov = 2 + (FOV - 2) * turn;
        // where the tube is now, for what lies over it: its centre from the middle of the view (px), its size against the drawing
        this.place = { x: x * (1 - p) - pan.x * s3 * p, y: y * (1 - p) + pan.y * s3 * p, k: s / s2 };
        pan.multiplyScalar(s3 * p).add(new THREE.Vector3(-x, y, 0).multiplyScalar(1 - p)).divideScalar(s);
        dist = H / (2 * s * half(fov));
      }
      if (cam.fov !== fov) {
        cam.fov = fov;
        cam.near = fov === FOV ? 0.1 : Math.max(0.1, dist - 12);
        cam.far = fov === FOV ? 100 : dist + 60;
        cam.updateProjectionMatrix();
      }
      const at = this.target.clone().add(pan);
      // level 1: it looks straight ahead, not down at the tube
      const stand = (y, x, d, to, level) => {
        cam.position.set(to.x + Math.sin(y) * Math.cos(x) * d, to.y + Math.sin(x) * d, to.z + Math.cos(y) * Math.cos(x) * d);
        cam.lookAt(to.x, to.y + (cam.position.y - to.y) * level, to.z);
      };
      const shot = this.stood === 1 && this.shotK > 0 ? this._shot : null;
      if (!shot) {
        if (cam.zoom !== 1 || (cam.view && cam.view.enabled)) { cam.zoom = 1; cam.clearViewOffset(); }
        stand(rotY, rotX, dist, at, 0);
        return;
      }
      // As its product photo shows it (shotAt): the photo's camera stands level, at the photo's distance. The lens
      // (zoom and shift) keeps the foot and the top of the tube where they are to be, on the way from where the
      // free view has them to where the start framing has them: only the angle is seen to change.
      const k = CL.ease(this.shotK), mix = (a, b) => a + (b - a) * k;
      const ends = () => { cam.updateMatrixWorld(); return [0, TUBE_H].map((y) => new THREE.Vector3(0, y, 0).project(cam)); };
      cam.zoom = 1;
      cam.clearViewOffset();
      stand(rotY, rotX, dist, at, 0);
      const free = ends();
      stand(0, 0.08, shot.home.dist, new THREE.Vector3(0, shot.home.panY, 0).add(this.target), 0);
      const home = ends();
      let yaw = mix(rotY, shot.yaw), tilt = mix(rotX, shot.rotX), far = mix(dist, shot.dist);
      const flat = this.foldK, turn1 = Math.PI * 2;
      if (flat) { // it comes round to the front and the camera goes far off: no perspective is left in the end
        yaw += (Math.round(yaw / turn1) * turn1 - yaw) * flat;
        tilt *= 1 - flat;
        far = 1 / ((1 - flat) / far + flat / 300);
        this._shadow.opacity *= 1 - flat;
      }
      cam.near = flat ? Math.max(0.1, far - 12) : 0.1;
      cam.far = flat ? far + 60 : 100;
      stand(yaw, tilt, far, at.lerp(this.target, k), k);
      const now = ends(), foot = { x: mix(free[0].x, home[0].x), y: mix(free[0].y, home[0].y) }, top = mix(free[1].y, home[1].y);
      cam.zoom = (top - foot.y) / (now[1].y - now[0].y);
      cam.setViewOffset(this._w, this._h, ((now[0].x * cam.zoom - foot.x) * this._w) / 2, ((foot.y - now[0].y * cam.zoom) * this._h) / 2, this._w, this._h);
    }

    /** To stand as its product photo shows it: `pose` { yaw, y, far }, the photo's camera (hq-render.js,
     *  CL.shotPose). `shotK` then says how far the view has gone over to it, 0 … 1, set by whoever moves it
     *  (the Studio's step 01, where the lipstick goes to its photo and comes from it); the angle goes the short
     *  way round. At 1 the picture is the photo's own, as large and where the start framing has the tube. */
    shotAt(pose) {
      const turn = Math.PI * 2, up = pose.y - this.target.y;
      this._shot = { yaw: pose.yaw + Math.round((this.rotY - pose.yaw) / turn) * turn, rotX: Math.atan2(up, pose.far), dist: Math.hypot(pose.far, up), home: this._home() };
      this._free = null;
      this._dirty = true;
      this._endFades();
    }
    /** Free again, eased: from where it stands there, in the start framing. */
    shotFree() {
      const shot = this._shot;
      if (!shot || !this.shotK) { this._shot = this._free = null; this.shotK = 0; return; }
      this.rotY = this.targetRotY = shot.yaw;
      this.rotX = this.targetRotX = 0.08;
      this.dist = this.targetDist = this._homeDist = shot.home.dist;
      this.pan.set(0, shot.home.panY, 0);
      this.targetPan.copy(this.pan);
      this._free = true;
      this._dirty = true;
    }

    /** From the 2D drawing, at rest there, on to its photo without standing up first: in the photo's pose, folded flat (foldK 1). */
    shotLies(pose) {
      if (this._misfit()) this._resize();
      const home = this._home();
      this._turn = null;
      this.stood = this.shotK = this.foldK = 1;
      this.rotY = this.targetRotY = pose.yaw;
      this.rotX = this.targetRotX = 0.08;
      this.dist = this.targetDist = this._homeDist = home.dist;
      this.pan.set(0, home.panY, 0);
      this.targetPan.copy(this.pan);
      this._touchAt = performance.now();
      this.shotAt(pose);
    }
    /** It has come from its photo straight into the drawing (foldK 1): from here on it is the 2D view's, at rest. */
    shotFlat(flat) {
      this.shotFree();
      this._shot = this._free = this._turn = null;
      this.shotK = this.foldK = this.stood = 0;
      this._flat = flat;
    }

    /** The 2D / 3D switch: the tube turns out of the 2D drawing (to 1) or back into it (to 0). `flat`: the
     *  drawing's place: { x, y } its centre from the middle of the view, h its height, in px. `step` is
     *  told at every frame how far it stands (0-1), and whether it is there; `place` says where the tube is.
     *  `ms`: how long the whole turn takes (TURN_MS if left out). */
    turnTo(to, flat, step, ms) {
      const still = this._reduceMQ && this._reduceMQ.matches;
      if (this._misfit()) this._resize();
      this._flat = flat;
      this._endFades();
      if (to && !this.stood) {
        // from the front straight into turning by itself (spinNow): no stop in between
        this._front = 0;
        this.rotY = this.targetRotY = still ? -0.35 : 0;
      } else if (this.stood === 1) this._front = Math.round(this.targetRotY / (Math.PI * 2)) * Math.PI * 2;
      // pace: -1 to 1 of full speed. Pressed again on the way, it slows down and comes back
      const way = to ? 1 : -1;
      this._turn = { to, way, pace: this._turn ? this._turn.pace : way, at: null, wait: this.stood ? 0 : 2, step, ms: ms || TURN_MS };
      this._dirty = true;
      if (still || this.stood === to) { this.stood = to; this._turnStep(0); }
      else { this._aim(); step(this.stood, false); }
    }

    _turnStep(ts) {
      const run = this._turn;
      // A late frame (a busy graphics card) makes it a little slower, never a jump; and it starts to
      // move only after its first pictures, which take longest, are drawn.
      const dt = run.at == null || run.wait-- > 0 ? 0 : CL.clamp(ts - run.at, 0, 34);
      run.at = ts;
      run.pace = CL.clamp(run.pace + (run.way * dt) / 90, -1, 1);
      this.stood = CL.clamp(this.stood + (run.pace * dt) / run.ms, 0, 1);
      this._dirty = true;
      const done = this.stood === run.to;
      if (done) this._turn = null;
      this._aim();
      run.step(this.stood, done);
    }

    /** `half`: half the container's width, for a metal (CL.render.METAL_BOW). */
    _opaque(part, y0, y1, sink, half) {
      const surface = (part && part.surface) || 'solid';
      const grad = surface === 'solid-gradient' || surface === 'shimmer', metal = CL.pantone.metalOf(part);
      const m = new THREE.MeshPhysicalMaterial(Object.assign({ color: 0xffffff, vertexColors: !grad && !metal, envMapIntensity: 0.86 }, FINISH[part && part.finish] || FINISH.gloss));
      trueColor(m, 'solid', this.opts.lit && !metal);
      if (metal) {
        // what it mirrors stands still while the tube turns: the bands go by how far the wall is turned from the eye
        const lit = m.onBeforeCompile, key = m.customProgramCacheKey;
        m.onBeforeCompile = (sh) => {
          lit(sh);
          sh.uniforms.clM = { value: CL.render.metalTones(metal).map((c) => new THREE.Color(c)) };
          sh.vertexShader = 'varying vec3 vClTurn;\n' + sh.vertexShader.replace('#include <begin_vertex>', `vClTurn = normalMatrix * (normal + ${(CL.render.METAL_BOW / half).toFixed(5)} * vec3(position.x, 0.0, position.z));\n#include <begin_vertex>`);
          sh.fragmentShader = `varying vec3 vClTurn; uniform vec3 clM[${sh.uniforms.clM.value.length}];\n` + sh.fragmentShader.replace('#include <color_fragment>', `
            #include <color_fragment>
            float clU = normalize(vClTurn).x;
            ${CL.render.METAL_GLSL}
            diffuseColor.rgb *= pow((clS + 0.055) / 1.055, vec3(2.4)); // sRGB → linear`);
        };
        m.customProgramCacheKey = () => key() + '-m' + half;
      }
      if (grad) {
        // The outer walls have vertices only near their ends, so colours set per vertex blended over
        // the whole wall whatever the blend bar said. The blend is worked out per pixel instead, on
        // the 2D drawing's curve (CL.render.solidMix) and mixed in sRGB like it.
        const lit = m.onBeforeCompile, key = m.customProgramCacheKey;
        const [a, b] = colorsOf(part.fill).map((c) => new THREE.Color(c));
        m.onBeforeCompile = (sh) => {
          lit(sh);
          Object.assign(sh.uniforms, { clA: { value: a }, clB: { value: b }, clY: { value: new THREE.Vector2(y0, y1) }, clR: { value: new THREE.Vector2(...rangeOf(part.fill)) }, clP: { value: CL.render.midPow(part.fill) } });
          sh.vertexShader = 'varying float vClY;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vClY = position.y;\n#include <begin_vertex>');
          sh.fragmentShader = 'varying float vClY; uniform vec3 clA; uniform vec3 clB; uniform vec2 clY; uniform vec2 clR; uniform float clP;\n' + sh.fragmentShader.replace('#include <color_fragment>', `
            #include <color_fragment>
            float clU = pow(clamp(((vClY - clY.x) / (clY.y - clY.x) - clR.x) / (clR.y - clR.x), 0.0, 1.0), clP);
            ${surface === 'shimmer' ? 'float clK = clU;' : `float clK = ${CL.render.softGLSL('clU')};`}
            vec3 clS = mix(clA, clB, clK);
            diffuseColor.rgb *= pow((clS + 0.055) / 1.055, vec3(2.4)); // sRGB → linear`);
        };
        m.customProgramCacheKey = () => key() + '-g' + (surface === 'shimmer' ? 's' : '');
      }
      if (sink) {
        // a solid body's neck stands inside a cap whose colour fades into Transparent: under the
        // cap's colour it sinks away like the stopper, or it shows through as a block (the neck of
        // a clear body does the same in _glass)
        m.transparent = true;
        const lit = m.onBeforeCompile, key = m.customProgramCacheKey;
        m.onBeforeCompile = (sh) => {
          lit(sh);
          applyVeil(sh, sink);
          // everything round the seam but the outside wall: the neck, its thread and the flat shoulder
          // ring under the cap, which lies a hair below the seam (clSkin counts it as skin, so that
          // goes by facing up). The groove at the seam faces up too, but it is outside wall.
          sh.vertexShader = 'attribute float clSkin; varying float vVeilSkin;\n' + sh.vertexShader.replace('vVeilY = position.y;', 'vVeilY = position.y; vVeilSkin = clGroove > 0.25 ? 1.0 : abs(normal.y) > 0.5 ? 0.0 : clSkin;');
          sh.fragmentShader = 'varying float vVeilSkin;\n' + sh.fragmentShader.replace('diffuseColor.a *= clVeilShare(vVeilY);', `if (vVeilY > clSeam - 1.0 && vVeilSkin < 0.5) diffuseColor.a *= clVeilShare(max(vVeilY, clSeam));`);
        };
        m.customProgramCacheKey = () => key() + '-n';
      }
      {
        // the groove where cap meets body (seamGroove): flat colour would hide it, so it is painted
        // the tone the render's light gives it, a deeper shade of the part's own colour
        const lit = m.onBeforeCompile, key = m.customProgramCacheKey;
        m.onBeforeCompile = (sh) => {
          lit(sh);
          sh.vertexShader = 'attribute float clGroove; varying float vClGroove;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vClGroove = clGroove;\n#include <begin_vertex>');
          sh.fragmentShader = 'varying float vClGroove;\n' + sh.fragmentShader.replace('outgoingLight = diffuseColor.rgb;', `
            float clG = clamp(vClGroove * 2.0 - 1.0, 0.0, 1.0); // 0 on the wall's edge, 1 at the bottom
            diffuseColor.rgb *= mix(vec3(1.0), max(${SEAM_TONE.toFixed(2)} * diffuseColor.rgb, vec3(${SEAM_FLOOR.toFixed(2)})), clG);
            outgoingLight = diffuseColor.rgb;`);
        };
        m.customProgramCacheKey = () => key() + '-s';
      }
      this.disposables.push(m);
      return m;
    }

    /** Clear plastic: alpha from the vertex colours, solid reflections and darker rims.
     *  `sink`: the veil (see veilOf) when the cap's colour fades into Transparent. What stands inside
     *  the cap sinks into it like the stopper: the body's neck (`key` 'body', above the seam) and the
     *  cap's own thread socket, ledges and inner walls (`key` 'cap', all but its outside skin). */
    _glass(part, inner, y0, y1, sink, key) {
      const pure = isClearMaterial(part);
      // glass-sharp for every clear part: a rougher finish spread the studio's light over the whole
      // surface as a milky white veil (a colour fading into Transparent then looked white, not clear).
      // The lamp dot on the rounded bottom edge is taken out below (clDown) instead.
      const m = new THREE.MeshPhysicalMaterial({
        color: 0xffffff, transparent: true, depthWrite: false,
        roughness: 0.08, metalness: 0, envMapIntensity: pure ? 1.1 : 0.95,
      });
      const base = pure ? (inner ? '0.10' : '0.13') : (inner ? 'diffuseColor.a * 0.35' : 'diffuseColor.a');
      // a colour fading into Transparent: its inner walls showed through the half-clear blend as a
      // light outline (their rims are brighter than the colour around them). They now only appear
      // where the plastic has cleared, and there like plain clear plastic.
      const fades = new Set(colorsOf(part.fill).map((c) => CL.pantone.nearest(c).code === 'Clear')).size === 2;
      const innerFade = inner && fades;
      const INNER_A = 'clamp((max(0.10, clRim * 0.50) + clGloss * 0.10) * smoothstep(0.75, 1.0, clClear), 0.0, 1.0)';
      // The models keep the body's fine bore, its neck and the cap's thread socket and ledges in the
      // same stretch as the outside skin. Under a fading colour those took the colour as well: it
      // doubled inside (a darker box with a hard lower edge) and tinted the thread. The geometry
      // says which corners are skin (clSkin, see skinOf); the rest is treated as the inner walls it is.
      const wallsIn = fades && !inner;
      m.onBeforeCompile = (sh) => {
        patchClearGradient(sh, part, y0, y1);
        if (wallsIn) {
          sh.vertexShader = 'attribute float clSkin; varying float vClSkin;\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vClSkin = clSkin;\n#include <begin_vertex>');
          sh.fragmentShader = 'varying float vClSkin;\n' + sh.fragmentShader;
        }
        if (sink) {
          Object.assign(sh.uniforms, sink);
          sh.fragmentShader = VEIL_GLSL + sh.fragmentShader;
        }
        sh.fragmentShader = sh.fragmentShader.replace('#include <output_fragment>', `
          float clFacing = abs(dot(normalize(normal), normalize(vViewPosition)));
          float clRim = pow(1.0 - clFacing, 1.6);
          // faces turned to the ground (the rounded bottom edge) would mirror the studio's lower half
          // as a sharp bright dot; in reality the table is there, so their reflection is taken out
          float clDown = smoothstep(0.1, 0.55, -dot(normalize(normal), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)));
          outgoingLight -= totalSpecular * clDown;
          float clGloss = max(max(totalSpecular.r, totalSpecular.g), totalSpecular.b) * (1.0 - clDown);
          ${fades && !inner ? `// the dense coloured end is tinted plastic, not glass: there the studio's window showed as a
          // sharp light rectangle when turned. Mirror-sharp only where it has cleared.
          outgoingLight -= totalSpecular * (1.0 - clDown) * (1.0 - clClear) * 0.8;
          clGloss *= mix(0.2, 1.0, clClear);
          // the cleared end mirrored the bright studio ceiling as a white band under the top edge,
          // brighter than the backdrop: it keeps only a soft share of that reflection
          outgoingLight -= totalSpecular * (1.0 - clDown) * clClear * 0.6;
          clGloss *= mix(1.0, 0.35, clClear);` : ''}
          ${pure ? '' : `outgoingLight = mix(outgoingLight, diffuseColor.rgb, ${TRUE_COLOR});`}
          ${pure ? 'outgoingLight *= vec3(0.74, 0.80, 0.87);' : ''}
          outgoingLight = mix(outgoingLight, diffuseColor.rgb * vec3(0.20, 0.235, 0.28), clRim * 0.85);
          diffuseColor.a = ${innerFade
            ? INNER_A
            : `clamp(max(${base}, clRim * ${inner ? '0.50' : '0.72'}) + clGloss * ${inner ? '0.10' : '0.16'}, 0.0, 1.0)`};
          // flat inner faces (cavity floor, cap ceiling) are seen almost edge-on: without this they
          // turn into solid patches mirroring the studio lights
          float clUp = abs(dot(normalize(normal), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)));
          ${inner ? 'diffuseColor.a *= 1.0 - smoothstep(0.35, 0.8, clUp);' : ''}
          ${wallsIn ? `diffuseColor.a = mix(${INNER_A} * (1.0 - smoothstep(0.35, 0.8, clUp)), diffuseColor.a, smoothstep(0.35, 0.65, vClSkin));` : ''}
          ${sink && key === 'body' ? `// the neck stands inside the cap: under the cap's fading colour it sinks away like the stopper
          if (vClY > clY.y + 0.05) diffuseColor.a *= clVeilShare(vClY);` : ''}
          ${sink && key === 'cap' ? `// and so do the cap's thread socket, ledges and inner walls round it (not its outside skin)
          diffuseColor.a *= ${inner ? 'clVeilShare(vClY)' : 'mix(clVeilShare(vClY), 1.0, smoothstep(0.35, 0.65, vClSkin))'};` : ''}
          #include <output_fragment>`);
      };
      m.customProgramCacheKey = () => `clGlass2-${pure}-${inner}${fades ? '-f' : ''}${sink ? '-n' + key : ''}`;
      this.disposables.push(m);
      return m;
    }

    /** Depth only, where a colour fading into Transparent is solid: drawn before everything see-through,
     *  so parts inside or behind it (the other part's rim, the wand) are hidden there instead of being
     *  drawn over it (see-through layers do not hide what is drawn after them). */
    _solidMask(part, y0, y1) {
      const m = new THREE.MeshBasicMaterial({ colorWrite: false });
      m.onBeforeCompile = (sh) => {
        patchClearGradient(sh, part, y0, y1);
        // also over the start of the blend, while the colour is still nearly solid: what stands inside
        // (the body's neck, the inner walls) showed there as a faint outline through the colour.
        // It ends just where the wand and the stopper start to come up (VEIL), so nothing is cut
        // off in a hard line: they fade in above it.
        sh.fragmentShader = sh.fragmentShader.replace('#include <alphamap_fragment>', `if (1.0 - clClear < ${(VEIL[1] + 0.01).toFixed(2)}) discard;\n#include <alphamap_fragment>`);
      };
      m.customProgramCacheKey = () => 'clSolidMask';
      this.disposables.push(m);
      return m;
    }

    /** Far side of the outside skin, seen through the clear plastic: back edges, bottom and top faces. */
    _glassBack(part, y0, y1) {
      const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.BackSide, roughness: 1 });
      m.onBeforeCompile = (sh) => {
        patchClearGradient(sh, part, y0, y1);
        sh.fragmentShader = sh.fragmentShader.replace('#include <output_fragment>', `
          float clRim = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.0);
          float clUp = abs(dot(normalize(normal), normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)));
          float clFlat = smoothstep(0.35, 0.8, clUp);
          outgoingLight = diffuseColor.rgb * vec3(0.42, 0.48, 0.56);
          // flat faces (the bottom seen through the plastic) are left out: on the simplified mesh they
          // showed as a many-sided shape; the round floor (_addFloor) stands in for them
          diffuseColor.a = clRim * 0.06 * (1.0 - clFlat);
          #include <output_fragment>`);
      };
      m.customProgramCacheKey = () => 'clGlassBack';
      this.disposables.push(m);
      return m;
    }

    /** Clean cavity floor that follows the cavity profile (the mesh's own floor is faded out in _glass).
     *  Like everything inside, it fades out under a colour that fades into Transparent (`veil`). */
    _addFloor(tube, m, part, veil) {
      const [z0, r0] = m.cavity[0];
      const rMax = Math.max(...m.cavity.map((p) => p[1]));
      const wall = m.cavity.find((p) => p[1] > rMax * 0.985); // where the floor has become the wall
      const bowl = m.cavity.filter((p) => p[0] <= wall[0]);
      const rounded = r0 < rMax * 0.9;
      const tint = isClearMaterial(part) ? linear('#8fa0b3') : linear(colorsOf(part.fill)[0]).lerp(linear('#8fa0b3'), 0.35);
      const mat = (opts, veiled) => {
        const x = new THREE.MeshBasicMaterial(Object.assign({ color: tint, transparent: true, depthWrite: false }, opts));
        if (veil && veiled) {
          x.onBeforeCompile = (sh) => applyVeil(sh, veil);
          x.customProgramCacheKey = () => 'clFloor-v';
        }
        this.disposables.push(x);
        return x;
      };
      const add = (geo, material) => {
        const mesh = new THREE.Mesh(geo, material);
        mesh.renderOrder = 0.5;
        tube.add(mesh);
        return mesh;
      };

      const pts = rounded ? [[z0 - 0.35, 0], [z0 - 0.2, r0 * 0.6], ...bowl] : [[z0, 0], [z0, r0]];
      const curve = rounded
        ? new THREE.SplineCurve(pts.map(([z, r]) => new THREE.Vector2(r, z))).getPoints(40)
        : pts.map(([z, r]) => new THREE.Vector2(r, z));
      const geo = new THREE.LatheGeometry(curve, 96);
      const pos = geo.attributes.position;
      const rgba = new Float32Array(pos.count * 4).fill(1);
      for (let i = 0; i < pos.count; i++) {
        const u = Math.hypot(pos.getX(i), pos.getZ(i)) / rMax;
        const up = rounded ? CL.clamp((pos.getY(i) - z0) / (wall[0] - z0), 0, 1) : 0;
        rgba[i * 4 + 3] = (0.4 + 0.6 * u * u) * (1 - up); // light centre, fading into the wall
      }
      geo.setAttribute('color', new THREE.BufferAttribute(rgba, 4));
      add(geo, mat({ vertexColors: true, opacity: rounded ? 0.3 : 0.2, side: THREE.DoubleSide }, true));
      const ringShows = veilAt(veil, z0); // the ring lies flat at one height: one share for all of it
      if (!rounded && ringShows > 0.02) {
        const ring = add(new THREE.TorusGeometry(r0, 0.1, 8, 128), mat({ opacity: 0.42 * ringShows }));
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = z0;
      }
    }

    /** Plain plastic for what stands inside. With `veil` (veilOf) it fades out under a fading colour. */
    _plain(color, roughness, veil) {
      const m = new THREE.MeshPhysicalMaterial({ color: linear(color), roughness, envMapIntensity: 0.86, transparent: !!veil });
      m.onBeforeCompile = (sh) => {
        if (veil) applyVeil(sh, veil);
      };
      m.customProgramCacheKey = () => 'clPlain' + (veil ? '-v' : '');
      this.disposables.push(m);
      return m;
    }

    _clear() {
      while (this.group.children.length) {
        const o = this.group.children.pop();
        o.traverse && o.traverse((c) => c.geometry && c.geometry.dispose());
      }
      this.disposables.forEach((d) => {
        if (d.map) d.map.dispose();
        d.dispose && d.dispose();
      });
      this.disposables = [];
    }

    /** The picture as it is now, laid over the view and fading away: the next tube blends in under it
     *  instead of popping (a new colour). Not for another shape or other lettering: those would be seen twice. */
    _fadeFromNow() {
      const src = this.renderer.domElement;
      if (this._turn || this.stood < 1 || this.shotK) return; // on its way: a still picture would stay behind it, a second lipstick
      if (!this._tube || this.paused || Preview3D.hold || !src.width || !this.container.isConnected) return;
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      // drawn again and copied in the same moment: the picture is still there to copy
      this.renderer.render(this.scene, this.camera);
      const c = document.createElement('canvas');
      c.width = src.width;
      c.height = src.height;
      try { c.getContext('2d').drawImage(src, 0, 0); } catch (e) { return; }
      this._faded = true;
      c.className = 'p3d-ghost';
      c.setAttribute('aria-hidden', 'true');
      c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1';
      if (getComputedStyle(this.container).position === 'static') this.container.style.position = 'relative';
      // ghosts still fading from a quick earlier change stay on top and finish (removing them made
      // the view jump); the new one goes under them, and at most two are kept
      const older = [...this.container.querySelectorAll('.p3d-ghost')];
      if (older.length) older[0].before(c);
      else this.container.append(c);
      if (older.length >= 2) older[older.length - 1].remove();
      // the fade starts once the new tube has been drawn: a first look at a new kind of plastic
      // takes the GPU a moment, and that moment would otherwise eat the start of the fade
      requestAnimationFrame(() => requestAnimationFrame(() => {
        if (!c.isConnected || c.ending) return;
        c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 480, easing: CL.curve('fade'), fill: 'forwards' }).onfinish = () => c.remove();
      }));
    }

    /** The lipstick taken out of the view, which keeps its shadow alone from then on, to go home to its photo (js/components/flight.js):
     *  it turns to the photo's `pose` (shotAt) in `ms`. { pic: a canvas of the view's size that shows it, foot, top: where the two ends of its
     *  axis come to stand on that (px), turned: a promise, once it stands so }. Zoomed in past the view's edge it stays: null. */
    lift(pose, ms) {
      const ends = () => { this.camera.updateMatrixWorld(); return [0, TUBE_H].map((y) => { const v = new THREE.Vector3(0, y, 0).project(this.camera); return { x: ((v.x + 1) / 2) * this._w, y: ((1 - v.y) / 2) * this._h }; }); };
      if (ends().some(({ x, y }) => x < 0 || x > this._w || y < 0 || y > this._h)) return null;
      const r = this.renderer, from = r.domElement, pic = document.createElement('canvas'), g = pic.getContext('2d');
      pic.width = from.width;
      pic.height = from.height;
      this.paused = true;
      this.shotAt(pose);
      const stand = (k) => { this.shotK = k; this._aim(); };
      const draw = (tube) => { this._tube.visible = tube; this._floor.visible = !tube; r.render(this.scene, this.camera); };
      const show = (k) => { stand(k); draw(true); g.clearRect(0, 0, pic.width, pic.height); g.drawImage(from, 0, 0); draw(false); };
      stand(1);
      const [foot, top] = ends();
      show(0);
      const turned = new Promise((done) => {
        let start = 0;
        const step = (ts) => {
          if (!this.container.isConnected) { done(); return; }
          start = start || ts;
          const k = Math.min(1, (ts - start) / ms);
          show(k);
          if (k < 1) requestAnimationFrame(step); else done();
        };
        requestAnimationFrame(step);
        setTimeout(done, ms * 3); // (a page put out of sight draws no more)
      });
      return { pic, foot, top, turned };
    }

    /** The view is about to move: the pictures still fading over it are gone before it has. */
    _endFades() {
      this.container.querySelectorAll('.p3d-ghost').forEach((c) => {
        if (c.ending) return;
        c.ending = true;
        c.animate([{ opacity: getComputedStyle(c).opacity }, { opacity: 0 }], { duration: 80, fill: 'forwards' }).onfinish = () => c.remove();
      });
    }

    async setDesign(design, opts = {}) {
      if (!this.ok) return false;
      const token = (this._token = Symbol());
      const L = CL.models.layout(design.model);
      const fonts = await CL.exporter.fontCSS(design).catch(() => '');

      let raw;
      try {
        raw = await loadModel(L.model.id);
      } catch (e) {
        console.error('[3D]', e);
        return false;
      }

      // The artwork only changes with its own layers: a colour change or a knob drag reuses the
      // texture (rasterising a big logo again took ~400 ms per step)
      const cache = this._artCache || (this._artCache = new Map());
      const cached = new Set(cache.values());
      const tex = {}, used = new Map();
      for (const p of ['cap', 'base']) {
        const layers = (design.layers || []).filter((l) => l.part === p && l.visible !== false);
        if (!layers.length) continue;
        const key = L.model.id + '|' + p + '|' + fonts.length + '|' + JSON.stringify(layers);
        let tx = cache.get(key);
        if (!tx) {
          // same clipping as the 2D view
          const c = await CL.exporter.renderArtCanvas(design, p, { scale: 5, fonts });
          tx = new THREE.CanvasTexture(c);
          tx.encoding = THREE.sRGBEncoding;
          tx.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
        }
        tex[p] = tx;
        used.set(key, tx);
      }

      if (token !== this._token || this._disposed) {
        Object.values(tex).forEach((x) => { if (!cached.has(x)) x.dispose(); });
        return false;
      }
      // keep only what this tube shows; the rest goes with the old tube below
      const keep = new Set(used.values());
      const drop = [...cached].filter((x) => !keep.has(x));
      this._artCache = used;

      // Build the new tube first; the old one goes after the next frame, so its compiled
      // shaders are reused and the switch does not stutter
      if (opts.fade) this._fadeFromNow();
      else if (this._faded) this.container.querySelectorAll('.p3d-ghost').forEach((c) => c.remove());
      const old = { nodes: this.group.children.slice(), mats: this.disposables };
      this.group.remove(...old.nodes);
      this.disposables = [];
      if (this._modelId !== L.model.id) { this._modelId = L.model.id; this.targetPan.set(0, 0, 0); }
      this._buildTube(design, L, raw, tex);
      requestAnimationFrame(() => requestAnimationFrame(() => {
        old.nodes.forEach((o) => o.traverse((c) => c.geometry && c.geometry.dispose()));
        old.mats.forEach((d) => { if (d.map && !keep.has(d.map)) d.map.dispose(); d.dispose && d.dispose(); });
        drop.forEach((x) => x.dispose());
        this._dirty = true;
      }));
      return true;
    }

    /** What is under this point of the screen: null (nothing) or { part: 'cap' | 'base' (the body), at: its place on the
     *  front, mm from the middle and from the foot, or null: on the back }. */
    partAt(clientX, clientY) {
      if (!this._tube) return null;
      const r = this.renderer.domElement.getBoundingClientRect();
      if (!r.width || !r.height) return null;
      const ray = new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), this.camera);
      // only the cap and body shells count (the print over them is not a reliable target)
      const shells = this._tube.children.filter((o) => o.userData.part);
      const hit = ray.intersectObjects(shells, false)[0];
      if (!hit) return null;
      const p = this._tube.worldToLocal(hit.point);
      return { part: hit.object.userData.part, at: p.z > 0 ? { x: p.x, y: p.y } : null };
    }

    _buildTube(design, L, raw, tex) {
      const m = L.model;
      const P = design.parts;
      const k = TUBE_H / m.h;

      const tube = new THREE.Group();
      this._tube = tube;
      tube.scale.setScalar(k);
      tube.position.y = 0.004;
      this.group.add(tube);
      this._dirty = true;

      const add = (geo, mat, order) => {
        const mesh = new THREE.Mesh(geo, mat);
        mesh.renderOrder = order;
        tube.add(mesh);
        return mesh;
      };

      // what stands inside fades out under a colour that fades into Transparent (veilOf)
      const veil = veilOf(P, m);
      // the lip colour filling the body: seen through clear plastic, and through a colour that fades
      // into Transparent where that has cleared (under the colour it sinks away like the wand).
      // The brush (wand and applicator) is always in the tube: a lip colour fills round it and hides it.
      // The lip is created before the brush: under a fade both are transparent and sorted by creation
      // order, so the lip writes depth first and the brush behind it fails the depth test.
      const lip = isClear(P.base) && P.base.product && P.base.product.color;
      if (lip) {
        const cav = m.cavity.map(([z, r]) => new THREE.Vector2(Math.max(r - 0.08, 0.01), z));
        const top = cav[cav.length - 1], bot = cav[0];
        const prof = [new THREE.Vector2(0, bot.y), ...cav, new THREE.Vector2(0, top.y)];
        const pm = trueColor(new THREE.MeshPhysicalMaterial({ color: linear(P.base.product.color), roughness: 0.35, metalness: 0, envMapIntensity: 0.6, transparent: !!veil }), 'product', this.opts.lit);
        if (veil) {
          const lit = pm.onBeforeCompile, key = pm.customProgramCacheKey;
          pm.onBeforeCompile = (sh) => { lit(sh); applyVeil(sh, veil); };
          pm.customProgramCacheKey = () => key() + '-v';
        }
        this.disposables.push(pm);
        add(new THREE.LatheGeometry(prof, 96), pm, 0);
      }
      add(makeGeometry(raw.wand), this._plain('#e6ebf1', 0.8, veil), 0);
      add(makeGeometry(raw.foot), this._plain('#f4ecdc', 0.9, veil), 0);
      add(makeGeometry(raw.wiper), this._plain('#f4f2ec', 0.45, veil), 0); // milky-white stopper (R12)

      const parts = [
        ['body', P.base, 'base', 0, m.seam, m.artBody, 1],
        ['cap', P.cap, 'cap', m.seam, m.h, m.artCap, 3],
      ];
      parts.forEach(([key, part, texKey, y0, y1, art, order]) => {
        // an opaque part has the slot at the seam closed and a fine groove in its place (seamGroove)
        const src = isClear(part) ? raw[key] : seamGroove(raw[key], key, m);
        const geo = makeGeometry(src);
        // which triangles after src.outer really are the outside skin (not bore, neck, thread, ledges)
        const skin = skinOf(src, key === 'body' ? m.body : m.cap, y0, y1, (m.shape || m.silhouette) === 'square');
        if (isClear(part)) {
          geo.setAttribute('clSkin', new THREE.BufferAttribute(skinAttribute(src, skin), 1));
          geo.addGroup(0, src.outer, 0);
          geo.addGroup(src.outer, src.x.length - src.outer, 1);
          const back = geo.clone();
          back.clearGroups();
          back.addGroup(src.outer, src.x.length - src.outer, 0);
          add(back, [this._glassBack(part, y0, y1)], 0.4).userData.part = texKey;
          if (key === 'body') this._addFloor(tube, m, part, veil);
          // a colour fading into Transparent: its solid stretch hides what lies behind it
          const ends = colorsOf(part.fill).map((c) => CL.pantone.nearest(c).code === 'Clear');
          if (ends[0] !== ends[1]) {
            const mask = geo.clone();
            mask.clearGroups();
            mask.setDrawRange(src.outer, src.x.length - src.outer); // the outside skin only
            add(mask, this._solidMask(part, y0, y1), -1);
          }
          // what stands inside the cap (the body's neck, the cap's thread socket) sinks into the cap's
          // colour where that fades
          const sink = veil && veil.clVeilOn.value.y !== 0 ? veil : null;
          add(geo, [this._glass(part, true, y0, y1, sink, key), this._glass(part, false, y0, y1, sink, key)], order).userData.part = texKey;
        } else {
          paintGeometry(geo, part, y0, y1);
          // the groove's corners take the seam's tone (_opaque): 0.5 on the wall's edge, 1 at the bottom
          const groove = new Float32Array(src.q.length / 3);
          if (src.seam) for (let i = src.seam; i < groove.length; i++) groove[i] = (i - src.seam) % 2 ? 1 : 0.5;
          geo.setAttribute('clGroove', new THREE.BufferAttribute(groove, 1));
          const sink = key === 'body' && veil && veil.clVeilOn.value.y !== 0 ? veil : null; // the neck, inside a fading cap
          if (sink) geo.setAttribute('clSkin', new THREE.BufferAttribute(skinAttribute(src, skin), 1));
          add(geo, this._opaque(part, y0, y1, sink, m.w / 2), 0).userData.part = texKey; // 'base' or 'cap': what a tap on it picks
          if (part && part.surface === 'shimmer') this._addGlitter(tube, src, part, skin);
        }
        if (tex[texKey]) this._addArtwork(tube, raw['art_' + key], tex[texKey], m, art);
      });

      this.target.set(0, TUBE_H * 0.5, 0);
      if (!this._framed) {
        this._framed = true;
        this._goHome();
      }
    }

    /** Front-projected artwork on the printable wall (exactly what the 2D view shows). */
    _addArtwork(tube, src, map, m, art) {
      const geo = makeGeometry(src);
      const pos = geo.attributes.position, nor = geo.attributes.normal;
      const uv = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) {
        uv[i * 2] = pos.getX(i) / m.w + 0.5;
        uv[i * 2 + 1] = (pos.getY(i) - art[0]) / (art[1] - art[0]);
        pos.setXYZ(i, pos.getX(i) + nor.getX(i) * 0.03, pos.getY(i), pos.getZ(i) + nor.getZ(i) * 0.03);
      }
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const front = [];
      for (let i = 0; i < src.x.length; i += 3) {
        const t = [src.x[i], src.x[i + 1], src.x[i + 2]];
        if (t.every((v) => nor.getZ(v) > 0.02)) front.push(...t);
      }
      geo.setIndex(front);
      const mat = new THREE.MeshPhysicalMaterial({ map, transparent: true, depthWrite: false, roughness: 0.95, specularIntensity: 0.1, envMapIntensity: 0.86 });
      trueColor(mat, 'art', this.opts.lit);
      this.disposables.push(mat);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = 10;
      tube.add(mesh);
    }

    /** Shimmer surface: light flakes scattered on the outside skin (`skin`: see skinOf). */
    _addGlitter(tube, src, part, skin) {
      const N = 2600;
      const pos = new Float32Array(N * 3);
      const tri = (src.x.length - src.outer) / 3;
      const area = [];
      let total = 0;
      const P = (i, c) => src.q[src.x[src.outer + i] * 3 + c] / 200;
      const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
      const load = (i) => { A.set(P(i * 3, 0), P(i * 3, 1), P(i * 3, 2)); B.set(P(i * 3 + 1, 0), P(i * 3 + 1, 1), P(i * 3 + 1, 2)); C.set(P(i * 3 + 2, 0), P(i * 3 + 2, 1), P(i * 3 + 2, 2)); };
      for (let i = 0; i < tri; i++) {
        load(i);
        // none on what comes with the outside skin but lies inside (bore, neck, thread): flakes there were lost
        if (skin[i]) total += B.clone().sub(A).cross(C.clone().sub(A)).length();
        area.push(total);
      }
      let seed = 7;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
      for (let j = 0; j < N; j++) {
        const r = rnd() * total;
        let lo = 0, hi = tri - 1;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (area[mid] < r) lo = mid + 1; else hi = mid; }
        load(lo);
        let u = rnd(), v = rnd();
        if (u + v > 1) { u = 1 - u; v = 1 - v; }
        const x = A.x + (B.x - A.x) * u + (C.x - A.x) * v;
        const z = A.z + (B.z - A.z) * u + (C.z - A.z) * v;
        pos.set([x * 1.006, A.y + (B.y - A.y) * u + (C.y - A.y) * v, z * 1.006], j * 3);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({ color: linear(CL.color.mix(colorsOf(part.fill)[0], '#ffffff', 0.75)), size: 0.045, transparent: true, opacity: 0.85, depthWrite: false });
      this.disposables.push(mat);
      const pts = new THREE.Points(g, mat);
      pts.renderOrder = 2;
      tube.add(pts);
    }

    /** Start turning now, without the wait (the Studio coming back to 3D). */
    spinNow() { this._touchAt = -Infinity; }

    /** Draws once unseen, so its shaders are ready before the view is shown. */
    warm() {
      this._aim(); // a camera not placed yet sees nothing, and nothing is made ready
      this.renderer.render(this.scene, this.camera);
    }

    /** Its light, for a view made without (opts.env 'later'): the programs that make it are asked for behind the scenes first. */
    async light() {
      const waits = () => this.opts.env === 'later' && !this.scene.environment && !this._disposed;
      if (waits()) await this.brew(() => makeEnv(this.renderer).dispose());
      if (waits()) this.scene.environment = makeEnv(this.renderer);
    }

    /** Has the graphics card make all the programs a picture needs side by side, behind the scenes: asked for one at a
     *  time, as three.js does, each made it stand still, and with it every page the browser draws. `dry` (the scene, if
     *  left out) is gone through with nothing drawn and nothing asked back, and what it made is forgotten at once; the
     *  card keeps the finished programs, so the real picture has them straight away. */
    async brew(dry) {
      const r = this.renderer, gl = r.getContext(), side = gl.getExtension('KHR_parallel_shader_compile');
      if (!side) return;
      const { linkProgram, getProgramParameter } = gl, made = [];
      const mute = {
        linkProgram(p) { made.push(p); linkProgram.call(gl, p); },
        getProgramParameter: (p, what) => (what === gl.LINK_STATUS ? true : 0),
        getProgramInfoLog: () => '', getShaderInfoLog: () => '',
        useProgram() {}, drawArrays() {}, drawElements() {}, deleteProgram() {},
      };
      Object.assign(gl, mute);
      try {
        if (dry) dry();
        else {
          r.compile(this.scene, this.camera);
          this.scene.traverse((o) => { if (o.material) [].concat(o.material).forEach((m) => m.dispose()); });
        }
      } finally { Object.keys(mute).forEach((k) => { delete gl[k]; }); }
      const until = performance.now() + 5000, left = () => made.some((p) => !gl.isContextLost() && !getProgramParameter.call(gl, p, side.COMPLETION_STATUS_KHR));
      while (left() && performance.now() < until) await new Promise((next) => setTimeout(next, 16));
      made.forEach((p) => { gl.getProgramParameter(p, gl.LINK_STATUS); gl.deleteProgram(p); });
    }

    /** The kinds of surface on show that the graphics card has not been taught yet (learn). */
    strange() {
      const kinds = new Set(), made = (this._made = this._made || new Set());
      this.scene.traverse((o) => {
        if (o.material) [].concat(o.material).forEach((m) => kinds.add([m.type, m.side, m.transparent, !!m.map, !!m.bumpMap, m.vertexColors, !!o.isPoints, m.customProgramCacheKey()].join()));
      });
      return [...kinds].filter((k) => !made.has(k));
    }

    /** Teaches the graphics card what the view is made of, one kind of surface at a time, with a turn of the
     *  page between two (`pause`, awaited). Drawn all at once, a first picture held the page for as long as all
     *  of them together took: over half a second on a first visit, where the browser has kept nothing from
     *  before. Each is drawn alone into one dot of the picture, so nothing of it shows. The camera must be
     *  placed already (what it does not see is not learnt). `go()` false: no longer wanted. */
    async learn(pause, go = () => true) {
      await this.light();
      const strange = this.strange();
      strange.forEach((k) => this._made.add(k));
      if (strange.length) await this.brew(); // all of them side by side
      const r = this.renderer, known = new Set();
      const within = (a, o) => { for (let p = o.parent; p; p = p.parent) if (p === a) return true; return false; };
      // a clear surface seen from both sides is drawn twice, its back and then its front: two things to learn
      const twice = (m) => m.transparent && m.side === THREE.DoubleSide && !m.forceSinglePass;
      /** What a part still has to show: { i: which of its materials, key, back: its back alone }, or null. */
      const next = (o) => {
        const made = o.geometry ? Object.keys(o.geometry.attributes).sort().join() : '', all = [].concat(o.material);
        for (let i = 0; i < all.length; i++) {
          const key = all[i].uuid + '|' + made;
          if (twice(all[i]) && !known.has(key + '<')) return { i, key: key + '<', back: true };
          if (!known.has(key)) return { i, key };
        }
        return null;
      };
      const view = r.getViewport(new THREE.Vector4()), cut = r.getScissor(new THREE.Vector4()), cutting = r.getScissorTest();
      while (this.ok && !this._disposed && go()) {
        // looked up afresh each time: the tube may have been built anew during a pause
        const parts = [];
        this.scene.traverseVisible((o) => { if (o.material && (o.isMesh || o.isPoints || o.isLine || o.isSprite)) parts.push(o); });
        const one = parts.find(next);
        if (!one) break;
        const what = next(one), all = one.material, mat = [].concat(all)[what.i];
        known.add(what.key);
        const rest = parts.filter((o) => o !== one && !within(o, one));
        const before = r.info.programs.length;
        rest.forEach((o) => { o.visible = false; });
        one.material = mat; // of a part made of several materials, one at a time
        if (what.back) { mat.side = THREE.BackSide; mat.needsUpdate = true; } // its back alone, as the renderer itself does it
        try {
          r.setViewport(0, 0, 1, 1);
          r.setScissor(0, 0, 1, 1);
          r.setScissorTest(true);
          r.render(this.scene, this.camera);
        } finally {
          if (what.back) { mat.side = THREE.DoubleSide; mat.needsUpdate = true; }
          one.material = all;
          rest.forEach((o) => { o.visible = true; });
          r.setViewport(view);
          r.setScissor(cut);
          r.setScissorTest(cutting);
        }
        if (r.info.programs.length > before) await pause(); // something new to the card: that took a moment
      }
      if (this._tube && !this._disposed && go()) this.learnt = true; // (another kind of surface later is learnt as it comes)
    }

    dispose() {
      if (!this.ok) return;
      this._disposed = true;
      cancelAnimationFrame(this._raf);
      if (this._onTouch) ['pointerdown', 'keydown'].forEach((t) => window.removeEventListener(t, this._onTouch, { capture: true }));
      this.ro && this.ro.disconnect();
      this._clear();
      if (this._artCache) { this._artCache.forEach((x) => x.dispose()); this._artCache.clear(); }
      this.scene.environment && this.scene.environment.dispose();
      this.renderer.dispose();
      this.renderer.forceContextLoss();
      this.renderer.domElement.remove();
    }
  }

  Preview3D.preload = (id) => loadModel(id).catch(() => {});
  // shared with the high quality renderer (js/render/hq-render.js)
  Preview3D.internals = { makeEnv, loadModel, colorsOf, rangeOf, isClear, skinOf, seamGroove, veilOf, veilAt, TUBE_H, FOV };
  CL.Preview3D = Preview3D;
})(window.CL);
