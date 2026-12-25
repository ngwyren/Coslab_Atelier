/* ==========================================================
   COSLAB Studio — letters that turn into another font in a wave
   A wave runs through the word: letter after letter, the new font stretches up from the foot of the line and presses the old one
   flat against its top, while the word takes its new width. All of it stays in the place of the word. The real letters move,
   nothing fades, and they stop exactly where the drawing has them.
   Used on the 2D lipstick (js/pages/editor.js) and on the flat box (js/studio/box-stage.js).
   - CL.studio.letters(group)       the drawn words of an SVG group, to turn from or to; null when they cannot be read
   - CL.studio.wave(from, to)       { el, play(done), stop(), now(), k(), put(p) }: el shows the words on their way, to go where the
                                    group is (put: a step of it, 0-1); k(): how far the word as a whole is, 0-1; now(): the words as
                                    they stand on the way, to go on from. Null when one cannot become the other
   - CL.studio.wavePace(ms), WAVE_MS, waveClock()   for what goes along with it (the blue frame)
   ========================================================== */
(function (CL) {
  CL.studio = CL.studio || {};

  const MS = 860, WAVE = 0.46, FEW = 3; // how long it takes; which part of it the last letter starts later, from FEW letters on
  const MOST = 24;                     // blocks in a line; in longer lines a few letters go together
  const GAP = 0.1;                     // between the old letter and the new one half way, of the line's height
  const NS = 'http://www.w3.org/2000/svg';
  const mix = (a, b, k) => a + (b - a) * k;
  /** Off quickly, a long soft landing; x: 0-1. */
  const pace = (x) => CL.ease(Math.pow(CL.clamp(x, 0, 1), 0.7));
  /** The same for a letter that is already turning. */
  const onward = (x) => 1 - Math.pow(1 - CL.clamp(x, 0, 1), 4);
  /** Time since the first frame, from the frames' own times. A frame that comes late slows the motion, it never jumps. */
  const clock = () => { let last = 0, t = 0; return (now) => { t += last ? Math.min(now - last, 40) : 0; last = now; return t; }; };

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
  /** An element without what is in it, and without what is only meant for the drawing itself. */
  function bare(el) {
    const c = el.cloneNode(false);
    [...c.attributes].forEach((a) => { if (/^(id|class|style|opacity|data-.*)$/.test(a.name)) c.removeAttribute(a.name); });
    return c;
  }
  let pen = null;
  /** One line: where each letter begins (xs, the end of the last one too), which hang together (fi drawn as one), its ink's middle and height. */
  function line(text, el, group) {
    const n = el.getNumberOfChars();
    let words = el.textContent;
    if (words.length !== n) words = words.trim().replace(/\s+/g, ' ');
    if (!n || words.length !== n) return null;
    const xs = [], hangs = [false], cs = getComputedStyle(text), base = el.getStartPositionOfChar(0).y;
    for (let i = 0; i < n; i++) { xs.push(el.getStartPositionOfChar(i).x); if (i) hangs.push(xs[i] - xs[i - 1] < 0.01); }
    xs.push(el.getEndPositionOfChar(n - 1).x);
    pen = pen || document.createElement('canvas').getContext('2d');
    pen.font = `${cs.fontStyle} ${cs.fontWeight} 100px ${cs.fontFamily}`;
    const ink = pen.measureText(words), size = parseFloat(cs.fontSize) / 100, up = ink.actualBoundingBoxAscent * size, down = ink.actualBoundingBoxDescent * size;
    const m = matrix(text, group), det = m.a * m.d - m.b * m.c, chain = [];
    for (let e = text.parentNode; ; e = e.parentNode) { chain.push(bare(e)); if (e === group) break; }
    return {
      words, xs, hangs, mid: base + (down - up) / 2, high: Math.max(up + down, 1e-3), turn: [m.a, m.b, m.c, m.d],
      // where its own coordinates begin, along its own axes: lines at the same angle can then be compared
      ox: (m.d * m.e - m.c * m.f) / det, oy: (m.a * m.f - m.b * m.e) / det,
      /** The line in blocks, each letters [from, to) of it: the holder, and a group for each block (null for a space). */
      build(blocks) {
        const holder = chain.reduce((inner, e) => { const c = e.cloneNode(false); if (inner) c.append(inner); return c; }, null);
        let deep = holder;
        while (deep.firstElementChild) deep = deep.firstElementChild;
        const own = document.createElementNS(NS, 'g'), like = bare(text);
        if (like.getAttribute('transform')) own.setAttribute('transform', like.getAttribute('transform'));
        like.removeAttribute('transform');
        deep.append(own);
        return { holder, sides: blocks.map(([a, b]) => {
          if (!words.slice(a, b).trim()) return null;
          const g = document.createElementNS(NS, 'g'), t = g.appendChild(like.cloneNode(false)), row = el === text ? t : t.appendChild(bare(el));
          // the whole line is there, so that every letter has the shape and the place it has beside its neighbours
          [[0, a], [a, b], [b, n]].forEach(([p, q]) => {
            if (p === q) return;
            const s = row.appendChild(document.createElementNS(NS, 'tspan'));
            s.textContent = words.slice(p, q);
            if (p !== a) s.setAttribute('fill', 'none');
          });
          return own.appendChild(g);
        }) };
      },
    };
  }
  function letters(group) {
    try {
      const rows = [];
      for (const text of group.querySelectorAll('text')) {
        const lines = text.querySelectorAll('tspan');
        for (const el of lines.length ? lines : [text]) {
          if (!el.textContent.trim()) continue;
          const l = line(text, el, group);
          if (!l) return null;
          rows.push(l);
        }
      }
      return rows.length ? { rows } : null;
    } catch (e) { return null; } // a browser that cannot say where the letters stand
  }

  /* ---- the wave ---- */
  /** Which letters turn together: those that hang together in any of the fonts, a few at a time in a long line. */
  function blocksOf(faces) {
    const n = faces[0].words.length, by = Math.ceil(n / MOST), back = faces.some((f) => f.xs.some((x, i) => i && x < f.xs[i - 1] - 0.01));
    const out = [];
    for (let i = 0; i < n; i++) {
      const last = out[out.length - 1];
      if (last && (back || faces.some((f) => f.hangs[i]) || last[1] - last[0] < by)) last[1] = i + 1; else out.push([i, i + 1]);
    }
    return out;
  }
  /** How a font sets the blocks: the middle and the width of each, and the line's middle and height. */
  const layout = (f, blocks) => ({
    c: blocks.map(([a, b]) => (Math.min(f.xs[a], f.xs[b]) + Math.max(f.xs[a], f.xs[b])) / 2 + f.ox), w: blocks.map(([a, b]) => Math.max(Math.abs(f.xs[b] - f.xs[a]), 1e-3)),
    y: f.mid + f.oy, h: f.high,
  });
  function rowOf(from, to) {
    const was = from.faces ? from : { faces: [from] }, faces = [...was.faces, to], n = to.words.length;
    if (faces.some((f) => f.words.length !== n || f.turn.some((v, i) => Math.abs(v - to.turn[i]) > 1e-3))) return null;
    const blocks = blocksOf(faces), last = faces.length - 1, sets = faces.map((f) => layout(f, blocks));
    // letters on their way go on from where they are; blocks that became one take the middle of theirs
    const mine = ([a, b]) => (was.blocks || []).map((q, i) => i).filter((i) => was.blocks[i][0] < b && was.blocks[i][1] > a);
    const mean = (list, v) => list.reduce((s, i) => s + v[i], 0) / list.length;
    const same = was.blocks && was.blocks.length === blocks.length;
    const start = was.blocks ? blocks.map((q) => mean(mine(q), was.a)) : blocks.map(() => 0);
    const moving = start.map((a) => Math.abs(a - Math.round(a)) > 0.01);
    const set0 = same ? was.set : was.blocks ? { ...layout(was.faces[0], blocks), y: was.set.y, h: was.set.h } : sets[0];
    const drawn = faces.map((f) => f.build(blocks)), end = sets[last], a = start.slice();
    const lag = blocks.length > 1 ? WAVE * Math.min(1, (blocks.length - 1) / FEW) : 0;
    let set = set0;
    return {
      drawn,
      put(p) {
        const k = pace(p);
        set = { c: end.c.map((v, i) => mix(set0.c[i], v, k)), w: end.w.map((v, i) => mix(set0.w[i], v, k)), y: mix(set0.y, end.y, k), h: mix(set0.h, end.h, k) };
        blocks.forEach((q, i) => {
          const x = (p - (lag * i) / Math.max(1, blocks.length - 1)) / (1 - lag);
          a[i] = mix(start[i], last, moving[i] ? onward(x) : pace(x));
          faces.forEach((f, j) => {
            const side = drawn[j].sides[i], d = a[i] - j;
            if (!side) return;
            const part = 1 - Math.abs(d), shown = part > 0.012; // its part of the line's height
            if (side.shown !== shown) { side.shown = shown; side.style.display = shown ? '' : 'none'; }
            if (!shown) return;
            const high = part * (1 - 4 * GAP * part * (1 - part)), own = sets[j], sx = set.w[i] / own.w[i], sy = (high * set.h) / own.h;
            // an old letter is held at the top of the line, a new one at its foot
            const x0 = own.c[i] - f.ox, y0 = f.mid, x1 = set.c[i] - f.ox, y1 = set.y - f.oy - (Math.sign(d) * (1 - high) * set.h) / 2;
            side.setAttribute('transform', `matrix(${CL.round(sx, 5)} 0 0 ${CL.round(sy, 5)} ${CL.round(x1 - sx * x0, 4)} ${CL.round(y1 - sy * y0, 4)})`);
          });
        });
      },
      /** The faces still in sight and how the blocks stand between them. */
      now() {
        const lo = Math.floor(Math.min(...a) + 1e-6), hi = Math.ceil(Math.max(...a) - 1e-6);
        return { faces: faces.slice(lo, hi + 1), a: a.map((v) => v - lo), blocks, set };
      },
    };
  }
  function wave(from, to) {
    if (!from || !to || from.rows.length !== to.rows.length || !window.DOMMatrix) return null;
    const rows = to.rows.map((t, i) => rowOf(from.rows[i], t));
    if (rows.some((r) => !r)) return null;
    const el = document.createElementNS(NS, 'g');
    rows.forEach((r) => r.drawn.forEach((d) => el.append(d.holder)));
    el.setAttribute('aria-hidden', 'true');
    el.style.pointerEvents = 'none';
    let raf = 0, at = 0;
    const put = (p) => { at = p; rows.forEach((r) => r.put(p)); };
    put(0);
    return {
      el, put, k: () => pace(at),
      /** Runs it, el being in its place by now. done: it has arrived, el is still there. */
      play(done) {
        const time = clock();
        const step = (now) => {
          const p = time(now) / MS;
          if (p >= 1) { raf = 0; put(1); done(); return; }
          put(p);
          raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
      },
      stop() { cancelAnimationFrame(raf); raf = 0; },
      now: () => ({ rows: rows.map((r) => r.now()) }),
    };
  }

  Object.assign(CL.studio, { letters, wave, wavePace: (t) => pace(t / MS), WAVE_MS: MS, waveClock: clock });
})(window.CL = window.CL || {});
