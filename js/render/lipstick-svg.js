/* ==========================================================
   COSLAB — Liptint SVG Renderer (Real container outlines + Safe Zone)
   Up Liptint (Cap) on top, Button Liptint (Base) at bottom.
   Zero protruding ring/lines; strict Safe Zone clipping & auto-fit text.
   ========================================================== */
(function (CL) {
  // a number for SVG markup: anything that is not a finite number becomes the fallback
  const num = (v, fallback = 0) => (Number.isFinite(+v) ? +v : fallback);

  const FONT_FALLBACK = "'Noto Sans KR','Noto Sans SC','Noto Sans JP','Noto Naskh Arabic',sans-serif";

  function angleToVector(angle) {
    const a = (angle * Math.PI) / 180;
    const dx = Math.sin(a), dy = -Math.cos(a);
    return {
      x1: CL.round(.5 - dx / 2, 4),
      y1: CL.round(.5 - dy / 2, 4),
      x2: CL.round(.5 + dx / 2, 4),
      y2: CL.round(.5 + dy / 2, 4),
    };
  }

  function fillPaint(fill, id) {
    if (!fill || fill.type === 'solid') return { def: '', paint: (fill && fill.color) || '#f0ede6' };
    const v = angleToVector(fill.angle ?? 180);
    const stops = (fill.stops || []).map((s) => `<stop offset="${s.o}" stop-color="${s.c}"/>`).join('');
    return {
      def: `<linearGradient id="${id}" x1="${v.x1}" y1="${v.y1}" x2="${v.x2}" y2="${v.y2}">${stops}</linearGradient>`,
      paint: `url(#${id})`,
    };
  }

  /* Outline of one part: real container profile (rect.d, see models.js) */
  function partShape(r, paint, extra = '') {
    return `<path d="${r.d}" fill="${paint}"${extra}/>`;
  }

  /* Shape markup */
  function shapeMarkup(s) {
    const w = s.w, h = s.h;
    const fill = s.fill && s.fill !== 'none' ? s.fill : 'none';
    const stroke = s.stroke ? ` stroke="${s.stroke}" stroke-width="${s.strokeWidth || 1}" vector-effect="non-scaling-stroke"` : '';
    const P = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${CL.round(x * w, 2)} ${CL.round(y * h, 2)}`).join(' ') + ' Z';
    switch (s.kind) {
      case 'circle': return `<ellipse cx="0" cy="0" rx="${w / 2}" ry="${h / 2}" fill="${fill}"${stroke}/>`;
      case 'line': return `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" fill="${fill === 'none' ? '#171615' : fill}"/>`;
      case 'diamond': return `<path d="${P([[0, -.5], [.5, 0], [0, .5], [-.5, 0]])}" fill="${fill}"${stroke}/>`;
      case 'star': {
        const pts = [];
        for (let i = 0; i < 10; i++) {
          const r = i % 2 ? .22 : .5;
          const a = -Math.PI / 2 + (i * Math.PI) / 5;
          pts.push([Math.cos(a) * r, Math.sin(a) * r + .03]);
        }
        return `<path d="${P(pts)}" fill="${fill}"${stroke}/>`;
      }
      case 'heart': {
        const X = (v) => CL.round(v * w, 2), Y = (v) => CL.round(v * h, 2);
        return `<path d="M${X(0)} ${Y(.5)} C${X(-.12)} ${Y(.38)} ${X(-.5)} ${Y(.12)} ${X(-.5)} ${Y(-.18)} C${X(-.5)} ${Y(-.42)} ${X(-.3)} ${Y(-.5)} ${X(-.2)} ${Y(-.5)} C${X(-.08)} ${Y(-.5)} ${X(0)} ${Y(-.42)} ${X(0)} ${Y(-.3)} C${X(0)} ${Y(-.42)} ${X(0.08)} ${Y(-.5)} ${X(.2)} ${Y(-.5)} C${X(.3)} ${Y(-.5)} ${X(.5)} ${Y(-.42)} ${X(.5)} ${Y(-.18)} C${X(.5)} ${Y(.12)} ${X(.12)} ${Y(.38)} ${X(0)} ${Y(.5)} Z" fill="${fill}"${stroke}/>`;
      }
      case 'rect':
      default: return `<rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="${s.radius || 0}" fill="${fill}"${stroke}/>`;
    }
  }

  /* Auto-fit text inside Safe Zone smoothly for any rotation angle */
  /** Height of the letters above / below the baseline: first line's top, last line's bottom. */
  const inkCtx = document.createElement('canvas').getContext('2d');
  function inkOf(lines, font, size) {
    inkCtx.font = font;
    const m0 = inkCtx.measureText(lines[0] || 'x');
    const m1 = inkCtx.measureText(lines[lines.length - 1] || 'x');
    const top = m0.actualBoundingBoxAscent, bottom = m1.actualBoundingBoxDescent;
    // fall back to typical proportions when the browser cannot measure
    return Number.isFinite(top) && top > 0 ? { top, bottom: Math.max(0, bottom || 0) } : { top: size * 0.72, bottom: size * 0.04 };
  }

  /** Size, spacing and line positions of a text block, exactly as textMarkup draws it. */
  /** The canvas font of a text layer at `px` pixels, with the faces the drawing falls back to. */
  const fontOf = (tx, px) => `${tx.italic ? 'italic ' : ''}${tx.weight || 400} ${px}px '${tx.font}',${FONT_FALLBACK}`;

  /** Each line's width at font size 1, as textLayout fits it: `adv` its advance, `over` its larger
   *  overhang (a script tail, the y of a heavy italic), `span` the room it needs centred (the advance
   *  plus twice the overhang), `n` its letters. The Studio sizes lettering with it too, so its Large
   *  is the size the picture draws: never shrunk there, never cut. */
  function lineSpans(tx) {
    inkCtx.font = fontOf(tx, 100);
    return String(tx.content || '').split('\n').map((l) => {
      const m = inkCtx.measureText(l);
      const over = Math.max(0, m.actualBoundingBoxLeft, m.actualBoundingBoxRight - m.width) / 100;
      return { adv: m.width / 100, over, span: m.width / 100 + 2 * over, n: l.length };
    });
  }

  function textLayout(tx, rect, rotation = 0, free = false) {
    const lines = String(tx.content || '').split('\n');
    const maxChars = Math.max(1, ...lines.map((l) => l.length));
    const safe = rect && rect.safe ? rect.safe : { w: (rect?.w || 110) * 0.72, h: (rect?.h || 220) * 0.74 };
    const rad = ((rotation || 0) * Math.PI) / 180;
    const cosA = Math.abs(Math.cos(rad));
    const sinA = Math.abs(Math.sin(rad));
    const chord = Math.min(cosA > 0.001 ? safe.w / cosA : Infinity, sinA > 0.001 ? safe.h / sinA : Infinity);
    const maxSpan = Math.max(24, chord - 1); // the Studio's Large fills the safe zone right to its edge

    let size = tx.size || 13;
    let spacing = tx.spacing || 0;
    // the letters' real width (the Studio's size levels measure with this same helper): a guessed
    // 0.62 em a letter shrank narrow faces well below the size chosen, so Medium and Large came out alike
    const spans = lineSpans(tx);
    const em = Math.max(...spans.map((s) => s.adv));
    const perSize = Number.isFinite(em) && em > 0 ? em : maxChars * 0.62;
    let estWidth = perSize * size + Math.max(0, maxChars - 1) * spacing;
    // a letter that swings past its own width (a script tail, the y of a heavy italic) was cut at the
    // safe zone when the word filled it: a centred line needs its width plus twice its larger overhang
    spans.forEach((s) => {
      if (s.over > 0) estWidth = Math.max(estWidth, s.span * size + Math.max(0, s.n - 1) * spacing);
    });
    // sized by hand ("free"): drawn at exactly the size chosen, cut only at the edge of the print band
    if (!free && estWidth > maxSpan && estWidth > 0) {
      const ratio = maxSpan / estWidth;
      size = Math.max(7, CL.round(size * ratio, 1));
      spacing = CL.round(spacing * ratio, 1);
    }

    const lh = (tx.lineHeight || 1.2) * size;
    const anchor = tx.align === 'left' ? 'start' : tx.align === 'right' ? 'end' : 'middle';
    const fam = `'${tx.font}',${FONT_FALLBACK}`;
    // Centre on the ink of the letters, not the font's em box: lowercase words such as
    // "cocoa milk" would otherwise sit visibly off-centre.
    const font = `${tx.italic ? 'italic ' : ''}${tx.weight || 400} ${size}px ${fam}`;
    const ink = inkOf(lines, font, size);
    const y0 = -((ink.top + (lines.length - 1) * lh + ink.bottom) / 2) + ink.top;
    // the gap after the last letter would push centred text sideways by half a gap
    const dx = anchor === 'middle' ? spacing / 2 : 0;
    return { lines, size, spacing, lh, anchor, fam, font, y0, dx };
  }

  /**
   * Box around the letters themselves (not the font's em box), in the layer's own
   * coordinates (before its rotation): { x, y, w, h }. Used for the selection frame.
   */
  function textInk(tx, rect, rotation = 0, free = false) {
    const { lines, spacing, lh, anchor, font, y0, dx } = textLayout(tx, rect, rotation, free);
    inkCtx.font = font;
    const canSpace = 'letterSpacing' in inkCtx;
    if (canSpace) inkCtx.letterSpacing = `${spacing}px`;
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    lines.forEach((ln, i) => {
      if (!ln.trim()) return;
      const m = inkCtx.measureText(ln);
      const extra = canSpace ? 0 : spacing * ln.length;
      const advance = m.width + extra; // SVG letter-spacing also follows the last letter
      const start = anchor === 'middle' ? dx - advance / 2 : anchor === 'end' ? dx - advance : dx;
      const inkRight = m.actualBoundingBoxRight + (canSpace ? 0 : spacing * Math.max(0, ln.length - 1));
      left = Math.min(left, start - m.actualBoundingBoxLeft);
      right = Math.max(right, start + inkRight);
      const base = y0 + i * lh;
      top = Math.min(top, base - m.actualBoundingBoxAscent);
      bottom = Math.max(bottom, base + m.actualBoundingBoxDescent);
    });
    if (canSpace) inkCtx.letterSpacing = '0px';
    if (!Number.isFinite(left) || !Number.isFinite(top)) return null;
    return { x: left, y: top, w: right - left, h: bottom - top };
  }

  function textMarkup(tx, rect, rotation = 0, free = false) {
    const { lines, size, spacing, lh, anchor, fam, y0, dx } = textLayout(tx, rect, rotation, free);
    const spans = lines.map((ln, i) => `<tspan x="${CL.round(dx, 2)}" y="${CL.round(y0 + i * lh, 2)}">${CL.esc(ln) || ' '}</tspan>`).join('');
    return `<text text-anchor="${anchor}" dominant-baseline="alphabetic" font-family="${CL.esc(fam)}" font-size="${num(size)}" font-weight="${num(tx.weight, 400)}" font-style="${tx.italic ? 'italic' : 'normal'}" letter-spacing="${num(spacing)}" fill="${CL.esc(tx.color || '#171615')}" xml:space="preserve">${spans}</text>`;
  }

  /* Clamp layer center inside Safe Zone */
  function layerCenter(layer, rect) {
    const safe = rect.safe || { minX: 0.16, maxX: 0.84, minY: 0.14, maxY: 0.86 };
    const cx = CL.clamp(layer.x ?? 0.5, safe.minX, safe.maxX);
    const cy = CL.clamp(layer.y ?? 0.5, safe.minY, safe.maxY);
    return { x: rect.x + cx * rect.w, y: rect.y + cy * rect.h };
  }

  function layerTransform(layer, rect) {
    const c = layerCenter(layer, rect);
    const sx = layer.flipX ? -1 : 1, sy = layer.flipY ? -1 : 1;
    return `translate(${CL.round(c.x, 3)} ${CL.round(c.y, 3)}) rotate(${CL.round(layer.rotation || 0, 3)})${sx < 0 || sy < 0 ? ` scale(${sx} ${sy})` : ''}`;
  }

  /** imageSrc: optional src -> URL mapper (the Studio swaps big data URLs for blob: URLs) */
  function layerMarkup(layer, rect, interactive, imageSrc) {
    if (!layer.visible) return '';
    let inner = '';
    if (layer.type === 'text') inner = textMarkup(layer.text, rect, layer.rotation, !!layer.free);
    else if (layer.type === 'image') {
      const im = layer.image;
      const safe = rect.safe || { w: rect.w * 0.7, h: rect.h * 0.7 };
      const maxW = safe.w - 4, maxH = safe.h - 4;
      const scale = layer.free ? 1 : Math.min(1, maxW / (im.w || 40), maxH / (im.h || 40));
      const w = CL.round(im.w * scale, 1), h = CL.round(im.h * scale, 1);
      // the live Studio writes the picture once; files and the PDF keep xlink:href for older readers
      const src = imageSrc ? imageSrc(im.src) : im.src;
      const href = CL.esc(src); // a data URL or blob: URL; escaped in case one is not
      inner = `<image href="${href}"${interactive ? '' : ` xlink:href="${href}"`} x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid meet"/>`;
    } else if (layer.type === 'shape') {
      inner = shapeMarkup(layer.shape);
    }
    const data = interactive ? ` data-layer="${CL.esc(layer.id)}" class="cl-layer${layer.locked ? ' is-locked' : ''}"` : '';
    return `<g transform="${layerTransform(layer, rect)}" opacity="${num(layer.opacity, 1)}"${data}>${inner}</g>`;
  }

  /* ---------- Surface types ----------
     solid          plain opaque colour (default)
     solid-gradient opaque 2-colour gradient
     clear          clear shell, coloured tint visible inside
     clear-gradient colour fading into a clear shell
     shimmer        colour with layered glitter inside            */
  const SURFACES = ['clear', 'shimmer', 'solid', 'solid-gradient', 'clear-gradient'];
  /** A part whose shell is clear plastic, in full or fading into it: the inside shows through. */
  const isClear = (p) => !!p && (p.surface === 'clear' || p.surface === 'clear-gradient');

  /* A colour that fades into Transparent: how much of the colour is left at t along the blend
     (0 = the coloured end, 1 = the clear end). ONE curve for every place that shows it: the blend
     bar in the colour panel, the 2D drawing, the live 3D view (clearedGLSL in its shaders) and the
     studio render. As in Illustrator's Classic gradient it is straight: the colour thins out evenly
     from one stop to the other, with no band where the change bunches up (an eased S-curve did). */
  /** How much has cleared at t (0 … 1). */
  const cleared = (t) => CL.clamp(t, 0, 1);
  const clearFade = (t) => 1 - cleared(t);
  /** The same in GLSL, for a float expression t in 0 … 1. */
  const clearedGLSL = (t) => `clamp(${t}, 0.0, 1.0)`;
  /* As in Illustrator, a stop at 0% opacity still has a colour, and the colour runs towards it while
     the opacity runs out, both evenly and bent by the same midpoint (measured on the user's
     gradient test.ai). That stop is white here: a colour going into Transparent turns paler and
     whiter on the way out. Illustrator's default black (#231F20) turned it grey and muddy halfway
     (the user asked for white, 2/12). CLEAR_INK is that stop's colour. */
  const CLEAR_INK = '#ffffff';
  /** The colour of a fade at k (0 = the coloured end, 1 = the clear end, after the midpoint). */
  const fadeColour = (c, k) => CL.color.mix(c, CLEAR_INK, CL.clamp(k, 0, 1));
  /** Evenly spaced points along a blend, close enough for a drawn gradient to follow the curve. */
  const FADE_STEPS = Array.from({ length: 21 }, (_, i) => i / 20);

  /* The blend's midpoint (the diamond between the two stops on the blend bar, as in Illustrator):
     where along the blend the two ends are mixed half and half, 0 … 1 from the bottom stop
     (default 0.5). The blend is bent with the same curve as a CSS colour hint, u^(ln 0.5 / ln mid),
     so the bar (drawn with a CSS hint), the 2D drawing, the 3D view and the HQ render agree. */
  const midOf = (fill) => {
    const m = fill && fill.type === 'linear' ? +fill.mid : NaN;
    return m > 0 && m < 1 ? CL.clamp(m, 0.05, 0.95) : 0.5;
  };
  const midPow = (fill) => Math.log(0.5) / Math.log(midOf(fill));
  /** Position u along the blend (0 … 1, bottom stop to top stop) → how far the blend has got there. */
  const midWarp = (u, fill) => Math.pow(CL.clamp(u, 0, 1), midPow(fill));

  /* An opaque blend, as in Illustrator's Classic gradient: the colour changes evenly from one stop
     to the other (bent only by the midpoint). ONE curve for the 2D drawing, the live 3D view
     (softGLSL) and the HQ render. An eased S-curve here held each colour and squeezed the change
     into a band that read as a line between the two colours. */
  /** Position t along the blend (0 … 1, bottom stop to top stop) → share of the top colour. */
  const solidMix = (t, fill) => midWarp(t, fill);
  /** The opaque blend's curve in GLSL, for a float expression x in 0 … 1 (straight). */
  const softGLSL = (x) => `clamp(${x}, 0.0, 1.0)`;

  /* Metal plating mirrors the studio round it: light and dark bands that run the height of the part. BANDS: how
     light it is (0 its deep tone, 0.5 its own colour, 1 its light one) where the wall is turned u to the side (-1 left, 1 right).
     A flat wall is taken as bowed by METAL_BOW, or a square container's face would be one even tone. ONE table for the
     2D drawing and the live 3D view (metalGLSL); the HQ render mirrors its real studio. */
  const BANDS = [[-1, 0.12], [-0.88, 0.42], [-0.7, 0.96], [-0.5, 0.9], [-0.3, 0.52], [0, 0.36], [0.24, 0.46], [0.5, 0.78], [0.66, 0.7], [0.86, 0.24], [1, 0.1]];
  const METAL_BOW = 1;
  const metalTone = (p, k) => (k < 0.5 ? CL.color.mix(p.metal.deep, p.screen, k * 2) : CL.color.mix(p.screen, p.metal.light, k * 2 - 1));
  /** A metal's colour on a wall turned u to the side. */
  function metalAt(p, u) {
    const i = Math.max(1, BANDS.findIndex(([x]) => u <= x)), [x0, k0] = BANDS[i - 1], [x1, k1] = BANDS[i], t = (u - x0) / (x1 - x0);
    return CL.color.mix(metalTone(p, k0), metalTone(p, k1), t * t * (3 - 2 * t));
  }
  /** The same across a part's front, as [place 0 … 1, colour] from its left edge to its right one. */
  function metalStops(p, square) {
    return Array.from({ length: 33 }, (_, i) => {
      const s = i / 16 - 1, u = square ? (METAL_BOW * s) / Math.hypot(METAL_BOW * s, 1 + METAL_BOW) : s;
      return [i / 32, metalAt(p, u)];
    });
  }
  const metalCSS = (p) => `linear-gradient(90deg, ${metalStops(p).map(([o, c]) => `${c} ${CL.round(o * 100, 2)}%`).join(', ')})`;
  /** The bands in GLSL: clS, from the float u and the colours clM[]. */
  const METAL_GLSL = 'vec3 clS = clM[0];\n' + BANDS.slice(1).map(([x], i) => `clS = mix(clS, clM[${i + 1}], smoothstep(${BANDS[i][0].toFixed(3)}, ${x.toFixed(3)}, clU));`).join('\n');
  const metalTones = (p) => BANDS.map(([, k]) => metalTone(p, k));

  /* A colour in clear plastic with no Transparent end: it thins out too, from its bottom up, but never quite away.
     At points x along the blend: how far it has turned into the top colour, how much of it is left. */
  const TINT = { x: [0, 0.3, 0.6, 0.85, 1], turned: [0, 0.25, 0.65, 1, 1], left: [0.95, 0.8, 0.5, 0.26, 0.18] };
  function tinted(x, what) {
    const v = TINT[what], i = Math.max(1, TINT.x.findIndex((p) => x <= p)), a = TINT.x[i - 1];
    return v[i - 1] + ((v[i] - v[i - 1]) * (x - a)) / (TINT.x[i] - a);
  }

  /** How a part's colour runs out, in words for the factory; null when it is the same all over.
   *  { marks: [{ pct, at }], from, to, tint }: how strong the colour is (pct) at which height of the part (at: 0 its bottom,
   *  1 its top), from the bottom up; the stops of its strong and its weak end; tint: thins out in clear plastic (TINT). */
  function blendOf(part) {
    const p = part || {}, fill = p.fill || {}, stops = fill.type === 'linear' && fill.stops && fill.stops.length ? fill.stops : [{ c: fill.color, pantone: fill.pantone }];
    const first = stops[0], last = stops[stops.length - 1], none = (s) => CL.pantone.nearest(s.c).code === 'Clear';
    const a = stops.length > 1 ? CL.clamp(+first.o || 0, 0, 1) : 0, b = stops.length > 1 && last.o != null ? CL.clamp(+last.o, 0, 1) : 1;
    const at = (x) => CL.round(a + (b - a) * Math.pow(x, 1 / midPow(fill)), 4); // the height where the blend has got to x
    const clear = p.surface === 'clear-gradient';
    if (p.surface === 'clear' || (clear ? none(first) && none(last) : first.c === last.c)) return null;
    if (clear && !none(first) && !none(last)) {
      const { x, left } = TINT, half = left[0] / 2, i = left.findIndex((v) => v <= half);
      const mid = x[i - 1] + ((left[i - 1] - half) / (left[i - 1] - left[i])) * (x[i] - x[i - 1]);
      return { from: first, to: last, tint: true, marks: [{ pct: 100, at: at(0) }, { pct: 50, at: at(mid) }, { pct: Math.round((left[4] / left[0]) * 20) * 5, at: at(1) }] };
    }
    const up = clear && none(first); // the colour sits at the top
    return { from: up ? last : first, to: up ? first : last, tint: false, marks: [{ pct: up ? 0 : 100, at: at(0) }, { pct: 50, at: at(0.5) }, { pct: up ? 100 : 0, at: at(1) }] };
  }

  function fillColors(fill) {
    if (!fill) return ['#b85c66', '#b85c66'];
    if (fill.type === 'linear' && fill.stops && fill.stops.length) {
      return [fill.stops[0].c, fill.stops[fill.stops.length - 1].c];
    }
    return [fill.color || '#b85c66', fill.color || '#b85c66'];
  }

  /* Where cap meets body. The live 3D view and the HQ render close the models' slot there and cut a
     small groove in its place (seamGroove in preview3d.js), seen as a fine line in a deeper tone of
     each part's own colour. The drawing paints the same line on each opaque part's own edge
     (seamBand): SEAM_TONE times the part's colour at the seam, at least SEAM_FLOOR of it,
     in linear light as the 3D view does (a dark part gets a softer line), full at the seam and gone
     SEAM_BEVEL of the container's height away, the groove's size. Clear plastic keeps the slot in
     3D and has its own outline here. The three numbers are shared with preview3d.js. */
  const SEAM_BEVEL = 0.0015, SEAM_TONE = 0.64, SEAM_FLOOR = 0.4;
  const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  const toSRGB = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
  /** The seam's tone of a colour (the groove's colour in the 3D view). */
  function seamTone(hex) {
    const c = CL.color.hexToRgb(hex);
    const ch = (v) => { const l = toLinear(v / 255); return 255 * toSRGB(l * Math.max(SEAM_TONE * l, SEAM_FLOOR)); };
    return CL.color.rgbToHex({ r: ch(c.r), g: ch(c.g), b: ch(c.b) });
  }
  /** A part's own colour at the seam: the middle of the cap's bottom edge, of the body's top edge. */
  function seamColour(p, isCap) {
    const fill = p && p.fill, [cA, cB] = fillColors(fill);
    // these blends run from the bottom stop to the top stop (surfaceBody)
    if (p.surface === 'solid-gradient') return isCap ? cA : cB;
    if (p.surface === 'shimmer') return isCap ? cA : CL.color.mix(cB, '#ffffff', 0.18);
    if (!fill || fill.type !== 'linear' || !fill.stops || !fill.stops.length) return cA;
    // a gradient along fill.angle (fillPaint), in the part's box
    const v = angleToVector(fill.angle ?? 180), dx = v.x2 - v.x1, dy = v.y2 - v.y1;
    const s = CL.clamp(((0.5 - v.x1) * dx + ((isCap ? 1 : 0) - v.y1) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    const st = fill.stops.map((x) => [CL.clamp(+x.o || 0, 0, 1), x.c]).sort((a, b) => a[0] - b[0]);
    const j = st.findIndex(([o]) => o >= s);
    if (j <= 0) return st[j < 0 ? st.length - 1 : 0][1];
    const [o0, c0] = st[j - 1], [o1, c1] = st[j];
    return CL.color.mix(c0, c1, o1 > o0 ? (s - o0) / (o1 - o0) : 1);
  }
  /** The seam's line on one part, drawn over its colour; none on clear plastic. */
  function seamBand(p, shell, L, isCap, id, defs) {
    if (!p || isClear(p)) return '';
    const h = SEAM_BEVEL * (L.capShell.h + L.baseShell.h), tone = seamTone(seamColour(p, isCap));
    // full at the seam, fading out away from it (the cap's band lies above the seam, the body's below)
    defs.push(`<linearGradient id="${id}" x1="0" y1="${isCap ? 1 : 0}" x2="0" y2="${isCap ? 0 : 1}"><stop offset="0" stop-color="${tone}"/><stop offset="1" stop-color="${tone}" stop-opacity="0"/></linearGradient>`);
    return `<rect x="${CL.round(shell.x, 2)}" y="${CL.round(isCap ? L.seamY - h : L.seamY, 3)}" width="${CL.round(shell.w, 2)}" height="${CL.round(h, 3)}" fill="url(#${id})" pointer-events="none"/>`;
  }

  // small deterministic PRNG so glitter stays put between renders
  function seeded(seedStr) {
    let h = 2166136261;
    for (let i = 0; i < seedStr.length; i++) { h ^= seedStr.charCodeAt(i); h = Math.imul(h, 16777619); }
    return () => { h += 0x6d2b79f5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  function glitter(rect, color, seedKey) {
    const rnd = seeded(`${seedKey}|${color}|${rect.w}x${rect.h}`);
    const area = rect.w * rect.h;
    const px = () => CL.round(rect.x + 3 + rnd() * (rect.w - 6), 2);
    const py = () => CL.round(rect.y + 3 + rnd() * (rect.h - 6), 2);
    const light = CL.color.mix(color, '#ffffff', 0.65);
    // Specks equally strong are one shape: a part has five hundred of them, and a node each (with an opacity
    // of its own) made every frame of a moving lipstick slow
    const layer = (n, fill, speck, faint, strong) => {
      const sets = new Map();
      for (let i = 0; i < n; i++) {
        const d = speck(), o = CL.round(Math.round((faint + rnd() * (strong - faint)) * 20) / 20, 2);
        sets.set(o, (sets.get(o) || '') + d);
      }
      return [...sets].map(([o, d]) => `<path d="${d}" fill="${fill}" fill-opacity="${o}"/>`).join('');
    };
    const dot = (small, more) => () => {
      const x = px(), y = py(), r = CL.round(small + rnd() * more, 2), w = CL.round(r * 2, 2);
      return `M${CL.round(x - r, 2)} ${y}a${r} ${r} 0 1 0 ${w} 0a${r} ${r} 0 1 0 ${-w} 0z`;
    };
    const star = () => {
      const x = px(), y = py(), s = CL.round(1.6 + rnd() * 2.2, 2), n = CL.round(s * 0.22, 2), f = CL.round(s - n, 2);
      return `M${x} ${CL.round(y - s, 2)}l${n} ${f} ${f} ${n} ${-f} ${n} ${-n} ${f} ${-n} ${-f} ${-f} ${-n} ${f} ${-n}z`;
    };
    return layer(area / 55, '#ffffff', dot(0.35, 0.45), 0.25, 0.6) // deep: fine, faint specks
      + layer(area / 160, light, dot(0.7, 0.9), 0.35, 0.75) // between: tinted flakes
      + layer(area / 900, '#ffffff', star, 0.7, 1); // on top: four-point sparkles
  }

  /**
   * Markup + defs for one part's body according to its surface type.
   * `shape(rect, paint, extra)` draws the outline (cap/base path, or a plain rect for print flats).
   * `square`: the container's walls are flat; left out for a print flat, where a metal is its plain colour.
   */
  function surfaceBody(partData, rect, shape, id, isCap, square) {
    const p = partData || {};
    const surface = SURFACES.includes(p.surface) ? p.surface : 'solid';
    const [cA, cB] = fillColors(p.fill);
    const defs = [];
    let m = '';
    // where the blend starts and ends along the part (0 = bottom, 1 = top), set by the gradient slider
    const st = p.fill && p.fill.type === 'linear' && p.fill.stops ? p.fill.stops : null;
    const gA = st ? CL.clamp(+st[0].o || 0, 0, 1) : 0, gB = st ? CL.clamp(st[st.length - 1].o == null ? 1 : +st[st.length - 1].o, 0, 1) : 1;
    const at = (t) => CL.round(gA + (Math.max(gB, gA + 0.01) - gA) * t, 4);
    // the midpoint bends the blend: stops sit evenly along it, each takes the colour of its bent place
    const w = (t) => midWarp(t, p.fill);
    const vGrad = (gid, stops) => defs.push(`<linearGradient id="${gid}" x1="0" y1="1" x2="0" y2="0">${stops}</linearGradient>`);

    if (surface === 'clear') {
      // clear acrylic shell + the tint (or wand) visible inside
      m += shape(rect, '#ffffff', ' fill-opacity="0.42"');
      if (isCap) {
        const w = rect.w * 0.26;
        m += `<rect x="${CL.round(rect.x + (rect.w - w) / 2, 2)}" y="${CL.round(rect.y + rect.h * 0.14, 2)}" width="${CL.round(w, 2)}" height="${CL.round(rect.h * 0.86, 2)}" rx="${CL.round(w / 2, 2)}" fill="${cA}" opacity="0.9"/>`;
      } else {
        const ix = 10, iy = 12;
        m += `<rect x="${rect.x + ix}" y="${rect.y + iy}" width="${rect.w - ix * 2}" height="${rect.h - iy * 2}" rx="${Math.max((rect.r || 8) - 4, 3)}" fill="${cA}" opacity="0.92"/>`;
      }
      m += shape(rect, 'none', ' stroke="#ffffff" stroke-opacity="0.8" stroke-width="2.5"');
    } else if (surface === 'clear-gradient') {
      if ([cA, cB].every((c) => CL.pantone.nearest(c).code === 'Clear')) {
        // plain clear plastic: faint cool tint, so the inside stays visible
        // frosted clear plastic: hides the page behind it, keeps a cool tint and a fine edge
        vGrad(id, `<stop offset="0" stop-color="#dde3ea" stop-opacity="0.5"/><stop offset="1" stop-color="#eef1f4" stop-opacity="0.35"/>`);
        m += shape(rect, '#ffffff', ' fill-opacity="0.72"');
        m += shape(rect, `url(#${id})`);
        m += shape(rect, 'none', ' stroke="#a3acb6" stroke-opacity="0.7" stroke-width="1"');
      } else {
        // the dense end sits on the coloured side; a transparent ("Clear") end fades out in the other end's tint
        const isNone = (c) => CL.pantone.nearest(c).code === 'Clear';
        const flip = isNone(cA) && !isNone(cB);
        const A = flip ? cB : cA, B = isNone(cB) ? cA : cB;
        const oneClear = isNone(cA) !== isNone(cB);
        if (oneClear) {
          // a colour into Transparent: the colour runs towards white, the clear stop's colour
          // (fadeColour), while it clears up along clearFade, the same as the blend bar, the 3D view
          // and the studio render; the clear end is really see-through (the page behind shows), with
          // only a faint milky backing left under the colour
          const k = (t) => (flip ? 1 - w(t) : w(t));
          const dens = (t) => clearFade(k(t));
          vGrad(id, FADE_STEPS.map((t) => `<stop offset="${at(t)}" stop-color="${fadeColour(A, k(t))}" stop-opacity="${CL.round(dens(t), 3)}"/>`).join(''));
          vGrad(id + '-w', FADE_STEPS.map((t) => `<stop offset="${at(t)}" stop-color="#ffffff" stop-opacity="${CL.round(0.04 + 0.3 * dens(t), 3)}"/>`).join(''));
          m += shape(rect, `url(#${id}-w)`);
        } else {
          // two tints in clear plastic: tinted all the way, over an even milky backing
          vGrad(id, FADE_STEPS.map((t) => { const x = w(t); return `<stop offset="${at(t)}" stop-color="${CL.color.mix(A, B, tinted(x, 'turned'))}" stop-opacity="${CL.round(tinted(x, 'left'), 3)}"/>`; }).join(''));
          m += shape(rect, '#ffffff', ' fill-opacity="0.4"');
        }
        m += shape(rect, `url(#${id})`);
        m += shape(rect, 'none', ` stroke="${CL.color.mix(A, '#ffffff', 0.35)}" stroke-opacity="0.45" stroke-width="1.4"`);
      }
    } else if (surface === 'solid-gradient') {
      vGrad(id, FADE_STEPS.map((t) => `<stop offset="${at(t)}" stop-color="${CL.color.mix(cA, cB, solidMix(t, p.fill))}"/>`).join(''));
      m += shape(rect, `url(#${id})`);
    } else if (surface === 'shimmer') {
      vGrad(id, `<stop offset="0" stop-color="${cA}"/><stop offset="1" stop-color="${CL.color.mix(cB, '#ffffff', 0.18)}"/>`);
      m += shape(rect, `url(#${id})`);
      m += glitter(rect, cA, id.replace(/^[^-]+-/, '') + (isCap ? 'cap' : 'base'));
    } else if (square !== undefined && CL.pantone.metalOf(p)) {
      defs.push(`<linearGradient id="${id}">${metalStops(CL.pantone.metalOf(p), square).map(([o, c]) => `<stop offset="${CL.round(o, 4)}" stop-color="${c}"/>`).join('')}</linearGradient>`);
      m += shape(rect, `url(#${id})`);
    } else {
      const f = fillPaint(p.fill, id);
      if (f.def) defs.push(f.def);
      m += shape(rect, f.paint);
    }
    // near-white on a near-white page: a hairline in a deeper tone of its own colour, only where it is that pale
    const pale = (c) => CL.color.luminance(c) > 0.8;
    if (!isClear(p) && (pale(cA) || pale(cB))) {
      const line = (o, c) => `<stop offset="${o}" stop-color="${seamTone(c)}" stop-opacity="${pale(c) ? 0.6 : 0}"/>`;
      vGrad(`${id}-line`, line(0, cA) + line(1, cB));
      m += shape(rect, 'none', ` stroke="url(#${id}-line)" stroke-width="1.6"`);
    }
    return { defs, markup: m };
  }

  /** The 2D drawing: flat colour and artwork only, no shadow and no shading, as the live 3D view shows them. */
  function renderSVG(design, opts = {}) {
    const u = opts.uid || CL.uid('lt');
    const L = CL.models.layout(design.model);
    const P = design.parts;
    const inter = !!opts.interactive;
    const defs = [];

    const square = (L.model.shape || L.model.silhouette) === 'square';
    const sCap = surfaceBody(P.cap, L.capShell, partShape, `${u}-f-cap`, true, square);
    const sBase = surfaceBody(P.base, L.baseShell, partShape, `${u}-f-base`, false, square);
    defs.push(...sCap.defs, ...sBase.defs);

    // Exact shape clip paths + Safe Zone clip paths
    defs.push(`<clipPath id="${u}-clip-cap">${partShape(L.capShell, '#000')}</clipPath>`);
    defs.push(`<clipPath id="${u}-clip-base">${partShape(L.baseShell, '#000')}</clipPath>`);
    defs.push(`<clipPath id="${u}-safe-cap"><rect x="${L.cap.safe.x}" y="${L.cap.safe.y}" width="${L.cap.safe.w}" height="${L.cap.safe.h}" rx="4"/></clipPath>`);
    defs.push(`<clipPath id="${u}-safe-base"><rect x="${L.base.safe.x}" y="${L.base.safe.y}" width="${L.base.safe.w}" height="${L.base.safe.h}" rx="4"/></clipPath>`);
    const layersOf = (part) => (design.layers || []).filter((l) => l.part === part).map((l) => layerMarkup(l, L[part], inter, opts.imageSrc)).join('');
    /** Artwork on a part is cut at the dashed safe zone, also when it was sized by hand. */
    const artwork = (part) => `<g clip-path="url(#${u}-safe-${part})"${inter ? ` data-layers="${part}"` : ''}>${layersOf(part)}</g>`;

    let body = '';
    if (opts.background) {
      body += `<rect x="-1000" y="-1000" width="3000" height="3000" fill="${opts.background}"/>`;
    }

    // Inside of clear parts, drawn after the real thick-walled acrylic tubes: a round bore,
    // a smooth threaded neck with a white wiper, a clear rod and a white applicator.
    // Only in the "inside" view (opts.inside); the default view shows the shell alone.
    const n2 = (v) => CL.round(v, 2);
    let innerBase = '', innerCap = '';
    // the lip colour filling the body's cavity (the Lip colour chip in the Studio), seen in both views:
    // through clear plastic, and through a colour that fades into Transparent where that has
    // cleared (the body's colour is drawn over it, see `tinted` below)
    const prod = isClear(P.base) && P.base.product && P.base.product.color;
    const k = L.scale, cx = L.scene.cx, M = L.model, yOf = (z) => L.scene.ground - z * k;
    const edge = 'stroke="#a9b2bc" stroke-width=".7"';
    const glint = (x, y0, y1, o = 0.9) => `<line x1="${n2(x)}" y1="${n2(y0)}" x2="${n2(x)}" y2="${n2(y1)}" stroke="#fff" stroke-width="1.4" stroke-opacity="${o}" stroke-linecap="round"/>`;
    // R09: the lip colour fills the reservoir, drawn from its profile (a straight bore, or CL-SC01's wide well under a narrow neck)
    const cz0 = Math.min(...M.cavity.map((p) => p[0]));
    const cavPath = (() => {
      const pts = M.cavity.map(([z, r]) => [cx + r * k, yOf(z)]);
      const side = pts.map(([x, y]) => `${n2(x)},${n2(y)}`);
      const back = pts.slice().reverse().map(([x, y]) => `${n2(2 * cx - x)},${n2(y)}`);
      return `M${n2(cx)},${n2(yOf(cz0))} L${side.join(' L')} L${back.join(' L')} Z`;
    })();
    const cavity = prod
      ? `<path d="${cavPath}" fill="${prod}"/>`
        + `<path d="${cavPath}" fill="none" stroke="#ffffff" stroke-opacity=".45" stroke-width="1" stroke-linejoin="round"/>`
      : '';
    if (prod && !opts.inside) innerBase = cavity;
    if (opts.inside) {
      const N = L.neckBox, W = L.wand, F = L.foot, S = L.capShell;
      // neck with smooth thread lines, a white wiper on top
      const neckColour = isClear(P.base) ? 'fill="#f1f4f7"' : `fill="${fillColors(P.base && P.base.fill)[1]}"`;
      const threadTop = N.y + 1.6 * k, threadBot = Math.min(L.seamY - 1.2 * k, N.y + N.h);
      let threads = '';
      for (let i = 0; i < 4; i++) {
        const y = threadTop + ((threadBot - threadTop) * i) / 3;
        threads += `<line x1="${n2(N.x + 0.6)}" y1="${n2(y)}" x2="${n2(N.x + N.w - 0.6)}" y2="${n2(y)}" stroke="#b6bec7" stroke-width=".7"/>`;
      }
      const wiperW = N.w * 0.8;
      const neck = `<rect x="${n2(N.x)}" y="${n2(N.y)}" width="${n2(N.w)}" height="${n2(N.h)}" rx="${n2(0.8 * k)}" ${neckColour} ${edge}/>${threads}`
        + `<rect x="${n2(cx - wiperW / 2)}" y="${n2(N.y - 0.3 * k)}" width="${n2(wiperW)}" height="${n2(2.6 * k)}" rx="${n2(0.6 * k)}" fill="#fff" stroke="#c4cad1" stroke-width=".6"/>`;
      // clear rod with a fine glint, white applicator at its tip
      const rod = `<rect x="${n2(W.x)}" y="${n2(W.y)}" width="${n2(W.w)}" height="${n2(W.h)}" rx="${n2(W.w / 2)}" fill="#fff" fill-opacity="${prod ? '.28' : '.6'}" ${edge}/>`
        + glint(W.x + W.w * 0.35, W.y + 2, W.y + W.h - 2, 0.95);
      const tip = `<ellipse cx="${F.cx}" cy="${n2(F.cy)}" rx="${n2(F.rx)}" ry="${n2(F.ry)}" fill="${prod ? CL.color.mix(prod, '#ffffff', 0.35) : '#fdfdfc'}" stroke="#cfc9bf" stroke-width=".6"/>`;
      // cap: a slim plug hangs from the ceiling and holds the top of the rod
      const plugW = Math.max(W.w * 2.4, N.w * 0.5), plugTop = S.y + 2.4 * k, plugBot = Math.min(W.y + 3 * k, N.y - 0.4 * k);
      const plug = `<rect x="${n2(cx - plugW / 2)}" y="${n2(plugTop)}" width="${n2(plugW)}" height="${n2(Math.max(plugBot - plugTop, 2))}" rx="${n2(0.8 * k)}" fill="#f6f8fa" fill-opacity=".85" ${edge}/>`
        + glint(cx - plugW * 0.25, plugTop + 3, plugBot - 3, 0.8);
      // filled with lip colour, the wand is hidden in it (only its top shows in the neck)
      if (isClear(P.base)) innerBase = prod ? rod + tip + cavity + neck : cavity + neck + rod + tip;
      if (isClear(P.cap)) innerCap = neck + rod + plug;
    }

    // 1. Base (Thân son)
    const baseAttr = inter ? ` data-part="base" class="cl-part"` : '';
    body += `<g${baseAttr} clip-path="url(#${u}-clip-base)">`;
    // tinted clear plastic sits over what is inside it; plain clear shows the inside on top
    const tinted = (p) => isClear(p) && !fillColors(p.fill).every((c) => CL.pantone.nearest(c).code === 'Clear');
    body += tinted(P.base) ? innerBase + sBase.markup : sBase.markup + innerBase;
    body += seamBand(P.base, L.baseShell, L, false, `${u}-seam-base`, defs);
    body += `</g>`;

    // Artwork on Base (Strictly inside Safe Zone)
    body += artwork('base');

    // 2. Cap (Nắp son)
    const capAttr = inter ? ` data-part="cap" class="cl-part"` : '';
    body += `<g${capAttr} clip-path="url(#${u}-clip-cap)">`;
    body += tinted(P.cap) ? innerCap + sCap.markup : sCap.markup + innerCap;
    body += seamBand(P.cap, L.capShell, L, true, `${u}-seam-cap`, defs);
    body += `</g>`;

    // Artwork on Cap (Strictly inside Safe Zone)
    body += artwork('cap');

    // Optional Safe Zone visual guide frame when editing Text or Logo
    if (opts.showSafeZone) {
      const sf = opts.showSafeZone === 'cap' ? L.cap.safe : L.base.safe;
      body += `<rect x="${sf.x}" y="${sf.y}" width="${sf.w}" height="${sf.h}" rx="4" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="1" stroke-dasharray="4 3" pointer-events="none"/>`;
      body += `<rect x="${sf.x}" y="${sf.y}" width="${sf.w}" height="${sf.h}" rx="4" fill="none" stroke="rgba(0,0,0,0.35)" stroke-width="1" stroke-dasharray="4 3" stroke-dashoffset="3.5" pointer-events="none"/>`;
    }

    // Vector die-line: hairline outline paths of cap & base for AI / CAD (Settings → Vector Outline)
    if (opts.dieline) {
      const cut = ` stroke="#ec008c" stroke-width="0.5" vector-effect="non-scaling-stroke"`;
      body += `<g id="dieline" pointer-events="none">${partShape(L.capShell, 'none', cut)}${partShape(L.baseShell, 'none', cut)}</g>`;
    }

    const vb = opts.viewBox || `0 0 ${L.scene.w} ${L.scene.h}`;
    const size = (opts.width ? ` width="${opts.width}"` : '') + (opts.height ? ` height="${opts.height}"` : '');
    const style = opts.fontCSS ? `<style>${opts.fontCSS}</style>` : '';

    return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${vb}"${size} preserveAspectRatio="${opts.preserveAspectRatio || 'xMidYMid meet'}">${style}<defs>${defs.join('')}</defs>${body}</svg>`;
  }

  function renderPartFlat(design, part, opts = {}) {
    const u = opts.uid || CL.uid('p');
    const L = CL.models.layout(design.model);
    const r = L[part]; // printable area only
    const flatRect = (rr, paint, extra = '') => `<rect x="${rr.x}" y="${rr.y}" width="${rr.w}" height="${rr.h}" fill="${paint}"${extra}/>`;
    const P = design.parts || {};
    const s = surfaceBody(P[part], r, flatRect, `${u}-f`, part === 'cap');
    const layers = (design.layers || []).filter((l) => l.part === part).map((l) => layerMarkup(l, r, false)).join('');
    const scale = opts.scale || 4;
    const style = opts.fontCSS ? `<style>${opts.fontCSS}</style>` : '';

    return {
      svg: `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${r.x} ${r.y} ${r.w} ${r.h}" width="${r.w * scale}" height="${r.h * scale}">${style}<defs>${s.defs.join('')}</defs>${opts.layersOnly ? '' : s.markup}${layers}</svg>`,
      w: r.w * scale,
      h: r.h * scale,
      rect: r,
    };
  }

  /** renderSVG with a viewBox cropped tight around the tube (the scene itself has lots of empty space). */
  function renderTight(design, opts = {}) {
    const L = CL.models.layout(design.model);
    const padX = 34, padTop = 10, padBottom = 22;
    const S = L.capShell, B = L.baseShell;
    const x = B.x - padX;
    const y = S.y - padTop;
    const vw = B.w + padX * 2;
    const vh = (B.y + B.h) - S.y + padTop + padBottom;
    const w = opts.width || 160;
    return renderSVG(design, Object.assign({}, opts, {
      width: w,
      height: Math.round((w * vh) / vw),
      viewBox: `${x} ${y} ${vw} ${vh}`,
    }));
  }

  /** Very light background tint derived from a design's body colour. */
  function tintOf(design, amount = 0.9) {
    const f = design && design.parts && design.parts.base && design.parts.base.fill;
    const c = f ? (f.type === 'linear' ? (f.stops && f.stops[0] && f.stops[0].c) : f.color) : null;
    // Near-white bodies would vanish on a white page — fall back to a warm neutral.
    if (!c || CL.color.luminance(c) > 0.86) return '#f1eeea';
    return CL.color.mix(c, '#ffffff', amount);
  }

  /** How large a text is drawn (its own size, or what fits), in the drawing's units. */
  const textSize = (lyr, rect) => textLayout(lyr.text, rect, lyr.rotation, lyr.free).size;

  CL.render = {
    renderSVG,
    textSize,
    blendOf,
    renderTight,
    tintOf,
    renderPartFlat,
    isClear,
    layerTransform,
    textInk,
    lineSpans,
    fontOf,
    clearFade,
    clearedGLSL,
    CLEAR_INK,
    fadeColour,
    SEAM_BEVEL,
    SEAM_TONE,
    SEAM_FLOOR,
    FADE_STEPS,
    midOf,
    midPow,
    midWarp,
    solidMix,
    softGLSL,
    metalCSS,
    metalStops,
    metalTones,
    METAL_BOW,
    METAL_GLSL,
  };
})(window.CL);
