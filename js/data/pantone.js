/* ==========================================================
   COSLAB — Curated Pantone palette
   Customers pick colours by Pantone code (no free HEX input).
   `screen` values are the published sRGB values of each coated code (checked
   one by one on 28/12/2026): on-screen previews only. They MUST be checked against
   a physical PANTONE Formula Guide before use, and final colours are approved on a
   physical swatch / mockup.
   ========================================================== */
(function (CL) {
  const LIST = [
    // Print ink (not a Pantone C code) — used for text / logo printing only
    { code: 'Opaque White', name: 'Opaque white ink', screen: '#ffffff', group: 'ink', special: true },
    // Lip tint reds & roses
    { code: '186 C', name: 'Classic Red', screen: '#c8102e', group: 'tint' },
    { code: '1945 C', name: 'Cherry', screen: '#a6093d', group: 'tint' },
    { code: '7622 C', name: 'Brick', screen: '#93272c', group: 'tint' },
    { code: '7427 C', name: 'Berry', screen: '#971b2f', group: 'tint' },
    { code: '7418 C', name: 'Rosé', screen: '#cd545b', group: 'tint' },
    { code: '7416 C', name: 'Coral', screen: '#e56a54', group: 'tint' },
    { code: '7625 C', name: 'Chili', screen: '#e1523d', group: 'tint' },
    { code: '4995 C', name: 'Dusty Rose', screen: '#9c6169', group: 'tint' },
    { code: '7430 C', name: 'Petal', screen: '#dca9bf', group: 'tint' },
    { code: '4985 C', name: 'Fig', screen: '#874b52', group: 'tint' },
    { code: '5125 C', name: 'Plum', screen: '#693c5e', group: 'tint' },
    // Packaging materials (not Pantone inks): clear acrylic and plain white plastic
    { code: 'Clear', name: 'Transparent', screen: '#fbfaf7', group: 'pack', special: true, material: true },
    { code: 'White', name: 'Solid white', screen: '#f4f2ec', group: 'pack', special: true, material: true },
    // Metal plating: a whole part, never a stop of a gradient. deep, light: what it mirrors (CL.render.metalAt)
    { code: 'Gold', name: 'Gold plating', screen: '#cda252', group: 'pack', special: true, material: true, metal: { deep: '#6f4a17', light: '#fff0c9' } },
    { code: 'Copper', name: 'Copper plating', screen: '#c4805f', group: 'pack', special: true, material: true, metal: { deep: '#63301c', light: '#ffe0cf' } },
    { code: 'Silver', name: 'Silver plating', screen: '#b3b7bc', group: 'pack', special: true, material: true, metal: { deep: '#54585e', light: '#fcfdfe' } },
    // Packaging neutrals
    { code: '4685 C', name: 'Nude', screen: '#e0c6ad', group: 'pack' },
    { code: '7521 C', name: 'Cinnamon', screen: '#c09c83', group: 'pack' },
    { code: '7506 C', name: 'Cream', screen: '#efdbb2', group: 'pack' },
    { code: '7527 C', name: 'Ivory', screen: '#d6d2c4', group: 'pack' },
    { code: '7541 C', name: 'Porcelain', screen: '#d9e1e2', group: 'pack' },
    { code: 'Cool Gray 1 C', name: 'Mist', screen: '#d9d9d6', group: 'pack' },
    { code: 'Cool Gray 11 C', name: 'Graphite', screen: '#53565a', group: 'pack' },
    { code: 'Black 6 C', name: 'Noir', screen: '#101820', group: 'pack' },
    { code: '871 C', name: 'Gold (metallic)', screen: '#84754e', group: 'pack' },
    { code: '877 C', name: 'Silver (metallic)', screen: '#8a8d8f', group: 'pack' },
  ];

  // Wider range behind the colour dragger (not shown as chips), checked the same way as the list above.
  [
    ['Yellow C', '#fedd00'], ['100 C', '#f6eb61'], ['102 C', '#fce300'], ['109 C', '#ffd100'], ['116 C', '#ffcd00'],
    ['123 C', '#ffc72c'], ['1235 C', '#ffb81c'], ['130 C', '#f2a900'], ['137 C', '#ffa300'], ['151 C', '#ff8200'],
    ['1505 C', '#ff6900'], ['Orange 021 C', '#fe5000'], ['1585 C', '#ff6a13'], ['158 C', '#e87722'], ['165 C', '#ff671f'],
    ['1655 C', '#fc4c02'], ['172 C', '#fa4616'], ['Warm Red C', '#f9423a'], ['1788 C', '#ee2737'], ['485 C', '#da291c'],
    ['Red 032 C', '#ef3340'], ['185 C', '#e4002b'], ['187 C', '#a6192e'], ['192 C', '#e40046'], ['199 C', '#d50032'], ['200 C', '#ba0c2f'],
    ['201 C', '#9d2235'], ['202 C', '#862633'], ['188 C', '#76232f'], ['1815 C', '#7c2529'], ['Rubine Red C', '#ce0058'],
    ['206 C', '#ce0037'], ['207 C', '#a50034'], ['208 C', '#861f41'], ['209 C', '#6f263d'], ['213 C', '#e31c79'],
    ['219 C', '#da1884'], ['222 C', '#6c1d45'], ['229 C', '#672146'], ['235 C', '#840b55'], ['Rhodamine Red C', '#e10098'],
    ['225 C', '#df1995'], ['210 C', '#f99fc9'], ['189 C', '#f8a3bc'], ['196 C', '#ecc7cd'], ['182 C', '#fabbcb'],
    ['1767 C', '#fcafc0'], ['176 C', '#ffb1bb'], ['177 C', '#ff808b'], ['178 C', '#ff585d'], ['1775 C', '#ff8da1'],
    ['700 C', '#f2acb9'], ['701 C', '#e68699'], ['702 C', '#d25b73'], ['703 C', '#b83a4b'], ['704 C', '#9e2a2f'],
    ['705 C', '#f5dadf'], ['488 C', '#ecbaa8'], ['495 C', '#f1bdc8'], ['487 C', '#eaa794'], ['486 C', '#e8927c'], ['162 C', '#ffbe9f'],
    ['163 C', '#ff9d6e'], ['1555 C', '#ffb990'], ['170 C', '#ff8674'], ['169 C', '#ffb3ab'], ['Purple C', '#bb29bb'],
    ['Violet C', '#440099'], ['2587 C', '#8246af'], ['2577 C', '#a77bca'], ['263 C', '#d7c6e6'], ['264 C', '#c1a7e2'],
    ['265 C', '#9063cd'], ['266 C', '#753bbd'], ['2685 C', '#330072'], ['511 C', '#612c51'], ['512 C', '#833177'],
    ['513 C', '#93328e'], ['514 C', '#d48bc8'], ['518 C', '#4b3048'], ['519 C', '#59315f'], ['520 C', '#642f6c'],
    ['521 C', '#a57fb2'], ['Reflex Blue C', '#001489'], ['Blue 072 C', '#10069f'], ['286 C', '#0033a0'], ['300 C', '#005eb8'],
    ['Process Blue C', '#0085ca'], ['299 C', '#00a3e0'], ['2985 C', '#5bc2e7'], ['290 C', '#b9d9eb'], ['277 C', '#abcae9'],
    ['278 C', '#8bb8e8'], ['279 C', '#418fde'], ['280 C', '#012169'], ['282 C', '#041e42'], ['289 C', '#0c2340'],
    ['295 C', '#002855'], ['312 C', '#00a9ce'], ['319 C', '#2dccd3'], ['324 C', '#9cdbd9'], ['3252 C', '#2ad2c9'],
    ['Green C', '#00ab84'], ['3405 C', '#00af66'], ['347 C', '#009a44'], ['348 C', '#00843d'], ['349 C', '#046a38'],
    ['350 C', '#2c5234'], ['354 C', '#00b140'], ['361 C', '#43b02a'], ['368 C', '#78be20'], ['375 C', '#97d700'],
    ['372 C', '#d4eb8e'], ['351 C', '#a2e4b8'], ['344 C', '#a0dab3'], ['364 C', '#4a7729'], ['371 C', '#546223'],
    ['5625 C', '#708573'], ['5635 C', '#94a596'], ['452 C', '#b0aa7e'], ['451 C', '#9b945f'], ['465 C', '#b9975b'],
    ['466 C', '#c6aa76'], ['467 C', '#d3bc8d'], ['468 C', '#ddcba4'], ['4645 C', '#ad7c59'], ['4655 C', '#bf9474'], ['729 C', '#b58150'],
    ['4665 C', '#cda788'], ['4675 C', '#dcbfa6'], ['4695 C', '#5b3427'], ['469 C', '#693f23'], ['476 C', '#4e3629'],
    ['477 C', '#623b2a'], ['478 C', '#703f2a'], ['7529 C', '#b7a99a'], ['7530 C', '#a39382'], ['7531 C', '#7a6855'],
    ['7532 C', '#63513d'], ['7533 C', '#473729'], ['Warm Gray 1 C', '#d7d2cb'], ['Warm Gray 3 C', '#bfb8af'], ['Warm Gray 5 C', '#aca39a'],
    ['Warm Gray 7 C', '#968c83'], ['Warm Gray 9 C', '#83786f'], ['Warm Gray 11 C', '#6e6259'], ['Cool Gray 3 C', '#c8c9c7'], ['Cool Gray 5 C', '#b1b3b3'],
    ['Cool Gray 7 C', '#97999b'], ['Cool Gray 9 C', '#75787b'], ['Black C', '#2d2926'], ['7547 C', '#131e29'], ['432 C', '#333f48'],
    ['433 C', '#1d252d'], ['424 C', '#707372'], ['428 C', '#c1c6c8'], ['427 C', '#d0d3d4'], ['7499 C', '#f1e6b2'],
    ['7500 C', '#dfd1a7'], ['7501 C', '#d9c89e'], ['7502 C', '#ceb888'], ['7411 C', '#e6a65d'], ['7415 C', '#e6baa8'],
    ['7417 C', '#e04e39'], ['7419 C', '#b04a5a'], ['7420 C', '#9b2242'], ['7421 C', '#651d32'], ['7423 C', '#e06287'],
    ['7425 C', '#b52555'], ['7426 C', '#a4123f'], ['7428 C', '#6a2c3e'], ['7432 C', '#b55c80'],
    ['646 C', '#5e8ab4'], ['647 C', '#236192'], ['648 C', '#002e5d'], ['5415 C', '#5b7f95'], ['5425 C', '#7a99ac'],
    ['5435 C', '#a6bbc8'], ['5445 C', '#b7c9d3'], ['5405 C', '#4f758b'], ['7544 C', '#768692'], ['7545 C', '#425563'],
    ['7546 C', '#253746'], ['7543 C', '#98a4ae'], ['7542 C', '#a4bcc2'], ['5477 C', '#3e5d58'], ['5487 C', '#5d7975'],
    ['7539 C', '#8e9089'], ['7538 C', '#949a90'], ['5285 C', '#8d89a5'], ['5275 C', '#595478'], ['5265 C', '#403a60'],
    ['5295 C', '#b3b0c4'], ['5145 C', '#9b7793'], ['5155 C', '#bfa5b8'], ['5205 C', '#86647a'], ['5215 C', '#af95a6'],
    ['5225 C', '#c6b0bc'], ['5235 C', '#d0bec7'], ['4975 C', '#3f2021'], ['437 C', '#7b6469'], ['436 C', '#ab989d'],
    ['435 C', '#c1b2b6'], ['438 C', '#584446'], ['439 C', '#453536'], ['7633 C', '#c4a4a7'], ['7635 C', '#c63663'],
    ['7636 C', '#bc204b'], ['7523 C', '#ab5c57'], ['7522 C', '#b46a55'], ['7524 C', '#a45248'], ['7525 C', '#9a6a4f'],
    ['7526 C', '#8a391b'], ['7515 C', '#c58b68'], ['7520 C', '#eabeb0'], ['7519 C', '#5e4b3c'], ['7518 C', '#6d4f47'],
    ['7517 C', '#85431e'], ['7606 C', '#d6938a'], ['7607 C', '#c26e60'], ['7608 C', '#a4493d'], ['7609 C', '#823b34'],
    ['7618 C', '#c66e4e'], ['7619 C', '#c04c36'], ['7620 C', '#b7312c'], ['7621 C', '#ab2328'], ['7623 C', '#8a2a2b'],
    ['7624 C', '#802f2d'], ['7626 C', '#c63527'], ['7627 C', '#a72b2a'], ['7628 C', '#9e2a2b'], ['7629 C', '#6d3332'],
    ['7647 C', '#a83d72'], ['7648 C', '#991e66'], ['5555 C', '#5c7f71'], ['5565 C', '#7f9c90'], ['5575 C', '#92aca0'],
    ['556 C', '#6fa287'], ['557 C', '#85b09a'], ['558 C', '#9abeaa'], ['7494 C', '#9caf88'], ['7495 C', '#8f993e'],
    ['7493 C', '#bbc592'], ['7492 C', '#bfcc80'], ['5777 C', '#a2a569'], ['7407 C', '#cba052'], ['7409 C', '#f0b323'],
    ['7403 C', '#eed484'], ['7404 C', '#f4da40'], ['7402 C', '#ecd898'],
  ].forEach(([code, screen]) => LIST.push({ code, name: '', screen, group: 'more' }));

  const byCode = new Map(LIST.map((p) => [p.code, p]));

  // The Archive boxes are printed in process colours: what the drawings (assets/boxes) use and the list above does
  // not have, in CMYK (sRGB to Coated FOGRA39, relative colorimetric with black point).
  const CMYK = {
    '#12352a': 'C86 M50 Y73 K65', '#430c18': 'C46 M95 Y62 K73', '#4b1f3a': 'C60 M90 Y41 K55', '#54b48c': 'C67 M2 Y56 K0',
    '#6b1629': 'C34 M99 Y63 K51', '#6fb52a': 'C62 M1 Y100 K0', '#97233f': 'C27 M96 Y57 K26', '#a5d25a': 'C43 M0 Y77 K0',
    '#a9d6f5': 'C37 M5 Y0 K0', '#a9dfb6': 'C38 M0 Y38 K0', '#b0142c': 'C21 M100 Y80 K14', '#b85a6b': 'C22 M73 Y41 K11',
    '#b8e6d3': 'C32 M0 Y24 K0', '#c08a6d': 'C21 M47 Y55 K9', '#c2005a': 'C16 M100 Y36 K7', '#c3b4f0': 'C28 M33 Y0 K0',
    '#c8005a': 'C14 M100 Y37 K5', '#c9d95b': 'C29 M0 Y76 K0', '#d99c88': 'C13 M45 Y44 K2', '#dca28f': 'C12 M42 Y41 K2',
    '#dd1573': 'C5 M97 Y17 K0', '#dff09a': 'C18 M0 Y50 K0', '#e01f33': 'C3 M96 Y78 K0', '#e04c8a': 'C5 M82 Y11 K0',
    '#e2cda0': 'C13 M19 Y43 K1', '#e3b09e': 'C9 M37 Y36 K1', '#ec5568': 'C0 M79 Y45 K0', '#efc9ba': 'C5 M26 Y26 K0',
    '#efd3cf': 'C5 M22 Y16 K0', '#f0c9c4': 'C5 M27 Y20 K0', '#f26a45': 'C0 M70 Y73 K0', '#f3b1dd': 'C5 M40 Y0 K0',
    '#f56aa8': 'C0 M72 Y0 K0', '#f5aac6': 'C0 M45 Y5 K0', '#f6dcd0': 'C3 M18 Y18 K0', '#f6efe9': 'C4 M7 Y9 K0',
    '#f6f0e8': 'C4 M6 Y11 K0', '#f8612c': 'C0 M73 Y84 K0', '#f991bf': 'C0 M56 Y0 K0', '#fbeae2': 'C1 M11 Y11 K0',
    '#fbf3cf': 'C2 M4 Y25 K0', '#fbfaf6': 'C2 M2 Y4 K0', '#fdeebb': 'C1 M6 Y35 K0', '#fdeef0': 'C0 M10 Y4 K0',
    '#ff5f7e': 'C0 M76 Y30 K0', '#ffb000': 'C0 M36 Y94 K0', '#ffb3bb': 'C0 M41 Y16 K0', '#ffc2ca': 'C0 M34 Y12 K0',
    '#ffc9b8': 'C0 M29 Y25 K0', '#ffcfae': 'C0 M25 Y33 K0', '#ffe9f2': 'C0 M14 Y2 K0', '#fff0ef': 'C0 M9 Y5 K0',
    '#fff3e6': 'C0 M6 Y11 K0',
  };

  /** The colours the Studio lays out (editor.js, colourBoard), nine across: white to black along the top, then one
   *  family a column, light above and deep below. Every other code is typed or found with the colour wheel. */
  const GREYS = ['7541 C', 'Cool Gray 1 C', '7527 C', 'Cool Gray 5 C', '877 C', 'Cool Gray 11 C', 'Black 6 C'];
  const FAMILIES = [
    // nude  yellow   orange    red       pink      mauve     violet    blue     green
    '4685 C', '7506 C', '162 C', '7416 C', '7430 C', '705 C', '263 C', '290 C', '351 C',
    '7521 C', '109 C', '1585 C', '186 C', '701 C', '4995 C', '2577 C', '279 C', '557 C',
    '7525 C', '130 C', '7625 C', '1945 C', '7418 C', '4985 C', '2587 C', '300 C', '348 C',
    '4695 C', '871 C', '7526 C', '7622 C', '7427 C', '5125 C', '2685 C', '289 C', '350 C',
  ];
  const BOARDS = {
    part: ['Clear', 'White', ...GREYS, ...FAMILIES],
    lip: ['Clear', '7541 C', 'Cool Gray 1 C', '7527 C', 'Cool Gray 3 C', ...GREYS.slice(3), ...FAMILIES],
    print: ['Opaque White', '7541 C', 'Cool Gray 1 C', '7527 C', 'Cool Gray 3 C', ...GREYS.slice(3), ...FAMILIES], // a box's ground, lettering, logos
  };

  function dist(A, B) {
    // weighted RGB distance — good enough to snap legacy colours to the palette
    const rm = (A.r + B.r) / 2;
    const dr = A.r - B.r, dg = A.g - B.g, db = A.b - B.b;
    return Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db);
  }
  // each palette colour read once, and each answer kept: the Studio asks for the same few colours
  // many times a click (every preset thumbnail), and reading ~170 colours each time cost ~10 ms
  const rgbOf = new Map(), nearOf = new Map();

  /**
   * Closest palette entry to any colour (used for templates / older designs).
   * Packaging fills may snap to materials (clear / white) but never to print ink;
   * print colours (opts.ink: text / logo) may snap to ink but never to a material.
   */
  function nearest(hex, opts = {}) {
    const key = hex + (opts.ink ? '|ink' : '');
    if (nearOf.has(key)) return nearOf.get(key);
    const A = CL.color.hexToRgb(hex);
    let best = null, bd = Infinity;
    for (const p of LIST) {
      if (p.metal || (p.special && (p.material ? opts.ink : !opts.ink))) continue;
      if (!rgbOf.has(p)) rgbOf.set(p, CL.color.hexToRgb(p.screen));
      const d = dist(A, rgbOf.get(p));
      if (d < bd) { bd = d; best = p; }
    }
    if (nearOf.size > 2000) nearOf.clear();
    nearOf.set(key, best);
    return best;
  }

  /* CIE Lab: distances close to what the eye sees */
  function lab(hex) {
    const { r, g, b } = CL.color.hexToRgb(hex);
    const [R, G, B] = [r, g, b].map((v) => { v /= 255; return v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92; });
    const f = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
    const x = f((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047);
    const y = f(0.2126 * R + 0.7152 * G + 0.0722 * B);
    const z = f((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
    return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
  }
  const labOf = new Map();

  /** The `n` Pantone entries closest to a dragged colour (no metallics, no clear plastic). */
  function closest(hex, n = 5, opts = {}) {
    const T = lab(hex);
    return LIST
      .filter((p) => !/metallic/i.test(p.name) && !p.metal && p.code !== 'Clear' && !(p.special && (p.material ? opts.ink : !opts.ink)))
      .map((p) => {
        if (!labOf.has(p.code)) labOf.set(p.code, lab(p.screen));
        const L = labOf.get(p.code);
        return [Math.hypot(T[0] - L[0], T[1] - L[1], T[2] - L[2]), p];
      })
      .sort((a, b) => a[0] - b[0])
      .slice(0, n)
      .map(([, p]) => p);
  }

  /** Pantone entry for a stored colour: exact code when saved with one, else nearest. */
  function of(colorOrFill, opts) {
    if (!colorOrFill) return null;
    if (typeof colorOrFill === 'object') {
      if (colorOrFill.pantone && byCode.has(colorOrFill.pantone)) return byCode.get(colorOrFill.pantone);
      return nearest(colorOrFill.color || (colorOrFill.stops && colorOrFill.stops[0] && colorOrFill.stops[0].c) || '#000000', opts);
    }
    return nearest(colorOrFill, opts);
  }

  /**
   * A colour as it is: its Pantone entry when it is exactly that entry's screen colour, else the colour
   * itself (`drawn: true`) under its CMYK values, or its HEX when it has none. For the colours of an Archive
   * box's drawing, which are not from the list: called by their nearest Pantone they read as that Pantone while looking
   * unlike it, and two slots with one name showed two colours.
   */
  function own(hex, opts = {}) {
    hex = String(hex || '#000000').toLowerCase();
    const p = LIST.find((x) => x.screen.toLowerCase() === hex && !x.metal && !(x.special && (x.material ? opts.ink : !opts.ink)));
    return p || { code: CMYK[hex] || hex.toUpperCase(), name: '', screen: hex, drawn: true };
  }

  /** The entry of a code that was kept or written: a Pantone, or a colour of own() by its CMYK values
   *  ("C29 M0 Y76 K0") or its HEX; null for any other text. */
  function entry(code) {
    const hex = byCode.has(code) ? '' : Object.keys(CMYK).find((c) => CMYK[c] === code) || (/^#[0-9A-F]{6}$/.test(code) ? code : '');
    return byCode.get(code) || (hex ? own(hex, { ink: true }) : null);
  }

  /** A colour's name in the page language (the dictionary's `colours`, keyed by code), English when it has none. */
  const name = (p) => {
    if (!p) return '';
    const key = 'colours.' + p.code, v = typeof t === 'function' ? t(key) : key;
    return v === key ? p.name : v;
  };

  // Materials read as their name ("Transparent"), inks as "Opaque White (ink)", the rest as Pantone codes
  // On screen just the code ("7416 C"), with names and the ink word in the page language;
  // `full` keeps the English words and adds PANTONE, for documents sent to the factory
  const label = (p, full = false) => (!p ? '—'
    : p.material ? (full ? p.name : name(p))
    : p.special ? (full ? `${p.code} (ink)` : t('ui.inkCode', { code: p.code }))
    : full && !p.drawn ? `PANTONE ${p.code}` : p.code);

  /** Human label for a part fill, e.g. "PANTONE 4995 C" or "PANTONE 7416 C → PANTONE 186 C". */
  function describeFill(fill, full = false) {
    if (!fill) return '—';
    if (fill.type === 'linear' && fill.stops) return [...new Set(fill.stops.map((s) => label(of({ color: s.c, pantone: s.pantone }), full)))].join(' → ');
    return label(of(fill), full);
  }

  /** The metal a part is plated with, or null. */
  const metalOf = (part) => { const f = part && part.fill, p = f && f.type !== 'linear' && byCode.get(f.pantone); return p && p.metal ? p : null; };
  /** A colour as an ink or a plastic: the code closest to a metal, any other as it is. */
  const plain = (p) => (p && p.metal ? nearest(p.screen) : p);

  /** A solid fill object for a palette entry. */
  const fillFor = (p) => ({ type: 'solid', color: p.screen, pantone: p.code });

  /**
   * Snap every printable colour of a design to the palette (in place), so what is
   * drawn on screen always matches the Pantone code shown. Logo images are untouched.
   */
  function normalizeDesign(d) {
    if (!d) return d;
    Object.values(d.parts || {}).forEach((part) => {
      // the lip colour inside a clear body is a Pantone too
      if (part && part.product) {
        const p = plain(byCode.get(part.product.pantone)) || nearest(part.product.color || '#c8102e');
        part.product = { color: p.screen, pantone: p.code };
      }
      const f = part && part.fill;
      if (!f) return;
      if (f.type === 'linear' && f.stops) {
        f.stops.forEach((s) => { const p = plain(byCode.get(s.pantone)) || nearest(s.c); s.c = p.screen; s.pantone = p.code; });
        // only a "Clear" end is see-through: a blend of two colours is solid plastic
        if (part.surface === 'clear-gradient' && !f.stops.some((s) => s.pantone === 'Clear')) part.surface = 'solid-gradient';
      } else {
        const p = byCode.get(f.pantone) || nearest(f.color || '#b85c66');
        part.fill = fillFor(p);
        if (p.metal || (part.surface === 'clear-gradient' && p.code !== 'Clear')) part.surface = 'solid'; // one colour is that colour all over
      }
    });
    (d.layers || []).forEach((l) => {
      if (l.type === 'text' && l.text) {
        const p = byCode.get(l.text.pantone) || nearest(l.text.color || '#ffffff', { ink: true });
        l.text.color = p.screen;
        l.text.pantone = p.code;
      }
      if (l.type === 'shape' && l.shape) {
        ['fill', 'stroke'].forEach((k) => {
          const c = l.shape[k];
          if (c && c !== 'none') l.shape[k] = nearest(c, { ink: true }).screen;
        });
      }
    });
    // the box: its one colour and its gradient's (lettering and figures may have a drawing's own colour)
    const box = d.box;
    [[box, 'color'], ...((box && box.fade && box.fade.stops) || []).map((s) => [s, 'c'])].forEach(([o, k]) => {
      const p = o && byCode.get(o.pantone);
      if (p) o[k] = p.screen;
    });
    return d;
  }

  // i18n key for a part surface type (solid when unset)
  const SURFACE_KEYS = { clear: "surface.clear", shimmer: "surface.shimmer", solid: "surface.solid", "solid-gradient": "surface.solidGradient", "clear-gradient": "surface.clearGradient" };
  const oneColour = (f) => !!(f && f.stops && f.stops.every((s) => s.c === f.stops[0].c));
  const surfaceKey = (part) => metalOf(part) ? 'surface.metal' : part && part.surface === 'clear-gradient' && oneColour(part.fill) ? 'surface.clearSolid' : SURFACE_KEYS[(part && part.surface) || "solid"] || "surface.solid";

  CL.pantone = { LIST, BOARDS, byCode, nearest, closest, of, own, entry, name, label, describeFill, metalOf, plain, fillFor, normalizeDesign, surfaceKey };
})(window.CL);
