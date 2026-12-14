/* ==========================================================
   COSLAB — Lettering fonts, grouped by look.
   All are on Google Fonts; the exporter embeds the used glyphs.
   ========================================================== */
(function (CL) {
  const GROUPS = [
    { id: 'clean', en: 'Clean', vi: 'Gọn', fonts: ['Plus Jakarta Sans', 'Montserrat', 'Be Vietnam Pro', 'Raleway', 'Josefin Sans', 'Quicksand', 'Lexend', 'Nunito', 'Outfit', 'Jost', 'Manrope', 'Poppins'] },
    { id: 'elegant', en: 'Elegant', vi: 'Sang', fonts: ['Playfair Display', 'Cormorant Garamond', 'Cinzel', 'Italiana', 'Instrument Serif', 'Bodoni Moda', 'Lora', 'Prata', 'Marcellus', 'EB Garamond', 'Gilda Display', 'Forum'] },
    { id: 'script', en: 'Script', vi: 'Viết tay', fonts: ['Dancing Script', 'Great Vibes', 'Style Script', 'Charm', 'Pacifico', 'Lobster', 'Allura', 'Parisienne', 'Sacramento', 'Caveat', 'Alex Brush', 'Satisfy'] },
    { id: 'bold', en: 'Bold', vi: 'Đậm', fonts: ['Bebas Neue', 'Oswald', 'Anton', 'Abril Fatface', 'Righteous', 'Paytone One', 'Archivo Black', 'Syne', 'Unbounded', 'Bungee', 'Alfa Slab One', 'Monoton'] },
    { id: 'cute', en: 'Cute', vi: 'Dễ thương', fonts: ['Fredoka', 'Chewy', 'Modak', 'Rubik Bubbles', 'Baloo 2', 'Shrikhand', 'Lilita One', 'Titan One', 'Bagel Fat One', 'Sniglet', 'Grandstander', 'Gluten'] },
    { id: 'korean', en: 'Korean', vi: 'Hàn', fonts: ['Noto Sans KR', 'Nanum Myeongjo', 'Gowun Dodum', 'Jua', 'Black Han Sans', 'Nanum Pen Script', 'Nanum Gothic', 'Gowun Batang', 'Do Hyeon', 'Gaegu', 'Song Myung', 'Hi Melody'] },
  ];

  // Lettering fonts, loaded only where lettering is shown (Studio, Saved): index.html loads just the UI
  // faces, so other pages don't pay for ~900 @font-face rules they never use
  const EXTRA = [
    'Cinzel:wght@400;600;700', 'Italiana', 'Instrument+Serif:ital@0;1', 'Playfair+Display:ital,wght@0,400;0,600;0,700;1,400',
    'Montserrat:wght@400;500;600;700', 'Cormorant+Garamond:wght@400;600;700', 'Bebas+Neue', 'Dancing+Script:wght@400;600;700',
    'Be+Vietnam+Pro:wght@400;600;700', 'Raleway:wght@400;600;700', 'Josefin+Sans:wght@400;600;700', 'Quicksand:wght@400;600;700',
    'Bodoni+Moda:wght@400;600;700', 'Lora:wght@400;600;700', 'Prata', 'Great+Vibes', 'Style+Script', 'Charm:wght@400;700', 'Pacifico', 'Lobster',
    'Oswald:wght@400;600;700', 'Anton', 'Abril+Fatface', 'Righteous', 'Paytone+One',
    'Lexend:wght@400;600;700', 'Nunito:wght@400;600;700', 'Outfit:wght@400;600;700', 'Jost:wght@400;600;700', 'Manrope:wght@400;600;700', 'Poppins:wght@400;600;700',
    'Marcellus', 'EB+Garamond:wght@400;600;700', 'Gilda+Display', 'Forum', 'Allura', 'Parisienne',
    'Sacramento', 'Caveat:wght@400;600;700', 'Alex+Brush', 'Satisfy', 'Archivo+Black', 'Syne:wght@400;600;700',
    'Unbounded:wght@400;600;700', 'Bungee', 'Alfa+Slab+One', 'Monoton', 'Nanum+Gothic:wght@400;700', 'Gowun+Batang:wght@400;700',
    'Do+Hyeon', 'Gaegu:wght@400;700', 'Song+Myung', 'Hi+Melody',
    'Nanum+Myeongjo:wght@400;700', 'Gowun+Dodum', 'Jua', 'Black+Han+Sans', 'Nanum+Pen+Script',
    'Fredoka:wght@400;600;700', 'Chewy', 'Modak', 'Rubik+Bubbles', 'Baloo+2:wght@600;700;800', 'Shrikhand', 'Lilita+One',
    'Titan+One', 'Bagel+Fat+One', 'Sniglet:wght@400;800', 'Grandstander:wght@600;800;900', 'Gluten:wght@600;800',
  ];

  // Korean, Chinese, Japanese and Arabic faces: the UI needs them only in those languages, lettering always
  const INTL = ['Noto+Sans+KR:wght@400;500;700', 'Noto+Sans+SC:wght@400;700', 'Noto+Sans+JP:wght@400;700', 'Noto+Naskh+Arabic:wght@400;700'];

  const sheets = {};
  /** Add a font stylesheet once (the font files themselves load only when a glyph is drawn). */
  function addSheet(id, families) {
    if (!sheets[id]) {
      sheets[id] = new Promise((resolve) => {
        const el = document.createElement('link');
        el.rel = 'stylesheet';
        el.href = 'https://fonts.googleapis.com/css2?family=' + families.join('&family=') + '&display=swap';
        el.onload = resolve;
        el.onerror = () => { delete sheets[id]; el.remove(); resolve(); };
        document.head.append(el);
      });
    }
    return sheets[id];
  }
  const loadIntl = () => addSheet('intl', INTL);
  const load = () => Promise.all([addSheet('extra', EXTRA), loadIntl()]);

  // The sheets one piece of lettering needs, and no more (a save from the Archive pulled in both big
  // sheets): Plus Jakarta Sans comes with the page (index.html), the Noto faces with the international
  // sheet, any other face with its own entry of the lettering sheet, or that whole sheet once it is
  // asked for anyway (the Studio, Saved). Korean, Chinese, Japanese or Arabic letters in any face are
  // drawn from the international faces (lipstick-svg.js FONT_FALLBACK).
  const INTL_FACE = /^Noto (Sans (KR|SC|JP)|Naskh Arabic)$/;
  const INTL_TEXT = /[؀-ۿݐ-ݿᄀ-ᇿ⺀-鿿가-힯豈-﫿＀-￯]/;
  const specOf = (family) => EXTRA.find((s) => s.split(':')[0].replace(/\+/g, ' ') === family);
  function sheetsFor(tx) {
    const want = [];
    const intlFace = INTL_FACE.test(tx.font);
    if (intlFace || INTL_TEXT.test(tx.content || '')) want.push(loadIntl());
    const spec = intlFace ? null : specOf(tx.font);
    if (spec) want.push(sheets.extra || addSheet('face:' + tx.font, [spec]));
    return Promise.all(want);
  }

  /** Resolves when `tx.font` can be measured (or could not be loaded). */
  async function ready(tx) {
    await sheetsFor(tx);
    try {
      await document.fonts.load(`${tx.italic ? 'italic ' : ''}${tx.weight || 400} 20px '${tx.font}'`, tx.content || 'A');
    } catch (e) { /* fallback font is used */ }
  }

  // The weights each face really has (and are loaded above): the Studio offers only these, so no
  // weight is ever faked by the browser. A face missing here has one weight, 400.
  const THREE = [400, 600, 700], TWO = [400, 700];
  const WEIGHTS = {
    'Plus Jakarta Sans': THREE, Montserrat: THREE, 'Be Vietnam Pro': THREE, Raleway: THREE, 'Josefin Sans': THREE,
    Quicksand: THREE, Lexend: THREE, Nunito: THREE, Outfit: THREE, Jost: THREE, Manrope: THREE, Poppins: THREE,
    'Playfair Display': THREE, 'Cormorant Garamond': THREE, Cinzel: THREE, 'Bodoni Moda': THREE, Lora: THREE, 'EB Garamond': THREE,
    'Dancing Script': THREE, Caveat: THREE, Oswald: THREE, Syne: THREE, Unbounded: THREE,
    Fredoka: THREE, 'Baloo 2': [600, 700, 800], Sniglet: [400, 800], Grandstander: [600, 800, 900], Gluten: [600, 800],
    Charm: TWO, 'Noto Sans KR': TWO, 'Nanum Myeongjo': TWO, 'Nanum Gothic': TWO, 'Gowun Batang': TWO, Gaegu: TWO,
  };
  const weights = (family) => WEIGHTS[family] || [400];
  /** The face's own weight nearest to `w` (a heavier one on a tie). */
  const snapWeight = (family, w = 400) => weights(family).reduce((best, x) => (Math.abs(x - w) < Math.abs(best - w) || (Math.abs(x - w) === Math.abs(best - w) && x > best) ? x : best));

  CL.fonts = { GROUPS, load, loadIntl, ready, weights, snapWeight };
})(window.CL);
