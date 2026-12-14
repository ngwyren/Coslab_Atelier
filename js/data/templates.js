/* ==========================================================
   COSLAB — Liptint Templates (Korean K-Beauty Aesthetics)
   Clean 2-part tubes (Cap + Base), balanced Safe Zone typography.
   ========================================================== */
(function (CL) {
  const solid = (color) => ({ type: 'solid', color });
  const grad = (a, b, angle = 180) => ({ type: 'linear', angle, stops: [{ o: 0, c: a }, { o: 1, c: b }] });

  let n = 0;
  const base = (o) => Object.assign({
    id: 'L' + (++n),
    x: 0.5,
    y: 0.5,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    flipX: false,
    flipY: false,
  }, o);

  const T = (part, content, o = {}) => base({
    type: 'text',
    part,
    name: content,
    x: o.x ?? 0.5,
    y: o.y ?? 0.5,
    rotation: o.rotation || 0,
    text: {
      content,
      font: o.font || 'Plus Jakarta Sans',
      size: o.size || 13,
      weight: o.weight || 600,
      italic: !!o.italic,
      color: o.color || '#171615',
      spacing: o.spacing || 0,
      align: 'center',
      lineHeight: 1.2,
    },
  });

  // Part helpers: `two` goes from the bottom colour to the top colour
  const part = (fill, surface = 'solid', finish = 'gloss') => ({ fill, finish, surface });
  const one = (c, finish) => part(solid(c), 'solid', finish);
  const two = (surface, bottom, top) => part(grad(bottom, top), surface);
  const jelly = (bottom, top = bottom) => two('clear-gradient', bottom, top);
  const CLEAR = '#fbfaf7';
  // clear plastic body filled with the lip colour, as on the real CL-SS / CL-SC tubes
  const filled = (c) => Object.assign(jelly(CLEAR), { product: { color: c } });
  const WHITE = '#ffffff';
  const V = (text, o) => T('base', text, Object.assign({ rotation: -90 }, o)); // vertical lettering on the body

  /* ---- Cute logos (Archive III): a bubbly word plus small drawings around it, all in ONE ink, as a
     one-colour print. Each drawing is an SVG image layer; DECO gives its own view box and shape. */
  const SAFE_W = {
    'cl-sc01': 140, 'cl-sc02': 117, 'cl-sc03': 84, 'cl-sc04': 74, 'cl-sc05': 79, 'cl-sc06': 60,
    'cl-ss01': 111, 'cl-ss02': 102, 'cl-ss03': 76, 'cl-ss04': 83, 'cl-ss05': 78, 'cl-ss06': 59,
  };
  /** A four-point sparkle centred on (x, y). */
  const spark = (x, y, r, c) => `<path d="M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}Z" fill="${c}"/>`;
  const HEART = 'M50 88C20 66 8 50 8 32C8 18 20 10 32 10C40 10 46 14 50 22C54 14 60 10 68 10C80 10 92 18 92 32C92 50 80 66 50 88Z';
  const DECO = {
    sparkle: ['0 0 100 100', (c) => spark(50, 50, 49, c)],
    star: ['4 4 92 90', (c) => `<path d="M50 10L60 38L90 39L66 57L75 86L50 69L25 86L34 57L10 39L40 38Z" fill="${c}" stroke="${c}" stroke-width="10" stroke-linejoin="round"/>`],
    heart: ['6 8 88 82', (c) => `<path d="${HEART}" fill="${c}"/>`],
    ears: ['0 0 100 100', (c) => `<ellipse cx="32" cy="52" rx="14" ry="44" fill="${c}" transform="rotate(-10 32 96)"/><ellipse cx="70" cy="52" rx="14" ry="44" fill="${c}" transform="rotate(14 70 96)"/>`],
    catEars: ['0 0 100 46', (c) => `<path d="M8 42L20 6L42 32ZM58 32L80 6L92 42Z" fill="${c}" stroke="${c}" stroke-width="8" stroke-linejoin="round"/>`],
    bearEars: ['0 0 100 40', (c) => `<circle cx="16" cy="20" r="16" fill="${c}"/><circle cx="84" cy="20" r="16" fill="${c}"/>`],
    flower: ['0 0 100 100', (c) => Array.from({ length: 5 }, (_, i) => `<circle cx="50" cy="23" r="18" fill="${c}" transform="rotate(${i * 72} 50 50)"/>`).join('')],
    bow: ['4 16 92 66', (c) => `<path d="M50 48C38 28 10 20 8 36C6 54 30 62 50 48ZM50 48C62 28 90 20 92 36C94 54 70 62 50 48ZM46 50L36 80L50 72L64 80L54 50Z" fill="${c}"/><rect x="41" y="38" width="18" height="20" rx="8" fill="${c}"/>`],
    orbit: ['0 0 200 80', (c) => `<ellipse cx="100" cy="40" rx="94" ry="32" fill="none" stroke="${c}" stroke-width="7"/>` + spark(176, 16, 15, c)],
    cloud: ['2 16 96 62', (c) => `<path d="M24 76C9 76 4 59 17 52C14 37 31 30 40 38C44 22 68 20 72 37C86 33 96 49 88 60C96 68 88 78 79 76Z" fill="${c}"/>`],
    paw: ['12 10 76 80', (c) => `<ellipse cx="50" cy="66" rx="20" ry="17" fill="${c}"/>` + [[24, 44], [39, 27], [61, 27], [76, 44]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="9" ry="11" fill="${c}"/>`).join('')],
    cherry: ['8 4 86 90', (c) => `<path d="M32 62C36 44 50 26 66 14M68 62C66 44 64 28 66 14" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/><path d="M66 14C76 6 88 8 92 16C82 24 72 22 66 14Z" fill="${c}"/><circle cx="30" cy="74" r="16" fill="${c}"/><circle cx="70" cy="74" r="16" fill="${c}"/>`],
    moon: ['8 6 86 90', (c) => `<path d="M58 10A40 40 0 1 0 90 64A32 32 0 1 1 58 10Z" fill="${c}"/>`],
    butterfly: ['4 8 92 84', (c) => `<path d="M50 48C42 20 14 8 8 24C3 40 22 52 50 50ZM50 48C58 20 86 8 92 24C97 40 78 52 50 50ZM50 53C34 54 16 64 21 79C26 92 44 80 50 57ZM50 53C66 54 84 64 79 79C74 92 56 80 50 57Z" fill="${c}"/>`],
    leaf: ['16 4 68 92', (c) => `<path d="M50 94C20 72 14 36 50 6C86 36 80 72 50 94Z" fill="${c}"/>`],
    clover: ['4 4 92 92', (c) => Array.from({ length: 4 }, (_, i) => `<g transform="rotate(${i * 90 + 45} 50 50)"><circle cx="42" cy="26" r="13" fill="${c}"/><circle cx="58" cy="26" r="13" fill="${c}"/><path d="M30 30L50 50L70 30Z" fill="${c}"/></g>`).join('')],
    bubble: ['0 0 100 100', (c) => `<circle cx="50" cy="50" r="44" fill="none" stroke="${c}" stroke-width="8"/><path d="M28 40A24 24 0 0 1 44 26" fill="none" stroke="${c}" stroke-width="8" stroke-linecap="round"/>`],
    sun: ['0 0 100 100', (c) => Array.from({ length: 10 }, (_, i) => `<rect x="45" y="2" width="10" height="20" rx="5" fill="${c}" transform="rotate(${i * 36} 50 50)"/>`).join('') + `<circle cx="50" cy="50" r="24" fill="${c}"/>`],
    drop: ['14 4 72 94', (c) => `<path d="M50 6C50 6 17 46 17 65C17 83 32 96 50 96C68 96 83 83 83 65C83 46 50 6 50 6Z" fill="${c}"/>`],
    tulip: ['20 10 60 88', (c) => `<path d="M50 60V96" stroke="${c}" stroke-width="6" stroke-linecap="round"/><path d="M28 20L40 34L50 14L60 34L72 20C76 44 68 60 50 60C32 60 24 44 28 20Z" fill="${c}"/><path d="M50 86C42 74 30 70 24 72C30 84 40 88 50 88Z" fill="${c}"/>`],
    frogEyes: ['0 0 100 48', (c) => `<circle cx="24" cy="24" r="19" fill="none" stroke="${c}" stroke-width="7"/><circle cx="76" cy="24" r="19" fill="none" stroke="${c}" stroke-width="7"/><circle cx="27" cy="26" r="8" fill="${c}"/><circle cx="73" cy="26" r="8" fill="${c}"/>`],
    snout: ['6 18 88 64', (c) => `<ellipse cx="50" cy="50" rx="38" ry="26" fill="none" stroke="${c}" stroke-width="8"/><ellipse cx="38" cy="50" rx="6" ry="10" fill="${c}"/><ellipse cx="62" cy="50" rx="6" ry="10" fill="${c}"/>`],
    duck: ['4 10 92 80', (c) => `<path d="M30 44C30 26 44 16 58 18C70 20 76 30 74 40L90 44L74 50C86 58 86 82 60 88C34 92 10 84 8 64C6 52 18 48 30 52Z" fill="${c}"/>`],
    fish: ['4 16 92 68', (c) => `<path d="M70 50L92 32L87 50L92 68Z" fill="${c}"/><path d="M8 50C20 26 56 24 74 50C56 76 20 74 8 50Z" fill="${c}"/>`],
    lips: ['4 24 92 58', (c) => `<path d="M6 50C18 33 33 25 42 29C46 31 48 33 50 35C52 33 54 31 58 29C67 25 82 33 94 50C70 47 30 47 6 50ZM6 54C30 58 70 58 94 54C82 74 65 81 50 81C35 81 18 74 6 54Z" fill="${c}"/>`],
  };
  /** One drawing of DECO in ink c: k = its width as a share of the safe zone's width. */
  const D = (model, kind, c, k, x, y, o = {}) => {
    const [box, draw] = DECO[kind];
    const [, , vw, vh] = box.split(' ').map(Number);
    const src = 'data:image/svg+xml;base64,' + btoa(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${draw(c)}</svg>`);
    const w = Math.round((SAFE_W[model] || 80) * k);
    return base({
      type: 'image', part: o.part || 'base', name: kind, x, y, rotation: o.rotation || 0,
      image: { src, w, h: Math.round((w * vh / vw) * 10) / 10, ratio: vh / vw, vector: true, orig: src },
    });
  };
  /** A cute logo on the body, in one ink. Wide containers carry the word across, narrow ones along
      the body. `top` is a drawing that belongs to the word (ears, eyes) and `orbit` a ring round it.
      A word across a wide container gets its own `size`: about 85% of the print area's width, measured
      on the letters' ink in their font. Filling the whole width put its last letter where the round
      body turns away from the camera, and a heavy face's tail was cut at the edge. */
  const WIDE = ['cl-sc01', 'cl-sc02', 'cl-ss01', 'cl-ss02'];
  const PART_OF_WORD = ['ears', 'catEars', 'bearEars', 'frogEyes', 'snout'];
  const LOGO = (model, word, font, ink, o = {}) => {
    const wide = WIDE.includes(model), sw = SAFE_W[model];
    // only drawings that belong to the word (ears, eyes, a snout) and the orbit: no loose icons around it
    o = Object.assign({}, o, { top: PART_OF_WORD.includes(o.top) ? o.top : null, low: null });
    const out = [];
    if (wide) {
      out.push(T('base', word, { y: o.y ?? 0.58, font, weight: o.weight || 400, size: o.size || Math.round(sw * 0.62), color: ink }));
      if (o.orbit) out.push(D(model, 'orbit', ink, 1, 0.5, o.y ?? 0.58, { rotation: -10 }));
      const ear = ['ears', 'catEars', 'bearEars', 'frogEyes', 'bow', 'cloud', 'snout'].includes(o.top);
      if (o.top) out.push(ear ? D(model, o.top, ink, o.topK || 0.6, 0.5, o.topY || 0.27) : D(model, o.top, ink, o.topK || 0.3, 0.8, 0.26));
      if (o.low) out.push(D(model, o.low, ink, o.lowK || 0.2, 0.2, 0.86));
    } else {
      // a tall drawing on top (bunny ears, a snout) needs `y` / `topY` lower, or its tip is cut at the print area
      out.push(T('base', word, { y: o.y ?? 0.52, rotation: -90, font, weight: o.weight || 400, size: o.size || Math.round(sw * 0.72), color: ink }));
      if (o.top) out.push(D(model, o.top, ink, o.topK || 0.85, 0.5, o.topY ?? 0.11));
      if (o.low) out.push(D(model, o.low, ink, o.lowK || 0.5, 0.5, 0.91));
    }
    return out;
  };

  // Archive designs — one per container (Pantone screen colours only)
  const TEMPLATES = [
    {
      templateId: 'cherry-jelly', model: 'cl-sc01', category: 'k-dewy',
      parts: { cap: jelly('#a6192e', '#eab8c3'), base: filled('#a6192e') },
      layers: [T('base', 'cherry\njelly', { y: 0.6, font: 'Instrument Serif', italic: true, weight: 400, size: 44, color: WHITE })],
    },
    {
      templateId: 'soft-bun', model: 'cl-sc02', category: 'k-velvet',
      parts: { cap: one('#efdbb2', 'matte'), base: one('#efdbb2', 'matte') },
      layers: [V('soft bun', { font: 'Playfair Display', weight: 600, size: 38, color: '#93272c' })],
    },
    {
      templateId: 'red-cap', model: 'cl-sc03', category: 'k-dewy',
      parts: { cap: one('#c8102e'), base: jelly('#e5554f', CLEAR) },
      layers: [V('ROUGE 03', { y: 0.5, font: 'Bebas Neue', weight: 400, size: 50, spacing: 3, color: '#c8102e' })],
    },
    {
      templateId: 'peach-fizz', model: 'cl-sc04', category: 'k-gradient',
      parts: { cap: jelly('#e5554f', CLEAR), base: two('solid-gradient', '#e5554f', '#eab8c3') },
      layers: [V('fizz', { y: 0.55, font: 'Playfair Display', weight: 600, size: 72, color: WHITE })],
    },
    {
      templateId: 'petal-water', model: 'cl-sc05', category: 'k-dewy',
      parts: { cap: jelly(CLEAR), base: filled('#eab8c3') },
      layers: [V('petal water', { font: 'Italiana', weight: 400, size: 36, spacing: 2, color: '#844551' })],
    },
    {
      templateId: 'mauve-line', model: 'cl-sc06', category: 'k-velvet',
      parts: { cap: one('#844551', 'matte'), base: one('#a56e75', 'matte') },
      layers: [
        V('MAUVE', { y: 0.62, font: 'Montserrat', weight: 700, size: 40, spacing: 5, color: WHITE }),
        T('cap', '06', { y: 0.332, font: 'Montserrat', weight: 500, size: 18, color: '#eab8c3' }),
      ],
    },
    {
      templateId: 'noir-cherry', model: 'cl-ss01', category: 'k-luxury',
      parts: { cap: one('#101820'), base: filled('#97233f') },
      layers: [T('base', 'noir', { y: 0.66, font: 'Playfair Display', weight: 600, size: 46, color: WHITE })],
    },
    {
      templateId: 'porcelain-rose', model: 'cl-ss02', category: 'k-luxury',
      parts: { cap: one('#f4f2ec'), base: one('#f4f2ec') },
      layers: [
        T('base', 'maison\nrosé', { y: 0.5, font: 'Cormorant Garamond', weight: 600, size: 34, color: '#97233f' }),
      ],
    },
    {
      templateId: 'berry-ombre', model: 'cl-ss03', category: 'k-gradient',
      parts: { cap: two('solid-gradient', '#97233f', '#eab8c3'), base: jelly('#97233f', '#eab8c3') },
      layers: [V('BERRY', { y: 0.68, font: 'Montserrat', weight: 700, size: 44, spacing: 4, color: WHITE })],
    },
    {
      templateId: 'sugar-glaze', model: 'cl-ss04', category: 'k-dewy',
      parts: { cap: jelly(CLEAR), base: part(solid('#eab8c3'), 'shimmer') },
      layers: [V('glaze', { font: 'Dancing Script', weight: 700, size: 66, color: '#844551' })],
    },
    {
      templateId: 'cocoa-milk', model: 'cl-ss05', category: 'k-minimal',
      parts: { cap: one('#c09c83', 'matte'), base: one('#e0c6ad', 'matte') },
      layers: [V('cocoa milk', { font: 'Plus Jakarta Sans', weight: 700, size: 40, color: '#93272c' })],
    },
    {
      templateId: 'tangerine-pop', model: 'cl-ss06', category: 'k-gradient',
      parts: { cap: jelly('#e1523d', CLEAR), base: filled('#e1523d') },
      layers: [V('POP!', { y: 0.72, font: 'Bebas Neue', weight: 400, size: 66, spacing: 2, color: WHITE })],
    },
    {
      templateId: 'cloud-nude', model: 'cl-sc02', category: 'k-minimal',
      parts: { cap: one('#f4f2ec', 'matte'), base: two('solid-gradient', '#e0c6ad', '#f4f2ec') },
      layers: [T('base', 'cloud\nnude', { y: 0.55, font: 'Instrument Serif', italic: true, weight: 400, size: 46, color: '#93272c' })],
    },
    {
      templateId: 'plum-seoul', model: 'cl-sc03', category: 'k-dewy',
      parts: { cap: one('#6a4c6b'), base: filled('#b0102e') },
      layers: [T('base', '자두\n틴트', { y: 0.68, font: 'Noto Sans KR', weight: 700, size: 34, color: WHITE })],
    },
    {
      templateId: 'brick-type', model: 'cl-sc04', category: 'k-velvet',
      parts: { cap: one('#93272c'), base: one('#93272c') },
      layers: [V('BRICK', { font: 'Bebas Neue', weight: 400, size: 88, spacing: 4, color: '#eab8c3' })],
    },
    {
      templateId: 'gold-dust', model: 'cl-sc05', category: 'k-luxury',
      parts: { cap: jelly(CLEAR), base: part(solid('#c09c83'), 'shimmer') },
      layers: [V('gold dust', { font: 'Cormorant Garamond', weight: 600, size: 44, color: WHITE })],
    },
    {
      templateId: 'number-one', model: 'cl-sc06', category: 'k-minimal',
      parts: { cap: one('#c8102e'), base: one('#f4f2ec') },
      layers: [V('NO.1 RED', { font: 'Montserrat', weight: 700, size: 40, spacing: 2, color: '#c8102e' })],
    },
    {
      templateId: 'clear-mono', model: 'cl-ss03', category: 'k-minimal',
      parts: { cap: one('#101820', 'matte'), base: filled('#c8102e') },
      layers: [V('clear tint', { font: 'Plus Jakarta Sans', weight: 700, size: 34, color: '#101820' })],
    },
    {
      templateId: 'sunset-soda', model: 'cl-ss04', category: 'k-gradient',
      parts: { cap: jelly('#e1523d', '#efdbb2'), base: two('solid-gradient', '#e1523d', '#efdbb2') },
      layers: [V('soda', { y: 0.58, font: 'Playfair Display', weight: 600, size: 66, color: WHITE })],
    },
    {
      templateId: 'lilac-milk', model: 'cl-ss05', category: 'k-gradient',
      parts: { cap: one('#d9e1e2'), base: two('solid-gradient', '#6a4c6b', '#eab8c3') },
      layers: [V('lilac milk', { font: 'Dancing Script', weight: 700, size: 52, color: WHITE })],
    },
    {
      templateId: 'ivory-atelier', model: 'cl-ss06', category: 'k-luxury',
      parts: { cap: one('#c09c83'), base: one('#d6d2c4', 'satin') },
      layers: [V('ATELIER', { font: 'Cinzel', weight: 600, size: 34, spacing: 5, color: '#93272c' })],
    },
    // ---- 15 more concepts (26-11-2026) ----
    {
      templateId: 'strawberry-milk', model: 'cl-sc01', category: 'k-dewy',
      parts: { cap: one('#eab8c3'), base: two('solid-gradient', '#cd545b', '#f4f2ec') },
      layers: [T('base', 'strawberry\nmilk', { y: 0.45, font: 'Dancing Script', weight: 700, size: 58, color: '#97233f' })],
    },
    {
      templateId: 'grey-latte', model: 'cl-sc02', category: 'k-minimal',
      parts: { cap: one('#53565a', 'matte'), base: one('#d6d2c4', 'matte') },
      layers: [
        V('LATTE', { font: 'Montserrat', weight: 700, size: 42, spacing: 6, color: '#53565a' }),
        T('cap', 'no.02', { font: 'Instrument Serif', italic: true, weight: 400, size: 20, color: '#d6d2c4' }),
      ],
    },
    {
      templateId: 'rose-quartz', model: 'cl-sc03', category: 'k-luxury',
      parts: { cap: one('#844551'), base: part(solid('#eab8c3'), 'shimmer') },
      layers: [V('Rose Quartz', { font: 'Cormorant Garamond', weight: 600, size: 40, spacing: 1, color: '#844551' })],
    },
    {
      templateId: 'chili-crush', model: 'cl-sc04', category: 'k-velvet',
      parts: { cap: one('#101820', 'matte'), base: one('#e1523d', 'matte') },
      layers: [V('CHILI', { font: 'Bebas Neue', weight: 400, size: 92, spacing: 5, color: '#101820' })],
    },
    {
      templateId: 'honey-glow', model: 'cl-sc05', category: 'k-gradient',
      parts: { cap: one('#c09c83'), base: two('solid-gradient', '#c09c83', '#efdbb2') },
      layers: [V('honey glow', { font: 'Italiana', weight: 400, size: 40, spacing: 2, color: '#7c2529' })],
    },
    {
      templateId: 'coral-reef', model: 'cl-sc06', category: 'k-dewy',
      parts: { cap: jelly('#e5554f', CLEAR), base: filled('#e5554f') },
      layers: [V('CORAL', { y: 0.5, font: 'Montserrat', weight: 700, size: 40, spacing: 6, color: '#7c2529' })],
    },
    {
      templateId: 'silver-mist', model: 'cl-ss01', category: 'k-minimal',
      parts: { cap: one('#8a8d8f'), base: one('#d9e1e2', 'satin') },
      layers: [T('base', 'mist', { y: 0.6, font: 'Playfair Display', italic: true, weight: 400, size: 48, color: '#53565a' })],
    },
    {
      templateId: 'velvet-wine', model: 'cl-ss02', category: 'k-velvet',
      parts: { cap: one('#101820'), base: one('#6f263d', 'matte') },
      layers: [
        T('base', 'VELVET\nWINE', { y: 0.5, font: 'Cinzel', weight: 600, size: 30, spacing: 4, color: '#efdbb2' }),
      ],
    },
    {
      templateId: 'plum-noir', model: 'cl-ss03', category: 'k-luxury',
      parts: { cap: one('#101820'), base: one('#6a4c6b', 'satin') },
      layers: [V('PLUM NOIR', { y: 0.55, font: 'Cinzel', weight: 600, size: 26, spacing: 3, color: '#efdbb2' })],
    },
    {
      templateId: 'peony-bloom', model: 'cl-ss04', category: 'k-gradient',
      parts: { cap: one('#eab8c3'), base: two('solid-gradient', '#ce0058', '#eab8c3') },
      layers: [V('peony', { y: 0.6, font: 'Dancing Script', weight: 700, size: 64, color: WHITE })],
    },
    {
      templateId: 'butter-cream', model: 'cl-ss05', category: 'k-minimal',
      parts: { cap: one('#f4f2ec', 'matte'), base: one('#efdbb2', 'matte') },
      layers: [V('butter cream', { font: 'Plus Jakarta Sans', weight: 700, size: 34, spacing: 1, color: '#c8102e' })],
    },
    {
      templateId: 'ruby-glass', model: 'cl-ss06', category: 'k-dewy',
      parts: { cap: one('#c8102e'), base: filled('#a6192e') },
      layers: [V('RUBY', { y: 0.7, font: 'Bebas Neue', weight: 400, size: 64, spacing: 4, color: '#101820' })],
    },
    {
      templateId: 'seoul-blossom', model: 'cl-sc01', category: 'k-gradient',
      parts: { cap: jelly('#eab8c3', CLEAR), base: two('solid-gradient', '#eab8c3', '#f4f2ec') },
      layers: [T('base', '벚꽃\n틴트', { y: 0.5, font: 'Noto Sans KR', weight: 700, size: 34, color: '#97233f' })],
    },
    {
      templateId: 'graphite-red', model: 'cl-sc06', category: 'k-velvet',
      parts: { cap: one('#53565a', 'matte'), base: one('#53565a', 'matte') },
      layers: [
        V('RED 01', { font: 'Montserrat', weight: 700, size: 40, spacing: 4, color: '#e5554f' }),
        T('cap', '01', { y: 0.332, font: 'Montserrat', weight: 500, size: 18, color: '#e5554f' }),
      ],
    },
    {
      templateId: 'champagne-toast', model: 'cl-ss02', category: 'k-luxury',
      parts: { cap: one('#c09c83'), base: part(solid('#efdbb2'), 'shimmer') },
      layers: [T('base', 'champagne\ntoast', { y: 0.55, font: 'Instrument Serif', italic: true, weight: 400, size: 46, color: '#7c2529' })],
    },
    // ---- Archive II (12/2026): 50 designs after the lip tint looks pinned most now — clear and
    // milky jelly tubes, MLBB rose-browns, pink on pink, pastel rainbow ombrés, deep cherry glass,
    // lime with pink, lilac and baby blue, champagne gold, small vertical lettering along the body
    { templateId: 'milk-rose', model: 'cl-sc01', category: 'k-dewy', parts: { cap: jelly('#ecc7cd', CLEAR), base: filled('#d25b73') }, layers: [T('base', 'milk\nrose', { y: 0.6, font: 'Instrument Serif', italic: true, weight: 400, size: 44, color: WHITE })] },
    { templateId: 'glass-lychee', model: 'cl-sc02', category: 'k-dewy', parts: { cap: jelly(CLEAR), base: filled('#f8a3bc') }, layers: [V('glass lychee', { font: 'Italiana', weight: 400, size: 36, spacing: 2, color: '#9e2a2f' })] },
    { templateId: 'cherry-bomb', model: 'cl-sc03', category: 'k-luxury', parts: { cap: one('#6f263d'), base: filled('#76232f') }, layers: [V('CHERRY BOMB', { y: 0.5, font: 'Bebas Neue', weight: 400, size: 40, spacing: 2, color: WHITE })] },
    { templateId: 'mlbb-01', model: 'cl-sc04', category: 'k-velvet', parts: { cap: one('#ab5c57', 'matte'), base: one('#c58b68', 'matte') }, layers: [V('MLBB 01', { font: 'Montserrat', weight: 600, size: 38, spacing: 6, color: '#f4f2ec' })] },
    { templateId: 'pink-on-pink', model: 'cl-sc05', category: 'k-minimal', parts: { cap: one('#f8a3bc'), base: one('#fabbcb') }, layers: [V('pink on pink', { font: 'Outfit', weight: 600, size: 34, color: '#d25b73' })] },
    { templateId: 'rainbow-sorbet', model: 'cl-sc06', category: 'k-gradient', parts: { cap: jelly('#c1a7e2', CLEAR), base: two('solid-gradient', '#ffb990', '#c1a7e2') }, layers: [V('sorbet', { y: 0.58, font: 'Pacifico', weight: 400, size: 52, color: WHITE })] },
    { templateId: 'lime-kiss', model: 'cl-ss01', category: 'k-gradient', parts: { cap: one('#d4eb8e'), base: one('#f99fc9') }, layers: [T('base', 'LIME\nKISS', { y: 0.6, font: 'Unbounded', weight: 700, size: 30, color: WHITE })] },
    { templateId: 'lilac-veil', model: 'cl-ss02', category: 'k-dewy', parts: { cap: jelly('#d7c6e6', CLEAR), base: filled('#a57fb2') }, layers: [T('base', 'lilac\nveil', { y: 0.6, font: 'Cormorant Garamond', italic: true, weight: 600, size: 40, color: WHITE })] },
    { templateId: 'baby-blue-gloss', model: 'cl-ss03', category: 'k-dewy', parts: { cap: one('#b9d9eb'), base: filled('#e0628a') }, layers: [V('baby blue', { y: 0.62, font: 'Josefin Sans', weight: 600, size: 36, spacing: 4, color: WHITE })] },
    { templateId: 'champagne-rose', model: 'cl-ss04', category: 'k-luxury', parts: { cap: one('#d3bc8d'), base: part(solid('#eabeb0'), 'shimmer') }, layers: [V('champagne rosé', { font: 'Great Vibes', weight: 400, size: 48, color: '#9b2242' })] },
    { templateId: 'fig-latte', model: 'cl-ss05', category: 'k-velvet', parts: { cap: one('#7b6469', 'matte'), base: one('#c4a4a7', 'matte') }, layers: [V('FIG LATTE', { font: 'Syne', weight: 700, size: 36, spacing: 3, color: '#584446' })] },
    { templateId: 'peach-mochi', model: 'cl-ss06', category: 'k-dewy', parts: { cap: one('#ffbe9f', 'matte'), base: jelly('#ff9d6e', '#ffbe9f') }, layers: [V('peach mochi', { y: 0.56, font: 'Quicksand', weight: 700, size: 40, color: WHITE })] },
    { templateId: 'strawberry-syrup', model: 'cl-sc01', category: 'k-dewy', parts: { cap: jelly('#e4002b', '#fabbcb'), base: filled('#e4002b') }, layers: [T('base', 'strawberry\nsyrup', { y: 0.6, font: 'Dancing Script', weight: 700, size: 36, color: WHITE })] },
    { templateId: 'rose-brown', model: 'cl-sc02', category: 'k-velvet', parts: { cap: one('#7a6855', 'matte'), base: one('#a4493d', 'matte') }, layers: [V('rose brown', { font: 'Playfair Display', weight: 600, size: 36, color: '#eabeb0' })] },
    { templateId: 'cotton-candy', model: 'cl-sc03', category: 'k-gradient', parts: { cap: jelly('#abcae9', CLEAR), base: two('solid-gradient', '#f99fc9', '#abcae9') }, layers: [V('cotton candy', { y: 0.54, font: 'Caveat', weight: 700, size: 46, color: '#753bbd' })] },
    { templateId: 'wine-glass', model: 'cl-sc04', category: 'k-luxury', parts: { cap: one('#2d2926'), base: filled('#6d3332') }, layers: [V('WINE GLASS', { y: 0.54, font: 'Cinzel', weight: 600, size: 34, spacing: 4, color: '#d3bc8d' })] },
    { templateId: 'bare-mauve', model: 'cl-sc05', category: 'k-minimal', parts: { cap: one('#d0bec8', 'matte'), base: one('#d0bec8', 'matte') }, layers: [V('bare mauve', { font: 'Jost', weight: 600, size: 32, spacing: 2, color: '#86647a' })] },
    { templateId: 'coral-soda', model: 'cl-sc06', category: 'k-gradient', parts: { cap: jelly('#ff8674', CLEAR), base: filled('#ff585d') }, layers: [V('SODA', { y: 0.66, font: 'Righteous', weight: 400, size: 60, spacing: 3, color: WHITE })] },
    { templateId: 'bow-pink', model: 'cl-ss01', category: 'k-minimal', parts: { cap: one('#f4f2ec'), base: one('#fcafc0') }, layers: [T('base', 'bow', { y: 0.58, font: 'Allura', weight: 400, size: 58, color: '#d25b73' }), T('cap', '♡', { y: 0.34, font: 'Plus Jakarta Sans', weight: 600, size: 20, color: '#fcafc0' })] },
    { templateId: 'midnight-berry', model: 'cl-ss02', category: 'k-luxury', parts: { cap: one('#253746'), base: filled('#861f41') }, layers: [V('midnight berry', { y: 0.5, font: 'Bodoni Moda', weight: 600, size: 32, color: WHITE })] },
    { templateId: 'apricot-tea', model: 'cl-ss03', category: 'k-minimal', parts: { cap: one('#dcbfa6', 'matte'), base: one('#e6a65d', 'matte') }, layers: [V('apricot tea', { font: 'Lora', weight: 600, size: 38, color: '#693f23' })] },
    { templateId: 'jelly-heart', model: 'cl-ss04', category: 'k-dewy', parts: { cap: jelly('#e31c79', CLEAR), base: jelly('#e31c79', '#f99fc9') }, layers: [V('jelly', { y: 0.65, font: 'Lexend', weight: 700, size: 44, color: WHITE }), D('cl-ss04', 'heart', WHITE, 0.38, 0.5, 0.41)] },
    { templateId: 'velvet-cocoa', model: 'cl-ss05', category: 'k-velvet', parts: { cap: one('#4e3629', 'matte'), base: one('#7b6469', 'matte') }, layers: [V('VELVET COCOA', { font: 'Oswald', weight: 600, size: 40, spacing: 3, color: '#e6baa8' })] },
    { templateId: 'pastel-prism', model: 'cl-ss06', category: 'k-gradient', parts: { cap: two('solid-gradient', '#c1a7e2', '#b9d9eb'), base: two('solid-gradient', '#ffb3ab', '#c1a7e2') }, layers: [V('prism', { y: 0.6, font: 'Syne', weight: 700, size: 58, color: '#753bbd' })] },
    { templateId: 'tomato-glaze', model: 'cl-sc01', category: 'k-dewy', parts: { cap: one('#f4f2ec'), base: filled('#e04e39') }, layers: [T('base', 'tomato\nglaze', { y: 0.6, font: 'Poppins', weight: 700, size: 30, color: WHITE })] },
    { templateId: 'hanbok-pink', model: 'cl-sc02', category: 'k-dewy', parts: { cap: one('#b52555'), base: jelly('#e0628a', '#fcafc0') }, layers: [V('한복 핑크', { font: 'Nanum Myeongjo', weight: 700, size: 34, color: WHITE })] },
    { templateId: 'smoky-plum', model: 'cl-sc03', category: 'k-velvet', parts: { cap: one('#584446', 'matte'), base: one('#86647a', 'matte') }, layers: [V('smoky plum', { font: 'Jost', weight: 600, size: 36, spacing: 3, color: '#d0bec8' })] },
    { templateId: 'sheer-petal', model: 'cl-sc04', category: 'k-dewy', parts: { cap: jelly(CLEAR), base: filled('#f2acb9') }, layers: [V('sheer petal', { font: 'Cormorant Garamond', weight: 700, size: 40, spacing: 2, color: '#9e2a2f' })] },
    { templateId: 'golden-hour', model: 'cl-sc05', category: 'k-luxury', parts: { cap: one('#cba052'), base: part(solid('#e6a65d'), 'shimmer') }, layers: [V('golden hour', { font: 'Playfair Display', italic: true, weight: 600, size: 38, color: WHITE })] },
    { templateId: 'ink-red', model: 'cl-sc06', category: 'k-minimal', parts: { cap: one('#2d2926', 'matte'), base: one('#f4f2ec', 'matte') }, layers: [V('ink red', { y: 0.6, font: 'Bodoni Moda', weight: 700, size: 46, color: '#ba0c2f' })] },
    { templateId: 'blueberry-milk', model: 'cl-ss01', category: 'k-dewy', parts: { cap: one('#8d89a5', 'matte'), base: one('#b3b0c4', 'matte') }, layers: [T('base', 'blueberry\nmilk', { y: 0.58, font: 'Quicksand', weight: 700, size: 28, color: '#403a60' })] },
    { templateId: 'guava-pop', model: 'cl-ss02', category: 'k-gradient', parts: { cap: one('#78be20'), base: one('#ff8da1') }, layers: [T('base', 'GUAVA\nPOP!', { y: 0.58, font: 'Archivo Black', weight: 400, size: 30, color: WHITE })] },
    { templateId: 'nude-silk', model: 'cl-ss03', category: 'k-minimal', parts: { cap: one('#d7d2cb'), base: one('#dcbfa6') }, layers: [V('nude silk', { font: 'Italiana', weight: 400, size: 40, spacing: 3, color: '#6e6259' })] },
    { templateId: 'raspberry-ripple', model: 'cl-ss04', category: 'k-gradient', parts: { cap: jelly('#a50034', CLEAR), base: two('solid-gradient', '#a50034', '#fabbcb') }, layers: [V('ripple', { y: 0.62, font: 'Style Script', weight: 400, size: 64, color: WHITE })] },
    { templateId: 'crimson-no7', model: 'cl-ss05', category: 'k-luxury', parts: { cap: one('#101820'), base: one('#a6192e') }, layers: [V('CRIMSON', { y: 0.62, font: 'Cinzel', weight: 700, size: 38, spacing: 5, color: WHITE }), T('cap', 'N°7', { y: 0.34, font: 'Cormorant Garamond', weight: 600, size: 18, color: '#d3bc8d' })] },
    { templateId: 'cloud-lilac', model: 'cl-ss06', category: 'k-minimal', parts: { cap: one('#f4f2ec', 'matte'), base: one('#d7c6e6', 'matte') }, layers: [V('cloud lilac', { font: 'Outfit', weight: 600, size: 36, color: '#753bbd' })] },
    { templateId: 'chili-oil', model: 'cl-sc01', category: 'k-velvet', parts: { cap: one('#7c2529', 'matte'), base: one('#c63527', 'matte') }, layers: [T('base', 'CHILI\nOIL', { y: 0.6, font: 'Anton', weight: 400, size: 34, color: '#ffbe9f' })] },
    { templateId: 'mint-blush', model: 'cl-sc02', category: 'k-gradient', parts: { cap: one('#a2e4b8'), base: jelly('#e0628a', '#ffb1bb') }, layers: [V('mint blush', { font: 'Josefin Sans', weight: 700, size: 34, spacing: 2, color: WHITE })] },
    { templateId: 'dusty-dahlia', model: 'cl-sc03', category: 'k-velvet', parts: { cap: one('#b04a5a', 'matte'), base: one('#c4a4a7', 'matte') }, layers: [V('dahlia', { y: 0.58, font: 'Abril Fatface', weight: 400, size: 50, color: '#9b2242' })] },
    { templateId: 'first-love', model: 'cl-sc04', category: 'k-dewy', parts: { cap: jelly('#fcafc0', CLEAR), base: filled('#e0628a') }, layers: [V('첫사랑', { font: 'Gowun Dodum', weight: 400, size: 44, color: WHITE })] },
    { templateId: 'onyx-rouge', model: 'cl-sc05', category: 'k-luxury', parts: { cap: one('#2d2926'), base: one('#2d2926') }, layers: [V('ONYX ROUGE', { font: 'Montserrat', weight: 700, size: 34, spacing: 6, color: '#c8102e' })] },
    { templateId: 'melon-water', model: 'cl-sc06', category: 'k-dewy', parts: { cap: jelly('#a0dab3', CLEAR), base: filled('#ff8674') }, layers: [V('melon water', { y: 0.57, font: 'Lexend', weight: 600, size: 40, color: WHITE })] },
    { templateId: 'satin-ribbon', model: 'cl-ss01', category: 'k-luxury', parts: { cap: one('#eabeb0'), base: part(solid('#e6baa8'), 'shimmer') }, layers: [T('base', 'satin\nribbon', { y: 0.6, font: 'Parisienne', weight: 400, size: 34, color: '#9b2242' })] },
    { templateId: 'cinnamon-roll', model: 'cl-ss02', category: 'k-velvet', parts: { cap: one('#b58150', 'matte'), base: one('#cda788', 'matte') }, layers: [T('base', 'cinnamon\nroll', { y: 0.6, font: 'Caveat', weight: 700, size: 36, color: '#623b2a' })] },
    { templateId: 'neon-orchid', model: 'cl-ss03', category: 'k-gradient', parts: { cap: one('#bb29bb'), base: two('solid-gradient', '#e10098', '#ff808b') }, layers: [V('ORCHID', { y: 0.6, font: 'Bungee', weight: 400, size: 40, color: WHITE })] },
    { templateId: 'quiet-rose', model: 'cl-ss04', category: 'k-minimal', parts: { cap: one('#f4f2ec'), base: one('#c4a4a7') }, layers: [V('quiet rose', { font: 'EB Garamond', weight: 600, size: 38, spacing: 2, color: '#584446' })] },
    { templateId: 'sakura-dew', model: 'cl-ss05', category: 'k-dewy', parts: { cap: jelly('#f5dadf', CLEAR), base: filled('#e68699') }, layers: [V('sakura dew', { y: 0.6, font: 'Instrument Serif', italic: true, weight: 400, size: 44, color: WHITE })] },
    { templateId: 'brick-velvet', model: 'cl-ss06', category: 'k-velvet', parts: { cap: one('#7c2529', 'matte'), base: one('#9a6a4f', 'matte') }, layers: [V('BRICK VELVET', { font: 'Bebas Neue', weight: 400, size: 52, spacing: 4, color: '#eabeb0' })] },
    { templateId: 'sunny-peach', model: 'cl-sc01', category: 'k-gradient', parts: { cap: one('#f6eb61'), base: jelly('#ff9d6e', '#ffbe9f') }, layers: [T('base', 'sunny\npeach', { y: 0.6, font: 'Pacifico', weight: 400, size: 30, color: WHITE })] },
    { templateId: 'velvet-noir', model: 'cl-sc02', category: 'k-luxury', parts: { cap: one('#84754e'), base: one('#101820', 'matte') }, layers: [V('velvet noir', { font: 'Cormorant Garamond', italic: true, weight: 600, size: 40, color: '#d3bc8d' })] },
    // ---- Archive III (12/2026): 50 cute logos, a bubbly word and drawings around it in one ink (LOGO above)
    { templateId: 'cute-jelly', model: 'cl-sc01', category: 'k-cute', parts: { cap: jelly('#418fde', CLEAR), base: filled('#b9d9eb') }, layers: LOGO('cl-sc01', 'jelly', 'Shrikhand', '#418fde', { size: 46, top: 'bubble', low: 'bubble' }) },
    { templateId: 'cute-mochi', model: 'cl-sc02', category: 'k-cute', parts: { cap: one('#f4f2ec'), base: one('#efdbb2', 'matte') }, layers: LOGO('cl-sc02', 'mochi', 'Fredoka', '#753bbd', { size: 37, weight: 700, top: 'catEars', low: 'sparkle' }) },
    { templateId: 'cute-bunny', model: 'cl-sc03', category: 'k-cute', parts: { cap: one('#f4f2ec'), base: one('#fcafc0') }, layers: LOGO('cl-sc03', 'bunny', 'Chewy', '#e31c79', { y: 0.6, top: 'ears', topY: 0.185, low: 'heart' }) },
    { templateId: 'cute-kitty', model: 'cl-sc04', category: 'k-cute', parts: { cap: one('#f5dadf'), base: one('#fabbcb') }, layers: LOGO('cl-sc04', 'kitty', 'Baloo 2', '#2d2926', { weight: 800, top: 'catEars', topY: 0.205, low: 'paw' }) },
    { templateId: 'cute-cherry', model: 'cl-sc05', category: 'k-cute', parts: { cap: one('#f4f2ec'), base: one('#f5dadf') }, layers: LOGO('cl-sc05', 'cherry', 'Lilita One', '#c8102e', { top: 'cherry', low: 'heart' }) },
    { templateId: 'cute-peachy', model: 'cl-sc06', category: 'k-cute', parts: { cap: one('#ffbe9f'), base: one('#ffbe9f', 'matte') }, layers: LOGO('cl-sc06', 'peachy', 'Grandstander', '#ff6a13', { weight: 900, top: 'leaf', low: 'sparkle' }) },
    { templateId: 'cute-chu', model: 'cl-ss01', category: 'k-cute', parts: { cap: jelly('#e10098', CLEAR), base: one('#f5dadf') }, layers: LOGO('cl-ss01', 'chu~', 'Gluten', '#e10098', { size: 36, weight: 800, top: 'heart', low: 'heart' }) },
    { templateId: 'cute-boba', model: 'cl-ss02', category: 'k-cute', parts: { cap: one('#efdbb2'), base: one('#e0c6ad', 'matte') }, layers: LOGO('cl-ss02', 'boba', 'Titan One', '#5b3427', { size: 32, top: 'bubble', low: 'bubble' }) },
    { templateId: 'cute-honey', model: 'cl-ss03', category: 'k-cute', parts: { cap: one('#f1e6b2'), base: one('#f4f2ec') }, layers: LOGO('cl-ss03', 'honey', 'Sniglet', '#ff8200', { weight: 800, top: 'flower', low: 'drop' }) },
    { templateId: 'cute-fluffy', model: 'cl-ss04', category: 'k-cute', parts: { cap: one('#c1a7e2'), base: one('#c1a7e2') }, layers: LOGO('cl-ss04', 'fluffy', 'Modak', WHITE, { top: 'cloud', low: 'sparkle' }) },
    { templateId: 'cute-sugar', model: 'cl-ss05', category: 'k-cute', parts: { cap: one('#f4f2ec'), base: one('#ecc7cd') }, layers: LOGO('cl-ss05', 'sugar', 'Bagel Fat One', '#e0628a', { top: 'sparkle', low: 'star' }) },
    { templateId: 'cute-dreamy', model: 'cl-ss06', category: 'k-cute', parts: { cap: jelly('#c1a7e2', CLEAR), base: filled('#d7c6e6') }, layers: LOGO('cl-ss06', 'dreamy', 'Shrikhand', '#9063cd', { top: 'moon', low: 'star' }) },
    { templateId: 'cute-bubbly', model: 'cl-sc01', category: 'k-cute', parts: { cap: one('#9cdbd9'), base: one('#f4f2ec') }, layers: LOGO('cl-sc01', 'bubbly', 'Rubik Bubbles', '#00a9ce', { size: 32, orbit: true, low: 'bubble' }) },
    { templateId: 'cute-candy', model: 'cl-sc02', category: 'k-cute', parts: { cap: one('#fcafc0'), base: one('#f5dadf') }, layers: LOGO('cl-sc02', 'candy', 'Chewy', '#ff585d', { size: 41, top: 'bow', topY: 0.27, low: 'sparkle' }) },
    { templateId: 'cute-lovey', model: 'cl-sc03', category: 'k-cute', parts: { cap: one('#f5dadf'), base: one('#f8a3bc') }, layers: LOGO('cl-sc03', 'lovey', 'Pacifico', '#a50034', { top: 'heart', low: 'heart' }) },
    { templateId: 'cute-sunny', model: 'cl-sc04', category: 'k-cute', parts: { cap: one('#f6eb61'), base: one('#f1e6b2') }, layers: LOGO('cl-sc04', 'sunny', 'Fredoka', '#ff8200', { weight: 700, top: 'sun', low: 'sparkle' }) },
    { templateId: 'cute-minty', model: 'cl-sc05', category: 'k-cute', parts: { cap: one('#f4f2ec'), base: one('#a2e4b8') }, layers: LOGO('cl-sc05', 'minty', 'Lilita One', '#00843d', { top: 'leaf', low: 'clover' }) },
    { templateId: 'cute-milky', model: 'cl-sc06', category: 'k-cute', parts: { cap: one('#b9d9eb'), base: one('#f4f2ec') }, layers: LOGO('cl-sc06', 'milky', 'Baloo 2', '#0033a0', { weight: 800, top: 'cloud', low: 'drop' }) },
    { templateId: 'cute-pudding', model: 'cl-ss01', category: 'k-cute', parts: { cap: one('#f1e6b2'), base: one('#f1e6b2') }, layers: LOGO('cl-ss01', 'pudding', 'Titan One', '#693f23', { size: 21, top: 'cherry', low: 'sparkle' }) },
    { templateId: 'cute-daisy', model: 'cl-ss02', category: 'k-cute', parts: { cap: one('#6fa287'), base: one('#6fa287') }, layers: LOGO('cl-ss02', 'daisy', 'Grandstander', WHITE, { size: 33, weight: 900, top: 'flower', low: 'flower' }) },
    { templateId: 'cute-tulip', model: 'cl-ss03', category: 'k-cute', parts: { cap: one('#f4f2ec'), base: one('#f5dadf') }, layers: LOGO('cl-ss03', 'tulip', 'Sniglet', '#d25b73', { weight: 800, top: 'tulip', low: 'leaf' }) },
    { templateId: 'cute-bloom', model: 'cl-ss04', category: 'k-cute', parts: { cap: jelly('#e31c79', CLEAR), base: filled('#fcafc0') }, layers: LOGO('cl-ss04', 'bloom', 'Shrikhand', '#e31c79', { top: 'flower', low: 'flower' }) },
    { templateId: 'cute-sakura', model: 'cl-ss05', category: 'k-cute', parts: { cap: one('#f4f2ec'), base: one('#f5dadf') }, layers: LOGO('cl-ss05', 'sakura', 'Fredoka', '#e0628a', { weight: 700, top: 'flower', low: 'sparkle' }) },
    { templateId: 'cute-lily', model: 'cl-ss06', category: 'k-cute', parts: { cap: one('#d48bc8'), base: one('#d48bc8') }, layers: LOGO('cl-ss06', 'lily', 'Gluten', WHITE, { weight: 800, top: 'leaf', low: 'flower' }) },
    { templateId: 'cute-clover', model: 'cl-sc01', category: 'k-cute', parts: { cap: one('#f4f2ec'), base: one('#d4eb8e') }, layers: LOGO('cl-sc01', 'clover', 'Chewy', '#00843d', { size: 46, top: 'clover', low: 'leaf' }) },
    { templateId: 'cute-froggy', model: 'cl-sc02', category: 'k-cute', parts: { cap: one('#d4eb8e'), base: one('#a0dab3') }, layers: LOGO('cl-sc02', 'froggy', 'Bagel Fat One', '#046a38', { size: 31, top: 'frogEyes', topY: 0.3, low: 'sparkle' }) },
    { templateId: 'cute-piggy', model: 'cl-sc03', category: 'k-cute', parts: { cap: one('#f5dadf'), base: one('#fabbcb') }, layers: LOGO('cl-sc03', 'piggy', 'Baloo 2', '#ff585d', { weight: 800, y: 0.575, top: 'snout', topY: 0.165, low: 'heart' }) },
    { templateId: 'cute-bear', model: 'cl-sc04', category: 'k-cute', parts: { cap: one('#f4f2ec'), base: one('#e6baa8') }, layers: LOGO('cl-sc04', 'bear', 'Titan One', '#693f23', { top: 'bearEars', topY: 0.18, low: 'paw' }) },
    { templateId: 'cute-panda', model: 'cl-sc05', category: 'k-cute', parts: { cap: one('#a0dab3'), base: one('#f4f2ec') }, layers: LOGO('cl-sc05', 'panda', 'Lilita One', '#2d2926', { top: 'bearEars', low: 'leaf' }) },
    { templateId: 'cute-ducky', model: 'cl-sc06', category: 'k-cute', parts: { cap: one('#f4f2ec'), base: one('#f6eb61') }, layers: LOGO('cl-sc06', 'ducky', 'Fredoka', '#ff8200', { weight: 700, top: 'duck', low: 'bubble' }) },
    { templateId: 'cute-fishy', model: 'cl-ss01', category: 'k-cute', parts: { cap: one('#f4f2ec'), base: one('#9cdbd9') }, layers: LOGO('cl-ss01', 'fishy', 'Chewy', '#0085ca', { size: 45, top: 'fish', low: 'bubble' }) },
    { templateId: 'cute-kiss', model: 'cl-ss02', category: 'k-cute', parts: { cap: one('#f4f2ec'), base: one('#f5dadf') }, layers: LOGO('cl-ss02', 'kiss', 'Shrikhand', '#c8102e', { size: 36, top: 'lips', low: 'heart' }) },
    { templateId: 'cute-smooch', model: 'cl-ss03', category: 'k-cute', parts: { cap: one('#f4f2ec'), base: one('#f99fc9') }, layers: LOGO('cl-ss03', 'smooch', 'Rubik Bubbles', '#e10098', { top: 'lips', low: 'heart' }) },
    { templateId: 'cute-glossy', model: 'cl-ss04', category: 'k-cute', parts: { cap: one('#e31c79'), base: two('solid-gradient', '#e31c79', '#f99fc9') }, layers: LOGO('cl-ss04', 'glossy', 'Gluten', WHITE, { weight: 800, top: 'sparkle', low: 'sparkle' }) },
    { templateId: 'cute-juicy', model: 'cl-ss05', category: 'k-cute', parts: { cap: jelly('#ff6a13', CLEAR), base: one('#ffbe9f') }, layers: LOGO('cl-ss05', 'juicy', 'Bagel Fat One', '#ff6a13', { top: 'drop', low: 'sparkle' }) },
    { templateId: 'cute-yummy', model: 'cl-ss06', category: 'k-cute', parts: { cap: one('#f4f2ec'), base: one('#d7c6e6') }, layers: LOGO('cl-ss06', 'yummy', 'Sniglet', '#753bbd', { weight: 800, top: 'heart', low: 'star' }) },
    { templateId: 'cute-moon', model: 'cl-sc01', category: 'k-cute', parts: { cap: one('#253746'), base: one('#253746') }, layers: LOGO('cl-sc01', 'moon', 'Modak', '#f4da40', { size: 45, top: 'moon', low: 'star' }) },
    { templateId: 'cute-twinkle', model: 'cl-sc02', category: 'k-cute', parts: { cap: one('#101820'), base: two('solid-gradient', '#330072', '#9063cd') }, layers: LOGO('cl-sc02', 'twinkle', 'Grandstander', WHITE, { size: 26, weight: 900, orbit: true, low: 'sparkle' }) },
    { templateId: 'cute-cloudy', model: 'cl-sc03', category: 'k-cute', parts: { cap: one('#b9d9eb'), base: one('#f4f2ec') }, layers: LOGO('cl-sc03', 'cloudy', 'Fredoka', '#418fde', { weight: 700, top: 'cloud', low: 'cloud', lowK: 0.5 }) },
    { templateId: 'cute-pop', model: 'cl-sc04', category: 'k-cute', parts: { cap: one('#f4f2ec'), base: one('#f6eb61') }, layers: LOGO('cl-sc04', 'pop!', 'Titan One', '#e4002b', { top: 'star', low: 'sparkle' }) },
    { templateId: 'cute-nana', model: 'cl-sc05', category: 'k-cute', parts: { cap: one('#f4f2ec'), base: one('#f6eb61') }, layers: LOGO('cl-sc05', 'nana', 'Chewy', '#5b3427', { top: 'leaf', low: 'heart' }) },
    { templateId: 'cute-lemon', model: 'cl-sc06', category: 'k-cute', parts: { cap: one('#f4f2ec'), base: one('#f6eb61') }, layers: LOGO('cl-sc06', 'lemon', 'Baloo 2', '#00843d', { weight: 800, top: 'leaf', low: 'sparkle' }) },
    { templateId: 'cute-melon', model: 'cl-ss01', category: 'k-cute', parts: { cap: one('#a2e4b8'), base: one('#ffbe9f') }, layers: LOGO('cl-ss01', 'melon', 'Lilita One', '#00843d', { size: 35, top: 'leaf', low: 'sparkle' }) },
    { templateId: 'cute-plum', model: 'cl-ss02', category: 'k-cute', parts: { cap: one('#4b3048'), base: one('#612c51') }, layers: LOGO('cl-ss02', 'plum', 'Shrikhand', WHITE, { size: 28, top: 'flower', low: 'sparkle' }) },
    { templateId: 'cute-cocoa', model: 'cl-ss03', category: 'k-cute', parts: { cap: one('#4e3629', 'matte'), base: one('#4e3629', 'matte') }, layers: LOGO('cl-ss03', 'cocoa', 'Bagel Fat One', '#efdbb2', { top: 'heart', low: 'bubble' }) },
    { templateId: 'cute-latte', model: 'cl-ss04', category: 'k-cute', parts: { cap: one('#f4f2ec'), base: one('#e0c6ad', 'matte') }, layers: LOGO('cl-ss04', 'latte', 'Gluten', '#623b2a', { weight: 800, top: 'cloud', low: 'heart' }) },
    { templateId: 'cute-sweetie', model: 'cl-ss05', category: 'k-cute', parts: { cap: one('#fcafc0'), base: one('#f4f2ec') }, layers: LOGO('cl-ss05', 'sweetie', 'Pacifico', '#e31c79', { top: 'bow', low: 'heart' }) },
    { templateId: 'cute-berry', model: 'cl-ss06', category: 'k-cute', parts: { cap: one('#a50034'), base: one('#a50034') }, layers: LOGO('cl-ss06', 'berry', 'Rubik Bubbles', WHITE, { top: 'cherry', low: 'sparkle' }) },
    { templateId: 'cute-starry', model: 'cl-sc01', category: 'k-cute', parts: { cap: one('#012169'), base: one('#012169') }, layers: LOGO('cl-sc01', 'starry', 'Titan One', '#ffd100', { size: 32, orbit: true, low: 'star' }) },
    { templateId: 'cute-flutter', model: 'cl-sc02', category: 'k-cute', parts: { cap: one('#d7c6e6'), base: one('#f4f2ec') }, layers: LOGO('cl-sc02', 'flutter', 'Fredoka', '#9063cd', { size: 33, weight: 700, top: 'butterfly', low: 'sparkle' }) },
    {
      templateId: 'blank-liptint', model: 'cl-sc01', category: 'k-minimal',
      parts: { cap: one('#f4f2ec', 'matte'), base: one('#f4f2ec', 'matte') },
      layers: [],
    },
  ];

  function createDesign(templateId = 'blank-liptint', modelId = 'cl-sc01') {
    const tpl = TEMPLATES.find((x) => x.templateId === templateId) || TEMPLATES[0];
    const d = CL.clone(tpl);
    (d.layers || []).forEach((l) => (l.id = CL.uid('ly')));
    if (CL.pantone) CL.pantone.normalizeDesign(d);

    return {
      id: null,
      name: '',
      model: modelId,
      templateId: tpl.templateId,
      parts: d.parts,
      layers: d.layers,
      createdAt: null,
      updatedAt: null,
    };
  }

  // Every container starts as plain clear plastic
  const clearPart = () => ({ fill: solid('#fbfaf7'), finish: 'gloss', surface: 'clear-gradient' });

  /** A blank design on a container, all clear. */
  function createForModel(modelId) {
    const m = CL.models.getModel(modelId);
    const d = createDesign('blank-liptint', m.id);
    d.parts = { cap: clearPart(), base: clearPart() };
    return CL.pantone.normalizeDesign(d);
  }

  // New designs whose photo (assets/archive/<id>.webp) is not rendered yet: kept out of the Archive
  // until it is, so no card shows a broken picture. Take an id out once its photo is in.
  // (Empty since 14 December 2026: all 50 Archive III cute logos are rendered.)
  const UNRENDERED = new Set([]);
  const SAMPLES = TEMPLATES.filter((x) => x.layers.length && !UNRENDERED.has(x.templateId)).map((x) => [x.templateId, x.model]);

  CL.templates = {
    TEMPLATES,
    SAMPLES,
    createDesign,
    createForModel,
  };
})(window.CL);
