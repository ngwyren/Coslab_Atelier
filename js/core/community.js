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

  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } };
  // an open Archive page shows a change at once (a design sent on leaving the Studio arrives later)
  const changed = () => window.dispatchEvent(new Event('coslab:community'));
  function write(list) {
    if (!list.length) { localStorage.removeItem(KEY); changed(); return true; }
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
    return c.toDataURL('image/webp', 0.86);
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
  const withImage = (list) => list.map((e) => Object.assign(e, { image: `${api()}/img/${e.id}` }));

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
      const next = list.filter((e) => state[e.id] !== 'gone').map((e) => (state[e.id] === 'live' ? Object.assign(e, { pending: false }) : e));
      if (next.length !== list.length || waiting.some((e) => state[e.id] === 'live')) write(next);
    },
    /** Approved designs everyone sees (empty without a server). */
    shared(fresh) {
      if (!api()) return Promise.resolve([]);
      if (!shared || fresh) shared = call('/list').then(withImage).catch(() => { shared = null; return []; });
      return shared;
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
        const res = await call('/submit', { name: entry.name, author: entry.author, design: entry.design, image: entry.image });
        Object.assign(entry, { id: res.id, token: res.token, pending: true });
      } else entry.id = CL.uid('cm');
      return write([entry, ...read()]) ? entry : null;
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
