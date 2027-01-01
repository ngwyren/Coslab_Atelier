/* ==========================================================
   COSLAB — Studio page (#/editor): steps 01 Shape → 02 Colour → 03 Text → 04 Logo → 05 Box
   A new design starts on the Design page, where its first shape is chosen; the Studio opens on 02.
   One render() builds the page; its parts share the design and what is on show, so they live
   together here, in this order:

     1. The design, undo history and what is on show
     2. Top bar: way back, name, undo / redo, steps, 2D / 3D
     3. Colours: tip, colour line, saved colours
     4. Saving and leaving                     (dialog: js/studio/leave-dialog.js)
     5. Stage frame: part chips, canvas, its corner buttons
     6. Stage: zoom and pan
     7. Part chips and the top row
     8. Steps and the first-visit tour         (tour: js/studio/tour.js)
     9. 3D view                                (js/render/preview3d.js)
    10. Sizes and places: fitting text and logos inside the print area   (js/studio/fit.js)
    11. Stage: drawing the 2D picture and the selection frame   (js/render/lipstick-svg.js)
    12. Panel: the step header, body and footer
    12b. Step 01 · Shape                      (js/components/shape-carousel.js, js/studio/shape-photos.js)
    12c. A box on its own · Size              (the same row, of its twelve sizes)
    13. Step 02 · Colour
    14. Step 03 · Text
    15. Step 04 · Logo
    16. Summary, first draw, keyboard and clean-up

   Small form parts (number boxes, sliders): js/studio/fields.js. Look: css/editor.css.
   Search for "N. " in a section header to jump to it.
   ========================================================== */
