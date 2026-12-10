/* ==========================================================
   COSLAB Studio — small form parts shared by the panels
   - CL.studio.setRange(el, v): sets a slider and what a screen reader says for it
   - CL.studio.scrubField({…}): a number box with a draggable label
   - the folded colour notes (.color-note-mini) open and close with a glide
   ========================================================== */
(function (CL) {
  CL.studio = CL.studio || {};

  // The folded colour note opens and closes with a glide: its height eases to the new one while the
  // text fades and rises in (or out). Pressed again half way, it turns back from where it is.
  document.addEventListener('click', (e) => {
    const sum = e.target.closest && e.target.closest('.color-note-mini > summary');
    if (!sum) return;
    const box = sum.parentNode, text = box.querySelector('p');
    if (!box.animate || !text || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    e.preventDefault();
    const from = box.getBoundingClientRect().height;
    const opening = !box.classList.contains('is-open');
    (box._moves || []).forEach((a) => a.cancel());
    box.classList.toggle('is-open', opening);
    box.open = true;
    const shut = sum.getBoundingClientRect().height, full = box.scrollHeight;
    const to = opening ? full : shut;
    const ease = 'cubic-bezier(0.22, 1, 0.36, 1)', ms = opening ? 380 : 260;
    const height = box.animate([{ height: from + 'px', overflow: 'hidden' }, { height: to + 'px', overflow: 'hidden' }], { duration: ms, easing: ease });
    const fade = text.animate(opening
      ? [{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }]
      : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-4px)' }],
    { duration: ms, easing: ease, fill: 'forwards' });
    box._moves = [height, fade];
    height.finished.then(() => { box._moves = []; fade.cancel(); if (!opening) box.open = false; }, () => {});
  });

  // Sets a range slider and the value text a screen reader says with its unit ('-90°', '13 px'):
  // the unit is in data-unit. Use it for every change made from code, so the two never disagree.
  function setRange(el, v) {
    el.value = String(v);
    el.setAttribute('aria-valuetext', el.value + (el.dataset.unit || ''));
  }


  /** A number box whose label can be dragged sideways to change the value (like Figma's inspector).
   *  Returns { el, input }. onInput runs while it changes, onCommit once it settles. */
  function scrubField({
    id,
    prefix,
    title,
    value,
    min,
    max,
    step = 1,
    unit = '',
    scrubScale = 0.5,
    showSteppers = false,
    onInput,
    onCommit,
  }) {
    const field = CL.h('div.fg-field', { title: title || '' });

    const inputEl = CL.h('input.fg-num-input', {
      'aria-label': title || prefix,
      id: id || '',
      type: 'number',
      min: String(min),
      max: String(max),
      step: String(step),
      value: String(value),
    });

    const clampVal = (v) => {
      const n = Number(v);
      if (Number.isNaN(n)) return value;
      return CL.clamp(Math.round(n / step) * step, min, max);
    };

    inputEl.addEventListener('input', () => {
      if (inputEl.value === '' || inputEl.value === '-') return;
      const v = clampVal(inputEl.value);
      if (onInput) onInput(v);
    });

    inputEl.addEventListener('change', () => {
      const v = clampVal(inputEl.value);
      inputEl.value = String(v);
      if (onInput) onInput(v);
      if (onCommit) onCommit(v);
    });

    const prefixEl = CL.h('span.fg-prefix.is-scrub', {
      text: prefix,
      title: title ? `${title} (${t('ui.scrubHint')})` : t('ui.scrubHint'),
    });

    prefixEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const startX = e.clientX;
      const startVal = parseFloat(inputEl.value) || 0;
      let latestVal = startVal;
      field.classList.add('is-scrubbing');
      document.body.style.cursor = 'ew-resize';

      const onMove = (ev) => {
        const delta = (ev.clientX - startX) * (ev.shiftKey ? scrubScale * 2 : scrubScale);
        latestVal = clampVal(startVal + delta);
        inputEl.value = String(latestVal);
        if (onInput) onInput(latestVal);
      };

      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
        field.classList.remove('is-scrubbing');
        document.body.style.cursor = '';
        if (latestVal !== startVal && onCommit) onCommit(latestVal);
      };

      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
    });

    field.append(prefixEl, inputEl);
    if (unit) field.append(CL.h('span.fg-unit', { text: unit }));

    if (showSteppers) {
      const stepWrap = CL.h('div.fg-stepper-btns', null,
        CL.h('button.fg-step-mini', {
          type: 'button',
          text: '−',
          'aria-label': (title || prefix) + ' −',
          onclick: () => {
            const next = clampVal((parseFloat(inputEl.value) || 0) - step);
            inputEl.value = String(next);
            if (onInput) onInput(next);
            if (onCommit) onCommit(next);
          },
        }),
        CL.h('button.fg-step-mini', {
          type: 'button',
          text: '+',
          'aria-label': (title || prefix) + ' +',
          onclick: () => {
            const next = clampVal((parseFloat(inputEl.value) || 0) + step);
            inputEl.value = String(next);
            if (onInput) onInput(next);
            if (onCommit) onCommit(next);
          },
        })
      );
      field.append(stepWrap);
    }

    return { el: field, input: inputEl };
  }

  Object.assign(CL.studio, { setRange, scrubField });
})(window.CL);
