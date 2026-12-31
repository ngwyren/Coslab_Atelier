/* ==========================================================
   Utilities — global namespace CL
   ========================================================== */
(function (global) {
  const CL = (global.CL = global.CL || {});

  CL.uid = (p = 'id') => p + '_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
  CL.clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  /** Smooth 0 to 1 while t goes from a to b: starts and stops gently (the 2D / 3D switch, the folding box). */
  CL.ease = (t, a = 0, b = 1) => { const x = CL.clamp((t - a) / (b - a), 0, 1); return x * x * x * (x * (6 * x - 15) + 10); };
  /** One step (dt seconds) of a spring that never swings past its end: it stands at x with the speed v (a second) → [x, v]. It sets off
   *  from rest, goes on at the speed it has when its end is moved on the way, and comes to rest. pace: there in about 5 / pace s. */
  CL.spring = (x, v, home, pace, dt) => {
    const d = x - home, c = v + pace * d, e = Math.exp(-pace * dt);
    return [home + (d + c * dt) * e, (v - c * pace * dt) * e];
  };
  /** A curve of css/tokens.css for element.animate: 'move' (from one place on the screen to another), 'touch' (sooner away), 'out' (coming in), 'fade' (a veil or a picture fading, a wipe), 'away' (leaving). */
  CL.curve = (name) => getComputedStyle(document.documentElement).getPropertyValue('--ease-' + name).trim() || 'ease';
  CL.round = (v, d = 2) => Math.round(v * 10 ** d) / 10 ** d;
  /** Fades an element from one opacity to another by hand, on the layer of the page it is drawn on. As an animation the browser
   *  gives it a layer of its own and draws it again when that is over: letters then moved by half a pixel. The latest fade of
   *  an element counts; el._fade.end() ends it at once. A late frame slows it, it never jumps. */
  CL.fade = (el, from, to, ms, done) => {
    const own = Number(el.getAttribute('opacity') || 1), put = (v) => { el.style.opacity = CL.round(own * v, 3); };
    const run = el._fade = { end() {
      if (el._fade !== run) return;
      delete el._fade;
      if (to === 1) el.style.opacity = ''; else put(to);
      if (done) done();
    } };
    let at = 0, last = 0;
    const step = (now) => {
      if (el._fade !== run) return;
      if (last) at += Math.min(34, now - last);
      last = now;
      const x = at / ms;
      if (x >= 1) { run.end(); return; }
      put(from + (to - from) * CL.ease(x));
      requestAnimationFrame(step);
    };
    put(from);
    requestAnimationFrame(step);
  };
  CL.clone = (o) => JSON.parse(JSON.stringify(o));
  CL.debounce = (fn, ms = 200) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  /** Load a script once, the first time it is needed. */
  const scripts = new Map();
  CL.loadScript = function (src) {
    if (!scripts.has(src)) {
      scripts.set(src, new Promise((resolve, reject) => {
        const el = document.createElement('script');
        el.src = src;
        el.onload = () => resolve();
        el.onerror = () => {
          scripts.delete(src); // allow another try
          el.remove();
          reject(new Error('Could not load ' + src));
        };
        document.head.append(el);
      }));
    }
    return scripts.get(src);
  };
  CL.loadThree = () => CL.loadScript('vendor/three.min.js');
  /** A data saver or a very slow line: nothing is fetched ahead there. */
  CL.slowNet = () => { const net = navigator.connection; return !!net && (net.saveData || /^(slow-2g|2g)$/.test(net.effectiveType || '')); };
  CL.loadPdf = () => CL.loadScript('vendor/jspdf.umd.min.js');

  /** Pasted words without what no file may hold: a soft line break of PowerPoint (\x0B) is a line break, other control characters go.
   *  One of them in the lettering, and neither the 3D view nor any file could be made. */
  CL.plain = (s) => String(s ?? '').replace(/\x0B/g, '\n').replace(/[\x00-\x08\x0C\x0E-\x1F\uFFFE\uFFFF]/g, '');
  CL.esc = (s) => CL.plain(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /** Follows the pointer of the press `e` over the whole window: move(ev) each time, up(ev) once as it is let go. Another
   *  finger is not it. Returns stop(). */
  CL.follow = function (e, move, up) {
    const ends = ['pointerup', 'pointercancel'];
    const onMove = (ev) => { if (ev.pointerId === e.pointerId) move(ev); };
    const onEnd = (ev) => { if (ev.pointerId === e.pointerId) { stop(); up(ev); } };
    const stop = () => { window.removeEventListener('pointermove', onMove); ends.forEach((n) => window.removeEventListener(n, onEnd)); };
    window.addEventListener('pointermove', onMove);
    ends.forEach((n) => window.addEventListener(n, onEnd));
    return stop;
  };

  /** Tiny element helper: h('div.cls#id', {attrs}, children) */
  CL.h = function (tag, attrs, ...children) {
    const m = tag.match(/^([a-z0-9-]+)?((?:[.#][\w-]+)*)$/i);
    const el = document.createElement((m && m[1]) || 'div');
    if (m && m[2]) m[2].replace(/([.#])([\w-]+)/g, (_, s, n) => (s === '.' ? el.classList.add(n) : (el.id = n)));
    if (attrs) {
      // src goes last: an <img> starts loading the moment it has one, before a later loading="lazy",
      // sizes or srcset could have their say (every picture then loaded at once, some twice)
      const entries = Object.entries(attrs);
      const at = entries.findIndex(([k]) => k === 'src');
      if (at >= 0) entries.push(entries.splice(at, 1)[0]);
      for (const [k, v] of entries) {
        if (v === undefined || v === null || v === false) continue;
        if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
        else if (k === 'html') el.innerHTML = v;
        else if (k === 'text') el.textContent = v;
        else if (k === 'style' && typeof v === 'object') {
          for (const [sk, sv] of Object.entries(v)) {
            if (sk.startsWith('--')) el.style.setProperty(sk, sv); else el.style[sk] = sv;
          }
        }
        else el.setAttribute(k, v === true ? '' : v);
      }
    }
    children.flat().forEach((c) => { if (c !== null && c !== undefined && c !== false) el.append(c.nodeType ? c : document.createTextNode(c)); });
    return el;
  };

  CL.formatDate = (ts) => {
    try {
      return new Intl.DateTimeFormat(I18N.meta.locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ts));
    } catch (e) { return new Date(ts).toLocaleString(); }
  };

  CL.download = (href, filename) => {
    const a = document.createElement('a');
    a.href = href; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
  };

  CL.slug = (s) => (String(s || 'coslab').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'coslab');

  /* ---------- Colour helpers ---------- */
  CL.color = {
    hexToRgb(hex) {
      let h = String(hex).replace('#', '').trim();
      if (h.length === 3) h = h.split('').map((c) => c + c).join('');
      const n = parseInt(h.slice(0, 6), 16);
      if (isNaN(n)) return { r: 0, g: 0, b: 0 };
      return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
    },
    rgbToHex({ r, g, b }) { return '#' + [r, g, b].map((v) => Math.round(CL.clamp(v, 0, 255)).toString(16).padStart(2, '0')).join(''); },
    rgbToHsv({ r, g, b }) {
      r /= 255; g /= 255; b /= 255;
      const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
      let h = 0;
      if (d) {
        if (max === r) h = ((g - b) / d) % 6; else if (max === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
        h *= 60; if (h < 0) h += 360;
      }
      return { h, s: max ? d / max : 0, v: max };
    },
    hsvToRgb({ h, s, v }) {
      const c = v * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = v - c;
      let r = 0, g = 0, b = 0;
      if (h < 60) [r, g, b] = [c, x, 0]; else if (h < 120) [r, g, b] = [x, c, 0]; else if (h < 180) [r, g, b] = [0, c, x];
      else if (h < 240) [r, g, b] = [0, x, c]; else if (h < 300) [r, g, b] = [x, 0, c]; else [r, g, b] = [c, 0, x];
      return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
    },
    luminance(hex) { const { r, g, b } = CL.color.hexToRgb(hex); return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; },
    mix(a, b, t) { const A = CL.color.hexToRgb(a), B = CL.color.hexToRgb(b); return CL.color.rgbToHex({ r: A.r + (B.r - A.r) * t, g: A.g + (B.g - A.g) * t, b: A.b + (B.b - A.b) * t }); },
  };

  /** A picture without its see-through margins: a logo saved on a wide empty sheet came out small. The
   *  canvas itself when there is next to nothing to cut; null when there is nothing on it. */
  function trimEdges(c) {
    const { width: w, height: h } = c, px = new Uint32Array(c.getContext('2d').getImageData(0, 0, w, h).data.buffer);
    let x0 = w, x1 = -1, y0 = h, y1 = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if ((px[y * w + x] >>> 24) < 8) continue; // (little-endian: alpha is the top byte)
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        y1 = y;
      }
    }
    if (x1 < 0) return null;
    const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
    if (cw > w * 0.98 && ch > h * 0.98) return c;
    const cut = CL.h('canvas');
    cut.width = cw; cut.height = ch;
    cut.getContext('2d').drawImage(c, -x0, -y0);
    return cut;
  }

  /** Read a File as data URL; raster images are downscaled to keep storage small, and lose their empty
   *  margins. Fails with 'empty' when nothing is on the picture. */
  CL.readImageFile = function (file, maxSide = 1400) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const src = reader.result;
        const img = new Image();
        img.onload = () => {
          let w = img.naturalWidth || 300, h = img.naturalHeight || 300;
          const isSvg = file.type === 'image/svg+xml' || /\.svg$/i.test(file.name);
          if (isSvg) return resolve({ src, w, h });
          const k = Math.min(1, maxSide / Math.max(w, h)), jpg = file.type === 'image/jpeg', small = k >= 1 && file.size < 600 * 1024;
          if (small && jpg) return resolve({ src, w, h });
          const c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
          c.getContext('2d', { willReadFrequently: !jpg }).drawImage(img, 0, 0, c.width, c.height);
          const cut = jpg ? c : trimEdges(c);
          if (!cut) return reject(new Error('empty'));
          if (small && cut === c) return resolve({ src, w, h });
          resolve({ src: cut.toDataURL(jpg ? 'image/jpeg' : 'image/png', 0.92), w: cut.width, h: cut.height });
        };
        img.onerror = () => reject(new Error('decode'));
        img.src = src;
      };
      reader.readAsDataURL(file);
    });
  };

  /** Client-side "remove white background": makes near-white pixels transparent, and cuts the margins
   *  that leaves empty. Gives { src, kw, kh }: the picture, and how much of its width and height is left. */
  CL.removeWhiteBackground = function (src, threshold = 238, softness = 18) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0);
        const d = ctx.getImageData(0, 0, c.width, c.height);
        const p = d.data;
        for (let i = 0; i < p.length; i += 4) {
          const m = Math.min(p[i], p[i + 1], p[i + 2]);
          if (m >= threshold) p[i + 3] = 0;
          else if (m >= threshold - softness) p[i + 3] = Math.round(p[i + 3] * (threshold - m) / softness);
        }
        ctx.putImageData(d, 0, 0);
        const cut = trimEdges(c);
        if (!cut) return reject(new Error('empty'));
        resolve({ src: cut.toDataURL('image/png'), kw: cut.width / c.width, kh: cut.height / c.height });
      };
      img.onerror = reject;
      img.src = src;
    });
  };
})(window);