(function (CL) {
  CL.pages = CL.pages || {};

  const STEPS = [
    { id: 'shape', num: '01', key: 'landing.step1' },
    { id: 'colors', num: '02', key: 'landing.step2' },
    { id: 'text', num: '03', key: 'landing.step3' },
    { id: 'graphics', num: '04', key: 'landing.step4' },
    { id: 'box', num: '05', key: 'box.step' },
  ];
  // The paper box has steps of its own, on show in place of these while the box is on the stage (section 9b)
  const BOX_STEPS = [
    { id: 'box-size', num: '01', key: 'ui.size' },
    { id: 'box-color', num: '02', key: 'landing.step2' },
    { id: 'box-text', num: '03', key: 'landing.step3' },
    { id: 'box-logo', num: '04', key: 'landing.step4' },
  ];
  const BOX_ITEM = { text: 'box-text', logo: 'box-logo', note: 'box-text' }; // what is pressed on its flat sheet, and the step that is about it
  const BOX_AT = STEPS.length - 1; // the lipstick's step that leads to them
  const COLOUR_AT = STEPS.findIndex((s) => s.id === 'colors'); // where the Studio opens: the shape is chosen by then

  function stepLabel(s) {
    return t(s.key);
  }


  const { setRange, scrubField, askLeave } = CL.studio; // js/studio/*.js

  /** A vector logo in one ink, a Pantone (p); its own colours are kept for going back to them. */
  function inkLogo(im, p) {
    const LV = CL.logoVector;
    if (!im.orig) im.orig = im.src; // from before one-ink logos: its colours are the original
    im.ink = { color: p.screen, pantone: p.code };
    im.src = LV.toDataURL(LV.recolor(LV.svgText(im.orig), p.screen));
  }

  /** A design as it was kept, brought up to today: containers, colours and surfaces by their present names and values. */
  function renew(design) {
    design.model = CL.models.getModel(design.model).id; // from before the real containers
    // "Clear · tint inside" is no longer offered: a clear shell. Its tint (the first colour of its fill that is not Clear) is the
    // lip colour inside a body that has none yet (as a body made clear in the Studio); elsewhere (a cap) it fades into the clear
    // shell, so it is not lost. Before the colours are normalized: one colour under clear-gradient would become solid plastic there.
    const C = CL.pantone.byCode.get('Clear'), none = { c: C.screen, pantone: C.code };
    Object.entries(design.parts || {}).forEach(([key, p]) => {
      if (!p || p.surface !== 'clear') return;
      const f = p.fill || {}, inks = f.stops ? f.stops.map((s) => ({ color: s.c, pantone: s.pantone })) : [{ color: f.color, pantone: f.pantone }];
      const tint = inks.find((x) => x.color && !['Clear', 'White'].includes(CL.pantone.of(x).code));
      const inside = tint && key === 'base' && !p.product;
      if (inside) p.product = tint;
      const end = tint && !inside ? { c: tint.color, pantone: tint.pantone } : none;
      p.fill = { type: 'linear', angle: 180, stops: [{ o: 0, ...end }, { o: 1, ...none }] };
      p.surface = 'clear-gradient';
    });
    CL.pantone.normalizeDesign(design); // free HEX colours are Pantone codes now
    // a logo in one ink has that ink's colour in its picture
    (design.layers || []).forEach(({ type, image }) => {
      const p = type === 'image' && image && image.ink && CL.logoVector.isSvg(image.src) && CL.pantone.byCode.get(image.ink.pantone);
      if (p && p.screen !== image.ink.color) inkLogo(image, p);
    });
    return design;
  }

  function createStudioPage(defaultStep) {
    return {
      titleKey: 'footer.studio',
      appMode: true,

      render(container, ctx = {}) {
        /* ==========================================================
           1. The design, undo history and what is on show
           ========================================================== */
        let design = CL.store.getDraft();
        if (!design || !design.model || !design.parts?.cap) {
          design = CL.templates.createForModel('cl-sc01');
        }
        renew(design);
        CL.store.saveDraft(design);

        const history = [CL.clone(design)];
        let historyIdx = 0;

        /** Keep the draft in the browser; warn (once until it works again) when storage is full. */
        let draftWarned = false;
        function persistDraft() {
          if (CL.store.saveDraft(design)) { draftWarned = false; return; }
          if (draftWarned) return;
          draftWarned = true;
          CL.toast(t('ui.draftNotSaved'), 'info');
        }

        function pushHistory() {
          if (historyIdx < history.length - 1) history.splice(historyIdx + 1);
          history.push(CL.clone(design));
          if (history.length > 30) history.shift();
          else historyIdx++;
          persistDraft();
          updateUndoRedoUI();
          photosAhead();
        }
        /** The photos of step 01 are taken ahead (js/studio/shape-photos.js), for the side on show: the lipstick on
         *  the twelve shapes, or a box on its own in the twelve sizes. */
        function photosAhead() {
          if (!boxSide) photos.later(() => syncPhotos());
          else if (boxFirst()) boxPhotos.later(() => syncBoxPhotos());
        }

        /** One change back (-1) or forward again (1). */
        function toHistory(by) {
          if (!history[historyIdx + by]) return;
          historyIdx += by;
          fadeNext = true; // the tube blends back instead of jumping (layers that only moved glide: glideLayers)
          design = CL.clone(history[historyIdx]);
          persistDraft();
          refreshAll(true);
          updateUndoRedoUI();
          photosAhead();
        }
        const undo = () => toHistory(-1), redo = () => toHistory(1);

        const queryStep = ctx.query && ctx.query.step;
        let activeStepIdx = queryStep ? CL.clamp((parseInt(queryStep, 10) || 1) - 1, 0, STEPS.length - 1) : (defaultStep || 0);
        // Whose steps are on show: the lipstick's, or the box's. A design made for its box (design.focus
        // 'box': a Packaging card of the Archive) opens on the box, at its colours: like a lipstick's shape, its
        // size is chosen by then (step 01, a row of the twelve sizes: section 12c).
        const boxFirst = () => design.focus === 'box' && !!design.box;
        let boxSide = !!design.box && (activeStepIdx === BOX_AT || (boxFirst() && !queryStep));
        if (boxSide) activeStepIdx = boxFirst() && !queryStep ? 1 : 0;
        let tubeStep = COLOUR_AT; // the lipstick's step to come back to from the box
        const steps = () => (boxSide ? BOX_STEPS : STEPS);
        let activeView = '2d';
        let activePart = 'base'; // strictly 'base' | 'cap'
        // colour step only: the palette colours the lip colour inside the body (the "Lip colour" chip)
        // instead of the body's own plastic. activePart stays 'base' meanwhile.
        let lipTarget = false;
        let selectedLayerId = null;
        let deselected = false; // blue frame hidden after a click on empty space
        let zoomLevel = 1.0;
        let drawingMoved = false, followDrawing = null; // panned or zoomed since; keeps the turning tube on it (switchView)
        let panX = 0;
        let panY = 0;
        let isSpaceDown = false;
        let preview3DInstance = null;
        const stepId = () => steps()[activeStepIdx].id;
        const onLayers = () => stepId() === 'text' || stepId() === 'graphics'; // the steps that show and move text and logos
        const onBox = () => boxSide || stepId() === 'box';
        const boxShown = () => boxSide && !!design.box; // the paper box is on the stage instead of the lipstick (section 9b)

        /* ==========================================================
           2. Top bar: way back, name, undo / redo, steps, 2D / 3D
           ========================================================== */
        const root = CL.h('div.editor-layout');

        // --- 1. Clean Topbar ---
        const titleInput = CL.h('input.editor-title-input', {
          value: design.name || t('editor.untitled'),
          placeholder: t('editor.untitled'),
          'aria-label': t('ui.designName'), // the placeholder would name it 'Untitled' even after renaming
          onchange: () => rename(titleInput.value),
        });
        /** The design's name, from the bar or from the Save card. */
        function rename(to) {
          to = to.trim();
          if (to === (design.name || '')) return;
          titleInput.value = design.name = to || t('editor.untitled');
          pushHistory();
        }

        const undoBtn = CL.h('button.icon-btn.sm#btnUndo', {
          html: CL.icon('undo'),
          'aria-label': t('ui.undo'),
          title: t('ui.undo') + ' (Ctrl+Z)',
          onclick: undo,
        });
        const redoBtn = CL.h('button.icon-btn.sm#btnRedo', {
          html: CL.icon('redo'),
          'aria-label': t('ui.redo'),
          title: t('ui.redo') + ' (Ctrl+Shift+Z)',
          onclick: redo,
        });

        // Two rows of steps in one place, the lipstick's and the box's: their bars blend, the words of the one go first (syncStepper)
        const stepPills = (list) => CL.h('nav.studio-stepper', { 'aria-label': t('ui.steps') },
          list.map((s, idx) => CL.h('button.studio-step-pill', {
            type: 'button',
            'data-step-idx': idx,
            html: `<span class="step-num">${s.num}</span><span class="step-name">${stepLabel(s)}</span>`,
            onclick: () => pressStep(idx),
          })));
        const tubePills = stepPills(STEPS);
        const boxPills = stepPills(BOX_STEPS);
        ['pointerenter', 'focus'].forEach((e) => boxPills.firstElementChild.addEventListener(e, () => { if (boxFirst() && stepId() !== 'box-size') boxPhotos.hurry(); }));
        const stepperBar = CL.h('div.studio-steppers', null, tubePills, boxPills);
        /** The pills show this step (as now when left out). */
        function syncStepper(box = boxSide, at = activeStepIdx) {
          [tubePills, boxPills].forEach((nav) => {
            const on = nav === (box ? boxPills : tubePills);
            if (nav.classList.contains('is-off') === on && root.isConnected) nav.childNodes.forEach((b) => CL.fade(b, on ? 0 : 1, on ? 1 : 0, on ? 220 : 90));
            nav.classList.toggle('is-off', !on);
            nav.inert = !on;
            if (!on) return;
            nav.querySelectorAll('[data-step-idx]').forEach((b, i) => {
              b.classList.toggle('is-active', i === at);
              b.classList.toggle('is-done', i < at);
              if (i === at) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
            });
          });
        }
        syncStepper();

        const viewToggle = CL.h('div.segmented.view-toggle', { role: 'group', 'aria-label': '2D / 3D' },
          CL.h('button#btnView2D.is-active', {
            type: 'button',
            'aria-pressed': 'true',
            html: '<span>2D</span>',
            onclick: () => switchView('2d'),
          }),
          CL.h('button#btnView3D', {
            type: 'button',
            'aria-pressed': 'false',
            html: '<span>3D</span>',
            onclick: () => switchView('3d'),
          })
        );

        /* ==========================================================
           3. Colours: tip, colour line, saved colours
           ========================================================== */
        /** The colour's name as shown above the swatches: "Pantone 7418 C" (other labels stay as they are). */
        const pantoneName = (fill) => { const s = CL.pantone.label(fill); return / C$/.test(s) ? `Pantone ${s}` : s; };
        // "no colour" (Transparent, or no lip colour): white with a red slash, like a 'no colour' swatch
        const NO_COLOUR = 'linear-gradient(135deg, transparent calc(50% - 1px), #e0352b calc(50% - 1px), #e0352b calc(50% + 1px), transparent calc(50% + 1px)), #fff';

        /* ---- Colour line: one fixed row above a panel's swatches (swatch, code, name, paste, copy, bookmark).
           At rest it shows the chosen colour; a swatch under the pointer or the keyboard shows its own
           there instead, so nothing floats over the swatches around it. The row keeps what it shows while
           the pointer is on it, to reach its buttons. where: what may be used here (CL.PantonePicker.usable)
           · pick(p): use a pasted one · prefix starts the text ("Lip · ") ---- */
        const colourLine = (rest, where, pick, prefix = '') => {
          let shown = rest;
          const sw = CL.h('i.cl-swatch', { 'aria-hidden': 'true' });
          const text = CL.h('span.font-current');
          const acts = CL.colourActs(() => shown, where, (p) => { if (!rest || rest.code !== p.code) pick(p); });
          const line = CL.h('div.fg-section-head.colour-line', { 'data-flip': 'head' }, sw, text, acts);
          line._show = (p) => {
            clearTimeout(line._t);
            shown = p || null;
            const none = !p || p.code === 'Clear';
            sw.style.background = none ? NO_COLOUR : p.screen;
            text.textContent = prefix + (!p ? t('ui.lipNone') : p.tipLabel || pantoneName(p));
            line.classList.toggle('is-peek', p !== rest);
            acts._sync();
          };
          line._back = () => { clearTimeout(line._t); line._t = setTimeout(() => line._show(rest), 140); };
          line._rest = (p) => { rest = p; line._show(p); }; // the chosen colour changed without a redraw
          line.addEventListener('pointerenter', () => clearTimeout(line._t));
          line.addEventListener('pointerleave', line._back);
          line._show(rest);
          return line;
        };
        const lineOf = (btn) => { const sec = btn.closest('.fg-section'); return sec && sec.querySelector('.colour-line'); }; // none: the panel was drawn again meanwhile
        /** The colour under the pointer or the keyboard shows in the line over it. */
        const shownInLine = (btn, p) => {
          btn.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') lineOf(btn)._show(p); });
          btn.addEventListener('focus', () => { if (btn.matches(':focus-visible')) lineOf(btn)._show(p); });
          ['pointerleave', 'blur'].forEach((ev) => btn.addEventListener(ev, () => { const line = lineOf(btn); if (line) line._back(); }));
          return btn;
        };

        /* ---- One colour to pick: a tile of the board, or a kept one. `none` is the entry for no colour. ---- */
        const tone = (p, current, pick) => {
          const on = !!(current && current.code === p.code), none = p.code === 'Clear', name = p.tipLabel || CL.pantone.label(p);
          return shownInLine(CL.h('button.tone' + (none ? '.is-none' : '') + (on ? '.is-active' : ''), {
            type: 'button', 'data-code': p.code, 'aria-label': p.name && !p.special ? `${name} — ${CL.pantone.name(p)}` : name, 'aria-pressed': String(on),
            style: { '--c': p.screen },
            onclick: () => pick(p),
          }), p);
        };

        /* ---- Colour board: the colours laid out by family, light above and deep below (CL.pantone.BOARDS).
           One stop for the Tab key; the arrows go from tile to tile.
           pick(p): use it · none: the entry for no colour, where there is one ---- */
        const ACROSS = 9;
        const colourBoard = (kind, current, pick, none) => {
          const tones = CL.pantone.BOARDS[kind].map((code) => tone(code === 'Clear' ? none : CL.pantone.byCode.get(code), current, pick));
          const stop = (at) => tones.forEach((el) => { el.tabIndex = el === at ? 0 : -1; });
          const board = CL.h('div.board', { role: 'group', 'aria-label': t('landing.step2'), onkeydown: (e) => {
            const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -ACROSS, ArrowDown: ACROSS }[e.key], to = by && tones[tones.indexOf(e.target) + by];
            if (!by) return;
            e.preventDefault(); e.stopPropagation();
            if (to) { stop(to); to.focus(); }
          } }, tones);
          /** Marks the chosen colour without drawing the board again. */
          board._mark = (code) => {
            tones.forEach((el) => { const on = el.dataset.code === code; el.classList.toggle('is-active', on); el.setAttribute('aria-pressed', String(on)); });
            stop(tones.find((el) => el.dataset.code === code) || tones[0]);
          };
          stop(tones.find((el) => el.classList.contains('is-active')) || tones[0]);
          return board;
        };

        /* ---- Saved colours: the bookmark beside a colour's code keeps it (store.js: at most 8, a ninth
           pushes out the oldest). Each colour panel shows them in one row under its board, in the board's
           columns: the bookmark, then eight places, oldest first; with none kept, a line that says how.
           where: what may be used in this panel, any other shows as the closest that may · pick(p): use it ---- */
        const savedBox = (current, where, pick) => {
          const row = CL.h('div.saved-colours', { role: 'group', 'aria-label': t('ui.savedColours') });
          // called again whenever a colour is kept or let go (pantone-picker.js); `change` says which
          row._sync = (change) => {
            const list = [...new Set(CL.store.savedColours().map((code) => CL.PantonePicker.fit(CL.pantone.entry(code), where)))].filter(Boolean);
            row.replaceChildren(CL.h('i.saved-mark', { html: CL.icon('bookmark'), title: t('ui.savedColours'), 'aria-hidden': 'true' }),
              ...(list.length ? list.map((p) => {
                const el = tone(p, current, pick);
                if (change && change.saved && change.code === p.code) el.classList.add('is-new'); // fades into its place
                return el;
              }) : [CL.h('p', { text: t('ui.savedColoursHint') })]),
              ...Array.from({ length: list.length ? Math.max(0, CL.store.SAVED_MAX - list.length) : 0 }, () => CL.h('i.tone-empty', { 'aria-hidden': 'true' })));
          };
          row._sync();
          return row;
        };

        /* ---- Font list: a search field and every font, its name on the left and `sample` in it on the right.
           at: { query, scroll }, kept by the caller while its panel is drawn again · pick(font): use it.
           all: the whole lettering (`sample` is its start), for the letters a face lacks.
           place() once it is on the page: brings the current font into view the first time.
           The list is made once and kept in `at`: more than 60 rows made again at each press held it up. ---- */
        const fontsAt = { text: { query: '', scroll: null }, box: { query: '', scroll: null } }; // (text.section: its part of step 03's panel)
        /** Every lettering face's sheet, for the list: asked for when the list is first shown, or before that
         *  in a moment of rest (section 9). Not as the Studio opens: taking them into use held the page then. */
        const allFaces = (when) => CL.fonts.load(when).then(() => { allFaces.done = true; });
        const shownFonts = new Set(); // rows already drawn in their own font
        const fontPicker = (at, current, sample, pick, all = sample) => {
          if (at.kept) { at.kept.renew(current, sample, pick, all); return at.kept; }
          at.words = all;
          const fontList = CL.h('div.font-list', { role: 'group', 'aria-label': t('ui.fonts') },
            CL.fonts.GROUPS.map((g) => CL.h('section', null,
              g.fonts.map((font) => CL.h('button.font-row' + (current === font ? '.is-active' : ''), {
                type: 'button',
                'data-font': font,
                'aria-pressed': String(current === font),
                onclick: () => at.kept.pick(font),
              },
                CL.h('span.font-row-name', { text: font }),
                CL.h('span.font-row-sample', { text: sample, 'aria-hidden': 'true' })))
            )),
            CL.h('p.font-none', { text: t('ui.noFont') })
          );
          // A face without some of the letters shows them in another face, on the tube and in the files: its row is dimmed
          // (those letters on hover), and a line under the list names them for the face in use
          const shortNote = CL.h('p.font-short', { role: 'status', hidden: true });
          const markShort = (row) => {
            const miss = CL.fonts.lacks(row.dataset.font, at.words || sample), on = !!(miss && miss.length);
            row.classList.toggle('is-short', on);
            if (on) row.title = t('ui.fontLacksRow', { chars: miss.join(' ') }); else row.removeAttribute('title');
          };
          const tellShort = (words) => {
            if (words !== undefined && words !== at.words) {
              at.words = words;
              rows.forEach((row) => { if (shownFonts.has(row.dataset.font)) markShort(row); });
            }
            const miss = CL.fonts.lacks(current, at.words || sample) || [];
            shortNote.hidden = !miss.length;
            shortNote.textContent = miss.length ? t('ui.fontLacks', { font: current, chars: miss.join(' ') }) : '';
          };
          // Load a font file only when its row comes into view
          // … and its sample waits unseen for it: drawn in a stand-in face first, it would jump when its own arrives
          const showFont = (row) => {
            const font = row.dataset.font, el = row.querySelector('.font-row-sample'), face = `18px '${font}'`;
            const words = sample; // (typed on meanwhile: the row waits for the newer ones)
            shownFonts.add(font);
            row.classList.add('is-met');
            el.style.fontFamily = `'${font}', sans-serif`;
            // (a face whose sheet is not in yet counts as "nothing to load": asked only once every sheet is)
            markShort(row);
            if (!document.fonts || (allFaces.done && document.fonts.check(face, words))) { el.classList.remove('is-waiting'); return; }
            el.classList.add('is-waiting');
            Promise.race([allFaces().then(() => document.fonts.load(face, words)), new Promise((r) => setTimeout(r, 3000))]).catch(() => {}).then(() => {
              if (words === sample) el.classList.remove('is-waiting');
              markShort(row);
              if (font === current) tellShort();
            });
          };
          const rows = [...fontList.querySelectorAll('.font-row')];
          if ('IntersectionObserver' in window) {
            const io = new IntersectionObserver((entries) => {
              entries.forEach((e) => { if (e.isIntersecting) { showFont(e.target); io.unobserve(e.target); } });
            }, { root: fontList, rootMargin: '80px' });
            rows.forEach((row) => (shownFonts.has(row.dataset.font) ? showFont(row) : io.observe(row)));
          } else rows.forEach(showFont);

          const filterFonts = () => {
            const q = at.query.trim().toLowerCase();
            let any = false;
            fontList.querySelectorAll('section').forEach((sec) => {
              let hit = false;
              sec.querySelectorAll('.font-row').forEach((row) => {
                const on = row.dataset.font.toLowerCase().includes(q);
                row.hidden = !on;
                hit = hit || on;
              });
              sec.hidden = !hit;
              any = any || hit;
            });
            fontList.classList.toggle('is-empty', !any);
          };
          const fontSearch = CL.h('input.font-search', {
            type: 'search',
            value: at.query,
            placeholder: t('ui.searchFonts'),
            'aria-label': t('ui.searchFonts'),
            oninput: () => { at.query = fontSearch.value; fontList.scrollTop = 0; filterFonts(); },
          });
          filterFonts();
          fontList.addEventListener('scroll', () => { at.scroll = fontList.scrollTop; }, { passive: true });
          // Up / Down walk through the list instead of nudging the text on the tube
          fontList.addEventListener('keydown', (e) => {
            if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
            e.preventDefault();
            e.stopPropagation();
            const seen = rows.filter((r) => !r.hidden);
            const next = seen[seen.indexOf(document.activeElement) + (e.key === 'ArrowDown' ? 1 : -1)];
            if (next) next.focus();
          });
          const place = () => {
            if (at.scroll === null) { // first time: bring the current font into view
              const cur = fontList.querySelector('.is-active');
              at.scroll = cur ? Math.max(0, cur.offsetTop - 2 * cur.offsetHeight) : 0;
            }
            fontList.scrollTop = at.scroll;
          };
          const renew = (nowOn, words, picked, all) => {
            at.kept.pick = picked;
            if (nowOn !== current) {
              rows.forEach((row) => {
                const on = row.dataset.font === nowOn;
                if (on === row.classList.contains('is-active')) return;
                row.classList.toggle('is-active', on);
                row.setAttribute('aria-pressed', String(on));
              });
              current = nowOn;
            }
            if (words !== sample) {
              sample = words;
              rows.forEach((row) => { row.lastChild.textContent = words; if (shownFonts.has(row.dataset.font)) showFont(row); });
            }
            tellShort(all);
          };
          tellShort();
          at.kept = { search: fontSearch, list: fontList, note: shortNote, tell: tellShort, place, pick, renew };
          return at.kept;
        };

        /* ==========================================================
           4. Saving and leaving
           The dialog itself: js/studio/leave-dialog.js
           ========================================================== */
        /* ---- Unsaved changes: leaving the Studio asks whether to save first ---- */
        const snap = (d) => JSON.stringify(Object.assign({}, d, { updatedAt: 0, createdAt: 0 }));
        // the saved copy goes through the same clean-up as the draft, so only real edits count
        let savedSnap = null; // null: not in Saved yet, so leaving always asks
        if (design.id) {
          CL.store.getDesign(design.id).then((stored) => {
            if (!stored || savedSnap) return;
            savedSnap = snap(renew(stored));
          }).catch((e) => console.warn('[saved copy]', e));
        }
        const isDirty = () => snap(design) !== savedSnap;
        async function saveNow() {
          const res = await CL.store.saveDesign(design);
          if (res) {
            // keep the saved copy's identity, so saving again updates it instead of adding another
            // (the steps back too: saved again after an undo, it is the same design)
            [design, ...history].forEach((d) => { d.id = res.id; d.createdAt = res.createdAt; });
            persistDraft();
            savedSnap = snap(design);
            visitSnap = null; // from now on any change from the saved copy counts as an edit
          }
          return res;
        }
        // The way back leads to the page the Studio was opened from (the shape picker when unknown).
        const origin = (() => {
          const o = CL.studioOrigin || CL.store.tab('studioOrigin');
          const names = { home: 'nav.home', design: 'nav.design', gallery: 'nav.gallery', 'my-designs': 'nav.myDesigns' };
          const ok = o && names[o.nav] && /^#\/[a-z-]*$/.test(o.hash || '');
          return ok ? { hash: o.hash, label: t(names[o.nav]) } : { hash: '#/design', label: t('nav.design') };
        })();
        // Edited during this visit (or since the last save): a design opened and left untouched is 'unsaved' too, but
        // no way out need ask about it. Set once the page is built (below).
        let visitSnap = null;
        const editedHere = () => isDirty() && (visitSnap === null || snap(design) !== visitSnap);
        const confirmLeave = () => askLeave('leave', !boxFirst()).then(async (answer) => {
          if (answer === 'stay') return false;
          if (answer === 'save' || answer.share) {
            if (!(await saveNow())) { CL.toast(t('editor.quotaWarning'), 'info'); return false; }
            CL.toast(t('editor.saved'));
          }
          if (answer.share) sendToArchive(answer.share);
          return true;
        });
        /** Send a copy of the design as it is now to the Archive: pictured the Archive's way after this,
         *  out of sight (also once the Studio is closed); a note turns into the answer. */
        function sendToArchive(author) {
          if (!CL.renderForArchive) return;
          const sent = CL.clone(design);
          CL.store.saveAuthor(author);
          // rendered after the Studio closes, out of sight; the Archive gets it when it is done
          const note = CL.toast(t('ui.toArchiveSending'), 'sparkles', true);
          CL.renderForArchive(sent)
            .then((canvas) => CL.community.add({ name: sent.name, author, design: sent, canvas }))
            .then((entry) => note.update(t(!entry ? 'ui.toArchiveFail' : entry.pending ? 'ui.sentForReview' : 'ui.sentToArchive'), entry ? 'check' : 'close'))
            .catch((e) => { console.warn('Archive send failed:', e); note.update(t('ui.toArchiveOffline'), 'close'); });
        }
        // The router asks this on every way out of the Studio (browser Back, menu, links): true goes at once,
        // a promise answers after the dialog. The shape picker keeps the draft, so going there never asks.
        const leaveGuard = (toHash) => {
          if (!editedHere() || /^#\/design(\?|$)/.test(toHash || '')) return true;
          return confirmLeave();
        };
        CL.leaveGuard = leaveGuard;
        // a reload or closing the tab cannot show our dialog: let the browser ask instead, but only
        // after edits made here (an untouched Archive design is 'unsaved' too, and needs no warning)
        // (reloaded, or drawn again in another language, after edits: they are still not saved)
        if (!((ctx.rerender || !CL.studioOrigin) && CL.store.tab('edited'))) visitSnap = snap(design);
        const onUnload = (e) => { if (editedHere()) { e.preventDefault(); e.returnValue = ''; } };
        window.addEventListener('beforeunload', onUnload);
        // a phone closing or hiding the tab: whatever is on the stage is kept, also mid-edit
        const onHide = () => { persistDraft(); CL.store.saveTab('edited', editedHere() || null); };
        window.addEventListener('pagehide', onHide);
        async function leaveStudio(e) {
          if (e.ctrlKey || e.metaKey || e.shiftKey) return; // another tab
          e.preventDefault();
          // asked here rather than in the router, so Stay leaves no extra history entry behind (nothing to lose, or the
          // shape picker, which keeps the draft: no question)
          if (editedHere() && !/^#\/design(\?|$)/.test(origin.hash)) {
            if (!(await confirmLeave())) return;
            CL.leaveGuardPass = true;
          }
          if (!CL.goBack(origin.hash)) location.hash = origin.hash;
        }
        // The drawing comes from its Archive card and goes home to it (js/components/flight.js), while the lipstick stands there in 2D
        const stage = CL.flight.stage = {
          svg: () => (activeView === '2d' && !boxShown() && !noPanel() && !canvasContainer.matches('.is-turning, .is-passing, .is-flying, .is-away')
            ? canvasContainer.querySelector('#canvasSvgHolder .canvas-svg-root:not(.canvas-ghost)') : null),
          lift: (pose, ms) => {
            if (!stands() || noPanel()) return null;
            const lifted = preview3DInstance.lift(pose, ms);
            if (!lifted) return null;
            const L = CL.models.layout(design.model), S = CL.models.SCENE, { pic, turned, foot, top } = lifted, at = preview3DInstance.container.getBoundingClientRect();
            const k = (foot.y - top.y) / (L.baseShell.y + L.baseShell.h - L.capShell.y), rect = new DOMRect(at.left + foot.x - S.cx * k, at.top + foot.y - (L.baseShell.y + L.baseShell.h) * k, S.w * k, S.h * k);
            Object.assign(pic.style, { left: at.left - rect.left + 'px', top: at.top - rect.top + 'px', width: at.width + 'px', height: at.height + 'px' });
            return { pic, rect, turned };
          },
          design: () => design,
          look: () => snap(Object.assign({}, design, { id: undefined, focus: undefined })), // (saved, or its box looked at: not another design)
        };

        const saveBtn = CL.h('button.btn.btn-sm.btn-second', {
          html: CL.icon('save') + `<span>${t('editor.save')}</span>`,
          'aria-label': t('editor.save'),
          // the leave dialog's card: Save, and on its switch the Archive too (pictured for them)
          onclick: () => askLeave('save', !boxFirst(), { name: design.name || '', rename }).then(async (answer) => {
            if (answer === 'stay') return;
            if (!(await saveNow())) { CL.toast(t('editor.quotaWarning'), 'info'); return; }
            CL.toast(t('editor.saved'));
            if (answer.share) sendToArchive(answer.share);
          }),
        });

        const exportBtn = CL.h('button.btn.btn-sm.btn-second', {
          html: CL.icon('download') + `<span>${t('editor.export')}</span>`,
          'aria-label': t('editor.export'),
          onclick: () => openExport(),
        });

        const topbar = CL.h('header.editor-topbar', null,
          CL.h('div.editor-topbar-left', null,
            CL.h('a.studio-back-link', {
              href: origin.hash,
              onclick: leaveStudio,
              'aria-label': origin.label, // phones hide the word and keep only the arrow
              html: CL.icon('arrowLeft') + `<span>${origin.label}</span>`,
            }),
            CL.h('div.editor-title-wrap', null, titleInput),
            CL.h('span.topbar-sep'),
            undoBtn,
            redoBtn
          ),
          CL.h('div.editor-topbar-center', null, stepperBar),
          // light / dark here too: the site header with its theme button is not on screen in the Studio
          CL.h('div.editor-topbar-right', null, CL.themeButton('.icon-btn.sm'), saveBtn, exportBtn)
        );

        // --- 2. Split Workspace: Interactive Stage (Left) + Figma Inspector (Right) ---
        const workspace = CL.h('div.studio-workspace');

        // Floating Cap / Base switcher (Hidden on Step 1 Model; appears on Steps 2, 3, 4).
        // In the colour step a third chip, "Lip colour", colours what is inside the body.
        /* ==========================================================
           5. Stage frame: part chips, canvas, its corner buttons
           ========================================================== */
        const partQuickBar = CL.h('div.canvas-part-Quickbar#canvasPartQuickbar', { style: { display: 'none' } },
          ['base', 'cap', 'lip'].map((pId) =>
            CL.h('button.canvas-part-chip', {
              type: 'button',
              'data-part-chip': pId,
              onclick: () => {
                lipTarget = pId === 'lip';
                activePart = lipTarget ? 'base' : pId; // the lip colour sits in the body
                selectedLayerId = null;
                deselected = false;
                syncPartChips();
                render2DCanvas();
                renderStepPanel();
              },
            },
              CL.h('span.part-tab-dot', { 'data-part-dot': pId }),
              CL.h('span', { text: t(pId === 'base' ? 'ui.body' : pId === 'cap' ? 'ui.cap' : 'ui.lip') })
            )
          )
        );

        // while the box is on show, in the chips' place: back to the lipstick it is made for
        const sideBar = CL.h('div.canvas-part-Quickbar.is-side', { role: 'group', 'aria-label': t('box.step'), style: { display: 'none' } },
          CL.h('button.canvas-part-chip', { type: 'button', 'aria-pressed': 'false', text: t('gallery.shotTube'), onclick: () => pressStep(tubeStep, false) }),
          CL.h('button.canvas-part-chip.is-active', { type: 'button', 'aria-pressed': 'true', text: t('gallery.shotBox') }));

        const canvasViewport = CL.h('div.canvas-viewport#canvasViewport', null,
          CL.h('div#canvasSvgHolder')
        );

        // The view pill, under the 2D / 3D switch: put the view back, and Render. One pill for both
        // views: in 3D it turns the tube back and renders from the angle on show; in 2D it goes back
        // to 100% in the middle and renders from the usual product angle.
        const viewHud = CL.h('div.canvas-hud#canvasHud', null,
          CL.h('button.hud-reset', {
            type: 'button',
            'aria-label': t('ui.resetView'), // its name pops up under it (CSS), so no browser tooltip too
            html: CL.icon('rotate') + `<span>${t('ui.reset')}</span>`,
            onclick: () => {
              if (boxShown() || activeView !== '3d') resetView(); else if (preview3DInstance) preview3DInstance.resetView();
              touched(false);
            },
          }),
          CL.h('button.hud-reset.hud-render', {
            type: 'button',
            title: t('ui.renderHint'),
            html: CL.icon('image') + `<span>${CL.esc(t('ui.render'))}</span>`,
            onclick: () => (boxShown() ? CL.openRender(design, null, boxFirst() ? 'box' : 'set') : CL.openRender(design, activeView === '3d' && preview3DInstance ? preview3DInstance.camera : null)),
          }));
        // The stage's top row: the part chips in the middle, the 2D / 3D switch in the end corner and
        // the view pill right under it. In this order, so Tab follows the eye.
        const canvasTop = CL.h('div.canvas-top#canvasTop', null, partQuickBar, sideBar, viewToggle, viewHud);

        // The "?" in the stage's other bottom corner (the zoom bar's twin, on show in 2D and 3D):
        // shows the tour again. One round button; inside it the same small round button as the bar's.
        const helpBtn = CL.h('button.canvas-help#canvasHelp', {
          type: 'button',
          title: t('ui.tourReplay'),
          'aria-label': t('ui.tourReplay'),
          onclick: () => startTour(),
          onanimationend: (e) => { if (e.animationName === 'helpPing') helpBtn.classList.remove('is-ping'); },
        }, CL.h('span.icon-btn.sm', { html: CL.icon('help') }));

        // focusable, so the keyboard can move and delete the selected layer from here (onKeyDown)
        const canvasContainer = CL.h('div.editor-canvas-container', { tabindex: '0', role: 'region', 'aria-label': t('ui.stageLabel') },
          canvasTop,
          CL.h('div.studio-wall#studioWall'),
          canvasViewport,
          CL.h('div.preview-3d-host.is-flat#preview3dHost', { style: { display: 'none' } }),
          CL.h('div.canvas-floating-controls#canvasFloatingControls', {
            title: t('ui.zoomHint'),
          },
            CL.h('button.icon-btn.sm', {
              title: t('ui.zoomOut'),
              html: CL.icon('zoomOut'),
              onclick: () => zoomBy(1 / 1.2),
            }),
            CL.h('span.zoom-level-text#zoomLevelText', { text: '100%' }),
            CL.h('button.icon-btn.sm', {
              title: t('ui.zoomIn'),
              html: CL.icon('zoomIn'),
              onclick: () => zoomBy(1.2),
            })
          ),
          helpBtn
        );

        const stepHeader = CL.h('div.studio-step-header');
        const stepBody = CL.h('div.studio-step-body#studioStepBody');
        // a finger or button held down on the panel (the text field waits for it: onchange there)
        let pressedInPanel = false;
        stepBody.addEventListener('pointerdown', () => { pressedInPanel = true; }, true);
        const stepFooter = CL.h('div.studio-step-footer');

        const studioPanel = CL.h('aside.studio-panel', null,
          stepHeader,
          stepBody,
          stepFooter
        );

        workspace.append(canvasContainer, studioPanel);
        root.append(topbar, workspace);
        container.appendChild(root);

        /* ==========================================================
           6. Stage: zoom and pan
           Wheel and pinch zoom toward the pointer (35%–350%), drag or Space to pan, eased glides.
           ========================================================== */
        // Every zoom (wheel, pinch, buttons, keys, reset) glides to where it is heading on animation
        // frames, easing out. Before, a mouse wheel's notch (a 21% step) jumped at once, and the
        // buttons' CSS transition started over on each click. zoomLevel / panX / panY are what is on
        // screen, zoomGoal where they are heading.
        let zoomGoal = null, zoomRaf = 0, zoomTs = 0;
        // per second (CL.spring): the wheel and a pinch, close behind the hand; a press on + or -, a key, the reset
        const ZOOM_PACE = 32, STEP_PACE = 20;
        let zoomSpeed = 0, panSpeed = 0; // of the glide under way: in ratios and in px, a second
        // dragging the canvas follows the pointer exactly; a flick carries on and slows down
        // (THROW_MS of the release speed, eased at THROW_EASE, which starts at about that speed)
        const THROW_EASE = 0.1, THROW_MS = 140;
        /** Where the canvas is (#canvasViewport, a layer of its own for good: dragging it only moves
         *  that layer, nothing is drawn again) apart from its zoom: the picture's own size
         *  (#canvasSvgHolder's --z, see editor.css). At each step of a zoom the picture is laid out
         *  and drawn again at its real size, so it is sharp all the way and when it stops. A scale
         *  on the drawn picture instead (transform) left it blurry while zoomed in: under the
         *  layer's will-change the browser keeps the first drawing and stretches it. */
        let shownZoom = null;
        function applyCanvasTransform() { placeDrawing(); syncMoved(); if (followDrawing) followDrawing(); }
        /* .is-moved: the view on show is not where it starts. On a phone "back to the start" and "zoom out" are there only
           then (editor.css). The drawing tells by its place; the 3D view and the box once a hand has turned or zoomed them. */
        const turnedBy = { '3d': false, box: false };
        function syncMoved() {
          const moved = boxShown() ? turnedBy.box : activeView === '3d' ? turnedBy['3d'] : Math.abs(zoomLevel - 1) > 0.005 || Math.hypot(panX, panY) > 1;
          if (canvasContainer.classList.contains('is-moved') !== moved) canvasContainer.classList.toggle('is-moved', moved);
        }
        function touched(yes) {
          if (boxShown()) turnedBy.box = yes; else if (activeView === '3d') turnedBy['3d'] = yes;
          syncMoved();
        }
        const offStage = '.canvas-top, .canvas-floating-controls, .canvas-help';
        let handAt = null;
        canvasContainer.addEventListener('pointerdown', (e) => { handAt = e.target.closest(offStage) ? null : { x: e.clientX, y: e.clientY }; }, true);
        canvasContainer.addEventListener('pointermove', (e) => { if (handAt && e.buttons && Math.hypot(e.clientX - handAt.x, e.clientY - handAt.y) > 6) { handAt = null; touched(true); } }, true);
        canvasContainer.addEventListener('wheel', () => touched(true), { capture: true, passive: true });
        canvasContainer.addEventListener('dblclick', (e) => { if (boxShown() && !e.target.closest(offStage)) touched(false); }, true); // (box-stage.js puts it back)
        function placeDrawing() {
          const vp = document.getElementById('canvasViewport');
          const txt = document.getElementById('zoomLevelText');
          const label = Math.round(zoomLevel * 100) + '%';
          // not on every frame of a drag; the text itself is changed, not swapped for a new one
          // (a new text node on every frame of a zoom made frames wait: measured 21-33 ms)
          if (txt && txt.textContent !== label) {
            if (txt.firstChild && txt.firstChild.nodeType === 3 && !txt.firstChild.nextSibling) txt.firstChild.data = label;
            else txt.textContent = label;
          }
          if (!vp) return;
          // at rest and under the pointer the layer sits on whole pixels (moved by a fraction, the
          // browser smooths the whole picture over); a glide keeps fractions, so its last steps are even
          const px = (v) => (zoomGoal ? CL.round(v, 2) : Math.round(v));
          vp.style.transform = `translate(${px(panX)}px, ${px(panY)}px)`;
          drawingMoved = true;
          const z = CL.round(zoomLevel, 4);
          const holder = document.getElementById('canvasSvgHolder');
          // A zoom never waits for a drawing (one at 350% takes 16-33 ms: a stutter each time).
          // Zooming in, the picture is drawn once, at the largest size it can reach (the most zoom,
          // within what the graphics memory takes), and only scaled down on a layer of its own on
          // every frame after: shrunk it stays sharp. Zooming out it is only scaled down. Its
          // drawing at its real size waits until the zoom has been still for a moment.
          if (!holder) return;
          const zooming = zoomGoal && Math.abs(zoomGoal.z - zoomLevel) > 1e-4;
          if (zooming && shownZoom != null) {
            clearTimeout(bakeTimer); bakeTimer = 0;
            if (zoomGoal.z > shownZoom * 1.001) {
              shownZoom = CL.round(Math.max(zoomGoal.z, bigZoom()), 4);
              holder.style.setProperty('--z', shownZoom);
            }
            holder.classList.add('is-zooming');
          }
          if (holder.classList.contains('is-zooming')) {
            const r = z / shownZoom;
            holder.style.transform = r === 1 ? '' : `scale(${CL.round(r, 4)})`;
            if (!zoomGoal && !bakeTimer) bakeTimer = setTimeout(bake, 260);
            return;
          }
          if (z === shownZoom) return; // only moved: the picture is not touched
          shownZoom = z;
          holder.style.setProperty('--z', z);
        }
        // the largest zoom the picture is drawn at while zooming: 350%, less on screens with many
        // pixels to a point (a phone at 3x would need 29 million pixels; 16 million at most)
        const bigZoom = () => {
          const holder = document.getElementById('canvasSvgHolder');
          const dpr = window.devicePixelRatio || 1, area = holder ? holder.offsetWidth * holder.offsetHeight : 264000;
          return CL.clamp(Math.sqrt(16e6 / (area * dpr * dpr)), 1, 3.5);
        };
        // the zoom is still: the picture is drawn at its real size, sharp, off its own layer
        let bakeTimer = 0;
        function bake() {
          bakeTimer = 0;
          if (zoomGoal) return;
          if (canvasContainer.classList.contains('is-panning')) { bakeTimer = setTimeout(bake, 260); return; } // not under a drag
          const holder = document.getElementById('canvasSvgHolder');
          if (!holder) return;
          holder.classList.remove('is-zooming');
          holder.style.transform = '';
          shownZoom = CL.round(zoomLevel, 4);
          holder.style.setProperty('--z', shownZoom);
        }

        function zoomFrame(ts) {
          const g = zoomGoal;
          const dt = zoomTs ? CL.clamp((ts - zoomTs) / 1000, 0, 0.034) : 1 / 60; // a late frame slows it, it never jumps
          zoomTs = ts;
          const z0 = zoomLevel;
          let s; // the share of the way left it goes now
          if (g.thrown) s = 1 - Math.pow(1 - THROW_EASE, dt * 60);
          else if (Math.abs(g.z - z0) > 1e-6) {
            // the zoom eases by ratios (as the eye reads a zoom); the pan keeps step with it, so the
            // point under the pointer stays where it is
            const [to, v] = CL.spring(Math.log(z0), zoomSpeed, Math.log(g.z), g.pace, dt);
            zoomLevel = Math.exp(to); zoomSpeed = v;
            s = CL.clamp((zoomLevel - z0) / (g.z - z0), -1, 2);
          } else {
            const way = Math.hypot(g.x - panX, g.y - panY), [left, v] = CL.spring(way, panSpeed, 0, g.pace, dt);
            zoomSpeed = 0; panSpeed = v;
            s = way ? 1 - left / way : 1;
          }
          if (g.thrown) zoomLevel = Math.exp(Math.log(z0) + Math.log(g.z / z0) * s);
          panX += (g.x - panX) * s;
          panY += (g.y - panY) * s;
          if (Math.abs(Math.log(g.z / zoomLevel)) < 0.002 && Math.abs(zoomSpeed) < 0.2 && Math.abs(g.x - panX) < 0.5 && Math.abs(g.y - panY) < 0.5) {
            zoomLevel = g.z; panX = g.x; panY = g.y;
            zoomGoal = null; zoomRaf = zoomSpeed = panSpeed = 0;
          } else zoomRaf = requestAnimationFrame(zoomFrame);
          applyCanvasTransform();
        }

        /** pace: how it goes there (above); thrown: at the speed the hand let go with. */
        function glideTo(z, x, y, { pace = STEP_PACE, thrown = false } = {}) {
          if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
            stopZoomGlide();
            zoomLevel = z; panX = x; panY = y;
            applyCanvasTransform();
            return;
          }
          zoomGoal = { z, x, y, pace, thrown };
          if (!zoomRaf) { zoomTs = zoomSpeed = panSpeed = 0; zoomRaf = requestAnimationFrame(zoomFrame); }
        }

        /** Stops a glide where it is (dragging the canvas takes over). */
        function stopZoomGlide() {
          if (zoomRaf) cancelAnimationFrame(zoomRaf);
          zoomRaf = zoomSpeed = panSpeed = 0; zoomGoal = null;
        }

        function setZoom(nextVal, opts = {}) {
          // from where the zoom is heading, so quick wheel notches and clicks add up
          const from = zoomGoal || { z: zoomLevel, x: panX, y: panY };
          const z = CL.clamp(nextVal, 0.35, 3.5);
          let x = from.x, y = from.y;

          if (opts.clientX !== undefined && opts.clientY !== undefined) {
            // toward the pointer (Figma style): the point under it stays put
            const rect = canvasContainer.getBoundingClientRect();
            const mx = opts.clientX - (rect.left + rect.width / 2);
            const my = opts.clientY - (rect.top + rect.height / 2);
            const ratio = z / from.z;
            x = mx - (mx - x) * ratio;
            y = my - (my - y) * ratio;
          }

          // Gently pull pan back toward center when zooming out below 100%
          if (z <= 1.0 && !opts.keepPan) {
            const damp = Math.max(0, (z - 0.5) / 0.5);
            x *= damp;
            y *= damp;
          } else {
            const maxPan = 440 * z;
            x = CL.clamp(x, -maxPan, maxPan);
            y = CL.clamp(y, -maxPan, maxPan);
          }

          glideTo(z, x, y, opts);
        }

        /** Zooms by a factor from where the zoom is heading. */
        function zoomBy(factor, opts) {
          if (boxShown()) { boxStage.zoomBy(factor); touched(true); return; }
          setZoom((zoomGoal ? zoomGoal.z : zoomLevel) * factor, opts);
        }

        function resetView() {
          if (boxShown()) { boxStage.reset(); return; }
          glideTo(1, 0, 0);
        }

        // Two fingers: nearer and further off, and the drawing goes along with them (the box has its own: box-stage.js). What the
        // first finger had begun, a pan, a word on its way or a turn, is given up; one left behind does nothing until it is lifted.
        const fingers = new Map();
        let pinch = null;
        const fingersAt = () => {
          const [a, b] = [...fingers.values()], r = canvasContainer.getBoundingClientRect();
          return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2 - r.left - r.width / 2, y: (a.y + b.y) / 2 - r.top - r.height / 2 };
        };
        canvasContainer.addEventListener('pointerdown', (e) => {
          if (e.pointerType !== 'touch' || !e.isTrusted || boxShown() || e.target.closest(offStage + ', .shape-step')) return;
          if (e.isPrimary) { fingers.clear(); pinch = null; } // the first one down: whatever is left of an older touch is over
          if (fingers.size > 1 || pinch) { e.stopPropagation(); return; }
          fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, el: e.target });
          if (fingers.size < 2) return;
          e.stopPropagation();
          e.preventDefault();
          const [id, first] = [...fingers][0];
          const over = new PointerEvent('pointercancel', { pointerId: id, pointerType: 'touch', bubbles: true });
          over.forPinch = true;
          (first.el.isConnected ? first.el : window).dispatchEvent(over);
          stopZoomGlide();
          pinch = Object.assign(fingersAt(), { z: zoomLevel, px: panX, py: panY });
        }, true);
        const onFinger = (e) => {
          const f = fingers.get(e.pointerId);
          if (!root.isConnected) { ['pointermove', 'pointerup', 'pointercancel'].forEach((n) => window.removeEventListener(n, onFinger, true)); return; }
          if (!f || e.forPinch) return;
          if (pinch) e.stopPropagation();
          if (e.type !== 'pointermove') {
            fingers.delete(e.pointerId);
            if (!fingers.size) pinch = null; else if (pinch) pinch.over = true;
            return;
          }
          f.x = e.clientX; f.y = e.clientY;
          if (!pinch || pinch.over) return;
          const at = fingersAt();
          if (activeView === '3d') {
            if (preview3DInstance) preview3DInstance.zoomBy(at.d / pinch.d);
            pinch.d = at.d;
            touched(true);
            return;
          }
          const z = CL.clamp(pinch.z * at.d / pinch.d, 0.35, 3.5), k = z / pinch.z, far = 440 * Math.max(1, z);
          glideTo(z, CL.clamp(at.x - (pinch.x - pinch.px) * k, -far, far), CL.clamp(at.y - (pinch.y - pinch.py) * k, -far, far), { pace: ZOOM_PACE });
        };
        ['pointermove', 'pointerup', 'pointercancel'].forEach((n) => window.addEventListener(n, onFinger, true));

        // Mouse Wheel & Trackpad Pinch Zoom on 2D Canvas
        canvasContainer.addEventListener('wheel', (e) => {
          if (activeView !== '2d') return;
          e.preventDefault();
          const sensitivity = e.ctrlKey ? 0.012 : 0.0024;
          const clampedDelta = CL.clamp(e.deltaY, -140, 140);
          zoomBy(Math.exp(-clampedDelta * sensitivity), { clientX: e.clientX, clientY: e.clientY, pace: ZOOM_PACE });
        }, { passive: false });

        // Drag Background / Middle Click / Space+Drag to Pan Canvas
        canvasContainer.addEventListener('pointerdown', (e) => {
          if (activeView !== '2d') return;
          const isMiddle = e.button === 1;
          const onHud = e.target.closest('.canvas-top, .canvas-floating-controls, .canvas-help');
          const onInteractive = e.target.closest('[data-layer], .cl-transform-gizmo, [data-part]');
          if (onHud) return;
          if (!isMiddle && !isSpaceDown && onInteractive) return;

          e.preventDefault();
          stopZoomGlide();
          const startX = e.clientX;
          const startY = e.clientY;
          const origPanX = panX;
          const origPanY = panY;
          let toX = panX, toY = panY;
          // the pointer's last moves, for the speed it is let go at
          const track = [{ t: e.timeStamp, x: startX, y: startY }];
          canvasContainer.classList.add('is-panning');

          const onPanMove = (ev) => {
            const maxPan = 440 * Math.max(1, zoomLevel);
            toX = CL.clamp(origPanX + (ev.clientX - startX), -maxPan, maxPan);
            toY = CL.clamp(origPanY + (ev.clientY - startY), -maxPan, maxPan);
            track.push({ t: ev.timeStamp, x: ev.clientX, y: ev.clientY });
            if (track.length > 12) track.shift();
            // the picture stays under the pointer (a zoom still gliding takes the new place along)
            if (zoomGoal) { zoomGoal.x = toX; zoomGoal.y = toY; return; }
            panX = toX; panY = toY;
            applyCanvasTransform();
          };

          const onPanUp = (ev) => {
            canvasContainer.classList.remove('is-panning');
            // a flick carries on: the speed over the last 0.1 s, if the pointer was still moving
            const last = track[track.length - 1];
            const ref = track.find((p) => last.t - p.t <= 100) || last;
            const span = last.t - ref.t;
            const vx = span > 0 ? (last.x - ref.x) / span : 0, vy = span > 0 ? (last.y - ref.y) / span : 0;
            if (ev.type === 'pointerup' && ev.timeStamp - last.t < 80 && Math.hypot(vx, vy) > 0.05 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
              const maxPan = 440 * Math.max(1, zoomLevel);
              const fling = (v) => CL.clamp(v * THROW_MS, -360, 360);
              glideTo(zoomGoal ? zoomGoal.z : zoomLevel, CL.clamp(toX + fling(vx), -maxPan, maxPan), CL.clamp(toY + fling(vy), -maxPan, maxPan), { thrown: true });
            }
          };

          CL.follow(e, onPanMove, onPanUp);
        });

        // A plain click beside the text / logo hides its blue frame (dragging to pan does not)
        let emptyDown = null;
        canvasContainer.addEventListener('pointerdown', (e) => {
          const busy = e.button !== 0 || isSpaceDown || e.target.closest('.canvas-top, .canvas-floating-controls, .canvas-help, [data-layer], .cl-transform-gizmo');
          emptyDown = busy ? null : { x: e.clientX, y: e.clientY };
        }, true);
        canvasContainer.addEventListener('click', (e) => {
          if (activeView !== '2d' || !emptyDown || Math.hypot(e.clientX - emptyDown.x, e.clientY - emptyDown.y) > 5) return;
          if (deselected) return;
          deselected = true;
          render2DCanvas();
        });
        const reselect = () => {
          if (!deselected) return;
          deselected = false;
          render2DCanvas();
        };

        // Double-click empty canvas stage resets zoom to 100%
        canvasContainer.addEventListener('dblclick', (e) => {
          if (activeView !== '2d') return;
          if (e.target.closest('.canvas-top, .canvas-floating-controls, .canvas-help, [data-layer], .cl-transform-gizmo')) return;
          resetView();
        });

        /* ==========================================================
           7. Part chips and the top row
           ========================================================== */
        function getPartHex(pId) {
          const pData = design.parts[pId];
          if (!pData || !pData.fill) return '#b85c66';
          return pData.fill.type === 'linear' ? (pData.fill.stops[0]?.c || '#b85c66') : (pData.fill.color || '#b85c66');
        }

        function syncPartChips() {
          partQuickBar.style.display = onBox() ? 'none' : 'flex'; // Body / Cap switch in both the 2D and the 3D view
          sideBar.style.display = boxShown() ? '' : 'none';
          if (stepId() === 'shape') { lipTarget = false; return; } // the row of photos comes up over the bar as it is
          // the lip colour is chosen in the colour step only: text and logos go on the body or the cap
          const inColours = stepId() === 'colors';
          if (!inColours) lipTarget = false;
          partQuickBar.querySelectorAll('.canvas-part-chip').forEach((btn) => {
            const pId = btn.dataset.partChip;
            const dot = btn.querySelector('.part-tab-dot');
            if (pId === 'lip') {
              btn.style.display = inColours ? '' : 'none';
              btn.classList.toggle('is-active', lipTarget);
              btn.setAttribute('aria-pressed', String(lipTarget));
              const lip = design.parts.base && design.parts.base.product;
              if (dot) dot.style.background = lip && lip.color ? lip.color : NO_COLOUR;
              return;
            }
            btn.classList.toggle('is-active', pId === activePart && !lipTarget);
            btn.setAttribute('aria-pressed', String(pId === activePart && !lipTarget));
            if (dot) dot.style.background = getPartHex(pId);
          });
          const row = [partQuickBar.style.display, sideBar.style.display, inColours].join();
          if (row !== topRow) { topRow = row; fitTopRow(); }
          cancelAnimationFrame(chipSeen);
          chipSeen = requestAnimationFrame(seeChip); // as the frame is laid out: not once more within the press
        }
        let topRow = '', chipSeen = 0;
        /** A narrow stage makes the bar scroll: the chosen chip is brought into view, and a fade shows the cut edge. */
        function seeChip() {
          const bar = partQuickBar;
          if (!bar.dataset.edges) {
            bar.dataset.edges = '1';
            bar.addEventListener('scroll', () => chipEdges(), { passive: true });
          }
          const act = bar.querySelector('.canvas-part-chip.is-active');
          if (act && bar.scrollWidth > bar.clientWidth + 1) {
            const br = bar.getBoundingClientRect(), ar = act.getBoundingClientRect();
            if (ar.left < br.left + 4) bar.scrollLeft -= br.left - ar.left + 12;
            else if (ar.right > br.right - 4) bar.scrollLeft += ar.right - br.right + 12;
          }
          chipEdges();
        }
        function chipEdges() {
          const bar = partQuickBar;
          const max = bar.scrollWidth - bar.clientWidth;
          const x = Math.abs(bar.scrollLeft);
          bar.classList.toggle('is-clip-end', max > 1 && x < max - 1);
          bar.classList.toggle('is-clip-start', max > 1 && x > 1);
        }
        /** The top row never overlaps (editor.css .canvas-top): the chips, the switch (the view pill
            hangs under the switch). Too narrow for the chips in the exact middle: they start at the
            start edge (is-even). Worked out from the bars' full widths, which the class doesn't
            change, so the row can't flip back and forth. */
        function fitTopRow() {
          const W = canvasTop.clientWidth;
          if (!W) return; // not on the page yet: the observer below calls again
          // the 2D / 3D switch and the view pill under it are one width, the wider one's, so their edges
          // line up (editor.css: the switch's halves and Render take up the difference)
          viewToggle.style.minWidth = viewHud.style.minWidth = '';
          const pair = Math.max(viewToggle.offsetWidth, viewHud.offsetWidth);
          viewToggle.style.minWidth = viewHud.style.minWidth = pair + 'px';
          const gap = parseFloat(getComputedStyle(canvasTop).columnGap) || 0;
          // the chips' full width, also while they are cut and scrolling (0 while hidden)
          const bar = boxShown() ? sideBar : partQuickBar;
          const chips = bar.offsetWidth ? bar.scrollWidth + bar.offsetWidth - bar.clientWidth : 0;
          const sw = viewToggle.offsetWidth;
          canvasTop.classList.toggle('is-even', chips + 2 * (gap + sw) > W - 2); // 2px: the widths are rounded
        }
        // only the row is watched: its size never depends on the two classes
        const topFit = new ResizeObserver(() => { fitTopRow(); chipEdges(); });
        topFit.observe(canvasTop);
        // the chips' labels change width when the web font arrives
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (canvasTop.isConnected) { fitTopRow(); chipEdges(); } });

        /* ==========================================================
           8. Steps and the first-visit tour (js/studio/tour.js)
           ========================================================== */
        const afterFrame = (fn) => requestAnimationFrame(() => setTimeout(fn)); // once the frame to come is on the screen
        /** Once the hand that has just pressed lets go, or keeps still. */
        const handRests = (fn) => {
          let t = 0;
          const over = ['pointerup', 'pointercancel'];
          const go = () => {
            clearTimeout(t);
            window.removeEventListener('pointermove', wait, true);
            over.forEach((e) => window.removeEventListener(e, go, true));
            setTimeout(fn);
          };
          const wait = () => { clearTimeout(t); t = setTimeout(go, 160); };
          window.addEventListener('pointermove', wait, true);
          over.forEach((e) => window.addEventListener(e, go, true));
          wait();
        };
        let pressed = 0, redrawn = 0;
        /** The panel, later than what stands on the stage: a frame, or when `when` says. Once for several asked for, not at all if it was drawn meanwhile. */
        function panelSoon(when = afterFrame, wanted = () => true) {
          const run = ++redrawn;
          when(() => { if (run === redrawn && root.isConnected && wanted()) renderStepPanel(); });
        }
        /** A step pressed: its pill sets off at once, then what stands on the stage changes, then the panel, each in a frame of its
         *  own. All in one, a phone stood still for a quarter of a second before anything answered. */
        function pressStep(idx, box = boxSide) {
          const run = ++pressed;
          syncStepper(...sideOf(box, idx));
          afterFrame(() => { if (run === pressed && root.isConnected) goToStep(idx, box, true); });
        }
        /** box: to a step of the box's own, or of the lipstick's (as now when left out). soft: its panel comes a frame later (or when that function says). */
        function goToStep(idx, box = boxSide, soft = false) {
          const run = ++pressed;
          const lipstick = !boxShown(); // it stands on the stage now
          if (!boxSide && activeStepIdx < BOX_AT) tubeStep = activeStepIdx;
          shapes.land(); // step 01 left while the row still glides: the shape it is going to
          sizes.land();
          boxSide = box;
          activeStepIdx = CL.clamp(idx, 0, steps().length - 1);
          matchSide();
          deselected = false;
          // the frame goes with the step: a word is not framed while the panel is about the logo
          const framed = design.layers.find((l) => l.id === selectedLayerId);
          if (framed && onLayers() && (framed.type === 'text') !== (stepId() === 'text')) selectedLayerId = null;
          if (!noPanel()) underRow(); // before the panel is made: all of it would be styled twice
          syncStepper();
          syncBoxStage();
          syncPartChips();
          render2DCanvas();
          // under a row of photos nobody sees the panel: it is drawn before the lipstick sets off from there (drawn after, it
          // stopped a phone on the way)
          const later = soft && !noPanel() && shownStep !== 'shape';
          if (!later) renderStepPanel();
          syncShapes(lipstick);
          if (later) panelSoon(soft === true ? afterFrame : soft, () => run === pressed);
          syncSizes(!lipstick);
          photosAhead(); // the other side may be on show now
        }

        /* ---- First visit: a short tour of the Studio (js/studio/tour.js) ---- */
        let endTour = null; // closes the tour while it is on show (the Studio is left or drawn again)
        const startTour = () => CL.studio.tour({
          root, helpBtn,
          steps: [
            boxSide ? { els: [boxPills], title: 'box.tourTitle', body: 'box.tourBody' } : { els: [tubePills], title: 'ui.tourStepsTitle', body: 'ui.tourStepsBody' },
            { els: [partQuickBar], title: 'ui.tourPartsTitle', body: 'ui.tourPartsBody' },
            { els: [studioPanel], title: 'ui.tourPanelTitle', body: 'ui.tourPanelBody', pad: -8 },
            { els: [viewToggle], title: 'ui.tip3dTitle', body: 'ui.tip3dBody' },
            { els: [viewHud], title: 'ui.tourRenderTitle', body: 'ui.tourRenderBody' },
            { els: [saveBtn, exportBtn], title: 'ui.tourSaveTitle', body: 'ui.tourSaveBody' },
          ],
          onOpen: (close) => { endTour = close; },
        });
        // It comes once the 3D view is made ahead (below: that holds the page for moments), or a little later at most
        if ((ctx.query && ctx.query.tour) || !CL.store.settings.seenTour) {
          const later = (ms) => new Promise((r) => setTimeout(r, ms));
          later(1200).then(() => Promise.race([warmed3D, later(1200)])).then(() => { if (stepId() !== 'shape') startTour(); });
        }

        /* ==========================================================
           9. 3D view
           ========================================================== */
        /** The 3D view (made once; the Studio keeps it, hidden, while in 2D). */
        function make3D(host) {
          preview3DInstance = new CL.Preview3D(host, {
            env: 'later', // no view is shown before it has learnt its parts, and its light with them
            idleSpin: 6000, // it turns by itself on entering 3D, and again 6 s after the last touch
            interactive: true,
            // a tap on the lettering or the logo: to be changed, it is laid flat, in the frame, with its step beside it. A tap
            // elsewhere on the cap or the body picks that part, like its chip above the view
            onWord: (at) => !!CL.studio.fit.under(design, at),
            onPick: (pId, at) => {
              const word = at && CL.studio.fit.under(design, at);
              if (word) {
                deselected = lipTarget = false;
                selectedLayerId = word.id;
                activePart = word.part;
                switchView('2d');
                pressStep(STEPS.findIndex((x) => x.id === (word.type === 'text' ? 'text' : 'graphics')));
                return;
              }
              if (pId === activePart && !lipTarget) return;
              const chip = partQuickBar.querySelector(`[data-part-chip="${pId}"]`);
              if (chip && partQuickBar.style.display !== 'none') chip.click();
            },
          });
          preview3DInstance.stood = 0; // it comes out of the 2D drawing (switchView)
        }

        // The first switch to 3D stalled: at the tap three.js (600 kB) was fetched and run, the WebGL
        // view and its light made, the tube built and every shader compiled (about 0.3 s on a fast
        // desktop, a second or more on a slow laptop or phone, longer still with no shader cache).
        // The view is now made with the page itself, before that comes on show (raise3D), and the rest once
        // the Studio is on show, one piece per moment of rest (warm3D). Not on a data saver or a very slow link.
        const warmHost = document.getElementById('preview3dHost');
        const slow = CL.slowNet();
        const here3D = () => warmHost && warmHost.isConnected;
        // what moves by itself and comes to an end (a hover, a panel coming in); a sign that turns for ever is not waited for
        const moving = () => document.getAnimations().some((a) => a.playState === 'running' && a.effect && a.effect.getComputedTiming().endTime !== Infinity);
        let hurry3D = false; // a press waits for the view (syncShapes)
        const landing = CL.flight.landed(); // the lipstick is on its way in from its card: nothing heavy until it stands here
        /** Makes the 3D view and has it draw its first frame, unseen. The page waits for it (CL.ahead) within its limit;
         *  on a slower device the rest follows in short pieces, between two movements of the page for a second and
         *  a half, then in any case. It does not wait for the pointer to rest: on its way to the first press on
         *  Shape or 3D that never does, and the lipstick then went over as a flat drawing. */
        async function raise3D() {
          if (slow || !warmHost) return;
          let shownAt = Infinity;
          CL.shown.then(() => { shownAt = performance.now(); });
          const pause = async () => {
            do await new Promise((r) => setTimeout(r, 0)); while (here3D() && !hurry3D && performance.now() - shownAt < 1500 && performance.now() > shownAt && (stageBusy() || moving()));
          };
          // The twelve containers' 3D files, off the page: the lipstick's own first, then four at a time, the nearest
          // shapes first. The photos of step 01 need them all, and on a first visit each photo waited for its own
          // file (about a second apiece on a good line).
          CL.Preview3D.preload(design.model).then(async () => {
            const others = boxSide ? [] : shapes.order(design.model).slice(1);
            for (let i = 0; i < others.length && here3D(); i += 4) await Promise.all(others.slice(i, i + 4).map((id) => CL.Preview3D.preload(id)));
          });
          await CL.loadThree();
          await landing;
          // the photos of step 01 are taken off the page: at once, when the letters are there to measure
          if (!boxSide && CL.photoBooth.away) (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => { if (here3D()) syncPhotos(); });
          await pause();
          if (!here3D() || preview3DInstance || activeView === '3d') return; // the switch got there first, and makes it itself
          make3D(warmHost);
          const view = preview3DInstance, unseen = () => here3D() && view === preview3DInstance && activeView !== '3d' && view.ok && !view._disposed;
          view.paused = true;
          await pause();
          if (!unseen()) return;
          await show3D(false);
          // the first frame compiles the shaders: drawn now, while nobody looks, a kind of surface at a time
          if (unseen()) { view._aim(); await view.learn(pause, unseen); }
          if (unseen()) view.warm();
        }
        /** The 3D view is made and has drawn its first frame, or will not be made ahead. */
        const warmed3D = raise3D().catch((e) => console.warn('[3D ahead]', e)); // (the switch tries, and tells, again)
        if (!landing) CL.ahead(warmed3D);
        // A piece holds the page for up to a third of a second (the graphics card is taught its programs, and
        // every picture on the page waits for it meanwhile). So a piece waits until nothing has been touched for
        // a moment and nothing on the page moves by itself: only then does nobody see it.
        function warm3D() {
          const idle = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 4000 }) : setTimeout(r, 300)));
          const here = here3D;
          let touched = performance.now(), paint = null;
          const touch = () => { touched = performance.now(); };
          const hands = ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchstart'];
          hands.forEach((e) => window.addEventListener(e, touch, { capture: true, passive: true }));
          // (nor while the tour is on show: its ring would stand still, and its buttons answer late)
          const rest = async (ms = 300, hurry = () => false) => {
            const early = () => here() && !hurry() && (document.hidden || endTour || performance.now() - touched < ms || stageBusy() || shapes.still() === false || moving());
            do {
              do await new Promise((r) => setTimeout(r, 100)); while (early());
              await idle();
            } while (early()); // a press while it waited for the browser
          };
          (async () => {
            await rest();
            if (here()) await CL.studio.firstPaint.soon('color');
            await warmed3D;
            await rest();
            if (!here()) return;
            const faces = allFaces(() => rest(300, () => stepId() === 'text')).catch(() => {}); // the list of fonts will not wait for them
            if (slow) return;
            await Promise.race([faces, new Promise((r) => setTimeout(r, 4000))]);
            await rest();
            if (here() && !fontsAt.text.kept) await CL.studio.firstPaint.soon('', [faintFonts]);
            if (!window.THREE) return;
            await rest();
            if (!here()) return;
            // the row of step 01 first: its photos are on their way already (raise3D)
            if (!boxSide && activeView === '2d' && CL.photoBooth.away) { await syncPhotos(); await rest(); if (here()) await shapes.warm(); }
            // never in step 01, whose row is about to be turned again: there the rest goes on without it
            let painted = false;
            paint = CL.studio.firstPaint(async () => { do await rest(700); while (here() && shapes.still() !== null); }, here, [faint3D, faintNumber])
              .catch((e) => console.warn('[first paint]', e)).then(() => { painted = true; });
            while (!painted && here() && shapes.still() === null) await new Promise((r) => setTimeout(r, 100));
            if (!here()) return;
            if (activeView === '3d') {
              // 3D is asked for, and the switch may be making the view itself, at its own pace. What is made ahead
              // after the view (the photos of step 01 first) waits until that one stands
              const stood = () => { const v = preview3DInstance; return !!v && v.ok && !!v._tube && !v._building && !canvasContainer.classList.contains('is-turning'); };
              for (let i = 0; i < 40 && here() && !stood(); i++) await rest(500);
              if (!here() || !stood()) return;
            }
            await rest(500);
            if (!here()) return;
            // step 01: the photos of what the Studio opened on, ahead. The lipstick's come before the box's stage is
            // made: its row shows nothing but them
            if (!boxSide) { await syncPhotos(); await shapes.warm(); await rest(500); }
            if (here()) makeBoxStage();
            await rest();
            if (here() && design.box && !boxShown()) drawBox(false, { now: true }); // drawn before it is asked for: the first press only shows it
            await rest();
            if (!here()) return;
            if (boxSide && boxFirst()) { await syncBoxPhotos(); await sizes.warm(); }
            if (here() && CL.readyRender) await CL.readyRender(design, rest);
            // then the studio render's own shader (the long "first time" wait), with a tiny picture. It holds
            // the page up for moments of up to a third of a second, so it waits until nothing has been touched
            // for a while (never for the pointer coming to the Render button: the dialog then opened in jerks)
            while (here() && performance.now() - touched < 9000) await new Promise((r) => setTimeout(r, 200));
            await idle();
            // each of its pieces, too, waits for a moment without a touch (not for long: a Render may be waiting for it)
            if (here() && CL.warmRender) await CL.warmRender(async () => {
              const asked = performance.now(), used = () => performance.now() - touched < 700 && performance.now() - asked < 2500;
              do await new Promise((r) => setTimeout(r, 16)); while (here() && (stageBusy() || used()));
            });
          })().catch((e) => console.warn('[3D ahead]', e)).then(() => paint).then(() => {
            hands.forEach((e) => window.removeEventListener(e, touch, { capture: true }));
          });
        }
        let unfaint = null; // faint3D under way: a press ends it at once (switchView, syncShapes)
        /** The 3D view and its wall as they come up over the drawing, but not to be seen (CL.studio.firstPaint). */
        function faint3D() {
          const view = preview3DInstance;
          if (!view || !view.ok || activeView !== '2d' || boxShown() || warmHost.style.display !== 'none') return null;
          const { style } = view.renderer.domElement, was = style.opacity, wall = document.getElementById('studioWall').style;
          unfaint = () => { unfaint = null; warmHost.style.display = 'none'; style.opacity = was; wall.opacity = wall.transition = ''; };
          wall.transition = 'none'; // else it is still waiting to come up when it is put away again
          style.opacity = wall.opacity = CL.studio.firstPaint.FAINT;
          warmHost.style.display = 'block';
          return () => { if (unfaint) unfaint(); };
        }
        /** The number of a step changing its colour, by less than is seen. No copy of it does: it must be the one on the page. */
        function faintNumber() {
          const num = [...workspace.parentNode.querySelectorAll('.studio-step-pill:not(.is-active, .is-done) .step-num')].find((n) => n.offsetWidth);
          if (!num || !num.animate) return null;
          const own = getComputedStyle(num).backgroundColor, near = own.replace(/[\d.]+\)$/, (a) => `${CL.round(parseFloat(a) + 0.004, 3)})`);
          if (!/^rgba/.test(own)) return null;
          const a = num.animate([{ backgroundColor: own }, { backgroundColor: near }], { duration: 400 });
          return () => a.cancel();
        }
        /** The list of fonts coming in (panelIn): the very one step 03 will show, at the place it opens at, so its samples are here by
         *  then. (Another list was made at the press, and its fonts came in one by one, each laying the whole page out again.) */
        function faintFonts() {
          const { font, words } = lettering(textOf(activePart === 'cap' ? 'cap' : 'base'));
          const { list, place } = fontPicker(fontsAt.text, font, words, () => {});
          const sheet = CL.h('div.fg-section', { inert: true, 'aria-hidden': 'true', style: { position: 'absolute', inset: '0 24px auto', zIndex: 9, opacity: CL.studio.firstPaint.FAINT, pointerEvents: 'none' } }, list,
            CL.h('span.fg-prefix', { text: '∠↔' })); // (signs from a face of their own)
          stepBody.parentNode.append(sheet);
          place();
          const comes = list.animate && list.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 460, easing: CL.curve('out') });
          return () => { if (comes) comes.cancel(); sheet.remove(); };
        }
        (CL.shown || Promise.resolve()).then(warm3D);

        let viewSeq = 0;
        /** The 2D / 3D switch says what is on show: the lipstick's view, or the box's. */
        function syncViewToggle(view = boxShown() ? boxView : activeView) {
          ['2d', '3d'].forEach((v) => {
            const b = viewToggle.querySelector(v === '2d' ? '#btnView2D' : '#btnView3D');
            b.classList.toggle('is-active', view === v);
            b.setAttribute('aria-pressed', String(view === v));
          });
          syncMoved();
        }
        /** Where the 2D drawing of the lipstick stands in the 3D view: its centre from the view's middle, its height (px). */
        function flatPlace(host) {
          const svg = document.querySelector('#canvasSvgHolder svg.canvas-svg-root:not(.canvas-ghost)');
          const { SCENE } = CL.models, tube = CL.models.getModel(design.model), h = tube.h * tube.scale;
          const m = svg.getScreenCTM(), r = host.getBoundingClientRect();
          return { x: m.a * SCENE.cx + m.e - r.left - r.width / 2, y: m.d * (SCENE.ground - h / 2) + m.f - r.top - r.height / 2, h: m.d * h };
        }
        /** 2D ⇄ 3D without a cut: the 3D tube takes the drawing's place exactly, then turns out of it (or back into
         *  it): Preview3D.turnTo. The drawing stays glued to the tube while the one melts into the other, and the
         *  wall behind both comes up; all of it follows the turn, frame by frame.
         *  row: on the way back from the row of step 01 (syncShapes): a quicker turn. */
        async function switchView(view, row) {
          if (unfaint) unfaint();
          if (boxShown()) { boxView = view; boxStage.view(view); syncViewToggle(); syncBoxWall(); return; }
          if (wasFlat && !covered) rise = view === '3d'; // pressed while the lipstick is on its way back into the drawing
          if (view === activeView) return;
          const seq = ++viewSeq;
          activeView = view;
          syncViewToggle();
          syncPartChips();
          const vp = document.getElementById('canvasViewport');
          const fc = document.getElementById('canvasFloatingControls');
          const p3d = document.getElementById('preview3dHost');
          const here = () => seq === viewSeq && p3d.isConnected;
          if (view === '3d') {
            turnedBy['3d'] = false; // it comes out of the drawing, from the front
            syncMoved();
            // the tube is not seen before the turn begins (step, below)
            if (preview3DInstance && preview3DInstance.ok && !canvasContainer.classList.contains('is-turning')) preview3DInstance.renderer.domElement.style.opacity = 0;
            p3d.style.display = 'block';
            p3d.classList.toggle('is-loading', !window.THREE);
            try {
              await CL.loadThree();
            } catch (err) {
              CL.toast(t('ui.load3dFail'), 'info');
              if (here()) switchView('2d');
              return;
            } finally {
              p3d.classList.remove('is-loading');
            }
            if (!here()) return; // switched back or left meanwhile
            // Asked for before the Studio had it ready (warm3D above): the view is made and the graphics card taught
            // its parts here, a kind of surface at a time with a frame between two, and only once the switch's own
            // slide is over. All in one go, in the first frame of the turn, it held the page for half a second: the
            // slide stuttered and the turn out of the drawing began with a jump.
            const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
            const slid = async () => {
              const t0 = performance.now();
              const busy = () => document.getAnimations().some((a) => a.playState === 'running' && a.effect && a.effect.getComputedTiming().endTime !== Infinity);
              do await frame(); while (busy() && performance.now() - t0 < 400);
            };
            let held = null; // made here: it draws nothing by itself until its parts are known
            if (!preview3DInstance) {
              await slid();
              if (!here()) return;
              if (!preview3DInstance) { make3D(p3d); held = preview3DInstance; held.paused = true; }
            }
            // built again only if the design changed while in 2D; the drawing stays until the tube is there
            show3D(false);
            while (preview3DInstance._building) await preview3DInstance._built;
            if (!here()) return;
            const fresh = preview3DInstance;
            if (fresh.ok && !fresh._shownKey) { // its container did not come: an empty stage (or the shape before it) would pass for the lipstick
              if (held) held.paused = false;
              CL.toast(t('ui.load3dFail'), 'info');
              switchView('2d');
              return;
            }
            if (fresh.ok && !fresh.learnt) {
              await slid();
              if (here() && fresh === preview3DInstance) { fresh._aim(); await fresh.learn(frame, () => here() && fresh === preview3DInstance); }
              if (!here()) return;
            } else if (fresh.ok) {
              await met3D(fresh);
              if (!here()) return;
            }
            if (held) held.paused = false;
          }
          const view3d = preview3DInstance, standing = view3d && view3d.ok && view3d._tube;
          vp.style.display = 'block';
          fc.style.display = 'flex';
          void fc.offsetWidth;
          fc.classList.toggle('is-dim', view === '3d');
          p3d.classList.toggle('is-flat', view === '2d');
          vp.style.translate = vp.style.scale = ''; // turned round half way: measured where it rests, not where the turn has it (the two were seen apart)
          const wall = document.getElementById('studioWall'), flat = standing ? flatPlace(p3d) : null;
          // the point the drawing is scaled about, from the view's middle
          const ox = vp.offsetLeft + vp.offsetWidth / 2 - p3d.offsetWidth / 2, oy = vp.offsetTop + vp.offsetHeight / 2 - p3d.offsetHeight / 2;
          const soft = (v, a, b) => { const x = CL.clamp((v - a) / (b - a), 0, 1); return CL.round(x * x * (3 - 2 * x), 3); };
          const step = (stood, done) => {
            // first the tube over the whole drawing, then the drawing away from under it: at no moment do both let the wall through
            if (standing) view3d.renderer.domElement.style.opacity = soft(stood, 0, 0.3);
            vp.style.opacity = 1 - soft(stood, 0.16, 0.42);
            wall.style.opacity = soft(stood, 0, 0.6);
            if (!done) {
              // the drawing was moved meanwhile (the reset button, a pan still gliding): the tube goes with it
              if (drawingMoved) {
                drawingMoved = false;
                vp.style.translate = vp.style.scale = '';
                Object.assign(flat, flatPlace(p3d));
                view3d._aim();
              }
              const at = view3d.place;
              if (!at) return;
              vp.style.translate = `${CL.round(at.x - ox - at.k * (flat.x - ox), 2)}px ${CL.round(at.y - oy - at.k * (flat.y - oy), 2)}px`;
              vp.style.scale = CL.round(at.k, 4);
              return;
            }
            followDrawing = null;
            vp.style.translate = vp.style.scale = '';
            canvasContainer.classList.toggle('is-3d', !!stood);
            void vp.offsetWidth; // where they rest is reached before the fades of .is-turning are back on: nothing fades after it
            canvasContainer.classList.remove('is-turning');
            vp.style.opacity = wall.style.opacity = '';
            // the one that is not seen takes no room and draws nothing
            (stood ? vp : p3d).style.display = 'none';
            if (stood) fc.style.display = 'none';
            else if (view3d) view3d.paused = true;
          };
          if (!standing) { step(view === '3d' ? 1 : 0, true); return; }
          canvasContainer.classList.add('is-turning');
          view3d.paused = false;
          if (view === '3d') view3d.spinNow();
          drawingMoved = false;
          // in the very frame it is moved: the two are never seen apart
          followDrawing = () => { if (seq !== viewSeq || !view3d._turn) return; step(view3d.stood, false); view3d.renderer.render(view3d.scene, view3d.camera); };
          view3d.turnTo(view === '3d' ? 1 : 0, flat, step, row ? 720 : undefined);
        }

        /** The drawing has changed: the 3D view, unseen, is built anew once the hand rests, so a press on 3D or Shape only has to
         *  turn it. Built at that press, it stood still first, longest for a kind of surface not met before (metal). */
        let followT = 0, following = null; // following: a promise, while it is under way
        /** The view as just built: a kind of surface it has not met is learnt before it is shown. */
        const met3D = (view) => {
          if (!following && view.strange().length) {
            view._aim();
            following = view.learn(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))), () => root.isConnected && view === preview3DInstance).catch((e) => console.warn(e)).then(() => { following = null; });
          }
          return following;
        };
        function follow3D() {
          clearTimeout(followT);
          followT = setTimeout(async () => {
            const view = preview3DInstance, can = () => root.isConnected && !!view && view === preview3DInstance && view.ok && view.learnt && activeView === '2d' && !boxShown();
            if (!can() || view._shownKey === JSON.stringify(design)) return;
            const field = document.activeElement, still = field && field.matches('input, textarea') ? 1600 : 420; // between two words typed it would hold the next letter
            if (held || document.hidden || stageBusy() || moving() || performance.now() - lastDraw < still) { follow3D(); return; }
            await show3D(false);
            if (can()) await met3D(view);
            if (can() && !view._building) view.warm(); // its shape and its print are handed over too
          }, 240);
        }

        /** Puts the design into the 3D view, unless that very design is already there: building the
         *  same tube again for nothing made the view hitch (on every Body / Cap tap, on coming back
         *  from 2D). `fade`: the old tube blends into the new one. Resolves once this build is in
         *  (at once when nothing is built, or when a build already running takes this one over). */
        /** `quick`: the lettering is another, or elsewhere; the old picture goes at once, so it is not read through the new one. */
        function show3D(fade) {
          const view = preview3DInstance;
          if (!view) return Promise.resolve();
          // one build at a time, the latest wins: a knob drag asks for a tube on every move, and
          // builds that overlapped each other were thrown away after costing their full price
          // (one of several that is not to fade: none of them does)
          if (view._building) { view._queued = { fade: !!fade && (!view._queued || view._queued.fade) }; return Promise.resolve(); }
          const key = JSON.stringify(design);
          if (view._shownKey === key) return Promise.resolve();
          view._shownKey = key;
          view._building = true;
          const done = (ok) => {
            // not shown after all (the model did not load): the next call tries again
            if (!ok && view._shownKey === key) view._shownKey = null;
            view._building = false;
            const q = view._queued;
            view._queued = null;
            if (q && view === preview3DInstance) show3D(q.fade);
          };
          return (view._built = Promise.resolve(view.setDesign(design, { fade })).then(done, () => done(false)));
        }

        /* ==========================================================
           9b. The box: js/studio/box-stage.js on the stage, box-panel.js in the panel
           The box is optional: a design has one (design.box) once the switch of step 05 is on. It then has
           steps of its own (BOX_STEPS); the chips over the stage lead back to the lipstick.
           It starts as the lipstick's own colours, lettering and logo, or as the Archive's box for it.
           ========================================================== */
        let boxStage = null, boxView = '3d';
        let sampleBox = null, sampleOf; // Promise: the box of the Archive design this one started from, or null; which design that is
        let boxOff = null; // the box as it was when it was switched off, for switching it on again
        let boxWord = 'text'; // the lettering step Type is about, by its name
        const boxSeen = { colour: '' }; // what its colour step is about (box-panel.js)
        const wordOn = () => (CL.box.item(design.box, boxWord) ? boxWord : CL.box.texts(design.box)[0][0]);
        const itemStep = (what) => BOX_ITEM[CL.box.isText(what) ? 'text' : what];
        const openExport = () => CL.openExport(design, boxShown() ? { view: 'box' } : undefined);

        /** The box's stage, made once (ahead, while nothing moves: warm3D). */
        function makeBoxStage() {
          boxStage = boxStage || CL.studio.boxStage(canvasContainer, {
            label: t('box.step'), onZoom: (z) => { if (boxShown()) document.getElementById('zoomLevelText').textContent = z; },
            // the lettering or the logo moved or scaled by hand on the flat sheet
            onPut: (what, put) => {
              const it = design.box && CL.box.item(design.box, what);
              if (!it) return;
              Object.assign(it, put);
              if (CL.box.isText(what)) boxWord = what;
              pushHistory();
              drawBox(false);
              if (stepId() === itemStep(what)) renderStepPanel(); // its rows of sizes and places light the nearest
            },
            // pressed there: its own step; on the standing box, the sheet is laid flat for it first
            onPick: (what) => {
              if (boxView === '3d') switchView('2d');
              const at = itemStep(what), there = stepId() === at, other = CL.box.isText(what) && what !== boxWord;
              if (other) boxWord = what;
              if (!there) pressStep(BOX_STEPS.findIndex((s) => s.id === at)); else if (other) { holdItem(); renderStepPanel(); }
            },
          });
        }
        /** The frame on the flat sheet goes on what the step is about. */
        const holdItem = () => { if (boxStage) boxStage.hold(stepId() === BOX_ITEM.text && design.box ? wordOn() : stepId() === BOX_ITEM.logo ? 'logo' : null); };
        /** The wall behind the two is one: up behind the standing box as behind the lipstick in 3D. */
        const syncBoxWall = () => canvasContainer.classList.toggle('is-box-3d', boxShown() && boxView === '3d');
        let passing = 0, opened = false;
        /** The lipstick makes room for the box, or comes back: they pass side by side (.is-passing). Not as the page opens: on the
         *  box, no lipstick was there to go. */
        function syncBoxStage() {
          const on = boxShown(), pass = opened;
          opened = true;
          if (onBox() && !design.box && (!sampleBox || sampleOf !== design.templateId)) { // (a colour pairing is another one)
            // asked for ahead, so the switch does not wait for it
            sampleOf = design.templateId;
            sampleBox = CL.templates.boxOf(design.templateId)
              ? CL.box.sampleBox(design.templateId).catch((e) => { console.warn(e); return null; }) : Promise.resolve(null);
          }
          if (onBox() && !design.box) readyBox();
          holdItem();
          if (canvasContainer.classList.contains('is-box') === on) return;
          canvasContainer.style.setProperty('--wide', canvasContainer.clientWidth + 'px');
          if (on) makeBoxStage();
          if (unfaintBox) unfaintBox();
          void canvasContainer.offsetWidth; // what comes in is there, on its side, before it sets off
          canvasContainer.classList.toggle('is-passing', pass);
          canvasContainer.classList.toggle('is-by-row', pass && (noPanel() || shapesUp)); // the lipstick is one of the photos over the stage
          clearTimeout(passing);
          passing = setTimeout(() => canvasContainer.classList.remove('is-passing', 'is-by-row'), 520);
          canvasContainer.classList.toggle('is-box', on);
          syncBoxWall();
          if (preview3DInstance) preview3DInstance.paused = on || activeView !== '3d'; // no drawing while covered
          if (on) {
            holdItem();
            boxStage.view(boxView); // the first time it folds up from the flat sheet
            boxStage.zoomLabel();
          } else document.getElementById('zoomLevelText').textContent = `${Math.round(zoomLevel * 100)}%`;
          syncViewToggle();
        }
        /** Draws the box again; `fade`: the old colours melt into the new ones. Lettering is sized by its letters: with a face that
         *  is not here yet the box stays as it was until it is, a second and a half at most (`now`: it is not waited for). `live`: something is being dragged, more of these come. */
        let boxDraw = 0, boxDrawn = false;
        function drawBox(fade, { now, live, as = design } = {}) {
          const box = CL.box.of(as), late = CL.box.faces(box).filter((tx) => !faceReady.has(faceKey(tx))), run = ++boxDraw;
          if (late.length) {
            const again = (last) => { if (run === boxDraw && root.isConnected && boxShown()) drawBox(true, { now: last }); };
            Promise.all(late.map(waitFace)).then(() => again(false));
            if (boxDrawn && !now) { setTimeout(() => { if (late.some((tx) => !faceReady.has(faceKey(tx)))) again(true); }, 1500); return; }
          }
          boxDrawn = true;
          boxStage.set(box, design.model, { href: logoURL, fade, live });
        }
        /** The switch of a lipstick alone is on show: the box it would bring is made and drawn before it is pressed (its stage, its print, the
         *  kinds of drawing a browser meets there first), once the step's panel stands still. */
        let readying = null;
        const readyBox = () => (readying = readying || (async () => {
          const calm = async () => { do await new Promise((r) => setTimeout(r, 50)); while (here() && (stageBusy() || moving())); };
          const here = () => root.isConnected && onBox() && !design.box;
          await calm();
          if (!here()) return;
          makeBoxStage();
          const as = Object.assign({}, design, { box: await newBox() });
          await Promise.all(CL.box.faces(CL.box.of(as)).map(waitFace));
          await calm();
          if (!here()) return;
          drawBox(false, { now: true, as });
          await CL.studio.firstPaint.soon('box', [faintBox]);
        })().catch((e) => console.warn('[box ahead]', e)).then(() => { readying = null; }));
        let unfaintBox = null; // faintBox under way: the switch ends it at once (syncBoxStage)
        /** Its stage as it stands, but not to be seen (CL.studio.firstPaint). */
        function faintBox() {
          if (boxShown()) return null;
          const { style } = boxStage.el, faint = { transition: 'none', visibility: 'visible', translate: 'none', pointerEvents: 'none', opacity: CL.studio.firstPaint.FAINT };
          Object.assign(style, faint);
          unfaintBox = () => { unfaintBox = null; for (const k in faint) style[k] = ''; };
          return () => { if (unfaintBox) unfaintBox(); };
        }
        /** Keeps the steps on show with the design (undo and redo add and remove the box too): step 05 of a design
         *  with a box is the box's own first step. */
        const sideOf = (box, at) => (box && !design.box ? [false, BOX_AT] : !box && design.box && at === BOX_AT ? [true, 0] : [box, at]);
        const matchSide = () => { [boxSide, activeStepIdx] = sideOf(boxSide, activeStepIdx); };
        /** The box a lipstick alone gets: the one it had, the Archive's for it, or one in its own colours. */
        const newBox = async () => { const sample = await sampleBox; return boxOff || sample || CL.box.fromDesign(design); };
        /** The switch at the top of the panel: with a box, or the lipstick alone. */
        async function switchBox(on) {
          if (on) {
            const box = await newBox();
            if (!root.isConnected || design.box) return;
            design.box = box;
          } else { boxOff = design.box; delete design.box; }
          pushHistory();
          refreshAll();
        }
        /** The switch itself: step 05 of a lipstick alone, and the box's first step. */
        const boxSwitch = () => CL.h('label.box-switch', null,
          CL.h('span', null, CL.h('strong', { text: t('box.add') }), CL.h('small', { text: t('box.addHint') })),
          CL.h('input.leave-switch', { type: 'checkbox', role: 'switch', checked: !!design.box, onchange: (e) => switchBox(e.target.checked) }));
        // a box opened from the Archive before its colours and words could be changed: one flat picture, named after it
        if (design.box && design.box.art && design.box.art.src && design.box.art.name === t('templates.' + design.templateId)) {
          CL.box.sampleBox(design.templateId).then((box) => {
            if (!box || !root.isConnected || historyIdx) return;
            design.box = box;
            history[0] = CL.clone(design);
            visitSnap = snap(design);
            persistDraft();
            refreshAll();
          }).catch((e) => console.warn(e));
        }
        /** The step Type of the box is about this lettering from now on; quiet: the panel is about to be drawn anyway. */
        function pickWord(name, quiet) {
          if (!name || name === wordOn() || (refocusing && !quiet)) return;
          boxWord = name;
          holdItem();
          if (quiet) return;
          stepBody.querySelectorAll('.text-row').forEach((r) => r.classList.toggle('is-active', r.dataset.word === name));
          // not under a press, which a panel drawn again would swallow
          const redraw = () => setTimeout(() => { if (root.isConnected && stepId() === BOX_ITEM.text) renderStepPanel(); });
          if (stepBody.matches(':active') || pressedInPanel) window.addEventListener('pointerup', redraw, { once: true });
          else redraw();
        }
        function buildBoxStep() {
          const edit = (fn, { live, still } = {}) => {
            if (fn) fn(design.box);
            if (live) {
              drawBox(false, { live });
              clearTimeout(typingSave);
              typingSave = setTimeout(() => { if (root.isConnected) persistDraft(); }, 400);
              return;
            }
            if (fn) { pushHistory(); holdItem(); drawBox(!still); }
            if (!still) renderStepPanel();
          };
          const step = stepId();
          if (!design.box) { stepBody.append(boxSwitch(), buildSummarySection()); return; }
          if (step === 'box-size' && !boxFirst()) stepBody.append(boxSwitch());
          CL.studio.boxPanel[step.slice(4)](stepBody, {
            box: CL.box.of(design), model: design.model, edit, alone: boxFirst(), word: wordOn(), choose: pickWord, seen: boxSeen,
            match: () => { design.box = CL.box.fromDesign(design); pushHistory(); drawBox(true); renderStepPanel(); },
            template: () => {
              const url = URL.createObjectURL(new Blob([CL.box.dieline(design.model)], { type: 'image/svg+xml' }));
              CL.download(url, `coslab-box-${design.model}.svg`);
              setTimeout(() => URL.revokeObjectURL(url), 4000);
            },
            bits: { colourLine, colourBoard, savedBox, advancedBox, fontPicker: (...args) => fontPicker(fontsAt.box, ...args), later: (fn) => { placeFonts = fn; } },
          });
          if (activeStepIdx === steps().length - 1) stepBody.append(buildBoxSummary());
        }

        function updateUndoRedoUI() {
          undoBtn.disabled = historyIdx <= 0;
          redoBtn.disabled = historyIdx >= history.length - 1;
        }

        function getActiveTargetLayer() {
          if (deselected) return null;
          let targetLayer = null;
          if (selectedLayerId) {
            targetLayer = design.layers.find((l) => l.id === selectedLayerId);
          }
          if (!targetLayer) {
            if (stepId() === 'text') {
              targetLayer = design.layers.find((l) => l.type === 'text' && l.part === activePart);
            } else if (stepId() === 'graphics') {
              targetLayer = design.layers.find((l) => (l.type === 'image' || l.type === 'shape') && l.part === activePart);
            }
          }
          return targetLayer;
        }

        /* ==========================================================
           10. Sizes and places: fitting text and logos inside the print area
           ========================================================== */
        // Simple controls first (no design knowledge needed); exact numbers stay folded away
        let advancedOpen = false;
        let shownStep = null;

        // Faces (font, weight, italic) are each waited for once. Lettering drawn before its face came was
        // sized and drawn in a fallback face, and stayed so (a design opened from the Archive or Saved):
        // once the face is here, the tube is drawn again.
        const faceWait = new Map(), faceReady = new Set();
        const faceKey = (tx) => `${tx.font}|${tx.weight || 400}|${tx.italic ? 1 : 0}`;
        const waitFace = (tx) => {
          const k = faceKey(tx);
          // a copy: ready() reads the face again once the sheet is in, and the layer may have another by then
          if (!faceWait.has(k)) faceWait.set(k, CL.fonts.ready({ ...tx }).then(() => { faceReady.add(k); }));
          return faceWait.get(k);
        };
        // A redraw the faces ask for waits while a finger or the mouse is down on the Studio (a drag moves
        // the layer it holds: a new drawing would leave it behind) and while a tap's blend (260 ms) runs
        let held = false, lastDraw = 0;
        root.addEventListener('pointerdown', () => { held = true; }, true);
        const letGo = () => { held = pressedInPanel = false; };
        window.addEventListener('pointerup', letGo, true);
        window.addEventListener('pointercancel', letGo, true);
        const whenFree = (fn) => {
          if (!root.isConnected) return;
          if (held || performance.now() - lastDraw < 320) { setTimeout(() => whenFree(fn), 120); return; }
          fn();
        };
        function drawWhenFacesReady() {
          const fresh = design.layers.filter((l) => l.type === 'text' && l.visible !== false && !faceWait.has(faceKey(l.text)));
          if (!fresh.length) return;
          Promise.all(fresh.map((l) => waitFace(l.text))).then(() => whenFree(() => {
            fadeNext = true; // the real letters blend in, no jump
            render2DCanvas();
          }));
        }
        // Sizes and places are plain geometry (js/studio/fit.js), always for this design's container
        const geom = CL.studio.fit;
        const { isVertical, imgRatio } = geom;
        const maxFit = (lyr) => geom.maxFit(design.model, lyr);
        const applyLevel = (lyr, level) => geom.applyLevel(design.model, lyr, level);
        const xRange = (lyr) => geom.xRange(design.model, lyr);
        const yRange = (lyr) => geom.yRange(design.model, lyr);
        const keepInside = (lyr) => geom.keepInside(design.model, lyr);
        const applySpot = (lyr, spot) => geom.applySpot(design.model, lyr, spot);
        const spotOf = (lyr) => geom.spotOf(design.model, lyr);

        // X/Y fields show where the layer really is once a typed value was pulled back inside
        function showPos(lyr) {
          const inX = document.getElementById('fgInputX');
          const inY = document.getElementById('fgInputY');
          if (inX) inX.value = String(Math.round((lyr.x ?? 0.5) * 100));
          if (inY) inY.value = String(Math.round((lyr.y ?? 0.5) * 100));
        }

        // preventDefault on a canvas press blocks the native focus change, so a panel field would
        // keep the keys (Delete, arrows) meant for the layer; blurring also commits its edit
        const releasePanelField = () => {
          const ae = document.activeElement;
          if (ae && ae.matches && ae.matches('input, textarea, select, [contenteditable="true"]')) ae.blur();
        };

        /** A row of big choice buttons: [[id, label], …]. */
        function choiceRow(label, options, current, onPick) {
          return CL.h('div.easy-row', null,
            CL.h('span.easy-label', { text: label }),
            CL.h('div.fg-seg', { role: 'group', 'aria-label': label },
              options.map(([id, text]) => CL.h('button.fg-seg-btn' + (current === id ? '.is-active' : ''), {
                type: 'button',
                'aria-pressed': String(current === id),
                text,
                onclick: () => {
                  onPick(id);
                  fadeNext = true; // a one-tap change: the tube blends into it
                  pushHistory();
                  render2DCanvas();
                  renderStepPanel();
                },
              })))
          );
        }

        function sizeRow(lyr) {
          return choiceRow(t('ui.size'), [['s', t('ui.small')], ['m', t('ui.medium')], ['l', t('ui.large')]],
            lyr.fit, (id) => applyLevel(lyr, id));
        }

        function spotRow(lyr) {
          return choiceRow(t('ui.place'), [['top', t('ui.posTop')], ['mid', t('ui.posMiddle')], ['bottom', t('ui.posBottom')]],
            spotOf(lyr), (id) => applySpot(lyr, id));
        }

        /** Exact numbers stay available, folded away. */
        function advancedBox(...children) {
          const box = CL.h('details.easy-advanced', null,
            CL.h('summary', { text: t('ui.fineTuning') }),
            children
          );
          box.open = advancedOpen;
          box.addEventListener('toggle', () => { advancedOpen = box.open; });
          return box;
        }

        function removeLayer(layer) {
          if (!layer || layer.locked) return;
          design.layers = design.layers.filter((l) => l.id !== layer.id);
          selectedLayerId = null;
          fadeNext = true; // a one-tap change: the tube blends into it
          pushHistory();
          render2DCanvas();
          renderStepPanel();
        }

        /* ==========================================================
           11. Stage: drawing the 2D picture and the selection frame
           Crossfades, glides between places, safe-zone guides, drag / rotate / resize handles.
           ========================================================== */
        let fadeNext = false; // the next 2D drawing fades in from the one before (render2DCanvas)
        let typingSave = 0; // the draft is kept a moment after the last key (the text field)
        // An uploaded logo is a data URL of up to a few MB: written into every redraw of the stage it
        // made each tap cost ~100 ms. The stage points at one blob: URL per logo instead (revoked on leave).
        const logoURLs = new Map();
        const tracedFrom = new Map(); // layer id -> the picture a logo was traced from (this visit only: "Detail" draws it again)
        const logoURL = (src) => {
          if (!src || !src.startsWith('data:') || src.length < 4096) return src;
          let url = logoURLs.get(src);
          if (!url) {
            try {
              const comma = src.indexOf(',');
              const head = src.slice(5, comma);
              const type = head.split(';')[0] || 'application/octet-stream';
              let bytes;
              if (/;base64$/i.test(head)) {
                const bin = atob(src.slice(comma + 1));
                bytes = new Uint8Array(bin.length);
                for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
              } else bytes = decodeURIComponent(src.slice(comma + 1));
              url = URL.createObjectURL(new Blob([bytes], { type }));
            } catch (err) { return src; }
            logoURLs.set(src, url);
          }
          return url;
        };
        // ---- Layers that only went somewhere else glide there ----
        // Undo and redo of a move, a turn preset, a size level: the picture is drawn again with the
        // layers at their new places. Fading the old picture out over it (fadeNext) showed every moved
        // layer twice for half a second. render2DCanvas() tells such a redraw by placeKey() (the design
        // without each layer's place, turn and size), reads where the layers and the blue frame stand
        // in the old picture (layerPlaces) and lets the new ones run from there (glideLayers).
        // A text layer that only changed its face (font, weight, italic, letter spacing) glides too: the new letters are
        // there at once, in the old ones' place and as large, and go to their own from there. Other words (undo of what
        // was typed) are there where they belong. The old letters are gone in the same moment: faded out over the new
        // ones, however quickly, a word was seen twice.
        let drawnKey = ''; // placeKey() of the design as it was last drawn
        let drawnWords = new Map(); // text layer id -> what it said as last drawn
        const LOOK = ['font', 'weight', 'italic', 'spacing'];
        const wordsOf = (d) => new Map((d.layers || []).filter((l) => l.type === 'text').map((l) => [l.id, l.text.content]));
        let drawnSpots = new Map(); // layer id -> standOf() as last drawn
        /** The shape, and where each layer stands and what it shows, whatever its colour. */
        const standOf = (d) => new Map([['', d.model], ...(d.layers || []).map((l) => [l.id, JSON.stringify([l.part, l.x, l.y, l.rotation, l.free, l.fit, l.type === 'text'
          ? [l.text.content, l.text.size, ...LOOK.map((k) => l.text[k])] : [l[l.type]].map((o) => o && [o.w, o.h, o.ratio, String(o.src || '').length])])])]);
        // the keys are taken out, not set to 0: a layer that just got its first `fit` would put it
        // elsewhere in the JSON and every size level faded the whole tube instead of gliding
        const omit = (o, keys) => { const c = Object.assign({}, o); keys.forEach((k) => delete c[k]); return c; };
        const placeKey = (d) => JSON.stringify(Object.assign({}, d, {
          updatedAt: 0, createdAt: 0,
          layers: (d.layers || []).map((l) => {
            const c = omit(l, l.type === 'text' ? ['name', 'x', 'y', 'rotation', 'free', 'fit'] : ['x', 'y', 'rotation', 'free', 'fit']); // (a word's layer is named after it)
            const own = l[l.type];
            if (own) {
              c[l.type] = omit(own, l.type === 'text' ? ['content', 'size', ...LOOK] : ['w', 'h', 'ratio']);
              // an uploaded logo can be megabytes long: its length and both ends tell two apart
              if (typeof own.src === 'string' && own.src.length > 256) c[l.type].src = own.src.length + own.src.slice(0, 64) + own.src.slice(-64);
            }
            return c;
          }),
        }));
        /** An element's own transform as one matrix. */
        const affine = (el) => {
          let m = el.ownerSVGElement.createSVGMatrix();
          const list = el.transform.baseVal;
          for (let i = 0; i < list.numberOfItems; i++) m = m.multiply(list.getItem(i).matrix);
          return m;
        };
        const frameBox = (g) => {
          const r = g.querySelector('.gizmo-box-main');
          return r ? { x: Number(r.getAttribute('x')), y: Number(r.getAttribute('y')), width: Number(r.getAttribute('width')), height: Number(r.getAttribute('height')) } : null;
        };
        const standing = (el, box) => (box && box.width > 0 && box.height > 0 ? { m: affine(el), box: { x: box.x, y: box.y, width: box.width, height: box.height } } : null);
        /** Where every layer of a drawn picture stands (a glide in flight: where it is right now), and the blue frame. */
        function layerPlaces(root) {
          const stood = { layers: new Map(), frame: null };
          root.querySelectorAll('[data-layer]').forEach((el) => {
            try { stood.layers.set(el.getAttribute('data-layer'), standing(el, el.getBBox())); } catch (err) {}
          });
          const g = root.querySelector('.cl-transform-gizmo');
          if (g) stood.frame = { id: g.getAttribute('data-gizmo-layer'), at: standing(g, frameBox(g)) };
          return stood;
        }
        let glideRun = 0, glideHome = null;
        /** Ends a glide at once, every layer at its place (a press on the page: what it grabs is where it shows). */
        function landGlide() {
          if (!glideHome) return;
          const home = glideHome;
          glideHome = null;
          glideRun++;
          home();
        }
        function glideLayers(root, stood) {
          // a transform as place, turn and size (layers are never skewed)
          const parts = (m) => {
            const sx = Math.hypot(m.a, m.b) || 1;
            return { e: m.e, f: m.f, r: Math.atan2(m.b, m.a) * 180 / Math.PI, sx, sy: (m.a * m.d - m.b * m.c) / sx };
          };
          const moves = [];
          const add = (el, from, box) => {
            if (!from || !box || !(box.width > 0) || !(box.height > 0)) return;
            // the new drawing laid over the old one's box: that is where it starts from
            const fit = root.createSVGMatrix();
            fit.a = from.box.width / box.width;
            fit.d = from.box.height / box.height;
            fit.e = from.box.x - fit.a * box.x;
            fit.f = from.box.y - fit.d * box.y;
            const p0 = parts(from.m.multiply(fit)), p1 = parts(affine(el));
            p0.r = p1.r + ((p0.r - p1.r + 540) % 360 - 180); // the short way round
            if (Math.abs(p0.e - p1.e) + Math.abs(p0.f - p1.f) < 0.05 && Math.abs(p0.r - p1.r) < 0.05
              && Math.abs(p0.sx - p1.sx) + Math.abs(p0.sy - p1.sy) < 0.002) return; // it stayed
            moves.push({ el, p0, p1, home: el.getAttribute('transform') });
          };
          const g = root.querySelector('.cl-transform-gizmo'), frame = g && stood.frame && stood.frame.at && stood.frame.id === g.getAttribute('data-gizmo-layer') ? stood.frame : null;
          root.querySelectorAll('[data-layer]').forEach((el) => {
            const id = el.getAttribute('data-layer'), from = stood.layers.get(id);
            // the one in the blue frame goes by the frame, which hugs its letters (an element's own box is the font's: letters stuck out)
            const held = from && frame && frame.id === id && from.m.a * from.m.d - from.m.b * from.m.c > 0;
            try { add(el, held ? { m: from.m, box: frame.at.box } : from, held ? frameBox(g) : el.getBBox()); } catch (err) {}
          });
          if (frame) add(g, frame.at, frameBox(g));
          if (!moves.length) return;
          const run = ++glideRun, MS = 340;
          const put = (k) => moves.forEach(({ el, p0, p1 }) => {
            const v = (key, digits) => CL.round(p0[key] + (p1[key] - p0[key]) * k, digits);
            el.setAttribute('transform', `translate(${v('e', 3)} ${v('f', 3)}) rotate(${v('r', 3)}) scale(${v('sx', 4)} ${v('sy', 4)})`);
          });
          glideHome = () => moves.forEach(({ el, home }) => el.setAttribute('transform', home));
          put(0); // before the next paint: the new picture never shows at its end first
          let at = 0, last = 0;
          const step = (now) => {
            if (run !== glideRun) return;
            if (last) at += Math.min(34, now - last); // a late frame slows it, it never jumps
            last = now;
            const x = at / MS;
            if (x >= 1) { landGlide(); return; }
            put(1 - Math.pow(1 - x, 4));
            requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        }
        function render2DCanvas() {
          lastDraw = performance.now();
          const holder = document.getElementById('canvasSvgHolder');
          if (!holder) return;

          const showSafeZone = onLayers() ? activePart : null;

          const svg = CL.render.renderSVG(design, {
            interactive: true,
            imageSrc: logoURL,
            width: 440,
            height: 600,
            showSafeZone,
          });

          // a colour change the customer made in one tap: the old picture stays on top and fades
          // away, so the tube turns into its new colours instead of jumping
          const fadeThis = fadeNext;
          const oldRoot = holder.querySelector('svg.canvas-svg-root:not(.canvas-ghost)');
          const blend = fadeNext && !matchMedia('(prefers-reduced-motion: reduce)').matches && oldRoot;
          // ... unless all the change did was put layers somewhere else: they glide there instead
          const key = placeKey(design), words = wordsOf(design), spots = standOf(design), had = [...drawnSpots.keys()];
          const lost = had.some((id) => !spots.has(id));
          // the shape, a word or a logo is another one or stands elsewhere: the old picture would show it a second time
          const other = drawnSpots.size > 0 && (had.some((id) => spots.has(id) && spots.get(id) !== drawnSpots.get(id)) || (lost && [...spots.keys()].some((id) => !drawnSpots.has(id))));
          const stood = blend && activeView === '2d' && key === drawnKey ? layerPlaces(oldRoot) : null;
          if (stood) words.forEach((said, id) => { if (drawnWords.has(id) && drawnWords.get(id) !== said) stood.layers.delete(id); }); // other words are not stretched into the old ones' place
          drawnKey = key; drawnWords = words; drawnSpots = spots;
          glideRun++; glideHome = null; // a glide in flight ends with the picture it ran in
          const oldSvg = stood || other ? null : blend;
          fadeNext = false;
          // a plain copy is enough: every renderSVG has its own uid in its ids, so the new picture's
          // gradients never change the fading one (serialising and reparsing cost ~90 ms with a big logo)
          const ghost = oldSvg ? oldSvg.cloneNode(true) : null;
          // only the root is swapped: ghosts still fading from a quick earlier change stay on top and
          // finish, so the picture never jumps back to fully opaque old colours
          const tmp = document.createElement('div');
          tmp.innerHTML = svg;
          const svgEl = tmp.querySelector('svg');
          svgEl.classList.add('canvas-svg-root');
          if (oldRoot) oldRoot.replaceWith(svgEl);
          else holder.replaceChildren(svgEl);
          if (other) holder.querySelectorAll('svg.canvas-ghost').forEach((g) => g.remove());
          if (ghost) {
            ghost.classList.add('canvas-ghost');
            ghost.setAttribute('aria-hidden', 'true');
            // under the older ghosts (they hold what was on screen before this picture), at most two
            const older = [...holder.querySelectorAll('svg.canvas-ghost')];
            svgEl.after(ghost);
            if (older.length >= 2) older[older.length - 1].remove();
            const g = ghost;
            g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: lost ? 200 : 480, easing: CL.curve('fade'), fill: 'forwards' }).onfinish = () => g.remove();
          }

          // Clicking Cap or Base selects that part (when past Step 1)
          svgEl.querySelectorAll('[data-part]').forEach((el) => {
            el.addEventListener('click', (e) => {
              if (isSpaceDown) return;
              e.stopPropagation();
              const p = el.getAttribute('data-part');
              if (p === 'cap' || p === 'base') {
                activePart = p;
                lipTarget = false;
                selectedLayerId = null;
                syncPartChips();
                render2DCanvas();
                renderStepPanel();
              }
            });
          });

          // Interactive On-Surface Figma Transform Gizmo (Move, Rotate, Corner Resize, Smart Guides)
          const targetLayer = onLayers() ? getActiveTargetLayer() : null;

          if (targetLayer && targetLayer.visible !== false) {
            const layout = CL.models.layout(design.model);
            const partRect = layout[targetLayer.part];
            if (partRect) {
              const safe = partRect.safe || { minX: 0.16, maxX: 0.84, minY: 0.14, maxY: 0.86 };
              const curX = CL.clamp(targetLayer.x ?? 0.5, safe.minX, safe.maxX);
              const curY = CL.clamp(targetLayer.y ?? 0.5, safe.minY, safe.maxY);
              const cx = partRect.x + curX * partRect.w;
              const cy = partRect.y + curY * partRect.h;
              const rot = targetLayer.rotation || 0;

              // Map SVG user units (viewBox 460×640, fitted + zoomed) to screen px
              const svgToScreen = (x, y) => {
                const m = svgEl.getScreenCTM();
                if (!m) return [x, y];
                return [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];
              };

              const domLyr = svgEl.querySelector(`[data-layer="${targetLayer.id}"]`);
              let bW = 60, bH = 22;
              if (domLyr) {
                try {
                  const bb = domLyr.getBBox();
                  if (bb && bb.width > 0 && bb.height > 0) {
                    bW = bb.width;
                    bH = bb.height;
                  }
                } catch (err) {}
              } else if (targetLayer.type === 'text') {
                const textContent = (targetLayer.text && targetLayer.text.content) || 'COSLAB';
                const sz = (targetLayer.text && targetLayer.text.size) || 12;
                const sp = (targetLayer.text && targetLayer.text.spacing) || 0;
                bW = Math.max(34, textContent.length * (sz * 0.65) + Math.max(0, textContent.length - 1) * sp);
                bH = Math.max(16, sz * 1.35);
              } else if (targetLayer.type === 'image') {
                bW = (targetLayer.image && targetLayer.image.w) || 40;
                bH = (targetLayer.image && targetLayer.image.h) || 40;
              } else if (targetLayer.type === 'shape') {
                bW = (targetLayer.shape && targetLayer.shape.w) || 30;
                bH = (targetLayer.shape && targetLayer.shape.h) || 30;
              }

              // Text: hug the letters themselves (getBBox is the font's em box, with room for
              // accents and descenders that capitals never use)
              let offX = 0, offY = 0; // centre of the box in the layer's own coordinates
              let pad = 8;
              if (targetLayer.type === 'text') {
                const ink = CL.render.textInk(targetLayer.text, partRect, targetLayer.rotation, !!targetLayer.free);
                if (ink && ink.w > 0 && ink.h > 0) {
                  bW = ink.w; bH = ink.h;
                  offX = ink.x + ink.w / 2; offY = ink.y + ink.h / 2;
                  pad = 3;
                }
              }
              const boxW = CL.round(bW + pad * 2, 1);
              const boxH = CL.round(bH + pad * 2, 1);
              const bx = CL.round(offX - boxW / 2, 2), by = CL.round(offY - boxH / 2, 2);
              // its handles keep their size on a phone, where the drawing is small (u: how much larger they are drawn)
              const seen = svgEl.getScreenCTM(), u = CL.round(CL.clamp(zoomLevel / ((seen && seen.a) || 1), 1, 2.6), 2);
              const handleY = by - 22 * u;

              // Smart Center Guides (Figma Pink)
              const guideG = document.createElementNS('http://www.w3.org/2000/svg', 'g');
              guideG.setAttribute('class', 'cl-smart-guides');
              const midX = partRect.x + partRect.w * 0.5;
              const midY = partRect.y + partRect.h * 0.5;
              guideG.innerHTML = `
                <line class="cl-smart-guide" id="guideV" x1="${midX}" y1="${safe.y}" x2="${midX}" y2="${safe.y + safe.h}" style="display:none"/>
                <line class="cl-smart-guide" id="guideH" x1="${safe.x}" y1="${midY}" x2="${safe.x + safe.w}" y2="${midY}" style="display:none"/>
              `;
              svgEl.appendChild(guideG);
              const guideV = guideG.querySelector('#guideV');
              const guideH = guideG.querySelector('#guideH');

              const gizmoG = document.createElementNS('http://www.w3.org/2000/svg', 'g');
              gizmoG.setAttribute('class', 'cl-transform-gizmo');
              gizmoG.setAttribute('data-gizmo-layer', targetLayer.id);
              gizmoG.setAttribute('transform', `translate(${CL.round(cx, 2)} ${CL.round(cy, 2)}) rotate(${CL.round(rot, 2)})`);

              const corners = [['nw', bx, by], ['ne', bx + boxW, by], ['sw', bx, by + boxH], ['se', bx + boxW, by + boxH]];
              // held from outside, so the middle of a small word still moves it: [side, x, y, width, height]
              const edges = [['n', bx, by - 11 * u, boxW, 14 * u], ['e', bx + boxW - 3 * u, by, 14 * u, boxH], ['s', bx, by + boxH - 3 * u, boxW, 14 * u], ['w', bx - 11 * u, by, 14 * u, boxH]];
              const pull = (side) => geom.pull(side, rot);

              const TURN = 24 * u, HOLD = 13; // how far outside a corner it still turns the layer; under all the rest; HOLD: how much of a corner sizes it, most of that outwards
              gizmoG.innerHTML = `
                ${corners.map(([side, x, y]) => `<rect class="gizmo-turn" data-side="${side}" x="${side[1] === 'w' ? x - TURN : x}" y="${side[0] === 'n' ? y - TURN : y}" width="${TURN}" height="${TURN}" fill="transparent" style="cursor:${geom.spin(side, rot).replace(/"/g, "'")}"/>`).join('')}
                <rect class="gizmo-hit" x="${bx}" y="${by}" width="${boxW}" height="${boxH}" fill="rgba(13,153,255,0.03)"/>
                <rect class="gizmo-box-halo" x="${bx}" y="${by}" width="${boxW}" height="${boxH}" rx="2" fill="none"/>
                <rect class="gizmo-box-main" x="${bx}" y="${by}" width="${boxW}" height="${boxH}" rx="2" fill="none"/>
                <line class="gizmo-stem-halo" x1="${offX}" y1="${by}" x2="${offX}" y2="${handleY}"/>
                <line class="gizmo-stem-main" x1="${offX}" y1="${by}" x2="${offX}" y2="${handleY}"/>
                ${edges.map(([side, x, y, w, h]) => `<rect class="gizmo-edge" data-side="${side}" x="${x}" y="${y}" width="${w}" height="${h}" fill="transparent" style="cursor:${pull(side).cursor}"/>`).join('')}
                ${corners.map(([side, x, y]) => `
                  <g class="gizmo-corner-wrap" data-side="${side}" transform="translate(${x} ${y}) scale(${u})" style="cursor:${pull(side).cursor}">
                    <rect x="${side[1] === 'w' ? -HOLD : -5}" y="${side[0] === 'n' ? -HOLD : -5}" width="${HOLD + 5}" height="${HOLD + 5}" fill="transparent"/>
                    <rect class="gizmo-corner" x="-4" y="-4" width="8" height="8" rx="1.5"/>
                  </g>
                `).join('')}
                <g class="gizmo-rot-handle" transform="translate(${offX} ${handleY}) scale(${u})">
                  <circle class="gizmo-rot-hit" r="15" fill="transparent"/>
                  <circle class="gizmo-rot-bg" r="9"/>
                  <path class="gizmo-rot-icon" d="M -3.2 -1.2 A 3.8 3.8 0 1 1 -1 3.4 M -4.8 -2.8 L -3.3 -1 L -1.6 -2.5" fill="none" stroke="#0d99ff" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
                </g>
                <g class="gizmo-hud-pill" style="display: none;" transform="translate(${offX} ${by + boxH + 18 * u}) scale(${u})">
                  <rect x="-24" y="-10" width="48" height="20"/>
                  <text x="0" y="0.5">${Math.round(rot)}°</text>
                </g>
              `;

              svgEl.appendChild(gizmoG);

              const hudPill = gizmoG.querySelector('.gizmo-hud-pill');
              const hudRect = hudPill?.querySelector('rect');
              const hudText = hudPill?.querySelector('text');

              function showHud(label) {
                if (!hudPill || !hudText || !hudRect) return;
                hudPill.style.display = 'block';
                hudText.textContent = label;
                const w = Math.max(46, label.length * 7.2 + 14);
                hudRect.setAttribute('width', String(w));
                hudRect.setAttribute('x', String(-w / 2));
              }
              function hideHud() {
                if (hudPill) hudPill.style.display = 'none';
              }

              // 1. Drag to Move (with Figma Smart Center Snapping & 1:1 Zoom-Accurate Delta)
              const bindMove = (hitEl) => {
                hitEl.addEventListener('pointerdown', (e) => {
                  if (targetLayer.locked || isSpaceDown || e.button === 1) return;
                  e.stopPropagation();
                  e.preventDefault();
                  releasePanelField();
                  selectedLayerId = targetLayer.id;
                  activePart = targetLayer.part;

                  // Screen px per SVG user unit (accounts for viewBox fit + canvas zoom)
                  const ctm = svgEl.getScreenCTM();
                  const scaleX = ctm ? ctm.a : 1;
                  const scaleY = ctm ? ctm.d : 1;
                  const startX = e.clientX, startY = e.clientY;
                  const origX = targetLayer.x ?? 0.5, origY = targetLayer.y ?? 0.5;
                  const [x0, x1] = xRange(targetLayer);
                  const [y0, y1] = yRange(targetLayer);
                  let moved = false;

                  const onMove = (ev) => {
                    if (!moved && Math.hypot(ev.clientX - startX, ev.clientY - startY) < 3) return;
                    moved = true;
                    const dx = (ev.clientX - startX) / scaleX;
                    const dy = (ev.clientY - startY) / scaleY;
                    let nx = CL.clamp(origX + dx / partRect.w, x0, x1);
                    let ny = CL.clamp(origY + dy / partRect.h, y0, y1);

                    // Smart snap to center (50%)
                    const snapV = Math.abs(nx - 0.5) < 0.02;
                    const snapH = Math.abs(ny - 0.5) < 0.015;
                    if (snapV) nx = 0.5;
                    if (snapH) ny = 0.5;
                    if (guideV) guideV.style.display = snapV ? 'block' : 'none';
                    if (guideH) guideH.style.display = snapH ? 'block' : 'none';

                    targetLayer.x = nx;
                    targetLayer.y = ny;

                    const liveCx = partRect.x + nx * partRect.w;
                    const liveCy = partRect.y + ny * partRect.h;
                    const liveRot = targetLayer.rotation || 0;

                    gizmoG.setAttribute('transform', `translate(${CL.round(liveCx, 2)} ${CL.round(liveCy, 2)}) rotate(${CL.round(liveRot, 2)})`);
                    if (domLyr) {
                      domLyr.setAttribute('transform', CL.render.layerTransform(targetLayer, partRect));
                    }

                    const pctX = Math.round(nx * 100);
                    const pctY = Math.round(ny * 100);
                    showHud(`${pctX}% · ${pctY}%`);

                    const inX = document.getElementById('fgInputX');
                    const inY = document.getElementById('fgInputY');
                    if (inX) inX.value = String(pctX);
                    if (inY) inY.value = String(pctY);
                  };

                  const onUp = (ev) => {
                    if (guideV) guideV.style.display = 'none';
                    if (guideH) guideH.style.display = 'none';
                    hideHud();
                    if (!moved) return; // a plain click changes nothing
                    if (ev.forPinch) { // a second finger came down: it was not the word that was meant
                      Object.assign(targetLayer, { x: origX, y: origY });
                      render2DCanvas();
                      panelSoon();
                      return;
                    }
                    pushHistory();
                    render2DCanvas();
                    panelSoon(); // Place / X / Y follow the drag
                  };

                  CL.follow(e, onMove, onUp);
                });
              };

              const hitRect = gizmoG.querySelector('.gizmo-hit');
              if (hitRect) bindMove(hitRect);
              if (domLyr) bindMove(domLyr);

              // 2. Turned about its middle: by the handle, from just outside a corner, or by a corner pulled round it
              /** Pressed there, it turns with the pointer. side: of the corner it is held by; by: how much of the way counts (geom.pulled). */
              const turnFrom = (e, side, by = geom.pulled(e.clientX, e.clientY, 3)) => {
                selectedLayerId = targetLayer.id;
                const [screenCx, screenCy] = svgToScreen(cx, cy);
                const way = (x, y) => geom.way(x - screenCx, y - screenCy);
                const startRot = Math.round(targetLayer.rotation || 0), startWay = way(e.clientX, e.clientY);
                const point = (deg) => { document.body.style.cursor = gizmoG.style.cursor = side ? geom.spin(side, deg) : 'grabbing'; };
                gizmoG.classList.add('is-turning');
                point(startRot);

                const onRotMove = (ev) => {
                  const at = by(ev);
                  if (!at) return;
                  const deg = geom.turned(startRot, startWay, way(at.x, at.y), ev.shiftKey ? 9 : 4);
                  targetLayer.rotation = deg;
                  gizmoG.setAttribute('transform', `translate(${CL.round(cx, 2)} ${CL.round(cy, 2)}) rotate(${deg})`);
                  if (domLyr) {
                    domLyr.setAttribute('transform', CL.render.layerTransform(targetLayer, partRect));
                  }
                  point(deg);
                  showHud(`${deg}°`);

                  const rotInput = document.getElementById('fgInputRot');
                  const rotSlider = document.getElementById('studioLayerRotSlider');
                  if (rotInput) rotInput.value = String(deg);
                  if (rotSlider) setRange(rotSlider, deg);
                  document.querySelectorAll('[data-preset-deg]').forEach((btn) => {
                    btn.classList.toggle('is-active', parseInt(btn.dataset.presetDeg, 10) === deg);
                  });
                };

                const onRotUp = (ev) => {
                  hideHud();
                  if (ev.forPinch) targetLayer.rotation = startRot;
                  gizmoG.classList.remove('is-turning');
                  document.body.style.cursor = gizmoG.style.cursor = '';
                  if (ev.forPinch) { render2DCanvas(); panelSoon(); return; }
                  if (Math.round(targetLayer.rotation || 0) === startRot) return; // a plain click changes nothing
                  pushHistory();
                  render2DCanvas();
                  renderStepPanel();
                };

                CL.follow(e, onRotMove, onRotUp);
              };
              gizmoG.querySelectorAll('.gizmo-rot-handle, .gizmo-turn').forEach((el) => el.addEventListener('pointerdown', (e) => {
                if (targetLayer.locked || isSpaceDown || e.button === 1) return;
                e.stopPropagation();
                e.preventDefault();
                // another layer under it, outside this one's frame: that one is meant
                const next = el.dataset.side && document.elementsFromPoint(e.clientX, e.clientY).map((n) => n.closest('[data-layer]')).find((n) => n && n !== domLyr);
                if (next) { next.dispatchEvent(new PointerEvent('pointerdown', e)); return; }
                releasePanelField();
                turnFrom(e, el.dataset.side);
              }));

              // 3. A corner or an edge pulled: text and logo get larger or smaller about their middle
              gizmoG.querySelectorAll('.gizmo-corner-wrap, .gizmo-edge').forEach((cornerEl) => {
                cornerEl.addEventListener('pointerdown', (e) => {
                  if (targetLayer.locked) return;
                  e.stopPropagation();
                  e.preventDefault();
                  releasePanelField();
                  selectedLayerId = targetLayer.id;

                  const [screenCx, screenCy] = svgToScreen(cx, cy);

                  const { side } = cornerEl.dataset, { reach } = pull(side);
                  const startDist = Math.max(12, reach(e.clientX - screenCx, e.clientY - screenCy)), by = geom.pulled(e.clientX, e.clientY, 5);
                  let open = side.length === 2; // the first px tell if a corner sizes or turns
                  const origSize = targetLayer.type === 'text'
                    ? (targetLayer.text.size || 12)
                    : targetLayer.type === 'image'
                      ? (targetLayer.image.w || 40)
                      : (targetLayer.shape.w || 24);
                  const origRatio = targetLayer.type === 'image'
                    ? imgRatio(targetLayer.image)
                    : 1;

                  const onScaleMove = (ev) => {
                    const at = by(ev);
                    if (!at) return;
                    if (open && geom.turns(e.clientX - screenCx, e.clientY - screenCy, at.dx, at.dy)) { release(); turnFrom(e, side, by); return; }
                    open = false;
                    const curDist = Math.max(8, reach(at.x - screenCx, at.y - screenCy));
                    const factor = curDist / startDist;
                    let hudVal = null;

                    if (targetLayer.type === 'text') {
                      const nextSz = CL.clamp(Math.round(origSize * factor), 8, 100);
                      if (nextSz !== targetLayer.text.size) {
                        targetLayer.text.size = nextSz;
                        delete targetLayer.fit;
                        targetLayer.free = true; // sized by hand: no auto-fit, may fill the print band
                        const szIn = document.getElementById('fgInputSize');
                        const szSl = document.getElementById('studioLayerSizeSlider');
                        if (szIn) szIn.value = String(nextSz);
                        if (szSl) szSl.value = String(nextSz);
                        render2DCanvas();
                      }
                      hudVal = `${nextSz}px`;
                    } else if (targetLayer.type === 'image' || targetLayer.type === 'shape') {
                      const isImage = targetLayer.type === 'image', art = targetLayer[targetLayer.type];
                      const nextW = CL.clamp(Math.round(origSize * factor), isImage ? 14 : 12, isImage ? 190 : 90);
                      if (nextW !== art.w) {
                        art.w = nextW;
                        delete targetLayer.fit;
                        targetLayer.free = true; // sized by hand: no auto-fit, may fill the print band
                        if (isImage) art.h = nextW * origRatio;
                        else if (art.kind !== 'line') art.h = nextW;
                        const wIn = document.getElementById('fgInputGraphicW');
                        if (wIn) wIn.value = String(nextW);
                        render2DCanvas();
                      }
                      hudVal = `${nextW}px`;
                    }

                    if (hudVal) {
                      const livePill = holder.querySelector('.gizmo-hud-pill');
                      const liveText = livePill?.querySelector('text');
                      const liveRect = livePill?.querySelector('rect');
                      if (livePill && liveText && liveRect) {
                        livePill.style.display = 'block';
                        liveText.textContent = hudVal;
                        const w = Math.max(46, hudVal.length * 7.2 + 14);
                        liveRect.setAttribute('width', String(w));
                        liveRect.setAttribute('x', String(-w / 2));
                      }
                    }
                  };

                  const sizeNow = () => JSON.stringify(targetLayer[targetLayer.type]);
                  const startSize = sizeNow();
                  const onScaleUp = (ev) => {
                    if (ev.forPinch && sizeNow() !== startSize) { targetLayer[targetLayer.type] = JSON.parse(startSize); panelSoon(); }
                    if (sizeNow() === startSize) { render2DCanvas(); return; } // a plain click changes nothing
                    pushHistory();
                    render2DCanvas();
                    renderStepPanel();
                  };

                  const release = CL.follow(e, onScaleMove, onScaleUp);
                });
              });
            }
          }

          // Pressing a layer selects it and starts moving it in the same gesture
          const layerEls = [...svgEl.querySelectorAll('[data-layer]')];
          const inkBoxes = layerEls.map((el) => { try { return el.getBBox(); } catch (err) { return null; } }); // all of them before any is changed
          layerEls.forEach((el, i) => {
            const lid = el.getAttribute('data-layer');
            // the whole text block can be grabbed, not only the thin strokes
            const bb = inkBoxes[i];
            if (bb) {
              const hit = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
              ['x', 'y', 'width', 'height'].forEach((k) => hit.setAttribute(k, bb[k]));
              hit.setAttribute('fill', 'transparent');
              el.prepend(hit);
            }
            el.addEventListener('pointerdown', (e) => {
              if (isSpaceDown || e.button !== 0) return;
              if (!deselected && lid === selectedLayerId && targetLayer) return; // its own move handler runs
              const lyr = design.layers.find((l) => l.id === lid);
              if (!lyr) return;
              e.preventDefault();
              e.stopPropagation();
              releasePanelField();
              const other = lid !== selectedLayerId;
              deselected = false;
              selectedLayerId = lid;
              activePart = lyr.part;
              syncPartChips();
              const step = STEPS.findIndex((x) => x.id === (lyr.type === 'text' ? 'text' : 'graphics')); // only the lipstick has layers to press
              // the panel is not drawn under a hand that is about to move the word: a phone stood still as the drag began
              if (activeStepIdx !== step) goToStep(step, boxSide, handRests);
              else {
                render2DCanvas();
                if (other) panelSoon(handRests);
              }
              // hand the press over to the fresh blue frame so the drag goes on
              const grip = holder.querySelector('.cl-transform-gizmo .gizmo-hit');
              if (grip) grip.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: e.clientX, clientY: e.clientY, button: 0, pointerId: e.pointerId, pointerType: e.pointerType }));
            });
          });

          if (stood) glideLayers(svgEl, stood);
          if (activeView === '3d') show3D(fadeThis && !other); else follow3D();
          if (boxShown()) drawBox(fadeThis);
          drawWhenFacesReady();
        }

        /* ==========================================================
           12. Panel: the step header, body and footer
           ========================================================== */
        // A choice redraws the panel; the focused control is found again in the new one by what it is
        // (tag, role, label), not by its on/off state, so keyboard users keep their place
        const FOCUSABLE = 'button, a[href], input, select, textarea, summary, [tabindex]:not([tabindex="-1"])';
        const focusKey = (el) => [el.tagName, el.getAttribute('role') || '', el.type || '',
          el.getAttribute('aria-label') || el.title || el.textContent.trim().slice(0, 40)].join('|');
        const focusables = () => [...stepBody.querySelectorAll(FOCUSABLE)].filter((x) => !x.disabled && !x.closest('[hidden], [inert]'));
        function focusMark() {
          const ae = document.activeElement;
          if (!ae || ae === stepBody || !stepBody.contains(ae)) return null;
          const all = focusables(), key = focusKey(ae);
          const text = ae.matches('input[type="text"], input:not([type]), textarea');
          // a text of the Type step keeps the place in it too (a press into its field draws the panel again)
          return { key, nth: all.filter((x) => focusKey(x) === key).indexOf(ae), pos: all.indexOf(ae), text, row: !!ae.closest('.text-row'), value: text ? ae.value : '', sel: text ? [ae.selectionStart, ae.selectionEnd] : null };
        }
        let refocusing = false; // focus is being put back, not moved by the customer
        function focusBack(m) {
          const all = focusables();
          const same = all.filter((x) => focusKey(x) === m.key);
          // the fields of the Type step are all alike: the one of the text the panel is about
          const el = (m.row && stepBody.querySelector('.text-row.is-active .fg-text-input')) || same[Math.max(m.nth, 0)] || same[0] || all[Math.min(Math.max(m.pos, 0), all.length - 1)];
          if (!el) return;
          refocusing = true;
          try { el.focus({ preventScroll: true }); } finally { refocusing = false; }
          if (!m.text || !el.setSelectionRange) return;
          if (m.row && el.value === m.value) el.setSelectionRange(m.sel[0], m.sel[1]);
          else el.setSelectionRange(el.value.length, el.value.length);
        }

        let placeFonts = null; // the step just built has a list of fonts to bring to its place
        /** The row of photos covers it (the shapes; the sizes of a box on its own). */
        const noPanel = () => stepId() === 'shape' || (stepId() === 'box-size' && boxFirst());
        function renderStepPanel() {
          redrawn++;
          const step = steps()[activeStepIdx];
          if (noPanel()) { shownStep = 'shape'; return; }
          // a glide cut short by a step / part switch lands home and is kept as one undo step
          // (after Undo/Redo the knob's part is no longer in the design, so nothing is written)
          if (settleGlide) { const settle = settleGlide; settleGlide = null; if (settle()) pushHistory(); }

          const TITLES = {
            colors: t('ui.chooseColor'),
            text: t('ui.addText'),
            graphics: t('ui.addLogo'),
            box: t('box.title'),
          };
          BOX_STEPS.forEach((s) => { TITLES[s.id] = `${t('box.title')} · ${stepLabel(s)}`; });

          stepHeader.innerHTML = '';
          stepHeader.append(CL.h('h1.sr-only', { text: TITLES[step.id] }));

          // Same step again (a choice was made): swap the content in place — no fade, same scroll position
          const same = shownStep === step.id, uncovered = shownStep === 'shape'; // the row of photos is still fading off it
          const keepScroll = same ? stepBody.scrollTop : 0;
          shownStep = step.id;
          const keepFocus = same ? focusMark() : null;
          const wasBlend = same && step.id === 'colors' ? blendSnap() : null;
          // the fonts of step 03 stay where they are, with the rest made again round them: 60 rows and their letters laid out
          // once more held a phone at every font picked
          const { section } = fontsAt.text, stays = same && step.id === 'text' && section;
          [...stepBody.childNodes].forEach((n) => { if (n !== stays) n.remove(); });
          if (step.id === 'colors') buildColorStep();
          else if (step.id === 'text') buildTextStep();
          else if (step.id === 'graphics') buildLogoStep();
          else buildBoxStep();
          // the switches change the panel: first. What only measures it comes after, so it is laid out once
          CL.slidePills();
          if (placeFonts) { placeFonts(); placeFonts = null; }
          if (keepScroll || stepBody.scrollTop) stepBody.scrollTop = keepScroll;
          stepBody.classList.toggle('is-still', same || !!CL.flight.landed() || panelIn(uncovered ? 190 : 0)); // else its sections fade in (CSS). (Behind a room that opens it is simply there)
          if (keepFocus) focusBack(keepFocus);
          blendPlay(wasBlend); // Undo / Redo of a swap: the two colours travel back

          // Clean Footer Navigation
          stepFooter.innerHTML = '';
          // Back always exists: on the first step it leaves the Studio like the link at the top, on the box's first one
          // it goes to the lipstick (or to where the box was opened from)
          const before = () => (!boxSide || boxFirst() ? topbar.querySelector('.studio-back-link').click() : goToStep(BOX_AT - 1, false));
          const backBtn = CL.h('button.btn.btn-second', {
            html: CL.icon('arrowLeft'),
            'aria-label': t('common.back'),
            onclick: () => (activeStepIdx > 0 ? pressStep(activeStepIdx - 1) : before()),
          });

          let nextBtn;
          if (activeStepIdx < steps().length - 1) {
            nextBtn = CL.h('button.btn.btn-second.studio-next-btn', {
              html: `<span>${t('common.next')}</span>`,
              onclick: () => pressStep(activeStepIdx + 1),
            });
          } else {
            nextBtn = CL.h('button.btn.btn-second.studio-next-btn', {
              html: CL.icon('download') + `<span>${t('ui.exportDesign')}</span>`,
              onclick: async () => { await saveNow(); openExport(); },
            });
          }

          if (backBtn) stepFooter.append(backBtn);
          stepFooter.append(nextBtn);
        }

        /* ==========================================================
           12b. Step 01 · Shape: this lipstick in all twelve shapes, a row of photos over the stage and the panel
           (js/components/shape-carousel.js, js/studio/shape-photos.js). Colours, text, logo and box stay.
           ========================================================== */
        // the row shows the customer's own lipstick in every shape and never the empty containers: a shape whose
        // photo is still to come is not there yet (the one in the middle keeps its paper), and the ones beside the
        // middle come out with their photos (wait: on a visit's first seconds those are still being taken)
        const shapes = CL.shapeCarousel({ onPick: (id) => pickShape(id), onNext: () => goToStep(COLOUR_AT), live: true, wait: 1600 });
        shapes.el.classList.add('is-bare', 'is-own');
        workspace.append(shapes.el);
        /** Something on the stage is moving by itself, or is on its way to or from a row of photos, or a window lies over it: no photo
         *  is taken meanwhile. */
        let rowComing = false; // step 01 was pressed and its row is not up yet: the lipstick stands up, or is about to go
        const stageBusy = () => CL.Preview3D.hold || rowComing || canvasContainer.classList.contains('is-turning') || !!workspace.querySelector('.is-zooming, .box-stage.is-moving, .shape-step.is-carried');
        const photos = CL.studio.shapePhotos({
          // lettering on a clear body with lip colour in it is seen straight on: from the side it slips off the colour
          wear: (id) => ({ design: Object.assign(CL.clone(design), { model: id, layers: fitArt(id) }), front: lipShows() && design.layers.some((l) => l.part === 'base') }),
          show: shapes.photo, order: () => shapes.order(design.model), still: shapes.still, waits: shapes.waits, stock: () => null,
          busy: () => stageBusy() || (!CL.photoBooth.away && tubePills.firstElementChild.matches(':hover')), // one the page takes would hold up the press that is about to come
        });
        /** Tells the photos how the lipstick looks now. */
        function syncPhotos() { readArt(); return photos.want(JSON.stringify([design.parts, ownArt])); }
        /** Shows the row in its step, with the design's shape in the middle, and hides it in the others. The lipstick
         *  goes over from the stage and comes back to it (`carry`), without a cut: it is the 3D view's own lipstick
         *  that goes (onStage), so the 2D drawing stands up first (switchView) and lies down again once it is back.
         *  The stage's own is hidden while it is in the row, and the 3D view rests while it is covered. */
        let covered = false, shapesUp = false, shapeTurn = 0, wasFlat = false, rise = false; // the step is the row's; the row is up; counts its comings and goings; it came from the drawing; 3D was pressed on its way back
        /** The lipstick stands in the 3D view, at rest: not turning out of the drawing or into it, nor being built. */
        const stands = () => { const v = preview3DInstance; return activeView === '3d' && !boxShown() && !!v && v.ok && !!v._tube && !v._building && v.stood === 1 && !v._turn && !canvasContainer.classList.contains('is-turning'); };
        async function syncShapes(carry) {
          const on = stepId() === 'shape';
          if (unfaint) unfaint();
          underRow();
          if (on) syncPhotos();
          if (on === covered) { if (on && shapesUp) shapes.open(design.model); return; }
          covered = on;
          rise = false;
          const mine = ++shapeTurn, mineStill = () => mine === shapeTurn && root.isConnected;
          const go = !!carry && !boxShown() && !matchMedia('(prefers-reduced-motion: reduce)').matches;
          rowComing = on && go; // no photo holds the way there up, nor comes between the turn and the way
          if (on && go && activeView === '2d') {
            if (!(preview3DInstance && preview3DInstance.learnt)) { // pressed in the Studio's first moments: the 3D view is nearly there
              hurry3D = true;
              await Promise.race([warmed3D, new Promise((r) => setTimeout(r, window.THREE ? 900 : 300))]);
              if (!mineStill()) return;
            }
            await lift(mineStill); // straight from the drawing to its photo
          }
          if (!mineStill()) return;
          if (on && go && activeView === '3d' && !stands()) { // still on its way up out of the drawing: to the end
            const up = () => stands() || activeView !== '3d';
            await until(up, 2400);
            if (!up() && canvasContainer.classList.contains('is-turning')) await until(up, 1500);
            if (!mineStill()) return;
          }
          // turned away in 3D: it comes round to its photo's pose where it stands, and goes over from there
          if (on && go && stands() && !preview3DInstance.foldK && !(await facePhoto(mineStill))) return;
          if (!on) {
            if (!shapesUp) { // left before the row was up: the lipstick is still on the stage, and lies down again
              if (wasFlat && activeView === '3d' && !boxShown()) switchView('2d', true);
              wasFlat = false;
              return;
            }
            const view = preview3DInstance;
            if (activeView === '3d' && view && view._building) { // the tube of a shape just picked: the lipstick goes to it, as soon as it stands there
              await Promise.race([view._built, new Promise((r) => setTimeout(r, 700))]);
              if (!mineStill()) return;
            }
            if (go && activeView === '2d') await lift(mineStill); // it went as a drawing (drawn)
            if (!mineStill()) return;
          }
          const stage = !go ? null : activeView === '2d' && !boxShown() ? drawn() : onStage(on);
          if (stage) awayFromStage(true);
          else if (preview3DInstance) preview3DInstance.paused = true;
          shapesUp = on;
          if (on) { shapes.open(design.model, stage); rowComing = false; return; }
          // back on the stage it is free again, and lies down into the drawing it came from: that begins as it
          // arrives (a stage that says when it is near), so the one runs into the other without a stop
          let freed = false;
          const free = () => {
            if (freed || covered) return;
            freed = true;
            if (stage && stage.folds) { stage.lie(); wasFlat = false; awayFromStage(false); if (rise) switchView('3d'); return; }
            awayFromStage(false);
            if (preview3DInstance) preview3DInstance.shotFree();
            if (wasFlat && !rise && activeView === '3d' && !boxShown()) switchView('2d', true);
            wasFlat = false;
          };
          if (stage && stage.fly && !stage.folds) stage.near = () => { if (mineStill()) { stage.freed(); free(); } };
          shapes.close(stage, free);
        }
        /** The 2D drawing becomes the lipstick itself without a change to be seen: the 3D view lies flat exactly under it
         *  (Preview3D.shotLies), and rises only on its way to the row (onStage). Not if the 3D view is not ready. */
        async function lift(wanted) {
          const view = preview3DInstance, host = document.getElementById('preview3dHost');
          const can = () => wanted() && view === preview3DInstance && activeView === '2d' && !boxShown() && view.ok && view.learnt && !view._turn;
          if (!view || !can()) return;
          show3D(false); // built again only if the design has changed since
          while (view._building) await view._built;
          if (can()) await met3D(view);
          if (!can() || !view._tube) return;
          viewSeq++;
          activeView = '3d';
          wasFlat = true;
          canvasContainer.classList.add('is-swapping');
          canvasContainer.classList.add('is-3d');
          host.classList.remove('is-flat');
          host.style.display = 'block';
          view.renderer.domElement.style.opacity = ''; // unseen since it last turned into the drawing (switchView)
          view.shotLies(shotPose());
        }
        /** Hides the stage's own lipstick, or shows it, in one step (their fades are for the box). */
        function awayFromStage(on) {
          if (!on) stageControls('');
          canvasContainer.classList.add('is-swapping');
          canvasContainer.classList.toggle('is-away', on);
          void canvasContainer.offsetWidth;
          canvasContainer.classList.remove('is-swapping');
          if (preview3DInstance) preview3DInstance.paused = on || boxShown() || activeView !== '3d';
        }
        /** The buttons over the stage fade with the way, above the lipstick (CSS: .is-away). */
        const stageControls = (v) => [canvasTop, helpBtn, document.getElementById('canvasFloatingControls')].forEach((n) => { n.style.opacity = v; });
        /** How the photo of step 01 sees the lipstick in its shape: that photo's camera (CL.shotPose). */
        const shotPose = () => { const shot = photos.shot(design.model); return CL.shotPose(shot.design, shot.opts); };
        let facing = 0, stages = 0; // counts the turns of facePhoto, and the stages made (onStage): only the last one tidies up
        /** Turns the lipstick on the stage as its photo shows it, in the start framing. Resolves true when it is about
         *  half way round (sooner if it has not far to turn): it sets off then and turns to the end as it goes, so the
         *  one runs into the other. Left meanwhile, it turns back: false. */
        async function facePhoto(wanted) {
          const view = preview3DInstance, me = ++facing;
          view.shotAt(shotPose());
          const far = Math.abs(view._shot.yaw - view.rotY), ms = 300 + 420 * Math.min(1, far / Math.PI), go = 0.5 * Math.min(1, far);
          for (let last = 0; ;) {
            const ts = await new Promise((r) => requestAnimationFrame(r));
            if (me !== facing || view !== preview3DInstance || !root.isConnected) return false;
            const way = wanted() ? 1 : -1;
            view.shotK = CL.clamp(view.shotK + (way * (last ? Math.min(34, ts - last) : 0)) / ms, 0, 1);
            view._dirty = true;
            last = ts;
            if (way > 0 && view.shotK >= go) return true;
            if (way < 0 && !view.shotK) { view._shot = null; return false; }
          }
        }
        /** The 3D view's picture is on its way over the row (CSS: .is-flying), or lies in its own place again; in one step. */
        function flying(on) {
          if (on === canvasContainer.classList.contains('is-flying')) return;
          const host = document.getElementById('preview3dHost');
          canvasContainer.classList.add('is-swapping');
          canvasContainer.classList.toggle('is-flying', on);
          if (!on) host.style.transform = host.style.opacity = host.style.clipPath = '';
          void canvasContainer.offsetWidth;
          canvasContainer.classList.remove('is-swapping');
        }
        /** The 2D drawing as it stands on the stage, to go to its photo or to come back from it as a picture: while the
         *  3D view is not ready (just after the Studio has opened), or where there is none. */
        function drawn() {
          const svg = document.querySelector('#canvasSvgHolder svg.canvas-svg-root:not(.canvas-ghost)');
          if (!svg) return null;
          const { SCENE } = CL.models, tube = CL.models.getModel(design.model), h = tube.h * tube.scale, m = svg.getScreenCTM();
          const o = shapes.el.getBoundingClientRect(), b = svg.getBoundingClientRect(), c = canvasContainer.getBoundingClientRect(), node = svg.cloneNode(true);
          node.querySelectorAll('[data-gizmo-layer]').forEach((n) => n.remove());
          node.style.cssText = `position:absolute;left:${b.left - o.left}px;top:${b.top - o.top}px;width:${b.width}px;height:${b.height}px;transform:none;overflow:visible`;
          const y = m.d * (SCENE.ground - h / 2) + m.f, tall = m.d * h, out = y - tall / 2 < c.top || y + tall / 2 > c.bottom;
          return { node, x: m.a * SCENE.cx + m.e - o.left, y: y - o.top, h: tall, over: stageControls, cut: out ? [c.left - o.left, c.top - o.top, c.right - o.left, c.bottom - o.top] : null };
        }
        /** The lipstick itself, to go to its photo or to come back from it (shape-carousel.js, a stage with `fly`):
         *  the 3D view's own picture is moved and scaled over the row with the way, and meanwhile the view turns the
         *  lipstick as its photo shows it, through the photo's own camera (Preview3D.shotAt). So the one lies on the
         *  other to the pixel when the photo takes over, and nothing is seen twice. `out`: it leaves the stage (else
         *  it comes back to it). Null unless it stands in the 3D view at rest. */
        function onStage(out) {
          if (!stands()) return null;
          const view = preview3DInstance, host = document.getElementById('preview3dHost'), src = view.renderer.domElement;
          const lite = document.documentElement.classList.contains('is-lite'); // drawn by the CPU: every other frame
          flying(false); // measured where it lies by itself
          const o = shapes.el.getBoundingClientRect(), r = host.getBoundingClientRect(), left = r.left - o.left, top = r.top - o.top;
          /** Where the view shows it now: its middle and its height, px from the view's corner. */
          const seen = () => {
            const [a, b] = [0, CL.Preview3D.internals.TUBE_H].map((y) => new THREE.Vector3(0, y, 0).project(view.camera));
            return { x: ((a.x + b.x + 2) / 4) * r.width, y: ((2 - a.y - b.y) / 4) * r.height, h: ((b.y - a.y) / 2) * r.height };
          };
          // between the row and the 2D drawing it folds flat on the way, or rises: it leaves as the drawing (lift), or is the
          // drawing when it arrives. One zoomed or dragged out of the stage is seen through the stage's window there (cut),
          // which opens as it goes, but for its top: the top bar is there. (Enlarged beyond four stages it is come back to in 3D and folded there, switchView)
          const vp = document.getElementById('canvasViewport'), wall = document.getElementById('studioWall'), fc = document.getElementById('canvasFloatingControls');
          const soft = (v, a, b) => { const t = CL.clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
          let flat = null, ox = 0, oy = 0;
          /** The drawing under the row, ready and unseen; or away again. */
          const lay = (there) => {
            vp.style.display = there ? 'block' : 'none';
            vp.style.opacity = wall.style.opacity = there ? 0 : '';
            vp.style.translate = vp.style.scale = '';
            fc.style.display = there ? 'flex' : 'none';
            fc.classList.toggle('is-dim', !there);
          };
          const me = ++stages;
          let cut = false;
          if (wasFlat && (!out || view.foldK)) {
            lay(true);
            flat = flatPlace(host);
            ox = vp.offsetLeft + vp.offsetWidth / 2 - r.width / 2;
            oy = vp.offsetTop + vp.offsetHeight / 2 - r.height / 2;
            cut = Math.abs(flat.y) + flat.h / 2 > r.height / 2 || Math.abs(flat.x) + flat.h / 4 > r.width / 2;
            if (!out && flat.h > r.height * 4) { lay(false); flat = null; }
            else syncViewToggle('2d');
          }
          const folded = view.foldK; // turned round on its way back: it stands up again as it goes
          let from = 0;
          const draw = (k) => { view.shotK = k; view._aim(); view.renderer.render(view.scene, view.camera); };
          let k = view.shotK, frames = 0, off = false, own = false; // k 1: it stands as in its photo already (it was in the row)
          view.shotAt(shotPose());
          // the further it has to turn, the longer it takes; on the way back it is there well before the stage is
          const ms = out ? 340 + 360 * Math.min(1, Math.abs(view._shot.yaw - view.rotY) / Math.PI) : 260;
          draw(1);
          const back = seen(); // where it stands when it is back on the stage
          draw(k);
          const at = flat ? { x: r.width / 2 + flat.x, y: r.height / 2 + flat.y, h: flat.h } : out ? seen() : back;
          return {
            folds: !!flat && !out,
            x: left + at.x, y: top + at.y, h: at.h, over: stageControls,
            fly({ x, y, h, o: shown, dt, z }) {
              if (off) return true;
              let fresh = false; // it is to be drawn again
              if (flat || (folded && view.foldK)) {
                if (!from) from = z || 1;
                view.foldK = flat ? soft(z, 0.2, 0.9) : z < 0.02 ? 0 : folded * soft(z, 0, from);
                fresh = true;
              }
              // its shadow stays behind: gone soon after it leaves the floor, there again as it comes down. The drawing has none
              const dark = flat ? 0 : CL.round(soft(z, 0.45, 1), 3);
              if (view.shade !== dark) { view.shade = dark; fresh = true; }
              if (k < 1 && dt && !own) {
                k = Math.min(1, k + (dt * 1000) / ms);
                fresh = true;
              }
              if (fresh && !own && (!lite || k !== view.shotK && k === 1 || frames++ % 2 === 0)) draw(k);
              const now = own ? back : seen(), s = h / now.h; // (the view moves by itself again: from where it stood)
              flying(true);
              host.style.transform = `translate(${CL.round(x - left - now.x * s, 2)}px, ${CL.round(y - top - now.y * s, 2)}px) scale(${CL.round(s, 4)})`;
              host.style.opacity = flat ? shown * (1 - soft(z, 0.95, 0.99)) : shown;
              if (cut) {
                const e = (1 - soft(z, 0.75, 1)) * o.width, tx = x - left - now.x * s, ty = y - top - now.y * s;
                host.style.clipPath = `inset(${[-ty / s, r.width - (r.width + e - tx) / s, r.height - (r.height + e - ty) / s, (-e - tx) / s].map((v) => `${CL.round(v, 1)}px`).join(' ')})`;
              }
              if (flat) { // the drawing comes up under it, at every frame where the lipstick is and as large; then that goes
                const s2 = h / flat.h;
                vp.style.opacity = CL.round(soft(z, 0.88, 0.95), 3);
                vp.style.translate = `${CL.round(x - left - r.width / 2 - ox - s2 * (flat.x - ox), 2)}px ${CL.round(y - top - r.height / 2 - oy - s2 * (flat.y - oy), 2)}px`;
                vp.style.scale = CL.round(s2, 4);
              }
              return k === 1 && view.shotK === 1 && !view.foldK;
            },
            /** Its picture as it stands on its card, for the row to keep (the view itself goes back to its place). */
            land() {
              const copy = CL.h('canvas', { width: src.width, height: src.height }), now = seen();
              copy.getContext('2d').drawImage(src, 0, 0);
              copy.style.cssText = `position:absolute;left:${left}px;top:${top}px;width:${r.width}px;height:${r.height}px`;
              return { node: copy, x: left + now.x, y: top + now.y, h: now.h };
            },
            rest() { off = true; view.shade = 1; view._dirty = true; flying(false); if (flat && me === stages) { lay(false); syncViewToggle(); } },
            /** Back on the stage, it is the 2D drawing from here on. */
            lie() {
              viewSeq++;
              activeView = '2d';
              canvasContainer.classList.add('is-swapping');
              canvasContainer.classList.remove('is-3d', 'is-turning');
              lay(true);
              vp.style.opacity = wall.style.opacity = '';
              host.classList.add('is-flat');
              host.style.display = 'none';
              view.shotFlat(flat);
              syncViewToggle();
              syncPartChips();
            },
            /** The view is its own again before the way is quite over (syncShapes): what is left of the way is laid over it. */
            freed() { own = true; },
          };
        }
        // the lettering and logos as the customer left them, and on which shape: every shape tried after that is
        // fitted from these, so going through the row and back changes nothing
        let ownArt = null;
        const lipShows = () => { const b = design.parts.base; return !!(b && b.product && b.product.color && CL.render.isClear(b)); };
        const fitArt = (id) => CL.clone(ownArt.layers).map((l) => (id === ownArt.from ? l : geom.refit(ownArt.from, id, l, lipShows())));
        /** Reads them again if they were changed since. */
        function readArt() {
          if (!ownArt || JSON.stringify(fitArt(design.model)) !== JSON.stringify(design.layers)) ownArt = { from: design.model, layers: CL.clone(design.layers) };
        }
        /** box: picked as the size of a box on its own, which the design stays. */
        function pickShape(id, box) {
          if (id === design.model) return;
          readArt();
          const was = CL.models.getModel(design.model).name, now = CL.models.getModel(id).name;
          design.layers = fitArt(id);
          design.model = id;
          if (!box) delete design.focus; // on to the lipstick, not its box
          // an Archive design is named after its shape too: "Champagne Toast (CL-SS01)"
          if (design.name && design.name.includes(`(${was})`)) titleInput.value = design.name = design.name.replace(`(${was})`, `(${now})`);
          pushHistory();
          render2DCanvas();
        }

        /* ==========================================================
           12c. A box on its own · Size (step 01 of a Packaging card of the Archive): the box in the twelve sizes, the
           same row of photos over the whole workspace (its own artwork and the print template are under its logo,
           step 04). The box is carried between the stage and its photo as the lipstick is. A box that goes with a
           lipstick has that lipstick's size, and no row. An Archive box's drawing is laid out for each size (CL.box.of).
           ========================================================== */
        const sizes = CL.shapeCarousel({
          onPick: (id) => pickShape(id, true), onNext: () => goToStep(1), label: t('ui.size'),
          caption: (m) => [CL.models.sizeLabel(CL.box.layout(m.id)), m.name], tall: (m) => CL.box.layout(m.id).h, live: true, wait: 900,
        });
        sizes.el.classList.add('is-bare'); // a size whose photo is still to come shows nothing, not an empty card
        workspace.append(sizes.el);
        const tallestBox = Math.max(...CL.models.MODELS.map((m) => CL.box.layout(m.id).h));
        const boxPhotos = CL.studio.shapePhotos({
          show: sizes.photo, order: () => sizes.order(design.model), still: sizes.still, busy: stageBusy,
          stock: () => null, kind: () => 'box', live: true,
          camera: async (w, h, card) => {
            const booth = await CL.studio.boxBooth(w, h, card);
            return { shoot: (id) => booth.shoot(CL.box.of(Object.assign({}, design, { model: id })), id, { k: (CL.shapeCarousel.TALL * h) / tallestBox }), dispose: booth.dispose };
          },
        });
        /** Tells the photos how the box looks now, whatever its size. */
        function syncBoxPhotos() {
          if (!design.box) return Promise.resolve();
          const logos = design.layers.filter((l) => l.type === 'image' && l.visible !== false).map((l) => [l.part, l.image.src.length, l.image.src.slice(-32)]);
          return boxPhotos.want(JSON.stringify([design.box, logos]));
        }
        let sized = false, rowUp = false, turn = 0; // the step is the row's; the row is up; counts its comings and goings
        const sizeOn = () => boxShown() && boxFirst() && stepId() === 'box-size';
        const until = (ok, ms) => new Promise((done) => { const t0 = performance.now(); (function look() { if (ok() || performance.now() - t0 > ms) done(); else setTimeout(look, 30); })(); });
        /** A row of photos covers the workspace: what is under it rests. Said once the row is there, of a panel emptied first (it is
         *  made anew on the way back): the browser styles again all that is inside, and a phone stood still for it at the press. */
        let under = 0;
        function underRow() {
          const on = stepId() === 'shape' || sizeOn();
          const say = () => {
            if (on && !shapesUp && !rowUp) { under = setTimeout(say, 300); return; }
            if (on) stepBody.replaceChildren();
            canvasContainer.inert = studioPanel.inert = on;
          };
          clearTimeout(under);
          if (on) under = setTimeout(say, 1100); else say();
        }
        async function syncSizes(carry) {
          const on = sizeOn();
          underRow();
          if (on) syncBoxPhotos();
          if (on === sized) { if (on && rowUp) sizes.open(design.model); return; }
          sized = on;
          const mine = ++turn, mineStill = () => mine === turn && root.isConnected;
          if (on && carry && boxStage && !boxStage.standing) {
            // the flat sheet folds up first, a box turned away comes round: then it goes over to its photo
            if (boxView !== '3d') switchView('3d'); else boxStage.reset();
            await until(() => boxStage.standing, 1600);
            if (!mineStill()) return;
          }
          if (!on) {
            if (!rowUp) return; // left before the row was up
            if (carry && boxStage && !boxStage.fresh) { // the box in a size just picked: it goes over as soon as it stands there
              await until(() => boxStage.fresh, 500);
              if (!mineStill()) return;
            }
          }
          const stage = carry && boxShown() && boxStage ? boxOnStage() : null;
          if (stage) awayFromStage(true);
          rowUp = on;
          if (on) sizes.open(design.model, stage); else sizes.close(stage, () => { if (!sized) awayFromStage(false); });
        }
        /** The box as the stage shows it (shape-carousel.js, `stage`). Null unless it stands there at rest, as first seen. */
        function boxOnStage() {
          const shot = boxStage.shot();
          if (!shot) return null;
          const o = sizes.el.getBoundingClientRect(), r = boxStage.el.getBoundingClientRect();
          shot.node.style.cssText = `position:absolute;left:${r.left - o.left}px;top:${r.top - o.top}px;width:${r.width}px;height:${r.height}px`;
          return { node: shot.node, x: r.left - o.left + shot.x, y: r.top - o.top + shot.y, h: shot.h, over: stageControls };
        }

        /* ==========================================================
           13. Step 02 · Colour: parts, surfaces, Pantone colours, lip colour blend
           ========================================================== */
        // Which colour of a 2-colour surface the palette edits (kept across panel re-renders)
        let colorSlot = 0;
        // last tap on a knob of the blend bar, for a double tap (see knobEl in blendSlider)
        let lastKnobTap = { k: -1, t: 0 };
        // the blend bar's settle(): puts any knob still gliding home at its target (see blendSlider)
        let settleGlide = null;
        // the six looks people pick most: clear tint, classic red, black luxe, nude, cocoa nude, all white
        const COMBOS = ['cherry-jelly', 'red-cap', 'noir-cherry', 'soft-bun', 'cocoa-milk', 'porcelain-rose'];
        const comboCache = new Map(); // the pairing thumbnails, see buildColorStep
        const isGradientSurface = (s) => s === 'solid-gradient' || s === 'clear-gradient';
        const stopEntry = (s) => CL.pantone.of({ color: s.c, pantone: s.pantone });

        // Smooth re-draw of the panel: note where each [data-flip] piece stands, draw again, then
        // let the pieces that stayed glide from their old place and the new ones fade in.
        function flipSnap() {
          const m = new Map();
          stepBody.querySelectorAll('[data-flip]').forEach((el) => m.set(el.dataset.flip, el.getBoundingClientRect()));
          return m;
        }
        function flipPlay(snap) {
          if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
          const move = CL.curve('move'), out = CL.curve('out');
          stepBody.querySelectorAll('[data-flip]').forEach((el) => {
            const was = snap.get(el.dataset.flip);
            const now = el.getBoundingClientRect();
            if (!now.height) return;
            if (was && was.height) {
              const dy = was.top - now.top;
              if (Math.abs(dy) > 0.5) el.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 440, easing: move });
            } else {
              el.animate([{ opacity: 0, transform: 'translateY(-8px) scale(0.98)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: 120, easing: out, fill: 'backwards' });
            }
          });
        }

        // The two ends of a gradient changing places (the swap button, or Undo / Redo of it). The two
        // cards travel to each other's place, the one coming down in front of the one going up; the bar fades from
        // the old blend into the turned-over one, as the tube does, and its knobs glide to their
        // mirrored places. blendSnap() notes what stands there now (as it shows, also in the middle
        // of an earlier swap); blendPlay() runs once the panel shows the new blend and says whether
        // the colours had changed places.
        const SWAP_MS = 520, FADE_MS = 460; // the bar's blend fades as the tube's own does
        let swapMoves = [];
        // the swap icon flips half a turn each press and stays there (drawn anew, it keeps the side it shows)
        let swapFlips = 0;
        const flipAt = (n) => `perspective(40px) rotateX(${n * 180}deg)`;
        // a press on the bar takes a knob where it shows: the moves land first
        const landSwap = () => { swapMoves.forEach((a) => a.finish()); swapMoves = []; };
        function blendSnap() {
          const el = stepBody.querySelector('.blend');
          if (!el) return null;
          const box = (x) => x.getBoundingClientRect();
          return {
            part: activePart,
            bg: el.querySelector('.blend-bar').style.background,
            knobs: [...el.querySelectorAll('.blend-handle, .blend-mid')].map(box),
            ends: [...el.querySelectorAll('.colour-slot[data-slot]')].map((s) => ({
              code: s.dataset.code,
              card: box(s.parentNode),
              dot: box(s.querySelector('i')),
              name: box(s.querySelector('strong')),
              fade: Number(getComputedStyle(s.querySelector('strong')).opacity),
            })),
          };
        }
        function blendPlay(was, pressed) {
          const el = stepBody.querySelector('.blend');
          if (!was || !el || was.part !== activePart) return false;
          const slots = [...el.querySelectorAll('.colour-slot[data-slot]')];
          if (slots.length !== 2 || was.ends.length !== 2) return false;
          const swapped = slots[0].dataset.code !== slots[1].dataset.code
            && slots[0].dataset.code === was.ends[1].code && slots[1].dataset.code === was.ends[0].code;
          if (!swapped && !pressed) return false;
          swapMoves.forEach((a) => a.cancel()); // measured below at rest; the new moves start where the old ones were
          swapMoves = [];
          if (!el.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return swapped;
          const run = (node, frames) => { swapMoves.push(node.animate(frames, { duration: SWAP_MS, easing: CL.curve('move') })); };
          const px = (v) => CL.round(v, 2);

          const bar = el.querySelector('.blend-bar');
          if (was.bg && was.bg !== bar.style.background) {
            // under the older ghosts (they hold what showed before this blend), at most two
            const older = bar.querySelectorAll('.blend-ghost');
            if (older.length >= 2) older[older.length - 1].remove();
            const ghost = CL.h('i.blend-ghost', { 'aria-hidden': 'true' });
            ghost.style.background = was.bg;
            bar.prepend(ghost);
            ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, easing: CL.curve('fade'), fill: 'forwards' }).onfinish = () => ghost.remove();
          }
          [...el.querySelectorAll('.blend-handle, .blend-mid')].forEach((k, n) => {
            const dy = was.knobs[n] ? was.knobs[n].top - k.getBoundingClientRect().top : 0;
            if (Math.abs(dy) > 0.5) run(k, [{ translate: `0 ${px(dy)}px` }, { translate: '0 0' }]);
          });
          if (!swapped) return false;

          // sampled along the way, so the side step and the size follow the travel itself
          const SAMPLES = 10;
          const along = (fn) => Array.from({ length: SAMPLES + 1 }, (_, k) => fn(k / SAMPLES, Math.sin(Math.PI * k / SAMPLES)));
          // The whole card travels with its colour (swatch, code and buttons): each card slides from
          // where its colour stood to its own place, the one coming down in front, a touch larger,
          // stepping aside a little so the two pass each other.
          slots.forEach((slot, j) => {
            const from = was.ends[1 - j]; // this card's colour stood in the other card
            const wrap = slot.parentNode, c = wrap.getBoundingClientRect();
            const dx = from.card.left - c.left, dy = from.card.top - c.top;
            const front = dy < 0 ? 1 : -1;
            // translate only (no scale): the text stays drawn at its own size, so nothing snaps sharper when it lands
            run(wrap, along((p, arc) => ({
              transform: p === 1 ? 'none' : `translate(${px(dx * (1 - p) + front * 4 * arc)}px, ${px(dy * (1 - p))}px)`,
              zIndex: front > 0 ? 3 : 2,
              boxShadow: `0 ${px(8 * arc)}px ${px(20 * arc)}px rgba(0, 0, 0, ${CL.round((front > 0 ? 0.16 : 0.06) * arc, 3)})`,
              borderRadius: '10px',
              backgroundColor: 'var(--fg-bg)', // solid while it travels: the two cards pass over each other
            })));
          });
          return true;
        }

        /** A step's panel comes in: its rows rise one after the other, and the colours come up as a wave. Only
         *  transform and opacity move. `wait`: ms before the first (the row of photos is still fading off it). */
        function panelIn(wait) {
          if (matchMedia('(prefers-reduced-motion: reduce)').matches || !stepBody.animate) return false;
          const ease = CL.curve('out'), rows = [...stepBody.querySelectorAll('.fg-section > *')];
          // a board's colours further down than the panel shows are simply there: each motion more holds a phone up
          const foot = stepBody.getBoundingClientRect().bottom - 8, seen = rows.map((row) => (row.classList.contains('board') ? [...row.children].filter((el) => el.getBoundingClientRect().top < foot) : []));
          let n = 0;
          rows.forEach((row, r) => {
            const at = wait + n++ * 34;
            if (!row.classList.contains('board')) { row.style.willChange = 'transform'; /* css/base.css: no jump at the end */ row.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 460, delay: at, easing: ease, fill: 'backwards' }); return; }
            seen[r].forEach((el, i) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, delay: at + ((i % ACROSS) + Math.floor(i / ACROSS) * 1.5) * 18, easing: ease, fill: 'backwards' }));
            n += 2;
          });
          return true;
        }

        function buildColorStep() {
          const curPart = design.parts[activePart] || (design.parts[activePart] = { fill: CL.pantone.fillFor(CL.pantone.byCode.get('7418 C')), finish: 'matte' });
          const surface = curPart.surface || 'solid';

          // Current colour(s) as Pantone entries
          const stops = curPart.fill && curPart.fill.type === 'linear' ? curPart.fill.stops : null;
          const colours = stops ? [stopEntry(stops[0]), stopEntry(stops[stops.length - 1])] : [CL.pantone.of(curPart.fill), CL.pantone.of(curPart.fill)];
          // solid · gradient · clear (clear plastic with no colour at all)
          const allClear = colours[0].code === 'Clear' && colours[1].code === 'Clear';
          const metal = CL.pantone.metalOf(curPart);
          const mode = metal ? 'metal' : !isGradientSurface(surface) ? 'solid' : surface === 'clear-gradient' && allClear ? 'clear' : 'gradient';
          const twoColour = mode === 'gradient';
          if (!twoColour) colorSlot = 0;
          // "Lip colour" chip: the palette picks the lip colour that fills the body (none = empty),
          // whatever the body's own plastic is. It shows through a body that is clear, or clear in part.
          const productMode = lipTarget && activePart === 'base';
          const lip = activePart === 'base' && curPart.product ? CL.pantone.of({ color: curPart.product.color, pantone: curPart.product.pantone }) : null;
          const product = productMode ? lip : null;
          const seeThrough = CL.render.isClear(curPart);
          const current = productMode ? (product || CL.pantone.byCode.get('Clear')) : colours[colorSlot] || colours[0];

          const toSolid = (p) => CL.pantone.fillFor(p);
          // keeps the blend range the slider set when the colours change, read live: keys and glides
          // move the stops without drawing the panel again
          const liveRange = () => {
            const st = curPart.fill && curPart.fill.type === 'linear' && curPart.fill.stops;
            return st ? [+st[0].o || 0, st[st.length - 1].o == null ? 1 : +st[st.length - 1].o] : [0, 1];
          };
          // ... and the midpoint (the diamond between the stops; 0.5 = half way, not stored)
          const toLinear = (a, b, mid = CL.render.midOf(curPart.fill)) => {
            const range = liveRange();
            return Object.assign({ type: 'linear', angle: 180, stops: [{ o: range[0], c: a.screen, pantone: a.code }, { o: range[1], c: b.screen, pantone: b.code }] }, Math.abs(mid - 0.5) > 0.004 ? { mid } : null);
          };
          // a knob still gliding home lands there before any other edit, so the edit starts from it
          const settle = () => (settleGlide ? settleGlide() : false);
          const commit = (soft) => { settle(); pushHistory(); syncPartChips(); fadeNext = true; render2DCanvas(); if (soft) panelSoon(); else renderStepPanel(); };

          // 0. Ready-made colour pairings (cap + body in one tap), taken from the Archive designs
          const same = (a, b) => ['cap', 'base'].every((k) => (a[k].surface || 'solid') === (b[k].surface || 'solid') && CL.pantone.describeFill(a[k].fill) === CL.pantone.describeFill(b[k].fill));
          const comboParts = [];
          const comboRow = CL.h('div.combo-grid', null,
            COMBOS.map((id) => {
              // built once per look and shape: the panel is drawn again after every edit
              const key = id + '|' + design.model;
              if (!comboCache.has(key)) {
                const d = CL.templates.createDesign(id, design.model);
                d.layers = [];
                comboCache.set(key, { parts: d.parts, html: CL.render.renderTight(d, { width: 34 }) });
              }
              const preview = comboCache.get(key);
              comboParts.push(preview.parts);
              const on = same(preview.parts, design.parts);
              return CL.h('button.surface-card' + (on ? '.is-active' : ''), {
                type: 'button',
                title: t('templates.' + id),
                'aria-label': t('templates.' + id),
                'aria-pressed': String(on),
                onclick: () => {
                  settle();
                  design.parts = CL.clone(preview.parts);
                  design.templateId = id; // the combo is that Archive look, so the spec sheet names it
                  colorSlot = 0;
                  commit();
                },
              },
                CL.h('span.surface-thumb', { html: preview.html })
              );
            })
          );

          // which pairing the design is now, read again after a change made in place (the swap)
          const syncCombos = () => [...comboRow.children].forEach((card, k) => {
            const on = same(comboParts[k], design.parts);
            card.classList.toggle('is-active', on);
            card.setAttribute('aria-pressed', String(on));
          });

          // Solid, gradient or metal plating. Clear / shimmer looks come from the ready-made designs and stay
          // until the customer switches kind.
          // (read when used: a swap changes which colour is the bottom one without drawing the panel again)
          const visible = () => CL.pantone.plain(colours[0].code === 'Clear' ? colours[1] : colours[0]);
          const modeRow = CL.h('div.fg-seg', { role: 'radiogroup', 'aria-label': t('ui.colourStyle') },
            [['solid', t('ui.solid')], ['gradient', t('ui.gradient')], ['metal', t('surface.metal')]].map(([id, label]) => CL.h('button.fg-seg-btn' + (id === mode ? '.is-active' : ''), {
              type: 'button',
              role: 'radio',
              'aria-checked': String(id === mode),
              text: label,
              onclick: () => {
                if (id === mode) return;
                settle();
                const snap = flipSnap(); // the panel is drawn again: what stays slides to its new place
                if (id === 'metal') {
                  curPart.fill = toSolid(CL.pantone.byCode.get('Gold'));
                  curPart.surface = 'solid';
                } else if (id === 'gradient') {
                  curPart.fill = toLinear(CL.pantone.plain(colours[0]), CL.pantone.byCode.get(colours[0].code === '7430 C' ? '186 C' : '7430 C'));
                  // a Transparent end stays see-through (as setColour/noneDot do); two colours make solid plastic
                  curPart.surface = colours[0].code === 'Clear' ? 'clear-gradient' : 'solid-gradient';
                } else {
                  curPart.fill = toSolid(visible().code === 'Clear' ? CL.pantone.byCode.get('White') : visible());
                  curPart.surface = 'solid';
                }
                colorSlot = 0;
                commit();
                flipPlay(snap);
              },
            })));

          // Metal plating: one card a metal, in what it mirrors
          const metalRow = mode === 'metal' ? CL.h('div.metal-row', { role: 'radiogroup', 'aria-label': t('surface.metal'), 'data-flip': 'metal' },
            CL.pantone.LIST.filter((p) => p.metal).map((p) => CL.h('button.metal-card' + (p === metal ? '.is-active' : ''), {
              type: 'button',
              role: 'radio',
              'aria-checked': String(p === metal),
              onclick: () => { if (p !== metal) { settle(); curPart.fill = toSolid(p); commit(); } },
            }, CL.h('i', { style: { background: CL.render.metalCSS(p) } }), CL.h('span', { text: CL.pantone.label(p) })))) : null;

          // 3. Two colours: named by where they sit on the part, next to a picture of the blend
          const END = [t('ui.bottom'), t('ui.top')];
          // transparent reads as white with a red slash, like a 'no colour' swatch
          const swatch = (p) => (p && p.code === 'Clear' ? NO_COLOUR : p.screen);
          // The blend bar is the slider: drag the two handles to set where the blend starts and ends
          const blendSlider = () => {
            const bar = CL.h('div.blend-bar');
            const handles = [];
            let midHandle = null;
            const paint = () => {
              const [a, b] = curPart.fill.stops.map((x) => x.o);
              const mid = CL.render.midOf(curPart.fill);
              const clearEnd = colours.map((c) => c.code === 'Clear');
              // a CSS colour hint between the stops: the same bend as CL.render.midWarp (shimmer)
              let stops = [`${colours[0].screen} ${a * 100}%`, `${CL.round((a + (b - a) * mid) * 100, 2)}%`, `${colours[1].screen} ${b * 100}%`];
              if (clearEnd[0] !== clearEnd[1]) {
                // a colour into Transparent: it runs towards white, the clear stop's colour
                // (CL.render.fadeColour), while it clears up along CL.render.clearFade, drawn over the
                // bar's white: the very blend the 2D drawing, the 3D view and the studio render show
                const solid = colours[clearEnd[0] ? 1 : 0].screen, clear = colours[clearEnd[0] ? 0 : 1].screen;
                stops = CL.render.FADE_STEPS.map((s) => {
                  const w = CL.render.midWarp(s, curPart.fill), k = clearEnd[0] ? 1 - w : w;
                  return `${CL.color.mix(clear, CL.render.fadeColour(solid, k), CL.render.clearFade(k))} ${CL.round((a + (b - a) * s) * 100, 2)}%`;
                });
              } else if (curPart.surface === 'solid-gradient') {
                // an opaque blend bends along CL.render.solidMix in the 2D drawing, the 3D view and the
                // studio render, so the bar is painted from it too (a plain hint ran ~9% off at ¼ and ¾)
                stops = CL.render.FADE_STEPS.map((s) => `${CL.color.mix(colours[0].screen, colours[1].screen, CL.render.solidMix(s, curPart.fill))} ${CL.round((a + (b - a) * s) * 100, 2)}%`);
              }
              bar.style.background = `linear-gradient(to top, ${stops.join(', ')})`;
              handles.forEach((h, i) => {
                h.style.bottom = `${curPart.fill.stops[i].o * 100}%`;
                const n = Math.round(curPart.fill.stops[i].o * 100);
                h.setAttribute('aria-valuenow', String(n));
                h.setAttribute('aria-valuetext', `${n}%`);
              });
              midHandle.style.bottom = `${(a + (b - a) * mid) * 100}%`;
              midHandle.setAttribute('aria-valuenow', String(Math.round(mid * 100)));
              midHandle.setAttribute('aria-valuetext', `${Math.round(mid * 100)}%`);
              // stops under ~18px apart: the diamond steps aside so a finger reaches the stops (keys still move it)
              bar.classList.toggle('is-tight', (b - a) * (bar.clientHeight || 100) < 18);
            };
            // The three knobs: 0 = bottom stop, 1 = top stop, 2 = the midpoint (where the two colours are
            // mixed half and half, as a share of the way between the stops). home: where a double tap puts it.
            // The stops keep at least MIN_SPAN of the part between them and the diamond stays within
            // MID_LO … MID_HI of the way (narrower than Illustrator's 13 … 87%), so the meeting of the two colours stays soft
            const MIN_SPAN = 0.3, MID_LO = 0.3, MID_HI = 0.7;
            const knobs = [
              { home: 0, get: () => curPart.fill.stops[0].o, put: (v) => { const st = curPart.fill.stops; st[0].o = Math.max(0, Math.min(CL.clamp(v, 0, 1), st[1].o - MIN_SPAN)); } },
              { home: 1, get: () => curPart.fill.stops[1].o, put: (v) => { const st = curPart.fill.stops; st[1].o = Math.min(1, Math.max(CL.clamp(v, 0, 1), st[0].o + MIN_SPAN)); } },
              { home: 0.5, get: () => CL.render.midOf(curPart.fill), put: (v) => { v = CL.clamp(v, MID_LO, MID_HI); if (Math.abs(v - 0.5) < 0.005) delete curPart.fill.mid; else curPart.fill.mid = v; } },
            ];
            const set = (k, v) => {
              knobs[k].put(Math.round(v * 100) / 100);
              paint(); syncPartChips(); render2DCanvas();
            };
            // a double tap sends a knob home, gliding there (the bar and the drawing follow it).
            // Each knob glides on its own: runs[k] cancels only that knob, pending[k] is where it is going.
            const runs = [0, 0, 0];
            const pending = {};
            // put every gliding knob (but `except`) at its target at once; true when the design changed
            const settleKnobs = (except = -1) => {
              const ks = Object.keys(pending).map(Number).filter((k) => k !== except);
              if (!ks.length) return false;
              const live = curPart.fill && curPart.fill.type === 'linear' && Object.values(design.parts).includes(curPart);
              ks.forEach((k) => { runs[k]++; if (live) knobs[k].put(pending[k]); delete pending[k]; });
              if (live && bar.isConnected) { paint(); syncPartChips(); render2DCanvas(); }
              return live;
            };
            settleGlide = () => settleKnobs();
            const glide = (k) => {
              const from = knobs[k].get(), to = knobs[k].home;
              if (Math.abs(from - to) < 0.005) return;
              if (matchMedia('(prefers-reduced-motion: reduce)').matches) { settleKnobs(k); set(k, to); commit(); return; }
              const run = ++runs[k], t0 = performance.now(), DUR = 420;
              pending[k] = to;
              const step = (now) => {
                if (run !== runs[k] || !bar.isConnected) return;
                const x = Math.min((now - t0) / DUR, 1);
                knobs[k].put(from + (to - from) * CL.ease(x));
                paint(); render2DCanvas();
                if (x < 1) { requestAnimationFrame(step); return; }
                knobs[k].put(to);
                delete pending[k];
                // the last knob to land writes the undo step (commit draws the panel, which would end the others)
                if (!Object.keys(pending).length) commit();
              };
              requestAnimationFrame(step);
            };
            // fromBar: a press on the bar beside a knob grabs it, but is not a tap for the double tap
            const startDrag = (k, el, e, fromBar) => {
              e.preventDefault();
              const now = performance.now();
              // another knob still gliding lands first; this knob's own glide stops only if it is dragged
              if (settleKnobs(k)) pushHistory();
              // the panel is drawn anew after a change, so a double tap may land on a new knob: the
              // last tap is kept outside the panel, and the browser's own dblclick is not used
              if (!fromBar) {
                if (lastKnobTap.k === k && now - lastKnobTap.t < 400) { lastKnobTap.t = 0; glide(k); return; }
                lastKnobTap = { k, t: now };
              }
              el.setPointerCapture(e.pointerId);
              el.classList.add('is-drag');
              const box = bar.getBoundingClientRect();
              const [a, b] = curPart.fill.stops.map((x) => x.o);
              let moved = false;
              const move = (ev) => {
                if (!moved && Math.abs(ev.clientY - e.clientY) < 3) return;
                if (!moved) { runs[k]++; delete pending[k]; } // dragging stops this knob's glide
                moved = true; lastKnobTap.t = 0;
                const y = (box.bottom - ev.clientY) / box.height;
                set(k, k === 2 ? (y - a) / (b - a) : y);
              };
              // a plain tap changes nothing, so the panel is left as it is
              const up = () => { el.removeEventListener('pointermove', move); el.classList.remove('is-drag'); if (moved) commit(); };
              el.addEventListener('pointermove', move);
              el.addEventListener('pointerup', up, { once: true });
              el.addEventListener('pointercancel', up, { once: true });
            };
            const knobEl = (k, el) => {
              // Keys move this knob only (not the text / logo on the tube); a press or a held key is one
              // undo step, written when the key is released (commit() would redraw the panel and drop focus)
              let keyFrom = null;
              const keyDone = () => {
                if (keyFrom === null) return;
                const changed = Math.abs(knobs[k].get() - keyFrom) > 0.001;
                keyFrom = null;
                if (changed) pushHistory();
              };
              // slider keys (ARIA APG): arrows step, PageUp/PageDown jump, Home/End go to the ends;
              // Enter or Delete sends the knob home like a double tap (glide() writes its own undo step)
              const [lo, hi] = k === 2 ? [MID_LO, MID_HI] : [0, 1];
              const MOVES = { ArrowUp: 0.05, ArrowRight: 0.05, ArrowDown: -0.05, ArrowLeft: -0.05, PageUp: 0.1, PageDown: -0.1 };
              const KEYS = ['Home', 'End', 'Enter', 'Delete', ...Object.keys(MOVES)];
              el.addEventListener('keydown', (e) => {
                if (!KEYS.includes(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
                e.preventDefault();
                e.stopPropagation();
                if (settleKnobs()) pushHistory(); // a glide in flight lands before the key moves on from it
                if (e.key === 'Enter' || e.key === 'Delete') { keyDone(); glide(k); return; }
                if (keyFrom === null) keyFrom = knobs[k].get();
                set(k, e.key === 'Home' ? lo : e.key === 'End' ? hi : knobs[k].get() + MOVES[e.key]);
              });
              el.addEventListener('keyup', (e) => { if (KEYS.includes(e.key)) { e.stopPropagation(); keyDone(); } });
              el.addEventListener('blur', keyDone);
              return el;
            };
            [0, 1].forEach((i) => handles.push(knobEl(i, CL.h('span.blend-handle', {
              role: 'slider', tabindex: '0', 'aria-orientation': 'vertical',
              title: t(i ? 'ui.blendTopHint' : 'ui.blendBottomHint'), // the stops glide home too
              'aria-label': END[i], 'aria-valuemin': '0', 'aria-valuemax': '100',
            }))));
            // Illustrator's diamond between the two stops: drag it to move where the blend is half way
            midHandle = knobEl(2, CL.h('span.blend-mid', {
              role: 'slider', tabindex: '0', 'aria-orientation': 'vertical', title: t('ui.midpoint'),
              'aria-label': t('ui.midpoint'), 'aria-valuemin': String(MID_LO * 100), 'aria-valuemax': String(MID_HI * 100),
            }));
            // top-down like the colour slots, so Tab follows the bar (handles[] keeps 0 = bottom, 1 = top)
            bar.append(handles[1], midHandle, handles[0]);
            // One press handler for the bar and its knobs: the knob whose centre is nearest the press wins
            // (stops before the diamond on a tie). The hit areas are larger than the knobs and overlap
            // when the knobs are close; a press on the bar beside a knob takes it too.
            bar.addEventListener('pointerdown', (e) => {
              if (e.button) return;
              landSwap();
              const els = bar.classList.contains('is-tight') ? handles : [...handles, midHandle];
              let best = 0, bestD = Infinity;
              els.forEach((el, k) => {
                const r = el.getBoundingClientRect(), d = Math.abs(r.top + r.height / 2 - e.clientY);
                if (d < bestD - 2) { best = k; bestD = d; }
              });
              startDrag(best, els[best], e, e.target === bar);
            });
            bar._paint = paint; // the swap paints the bar again in place
            paint();
            return bar;
          };
          const where = { materials: !productMode }; // the lip colour is never white or clear plastic
          const blendBar = twoColour ? blendSlider() : null;
          const slotSwitch = twoColour
            ? CL.h('div.blend', null,
                blendBar,
                CL.h('div.blend-ends', { role: 'radiogroup', 'aria-label': t('ui.colourToChange') },
                  [1, 0].map((i) => CL.h('div.colour-slot-wrap', null,
                    CL.h('button.colour-slot' + (colorSlot === i ? '.is-active' : ''), {
                      type: 'button',
                      role: 'radio',
                      'data-slot': String(i),
                      'aria-checked': String(colorSlot === i),
                      onclick: () => chooseSlot(i),
                    },
                      CL.h('i'),
                      CL.h('span', { text: END[i] }),
                      CL.h('strong')
                    ),
                    // they read their end's colour when pressed, so they stay when the ends change places
                    CL.colourActs(() => colours[i], where, (p) => pasteEnd(i, p)))),
                  // between the two cards, over the gap: the cards reach the panel's edge like every other row
                  CL.h('button.icon-btn.sm.blend-swap', {
                    type: 'button',
                    title: t('ui.swap'),
                    'aria-label': t('ui.swap'),
                    html: CL.icon('flipV'),
                    onclick: (e) => swapEnds(e.currentTarget),
                  })))
            : null;
          // What each end's card shows: its swatch, its code, and its buttons.
          const syncEnds = () => slotSwitch.querySelectorAll('.colour-slot-wrap').forEach((wrap) => {
            const slot = wrap.firstElementChild, c = colours[Number(slot.dataset.slot)];
            slot.dataset.code = c.code;
            slot.querySelector('i').style.background = swatch(c);
            // the chosen card's frame takes its colour (none for Transparent: the usual frame)
            if (c.code === 'Clear') slot.style.removeProperty('--c'); else slot.style.setProperty('--c', c.screen);
            slot.querySelector('strong').textContent = CL.pantone.label(c);
            wrap.lastElementChild._sync();
          });
          if (slotSwitch) syncEnds();
          if (slotSwitch && swapFlips) slotSwitch.querySelector('.blend-swap').firstElementChild.style.transform = flipAt(1);
          // a pasted colour goes on its end, which becomes the chosen one (as a tap on a swatch would leave it)
          const pasteEnd = (i, p) => {
            if (colours[i].code === p.code) return chooseSlot(i); // the same colour: nothing to undo
            settle(); colorSlot = i; setColour(p); commit();
          };
          // The two ends change places. The midpoint turns over with the colours, so the blend is the
          // same one upside down; the stops mirror too (0.3-1 becomes 0-0.7), so a moved range turns
          // over with it. Done in place, as choosing an end is: the button stays the one under the
          // pointer (drawn anew it lost its hover for a moment) and the colours can travel (blendPlay).
          let turning = null;
          const swapEnds = (btn) => {
            settle();
            const [a, b] = liveRange();
            const f = toLinear(colours[1], colours[0], 1 - CL.render.midOf(curPart.fill));
            f.stops[0].o = CL.round(1 - b, 2);
            f.stops[1].o = CL.round(1 - a, 2);
            const stood = blendSnap(), keepScroll = stepBody.scrollTop;
            curPart.fill = f;
            colours.reverse();
            pushHistory(); syncPartChips(); fadeNext = true; render2DCanvas();
            syncEnds(); blendBar._paint(); syncCombos(); showTools(colours[colorSlot]);
            stepBody.scrollTop = keepScroll;
            blendPlay(stood, true);
            // the icon flips half a turn top to bottom and stays flipped (its style keeps the side it
            // shows, so it never snaps back). Pressed again while flipping, it goes on from where it is.
            const ico = btn.firstElementChild;
            if (!ico) return;
            // where it stands now, in half turns (part way through a flip still running)
            const live = turning && turning.playState === 'running';
            const at = live ? turning._a + (turning._b - turning._a) * (turning.effect.getComputedTiming().progress || 0) : swapFlips;
            swapFlips = (swapFlips + 1) % 2;
            ico.style.transform = flipAt(swapFlips);
            if (!ico.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            if (turning) turning.cancel();
            // the next half turn on from here that lands on the side the icon now keeps
            let to = Math.floor(at + 1e-6) + 1;
            if (to % 2 !== swapFlips) to += 1;
            turning = ico.animate([{ transform: flipAt(at) }, { transform: flipAt(to) }], { duration: SWAP_MS, easing: CL.curve('move') });
            turning._a = at; turning._b = to;
          };
          // 4. Pantone palette (grouped); a chip sets the whole colour, or the active slot of a gradient
          const setColour = (p) => {
            settle();
            if (productMode) {
              curPart.product = { color: p.screen, pantone: p.code };
            } else if (twoColour) {
              const next = [colours[0], colours[1]];
              next[colorSlot] = p;
              curPart.fill = toLinear(next[0], next[1]);
              // only a transparent end is see-through: two colours make solid plastic
              if (!next.some((c) => c.code === 'Clear')) curPart.surface = 'solid-gradient';
            } else {
              curPart.fill = toSolid(p);
              // a clear cap given a colour is solid plastic again (shimmer stays shimmer)
              if (isGradientSurface(curPart.surface)) curPart.surface = 'solid';
            }
          };
          const pick = (p) => { setColour(p); commit(true); }; // the lipstick answers first, a frame before the panel
          const makePicker = (cur) => CL.PantonePicker({
            value: cur,
            ...where,
            onInput: (p) => { setColour(p); syncPartChips(); render2DCanvas(); },
            onCommit: commit,
            onPick: (p) => useColour(p),
          });
          // "No colour" = clear plastic: on a solid part it makes the part clear,
          // on a gradient it makes that end fade into clear
          const CLEAR = CL.pantone.byCode.get('Clear');
          // a solid body turned clear: the colour it had becomes the lip colour inside, unless one is chosen already
          const makeBodyClear = () => {
            settle();
            const keep = metal || ['White', 'Clear'].includes(visible().code) ? null : visible();
            if (keep && !curPart.product) curPart.product = { color: keep.screen, pantone: keep.code };
            CL.pantone.normalizeDesign(design);
            curPart.fill = toLinear(CLEAR, CLEAR);
            curPart.surface = 'clear-gradient';
          };
          const noneEntry = Object.assign({}, CLEAR, { tipLabel: productMode ? t('ui.lipNone') : t('ui.transparent') });
          const pickNone = () => {
            settle();
            if (productMode) {
              delete curPart.product; // empty body: the wand shows
            } else if (twoColour) {
              const next = [colours[0], colours[1]];
              next[colorSlot] = CLEAR;
              curPart.fill = toLinear(next[0], next[1]);
              curPart.surface = 'clear-gradient';
            } else if (activePart === 'base') {
              makeBodyClear();
            } else {
              curPart.fill = toLinear(CLEAR, CLEAR);
              curPart.surface = 'clear-gradient';
            }
            commit();
          };
          const useColour = (p) => (p.code === 'Clear' ? pickNone() : pick(p));
          const makePalette = (cur) => colourBoard(productMode ? 'lip' : 'part', cur, useColour, noneEntry);

          // the colours kept with the bookmark: used like any swatch (a gradient takes one for its chosen end)
          const makeSaved = (cur) => savedBox(cur, where, pick);

          // The three tools that show the chosen colour (swatches, kept colours, picker), each tagged
          // for flipPlay. A gradient that switches its end builds only these again: its two cards stay
          // the same elements, so their frame and hover fill ease over. (Drawing the whole panel anew
          // made the card under the pointer blink and jump in from 88%.)
          const toolsFor = (cur) => {
            const set = { palette: makePalette(cur), saved: makeSaved(cur), picker: makePicker(cur) };
            Object.keys(set).forEach((k) => { set[k].dataset.flip = k; });
            return set;
          };
          const tools = toolsFor(current);
          // The tools turn to another colour of the same panel (the other end, or the ends changed
          // places). The swatches stay and only move their ring, which eases over; the kept colours
          // and the picker are built again.
          const showTools = (cur) => {
            const ln = stepBody.querySelector('.colour-line');
            if (ln) ln._rest(cur);
            tools.palette._mark(cur.code);
            const next = { saved: makeSaved(cur), picker: makePicker(cur) };
            Object.keys(next).forEach((k) => { next[k].dataset.flip = k; tools[k].replaceWith(next[k]); tools[k] = next[k]; });
          };
          const chooseSlot = (i) => {
            if (i === colorSlot) return;
            const keepScroll = stepBody.scrollTop;
            colorSlot = i;
            slotSwitch.querySelectorAll('[data-slot]').forEach((el) => {
              const on = Number(el.dataset.slot) === i;
              el.classList.toggle('is-active', on);
              el.setAttribute('aria-checked', String(on));
            });
            showTools(colours[i]);
            stepBody.scrollTop = keepScroll;
          };

          // One quiet line; the full text opens on tap (the last step folds it the same way, the PDF prints it in full)
          const note = CL.h('details.color-note-mini', null,
            CL.h('summary', { text: t('flow.noteTitle') }),
            CL.h('p', { text: t('flow.disclaimer') })
          );

          // Lip colour chosen, but the body is solid plastic: say why nothing shows, with the way out
          const lipHint = productMode && !seeThrough
            ? CL.h('div.lip-hint', { 'data-flip': 'hint' },
                CL.h('p', { text: t('ui.lipHidden') }),
                CL.h('button.btn.btn-second.btn-sm', { type: 'button', text: t('ui.makeBodyClear'), onclick: () => { makeBodyClear(); commit(); } }))
            : null;
          // On the body's own panel: what is inside, one tap from the Lip colour chip
          const lipRow = !productMode && activePart === 'base' && seeThrough
            ? CL.h('button.colour-slot.lip-slot', {
                type: 'button', 'data-flip': 'lip',
                onclick: () => partQuickBar.querySelector('[data-part-chip="lip"]').click(),
              },
                CL.h('i', { style: { background: lip ? lip.screen : NO_COLOUR } }),
                CL.h('span', { text: t('ui.lipInside') }),
                CL.h('strong', { text: lip ? CL.pantone.label(lip) : t('ui.lipNone') }))
            : null;

          // pieces that keep their place across Solid ⇄ Gradient (see flipPlay)
          modeRow.dataset.flip = 'mode';
          if (slotSwitch) slotSwitch.dataset.flip = 'blend';
          note.dataset.flip = 'note';
          stepBody.append(
            CL.h('div.fg-section', null,
              comboRow
            ),
            productMode
              // the lip colour: its name, then the board (first tile: no lip colour, an empty tube)
              ? CL.h('div.fg-section', null,
                  lipHint,
                  colourLine(product, where, useColour, `${t('ui.lip')} · `),
                  tools.palette,
                  tools.saved,
                  tools.picker,
                  note
                )
              : CL.h('div.fg-section', null,
                  modeRow,
                  metalRow,
                  slotSwitch,
                  ...(mode === 'clear' || metal ? [] : [colourLine(current, where, useColour), tools.palette, tools.saved, tools.picker]),
                  lipRow,
                  note
                )
          );
        }

        /* ==========================================================
           14. Step 03 · Text: words, font, size, place, colour
           ========================================================== */
        const textsOf = (part) => design.layers.filter((l) => l.type === 'text' && l.part === part);
        /** The text of that part the panel is about: the one in hand, or the first. */
        const textOf = (part) => { const texts = textsOf(part); return texts.find((l) => l.id === selectedLayerId) || texts[0]; };
        /** What the list of fonts shows of it: its font, and its first words in every one. */
        const lettering = (lyr) => ({ font: lyr ? lyr.text.font : 'Plus Jakarta Sans', words: (lyr && lyr.text.content.split('\n')[0].trim().slice(0, 14)) || 'Coslab' });
        function buildTextStep() {
          const targetPart = activePart === 'cap' ? 'cap' : 'base';

          const texts = textsOf(targetPart);
          let curLayer = textOf(targetPart);
          if (curLayer) selectedLayerId = curLayer.id;

          function ensureTextLayer(initialText) {
            if (!curLayer) {
              const isBase = targetPart === 'base';
              curLayer = {
                id: CL.uid('ly_txt'),
                type: 'text',
                name: initialText || 'COSLAB',
                part: targetPart,
                x: 0.5,
                y: isBase ? 0.5 : 0.72,
                rotation: isBase ? -90 : 0,
                opacity: 1,
                visible: true,
                locked: false,
                text: {
                  content: initialText || 'COSLAB',
                  font: 'Plus Jakarta Sans',
                  size: 13,
                  weight: 600,
                  italic: false,
                  color: '#ffffff',
                  spacing: 3,
                  align: 'center',
                  lineHeight: 1.2,
                },
              };
              // Readable ink on this part's colour, at a size that fits
              const bg = CL.pantone.of(design.parts[targetPart] && design.parts[targetPart].fill);
              const [cr, cg, cb] = [1, 3, 5].map((i) => parseInt((bg ? bg.screen : '#000000').slice(i, i + 2), 16));
              const ink = CL.pantone.byCode.get(cr * 0.299 + cg * 0.587 + cb * 0.114 > 165 ? 'Black 6 C' : 'Opaque White');
              if (ink) Object.assign(curLayer.text, { color: ink.screen, pantone: ink.code });
              applyLevel(curLayer, 'm');
              design.layers.push(curLayer);
              selectedLayerId = curLayer.id;
            }
            return curLayer;
          }

          /** Keep the chosen size level; text sized by hand only shrinks when it no longer fits. */
          function refit(lyr) {
            if (lyr.free) return; // sized by hand: keep exactly that size
            if (lyr.fit) applyLevel(lyr, lyr.fit);
            else if (lyr.text.size > maxFit(lyr)) applyLevel(lyr, 'l');
            else keepInside(lyr);
          }

          /** A new face for the layer (font, weight, italic), one undo step. It is drawn once, sized by its real letters: until
           *  they are here the word stays as it was (on a slow line a second and a half at most, then a stand-in shows). Drawn
           *  before they came, the word stood in another face for a moment and then moved to its size. The panel is drawn a frame
           *  after the press, the word a frame after the panel: drawn together, a phone stood still before anything answered. */
          function newFace(lyr) {
            const key = faceKey(lyr.text);
            const draw = () => {
              if (faceKey(lyr.text) !== key || !design.layers.includes(lyr) || !root.isConnected) return;
              refit(lyr); // a bolder, wider or slanted face: its size level is a new size
              history[historyIdx] = CL.clone(design);
              persistDraft();
              fadeNext = true; // the new letters glide out of the old ones' place
              render2DCanvas();
            };
            const ready = faceReady.has(key);
            if (ready) refit(lyr); // the panel tells its size
            pushHistory();
            panelSoon();
            const panelThere = new Promise((r) => afterFrame(() => afterFrame(r))); // first: made while the letters glide it would stop them
            if (ready) { panelThere.then(draw); return; }
            Promise.all([waitFace(lyr.text), panelThere]).then(() => whenFree(draw));
            setTimeout(() => { if (root.isConnected && !faceReady.has(key)) draw(); }, 1500);
          }

          // --- SECTION 1: CONTENT ---
          // beside the field: − takes this text off, + puts one more on this part, next to the ones there
          const MAX_TEXTS = 4;
          function addText() {
            const others = design.layers.filter((l) => l.part === targetPart && l.visible !== false);
            curLayer = null;
            const lyr = ensureTextLayer();
            if (others.length) {
              // smaller, and where it covers least of what is there: its own place first, then the sides and the ends
              applyLevel(lyr, 's');
              const box = (l) => { const w = geom.half(design.model, l, true), h = geom.half(design.model, l, false); return [(l.x ?? 0.5) - w, (l.y ?? 0.5) - h, (l.x ?? 0.5) + w, (l.y ?? 0.5) + h]; };
              const there = others.map(box);
              let best = null;
              [lyr.x, ...xRange(lyr)].forEach((x) => [lyr.y, ...yRange(lyr)].forEach((y) => {
                const [l, t, r, b] = box({ ...lyr, x, y });
                const hit = there.reduce((sum, [ol, ot, or, ob]) => sum + Math.max(0, Math.min(r, or) - Math.max(l, ol)) * Math.max(0, Math.min(b, ob) - Math.max(t, ot)), 0);
                if (!best || hit < best.hit - 1e-6) best = { x, y, hit };
              }));
              Object.assign(lyr, { x: best.x, y: best.y });
            }
            fadeNext = true;
            pushHistory();
            render2DCanvas();
            renderStepPanel();
            const field = stepBody.querySelector('.text-row.is-active .fg-text-input') || stepBody.querySelector('.fg-text-input');
            field.focus();
            field.select(); // typing replaces the word it starts with
          }
          const countBtn = (icon, label, off, onclick) => {
            const b = CL.h('button.text-count', { type: 'button', title: label, 'aria-label': label, html: CL.icon(icon), onclick });
            b.disabled = off;
            return b;
          };
          /** The text the rest of the panel is about, from now on: this one (its field is lit, the blue frame is on it). */
          function choose(lyr) {
            if (!lyr || lyr === curLayer) return;
            curLayer = lyr;
            selectedLayerId = lyr.id;
            deselected = false;
            stepBody.querySelectorAll('.text-row').forEach((r) => r.classList.toggle('is-active', r.dataset.layer === lyr.id));
            render2DCanvas();
            // the controls below are drawn for it; not under a press, which a panel drawn again would swallow
            const redraw = () => setTimeout(() => { if (root.isConnected && stepId() === 'text') renderStepPanel(); });
            if (stepBody.matches(':active') || pressedInPanel) window.addEventListener('pointerup', redraw, { once: true });
            else redraw();
          }
          const ownSize = window.CSS && CSS.supports('field-sizing', 'content'); // the fields grow by themselves (editor.css)
          /** One text of this part: its field, with − (takes it off) and + (one more) inside. `own`: null while there is none. */
          function textRow(own) {
            // An emptied field takes the layer off the tube but keeps it here: typing again brings back
            // the same layer (font, colour, place, size) instead of a fresh default one.
            let parked = null;
            // grows with its lines, so a two-line name shows both
            const autosize = () => { if (ownSize) return; textInput.style.height = 'auto'; textInput.style.height = `${textInput.scrollHeight + textInput.offsetHeight - textInput.clientHeight}px`; };
            // a textarea: Archive names hold line breaks ('cherry\njelly'), which a one-line field drops
            const textInput = CL.h('textarea.fg-text-input', {
              rows: 1,
              'aria-label': t('ui.text'),
              text: own ? own.text.content : '',
              placeholder: t('ui.textPlaceholder'),
              onfocus: () => { if (!refocusing) choose(own); },
              // Enter starts a new line; Ctrl/Cmd+Enter finishes (blur fires change, which commits)
              onkeydown: (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); textInput.blur(); } },
              oninput: () => {
                autosize();
                const val = CL.plain(textInput.value);
                if (!val.trim() && own) {
                  if (own.locked) return;
                  parked = { layer: own, index: design.layers.indexOf(own) };
                  design.layers = design.layers.filter((l) => l.id !== own.id);
                  if (curLayer === own) curLayer = null;
                  own = null;
                  selectedLayerId = null;
                  render2DCanvas();
                  return;
                }
                if (!val.trim()) return; // nothing to draw yet
                if (!own && parked) {
                  const at = Math.min(Math.max(parked.index, 0), design.layers.length);
                  design.layers.splice(at, 0, parked.layer);
                  own = parked.layer;
                  selectedLayerId = own.id;
                  parked = null;
                }
                const isNew = !own;
                curLayer = own;
                const lyr = own = ensureTextLayer(val);
                lyr.text.content = val;
                if (fontsAt.text.kept) fontsAt.text.kept.tell(val); // (letters its face lacks, named under the list)
                lyr.name = val.replace(/\s*\n\s*/g, ' '); // layer lists stay on one line
                refit(lyr);
                render2DCanvas();
                // kept while typing too: a phone closing the tab never fires the change that commits
                clearTimeout(typingSave);
                typingSave = setTimeout(() => { if (root.isConnected) persistDraft(); }, 400);
                if (isNew) {
                  // Show the remaining controls without losing the cursor
                  renderStepPanel();
                  const again = stepBody.querySelector('.text-row.is-active .fg-text-input') || stepBody.querySelector('.fg-text-input');
                  again.focus();
                  again.setSelectionRange(again.value.length, again.value.length);
                }
              },
              // redraw once focus has moved on (Tab), so the control it moved to is the one found again
              // ... but not under a press: a tap on Small right after typing blurs this field first, and a
              // panel drawn again between the finger going down and up swallowed that tap
              onchange: () => {
                pushHistory();
                const redraw = () => setTimeout(() => { if (root.isConnected) renderStepPanel(); });
                if (stepBody.matches(':active') || pressedInPanel) window.addEventListener('pointerup', redraw, { once: true });
                else redraw();
              },
            });
            queueMicrotask(() => { if (textInput.isConnected) autosize(); }); // once the panel is in the page
            return CL.h('div.text-row' + (own && own === curLayer ? '.is-active' : ''), { 'data-layer': own ? own.id : '' }, textInput,
              countBtn('minus', t('ui.deleteText'), !own || !!own.locked, () => removeLayer(own || (parked && parked.layer))),
              countBtn('plus', t('ui.addText'), texts.length >= MAX_TEXTS, addText));
          }

          // a field for every text on this part; with none yet, one to start in
          // what stands in the field of the text the panel is about: a control used before any text is there makes one of it
          const typed = () => { const f = stepBody.querySelector('.text-row.is-active .fg-text-input') || stepBody.querySelector('.fg-text-input'); return (f && f.value) || 'COSLAB'; };
          const contentSection = CL.h('div.fg-section', null, CL.h('div.text-rows', null, (texts.length ? texts : [null]).map(textRow)));

          // --- SECTION 2: POSITION & ROTATION (FIGMA POSITION BLOCK) ---
          const curPctX = Math.round((curLayer ? (curLayer.x ?? 0.5) : 0.5) * 100);
          const curPctY = Math.round((curLayer ? (curLayer.y ?? 0.5) : (targetPart === 'base' ? 0.5 : 0.72)) * 100);
          const curRot = curLayer ? Math.round(curLayer.rotation || 0) : (targetPart === 'base' ? -90 : 0);

          const xField = scrubField({
            id: 'fgInputX',
            prefix: 'X',
            title: t('ui.hPos'),
            value: curPctX,
            min: 15,
            max: 85,
            step: 1,
            unit: '%',
            scrubScale: 0.35,
            onInput: (v) => {
              const lyr = ensureTextLayer(typed());
              lyr.x = CL.clamp(v / 100, ...xRange(lyr));
              render2DCanvas();
            },
            onCommit: () => { showPos(ensureTextLayer(typed())); pushHistory(); },
          });

          const yField = scrubField({
            id: 'fgInputY',
            prefix: 'Y',
            title: t('ui.vPos'),
            value: curPctY,
            min: 12,
            max: 88,
            step: 1,
            unit: '%',
            scrubScale: 0.35,
            onInput: (v) => {
              const lyr = ensureTextLayer(typed());
              lyr.y = CL.clamp(v / 100, ...yRange(lyr));
              render2DCanvas();
            },
            onCommit: () => { showPos(ensureTextLayer(typed())); pushHistory(); },
          });

          const rotSlider = CL.h('input.fg-range#studioLayerRotSlider', {
            'data-unit': '°',
            'aria-valuetext': `${curRot}°`,
            'aria-label': t('ui.rotation'),
            type: 'range',
            min: '-180',
            max: '180',
            step: '1',
            value: String(curRot),
            oninput: () => {
              const lyr = ensureTextLayer(typed());
              const val = parseInt(rotSlider.value, 10);
              setRange(rotSlider, val);
              lyr.rotation = val;
              rotField.input.value = String(val);
              syncPresetActive(val);
              render2DCanvas();
            },
            onchange: pushHistory,
          });

          const rotField = scrubField({
            id: 'fgInputRot',
            prefix: '∠',
            title: t('ui.rotationAngle'),
            value: curRot,
            min: -180,
            max: 180,
            step: 1,
            unit: '°',
            scrubScale: 0.7,
            onInput: (v) => {
              const lyr = ensureTextLayer(typed());
              lyr.rotation = v;
              setRange(rotSlider, v);
              syncPresetActive(v);
              render2DCanvas();
            },
            onCommit: pushHistory,
          });

          const PRESETS = [
            { deg: 0, label: '0°' },
            { deg: -90, label: '-90°' },
            { deg: 90, label: '90°' },
            { deg: 180, label: '180°' },
          ];

          const rotSeg = CL.h('div.fg-seg.is-tight', null,
            PRESETS.map((p) =>
              CL.h('button.fg-seg-btn' + (curRot === p.deg ? '.is-active' : ''), {
                type: 'button',
                'data-preset-deg': p.deg,
                'aria-pressed': String(curRot === p.deg),
                dir: 'ltr', // keeps '-90°' in order in RTL
                text: p.label,
                onclick: () => {
                  const lyr = ensureTextLayer(typed());
                  lyr.rotation = p.deg;
                  rotField.input.value = String(p.deg);
                  setRange(rotSlider, p.deg);
                  syncPresetActive(p.deg);
                  fadeNext = true; // a one-tap change: the tube blends into it
                  pushHistory();
                  render2DCanvas();
                },
              })
            )
          );

          function syncPresetActive(deg) {
            rotSeg.querySelectorAll('.fg-seg-btn').forEach((b) => {
              b.classList.toggle('is-active', parseInt(b.dataset.presetDeg, 10) === deg);
              b.setAttribute('aria-pressed', String(parseInt(b.dataset.presetDeg, 10) === deg));
            });
          }

          const layoutSection = curLayer ? CL.h('div.fg-section', null,
            sizeRow(curLayer),
            choiceRow(t('ui.direction'), [['v', t('ui.vertical')], ['h', t('ui.horizontal')]],
              isVertical(curLayer) ? 'v' : 'h', (id) => {
                curLayer.rotation = id === 'v' ? -90 : 0;
                refit(curLayer);
              }),
            spotRow(curLayer)
          ) : null;

          // --- SECTION 3: TYPOGRAPHY (FIGMA TYPOGRAPHY BLOCK) ---
          // Scrolling font list: name on the left, the customer's own text on the right
          const { font: currentFont, words: sample } = lettering(curLayer);
          const pickFont = (font) => {
            const lyr = ensureTextLayer(typed());
            lyr.text.font = font;
            lyr.text.weight = CL.fonts.snapWeight(font, lyr.text.weight || 400); // a weight the new face has
            fonts.renew(font, sample, pickFont, lyr.text.content);
            const row = fonts.list.querySelector('.is-active');
            if (row) row.focus({ preventScroll: true });
            newFace(lyr);
          };
          const fonts = fontPicker(fontsAt.text, currentFont, sample, pickFont, curLayer ? curLayer.text.content : sample);

          const curSize = curLayer ? Math.round(curLayer.text.size || 13) : 13;
          const curSpacing = curLayer ? Math.round(curLayer.text.spacing ?? 3) : 3;

          const sizeSlider = CL.h('input.fg-range#studioLayerSizeSlider', {
            'data-unit': ' px',
            'aria-valuetext': `${curSize} px`,
            'aria-label': t('ui.fontSize'),
            type: 'range',
            min: '8',
            max: '100',
            step: '1',
            value: String(curSize),
            oninput: () => {
              const lyr = ensureTextLayer(typed());
              const val = parseInt(sizeSlider.value, 10);
              setRange(sizeSlider, val);
              lyr.text.size = val;
              delete lyr.fit;
              lyr.free = true;
              sizeField.input.value = String(val);
              render2DCanvas();
            },
            onchange: pushHistory,
          });

          const sizeField = scrubField({
            id: 'fgInputSize',
            prefix: 'Aa',
            title: t('ui.fontSizePx'),
            value: curSize,
            min: 8,
            max: 100,
            step: 1,
            unit: 'px',
            scrubScale: 0.25,
            showSteppers: true,
            onInput: (v) => {
              const lyr = ensureTextLayer(typed());
              lyr.text.size = v;
              delete lyr.fit;
              lyr.free = true;
              setRange(sizeSlider, v);
              render2DCanvas();
            },
            onCommit: pushHistory,
          });

          const spacingField = scrubField({
            id: 'fgInputSpacing',
            prefix: '↔',
            title: t('ui.letterSpacing'),
            value: curSpacing,
            min: 0,
            max: 14,
            step: 1,
            unit: 'px',
            scrubScale: 0.18,
            onInput: (v) => {
              const lyr = ensureTextLayer(typed());
              lyr.text.spacing = v;
              render2DCanvas();
            },
            onCommit: pushHistory,
          });

          // only the weights the face really has (a one-weight face shows none): the browser never fakes one
          const faceWeights = CL.fonts.weights(curLayer ? curLayer.text.font : 'Plus Jakarta Sans');
          if (curLayer && !faceWeights.includes(curLayer.text.weight || 400)) {
            curLayer.text.weight = CL.fonts.snapWeight(curLayer.text.font, curLayer.text.weight || 400);
            persistDraft(); render2DCanvas();
          }
          const curWeight = curLayer ? (curLayer.text.weight || 400) : CL.fonts.snapWeight('Plus Jakarta Sans', 600);
          const curItalic = !!(curLayer && curLayer.text.italic);
          const WEIGHT_LABEL = { 400: t('ui.wRegular'), 600: t('ui.wSemiBold'), 700: t('ui.wBold') };
          const styleBar = CL.h('div.fg-row', null,
            faceWeights.length < 2 ? CL.h('span', { style: { flex: '1' } }) : CL.h('div.fg-seg', { style: { flex: '1' } },
              faceWeights.map((w) => ({ w, label: WEIGHT_LABEL[w] })).map((wt) =>
                CL.h('button.fg-seg-btn' + (curWeight === wt.w ? '.is-active' : ''), {
                  type: 'button',
                  'aria-pressed': String(curWeight === wt.w),
                  text: wt.label,
                  onclick: () => {
                    const lyr = ensureTextLayer(typed());
                    lyr.text.weight = wt.w;
                    newFace(lyr);
                  },
                })
              )
            ),
            CL.h('div.fg-seg', { style: { width: '46px', flex: 'none' } },
              CL.h('button.fg-seg-btn' + (curItalic ? '.is-active' : ''), {
                type: 'button',
                title: t('editor.text.italic'),
                'aria-label': t('editor.text.italic'),
                'aria-pressed': String(curItalic),
                style: { fontStyle: 'italic', fontFamily: 'serif', fontSize: '15px' },
                text: 'I',
                onclick: () => {
                  const lyr = ensureTextLayer(typed());
                  lyr.text.italic = !lyr.text.italic;
                  newFace(lyr);
                },
              })
            )
          );

          const typoSection = fontsAt.text.section = fontsAt.text.section || CL.h('div.fg-section', null, fonts.search, fonts.list, fonts.note);

          // --- SECTION 4: TEXT COLOUR — Pantone print colours only (no HEX) ---
          const curTxt = CL.pantone.of(curLayer ? { color: curLayer.text.color, pantone: curLayer.text.pantone } : '#ffffff', { ink: true });
          const curOpacity = Math.round((curLayer ? (curLayer.opacity ?? 1) : 1) * 100);

          const opacityInput = CL.h('input.fg-num-input', {
            'aria-label': t('ui.opacity'),
            type: 'number',
            min: '10',
            max: '100',
            step: '5',
            value: String(curOpacity),
            // 0 is a real entry (clamped to 10), not a missing one; an empty field mid-retype changes nothing
            oninput: () => {
              const v = readOpacity();
              if (v == null) return;
              ensureTextLayer(typed()).opacity = v / 100;
              render2DCanvas();
            },
            // the clamped value is written back only on commit, so it never fights the typing
            onchange: () => {
              const lyr = ensureTextLayer(typed());
              const v = readOpacity() ?? Math.round((lyr.opacity ?? 1) * 100);
              opacityInput.value = String(v);
              lyr.opacity = v / 100;
              render2DCanvas();
              pushHistory();
            },
          });
          function readOpacity() {
            const n = parseInt(opacityInput.value, 10);
            return Number.isNaN(n) ? null : CL.clamp(n, 10, 100);
          }

          const fillBar = CL.h('div.pt-selected.is-compact', null,
            CL.h('i.pt-selected-swatch', { style: { background: curTxt.screen } }),
            CL.h('div.pt-selected-text', null,
              CL.h('span.pt-selected-label', { text: t('flow.colorCode') }),
              CL.h('strong.pt-selected-code', { text: CL.pantone.label(curTxt) })
            ),
            CL.h('div.fg-opacity-wrap', { title: t('ui.opacity') },
              opacityInput,
              CL.h('span.fg-unit', { text: '%' })
            )
          );

          // a swatch (or a saved colour) sets the text's colour in one tap
          const setTextColour = (p) => {
            const lyr = ensureTextLayer(typed());
            lyr.text.color = p.screen;
            lyr.text.pantone = p.code;
            fadeNext = true; // a one-tap change: the tube blends into it
            pushHistory();
            render2DCanvas();
            renderStepPanel();
          };
          // the colours kept with the bookmark, those that can be printed
          const txtSaved = savedBox(curTxt, { ink: true }, setTextColour);

          const textPicker = CL.PantonePicker({
            value: curTxt,
            ink: true,
            onInput: (p) => {
              const lyr = ensureTextLayer(typed());
              lyr.text.color = p.screen;
              lyr.text.pantone = p.code;
              render2DCanvas();
            },
            onCommit: () => { pushHistory(); renderStepPanel(); },
            onPick: setTextColour,
          });

          const fillSection = CL.h('div.fg-section', null,
            colourLine(curTxt, { ink: true }, setTextColour),
            colourBoard('print', curTxt, setTextColour),
            txtSaved,
            textPicker
          );

          stepBody.prepend(contentSection);
          if (!curLayer) {
            typoSection.remove();
            return;
          }
          if (typoSection.parentNode !== stepBody) {
            stepBody.append(typoSection);
            placeFonts = fonts.place;
          }
          typoSection.after(layoutSection, fillSection, advancedBox(
            CL.h('div.fg-grid-2', null, xField.el, yField.el),
            CL.h('div.fg-grid-2', null, rotField.el, rotSeg),
            rotSlider,
            CL.h('div.fg-grid-2', null, sizeField.el, spacingField.el),
            sizeSlider,
            styleBar,
            fillBar
          ));
        }

        /* ==========================================================
           15. Step 04 · Logo: upload, vector redraw, size, place
           ========================================================== */
        function buildLogoStep() {
          const targetPart = activePart === 'cap' ? 'cap' : 'base';

          const fileIn = CL.h('input', {
            type: 'file',
            accept: 'image/svg+xml,image/png,image/jpeg,image/webp',
            style: { display: 'none' },
            onchange: async (e) => {
              const file = e.target.files && e.target.files[0];
              if (!file) return;
              try {
                let res;
                if (/svg/i.test(file.type) || /\.svg$/i.test(file.name)) {
                  // a vector logo: given a size from its viewBox, kept as it is so it can take one ink later
                  const n = await CL.logoVector.trim(await file.text()); // sized from its viewBox, empty margins cut
                  const src = CL.logoVector.toDataURL(n.text);
                  res = { src, w: n.w, h: n.h, vector: { vector: true, orig: src } };
                } else {
                  res = await CL.readImageFile(file, 1600);
                }
                if (!root.isConnected) return;
                const newLayer = {
                  id: CL.uid('ly_img'),
                  type: 'image',
                  name: file.name.slice(0, 18),
                  part: targetPart,
                  x: 0.5,
                  y: 0.5,
                  rotation: 0,
                  opacity: 1,
                  visible: true,
                  locked: false,
                  image: {
                    src: res.src,
                    w: 54,
                    h: (54 * res.h) / res.w,
                    ratio: res.h / res.w,
                    ...(res.vector || {}),
                  },
                };
                applyLevel(newLayer, 'm');
                design.layers.push(newLayer);
                selectedLayerId = newLayer.id;
                fadeNext = true; // a one-tap change: the tube blends into it
                pushHistory();
                render2DCanvas();
                renderStepPanel();
              } catch (err) {
                console.error(err);
                CL.toast(t(err.message === 'empty' ? 'ui.uploadEmpty' : 'ui.uploadFailed'), 'info');
              } finally {
                fileIn.value = ''; // picking the same file again fires change again
              }
            },
          });

          const uploadBox = CL.h('button.studio-upload-dropzone', {
            type: 'button',
            onclick: () => fileIn.click(),
          },
            CL.h('div.upload-icon-circle', { html: CL.icon('upload') }),
            CL.h('strong', { text: t('ui.uploadLogo') }),
            CL.h('span', { text: t('ui.uploadHint') })
          );

          const uploadSection = CL.h('div.fg-section', null,
            uploadBox,
            fileIn
          );

          // Only a logo on the part being edited (the Cap tab never edits the Body's logo)
          const curGraphic = design.layers.find((l) => l.id === selectedLayerId && l.part === targetPart && l.type !== 'text')
            || design.layers.find((l) => l.part === targetPart && (l.type === 'image' || l.type === 'shape'));

          let graphicSection = null;
          if (curGraphic) {
            selectedLayerId = curGraphic.id;
            const isImg = curGraphic.type === 'image';
            const curScale = isImg ? Math.round(curGraphic.image.w) : Math.round(curGraphic.shape.w);
            const curRot = Math.round(curGraphic.rotation || 0);
            const curPctX = Math.round((curGraphic.x ?? 0.5) * 100);
            const curPctY = Math.round((curGraphic.y ?? 0.5) * 100);

            const applyScale = (v) => {
              delete curGraphic.fit;
              curGraphic.free = true;
              if (isImg) {
                curGraphic.image.h = v * imgRatio(curGraphic.image);
                curGraphic.image.w = v;
              } else {
                curGraphic.shape.w = v;
                if (curGraphic.shape.kind !== 'line') curGraphic.shape.h = v;
              }
              render2DCanvas();
            };

            const gxField = scrubField({
              id: 'fgInputX',
              prefix: 'X',
              title: t('ui.hPos'),
              value: curPctX,
              min: 15,
              max: 85,
              unit: '%',
              scrubScale: 0.35,
              onInput: (v) => { curGraphic.x = CL.clamp(v / 100, ...xRange(curGraphic)); render2DCanvas(); },
              onCommit: () => { showPos(curGraphic); pushHistory(); },
            });
            const gyField = scrubField({
              id: 'fgInputY',
              prefix: 'Y',
              title: t('ui.vPos'),
              value: curPctY,
              min: 12,
              max: 88,
              unit: '%',
              scrubScale: 0.35,
              onInput: (v) => { curGraphic.y = CL.clamp(v / 100, ...yRange(curGraphic)); render2DCanvas(); },
              onCommit: () => { showPos(curGraphic); pushHistory(); },
            });
            const gwField = scrubField({
              id: 'fgInputGraphicW',
              prefix: 'W',
              title: t('ui.logoSize'),
              value: curScale,
              min: 14,
              max: 190,
              step: 2,
              unit: 'px',
              scrubScale: 0.4,
              showSteppers: true,
              onInput: (v) => {
                setRange(scaleSlider, v);
                applyScale(v);
              },
              onCommit: pushHistory,
            });
            const gRotField = scrubField({
              id: 'fgInputRot',
              prefix: '∠',
              title: t('ui.rotationAngle'),
              value: curRot,
              min: -180,
              max: 180,
              unit: '°',
              scrubScale: 0.7,
              onInput: (v) => {
                curGraphic.rotation = v;
                setRange(gRotSlider, v);
                render2DCanvas();
              },
              onCommit: pushHistory,
            });

            const scaleSlider = CL.h('input.fg-range', {
              'data-unit': ' px',
              'aria-valuetext': `${curScale} px`,
              'aria-label': t('ui.logoSize'),
              type: 'range',
              min: '14',
              max: '190',
              step: '2',
              value: String(curScale),
              oninput: () => {
                const v = parseInt(scaleSlider.value, 10);
                setRange(scaleSlider, v);
                gwField.input.value = String(v);
                applyScale(v);
              },
              onchange: pushHistory,
            });

            const gRotSlider = CL.h('input.fg-range#studioLayerRotSlider', {
              'data-unit': '°',
              'aria-valuetext': `${curRot}°`,
              'aria-label': t('ui.rotation'),
              type: 'range',
              min: '-180',
              max: '180',
              step: '1',
              value: String(curRot),
              oninput: () => {
                const v = parseInt(gRotSlider.value, 10);
                setRange(gRotSlider, v);
                curGraphic.rotation = v;
                gRotField.input.value = String(v);
                render2DCanvas();
              },
              onchange: pushHistory,
            });

            // ---- One-ink logos: a vector logo can print in one Pantone ink; a picture is drawn again as a vector first
            const im = isImg ? curGraphic.image : null;
            const isVec = !!(im && CL.logoVector.isSvg(im.src));
            const LV = CL.logoVector;
            const rgbHex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
            const curInk = im && im.ink ? (CL.pantone.byCode.get(im.ink.pantone) || CL.pantone.nearest(im.ink.color, { ink: true })) : null;
            const paintInk = (p) => inkLogo(im, p);
            const setLogoInk = (p) => { paintInk(p); fadeNext = true; pushHistory(); render2DCanvas(); renderStepPanel(); };
            // the colour the logo sits on (a clear part shows the lip colour inside)
            const behindLogo = () => {
              const part = design.parts[targetPart] || {};
              const f = part.fill || {};
              const cols = (f.stops ? f.stops.map((st) => (st.pantone === 'Clear' ? part.product && part.product.color : st.c)) : [f.color]).filter(Boolean);
              if (!cols.length) return { r: 255, g: 255, b: 255 };
              const rgb = cols.map((c) => CL.color.hexToRgb(c));
              return { r: rgb.reduce((a, c) => a + c.r, 0) / rgb.length, g: rgb.reduce((a, c) => a + c.g, 0) / rgb.length, b: rgb.reduce((a, c) => a + c.b, 0) / rgb.length };
            };
            // an ink that would vanish on the tube (red logo on a red tube) is swapped for white or black
            const visibleInk = (p) => {
              const A = CL.color.hexToRgb(p.screen), B = behindLogo();
              const rm = (A.r + B.r) / 2, dr = A.r - B.r, dg = A.g - B.g, db = A.b - B.b;
              const d = Math.sqrt((2 + rm / 256) * dr * dr + 4 * dg * dg + (2 + (255 - rm) / 256) * db * db);
              if (d >= 150) return p;
              const dark = 0.2126 * B.r + 0.7152 * B.g + 0.0722 * B.b < 140;
              return CL.pantone.byCode.get(dark ? 'Opaque White' : 'Black 6 C') || p;
            };
            let inkSection = null;
            if (isVec) {
              const oneInk = !!im.ink;
              const modeRow = im.traced ? null : CL.h('div.fg-seg', { role: 'radiogroup', 'aria-label': t('ui.logoColour') },
                [['orig', t('ui.logoOriginal')], ['one', t('ui.logoOneColour')]].map(([id, label]) => CL.h('button.fg-seg-btn' + ((id === 'one') === oneInk ? '.is-active' : ''), {
                  type: 'button', role: 'radio', 'aria-checked': String((id === 'one') === oneInk), text: label,
                  onclick: () => {
                    if ((id === 'one') === oneInk) return;
                    if (id === 'one') { setLogoInk(visibleInk(CL.pantone.byCode.get('Black 6 C') || CL.pantone.nearest('#111111', { ink: true }))); return; }
                    im.ink = null;
                    if (im.orig) im.src = im.orig;
                    fadeNext = true; pushHistory(); render2DCanvas(); renderStepPanel();
                  },
                })));
              let inkBits = [];
              if (oneInk) {
                const inkSaved = savedBox(curInk, { ink: true }, setLogoInk);
                const inkPicker = CL.PantonePicker({
                  value: curInk, ink: true,
                  onInput: (p) => { paintInk(p); render2DCanvas(); },
                  onCommit: () => { pushHistory(); renderStepPanel(); },
                  onPick: setLogoInk,
                });
                inkBits = [colourLine(curInk, { ink: true }, setLogoInk), colourBoard('print', curInk, setLogoInk), inkSaved, inkPicker];
              }
              inkSection = CL.h('div.fg-section.logo-ink', null,
                CL.h('div.fg-section-head', null, CL.h('span.fg-section-title', { text: t('ui.logoColour') })),
                modeRow,
                im.traced ? CL.h('p.logo-ink-note', { text: t('ui.vectorDoneNote') }) : null,
                ...inkBits);
            }
            // a picture: traced into one-colour vector paths (the picture itself is kept in memory, for "Detail")
            const here = () => root.isConnected && design.layers.includes(curGraphic); // after a wait: the Studio may be left, the step taken back
            const traceInto = async (raster, detail) => {
              const r = await LV.trace(raster, { detail });
              if (!here()) return null;
              im.orig = LV.toDataURL(r.text);
              im.vector = true; im.traced = true; im.detail = detail;
              im.ratio = r.h / r.w;
              im.h = im.w * im.ratio;
              if (curGraphic.fit) applyLevel(curGraphic, curGraphic.fit); else keepInside(curGraphic);
              return r;
            };
            let vecBtn = null;
            if (isImg && !isVec) {
              vecBtn = CL.h('button.btn.btn-second.btn-rect.logo-vec-btn', {
                type: 'button',
                style: { flex: 1, height: '40px', fontSize: '13.5px', borderRadius: '10px' },
                html: CL.icon('edit') + `<span>${CL.esc(t('ui.vectorize'))}</span>`,
                onclick: async () => {
                  if (vecBtn.disabled) return;
                  vecBtn.disabled = true;
                  vecBtn.setAttribute('aria-busy', 'true');
                  vecBtn.querySelector('span').textContent = t('ui.vectorizing');
                  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))); // the label shows first
                  try {
                    const raster = im.src;
                    // the most detail first; a picture too busy for it is drawn one step simpler, not refused
                    let r;
                    try { r = await traceInto(raster, 'high'); } catch (e1) {
                      if (!e1 || e1.message !== 'complex') throw e1;
                      // still nothing at the simpler step: the picture was too busy, say that
                      r = await traceInto(raster, 'mid').catch(() => { throw e1; });
                    }
                    if (!r) return;
                    tracedFrom.set(curGraphic.id, raster);
                    setLogoInk(visibleInk(CL.pantone.nearest(rgbHex(r.rgb), { ink: true })));
                    CL.toast(t('ui.vectorDone'));
                  } catch (err) {
                    if (!err || err.message !== 'complex') console.error(err);
                    CL.toast(t(err && err.message === 'complex' ? 'ui.vectorizeComplex' : 'ui.vectorizeFailed'), 'info');
                    vecBtn.disabled = false;
                    vecBtn.removeAttribute('aria-busy');
                    vecBtn.querySelector('span').textContent = t('ui.vectorize');
                  }
                },
              });
            }
            // after tracing (this visit): how much detail the drawing keeps
            const detailRow = isVec && im.traced && tracedFrom.has(curGraphic.id)
              ? CL.h('div.fg-seg.logo-detail', { role: 'radiogroup', 'aria-label': t('ui.traceDetail') },
                  [['low', t('ui.detailLow')], ['mid', t('ui.detailMid')], ['high', t('ui.detailHigh')]].map(([id, label]) => CL.h('button.fg-seg-btn' + ((im.detail || 'high') === id ? '.is-active' : ''), {
                    type: 'button', role: 'radio', 'aria-checked': String((im.detail || 'high') === id), text: label,
                    onclick: async () => {
                      if ((im.detail || 'high') === id) return;
                      try {
                        if (await traceInto(tracedFrom.get(curGraphic.id), id)) setLogoInk(curInk || CL.pantone.byCode.get('Black 6 C'));
                      } catch (err) {
                        if (!err || err.message !== 'complex') console.error(err);
                        CL.toast(t(err && err.message === 'complex' ? 'ui.vectorizeComplex' : 'ui.vectorizeFailed'), 'info');
                      }
                    },
                  })))
              : null;
            if (detailRow && inkSection) inkSection.insertBefore(CL.h('div.logo-detail-wrap', null, CL.h('span.logo-detail-label', { text: t('ui.traceDetail') }), detailRow), inkSection.children[1] || null);

            graphicSection = CL.h('div.fg-section', null,
              sizeRow(curGraphic),
              spotRow(curGraphic),
              advancedBox(
                CL.h('div.fg-grid-2', null, gxField.el, gyField.el),
                CL.h('div.fg-grid-2', null, gwField.el, gRotField.el),
                scaleSlider,
                gRotSlider
              ),
              vecBtn ? CL.h('div.logo-vec', null, vecBtn, CL.h('p.logo-vec-hint', { text: t('ui.vectorHint') })) : null,
              CL.h('div.fg-row.logo-actions', { style: { marginTop: '4px' } },
                isImg && !isVec ? CL.h('button.btn.btn-primary.btn-rect', {
                  style: { flex: '1 1 auto', height: '40px', fontSize: '13.5px', borderRadius: '10px' },
                  text: t('ui.removeBg'),
                  onclick: async () => {
                    try {
                      const cut = await CL.removeWhiteBackground(curGraphic.image.src, 236, 20);
                      if (!here()) return;
                      // what is on it keeps its shape, and fills the size that was chosen for it
                      const box = curGraphic.image;
                      Object.assign(box, { src: cut.src, w: box.w * cut.kw, h: box.h * cut.kh });
                      box.ratio = box.h / box.w;
                      if (curGraphic.fit) applyLevel(curGraphic, curGraphic.fit); else keepInside(curGraphic);
                      fadeNext = true; // a one-tap change: the tube blends into it
                      pushHistory();
                      render2DCanvas();
                    } catch (err) {
                      console.error(err);
                      CL.toast(t('ui.removeBgFailed'), 'info');
                    }
                  },
                }) : null,
                CL.h('button.btn.btn-danger.btn-rect', {
                  style: { height: '40px', fontSize: '13.5px', borderRadius: '10px', flex: isImg && !isVec ? '0 0 auto' : '1' },
                  html: CL.icon('trash') + `<span>${t('ui.remove')}</span>`,
                  onclick: () => removeLayer(curGraphic),
                })
              )
            );
            graphicSection._ink = inkSection;
          }

          stepBody.append(uploadSection);
          if (graphicSection) stepBody.append(graphicSection);
          if (graphicSection && graphicSection._ink) stepBody.append(graphicSection._ink);
        }

        // Final-step recap: every colour by Pantone code + the on-screen colour disclaimer
        /* ==========================================================
           16. Summary, first draw, keyboard and clean-up
           ========================================================== */
        function buildSummarySection() {
          const m = CL.models.getModel(design.model);
          const partRow = (part) => {
            const p = design.parts[part] || {};
            const pt = CL.pantone.of(p.fill), metal = CL.pantone.metalOf(p);
            return CL.h('div.flow-summary-row', null,
              CL.h('i', { style: { background: metal ? CL.render.metalCSS(metal) : pt ? pt.screen : '#ccc' } }),
              CL.h('span', { text: t(part === 'cap' ? 'flow.cap' : 'flow.body') }),
              // the codes read left to right in every language, so 'A → B' keeps its order in RTL
              CL.h('strong', null, `${t(CL.pantone.surfaceKey(p))} · `, CL.h('bdi', { dir: 'ltr', text: CL.pantone.describeFill(p.fill) }))
            );
          };
          const lip = CL.render.isClear(design.parts.base) && design.parts.base.product; // seen through a clear body
          const textLayers = (design.layers || []).filter((l) => l.type === 'text' && l.visible !== false);
          /** The inks of some layers in one line: a swatch cut into them, and their codes. */
          const inkRow = (step, inks) => {
            const met = new Map(inks.map(({ color, pantone }) => [CL.pantone.label(CL.pantone.of({ color, pantone }, { ink: true })), color]));
            if (!met.size) return null;
            const cuts = [...met.values()].map((c, i, all) => `${c} ${(i / all.length) * 100}% ${((i + 1) / all.length) * 100}%`);
            return CL.h('div.flow-summary-row', null,
              CL.h('i', { style: { background: `linear-gradient(90deg, ${cuts})` } }),
              CL.h('span', { text: t(step) }),
              CL.h('strong', { text: [...met.keys()].join(', ') }));
          };
          const logoInks = (design.layers || []).filter((l) => l.type === 'image' && l.visible !== false && l.image && l.image.ink).map((l) => l.image.ink);

          return CL.h('div.fg-section', null,
            CL.h('div.flow-summary', null,
              CL.h('div.flow-summary-row', null,
                CL.h('span', { text: t('landing.step1') }),
                CL.h('strong', { text: m.name })
              ),
              partRow('cap'),
              partRow('base'),
              lip
                ? CL.h('div.flow-summary-row', null,
                    CL.h('i', { style: { background: lip.color } }),
                    CL.h('span', { text: t('ui.lip') }),
                    CL.h('strong', { text: CL.pantone.label(CL.pantone.of(lip)) }))
                : null,
              inkRow('landing.step3', textLayers.map((l) => l.text)),
              inkRow('landing.step4', logoInks)
            ),
            colourNote()
          );
        }
        // folded to one line, as on the colour step
        const colourNote = () => CL.h('details.color-note-mini', null,
          CL.h('summary', { text: t('flow.noteTitle') }),
          CL.h('p', { text: t('flow.disclaimer') }));

        /** The same for the box, on its last step: size, paper (or artwork) and ink. */
        function buildBoxSummary() {
          const box = CL.box.of(design), L = CL.box.layout(design.model), art = box.art, C = CL.box.colours(box);
          const code = (c) => CL.pantone.label(CL.pantone.of(c, { ink: true }));
          const papers = art && art.src ? [] : [...(C.on ? C.stops.map((s) => ({ color: s.c, pantone: s.pantone })) : [C.sides]), ...C.rest.map((i) => ({ color: art.colors[i] }))];
          const row = (label, value) => CL.h('div.flow-summary-row', null, CL.h('span', { text: label }), CL.h('strong', null, CL.h('bdi', { dir: 'ltr', text: value })));
          const inks = CL.box.texts(box).filter(([, tx]) => tx.content);
          return CL.h('div.fg-section', null,
            CL.h('div.flow-summary', null,
              row(t('ui.size'), CL.models.sizeLabel(L)),
              row(t('landing.step2'), papers.length ? [...new Set(papers.map((c) => code(c)))].join(', ') : art.name || t('box.upload')),
              papers.length && inks.length ? row(t('landing.step3'), [...new Set(inks.map(([, tx]) => code(tx)))].join(', ')) : null),
            colourNote());
        }

        function refreshAll(soft = false) {
          // undo/redo swap the design: keep the name field in step
          titleInput.value = design.name || t('editor.untitled');
          matchSide();
          syncStepper();
          syncBoxStage();
          syncPartChips();
          render2DCanvas();
          // soft (undo, redo): the panel comes a frame after what stands on the stage, once for several pressed quickly
          if (!soft || noPanel()) renderStepPanel(); else panelSoon();
          syncShapes();
          syncSizes();
        }

        // A design opened with lettering (Customize in the Archive, Saved): its letters wait, unseen,
        // for their own face. Drawn at once in a stand-in face they were sized for it and jumped a moment
        // later (wider letters, a new size, then settling).
        // The Studio itself comes on show only with them (CL.ahead: it waits a moment at most), drawn while
        // it is still unseen. Letters that came after it had to fade in: the tube was then drawn twice in
        // sight, and the second drawing held every picture on the page for a quarter of a second.
        const openFaces = design.layers.filter((l) => l.type === 'text' && l.visible !== false);
        const faceHolder = root.querySelector('#canvasSvgHolder');
        if (openFaces.length && faceHolder) {
          faceHolder.classList.add('faces-pending');
          let late = false;
          const faces = Promise.all(openFaces.map((l) => waitFace(l.text)));
          const unseen = () => !document.documentElement.classList.contains('has-face') || !!root.closest('#app.is-entering');
          CL.ahead(Promise.race([faces, new Promise((r) => setTimeout(() => { late = true; r(); }, 1500))])).then(() => {
            if (!faceHolder.isConnected) return;
            render2DCanvas();
            if (unseen()) { faceHolder.classList.remove('faces-pending'); return; } // nobody saw them missing
            requestAnimationFrame(() => {
              faceHolder.classList.add('faces-in');
              faceHolder.classList.remove('faces-pending');
              setTimeout(() => faceHolder.classList.remove('faces-in'), 400);
            });
          });
          // a face slower than that (a slow line) blends in when it comes
          faces.then(() => { if (late && faceHolder.isConnected) whenFree(() => { fadeNext = true; render2DCanvas(); }); });
        }
        refreshAll();
        if (boxFirst()) syncBoxPhotos(); // a box on its own: the photos of its sizes at once, so step 01 never waits for them
        updateUndoRedoUI();
        // Using the panel selects the text / logo again
        stepBody.addEventListener('pointerdown', reselect);
        stepBody.addEventListener('focusin', reselect);
        root.addEventListener('pointerdown', (e) => {
          if (!canvasContainer.contains(e.target)) return;
          landGlide();
        }, true);

        // Figma Workspace Keyboard Shortcuts (Undo/Redo, Zoom +/-/0, Space Pan, Arrow Nudge)
        let nudgePending = false;
        const onKeyDown = (e) => {
          const ae = document.activeElement;
          const isEditingInput = ['INPUT', 'TEXTAREA', 'SELECT'].includes(ae?.tagName) || !!ae?.isContentEditable;

          // (the browser's own would save the page's file)
          if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 's') {
            if (!e.repeat) saveBtn.click();
            e.preventDefault();
            return;
          }

          // Let text fields keep their native undo/redo while typing (a slider or a switch has none: there it is the Studio's)
          const isTextUndo = (e.ctrlKey || e.metaKey) && ['z', 'y'].includes(e.key.toLowerCase());
          if (isEditingInput && isTextUndo && !/^(range|checkbox|radio)$/.test(ae.type)) return;

          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
            if (e.shiftKey) redo(); else undo();
            e.preventDefault();
            return;
          }
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
            redo();
            e.preventDefault();
            return;
          }
          // step 01: the row of photos (the shapes, or the sizes of a box on its own) covers the stage, whose keys rest meanwhile
          const row = stepId() === 'shape' ? shapes : sized ? sizes : null;
          if (row) {
            if (isEditingInput || e.ctrlKey || e.metaKey || e.altKey) return;
            const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
            if (n) row.step(n);
            else if ((e.key === 'Enter' || e.key === ' ') && ae === row.el) goToStep(row === shapes ? COLOUR_AT : 1);
            else if (e.key !== 'Backspace') return;
            e.preventDefault();
            return;
          }
          if ((e.ctrlKey || e.metaKey) && (e.key === '=' || e.key === '+')) {
            zoomBy(1.2);
            e.preventDefault();
            return;
          }
          if ((e.ctrlKey || e.metaKey) && e.key === '-') {
            zoomBy(1 / 1.2);
            e.preventDefault();
            return;
          }
          if ((e.ctrlKey || e.metaKey) && e.key === '0') {
            resetView();
            e.preventDefault();
            return;
          }

          if (isEditingInput) return;

          // Single keys with no modifier (+ - Delete Backspace arrows) act on the stage only while focus
          // is on the stage or nowhere in particular: on a button, a list or a radio they are that
          // control's own keys (an arrow on the font list moved the text, Backspace on "Small" deleted it)
          const onStage = !ae || ae === document.body || canvasContainer.contains(ae) && !ae.closest('button, a[href], [role="slider"], [role="radio"], [role="listbox"], [role="option"]');

          // Plain +/- zoom too, as the zoom button tooltips say
          if (!e.ctrlKey && !e.metaKey && !e.altKey && onStage) {
            if (e.key === '+' || e.key === '=') {
              zoomBy(1.2);
              e.preventDefault();
              return;
            }
            if (e.key === '-') {
              zoomBy(1 / 1.2);
              e.preventDefault();
              return;
            }
          }

          // Space on a focused button or link presses it; only elsewhere does it start panning
          const onControl = !!ae?.closest?.('button, a[href], summary, [role="slider"], [role="radio"]');
          if (e.code === 'Space' && !isSpaceDown && !onControl && !e.ctrlKey && !e.metaKey && !e.altKey) {
            isSpaceDown = true;
            canvasContainer.style.cursor = 'grab';
            e.preventDefault();
            return;
          }

          // Backspace off a text field never means "go back a page" here (some browsers did, leaving the Studio)
          if (e.key === 'Backspace') e.preventDefault();

          // the chosen lettering of the box, on its flat sheet
          if ((e.key === 'Delete' || e.key === 'Backspace') && onStage && boxShown() && boxView === '2d' && stepId() === BOX_ITEM.text) {
            e.preventDefault();
            CL.box.dropText(design.box, wordOn());
            pushHistory();
            holdItem();
            drawBox(true);
            renderStepPanel();
            return;
          }
          // Delete the selected text / logo
          if ((e.key === 'Delete' || e.key === 'Backspace') && onStage && activeView === '2d' && onLayers()) {
            const lyr = getActiveTargetLayer();
            if (lyr && !lyr.locked) {
              e.preventDefault();
              removeLayer(lyr);
              CL.toast(t('myDesigns.deleted') + ' · ' + (navigator.platform.includes('Mac') ? '⌘Z' : 'Ctrl+Z'), 'trash');
            }
            return;
          }

          // Arrow nudge active layer (not in the colour step: no layer is shown selected there, so the
          // arrows belong to the panel's colours, radios and knobs)
          if (boxShown() && onStage && e.key.startsWith('Arrow')) {
            const to = boxStage.nudge({ ArrowLeft: -1, ArrowRight: 1 }[e.key] || 0, { ArrowUp: -1, ArrowDown: 1 }[e.key] || 0, e.shiftKey);
            if (to) { Object.assign(CL.box.item(design.box, to.what), to.put); nudgePending = true; drawBox(false); }
            e.preventDefault();
            return;
          }
          if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key) && onStage && onLayers()) {
            const lyr = getActiveTargetLayer();
            if (lyr && !lyr.locked) {
              const step = e.shiftKey ? 0.04 : 0.01;
              const [x0, x1] = xRange(lyr);
              const [y0, y1] = yRange(lyr);
              if (e.key === 'ArrowLeft') lyr.x = CL.clamp((lyr.x ?? 0.5) - step, x0, x1);
              if (e.key === 'ArrowRight') lyr.x = CL.clamp((lyr.x ?? 0.5) + step, x0, x1);
              if (e.key === 'ArrowUp') lyr.y = CL.clamp((lyr.y ?? 0.5) - step, y0, y1);
              if (e.key === 'ArrowDown') lyr.y = CL.clamp((lyr.y ?? 0.5) + step, y0, y1);
              e.preventDefault();
              nudgePending = true;
              render2DCanvas();
              const inX = document.getElementById('fgInputX');
              const inY = document.getElementById('fgInputY');
              if (inX) inX.value = String(Math.round(lyr.x * 100));
              if (inY) inY.value = String(Math.round(lyr.y * 100));
            }
          }
        };

        // Commit arrow-key nudges as one undo step (and persist the draft) once the key is released
        const arrowUp = () => { if (nudgePending) { nudgePending = false; pushHistory(); } };
        const spaceUp = () => { isSpaceDown = false; canvasContainer.style.cursor = ''; };
        const onKeyUp = (e) => { if (e.key.startsWith('Arrow')) arrowUp(); else if (e.code === 'Space') spaceUp(); };
        const onBlur = () => { arrowUp(); if (isSpaceDown) spaceUp(); }; // another window took over: the key's release is not heard here

        window.addEventListener('keydown', onKeyDown);
        window.addEventListener('keyup', onKeyUp);
        window.addEventListener('blur', onBlur);

        return () => {
          window.removeEventListener('keydown', onKeyDown);
          window.removeEventListener('keyup', onKeyUp);
          window.removeEventListener('blur', onBlur);
          window.removeEventListener('beforeunload', onUnload);
          window.removeEventListener('pagehide', onHide);
          CL.store.saveTab('edited', editedHere() || null);
          clearTimeout(typingSave);
          if (CL.leaveGuard === leaveGuard) CL.leaveGuard = null;
          if (CL.flight.stage === stage) CL.flight.stage = null;
          topFit.disconnect();
          shapes.dispose();
          photos.dispose();
          sizes.dispose();
          boxPhotos.dispose();
          if (endTour) endTour(true);
          if (preview3DInstance) preview3DInstance.dispose();
          if (boxStage) boxStage.destroy();
          window.removeEventListener('pointerup', letGo, true);
          window.removeEventListener('pointercancel', letGo, true);
          cancelAnimationFrame(zoomRaf); clearTimeout(bakeTimer);
          logoURLs.forEach((url) => URL.revokeObjectURL(url));
          logoURLs.clear();
        };
      },
    };
  }

  CL.pages.editor = createStudioPage(COLOUR_AT);
})(window.CL);
