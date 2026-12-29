/* ==========================================================
   COSLAB — the footer (index.html .site-footer, css/layout.css)
   CL.footer.init(): its name comes up letter by letter the first time it is seen
   ========================================================== */
(function (CL) {
  function init() {
    const foot = document.getElementById('siteFooter'), name = foot && foot.querySelector('.footer-name');
    if (!name || !window.IntersectionObserver || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    letters(name);
    foot.classList.add('is-waiting');
    const seen = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      seen.disconnect();
      foot.classList.remove('is-waiting');
    }, { threshold: 0.35 });
    seen.observe(name);
  }

  /** The name in letters of their own, standing where they stood in the word. */
  function letters(name) {
    const word = name.textContent;
    name.replaceChildren(...[...word].map((c, i) => {
      const s = document.createElement('span');
      s.textContent = c;
      s.style.setProperty('--i', i);
      return s;
    }));
  }

  CL.footer = { init };
})(window.CL = window.CL || {});
