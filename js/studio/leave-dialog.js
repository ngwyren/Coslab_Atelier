/* ==========================================================
   COSLAB Studio — the "Save before leaving?" dialog
   CL.studio.askLeave(kind, share) → Promise of 'save' | 'discard' | 'stay' | { share: author }
   kind 'leave': leaving with unsaved changes (Stay · Don't save · Save)
   kind 'save' : the Save button's own dialog (Cancel · Save)
   Both can also send the design to the Archive under the author's name (not with share false: a design
   made for its box, the Archive pictures the lipstick).
   The Save button's own also names the design: { name, rename(name) }. On a phone nothing else does (the
   top bar has no room for its title).
   Look: css/editor.css, .leave-*
   ========================================================== */
(function (CL) {
  CL.studio = CL.studio || {};

  /** Resolves 'save', 'discard', 'stay' or { share: author }. kind 'save': the Save button's own
   *  dialog (same card, no "Don't save"): saving, with the Archive switch beside it. */
  function askLeave(kind = 'leave', share = true, naming = null) {
    const saving = kind === 'save';
    return new Promise((resolve) => {
      const close = (v) => {
        if (!take()) return;
        ro.disconnect();
        if (CL.Preview3D) CL.Preview3D.hold = false;
        resolve(v);
      };
      // Saving can also send the design to the Archive, with the author's name: it is rendered after leaving
      const author = CL.h('input.input', { type: 'text', maxlength: '16', autocomplete: 'name', placeholder: t('ui.authorName'),
        'aria-label': t('ui.authorName'), 'aria-required': 'true', // the placeholder alone names it poorly and goes on typing
        value: CL.store.authorName(), oninput: () => CL.fieldError(author, null) });
      const nameField = CL.h('label.leave-author-field', null, CL.h('span', { html: CL.icon('user'), 'aria-hidden': 'true' }), author);
      nameField.inert = true;
      // A small card: what it does on the left, a switch on the right; on, the author's name opens inside it.
      // Opening only slides and fades (transform, opacity), so a phone plays it at full frame rate: the
      // layout is always the open one, and while closed the card's and the dialog's lower edges ride up
      // on clips over the name's row (css/editor.css, .leave-clip).
      const shareBox = CL.h('input.leave-switch', { type: 'checkbox', role: 'switch', onchange: () => {
        modal.classList.toggle('is-sharing', shareBox.checked);
        nameField.inert = !shareBox.checked; // under the card's edge while off: out of focus and readers
        // a phone would pop its keyboard up halfway through the opening: there the name waits for a tap
        if (shareBox.checked && !author.value && matchMedia('(pointer: fine)').matches) author.focus({ preventScroll: true });
      } });
      const shareRow = CL.h('div.leave-share', null,
        CL.h('div.leave-share-in', null,
          CL.h('label.leave-share-head', null,
            CL.h('span.leave-share-icon', { 'aria-hidden': 'true' },
              CL.h('span', { html: CL.icon('sparkles') }),
              CL.h('span.leave-share-icon-on', { html: CL.icon('sparkles') })),
            CL.h('span.leave-share-text', null,
              CL.h('strong', { text: t('ui.toArchive') }),
              CL.h('small', { text: t('ui.toArchiveHint') })),
            shareBox),
          nameField),
        CL.h('span.leave-share-cap', { 'aria-hidden': 'true' }));
      const title = naming && CL.h('input.input.leave-name', { type: 'text', maxlength: '60', autocomplete: 'off', enterkeyhint: 'done', placeholder: t('ui.designName'),
        'aria-label': t('ui.designName'), value: naming.name, onkeydown: (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); saveB.click(); } } });
      const saveB = CL.h('button.btn.btn-second.leave-save', { type: 'button', text: t('editor.save'), onclick: () => {
        if (shareBox.checked && !author.value.trim()) { CL.fieldError(author, t('ui.authorNeeded'), true).focus(); return; }
        if (naming) naming.rename(title.value);
        close(shareBox.checked ? { share: author.value.trim() } : 'save');
      } });
      // The question heads the dialog; under it Stay, Don't save and Save share one even row.
      const clip = CL.h('div.leave-clip', null,
        CL.h('div.leave-body', null,
          CL.h('h3#leaveTitle', { text: t(saving ? 'ui.saveTitle' : 'ui.leaveTitle') }),
          CL.h('p#leaveMsg', { text: t(saving ? 'ui.saveMsg' : 'ui.leaveMsg') }),
          title,
          share ? shareRow : null,
          CL.h('div.leave-actions' + (saving ? '.is-two' : ''), null,
            CL.h('button.btn.btn-ghost.leave-stay', { type: 'button', text: t(saving ? 'common.cancel' : 'ui.leaveStay'), onclick: () => close('stay') }),
            saving ? null : CL.h('button.btn.btn-danger', { type: 'button', text: t('ui.leaveDiscard'), onclick: () => close('discard') }),
            saveB)),
        CL.h('span.leave-cap', { 'aria-hidden': 'true' }));
      const modal = CL.h('div.modal.leave-modal' + (share ? '' : '.is-plain'), { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'leaveTitle', 'aria-describedby': 'leaveMsg' },
        CL.h('span.leave-shadow', { 'aria-hidden': 'true' }), clip);
      const take = CL.dialog(modal, () => close('stay')), bd = modal.parentNode;
      // Ctrl+S (⌘S) here is this card's Save: the dialog keeps keys from the Studio's own, and the browser would save the page's file
      modal.addEventListener('keydown', (e) => {
        if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || e.key.toLowerCase() !== 's') return;
        e.preventDefault();
        e.stopPropagation(); // (the card is gone by the time the key reaches the window: there it would open a new one)
        if (!e.repeat) saveB.click();
      });
      if (CL.Preview3D) CL.Preview3D.hold = true; // the live 3D view behind stops drawing while this is open (it is blurred there anyway)
      // the shadow keeps to the visible height: closed, the name's row is clipped off the bottom
      // (set at once when the dialog opens, eased when a new width wraps the text differently)
      const shade = modal.firstChild;
      const fit = (first) => {
        const h = clip.offsetHeight, d = parseFloat(getComputedStyle(modal).getPropertyValue('--leave-d'));
        if (!(h > d)) return;
        if (first === true) shade.style.transition = 'none';
        modal.style.setProperty('--leave-k', ((h - d) / h).toFixed(4));
        bd.style.setProperty('--leave-half', ((h + d) / 2).toFixed(1) + 'px'); // taller on phones, where the answers stack
        if (first === true) { shade.getBoundingClientRect(); shade.style.transition = ''; }
      };
      fit(true);
      const ro = new ResizeObserver(fit);
      ro.observe(clip);
      setTimeout(() => { if (bd.isConnected) saveB.focus(); }, 30);
    });
  }

  CL.studio.askLeave = askLeave;
})(window.CL);
