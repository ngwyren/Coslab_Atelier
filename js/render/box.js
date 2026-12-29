/* ==========================================================
   COSLAB - paper boxes: size per container, print template (dieline), the artwork of a box made in
   the Studio, and the 3D box beside a tube. All lengths in mm. docs/packaging.md.

   A box is one of two things:
     - design.box, made in the Studio (js/studio/box-panel.js):
       { color, pantone, text: { content, font, weight, italic, color, pantone,
         dir: 'v' | 'h', size: 's' | 'm' | 'l', spot: 'top' | 'mid' | 'bottom', move, scale, angle, spacing }, more: [{ id, … }], logo: { src, ratio, size, spot, move, scale, angle },
         fade: { on, stops: [{ o, c, pantone }] }, note: { content, color, own }, art }
       more: the letterings added to the first, up to TEXTS in all, each as text is and with an id. An item goes by its name: 'text', 'text-' + id, 'logo' (item).
       fade: a gradient from the lid down (o: 0-1) instead of the one colour the whole box has; kept with on: false for coming back to it.
       An Archive box has the ground of its drawing until it has a fade (on or off): then only the drawing's figures are left.
       move, scale: by hand on the flat sheet, on any of the four sides and over their folds. move: { x, y, on }: where its middle is,
         from the middle of the front (mm), on that container's box; without on (older ones): from where size and place put it.
       angle: turned further than dir has it (degrees, clockwise). spacing: between the letters, in hundredths of their size.
       note: what the customer writes on the back (own: they typed it).
       a logo without a picture is the lipstick's own. art is one of two things, for one container (model):
         { src, name, model }: the customer's own flat artwork, instead of all the rest;
         { print, colors, at, name, model }: an Archive box's drawing under the lettering and the logo. print is SVG
         markup with {0}, {1} … where colors[0], colors[1] … go; at: where that box has its lettering, until
         another direction is picked (at.from: { content, cx, cy, w, h, long }, what those words filled there, for a font picked since). On another container's box it is laid out anew (refit);
         the customer's own artwork is one picture for one size, and is left off there.
       A design without a box has no design.box; of(design) gives the box ready to draw.
     - an Archive design's box (BOXES in js/data/templates.js): { art: 'assets/boxes/….svg', fonts }
   Both are laid out flat as dieline() draws the template.
   ========================================================== */
