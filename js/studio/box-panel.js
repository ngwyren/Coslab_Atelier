/* ==========================================================
   COSLAB Studio — step 05 · Box: the panel
   CL.studio.boxPanel(body, ctx) fills the panel for the box on show.
   ctx: { box, model, edit(fn, { live, still }), match(), template(), bits }
     edit(fn)            changes the box: one undo step, stage and panel drawn again
     edit(fn, { live })  while typing or dragging: the stage only; { still }: the panel stays as it is
     bits                the Studio's own colour line, colour dots, saved colours and font list
   What each value means: js/render/box.js, at the top.
   ========================================================== */
(function (CL) {
  CL.studio = CL.studio || {};

  const PAPERS = ['Opaque White', '7541 C', 'Cool Gray 1 C', '7527 C', '7506 C', '4685 C', '7521 C', '871 C',
    '7430 C', '7418 C', '186 C', '7427 C', '4985 C', '5125 C', 'Cool Gray 11 C', 'Black 6 C'];
  let colourOf = 'box'; // which paper the swatches colour: 'box' | 'lid' (kept while the panel is drawn again)

  CL.studio.boxPanel = function (body, { box, model, edit, match, template, bits }) {
    const { colourLine, colourTip, savedBox, fontPicker, inks } = bits;
    const L = CL.box.layout(model), own = box.art;

    const section = (...kids) => CL.h('div.fg-section', null, ...kids);
    const head = (text) => CL.h('div.fg-section-head', null, CL.h('span.fg-section-title', { text }));
    const row = (label, options, current, onPick) => CL.h('div.easy-row', null,
      CL.h('span.easy-label', { text: label }),
      CL.h('div.fg-seg', { role: 'group', 'aria-label': label }, options.map(([id, text]) => CL.h('button.fg-seg-btn' + (current === id ? '.is-active' : ''), {
        type: 'button', 'aria-pressed': String(current === id), text, onclick: () => { if (current !== id) onPick(id); },
      }))));
    const filePick = (onFile) => {
      const input = CL.h('input', { type: 'file', accept: 'image/svg+xml,image/png,image/jpeg,image/webp', style: { display: 'none' }, onchange: async () => {
        const file = input.files && input.files[0];
        if (!file) return;
        try { await onFile(file); } catch (e) { console.error(e); CL.toast(t('ui.uploadFailed'), 'info'); } finally { input.value = ''; }
      } });
      return input;
    };
    const button = (icon, text, onclick) => CL.h('button.btn.btn-outline.btn-sm', { type: 'button', html: CL.icon(icon) + `<span>${CL.esc(text)}</span>`, onclick });
    const dots = (codes, current, pick) => CL.h('div.dots', null, codes.map((c) => CL.pantone.byCode.get(c)).filter(Boolean).map((p) => colourTip(CL.h('button.dot' + (current.code === p.code ? '.is-active' : ''), {
      type: 'button', 'aria-label': CL.pantone.label(p), 'aria-pressed': String(current.code === p.code), style: { '--c': p.screen }, onclick: () => pick(p),
    }), p)));

    /* ---- the customer's own artwork, the template, the lipstick's look ---- */
    const artIn = filePick(async (file) => {
      const r = await CL.box.readArt(file, L);
      edit((b) => { b.art = { src: r.src, name: file.name.slice(0, 40), model: L.model.id }; });
      if (r.off) CL.toast(t('box.artOff'), 'info');
    });
    body.append(section(
      own
        ? CL.h('div.box-own', null, CL.h('i', { html: CL.icon('file'), 'aria-hidden': 'true' }), CL.h('strong', { text: own.name || t('box.upload') }),
          CL.h('button.icon-btn.sm', { type: 'button', 'aria-label': t('common.delete'), title: t('common.delete'), html: CL.icon('trash'), onclick: () => edit((b) => { b.art = null; }) }))
        : CL.h('button.studio-upload-dropzone', { type: 'button', onclick: () => artIn.click() },
          CL.h('div.upload-icon-circle', { html: CL.icon('upload') }),
          CL.h('strong', { text: t('box.upload') }),
          CL.h('span', { text: t('box.uploadHint') })),
      artIn,
      CL.h('div.box-acts', null,
        button('download', t('box.template'), template),
        own ? button('upload', t('box.replace'), () => artIn.click()) : button('sparkles', t('box.match'), match)),
      CL.h('p.box-size', { dir: 'ltr', text: `${L.w} × ${L.w} × ${L.h} mm` })));
    if (own) return; // the artwork is the whole box

    /* ---- paper colours ---- */
    const lid = colourOf === 'lid', part = lid ? box.lid || box : box;
    const paper = CL.pantone.of({ color: part.color, pantone: part.pantone });
    const paint = (p) => (b) => {
      const at = lid ? (b.lid = b.lid || {}) : b;
      at.color = p.screen; at.pantone = p.code;
      if (lid) return;
      // lettering that would vanish on the new paper turns black or white
      const ink = CL.box.readable({ color: b.text.color, pantone: b.text.pantone }, p.screen);
      if (ink) Object.assign(b.text, { color: ink.screen, pantone: ink.code });
    };
    const setPaper = (p) => edit(paint(p));
    body.append(section(
      CL.h('div.fg-seg', { role: 'group', 'aria-label': t('landing.step2') }, [['box', t('box.sides')], ['lid', t('box.lid')]].map(([id, text]) => CL.h('button.fg-seg-btn' + (colourOf === id ? '.is-active' : ''), {
        type: 'button', 'aria-pressed': String(colourOf === id), text, onclick: () => { if (colourOf !== id) { colourOf = id; edit(null); } },
      }))),
      colourLine(paper),
      dots(PAPERS, paper, setPaper),
      savedBox(paper, (p) => CL.PantonePicker.usable(p, false, false), setPaper),
      CL.PantonePicker({ value: paper, materials: false, onInput: (p) => edit(paint(p), { live: true }), onCommit: () => edit(() => {}) })));

    /* ---- lettering ---- */
    const tx = box.text;
    const area = (value, label, placeholder, put) => {
      const grow = () => { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 3}px`; };
      const el = CL.h('textarea.fg-text-input', { rows: 1, 'aria-label': label, placeholder, text: value, maxlength: '600',
        oninput: () => { grow(); edit((b) => put(b, el.value), { live: true }); },
        onchange: () => edit((b) => put(b, el.value), { still: true }),
      });
      queueMicrotask(() => { if (el.isConnected) grow(); });
      return el;
    };
    const fonts = fontPicker(tx.font, tx.content.split('\n')[0].trim().slice(0, 14) || 'Coslab', (font) => edit((b) => { b.text.font = font; b.text.weight = CL.fonts.snapWeight(font, b.text.weight || 400); }));
    const ink = CL.pantone.of({ color: tx.color, pantone: tx.pantone }, { ink: true });
    const setInk = (p) => edit((b) => { b.text.color = p.screen; b.text.pantone = p.code; });
    body.append(section(
      head(t('landing.step3')),
      area(tx.content, t('ui.text'), t('ui.textPlaceholder'), (b, v) => { b.text.content = v; }),
      fonts.search, fonts.list,
      row(t('ui.direction'), [['v', t('ui.vertical')], ['h', t('ui.horizontal')]], tx.dir, (v) => edit((b) => { b.text.dir = v; })),
      row(t('ui.size'), [['s', t('ui.small')], ['m', t('ui.medium')], ['l', t('ui.large')]], tx.size, (v) => edit((b) => { b.text.size = v; })),
      row(t('ui.place'), [['top', t('ui.posTop')], ['mid', t('ui.posMiddle')], ['bottom', t('ui.posBottom')]], tx.spot, (v) => edit((b) => { b.text.spot = v; })),
      tx.dir === 'h' ? null : row(t('box.edge'), [['off', t('box.edgeOff')], ['on', t('box.edgeOn')]], tx.wrap ? 'on' : 'off', (v) => edit((b) => { b.text.wrap = v === 'on'; })),
      colourLine(ink), dots(inks, ink, setInk), savedBox(ink, (p) => CL.PantonePicker.usable(p, true, false), setInk)));
    fonts.place();

    /* ---- logo ---- */
    const logoIn = filePick(async (file) => {
      const svg = /svg/i.test(file.type) || /\.svg$/i.test(file.name);
      const n = svg ? await CL.logoVector.trim(await file.text()) : await CL.readImageFile(file, 1200);
      edit((b) => { b.logo = Object.assign({ size: 'm', spot: b.text.content ? 'top' : 'mid' }, b.logo, { src: svg ? CL.logoVector.toDataURL(n.text) : n.src, ratio: n.h / n.w }); });
    });
    const lg = box.logo;
    body.append(section(
      head(t('landing.step4')),
      logoIn,
      lg ? row(t('ui.size'), [['s', t('ui.small')], ['m', t('ui.medium')], ['l', t('ui.large')]], lg.size, (v) => edit((b) => { b.logo.size = v; })) : null,
      lg ? row(t('ui.place'), [['top', t('ui.posTop')], ['mid', t('ui.posMiddle')], ['bottom', t('ui.posBottom')]], lg.spot, (v) => edit((b) => { b.logo.spot = v; })) : null,
      CL.h('div.box-acts', null,
        button('upload', t(lg ? 'box.replace' : 'ui.uploadLogo'), () => logoIn.click()),
        lg ? button('trash', t('common.delete'), () => edit((b) => { b.logo = null; })) : null)));

    /* ---- the back ---- */
    body.append(section(head(t('box.back')), area((box.note || {}).content || '', t('box.back'), t('box.backHint'), (b, v) => { b.note = { content: v }; })));
  };
})(window.CL);
