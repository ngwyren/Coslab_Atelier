/* ==========================================================
   COSLAB Studio — letters that turn into the letters of another font
   One word, two fonts: the strokes flow from the old letters into the new ones, the first letter first. Nothing fades and
   no word shows twice. Used on the 2D lipstick (js/pages/editor.js) and on the flat box (js/studio/box-stage.js).
   - CL.studio.letters(group)       the drawn words of an SVG group, to turn from or into; null when they cannot be read
   - CL.studio.reshape(from, to)    { el, play(done), stop(), now(), put(p) }: el is the old words turning into the new ones, in the
                                    coordinates of what holds the group (put: a step of it, 0-1); now(): the words as they stand
                                    on the way, to turn into others from there. Null when one cannot become the other
   How: both words are drawn small on a canvas and kept as distances to their outline (inside +, outside -). A step on the way
   mixes the two, stretched letter by letter so that each lies on its other one, and the outline is read back where the mix is 0.
   ========================================================== */
(function (CL) {
  CL.studio = CL.studio || {};

  const MS = 560, WAVE = 0.34; // how long it takes, and which part of it the last letter starts later
  // half way: how far strokes that miss each other flow together (cells, times 4), how round they are, and how much fuller for it
  const SOFT = 26, ROUND = 4, GAIN = 0.7;
  const FINE = 8; // steps to a cell in the path's numbers
  const NS = 'http://www.w3.org/2000/svg';
  /** How far a letter is, 0-1; i: where in the word, 0-1. They start one after the other, quickly, and settle softly. */
  const pace = (p, i) => CL.ease(Math.pow(CL.clamp((p - WAVE * i) / (1 - WAVE), 0, 1), 0.7));
  /** Cells to the height of a line, and at most for one line. */
  const grid = () => (matchMedia('(pointer: coarse)').matches ? [60, 34000] : [84, 70000]);

  let pen = null;
  function canvas(w, h) {
    pen = pen || document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    pen.canvas.width = w; pen.canvas.height = h; // also wipes it
    return pen;
  }

  /* ---- reading ---- */
  /** An element's transform up to what holds `top`. */
  function matrix(el, top) {
    let m = new DOMMatrix();
    for (let e = el; e && e !== top.parentNode; e = e.parentNode) {
      const own = e.transform && e.transform.baseVal.consolidate();
      if (own) { const q = own.matrix; m = new DOMMatrix([q.a, q.b, q.c, q.d, q.e, q.f]).multiply(m); }
    }
    return m;
  }
  /** Where each letter begins, and where the last one ends. Letters drawn as one (fi) share its width. */
  function edges(el) {
    const n = el.getNumberOfChars(), xs = [];
    for (let i = 0; i < n; i++) xs.push(el.getStartPositionOfChar(i).x);
    xs.push(el.getEndPositionOfChar(n - 1).x);
    for (let i = 1; i < n; i++) {
      let j = i;
      while (j < n && xs[j] - xs[i - 1] < 0.01) j++;
      for (let q = i; q < j; q++) xs[q] = xs[i - 1] + ((xs[j] - xs[i - 1]) * (q - i + 1)) / (j - i + 1);
    }
    return xs.every((x, i) => !i || x >= xs[i - 1]) ? xs : [Math.min(...xs), Math.max(...xs)]; // written from the right: as one piece
  }
  function letters(group) {
    try {
      const rows = [];
      let fill = '';
      group.querySelectorAll('text').forEach((text) => {
        const lines = text.querySelectorAll('tspan'), { fontStyle, fontWeight, fontFamily, fontSize, letterSpacing, fill: ink } = getComputedStyle(text); // read now: it is empty once the drawing is gone
        fill = fill || ink;
        (lines.length ? [...lines] : [text]).forEach((el) => {
          const words = el.textContent;
          if (!words.trim()) return;
          const size = parseFloat(fontSize), spacing = parseFloat(letterSpacing) || 0, xs = edges(el);
          rows.push({
            m: matrix(text, group), xs, base: el.getStartPositionOfChar(0).y, font: (k) => `${fontStyle} ${fontWeight} ${size * k}px ${fontFamily}`, size, spacing, words,
          });
        });
      });
      return rows.length ? { rows, fill } : null;
    } catch (e) { return null; } // a browser that cannot say where the letters stand
  }

  /* ---- distances to the outline (Felzenszwalb and Huttenlocher; soft edges read as TinySDF does) ---- */
  const FAR = 1e10;
  function sweep(g, from, step, n, f, v, z) {
    for (let q = 0; q < n; q++) f[q] = g[from + q * step];
    let k = 0;
    v[0] = 0; z[0] = -FAR; z[1] = FAR;
    for (let q = 1; q < n; q++) {
      let s;
      do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1);
      k++;
      v[k] = q; z[k] = s; z[k + 1] = FAR;
    }
    k = 0;
    for (let q = 0; q < n; q++) {
      while (z[k + 1] < q) k++;
      const r = v[k];
      g[from + q * step] = f[r] + (q - r) * (q - r);
    }
  }
  function distances(px, w, h) {
    const n = w * h, out = new Float64Array(n), inn = new Float64Array(n), d = new Float32Array(n), side = Math.max(w, h);
    const f = new Float64Array(side), v = new Uint16Array(side), z = new Float64Array(side + 1);
    for (let i = 0; i < n; i++) {
      const a = px[i * 4 + 3] / 255, e = 0.5 - a;
      out[i] = a === 1 ? 0 : a === 0 ? FAR : e > 0 ? e * e : 0;
      inn[i] = a === 0 ? 0 : a === 1 ? FAR : e < 0 ? e * e : 0;
    }
    [out, inn].forEach((g) => {
      for (let x = 0; x < w; x++) sweep(g, x, w, h, f, v, z);
      for (let y = 0; y < h; y++) sweep(g, y * w, 1, w, f, v, z);
    });
    let most = 0;
    for (let i = 0; i < n; i++) { d[i] = Math.sqrt(inn[i]) - Math.sqrt(out[i]); if (d[i] > most) most = d[i]; }
    return { d, most, round: soften(d, w, h) };
  }
  /** The same, rounded off: three times the mean of a few cells each way. */
  function soften(d, w, h) {
    const r = 3, a = Float32Array.from(d), b = new Float32Array(d.length);
    const run = (from, to, n, step, lines, gap) => {
      for (let l = 0; l < lines; l++) {
        const s = l * gap, at = (i) => from[s + (i < 0 ? 0 : i >= n ? n - 1 : i) * step];
        let sum = 0;
        for (let i = -r; i <= r; i++) sum += at(i);
        for (let i = 0; i < n; i++) { to[s + i * step] = sum / (2 * r + 1); sum += at(i + r + 1) - at(i - r); }
      }
    };
    for (let q = 0; q < 2; q++) { run(a, b, w, 1, h, w); run(b, a, h, w, w, 1); }
    return a;
  }

  /* ---- one line, old and new ---- */
  /** Its reach round the start of its baseline, in its own units: left and right of its letters, above and below the line. */
  function reach(row) {
    if (row.path) return row.reach;
    const g = canvas(1, 1), k = 100 / row.size;
    g.font = row.font(k);
    const m = g.measureText(row.words), wide = m.width / k;
    return { left: Math.max(0, m.actualBoundingBoxLeft / k), right: Math.max(0, m.actualBoundingBoxRight / k - wide), top: m.actualBoundingBoxAscent / k, foot: m.actualBoundingBoxDescent / k };
  }
  /** The line as distances, k cells to its unit; x0, y0: the cell its baseline starts at. */
  function field(row, R, k, pad) {
    const x0 = Math.ceil(R.left * k) + pad, y0 = Math.ceil(R.top * k) + pad, long = (row.xs[row.xs.length - 1] - row.xs[0]) * k;
    const w = x0 + Math.ceil(long + R.right * k) + pad, h = y0 + Math.ceil(R.foot * k) + pad, g = canvas(w, h);
    if (row.path) { g.setTransform(k / FINE / row.k, 0, 0, k / FINE / row.k, x0 - row.xs[0] * k, y0 - row.base * k); g.fill(new Path2D(row.path)); } else {
      g.font = row.font(k);
      if ('textRendering' in g) g.textRendering = 'geometricPrecision';
      const own = 'letterSpacing' in g;
      if (own) g.letterSpacing = `${row.spacing * k}px`;
      if (own || !row.spacing || row.xs.length !== row.words.length + 1) {
        g.setTransform(long / (g.measureText(row.words).width || long), 0, 0, 1, x0, y0);
        g.fillText(row.words, 0, 0);
      } else [...row.words].forEach((c, i) => g.fillText(c, x0 + (row.xs[i] - row.xs[0]) * k, y0));
    }
    return Object.assign({ w, h, x0, y0 }, distances(g.getImageData(0, 0, w, h).data, w, h));
  }

  /** A line on its way: at(p) gives its outline as a path, in cells times FINE, from the start of the new baseline. */
  function line(a, b) {
    // everything in the new line's own direction and place
    const turn = Math.atan2(b.m.b, b.m.a), size = Math.hypot(b.m.a, b.m.b), s0 = b.m.transformPoint(new DOMPoint(b.xs[0], b.base));
    const home = new DOMMatrix().translateSelf(s0.x, s0.y).rotateSelf((turn * 180) / Math.PI), was = home.inverse().multiply(a.m);
    if (!(size > 0) || !(was.a > 0) || Math.abs(was.b) + Math.abs(was.c) > 0.01 * was.a || Math.abs(was.a - was.d) > 0.01 * was.a) return null;
    const one = a.xs.length !== b.xs.length, cut = (r) => (one ? [r.xs[0], r.xs[r.xs.length - 1]] : r.xs);
    const Ra = reach(a), Rb = reach(b), [tall, most] = grid();
    const high = Math.max((Ra.top + Ra.foot) * was.a, (Rb.top + Rb.foot) * size), wide = Math.max((a.xs[a.xs.length - 1] - a.xs[0]) * was.a, (b.xs[b.xs.length - 1] - b.xs[0]) * size);
    if (!(high > 0) || !(wide > 0)) return null;
    const k = Math.min(tall / high, Math.sqrt(most / (high * wide))), pad = 6; // cells to the unit
    const A = field(a, Ra, k * was.a, pad), B = field(b, Rb, k * size, pad);
    // in cells from the new start: where the letters begin, the top of the line, its baseline and its foot
    const Xa = cut(a).map((x) => (was.a * x + was.e) * k), Xb = cut(b).map((x) => (x - b.xs[0]) * size * k), n = Xa.length - 1;
    const ya = (was.a * a.base + was.f) * k, Ya = [ya - Ra.top * was.a * k, ya, ya + Ra.foot * was.a * k], Yb = [-Rb.top * size * k, 0, Rb.foot * size * k];
    const left = Math.ceil(Math.max(Ra.left * was.a, Rb.left * size) * k) + 3, right = Math.ceil(Math.max(Ra.right * was.a, Rb.right * size) * k) + 3;
    const Xt = new Float64Array(n + 1), kt = new Float64Array(n + 1);
    let F = new Float32Array(0), next = new Int32Array(0);

    const da = A.d, db = B.d, ea = A.round, eb = B.round;
    let shown = null;
    function at(p) {
      for (let i = 0; i <= n; i++) { kt[i] = pace(p, i / n); Xt[i] = Xa[i] + (Xb[i] - Xa[i]) * kt[i]; if (i && Xt[i] < Xt[i - 1]) Xt[i] = Xt[i - 1]; }
      const up = Math.min(Ya[0], Yb[0]), low = Math.max(Ya[2], Yb[2], Ya[1], Yb[1]);
      const ox = Math.floor(Xt[0]) - left, oy = Math.floor(up) - 3, w = Math.ceil(Xt[n]) + right - ox + 1, h = Math.ceil(low) + 4 - oy, N = w * h;
      if (F.length < N) { F = new Float32Array(N); next = new Int32Array(2 * N).fill(-1); }
      let seg = 0;
      for (let x = 0; x < w; x++) {
        const X = ox + x;
        while (seg < n - 1 && X >= Xt[seg + 1]) seg++;
        // the same spot of the same letter in the old word and in the new one
        const span = Xt[seg + 1] - Xt[seg], u = X <= Xt[0] ? 0 : X >= Xt[n] ? 1 : span > 0 ? (X - Xt[seg]) / span : 0, over = X < Xt[0] ? X - Xt[0] : X > Xt[n] ? X - Xt[n] : 0;
        const q = kt[seg] + (kt[seg + 1] - kt[seg]) * u, xa = Xa[seg] + (Xa[seg + 1] - Xa[seg]) * u + over, xb = Xb[seg] + (Xb[seg + 1] - Xb[seg]) * u + over;
        const ca = CL.clamp(xa - Xa[0] + A.x0 - 0.5, 0, A.w - 1.001), cb = CL.clamp(xb + B.x0 - 0.5, 0, B.w - 1.001), ia = ca | 0, ib = cb | 0, fa = ca - ia, fb = cb - ib;
        const y0 = Ya[0] + (Yb[0] - Ya[0]) * q, y1 = Ya[1] + (Yb[1] - Ya[1]) * q, y2 = Ya[2] + (Yb[2] - Ya[2]) * q;
        const ga = A.most * q * 1.1, gb = B.most * (1 - q) * 1.1, soft = SOFT * q * (1 - q), qa = 1 - q, mr = Math.min(1, ROUND * q * qa), ms = 1 - mr;
        for (let y = 0; y < h; y++) {
          const i = y * w + x;
          if (!x || !y || x === w - 1 || y === h - 1) { F[i] = -1; continue; }
          const Y = oy + y;
          let sa, sb;
          if (Y < y1) {
            const g = y1 - y0 > 0.5 ? (Y - y1) / (y1 - y0) : 0, out = y1 - y0 > 0.5 ? 0 : Y - y1;
            sa = Y < y0 ? Ya[0] - Ya[1] + Y - y0 : g * (Ya[1] - Ya[0]) + out; sb = Y < y0 ? Yb[0] + Y - y0 : g * -Yb[0] + out;
          } else {
            const g = y2 - y1 > 0.5 ? (Y - y1) / (y2 - y1) : 1;
            sa = Y > y2 || g === 1 ? Ya[2] - Ya[1] + Y - y2 : g * (Ya[2] - Ya[1]); sb = Y > y2 || g === 1 ? Yb[2] + Y - y2 : g * Yb[2];
          }
          const ra = CL.clamp(sa + A.y0 - 0.5, 0, A.h - 1.001), rb = CL.clamp(sb + B.y0 - 0.5, 0, B.h - 1.001), ja = ra | 0, jb = rb | 0, ha = ra - ja, hb = rb - jb;
          const pa = ja * A.w + ia, pb = jb * B.w + ib;
          let va = 0, vb = 0;
          if (ms > 0) {
            va = ms * ((da[pa] * (1 - fa) + da[pa + 1] * fa) * (1 - ha) + (da[pa + A.w] * (1 - fa) + da[pa + A.w + 1] * fa) * ha);
            vb = ms * ((db[pb] * (1 - fb) + db[pb + 1] * fb) * (1 - hb) + (db[pb + B.w] * (1 - fb) + db[pb + B.w + 1] * fb) * hb);
          }
          if (mr > 0) {
            va += mr * ((ea[pa] * (1 - fa) + ea[pa + 1] * fa) * (1 - ha) + (ea[pa + A.w] * (1 - fa) + ea[pa + A.w + 1] * fa) * ha);
            vb += mr * ((eb[pb] * (1 - fb) + eb[pb + 1] * fb) * (1 - hb) + (eb[pb + B.w] * (1 - fb) + eb[pb + B.w + 1] * fb) * hb);
          }
          // the mix of both; and where their strokes miss each other, the old ones thin out while the new ones grow, flowing together
          let v = va * qa + vb * q;
          const o = va - ga > vb - gb ? va - ga : vb - gb, gap = v > o ? v - o : o - v;
          if (o > v) v = o;
          if (gap < soft) v += ((soft - gap) * (soft - gap)) / (4 * soft);
          v += GAIN * mr;
          F[i] = v || 1e-6;
        }
      }
      const d = outline(F, next, w, h);
      shown = { d, ox, oy, p };
      return { d, ox, oy };
    }
    return {
      home, k, at,
      /** This line as it stands, to turn into another one from there. */
      now() {
        const e = pace(shown.p, 0.5), mid = (u, v) => u + (v - u) * e;
        return { path: shown.d, k, m: home.multiply(new DOMMatrix().translateSelf(shown.ox / k, shown.oy / k)), xs: [...Xt].map((x) => (x - shown.ox) / k), base: (mid(Ya[1], Yb[1]) - shown.oy) / k,
          reach: { left: left / k, right: right / k, top: (mid(Ya[1], Yb[1]) - Math.min(Ya[0], Yb[0])) / k, foot: Math.max(0, Math.max(Ya[2], Yb[2]) - mid(Ya[1], Yb[1])) / k } };
      },
    };
  }

  /* ---- the outline where a field is 0 (marching squares, joined into closed lines) ---- */
  // the sides of a cell a line goes in and out by, the inside always on the same hand: T 0, R 1, B 2, L 3
  const WAYS = [[], [3, 0], [0, 1], [3, 1], [1, 2], [3, 0, 1, 2], [0, 2], [3, 2], [2, 3], [2, 0], [0, 1, 2, 3], [2, 1], [1, 3], [1, 0], [0, 3], []];
  const JOINED = { 5: [1, 0, 3, 2], 10: [0, 3, 2, 1] };
  function outline(F, next, w, h) {
    const starts = [];
    const side = (i, s) => (s === 0 ? 2 * i : s === 1 ? 2 * (i + 1) + 1 : s === 2 ? 2 * (i + w) : 2 * i + 1); // even: along the top, odd: down the left
    for (let y = 0; y < h - 1; y++) for (let x = 0, i = y * w; x < w - 1; x++, i++) {
      const c = (F[i] > 0 ? 1 : 0) | (F[i + 1] > 0 ? 2 : 0) | (F[i + w + 1] > 0 ? 4 : 0) | (F[i + w] > 0 ? 8 : 0);
      if (!c || c === 15) continue;
      const go = (c === 5 || c === 10) && F[i] + F[i + 1] + F[i + w] + F[i + w + 1] > 0 ? JOINED[c] : WAYS[c];
      for (let q = 0; q < go.length; q += 2) { const e = side(i, go[q]); next[e] = side(i, go[q + 1]); starts.push(e); }
    }
    let out = '';
    for (const s of starts) {
      if (next[s] < 0) continue;
      let e = s, px = 0, py = 0, qx = 0, qy = 0, n = 0; // p: the last point written, q: the one before this
      while (next[e] >= 0) {
        const i = e >> 1, j = e & 1 ? i + w : i + 1, f = F[i] / (F[i] - F[j]), x = i % w, y = (i - x) / w;
        const X = Math.round((e & 1 ? x : x + f) * FINE), Y = Math.round((e & 1 ? y + f : y) * FINE);
        if (!n) { out += `M${X} ${Y}`; px = X; py = Y; } else if (n > 1) {
          // on a straight stroke only its ends are written
          const ax = qx - px, ay = qy - py, bx = X - qx, by = Y - qy;
          if (Math.abs(ax * by - ay * bx) > 1.2 * Math.hypot(bx, by) || ax * bx + ay * by < 0) { out += `L${qx} ${qy}`; px = qx; py = qy; }
        }
        qx = X; qy = Y; n++;
        const go = next[e];
        next[e] = -1;
        e = go;
      }
      out += `L${qx} ${qy}Z`;
    }
    return out;
  }

  function reshape(from, to) {
    if (!from || !to || from.rows.length !== to.rows.length || !window.DOMMatrix || !window.Path2D) return null;
    const lines = [];
    for (let i = 0; i < to.rows.length; i++) { const l = line(from.rows[i], to.rows[i]); if (!l) return null; lines.push(l); }
    const el = document.createElementNS(NS, 'g'), paths = lines.map(() => el.appendChild(document.createElementNS(NS, 'path')));
    el.setAttribute('fill', to.fill);
    let raf = 0;
    const put = (p) => lines.forEach((l, i) => {
      const { d, ox, oy } = l.at(p), m = l.home;
      paths[i].setAttribute('transform', `matrix(${[m.a, m.b, m.c, m.d, m.e, m.f].map((v) => CL.round(v, 5)).join(' ')}) scale(${1 / l.k}) translate(${ox} ${oy}) scale(${1 / FINE})`);
      paths[i].setAttribute('d', d);
    });
    put(0);
    el.setAttribute('aria-hidden', 'true');
    el.style.pointerEvents = 'none';
    return {
      el, put,
      /** Runs it, el being in its place by now. done: it has arrived, el is still there. */
      play(done) {
        let t0 = 0;
        if (from.fill !== to.fill) el.animate([{ fill: from.fill }, { fill: to.fill }], { duration: MS, easing: 'ease-in-out' });
        const step = (now) => {
          t0 = t0 || now;
          const p = (now - t0) / MS;
          if (p >= 1) { raf = 0; done(); return; }
          put(p);
          raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      },
      stop() { cancelAnimationFrame(raf); raf = 0; },
      now: () => ({ rows: lines.map((l) => l.now()), fill: getComputedStyle(el).fill || to.fill }),
    };
  }

  // turnPace: how far the word as a whole is (its frame goes with it), t: ms since it started, 0-1
  Object.assign(CL.studio, { letters, reshape, turnPace: (t) => pace(t / MS, 0.5), TURN_MS: MS });
})(window.CL);
