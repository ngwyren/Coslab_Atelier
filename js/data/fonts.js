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

  const UI_FACE = 'Plus Jakarta Sans'; // the site's own (css/tokens.css), upright too

  // Korean, Chinese, Japanese and Arabic faces: the UI needs them only in those languages, lettering always
  const INTL = ['Noto+Sans+KR:wght@400;500;700', 'Noto+Sans+SC:wght@400;700', 'Noto+Sans+JP:wght@400;700', 'Noto+Naskh+Arabic:wght@400;700'];

  // A browser takes a sheet of faces into use at some 17 µs a rule, and the page stands still meanwhile.
  // The two sets above are 2 700 rules (Google slices each Korean, Japanese and Chinese face by the hundred), and with
  // each sheet the whole page is styled and laid out again besides, 30 ms in the Studio. So a set comes in pieces of
  // about 1000 rules (of 400, nine in a row held a phone for a second), each taken into use at a moment of its own:
  // the next frame, or when the page says (load). They are fetched and read under media "print", which costs nothing on screen.
  // Rules a family brings; every other one 21 at most, 8 on average. Counted 24/12/2026.
  const HEAVY = {
    'Noto+Sans+KR': 372, 'Noto+Sans+JP': 248, 'Noto+Sans+SC': 202, 'Gowun+Batang': 190, 'Nanum+Gothic': 184, 'Nanum+Myeongjo': 184, Gaegu: 178,
    'Gowun+Dodum': 95, 'Do+Hyeon': 93, 'Hi+Melody': 93, 'Nanum+Pen+Script': 93, 'Bagel+Fat+One': 92, 'Song+Myung': 89, 'Black+Han+Sans': 88, Jua: 87,
  };
  const pieces = (families, most = 1000) => {
    const out = [[]];
    let n = 0;
    families.forEach((f) => {
      const rules = HEAVY[f.split(':')[0]] || 8;
      if (n && n + rules > most) { out.push([]); n = 0; }
      out[out.length - 1].push(f);
      n += rules;
    });
    return out;
  };
  // the next frame (a hidden tab has none: then a moment)
  const nextFrame = () => new Promise((done) => { const t = setTimeout(done, 80); requestAnimationFrame(() => { clearTimeout(t); done(); }); });

  const sheets = {};
  let turn = Promise.resolve(), moment = nextFrame;
  /** Add a font stylesheet once (the font files themselves load only when a glyph is drawn).
   *  Resolves once its faces are in use: true, or false when it could not be fetched. */
  function addSheet(id, families) {
    if (!sheets[id]) {
      sheets[id] = new Promise((resolve) => {
        const el = document.createElement('link');
        el.rel = 'stylesheet';
        el.media = 'print';
        el.href = 'https://fonts.googleapis.com/css2?family=' + families.join('&family=') + '&display=swap';
        el.onload = () => { turn = turn.then(() => moment()).then(() => { el.media = 'all'; resolve(true); }); };
        el.onerror = () => { delete sheets[id]; el.remove(); resolve(false); };
        document.head.append(el);
      });
    }
    return sheets[id];
  }
  const inPiece = new Map(); // a family of a set that was asked for -> its piece is in use
  /** A whole set, in pieces. A piece that could not be fetched is asked for again with the next call. */
  function addSet(id, families) {
    if (!sheets[id]) {
      // a face that has a sheet of its own by now is left out: a second rule for it would draw its letters again
      const fresh = families.filter((f) => !sheets['face:' + f.split(':')[0].replace(/\+/g, ' ')]);
      const all = pieces(fresh).map((part, i) => {
        const done = addSheet(id + ':' + i, part);
        part.forEach((f) => inPiece.set(f, done));
        return done;
      });
      sheets[id] = Promise.all(all).then((got) => { if (got.includes(false)) delete sheets[id]; });
    }
    return sheets[id];
  }
  const loadIntl = () => addSet('intl', INTL);
  /** Every face there is. when: a promise for the moment a sheet may be taken into use (else the next frame). */
  const load = (when) => {
    if (when) moment = () => when().catch(() => {}).then(nextFrame);
    return Promise.all([addSet('extra', EXTRA), loadIntl()]);
  };

  // The sheets one piece of lettering needs, and no more (a save from the Archive pulled in both big
  // sheets): Plus Jakarta Sans comes with the page (index.html), the Noto faces with the international
  // sheet, any other face with its own entry of the lettering sheet, or its piece of that whole set once
  // the set is asked for (the Studio's list of fonts). Korean, Chinese, Japanese or Arabic letters in any face are
  // drawn from the international faces (lipstick-svg.js FONT_FALLBACK).
  const INTL_FACE = /^Noto (Sans (KR|SC|JP)|Naskh Arabic)$/;
  const INTL_TEXT = /[؀-ۿݐ-ݿᄀ-ᇿ⺀-鿿가-힯豈-﫿＀-￯]/;
  const specOf = (family) => EXTRA.find((s) => s.split(':')[0].replace(/\+/g, ' ') === family);
  function sheetsFor(tx) {
    const want = [];
    const intlFace = INTL_FACE.test(tx.font);
    if (intlFace || INTL_TEXT.test(tx.content || '')) want.push(loadIntl());
    const spec = intlFace ? null : specOf(tx.font);
    if (spec) want.push(inPiece.get(spec) || addSheet('face:' + tx.font, [spec]));
    return Promise.all(want);
  }

  /** The stylesheet of one family, with the faces the page has of it (exporter.js puts them into its files). Asked for otherwise
   *  a file had other letters than the page: an italic the page only slants, or one weight for all. */
  const sheetOf = (family) => {
    const name = family.replace(/ /g, '+'), own = (s) => s.split(':')[0] === name;
    return `https://fonts.googleapis.com/css2?family=${EXTRA.find(own) || INTL.find(own) || (family === UI_FACE ? name + ':wght@400;600;700' : name)}&display=swap`;
  };

  // the face that draws the letters a font lacks: the first of FONT_FALLBACK (lipstick-svg.js, box.js)
  const STAND_IN = 'Noto Sans KR';
  const standIn = () => { const sheet = INTL.find((s) => s.startsWith('Noto+Sans+KR')); return inPiece.get(sheet) || addSheet('face:' + STAND_IN, [sheet]); };

  /** Resolves when `tx.font` can be measured (or could not be loaded), and the stand-in for letters it lacks. */
  async function ready(tx) {
    await sheetsFor(tx);
    const short = (lacks(tx.font, tx.content) || []).length > 0;
    if (short) await standIn();
    try {
      await document.fonts.load(`${tx.italic ? 'italic ' : ''}${tx.weight || 400} 20px '${tx.font}'${short ? `, '${STAND_IN}'` : ''}`, tx.content || 'A');
    } catch (e) { /* fallback font is used */ }
  }

  /** The site's own faces for these words, before a canvas writes them (words on the page fetch theirs by themselves). */
  async function forWords(content) {
    const korean = /[ᄀ-ᇿ가-힯]/.test(content);
    if (korean) await standIn();
    const faces = [UI_FACE].concat(korean ? STAND_IN : []);
    await Promise.all(faces.flatMap((f) => [400, 500, 600, 700, 800].map((w) => document.fonts.load(`${w} 20px '${f}'`, content).catch(() => 0)))); // else a stand-in is used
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

  /** The letters of `text` the face does not have, each once: they are drawn in another face, on the page and in the files
   *  (Cinzel has no ắ or ồ, so "Sắc Hồng" came out in two faces, unmarked). Read off the letters each slice of the web font covers
   *  (its unicode-range), so known only once the face's sheet is in: null till then. Korean, Chinese, Japanese and Arabic letters
   *  are left out: those come from the international faces by design (FONT_FALLBACK). */
  const RANGES = new Map();
  let rangesAt = -1; // how many faces the page had when RANGES was read: a sheet that comes in later starts it again
  function rangesOf(family) {
    if (!document.fonts) return null;
    if (document.fonts.size !== rangesAt) { RANGES.clear(); rangesAt = document.fonts.size; }
    if (RANGES.has(family)) return RANGES.get(family);
    const out = [];
    document.fonts.forEach((f) => {
      if (f.family.replace(/^["']|["']$/g, '') !== family) return;
      (f.unicodeRange || 'U+0-10FFFF').split(',').forEach((part) => {
        const [a, b] = part.trim().replace(/^U\+/i, '').split('-');
        out.push([parseInt(a.replace(/\?/g, '0'), 16), parseInt(b || a.replace(/\?/g, 'F'), 16)]);
      });
    });
    if (!out.length) return null; // (sheet not in yet)
    RANGES.set(family, out);
    return out;
  }
  function lacks(family, text) {
    const ranges = rangesOf(family);
    if (!ranges) return null;
    const missing = new Set();
    for (const ch of (text || '').normalize('NFC')) {
      if (/\s/.test(ch) || INTL_TEXT.test(ch)) continue;
      const c = ch.codePointAt(0);
      if (!ranges.some(([a, b]) => c >= a && c <= b)) missing.add(ch);
    }
    return [...missing];
  }

  CL.fonts = { GROUPS, load, loadIntl, sheetOf, ready, forWords, weights, snapWeight, lacks, STAND_IN };
})(window.CL);
