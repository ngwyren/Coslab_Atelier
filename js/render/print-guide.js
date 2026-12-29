/* ==========================================================
   COSLAB — the print guideline: the page of the production PDF the printer works from
   One sheet, 480 × 270 mm, everything on it 1:1: what is moulded and printed in which colour, the lipstick from the
   front and the back, where colour fades, cap and body laid out flat, the lettering and logos in their place, and
   the area they keep to. In the layout of COSLAB's own print guidelines, in Korean (for the factory), English or Vietnamese.
   CL.printGuide.canvas(design, fonts, dpi, lang) → the sheet as a picture (the export dialog's preview)
   CL.printGuide.addTo(pdf, design, fonts, dpi, lang) → the sheet as a page of a jsPDF (unit mm): lines and words are vectors
   Both are drawn by sheet() on a small pen: rect, line, path, words, picture; all in mm.
   ========================================================== */
(function (CL) {
  const W = 480, H = 270, LEFT = 22, RIGHT = 458, OVER = 103.4, FOOT = 249; // the content's edges; the rules over and under the five groups
  const PT = 25.4 / 72, HAIR = 0.24 * PT;
  const DARK = '#3c3c3b', GREY = '#5f5f5e', RULE = '#b9b9b8', PINK = '#ec4b9b', CYAN = '#00aeef';
  const GAP = 8; // between cap and body laid out flat: only so they read as two
  const SANS = "'Plus Jakarta Sans', 'Noto Sans KR', sans-serif";
  const PRINT = "Helvetica, Arial, 'Noto Sans KR', 'Malgun Gothic', sans-serif"; // Korean beside a PDF's own letters
  const mm = (v) => v.toFixed(2);
  /* The sheet's words. A Pantone code is the same everywhere; what is no Pantone goes by its code here. */
  const LANGS = ['ko', 'en', 'vi'];
  const WORDS = {
    title: ['인쇄 가이드', 'PRINT GUIDE', 'HƯỚNG DẪN IN'],
    cap: ['캡', 'Cap', 'Nắp'], base: ['바디', 'Body', 'Thân'],
    moulded: ['사출 색상', 'Injection molding color', 'Màu ép nhựa'], printed: ['인쇄 색상', 'Print color', 'Màu in'],
    cyan: ['도면에는 하늘색으로 표시', 'Shown in cyan on this sheet', 'Trên bản vẽ tô màu xanh da trời'],
    gradation: ['그라데이션', 'Gradation', 'Chuyển màu'], width: ['전개 폭', 'Flat width', 'Bề ngang trải'],
    round: ['원형', 'Round', 'Tròn'], square: ['사각', 'Square', 'Vuông'], none: ['없음', 'None', 'Không có'],
    top: ['상단', 'Top:', 'Trên:'], bottom: ['하단', 'Bottom:', 'Dưới:'],
    solid: ['단색', 'Solid', 'Một màu'], clear: ['투명', 'Clear', 'Trong suốt'], plated: ['도금', 'Plated', 'Mạ'],
    looks: ['완성 모습', 'Front & back', 'Mặt trước, sau'], colours: ['색상 전개도', 'Color layout', 'Trải màu'],
    prints: ['인쇄 전개도', 'Print layout', 'Trải hình in'], area: ['권장 인쇄 영역', 'Proposed print area', 'Vùng in đề xuất'],
    front: ['앞면', 'Front', 'Trước'], back: ['뒷면', 'Back', 'Sau'], left: ['좌측', 'Left', 'Trái'], right: ['우측', 'Right', 'Phải'],
    crosses: ['십자 표시는 위치 맞춤용, 인쇄하지 않음', 'Crosses are for alignment only, not printed', 'Dấu cộng chỉ để căn vị trí, không in'],
    picture: ['이미지 원본 색상', 'Picture, in its own colors', 'Hình, giữ màu gốc'],
    Clear: ['투명', 'Transparent', 'Trong suốt'], White: ['백색 플라스틱', 'White plastic', 'Nhựa trắng'],
    'Opaque White': ['백색 (Opaque White)', 'Opaque White', 'Trắng (Opaque White)'],
    Gold: ['골드 도금', 'Gold plating', 'Mạ vàng'], Copper: ['구리 도금', 'Copper plating', 'Mạ đồng'], Silver: ['실버 도금', 'Silver plating', 'Mạ bạc'],
  };
  const wordsIn = (lang) => { const i = Math.max(0, LANGS.indexOf(lang)); return (key) => (WORDS[key] || [])[i]; };
  const ruler = document.createElement('canvas').getContext('2d');
  const lengthOf = (face, s, size) => { ruler.font = `400 100px ${face}`; return (ruler.measureText(s).width * size * PT) / 100; };

  /** The outline of a part (models.js, capShell / baseShell) in mm: [['M', x, y], ['L', …], ['Q', cx, cy, x, y]], x from the middle, y from the top of the lipstick. */
  function outline(shell, L) {
    const at = (x, y) => [(x - L.scene.cx) / L.scale, (y - L.capShell.y) / L.scale];
    return shell.d.replace(/Z/, '').trim().split(/(?=[MLQ])/).map((s) => {
      const n = s.slice(1).trim().split(/[\s,]+/).map(Number), out = [s[0]];
      for (let i = 0; i < n.length; i += 2) out.push(...at(n[i], n[i + 1]));
      return out;
    });
  }

  function canvasPen(ctx, face = SANS) {
    const paint = ({ fill, stroke, lw = HAIR, dash }) => {
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.setLineDash(dash || []); ctx.stroke(); }
    };
    return {
      rect(x, y, w, h, o) { ctx.beginPath(); ctx.rect(x, y, w, h); paint(o); },
      line(x1, y1, x2, y2, o) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); paint(o); },
      circle(x, y, r, o) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); paint(o); },
      path(d, x, y, o) {
        ctx.beginPath();
        d.forEach(([k, ...n]) => { const p = n.map((v, i) => v + (i % 2 ? y : x)); if (k === 'M') ctx.moveTo(...p); else if (k === 'L') ctx.lineTo(...p); else ctx.quadraticCurveTo(...p); });
        ctx.closePath();
        paint(o);
      },
      words(s, x, y, { size = 9, bold, color = DARK, align = 'left' } = {}) {
        ctx.font = `${bold ? 700 : 400} ${size * PT}px ${face}`;
        ctx.fillStyle = color;
        ctx.textAlign = align;
        ctx.fillText(s, x, y);
      },
      picture(c, x, y, w, h) { ctx.drawImage(c, x, y, w, h); },
    };
  }

  function pdfPen(pdf) {
    const paint = ({ fill, stroke, lw = HAIR, dash }) => {
      if (fill) pdf.setFillColor(fill);
      if (stroke) { pdf.setDrawColor(stroke); pdf.setLineWidth(lw); pdf.setLineDashPattern(dash || [], 0); }
      return fill && stroke ? 'FD' : fill ? 'F' : 'S';
    };
    const pen = {
      rect(x, y, w, h, o) { pdf.rect(x, y, w, h, paint(o)); },
      line(x1, y1, x2, y2, o) { paint(o); pdf.line(x1, y1, x2, y2); },
      circle(x, y, r, o) { pdf.circle(x, y, r, paint(o)); },
      path(d, x, y, o) {
        const how = paint(o);
        let a = [0, 0];
        d.forEach(([k, ...n]) => {
          const p = n.map((v, i) => v + (i % 2 ? y : x)), end = p.slice(-2);
          if (k === 'M') pdf.moveTo(...p);
          else if (k === 'L') pdf.lineTo(...p);
          else { // a PDF knows cubic curves only
            const c = [p[0], p[1]], by = (q) => [q[0] + ((c[0] - q[0]) * 2) / 3, q[1] + ((c[1] - q[1]) * 2) / 3];
            pdf.curveTo(...by(a), ...by(end), ...end);
          }
          a = end;
        });
        pdf.close();
        if (how === 'S') pdf.stroke(); else if (how === 'F') pdf.fill(); else pdf.fillStroke();
      },
      words(s, x, y, o = {}) {
        const { size = 9, bold, color = DARK, align = 'left' } = o;
        if (s[0] === 'π') { // from the PDF's own Greek face
          pdf.setFont('symbol', 'normal');
          pdf.setFontSize(size);
          pdf.setTextColor(color);
          pdf.text('p', x, y);
          pen.words(s.slice(1), x + size * PT * 0.55, y, o);
          return;
        }
        if (/[^\x20-\xff]/.test(s)) { // letters the PDF's own face has not (Vietnamese, Korean): as a picture
          const k = 600 / 25.4, c = document.createElement('canvas'), ctx = c.getContext('2d'), font = `${bold ? 700 : 400} ${size * PT}px ${PRINT}`;
          ctx.font = font;
          const w = ctx.measureText(s).width + 1, h = size * PT * 1.6;
          c.width = Math.ceil(w * k); c.height = Math.ceil(h * k);
          ctx.scale(k, k);
          canvasPen(ctx, PRINT).words(s, 0.5, size * PT * 1.2, { size, bold, color });
          pen.picture(c, x - 0.5 - (align === 'right' ? w - 1 : align === 'center' ? (w - 1) / 2 : 0), y - size * PT * 1.2, w, h);
          return;
        }
        pdf.setFont('helvetica', bold ? 'bold' : 'normal');
        pdf.setFontSize(size);
        pdf.setTextColor(color);
        pdf.text(s, x, y, { align });
      },
      picture(c, x, y, w, h) { pdf.addImage(c.toDataURL('image/png'), 'PNG', x, y, w, h, undefined, 'FAST'); },
    };
    return pen;
  }

  const see = (c) => { const n = parseInt(String(c || '#000').slice(1), 16); return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255); };
  /** A picture of a design that is white all over, as its shape in cyan (an address); null when it has any other colour. */
  async function whiteToCyan({ src, w, h = w }) {
    const img = await new Promise((done) => { const im = new Image(); im.onload = () => done(im); im.onerror = () => done(null); im.src = src; });
    if (!img) return null;
    const c = document.createElement('canvas'), k = 1200 / Math.max(w, h);
    c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, c.width, c.height);
    const px = g.getImageData(0, 0, c.width, c.height).data;
    for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 128 && 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2] <= 235) return null;
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = CYAN;
    g.fillRect(0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  }

  /** What the sheet says and shows, made once for either pen. dpi: of its pictures at 1:1. */
  async function read(design, fonts, dpi, lang) {
    const say = wordsIn(lang);
    await CL.fonts.forWords(Object.keys(WORDS).map(say).join(''));
    const L = CL.models.layout(design.model), m = L.model, X = CL.exporter, k = dpi / 25.4 / L.scale; // canvas px to a unit of the drawing
    const plain = Object.assign(CL.clone(design), { layers: [] });
    const S = L.capShell, B = L.baseShell, box = `${B.x} ${S.y} ${B.w} ${B.y + B.h - S.y}`;
    const tube = (d) => X.rasterize(CL.render.renderSVG(d, { fontCSS: fonts, viewBox: box, width: B.w * k, height: (B.y + B.h - S.y) * k }), B.w * k, (B.y + B.h - S.y) * k);
    // where colour fades: pink, as strong as the colour is there
    const map = CL.clone(plain);
    Object.values(map.parts).forEach((p) => {
      const blend = CL.render.blendOf(p);
      if (!blend) { p.surface = 'solid'; p.fill = { type: 'solid', color: '#ffffff' }; return; }
      delete p.product;
      if (blend.tint) { p.fill = JSON.parse(JSON.stringify(p.fill), (key, v) => (key === 'c' || key === 'color' ? PINK : key === 'pantone' ? undefined : v)); return; }
      p.surface = 'solid-gradient';
      p.fill.stops.forEach((s, i, all) => { s.c = CL.color.mix('#ffffff', PINK, CL.clamp((i ? blend.marks[2].pct : blend.marks[0].pct) / 100, 0, 1)); delete s.pantone; });
    });
    // white ink would not show on white paper: it is drawn cyan
    const art = CL.clone(design);
    let white = false;
    const ink = (o, key) => { if (o && o[key] && o[key] !== 'none' && see(o[key]) > 235) { o[key] = CYAN; delete o.pantone; white = true; } };
    for (const l of art.layers || []) {
      ink(l.text, 'color'); ink(l.shape, 'fill'); ink(l.shape, 'stroke');
      const cyan = l.image && l.visible !== false && await whiteToCyan(l.image);
      if (cyan) { l.image.src = cyan; white = true; }
    }
    const flat = (d, p, o) => X.renderFlatCanvas(d, p, Object.assign({ scale: k, fonts }, o)).then((f) => f.canvas);
    const name = (s, how) => { const p = CL.pantone.of({ color: s.c, pantone: s.pantone }, how); return say(p.code) || CL.pantone.label(p, true); };
    const inks = [];
    (design.layers || []).filter((l) => l.visible !== false).forEach((l) => {
      const c = l.type === 'text' ? l.text : l.type === 'image' ? l.image && l.image.ink : l.shape && { color: l.shape.fill !== 'none' ? l.shape.fill : l.shape.stroke };
      const says = c && c.color ? name({ c: c.color, pantone: c.pantone }, { ink: true }) : say('picture');
      if (!inks.some((i) => i.says === says)) inks.push({ says, color: !c || !c.color ? '#ffffff' : see(c.color) > 235 ? CYAN : c.color });
    });
    // its colours from the top down, one when it is the same all over (a blend's stops go from the bottom up)
    const colours = ({ fill }) => (fill.type === 'linear' ? fill.stops.slice().reverse() : [{ c: fill.color, pantone: fill.pantone }]).filter((s, i, all) => all.findIndex((o) => o.c === s.c) === i);
    const told = (part) => { const n = colours(part).map((s) => name(s)); return n.length > 1 ? `${say('top')} ${n[0]}  →  ${say('bottom')} ${n[n.length - 1]}` : n[0]; };
    const kind = (part) => say(CL.pantone.metalOf(part) ? 'plated' : name(colours(part)[0]) === say('Clear') ? 'clear' : 'solid');
    const part = (id, shell, top, h, area) => ({
      id, top, h, line: outline(shell, L), fade: CL.render.blendOf(design.parts[id]), chips: colours(design.parts[id]).map((s) => s.c), says: told(design.parts[id]), kind: kind(design.parts[id]),
      off: top + h - area[1], // from its upper edge down to the printable part of it
      art: { x: (L[id].safe.x - L[id].x) / L.scale, y: (L[id].safe.y - L[id].y) / L.scale, w: L[id].safe.w / L.scale, h: L[id].safe.h / L.scale },
      area: { w: L[id].w / L.scale, h: L[id].h / L.scale },
    });
    const parts = [part('cap', S, m.seam, m.h - m.seam, m.artCap), part('base', B, 0, m.seam, m.artBody)];
    for (const p of parts) {
      p.colour = await flat(plain, p.id);
      if (p.fade) Object.assign(p.fade, { from: name(p.fade.from), to: name(p.fade.to) });
      p.print = await X.renderArtCanvas(art, p.id, { scale: k, fonts });
    }
    const key = document.createElement('canvas'), kx = key.getContext('2d'), run = kx.createLinearGradient(0, 0, 0, 160); // what the pink stands for
    key.width = key.height = 160;
    run.addColorStop(0, '#ffffff'); run.addColorStop(1, PINK);
    kx.fillStyle = run;
    kx.fillRect(0, 0, 160, 160);
    return { say, lang, m, parts, inks, white, key, front: await tube(design), back: await tube(plain), pink: await tube(map), name: design.name || '' };
  }

  function sheet(pen, d, face) {
    const { say, m, parts, inks } = d, round = m.shape === 'round', strip = round ? Math.PI * m.w : 4 * m.w;
    const FRONT = say('front'), BACK = say('back');
    const faces = round ? [[FRONT, strip / 4], [BACK, (strip * 3) / 4]] : [say('left'), FRONT, say('right'), BACK].map((n, i) => [n, (i + 0.5) * m.w]);
    const front = faces.find(([n]) => n === FRONT)[1];
    const code = m.name, size = `${round ? `Ø${mm(m.w)}` : `${mm(m.w)} × ${mm(m.w)}`} × ${mm(m.h)} mm`;
    pen.rect(0, 0, W, H, { fill: '#ffffff' });

    /* ---- the title block, 288 × 72 ---- */
    const x0 = (W - 288) / 2, y0 = 14, half = x0 + 144;
    pen.rect(x0, y0, 288, 16, { fill: DARK });
    const top = (s, x, o) => pen.words(s, x, y0 + 9.6, Object.assign({ size: 11, color: '#ffffff' }, o));
    top('COSLAB', x0 + 7.5, { bold: true, size: 14 });
    pen.line(x0 + 33.5, y0 + 5, x0 + 33.5, y0 + 11, { stroke: '#8a8a89' });
    top(code, x0 + 39, { size: 14 });
    top(say('title'), half, { align: 'center', size: 11 });
    top('1:1   /   mm', x0 + 242, { align: 'right', size: 10 });
    pen.line(x0 + 248.5, y0 + 5, x0 + 248.5, y0 + 11, { stroke: '#8a8a89' });
    const now = new Date(), two = (v) => String(v).padStart(2, '0');
    const date = [now.getFullYear(), two(now.getMonth() + 1), two(now.getDate())]; // as each language writes it
    top((d.lang === 'ko' ? date : date.reverse()).join('.'), x0 + 280.5, { align: 'right', size: 10 });
    pen.line(x0, y0 + 44, x0 + 288, y0 + 44, { stroke: RULE });
    pen.line(half, y0 + 16, half, y0 + 72, { stroke: RULE });
    pen.rect(x0, y0, 288, 72, { stroke: DARK });
    // a cell's words stand beside its 14 mm swatch, on the same lines as its neighbour's (`rows`: the most lines in that row)
    const cell = (x, y, title, lines, rows) => {
      const first = y + (rows > 1 ? 10.4 : 12.8);
      pen.words(title, x + 27.5, first, { size: 12.5, bold: true });
      lines.forEach((l, i) => [].concat(l).forEach((s, col, all) => pen.words(s, x + 27.5 + (all.length > 1 ? col * 11 : 0), first + 5.6 + i * 5.2, { size: 9.5, color: GREY })));
    };
    const [cap, body] = parts, same = cap.says === body.says;
    const moulded = same ? [cap.says] : parts.map((p) => [say(p.id), p.says]);
    // the colours at full strength, in the order they are named (where they fade is told under it); every one a patch of its own
    (same ? [cap] : parts).forEach((p, i) => {
      const w = (14 - 0.8 * (p.chips.length - 1)) / p.chips.length;
      p.chips.forEach((c, n) => pen.rect(x0 + 7.5 + n * (w + 0.8), y0 + 23 + i * 7.4, w, same ? 14 : 6.6, { fill: c, stroke: RULE }));
    });
    // one ink a line, three a line when there are more than two
    const shown = inks.slice(0, 6), a = inks.length > 2 ? 3 : 1, row = (from) => shown.slice(from, from + a).map((i) => i.says).join('  /  ');
    const printed = inks.length ? [row(0), row(a) + (inks.length > 6 ? `  /  + ${inks.length - 6}` : '')].filter(Boolean) : [say('none')];
    if (d.white) printed.push(say('cyan'));
    const rows = Math.max(moulded.length, printed.length);
    cell(x0, y0 + 16, say('moulded'), moulded, rows);
    cell(half, y0 + 16, say('printed'), printed, rows);
    shown.forEach((i, n) => pen.rect(half + 7.5, y0 + 23 + (n * 14) / shown.length, 14, 14 / shown.length, { fill: i.color }));
    pen.rect(half + 7.5, y0 + 23, 14, 14, { stroke: RULE });
    // what is at 0 % and which colour is 100 %, always in that order
    const fades = parts.some((p) => p.fade), tall = fades ? 2 : 1;
    cell(x0, y0 + 44, say('gradation'), fades ? parts.map(({ id, fade, kind }) => {
      if (!fade) return [say(id), kind];
      const ends = fade.marks.map((k) => k.pct), most = Math.max(...ends), least = Math.min(...ends);
      return [say(id), fade.from === fade.to ? `${least}%  →  ${most}%  ${fade.from}` : `${least}%  ${fade.to}  →  ${most}%  ${fade.from}`];
    }) : [say('none')], tall);
    if (fades) pen.picture(d.key, x0 + 7.5, y0 + 51, 14, 14);
    pen.rect(x0 + 7.5, y0 + 51, 14, 14, { stroke: RULE });
    if (fades) { pen.words('0%', x0 + 14.5, y0 + 54.6, { size: 7, bold: true, align: 'center' }); pen.words('100%', x0 + 14.5, y0 + 63.6, { size: 7, bold: true, align: 'center', color: '#ffffff' }); }
    cell(half, y0 + 44, say('width'), [`${say(round ? 'round' : 'square')}  ${round ? 'π' : 4} × ${mm(m.w)} = ${mm(strip)} mm`], tall);
    if (round) { pen.circle(half + 14.5, y0 + 58, 7, { stroke: DARK }); pen.line(half + 7.5, y0 + 58, half + 21.5, y0 + 58, { stroke: DARK }); }
    else { pen.rect(half + 7.5, y0 + 51, 14, 14, { stroke: DARK }); pen.line(half + 10.5, y0 + 58, half + 18.5, y0 + 58, { stroke: DARK }); pen.line(half + 14.5, y0 + 54, half + 14.5, y0 + 62, { stroke: DARK }); }

    /* ---- five groups at their true size, the room between them even ---- */
    const widths = [2 * m.w + 11, m.w, strip, strip, round ? strip : 2 * m.w + 11];
    const room = (RIGHT - LEFT - widths.reduce((a, b) => a + b)) / 4, xs = [];
    widths.reduce((x, w, i) => { xs[i] = x; return x + w + room; }, LEFT);
    ['looks', 'gradation', 'colours', 'prints', 'area'].forEach((key, i) => pen.words(say(key), xs[i] + widths[i] / 2, OVER - 4.6, { size: 12, bold: true, align: 'center' }));
    pen.line(LEFT, OVER, RIGHT, OVER, { stroke: RULE });
    // every group stands on one line and its body starts at one height; measures share a line over them, names one under
    // them; all of it (10.6 mm over the flats, 8 under) in the middle between the rules
    const flatTop = (OVER + FOOT - m.h - GAP + 2.6) / 2, tubeTop = flatTop + GAP, under = tubeTop + m.h + 8, sizes = flatTop - 5.5;
    const yOf = (p) => flatTop + (p === cap ? 0 : cap.h + GAP);
    const label = (s, x) => pen.words(s, x, under, { size: 9, align: 'center', bold: true, color: GREY });
    const tip = (x, y, dx, dy) => pen.path([['M', 0, 0], ['L', dx * 1.6 - dy * 0.4, dy * 1.6 - dx * 0.4], ['L', dx * 1.6 + dy * 0.4, dy * 1.6 + dx * 0.4]], x, y, { fill: DARK });
    const across = (x, w, y, s = mm(w)) => { pen.line(x, y, x + w, y, { stroke: DARK }); tip(x, y, 1, 0); tip(x + w, y, -1, 0); pen.words(s, x + w / 2, y - 2.4, { size: 9, bold: true, align: 'center' }); };
    const down = (x, y, h) => { pen.line(x, y, x, y + h, { stroke: DARK }); tip(x, y, 0, 1); tip(x, y + h, 0, -1); pen.words(mm(h), x - 2.2, y + h / 2 + 1.2, { size: 9, bold: true, align: 'right' }); };
    const tube = (pic, x) => { pen.picture(pic, x, tubeTop, m.w, m.h); parts.forEach((p) => pen.path(p.line, x + m.w / 2, tubeTop, { stroke: DARK })); };
    // crosses at the same places on both flats, for the factory to lay print and colour over each other by; not printed.
    // As in the sample guidelines: 3 mm, every 5 mm down, each other row half a step on
    const crosses = (x, stroke) => parts.forEach((p) => {
      const w = round ? strip : m.w, n = Math.round(w / 6.6), step = w / n, lines = Math.floor((p.h - 5) / 5) + 1, first = yOf(p) + (p.h - (lines - 1) * 5) / 2;
      for (let from = x; from < x + strip - 1; from += w) {
        for (let r = 0; r < lines; r++) {
          for (let i = 0; i < n - (r % 2); i++) {
            const at = from + (i + (r % 2 ? 1 : 0.5)) * step, y = first + r * 5;
            pen.line(at - 1.5, y, at + 1.5, y, { stroke }); pen.line(at, y - 1.5, at, y + 1.5, { stroke });
          }
        }
      }
    });
    // small marks at the middle of a face, over and under each flat
    const marks = (x) => parts.forEach((p) => (round ? faces : []).forEach(([, at]) => [yOf(p) - 2.4, yOf(p) + p.h + 0.8].forEach((y) => pen.line(x + at, y, x + at, y + 1.6, { stroke: DARK }))));

    tube(d.front, xs[0]); tube(d.back, xs[0] + m.w + 11);
    label(FRONT, xs[0] + m.w / 2); label(BACK, xs[0] + m.w * 1.5 + 11);

    tube(d.pink, xs[1]);
    parts.forEach((p) => {
      if (p.fade) return;
      pen.words(p.kind, xs[1] + m.w / 2, tubeTop + (p === cap ? 0 : cap.h) + p.h / 2 + 1, { size: 9, bold: true, align: 'center', color: GREY });
    });
    // the same heights on the lipstick: a line across, and how much colour is left there
    parts.forEach((p) => p.fade && p.fade.marks.forEach(({ pct, at }) => {
      const y = tubeTop + m.h - p.top - p.h * at, low = at < 0.5, mid = xs[1] + m.w / 2;
      if (at > 0.01 && at < 0.99) pen.line(xs[1], y, xs[1] + m.w, y, { stroke: DARK, dash: [0.9, 0.7] });
      pen.words(`${pct}%`, mid, low ? y - 1.4 : y + 3.8, { size: 8, bold: true, align: 'center' });
    }));
    across(xs[1], m.w, sizes, `${round ? 'Ø' : ''}${mm(m.w)}`);
    down(xs[1] - 6, tubeTop, m.h);

    const flats = (x, each, edge) => {
      parts.forEach((p) => {
        const y = yOf(p);
        each(p, x, y);
        pen.rect(x, y, strip, p.h, edge);
        if (!round) [1, 2, 3].forEach((i) => pen.line(x + i * m.w, y, x + i * m.w, y + p.h, edge));
      });
      marks(x);
    };
    // the flat of a part: its colours as they are, all round
    flats(xs[2], (p, x, y) => { if (round) pen.picture(p.colour, x, y, strip, p.h); else for (let i = 0; i < 4; i++) pen.picture(p.colour, x + i * m.w, y, m.w, p.h); }, { stroke: CYAN, lw: 0.12 });
    crosses(xs[2], DARK);
    across(xs[2], strip, sizes, round ? mm(strip) : `4 × ${mm(m.w)} = ${mm(strip)}`);
    parts.forEach((p) => down(xs[2] - 6, yOf(p), p.h));
    faces.forEach(([s, at]) => label(s, xs[2] + at));
    // where the colour is full, half and gone: a chain of measures beside the flat, from its lower edge to its upper one
    const apart = (list, by) => list.reduce((out, y) => out.concat(out.length ? Math.min(y, out[out.length - 1] - by) : y), []); // bottom up, no two on top of each other
    parts.forEach((p) => {
      if (!p.fade) return;
      const x = xs[2] + strip + 3.6, y = (at) => yOf(p) + p.h * (1 - at), { marks: list } = p.fade;
      const heights = [0, ...list.map((k) => k.at), 1].filter((at, i, all) => !i || at - all[i - 1] > 0.004);
      pen.line(x, y(0), x, y(1), { stroke: DARK });
      heights.forEach((at, i) => {
        if (i) tip(x, y(at), 0, 1);
        if (i < heights.length - 1) tip(x, y(at), 0, -1);
      });
      const told = apart(list.map((k) => y(k.at) + 1), 3.6);
      told.forEach((at, i) => {
        pen.line(x - 2.6, y(list[i].at), x + 1.2, y(list[i].at), { stroke: DARK });
        pen.words(`${list[i].pct}%`, x + 2, at, { size: 8.5, bold: true });
      });
      // the measures stand between the percentages, or beside them where a stretch is too short for that
      const runs = heights.slice(1).map((at, i) => (at - heights[i]) * p.h), short = runs.some((mms) => mms < 7.4);
      const measured = apart(heights.slice(1).map((at, i) => (y(at) + y(heights[i])) / 2 + 1), 3.4);
      measured.forEach((at, i) => pen.words(mm(runs[i]), x + (short ? 10.6 : 2), at, { size: 8, color: GREY }));
      // and which colour stands at either end, where there is room for it
      const code = (s) => s.replace('PANTONE ', ''), weak = list[0].pct < list[2].pct ? 0 : 2;
      [0, 2].forEach((i) => { if (!short || measured.every((v) => Math.abs(v - told[i]) > 3)) pen.words(code(i === weak && !p.fade.tint ? p.fade.to : p.fade.from), x + 12.4, told[i], { size: 8.5 }); });
    });

    crosses(xs[3], '#a5a5a4');
    flats(xs[3], (p, x, y) => pen.picture(p.print, x + front - p.area.w / 2, y + p.off, p.area.w, p.area.h), { stroke: CYAN, lw: 0.12 });
    across(xs[3], strip, sizes, round ? mm(strip) : `4 × ${mm(m.w)} = ${mm(strip)}`);
    faces.forEach(([s, at]) => label(s, xs[3] + at));

    // the room lettering and logos keep to in the Studio, on the front (nothing is printed on the back): "proposed",
    // as the factory has the last word on it
    const wide = round ? strip : m.w, mid = round ? front : m.w / 2;
    parts.forEach((p, i) => {
      const y = yOf(p), a = p.art, ax = xs[4] + mid - p.area.w / 2 + a.x, ay = y + p.off + a.y;
      pen.rect(xs[4], y, wide, p.h, { stroke: '#a5a5a4', dash: [0.9, 0.7] });
      if (!round) pen.rect(xs[4] + m.w + 11, y, wide, p.h, { stroke: '#a5a5a4', dash: [0.9, 0.7] });
      pen.rect(ax, ay, a.w, a.h, { stroke: DARK });
      down(xs[4] - 6, ay, a.h);
      if (!i) across(ax, a.w, sizes);
    });
    marks(xs[4]);
    if (round) faces.forEach(([s, at]) => label(s, xs[4] + at)); else { label(FRONT, xs[4] + m.w / 2); label(BACK, xs[4] + m.w * 1.5 + 11); }

    pen.line(LEFT, FOOT, RIGHT, FOOT, { stroke: RULE });
    pen.words([code, size, d.name].filter(Boolean).join('    /    '), LEFT, FOOT + 8.4, { size: 10, bold: true });
    const last = say('crosses'), from = RIGHT - lengthOf(face, last, 9.5);
    pen.words(last, RIGHT, FOOT + 8.4, { size: 9.5, color: GREY, align: 'right' });
    pen.line(from - 6, FOOT + 7.2, from - 3, FOOT + 7.2, { stroke: DARK }); pen.line(from - 4.5, FOOT + 5.7, from - 4.5, FOOT + 8.7, { stroke: DARK });
  }

  CL.printGuide = {
    async canvas(design, fonts, dpi, lang) {
      const k = dpi / 25.4, c = document.createElement('canvas');
      c.width = Math.round(W * k); c.height = Math.round(H * k);
      const ctx = c.getContext('2d');
      ctx.scale(k, k);
      sheet(canvasPen(ctx), await read(design, fonts, dpi, lang), SANS);
      return c;
    },
    async addTo(pdf, design, fonts, dpi, lang) {
      const d = await read(design, fonts, dpi, lang);
      pdf.addPage([W, H], 'landscape');
      sheet(pdfPen(pdf), d, PRINT);
    },
  };
})(window.CL);
