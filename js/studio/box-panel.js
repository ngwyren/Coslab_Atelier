/* ==========================================================
   COSLAB Studio — the box's own steps: their panels
   CL.studio.boxPanel[step](body, ctx) fills the panel for one step of the box on show:
     size (its size, print template, own artwork) · color · text · logo · back
   ctx: { box, model, edit(fn, { live, still }), match(), template(), bits, alone }
     alone               a box on its own: step 01 is a row of photos over the panel (editor.js, 12c), so its own
                         artwork and the print template are under its logo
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
  let colourAt = 0; // … and which colour of an Archive box's drawing

  const section = (...kids) => CL.h('div.fg-section', null, ...kids);
  const seg = (label, options, current, onPick) => CL.h('div.fg-seg', { role: 'group', 'aria-label': label }, options.map(([id, text]) => CL.h('button.fg-seg-btn' + (current === id ? '.is-active' : ''), {
    type: 'button', 'aria-pressed': String(current === id), text, onclick: () => { if (current !== id) onPick(id); },
  })));
  const row = (label, options, current, onPick) => CL.h('div.easy-row', null, CL.h('span.easy-label', { text: label }), seg(label, options, current, onPick));
  const sizes = () => [['s', t('ui.small')], ['m', t('ui.medium')], ['l', t('ui.large')]];
  const places = () => [['top', t('ui.posTop')], ['mid', t('ui.posMiddle')], ['bottom', t('ui.posBottom')]];
  const button = (icon, text, onclick) => CL.h('button.btn.btn-second.btn-sm', { type: 'button', html: CL.icon(icon) + `<span>${CL.esc(text)}</span>`, onclick });
  const dropzone = (title, hint, onclick) => CL.h('button.studio-upload-dropzone', { type: 'button', onclick },
    CL.h('div.upload-icon-circle', { html: CL.icon('upload') }), CL.h('strong', { text: title }), CL.h('span', { text: hint }));
  const filePick = (onFile) => {
    const input = CL.h('input', { type: 'file', accept: 'image/svg+xml,image/png,image/jpeg,image/webp', style: { display: 'none' }, onchange: async () => {
      const file = input.files && input.files[0];
      if (!file) return;
      try { await onFile(file); } catch (e) { console.error(e); CL.toast(t('ui.uploadFailed'), 'info'); } finally { input.value = ''; }
    } });
    return input;
  };
  const dots = (codes, current, pick, { colourTip }) => CL.h('div.dots', null, codes.map((c) => CL.pantone.byCode.get(c)).filter(Boolean).map((p) => colourTip(CL.h('button.dot' + (current.code === p.code ? '.is-active' : ''), {
    type: 'button', 'aria-label': CL.pantone.label(p), 'aria-pressed': String(current.code === p.code), style: { '--c': p.screen }, onclick: () => pick(p),
  }), p)));
  /** The lettering's ink: its Pantone when it is drawn in that Pantone's colour, else the colour itself
      (an Archive box's lettering has the drawing's own colour, saved with the nearest code). */
  const inkOf = (tx) => {
    const p = tx.pantone && CL.pantone.byCode.get(tx.pantone);
    return p && p.screen.toLowerCase() === String(tx.color).toLowerCase() ? p : CL.pantone.own(tx.color, { ink: true });
  };
  /** Ink colours for lettering: the line with the chosen one, the dots, the saved ones. */
  const inkPicker = (ink, pick, bits) => [bits.colourLine(ink), dots(bits.inks, ink, pick, bits), bits.savedBox(ink, (p) => CL.PantonePicker.usable(p, true, false), pick)];
  const area = (value, label, placeholder, edit, put) => {
    const grow = () => { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 3}px`; };
    const el = CL.h('textarea.fg-text-input', { rows: 1, 'aria-label': label, placeholder, text: value, maxlength: '600',
      oninput: () => { grow(); edit((b) => put(b, el.value), { live: true }); },
      onchange: () => edit((b) => put(b, el.value), { still: true }),
    });
    queueMicrotask(() => { if (el.isConnected) grow(); });
    return el;
  };
  // lettering that would vanish on the new paper turns black or white
  const keepReadable = (b, paper) => {
    const ink = CL.box.readable({ color: b.text.color, pantone: b.text.pantone }, paper);
    if (ink) Object.assign(b.text, { color: ink.screen, pantone: ink.code });
  };
  /** The lettering leaves the place an Archive box has it in: it is laid out by size, direction and place from now on. */
  const free = (b) => { if (b.art) b.art.at = null; };

  /** The customer's own artwork for the box, and the print template to draw it on. brief: without the large
   *  field to drop it in (under the logo of a box on its own). */
  function artwork({ box, model, edit, match, template }, brief) {
    const L = CL.box.layout(model), art = box.art;
    const artIn = filePick(async (file) => {
      const r = await CL.box.readArt(file, L);
      edit((b) => { b.art = { src: r.src, name: file.name.slice(0, 40), model: L.model.id }; });
      if (r.off) CL.toast(t('box.artOff'), 'info');
    });
    const drop = (b) => { b.art = null; delete b.note.color; keepReadable(b, b.color); };
    return section(
      art
        ? CL.h('div.box-own', null, CL.h('i', { html: CL.icon('file'), 'aria-hidden': 'true' }), CL.h('strong', { text: art.name || t('box.upload') }),
          CL.h('button.icon-btn.sm', { type: 'button', 'aria-label': t('common.delete'), title: t('common.delete'), html: CL.icon('trash'), onclick: () => edit(drop) }))
        : brief ? null : dropzone(t('box.upload'), t('box.uploadHint'), () => artIn.click()),
      artIn,
      CL.h('div.box-acts', null,
        button('download', t('box.template'), template),
        art || brief ? button('upload', art ? t('box.replace') : t('box.upload'), () => artIn.click()) : button('sparkles', t('box.match'), match)));
  }

  function size(body, ctx) {
    const L = CL.box.layout(ctx.model);
    body.append(
      section(CL.h('div.box-dims', { dir: 'ltr' }, CL.h('strong', { text: CL.models.sizeLabel(L) }), CL.h('span', { text: L.model.name }))),
      artwork(ctx));
  }

  function color(body, { box, edit, bits }) {
    const { art } = box, drawn = art && art.print ? art.colors : null;
    let paper, paint, pick;
    if (drawn) {
      // an Archive box: the colours of its drawing, side by side, from the top of the box down
      const at = colourAt = Math.min(colourAt, drawn.length - 1);
      // as it is: a colour of the drawing is no Pantone until one is picked for it (pantone.js, own)
      paper = CL.pantone.own(drawn[at], { ink: true });
      paint = (p) => (b) => { b.art.colors[at] = p.screen; };
      pick = CL.h('div.box-inks', { role: 'group', 'aria-label': t('landing.step2') }, drawn.map((c, i) => CL.h('button.box-ink' + (i === at ? '.is-active' : ''), {
        type: 'button', 'aria-label': `${i + 1} · ${CL.pantone.label(CL.pantone.own(c, { ink: true }))}`, 'aria-pressed': String(i === at), style: { '--c': c }, onclick: () => { if (i !== at) { colourAt = i; edit(null); } },
      })));
    } else {
      const lid = colourOf === 'lid', part = lid ? box.lid || box : box;
      paper = CL.pantone.of({ color: part.color, pantone: part.pantone });
      paint = (p) => (b) => {
        const at = lid ? (b.lid = b.lid || {}) : b;
        at.color = p.screen; at.pantone = p.code;
        if (!lid) keepReadable(b, p.screen);
      };
      pick = seg(t('landing.step2'), [['box', t('box.sides')], ['lid', t('box.lid')]], colourOf, (id) => { colourOf = id; edit(null); });
    }
    const set = (p) => edit(paint(p));
    const picker = CL.PantonePicker({ value: paper, materials: false, onInput: (p) => {
      edit(paint(p), { live: true });
      const on = drawn && pick.querySelector('.is-active');
      if (on) on.style.setProperty('--c', p.screen);
    }, onCommit: () => edit(() => {}) });
    body.append(section(pick, bits.colourLine(paper), dots(PAPERS, paper, set, bits), bits.savedBox(paper, (p) => CL.PantonePicker.usable(p, false, false), set), picker));
  }

  function text(body, { box, edit, bits }) {
    const tx = box.text, placed = !!(box.art && box.art.at); // as the Archive box has it: no size or place of these is the chosen one
    const fonts = bits.fontPicker(tx.font, tx.content.split('\n')[0].trim().slice(0, 14) || 'Coslab', (font) => edit((b) => { b.text.font = font; b.text.weight = CL.fonts.snapWeight(font, b.text.weight || 400); }));
    const ink = inkOf(tx);
    // a place chosen here puts the lettering there: a move made by hand is let go
    const set = (key) => (v) => edit((b) => { free(b); if (key === 'spot') b.text.move = null; b.text[key] = v; });
    body.append(section(
      area(tx.content, t('ui.text'), t('ui.textPlaceholder'), edit, (b, v) => { b.text.content = v; }),
      fonts.search, fonts.list,
      row(t('ui.direction'), [['v', t('ui.vertical')], ['h', t('ui.horizontal')]], tx.dir, (v) => edit((b) => { free(b); b.text.dir = v; })),
      row(t('ui.size'), sizes(), placed ? null : tx.size, set('size')),
      row(t('ui.place'), places(), placed || tx.move ? null : tx.spot, set('spot')),
      tx.dir === 'h' ? null : row(t('box.edge'), [['off', t('box.edgeOff')], ['on', t('box.edgeOn')]], tx.wrap ? 'on' : 'off', (v) => edit((b) => { free(b); b.text.wrap = v === 'on'; }))),
    section(...inkPicker(ink, (p) => edit((b) => { b.text.color = p.screen; b.text.pantone = p.code; }), bits)));
    bits.later(fonts.place);
  }

  function logo(body, ctx) {
    const { box, edit } = ctx, lg = box.logo;
    const logoIn = filePick(async (file) => {
      const svg = /svg/i.test(file.type) || /\.svg$/i.test(file.name);
      const n = svg ? await CL.logoVector.trim(await file.text()) : await CL.readImageFile(file, 1200);
      edit((b) => {
        const spot = !b.text.content ? 'mid' : b.text.spot === 'top' ? 'bottom' : 'top'; // where the lettering is not
        b.logo = Object.assign({ size: 'm', spot }, b.logo, { src: svg ? CL.logoVector.toDataURL(n.text) : n.src, ratio: n.h / n.w });
      });
    });
    body.append(section(
      logoIn,
      lg ? CL.h('div.box-logo', null, CL.h('img', { src: lg.src, alt: '' })) : dropzone(t('ui.uploadLogo'), t('ui.uploadHint'), () => logoIn.click()),
      lg ? row(t('ui.size'), sizes(), lg.size, (v) => edit((b) => { b.logo.size = v; })) : null,
      lg ? row(t('ui.place'), places(), lg.spot, (v) => edit((b) => { b.logo.spot = v; })) : null,
      lg ? CL.h('div.box-acts', null,
        button('upload', t('box.replace'), () => logoIn.click()),
        button('trash', t('common.delete'), () => edit((b) => { b.logo = null; }))) : null));
    if (ctx.alone) body.append(artwork(ctx, true));
  }

  function back(body, { box, edit, bits }) {
    const note = box.note || {}, ink = CL.pantone.of({ color: note.color || box.text.color }, { ink: true });
    const set = (p) => edit((b) => { b.note = Object.assign({}, b.note, { color: p.screen }); });
    body.append(section(
      area(note.content || '', t('box.back'), t('box.backHint'), edit, (b, v) => { b.note = Object.assign({}, b.note, { content: v, own: true }); }),
      ...inkPicker(ink, set, bits)));
  }

  /** The customer's own artwork is the whole box: the other steps have nothing to set. */
  const covered = (fill) => (body, ctx) => {
    if (!(ctx.box.art && ctx.box.art.src)) { fill(body, ctx); return; }
    body.append(section(CL.h('p.box-covered', { text: t('box.covers') })));
    if (ctx.alone && fill === logo) body.append(artwork(ctx, true)); // where a box on its own has it, to take it away again
  };

  CL.studio.boxPanel = { size, color: covered(color), text: covered(text), logo: covered(logo), back: covered(back) };
})(window.CL);
