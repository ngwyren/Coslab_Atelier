/* ==========================================================
   COSLAB — reading the 3D files: the containers (assets/models/*.bin) and the studio light
   (assets/hdri/*.hdr; made ready for the render by js/render/light.js). Plain functions, run in a worker (js/render/parse-worker.js) so the
   page never waits on them: on the page each took 90-110 ms in one go (a fast desktop; far
   more on a phone), and the Studio stuttered while it got its 3D view and render ready.
   On the page: CL.parseFile(kind, url, meta) fetches and reads in the worker, or here if a
   worker cannot be made.
   ========================================================== */
(function (scope) {
  'use strict';

  /** Read a Radiance .hdr picture: { w, h, rgb: Float32Array (linear, 3 per pixel) }. */
  function hdr(buf) {
    const b = new Uint8Array(buf);
    let p = 0, line = '';
    const next = () => { let s = ''; while (p < b.length && b[p] !== 10) s += String.fromCharCode(b[p++]); p++; return s; };
    if (!/^#\?(RADIANCE|RGBE)/.test(next())) throw new Error('not an HDR file');
    while ((line = next()) !== '') { /* header lines */ }
    const m = /-Y (\d+) \+X (\d+)/.exec(next());
    if (!m) throw new Error('unsupported HDR layout');
    const h = +m[1], w = +m[2], rgb = new Float32Array(w * h * 3), row = new Uint8Array(w * 4);
    for (let y = 0; y < h; y++) {
      if (b[p] !== 2 || b[p + 1] !== 2 || ((b[p + 2] << 8) | b[p + 3]) !== w) throw new Error('unsupported HDR packing');
      p += 4;
      for (let c = 0; c < 4; c++) {
        for (let x = 0; x < w;) {
          let n = b[p++];
          if (n > 128) { n -= 128; const v = b[p++]; while (n--) row[c * w + x++] = v; }
          else while (n--) row[c * w + x++] = b[p++];
        }
      }
      for (let x = 0; x < w; x++) {
        const e = row[3 * w + x], s = e ? Math.pow(2, e - 136) : 0, o = (y * w + x) * 3;
        rgb[o] = row[x] * s; rgb[o + 1] = row[w + x] * s; rgb[o + 2] = row[2 * w + x] * s;
      }
    }
    return { w, h, rgb };
  }

  /** The models split some flat rings of the outside skin in two: on the body's shoulder (where the
   *  cap sits) every other triangle of the ring was filed with the inner walls, which are drawn
   *  nearly see-through, so the ring showed as white teeth between coloured ones. The ring is found
   *  by its place: at the seam, facing away from its part (up on the body, down on the cap) and
   *  reaching past the bore. The cavity floor and the cap's socket ceiling are also flat but sit
   *  well away from the seam, so they stay with the inner walls. Matching triangles are moved over
   *  (to the start of the skin stretch). meta: { square, bore, seam } of the container. */
  function liftRings(src, key, meta) {
    if (!src || !meta) return;
    const { square, bore, seam } = meta;
    const Y = (i) => src.q[i * 3 + 1] / 200;
    // square models: distance to the outline is the larger axis, not the corner radius
    const reach = (i) => (square ? Math.max(Math.abs(src.q[i * 3]), Math.abs(src.q[i * 3 + 2])) : Math.hypot(src.q[i * 3], src.q[i * 3 + 2])) / 200;
    const keep = [], lift = [];
    for (let t = 0; t < src.outer; t += 3) {
      const v = [src.x[t], src.x[t + 1], src.x[t + 2]];
      const ny = (src.n[v[0] * 4 + 1] + src.n[v[1] * 4 + 1] + src.n[v[2] * 4 + 1]) / 381; // int8 normals, 127 = 1
      // 0.3 mm: one model's ring sits 0.15 mm off flat
      const ring = v.every((i) => Math.abs(Y(i) - seam) <= 0.3)
        && (key === 'body' ? ny > 0.9 : ny < -0.9)
        && Math.max(...v.map(reach)) > bore + 0.3;
      (ring ? lift : keep).push(...v);
    }
    if (!lift.length) return;
    const x = new src.x.constructor(src.x.length);
    x.set(keep, 0);
    x.set(lift, keep.length);
    x.set(src.x.subarray(src.outer), keep.length + lift.length);
    src.x = x;
    src.outer = keep.length;
  }

  /** One container: { body, cap, wand, foot, wiper, art_body, art_cap } as raw attributes (mm, y-up). */
  function model(buf, meta) {
    const len = new DataView(buf).getUint32(0, true);
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len)));
    const off = 4 + len;
    const out = {};
    Object.entries(head).forEach(([k, e]) => {
      out[k] = {
        q: new Int16Array(buf, off + e.p, e.v * 3), // 1/200 mm
        n: new Int8Array(buf, off + e.n, e.v * 4),
        x: e.u32 ? new Uint32Array(buf, off + e.x, e.i) : new Uint16Array(buf, off + e.x, e.i),
        outer: e.o, // first index of the outside skin (inner walls come first)
      };
    });
    liftRings(out.body, 'body', meta);
    liftRings(out.cap, 'cap', meta);
    return out;
  }

  const read = (kind, buf, meta) => (kind === 'light' ? scope.CL.light.studio(hdr(buf), meta) : model(buf, meta));
  // the buffers a result holds, handed over rather than copied
  const buffers = (res) => [...new Set(Object.values(res).flatMap((v) => (v && v.buffer ? [v.buffer] : v && typeof v === 'object' ? Object.values(v).filter((a) => a && a.buffer).map((a) => a.buffer) : [])))];

  if (typeof document === 'undefined') {
    // in the worker
    scope.CLParsers = { read, buffers };
    return;
  }

  // on the page
  const CL = (scope.CL = scope.CL || {});
  const fetchBuf = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`); return r.arrayBuffer(); });
  let worker = null, broken = false, next = 0;
  const waiting = new Map();
  function getWorker() {
    if (worker || broken) return worker;
    try {
      worker = new Worker(new URL('js/render/parse-worker.js?v=2', document.baseURI).href);
    } catch (e) { broken = true; return null; }
    worker.onmessage = ({ data }) => {
      const job = waiting.get(data.id);
      if (!job) return;
      waiting.delete(data.id);
      if (data.error) job.reject(Object.assign(new Error(data.error), { fetch: data.fetch }));
      else job.resolve(data.result);
    };
    // no worker on this device: everything waiting is read here instead, and from now on too
    worker.onerror = (e) => { e.preventDefault(); broken = true; worker.terminate(); worker = null; waiting.forEach((j) => j.fallback()); waiting.clear(); };
    return worker;
  }

  /** Fetch and read one file off the page. kind: 'model' | 'light'. */
  CL.parseFile = (kind, url, meta) => {
    const abs = new URL(url, document.baseURI).href;
    const here = () => fetchBuf(abs).then((buf) => read(kind, buf, meta));
    const w = getWorker();
    if (!w) return here();
    return new Promise((resolve, reject) => {
      const id = next++;
      waiting.set(id, { resolve, reject, fallback: () => here().then(resolve, reject) });
      w.postMessage({ id, kind, url: abs, meta });
    });
  };
})(self);
