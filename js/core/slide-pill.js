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

  /** In a closed <details>: nobody sees it, and measuring it has the browser lay out all that is folded away, on every press.
   *  Its switches get their pills, or have them put in place, as it is opened (start, below). */
  const folded = (g) => !!g.closest('details:not([open])');
  const itemsOf = (g) => [...g.children].filter((c) => c.matches(g._slideItem) && c.offsetParent !== null);
  // which group this is: its kind, its place among groups of that kind on the page, and its buttons' labels
  const signature = (g) => g._slideSel + '#' + [...document.querySelectorAll(g._slideSel)].indexOf(g) + '|' + [...g.children].filter((c) => c.matches(g._slideItem)).map((c) => c.textContent.trim()).join('|');

  // a panel drawn again has new switches that look as the old ones did: each look is read once. What the
  // stylesheet can tell apart is in the key: the classes from the button up to the page, and the theme.
  const looks = new Map();
  const lookKey = (g, own) => {
    let key = own;
    for (let el = g; el; el = el.parentElement) key += '|' + el.tagName + (el.id || '') + '.' + (el === g ? el.className.replace(/\bhas-slide\b/, '').trim() : el.className);
    return key;
  };
  /** The look of an active button as the stylesheet gives it: read from a hidden copy in a copy
   *  of the group without the slide styling (the real button is not touched, so nothing flickers). */
  function lookOf(g, btn) {
    const own = btn.className + '|' + (document.documentElement.getAttribute('data-theme') || '');
    if (g._slideLook && g._slideLook.own === own) return g._slideLook.look;
    const key = lookKey(g, own), known = looks.get(key);
    if (known) { g._slideLook = { own, look: known }; return known; }
    const box = document.createElement(g.tagName);
    box.className = g.className.replace(/\bhas-slide\b/, '');
    box.setAttribute('aria-hidden', 'true');
    box.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;left:-9999px;top:0;transition:none';
    const copy = btn.cloneNode(true);
    copy.style.transition = 'none';
    box.append(copy);
    (g.parentNode || document.body).append(box);
    const cs = getComputedStyle(copy);
    const look = { bg: cs.backgroundColor, bgi: cs.backgroundImage, shadow: cs.boxShadow, radius: cs.borderRadius };
    box.remove();
    g._slideLook = { own, look };
    if (!booting) looks.set(key, look); // while the page loads its styles may still be on their way
    return look;
  }

  const paint = (pill, look) => {
    if (pill._look === look) return;
    pill._look = look;
    pill.style.background = look.bgi && look.bgi !== 'none' ? look.bgi : look.bg;
    pill.style.boxShadow = look.shadow;
    pill.style.borderRadius = look.radius;
  };

  const spotOf = (b, look) => ({ x: b.offsetLeft, y: b.offsetTop, w: b.offsetWidth, h: b.offsetHeight, look });
  /** Where a group's pill belongs: at its active button (null: it has none on show). Only reads. */
  function goalOf(g) {
    const items = g.isConnected ? itemsOf(g) : [];
    const btn = items.find((b) => b.classList.contains('is-active'));
    if (!btn) return null;
    last.set(signature(g), items.indexOf(btn));
    return spotOf(btn, lookOf(g, btn));
  }
  /** Puts it there. Only writes; true: it was put there without a slide, which the next one must not begin from (place). */
  function put(g, to, animate) {
    const pill = g._slidePill;
    if (!to) { pill.style.opacity = '0'; return false; }
    const { x, y, w, h, look } = to, at = g._slideAt;
    const same = at && at.x === x && at.y === y && at.w === w && at.h === h;
    if (pill.style.opacity !== '1') pill.style.transition = 'none'; // a pill not shown yet takes its colour at once
    paint(pill, look);
    if (same && pill.style.opacity === '1') return false;
    pill.style.transition = animate && !booting && !reduce() && at ? '' : 'none';
    pill.style.width = w + 'px';
    pill.style.height = h + 'px';
    pill.style.transform = `translate(${x}px, ${y}px)`;
    pill.style.opacity = '1';
    g._slideAt = to;
    return pill.style.transition === 'none';
  }
  /** Every group in the list, all read before any is written: in turns, each one laid the page out again. */
  function place(all, animate) {
    const list = all.filter((g) => !folded(g)), goals = list.map(goalOf), jumped = list.filter((g, i) => put(g, goals[i], animate(g)));
    if (jumped.length) void jumped[0].offsetWidth;
    jumped.forEach((g) => { g._slidePill.style.transition = ''; });
  }

  /** Gives every new switch on the page its pill. All of them together, reading first and writing after:
   *  one by one, a panel with four switches was laid out a dozen times, a stutter as its step opened. */
  function attachAll() {
    const fresh = [];
    GROUPS.forEach(([sel, item]) => document.querySelectorAll(sel).forEach((g) => {
      if (g._slidePill || folded(g)) return;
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
      if (b) f.from = spotOf(b, lookOf(f.g, items.find((x) => x.classList.contains('is-active')) || b));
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
    fresh.forEach(({ g, from }) => { if (from) g._slidePill.style.transition = ''; });
    place(fresh.map((f) => f.g), (g) => !!g._slideAt);
    fresh.forEach(({ g }) => {
      // its buttons change size (fonts arriving, the window or a panel resized): follow without sliding
      if (window.ResizeObserver) {
        g._slideRO = new ResizeObserver(() => place([g], () => false));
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
    place([...groups], () => true);
  }
  /** For a panel just drawn: its switches get their pills now, before anything else in it is measured. */
  CL.slidePills = attachAll;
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
      const opened = list.filter((m) => m.attributeName === 'open' && m.target.open).map((m) => m.target);
      if (opened.length || list.some((m) => m.addedNodes.length)) attachAll();
      if (opened.length) place([...groups].filter((g) => opened.some((d) => d.contains(g))), () => false);
      queue();
    }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'hidden', 'open'] });
    new MutationObserver(queue).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    window.addEventListener('resize', () => { looks.clear(); queue(); }, { passive: true }); // another width can have other looks
    const settle = () => { queue(); setTimeout(() => { booting = false; }, 400); };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(settle); else settle();
    queue();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

})(window.CL = window.CL || {});
