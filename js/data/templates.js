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

  /* ---- Cute logos (Archive III): a bubbly word on its own, in ONE ink, as a one-colour print.
     SAFE_W is each body's print width. Wide containers carry the word across, narrow ones along the body.
     A word across a wide container gets its own `size`: about 85% of the print area's width, measured
     on the letters' ink in their font. Filling the whole width put its last letter where the round
     body turns away from the camera, and a heavy face's tail was cut at the edge. */
  const SAFE_W = {
    'cl-sc01': 140, 'cl-sc02': 117, 'cl-sc03': 84, 'cl-sc04': 74, 'cl-sc05': 79, 'cl-sc06': 60,
    'cl-ss01': 111, 'cl-ss02': 102, 'cl-ss03': 76, 'cl-ss04': 83, 'cl-ss05': 78, 'cl-ss06': 59,
  };
  const WIDE = ['cl-sc01', 'cl-sc02', 'cl-ss01', 'cl-ss02'];
  const LOGO = (model, word, font, ink, o = {}) => {
    const wide = WIDE.includes(model), sw = SAFE_W[model];
    return [T('base', word, {
      y: wide ? 0.58 : 0.52, rotation: wide ? 0 : -90, font, weight: o.weight || 400,
      size: o.size || Math.round(sw * (wide ? 0.62 : 0.72)), color: ink,
    })];
  };

  // Archive designs — one per container (Pantone screen colours only)
  const TEMPLATES = [
    {
      templateId: 'cherry-jelly', model: 'cl-sc01', category: 'k-dewy',
      parts: { cap: jelly('#a6192e', '#f1bdc8'), base: filled('#a6192e') },
      layers: [T('base', 'cherry\njelly', { y: 0.6, font: 'Instrument Serif', italic: true, weight: 400, size: 44, color: WHITE })],
    },
    {
      templateId: 'soft-bun', model: 'cl-sc02', category: 'k-velvet',
      parts: { cap: one('#efdbb2', 'matte'), base: one('#efdbb2', 'matte') },
      layers: [V('soft bun', { font: 'Playfair Display', weight: 600, size: 38, color: '#93272c' })],
    },
    {
      templateId: 'red-cap', model: 'cl-sc03', category: 'k-dewy',
      parts: { cap: one('#c8102e'), base: jelly('#e56a54', CLEAR) },
      layers: [V('ROUGE 03', { y: 0.5, font: 'Bebas Neue', weight: 400, size: 50, spacing: 3, color: '#c8102e' })],
    },
    {
      templateId: 'peach-fizz', model: 'cl-sc04', category: 'k-gradient',
      parts: { cap: jelly('#e56a54', CLEAR), base: two('solid-gradient', '#e56a54', '#f1bdc8') },
      layers: [V('fizz', { y: 0.55, font: 'Playfair Display', weight: 600, size: 72, color: WHITE })],
    },
    {
      templateId: 'petal-water', model: 'cl-sc05', category: 'k-dewy',
      parts: { cap: jelly(CLEAR), base: filled('#f1bdc8') },
      layers: [V('petal water', { font: 'Italiana', weight: 400, size: 36, spacing: 2, color: '#874b52' })],
    },
    {
      templateId: 'mauve-line', model: 'cl-sc06', category: 'k-velvet',
      parts: { cap: one('#874b52', 'matte'), base: one('#9c6169', 'matte') },
      layers: [
        V('MAUVE', { y: 0.62, font: 'Montserrat', weight: 700, size: 40, spacing: 5, color: WHITE }),
      ],
    },
    {
      templateId: 'noir-cherry', model: 'cl-ss01', category: 'k-luxury',
      parts: { cap: one('#101820'), base: filled('#9b2242') },
      layers: [T('base', 'noir', { y: 0.66, font: 'Playfair Display', weight: 600, size: 46, color: WHITE })],
    },
    {
      templateId: 'porcelain-rose', model: 'cl-ss02', category: 'k-luxury',
      parts: { cap: one('#f4f2ec'), base: one('#f4f2ec') },
      layers: [
        T('base', 'maison\nrosé', { y: 0.5, font: 'Cormorant Garamond', weight: 600, size: 34, color: '#9b2242' }),
      ],
    },
    {
      templateId: 'berry-ombre', model: 'cl-ss03', category: 'k-gradient',
      parts: { cap: two('solid-gradient', '#9b2242', '#f1bdc8'), base: jelly('#9b2242', '#f1bdc8') },
      layers: [V('BERRY', { y: 0.68, font: 'Montserrat', weight: 700, size: 44, spacing: 4, color: WHITE })],
    },
    {
      templateId: 'sugar-glaze', model: 'cl-ss04', category: 'k-dewy',
      parts: { cap: jelly(CLEAR), base: part(solid('#f1bdc8'), 'shimmer') },
      layers: [V('glaze', { font: 'Dancing Script', weight: 700, size: 66, color: '#874b52' })],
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
      parts: { cap: one('#693c5e'), base: filled('#ba0c2f') },
      layers: [T('base', '자두\n틴트', { y: 0.68, font: 'Noto Sans KR', weight: 700, size: 34, color: WHITE })],
    },
    {
      templateId: 'brick-type', model: 'cl-sc04', category: 'k-velvet',
      parts: { cap: one('#93272c'), base: one('#93272c') },
      layers: [V('BRICK', { font: 'Bebas Neue', weight: 400, size: 88, spacing: 4, color: '#f1bdc8' })],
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
      parts: { cap: one('#d9e1e2'), base: two('solid-gradient', '#693c5e', '#f1bdc8') },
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
      parts: { cap: one('#f1bdc8'), base: two('solid-gradient', '#cd545b', '#f4f2ec') },
      layers: [T('base', 'strawberry\nmilk', { y: 0.45, font: 'Dancing Script', weight: 700, size: 58, color: '#9b2242' })],
    },
    {
      templateId: 'grey-latte', model: 'cl-sc02', category: 'k-minimal',
      parts: { cap: one('#53565a', 'matte'), base: one('#d6d2c4', 'matte') },
      layers: [
        V('LATTE', { font: 'Montserrat', weight: 700, size: 42, spacing: 6, color: '#53565a' }),
      ],
    },
    {
      templateId: 'rose-quartz', model: 'cl-sc03', category: 'k-luxury',
      parts: { cap: one('#874b52'), base: part(solid('#f1bdc8'), 'shimmer') },
      layers: [V('Rose Quartz', { font: 'Cormorant Garamond', weight: 600, size: 40, spacing: 1, color: '#874b52' })],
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
      parts: { cap: jelly('#e56a54', CLEAR), base: filled('#e56a54') },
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
      parts: { cap: one('#101820'), base: one('#693c5e', 'satin') },
      layers: [V('PLUM NOIR', { y: 0.55, font: 'Cinzel', weight: 600, size: 26, spacing: 3, color: '#efdbb2' })],
    },
    {
      templateId: 'peony-bloom', model: 'cl-ss04', category: 'k-gradient',
      parts: { cap: one('#f1bdc8'), base: two('solid-gradient', '#ce0058', '#f1bdc8') },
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
      parts: { cap: jelly('#f1bdc8', CLEAR), base: two('solid-gradient', '#f1bdc8', '#f4f2ec') },
      layers: [T('base', '벚꽃\n틴트', { y: 0.5, font: 'Noto Sans KR', weight: 700, size: 34, color: '#9b2242' })],
    },
    {
      templateId: 'graphite-red', model: 'cl-sc06', category: 'k-velvet',
      parts: { cap: one('#53565a', 'matte'), base: one('#53565a', 'matte') },
      layers: [
        V('RED 01', { font: 'Montserrat', weight: 700, size: 40, spacing: 4, color: '#e1523d' }),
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
    { templateId: 'baby-blue-gloss', model: 'cl-ss03', category: 'k-dewy', parts: { cap: one('#b9d9eb'), base: filled('#e06287') }, layers: [V('baby blue', { y: 0.62, font: 'Josefin Sans', weight: 600, size: 36, spacing: 4, color: WHITE })] },
    { templateId: 'champagne-rose', model: 'cl-ss04', category: 'k-luxury', parts: { cap: one('#d3bc8d'), base: part(solid('#eabeb0'), 'shimmer') }, layers: [V('champagne rosé', { font: 'Great Vibes', weight: 400, size: 48, color: '#9b2242' })] },
    { templateId: 'fig-latte', model: 'cl-ss05', category: 'k-velvet', parts: { cap: one('#7b6469', 'matte'), base: one('#c4a4a7', 'matte') }, layers: [V('FIG LATTE', { font: 'Syne', weight: 700, size: 36, spacing: 3, color: '#584446' })] },
    { templateId: 'peach-mochi', model: 'cl-ss06', category: 'k-dewy', parts: { cap: one('#ffbe9f', 'matte'), base: jelly('#ff9d6e', '#ffbe9f') }, layers: [V('peach mochi', { y: 0.56, font: 'Quicksand', weight: 700, size: 40, color: WHITE })] },
    { templateId: 'strawberry-syrup', model: 'cl-sc01', category: 'k-dewy', parts: { cap: jelly('#e4002b', '#fabbcb'), base: filled('#e4002b') }, layers: [T('base', 'strawberry\nsyrup', { y: 0.6, font: 'Dancing Script', weight: 700, size: 36, color: WHITE })] },
    { templateId: 'rose-brown', model: 'cl-sc02', category: 'k-velvet', parts: { cap: one('#7a6855', 'matte'), base: one('#a4493d', 'matte') }, layers: [V('rose brown', { font: 'Playfair Display', weight: 600, size: 36, color: '#eabeb0' })] },
    { templateId: 'cotton-candy', model: 'cl-sc03', category: 'k-gradient', parts: { cap: jelly('#abcae9', CLEAR), base: two('solid-gradient', '#f99fc9', '#abcae9') }, layers: [V('cotton candy', { y: 0.54, font: 'Caveat', weight: 700, size: 46, color: '#753bbd' })] },
    { templateId: 'wine-glass', model: 'cl-sc04', category: 'k-luxury', parts: { cap: one('#2d2926'), base: filled('#6d3332') }, layers: [V('WINE GLASS', { y: 0.54, font: 'Cinzel', weight: 600, size: 34, spacing: 4, color: '#d3bc8d' })] },
    { templateId: 'bare-mauve', model: 'cl-sc05', category: 'k-minimal', parts: { cap: one('#d0bec7', 'matte'), base: one('#d0bec7', 'matte') }, layers: [V('bare mauve', { font: 'Jost', weight: 600, size: 32, spacing: 2, color: '#86647a' })] },
    { templateId: 'coral-soda', model: 'cl-sc06', category: 'k-gradient', parts: { cap: jelly('#ff8674', CLEAR), base: filled('#ff585d') }, layers: [V('SODA', { y: 0.66, font: 'Righteous', weight: 400, size: 60, spacing: 3, color: WHITE })] },
    { templateId: 'bow-pink', model: 'cl-ss01', category: 'k-minimal', parts: { cap: one('#f4f2ec'), base: one('#fcafc0') }, layers: [T('base', 'bow', { y: 0.58, font: 'Allura', weight: 400, size: 58, color: '#d25b73' })] },
    { templateId: 'midnight-berry', model: 'cl-ss02', category: 'k-luxury', parts: { cap: one('#253746'), base: filled('#861f41') }, layers: [V('midnight berry', { y: 0.5, font: 'Bodoni Moda', weight: 600, size: 32, color: WHITE })] },
    { templateId: 'apricot-tea', model: 'cl-ss03', category: 'k-minimal', parts: { cap: one('#dcbfa6', 'matte'), base: one('#e6a65d', 'matte') }, layers: [V('apricot tea', { font: 'Lora', weight: 600, size: 38, color: '#693f23' })] },
    { templateId: 'jelly-heart', model: 'cl-ss04', category: 'k-dewy', parts: { cap: jelly('#e31c79', CLEAR), base: jelly('#e31c79', '#f99fc9') }, layers: [V('jelly', { y: 0.58, font: 'Lexend', weight: 700, size: 44, color: WHITE })] },
    { templateId: 'velvet-cocoa', model: 'cl-ss05', category: 'k-velvet', parts: { cap: one('#4e3629', 'matte'), base: one('#7b6469', 'matte') }, layers: [V('VELVET COCOA', { font: 'Oswald', weight: 600, size: 40, spacing: 3, color: '#e6baa8' })] },
    { templateId: 'pastel-prism', model: 'cl-ss06', category: 'k-gradient', parts: { cap: two('solid-gradient', '#c1a7e2', '#b9d9eb'), base: two('solid-gradient', '#ffb3ab', '#c1a7e2') }, layers: [V('prism', { y: 0.6, font: 'Syne', weight: 700, size: 58, color: '#753bbd' })] },
    { templateId: 'tomato-glaze', model: 'cl-sc01', category: 'k-dewy', parts: { cap: one('#f4f2ec'), base: filled('#e04e39') }, layers: [T('base', 'tomato\nglaze', { y: 0.6, font: 'Poppins', weight: 700, size: 30, color: WHITE })] },
    { templateId: 'hanbok-pink', model: 'cl-sc02', category: 'k-dewy', parts: { cap: one('#b52555'), base: jelly('#e06287', '#fcafc0') }, layers: [V('한복 핑크', { font: 'Nanum Myeongjo', weight: 700, size: 34, color: WHITE })] },
    { templateId: 'smoky-plum', model: 'cl-sc03', category: 'k-velvet', parts: { cap: one('#584446', 'matte'), base: one('#86647a', 'matte') }, layers: [V('smoky plum', { font: 'Jost', weight: 600, size: 36, spacing: 3, color: '#d0bec7' })] },
    { templateId: 'sheer-petal', model: 'cl-sc04', category: 'k-dewy', parts: { cap: jelly(CLEAR), base: filled('#f2acb9') }, layers: [V('sheer petal', { font: 'Cormorant Garamond', weight: 700, size: 40, spacing: 2, color: '#9e2a2f' })] },
    { templateId: 'golden-hour', model: 'cl-sc05', category: 'k-luxury', parts: { cap: one('#cba052'), base: part(solid('#e6a65d'), 'shimmer') }, layers: [V('golden hour', { font: 'Playfair Display', italic: true, weight: 600, size: 38, color: WHITE })] },
    { templateId: 'ink-red', model: 'cl-sc06', category: 'k-minimal', parts: { cap: one('#2d2926', 'matte'), base: one('#f4f2ec', 'matte') }, layers: [V('ink red', { y: 0.6, font: 'Bodoni Moda', weight: 700, size: 46, color: '#ba0c2f' })] },
    { templateId: 'blueberry-milk', model: 'cl-ss01', category: 'k-dewy', parts: { cap: one('#8d89a5', 'matte'), base: one('#b3b0c4', 'matte') }, layers: [T('base', 'blueberry\nmilk', { y: 0.58, font: 'Quicksand', weight: 700, size: 28, color: '#403a60' })] },
    { templateId: 'guava-pop', model: 'cl-ss02', category: 'k-gradient', parts: { cap: one('#78be20'), base: one('#ff8da1') }, layers: [T('base', 'GUAVA\nPOP!', { y: 0.58, font: 'Archivo Black', weight: 400, size: 30, color: WHITE })] },
    { templateId: 'nude-silk', model: 'cl-ss03', category: 'k-minimal', parts: { cap: one('#d7d2cb'), base: one('#dcbfa6') }, layers: [V('nude silk', { font: 'Italiana', weight: 400, size: 40, spacing: 3, color: '#6e6259' })] },
    { templateId: 'raspberry-ripple', model: 'cl-ss04', category: 'k-gradient', parts: { cap: jelly('#a50034', CLEAR), base: two('solid-gradient', '#a50034', '#fabbcb') }, layers: [V('ripple', { y: 0.62, font: 'Style Script', weight: 400, size: 64, color: WHITE })] },
    { templateId: 'crimson-no7', model: 'cl-ss05', category: 'k-luxury', parts: { cap: one('#101820'), base: one('#a6192e') }, layers: [V('CRIMSON', { y: 0.62, font: 'Cinzel', weight: 700, size: 38, spacing: 5, color: WHITE })] },
    { templateId: 'cloud-lilac', model: 'cl-ss06', category: 'k-minimal', parts: { cap: one('#f4f2ec', 'matte'), base: one('#d7c6e6', 'matte') }, layers: [V('cloud lilac', { font: 'Outfit', weight: 600, size: 36, color: '#753bbd' })] },
    { templateId: 'chili-oil', model: 'cl-sc01', category: 'k-velvet', parts: { cap: one('#7c2529', 'matte'), base: one('#c63527', 'matte') }, layers: [T('base', 'CHILI\nOIL', { y: 0.6, font: 'Anton', weight: 400, size: 34, color: '#ffbe9f' })] },
    { templateId: 'mint-blush', model: 'cl-sc02', category: 'k-gradient', parts: { cap: one('#a2e4b8'), base: jelly('#e06287', '#ffb1bb') }, layers: [V('mint blush', { font: 'Josefin Sans', weight: 700, size: 34, spacing: 2, color: WHITE })] },
    { templateId: 'dusty-dahlia', model: 'cl-sc03', category: 'k-velvet', parts: { cap: one('#b04a5a', 'matte'), base: one('#c4a4a7', 'matte') }, layers: [V('dahlia', { y: 0.58, font: 'Abril Fatface', weight: 400, size: 50, color: '#9b2242' })] },
    { templateId: 'first-love', model: 'cl-sc04', category: 'k-dewy', parts: { cap: jelly('#fcafc0', CLEAR), base: filled('#e06287') }, layers: [V('첫사랑', { font: 'Gowun Dodum', weight: 400, size: 44, color: WHITE })] },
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
    { templateId: 'cute-jelly', model: 'cl-sc01', category: 'k-cute', parts: { cap: jelly('#418fde', CLEAR), base: filled('#b9d9eb') }, layers: LOGO('cl-sc01', 'jelly', 'Shrikhand', '#418fde', { size: 46 }) },
    { templateId: 'cute-mochi', model: 'cl-sc02', category: 'k-cute', parts: { cap: one('#753bbd'), base: one('#efdbb2', 'matte') }, layers: LOGO('cl-sc02', 'mochi', 'Fredoka', '#753bbd', { size: 37, weight: 700 }) },
    { templateId: 'cute-kitty', model: 'cl-sc04', category: 'k-cute', parts: { cap: one('#f5dadf'), base: one('#fabbcb') }, layers: LOGO('cl-sc04', 'kitty', 'Baloo 2', '#2d2926', { weight: 800 }) },
    { templateId: 'cute-cherry', model: 'cl-sc05', category: 'k-cute', parts: { cap: one('#a6192e'), base: one('#ffb1bb') }, layers: LOGO('cl-sc05', 'cherry', 'Lilita One', '#a6192e') },
    { templateId: 'cute-peachy', model: 'cl-sc06', category: 'k-cute', parts: { cap: one('#ffbe9f'), base: one('#ffbe9f', 'matte') }, layers: LOGO('cl-sc06', 'peachy', 'Grandstander', '#ff6a13', { weight: 900 }) },
    { templateId: 'cute-chu', model: 'cl-ss01', category: 'k-cute', parts: { cap: jelly('#e10098', CLEAR), base: one('#f5dadf') }, layers: LOGO('cl-ss01', 'chu~', 'Gluten', '#e10098', { size: 36, weight: 800 }) },
    { templateId: 'cute-boba', model: 'cl-ss02', category: 'k-cute', parts: { cap: one('#efdbb2'), base: one('#e0c6ad', 'matte') }, layers: LOGO('cl-ss02', 'boba', 'Titan One', '#5b3427', { size: 32 }) },
    { templateId: 'cute-honey', model: 'cl-ss03', category: 'k-cute', parts: { cap: one('#f1e6b2'), base: one('#f4f2ec') }, layers: LOGO('cl-ss03', 'honey', 'Sniglet', '#ff8200', { weight: 800 }) },
    { templateId: 'cute-fluffy', model: 'cl-ss04', category: 'k-cute', parts: { cap: one('#c1a7e2'), base: one('#c1a7e2') }, layers: LOGO('cl-ss04', 'fluffy', 'Modak', WHITE) },
    { templateId: 'cute-sugar', model: 'cl-ss05', category: 'k-cute', parts: { cap: one('#fcafc0'), base: one('#b9d9eb') }, layers: LOGO('cl-ss05', 'sugar', 'Bagel Fat One', '#ce0058') },
    { templateId: 'cute-dreamy', model: 'cl-ss06', category: 'k-cute', parts: { cap: jelly('#c1a7e2', CLEAR), base: filled('#d7c6e6') }, layers: LOGO('cl-ss06', 'dreamy', 'Shrikhand', '#9063cd') },
    { templateId: 'cute-bubbly', model: 'cl-sc01', category: 'k-cute', parts: { cap: one('#9cdbd9'), base: one('#f4f2ec') }, layers: LOGO('cl-sc01', 'bubbly', 'Rubik Bubbles', '#00a9ce', { size: 32 }) },
    { templateId: 'cute-candy', model: 'cl-sc02', category: 'k-cute', parts: { cap: one('#fcafc0'), base: one('#f5dadf') }, layers: LOGO('cl-sc02', 'candy', 'Chewy', '#ff585d', { size: 41 }) },
    { templateId: 'cute-lovey', model: 'cl-sc03', category: 'k-cute', parts: { cap: one('#d7c6e6'), base: one('#f8a3bc') }, layers: LOGO('cl-sc03', 'lovey', 'Pacifico', '#a50034') },
    { templateId: 'cute-sunny', model: 'cl-sc04', category: 'k-cute', parts: { cap: one('#f6eb61'), base: one('#f1e6b2') }, layers: LOGO('cl-sc04', 'sunny', 'Fredoka', '#ff8200', { weight: 700 }) },
    { templateId: 'cute-minty', model: 'cl-sc05', category: 'k-cute', parts: { cap: one('#f4f2ec'), base: one('#a2e4b8') }, layers: LOGO('cl-sc05', 'minty', 'Lilita One', '#00843d') },
    { templateId: 'cute-milky', model: 'cl-sc06', category: 'k-cute', parts: { cap: one('#b9d9eb'), base: one('#f4f2ec') }, layers: LOGO('cl-sc06', 'milky', 'Baloo 2', '#0033a0', { weight: 800 }) },
    { templateId: 'cute-pudding', model: 'cl-ss01', category: 'k-cute', parts: { cap: one('#e87722'), base: one('#f1e6b2') }, layers: LOGO('cl-ss01', 'pudding', 'Titan One', '#693f23', { size: 21 }) },
    { templateId: 'cute-daisy', model: 'cl-ss02', category: 'k-cute', parts: { cap: one('#6fa287'), base: one('#6fa287') }, layers: LOGO('cl-ss02', 'daisy', 'Grandstander', WHITE, { size: 33, weight: 900 }) },
    { templateId: 'cute-tulip', model: 'cl-ss03', category: 'k-cute', parts: { cap: one('#6fa287'), base: one('#ff8da1') }, layers: LOGO('cl-ss03', 'tulip', 'Sniglet', '#862633', { weight: 800 }) },
    { templateId: 'cute-bloom', model: 'cl-ss04', category: 'k-cute', parts: { cap: jelly('#e31c79', CLEAR), base: filled('#fcafc0') }, layers: LOGO('cl-ss04', 'bloom', 'Shrikhand', '#e31c79') },
    { templateId: 'cute-sakura', model: 'cl-ss05', category: 'k-cute', parts: { cap: one('#f4f2ec'), base: one('#f5dadf') }, layers: LOGO('cl-ss05', 'sakura', 'Fredoka', '#e06287', { weight: 700 }) },
    { templateId: 'cute-lily', model: 'cl-ss06', category: 'k-cute', parts: { cap: one('#d48bc8'), base: one('#d48bc8') }, layers: LOGO('cl-ss06', 'lily', 'Gluten', WHITE, { weight: 800 }) },
    { templateId: 'cute-clover', model: 'cl-sc01', category: 'k-cute', parts: { cap: one('#f4f2ec'), base: one('#d4eb8e') }, layers: LOGO('cl-sc01', 'clover', 'Chewy', '#00843d', { size: 46 }) },
    { templateId: 'cute-froggy', model: 'cl-sc02', category: 'k-cute', parts: { cap: one('#d4eb8e'), base: one('#a0dab3') }, layers: LOGO('cl-sc02', 'froggy', 'Bagel Fat One', '#046a38', { size: 31 }) },
    { templateId: 'cute-bear', model: 'cl-sc04', category: 'k-cute', parts: { cap: one('#f4f2ec'), base: one('#e6baa8') }, layers: LOGO('cl-sc04', 'bear', 'Titan One', '#693f23') },
    { templateId: 'cute-panda', model: 'cl-sc05', category: 'k-cute', parts: { cap: one('#a0dab3'), base: one('#f4f2ec') }, layers: LOGO('cl-sc05', 'panda', 'Lilita One', '#2d2926') },
    { templateId: 'cute-ducky', model: 'cl-sc06', category: 'k-cute', parts: { cap: one('#f6eb61'), base: one('#abcae9') }, layers: LOGO('cl-sc06', 'ducky', 'Fredoka', '#0033a0', { weight: 700 }) },
    { templateId: 'cute-fishy', model: 'cl-ss01', category: 'k-cute', parts: { cap: one('#f4f2ec'), base: one('#9cdbd9') }, layers: LOGO('cl-ss01', 'fishy', 'Chewy', '#0085ca', { size: 45 }) },
    { templateId: 'cute-kiss', model: 'cl-ss02', category: 'k-cute', parts: { cap: one('#f5dadf'), base: one('#e4002b') }, layers: LOGO('cl-ss02', 'kiss', 'Shrikhand', WHITE, { size: 36 }) },
    { templateId: 'cute-smooch', model: 'cl-ss03', category: 'k-cute', parts: { cap: one('#f4f2ec'), base: one('#f99fc9') }, layers: LOGO('cl-ss03', 'smooch', 'Rubik Bubbles', '#e10098') },
    { templateId: 'cute-glossy', model: 'cl-ss04', category: 'k-cute', parts: { cap: one('#e31c79'), base: two('solid-gradient', '#e31c79', '#f99fc9') }, layers: LOGO('cl-ss04', 'glossy', 'Gluten', WHITE, { weight: 800 }) },
    { templateId: 'cute-juicy', model: 'cl-ss05', category: 'k-cute', parts: { cap: jelly('#ff6a13', CLEAR), base: one('#ffbe9f') }, layers: LOGO('cl-ss05', 'juicy', 'Bagel Fat One', '#ff6a13') },
    { templateId: 'cute-yummy', model: 'cl-ss06', category: 'k-cute', parts: { cap: one('#ffb1bb'), base: one('#d7c6e6') }, layers: LOGO('cl-ss06', 'yummy', 'Sniglet', '#753bbd', { weight: 800 }) },
    { templateId: 'cute-moon', model: 'cl-sc01', category: 'k-cute', parts: { cap: one('#253746'), base: one('#253746') }, layers: LOGO('cl-sc01', 'moon', 'Modak', '#f4da40', { size: 45 }) },
    { templateId: 'cute-twinkle', model: 'cl-sc02', category: 'k-cute', parts: { cap: one('#101820'), base: two('solid-gradient', '#330072', '#9063cd') }, layers: LOGO('cl-sc02', 'twinkle', 'Grandstander', WHITE, { size: 26, weight: 900 }) },
    { templateId: 'cute-cloudy', model: 'cl-sc03', category: 'k-cute', parts: { cap: one('#f4f2ec'), base: one('#8bb8e8') }, layers: LOGO('cl-sc03', 'cloudy', 'Fredoka', '#0033a0', { weight: 700 }) },
    { templateId: 'cute-pop', model: 'cl-sc04', category: 'k-cute', parts: { cap: one('#ffd100'), base: one('#ee2737') }, layers: LOGO('cl-sc04', 'pop!', 'Titan One', WHITE) },
    { templateId: 'cute-nana', model: 'cl-sc05', category: 'k-cute', parts: { cap: one('#623b2a'), base: one('#ffd100') }, layers: LOGO('cl-sc05', 'nana', 'Chewy', '#5b3427') },
    { templateId: 'cute-lemon', model: 'cl-sc06', category: 'k-cute', parts: { cap: one('#f4f2ec'), base: one('#f6eb61') }, layers: LOGO('cl-sc06', 'lemon', 'Baloo 2', '#00843d', { weight: 800 }) },
    { templateId: 'cute-melon', model: 'cl-ss01', category: 'k-cute', parts: { cap: one('#a2e4b8'), base: one('#ffbe9f') }, layers: LOGO('cl-ss01', 'melon', 'Lilita One', '#00843d', { size: 35 }) },
    { templateId: 'cute-plum', model: 'cl-ss02', category: 'k-cute', parts: { cap: one('#4b3048'), base: one('#612c51') }, layers: LOGO('cl-ss02', 'plum', 'Shrikhand', WHITE, { size: 28 }) },
    { templateId: 'cute-cocoa', model: 'cl-ss03', category: 'k-cute', parts: { cap: one('#4e3629', 'matte'), base: one('#4e3629', 'matte') }, layers: LOGO('cl-ss03', 'cocoa', 'Bagel Fat One', '#efdbb2') },
    { templateId: 'cute-latte', model: 'cl-ss04', category: 'k-cute', parts: { cap: one('#623b2a'), base: one('#e0c6ad', 'matte') }, layers: LOGO('cl-ss04', 'latte', 'Gluten', '#623b2a', { weight: 800 }) },
    { templateId: 'cute-sweetie', model: 'cl-ss05', category: 'k-cute', parts: { cap: one('#fcafc0'), base: one('#f4f2ec') }, layers: LOGO('cl-ss05', 'sweetie', 'Pacifico', '#e31c79') },
    { templateId: 'cute-berry', model: 'cl-ss06', category: 'k-cute', parts: { cap: one('#a50034'), base: one('#a50034') }, layers: LOGO('cl-ss06', 'berry', 'Rubik Bubbles', WHITE) },
    { templateId: 'cute-starry', model: 'cl-sc01', category: 'k-cute', parts: { cap: one('#012169'), base: one('#012169') }, layers: LOGO('cl-sc01', 'starry', 'Titan One', '#ffd100', { size: 32 }) },
    { templateId: 'cute-flutter', model: 'cl-sc02', category: 'k-cute', parts: { cap: one('#d7c6e6'), base: one('#f4f2ec') }, layers: LOGO('cl-sc02', 'flutter', 'Fredoka', '#9063cd', { size: 33, weight: 700 }) },
    {
      templateId: 'fig', model: 'cl-sc05', category: 'k-dewy',
      parts: { cap: jelly(CLEAR), base: filled('#6f263d') },
      layers: [V('fig', { font: 'Shrikhand', weight: 400, size: 46, color: '#bfcc80' })],
    },
    {
      templateId: 'blank-liptint', model: 'cl-sc01', category: 'k-minimal',
      parts: { cap: one('#f4f2ec', 'matte'), base: one('#f4f2ec', 'matte') },
      layers: [],
    },
  ];

  /* Designs with a paper box of their own (docs/packaging.md): the flat artwork, and the web fonts it is
     lettered in as [family, weight, the letters it uses]. Two more pictures each: <id>-box, and <id>-set
     with the lipstick beside it. A box counts once both are rendered (UNBOXED holds it back until then). */
  const BOXES = {
    fig: { art: 'assets/boxes/fig.svg?v=7', fonts: [['Shrikhand', 400, 'fig']] },
    'cute-cherry': { art: 'assets/boxes/cute-cherry.svg?v=4', fonts: [['Lilita One', 400, 'cherry']] },
    'peach-mochi': { art: 'assets/boxes/peach-mochi.svg?v=4', fonts: [['Quicksand', 700, 'peach mochi']] },
    'pastel-prism': { art: 'assets/boxes/pastel-prism.svg?v=4', fonts: [['Syne', 700, 'prism']] },
    'cute-pop': { art: 'assets/boxes/cute-pop.svg?v=4', fonts: [['Titan One', 400, 'pop!']] },
    'cute-froggy': { art: 'assets/boxes/cute-froggy.svg?v=4', fonts: [['Bagel Fat One', 400, 'froggy']] },
    'cute-glossy': { art: 'assets/boxes/cute-glossy.svg?v=4', fonts: [['Gluten', 800, 'glossy']] },
    'satin-ribbon': { art: 'assets/boxes/satin-ribbon.svg?v=4', fonts: [['Parisienne', 400, 'satin ribbon']] },
    'peony-bloom': { art: 'assets/boxes/peony-bloom.svg?v=4', fonts: [['Dancing Script', 700, 'peony']] },
    'guava-pop': { art: 'assets/boxes/guava-pop.svg?v=4', fonts: [['Archivo Black', 400, 'GUAVA POP!']] },
    'wine-glass': { art: 'assets/boxes/wine-glass.svg?v=4', fonts: [['Cinzel', 600, 'WINE GLASS']] },
    'porcelain-rose': { art: 'assets/boxes/porcelain-rose.svg?v=4', fonts: [['Cormorant Garamond', 600, 'maison rosé']] },
  };
  const UNBOXED = new Set([]);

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
  const SHOWN = TEMPLATES.filter((x) => x.layers.length && !UNRENDERED.has(x.templateId));
  const SAMPLES = SHOWN.map((x) => [x.templateId, x.model]);
  const BOXED = SHOWN.filter((x) => BOXES[x.templateId] && !UNBOXED.has(x.templateId));
  /** The Archive's cards in a mixed order for this seed (any whole number): [templateId, model] each.
   *  boxed: only the designs with a paper box. */
  const mixedSamples = (seed, boxed) => mixed(boxed ? BOXED : SHOWN, seed).map((x) => [x.templateId, x.model]);

  /** The mix of this visit to a page: a new one each time it is opened, the same one when it is come back to (Back), so what was seen
   *  or scrolled to is still there → { seed, back }. Kept in the history entry itself: a page reloaded on the way (the Studio) forgets
   *  all else, and Back then showed another mix. */
  const seeds = new Map(); // history entry -> its mix, for an entry written anew without it (Back with the menu open: app.js, stay)
  const visit = () => {
    const st = history.state, entry = st && st.id, kept = entry && (st.seed || seeds.get(entry)), seed = kept || (Math.random() * 2 ** 31) | 0 || 1;
    if (entry) {
      seeds.set(entry, seed);
      if (st.seed !== seed) try { history.replaceState(Object.assign({}, st, { seed }), ''); } catch (e) { /* the mix is new after a reload */ }
    }
    return { seed, back: !!kept };
  };

  /** The Archive's order: mixed, not in the order the designs were made (all the cute-logo ones came
   *  last), and a new mix each time the Archive is opened (js/pages/gallery.js picks the seed). A card
   *  next to another, or one to four places on (the card under it on a phone's two columns, a
   *  laptop's three or a desktop's four), is kept off the same container and the same colour family
   *  where the rest allows. */
  function mixed(list, start) {
    let seed = start | 0;
    const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const pool = list.slice();
    for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    // colour family of the part that shows most (the cap, else the body): near white, dark, or a hue band
    const family = (x) => {
      const f = ((x.parts.cap && x.parts.cap.fill) || (x.parts.base && x.parts.base.fill) || {});
      const hex = f.stops ? f.stops[0].c : f.color || f.hex || '#ffffff';
      const n = parseInt(String(hex).slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
      if (l > 0.9 || mx - mn < 0.08) return l > 0.6 ? 'light' : l < 0.3 ? 'dark' : 'grey';
      if (l < 0.18) return 'dark';
      let h = mx === r ? (g - b) / (mx - mn) : mx === g ? 2 + (b - r) / (mx - mn) : 4 + (r - g) / (mx - mn);
      h = (h * 60 + 360) % 360;
      return 'h' + Math.floor(((h + 15) % 360) / 30);
    };
    const fam = new Map(pool.map((x) => [x, family(x)]));
    const out = [];
    const near = (k) => [1, 2, 3, 4].map((d) => out[out.length - d]).filter(Boolean).slice(0, k);
    while (pool.length) {
      const ok = (x, k) => near(k).every((y) => y.model !== x.model && fam.get(y) !== fam.get(x));
      let i = pool.findIndex((x) => ok(x, 4));
      if (i < 0) i = pool.findIndex((x) => ok(x, 2));
      if (i < 0) i = pool.findIndex((x) => ok(x, 1));
      if (i < 0) i = 0;
      out.push(pool.splice(i, 1)[0]);
    }
    return out;
  }

  CL.templates = {
    TEMPLATES,
    SAMPLES,
    mixedSamples,
    visit,
    createDesign,
    /** The picture of an Archive design (id-box: its paper box, id-set: both): 960 x 1200. */
    photo: (id) => `assets/archive/${id}.webp?v=47`,
    /** The paper box of an Archive design ({ art, fonts, model: the container it is made for }), or null. */
    boxOf: (id) => (BOXES[id] ? Object.assign({ model: TEMPLATES.find((x) => x.templateId === id).model }, BOXES[id]) : null),
    createForModel,
  };
})(window.CL);
