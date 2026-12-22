/* ==========================================================
   COSLAB — Community designs: renders visitors add to the Archive, with the author's name.
   With a server (COSLAB_CONFIG.archiveApi, server/community-worker) a design waits for the
   owner's review and then shows for everyone; whoever sent it keeps a token in this browser and
   can delete it. Without a server the designs stay in this browser only.
   ========================================================== */
(function (CL) {
  const KEY = 'coslab.community'; // this browser's own designs (with their delete tokens)
  const MAX = 30;
  const api = () => (((window.COSLAB_CONFIG || {}).archiveApi) || '').trim().replace(/\/+$/, '');

  const ENTRY_ID = /^[\w-]{4,40}$/;
  /** An entry from storage or the server, cleaned (js/core/design-safe.js); null when unusable. */
  function safeEntry(e) {
    if (!e || typeof e !== 'object' || typeof e.id !== 'string' || !ENTRY_ID.test(e.id)) return null;
    const design = CL.safeDesign(e.design);
    if (!design) return null;
    return Object.assign(e, {
      design,
      name: String(e.name || '').slice(0, 60),
      author: String(e.author || '').slice(0, 16),
      image: typeof e.image === 'string' ? e.image : '',
    });
  }
  const safeList = (list) => (Array.isArray(list) ? list.map(safeEntry).filter(Boolean) : []);
  const read = () => { try { return safeList(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch (e) { return []; } };
  // an open Archive page shows a change at once (a design sent on leaving the Studio arrives later)
  const changed = () => window.dispatchEvent(new Event('coslab:community'));
  function write(list) {
    if (!list.length) { try { localStorage.removeItem(KEY); } catch (e) { return false; } changed(); return true; }
    // a full storage drops the oldest entries until the list fits
    for (let l = list.slice(0, MAX); l.length; l = l.slice(0, -1)) {
      try { localStorage.setItem(KEY, JSON.stringify(l)); changed(); return true; } catch (e) { /* quota: try with fewer */ }
    }
    return false;
  }

  /** A small copy of the render for the Archive card (the cards show about 300 px wide). */
  function still(canvas) {
    const W = 480, H = Math.round((W * canvas.height) / canvas.width);
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(canvas, 0, 0, W, H);
    // Safari may not write WebP from a canvas (it hands back a PNG instead): JPEG there, which is
    // far smaller than the PNG and accepted by the server too
    const webp = c.toDataURL('image/webp', 0.86);
    return webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/jpeg', 0.88);
  }

  /** The copy of a design that is shared: without logo pictures (a brand's logo stays with its
   *  owner, and the render already shows it), which also keeps it small enough for the server. */
  function shareable(design) {
    const d = CL.clone(design);
    d.layers = (d.layers || []).filter((l) => l && l.type !== 'image');
    if (d.box) Object.assign(d.box, { logo: null, art: null });
    delete d.focus; // it is pictured, and opened, as the lipstick
    return d;
  }

  const call = (path, body, key) => fetch(api() + path, {
    method: body ? 'POST' : 'GET',
    headers: Object.assign(body ? { 'Content-Type': 'application/json' } : {}, key ? { Authorization: 'Bearer ' + key } : {}),
    body: body ? JSON.stringify(body) : undefined,
  }).then(async (r) => {
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(j.error || 'HTTP ' + r.status), { status: r.status });
    return j;
  });
  const withImage = (list) => safeList(list).map((e) => Object.assign(e, { image: `${api()}/img/${encodeURIComponent(e.id)}` }));
  // approved designs come in the list as a card's summary (no layers); the full one is fetched
  // only when someone opens it in the Studio or downloads it
  const full = new Map();
  const asShared = (list) => withImage(list).map((e) => Object.assign(e, { remote: true }));

  let shared = null; // the approved designs, fetched once per page view
  CL.community = {
    server: () => !!api(),
    /** This browser's own designs, newest first: [{ id, name, author, image, design, at, token?, pending? }]. */
    mine: () => read(),
    /** Ask the server what became of this browser's designs in review: approved ones lose their
     *  "in review" mark, ones deleted in review go. */
    async refresh() {
      const waiting = read().filter((e) => e.pending && e.token);
      if (!api() || !waiting.length) return;
      let state;
      try { state = await call('/status?ids=' + waiting.map((e) => e.id).join(',')); } catch (e) { return; }
      const list = read();
      // a design sent in the last few minutes may not have reached every server copy yet: it is
      // kept even when one answers "gone", so a fresh entry and its delete token are never lost
      const settled = (e) => Date.now() - (e.at || 0) > 10 * 60 * 1000;
      const next = list.filter((e) => state[e.id] !== 'gone' || !settled(e)).map((e) => (state[e.id] === 'live' ? Object.assign(e, { pending: false }) : e));
      if (next.length !== list.length || waiting.some((e) => state[e.id] === 'live')) write(next);
    },
    /** Approved designs everyone sees (empty without a server). */
    shared(fresh) {
      if (!api()) return Promise.resolve([]);
      if (!shared || fresh) shared = call('/list').then(asShared).catch(() => { shared = null; return []; });
      return shared;
    },
    /** The full design of an entry: its own for this browser's, fetched from the server for an
     *  approved one (once per page view), cleaned like every design that comes in. */
    design(e) {
      if (!e.remote || !api()) return Promise.resolve(e.design);
      if (!full.has(e.id)) {
        full.set(e.id, call('/design/' + encodeURIComponent(e.id)).then((d) => {
          const safe = CL.safeDesign(d);
          if (!safe) throw new Error('bad design');
          return safe;
        }).catch((err) => { full.delete(e.id); throw err; }));
      }
      // a copy each time: the Studio and the export dialog may change what they get
      return full.get(e.id).then((d) => CL.clone(d));
    },
    /** Send a design. Resolves the entry, or null when it could not be kept. */
    async add({ name, author, design, canvas }) {
      const entry = {
        name: String(name || '').trim().slice(0, 60),
        author: String(author || '').trim().slice(0, 16), // fits the card's name bar
        image: still(canvas),
        design: CL.clone(design),
        at: Date.now(),
      };
      if (api()) {
        const res = await call('/submit', { name: entry.name, author: entry.author, design: shareable(entry.design), image: entry.image });
        Object.assign(entry, { id: res.id, token: res.token, pending: true });
      } else entry.id = CL.uid('cm');
      if (write([entry, ...read()])) return entry;
      // storage full: once sent, the delete token must be kept, so keep it without the picture and logos
      if (entry.token && write([Object.assign({}, entry, { image: '', design: shareable(entry.design) }), ...read()])) return entry;
      return null;
    },
    /** Delete one of this browser's own designs (the server checks its token). */
    async remove(id) {
      const e = read().find((x) => x.id === id);
      if (!e) return false;
      if (api() && e.token) {
        try { await call('/delete', { id, token: e.token }); }
        catch (err) { if (err.status !== 403) throw err; } // 403: already gone from the server (removed in review)
        shared = null;
      }
      write(read().filter((x) => x.id !== id));
      return true;
    },
    /** The owner's review (#/admin), signed in with the server's ADMIN_KEY. */
    admin: {
      pending: (key) => call('/admin/pending', null, key).then(withImage),
      approve: (key, id) => call('/admin/approve', { id }, key).then(() => { shared = null; changed(); }),
      remove: (key, id) => call('/admin/remove', { id }, key).then(() => { shared = null; changed(); }),
    },
  };
})(window.CL);
