/* ==========================================================
   COSLAB — Drag a colour, get the closest Pantone code.
   The tube always shows the Pantone colour, never the free one.
   ========================================================== */
(function (CL) {
  let open = false;
  let last = null; // { hsv, code }: keeps the dragged spot while the panel re-renders

  /* ---- Beside a colour's code: a button that copies it and a bookmark that keeps it. They stand next
     to the colour's name in the Studio panels, in the dark tip over a swatch, and by the closest code
     in the drag panel below. `src` is a Pantone entry, or a function that returns the one on show
     now (the drag panel's changes as you drag); `_sync()` reads it again. ---- */
  const source = (src) => {
    const live = typeof src === 'function';
    // Transparent has no code to copy or keep; Solid white has ("White": the code field reads it back)
    const get = () => { const p = live ? src() : src; return p && p.code !== 'Clear' ? p : null; };
    return live || get() ? get : null;
  };

  /** A small button that copies a colour's code (e.g. "7430 C") to the clipboard; null for Transparent. */
  CL.copyColourBtn = function (src) {
    const get = source(src);
    if (!get) return null;
    const btn = CL.h('button.icon-btn.sm.copy-colour', {
      type: 'button', title: t('ui.copyColour'),
      // both icons stay in the button: copying cross-fades to the tick and back (editor.css)
      html: `<span class="cc-ico cc-copy">${CL.icon('copy')}</span><span class="cc-ico cc-check">${CL.icon('check')}</span>`,
      onclick: (e) => {
        e.stopPropagation();
        const p = get();
        if (!p) return;
        const code = p.code; // the code alone ("7430 C"), without the word Pantone
        const done = () => {
          CL.toast(t('ui.colourCopied', { code }));
          // the "Type a code" field offers it back with a paste button
          CL.copiedColour = code;
          window.dispatchEvent(new CustomEvent('cl:colour-copied', { detail: code }));
          btn.classList.add('is-copied');
          clearTimeout(btn._copiedT);
          btn._copiedT = setTimeout(() => btn.classList.remove('is-copied'), 1400);
        };
        const fallback = () => {
          const ta = CL.h('textarea', { readonly: true, style: { position: 'fixed', opacity: '0' } });
          ta.value = code; document.body.append(ta); ta.select();
          try { document.execCommand('copy'); } catch (err) { /* nothing more to try */ }
          ta.remove();
          // select() moved focus to the hidden textarea: give it back to the button
          if (btn.isConnected) btn.focus({ preventScroll: true });
          done();
        };
        if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(code).then(done, fallback); else fallback();
      },
    });
    btn._sync = () => { const p = get(); btn.setAttribute('aria-label', p ? `${t('ui.copyColour')}: ${p.code}` : t('ui.copyColour')); };
    btn._sync();
    return btn;
  };

  /** A small bookmark that keeps a colour in the saved colours (store.js: at most 8, a ninth pushes
      out the oldest), or lets it go again; null for Transparent. */
  CL.saveColourBtn = function (src) {
    const get = source(src);
    if (!get) return null;
    const kept = (p) => !!p && CL.store.savedColours().includes(p.code);
    const btn = CL.h('button.icon-btn.sm.save-colour', {
      type: 'button', html: CL.icon('bookmark'),
      onclick: (e) => {
        e.stopPropagation();
        const p = get();
        if (!p || p.drawn) return;
        const was = kept(p);
        if (!(was ? CL.store.removeColour(p.code) : CL.store.saveColour(p.code))) { CL.toast(t('editor.quotaWarning'), 'info'); return; }
        CL.toast(t(was ? 'ui.colourUnsaved' : 'ui.colourSaved', { code: p.code }));
        // every bookmark and every box of saved colours on screen follows (the listener below)
        window.dispatchEvent(new CustomEvent('cl:saved-colours', { detail: { code: p.code, saved: !was } }));
        if (!was && btn.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          btn.firstElementChild.animate([{ transform: 'scale(0.6)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' });
        }
      },
    });
    btn._sync = () => {
      const p = get(), on = kept(p), say = t(on ? 'ui.unsaveColour' : 'ui.saveColour');
      btn.style.display = p && p.drawn ? 'none' : ''; // a drawing's own colour is no Pantone to keep
      btn.classList.toggle('is-saved', on); // the bookmark is filled
      btn.setAttribute('aria-pressed', String(on));
      btn.title = say;
      btn.setAttribute('aria-label', p ? `${say}: ${p.code}` : say);
    };
    btn._sync();
    return btn;
  };
  // one listener for the page, so redrawn panels are not kept alive by their own
  window.addEventListener('cl:saved-colours', (e) => {
    document.querySelectorAll('.save-colour, .saved-colours').forEach((el) => { if (el._sync) el._sync(e.detail); });
  });

  /* ---- A colour written as text: a Pantone code ("7416 C", "7416c", "Pantone 186") or a HEX
     ("#e5554f", "e5554f"). `allowed(entry)` says which codes may be used where it is read. ---- */
  const findCode = (s, allowed) => {
    const q = s.replace(/^pantone\s*/i, '').replace(/\s+/g, ' ').trim().toUpperCase();
    if (!q) return null;
    const tries = [q, q + ' C', q.replace(/^(\d+)\s*([A-Z]+)$/, '$1 $2')];
    for (const p of CL.pantone.LIST) if (tries.includes(p.code.toUpperCase()) && allowed(p)) return p;
    return null;
  };
  /** { p }: a code we know · { hex }: a HEX colour · null: neither */
  const readColour = (text, allowed) => {
    const s = String(text || '').slice(0, 64).trim();
    if (!s) return null;
    const hex = s.replace(/^#/, '');
    if (s.startsWith('#') && /^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)) return { hex };
    const p = findCode(s, allowed);
    if (p) return { p };
    if (/^[0-9a-f]{6}$/i.test(hex)) return { hex };
    return null;
  };
  const fullHex = (h) => '#' + (h.length === 3 ? h.replace(/./g, '$&$&') : h).toLowerCase();

  /** A small button that puts a copied colour where it stands: what the clipboard holds (a Pantone
      code or a HEX) when the browser lets the page read it, else the code last copied with a copy
      button here. take(entry) uses the colour; with nothing to paste, a line says so. */
  CL.pasteColourBtn = function ({ ink = false, materials = !ink, take }) {
    const btn = CL.h('button.icon-btn.sm.paste-colour', {
      type: 'button', title: t('ui.pasteHere'), 'aria-label': t('ui.pasteHere'), html: CL.icon('paste'),
      onclick: async (e) => {
        e.stopPropagation();
        const tries = [];
        // The clipboard is read without a question when the browser has said yes before, and is
        // asked for only when the Studio has no copied code of its own to offer.
        let state = '';
        try { state = (await navigator.permissions.query({ name: 'clipboard-read' })).state; } catch (err) { /* this browser asks in its own way */ }
        if (navigator.clipboard && navigator.clipboard.readText && window.isSecureContext && (state === 'granted' || (!CL.copiedColour && state !== 'denied'))) {
          try { tries.push(await navigator.clipboard.readText()); } catch (err) { /* not allowed: the Studio's own copy is left */ }
        }
        tries.push(CL.copiedColour);
        const p = tries.map((s) => s && CL.PantonePicker.read(s, ink, materials)).find(Boolean);
        if (!btn.isConnected) return; // the panel was drawn again meanwhile
        if (p) take(p); else CL.toast(t('ui.nothingToPaste'), 'info');
      },
    });
    return btn;
  };

  /**
   * value: current Pantone entry · ink: print colour (text) or material
   * materials: may pick clear / white plastic (packaging parts yes, the lip colour inside no)
   * onInput(entry): code changed while dragging · onCommit(): drag finished
   */
  let liveCopied = null; // the 'cl:colour-copied' listener of the picker on screen

  CL.PantonePicker = function ({ value, ink = false, materials = !ink, onInput, onCommit }) {
    const toHex = (c) => CL.color.rgbToHex(CL.color.hsvToRgb(c));
    const hsv = last && value && last.code === value.code && last.ink === ink
      ? Object.assign({}, last.hsv)
      : CL.color.rgbToHsv(CL.color.hexToRgb(value ? value.screen : '#c8102e'));
    let code = value ? value.code : '';
    // the code last handed to onCommit: a key or hue change that lands on the same code redraws nothing
    let committed = code;
    const commitNow = () => { committed = code; onCommit(); };
    const commitIfNew = () => { if (code !== committed) commitNow(); };

    const RING = 11; // the drag ring's radius with its rim (editor.css .pp-dot: 20px + 1px shadow)
    const dot = CL.h('i.pp-dot');
    const area = CL.h('div.pp-area', { tabindex: '0', role: 'slider', 'aria-label': t('ui.satBright'), 'aria-valuemin': '0', 'aria-valuemax': '100' }, dot);
    const hue = CL.h('input.pp-hue', { type: 'range', min: '0', max: '360', step: '1', value: String(Math.round(hsv.h)), 'aria-label': t('ui.hue') });
    const swFree = CL.h('i'), swPt = CL.h('i');
    const name = CL.h('strong');
    const near = CL.h('div.pp-near');
    // beside the closest code: copy it, or keep it in the saved colours
    let shown = null; // the entry named there now
    const copyBtn = CL.copyColourBtn(() => shown), saveBtn = CL.saveColourBtn(() => shown);
    // one rule for the typed field, the paste button and the drag panel
    const allowed = (p) => CL.PantonePicker.usable(p, ink, materials);
    // a name's width at the chips' 10px: the few wider than their chip are set smaller (editor.css .pp-near span)
    const widths = new Map(), pen = document.createElement('canvas').getContext('2d');
    const wide = (s) => {
      if (!widths.has(s)) { pen.font = '600 10px "Plus Jakarta Sans"'; widths.set(s, Math.ceil(pen.measureText(s).width)); }
      return widths.get(s);
    };
    // a few extra candidates so filtering out a material still leaves five
    const nearest = (hex, n) => CL.pantone.closest(hex, n + 2, { ink }).filter(allowed).slice(0, n);

    function paint() {
      const hex = toHex(hsv);
      area.style.backgroundColor = toHex({ h: hsv.h, s: 1, v: 1 });
      // the ring stays whole inside the field: its centre travels from one radius in to one radius in
      dot.style.left = `calc(${RING}px + (100% - ${RING * 2}px) * ${CL.round(hsv.s, 4)})`;
      dot.style.top = `calc(${RING}px + (100% - ${RING * 2}px) * ${CL.round(1 - hsv.v, 4)})`;
      dot.style.background = hex;
      const list = nearest(hex, 5);
      // a drawing's own colour shows as itself, with no Pantone marked, until one is picked
      const mine = value && value.drawn && code === value.code ? value : null;
      const p = mine || CL.pantone.byCode.get(code) && list.find((x) => x.code === code) || list[0];
      swFree.style.background = hex;
      swPt.style.background = p.screen;
      name.textContent = CL.pantone.label(p);
      if (shown !== p) { shown = p; copyBtn._sync(); saveBtn._sync(); }
      area.setAttribute('aria-valuenow', String(Math.round(hsv.s * 100))); // required on role=slider; the text says the colour
      area.setAttribute('aria-valuetext', CL.pantone.label(p));
      // The five buttons stay the same elements while you drag and only take new colours, so the
      // hover and the chosen frame (in the chip's own colour) ease over instead of blinking.
      while (near.children.length > list.length) near.lastElementChild.remove();
      while (near.children.length < list.length) {
        const b = CL.h('button', { type: 'button', onclick: () => { if (b._p) { take(b._p); commitNow(); } } }, CL.h('i'), CL.h('span'));
        near.append(b);
      }
      list.forEach((x, k) => {
        const b = near.children[k], on = x.code === p.code;
        b._p = x;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', String(on));
        b.title = CL.pantone.label(x);
        b.setAttribute('aria-label', CL.pantone.label(x));
        b.style.setProperty('--c', x.screen);
        b.firstElementChild.style.background = x.screen;
        // the grey families are shortened (CG 1 C) so the number still shows in a one-line label; so is the longest name
        const label = x.special ? 'White' : x.code.replace(/^Cool Gray /, 'CG ').replace(/^Warm Gray /, 'WG ').replace(/^Rhodamine /, 'Rhod. ');
        const s = b.lastElementChild;
        if (s.textContent !== label) { s.textContent = label; s.style.setProperty('--w', wide(label)); }
      });
    }

    function take(p) {
      last = { hsv: Object.assign({}, hsv), code: p.code, ink };
      if (p.code === code) return;
      code = p.code;
      onInput(p);
    }

    function change() {
      take(nearest(toHex(hsv), 1)[0]);
      paint();
    }

    area.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      area.focus({ preventScroll: true });
      area.setPointerCapture(e.pointerId);
      const move = (ev) => {
        const b = area.getBoundingClientRect();
        hsv.s = CL.clamp((ev.clientX - b.left - RING) / (b.width - RING * 2), 0, 1);
        hsv.v = 1 - CL.clamp((ev.clientY - b.top - RING) / (b.height - RING * 2), 0, 1);
        change();
      };
      const up = () => {
        area.removeEventListener('pointermove', move);
        area.removeEventListener('pointerup', up);
        area.removeEventListener('pointercancel', up);
        commitNow();
      };
      area.addEventListener('pointermove', move);
      area.addEventListener('pointerup', up);
      area.addEventListener('pointercancel', up);
      move(e);
    });
    area.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: [-3, 0], ArrowRight: [3, 0], ArrowUp: [0, 3], ArrowDown: [0, -3] }[e.key];
      if (!d) return;
      e.preventDefault();
      e.stopPropagation();
      hsv.s = CL.clamp(hsv.s + d[0] / 100, 0, 1);
      hsv.v = CL.clamp(hsv.v + d[1] / 100, 0, 1);
      change();
    });
    area.addEventListener('keyup', (e) => { if (e.key.startsWith('Arrow')) { e.stopPropagation(); commitIfNew(); } });
    hue.addEventListener('input', () => { hsv.h = Number(hue.value); change(); });
    hue.addEventListener('change', () => commitIfNew());

    paint();

    // a typed colour: a Pantone code ("7416 C", "7416c", "Pantone 186") or a HEX ("#e5554f"), see readColour
    const typed = CL.h('input.pp-type', {
      type: 'text', spellcheck: false, autocomplete: 'off', enterkeyhint: 'done',
      placeholder: t('ui.typeColour'), 'aria-label': t('ui.typeColour'),
    });
    const typedDot = CL.h('i.pp-type-dot', { 'aria-hidden': 'true' });
    const readTyped = () => readColour(typed.value, allowed);
    const full = fullHex;
    typed.addEventListener('input', () => {
      const r = readTyped();
      typed.classList.remove('is-wrong');
      typedDot.style.background = r ? (r.p ? r.p.screen : full(r.hex)) : '';
    });
    function applyTyped() {
      if (!typed.value.trim()) return;
      const r = readTyped();
      if (!r) {
        typed.classList.remove('is-wrong');
        void typed.offsetWidth;
        typed.classList.add('is-wrong'); // shakes once: not a code we know
        return;
      }
      Object.assign(hsv, CL.color.rgbToHsv(CL.color.hexToRgb(r.p ? r.p.screen : full(r.hex))));
      hue.value = String(Math.round(hsv.h));
      if (r.p) { take(r.p); paint(); } else change();
      typed.value = '';
      typedDot.style.background = '';
      commitNow();
    }
    typed.addEventListener('keydown', (e) => {
      e.stopPropagation(); // typing here never reaches the editor's shortcuts
      if (e.key === 'Enter') { e.preventDefault(); applyTyped(); }
      if (e.key === 'Escape') { typed.value = ''; typedDot.style.background = ''; typed.blur(); }
    });
    // a pasted code waits for Enter; a typed one is also taken when the field is left
    let pasted = false;
    typed.addEventListener('input', (e) => { if (e.isTrusted) pasted = false; });
    typed.addEventListener('change', () => { if (!pasted) applyTyped(); });

    // A colour code copied in the Studio (the copy buttons) comes back here as a paste button
    const pasteBtn = CL.h('button.pp-paste', { type: 'button', hidden: true });
    const showPaste = (c) => {
      const p = c && findCode(c, allowed);
      pasteBtn.hidden = !p;
      if (!p) return;
      pasteBtn.dataset.code = p.code;
      pasteBtn.title = t('ui.pasteColour', { code: p.code });
      pasteBtn.setAttribute('aria-label', t('ui.pasteColour', { code: p.code }));
      pasteBtn.replaceChildren(CL.h('i', { style: { background: p.screen } }), CL.h('span', { html: CL.icon('paste') }));
    };
    showPaste(CL.copiedColour);
    // keeps focus in the field: a blur would apply the typed code and rebuild the panel before the click
    pasteBtn.addEventListener('pointerdown', (e) => e.preventDefault());
    pasteBtn.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation(); // inside the label: the field is focused below instead
      if (!pasteBtn.dataset.code) return;
      // the code goes into the field (its swatch shows); Enter applies it, as with a typed code
      typed.value = pasteBtn.dataset.code;
      typed.dispatchEvent(new Event('input'));
      pasted = true;
      typed.focus();
      typed.setSelectionRange(typed.value.length, typed.value.length);
      // used once: the button goes until another code is copied; it shrinks away and the code fades in
      delete pasteBtn.dataset.code;
      CL.copiedColour = null;
      if (pasteBtn.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        typed.animate([{ opacity: 0, transform: 'translateX(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        pasteBtn.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(0.7)', filter: 'blur(2px)' }], { duration: 160, easing: 'ease-in' })
          .onfinish = () => { if (!pasteBtn.dataset.code) pasteBtn.hidden = true; };
      } else pasteBtn.hidden = true;
    });
    const onCopied = (e) => {
      if (!typed.isConnected) return;
      showPaste(e.detail);
      if (!pasteBtn.hidden && pasteBtn.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) pasteBtn.animate([{ opacity: 0, transform: 'scale(0.8)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' });
    };
    // only one picker is on screen at a time: the new one takes over the listener, so redrawn
    // panels are not kept alive by it
    if (liveCopied) window.removeEventListener('cl:colour-copied', liveCopied);
    liveCopied = onCopied;
    window.addEventListener('cl:colour-copied', onCopied);

    const summary = CL.h('summary', { 'aria-label': t('ui.dragOwnColour'), title: t('ui.dragOwnColour') }, CL.h('i', { 'aria-hidden': 'true' }));
    const body = CL.h('div.pp-body', null,
      CL.h('div.pp-inner', null,
        area, hue,
        CL.h('div.pp-result', null,
          CL.h('span.pp-pair', { 'aria-hidden': 'true' }, swFree, swPt),
          CL.h('span.pp-text', null, CL.h('small', { text: t('ui.closestCode') }), name),
          CL.h('span.pp-acts', null, copyBtn, saveBtn)),
        near));
    const box = CL.h('details.pp', null, summary, body);
    box.open = open;
    box.addEventListener('toggle', () => { open = box.open; });

    // opening and closing slide the panel's height instead of popping
    let anim = null;
    // the focus ring is for the keyboard: a click or tap on the header does not draw it
    summary.addEventListener('pointerdown', () => summary.classList.add('by-pointer'));
    summary.addEventListener('keydown', () => summary.classList.remove('by-pointer'));
    summary.addEventListener('blur', () => summary.classList.remove('by-pointer'));
    summary.addEventListener('click', (e) => {
      if (matchMedia('(prefers-reduced-motion: reduce)').matches || !body.animate) return;
      e.preventDefault();
      const opening = !box.open || box.classList.contains('is-closing');
      const from = box.open ? body.getBoundingClientRect().height : 0; // a closed one still reports its height
      // a reversed slide carries on from the opacity it had reached (read before cancel resets it)
      const op = anim ? parseFloat(getComputedStyle(body).opacity) : (box.open ? 1 : 0);
      if (anim) anim.cancel();
      box.classList.toggle('is-closing', !opening);
      box.classList.toggle('is-opening', opening && !from);
      box.classList.add('is-moving'); // the body clips only while its height slides (editor.css)
      box.open = true;
      const to = opening ? body.scrollHeight : 0;
      // unhurried and even: a gentle start and a long settle; folding is a little quicker
      anim = body.animate(
        [{ height: from + 'px', opacity: op }, { height: to + 'px', opacity: opening ? 1 : 0 }],
        { duration: opening ? 620 : 440, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' });
      anim.onfinish = () => {
        anim = null;
        box.classList.remove('is-closing', 'is-opening', 'is-moving');
        if (!opening) box.open = false;
      };
    });

    return CL.h('div.pp-wrap', null,
      CL.h('label.pp-type-row', null, typedDot, typed, pasteBtn),
      box);
  };

  /** May this entry be used here? Never Transparent (it has its own swatch); print (`ink`) takes no
      packaging material and a part takes no print ink; without `materials` (the lip colour) no
      plastic either. The Studio's saved colours go by the same rule. */
  /** The entry a written colour stands for where it is pasted: the code itself, or the closest
      code to a HEX; null when the text is neither, or names a code that may not be used there. */
  CL.PantonePicker.read = (text, ink = false, materials = !ink) => {
    const allowed = (p) => CL.PantonePicker.usable(p, ink, materials);
    const r = readColour(text, allowed);
    return !r ? null : r.p || CL.pantone.closest(fullHex(r.hex), 7, { ink }).filter(allowed)[0] || null;
  };

  CL.PantonePicker.usable = (p, ink, materials) =>
    !!p && p.code !== 'Clear' && !(p.special && (p.material ? ink : !ink)) && !(p.material && !materials);
})(window.CL);
