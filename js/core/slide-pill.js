/* ==========================================================
   COSLAB — sliding highlight for every switch on the site
   (Body / Cap, 2D / 3D, the design steps, One colour / Gradient, Draft / Good / Studio,
   export choices …). The active button's own background is taken off and
   one pill behind the buttons slides to it instead. It only slides (and stretches to the new
   button's size); the text never changes weight, so nothing jumps.
   Works by itself: any group in GROUPS that appears on the page is picked up, also when a panel
   is drawn again (the pill then slides from where the old one stood).
   ========================================================== */
(function (CL) {
  /** [group selector, button selector inside it] */
  const GROUPS = [
    ['.canvas-part-Quickbar', '.canvas-part-chip'],
    ['.studio-stepper', '.studio-step-pill'],
    ['.segmented', 'button'],
    ['.fg-seg', '.fg-seg-btn'],
  ];
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  // While the page is still loading (fonts arriving, the Studio drawing its panels), pills take their
  // place without sliding: a refresh showed them gliding across from where the first layout put them.
  let booting = true;
  const groups = new Set();
  const last = new Map(); // signature of a group -> index of its last active button (for groups drawn again)

  const itemsOf = (g) => [...g.children].filter((c) => c.matches(g._slideItem) && c.offsetParent !== null);
  // which group this is: its kind, its place among groups of that kind on the page, and its buttons' labels
  const signature = (g) => g._slideSel + '#' + [...document.querySelectorAll(g._slideSel)].indexOf(g) + '|' + [...g.children].filter((c) => c.matches(g._slideItem)).map((c) => c.textContent.trim()).join('|');

  /** The look of an active button as the stylesheet gives it: read from a hidden copy in a copy
   *  of the group without the slide styling (the real button is not touched, so nothing flickers). */
  function lookOf(g, btn) {
    const key = btn.className + '|' + (document.documentElement.getAttribute('data-theme') || '');
    if (g._slideLook && g._slideLook.key === key) return g._slideLook;
    const box = document.createElement(g.tagName);
    box.className = g.className.replace(/\bhas-slide\b/, '');
    box.setAttribute('aria-hidden', 'true');
    box.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;left:-9999px;top:0;transition:none';
    const copy = btn.cloneNode(true);
    copy.style.transition = 'none';
    box.append(copy);
    (g.parentNode || document.body).append(box);
    const cs = getComputedStyle(copy);
    const look = { key, bg: cs.backgroundColor, bgi: cs.backgroundImage, shadow: cs.boxShadow, radius: cs.borderRadius };
    box.remove();
    g._slideLook = look;
    return look;
  }

  const paint = (pill, look) => {
    pill.style.background = look.bgi && look.bgi !== 'none' ? look.bgi : look.bg;
    pill.style.boxShadow = look.shadow;
    pill.style.borderRadius = look.radius;
  };

  function place(g, animate) {
    const pill = g._slidePill;
    const items = itemsOf(g);
    const btn = items.find((b) => b.classList.contains('is-active'));
    if (!btn || !g.isConnected) { pill.style.opacity = '0'; return; }
    const look = lookOf(g, btn);
    const sig = signature(g);
    last.set(sig, items.indexOf(btn));
    const x = btn.offsetLeft, y = btn.offsetTop, w = btn.offsetWidth, h = btn.offsetHeight;
    const same = g._slideAt && g._slideAt.x === x && g._slideAt.y === y && g._slideAt.w === w && g._slideAt.h === h;
    if (pill.style.opacity !== '1') pill.style.transition = 'none'; // a pill not shown yet takes its colour at once
    paint(pill, look);
    if (same && pill.style.opacity === '1') return;
    pill.style.transition = animate && !booting && !reduce() && g._slideAt ? '' : 'none';
    pill.style.width = w + 'px';
    pill.style.height = h + 'px';
    pill.style.transform = `translate(${x}px, ${y}px)`;
    pill.style.opacity = '1';
    g._slideAt = { x, y, w, h };
    if (pill.style.transition === 'none') { void pill.offsetWidth; pill.style.transition = ''; }
  }

  /** Gives every new switch on the page its pill. All of them together, reading first and writing after:
   *  one by one, a panel with four switches was laid out a dozen times, a stutter as its step opened. */
  function attachAll() {
    const fresh = [];
    GROUPS.forEach(([sel, item]) => document.querySelectorAll(sel).forEach((g) => {
      if (g._slidePill) return;
      g._slideSel = sel;
      g._slideItem = item;
      fresh.push({ g, bare: getComputedStyle(g).position === 'static', btns: [...g.children].filter((c) => c.matches(item)) });
    }));
    if (!fresh.length) return;
    fresh.forEach((f) => { const on = f.btns.find((b) => b.classList.contains('is-active')); if (on) lookOf(f.g, on); });
    fresh.forEach(({ g, bare, btns }) => {
      if (bare) g.style.position = 'relative';
      const pill = document.createElement('i');
      pill.className = 'slide-pill';
      pill.setAttribute('aria-hidden', 'true');
      g.prepend(pill);
      g._slidePill = pill;
      // the buttons give up their own background at once (no fade): a fade under the pill showed
      // two highlights for a moment and the switch flickered each time its panel was drawn again
      btns.forEach((b) => { b.style.transition = 'none'; });
      g.classList.add('has-slide');
      groups.add(g);
    });
    // a group drawn again (the panel was re-rendered): its pill starts on the button that was active before
    fresh.forEach((f) => {
      const items = itemsOf(f.g), b = items[last.get(signature(f.g))];
      if (b) f.from = { x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight, look: lookOf(f.g, items.find((x) => x.classList.contains('is-active')) || b) };
    });
    fresh.forEach(({ g, btns, from }) => {
      btns.forEach((b) => { b.style.transition = ''; });
      if (!from) return;
      const pill = g._slidePill;
      g._slideAt = from;
      pill.style.transition = 'none';
      paint(pill, from.look); // its colour from the start: a new pill faded in from clear while it slid, which flickered
      pill.style.width = from.w + 'px';
      pill.style.height = from.h + 'px';
      pill.style.transform = `translate(${from.x}px, ${from.y}px)`;
      pill.style.opacity = '1';
    });
    void fresh[0].g.offsetWidth; // the start places are taken in, so the moves below slide from them
    // slide to the active button now. (Waiting a frame let the size watcher below place the pill
    // first, without sliding, whenever the group was drawn inside a frame callback: it then
    // jumped on some changes and slid on others.)
    fresh.forEach(({ g, from }) => {
      if (from) g._slidePill.style.transition = '';
      place(g, !!from);
      // its buttons change size (fonts arriving, the window or a panel resized): follow without sliding
      if (window.ResizeObserver) {
        g._slideRO = new ResizeObserver(() => place(g, false));
        g._slideRO.observe(g);
        itemsOf(g).forEach((b) => g._slideRO.observe(b));
      }
    });
  }

  let queued = false;
  function scan() {
    queued = false;
    groups.forEach((g) => { if (!g.isConnected) { g._slideRO && g._slideRO.disconnect(); groups.delete(g); } });
    attachAll();
    groups.forEach((g) => place(g, true));
  }
  const queue = () => { if (!queued) { queued = true; requestAnimationFrame(scan); } };

  function start() {
    // react to a button turning active, groups appearing or being shown; not to our own changes
    const ours = (n) => n && n.nodeType === 1 && (n.classList.contains('slide-pill') || n.style.visibility === 'hidden' && n.getAttribute('aria-hidden') === 'true');
    // Only changes that can touch a switch count: a text changing (the zoom's "100%" on every frame
    // of a zoom) or a class on something with no switch in or around it used to start a full scan,
    // which measured every switch on the page: a stutter on each frame of a zoom.
    const ALL = GROUPS.map(([sel]) => sel).join(', ');
    const near = (el) => el.nodeType === 1 && !ours(el) && (el.closest(ALL) || el.querySelector(ALL));
    new MutationObserver((list) => {
      if (!list.some((m) => m.type === 'attributes' ? near(m.target) : [...m.addedNodes].some(near) || [...m.removedNodes].some((n) => n.nodeType === 1 && !ours(n) && (n.matches(ALL) || n.querySelector(ALL) || (m.target.nodeType === 1 && m.target.closest(ALL)))))) return;
      // a group drawn again gets its pill before the next paint, so it never shows a frame without it
      if (list.some((m) => m.addedNodes.length)) attachAll();
      queue();
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden'] });
    new MutationObserver(queue).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    window.addEventListener('resize', queue, { passive: true });
    const settle = () => { queue(); setTimeout(() => { booting = false; }, 400); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(settle); else settle();
    queue();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

})(window.CL = window.CL || {});
