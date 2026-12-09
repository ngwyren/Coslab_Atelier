/* =========================================================
   COSLAB — logo-vector.js
   Logos printed in one ink:
   - recolor(): every fill / stroke of an SVG logo turns into one colour (still vector)
   - trace():   a PNG / JPG logo is drawn again as one-colour SVG paths
                (ink split from the background, pixel outlines traced, then smoothed into curves)
   ========================================================= */
(function () {
  'use strict';
  const CL = (window.CL = window.CL || {});

  const isSvg = (src) => typeof src === 'string' && /^data:image\/svg\+xml/i.test(src);

  /** The SVG text inside a data URL (base64 or percent-encoded). */
  function svgText(src) {
    const comma = src.indexOf(',');
    const head = src.slice(0, comma), body = src.slice(comma + 1);
    if (/;base64/i.test(head)) {
      const bin = atob(body);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return new TextDecoder('utf-8').decode(bytes);
    }
    return decodeURIComponent(body);
  }

  /** SVG text -> base64 data URL (base64 keeps every reader happy: <img>, canvas, the PDF). */
  function toDataURL(text) {
    const bytes = new TextEncoder().encode(text);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return 'data:image/svg+xml;base64,' + btoa(bin);
  }

  function parse(text) {
    const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
    const svg = doc.documentElement;
    if (!svg || svg.nodeName.toLowerCase() !== 'svg' || doc.getElementsByTagName('parsererror').length) throw new Error('svg');
    return svg;
  }

  /** Gives the logo a width and height from its viewBox when it has none: without them an <img>
   *  guesses 300 × 150 and the logo comes out squashed. Returns { text, w, h }. */
  function normalize(text) {
    const svg = parse(text);
    const vb = (svg.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
    const num = (v) => { const n = parseFloat(v); return /%$/.test(String(v || '')) ? NaN : n; };
    let w = num(svg.getAttribute('width')), h = num(svg.getAttribute('height'));
    if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
      if (!(w > 0) && !(h > 0)) { w = vb[2]; h = vb[3]; }
      else if (!(w > 0)) w = (h * vb[2]) / vb[3];
      else if (!(h > 0)) h = (w * vb[3]) / vb[2];
    }
    if (!(w > 0) || !(h > 0)) { w = 300; h = 300; }
    if (!svg.getAttribute('viewBox')) svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.setAttribute('width', String(Math.round(w * 100) / 100));
    svg.setAttribute('height', String(Math.round(h * 100) / 100));
    return { text: new XMLSerializer().serializeToString(svg), w, h };
  }

  /** Crops an SVG logo to what it actually draws (empty margins, or a 100% × 100% file with a small
   *  drawing in a corner, would make the logo tiny on the tube). Resolves { text, w, h }. */
  async function trim(text) {
    const n = normalize(text);
    try {
      const svg = parse(n.text);
      const vb = svg.getAttribute('viewBox').split(/[\s,]+/).map(Number);
      const S = 800 / Math.max(n.w, n.h);
      const W = Math.max(1, Math.round(n.w * S)), H = Math.max(1, Math.round(n.h * S));
      const im = await loadImage(toDataURL(n.text));
      const c = document.createElement('canvas'); c.width = W; c.height = H;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(im, 0, 0, W, H);
      const d = x.getImageData(0, 0, W, H).data;
      let x0 = W, y0 = H, x1 = -1, y1 = -1;
      for (let yy = 0; yy < H; yy++) for (let xx = 0; xx < W; xx++) if (d[(yy * W + xx) * 4 + 3] > 8) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
      if (x1 < 0) return n; // draws nothing we can see: leave it
      const pad = 2; // px of the 800 px preview, so antialiased edges stay inside
      x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W - 1, x1 + pad); y1 = Math.min(H - 1, y1 + pad);
      if (x0 <= 2 && y0 <= 2 && x1 >= W - 3 && y1 >= H - 3) return n; // already tight
      // preview pixels -> viewBox units (preserveAspectRatio xMidYMid meet)
      const k = Math.min(n.w / vb[2], n.h / vb[3]) * S;
      const ox = (W - vb[2] * k) / 2, oy = (H - vb[3] * k) / 2;
      const nx = vb[0] + (x0 - ox) / k, ny = vb[1] + (y0 - oy) / k;
      const nw = (x1 + 1 - x0) / k, nh = (y1 + 1 - y0) / k;
      const r = (v) => Math.round(v * 1000) / 1000;
      svg.setAttribute('viewBox', `${r(nx)} ${r(ny)} ${r(nw)} ${r(nh)}`);
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      const w = (x1 + 1 - x0) / S, h = (y1 + 1 - y0) / S;
      svg.setAttribute('width', String(r(w)));
      svg.setAttribute('height', String(r(h)));
      return { text: new XMLSerializer().serializeToString(svg), w, h };
    } catch (e) { return n; }
  }

  const NAMED_WHITE = new Set(['white', 'snow', 'ivory', 'ghostwhite', 'whitesmoke', 'floralwhite', 'seashell', 'mintcream', 'azure', 'aliceblue']);
  /** Is a paint white (or nearly)? Those parts are not printed in a one-ink logo: the tube shows through. */
  function isWhite(v) {
    const s = String(v).trim().toLowerCase();
    if (NAMED_WHITE.has(s)) return true;
    let m = s.match(/^#([0-9a-f]{3,8})$/);
    let r, g, b;
    if (m) {
      const h = m[1];
      if (h.length === 3 || h.length === 4) { r = parseInt(h[0] + h[0], 16); g = parseInt(h[1] + h[1], 16); b = parseInt(h[2] + h[2], 16); }
      else { r = parseInt(h.slice(0, 2), 16); g = parseInt(h.slice(2, 4), 16); b = parseInt(h.slice(4, 6), 16); }
    } else if ((m = s.match(/^rgba?\(\s*([\d.]+)%?[\s,]+([\d.]+)%?[\s,]+([\d.]+)%?/))) {
      const pct = s.includes('%');
      [r, g, b] = [m[1], m[2], m[3]].map((x) => (pct ? x * 2.55 : +x));
    } else return false;
    return Math.min(r, g, b) >= 236;
  }

  const PAINT = ['fill', 'stroke', 'stop-color', 'flood-color', 'lighting-color', 'color'];
  const DECL = /(^|[;{\s])(fill|stroke|stop-color|flood-color|lighting-color|color)\s*:\s*([^;}!]+)/gi;
  const KEEP = (s) => s === 'none' || s === 'transparent' || s === 'inherit' || s === 'currentcolor';

  /** Every paint value in the SVG, rewritten by fn(value) -> new value. */
  function mapPaints(svg, fn) {
    const decl = (css) => css.replace(DECL, (m, pre, prop, val) => `${pre}${prop}:${fn(val.trim())}`);
    for (const el of [svg, ...svg.getElementsByTagName('*')]) {
      for (const a of PAINT) if (el.hasAttribute(a)) el.setAttribute(a, fn(el.getAttribute(a)));
      if (el.hasAttribute('style')) el.setAttribute('style', decl(el.getAttribute('style')));
      if (el.nodeName.toLowerCase() === 'style') el.textContent = decl(el.textContent);
    }
  }

  /** The logo printed in one ink `hex`, still vector. Its own drawing becomes a mask: coloured parts
   *  (gradients too) print, white parts are knocked out — even where white sits on top of colour, as
   *  in a ring or white type on a badge. An all-white logo prints whole. */
  function recolor(text, hex) {
    const svg = parse(text);
    const NS = 'http://www.w3.org/2000/svg';
    let coloured = false;
    mapPaints(svg, (v) => { const s = String(v).trim().toLowerCase(); if (!KEEP(s) && !isWhite(s)) coloured = true; return v; });
    mapPaints(svg, (v) => {
      const s = String(v).trim().toLowerCase();
      if (s === 'none' || s === 'transparent' || s === 'inherit') return v;
      return coloured && isWhite(s) ? '#000000' : '#ffffff'; // mask: white prints, black is knocked out
    });
    // one ink has no half tones: a see-through part either prints in full or not at all
    const OPAC = ['opacity', 'fill-opacity', 'stroke-opacity', 'stop-opacity'];
    const whole = (v) => { const n = parseFloat(v); if (Number.isNaN(n)) return v; return (String(v).trim().endsWith('%') ? n / 100 : n) >= 0.5 ? '1' : '0'; };
    const opDecl = (css) => css.replace(/(^|[;{\s])(opacity|fill-opacity|stroke-opacity|stop-opacity)\s*:\s*([^;}!]+)/gi, (m, pre, prop, val) => `${pre}${prop}:${whole(val)}`);
    for (const el of [svg, ...svg.getElementsByTagName('*')]) {
      for (const a of OPAC) if (el.hasAttribute(a)) el.setAttribute(a, whole(el.getAttribute(a)));
      if (el.hasAttribute('style')) el.setAttribute('style', opDecl(el.getAttribute('style')));
      if (el.nodeName.toLowerCase() === 'style') el.textContent = opDecl(el.textContent);
    }
    // the drawing (not its <defs> / <style>) moves into the mask
    const vb = (svg.getAttribute('viewBox') || `0 0 ${svg.getAttribute('width') || 300} ${svg.getAttribute('height') || 300}`).split(/[\s,]+/).map(Number);
    const mask = svg.ownerDocument.createElementNS(NS, 'mask');
    mask.setAttribute('id', 'cl-ink-mask');
    mask.setAttribute('maskUnits', 'userSpaceOnUse');
    [['x', vb[0]], ['y', vb[1]], ['width', vb[2]], ['height', vb[3]]].forEach(([k, v]) => mask.setAttribute(k, v));
    const g = svg.ownerDocument.createElementNS(NS, 'g');
    g.setAttribute('fill', '#ffffff'); // shapes with no fill of their own are drawn black by default: ink
    for (const n of [...svg.childNodes]) {
      const tag = n.nodeName.toLowerCase();
      if (tag === 'defs' || tag === 'style' || tag === 'title' || tag === 'desc' || tag === 'metadata') continue;
      g.appendChild(n);
    }
    // what the root itself carried (a default fill, a transform on the drawing) belongs to the drawing
    for (const a of ['fill', 'stroke', 'stroke-width', 'fill-rule', 'color', 'style', 'font-family', 'font-size', 'font-weight']) {
      if (svg.hasAttribute(a)) { g.setAttribute(a, svg.getAttribute(a)); svg.removeAttribute(a); }
    }
    mask.appendChild(g);
    let defs = [...svg.children].find((c) => c.nodeName.toLowerCase() === 'defs');
    if (!defs) { defs = svg.ownerDocument.createElementNS(NS, 'defs'); svg.insertBefore(defs, svg.firstChild); }
    defs.appendChild(mask);
    const rect = svg.ownerDocument.createElementNS(NS, 'rect');
    [['x', vb[0]], ['y', vb[1]], ['width', vb[2]], ['height', vb[3]]].forEach(([k, v]) => rect.setAttribute(k, v));
    rect.setAttribute('fill', hex);
    rect.setAttribute('mask', 'url(#cl-ink-mask)');
    svg.appendChild(rect);
    return new XMLSerializer().serializeToString(svg);
  }

  /* ---------------- Tracing ---------------- */

  const loadImage = (src) => new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('decode'));
    im.src = src;
  });

  /** Otsu threshold over a 256-bin histogram. */
  function otsu(hist, total) {
    let sum = 0;
    for (let i = 0; i < 256; i++) sum += i * hist[i];
    let sumB = 0, wB = 0, best = 0, th = 128;
    for (let i = 0; i < 256; i++) {
      wB += hist[i]; if (!wB) continue;
      const wF = total - wB; if (!wF) break;
      sumB += i * hist[i];
      const mB = sumB / wB, mF = (sum - sumB) / wF;
      const between = wB * wF * (mB - mF) * (mB - mF);
      if (between > best) { best = between; th = i; }
    }
    return th;
  }

  /** Box blur (radius 1) on a W×H Float32 field: softens jaggies before the cut. */
  function blur(f, W, H) {
    const o = new Float32Array(f.length);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let s = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) { const yy = y + dy; if (yy < 0 || yy >= H) continue; for (let dx = -1; dx <= 1; dx++) { const xx = x + dx; if (xx < 0 || xx >= W) continue; s += f[yy * W + xx]; n++; } }
      o[y * W + x] = s / n;
    }
    return o;
  }

  /** Which pixels are ink. Transparent logos: what is opaque and not near-white (white parts of a
   *  badge become holes). Opaque pictures: split light from dark (Otsu); the side that fills most of
   *  the border is the background. Returns { ink: Uint8Array, rgb: [r,g,b] average ink colour }. */
  function inkMask(data, W, H) {
    const N = W * H;
    const alpha = new Float32Array(N), lum = new Float32Array(N);
    let clear = 0;
    for (let i = 0; i < N; i++) {
      const a = data[i * 4 + 3] / 255;
      alpha[i] = a;
      if (a < 0.5) clear++;
      // luminance over white: a half-transparent edge reads lighter
      const l = 0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2];
      lum[i] = l * a + 255 * (1 - a);
    }
    const ink = new Uint8Array(N);
    if (clear > N * 0.04) {
      const a2 = blur(alpha, W, H), l2 = blur(lum, W, H);
      // a logo that is all light (white on clear) keeps its whole shape
      let light = 0, opaque = 0;
      for (let i = 0; i < N; i++) if (alpha[i] >= 0.5) { opaque++; if (lum[i] > 232) light++; }
      const allLight = opaque && light / opaque > 0.85;
      for (let i = 0; i < N; i++) ink[i] = a2[i] >= 0.5 && (allLight || l2[i] < 232) ? 1 : 0;
    } else {
      const l2 = blur(lum, W, H);
      const hist = new Uint32Array(256);
      for (let i = 0; i < N; i++) hist[Math.max(0, Math.min(255, Math.round(l2[i])))]++;
      const th = otsu(hist, N);
      let dark = 0, border = 0;
      const edge = (i) => { border++; if (l2[i] <= th) dark++; };
      for (let x = 0; x < W; x++) { edge(x); edge((H - 1) * W + x); }
      for (let y = 1; y < H - 1; y++) { edge(y * W); edge(y * W + W - 1); }
      const darkIsBg = dark > border / 2;
      for (let i = 0; i < N; i++) ink[i] = (l2[i] <= th) !== darkIsBg ? 1 : 0;
    }
    // the ink's colour: the most common one inside the shapes (edges blend with the background,
    // and an average of a two-colour logo would be neither colour)
    const bins = new Map();
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x;
      if (!ink[i] || !ink[i - 1] || !ink[i + 1] || !ink[i - W] || !ink[i + W] || alpha[i] < 0.9) continue;
      const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
      const key = (r >> 4) << 8 | (g >> 4) << 4 | (b >> 4);
      const e = bins.get(key) || bins.set(key, [0, 0, 0, 0]).get(key);
      e[0] += r; e[1] += g; e[2] += b; e[3]++;
    }
    let top = null;
    bins.forEach((e) => { if (!top || e[3] > top[3]) top = e; });
    return { ink, rgb: top ? [top[0] / top[3], top[1] / top[3], top[2] / top[3]] : [0, 0, 0] };
  }

  /** Outlines of the ink as closed loops of pixel corners (holes included). Each boundary edge runs
   *  with the ink on its right; at a corner shared by two diagonal pixels the loop turns right, so
   *  every loop is simple. */
  function outlines(ink, W, H) {
    const V = (W + 1) * (H + 1);
    const out = [new Int8Array(V).fill(-1), new Int8Array(V).fill(-1)]; // up to 2 outgoing edges per corner (dir 0..3)
    const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1]; // 0 right, 1 down, 2 left, 3 up
    const add = (x, y, d) => { const v = y * (W + 1) + x; if (out[0][v] < 0) out[0][v] = d; else out[1][v] = d; };
    const at = (x, y) => x >= 0 && y >= 0 && x < W && y < H && ink[y * W + x] === 1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!ink[y * W + x]) continue;
      if (!at(x, y - 1)) add(x, y, 0);
      if (!at(x + 1, y)) add(x + 1, y, 1);
      if (!at(x, y + 1)) add(x + 1, y + 1, 2);
      if (!at(x - 1, y)) add(x, y + 1, 3);
    }
    const loops = [];
    for (let v0 = 0; v0 < V; v0++) {
      while (out[0][v0] >= 0 || out[1][v0] >= 0) {
        const pts = [];
        let v = v0, d = out[0][v0] >= 0 ? out[0][v0] : out[1][v0];
        const take = (vv, dd) => { if (out[0][vv] === dd) out[0][vv] = out[1][vv], out[1][vv] = -1; else if (out[1][vv] === dd) out[1][vv] = -1; };
        take(v, d);
        let x = v % (W + 1), y = (v / (W + 1)) | 0;
        pts.push(x, y);
        for (let guard = 0; guard < 4 * V; guard++) {
          x += DX[d]; y += DY[d]; v = y * (W + 1) + x;
          const a = out[0][v], b = out[1][v];
          if (v === v0 || (a < 0 && b < 0)) break; // back at the start (a second loop through it is traced on its own)
          let nd = a >= 0 ? a : b;
          if (a >= 0 && b >= 0) nd = (a === (d + 1) % 4) ? a : (b === (d + 1) % 4 ? b : a); // prefer the right turn
          if (nd !== d) pts.push(x, y); // keep corners only
          take(v, nd); d = nd;
        }
        if (pts.length >= 6) loops.push(pts);
      }
    }
    return loops;
  }

  const area = (p) => { let s = 0; for (let i = 0, n = p.length; i < n; i += 2) { const j = (i + 2) % n; s += p[i] * p[j + 1] - p[j] * p[i + 1]; } return s / 2; };

  /** Douglas–Peucker on a closed loop (flat [x,y,…]). */
  function simplify(p, tol) {
    const n = p.length / 2;
    if (n < 5) return p;
    // split the loop at its two farthest points, simplify each half
    let far = 0, fd = -1;
    for (let i = 1; i < n; i++) { const d = (p[i * 2] - p[0]) ** 2 + (p[i * 2 + 1] - p[1]) ** 2; if (d > fd) { fd = d; far = i; } }
    const keep = new Uint8Array(n); keep[0] = keep[far] = 1;
    const t2 = tol * tol;
    const rec = (a, b) => {
      // indices a..b walking forward around the loop
      const ax = p[a * 2], ay = p[a * 2 + 1], bx = p[(b % n) * 2], by = p[(b % n) * 2 + 1];
      const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1;
      let best = -1, bd = t2;
      for (let k = a + 1; k < b; k++) {
        const i = k % n, px = p[i * 2] - ax, py = p[i * 2 + 1] - ay;
        const c = (px * dy - py * dx); const d = (c * c) / L;
        if (d > bd) { bd = d; best = k; }
      }
      if (best >= 0) { keep[best % n] = 1; rec(a, best); rec(best, b); }
    };
    rec(0, far); rec(far, n);
    const o = [];
    for (let i = 0; i < n; i++) if (keep[i]) o.push(p[i * 2], p[i * 2 + 1]);
    return o;
  }

  /** A closed loop as a smooth path: midpoints of the sides are on the curve, the corners pull it
   *  (quadratic curves); a sharp corner (turn over ~70°) stays a corner. */
  function smoothPath(p, k) {
    const n = p.length / 2;
    const P = (i) => [p[((i + n) % n) * 2] * k, p[((i + n) % n) * 2 + 1] * k];
    const f = (v) => Math.round(v * 10) / 10;
    const sharp = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const a = P(i - 1), b = P(i), c = P(i + 1);
      const ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1];
      const cos = (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy) || 1);
      sharp[i] = cos < 0.34 ? 1 : 0;
    }
    const mid = (i) => { const a = P(i), b = P(i + 1); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
    let m = mid(n - 1);
    let d = `M${f(m[0])} ${f(m[1])}`;
    for (let i = 0; i < n; i++) {
      const c = P(i), e = mid(i);
      d += sharp[i] ? `L${f(c[0])} ${f(c[1])}L${f(e[0])} ${f(e[1])}` : `Q${f(c[0])} ${f(c[1])} ${f(e[0])} ${f(e[1])}`;
    }
    return d + 'Z';
  }

  const DETAIL = {
    low: { side: 420, tol: 1.6, speck: 0.0012 },
    mid: { side: 720, tol: 1.05, speck: 0.0004 },
    high: { side: 1100, tol: 0.7, speck: 0.00012 },
  };

  /** Draws a picture again as a one-colour vector. Resolves { text (SVG, black ink), w, h, rgb }. */
  async function trace(src, { detail = 'mid' } = {}) {
    const D = DETAIL[detail] || DETAIL.mid;
    const im = await loadImage(src);
    const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height;
    if (!iw || !ih) throw new Error('decode');
    const s = Math.min(D.side / Math.max(iw, ih), 3); // small logos are enlarged, so edges come out smooth
    const W = Math.max(8, Math.round(iw * s)), H = Math.max(8, Math.round(ih * s));
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(im, 0, 0, W, H);
    const { ink, rgb } = inkMask(ctx.getImageData(0, 0, W, H).data, W, H);
    let loops = outlines(ink, W, H);
    // specks and tiny holes go: a print can not hold them anyway
    const minA = Math.max(4, W * H * D.speck);
    loops = loops.filter((l) => Math.abs(area(l)) >= minA);
    if (!loops.length) throw new Error('empty');
    let pts = 0;
    loops = loops.map((l) => { const q = simplify(l, D.tol); pts += q.length / 2; return q; }).filter((l) => l.length >= 6);
    if (loops.length > 3000 || pts > 120000) throw new Error('complex');
    // crop to the ink
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const l of loops) for (let i = 0; i < l.length; i += 2) { x0 = Math.min(x0, l[i]); x1 = Math.max(x1, l[i]); y0 = Math.min(y0, l[i + 1]); y1 = Math.max(y1, l[i + 1]); }
    const pad = 1, k = 1;
    const vw = x1 - x0 + pad * 2, vh = y1 - y0 + pad * 2;
    const d = loops.map((l) => smoothPath(l, k)).join('');
    // a photo or a noisy scan is not a logo: thousands of blobs would make a huge, slow file
    if (d.length > 160000 || loops.length > 1500) throw new Error('complex');
    const text = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0 - pad} ${y0 - pad} ${vw} ${vh}" width="${vw}" height="${vh}"><path fill="#000000" fill-rule="evenodd" d="${d}"/></svg>`;
    return { text, w: vw, h: vh, rgb };
  }

  CL.logoVector = { isSvg, svgText, toDataURL, normalize, trim, recolor, trace };
})();
