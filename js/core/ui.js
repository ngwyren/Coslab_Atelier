/* ==========================================================
   Shared UI helpers: toast, confirm modal, dropdown menus
   ========================================================== */
(function (CL) {
  /** Add or take away a toast and let the others glide to their new places (measured before and
   *  after), instead of the bottom-anchored stack snapping 44px in one frame. */
  const slideStack = (host, mutate) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { mutate(); return; }
    const before = new Map([...host.children].map((c) => [c, c.getBoundingClientRect().top]));
    mutate();
    before.forEach((top, c) => {
      if (!c.isConnected) return;
      const dy = top - c.getBoundingClientRect().top;
      // composite 'add': a toast still running its entrance keeps it under the slide
      if (dy) c.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 300, easing: CL.curve('move'), composite: 'add' });
    });
  };

  /** Returns { update(msg, icon) }: a progress toast turns into its result in place (no second one).
   *  stay: the toast waits for its update instead of going after a few seconds (slow work). */
  CL.toast = function (msg, icon = 'check', stay = false) {
    const host = document.getElementById('toastHost');
    const el = CL.h('div.toast', { html: CL.icon(icon) + '<span></span>' });
    el.querySelector('span').textContent = msg;
    slideStack(host, () => host.appendChild(el));
    let timer = 0;
    // long enough to read (WCAG 2.2.1): from 2.6 s for a word to 8 s for a long sentence
    const readTime = () => Math.min(8000, Math.max(2600, 1400 + 55 * (el.textContent || '').length));
    const later = () => { clearTimeout(timer); timer = setTimeout(() => { el.classList.add('out'); setTimeout(() => slideStack(host, () => el.remove()), 260); }, readTime()); };
    if (!stay) later();
    return {
      update(next, nextIcon = 'check') {
        if (!el.isConnected || el.classList.contains('out')) { CL.toast(next, nextIcon); return; }
        el.innerHTML = CL.icon(nextIcon) + '<span></span>';
        el.querySelector('span').textContent = next;
        later();
      },
    };
  };

  /** Mark a form field as wrong, or right again, for eyes (.is-invalid) and screen readers alike:
   *  aria-invalid, and the reason read out with the field (aria-describedby). quiet: the reason is
   *  for screen readers only (a row with no room under it: the red edge shows it). Returns the field. */
  CL.fieldError = function (input, msg, quiet = false) {
    let note = input._errNote;
    if (!msg) {
      input.classList.remove('is-invalid');
      input.removeAttribute('aria-invalid');
      if (note) note.hidden = true;
      return input;
    }
    if (!note) {
      note = input._errNote = CL.h('span.field-error' + (quiet ? '.sr-only' : ''), { id: CL.uid('err'), role: 'alert' });
      input.setAttribute('aria-describedby', note.id);
      input.insertAdjacentElement('afterend', note);
    }
    note.textContent = msg;
    note.hidden = false;
    input.classList.add('is-invalid');
    input.setAttribute('aria-invalid', 'true');
    return input;
  };

  /** Take an element away with its leave animation (CSS: .is-leaving) instead of at once. */
  CL.fadeOut = function (el, ms = 180) {
    if (!el || !el.isConnected) return;
    el.classList.add('is-leaving');
    el.style.pointerEvents = 'none';
    setTimeout(() => el.remove(), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : ms);
  };

  /** Keep the keyboard inside an open dialog: no key reaches the page behind it (the Studio has
   *  shortcuts), Tab loops through the dialog's controls, Escape calls onEscape. The dialog itself is
   *  focusable (tabindex -1), so a click on its text keeps focus in it instead of dropping it on <body>.
   *  Returns release(refocus = true), which gives focus back to the control that opened the dialog. */
  const open = []; // the dialogs on show, the last one on top
  CL.trapModal = function (modal, onEscape) {
    const opener = document.activeElement, me = { modal, onEscape };
    open.push(me);
    if (!modal.hasAttribute('tabindex')) modal.tabIndex = -1;
    const focusables = () => [...modal.querySelectorAll('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')]
      .filter((el) => !el.disabled && !el.hidden && el.offsetParent !== null);
    // bubble phase on document: the dialog's own controls see the key first, the window-level shortcuts never do
    const onKey = (e) => {
      if (!modal.isConnected) return;
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); onEscape(); return; }
      if (e.key !== 'Tab') return;
      const list = focusables(), a = document.activeElement;
      if (!list.length) { e.preventDefault(); modal.focus({ preventScroll: true }); return; }
      const first = list[0], last = list[list.length - 1];
      if (!modal.contains(a) || a === modal) { e.preventDefault(); (e.shiftKey ? last : first).focus(); }
      else if (e.shiftKey && a === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && a === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    let released = false;
    return (refocus = true) => {
      if (released) return;
      released = true;
      open.splice(open.indexOf(me), 1);
      document.removeEventListener('keydown', onKey);
      if (refocus && opener && opener !== document.body && opener.isConnected) opener.focus({ preventScroll: true });
    };
  };

  /** The browser's Back with a dialog open is an answer to it, as Escape is (app.js). False: none is open. */
  CL.backFromDialog = () => {
    const top = open.filter((d) => d.modal.isConnected).pop();
    if (top) top.onEscape();
    return !!top;
  };

  /** Puts a dialog on show, in place of the one before, with the keys kept in it (trapModal). Escape, a press beside it,
   *  another dialog and leaving the page all call onAway. Returns take(): away with it; false once it is gone. */
  let shut = null;
  CL.dialog = function (modal, onAway) {
    if (shut) shut();
    const bd = CL.h('div.modal-backdrop', { onclick: (e) => { if (e.target === bd) onAway(); } }, modal);
    // read once the router is through: asking before the Studio is left, it puts the Studio's address back
    let page = null, on = true;
    queueMicrotask(() => { page = location.hash; });
    const left = () => { if (page !== null && location.hash !== page) onAway(); };
    document.getElementById('modalHost').replaceChildren(bd);
    const release = CL.trapModal(modal, onAway);
    window.addEventListener('hashchange', left);
    shut = onAway;
    return () => {
      if (!on) return false;
      on = false;
      if (shut === onAway) shut = null;
      window.removeEventListener('hashchange', left);
      release(); // focus back to what opened it
      CL.fadeOut(bd);
      return true;
    };
  };

  CL.confirm = function ({ title, message, body, okText, cancelText, danger }) {
    return new Promise((resolve) => {
      const close = (v) => { if (!take()) return; document.removeEventListener('keydown', onKey); resolve(v); };
      const onKey = (e) => {
        if (e.key !== 'Enter' || danger) return; // a destructive question is answered with its buttons only
        // A focused modal button handles Enter itself (native click) — don't override Cancel.
        const f = document.activeElement;
        if (f && f.tagName === 'BUTTON' && modal.contains(f)) return;
        e.preventDefault();
        close(true);
      };
      const titleId = CL.uid('dlg');
      const cancelB = CL.h('button.btn.btn-ghost', { type: 'button', onclick: () => close(false), text: cancelText || t('common.cancel') });
      const okB = CL.h(danger ? 'button.btn.btn-danger' : 'button.btn.btn-primary', { type: 'button', onclick: () => close(true), text: okText || t('common.confirm') });
      const modal = CL.h('div.modal', { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId },
        CL.h('h3', { id: titleId, text: title }),
        message ? CL.h('p', { text: message }) : null,
        body || null,
        CL.h('div.modal-actions', null, cancelB, okB));
      const take = CL.dialog(modal, () => close(false));
      document.addEventListener('keydown', onKey);
      // a delete waits on a deliberate press: Cancel has the focus, so Enter does no harm
      setTimeout(() => { if (modal.isConnected) (danger ? cancelB : okB).focus(); }, 30);
    });
  };

  /** The menu of languages, dropping from its button. items: [{ label, code, active, onClick }] */
  let openMenu = null;
  let menuAnchor = null;
  CL.menu = function (anchor, items) {
    // a second click on the trigger closes its menu instead of opening a fresh one
    if (anchor === menuAnchor && openMenu) { CL.closeMenu(); return; }
    CL.closeMenu();
    menuAnchor = anchor;
    anchor.classList.add('menu-open');
    anchor.setAttribute('aria-expanded', 'true');
    // each name is read in its own language; the current one is checked
    const rows = items.map((it) => CL.h('button.menu-lang-opt' + (it.active ? '.is-active' : ''), {
      type: 'button',
      role: 'menuitemradio',
      'aria-checked': String(it.active),
      onclick: (e) => { e.stopPropagation(); CL.closeMenu(); it.onClick(); },
    }, CL.h('span.lang-opt-name', { lang: it.code.toLowerCase(), text: it.label }), CL.h('span.lang-opt-code', { text: it.code })));
    const m = CL.h('div.menu.menu-simple-lang', { role: 'menu' }, ...rows);
    const r = anchor.getBoundingClientRect();
    m.style.position = 'fixed';
    document.body.appendChild(m);
    const mw = m.offsetWidth, mh = m.offsetHeight;
    const left = CL.clamp(r.right - mw, 8, window.innerWidth - mw - 8);
    let top = r.bottom + 6;
    if (top + mh > window.innerHeight - 8) top = Math.max(8, r.top - mh - 6);
    m.style.left = Math.round(left) + 'px'; // on whole pixels: its letters are sharp and do not shift
    m.style.top = Math.round(top) + 'px';
    m.style.setProperty('--shut', top < r.top ? '100% 0 0 0' : '0 0 100% 0'); // it rolls out of the trigger, whichever side it landed on
    openMenu = m;
    // the names drop in one after another, and one soft pill glides to the name under the
    // pointer (or focused by keys), back to the current language when the pointer leaves
    rows.forEach((b, i) => b.style.setProperty('--i', i));
    const pill = CL.h('span.menu-glide', { 'aria-hidden': 'true' });
    m.prepend(pill);
    const glide = (b, now) => {
      if (now) pill.classList.add('no-anim');
      pill.style.width = b.offsetWidth + 'px';
      pill.style.height = b.offsetHeight + 'px';
      pill.style.transform = `translate(${b.offsetLeft}px, ${b.offsetTop}px)`;
      pill.style.opacity = '1';
      if (now) { void pill.offsetWidth; pill.classList.remove('no-anim'); }
    };
    const home = rows.find((b) => b.classList.contains('is-active')) || rows[0];
    glide(home, true);
    rows.forEach((b) => {
      b.addEventListener('pointerenter', () => glide(b));
      b.addEventListener('focus', () => glide(b));
    });
    m.addEventListener('pointerleave', () => glide(rows.includes(document.activeElement) ? document.activeElement : home));
    // keyboard: focus lands in the menu, arrows/Home/End move, Escape and Tab close it from the trigger
    home.focus({ preventScroll: true });
    m.addEventListener('keydown', (e) => {
      const n = rows.length, i = rows.indexOf(document.activeElement);
      let to = -1;
      if (e.key === 'ArrowDown') to = (i + 1) % n;
      else if (e.key === 'ArrowUp') to = (i - 1 + n) % n;
      else if (e.key === 'Home') to = 0;
      else if (e.key === 'End') to = n - 1;
      else if (e.key === 'Escape' || e.key === 'Tab') {
        if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); }
        const a = menuAnchor;
        CL.closeMenu();
        if (a && a.isConnected) a.focus(); // Tab then moves on from the trigger, not from the end of the page
        return;
      }
      if (to < 0) return;
      e.preventDefault();
      rows[to].focus();
    });
    setTimeout(() => document.addEventListener('pointerdown', outside), 0);
    // presses on the trigger are left to its click, which toggles (see the top of CL.menu)
    function outside(e) { if (!m.contains(e.target) && !anchor.contains(e.target)) CL.closeMenu(); }
    m._outside = outside;
  };
  CL.closeMenu = function () {
    if (menuAnchor) {
      menuAnchor.classList.remove('menu-open');
      menuAnchor.setAttribute('aria-expanded', 'false');
      menuAnchor = null;
    }
    if (openMenu) {
      document.removeEventListener('pointerdown', openMenu._outside);
      CL.fadeOut(openMenu, 180);
      openMenu = null;
    }
  };
  window.addEventListener('resize', () => CL.closeMenu());
  window.addEventListener('hashchange', () => CL.closeMenu());

  /** Save dialog: pick 2D/3D and a file format, see the result, then save. */
  /** opts.photo: the design's finished photo (an Archive card's render), offered as one more choice and
   *  saved as a JPG (from opts.photoLarge, the same photo in 4K, if it loads); opts.name names that file. Only a photo of this site (or a data
   *  URL): one from elsewhere could not be read back to save it. */
  CL.openExport = function (source, opts = {}) {
    const design = CL.clone(source);
    const saved = CL.store.settings;
    const photo = opts.photo && (/^data:image\//.test(opts.photo) || new URL(opts.photo, location.href).origin === location.origin) ? opts.photo : null;
    const FORMATS = [['png', 'image', 'editor.exportPng'], ['jpg', 'image', 'editor.exportJpg'], ['pdf', 'file', 'editor.exportPdf'], ['svg', 'shapes', 'editor.exportSvg']]
      .concat(photo ? [['render', 'sparkles', 'editor.exportRender']] : []);
    // the paper box, when the design has one: its flat sheet (js/render/box.js)
    const VIEWS = [['2d', '2D'], ['3d', '3D']].concat(design.box ? [['box', t('box.step')]] : []);
    let view = [opts.view, design.focus, saved.exportView].find((v) => VIEWS.some(([id]) => id === v)) || '2d';
    let fmt = FORMATS.some(([id]) => id === saved.exportFormat) ? saved.exportFormat : 'png';
    let dpi = [150, 300, 600].includes(saved.exportDPI) ? saved.exportDPI : 300;
    // the PDF goes to the factory in Korea, so Korean unless another was chosen before
    const TONGUES = ['ko', 'en', 'vi'].map((id) => [id, I18N.LANGS.find((l) => l.code === id).name]);
    let lang = TONGUES.some(([id]) => id === saved.exportLang) ? saved.exportLang : 'ko';

    let open = true;
    const close = () => { open = false; take(); };

    /* ---- choices ---- */
    const choice = (cls, label, options, get, set) => {
      const el = CL.h('div' + cls, { role: 'radiogroup', 'aria-label': label });
      options.forEach(([id, ...parts]) => el.append(CL.h('button', {
        type: 'button', role: 'radio', 'data-id': String(id), onclick: () => { set(id); sync(); },
      }, ...parts)));
      el._sync = () => el.querySelectorAll('button').forEach((b) => {
        const on = b.dataset.id === String(get());
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-checked', String(on));
      });
      return el;
    };
    // the photo is neither 2D nor 3D: the switch has nothing to choose for it; an SVG is flat
    const shownView = () => (fmt === 'render' ? null : fmt === 'svg' && view === '3d' ? '2d' : view);
    const viewPick = choice('.segmented.block.ex-view', '2D / 3D', VIEWS, () => shownView() || '', (v) => { view = v; });
    const fmtPick = choice('.ex-formats', t('editor.export'),
      FORMATS.map(([id, icon, key]) => [id, CL.h('i', { html: CL.icon(icon), 'aria-hidden': 'true' }), CL.h('span', null, CL.h('strong', { text: id === 'render' ? t('ui.render') : id.toUpperCase() }), CL.h('small', { text: t(key) }))]),
      () => fmt, (v) => { fmt = v; });
    const dpiPick = choice('.segmented.block', t('prefs.pdfQuality'), [[150, t('prefs.q150')], [300, t('prefs.q300')], [600, t('prefs.q600')]], () => dpi, (v) => { dpi = v; });
    const langPick = choice('.segmented.block', t('prefs.pdfLang'), TONGUES, () => lang, (v) => { lang = v; });
    const pdfRow = CL.h('div.ex-quality', null, CL.h('span', { text: t('prefs.pdfLang') }), langPick, CL.h('span', { text: t('prefs.pdfQuality') }), dpiPick);

    /* ---- preview ---- */
    const stage = CL.h('div.ex-preview', { 'aria-live': 'polite' });
    const cache = new Map();
    let shown = '';
    // the photo, loaded once: shown as it is. Saving takes the large (4K) one where the card has it, else this one
    const readPhoto = (src) => new Promise((resolve, reject) => {
      const im = new Image();
      im.alt = '';
      im.onload = () => resolve(im);
      im.onerror = () => reject(new Error('photo did not load'));
      im.src = src;
    });
    let photoLoad = null;
    const loadPhoto = () => photoLoad || (photoLoad = readPhoto(photo).catch((e) => { photoLoad = null; throw e; }));
    async function savePhoto() {
      const note = CL.toast(t('editor.exporting'), 'download');
      try {
        const im = await (opts.photoLarge ? readPhoto(opts.photoLarge).catch(loadPhoto) : loadPhoto());
        const c = document.createElement('canvas');
        c.width = im.naturalWidth;
        c.height = im.naturalHeight;
        c.getContext('2d').drawImage(im, 0, 0);
        // named after the card (a name in letters slug() drops, Korean say, gives way to the next one)
        const base = [opts.name, design.name, design.templateId].map((s) => (s ? CL.slug(s) : '')).find((s) => s && s !== 'coslab') || 'coslab';
        // a JPG: the photo has its own backdrop, and a WebP does not open everywhere
        CL.download(c.toDataURL('image/jpeg', 0.95), `${base}-render.jpg`);
        note.update(t('editor.exported'));
        return true;
      } catch (e) {
        console.error(e);
        note.update(t('editor.exportFailed'), 'info');
        return false;
      }
    }
    const draw = async (v, f) => {
      if (f === 'render') return loadPhoto().then((im) => [im]);
      await CL.loadMaker();
      const X = CL.exporter;
      if (v === 'box') return CL.loadStudio().then(() => CL.box.flatCanvas(CL.box.of(design), design.model, { px: 7, cut: true, file: true })).then((c) => [c]);
      if (f === 'pdf') return X.specPreview(design, v, lang);
      if (f === 'svg') return X.renderCanvas(design, { scale: 1.5, dieline: true }).then((c) => [c]);
      if (v === '3d') return X.renderCanvas3D(design, { pixelRatio: 1 }).then((c) => [c]);
      return X.renderCanvas(design, { scale: 1.5 }).then((c) => [c]);
    };
    async function preview() {
      const v = shownView() || '2d';
      const kind = v !== 'box' && (fmt === 'pdf' || fmt === 'svg' || fmt === 'render') ? fmt : 'image';
      const key = v + kind + (kind === 'pdf' ? lang : '');
      stage.dataset.format = fmt;
      if (shown === key && !stage.classList.contains('is-loading')) return;
      shown = key;
      stage.classList.add('is-loading');
      if (!cache.has(key)) cache.set(key, draw(v, kind));
      try {
        const pages = await cache.get(key);
        if (!open || shown !== key) return;
        stage.replaceChildren(...pages);
      } catch (e) {
        console.error(e);
        cache.delete(key);
        if (!open || shown !== key) return;
        shown = '';
        stage.replaceChildren(CL.h('p', { text: t('editor.exportFailed') }));
      }
      stage.classList.remove('is-loading');
    }

    function sync() {
      viewPick._sync(); fmtPick._sync(); dpiPick._sync(); langPick._sync();
      // SVG artwork is flat by nature; the photo is what it is
      viewPick.querySelector('[data-id="3d"]').disabled = fmt === 'svg' || fmt === 'render';
      viewPick.querySelectorAll('[data-id="2d"], [data-id="box"]').forEach((b) => { b.disabled = fmt === 'render'; });
      pdfRow.hidden = fmt !== 'pdf' || view === 'box';
      preview();
    }

    const saveBtn = CL.h('button.btn.btn-second', {
      type: 'button',
      html: CL.icon('download') + `<span>${t('common.download')}</span>`,
      onclick: async () => {
        saveBtn.disabled = true;
        // the photo is not kept as the choice: the Studio, which has none, opens on the last format
        CL.store.saveSettings(fmt === 'render' ? { exportDPI: dpi } : { exportView: view, exportFormat: fmt, exportDPI: dpi, exportLang: lang });
        let ok = false;
        try {
          ok = fmt === 'render' ? await savePhoto()
            : view === 'box' ? await CL.loadStudio().then(() => CL.box.save(design, fmt))
              : await CL.loadMaker().then(() => CL.exporter.exportDesign(design, fmt, view, lang));
        } catch (e) { console.error(e); CL.toast(t('editor.exportFailed'), 'info'); } // its scripts did not come: it may be pressed again
        saveBtn.disabled = false;
        if (ok && open) close();
      },
    });

    const modal = CL.h('div.modal.ex-modal', { role: 'dialog', 'aria-modal': 'true', 'aria-label': t('editor.export') },
      stage,
      CL.h('div.ex-side', null,
        CL.h('div.ex-head', null,
          CL.h('h3', { text: t('editor.export') }),
          CL.h('button.icon-btn.sm', { type: 'button', 'aria-label': t('common.close'), html: CL.icon('close'), onclick: close })),
        viewPick, fmtPick, pdfRow,
        CL.h('div.modal-actions', null,
          CL.h('button.btn.btn-ghost', { type: 'button', text: t('common.cancel'), onclick: close }),
          saveBtn))
    );
    const take = CL.dialog(modal, close);
    sync();
    saveBtn.focus();
  };

  /* Every radio group of the site (role="radiogroup" of role="radio" buttons) works as the keyboard
     expects (WAI-ARIA radio group): one stop in the Tab order, on the chosen one, and the arrow keys
     (Home, End too) move the choice along. Done once here for all of them, wherever they are built. */
  const radios = (g) => [...g.querySelectorAll('[role="radio"]')].filter((r) => !r.disabled && r.closest('[role="radiogroup"]') === g);
  document.addEventListener('focusin', (e) => {
    const r = e.target.closest && e.target.closest('[role="radio"]');
    const g = r && r.closest('[role="radiogroup"]');
    if (!g) return;
    const all = radios(g);
    const on = all.find((x) => x.getAttribute('aria-checked') === 'true') || all[0];
    all.forEach((x) => { x.tabIndex = x === on ? 0 : -1; });
    // coming in from outside the group: land on the chosen one, not the first
    if (r !== on && !(e.relatedTarget && g.contains(e.relatedTarget))) on.focus();
  });
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const r = e.target.closest && e.target.closest('[role="radio"]');
    const g = r && r.closest('[role="radiogroup"]');
    if (!g) return;
    const all = radios(g), i = all.indexOf(r), n = all.length;
    if (i < 0 || n < 2) return;
    const to = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    const next = all[(to + n) % n];
    all.forEach((x) => { x.tabIndex = x === next ? 0 : -1; });
    next.focus();
    next.click(); // choosing is what the arrow does in a radio group
    // a panel that is drawn again on a choice (the Studio's) takes the focused button away: focus
    // the chosen one of the same group in the new panel
    const label = g.getAttribute('aria-label');
    const refocus = () => {
      if (next.isConnected || !label) return;
      const ng = [...document.querySelectorAll('[role="radiogroup"]')].find((x) => x.getAttribute('aria-label') === label);
      const pick = ng && (ng.querySelector('[role="radio"][aria-checked="true"]') || ng.querySelector('[role="radio"]'));
      if (pick) pick.focus();
    };
    refocus();
    requestAnimationFrame(refocus);
  });
})(window.CL);
