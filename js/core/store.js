/* ==========================================================
   COSLAB — everything the site keeps between visits, and the only file that touches the browser's storage.
   Saved designs are asked for with promises, though this browser answers at once: to keep them on a
   server, only the five functions under "Saved designs" change (docs/backend.md). The draft, the
   settings and the bookmarked colours belong to this browser and stay here.
   ========================================================== */
(function (CL) {
  const K = {
    settings: 'coslab.settings', designs: 'coslab.designs', draft: 'coslab.draft', colours: 'coslab.savedColours',
    sent: 'coslab.community',
  };
  const SAVED_MAX = 8; // saved colours kept: a ninth pushes out the oldest

  // storage may be blocked (private mode) or full: a read then gives the fallback, a write false
  function read(key, fallback, box = 'localStorage') {
    try { return JSON.parse(window[box].getItem(key)) ?? fallback; } catch (e) { return fallback; }
  }
  function write(key, value, box = 'localStorage') {
    try {
      if (value == null) window[box].removeItem(key); else window[box].setItem(key, JSON.stringify(value));
      return true;
    } catch (e) { console.warn('[store] write failed', e); return false; }
  }
  const readList = (key) => { const list = read(key, []); return Array.isArray(list) ? list : []; };

  // every design read back is cleaned first (js/core/design-safe.js): storage is not trusted
  const designs = () => readList(K.designs).map((d) => CL.safeDesign(d)).filter(Boolean);

  // where the browser keeps nothing (blocked, or full): for this page only
  const held = {}; // CL.store.tab
  let draft = null;

  CL.store = {
    /* ---- Saved designs ---- */
    /** Newest first. */
    async listDesigns() { return designs().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)); },
    async getDesign(id) { return designs().find((d) => d.id === id) || null; },
    /** Adds the design, or takes the place of the one with its id. Resolves the kept copy (with its id and
     *  dates), false when it could not be kept. */
    async saveDesign(design) {
      const list = designs();
      const now = Date.now();
      const d = CL.clone(design);
      d.updatedAt = now;
      if (!d.id || d.id.startsWith('tpl_')) d.id = CL.uid('dsn');
      if (!d.createdAt) d.createdAt = now;
      const i = list.findIndex((x) => x.id === d.id);
      if (i >= 0) list[i] = d; else list.unshift(d);
      return write(K.designs, list) && d;
    },
    async deleteDesign(id) { write(K.designs, designs().filter((d) => d.id !== id)); },
    async duplicateDesign(id) {
      const d = await this.getDesign(id);
      return !!d && this.saveDesign(Object.assign(d, { id: null, createdAt: null, name: (d.name || t('editor.untitled')) + t('myDesigns.copySuffix') }));
    },

    /* ---- The design on the Studio's stage ---- */
    /** This tab's own, else the last one of any tab: with the Studio open in two tabs, one of them loaded again (a phone does
     *  that by itself) came back with the other's design, and its own was lost. */
    getDraft() { return CL.safeDesign(draft ? CL.clone(draft) : read(K.draft, null, 'sessionStorage') || read(K.draft, null)); },
    /** False when the browser would not keep it: it then lasts as long as the page is open. */
    saveDraft(d) {
      const kept = write(K.draft, d);
      draft = kept ? null : CL.clone(d);
      if (!write(K.draft, d, 'sessionStorage')) write(K.draft, null, 'sessionStorage'); // never an older one
      return kept;
    },

    /* ---- Settings ---- */
    settings: Object.assign({ lang: I18N.guess(), theme: 'light', exportDPI: 300, author: { name: '' } }, read(K.settings, {})),
    saveSettings(patch) {
      Object.assign(this.settings, patch);
      // onto what is kept now: another tab may have changed the others since this page opened
      write(K.settings, Object.assign({}, this.settings, read(K.settings, {}), patch));
    },
    /** The name designs are sent to the Archive under. */
    authorName() { return (this.settings.author || {}).name || ''; },
    saveAuthor(name) { this.saveSettings({ author: Object.assign({}, this.settings.author, { name }) }); },

    /* ---- Bookmarked colours: codes ("7506 C"), oldest first, at most SAVED_MAX ---- */
    SAVED_MAX,
    savedColours() { return readList(K.colours).filter((c) => c && typeof c === 'string').slice(-SAVED_MAX); },
    /** Keeps a code as the newest; a ninth pushes out the oldest. False when it could not be stored. */
    saveColour(code) {
      return write(K.colours, this.savedColours().filter((c) => c !== code).concat(code).slice(-SAVED_MAX));
    },
    removeColour(code) { return write(K.colours, this.savedColours().filter((c) => c !== code)); },

    /* ---- Designs sent to the Archive from this browser, with their delete tokens (js/core/community.js) ---- */
    sent() { return readList(K.sent); },
    saveSent(list) { return write(K.sent, list.length ? list : null); },

    /* ---- What only this tab remembers, also over a reload ---- */
    tab(name) { return name in held ? held[name] : read('coslab.' + name, null, 'sessionStorage'); },
    /** null forgets it. */
    saveTab(name, value) { if (write('coslab.' + name, value, 'sessionStorage')) delete held[name]; else held[name] = value; },
  };
})(window.CL);
