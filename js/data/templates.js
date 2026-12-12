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
    { templateId: 'cotton-candy', model: 'cl-sc03', category: 'k-gradient', parts: { cap: jelly('#abcae9', CLEAR), base: two('solid-gradient', '#f99fc9', '#abcae9') }, layers: [V('cotton candy', { y: 0.56, font: 'Caveat', weight: 700, size: 46, color: '#753bbd' })] },
    { templateId: 'wine-glass', model: 'cl-sc04', category: 'k-luxury', parts: { cap: one('#2d2926'), base: filled('#6d3332') }, layers: [V('WINE GLASS', { y: 0.6, font: 'Cinzel', weight: 600, size: 34, spacing: 4, color: '#d3bc8d' })] },
    { templateId: 'bare-mauve', model: 'cl-sc05', category: 'k-minimal', parts: { cap: one('#d0bec8', 'matte'), base: one('#d0bec8', 'matte') }, layers: [V('bare mauve', { font: 'Jost', weight: 600, size: 32, spacing: 2, color: '#86647a' })] },
    { templateId: 'coral-soda', model: 'cl-sc06', category: 'k-gradient', parts: { cap: jelly('#ff8674', CLEAR), base: filled('#ff585d') }, layers: [V('SODA', { y: 0.66, font: 'Righteous', weight: 400, size: 60, spacing: 3, color: WHITE })] },
    { templateId: 'bow-pink', model: 'cl-ss01', category: 'k-minimal', parts: { cap: one('#f4f2ec'), base: one('#fcafc0') }, layers: [T('base', 'bow', { y: 0.58, font: 'Allura', weight: 400, size: 58, color: '#d25b73' }), T('cap', '♡', { y: 0.34, font: 'Plus Jakarta Sans', weight: 600, size: 20, color: '#fcafc0' })] },
    { templateId: 'midnight-berry', model: 'cl-ss02', category: 'k-luxury', parts: { cap: one('#253746'), base: filled('#861f41') }, layers: [V('midnight berry', { y: 0.55, font: 'Bodoni Moda', weight: 600, size: 32, color: WHITE })] },
    { templateId: 'apricot-tea', model: 'cl-ss03', category: 'k-minimal', parts: { cap: one('#dcbfa6', 'matte'), base: one('#e6a65d', 'matte') }, layers: [V('apricot tea', { font: 'Lora', weight: 600, size: 38, color: '#693f23' })] },
    { templateId: 'jelly-heart', model: 'cl-ss04', category: 'k-dewy', parts: { cap: jelly('#e31c79', CLEAR), base: jelly('#e31c79', '#f99fc9') }, layers: [V('jelly ♡', { y: 0.58, font: 'Lexend', weight: 700, size: 44, color: WHITE })] },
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
    { templateId: 'melon-water', model: 'cl-sc06', category: 'k-dewy', parts: { cap: jelly('#a0dab3', CLEAR), base: filled('#ff8674') }, layers: [V('melon water', { y: 0.58, font: 'Lexend', weight: 600, size: 40, color: WHITE })] },
    { templateId: 'satin-ribbon', model: 'cl-ss01', category: 'k-luxury', parts: { cap: one('#eabeb0'), base: part(solid('#e6baa8'), 'shimmer') }, layers: [T('base', 'satin\nribbon', { y: 0.6, font: 'Parisienne', weight: 400, size: 34, color: '#9b2242' })] },
    { templateId: 'cinnamon-roll', model: 'cl-ss02', category: 'k-velvet', parts: { cap: one('#b58150', 'matte'), base: one('#cda788', 'matte') }, layers: [T('base', 'cinnamon\nroll', { y: 0.6, font: 'Caveat', weight: 700, size: 36, color: '#623b2a' })] },
    { templateId: 'neon-orchid', model: 'cl-ss03', category: 'k-gradient', parts: { cap: one('#bb29bb'), base: two('solid-gradient', '#e10098', '#ff808b') }, layers: [V('ORCHID', { y: 0.6, font: 'Bungee', weight: 400, size: 40, color: WHITE })] },
    { templateId: 'quiet-rose', model: 'cl-ss04', category: 'k-minimal', parts: { cap: one('#f4f2ec'), base: one('#c4a4a7') }, layers: [V('quiet rose', { font: 'EB Garamond', weight: 600, size: 38, spacing: 2, color: '#584446' })] },
    { templateId: 'sakura-dew', model: 'cl-ss05', category: 'k-dewy', parts: { cap: jelly('#f5dadf', CLEAR), base: filled('#e68699') }, layers: [V('sakura dew', { y: 0.6, font: 'Instrument Serif', italic: true, weight: 400, size: 44, color: WHITE })] },
    { templateId: 'brick-velvet', model: 'cl-ss06', category: 'k-velvet', parts: { cap: one('#7c2529', 'matte'), base: one('#9a6a4f', 'matte') }, layers: [V('BRICK VELVET', { font: 'Bebas Neue', weight: 400, size: 52, spacing: 4, color: '#eabeb0' })] },
    { templateId: 'sunny-peach', model: 'cl-sc01', category: 'k-gradient', parts: { cap: one('#f6eb61'), base: jelly('#ff9d6e', '#ffbe9f') }, layers: [T('base', 'sunny\npeach', { y: 0.6, font: 'Pacifico', weight: 400, size: 30, color: WHITE })] },
    { templateId: 'velvet-noir', model: 'cl-sc02', category: 'k-luxury', parts: { cap: one('#84754e'), base: one('#101820', 'matte') }, layers: [V('velvet noir', { font: 'Cormorant Garamond', italic: true, weight: 600, size: 40, color: '#d3bc8d' })] },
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

  // Archive II designs whose photo (assets/archive/<id>.webp) is not rendered yet: kept out of the
  // Archive until it is, so no card shows a broken picture. Take an id out once its photo is in.
  const UNRENDERED = new Set([
    'bare-mauve', 'coral-soda', 'bow-pink', 'midnight-berry', 'apricot-tea', 'jelly-heart',
    'velvet-cocoa', 'pastel-prism', 'tomato-glaze', 'hanbok-pink', 'smoky-plum', 'sheer-petal',
    'golden-hour', 'ink-red', 'blueberry-milk', 'guava-pop', 'nude-silk', 'raspberry-ripple',
    'crimson-no7', 'cloud-lilac', 'chili-oil', 'mint-blush', 'dusty-dahlia', 'first-love',
    'onyx-rouge', 'melon-water', 'satin-ribbon', 'cinnamon-roll', 'neon-orchid', 'quiet-rose',
    'sakura-dew', 'brick-velvet', 'sunny-peach', 'velvet-noir',
  ]);
  const SAMPLES = TEMPLATES.filter((x) => x.layers.length && !UNRENDERED.has(x.templateId)).map((x) => [x.templateId, x.model]);

  CL.templates = {
    TEMPLATES,
    SAMPLES,
    createDesign,
    createForModel,
  };
})(window.CL);
