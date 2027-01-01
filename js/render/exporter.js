/* ==========================================================
   COSLAB — Exporter: Font Embedding, Rasterising, PNG/JPG/SVG/PDF
   Tailored for Liptint Production Specifications.
   ========================================================== */
(function (CL) {
  const cssCache = new Map();
  const fileCache = new Map();

  function usedText(design) {
    return (design.layers || [])
      .filter((l) => l.type === 'text' && l.visible)
      .map((l) => l.text.content)
      .join('') + 'COSLAB LIPTINT KOREA ATELIER';
  }

  function fallbackFamilies(text) {
    const fams = [];
    if (/[\uac00-\ud7af\u1100-\u11ff]/.test(text)) fams.push('Noto Sans KR');
    if (/[\u4e00-\u9fff\u3400-\u4dbf]/.test(text)) fams.push('Noto Sans SC');
    if (/[\u3040-\u30ff]/.test(text)) fams.push('Noto Sans JP');
    if (/[\u0600-\u06ff\u0750-\u077f]/.test(text)) fams.push('Noto Naskh Arabic');
    return fams;
  }

  function inRanges(cp, ranges) {
    return ranges.some(([a, b]) => cp >= a && cp <= b);
  }

  function parseRanges(s) {
    if (!s) return [[0, 0x10ffff]];
    return s.split(',').map((p) => {
      p = p.trim().replace(/^U\+/i, '');
      if (p.includes('?')) return [parseInt(p.replace(/\?/g, '0'), 16), parseInt(p.replace(/\?/g, 'F'), 16)];
      const [a, b] = p.split('-');
      return [parseInt(a, 16), parseInt(b || a, 16)];
    });
  }

  /** A file of Google Fonts, asked for once more when it did not come. */
  async function ask(url) {
    const r = await fetch(url).catch(() => new Promise((next) => setTimeout(next, 600)).then(() => fetch(url)));
    if (r.status === 429 || r.status >= 500) throw new Error(`font: ${r.status} ${url}`);
    return r;
  }
  /** The @font-face rules of a family; none for a font Google does not have (the page shows a stand-in for it too). */
  async function facesOf(family) {
    const url = CL.fonts.sheetOf(family);
    if (!cssCache.has(url)) {
      const r = await ask(url);
      cssCache.set(url, r.ok ? (await r.text()).match(/@font-face\s*{[^}]*}/g) || [] : []);
    }
    return cssCache.get(url);
  }
  /** Those of them the browser draws this lettering with: an italic if there is one, else the upright it slants. */
  function facesFor(blocks, italic, weight) {
    const slanted = blocks.filter((b) => /font-style:\s*italic/.test(b)), upright = blocks.filter((b) => !slanted.includes(b));
    const style = italic && slanted.length ? slanted : upright, exact = style.filter((b) => new RegExp(`font-weight:\\s*${weight}\\b`).test(b));
    return exact.length ? exact : style;
  }

  /** For CL.outline: which slice of a face (Google cuts each into some, by letters) the browser takes a letter from. */
  async function slicesOf(family, weight, italic) {
    const cuts = facesFor(await facesOf(family), italic, weight).map((b) => parseRanges((b.match(/unicode-range:\s*([^;]+);/) || [])[1]));
    return (cp) => cuts.map((r) => inRanges(cp, r)).lastIndexOf(true);
  }
  /** Saves an SVG with its lettering as outlines; one whose letters cannot be drawn so keeps its fonts (withFonts makes that
   *  one), and says it. The faces must be on the page. Resolves to the message for the customer. */
  async function saveSVG(svg, withFonts, name) {
    let file, note = 'editor.exported';
    try {
      await CL.loadOutline();
      file = await CL.outline(svg, slicesOf);
    } catch (e) {
      console.warn(e);
      file = await withFonts();
      note = 'editor.exportedFonts';
    }
    const url = URL.createObjectURL(new Blob([file], { type: 'image/svg+xml' }));
    CL.download(url, name);
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    return note;
  }

  async function toDataURL(url) {
    if (fileCache.has(url)) return fileCache.get(url);
    const r = await ask(url);
    if (!r.ok) throw new Error(`font: ${r.status} ${url}`);
    // named a font whatever the answer calls itself: now and then Google sends one as text/html, and a picture leaves that out
    const b = new Blob([await r.arrayBuffer()], { type: 'font/woff2' });
    const d = await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); });
    fileCache.set(url, d);
    return d;
  }

  /** The faces of a design's lettering, to put into its picture or file. Throws when one cannot be fetched: a print file in
   *  a stand-in face, called done, would go to the factory (what is only looked at goes on without: preview3d.js, hq-render.js, box.js). */
  async function fontCSS(design) {
    // The faces must be in the page as well, not only in the picture: the lettering is sized by measuring
    // it in the page, and a face not loaded yet measures as the fallback (about 30% narrower for Shrikhand),
    // so a word fitted to the safe zone came out too big and was cut at its edges (3D view and HQ render)
    if (CL.fonts && CL.fonts.ready) {
      // waited for in full (no time limit): a word measured before its face came stays too big and cut;
      // each face loads only its own small sheet, so the wait is short
      await Promise.all((design.layers || []).filter((l) => l.type === 'text' && l.visible).map((l) => CL.fonts.ready(l.text)));
    }
    const text = usedText(design);
    const cps = [...new Set([...text].map((c) => c.codePointAt(0)))];
    const fams = new Map();
    (design.layers || []).filter((l) => l.type === 'text' && l.visible).forEach((l) => {
      // and the face that stands in for letters the font lacks (ắ in Cinzel): left out, a file had them in a font of the computer it was made on
      [l.text.font].concat((CL.fonts.lacks(l.text.font, l.text.content) || []).length ? CL.fonts.STAND_IN : []).forEach((k) => {
        if (!fams.has(k)) fams.set(k, new Set());
        fams.get(k).add(`${l.text.italic ? 1 : 0}|${l.text.weight || 400}`);
      });
    });
    fallbackFamilies(text).forEach((f) => {
      if (!fams.has(f)) fams.set(f, new Set(['0|400', '0|700']));
    });
    if (!fams.size) return '';

    const out = [];
    for (const [fam, set] of fams) {
      const blocks = await facesOf(fam);
      const used = new Set([...set].flatMap((s) => { const [italic, weight] = s.split('|').map(Number); return facesFor(blocks, italic, weight); }));
      for (const blk of used) {
        const ur = (blk.match(/unicode-range:\s*([^;]+);/) || [])[1];
        const ranges = parseRanges(ur);
        if (!cps.some((cp) => inRanges(cp, ranges))) continue;
        const m = blk.match(/url\((https:[^)]+)\)/);
        if (m) out.push(blk.replace(m[1], await toDataURL(m[1])));
      }
    }
    return out.join('\n');
  }

  function svgToImage(svg) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = (e) => reject(e);
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    });
  }

  /** plain: drawn by the processor. The first flat picture of a visit that the graphics card draws makes it (and the page
   *  with it) stand still for over 0.1 s, and one that becomes a 3D texture has to come back from there anyway.
   *  calm: waited for before the drawing itself, a long piece of work for a phone (hq-render.js; it throws when called off). */
  async function rasterize(svg, w, h, background, plain, calm) {
    const img = await svgToImage(svg);
    if (calm) await calm();
    const c = document.createElement('canvas');
    c.width = Math.round(w);
    c.height = Math.round(h);
    const ctx = c.getContext('2d', { willReadFrequently: !!plain });
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, c.width, c.height);
    }
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }

  async function renderCanvas(design, { scale = 3, background = null, fonts, dieline = false } = {}) {
    const css = fonts !== undefined ? fonts : await fontCSS(design);
    const S = CL.models.SCENE;
    const svg = CL.render.renderSVG(design, { fontCSS: css, width: S.w * scale, height: S.h * scale, dieline });
    return rasterize(svg, S.w * scale, S.h * scale, background);
  }

  async function renderFlatCanvas(design, part, { scale = 4, fonts, layersOnly = false, calm } = {}) {
    const css = fonts !== undefined ? fonts : await fontCSS(design);
    const f = CL.render.renderPartFlat(design, part, { scale, fontCSS: css, layersOnly });
    return { canvas: await rasterize(f.svg, f.w, f.h, null, layersOnly, calm), rect: f.rect };
  }

  /** Artwork of one part for the 3D views, cut at the safe zone like the 2D view. */
  async function renderArtCanvas(design, part, { scale = 4, fonts, calm } = {}) {
    const r = CL.models.layout(design.model)[part];
    const c = (await renderFlatCanvas(design, part, { scale, fonts, layersOnly: true, calm })).canvas;
    const k = c.width / r.w, ctx = c.getContext('2d');
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillRect((r.safe.x - r.x) * k, (r.safe.y - r.y) * k, r.safe.w * k, r.safe.h * k);
    return c;
  }

  /** An off-screen 3D view for stills. Several stills can share one (a new WebGL context, environment
   *  and shaders for each picture cost ~200 ms); close() frees it. */
  async function openShotView({ pixelRatio = 2 } = {}) {
    await CL.loadThree();
    const host = CL.h('div', { 'aria-hidden': 'true', style: { position: 'fixed', left: '-5000px', top: '0', width: '1000px', height: '1400px', pointerEvents: 'none' } });
    document.body.append(host);
    let view = null;
    try {
      view = new CL.Preview3D(host, { interactive: false });
      if (!view.ok) throw new Error('3D unavailable');
      view.renderer.setPixelRatio(pixelRatio);
      view._resize();
      cancelAnimationFrame(view._raf); // an idle shot view draws nothing
    } catch (e) {
      if (view && view.ok) view.dispose();
      host.remove();
      throw e;
    }
    return { view, close() { view.dispose(); host.remove(); } };
  }

  /** One still from a shot view (front view, slightly turned). With `pause` (it resolves at the next good
   *  moment) each kind of surface the view has not drawn before is drawn alone first, a pause after each
   *  (preview3d.js learn): drawn all at once, a view's first picture held the page for a second. */
  async function shotFrom(view, design, background = null, pause = null, go = () => true) {
    if (!(await view.setDesign(design))) throw new Error('3D model missing');
    view._goHome(); // the same framing as a fresh view, whatever the view showed before
    view.rotY = view.targetRotY = -0.3;
    view.rotX = view.targetRotX = 0.08;
    if (pause) {
      await pause();
      view._aim();
      await view.learn(pause, go);
      if (!go()) throw new Error('called off');
    }
    cancelAnimationFrame(view._raf); // draw this frame now, even in a background tab
    view._loop(performance.now());
    cancelAnimationFrame(view._raf); // _loop queued its next frame: an idle shot view draws nothing
    const src = view.renderer.domElement;
    const c = document.createElement('canvas');
    c.width = src.width;
    c.height = src.height;
    const ctx = c.getContext('2d');
    if (background) {
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, c.width, c.height);
    }
    ctx.drawImage(src, 0, 0);
    return c;
  }

  // a frame's breath (in a tab nobody sees, where frames stand still: a moment)
  const breath = () => new Promise((done) => { const t = setTimeout(done, 120); requestAnimationFrame(() => { clearTimeout(t); setTimeout(done, 0); }); });

  /** Still picture of the 3D container (front view, slightly turned). The page goes on answering while
   *  the view draws its kinds of surface for the first time (the export dialog's first 3D picture). */
  async function renderCanvas3D(design, { background = null, pixelRatio = 2 } = {}) {
    const shot = await openShotView({ pixelRatio });
    try {
      return await shotFrom(shot.view, design, background, breath);
    } finally {
      shot.close();
    }
  }

  // Colours are specified by Pantone code only (no HEX on customer-facing documents)
  /** From the top down, as on the print guide (a blend's stops go from the bottom up). */
  function fillDesc(fill) {
    return CL.pantone.describeFill(fill && fill.stops ? { ...fill, stops: fill.stops.slice().reverse() } : fill, true);
  }

  /** Wrap text into lines that fit maxWidth on a canvas context. */
  function wrapLines(ctx, text, maxWidth) {
    const words = String(text).split(/\s+/);
    const lines = [];
    let line = '';
    words.forEach((w) => {
      const test = line ? line + ' ' + w : w;
      if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = w; } else line = test;
    });
    if (line) lines.push(line);
    return lines;
  }

  /** Amber "on-screen colour is reference only" box. */
  function drawColorNote(ctx, x, y, w, UI) {
    ctx.save();
    ctx.font = `500 30px ${UI}`;
    const lines = wrapLines(ctx, t('flow.disclaimer'), w - 80);
    const h = 60 + 40 + lines.length * 42;
    ctx.fillStyle = '#fff7ec';
    roundRectPath(ctx, x, y, w, h, 24);
    ctx.fill();
    ctx.strokeStyle = '#f3dfbf';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#6b4e1f';
    ctx.font = `700 32px ${UI}`;
    ctx.fillText('⚠ ' + t('flow.noteTitle'), x + 40, y + 64);
    ctx.font = `500 30px ${UI}`;
    lines.forEach((ln, i) => ctx.fillText(ln, x + 40, y + 112 + i * 42));
    ctx.restore();
    return h;
  }

  function paintSwatch(ctx, fill, x, y, r) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    if (fill && fill.type === 'linear') {
      const g = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
      fill.stops.forEach((s) => g.addColorStop(s.o, s.c));
      // the blend's midpoint (the diamond on the blend bar): half and half there
      const st = fill.stops, a = st[0], b = st[st.length - 1];
      if (fill.mid && st.length === 2) g.addColorStop(CL.clamp(a.o + (b.o - a.o) * CL.render.midOf(fill), 0, 1), CL.color.mix(a.c, b.c, 0.5));
      ctx.fillStyle = g;
    } else if (CL.pantone.metalOf({ fill })) {
      const g = ctx.createLinearGradient(x - r, y, x + r, y);
      CL.render.metalStops(CL.pantone.metalOf({ fill })).forEach(([o, c]) => g.addColorStop(o, c));
      ctx.fillStyle = g;
    } else {
      ctx.fillStyle = (fill && fill.color) || '#ccc';
    }
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#d9d9d9';
    ctx.stroke();
    ctx.restore();
  }

  function roundRectPath(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /** The first page of the production PDF: the design at a glance, its data, colours and layers. (The second is the
   *  print guideline: print-guide.js) */
  async function buildSpecPage(design, view, fonts, dpi, lang) {
    const W = 3508, H = 2480; // A4 landscape layout units (@300dpi)
    const K = dpi / 300; // canvas pixel scale vs. 300dpi layout units
    const UI = "'Plus Jakarta Sans', 'Noto Sans KR', sans-serif";
    const author = CL.store.settings.author || {};
    const prod = view === '3d' ? await renderCanvas3D(design) : await renderCanvas(design, { scale: 3.2 * K, fonts });
    await I18N.load(lang);

    const paint = (ctx) => {
      const name = design.name || t('editor.untitled');
      ctx.fillStyle = '#fcfbf9';
      ctx.fillRect(0, 0, W, H);

      // Header
      ctx.fillStyle = '#171615';
      ctx.font = `800 60px ${UI}`;
      ctx.fillText('COSLAB KOREA', 160, 210);
      ctx.font = `500 40px ${UI}`;
      ctx.fillStyle = '#736e65';
      ctx.textAlign = 'right';
      // headings in the sheet's language, like its rows; maxWidth keeps a long one off 'COSLAB KOREA'
      ctx.fillText(t('pdf.title'), W - 160, 210, W - 320 - 600);
      ctx.textAlign = 'left';

      ctx.fillStyle = '#e5dfd5';
      ctx.fillRect(160, 255, W - 320, 2);

      // Single Liptint Tube Render Panel
      ctx.fillStyle = '#f3efe6';
      roundRectPath(ctx, 160, 320, 1400, 1920, 40);
      ctx.fill();

      const k = Math.min(1280 / prod.width, 1800 / prod.height);
      ctx.drawImage(prod, 160 + (1400 - prod.width * k) / 2, 320 + (1920 - prod.height * k) / 2, prod.width * k, prod.height * k);

      // Details Column
      let x = 1720, y = 410;
      ctx.fillStyle = '#171615';
      ctx.font = `700 80px ${UI}`;
      // a long name is written smaller, to end on the page
      const room = W - 160 - x, long = ctx.measureText(name).width;
      if (long > room) ctx.font = `700 ${Math.max(40, Math.floor((80 * room) / long))}px ${UI}`;
      ctx.fillText(name, x, y, room);

      y += 76;
      ctx.font = `400 36px ${UI}`;
      ctx.fillStyle = '#736e65';
      ctx.fillText(`COSLAB-${CL.models.getModel(design.model).name} · ${CL.formatDate(Date.now())}`, x, y);

      const model = CL.models.getModel(design.model);
      const rows = [
        [t('pdf.model'), model.name],
        ...CL.models.specRows(model),
        [t('pdf.template'), t('templates.' + (design.templateId || 'blank-liptint'))],
        [t('pdf.author'), author.name || '—'],
        [t('pdf.brand'), author.brand || '—'],
      ];

      y += 100;
      rows.forEach(([a, b]) => {
        ctx.fillStyle = '#8a8479';
        ctx.font = `500 36px ${UI}`;
        ctx.fillText(a, x, y);
        ctx.fillStyle = '#171615';
        ctx.font = `600 40px ${UI}`;
        ctx.fillText(b, x + 440, y);
        y += 62;
      });

      y += 10;
      ctx.fillStyle = '#e5dfd5';
      ctx.fillRect(x, y, W - 160 - x, 2);
      y += 80;

      ctx.fillStyle = '#171615';
      ctx.font = `700 44px ${UI}`;
      ctx.fillText(t('pdf.parts'), x, y, W - 160 - x);
      y += 76;

      const partsList = [
        ['cap', t('flow.cap'), design.parts.cap],
        ['base', t('flow.body'), design.parts.base],
        // seen through a clear body
        ['lip', t('ui.lip'), CL.render.isClear(design.parts.base) && design.parts.base.product && { fill: Object.assign({ type: 'solid' }, design.parts.base.product) }],
      ].filter(([, , part]) => part);

      partsList.forEach(([pKey, pLabel, part]) => {
        paintSwatch(ctx, part.fill, x + 30, y - 14, 28);
        ctx.fillStyle = '#171615';
        ctx.font = `600 38px ${UI}`;
        ctx.fillText(pLabel, x + 84, y);
        ctx.fillStyle = '#59544c';
        ctx.font = `400 34px ${UI}`;
        ctx.fillText(pKey === 'lip' ? fillDesc(part.fill) : `${t(CL.pantone.surfaceKey(part))} · ${fillDesc(part.fill)}${CL.pantone.metalOf(part) ? '' : ' · ' + t('editor.colors.' + (part.finish || 'matte'))}`, x + 440, y, W - 160 - (x + 440));
        y += 80;
      });

      y += 30;
      ctx.fillStyle = '#e5dfd5';
      ctx.fillRect(x, y, W - 160 - x, 2);
      y += 80;

      ctx.fillStyle = '#171615';
      ctx.font = `700 44px ${UI}`;
      ctx.fillText(t('pdf.layers'), x, y, W - 160 - x);
      y += 72;

      const layers = (design.layers || []).filter((l) => l.visible);
      if (!layers.length) {
        ctx.fillStyle = '#8a8479';
        ctx.font = `400 34px ${UI}`;
        ctx.fillText(`— ${t('editor.layers.empty')} —`, x, y, W - 160 - x);
      }
      // every one of them is on the sheet: many stand closer, down to the note under them
      const line = Math.min(62, Math.floor((H - 420 - y) / Math.max(1, layers.length))), big = Math.min(34, line - 6), L = CL.models.layout(design.model);
      // as large as it is printed: from the drawing's units to mm to points
      const points = (l) => CL.round((CL.render.textSize(l, L[l.part]) / L.scale) * (72 / 25.4), 1);
      layers.forEach((l, i) => {
        ctx.fillStyle = '#9c9589';
        ctx.font = `600 ${big - 2}px ${UI}`;
        ctx.fillText(String(i + 1).padStart(2, '0'), x, y);

        ctx.fillStyle = '#171615';
        ctx.font = `400 ${big}px ${UI}`;
        let label = l.type === 'text'
          ? `“${l.text.content.replace(/\s*\n\s*/g, ' ')}” · ${l.text.font} ${points(l)} pt · ${CL.pantone.label(CL.pantone.of({ color: l.text.color, pantone: l.text.pantone }, { ink: true }), true)}`
          : l.type === 'image' ? t('landing.step4') + (l.name ? ` · ${l.name}` : '')
            + (l.image && l.image.ink ? ` · ${CL.pantone.label(CL.pantone.of({ color: l.image.ink.color, pantone: l.image.ink.pantone }, { ink: true }), true)}` : '')
          : t('editor.shapes.' + l.shape.kind);

        if (label.length > 74) label = label.slice(0, 72) + '…';
        ctx.fillText(label, x + 80, y);

        ctx.fillStyle = '#8a8479';
        ctx.textAlign = 'right';
        ctx.fillText(t(l.part === 'cap' ? 'flow.cap' : 'flow.body'), W - 160, y);
        ctx.textAlign = 'left';
        y += line;
      });

      // Colour disclaimer at the bottom of the spec column (never above the layer list)
      drawColorNote(ctx, x, Math.max(y + 40, H - 420), W - 160 - x, UI);

      ctx.fillStyle = '#9e978c';
      ctx.font = `400 30px ${UI}`;
      ctx.fillText('COSLAB KOREA · 20, 423 Cheongcheon-dong, Bupyeong District, Incheon · Tel: 032-715-4277', 160, H - 90);
    };

    // written once for the words alone: a canvas does not wait for their faces
    const said = [], trial = document.createElement('canvas').getContext('2d');
    trial.fillText = (s) => said.push(s);
    I18N.speak(lang, () => paint(trial));
    await CL.fonts.forWords(said.join(''));
    const c1 = document.createElement('canvas');
    c1.width = Math.round(W * K); c1.height = Math.round(H * K);
    const ctx = c1.getContext('2d');
    ctx.scale(K, K);
    I18N.speak(lang, () => paint(ctx));
    return c1;
  }

  /** Both pages of the production PDF as pictures, for the export dialog. lang: 'ko' | 'en' | 'vi', the PDF's own. */
  async function specPreview(design, view, lang) {
    const fonts = await fontCSS(design);
    return [await buildSpecPage(design, view, fonts, 150, lang), await CL.printGuide.canvas(design, fonts, 110, lang)];
  }

  /** view: '2d' | '3d' — how the tube is pictured (SVG artwork is always 2D). lang: the PDF's language */
  async function exportDesign(design, fmt, view = '2d', lang = 'ko') {
    const base = CL.slug(design.name || ('coslab-liptint-' + design.model)) + (view === '3d' && fmt !== 'svg' ? '-3d' : '');
    const note = CL.toast(t('editor.exporting'), 'download');
    let done = 'editor.exported';
    try {
      if (fmt === 'svg') {
        const S = CL.models.SCENE, mm = (v) => `${CL.round(v / CL.models.layout(design.model).scale, 3)}mm`; // true size, as the box's
        const css = await fontCSS(design), svg = (fonts) => CL.render.renderSVG(design, { fontCSS: fonts, width: mm(S.w), height: mm(S.h), dieline: true });
        done = await saveSVG(svg(''), () => svg(css), base + '.svg');
      } else if (fmt === 'png' || fmt === 'jpg') {
        const background = fmt === 'jpg' ? '#faf9f6' : null;
        const c = view === '3d' ? await renderCanvas3D(design, { background }) : await renderCanvas(design, { scale: 4, background });
        CL.download(c.toDataURL(fmt === 'jpg' ? 'image/jpeg' : 'image/png', 0.95), `${base}.${fmt}`);
      } else if (fmt === 'pdf') {
        await CL.loadPdf();
        const set = CL.store.settings.exportDPI, dpi = [150, 300, 600].includes(set) ? set : 300, fonts = await fontCSS(design);
        const pageAt = async (d) => (await buildSpecPage(design, view, fonts, d, lang)).toDataURL('image/jpeg', 0.92);
        // a phone may not give a picture of 35 million pixels (it answers with an empty one): 300 dpi then
        let page = await pageAt(dpi);
        if (page.length < 1000 && dpi > 300) page = await pageAt(300);
        const JsPDF = window.jspdf && window.jspdf.jsPDF;
        if (!JsPDF) throw new Error('jsPDF missing');
        const pdf = new JsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
        pdf.addImage(page, 'JPEG', 0, 0, 297, 210);
        await CL.printGuide.addTo(pdf, design, fonts, dpi, lang);
        pdf.setProperties({ title: design.name || 'COSLAB Liptint Spec', creator: 'COSLAB KOREA Liptint Studio' });
        pdf.save(`${base}-${lang}.pdf`);
      }
      note.update(t(done));
      return true;
    } catch (e) {
      console.error(e);
      note.update(t('editor.exportFailed'), 'info');
      return false;
    }
  }

  CL.exporter = {
    fontCSS,
    saveSVG,
    slicesOf,
    rasterize,
    renderCanvas,
    renderCanvas3D,
    openShotView,
    shotFrom,
    renderArtCanvas,
    renderFlatCanvas,
    specPreview,
    exportDesign,
  };
})(window.CL);
