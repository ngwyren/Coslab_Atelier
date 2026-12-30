/* ==========================================================
   COSLAB Studio — the box on the stage
   CL.studio.boxStage(host, { onZoom, label, onPick, onPut }) → { el, set, view, reset, back, hold, zoomBy, nudge, zoomLabel, shot, standing, fresh, destroy }
   CL.studio.boxBooth(W, H, card) → { shoot, dispose }: photos of the box as it stands here, for the row of sizes

   The box is the printed sheet itself: every panel and flap is a piece of paper hinged where the sheet is
   creased, all with one picture of the print (WebGL). '3d' folds the sheet into the box (drag turns it),
   '2d' opens it out (drag moves it). While it lies flat an SVG of the same sheet lies exactly over it,
   sharp at any zoom and drawn again at once while typing. The artwork and the die: js/render/box.js.
   On the flat sheet the lettering and the logo are taken by hand: a press picks one (onPick), a blue frame shows the one
   in hand (hold), a drag moves it, a drag on a corner or an edge scales it, a corner pulled round its middle turns it (onPut). The same for the lipstick: editor.js, 9.
   ========================================================== */
(function (CL) {
  CL.studio = CL.studio || {};

  const HOME = { rx: -9, ry: 24 }; // the Archive's angle: the front, a bit of the left side
  const ZOOM = [0.5, 3.5], FOLD_MS = 1150, MELT_MS = 260;
  // how the sheet hangs together, and when each hinge closes: parent, axis, degrees, from and to on the way 0-1. The
  // right side comes last of the four, over the glue flap; dust flaps and tucks go in before lid and base shut on them
  const HINGE = {
    left: ['front', 'y', -90, 0, 0.72], back: ['left', 'y', -90, 0, 0.72], glue: ['back', 'y', -90, 0, 0.6], right: ['front', 'y', 90, 0.08, 0.8],
    lid: ['front', 'x', -90, 0.44, 1], base: ['front', 'x', 90, 0.44, 1], 'tuck-lid': ['lid', 'x', -90, 0.3, 0.86], 'tuck-base': ['base', 'x', 90, 0.3, 0.86],
    'dust-left-lid': ['left', 'x', -90, 0.36, 0.8], 'dust-right-lid': ['right', 'x', -90, 0.36, 0.8],
    'dust-left-base': ['left', 'x', 90, 0.36, 0.8], 'dust-right-base': ['right', 'x', 90, 0.36, 0.8],
  };
  const PANELS = ['front', 'left', 'back', 'right', 'lid', 'base'];
  const mix = (a, b, t) => a + (b - a) * t;
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** The sheet's outline as points, its curves in short steps. */
  function outline(d) {
    const pts = [];
    d.replace(/([MLC])([^MLCZ]*)/g, (_, cmd, nums) => {
      const n = nums.trim().split(/[\s,]+/).map(Number);
      if (cmd !== 'C') { pts.push(n); return ''; }
      const [ax, ay] = pts[pts.length - 1];
      for (let i = 1; i <= 12; i++) {
        const t = i / 12, u = 1 - t, at = (a, b, c, e) => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * e;
        pts.push([at(ax, n[0], n[2], n[4]), at(ay, n[1], n[3], n[5])]);
      }
      return '';
    });
    return pts;
  }
  /** The part of an outline inside a rectangle. */
  function clip(pts, r) {
    for (const [i, edge, side] of [[0, r.x, 1], [0, r.x + r.w, -1], [1, r.y, 1], [1, r.y + r.h, -1]]) {
      const out = [], inside = (p) => (p[i] - edge) * side >= 0;
      pts.forEach((p, n) => {
        const q = pts[(n + 1) % pts.length], t = (edge - p[i]) / (q[i] - p[i]);
        if (inside(p)) out.push(p);
        if (inside(p) !== inside(q)) out.push([mix(p[0], q[0], t), mix(p[1], q[1], t)]);
      });
      pts = out;
    }
    return pts;
  }

  // colours are passed on as they are (no light but the darkening of a side that turns away), so the box
  // shows exactly the colours of the flat sheet
  const VERTEX = 'varying vec2 vUv; varying vec3 vN; void main() { vUv = uv; vN = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
  const FRAGMENT = `uniform sampler2D print, before, lines; uniform float melt, creased; varying vec2 vUv; varying vec3 vN;
    void main() {
      vec3 n = normalize(vN), c = vec3(0.953, 0.945, 0.925);
      if (gl_FrontFacing) {
        c = texture2D(print, vUv).rgb;
        if (melt < 1.0) c = mix(texture2D(before, vUv).rgb, c, melt);
        if (creased > 0.0) c *= 1.0 - texture2D(lines, vUv).a * creased;
      } else n = -n;
      float lit = max(0.0, dot(n, vec3(0.25, 0.35, 0.9)));
      gl_FragColor = vec4(mix(c, vec3(0.09, 0.067, 0.047), max(0.0, 0.26 * (1.0 - lit / 0.86))), 1.0);
    }`;

  /** The sheet as a WebGL picture: { build, put, draw, size, close }. */
  function paper(canvas) {
    const T = window.THREE;
    const gl = new T.WebGLRenderer({ canvas, antialias: true, alpha: true });
    gl.setPixelRatio(2); // on an ordinary screen too: the edges of thin card show every step
    gl.outputEncoding = T.LinearEncoding;
    gl.toneMapping = T.NoToneMapping;
    const fine = gl.capabilities.getMaxAnisotropy(); // asked before there is a shader to wait for: later the answer took 40 ms, in the middle of a press
    const scene = new T.Scene(), rig = new T.Group(), camera = new T.PerspectiveCamera(20, 1, 1, 10);
    scene.add(rig);
    const own = { print: { value: null }, before: { value: null }, lines: { value: null }, melt: { value: 1 }, creased: { value: 0 } };
    const card = (flap) => new T.ShaderMaterial({
      uniforms: own, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: T.DoubleSide,
      polygonOffset: flap, polygonOffsetFactor: 1, polygonOffsetUnits: 8, // a flap lies under the panel it is glued or tucked behind
    });
    const mats = [card(false), card(true)];
    const picture = (c) => {
      const x = new T.CanvasTexture(c);
      x.anisotropy = fine;
      return x;
    };
    // drawn once with nothing on it: the shader is ready before the first box is
    const blank = new T.Mesh(new T.PlaneGeometry(1, 1), mats[0]);
    blank.frustumCulled = false;
    scene.add(blank);
    gl.render(scene, camera);
    scene.remove(blank);
    blank.geometry.dispose();
    let hang = {}, flaps = [], sheet = null, L = null, trimmed = 1, W = 1, H = 1;
    const drop = () => { if (sheet) { rig.remove(sheet); sheet.traverse((o) => o.geometry && o.geometry.dispose()); } };
    return {
      gl,
      /** Cuts the sheet of a container's box into its pieces and hangs them together. bare: it is only ever
       *  shown folded, where no crease is drawn. */
      build(layout, P, bare) {
        drop();
        L = layout; trimmed = P.right.w; hang = {}; flaps = [];
        const cutOut = outline(CL.box.cutPath(L)), F = L.front;
        // the crease each piece turns about: x or y of it on the sheet, the rest as the front's corner
        const crease = {
          front: [F.x, F.y], left: [F.x, F.y], back: [L.left.x, F.y], glue: [L.back.x, F.y], right: [L.right.x, F.y], lid: [F.x, F.y], base: [F.x, L.base.y],
          'tuck-lid': [F.x, L.lid.y], 'tuck-base': [F.x, L.base.y + L.w],
          'dust-left-lid': [F.x, F.y], 'dust-left-base': [F.x, L.base.y], 'dust-right-lid': [L.right.x, F.y], 'dust-right-base': [L.right.x, L.base.y],
        };
        for (const key of ['front', ...Object.keys(HINGE)]) {
          const p = P[key], panel = PANELS.includes(key), [ox, oy] = crease[key];
          const pts = panel ? [[p.x, p.y], [p.x + p.w, p.y], [p.x + p.w, p.y + p.h], [p.x, p.y + p.h]] : clip(cutOut, p);
          const g = new T.ShapeGeometry(new T.Shape(pts.map(([x, y]) => new T.Vector2(x - ox, oy - y))));
          const at = g.attributes.position, uv = g.attributes.uv;
          for (let i = 0; i < uv.count; i++) uv.setXY(i, (at.getX(i) + ox) / L.W, 1 - (oy - at.getY(i)) / L.H);
          const mesh = new T.Mesh(g, mats[panel ? 0 : 1]), group = (hang[key] = new T.Group());
          mesh.frustumCulled = false;
          group.add(mesh);
          if (!panel) flaps.push(mesh);
          if (key === 'front') { sheet = new T.Group(); sheet.add(group); rig.add(sheet); continue; }
          const [px, py] = crease[HINGE[key][0]];
          group.position.set(ox - px, py - oy, 0);
        }
        for (const key in HINGE) hang[HINGE[key][0]].add(hang[key]);
        if (own.lines.value) own.lines.value.dispose();
        own.lines.value = null;
        if (!bare) CL.exporter.rasterize(CL.box.creaseSVG(L.model.id, 2048 / L.H), (2048 * L.W) / L.H, 2048)
          .then((c) => { if (L === layout) own.lines.value = picture(c); });
      },
      /** A new picture of the print; `melt` keeps the old one to blend from. */
      put(c, melt) {
        const old = own.print.value, x = picture(c);
        gl.initTexture(x); // sent to the GPU now, not in the middle of a move
        if (own.before.value && own.before.value !== old) own.before.value.dispose();
        own.before.value = old;
        own.print.value = x;
        own.melt.value = old && melt ? 0 : 1;
        if (own.melt.value && old) { old.dispose(); own.before.value = null; }
      },
      /** The old picture is gone once `k` is 1. */
      melt(k) {
        own.melt.value = k;
        if (k >= 1 && own.before.value) { own.before.value.dispose(); own.before.value = null; }
      },
      get ready() { return !!(own.print.value && own.lines.value); },
      get melting() { return own.melt.value < 1; },
      size(w, h) {
        W = w; H = h;
        gl.setSize(w, h, false);
        const far = Math.max(3400, h * 3.8);
        camera.fov = (2 * Math.atan(h / 2 / far) * 180) / Math.PI;
        camera.aspect = w / h;
        camera.near = far * 0.4; camera.far = far * 1.6;
        camera.position.z = far;
      },
      /** fold 0-1, t: how far it stands as a box, k: px to the mm, the angles, and the view's zoom and place. */
      draw(fold, t, k, rx, ry, z, x, y) {
        for (const key in HINGE) {
          const [, axis, deg, from, till] = HINGE[key], p = CL.ease(fold, from, till);
          hang[key].rotation[axis] = (deg * p * Math.PI) / 180;
          // the right side is cut a little narrower than the box is deep: it closes that gap as it folds
          if (key === 'right') hang[key].scale.x = mix(1, L.w / trimmed, p);
        }
        for (const m of flaps) m.visible = fold < 1; // all inside by then
        own.creased.value = 1 - CL.ease(fold, 0, 0.3);
        sheet.position.set(-mix(L.W / 2 - L.front.x, L.w / 2, t), mix(L.H / 2 - L.front.y, L.h / 2, t), (L.w / 2) * t);
        rig.scale.setScalar(k);
        rig.rotation.set((-rx * Math.PI) / 180, (ry * Math.PI) / 180, 0);
        camera.zoom = z;
        camera.setViewOffset(W, H, -x, -y, W, H); // also works the projection out again
        gl.render(scene, camera);
      },
      /** The place of the sheet (mm) seen at this point of the stage (px from its middle), or null. */
      under(x, y) {
        const ray = new T.Raycaster(), seen = [];
        ray.setFromCamera(new T.Vector2((2 * x) / W, (-2 * y) / H), camera);
        sheet.traverse((o) => { if (o.isMesh && o.visible) seen.push(o); });
        const hit = ray.intersectObjects(seen, false)[0];
        return hit ? { x: hit.uv.x * L.W, y: (1 - hit.uv.y) * L.H } : null;
      },
      close() {
        drop();
        for (const u of [own.print, own.before, own.lines]) if (u.value) u.value.dispose();
        mats.forEach((m) => m.dispose());
        gl.dispose();
        gl.forceContextLoss();
      },
    };
  }

  CL.studio.boxStage = function (host, { onZoom, label, onPick, onPut } = {}) {
    const canvas = CL.h('canvas.box-canvas'), flat = CL.h('div.box-sheet'), creases = CL.h('div.box-creases');
    const print = CL.h('div.box-art'), lifts = CL.h('div.box-lifts'); // lifts: what is on its way, over the sheet
    flat.append(print, lifts, creases);
    const shadow = CL.h('div.box-shadow');
    const guides = CL.h('div.box-guides', { 'aria-hidden': 'true' }, CL.h('i.is-x'), CL.h('i.is-y'));
    const grip = CL.h('div.box-frame', { 'aria-hidden': 'true' }, ['n', 'e', 's', 'w'].map((c) => CL.h('b', { 'data-corner': c })), ['nw', 'ne', 'sw', 'se'].map((c) => CL.h('u', { 'data-turn': c })), ['nw', 'ne', 'sw', 'se'].map((c) => CL.h('i', { 'data-corner': c })));
    const el = CL.h('div.box-stage.is-flat', { role: 'img', 'aria-label': label || '' }, shadow, canvas, flat, guides, grip);
    host.append(el);

    let L = null, model = '', W = 0, H = 0, gl = null, gone = false;
    let fold = 0, foldRun = null; // 0 the flat sheet, 1 the box
    let mode = '3d', meltAt = 0;
    const now = { rx: HOME.rx, ry: HOME.ry - 50, z: 1, x: 0, y: 0 }, to = { rx: HOME.rx, ry: HOME.ry, z: 1, x: 0, y: 0 };
    const EPS = { rx: 0.04, ry: 0.04, z: 0.002, x: 0.25, y: 0.25 }; // so near its goal, it is there (degrees, times, px)
    const speed = {}; // of each, a second
    let raf = 0, last = 0, restTimer = 0, zooming = false;

    /** Pixels per mm on screen that fit the box / the sheet into the stage at 100%. */
    const fits = () => [Math.min((H * 0.6) / L.h, (W * 0.42) / L.w), Math.min((H * 0.74) / L.H, (W * 0.8) / L.W)];

    /* The flat sheet is laid out at a zoom of its own (`laid`), a scale brings it to the one on show. Standing still the
       two are the same: drawn at its real size, sharp. To zoom in it is laid out once, as large as it can get, and only
       shrunk from there, so it is sharp all the way too (laid out small, the graphics card stretched it until the zoom
       had come to rest). The lipstick's drawing does the same: editor.js placeDrawing. */
    let laid = 1;
    function lay(z) {
      laid = z;
      const k = fits()[1] * z;
      Object.assign(flat.style, { width: L.W * k + 'px', height: L.H * k + 'px', margin: `${(-L.H * k) / 2}px 0 0 ${(-L.W * k) / 2}px` });
    }
    /** The most zoom it is laid out at: all there is, less on a screen with many pixels to a point (16 million pixels). */
    const largest = () => CL.clamp(4000 / (fits()[1] * (window.devicePixelRatio || 1) * Math.sqrt(L.W * L.H)), 1, ZOOM[1]);

    /* ---- the picture of the print on the folding sheet: as fine as it is looked at ---- */
    // a timer: something is being dragged (coarser pictures of the box), or a change was just made on the flat sheet, which
    // needs no picture until it folds: making one held up the letters fading into others
    let hasty = 0;
    let art = null, drawn = '', busy = false; // art: { box, fade } to picture; drawn: what the picture in use shows
    const fine = () => {
      const most = matchMedia('(pointer: coarse)').matches ? 4096 : 6144;
      // the flat sheet shows the SVG, and folds from 100%: its zoom asks nothing of this picture
      const need = fits()[0] * (mode === '3d' ? to.z : 1) * 2 * L.H;
      return Math.min(hasty ? 1536 : most, gl.gl.capabilities.maxTextureSize, need > 4096 ? 6144 : need > 2048 ? 4096 : 2048);
    };
    const fresh = () => !!art && drawn.slice(drawn.indexOf('|') + 1) === art.key;
    async function picture() {
      if (busy || !gl || !art || !L || !W || (hasty && mode === '2d')) return;
      const { box, key, fade } = art, tall = fine(), was = drawn.split('|')[0], want = `${tall}|${key}`, same = drawn.slice(was.length + 1) === key;
      if (same && +was >= tall) return; // a finer one stays as it is zoomed out: drawn again smaller, it held a phone up for nothing
      busy = true;
      try {
        const c = await CL.box.flatCanvas(box, model, { px: tall / L.H });
        if (gone) return;
        // the same print only finer: no melting
        const melt = fade && !still() && !same;
        gl.put(c, melt);
        drawn = want;
        meltAt = melt ? performance.now() : 0;
        go();
      } catch (e) { console.warn(e); drawn = want; } finally { busy = false; }
      picture(); // changed again meanwhile
    }

    function paint() {
      if (!L || !W) return;
      const t = CL.ease(fold), [box3, sheet2] = fits();
      const rx = now.rx * t, ry = now.ry * t;
      if (gl && gl.ready) gl.draw(fold, t, mix(sheet2, box3, t), rx, ry, now.z, now.x, now.y);
      flat.style.transform = `translate3d(${CL.round(now.x, 2)}px, ${CL.round(now.y, 2)}px, 0) scale(${CL.round(now.z / laid, 4)})`;
      el.classList.toggle('is-flat', fold === 0);
      paintFrame();
      // the shadow on the floor belongs to the standing box: it goes as the box is seen from above or below, or unfolds
      const a = (ry * Math.PI) / 180, foot = (L.h / 2) * box3 * now.z * Math.cos((rx * Math.PI) / 180);
      shadow.style.transform = `translate3d(${CL.round(now.x, 1)}px, ${CL.round(now.y + foot, 1)}px, 0) scale(${CL.round((1.14 * L.w * box3 * now.z * (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a)))) / 100, 3)}, ${CL.round((0.42 * L.w * box3 * now.z) / 100, 3)})`;
      shadow.style.opacity = CL.round(CL.clamp(1 - Math.abs(rx + 6) / 26, 0, 1) * Math.max(0, t * 3 - 2), 3);
    }

    function frame(ts) {
      raf = 0;
      const dt = Math.min(34, last ? ts - last : 16.7); // a late frame (a busy graphics card) slows it, it never jumps
      last = ts;
      let going = false;
      if (foldRun && !(gl && gl.ready && (fold > 0 || fresh()))) going = true; // lies flat until its picture is there
      else if (foldRun) {
        // pressed again on the way, it slows down and comes back
        const run = foldRun;
        run.pace = CL.clamp(run.pace + (run.way * dt) / 90, -1, 1);
        fold = CL.clamp(fold + (run.pace * dt) / FOLD_MS, 0, 1);
        if (fold !== run.to) going = true; else foldRun = null;
      }
      if (gl && gl.melting) { const m = CL.clamp((ts - meltAt) / MELT_MS, 0, 1); gl.melt(m); if (m < 1) going = true; }
      // a zoom is as quick as the lipstick's; the last bit no eye sees is not waited for: the sharp picture comes after it
      const pace = zooming ? 32 : 22;
      for (const key in to) {
        const [x, v] = CL.spring(now[key], speed[key] || 0, to[key], pace, dt / 1000), there = Math.abs(to[key] - x) < EPS[key] && Math.abs(v) < EPS[key] * pace * 2;
        now[key] = there ? to[key] : x; speed[key] = there ? 0 : v;
        if (!there) going = true;
      }
      paint();
      if (going) raf = requestAnimationFrame(frame); else { last = 0; zooming = false; rest(); }
    }
    /** Standing still: the flat sheet is drawn again at its true size (a layer kept for moving is not), the box's picture as fine as the zoom needs. */
    function rest() {
      clearTimeout(restTimer);
      restTimer = setTimeout(() => {
        el.classList.remove('is-moving');
        if (L && W && fold === 0 && laid !== now.z) { lay(now.z); paint(); }
        picture();
      }, 90);
    }
    const go = () => {
      if (L && W && mode === '2d' && to.z > laid * 1.001) lay(Math.max(to.z, largest()));
      if (still() && gl && gl.ready) {
        if (foldRun) { fold = foldRun.to; foldRun = null; }
        Object.assign(now, to);
        Object.keys(speed).forEach((key) => { speed[key] = 0; });
        paint();
        rest();
        return;
      }
      if (raf) return;
      clearTimeout(restTimer);
      el.classList.add('is-moving');
      raf = requestAnimationFrame(frame);
    };

    const tellZoom = () => { if (onZoom) onZoom(Math.round(to.z * 100) + '%'); };
    /** Zoom by a factor about a point of the stage (from its centre), so that point stays put. */
    function zoomBy(f, px = 0, py = 0) {
      const z = CL.clamp(to.z * f, ...ZOOM), r = z / to.z;
      to.x = px - (px - to.x) * r; to.y = py - (py - to.y) * r; to.z = z;
      if (z <= 1 && mode === '3d') { to.x *= 0.5; to.y *= 0.5; }
      zooming = true;
      tellZoom();
      go();
    }

    /* ---- pointer: turn the box, move the sheet, pinch ---- */
    const pts = new Map();
    let pinch = 0, track = [];
    const at = (x, y) => { const r = el.getBoundingClientRect(); return [x - r.left - r.width / 2, y - r.top - r.height / 2]; };
    /* ---- the lettering and the logo in hand, on the flat sheet ---- */
    const FRAME = 5, SNAP = 6; // px: air between the frame and what it holds; how near the middle of a side, or a fold, draws it in
    const GLIDE = 340; // ms the lettering and the logo take to another size or place, as on the lipstick (editor.js glideLayers)
    const fit = CL.studio.fit;
    const SMALL = [44, 34]; // px: the frame is never smaller, or its corners would cover a small word
    let held = null; // which one the frame is on, by its name (CL.box.item), or null
    let marks = {}, looks = {}; // what there is to press, in mm (CL.box.marks), and what it looks like (lookOf)
    let carry = null; // a drag under way: { id, what, g, corner, spins, els, x0, y0, k, r0, at, angle }
    const moves = {}; // the letterings and the logo on their way, by name (send)
    let moveRaf = 0, moveAt = 0;
    const byHand = () => mode === '2d' && fold === 0 && !!onPut;
    const mm = () => fits()[1] * now.z; // px to the mm of the flat sheet as it is seen
    /** A place of the sheet (mm) on the stage, from its corner (px). */
    const spot = (x, y) => { const k = mm(); return [W / 2 + now.x + (x - L.W / 2) * k, H / 2 + now.y + (y - L.H / 2) * k]; };
    /** How one stands: its middle (mm), how long it is the way it runs and across that, and that way (degrees). */
    const pose = ({ area: a, own, turn = 0, angle }) => ({ cx: a.x + a.w / 2, cy: a.y + a.h / 2, long: turn ? own.h : own.w, across: turn ? own.w : own.h, turn: turn + angle });
    /** The same on its way. */
    const poseOf = (m) => {
      const k = 1 - Math.pow(1 - CL.clamp((performance.now() - m.t0) / GLIDE, 0, 1), 4), p = {};
      Object.keys(m.to).forEach((n) => { p[n] = mix(m.from[n], m.to[n], k); });
      return p;
    };
    function paintFrame() {
      const g = held && byHand() ? marks[held] : null;
      grip.classList.toggle('is-on', !!g);
      if (!g) return;
      const p = !carry && moves[held] ? poseOf(moves[held]) : pose(g), s = carry ? carry.scale / g.scale : 1, a = carry && carry.at;
      const wide = (g.turn ? p.across : p.long) * s, high = (g.turn ? p.long : p.across) * s, turn = CL.round(carry ? carry.angle : p.turn - (g.turn || 0), 2);
      const [x, y] = a ? spot(a.x + a.w / 2, a.y + a.h / 2) : spot(p.cx, p.cy), k = mm();
      const w = Math.max(SMALL[0], wide * k + 2 * FRAME), h = Math.max(SMALL[1], high * k + 2 * FRAME);
      grip.style.transform = `translate3d(${CL.round(x - w / 2, 1)}px, ${CL.round(y - h / 2, 1)}px, 0)${turn ? ` rotate(${turn}deg)` : ''}`;
      grip.style.width = CL.round(w, 1) + 'px';
      grip.style.height = CL.round(h, 1) + 'px';
      if (grip._angle !== g.angle) { grip._angle = g.angle; [...grip.children].forEach((n) => { const { corner, turn: from } = n.dataset; n.style.cursor = from ? fit.spin(from, g.angle) : fit.pull(corner, g.angle).cursor; }); }
    }

    /* ---- a change of the lettering or the logo on the flat sheet ----
       The sheet is drawn anew under it at once. What only went somewhere else, or got another size, glides there; the letters of
       another font are there at once in the old ones' place and glide from there to their own size (as on the lipstick:
       editor.js render2DCanvas); another word or picture is there where it belongs. The old one is gone in the same moment, never seen
       through the new. */
    /** One of them as it is drawn on a sheet, or null. */
    const drawnOn = (sheet, what) => {
      const n = sheet && sheet.querySelector(`[data-box-items] ${CL.box.itemOn(what)}`);
      return n ? (n.ownerSVGElement === sheet ? n : n.ownerSVGElement) : null; // the lettering with the sides it is cut at
    };
    /** Puts a drawn one on a sheet of its own over the stage's. */
    const lift = (n) => {
      const s = print.firstElementChild.cloneNode(false);
      n.style.visibility = n.style.overflow = 'visible';
      s.append(n);
      lifts.append(s);
      return s;
    };
    const COME = 140; // ms one that was not there takes to come, or to go
    /** They are where they go: drawn on the sheet itself again. */
    function land(what) {
      (what ? [what] : Object.keys(moves)).forEach((n) => {
        const m = moves[n];
        if (!m) return;
        delete moves[n];
        m.own.style.visibility = '';
        m.s.remove();
      });
      if (!what) lifts.replaceChildren(); // nor is an old one still fading out over what is picked up
    }
    /** Puts a picture of one drawn at `b` where `p` is. full: it fills that place in both directions (letters of another font). */
    function put(s, b, p, full) {
      const long = CL.round(p.long / b.long, 4), across = full ? CL.round(p.across / b.across, 4) : long;
      s.style.transformOrigin = `${CL.round((b.cx / L.W) * 100, 3)}% ${CL.round((b.cy / L.H) * 100, 3)}%`;
      s.style.transform = `translate(${CL.round(((p.cx - b.cx) / L.W) * 100, 3)}%, ${CL.round(((p.cy - b.cy) / L.H) * 100, 3)}%) rotate(${CL.round(p.turn, 2)}deg) scale(${long}, ${across}) rotate(${CL.round(-b.turn, 2)}deg)`;
    }
    function step() {
      const t = performance.now(), late = moveRaf && moveAt ? Math.max(0, t - moveAt - 34) : 0;
      moveRaf = 0;
      moveAt = t;
      if (gone || !L || !W) return;
      Object.values(moves).forEach((m) => { m.t0 += late; }); // a late frame slows them, they never jump
      Object.keys(moves).forEach((n) => {
        const m = moves[n];
        if (performance.now() - m.t0 >= GLIDE) { land(n); return; }
        if (m.glides) put(m.s, m.base, poseOf(m), m.turns);
      });
      paintFrame();
      if (Object.keys(moves).length) moveRaf = requestAnimationFrame(step);
    }
    /** From the old sheet to the new one, both drawn: before and now are what CL.box.marks and lookOf said of them. */
    function send(what, sheet, before, now) {
      const g = now.marks[what], own = drawnOn(sheet, what), m = moves[what], g0 = before.marks[what], old = m ? null : drawnOn(before.sheet, what);
      const same = before.looks[what] === now.looks[what], from = m ? poseOf(m) : g0 ? pose(g0) : null, to = g ? pose(g) : null;
      if (from && to) to.turn -= Math.round((to.turn - from.turn) / 360) * 360; // the short way round
      if (!m && same && from && to && Object.keys(to).every((n) => Math.abs(to[n] - from[n]) < 0.01)) return;
      delete moves[what];
      const turns = !same && own && from && CL.box.isText(what) && before.looks.words[what] === now.looks.words[what]; // only its font is another
      if (!own || !to) { const s = m ? m.s : old && lift(old); if (s) CL.fade(s, 1, 0, COME, () => s.remove()); return; }
      // a picture is not loaded again: the one drawn before goes there
      const glides = (same || turns) && !!from;
      if (from && !glides) { if (m) m.s.remove(); own.style.visibility = ''; return; } // another one: there on the sheet itself
      const keep = same && glides && what === 'logo' && (m || old), base = keep ? (m ? m.base : from) : to;
      const s = keep ? (m ? m.s : lift(old)) : lift(own.cloneNode(true));
      if (m && !keep) m.s.remove();
      if (!from) CL.fade(s, 0, 1, COME);
      own.style.visibility = 'hidden';
      moves[what] = { s, own, base, from: from || to, to, glides, turns, t0: performance.now() };
      if (glides) put(s, base, moves[what].from, turns); // before the next paint: it never shows at its end first
    }
    /** What they look like, wherever they stand. */
    const lookOf = (box) => {
      const all = { logo: box.logo ? `${box.logo.src}` : '', words: {}, ink: {} };
      CL.box.texts(box).forEach(([n, x]) => { all[n] = JSON.stringify([x.content, x.font, x.weight, x.italic, x.spacing]); all.words[n] = x.content; all.ink[n] = x.color; });
      return all;
    };
    /** The lettering or the logo is another one than the one on show, or stands elsewhere. */
    const other = (at, k) => Object.keys(marks).some((n) => n !== 'note' && at[n] && JSON.stringify([k[n], at[n].area, at[n].angle]) !== JSON.stringify([looks[n], marks[n].area, marks[n].angle]));
    /** What there is, from the top down: the letterings, the last one first, the logo, the words on the back. */
    const names = () => [...Object.keys(marks).filter(CL.box.isText).reverse(), 'logo', 'note'];
    /** What a pointer is on: { what, corner, spins }, the one in the frame first. spins: from outside a corner, which only turns it. */
    function under(e) {
      if (!byHand() || !L) return null;
      const { corner, turn: from } = e.target.dataset || {};
      const [px, py] = at(e.clientX, e.clientY), k = mm(), x = (px - now.x) / k + L.W / 2, y = (py - now.y) / k + L.H / 2;
      /** On one of them, or this near it (px); never less than that wide and high. */
      const on = ({ area: a, own = a, angle = 0 }, near, [wide, high]) => {
        const r = (-angle * Math.PI) / 180, dx = x - a.x - a.w / 2, dy = y - a.y - a.h / 2;
        return Math.abs(dx * Math.cos(r) - dy * Math.sin(r)) * k <= Math.max(wide / 2, (own.w * k) / 2 + near) && Math.abs(dx * Math.sin(r) + dy * Math.cos(r)) * k <= Math.max(high / 2, (own.h * k) / 2 + near);
      };
      const all = names().filter((n) => marks[n]), mine = held && marks[held];
      // right on another one, outside the frame: that one, though a finger may take the frame from there
      const next = !(mine && on(mine, FRAME + 4, SMALL.map((v) => v + 8))) && all.find((n) => n !== held && on(marks[n], 0, [0, 0]));
      if ((corner || from) && mine && !next) return { what: held, corner: corner || from, spins: !!from };
      const what = next || (mine && on(mine, 7, SMALL) ? held : all.find((n) => on(marks[n], 7, SMALL)));
      return what ? { what, corner: null } : null;
    }
    function take(e, { what, corner, spins }) {
      land();
      const g = marks[what], a = g.area, [cx, cy] = spot(a.x + a.w / 2, a.y + a.h / 2), box = el.getBoundingClientRect();
      // with its middle in the measure it is drawn in
      const els = [...print.firstElementChild.querySelectorAll(CL.box.itemOn(what))].map((n) => {
        const own = n.ownerSVGElement, vb = own.viewBox.baseVal;
        return { n, own, x: a.x + a.w / 2 - own.x.baseVal.value + vb.x, y: a.y + a.h / 2 - own.y.baseVal.value + vb.y };
      });
      carry = { id: e.pointerId, what, g, corner, els, x0: e.clientX, y0: e.clientY, k: mm(), mid: [box.left + cx, box.top + cy], at: a, scale: g.scale, angle: g.angle, moved: false };
      if (corner) {
        const pull = fit.pull(corner, g.angle), from = off(e.clientX, e.clientY);
        Object.assign(carry, { pull, from, r0: pull.reach(...from) || 1, by: fit.pulled(e.clientX, e.clientY, 5), spins: spins || (corner.length === 2 ? null : false) }); // null: the first px tell
        el.style.cursor = spins ? fit.spin(corner, g.angle) : pull.cursor;
      }
      held = what;
      el.classList.add('is-carrying');
      paintFrame();
    }
    const off = (x, y) => [x - carry.mid[0], y - carry.mid[1]]; // from the middle of what is carried
    /** Nothing is carried any more. */
    function setDown() {
      carry = null;
      guide(null, false);
      el.classList.remove('is-carrying');
      el.style.cursor = '';
      delete grip.dataset.angle;
    }
    /** Lays the frame it is drawn in over another part of the sheet, [x, y, w, h]; gives back the one it had. */
    const frameOn = (own, to) => {
      const v = own.viewBox.baseVal, was = [v.x, v.y, v.width, v.height];
      ['x', 'y', 'width', 'height'].forEach((n, i) => own.setAttribute(n, to[i]));
      own.setAttribute('viewBox', to.join(' '));
      return was;
    };
    /** While it is carried only its own group is moved, by a transform; the sheet is drawn again once, when it is let go. */
    function drag(e) {
      const c = carry, { g } = c, a = g.area, dx = e.clientX - c.x0, dy = e.clientY - c.y0, by = c.corner && c.by(e);
      if (c.corner ? !by : !c.moved && Math.hypot(dx, dy) < 3) return;
      if (c.spins === null) c.spins = fit.turns(...c.from, dx, dy);
      const at = by && off(by.x, by.y);
      if (!c.moved) { // out of the side it was on, cut where the four sides end
        const b = CL.box.band(L);
        c.els.forEach((x) => { if (x.own.ownerSVGElement) x.was = frameOn(x.own, [b.x, b.y, b.w, b.h]); });
      }
      c.moved = true;
      let s = 1, x = a.x + a.w / 2, y = a.y + a.h / 2, line = null, midY = false;
      let { w, h } = a;
      if (c.corner) {
        // about its middle, as on the lipstick; what would pass the edge is pushed back in
        if (c.spins) {
          const from = g.turn || 0, all = fit.turned(from + g.angle, fit.way(...c.from), fit.way(...at), e.shiftKey ? 9 : 4);
          c.angle = fit.turned(all, from, 0, 0);
          ({ scale: c.scale, w, h } = CL.box.turnedTo(g, c.angle));
          grip.dataset.angle = `${all}°`;
          el.style.cursor = fit.spin(c.corner, c.angle);
        } else {
          c.scale = CL.clamp((g.scale * c.pull.reach(...at)) / c.r0, g.least, g.most);
          w *= c.scale / g.scale; h *= c.scale / g.scale;
        }
        s = c.scale / g.scale;
        const keep = (v, lo, size, half) => CL.clamp(v, Math.min(lo + half, lo + size - half), Math.max(lo + half, lo + size - half));
        x = keep(x, g.room.x, g.room.w, w / 2);
        y = keep(y, g.room.y, g.room.h, h / 2);
      } else {
        // drawn in by the middle of each side and by the three folds between them: every half side from the first middle on
        const fy = L.front.y + L.h / 2, near = Math.min(SNAP, (L.w * c.k) / 8), first = L.back.x + L.w / 2;
        let nx = x + dx / c.k, ny = y + dy / c.k;
        const half = first + (CL.clamp(Math.round((nx - first) / (L.w / 2)), 0, 6) * L.w) / 2;
        if (Math.abs(nx - half) * c.k < near) nx = half;
        midY = Math.abs(ny - fy) * c.k < near;
        if (midY) ny = fy;
        x += CL.clamp(nx - x, g.lox - g.x, g.hix - g.x); y += CL.clamp(ny - y, g.loy - g.y, g.hiy - g.y);
        if (Math.abs(x - half) < 0.005) line = half;
      }
      const ox = x - a.x - a.w / 2, oy = y - a.y - a.h / 2, turn = c.angle - g.angle, cos = s * Math.cos((turn * Math.PI) / 180), sin = s * Math.sin((turn * Math.PI) / 180);
      c.at = { x: x - w / 2, y: y - h / 2, w, h };
      c.els.forEach(({ n, x: px, y: py }) => {
        n.style.translate = `${CL.round(ox + px - px * cos + py * sin, 3)}px ${CL.round(oy + py - px * sin - py * cos, 3)}px`;
        n.style.rotate = `${turn}deg`;
        n.style.scale = CL.round(s, 4);
      });
      paintFrame();
      guide(line, midY, x);
    }
    /** Lines while what is carried stands on them: x, the one down the sheet (mm: the middle of a side, or a fold), and y, the one
     *  across half its height, as wide as a side, about `mid`. */
    function guide(x, y, mid) {
      guides.classList.toggle('is-x', x !== null);
      guides.classList.toggle('is-y', y);
      if (x === null && !y) return;
      const [l, top] = spot((x === null ? mid : x) - L.w / 2, L.front.y), k = mm();
      Object.assign(guides.style, { transform: `translate3d(${CL.round(l, 1)}px, ${CL.round(top, 1)}px, 0)`, width: CL.round(L.w * k, 1) + 'px', height: CL.round(L.h * k, 1) + 'px' });
    }
    function letGo(e) {
      const c = carry, b = c.at;
      setDown();
      const kept = e.type === 'pointerup' && c.moved && !(c.spins && c.angle === c.g.angle);
      if (kept) onPut(c.what, CL.box.carry(art.box, model, c.what, { cx: b.x + b.w / 2, cy: b.y + b.h / 2, scale: c.scale, angle: c.angle }));
      else c.els.forEach(({ n, own, was }) => { n.style.translate = n.style.rotate = n.style.scale = ''; if (was) frameOn(own, was); });
      paintFrame();
      if (e.type === 'pointerup' && onPick) onPick(c.what);
    }
    let note = null; // a press on the words on the back: a tap goes to them, a drag moves the sheet
    let tap = null; // a press on the standing box: [x, y, when]
    /** The lettering, the logo or the words on the back at this point of the standing box, or null. */
    function on3D(x, y) {
      const p = mode === '3d' && fold === 1 && !foldRun && gl && gl.ready && L ? gl.under(...at(x, y)) : null, near = 7 / (fits()[0] * now.z);
      return p && names().find((n) => {
        const a = marks[n] && marks[n].area;
        return a && Math.abs(p.x - a.x - a.w / 2) <= a.w / 2 + near && Math.abs(p.y - a.y - a.h / 2) <= a.h / 2 + near;
      }) || null;
    }
    el.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      if (e.button > 1) return;
      e.preventDefault(); // no text selection; the stage takes the keys itself
      const ae = document.activeElement;
      if (ae && ae.matches && ae.matches('input, textarea')) ae.blur();
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* a pointer already gone */ }
      const on = !pts.size && !carry && e.button === 0 ? under(e) : null;
      if (on && on.what !== 'note') { take(e, on); return; }
      note = on ? [e.clientX, e.clientY] : null;
      tap = !pts.size && e.button === 0 && mode === '3d' ? [e.clientX, e.clientY, performance.now()] : null;
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      track = [[e.timeStamp, e.clientX, e.clientY]];
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; }
      el.classList.add('is-held');
    });
    el.addEventListener('pointermove', (e) => {
      if (carry) {
        if (e.pointerId === carry.id) drag(e);
        return;
      }
      const p = pts.get(e.pointerId);
      if (!p) { if (e.pointerType === 'mouse') { const on = under(e); el.classList.toggle('is-on-item', !!on && on.what !== 'note'); el.classList.toggle('is-on-note', on ? on.what === 'note' : !!on3D(e.clientX, e.clientY)); } return; }
      const dx = e.clientX - p[0], dy = e.clientY - p[1];
      pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
        zoomBy(d / pinch, ...at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2));
        pinch = d;
        return;
      }
      track.push([e.timeStamp, e.clientX, e.clientY]);
      if (track.length > 10) track.shift();
      move(dx, dy);
    });
    function move(dx, dy) {
      if (mode === '3d') { to.ry += dx * 0.45; to.rx = CL.clamp(to.rx - dy * 0.35, -70, 60); }
      else {
        const mx = (W / 2) * Math.max(1, to.z), my = (H / 2) * Math.max(1, to.z);
        to.x = CL.clamp(to.x + dx, -mx, mx); to.y = CL.clamp(to.y + dy, -my, my);
      }
      go();
    }
    const up = (e) => {
      if (carry && e.pointerId === carry.id) { letGo(e); return; }
      if (note && onPick && e.type === 'pointerup' && Math.hypot(e.clientX - note[0], e.clientY - note[1]) < 4) onPick('note');
      note = null;
      const hit = tap && onPick && e.type === 'pointerup' && Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) < 6 && performance.now() - tap[2] < 500 ? on3D(tap[0], tap[1]) : null;
      tap = null;
      if (hit) { pts.clear(); pinch = 0; el.classList.remove('is-held', 'is-on-note'); onPick(hit); return; }
      if (!pts.delete(e.pointerId)) return;
      pinch = 0;
      if (pts.size) return;
      el.classList.remove('is-held');
      // a flick carries on and settles
      const b = track[track.length - 1], a = track.find((p) => b[0] - p[0] <= 90) || b, ms = b[0] - a[0];
      if (e.type === 'pointerup' && ms > 0 && e.timeStamp - b[0] < 60) move(CL.clamp(((b[1] - a[1]) / ms) * 130, -260, 260), mode === '3d' ? 0 : CL.clamp(((b[2] - a[2]) / ms) * 130, -260, 260));
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('click', (e) => e.stopPropagation());
    el.addEventListener('dblclick', (e) => { e.stopPropagation(); reset(); });
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const d = CL.clamp(e.deltaMode ? e.deltaY * 33 : e.deltaY, -140, 140);
      zoomBy(Math.exp(-d * (e.ctrlKey ? 0.012 : 0.0022)), ...at(e.clientX, e.clientY));
    }, { passive: false });

    function reset() {
      // the short way round
      now.ry -= Math.round((now.ry - HOME.ry) / 360) * 360;
      Object.assign(to, HOME, { z: 1, x: 0, y: 0 });
      tellZoom();
      go();
    }

    const size = () => {
      W = el.clientWidth; H = el.clientHeight;
      if (!L || !W) return;
      lay(laid);
      if (gl) gl.size(W, H);
      paint();
      picture();
    };
    CL.loadThree().then(() => {
      if (gone) return;
      gl = paper(canvas);
      if (L) gl.build(L, CL.box.pieces(L));
      canvas.addEventListener('webglcontextrestored', () => paint());
      size();
    }).catch((e) => { console.warn(e); if (!gone) CL.toast(t('ui.load3dFail'), 'info'); }); // the flat sheet still works
    const ro = new ResizeObserver(size);
    ro.observe(el);

    /** Where the box stands, and how tall: { x, y, h } from the stage's corner, px. Null unless it stands at rest as a
     *  box, seen from where it is always first seen, and whole. */
    function stands() {
      if (!gl || !gl.ready || !L || !W || mode !== '3d' || fold !== 1 || foldRun) return null;
      const h = HOME, k = fits()[0] * now.z, x = W / 2 + now.x, y = H / 2 + now.y;
      if (Math.abs(now.rx - h.rx) > 0.6 || Math.abs((((now.ry - h.ry) % 360) + 540) % 360 - 180) > 0.6) return null;
      if (x - L.w * k < 0 || x + L.w * k > W || y - (L.h / 2 + L.w / 2) * k < 0 || y + (L.h / 2 + L.w / 2) * k > H) return null;
      return { x, y, h: L.h * k };
    }
    return {
      el,
      /** Shows this box. fade: the old colours melt into the new ones. live: more of these come, something is being dragged. */
      set(design, modelId, { href, fade = false, live = false } = {}) {
        clearTimeout(hasty);
        const wait = live ? 180 : fade && mode === '2d' && fold === 0 ? 700 : 0;
        hasty = wait ? setTimeout(() => { hasty = 0; picture(); }, wait) : 0;
        if (modelId !== model) {
          model = modelId;
          L = CL.box.layout(modelId);
          creases.innerHTML = CL.box.creaseSVG(modelId);
          drawn = '';
          if (gl) gl.build(L, CL.box.pieces(L));
          size();
        }
        const html = CL.box.sheetSVG(design, modelId, href), old = print.firstElementChild, soft = fade && !still() && old && old.animate;
        const before = { sheet: old, marks, looks }, next = CL.box.marks(design, modelId), ground = html.slice(0, html.indexOf(CL.box.ITEMS));
        const look = lookOf(design), swap = other(next, look), ink = Object.keys(look.ink).every((n) => !looks.ink || !(n in looks.ink) || look.ink[n] === looks.ink[n]);
        art = { box: JSON.parse(JSON.stringify(design)), key: JSON.stringify(design), fade: fade && !swap }; // (what is another one is not to be seen through the old)
        if (carry) setDown(); // drawn anew under the hand (undo): let go
        if (print._html !== html) {
          // only the lettering or the logo changed, and the sheet lies there to be seen: they go by themselves
          const alone = soft && mode === '2d' && fold === 0 && print._ground === ground && (swap || ink);
          if (!alone) land();
          print._html = html;
          print._ground = ground;
          print.insertAdjacentHTML('afterbegin', html);
          [...print.children].slice(2).forEach((x) => x.remove()); // an older one still fading
          marks = next;
          looks = look;
          if (alone) {
            new Set([...Object.keys(before.marks), ...Object.keys(marks)]).forEach((what) => what !== 'note' && send(what, print.firstElementChild, before, { marks, looks }));
            old.remove();
            if (Object.keys(moves).length && !moveRaf) step();
          } else if (soft && !swap) old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: MELT_MS, easing: 'ease', fill: 'forwards' }).finished.then(() => old.remove(), () => {});
          else if (old) old.remove();
        } else { marks = next; looks = look; }
        paintFrame();
        picture();
      },
      /** '3d': the box. '2d': the sheet it is folded from. */
      view(v) {
        if (el.dataset.view === v) return;
        land();
        if (hasty && v === '3d') { clearTimeout(hasty); hasty = 0; }
        mode = v;
        el.dataset.view = v;
        now.ry -= Math.round((now.ry - HOME.ry) / 360) * 360;
        Object.assign(to, HOME, { z: 1, x: 0, y: 0 });
        tellZoom();
        const end = v === '3d' ? 1 : 0, way = end ? 1 : -1;
        foldRun = { to: end, way, pace: foldRun ? foldRun.pace : way }; // pace: -1 to 1 of full speed
        picture();
        go();
      },
      reset,
      zoomBy: (f) => zoomBy(f),
      /** The one the panel is about (its name, or null): the frame is on it while the sheet lies flat. */
      hold(what) { if (held !== what) { held = what; if (L && W) paintFrame(); } },
      /** The arrow keys: turns the box, moves the sheet, or what is in the frame: then what that changes in it, { what, put }. */
      nudge(x, y, far) {
        const g = held && byHand() && !carry ? marks[held] : null;
        if (!g) { move(x * 30, y * 30); return null; }
        const by = far ? 2 : 0.5;
        return { what: held, put: CL.box.carry(art.box, model, held, { cx: g.area.x + g.area.w / 2 + x * by, cy: g.area.y + g.area.h / 2 + y * by, scale: g.scale }) };
      },
      zoomLabel: tellZoom,
      /** The print on show is the one last set (not one still being drawn). */
      get fresh() { return !!(gl && gl.ready && fresh()); },
      /** It stands there as a box, folded, seen from where it is always first seen, and whole. */
      get standing() { return !!stands(); },
      /** The box as it stands there, to carry it elsewhere: { node, x, y, h }: a copy of the picture with its shadow,
       *  to lay exactly over the stage; the box's middle from the stage's corner and its height, px. Null unless
       *  it is `standing`. */
      shot() {
        const at = stands();
        if (!at) return null;
        paint(); // drawn and copied in the same moment
        const copy = CL.h('canvas', { width: canvas.width, height: canvas.height, style: { position: 'absolute', inset: '0', width: '100%', height: '100%' } });
        copy.getContext('2d').drawImage(canvas, 0, 0);
        return Object.assign({ node: CL.h('div', null, shadow.cloneNode(false), copy) }, at);
      },
      destroy() { gone = true; cancelAnimationFrame(raf); clearTimeout(restTimer); clearTimeout(hasty); ro.disconnect(); if (gl) gl.close(); el.remove(); },
    };
  };

  /** Photos of the box as the stage shows it (the same paper, folded, at the same angle):
   *  shoot(box, modelId, { k, backdrop }) → a 2D canvas W x H, the box in its middle, k px to the mm; where the browser can
   *  make them, a list: it and its looks beside the middle one of a row whose card is `card` px wide (CL.booth.beside). */
  CL.studio.boxBooth = async function (W, H, card) {
    await CL.loadThree();
    const gl = paper(document.createElement('canvas'));
    gl.size(W / 2, H / 2); // the paper is drawn at twice its size
    return {
      async shoot(box, modelId, { k, backdrop = '#f5f4f2' }) {
        const L = CL.box.layout(modelId);
        const print = await CL.box.flatCanvas(box, modelId, { px: CL.clamp(k * 1.6, 4, 2048 / L.H) });
        gl.build(L, CL.box.pieces(L), true);
        gl.put(print, false);
        gl.draw(1, 1, k / 2, HOME.rx, HOME.ry, 1, 0, 0);
        const out = document.createElement('canvas'), g = out.getContext('2d');
        out.width = W; out.height = H;
        g.fillStyle = backdrop;
        g.fillRect(0, 0, W, H);
        // the shadow on the floor, as the stage has it under the standing box (.box-shadow, paint)
        const a = (HOME.ry * Math.PI) / 180, soft = g.createRadialGradient(0, 0, 0, 0, 0, 1);
        soft.addColorStop(0, 'rgba(0, 0, 0, 0.34)'); soft.addColorStop(0.52, 'rgba(0, 0, 0, 0.16)'); soft.addColorStop(1, 'rgba(0, 0, 0, 0)');
        g.save();
        g.translate(W / 2, H / 2 + (L.h / 2) * k * Math.cos((HOME.rx * Math.PI) / 180));
        g.scale(0.57 * L.w * k * (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a))), 0.21 * L.w * k);
        g.globalAlpha = 1 - Math.abs(HOME.rx + 6) / 26;
        g.fillStyle = soft;
        g.fillRect(-1, -1, 2, 2);
        g.restore();
        g.drawImage(gl.gl.domElement, 0, 0, W, H);
        const more = card ? CL.booth.beside(out, card) : [];
        return more.length ? [out, ...more] : out;
      },
      dispose: () => gl.close(),
    };
  };
})(window.CL);
