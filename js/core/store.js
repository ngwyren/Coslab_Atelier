/* ==========================================================
   Local store (localStorage). Will be swapped for the backend
   API later — keep all persistence behind this module.
   ========================================================== */
(function (CL) {
  const K = { settings: 'coslab.settings', designs: 'coslab.designs', draft: 'coslab.draft', colours: 'coslab.savedColours' };
  const SAVED_MAX = 8; // saved colours kept: a ninth pushes out the oldest

  function read(key, fallback) {
    try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
  }
  function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { console.warn('[store] write failed', e); return false; }
  }

  function detectLang() {
    const nav = (navigator.languages || [navigator.language || 'vi']).map((l) => l.slice(0, 2).toLowerCase());
    const supported = I18N.LANGS.map((l) => l.code);
    return nav.find((l) => supported.includes(l)) || 'vi';
  }

  const designs = () => {
    const list = read(K.designs, []);
    return Array.isArray(list) ? list.map((d) => CL.safeDesign(d)).filter(Boolean) : [];
  };

  const defaults = () => ({
    lang: detectLang(),
    theme: 'light',
    highQuality3D: true,
    cropMarks: true,
    exportDPI: 300,
    author: { name: '', brand: '', email: '', phone: '' },
  });

  CL.store = {
    settings: Object.assign(defaults(), read(K.settings, {})),
    saveSettings(patch) {
      Object.assign(this.settings, patch);
      write(K.settings, this.settings);
    },

    // every design read back is cleaned first (js/core/design-safe.js): storage is not trusted
    listDesigns() { return designs().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)); },
    getDesign(id) { return designs().find((d) => d.id === id) || null; },
    /** Returns false when storage quota is exceeded. */
    saveDesign(design) {
      const list = designs();
      const now = Date.now();
      const d = CL.clone(design);
      d.updatedAt = now;
      if (!d.id || d.id.startsWith('tpl_')) d.id = CL.uid('dsn');
      if (!d.createdAt) d.createdAt = now;
      const i = list.findIndex((x) => x.id === d.id);
      if (i >= 0) list[i] = d; else list.unshift(d);
      return write(K.designs, list) ? d : false;
    },
    deleteDesign(id) { write(K.designs, designs().filter((d) => d.id !== id)); },
    duplicateDesign(id) {
      const d = this.getDesign(id); if (!d) return null;
      const c = CL.clone(d); c.id = null; c.createdAt = null; c.name = (c.name || '') + t('myDesigns.copySuffix');
      return this.saveDesign(c);
    },

    getDraft() { return CL.safeDesign(read(K.draft, null)); },
    saveDraft(d) { return write(K.draft, d); },
    clearDraft() { try { localStorage.removeItem(K.draft); } catch (e) { /* storage blocked */ } },

    /** Colour codes kept with the bookmark in the Studio ("7506 C"): oldest first, at most SAVED_MAX. */
    SAVED_MAX,
    savedColours() {
      const list = read(K.colours, []);
      return Array.isArray(list) ? list.filter((c) => c && typeof c === 'string').slice(-SAVED_MAX) : [];
    },
    /** Keeps a code as the newest; a ninth pushes out the oldest. False when it could not be stored. */
    saveColour(code) {
      return write(K.colours, this.savedColours().filter((c) => c !== code).concat(code).slice(-SAVED_MAX));
    },
    removeColour(code) { return write(K.colours, this.savedColours().filter((c) => c !== code)); },
  };
})(window.CL);
