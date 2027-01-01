/* ==========================================================
   COSLAB Studio — the box's own steps: their panels
   CL.studio.boxPanel[step](body, ctx) fills the panel for one step of the box on show:
     size (its size, print template, own artwork) · color · text · logo · back
   ctx: { box, model, edit(fn, { live, still }), match(), template(), bits, alone, word, choose(name), seen }
     alone               a box on its own: step 01 is a row of photos over the panel (editor.js, 12c), so its own
                         artwork and the print template are under its logo
     word                the lettering the step Type is about, by its name (CL.box.item); choose makes it another one
     edit(fn)            changes the box: one undo step, stage and panel drawn again
     edit(fn, { live })  while typing or dragging: the stage only; { still }: the panel stays as it is
     seen                kept while the panel is drawn again: { colour } is what the board colours: 'paper' | a number in the
                         gradient | 'd' + one in the drawing
     bits                the Studio's own colour line, colour board, saved colours, font list and folded box of exact numbers
   What each value means: js/render/box.js, at the top.
   ========================================================== */
(function (CL) {
  CL.studio = CL.studio || {};

  const section = (...kids) => CL.h('div.fg-section', null, ...kids);
  /** A switch: [id, its words, its colour]. With a colour, a swatch stands before the words, or alone (then `name` is what it is called).
   *  about: the lit one is only the nearest, pressed it still does something. */
  const seg = (label, options, current, onPick, about) => CL.h('div.fg-seg', { role: 'group', 'aria-label': label }, options.map(([id, text, colour, name]) => CL.h('button.fg-seg-btn' + (current === id ? '.is-active' : ''), {
    type: 'button', 'aria-pressed': String(current === id), 'aria-label': name, style: colour ? { '--c': colour } : null, onclick: () => { if (about || current !== id) onPick(id); },
  }, colour ? CL.h('i.seg-colour', { 'aria-hidden': 'true' }) : null, text)));
  const row = (label, options, current, onPick, about) => CL.h('div.easy-row', null, CL.h('span.easy-label', { text: label }), seg(label, options, current, onPick, about));
  const sizes = () => [['s', t('ui.small')], ['m', t('ui.medium')], ['l', t('ui.large')]];
  const places = () => [['top', t('ui.posTop')], ['mid', t('ui.posMiddle')], ['bottom', t('ui.posBottom')]];
  const button = (icon, text, onclick, look = 'btn-second') => CL.h(`button.btn.${look}.btn-sm`, { type: 'button', html: CL.icon(icon) + `<span>${CL.esc(text)}</span>`, onclick });
  const dropzone = (title, hint, onclick) => CL.h('button.studio-upload-dropzone', { type: 'button', onclick },
    CL.h('div.upload-icon-circle', { html: CL.icon('upload') }), CL.h('strong', { text: title }), CL.h('span', { text: hint }));
  const filePick = (onFile) => {
    const input = CL.h('input', { type: 'file', accept: 'image/svg+xml,image/png,image/jpeg,image/webp', style: { display: 'none' }, onchange: async () => {
      const file = input.files && input.files[0];
      if (!file) return;
      try { await onFile(file); } catch (e) { console.error(e); CL.toast(t(e.message === 'empty' ? 'ui.uploadEmpty' : 'ui.uploadFailed'), 'info'); } finally { input.value = ''; }
    } });
    return input;
  };
  /** The lettering's ink: its Pantone when it is drawn in that Pantone's colour, else the colour itself
      (an Archive box's lettering has the drawing's own colour, saved with the nearest code). */
  const inkOf = (tx) => {
    const p = tx.pantone && CL.pantone.byCode.get(tx.pantone);
    return p && p.screen.toLowerCase() === String(tx.color).toLowerCase() ? p : CL.pantone.own(tx.color, { ink: true });
  };
  /** What may be printed on paper: a Pantone, or a colour in CMYK as the Archive boxes have. */
  const PRINT = { ink: true, drawn: true };
  /** Ink colours for lettering: the line with the chosen one, the board, the saved ones, and a code typed or found on the wheel (as on the lipstick). */
  const inkPicker = (ink, put, edit, bits) => {
    const pick = (p) => put(p);
    return [bits.colourLine(ink, PRINT, pick), bits.colourBoard('print', ink, pick), bits.savedBox(ink, PRINT, pick),
      CL.PantonePicker({ value: ink, ...PRINT, onInput: (p) => put(p, { live: true }), onCommit: () => edit(() => {}), onPick: pick })];
  };
  const area = (value, label, placeholder, edit, put, onfocus) => {
    const grow = () => { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`; };
    const el = CL.h('textarea.fg-text-input', { rows: 1, 'aria-label': label, placeholder, text: value, maxlength: '600', onfocus,
      oninput: () => { grow(); edit((b) => put(b, el.value), { live: true }); },
      onchange: () => edit((b) => put(b, el.value), { still: true }),
    });
    queueMicrotask(() => { if (el.isConnected) grow(); });
    return el;
  };
  // lettering that would vanish on the new paper turns black or white
  const keepReadable = (b, paper) => CL.box.texts(b).forEach(([, tx]) => {
    const ink = CL.box.readable({ color: tx.color, pantone: tx.pantone }, paper);
    if (ink && ink.code !== tx.pantone) Object.assign(tx, { color: ink.screen, pantone: ink.code });
  });
  /** A lettering leaves the place an Archive box has it in (the first one's): it is laid out by size, direction and place from now on. */
  const free = (b, tx) => { if (b.art && tx === b.text) b.art.at = null; Object.assign(tx, { move: null, scale: null, angle: null }); };
  /** A small button at the end of a row: − or +. */
  const count = (icon, label, off, onclick) => CL.h('button.text-count', { type: 'button', title: label, 'aria-label': label, disabled: off, html: CL.icon(icon), onclick });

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

  /* ---- the box's colour: one for all of it, or a gradient from the lid down ---- */
  const MOST = 6; // colours in a gradient
  const gradientCSS = (stops) => `linear-gradient(90deg, ${stops.map((s) => `${s.c} calc(var(--end) + (100% - 2 * var(--end)) * ${s.o})`).join(', ')})`;
  /** The gradient as a band, its lid end first, with a handle for each colour: a tap chooses it, a drag moves it, past another
   *  one too: that one glides to the place left free, so two ends change places.
   *  live(stops): while dragged; done(stops, k, keys): put there; pick(k): chosen; add(), less(). */
  function band(stops, at, { live, done, pick, add, less }) {
    const APART = 0.03; // handles stay this far from each other
    const bar = CL.h('div.fade-bar', { role: 'group', 'aria-label': t('ui.gradient'), dir: 'ltr' });
    // in their order; at: where a colour is shown, on its way to o
    const list = stops.map((s) => ({ s: Object.assign({}, s), at: s.o, grip: null })), told = () => list.map((x) => Object.assign({}, x.s));
    const name = (x) => `${list.indexOf(x) + 1} · ${CL.pantone.label(stopInk(x.s))}`;
    let held = null, hole = 0, was = 0, raf = 0, last = 0; // held: the one dragged; hole: the place it left; was: where the pointer had it
    const show = () => {
      const seen = list.map((x) => Object.assign({}, x.s, { o: CL.round(x.at, 3) })).sort((a, b) => a.o - b.o);
      list.forEach((x) => { x.grip.style.setProperty('--o', CL.round(x.at, 4)); x.grip.setAttribute('aria-valuenow', Math.round(x.s.o * 100)); });
      bar.style.backgroundImage = gradientCSS(seen);
      live(seen);
    };
    const glide = (now) => {
      raf = 0;
      if (!bar.isConnected) return;
      const dt = Math.min(34, now - (last || now - 16)) / 1000;
      last = now;
      let on = false;
      list.forEach((x) => {
        if (x === held) return;
        [x.at, x.speed] = CL.spring(x.at, x.speed || 0, x.s.o, 30, dt);
        if (Math.abs(x.s.o - x.at) < 0.002 && Math.abs(x.speed) < 0.1) { x.at = x.s.o; x.speed = 0; } else on = true;
      });
      show();
      if (on) raf = requestAnimationFrame(glide); else last = 0;
    };
    const take = (x) => { held = x; hole = was = x.s.o; };
    const put = (o) => {
      let i = list.indexOf(held), crossed = false;
      const pass = (j) => { const x = list[j], free = x.s.o; x.s.o = hole; hole = free; list[i] = x; list[j] = held; i = j; crossed = true; };
      if (o > was) while (i < list.length - 1 && o > list[i + 1].s.o - APART + 0.005) pass(i + 1);
      else while (i && o < list[i - 1].s.o + APART - 0.005) pass(i - 1);
      was = o;
      const lo = i ? list[i - 1].s.o + APART : 0, hi = i < list.length - 1 ? list[i + 1].s.o - APART : 1;
      held.at = held.s.o = CL.round(CL.clamp(o, Math.min(lo, hi), Math.max(lo, hi)), 3);
      if (crossed && matchMedia('(prefers-reduced-motion: reduce)').matches) list.forEach((x) => { x.at = x.s.o; });
      if (raf) return; // drawn by the glide
      if (crossed) raf = requestAnimationFrame(glide); else show();
    };
    let keyed = false;
    const grips = list.map((x, i) => (x.grip = CL.h('button.fade-grip' + (i === at ? '.is-active' : ''), {
      type: 'button', role: 'slider', 'aria-label': name(x), 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(x.s.o * 100), style: { '--c': x.s.c, '--o': x.s.o },
      onkeydown: (e) => {
        const way = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
        if (way) {
          if (!keyed) take(x);
          keyed = true;
          was = x.s.o;
          put(x.s.o + way * (e.shiftKey ? 0.05 : 0.01));
        } else if (e.key === 'Enter' || e.key === ' ') pick(i); else return;
        e.preventDefault();
        e.stopPropagation();
      },
      // held keys are one undo step
      onkeyup: () => { if (keyed) { keyed = false; done(told(), list.indexOf(x), true); } },
    })));
    bar.append(...grips);
    bar.style.backgroundImage = gradientCSS(stops);
    bar.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      e.preventDefault();
      const r = bar.getBoundingClientRect(), end = parseFloat(getComputedStyle(bar).getPropertyValue('--end')), o = (x) => (x - r.left - end) / (r.width - 2 * end);
      // a press beside a handle takes the nearest one
      const from = o(e.clientX), hit = grips.indexOf(e.target.closest('.fade-grip')), k = hit >= 0 ? hit : stops.reduce((b, s, i) => (Math.abs(s.o - from) < Math.abs(stops[b].o - from) ? i : b), 0);
      const x = list[k], home = x.s.o;
      let moved = false;
      bar.setPointerCapture(e.pointerId);
      const move = (ev) => {
        if (ev.pointerId !== e.pointerId || (!moved && Math.abs(ev.clientX - e.clientX) < 3)) return;
        if (!moved) { moved = true; take(x); grips.forEach((g) => g.classList.toggle('is-active', g === x.grip)); x.grip.classList.add('is-drag'); }
        put(home + o(ev.clientX) - from);
      };
      const up = (ev) => {
        if (ev.pointerId !== e.pointerId) return;
        ['pointermove', 'pointerup', 'pointercancel'].forEach((n) => bar.removeEventListener(n, n === 'pointermove' ? move : up));
        x.grip.classList.remove('is-drag');
        if (moved) done(told(), list.indexOf(x)); else pick(k);
      };
      bar.addEventListener('pointermove', move);
      bar.addEventListener('pointerup', up);
      bar.addEventListener('pointercancel', up);
    });
    return CL.h('div.fade-row', null, bar, count('minus', t('common.delete'), stops.length < 3, less), count('plus', t('box.addColour'), stops.length >= MOST, add));
  }
  /** A gradient's colour as the board and the colour line have it: its Pantone, or itself (as an Archive box was drawn). */
  const stopInk = (s) => (s.pantone && CL.pantone.byCode.get(s.pantone)) || CL.pantone.own(s.c, { ink: true });
  const near = (c) => CL.pantone.of({ color: c }, { ink: true });
  /** The first gradient of a box in one colour: soft, from a pale one of its own down to it. */
  function firstFade({ sides }, ink) {
    const light = (c) => { const { r, g, b } = CL.color.hexToRgb(c); return 0.299 * r + 0.587 * g + 0.114 * b > 225; };
    const pale = (c) => near(CL.color.mix(c, '#ffffff', 0.62)).screen;
    const two = light(sides.color) ? [sides.color, pale(ink)] : [pale(sides.color), sides.color];
    return two.map((c, i) => ({ o: i, c, pantone: near(c).code }));
  }

  function color(body, { box, edit, bits, seen }) {
    const C = CL.box.colours(box), { stops } = C, drawn = !!(box.art && box.art.print);
    // what the board colours: a colour of the gradient, the whole box, or a figure of an Archive box's drawing
    const was = seen.colour, figure = was[0] === 'd' && C.rest.includes(+was.slice(1)) ? +was.slice(1) : -1;
    if (figure < 0) seen.colour = C.on ? String(Math.min(+was || 0, stops.length - 1)) : 'paper';
    const at = seen.colour, choose = (id) => { seen.colour = String(id); edit(null); };
    /** The ground is the box's own from now on, as it is seen now (an Archive box has it in its drawing until then). */
    const own = (b, on = C.on, list = stops) => {
      if (drawn && !b.fade && C.on) {
        // its one colour, for when it is asked for: the one in the middle, where the lettering was made to read
        const mid = near(stops.reduce((a, s) => (Math.abs(s.o - 0.5) < Math.abs(a.o - 0.5) ? s : a)).c);
        C.sides = { color: mid.screen, pantone: mid.code };
        Object.assign(b, C.sides);
      }
      if (drawn || on || b.fade) b.fade = { on, stops: list ? list.map((s) => Object.assign({}, s)) : null };
      if (!on) { b.color = C.sides.color; b.pantone = C.sides.pantone || null; }
    };

    /** The lettering stays readable, unless it stands on a figure of the drawing (the star of Pop!): then the paper is not under it.
     *  Always from the inks there were: a colour only dragged past must not leave it black or white. */
    let inks = null;
    const onPaper = (b) => {
      if (C.rest.length) return;
      inks = inks || CL.box.texts(b).map(([name, { color, pantone }]) => [name, { color, pantone }]);
      inks.forEach(([name, ink]) => Object.assign(CL.box.item(b, name), ink));
      keepReadable(b, b.color);
    };

    const part = figure >= 0 ? { color: box.art.colors[figure] } : C.sides;
    const paper = figure < 0 && C.on ? stopInk(stops[+at]) : part.pantone ? CL.pantone.of(part) : CL.pantone.own(part.color, { ink: true });
    const paint = (p) => (b) => {
      const pantone = p.drawn ? null : p.code; // none for a colour in CMYK: it stays as it is
      if (figure >= 0) { b.art.colors[figure] = p.screen; return; }
      own(b);
      if (C.on) Object.assign(b.fade.stops[+at], { c: p.screen, pantone });
      else { Object.assign(b, { color: p.screen, pantone }); onPaper(b); }
    };
    const set = (p) => edit(paint(p));

    const mode = seg(t('ui.colourStyle'), [['solid', t('ui.solid')], ['fade', t('ui.gradient')]], C.on ? 'fade' : 'solid', (id) => {
      seen.colour = '';
      edit((b) => {
        if (id === 'fade') { own(b, true, stops || firstFade(C, box.text.color)); return; }
        own(b, false);
        onPaper(b);
      });
    });
    const ground = C.on
      ? band(stops, figure < 0 ? +at : -1, {
        live: (list) => edit((b) => own(b, true, list), { live: true }),
        done: (list, k, keys) => {
          seen.colour = String(k);
          edit((b) => own(b, true, list));
          const grip = keys && body.querySelector('.fade-grip.is-active');
          if (grip) grip.focus({ preventScroll: true });
        },
        pick: choose,
        // between the chosen colour and the next one
        add: () => {
          const i = Math.min(+at || 0, stops.length - 2), a = stops[i], z = stops[i + 1], p = near(CL.color.mix(a.c, z.c, 0.5));
          seen.colour = String(i + 1);
          edit((b) => own(b, true, [...stops.slice(0, i + 1), { o: CL.round((a.o + z.o) / 2, 3), c: p.screen, pantone: p.code }, ...stops.slice(i + 1)]));
        },
        less: () => { const i = +at || 0; seen.colour = String(Math.max(0, i - 1)); edit((b) => own(b, true, stops.filter((_, k) => k !== i))); },
      })
      : null;
    const swatch = (id, c) => [id, null, c, CL.pantone.label(CL.pantone.own(c, { ink: true }))], drawnIn = C.rest.map((i) => swatch(`d${i}`, box.art.colors[i]));
    // the figures of an Archive box's drawing, after the box itself when that is in one colour
    const figures = drawnIn.length ? row(t(C.on ? 'box.figures' : 'landing.step2'), C.on ? drawnIn : [swatch('paper', C.sides.color), ...drawnIn], at, choose) : null;

    const picker = CL.PantonePicker({ value: paper, ...PRINT, onInput: (p) => {
      edit(paint(p), { live: true });
      // the swatch it is about follows
      const on = figure < 0 && ground ? ground : figures, mark = on && on.querySelector('.is-active'), bar = mark && mark.closest('.fade-bar');
      if (mark) mark.style.setProperty('--c', p.screen);
      if (bar) bar.style.backgroundImage = gradientCSS(stops.map((s, i) => (i === +at ? Object.assign({}, s, { c: p.screen }) : s)));
    }, onCommit: () => edit(() => {}), onPick: set });
    body.append(section(mode, ground, figures, bits.colourLine(paper, PRINT, set), bits.colourBoard('print', paper, set), bits.savedBox(paper, PRINT, set), picker));
  }

  /** The rows of sizes and places of the lettering or the logo: the one it has now is lit, after a drag by hand the nearest. */
  function stand(what, { box, model, edit }) {
    const now = CL.box.like(box, model, what), put = (key) => (v) => edit((b) => Object.assign(CL.box.item(b, what), CL.box.choose(box, model, what, key, v)));
    return [row(t('ui.size'), sizes(), now.size, put('size'), !now.sized), row(t('ui.place'), places(), now.spot, put('spot'), !now.stands)];
  }

  const PT = 25.4 / 72; // mm
  const bare = (key) => t(key).replace(/\s*\([^)]*\)$/, ''); // the lipstick's labels name their own units: "(%)", "(px)"
  /** Exact numbers, folded away, as on the lipstick (editor.js, 14): where its middle is (mm from the middle of the front), its
   *  angle, its size and, for the lettering, the space between its letters and its weight. */
  function tune(what, { box, model, edit, bits }) {
    const g = CL.box.marks(box, model)[what];
    if (!g) return null;
    const L = CL.box.layout(model), F = L.front, mx = F.x + F.w / 2, my = F.y + F.h / 2, words = CL.box.isText(what), one = (b) => CL.box.item(b, what), it = one(box);
    const now = { cx: g.area.x + g.area.w / 2, cy: g.area.y + g.area.h / 2, size: words ? g.em / PT : g.own.w }; // kept while the others change
    const sizeOf = (m) => (words ? m.em / PT : m.own.w), half = (v) => CL.round(Math.round(v * 2) / 2, 1);
    /** Changes it (put) and lays it out again at the place and the size it is to have. */
    const lay = (put) => edit((b) => {
      if (put) put(one(b));
      const m = CL.box.marks(box, model)[what];
      if (m) Object.assign(one(b), CL.box.carry(box, model, what, { cx: now.cx, cy: now.cy, scale: (m.scale * now.size) / sizeOf(m) }));
    }, { live: true });
    const done = () => {
      // what went too far was pulled back in
      const m = CL.box.marks(box, model)[what];
      Object.assign(now, { cx: m.area.x + m.area.w / 2, cy: m.area.y + m.area.h / 2, size: sizeOf(m) });
      x.input.value = half(now.cx - mx); y.input.value = half(now.cy - my); size.input.value = half(now.size);
      CL.studio.setRange(sizes_, half(now.size));
      edit(() => {}, { still: true });
    };
    const field = (o) => CL.studio.scrubField(Object.assign({ step: 0.5, scrubScale: 0.25, onCommit: done }, o));
    const slide = (label, unit, min, max, step, value, onInput) => {
      const el = CL.h('input.fg-range', { type: 'range', 'aria-label': label, 'data-unit': unit, min, max, step, value, oninput: () => { CL.studio.setRange(el, +el.value); onInput(+el.value); }, onchange: done });
      CL.studio.setRange(el, value);
      return el;
    };
    const x = field({ prefix: 'X', title: bare('ui.hPos'), unit: 'mm', value: half(now.cx - mx), min: half(-2.5 * L.w), max: half(1.5 * L.w), onInput: (v) => { now.cx = mx + v; lay(); } });
    const y = field({ prefix: 'Y', title: bare('ui.vPos'), unit: 'mm', value: half(now.cy - my), min: half(-L.h / 2), max: half(L.h / 2), onInput: (v) => { now.cy = my + v; lay(); } });
    // the angle as it is read off the sheet: upright lettering stands at -90
    const upright = g.turn || 0, short = (d) => ((((d + 180) % 360) + 360) % 360) - 180, all = Math.round(short(upright + g.angle)), PRESETS = [0, -90, 90, 180];
    const setAngle = (d) => { const a = short(d - upright); return (tx) => { tx.angle = a || null; }; };
    const light = (d) => presets.childNodes.forEach((b, i) => { const on = short(PRESETS[i] - d) === 0; b.classList.toggle('is-active', on); b.setAttribute('aria-pressed', String(on)); });
    const turned = (d) => { angle.input.value = d; CL.studio.setRange(angles, d); light(d); lay(setAngle(d)); };
    const angle = field({ prefix: '∠', title: bare('ui.rotationAngle'), unit: '°', value: all, min: -180, max: 180, step: 1, scrubScale: 0.7, onInput: turned });
    const presets = CL.h('div.fg-seg.is-tight', { role: 'group', 'aria-label': t('ui.rotation') }, PRESETS.map((d) => CL.h('button.fg-seg-btn', { type: 'button', dir: 'ltr', text: `${d}°`, onclick: () => edit((b) => {
      setAngle(d)(one(b));
      Object.assign(one(b), CL.box.carry(box, model, what, { cx: now.cx, cy: now.cy, scale: one(b).scale }));
    }) })));
    const angles = slide(t('ui.rotation'), '°', -180, 180, 1, all, turned);
    light(all);
    const least = Math.max(0.5, half((now.size / g.scale) * g.least)), most = half((now.size / g.scale) * g.most), name = t(words ? 'ui.fontSize' : 'ui.logoSize');
    const sized = (v) => { now.size = v; size.input.value = v; CL.studio.setRange(sizes_, v); lay(); };
    const size = field({ prefix: words ? 'Aa' : 'W', title: name, unit: words ? 'pt' : 'mm', value: half(now.size), min: least, max: most, showSteppers: words, onInput: sized });
    const sizes_ = slide(name, words ? ' pt' : ' mm', least, most, 0.5, half(now.size), sized);
    const pair = (...kids) => CL.h('div.fg-grid-2', null, ...kids);
    if (!words) return bits.advancedBox(pair(x.el, y.el), pair(angle.el, presets), angles, size.el, sizes_);
    const spacing = field({ prefix: '↔', title: bare('ui.letterSpacing'), unit: '%', value: Math.round(+it.spacing || 0), min: 0, max: 100, step: 1, onInput: (v) => lay((tx) => { tx.spacing = v || null; }) });
    // only the weights the face really has
    const weights = CL.fonts.weights(it.font), NAMES = { 400: t('ui.wRegular'), 600: t('ui.wSemiBold'), 700: t('ui.wBold') };
    const bold = weights.length < 2 ? CL.h('span') : seg(t('ui.fonts'), weights.map((w) => [w, NAMES[w]]), CL.fonts.snapWeight(it.font, it.weight || 400), (w) => edit((b) => { one(b).weight = w; }));
    bold.style.flex = '1';
    const face = CL.h('div.fg-row', null, bold, CL.h('div.fg-seg', { style: { width: '46px', flex: 'none' } }, CL.h('button.fg-seg-btn' + (it.italic ? '.is-active' : ''), {
      type: 'button', title: t('editor.text.italic'), 'aria-label': t('editor.text.italic'), 'aria-pressed': String(!!it.italic), style: { fontStyle: 'italic', fontFamily: 'serif', fontSize: '15px' }, text: 'I',
      onclick: () => edit((b) => { one(b).italic = !one(b).italic; }),
    })));
    return bits.advancedBox(pair(x.el, y.el), pair(angle.el, presets), angles, pair(size.el, spacing.el), sizes_, face);
  }

  /** The words on the box, a field each with − and + inside, as on the lipstick (editor.js, textRow). */
  function wordRows(body, { box, model, edit, word, choose }, fonts) {
    const all = CL.box.texts(box);
    /** The field of the lettering the panel is about. */
    const field = () => body.querySelector('.text-row.is-active .fg-text-input');
    return CL.h('div.text-rows', null, all.map(([name, tx]) => {
      const less = count('minus', t('ui.deleteText'), all.length < 2 && !tx.content, () => edit((b) => CL.box.dropText(b, name)));
      const put = (b, v) => { CL.box.item(b, name).content = CL.plain(v); less.disabled = all.length < 2 && !v; if (name === word) fonts.tell(CL.plain(v)); };
      return CL.h('div.text-row' + (name === word ? '.is-active' : ''), { 'data-word': name },
        area(tx.content, t('ui.text'), t('ui.textPlaceholder'), edit, put, () => choose(name)), less,
        count('plus', t('ui.addText'), all.length >= CL.box.TEXTS, () => {
          edit((b) => choose(CL.box.addText(b, model, name, 'COSLAB'), true));
          const el = field();
          if (el) { el.focus(); el.select(); } // typing replaces the word it starts with
        }));
    }));
  }

  function text(body, ctx) {
    const { box, edit, bits, word } = ctx, one = (b) => CL.box.item(b, word), tx = one(box);
    const fonts = bits.fontPicker(tx.font, tx.content.split('\n')[0].trim().slice(0, 14) || 'Coslab', (font) => edit((b) => CL.box.reface(b, font, word)), tx.content || undefined);
    const ink = inkOf(tx), { model } = ctx;
    /** Turned, it stays where it was moved to by hand. */
    const turn = (v) => edit((b) => {
      const g = CL.box.marks(box, model)[word], it = one(b);
      free(b, it);
      it.dir = v;
      if (g && (g.x || g.y)) it.move = CL.box.carry(CL.box.of({ box: b, model, layers: [] }), model, word, { cx: g.area.x + g.area.w / 2, cy: g.area.y + g.area.h / 2 }).move;
    });
    body.append(section(
      wordRows(body, ctx, fonts),
      fonts.search, fonts.list, fonts.note,
      row(t('ui.direction'), [['v', t('ui.vertical')], ['h', t('ui.horizontal')]], tx.dir, turn, !!tx.angle),
      ...stand(word, ctx)),
    section(...inkPicker(ink, (p, o) => edit((b) => Object.assign(one(b), { color: p.screen, pantone: p.drawn ? near(p.screen).code : p.code }), o), edit, bits)));
    // words on the back: only a box that has them already, to change or clear them
    if (box.note && box.note.content) body.append(section(CL.h('span.easy-label', { text: t('box.back') }), area(box.note.content, t('box.back'), t('box.backHint'), edit, (b, v) => { b.note = Object.assign({}, b.note, { content: v, own: true }); })));
    const exact = tx.content.trim() ? tune(word, ctx) : null;
    if (exact) body.append(exact);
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
      ...(lg ? stand('logo', ctx) : []),
      lg ? CL.h('div.box-acts', null,
        button('upload', t('box.replace'), () => logoIn.click()),
        button('trash', t('common.delete'), () => edit((b) => { b.logo = null; }), 'btn-danger')) : null));
    const exact = lg ? tune('logo', ctx) : null;
    if (exact) body.append(exact);
    if (ctx.alone) body.append(artwork(ctx, true));
  }

  /** The customer's own artwork is the whole box: the other steps have nothing to set. */
  const covered = (fill) => (body, ctx) => {
    if (!(ctx.box.art && ctx.box.art.src)) { fill(body, ctx); return; }
    body.append(section(CL.h('p.box-covered', { text: t('box.covers') })));
    if (ctx.alone && fill === logo) body.append(artwork(ctx, true)); // where a box on its own has it, to take it away again
  };

  CL.studio.boxPanel = { size, color: covered(color), text: covered(text), logo: covered(logo) };
})(window.CL);
