/* ==========================================================
   COSLAB — #/admin: the owner reviews community designs (approve, or delete any of them).
   Signs in with the server's ADMIN_KEY, kept for this tab only.
   ========================================================== */
(function (CL) {
  CL.pages = CL.pages || {};

  CL.pages.admin = {
    titleKey: 'admin.title',
    appMode: false,

    render(container) {
      const root = CL.h('div.page.container.admin-page', { style: { paddingBottom: '72px' } });
      const body = CL.h('div');
      root.append(CL.h('div.page-head', null, CL.h('h1', { text: t('admin.title') })), body);
      container.appendChild(root);
      const C = CL.community;
      let alive = true;

      const keep = (v) => CL.store.saveTab('adminKey', v || null);
      const key = () => CL.store.tab('adminKey');
      function signIn(error) {
        const input = CL.h('input.input', { type: 'password', autocomplete: 'current-password', placeholder: t('admin.key') });
        const form = CL.h('form.admin-signin', { onsubmit: (e) => { e.preventDefault(); if (!input.value) return; keep(input.value); load(); } },
          input, CL.h('button.btn.btn-primary', { type: 'submit', text: t('admin.enter') }));
        body.replaceChildren(form, error ? CL.h('p.admin-msg.is-error', { text: error }) : null);
        input.focus();
      }

      const card = (e, actions) => CL.h('article.admin-card', null,
        CL.h('img', { src: e.image, alt: e.name || '', loading: 'lazy' }),
        CL.h('div.admin-info', null,
          CL.h('strong', { text: e.name || '—' }),
          CL.h('span', null, CL.h('span', { html: CL.icon('user'), 'aria-hidden': 'true' }), ' ', e.author),
          CL.h('span.admin-date', { text: new Date(e.at).toLocaleString() })),
        CL.h('div.admin-actions', null, ...actions));

      // one at a time: the server writes the whole list each time, so of two at once the first would be lost
      async function act(fn) {
        body.inert = true;
        try { await fn(); await load(); }
        catch (err) { CL.toast(err.message, 'close'); }
        body.inert = false;
      }

      async function load() {
        if (!C.server()) { body.replaceChildren(CL.h('p.admin-msg', { text: t('admin.noServer') })); return; }
        if (!key()) { signIn(); return; }
        let pending, live;
        try { [pending, live] = await Promise.all([C.admin.pending(key()), C.shared(true)]); }
        catch (err) {
          // a wrong key, or too many of them: the form again, so the right key can be typed
          if (err.status === 401 || err.status === 429) { keep(''); signIn(t(err.status === 429 ? 'admin.tooMany' : 'admin.wrongKey')); return; }
          body.replaceChildren(CL.h('p.admin-msg.is-error', { text: err.message }));
          return;
        }
        if (!alive) return;
        const del = (e) => {
          const b = CL.h('button.btn.btn-ghost.btn-sm', { type: 'button', text: t('admin.delete') });
          b.onclick = async () => {
            if (await CL.confirm({ title: t('admin.deleteAsk'), message: e.name || '', okText: t('admin.delete'), danger: true })) act(() => C.admin.remove(key(), e.id));
          };
          return b;
        };
        const ok = (e) => { const b = CL.h('button.btn.btn-primary.btn-sm', { type: 'button', text: t('admin.approve') }); b.onclick = () => act(() => C.admin.approve(key(), e.id)); return b; };
        const section = (title, list, actions) => [
          CL.h('h2.admin-head', { text: `${title} (${list.length})` }),
          list.length ? CL.h('div.admin-grid', null, ...list.map((e) => card(e, actions(e)))) : CL.h('p.admin-msg', { text: t('admin.none') }),
        ];
        body.replaceChildren(
          ...section(t('admin.pending'), pending, (e) => [del(e), ok(e)]),
          ...section(t('admin.live'), live, (e) => [del(e)]),
          CL.h('button.btn.btn-ghost.btn-sm.admin-out', { type: 'button', text: t('admin.signOut'), onclick: () => { keep(''); signIn(); } }));
      }
      load();
      return () => { alive = false; };
    },
  };
})(window.CL);