(function (CL) {
  const BOARD = 0.4, SIDE = 2.2, TOP = 2.2; // carton thickness; play round the tube and above it: 3 mm bigger outside
  const BLEED = 3, SAFE = 2;
  const GAP = 7, TURN = 0, BACK = 5; // beside the tube: air between them, turned (radians), a little behind

  /* The die, measured on a real lip tint carton (19.6 x 19.6 x 73.3 mm) and scaled to each box's width. Points
     are [along, out]: along the end of the sheet from the front's left edge, and out from the fold. The sheet runs
     glue flap, back, left, front, right; lid and base both hang on the front, dust flaps on the two sides. The
     right side is TRIM narrower: it closes over the glue flap. One pair in a segment: a line; three: a curve. */
  const DIE = 19.6, TRIM = 0.7, GLUE = 13.7, FLAP = 31.7, DUST = 9.5;
  const DUST_CUT = [
    [[-18.9, 3.8]], [[-14.8, DUST]], [[-3.1, DUST]], [[-2.7, 2.8]], [[-1.4, 0.4]],
    [[-1.2, 0.1], [-1, 0], [-0.7, 0]], [[-0.3, 0], [0, 0.3], [0, 0.8]],
  ];
  const LID_CUT = [[[0, 20.3]], [[0.3, 26.3]], [[0.5, 29.3], [2.9, FLAP], [5.8, FLAP]]];
  const BASE_CUT = [[[0, 20.3]], [[0.5, 20.3]], [[0.5, 26]], [[0.5, 29.2], [2.9, FLAP], [5.9, FLAP]]];
  // the two slits in the lid's tuck, and those that lock the base shut, on its fold
  const LID_SLIT = [[0.5, 24.1], [5.4, 24.1]], BASE_SLIT = [[0, 20.3], [5.5, 20.3], [5.5, 18.4]];

  /** The box for a container: outside width (= depth) and height, and where each panel is on the flat. */
  function layout(modelId) {
    const m = CL.models.getModel(modelId);
    const w = +(m.w + SIDE + 2 * BOARD).toFixed(1), h = +(m.h + TOP + 2 * BOARD).toFixed(1), k = w / DIE;
    const x = BLEED + GLUE * k, y = BLEED + FLAP * k;
    const at = (i) => ({ x: x + i * w, y, w, h });
    const L = {
      model: m, w, h, k,
      W: x + 4 * w - TRIM * k + BLEED, H: h + 2 * y,
      back: at(0), left: at(1), front: at(2), right: at(3),
    };
    L.lid = { x: L.front.x, y: y - w, w, h: w };
    L.base = { x: L.front.x, y: y + h, w, h: w };
    return L;
  }

  /** The pieces the sheet folds into, for the Studio's stage: the panels, the right one as cut, and the flaps. */
  function pieces(L) {
    const { w, h, k } = L, y = L.front.y, dust = DUST * k, tuck = FLAP * k - w, glue = GLUE * k;
    const right = { x: L.right.x, y, w: w - TRIM * k, h };
    return {
      front: L.front, left: L.left, back: L.back, right, lid: L.lid, base: L.base,
      'tuck-lid': { x: L.lid.x, y: L.lid.y - tuck, w, h: tuck }, 'tuck-base': { x: L.base.x, y: L.base.y + w, w, h: tuck },
      'dust-left-lid': { x: L.left.x, y: y - dust, w, h: dust }, 'dust-left-base': { x: L.left.x, y: y + h, w, h: dust },
      'dust-right-lid': { x: right.x, y: y - dust, w: right.w, h: dust }, 'dust-right-base': { x: right.x, y: y + h, w: right.w, h: dust },
      glue: { x: L.back.x - glue, y, w: glue, h },
    };
  }

  const n2 = (v) => +v.toFixed(2);
  /** A point of the die on the sheet: `end` -1 at the lid's end, 1 at the base's. */
  const spot = (L, end) => ([a, o]) => [n2(L.front.x + a * L.k), n2((end < 0 ? L.front.y - o * L.k : L.front.y + L.h + o * L.k))];
  const mirror = ([a, o]) => [DIE - a, o];
  /** The same segments walked the other way. */
  const back = (from, segs) => segs.map((s, i) => [...s.slice(0, -1).reverse(), i ? segs[i - 1][segs[i - 1].length - 1] : from]).reverse();
  const draw = (segs, to) => segs.map((s) => (s.length > 1 ? 'C' : 'L') + s.map((p) => to(p).join(' ')).join(' ')).join('');

  /** Where the sheet is cut out, as an SVG path. */
  function cutPath(L) {
    const from = [TRIM - DIE, 0], to = mirror(from), end = -2 * DIE, lid = spot(L, -1), base = spot(L, 1);
    const glue = [end - GLUE, -3.8];
    // an end is even: dust flap and half the lid, then their mirror
    const across = (half) => { const segs = [...DUST_CUT, ...half]; return [...segs, [mirror(half[half.length - 1][2])], ...back(from, segs).map((s) => s.map(mirror))]; };
    return `M${lid(glue).join(' ')}` + draw([[[end, 0]], [from], ...across(LID_CUT)], lid)
      + draw([[to], ...back(from, across(BASE_CUT)), [[end, 0]], [glue]], base) + 'Z';
  }

  /** The slits cut inside it. */
  const slitPath = (L) => [[LID_SLIT, -1], [BASE_SLIT, 1]].map(([pts, end]) => [pts, pts.map(mirror)]
    .map((p) => 'M' + p.map((q) => spot(L, end)(q).join(' ')).join('L')).join('')).join('');

  /** Where it is folded. */
  function foldPath(L) {
    const line = (end, o, ...along) => 'M' + along.map((a) => spot(L, end)([a, o]).join(' ')).join('L');
    const x = L.back.x, y = L.front.y;
    return [0, 1, 2, 3].map((i) => `M${n2(x + i * L.w)} ${n2(y)}V${n2(y + L.h)}`).join('')
      + [-1, 1].map((end) => line(end, 0, -18.9, -0.7) + line(end, 0, 20.3, 38.5) + line(end, 0.5, 0, DIE)).join('')
      + line(-1, 20.3, 0, DIE) + line(1, 19.4, 5.7, 13.9);
  }

  /** The lines of the print template: cut lines solid, creases dashed; `empty` adds the safe zones and names. */
  function lines(L, empty) {
    const P = pieces(L), panels = ['back', 'left', 'front', 'right', 'lid', 'base'];
    const safe = panels.map((k) => `<rect x="${n2(P[k].x + SAFE)}" y="${n2(P[k].y + SAFE)}" width="${n2(P[k].w - 2 * SAFE)}" height="${n2(P[k].h - 2 * SAFE)}"/>`).join('');
    const names = [...panels, 'glue'].map((k) => `<text x="${n2(P[k].x + P[k].w / 2)}" y="${n2(P[k].y + P[k].h / 2)}">${k.toUpperCase()}</text>`).join('');
    return `<g id="dieline" fill="none" stroke-width="0.25">
<path id="cut" stroke="#e4002b" d="${cutPath(L)}${slitPath(L)}"/>
<path id="crease" stroke="#0085ca" stroke-dasharray="2 1" d="${foldPath(L)}"/>${empty ? `
<g id="safe" stroke="#00843d" stroke-dasharray="0.5 0.8">${safe}</g>
<g id="names" fill="#8a8a8a" stroke="none" font-family="sans-serif" font-size="3" text-anchor="middle">${names}</g>` : ''}
</g>`;
  }

  const sheet = (L, inside, unit = 'mm', k = 1) => `<svg xmlns="http://www.w3.org/2000/svg" width="${+(L.W * k).toFixed(2)}${unit}" height="${+(L.H * k).toFixed(2)}${unit}" viewBox="0 0 ${+L.W.toFixed(2)} ${+L.H.toFixed(2)}">
<title>${L.model.name} box, outside ${L.w} x ${L.w} x ${L.h} mm, bleed ${BLEED} mm</title>
${inside}
</svg>
`;
  /** The empty print template, to design on. */
  const dieline = (modelId) => { const L = layout(modelId); return sheet(L, '<g id="artwork"></g>\n' + lines(L, true)); };

  /* ---------- the artwork of a box made in the Studio ---------- */
  const NOTE_FONT = { font: 'Plus Jakarta Sans', weight: 600 };
  const HEX = /^#[0-9a-f]{3,8}$/i;
  const hex = (c, or) => (HEX.test(c || '') ? c : or);
  const lum = (c) => { const { r, g, b } = CL.color.hexToRgb(c); return 0.299 * r + 0.587 * g + 0.114 * b; };
  /** `ink` when it reads on `paper`, else white or black. */
  const readable = (ink, paper) => {
    const P = CL.pantone, a = P.of(ink, { ink: true });
    if (a && a.code !== 'Clear' && Math.abs(lum(a.screen) - lum(paper)) > 60) return a;
    return P.byCode.get(lum(paper) > 150 ? 'Black 6 C' : 'Opaque White');
  };

  /** The first lettering or logo on show on a lipstick, the body's before the cap's. */
  const printed = (d, type) => {
    const seen = (d.layers || []).filter((l) => l.visible !== false && l.type === type);
    return seen.find((l) => l.part === 'base') || seen[0];
  };

  const TEXTS = 4; // letterings on one box
  /** Its letterings with the names they go by: [['text', first], ['text-…', one added], …]. */
  const texts = (box) => [box.text, ...(Array.isArray(box.more) ? box.more : [])].filter(Boolean).slice(0, TEXTS)
    .map((tx, i) => { const id = String(tx.id || (i ? i : '')).replace(/\W/g, ''); return [id ? `text-${id}` : 'text', tx]; });
  const isText = (what) => /^text\b/.test(what || '');
  /** One of the things on it by its name: a lettering, the logo or the words on the back. */
  const item = (box, what) => (isText(what) ? (texts(box).find(([n]) => n === what) || [])[1] : box[what]) || null;
  /** Where that one is on a drawn sheet, as a selector. */
  const itemOn = (what) => (isText(what) ? `[data-box-text="${what.slice(5)}"]` : `[data-box-${what}]`);

  /** What a new box starts as: the lipstick's own colours, lettering and logo. */
  function fromDesign(d) {
    const P = CL.pantone, parts = d.parts || {};
    // a part's plastic colour; a clear one has none
    const plastic = (part) => {
      const f = (part && part.fill) || {}, all = f.stops ? f.stops.map((s) => P.of({ color: s.c, pantone: s.pantone })) : [P.plain(P.of(f))];
      return all.find((p) => p && p.code !== 'Clear') || null;
    };
    const lip = parts.base && parts.base.product ? P.of({ color: parts.base.product.color, pantone: parts.base.product.pantone }) : null;
    const body = plastic(parts.base) || lip || plastic(parts.cap) || P.byCode.get('Opaque White');
    const tx = printed(d, 'text'), im = printed(d, 'image');
    const ink = readable(tx ? { color: tx.text.color, pantone: tx.text.pantone } : '#111111', body.screen);
    const upright = !tx || Math.abs(Math.sin(((tx.rotation || 0) * Math.PI) / 180)) > 0.7;
    return {
      color: body.screen, pantone: body.code,
      text: {
        content: tx ? tx.text.content : '', font: tx ? tx.text.font : NOTE_FONT.font, weight: tx ? tx.text.weight || 400 : 600, italic: !!(tx && tx.text.italic),
        color: ink.screen, pantone: ink.code, dir: upright ? 'v' : 'h', size: 'm', spot: 'mid',
      },
      logo: im ? { size: 'm', spot: tx ? 'top' : 'mid' } : null,
      note: { content: '' },
      art: null,
    };
  }

  /** A design's box ready to draw. */
  function of(design) {
    const box = Object.assign({}, design.box), id = CL.models.getModel(design.model).id;
    // artwork made for another container's box: an Archive drawing is laid out for this one, a picture does not fit
    if (box.art && box.art.model !== id) box.art = box.art.print ? refit(box.art, id) : null;
    if (box.logo && !box.logo.src) {
      const im = printed(design, 'image');
      box.logo = im ? Object.assign({}, box.logo, { src: im.image.src, ratio: im.image.ratio || im.image.h / im.image.w || 1 }) : null;
    }
    return box;
  }

  let pen = null;
  const ruler = (font) => { pen = pen || document.createElement('canvas').getContext('2d'); pen.font = font; if ('letterSpacing' in pen) pen.letterSpacing = '0px'; return pen; };
  /** Lines measured with `track` px between their letters (and after the last one, as SVG has it): { l, r, wide, up, down }, the ink from
   *  where each starts. The browser measures it where it can: letters set apart have no ligatures. */
  function measure(g, rows, track) {
    const own = track && 'letterSpacing' in g;
    if (own) g.letterSpacing = `${track}px`;
    return rows.map((r) => {
      const m = g.measureText(r), n = own ? 0 : [...r].length * track;
      return { l: m.actualBoundingBoxLeft, r: m.actualBoundingBoxRight + (n && n - track), wide: m.width + n, up: m.actualBoundingBoxAscent, down: m.actualBoundingBoxDescent };
    });
  }
  /** Lettering as SVG, sized by its ink to fit `long` x `thick` (mm) and centred on 0,0: { svg, long, thick, em: its font size }. */
  function lettering(tx, long, thick) {
    const rows = String((tx && tx.content) || '').split('\n').map((r) => r.trim()).filter(Boolean);
    if (!rows.length) return null;
    const EM = 100, LEAD = 108;
    const g = ruler(`${tx.italic ? 'italic ' : ''}${tx.weight || 400} ${EM}px '${tx.font}', 'Noto Sans KR', 'Noto Sans JP', 'Noto Sans SC', sans-serif`);
    const track = +tx.spacing || 0, m = measure(g, rows, track), last = m[m.length - 1];
    const W = Math.max(1, ...m.map((x) => x.l + x.r));
    const up = m[0].up, H = Math.max(1, up + (rows.length - 1) * LEAD + last.down);
    const k = Math.min(long / W, thick / H);
    const svg = `<g font-family="'${CL.esc(tx.font)}', 'Noto Sans KR', 'Noto Sans JP', 'Noto Sans SC', sans-serif" font-weight="${+tx.weight || 400}"${tx.italic ? ' font-style="italic"' : ''} font-size="${n2(EM * k)}"${track ? ` letter-spacing="${n2(track * k)}"` : ''} fill="${hex(tx.color, '#111111')}">`
      + rows.map((r, i) => `<text x="${n2(-((m[i].r - m[i].l) / 2) * k)}" y="${n2((up - H / 2 + i * LEAD) * k)}">${CL.esc(r)}</text>`).join('') + '</g>';
    return { svg, long: W * k, thick: H * k, em: EM * k };
  }

  /* ---- an Archive box's drawing: shapes and gradients only, in a string that is never put on a page as it is ---- */
  const SHAPES = new Set(['g', 'defs', 'rect', 'circle', 'ellipse', 'path', 'line', 'polyline', 'polygon', 'linearGradient', 'radialGradient', 'stop']);
  const LOOKS = new Set(['id', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'fx', 'fy', 'width', 'height', 'd', 'points', 'transform',
    'fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'opacity',
    'offset', 'stop-color', 'stop-opacity', 'gradientUnits', 'gradientTransform', 'spreadMethod']);
  const PAINT = /^url\(#[\w-]+\)$/, VALUE = /^[\w\s.,#%(){}+-]*$/;
  const looks = (el, value, not) => [...el.attributes].filter((a) => a.name !== not && LOOKS.has(a.name) && (PAINT.test(a.value) || (VALUE.test(a.value) && !/url/i.test(a.value))))
    .map((a) => ` ${a.name}="${value(a.name, a.value)}"`).join('');
  /** The shapes of an SVG element written anew from the two lists above; everything else is left out. */
  function shapesOf(el, value) {
    let out = '';
    for (const x of el.children) {
      if (!SHAPES.has(x.nodeName)) continue;
      const inside = shapesOf(x, value);
      if (!inside && x.nodeName === 'g') continue; // only words were in it
      const attrs = looks(x, value);
      out += inside ? `<${x.nodeName}${attrs}>${inside}</${x.nodeName}>` : `<${x.nodeName}${attrs}/>`;
    }
    return out;
  }
  const parseSVG = (text) => {
    const svg = new DOMParser().parseFromString(text, 'image/svg+xml').documentElement;
    if (svg.nodeName !== 'svg') throw new Error('not an SVG');
    return svg;
  };
  /** An id made of what it stands for: two sheets on one page (one melting into the next) never take each other's gradients. */
  const idOf = (key) => {
    let n = 7;
    for (let i = 0; i < key.length; i++) n = (n * 31 + key.charCodeAt(i)) >>> 0;
    return 'b' + n.toString(36);
  };
  /** The shapes of a drawing that are its ground: the plain rectangles it starts with. */
  const groundShapes = (svg) => {
    const all = [...svg.children].filter((x) => x.nodeName !== 'defs'), n = all.findIndex((x) => x.nodeName !== 'rect' || x.hasAttribute('transform'));
    return n < 0 ? all : all.slice(0, n);
  };
  const drawings = new Map(); // the last few, ready to put into a sheet
  /** bare: its figures only, without its ground. */
  function drawing(art, bare) {
    const colors = (Array.isArray(art.colors) ? art.colors : []).map((c) => hex(c, '#ffffff')), key = (bare ? 'bare' : '') + colors.join() + art.print;
    if (!drawings.has(key)) {
      const id = idOf(key), own = (v) => v.replace(/^url\(#/, `url(#${id}-`);
      let out = '';
      try {
        const svg = parseSVG(`<svg xmlns="http://www.w3.org/2000/svg">${art.print}</svg>`);
        if (bare) groundShapes(svg).forEach((x) => x.remove());
        out = shapesOf(svg, (name, v) => (name === 'id' ? `${id}-${v}` : own(v).replace(/\{(\d+)\}/g, (_, i) => colors[i] || '#ffffff')));
      } catch (e) { console.warn(e); }
      if (drawings.size > 40) drawings.clear();
      drawings.set(key, out);
    }
    return drawings.get(key);
  }
  const grounds = new Map();
  /** What an Archive box's drawing has for a ground: { stops: [{ o, c, a }] of its gradient (c: a number in art.colors, a: how
   *  opaque) or null, type and attrs of that gradient, sides (a number), one: it is one colour or that gradient all over, rest: the numbers of the figures' colours }. */
  function groundOf(print) {
    if (!grounds.has(print)) {
      const G = { stops: null, type: '', attrs: '', sides: 0, one: true, rest: [] };
      try {
        const svg = parseSVG(`<svg xmlns="http://www.w3.org/2000/svg">${print}</svg>`), nums = (s) => [...s.matchAll(/\{(\d+)\}/g)].map((m) => +m[1]);
        const fills = groundShapes(svg).map((x) => { x.remove(); return x.getAttribute('fill') || ''; }), flat = fills.flatMap(nums);
        const grad = fills.map((v) => /^url\(#([\w-]+)\)$/.exec(v)).filter(Boolean).map((m) => [...svg.querySelectorAll('linearGradient, radialGradient')].find((g) => g.id === m[1])).filter(Boolean).pop();
        G.sides = flat[0] || 0;
        G.one = flat.length < 2;
        if (grad) {
          G.stops = [...grad.children].map((s) => ({ o: +s.getAttribute('offset') || 0, c: nums(s.getAttribute('stop-color') || '')[0] || 0, a: s.hasAttribute('stop-opacity') ? +s.getAttribute('stop-opacity') : 1 }));
          G.type = grad.nodeName;
          G.attrs = looks(grad, (name, v) => v, 'id');
          grad.remove();
        }
        G.rest = [...new Set(nums(new XMLSerializer().serializeToString(svg)))].sort((a, b) => a - b);
      } catch (e) { console.warn(e); }
      if (grounds.size > 40) grounds.clear();
      grounds.set(print, G);
    }
    return grounds.get(print);
  }
  /** What the box is coloured with: { on: a gradient, stops: [{ o, c, pantone }] or null, sides: { color, pantone }, the
   *  one colour of all of it, lid too, rest: the numbers in art.colors of the figures of its drawing }. */
  function colours(box) {
    const art = box.art && box.art.print ? box.art : null, G = art ? groundOf(art.print) : null, rest = G ? G.rest : [], fade = box.fade;
    const sides = { color: hex(box.color, '#ffffff'), pantone: box.pantone };
    if (fade || !art) return { on: !!(fade && fade.on && fade.stops), stops: (fade && fade.stops) || null, sides, rest };
    const at = (i) => hex(art.colors[i], '#ffffff');
    if (!G.stops) return { on: false, stops: null, sides: { color: at(G.sides) }, rest };
    // a gradient that lets the paper through is shown as it looks on it
    return { on: true, stops: G.stops.map((s) => ({ o: s.o, c: s.a < 1 ? CL.color.mix(at(G.sides), at(s.c), s.a) : at(s.c) })), sides, rest };
  }
  /** The colour of the ground this far down the sheet (mm). */
  function groundAt(box, L, y) {
    const C = colours(box), o = CL.clamp((y - L.front.y) / L.h, 0, 1);
    if (!C.on) return C.sides.color;
    const all = [...C.stops].sort((a, b) => a.o - b.o), next = all.find((s) => s.o >= o) || all[all.length - 1], from = [...all].reverse().find((s) => s.o <= o) || next;
    return CL.color.mix(hex(from.c, '#ffffff'), hex(next.c, '#ffffff'), next.o > from.o ? (o - from.o) / (next.o - from.o) : 0);
  }
  /** The ground a box has of its own: one colour all over, or the gradient. */
  function paperSVG(box, L) {
    const C = colours(box), G = box.art && box.art.print ? groundOf(box.art.print) : null;
    // over the flaps and past the cut line
    const all = (fill) => `<rect x="0" y="0" width="${n2(L.W)}" height="${n2(L.H)}" fill="${fill}"/>`;
    if (!C.on) return all(C.sides.color);
    const type = (G && G.type) || 'linearGradient', attrs = (G && G.attrs) || ` gradientUnits="userSpaceOnUse" x1="0" y1="${n2(L.front.y)}" x2="0" y2="${n2(L.front.y + L.h)}"`;
    const stops = C.stops.map((s) => `<stop offset="${CL.round(CL.clamp(+s.o || 0, 0, 1), 3)}" stop-color="${hex(s.c, '#ffffff')}"/>`).join(''), id = idOf(attrs + stops);
    return `<defs><${type} id="${id}"${attrs}>${stops}</${type}></defs>` + all(`url(#${id})`);
  }

  /* ---- an Archive box's drawing on the box of another container ----
     The sheet grows with the box in three bands: the sides by its width and its height, the lid and the base (and
     their flaps) by its width alone; the bleed stays. Grounds and gradients follow that exactly. A figure keeps its
     shape: it goes where its middle goes, as large as the side allows; one that runs along most of a side (a line
     from top to bottom) is stretched with it. */
  function bands(A, B) {
    const sx = B.w / A.w, sy = B.h / A.h, top = A.front.y, foot = top + A.h;
    return {
      sx, sy, body: (y) => y >= top && y <= foot,
      x: (x) => (x <= BLEED ? x : x >= A.W - BLEED ? B.W - (A.W - x) : BLEED + (x - BLEED) * sx),
      y: (y) => (y <= BLEED ? y : y >= A.H - BLEED ? B.H - (A.H - y) : y < top ? B.front.y - (top - y) * sx : y <= foot ? B.front.y + (y - top) * sy : B.front.y + B.h + (y - foot) * sx),
    };
  }
  const NS = 'http://www.w3.org/2000/svg', n4 = (v) => +v.toFixed(4);
  let bench = null; // an unseen SVG on the page: shapes are measured in it
  function refitPrint(print, A, B) {
    let svg;
    try { svg = parseSVG(`<svg xmlns="${NS}">${print}</svg>`); } catch (e) { console.warn(e); return print; }
    if (!bench) {
      bench = document.createElementNS(NS, 'svg');
      bench.setAttribute('aria-hidden', 'true');
      bench.setAttribute('style', 'position:absolute;left:0;top:0;width:0;height:0;overflow:hidden;visibility:hidden;pointer-events:none');
    }
    if (!bench.isConnected) document.body.append(bench);
    const M = bands(A, B), used = new Set();
    const open = (x) => `<${x.nodeName}${[...x.attributes].map((a) => ` ${a.name}="${a.value}"`).join('')}`;
    const whole = (x) => (x.children.length ? `${open(x)}>${[...x.children].map(whole).join('')}</${x.nodeName}>` : `${open(x)}/>`);
    /** One shape, in the groups it lies in (outermost first), where it belongs on the new sheet. */
    function fit(el, groups) {
      let node = document.importNode(el, true);
      for (let i = groups.length - 1; i >= 0; i--) { const g = document.importNode(groups[i], false); g.append(node); node = g; }
      const probe = document.createElementNS(NS, 'g');
      probe.append(node);
      bench.append(probe);
      let b = null;
      try { b = probe.getBBox(); } catch (e) { /* not drawn: left as it is */ }
      probe.remove();
      const long = b && (b.width > A.w * 1.5 || b.height > A.h * 0.6);
      // a group of figures spread over a side: each of them for itself
      if (long && el.nodeName === 'g' && el.children.length > 1) return [...el.children].map((c) => fit(c, [...groups, el])).join('');
      const inside = groups.map((g) => `${open(g)}>`).join('') + whole(el) + groups.map(() => '</g>').join('');
      if (!b || !(b.width + b.height)) return inside;
      inside.replace(/url\(#([\w-]+)\)/g, (_, id) => used.add(id)); // its gradients come along as they are
      const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
      let kx, ky, tx, ty;
      if (long) {
        kx = b.width > 1e-6 ? (M.x(b.x + b.width) - M.x(b.x)) / b.width : M.sx;
        ky = b.height > 1e-6 ? (M.y(b.y + b.height) - M.y(b.y)) / b.height : M.sy;
        tx = M.x(b.x) - b.x * kx; ty = M.y(b.y) - b.y * ky;
      } else {
        kx = ky = Math.min(M.sx, M.body(cy) ? M.sy : M.sx);
        tx = M.x(cx) - cx * kx; ty = M.y(cy) - cy * ky;
      }
      return `<g transform="matrix(${n4(kx)} 0 0 ${n4(ky)} ${n2(tx)} ${n2(ty)})">${inside}</g>`;
    }
    let shapes = '', defs = '';
    for (const el of svg.children) {
      if (el.nodeName === 'defs') continue;
      if (el.nodeName === 'rect' && !el.hasAttribute('transform')) {
        // a ground: its corners go where the sheet's go
        const num = (k) => +el.getAttribute(k) || 0, x = M.x(num('x')), y = M.y(num('y'));
        const w = M.x(num('x') + num('width')) - x, h = M.y(num('y') + num('height')) - y;
        [['x', x], ['y', y], ['width', w], ['height', h]].forEach(([k, v]) => el.setAttribute(k, String(n2(v))));
        shapes += whole(el);
      } else shapes += fit(el, []);
    }
    // a gradient laid over the sheet stretches with the sides
    const stretch = `matrix(${n4(M.sx)} 0 0 ${n4(M.sy)} ${n2(BLEED - BLEED * M.sx)} ${n2(B.front.y - A.front.y * M.sy)})`;
    for (const el of svg.children) {
      if (el.nodeName !== 'defs') continue;
      for (const g of el.children) {
        if (/Gradient$/.test(g.nodeName) && g.getAttribute('gradientUnits') === 'userSpaceOnUse' && !used.has(g.getAttribute('id'))) g.setAttribute('gradientTransform', `${stretch} ${g.getAttribute('gradientTransform') || ''}`.trim());
      }
      defs += whole(el);
    }
    return defs + shapes;
  }
  const refits = new Map(); // the last ones, by drawing and the two containers
  /** An Archive box's drawing (art, with print) as it is on the box of another container. */
  function refit(art, modelId) {
    const from = CL.models.getModel(art.model).id, to = CL.models.getModel(modelId).id;
    if (from === to) return art;
    const A = layout(from), B = layout(to), key = `${from}>${to}|${art.print}`;
    if (!refits.has(key)) {
      if (refits.size > 60) refits.clear();
      refits.set(key, refitPrint(art.print, A, B));
    }
    const M = bands(A, B), s = Math.min(M.sx, M.sy), at = art.at, was = at && at.from;
    return Object.assign({}, art, {
      model: to, print: refits.get(key),
      at: at ? Object.assign({}, at, { x: n2(M.x(+at.x || 0)), y: n2(M.y(+at.y || 0)), size: n2((+at.size || 5) * s) }, at.lead ? { lead: n2(at.lead * s) } : null, at.track ? { track: n2(at.track * s) } : null,
        // what the words filled goes with the place they are set from
        was ? { from: { content: was.content, cx: n2(M.x(+at.x || 0) + (was.cx - at.x) * s), cy: n2(M.y(+at.y || 0) + (was.cy - at.y) * s), w: n2(was.w * s), h: n2(was.h * s), long: n2((was.long || Math.max(was.w, was.h)) * s) } } : null) : at,
    });
  }

  const EDGE = SAFE + 2; // lettering and logo keep this far from the folds
  const NEAR = 1; // … and this far once they are moved or scaled by hand
  const LEAST = 0.3; // the smallest they are scaled to
  const OVER = 1.6; // lettering may be scaled this much larger than the four sides hold: it is cut at their edges, as on the lipstick
  const SIZES = { s: 0.75, m: 1, l: 1.35 }; // an Archive box's lettering at each size, from the size that box has it in
  const ITEMS = '<g data-box-items="">'; // on the sheet the lettering and the logo come last, in here
  let found = {}; // the lettering and the logo last laid out (marks reads it)
  /** The four sides in a row, as cut: where what is moved by hand may stand. */
  const band = (L) => ({ x: L.back.x, y: L.front.y, w: 4 * L.w - TRIM * L.k, h: L.h });
  /** The room w x h takes once it is turned (degrees). */
  const spread = (w, h, deg) => { const r = (deg * Math.PI) / 180, c = Math.abs(Math.cos(r)), s = Math.abs(Math.sin(r)); return [w * c + h * s, w * s + h * c]; };
  const mostIn = (room, w, h, over) => Math.max(1, Math.min(room.w / w, room.h / h)) * over;
  /** One of the marks turned to another angle about its middle: { scale, w, h }, smaller where the sides have not the room. */
  function turnedTo(g, deg) {
    const [w, h] = spread(g.own.w / g.scale, g.own.h / g.scale, deg), scale = CL.clamp(g.scale, LEAST, mostIn(g.room, w, h, g.over));
    return { scale, w: w * scale, h: h * scale };
  }
  /** An item as it stands once moved and scaled by hand (it.move, it.scale). area: where its size and place put it, on the sheet; it
   *  grows about its middle and stays whole on the four sides (over: larger than they are, it covers them), where it stands
   *  without a move is always allowed.
   *  { x, y: its move from there, lox, hix, loy, hiy: how far that may go, scale, least, most, area, own: { w, h } before it is turned by
   *  angle, room, over, hand: it was moved, scaled or turned } (mm) */
  function byHand(area, it, L, over = 1) {
    const angle = +it.angle || 0, own = area;
    if (angle) { // the room it takes, turned
      const [aw, ah] = spread(own.w, own.h, angle);
      area = { x: own.x + (own.w - aw) / 2, y: own.y + (own.h - ah) / 2, w: aw, h: ah };
    }
    const B = band(L), room = { x: B.x + NEAR, y: B.y + NEAR, w: B.w - 2 * NEAR, h: B.h - 2 * NEAR }, F = L.front;
    const most = mostIn(room, area.w, area.h, over), scale = CL.clamp(+it.scale || 1, LEAST, most), mv = it.move || {};
    const w = area.w * scale, h = area.h * scale, x0 = area.x + (area.w - w) / 2, y0 = area.y + (area.h - h) / 2;
    const way = (lo, hi) => (scale === 1 ? [Math.min(0, lo), Math.max(0, hi)] : [Math.min(lo, hi), Math.max(lo, hi)]);
    const [lox, hix] = way(room.x - x0, room.x + room.w - x0 - w), [loy, hiy] = way(room.y - y0, room.y + room.h - y0 - h);
    let mx = +mv.x || 0, my = +mv.y || 0;
    if (mv.on) { // on another container's box it goes with the sides
      const from = layout(mv.on);
      mx = F.x + F.w / 2 + (mx * L.w) / from.w - area.x - area.w / 2;
      my = F.y + F.h / 2 + (my * L.h) / from.h - area.y - area.h / 2;
    }
    const x = n2(CL.clamp(mx, lox, hix)), y = n2(CL.clamp(my, loy, hiy));
    return { x, y, lox, hix, loy, hiy, scale, least: LEAST, most, area: { x: x0 + x, y: y0 + y, w, h }, own: { w: own.w * scale, h: own.h * scale }, angle, room, over, hand: !!(x || y || angle) || scale !== 1 };
  }
  /** Part of the sheet in its own frame: nothing in it shows outside. */
  const framed = (x, y, w, h, s) => `<svg x="${n2(x)}" y="${n2(y)}" width="${n2(w)}" height="${n2(h)}" viewBox="${n2(x)} ${n2(y)} ${n2(w)} ${n2(h)}">${s}</svg>`;
  /** Lettering on the sides it belongs to: the front, with the left side when it goes round their edge (round); all four by hand. */
  const onSides = (L, g, round, s) => {
    const B = g.hand ? band(L) : { x: round ? L.left.x : L.front.x, y: L.front.y, w: (round ? 2 : 1) * L.w, h: L.h };
    return framed(B.x, B.y, B.w, B.h, s);
  };
  /** The logo, or null: as byHand has it, home: its place on the front before it was moved or scaled. */
  function logoAt(box, L) {
    const lg = box.logo && box.logo.src ? box.logo : null;
    if (!lg) return null;
    const { w, h } = L, F = L.front, ratio = +lg.ratio || 1, lw = Math.min(w * ({ s: 0.36, l: 0.78 }[lg.size] || 0.56), (h * 0.42) / ratio), lh = lw * ratio;
    const home = { x: F.x + (w - lw) / 2, y: F.y + (lg.spot === 'top' ? EDGE : lg.spot === 'bottom' ? h - EDGE - lh : (h - lh) / 2), w: lw, h: lh };
    return Object.assign(byHand(home, lg, L), { home });
  }
  /** The ink of lines set from at.x, at.y as an Archive box has them. area: on the sheet; ends, over, under: along a line from its
   *  start, above the first line and below it; long: the longest line. All at the size at has. */
  function inkAt(at, tx, rows) {
    const { x, y, size, lead, track, up, anchor } = at, e = size / 100;
    const g = ruler(`${tx.italic ? 'italic ' : ''}${tx.weight || 400} 100px '${tx.font}', 'Noto Sans KR', 'Noto Sans JP', 'Noto Sans SC', sans-serif`);
    const m = measure(g, rows, track / e), long = Math.max(...m.map((x) => x.wide * e));
    const ends = m.map((x) => { const go = x.wide * e * { start: 0, middle: -0.5, end: -1 }[anchor]; return [go - x.l * e, go + x.r * e]; });
    const a = Math.min(...ends.map((p) => p[0])), b = Math.max(...ends.map((p) => p[1]), a + 0.1);
    const over = m[0].up * e, under = Math.max(0.1 - over, (rows.length - 1) * lead + m[m.length - 1].down * e);
    return { long, area: up ? { x: x - over, y: y - b, w: over + under, h: b - a } : { x: x + a, y: y - over, w: b - a, h: over + under } };
  }
  const rowsOf = (content) => String(content || '').split('\n').map((r) => r.trim()).filter(Boolean);
  /** How much smaller lines set from p are drawn to stay on the front (1: as they are). long: the longest, rows: how many. */
  function shrink({ x, y, up, anchor, lead }, long, rows, L) {
    const F = L.front;
    // the room there is along the word and across its lines; upright, a word runs up and its lines go to the right
    const lo = (up ? F.y : F.x) + 1, hi = (up ? F.y + L.h : F.x + L.w) - 1, from = up ? y : x;
    const before = from - lo, after = hi - from, ahead = up ? before : after, behind = up ? after : before;
    const room = anchor === 'middle' ? 2 * Math.min(before, after) : anchor === 'start' ? ahead : behind;
    const across = (up ? F.x + L.w : F.y + L.h) - 1 - (up ? x : y);
    return Math.max(0.1, Math.min(1, room / long, rows > 1 ? across / ((rows - 1) * lead) : 1));
  }
  /** What is between the letters there: that box's own, and what the customer set. */
  const trackIn = (at, tx) => (+at.track || 0) + ((+at.size || 5) * (+tx.spacing || 0)) / 100;
  /** The place an Archive box gives its lettering, in full; with a font picked since, its words fill what they filled before. */
  function placeOf(at, tx, L) {
    const size = +at.size || 5, p = { x: +at.x || 0, y: +at.y || 0, size, lead: +at.lead || size, track: trackIn(at, tx), up: at.turn === -90, anchor: ['start', 'end'].includes(at.anchor) ? at.anchor : 'middle' };
    const sized = (q, k) => Object.assign(q, { size: q.size * k, lead: q.lead * k, track: q.track * k });
    const rows = rowsOf(tx.content), was = at.from && rowsOf(at.from.content);
    if (!was || !was.length) return rows.length ? sized(p, shrink(p, inkAt(p, tx, rows).long, rows.length, L)) : p;
    const f = at.from, s = shrink(p, f.long || Math.max(f.w, f.h), was.length, L), a = inkAt(p, tx, was).area;
    const k = Math.min((f.w * s) / a.w, (f.h * s) / a.h), cx = p.x + (f.cx - p.x) * s, cy = p.y + (f.cy - p.y) * s;
    if (!(k > 0) || !Number.isFinite(k)) return p;
    Object.assign(p, { x: cx + (p.x - a.x - a.w / 2) * k, y: cy + (p.y - a.y - a.h / 2) * k });
    sized(p, k);
    // other words than those: from the same place, smaller when they are longer
    return rows.length && rows.join('\n') !== was.join('\n') ? sized(p, shrink(p, inkAt(p, tx, rows).long, rows.length, L)) : p;
  }
  /** The lettering of a design's box takes another font: the middle and the measure of the words stay, whatever its letters are like. */
  function reface(box, font, what = 'text') {
    const tx = item(box, what), at = tx === box.text && box.art && box.art.at, rows = rowsOf(tx.content);
    if (at && !at.from && rows.length) {
      // at the size the box has them in, on its own container: placeOf makes them fit another
      const p = { x: +at.x || 0, y: +at.y || 0, size: +at.size || 5, lead: +at.lead || +at.size || 5, track: trackIn(at, tx), up: at.turn === -90, anchor: ['start', 'end'].includes(at.anchor) ? at.anchor : 'middle' };
      const { area: a, long } = inkAt(p, tx, rows);
      at.from = { content: rows.join('\n'), cx: n2(a.x + a.w / 2), cy: n2(a.y + a.h / 2), w: n2(a.w), h: n2(a.h), long: n2(long) };
    }
    tx.font = font;
    tx.weight = CL.fonts.snapWeight(font, tx.weight || 400);
  }
  /** Lettering where an Archive box has it (art.at), on the whole sheet; a longer word is drawn smaller, to stay on
   *  the front. Null when it has no such place, or the logo's place is there. */
  function placed(box, L, name) {
    const tx = box.text || {}, rows = box.art && box.art.print && box.art.at ? rowsOf(tx.content) : [];
    if (!rows.length) return null;
    const p = placeOf(box.art.at, tx, L), { x, y, up, anchor, size, lead, track } = p, { area } = inkAt(p, tx, rows);
    const lg = logoAt(box, L), hm = lg && lg.home;
    if (hm && area.x < hm.x + hm.w && area.x + area.w > hm.x && area.y < hm.y + hm.h && area.y + area.h > hm.y) return null;
    const g = byHand(area, tx, L, OVER), s = g.scale;
    const round = up && area.x < L.front.x; // drawn round the edge
    // snug: the largest that stays on the front, or on it and the left side for one that is on both
    found[name] = Object.assign(g, { placed: true, turn: up ? -90 : 0, em: size * s, snug: Math.max(1, Math.min(((round ? 2 : 1) * (L.w - NEAR) - (round ? 0 : NEAR)) / area.w, (L.h - 2 * NEAR) / area.h)) });
    const cx = area.x + area.w / 2, cy = area.y + area.h / 2, x1 = cx + (x - cx) * s, y1 = cy + (y - cy) * s;
    const words = rows.map((r, i) => {
      const go = i * lead * s;
      return `<text ${up ? `transform="translate(${n2(x1 + go)} ${n2(y1)}) rotate(-90)"` : `x="${n2(x1)}" y="${n2(y1 + go)}"`}>${CL.esc(r)}</text>`;
    }).join('');
    // where the box has it: on the front and round its left edge, never on the right side, the lid or the base
    return onSides(L, g, true, `<g data-box-text="${name.slice(5)}"${g.x || g.y || g.angle ? ` transform="translate(${g.x} ${g.y})${g.angle ? ` rotate(${g.angle} ${n2(cx)} ${n2(cy)})` : ''}"` : ''} text-anchor="${anchor}" font-family="'${CL.esc(tx.font)}', 'Noto Sans KR', 'Noto Sans JP', 'Noto Sans SC', sans-serif" font-weight="${+tx.weight || 400}"${tx.italic ? ' font-style="italic"' : ''} font-size="${n2(size * s)}"${track ? ` letter-spacing="${n2(track * s)}"` : ''} fill="${hex(tx.color, '#111111')}">${words}</g>`);
  }

  /** What is printed on the sides besides the ground and the words on the back: the logo, and the letterings over it. */
  function onBoard(box, L, href) {
    const lg = logoAt(box, L);
    let out = '';
    if (lg) {
      const { own } = lg, cx = lg.area.x + lg.area.w / 2, cy = lg.area.y + lg.area.h / 2, a = { x: cx - own.w / 2, y: cy - own.h / 2, w: own.w, h: own.h };
      out = `<image data-box-logo="" href="${CL.esc(href(box.logo.src))}" x="${n2(a.x)}" y="${n2(a.y)}" width="${n2(a.w)}" height="${n2(a.h)}"${lg.angle ? ` transform="rotate(${lg.angle} ${n2(cx)} ${n2(cy)})"` : ''}/>`;
      found.logo = lg;
    }
    // where an Archive box has its lettering, or in the room the logo's place leaves on the front
    return out + texts(box).map(([name, tx], i) => (!i && placed(box, L, name)) || laid(tx, name, L, lg && [box.logo.spot, lg.home])).join('');
  }
  /** One lettering by its size, direction and place. beside: the logo's place, [its name, { y, h }]: it starts beside it, on the side
   *  it is meant for, or the larger one. */
  function laid(tx, name, L, beside) {
    const { w, h } = L, F = L.front;
    let top = F.y + EDGE, foot = F.y + h - EDGE;
    if (beside) {
      const [spot, home] = beside;
      if (spot === 'bottom' || (spot !== 'top' && tx.spot === 'top')) foot = home.y - EDGE; else top = home.y + home.h + EDGE;
    }
    const v = tx.dir !== 'h', room = Math.max(4, foot - top), step = tx.size === 's' ? 0.5 : tx.size === 'l' ? 1 : 0.74;
    let mark = v ? lettering(tx, room * step, w * 0.7 * (0.4 + 0.6 * step)) : lettering(tx, (w - 2 * EDGE) * (0.3 + 0.7 * step), room * 0.6);
    if (!mark) return '';
    const tall = v ? mark.long : mark.thick, wide = v ? mark.thick : mark.long;
    const y = tx.spot === 'top' ? top + tall / 2 : tx.spot === 'bottom' ? foot - tall / 2 : (top + foot) / 2;
    const x = F.x + w / 2, g = found[name] = Object.assign(byHand({ x: x - wide / 2, y: y - tall / 2, w: wide, h: tall }, tx, L, OVER), { turn: v ? -90 : 0 });
    if (g.scale !== 1) mark = lettering(tx, mark.long * g.scale, mark.thick * g.scale);
    g.em = mark.em;
    const turn = g.turn + g.angle;
    return onSides(L, g, false, `<g data-box-text="${name.slice(5)}" transform="translate(${n2(x + g.x)} ${n2(y + g.y)})${turn ? ` rotate(${turn})` : ''}">${mark.svg}</g>`);
  }

  /** What there is to press on the flat sheet, by name (item): each { area } on it (mm); the letterings and the logo as byHand has them,
   *  placed: lettering where an Archive box has it, turn: which way it runs (degrees, angle comes on top), em: its font size. */
  function marks(box, modelId) {
    const r = found = {};
    if (!(box.art && box.art.src)) { const L = layout(modelId); onBoard(box, L, (s) => s); onBack(box, L); }
    found = {}; // what is laid out next (another container's box, for a photo) is none of this one's
    return r;
  }
  /** The box with that one changed. */
  const other = (box, what, put) => {
    const was = item(box, what), it = Object.assign({}, was, put);
    if (!isText(what)) return Object.assign({}, box, { [what]: it });
    return Object.assign({}, box, was === box.text ? { text: it } : { more: box.more.map((tx) => (tx === was ? it : tx)) });
  };
  /** The { move, scale } that put the lettering or the logo there: its middle at cx, cy on the sheet (mm). With an angle, turned to it: { …, angle }. */
  function carry(box, modelId, what, { cx, cy, scale, angle }) {
    const turn = angle === undefined ? {} : { angle: angle || null }, g = marks(other(box, what, Object.assign({ scale, move: null }, turn)), modelId)[what];
    if (!g) return Object.assign({ move: null, scale: null }, turn);
    const L = layout(modelId), F = L.front, hx = g.area.x + g.area.w / 2, hy = g.area.y + g.area.h / 2;
    const x = CL.clamp(cx - hx, g.lox, g.hix), y = CL.clamp(cy - hy, g.loy, g.hiy);
    return Object.assign({ move: Math.abs(x) > 0.005 || Math.abs(y) > 0.005 ? { x: n2(hx + x - F.x - F.w / 2), y: n2(hy + y - F.y - F.h / 2), on: L.model.id } : null, scale: Math.abs(g.scale - 1) < 0.005 ? null : CL.round(g.scale, 3) }, turn);
  }
  /** Where the middle of something this tall stands at each place. */
  const spots = (L, h) => ({ top: L.front.y + EDGE + h / 2, mid: L.front.y + L.h / 2, bottom: L.front.y + L.h - EDGE - h / 2 });
  /** The same for something laid out by its place: beside the logo, when there is one. */
  const middle = (box, modelId, what, s) => { const { area } = marks(other(box, what, { spot: s, move: null }), modelId)[what]; return area.y + area.h / 2; };
  /** The size and the place nearest to how it stands, for the panel: { size, spot }, and whether it is exactly that: { sized, stands }. */
  function like(box, modelId, what) {
    const g = marks(box, modelId)[what], it = item(box, what) || {}, all = ['s', 'm', 'l'];
    const r = { size: SIZES[it.size] ? it.size : 'm', spot: it.spot || 'mid', sized: true, stands: true };
    if (!g) return r;
    const near = (list, far) => list.reduce((a, b) => (far(b) < far(a) ? b : a)), long = (a) => Math.max(a.w, a.h);
    if (g.placed) {
      r.size = near(all, (z) => Math.abs(Math.log(g.scale / SIZES[z])));
      r.sized = Math.abs(g.scale - SIZES[r.size]) < 0.01;
    } else if (g.scale !== 1) {
      const at = Object.fromEntries(all.map((z) => [z, long(marks(other(box, what, { size: z, scale: null, move: null }), modelId)[what].area)]));
      r.size = near(all, (z) => Math.abs(Math.log(long(g.area) / at[z])));
      r.sized = false;
    }
    if (g.placed || g.x || g.y) {
      const cy = g.area.y + g.area.h / 2, y = g.placed ? spots(layout(modelId), g.area.h) : Object.fromEntries(['top', 'mid', 'bottom'].map((s) => [s, middle(box, modelId, what, s)]));
      r.spot = Math.abs(y[r.spot] - cy) < 0.05 ? r.spot : near(Object.keys(y), (s) => Math.abs(y[s] - cy));
      r.stands = Math.abs(y[r.spot] - cy) < 0.05;
    }
    return r;
  }
  /** What a size ('size') or a place ('spot') chosen for it changes in it. The lettering of an Archive box keeps its own way:
   *  it grows where it stands, and goes up or down. */
  function choose(box, modelId, what, key, v) {
    const g = marks(box, modelId)[what], a = g && g.area;
    if (key === 'spot') {
      if (g && g.placed) return carry(box, modelId, what, { cx: a.x + a.w / 2, cy: spots(layout(modelId), a.h)[v], scale: g.scale });
      if (!g || !g.x) return { spot: v, move: null };
      // on another side or over a fold it goes up or down there
      return Object.assign({ spot: v }, carry(other(box, what, { spot: v }), modelId, what, { cx: a.x + a.w / 2, cy: middle(box, modelId, what, v), scale: g.scale }));
    }
    const put = g && g.placed ? { scale: Math.min(SIZES[v], g.snug) } : { size: v, scale: null };
    if (!g || !(g.x || g.y)) return put;
    return Object.assign(put, carry(other(box, what, put), modelId, what, { cx: a.x + a.w / 2, cy: a.y + a.h / 2, scale: put.scale }));
  }

  /** One lettering more, in the look of `like` and small, where it covers least of what is on the front. Returns its name, '' when there is no room for one. */
  function addText(box, modelId, like, content) {
    if (texts(box).length >= TEXTS) return '';
    const from = item(box, like) || box.text, L = layout(modelId), id = CL.uid('t').replace(/\W/g, ''), name = `text-${id}`;
    const tx = { id, content, font: from.font, weight: from.weight, italic: !!from.italic, color: from.color, pantone: from.pantone, dir: 'h', size: 's', spot: 'bottom' };
    const there = Object.entries(marks(box, modelId)).filter(([n]) => n !== 'note').map(([, g]) => g.area);
    box.more = [...(Array.isArray(box.more) ? box.more : []), tx];
    const over = (a) => there.reduce((sum, b) => sum + Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)), 0);
    // its places first, then all the way up the front
    const F = L.front, ways = [{ spot: 'bottom' }, { spot: 'top' }, { spot: 'mid' }, ...Array.from({ length: 13 }, (_, i) => carry(box, modelId, name, { cx: F.x + L.w / 2, cy: F.y + L.h * (0.92 - i * 0.07), scale: 1 }))];
    let best = null;
    ways.forEach((put) => { const g = marks(other(box, name, put), modelId)[name], hit = g ? over(g.area) : 0; if (!best || hit < best.hit - 0.01) best = { put, hit }; });
    Object.assign(tx, best.put);
    // read on what is under it there: the first one may stand on a figure of the drawing
    const { area } = marks(box, modelId)[name], ink = readable({ color: tx.color, pantone: tx.pantone }, groundAt(box, L, area.y + area.h / 2));
    if (ink && ink.code !== tx.pantone) Object.assign(tx, { color: ink.screen, pantone: ink.code });
    return name;
  }
  /** Takes a lettering off. The last one stays, empty: its field is where the next word is typed. */
  function dropText(box, what) {
    const tx = item(box, what), more = Array.isArray(box.more) ? box.more : [];
    if (!tx) return;
    if (tx !== box.text) { box.more = more.filter((x) => x !== tx); return; }
    if (!more.length) { tx.content = ''; return; }
    box.text = more[0];
    box.more = more.slice(1);
    if (box.art) box.art.at = null; // that place was the first one's
  }

  /** The words on the back, drawn from its own top left corner. */
  function onBack(box, L) {
    if (!box.note || !box.note.content) return '';
    const rows = String(box.note.content).split('\n').slice(0, 24);
    const g = ruler(`${NOTE_FONT.weight} 100px '${NOTE_FONT.font}'`);
    const wide = Math.max(1, ...rows.map((r) => g.measureText(r).width)) / 100;
    const size = Math.min(2.6, (L.w - 2 * EDGE) / wide, (L.h - 2 * EDGE) / (rows.length * 1.4));
    found.note = { area: { x: L.back.x + EDGE, y: L.back.y + EDGE, w: wide * size, h: rows.length * size * 1.4 } };
    return `<g font-family="'${NOTE_FONT.font}', 'Noto Sans KR', 'Noto Sans JP', 'Noto Sans SC', sans-serif" font-weight="${NOTE_FONT.weight}" font-size="${n2(size)}" fill="${hex(box.note.color, hex(box.text && box.text.color, '#111111'))}">${rows.map((r, i) => `<text x="${EDGE}" y="${n2(EDGE + size + i * size * 1.4)}">${CL.esc(r)}</text>`).join('')}</g>`;
  }

  /** Everything printed on the sheet, bleed included. */
  function ground(box, modelId, href = (s) => s) {
    // href: what a picture's data URL is written as (the Studio puts a short blob: address there)
    const L = layout(modelId), art = box.art, note = onBack(box, L), white = `<rect width="${n2(L.W)}" height="${n2(L.H)}" fill="#ffffff"/>`;
    if (art && art.src) return `${white}<image href="${CL.esc(href(art.src))}" width="${n2(L.W)}" height="${n2(L.H)}" preserveAspectRatio="none"/>`;
    // a drawing kept with a design from before may have a lid in another colour
    return (art && !box.fade && groundOf(art.print).one ? white + drawing(art) : paperSVG(box, L) + (art ? drawing(art, true) : ''))
      + (note ? `<svg x="${n2(L.back.x)}" y="${n2(L.back.y)}" width="${L.w}" height="${L.h}" viewBox="0 0 ${L.w} ${L.h}">${note}</svg>` : '') + ITEMS + onBoard(box, L, href) + '</g>';
  }

  /** The box standing, seen a little from its left and from above, as SVG (its card in Saved). */
  function standSVG(box, modelId) {
    const L = layout(modelId), { w, h } = L, id = `boxup-${CL.uid('b')}`;
    const turn = 0.42, tilt = 0.17, c = Math.cos(turn), s = Math.sin(turn), up = Math.cos(tilt), sn = Math.sin(tilt);
    const mid = (p) => [p.x + w / 2, p.y + p.h / 2];
    const [fx, fy] = mid(L.front), [lx, ly] = mid(L.left), [tx, ty] = mid(L.lid);
    const faces = [
      ['left', L.left, [s, c * sn, 0, up, -(w / 2) * c - lx * s, -ly * up + sn * ((w / 2) * s - lx * c)], '#000', 0.13],
      ['front', L.front, [c, -s * sn, 0, up, -fx * c + (w / 2) * s, -fy * up + sn * (fx * s + (w / 2) * c)], '#fff', 0],
      ['lid', L.lid, [c, -s * sn, s, c * sn, -tx * c - ty * s, -(h / 2) * up + sn * (tx * s - ty * c)], '#fff', 0.16],
    ];
    const wide = w * (c + s), high = h * up + w * (c + s) * sn;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${n2(-wide / 2)} ${n2(-high / 2)} ${n2(wide)} ${n2(high)}" width="${n2(wide * 5)}" height="${n2(high * 5)}" aria-hidden="true"><defs><g id="${id}">${ground(box, modelId)}</g>${faces.map(([k, p]) => `<clipPath id="${id}-${k}"><rect x="${n2(p.x)}" y="${n2(p.y)}" width="${p.w}" height="${p.h}"/></clipPath>`).join('')}</defs>${
      faces.map(([k, p, m, tone, a]) => `<g transform="matrix(${m.map((v) => +v.toFixed(4)).join(' ')})"><use href="#${id}" clip-path="url(#${id}-${k})"/>${a ? `<rect x="${n2(p.x)}" y="${n2(p.y)}" width="${p.w}" height="${p.h}" fill="${tone}" fill-opacity="${a}"/>` : ''}</g>`).join('')}</svg>`;
  }

  /** The whole flat sheet of a Studio box as SVG. opts: css (web fonts, for a picture or a file), cut (the
   *  template's lines on top), href, unit and k (size of a mm in it). */
  function flatSVG(box, modelId, { css = '', cut = false, href = (s) => s, unit = 'mm', k = 1 } = {}) {
    const L = layout(modelId);
    return sheet(L, `${css ? `<style>${css}</style>` : ''}<g id="artwork">${ground(box, modelId, href)}</g>${cut ? lines(L) : ''}`, unit, k);
  }

  /** The whole sheet cut out, for the Studio's stage. */
  function sheetSVG(box, modelId, href) {
    const L = layout(modelId), id = `boxcut-${modelId}`;
    return `<svg viewBox="0 0 ${n2(L.W)} ${n2(L.H)}" aria-hidden="true"><clipPath id="${id}"><path d="${cutPath(L)}"/></clipPath><g clip-path="url(#${id})">${ground(box, modelId, href)}</g></svg>`;
  }
  /** Creases and cuts drawn over it; k: px to the mm, for a picture. */
  function creaseSVG(modelId, k) {
    const L = layout(modelId), size = k ? ` width="${n2(L.W * k)}" height="${n2(L.H * k)}"` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n2(L.W)} ${n2(L.H)}"${size} aria-hidden="true"><g fill="none" stroke="#000" stroke-width="0.2"><path stroke-opacity="0.16" d="${cutPath(L)}"/><path stroke-opacity="0.34" d="${slitPath(L)}"/><path stroke-opacity="0.3" stroke-dasharray="1.4 0.9" d="${foldPath(L)}"/></g></svg>`;
  }

  /** The lettering on a Studio box, each with its font: [{ font, weight, italic, content }]. */
  const faces = (box) => [...texts(box).map(([, tx]) => tx), Object.assign({}, NOTE_FONT, box.note)].filter((tx) => tx && tx.content);
  /** Its web fonts as CSS to put into its SVG. They are on the page too by then: lettering is sized by its letters.
   *  file: for one that is saved, it throws when a font does not come (exporter.js, fontCSS); else a stand-in is drawn. */
  async function fontsOf(box, file) {
    await Promise.all(faces(box).map(CL.fonts.ready));
    const css = CL.exporter.fontCSS({ layers: faces(box).map((text) => ({ type: 'text', visible: true, text })) });
    return file ? css : css.catch((e) => { console.warn(e); return ''; });
  }

  /** The flat sheet as a canvas, `px` pixels to the mm. file: for a file (fontsOf). */
  async function flatCanvas(box, modelId, { px = 12, cut = false, file = false } = {}) {
    const L = layout(modelId), svg = flatSVG(box, modelId, { css: await fontsOf(box, file), cut, unit: 'px', k: px });
    return CL.exporter.rasterize(svg, Math.round(L.W * px), Math.round(L.H * px), '#ffffff');
  }

  /** Saves the box's print file. SVG: true size, artwork and lines in groups of their own. PDF: true size,
   *  page 1 the artwork, page 2 with the lines. PNG and JPG: the sheet with its lines, 600 dpi. */
  async function save(design, fmt) {
    const box = of(design), L = layout(design.model), name = `${CL.slug(design.name || L.model.name)}-box.${fmt}`;
    const note = CL.toast(t('editor.exporting'), 'download');
    try {
      if (fmt === 'svg') {
        const url = URL.createObjectURL(new Blob([flatSVG(box, design.model, { css: await fontsOf(box, true), cut: true })], { type: 'image/svg+xml' }));
        CL.download(url, name);
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      } else if (fmt === 'pdf') {
        await CL.loadPdf();
        const size = [L.W, L.H], way = L.W > L.H ? 'landscape' : 'portrait';
        const pdf = new window.jspdf.jsPDF({ orientation: way, unit: 'mm', format: size, compress: true });
        for (const cut of [false, true]) {
          if (cut) pdf.addPage(size, way);
          pdf.addImage((await flatCanvas(box, design.model, { px: 600 / 25.4, cut, file: true })).toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, L.W, L.H);
        }
        pdf.setProperties({ title: name, creator: 'COSLAB KOREA Liptint Studio' });
        pdf.save(name);
      } else {
        const c = await flatCanvas(box, design.model, { px: 600 / 25.4, cut: true, file: true });
        CL.download(c.toDataURL(fmt === 'jpg' ? 'image/jpeg' : 'image/png', 0.95), name);
      }
      note.update(t('editor.exported'));
      return true;
    } catch (e) {
      console.error(e);
      note.update(t('editor.exportFailed'), 'info');
      return false;
    }
  }

  /* ---------- the 3D box ---------- */

  /** The customer's flat artwork as one picture the size of the sheet. Resolves { src, off } (off: it was
   *  not drawn on this template: its proportions differ). */
  async function readArt(file, L) {
    let url;
    if (/svg/i.test(file.type) || /\.svg$/i.test(file.name)) {
      // sized from its viewBox when it has no size of its own (some browsers draw nothing without one)
      const doc = new DOMParser().parseFromString(await file.text(), 'image/svg+xml'), svg = doc.documentElement;
      if (svg.nodeName !== 'svg') throw new Error('not an SVG');
      const vb = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
      const w = vb.length === 4 && vb[2] > 0 ? vb[2] : parseFloat(svg.getAttribute('width')) || L.W, h = vb.length === 4 && vb[3] > 0 ? vb[3] : parseFloat(svg.getAttribute('height')) || L.H;
      if (vb.length !== 4) svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      svg.setAttribute('width', String(Math.round((1600 * w) / h)));
      svg.setAttribute('height', '1600');
      url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(doc)], { type: 'image/svg+xml' }));
    } else url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const off = Math.abs((img.naturalWidth / img.naturalHeight) / (L.W / L.H) - 1) > 0.03;
      const c = document.createElement('canvas'), g = c.getContext('2d');
      c.height = 2200; c.width = Math.round((2200 * L.W) / L.H); // about 300 dpi; a JPG, so the design still fits the browser's storage
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, c.width, c.height);
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, 0, 0, c.width, c.height);
      return { src: c.toDataURL('image/jpeg', 0.9), off };
    } finally { URL.revokeObjectURL(url); }
  }

  /** An Archive design's box as one to change in the Studio (design.box): its drawing, its lettering in its place and
   *  the words on its back, as made for its own container (of() lays it out for any other). Null when it has none. */
  async function sampleBox(templateId) {
    const sample = CL.templates.boxOf(templateId), P = CL.pantone;
    if (!sample) return null;
    const modelId = CL.models.getModel(sample.model).id;
    const res = await fetch(sample.art);
    if (!res.ok) throw new Error('box artwork: ' + sample.art + ' ' + res.status);
    const svg = parseSVG(await res.text());
    const say = (el, name) => { for (let x = el; x && x !== svg; x = x.parentElement) if (x.hasAttribute(name)) return x.getAttribute(name); return ''; };
    const words = [...svg.querySelectorAll('text')], isNote = (el) => say(el, 'font-family') === NOTE_FONT.font;
    const rows = words.filter((el) => !isNote(el)), note = words.filter(isNote);
    /** Where a line stands: [x, y, turn]. */
    const stand = (el) => { const m = /translate\(([-\d.]+)[ ,]+([-\d.]+)\)/.exec(el.getAttribute('transform') || ''); return m ? [+m[1], +m[2], -90] : [+el.getAttribute('x'), +el.getAttribute('y'), 0]; };
    const colors = [];
    const print = shapesOf(svg, (name, v) => v.trim().replace(/^#[0-9a-f]{6}$/i, (c) => { c = c.toLowerCase(); if (!colors.includes(c)) colors.push(c); return `{${colors.indexOf(c)}}`; }));
    const first = rows[0], [x, y, turn] = first ? stand(first) : [0, 0, 0], next = rows[1] ? stand(rows[1]) : null, size = first ? +say(first, 'font-size') : 5;
    const ink = first ? say(first, 'fill') : '#111111', L = layout(modelId), mid = (y - L.front.y) / L.h;
    const paper = P.of({ color: colors[colors.length > 2 ? 1 : 0] || '#ffffff' }, { ink: true });
    return {
      color: paper.screen, pantone: paper.code,
      text: {
        content: rows.map((el) => el.textContent.trim()).join('\n'), font: first ? say(first, 'font-family') : NOTE_FONT.font, weight: first ? +say(first, 'font-weight') || 400 : 600, italic: false,
        color: ink, pantone: P.of({ color: ink }, { ink: true }).code,
        dir: turn ? 'v' : 'h', size: turn ? 'm' : 's', spot: turn ? 'mid' : mid < 0.35 ? 'top' : mid > 0.65 ? 'bottom' : 'mid',
      },
      logo: null,
      note: { content: note.map((el) => el.textContent.trim()).join('\n'), color: note[0] ? say(note[0], 'fill') : ink },
      art: {
        print, colors, name: t('templates.' + templateId), model: modelId,
        at: first ? { x, y, turn, size, anchor: say(first, 'text-anchor') || 'start', lead: n2(next ? (turn ? next[0] - x : next[1] - y) : size * 1.05), track: +say(first, 'letter-spacing') || 0 } : null,
      },
    };
  }

  /** The artwork file of an Archive design's box. */
  async function sampleFile(box) {
    const res = await fetch(box.art);
    if (!res.ok) throw new Error('box artwork: ' + box.art + ' ' + res.status);
    const blob = await res.blob();
    if (!/svg/.test(blob.type) || !(box.fonts || []).length) return blob;
    // a picture cannot reach the page's web fonts: they go into the SVG itself
    const css = await CL.exporter.fontCSS({ layers: box.fonts.map(([font, weight, content]) => ({ type: 'text', visible: true, text: { font, weight, content } })) }).catch((e) => { console.warn(e); return ''; });
    return new Blob([(await blob.text()).replace(/<svg[^>]*>/, (tag) => `${tag}<style>${css}</style>`)], { type: 'image/svg+xml' });
  }

  /** The printed faces of a box as one canvas: the four sides in a row, the lid above the front. */
  async function artCanvas(box, L) {
    const blob = typeof box.art === 'string' ? await sampleFile(box)
      : new Blob([flatSVG(box, L.model.id, { css: await fontsOf(box), unit: 'px', k: 20 })], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = c.height = 2048; // the path tracer's map size: the faces fill all of it
      const kx = c.width / (4 * L.w), ky = c.height / (L.h + L.w);
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, -L.back.x * kx, -L.lid.y * ky, L.W * kx, L.H * ky);
      return c;
    } finally { URL.revokeObjectURL(url); }
  }

  /** The box as a mesh standing on the floor, in mm: { mesh, texture }. T is the caller's three.js. */
  async function mesh(T, box, modelId) {
    const L = layout(modelId), canvas = await artCanvas(box, L);
    const g = new T.BoxGeometry(L.w, L.h, L.w).translate(0, L.h / 2, 0), uv = g.attributes.uv;
    const total = L.h + L.w, px = 0.5 / canvas.width;
    // faces in three.js's order, four corners each, to the columns back, left, front, right; the lid (and the base) over the front
    const col = { 0: 3, 1: 1, 4: 2, 5: 0 };
    for (let i = 0; i < uv.count; i++) {
      const face = i >> 2, u = CL.clamp(uv.getX(i), px * 4, 1 - px * 4), v = CL.clamp(uv.getY(i), px, 1 - px);
      if (col[face] !== undefined) uv.setXY(i, (col[face] + u) / 4, (v * L.h) / total);
      else uv.setXY(i, (2 + u) / 4, (L.h + v * L.w) / total);
    }
    const texture = new T.CanvasTexture(canvas);
    texture.colorSpace = T.SRGBColorSpace;
    // uncoated-feeling carton with a soft matt varnish
    return { mesh: new T.Mesh(g, new T.MeshPhysicalMaterial({ map: texture, roughness: 0.7 })), texture };
  }

  /** Stands tube and box side by side, the pair centred in the frame (`alone`: the box in the middle).
   *  `facing`: the camera's angle. */
  function place(tube, boxMesh, modelId, facing, alone) {
    const L = layout(modelId), k = tube.scale.x, turn = TURN - facing;
    const seen = L.w * (Math.abs(Math.cos(turn)) + Math.abs(Math.sin(turn))), all = L.model.w + GAP + seen;
    const put = (o, side, back) => o.position.set((side * Math.cos(facing) - back * Math.sin(facing)) * k, 0, (-side * Math.sin(facing) - back * Math.cos(facing)) * k);
    if (!alone) {
      put(tube, (L.model.w - all) / 2, 0);
      put(boxMesh, (all - seen) / 2, BACK);
    }
    boxMesh.scale.setScalar(k);
    boxMesh.rotation.y = TURN;
  }

  /** How large to picture the tube (1: as usual) so that it and its box fit a frame this wide for its height. */
  function fitShot(modelId, wide, fill = 0.66) {
    const L = layout(modelId);
    return Math.min(1, (0.8 * wide) / (((L.model.w + GAP + L.w * 1.24) / L.model.h) * fill));
  }

  CL.box = { layout, band, pieces, cutPath, dieline, fromDesign, readable, sheetSVG, creaseSVG, flatCanvas, save, mesh, place, fitShot, of, faces, readArt, sampleBox, standSVG, colours, marks, carry, turnedTo, like, choose, reface, texts, isText, item, itemOn, addText, dropText, TEXTS, ITEMS };
})(window.CL);
