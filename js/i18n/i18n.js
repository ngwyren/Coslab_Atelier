/* ==========================================================
   COSLAB i18n core
   - Dictionaries register themselves via I18N.register(code, dict)
   - Nested keys: t('nav.home')
   - Interpolation: t('x.y', { n: 3 }) replaces {n}
   - Falls back to English, then to the key itself.
   - index.html brings Vietnamese and English; I18N.load(code) fetches another language when it is chosen.
   ========================================================== */
(function (global) {
  const LANGS = [
    { code: 'vi', name: 'Tiếng Việt', en: 'Vietnamese', dir: 'ltr', locale: 'vi-VN' },
    { code: 'en', name: 'English', en: 'English', dir: 'ltr', locale: 'en-US' },
    { code: 'zh', name: '中文', en: 'Chinese (Simplified)', dir: 'ltr', locale: 'zh-CN' },
    { code: 'ko', name: '한국어', en: 'Korean', dir: 'ltr', locale: 'ko-KR' },
    { code: 'ja', name: '日本語', en: 'Japanese', dir: 'ltr', locale: 'ja-JP' },
    { code: 'fr', name: 'Français', en: 'French', dir: 'ltr', locale: 'fr-FR' },
    { code: 'es', name: 'Español', en: 'Spanish', dir: 'ltr', locale: 'es-ES' },
  ];

  // The languages fetched when they are chosen: all seven at once were a sixth of what a first visit had to
  // download before its page came. The number is the file's ?v= stamp (raise it when the file changes)
  const FILES = { zh: 64, ko: 64, ja: 64, fr: 64, es: 64 };

  const dicts = {}, asked = {};
  let current = 'vi';
  const listeners = new Set();

  function lookup(dict, key) {
    if (!dict) return undefined;
    return key.split('.').reduce((o, k) => (o && o[k] !== undefined ? o[k] : undefined), dict);
  }

  function t(key, vars) {
    let s = lookup(dicts[current], key);
    if (s === undefined) s = lookup(dicts.en, key);
    if (s === undefined) return key;
    return vars && typeof s === 'string' ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] === undefined ? m : vars[k])) : s;
  }

  function apply(root) {
    (root || document).querySelectorAll('[data-i18n]').forEach((el) => {
      el.textContent = t(el.getAttribute('data-i18n'));
    });
    (root || document).querySelectorAll('[data-i18n-aria]').forEach((el) => {
      el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria')));
    });
  }

  /** Resolves once a language can be shown (its words come, or could not be fetched: English then stands in). */
  function load(code) {
    if (dicts[code] || !FILES[code]) return Promise.resolve();
    if (!asked[code]) {
      asked[code] = new Promise((done) => {
        const el = document.createElement('script');
        el.src = `js/i18n/${code}.js?v=${FILES[code]}`;
        el.onload = done;
        el.onerror = () => { delete asked[code]; el.remove(); done(); }; // the next call tries again
        document.head.append(el);
      });
    }
    return asked[code];
  }
  /** What `fn` returns with t() in another language (a file for someone else); the page keeps its own. fn must not wait for
   *  anything: the page would speak that language meanwhile. The language must be here (load). */
  function speak(code, fn) {
    const own = current;
    if (dicts[code]) current = code;
    try { return fn(); } finally { current = own; }
  }
  /** The first of the browser's languages the site speaks. */
  function guess() {
    const nav = (navigator.languages || [navigator.language || 'vi']).map((l) => l.slice(0, 2).toLowerCase());
    return nav.find((l) => LANGS.some((x) => x.code === l)) || 'vi';
  }
  /** Whether a language is here, so it can be shown at once. */
  const has = (code) => !!dicts[code] || !FILES[code];

  function setLang(code) {
    const meta = LANGS.find((l) => l.code === code) || LANGS[0];
    current = meta.code;
    document.documentElement.lang = meta.code;
    document.documentElement.dir = meta.dir;
    apply();
    listeners.forEach((fn) => fn(current));
  }

  global.I18N = {
    LANGS,
    register(code, dict) { dicts[code] = dict; },
    load,
    speak,
    has,
    guess,
    t,
    apply,
    setLang,
    get lang() { return current; },
    get meta() { return LANGS.find((l) => l.code === current); },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
  global.t = t;
  // the language of the last visit, or the browser's own on a first one, is asked for at once, beside the
  // page's scripts still on their way
  let last;
  try { last = JSON.parse(localStorage.getItem('coslab.settings') || '{}').lang; } catch (e) { /* no storage */ }
  load(last || guess());
})(window);
