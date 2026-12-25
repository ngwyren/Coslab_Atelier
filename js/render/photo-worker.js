/* COSLAB — takes the photos of step 01 off the page (awayBooth in js/render/hq-render.js; js/studio/shape-photos.js), with the
   page's own scripts: the 3D view and its camera. The page sends the first message with their addresses, then one design
   at a time with its artwork as a picture. */
const deaf = { add() {}, remove() {} };
/** What those scripts take for a canvas of the page. Flat pictures are drawn here, not by the graphics card, which the page needs. */
function canvas(w = 300, h = 150) {
  const c = new OffscreenCanvas(w, h), context = c.getContext.bind(c);
  const getContext = (kind, opts) => context(kind, kind === '2d' ? { willReadFrequently: true } : opts);
  return Object.assign(c, { getContext, style: {}, classList: deaf, remove() {} });
}

let booth = null, art = {};
function open({ W, H, weak, base, reader, scripts }) {
  importScripts(reader); // reads 3D files; it looks for a page to know where it is, so it comes before the stand-ins
  self.window = self;
  self.document = { documentElement: { classList: { contains: () => false } }, createElement: () => canvas(), createElementNS: () => canvas() };
  self.ResizeObserver = class { observe() {} disconnect() {} };
  if (!self.requestAnimationFrame) { self.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 16); self.cancelAnimationFrame = clearTimeout; }
  importScripts(...scripts);
  CL.parseFile = async (kind, url, meta) => {
    const r = await fetch(new URL(url, base));
    if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
    return CLParsers.read(kind, await r.arrayBuffer(), meta);
  };
  CL.exporter = { fontCSS: async () => '', renderArtCanvas: async (design, part) => art[part] };
  booth = CL.booth.open({ clientWidth: W, clientHeight: H, parentElement: null, appendChild() {} }, W, H, { live: true, weak, patient: true });
}
/** A picture sent over is laid on a canvas: as it comes, the graphics card would take it upside down. */
function lay(picture) {
  const c = canvas(picture.width, picture.height);
  c.getContext('2d').drawImage(picture, 0, 0);
  picture.close();
  return c;
}

/* The photo as it stands beside the middle one: grey, blurred, more blurred (shape-carousel.js, LOOKS; the page's own way
   to make them is the filters of .shape-look in css/editor.css, which it had to draw as the row came up): [how wide,
   the blur on the screen in px]. The blurred ones run out over their edges, a tenth of the width on each side. */
const LOOKS = [[600, 0], [300, 5], [150, 14]];
function looks(shot, card) {
  return LOOKS.map(([w, blur]) => {
    const edge = blur ? w / 10 : 0, h = (w * shot.height) / shot.width, c = canvas(w + 2 * edge, Math.round(h + 2 * edge)), g = c.getContext('2d');
    g.filter = `grayscale(1) brightness(0.92)${blur ? ` blur(${(blur * w) / card}px)` : ''}`;
    g.imageSmoothingQuality = 'high';
    g.drawImage(shot, edge, edge, w, h);
    return c;
  });
}
const filters = 'filter' in OffscreenCanvasRenderingContext2D.prototype;

let queue = Promise.resolve();
self.onmessage = ({ data }) => {
  queue = queue.then(async () => {
    try {
      if (!booth) { open(data); self.postMessage({ id: data.id }); return; }
      art = Object.fromEntries(Object.entries(data.art).map(([part, picture]) => [part, lay(picture)]));
      const shot = await booth.shoot(data.design, data.opts);
      const all = [shot, ...(filters ? looks(shot, data.card) : [])];
      // (JPEG and PNG are made many times sooner than WebP; the blurred ones have clear edges)
      const files = await Promise.all(all.map((c, i) => c.convertToBlob(i < 2 ? { type: 'image/jpeg', quality: 0.95 } : { type: 'image/png' })));
      self.postMessage({ id: data.id, files });
    } catch (e) { self.postMessage({ id: data.id, error: String((e && e.message) || e) }); }
  });
};
