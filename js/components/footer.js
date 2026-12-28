/* ==========================================================
   COSLAB — the footer's life (index.html .site-footer, css/layout.css)
   CL.footer.init(): its name comes up letter by letter the first time it is seen, and the light behind it goes
   after the pointer, easing. Without a pointer (touch) the light drifts by itself, in CSS, while it is on screen.
   Only transforms change; nothing runs while the footer is out of sight or the light has arrived.
   ========================================================== */
(function (CL) {
  const EASE = 0.075; // share of the way left the light covers per 60 Hz frame

  function init() {
    const foot = document.getElementById('siteFooter');
    if (!foot || !window.IntersectionObserver || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    foot.classList.add('is-waiting');
    new IntersectionObserver(([e]) => foot.classList.toggle('is-on', e.isIntersecting)).observe(foot);
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      foot.classList.remove('is-waiting');
    }, { threshold: 0.35 });
    seen.observe(foot.querySelector('.footer-name'));
    if (matchMedia('(hover: hover) and (pointer: fine)').matches) follow(foot, foot.querySelector('.footer-glow i:last-child'));
  }

  function follow(foot, light) {
    let at = null, to = null, raf = 0, last = 0;
    const step = (now) => {
      const k = 1 - Math.pow(1 - EASE, CL.clamp((now - last) / 16.667, 0, 4));
      last = now;
      at.x += (to.x - at.x) * k;
      at.y += (to.y - at.y) * k;
      light.style.transform = `translate3d(${CL.round(at.x, 1)}px, ${CL.round(at.y, 1)}px, 0)`;
      raf = Math.hypot(to.x - at.x, to.y - at.y) > 0.5 ? requestAnimationFrame(step) : 0;
    };
    foot.addEventListener('pointermove', (e) => {
      const r = foot.getBoundingClientRect();
      if (!at) { const m = new DOMMatrixReadOnly(getComputedStyle(light).transform); at = { x: m.e, y: m.f }; }
      to = { x: e.clientX - r.left, y: e.clientY - r.bottom };
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); }
    }, { passive: true });
  }

  CL.footer = { init };
})(window.CL = window.CL || {});
