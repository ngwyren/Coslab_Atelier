/* ==========================================================
   COSLAB — Drag a colour, get the closest Pantone code.
   The tube always shows the Pantone colour, never the free one.
   ========================================================== */
(function (CL) {
  let open = false;
  let last = null; // { hsv, code }: keeps the dragged spot while the panel re-renders

  /* ---- Beside every colour's code in the Studio (the line over a board, each end of a gradient, the drag
     panel below): copy it, keep it with the bookmark and, once a colour has been copied, paste it there: one copy, one paste.
     now(): the colour named there now (Transparent has no code to copy or keep) · where: what may be
     used there (see usable) · take(entry): use a pasted one. `_sync()` reads it all again. ---- */
  let copied = null; // the colour copied with a button here, until it is pasted
  /** Every paste button on screen, and those drawn later, offers this colour from now on; null: none does. */
  const offer = (p) => {
    copied = p;
    document.querySelectorAll('.paste-colour, .pp-paste').forEach((el) => el._sync());
  };
  CL.colourActs = function (now, where, take) {
    const get = () => { const p = now(); return p && p.code !== 'Clear' ? p : null; };
    const copy = copyBtn(get), save = saveBtn(get);
    const acts = CL.h('span.colour-acts', null, pasteBtn(where, take), copy, save);
    acts._sync = () => { acts.classList.toggle('is-clear', !get()); copy._sync(); save._sync(); };
    acts._sync();
    return acts;
  };

  /** Puts the copied colour where it stands. Out of sight while there is none that may be used there. */
  function pasteBtn(where, take) {
    let p = null;
    const btn = CL.h('button.icon-btn.sm.paste-colour', {
      type: 'button', html: CL.icon('paste'),
      onclick: (e) => {
        e.stopPropagation();
        const it = p;
        offer(null);
        CL.toast(t('ui.colourPasted', { code: CL.pantone.label(it) }));
        take(it);
      },
    });
    btn._sync = () => {
      p = CL.PantonePicker.fit(copied, where);
      btn.classList.toggle('is-on', !!p);
      btn.title = p ? t('ui.pasteColour', { code: CL.pantone.label(p) }) : '';
      btn.setAttribute('aria-label', btn.title);
    };
    btn._sync();
    return btn;
  }

  /** Copies a colour's code (e.g. "7430 C") to the clipboard. */
  function copyBtn(get) {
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
          offer(p);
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
  }

  /** A bookmark that keeps a colour in the saved colours (store.js: at most 8, a ninth pushes out the
      oldest), or lets it go again. */
  function saveBtn(get) {
    const kept = (p) => !!p && CL.store.savedColours().includes(p.code);
    const btn = CL.h('button.icon-btn.sm.save-colour', {
      type: 'button', html: CL.icon('bookmark'),
      onclick: (e) => {
        e.stopPropagation();
        const p = get();
        if (!p) return;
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
      btn.classList.toggle('is-saved', on); // the bookmark is filled
      btn.setAttribute('aria-pressed', String(on));
      btn.title = say;
      btn.setAttribute('aria-label', p ? `${say}: ${p.code}` : say);
    };
    btn._sync();
    return btn;
  }
  // one listener for the page, so redrawn panels are not kept alive by their own
  window.addEventListener('cl:saved-colours', (e) => {
    document.querySelectorAll('.save-colour, .saved-colours').forEach((el) => { if (el._sync) el._sync(e.detail); });
  });

  /* ---- A colour written as text: a Pantone code ("7416 C", "7416c", "Pantone 186"; the uncoated
     "186 U" gives its coated twin), a HEX ("#e56a54", "e56a54", "fff") or RGB ("rgb(229, 106, 84)", "229, 106, 84"). `allowed(entry)` says which codes may be used where it is read. ---- */
  const findCode = (s, allowed) => {
    const q = s.replace(/^pantone\s*/i, '').replace(/\s+/g, ' ').trim().toUpperCase();
    if (!q) return null;
    const tries = [q, q + ' C', q.replace(/^(\d+)\s*([A-Z]+)$/, '$1 $2'), q.replace(/(\d|\s)\s*(U|M|CP|UP|EC|PC)$/, '$1 C').replace(/\s+/g, ' ')];
    for (const p of CL.pantone.LIST) if (tries.includes(p.code.toUpperCase()) && allowed(p)) return p;
    return null;
  };
  /** { p }: a code we know · { hex }: a HEX colour · null: neither */
  const readColour = (text, allowed) => {
    const s = String(text || '').slice(0, 64).trim();
    if (!s) return null;
    const hex = s.replace(/^#/, '');
    if (s.startsWith('#') && /^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)) return { hex };
    const p = findCode(s, allowed), cmyk = CL.pantone.entry(s.toUpperCase()); // cmyk: an Archive box's own colour
    if (p) return { p };
    if (cmyk) return allowed(cmyk) ? { p: cmyk } : { hex: cmyk.screen.slice(1) };
    if (/^([0-9a-f]{6}|(?=.*[a-f])[0-9a-f]{3})$/i.test(hex)) return { hex };
    const rgb = /^(?:rgba?)?\s*\(?\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})\b/i.exec(s);
    if (rgb && rgb.slice(1).every((n) => n < 256)) return { hex: CL.color.rgbToHex({ r: +rgb[1], g: +rgb[2], b: +rgb[3] }).slice(1) };
    return null;
  };
  const fullHex = (h) => '#' + (h.length === 3 ? h.replace(/./g, '$&$&') : h).toLowerCase();

  /**
   * value: current Pantone entry · ink, materials, drawn: what may be used here (see usable)
   * onInput(entry): code changed while dragging · onCommit(): drag finished
   * onPick(entry): a code pasted or typed, used in one go
   */
  CL.PantonePicker = function ({ value, onInput, onCommit, onPick, ...where }) {
    const ink = !!where.ink;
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
    let shown = null; // the closest code, named there now
    const acts = CL.colourActs(() => shown, where, (p) => use(p));
    // one rule for the typed field, the paste buttons and the drag panel
    const allowed = (p) => CL.PantonePicker.usable(p, where);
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
      if (shown !== p) { shown = p; acts._sync(); }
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

    // a typed colour: a Pantone code ("7416 C", "7416c", "Pantone 186") or a HEX ("#e56a54"), see readColour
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
      typed.removeAttribute('aria-invalid');
      typedDot.style.background = r ? (r.p ? r.p.screen : full(r.hex)) : '';
    });
    function applyTyped() {
      if (!typed.value.trim()) return;
      const r = readTyped();
      if (!r) {
        typed.classList.remove('is-wrong');
        void typed.offsetWidth;
        typed.classList.add('is-wrong'); // shakes once: not a code we know
        typed.setAttribute('aria-invalid', 'true');
        CL.toast(t('ui.colourUnknown'), 'info');
        return;
      }
      if (r.p) use(r.p); else use(nearest(full(r.hex), 1)[0], full(r.hex));
    }
    /** A colour used in one go, typed or pasted; hex: the one that was written, when that is another. */
    function use(p, hex = p.screen) {
      Object.assign(hsv, CL.color.rgbToHsv(CL.color.hexToRgb(hex)));
      hue.value = String(Math.round(hsv.h));
      typed.value = '';
      typedDot.style.background = '';
      if (p.code === code) { paint(); return; }
      last = { hsv: Object.assign({}, hsv), code: p.code, ink };
      code = committed = p.code;
      paint();
      onPick(p);
    }
    typed.addEventListener('keydown', (e) => {
      e.stopPropagation(); // typing here never reaches the editor's shortcuts
      if (e.key === 'Enter') { e.preventDefault(); applyTyped(); }
      if (e.key === 'Escape') { typed.value = ''; typedDot.style.background = ''; typed.blur(); }
    });
    typed.addEventListener('change', applyTyped); // taken when the field is left, too
    // The copied colour comes back in the field too, as its swatch and a clipboard
    const chip = CL.h('button.pp-paste', { type: 'button', hidden: true });
    let offered = null;
    chip._sync = () => {
      offered = CL.PantonePicker.fit(copied, where);
      chip.hidden = !offered;
      if (!offered) return;
      chip.title = t('ui.pasteColour', { code: CL.pantone.label(offered) });
      chip.setAttribute('aria-label', chip.title);
      chip.replaceChildren(CL.h('i', { style: { background: offered.screen } }), CL.h('span', { html: CL.icon('paste') }));
      if (chip.isConnected && chip.animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) chip.animate([{ opacity: 0, transform: 'scale(0.8)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' });
    };
    chip._sync();
    // keeps focus in the field: a blur would apply the typed code and rebuild the panel before the click
    chip.addEventListener('pointerdown', (e) => e.preventDefault());
    chip.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation(); // inside the label: the field is focused below instead
      const it = offered;
      offer(null);
      use(it);
    });

    const summary = CL.h('summary', { 'aria-label': t('ui.dragOwnColour'), title: t('ui.dragOwnColour') }, CL.h('i', { 'aria-hidden': 'true' }));
    const body = CL.h('div.pp-body', null,
      CL.h('div.pp-inner', null,
        area, hue,
        CL.h('div.pp-result', null,
          CL.h('span.pp-pair', { 'aria-hidden': 'true' }, swFree, swPt),
          CL.h('span.pp-text', null, CL.h('small', { text: t('ui.closestCode') }), name),
          acts),
        near));
    const box = CL.h('details.pp', null, summary, body);
    box.open = open;
    box.addEventListener('toggle', () => { open = box.open; });

    // opening and closing slide the panel's height instead of popping
    let anim = null;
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
        { duration: opening ? 620 : 440, easing: CL.curve('move') });
      anim.onfinish = () => {
        anim = null;
        box.classList.remove('is-closing', 'is-opening', 'is-moving');
        if (!opening) box.open = false;
      };
    });

    return CL.h('div.pp-wrap', null,
      CL.h('label.pp-type-row', null, typedDot, typed, chip),
      box);
  };

  /** May this entry be used `where` it says? Never Transparent (it has its own swatch); print (`ink`) takes
      no packaging material and a part takes no print ink; without `materials` (the lip colour) no plastic
      either; a drawing's own colour, in CMYK, only on paper (`drawn`). */
  CL.PantonePicker.usable = (p, { ink = false, materials = !ink, drawn = false } = {}) =>
    !!p && p.code !== 'Clear' && !p.metal && (p.drawn ? drawn : !(p.special && (p.material ? ink : !ink)) && !(p.material && !materials));

  /** What a colour copied or kept becomes there: itself when it may be used, else the closest code that may
      (white plastic is white ink on a print); null when there is none. */
  CL.PantonePicker.fit = (p, where = {}) => {
    const ok = (x) => CL.PantonePicker.usable(x, where), { ink = false, materials = !ink } = where;
    if (!p || p.code === 'Clear' || ok(p)) return p && p.code !== 'Clear' ? p : null;
    return p.special && !ink && !materials ? null : CL.pantone.closest(p.screen, 7, { ink }).filter(ok)[0] || null;
  };
})(window.CL);
