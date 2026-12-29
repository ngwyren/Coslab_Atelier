/* ==========================================================
   COSLAB — Lettering into outlines, for the SVG files: a workshop without the font would open other letters.
   CL.outline(svg, slicesOf) → the same SVG with a path for each <text>, no font needed.
   The outlines come from the faces' own TrueType files (js/data/font-files.js), the letters' places from the
   browser. Latin, Vietnamese, Korean, Chinese and Japanese letters; it throws for any other (Arabic, emoji),
   and the file then keeps its fonts.
   ========================================================== */
(function (CL) {
  const { home, faces } = CL.fontFiles;
  const UI_FACE = 'Plus Jakarta Sans';

  /* ---------- a TrueType file ---------- */

  /** { em, glyph(code) → its number or 0, path(glyph, place) → SVG path, join(run, plain) → the run with its ligatures and alternates } */
  function readFont(buf) {
    const d = new DataView(buf), u8 = (p) => d.getUint8(p), u16 = (p) => d.getUint16(p), i16 = (p) => d.getInt16(p), u32 = (p) => d.getUint32(p);
    const tag = (p) => String.fromCharCode(u8(p), u8(p + 1), u8(p + 2), u8(p + 3));
    const at = {};
    for (let i = 0; i < u16(4); i++) at[tag(12 + 16 * i)] = u32(20 + 16 * i);
    if (!at.glyf || !at.cmap) throw new Error('outline: not a TrueType file');

    // letters to glyphs: the table of all of Unicode (format 12), else that of its first 65 536 (format 4)
    const maps = {};
    for (let i = 0; i < u16(at.cmap + 2); i++) {
      const p = at.cmap + 4 + 8 * i, sub = at.cmap + u32(p + 4);
      if (u16(p) === 0 || (u16(p) === 3 && u16(p + 2) !== 0)) maps[u16(sub)] = sub;
    }
    function glyph(code) {
      if (maps[12]) {
        const m = maps[12];
        for (let lo = 0, hi = u32(m + 12) - 1; lo <= hi;) {
          const i = (lo + hi) >> 1, p = m + 16 + 12 * i;
          if (code < u32(p)) hi = i - 1; else if (code > u32(p + 4)) lo = i + 1; else return u32(p + 8) + code - u32(p);
        }
        return 0;
      }
      const m = maps[4], two = m ? u16(m + 6) : 0; // twice the number of its stretches
      for (let i = 0; i < two; i += 2) {
        if (code > u16(m + 14 + i)) continue;
        const from = u16(m + 16 + two + i), p = m + 16 + 3 * two + i;
        if (code < from) return 0;
        const g = u16(p) ? u16(p + u16(p) + 2 * (code - from)) : code;
        return g && (g + u16(m + 16 + 2 * two + i)) & 0xffff;
      }
      return 0;
    }

    const wide = u16(at.head + 50);
    /** A glyph's contours: [[x, y, on the curve], …] each. */
    function contours(g, deep = 0) {
      const from = at.glyf + (wide ? u32(at.loca + 4 * g) : 2 * u16(at.loca + 2 * g)), to = at.glyf + (wide ? u32(at.loca + 4 * g + 4) : 2 * u16(at.loca + 2 * g + 2));
      if (from === to) return [];
      const n = i16(from);
      let p = from + 10;
      if (n < 0) { // made of other glyphs
        const out = [];
        for (let more = true; more;) {
          const flags = u16(p), part = u16(p + 2), words = flags & 1;
          if (!(flags & 2) || deep > 5) throw new Error('outline: a glyph put together in an unknown way');
          const dx = words ? i16(p + 4) : d.getInt8(p + 4), dy = words ? i16(p + 6) : d.getInt8(p + 5);
          p += words ? 8 : 6;
          const f = () => { p += 2; return i16(p - 2) / 16384; };
          let a = 1, b = 0, c = 0, e = 1;
          if (flags & 8) a = e = f(); else if (flags & 64) { a = f(); e = f(); } else if (flags & 128) { a = f(); b = f(); c = f(); e = f(); }
          contours(part, deep + 1).forEach((line) => out.push(line.map(([x, y, on]) => [a * x + c * y + dx, b * x + e * y + dy, on])));
          more = flags & 32;
        }
        return out;
      }
      const ends = Array.from({ length: n }, (_, i) => u16(p + 2 * i)), count = n ? ends[n - 1] + 1 : 0, flags = [];
      p += 2 * n;
      p += 2 + u16(p);
      while (flags.length < count) { const f = u8(p++); flags.push(f); if (f & 8) for (let k = u8(p++); k > 0; k--) flags.push(f); }
      const axis = (short, same) => { let v = 0; return flags.map((f) => { if (f & short) v += f & same ? u8(p++) : -u8(p++); else if (!(f & same)) { v += i16(p); p += 2; } return v; }); };
      const xs = axis(2, 16), ys = axis(4, 32);
      return ends.map((end, i) => { const out = []; for (let k = i ? ends[i - 1] + 1 : 0; k <= end; k++) out.push([xs[k], ys[k], flags[k] & 1]); return out; });
    }
    function path(g, place) {
      return contours(g).filter((c) => c.length > 1).map((c) => {
        const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 1];
        const first = c.findIndex((q) => q[2]), line = first < 0 ? [mid(c[c.length - 1], c[0]), ...c] : [...c.slice(first), ...c.slice(0, first)];
        let out = `M${place(line[0])}`;
        for (let i = 1; i < line.length; i++) {
          const q = line[i];
          if (q[2]) { out += `L${place(q)}`; continue; }
          const next = line[(i + 1) % line.length]; // two points off the curve have one on it halfway between
          out += `Q${place(q)} ${place(next[2] ? next : mid(q, next))}`;
          if (next[2]) i++;
        }
        return `${out}Z`;
      }).join('');
    }

    /* Ligatures and letters drawn otherwise beside others (a script face joins its letters with them): the font's
       GSUB table, as the browser goes through it: the lookups of these features, each over the whole run, in order. */
    const seen = new Map();
    const covered = (p, g) => { // its place in a coverage table, or -1
      if (!seen.has(p)) {
        const m = new Map(), n = u16(p + 2);
        if (u16(p) === 1) for (let i = 0; i < n; i++) m.set(u16(p + 4 + 2 * i), i);
        else for (let i = 0; i < n; i++) { const q = p + 4 + 6 * i; for (let k = u16(q); k <= u16(q + 2); k++) m.set(k, u16(q + 4) + k - u16(q)); }
        seen.set(p, m);
      }
      return seen.get(p).has(g) ? seen.get(p).get(g) : -1;
    };
    const classOf = (p, g) => {
      if (u16(p) === 1) { const i = g - u16(p + 2); return i >= 0 && i < u16(p + 4) ? u16(p + 6 + 2 * i) : 0; }
      for (let i = 0; i < u16(p + 2); i++) { const q = p + 4 + 6 * i; if (g >= u16(q) && g <= u16(q + 2)) return u16(q + 4); }
      return 0;
    };
    const G = at.GSUB, looks = G && G + u16(G + 8);
    const used = (names) => {
      if (!G) return [];
      const scripts = G + u16(G + 4), of = {};
      for (let i = 0; i < u16(scripts); i++) of[tag(scripts + 2 + 6 * i)] = scripts + u16(scripts + 6 + 6 * i);
      const script = of.latn || of.DFLT;
      if (!script || !u16(script)) return [];
      const lang = script + u16(script), feats = G + u16(G + 6), out = new Set();
      const add = (i) => { const f = feats + u16(feats + 6 + 6 * i); for (let k = 0; k < u16(f + 2); k++) out.add(u16(f + 4 + 2 * k)); };
      if (u16(lang + 2) !== 0xffff) add(u16(lang + 2));
      for (let i = 0; i < u16(lang + 4); i++) { const f = u16(lang + 6 + 2 * i); if (names.includes(tag(feats + 2 + 6 * f))) add(f); }
      return [...out].sort((a, b) => a - b);
    };
    const list = (p) => { const n = u16(p); return { v: Array.from({ length: n }, (_, i) => u16(p + 2 + 2 * i)), end: p + 2 + 2 * n }; };

    /** One lookup on the run where it stands at `i`: where to go on from, or 0 when it has nothing for it. */
    function apply(n, run, i, deep = 0) {
      const look = looks + u16(looks + 2 + 2 * n);
      if (deep > 6) return 0;
      for (let s = 0; s < u16(look + 4); s++) {
        let p = look + u16(look + 6 + 2 * s), type = u16(look);
        if (type === 7) { type = u16(p + 2); p += u32(p + 4); }
        const next = one(type, p, run, i, deep);
        if (next) return next;
      }
      return 0;
    }
    function one(type, p, run, i, deep) {
      const g = run[i].g, form = u16(p);
      if (type === 1) {
        const c = covered(p + u16(p + 2), g);
        if (c < 0) return 0;
        run[i] = { ...run[i], g: form === 1 ? (g + u16(p + 4)) & 0xffff : u16(p + 6 + 2 * c) };
        return i + 1;
      }
      if (type === 4) {
        const c = covered(p + u16(p + 2), g);
        if (c < 0) return 0;
        const set = p + u16(p + 6 + 2 * c);
        for (let k = 0; k < u16(set); k++) {
          const lig = set + u16(set + 2 + 2 * k), n = u16(lig + 2);
          let j = 1;
          while (j < n && run[i + j] && run[i + j].g === u16(lig + 2 + 2 * j)) j++;
          if (j < n) continue;
          run.splice(i, n, { ...run[i], g: u16(lig) });
          return i + 1;
        }
        return 0;
      }
      if (type !== 5 && type !== 6) return 0;
      // a rule: what stands before it, the run itself and what comes after; then lookups at places in the run
      const fits = (from, step, tests) => tests.every((ok, k) => run[from + step * k] && ok(run[from + step * k].g));
      const act = (before, inside, after, count, q) => {
        if (!fits(i, 1, inside) || !fits(i - 1, -1, before) || !fits(i + inside.length, 1, after)) return 0;
        let end = i + inside.length;
        for (let k = 0; k < count; k++) {
          const spot = i + u16(q + 4 * k), size = run.length;
          if (spot < end) apply(u16(q + 4 * k + 2), run, spot, deep + 1);
          end += run.length - size;
        }
        return Math.max(end, i + 1);
      };
      const cover = (o) => (x) => covered(p + o, x) >= 0, chained = type === 6;
      if (form === 3) {
        if (!chained) { const n = u16(p + 2); return act([], Array.from({ length: n }, (_, k) => cover(u16(p + 6 + 2 * k))), [], u16(p + 4), p + 6 + 2 * n); }
        const b = list(p + 2), m = list(b.end), a = list(m.end);
        return act(b.v.map(cover), m.v.map(cover), a.v.map(cover), u16(a.end), a.end + 2);
      }
      const c = covered(p + u16(p + 2), g);
      if (c < 0) return 0;
      // rules by glyph (1) or by class of glyph (2)
      const table = (o) => p + u16(p + o), by = (o) => (v) => (form === 1 ? (x) => x === v : (x) => classOf(table(o), x) === v);
      const sets = form === 1 ? p + 4 : p + (chained ? 10 : 6), which = form === 1 ? c : classOf(table(chained ? 6 : 4), g);
      if (which >= u16(sets) || !u16(sets + 2 + 2 * which)) return 0;
      const set = p + u16(sets + 2 + 2 * which);
      for (let k = 0; k < u16(set); k++) {
        const r = set + u16(set + 2 + 2 * k);
        let next;
        if (chained) {
          const b = list(r), n = u16(b.end), rest = Array.from({ length: n - 1 }, (_, j) => u16(b.end + 2 + 2 * j)), a = list(b.end + 2 * n);
          next = act(b.v.map(by(4)), [() => true, ...rest.map(by(6))], a.v.map(by(8)), u16(a.end), a.end + 2);
        } else {
          const n = u16(r), rest = Array.from({ length: n - 1 }, (_, j) => u16(r + 4 + 2 * j));
          next = act([], [() => true, ...rest.map(by(4))], [], u16(r + 2), r + 2 + 2 * n);
        }
        if (next) return next;
      }
      return 0;
    }
    const lists = {};
    /** plain: letters set apart are not joined (as in the browser). */
    function join(run, plain) {
      const order = lists[plain] || (lists[plain] = used(plain ? ['rlig'] : ['calt', 'clig', 'liga', 'rclt', 'rlig']));
      order.forEach((n) => { for (let i = 0; i < run.length;) i = apply(n, run, i) || i + 1; });
      return run;
    }
    return { em: u16(at.head + 18), glyph, path, join };
  }

  /* ---------- the faces ---------- */

  /** The file CSS takes for this weight and slant: [weight, italic, file]. */
  function faceOf(family, weight, italic) {
    const all = faces[family], own = all.filter((f) => !!f[1] === italic), list = own.length ? own : all;
    const rank = ([w]) => {
      if (weight >= 400 && weight <= 500) return w >= weight && w <= 500 ? w - weight : w < weight ? 1000 + weight - w : 2000 + w;
      return weight < 400 ? (w <= weight ? weight - w : 1000 + w) : (w >= weight ? w - weight : 1000 + weight - w);
    };
    return list.reduce((a, b) => (rank(b) < rank(a) ? b : a));
  }
  const files = new Map();
  function fontAt(file) {
    if (!files.has(file)) {
      files.set(file, fetch(home + file).then((r) => { if (!r.ok) throw new Error(`outline: ${r.status} ${file}`); return r.arrayBuffer(); }).then(readFont)
        .catch((e) => { files.delete(file); throw e; }));
    }
    return files.get(file);
  }

  /* ---------- the drawing ---------- */

  // letters that need more than a glyph each: marks set over others, Korean in its single strokes, scripts that run
  // from the right or join (all of these from U+0590 to U+10FF)
  const HARD = /[\u0300-\u036f\u0590-\u11ff\u1780-\u17ff\u1800-\u18af\u200b-\u200f\u202a-\u202e\ufb1d-\ufeff]/;
  // an italic or a bold the browser makes itself: the letters leaned over, or drawn with a line round them
  const SLANT = 0.25, BOLD = 1 / 32;
  const FONT_WORDS = ['font-family', 'font-size', 'font-weight', 'font-style', 'letter-spacing', 'text-anchor', 'dominant-baseline'];

  /** slicesOf(family, weight, italic) → a function: the slice of the web font a letter comes from (-1: none of them).
   *  Letters of two slices are never joined, here as on the page. */
  async function outline(svg, slicesOf) {
    const root = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
    if (root.nodeName !== 'svg') throw new Error('outline: not an SVG');
    const words = [...root.querySelectorAll('text')];
    // the letters, whole (é, not e and its mark), with one space where the browser shows one
    const leaves = (el) => { const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), out = []; while (w.nextNode()) out.push(w.currentNode); return out; };
    words.forEach((el) => {
      const kept = el.getAttribute('xml:space') === 'preserve';
      leaves(el).forEach((n) => { n.data = kept ? n.data.normalize('NFC') : n.data.normalize('NFC').replace(/\s+/g, ' ').trim(); });
    });
    const bench = document.createElement('div');
    bench.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;overflow:hidden;visibility:hidden';
    bench.append(document.importNode(root, true));
    document.body.append(bench);
    try {
      const seen = [...bench.querySelectorAll('text')];
      for (let i = 0; i < words.length; i++) {
        const el = words[i], { plain, bold, line, color } = await drawn(seen[i], leaves(seen[i]), slicesOf);
        el.replaceWith(...[plain, bold].filter(Boolean).map((d) => {
          const p = root.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'path');
          [...el.attributes].forEach((a) => { if (!['x', 'y', 'dx', 'dy', 'xml:space', ...FONT_WORDS].includes(a.name)) p.setAttribute(a.name, a.value); });
          p.setAttribute('d', d);
          if (d === bold) { p.setAttribute('stroke', color); p.setAttribute('stroke-width', line); }
          return p;
        }));
      }
    } finally { bench.remove(); }
    root.querySelectorAll('g').forEach((g) => FONT_WORDS.forEach((a) => g.removeAttribute(a)));
    return new XMLSerializer().serializeToString(root);
  }

  /** The letters of one <text> that stands on the page, as paths: the plain ones, and those the browser makes bold (with a line round them). */
  async function drawn(el, nodes, slicesOf) {
    const text = nodes.map((n) => n.data).join('');
    if (!text.trim()) return {};
    if (HARD.test(text)) throw new Error('outline: letters that cannot be set one by one');
    const css = getComputedStyle(el), size = parseFloat(css.fontSize), weight = +css.fontWeight || 400, italic = css.fontStyle !== 'normal', apart = parseFloat(css.letterSpacing) || 0;
    const names = css.fontFamily.split(',').map((s) => s.trim().replace(/^["']|["']$/g, '')).map((f) => (f === 'sans-serif' ? UI_FACE : f)).filter((f) => faces[f]);
    el.style.fontFamily = names.map((f) => `'${f}'`).join(',');
    await document.fonts.load(`${italic ? 'italic ' : ''}${weight} 20px ${el.style.fontFamily}`, text);
    if (el.getNumberOfChars() !== text.length) throw new Error('outline: letters the browser leaves out');
    const choice = [];
    /** The first of the faces that has the letter: { font, slant, slice, g }. */
    async function find(code) {
      for (let k = 0; k < names.length; k++) {
        if (!choice[k]) { const face = faceOf(names[k], weight, italic); choice[k] = { file: face[2], slant: italic && !face[1] ? SLANT : 0, bold: weight >= 600 && face[0] < 600, slice: await slicesOf(names[k], face[0], !!face[1]) }; }
        const c = choice[k], slice = c.slice(code);
        if (slice < 0) continue;
        const font = await fontAt(c.file), g = font.glyph(code);
        if (!g) continue;
        return { font, slant: c.slant, bold: c.bold, key: `${k}:${slice}`, g };
      }
      throw new Error(`outline: no face has U+${code.toString(16)}`);
    }
    const digits = Math.max(1, Math.ceil(4 - Math.log10(size))), n = (v) => +v.toFixed(digits);
    const out = { plain: '', bold: '', line: n(size * BOLD), color: css.fill };
    let at = 0;
    for (const node of nodes) {
      const runs = [];
      for (const ch of node.data) {
        const f = await find(ch.codePointAt(0)), last = runs[runs.length - 1];
        if (last && last.key === f.key) last.run.push({ g: f.g, at }); else runs.push({ ...f, run: [{ g: f.g, at }] });
        at += ch.length;
      }
      for (const { font, slant, bold, run } of runs) {
        const k = size / font.em;
        for (const { g, at: i } of font.join(run, !!apart)) {
          const o = el.getStartPositionOfChar(i);
          out[bold ? 'bold' : 'plain'] += font.path(g, ([x, y]) => `${n(o.x + (x + slant * y) * k)} ${n(o.y - y * k)}`);
        }
      }
    }
    return out;
  }

  CL.outline = outline;
})(window.CL);
