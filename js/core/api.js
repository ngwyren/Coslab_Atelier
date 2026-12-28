/* ==========================================================
   COSLAB — everything the site asks of a server, and nothing else asks one.
   Addresses: js/core/config.js. What each call sends and gets back: docs/backend.md.
   A call resolves the server's JSON, or throws an Error with the server's message and .status.
   ========================================================== */
(function (CL) {
  const address = (name) => (window.COSLAB_CONFIG[name] || '').trim().replace(/\/+$/, '');

  /** GET, or POST when there is a body. key: the owner's ADMIN_KEY. */
  async function call(url, { body, key, signal } = {}) {
    const headers = {};
    if (body) headers['Content-Type'] = 'application/json';
    if (key) headers.Authorization = 'Bearer ' + key;
    const res = await fetch(url, { method: body ? 'POST' : 'GET', headers, signal, body: body && JSON.stringify(body) });
    const answer = await res.json().catch(() => ({}));
    if (!res.ok) throw Object.assign(new Error(answer.error || 'HTTP ' + res.status), { status: res.status });
    return answer;
  }
  const archive = (path, opts) => call(address('archiveApi') + path, opts);

  CL.api = {
    /** The shared Archive (server/community-worker). */
    archive: {
      on: () => !!address('archiveApi'),
      list: () => archive('/list'),
      status: (ids) => archive('/status?ids=' + ids.join(',')),
      design: (id) => archive('/design/' + encodeURIComponent(id)),
      picture: (id) => `${address('archiveApi')}/img/${encodeURIComponent(id)}`, // an address, for <img>
      submit: ({ name, author, design, image }) => archive('/submit', { body: { name, author, design, image } }),
      remove: (id, token) => archive('/delete', { body: { id, token } }),
      // the owner's review (#/admin)
      pending: (key) => archive('/admin/pending', { key }),
      approve: (key, id) => archive('/admin/approve', { key, body: { id } }),
      reject: (key, id) => archive('/admin/remove', { key, body: { id } }),
    },
    /** AI renders (server/render-worker): a quick picture in, the finished one out, both data URLs. */
    render: {
      on: () => !!address('renderApi'),
      finish: (image, signal) => call(address('renderApi'), { body: { image }, signal }),
    },
  };
})(window.CL);
