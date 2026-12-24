/* Archive render runner: renders Archive cards with the recipe in docs/archive-renders.md and posts each
   picture to /__save/<id>.webp (serve.ps1 writes it to archive-new/ in the repo, git-ignored).
   shape-<model> is the empty clear container instead, for the Design page (3:4, framed like shape-photos.js).
   Loaded by render.html, which serve.ps1 builds from index.html: render.html?ids=a,b,c[&samples=320][&hd=4k][&gentle=1]#/design
   Started by render.ps1 in its own headless browser profile. */
(() => {
  const q = new URLSearchParams(location.search);
  // Nobody is using this browser: the tracer's rests between batches (a 3 ms poll, and dt * 0.3, hardly ever
  // a whole number) become plain turns of the event loop, so the GPU is never left idle. Others stay timers.
  // gentle=1 makes the rests longer instead (about half load): for a PC that crashes under full load.
  const timer = window.setTimeout.bind(window), turns = [], ch = new MessageChannel();
  ch.port1.onmessage = () => { const f = turns.shift(); if (f) f(); };
  if (q.get('gentle')) window.setTimeout = (fn, ms, ...a) => timer(fn, ms < 400 && !Number.isInteger(ms) ? ms * 3.3 : ms, ...a);
  else window.setTimeout = (fn, ms, ...a) => (typeof fn === 'function' && (ms === 3 || (ms > 0 && ms < 400 && !Number.isInteger(ms))) ? (turns.push(() => fn(...a)), ch.port2.postMessage(0), 0) : timer(fn, ms, ...a));
  const ids = (q.get('ids') || '').split(',').filter(Boolean);
  const samples = +q.get('samples') || 320;
  // hd=4k: 3072 x 3840 (4K tall); hd=2: 1920 x 2400
  const hdq = q.get('hd'), k = hdq === '4k' ? 3.2 : Math.max(1, Math.min(3, +hdq || 1)), W = Math.round(960 * k), H = Math.round(1200 * k), suffix = hdq === '4k' ? '-4k' : k > 1 ? '-' + k + 'x' : '';
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (fn, ms = 60000) => { const t = performance.now(); while (performance.now() - t < ms) { const v = fn(); if (v) return v; await sleep(100); } throw new Error('timeout waiting for the app'); };
  // The empty containers of the Design page (ids shape-<model>), 3:4, framed like the Studio's step 01
  // (js/studio/shape-photos.js), on its paper.
  const SHAPE = { width: 1200, height: 1600, fill: 0.66, backdrop: '#f4f3f1' }, PAPER = [245, 244, 242];
  /** Clear plastic all but vanishes on white paper. As in a photo studio, two dark cards stand just out of the
   *  frame, darker towards the sides: they are what draws the edges of the plastic. `bare`: the set alone. */
  const cards = (bare) => (scene, T, facing) => {
    const half = Math.tan((13 * Math.PI) / 180), far = (CL.Preview3D.internals.TUBE_H / SHAPE.fill / 2 / half) * Math.cos(0.09), side = half * 0.75 * 1.05;
    const ramp = document.createElement('canvas'); ramp.width = 256; ramp.height = 1; // 0 to 2 rad from straight behind the container
    const g = ramp.getContext('2d');
    for (let i = 0; i < 256; i++) {
      const t = CL.clamp((i / 127.5 - 0.3) / 0.5, 0, 1), light = 1 - 0.96 * t * t * (3 - 2 * t), v = Math.round(255 * (1.055 * Math.pow(light, 1 / 2.4) - 0.055));
      g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i, 0, 1, 1);
    }
    const map = new T.CanvasTexture(ramp); map.colorSpace = T.SRGBColorSpace;
    const card = new T.MeshPhysicalMaterial({ color: 0x000000, emissive: new T.Color(0.95, 0.95, 0.94), emissiveMap: map, roughness: 1, side: T.DoubleSide });
    [-1, 1].forEach((s) => {
      const at = [], uv = [], tri = [], n = 48;
      for (let i = 0; i <= n; i++) {
        const z = 1.5 - 25.5 * Math.pow(i / n, 1.6), x = (far - z) * side, u = Math.atan2(x, -z) / 2, q = i * 2;
        at.push(s * x, 0, z, s * x, 6 + Math.max(0, -z) * 0.08, z);
        uv.push(u, 0.5, u, 0.5);
        if (i < n) tri.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
      }
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(at, 3));
      geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      geo.setIndex(tri); geo.computeVertexNormals();
      const mesh = new T.Mesh(geo, card); mesh.rotation.y = facing; scene.add(mesh);
    });
    scene.traverse((o) => { if (o.material && o.material.transmission === 1 && o.material.color.getHex() === 0xffffff) o.material.color.set('#fafbfc'); }); // a breath of glass in the clear walls
    if (bare) scene.children.filter((c) => c.isGroup).forEach((c) => scene.remove(c));
  };
  /** The cards shade the paper a little: every picture is divided by one of the set alone, which leaves the
   *  paper one even colour and keeps the container's own shadow. Half the noise goes with the scaling (900 x 1200). */
  let set = null;
  async function shapeShot(design, opts) {
    // every container is shot standing on the same line (one set for all), then moved up to the middle of its photo
    set = set || await CL.renderHQ(design, { ...opts, ...SHAPE, lift: 0, samples: 200, dress: cards(true) });
    const pic = await CL.renderHQ(design, { ...opts, ...SHAPE, lift: 0, dress: cards(false) });
    const W = 900, H = 1200, draw = (c, w, h) => { const o = document.createElement('canvas'); o.width = w; o.height = h; const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, w, h); return o; };
    const out = draw(pic, W, H), ctx = out.getContext('2d'), img = ctx.getImageData(0, 0, W, H), paper = draw(draw(draw(set, 300, 400), 75, 100), W, H).getContext('2d').getImageData(0, 0, W, H).data;
    for (let i = 0; i < img.data.length; i++) {
      if (i % 4 > 2) continue;
      const v = (img.data[i] / paper[i]) * PAPER[i % 4], side = CL.clamp((Math.abs(((i >> 2) % W) / W - 0.5) - 0.28) / 0.12, 0, 1);
      img.data[i] = v + (PAPER[i % 4] - v) * side; // beside the container and its shadow: the bare paper
    }
    ctx.putImageData(img, 0, 0);
    // to the middle, as the Studio's own photos (js/studio/shape-photos.js): the tallest one is there already
    const mid = draw(out, W, H), m = mid.getContext('2d');
    m.fillStyle = `rgb(${PAPER})`;
    m.fillRect(0, 0, W, H);
    m.drawImage(out, 0, -Math.round((0.6627 / 2) * (1 - opts.size) * H));
    return mid;
  }
  const lines = [];
  const say = (s) => { lines.push(new Date().toISOString().slice(11, 19) + ' ' + s); return fetch('/__save/' + (q.get('log') || 'render-log.txt'), { method: 'POST', body: lines.join('\n') }).catch(() => {}); };
  addEventListener('load', async () => {
    try {
      await until(() => window.CL && CL.templates && CL.models && CL.exporter && CL.loadStudio);
      await CL.loadStudio();
      const gl = document.createElement('canvas').getContext('webgl2');
      const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
      const card = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown';
      await say('gpu: ' + card + ' | samples ' + samples + ' | ' + ids.length + ' to do');
      if (/Basic Render|SwiftShader/.test(card)) throw new Error('no graphics card'); // the driver went down: render.ps1 stops
      // Every print must carry its own fonts (a fetch that fails quietly would print in a fallback face):
      // fetched again until each text face is really embedded, else this picture stops with an error.
      const orig = CL.exporter.fontCSS, memo = new Map();
      CL.exporter.fontCSS = async (design) => {
        const tx = (design.layers || []).filter((l) => l.type === 'text' && l.visible !== false).map((l) => l.text);
        const key = JSON.stringify(tx.map((t) => [t.font, t.weight, t.italic, t.content]));
        if (memo.has(key)) return memo.get(key);
        const fams = [...new Set(tx.map((t) => t.font))];
        for (let a = 0; a < 5; a++) {
          const css = await orig(design).catch(() => '');
          if (fams.every((f) => css.includes(`'${f}'`) && /url\(data:/.test(css))) { memo.set(key, css); return css; }
          await sleep(3000);
        }
        throw new Error('fonts not embedded: ' + fams.join(', '));
      };
      const T = CL.templates;
      // a design with a paper box has two more pictures: <id>-box, and <id>-set (the lipstick beside it)
      const find = (id) => {
        if (id.startsWith('shape-')) return [{ model: id.slice(6) }, 'shape'];
        const by = (x) => T.TEMPLATES.find((t) => t.templateId === x), m = by(id) ? null : /^(.+)-(box|set)$/.exec(id);
        return m ? [T.boxOf(m[1]) && by(m[1]), m[2]] : [by(id), 'tube'];
      };
      const tallest = Math.max(...CL.models.MODELS.map((m) => m.h));
      if (q.get('mode') === 'sheet') {
        // quick 3D pictures (the live view's renderer, same frame and paper), 25 to a numbered sheet
        const per = 25, cols = 5, tw = 300, th = 375, lab = 30, tr = (k) => (window.I18N && I18N.t ? I18N.t(k) : k);
        for (let s = 0; s * per < ids.length; s++) {
          const part = ids.slice(s * per, s * per + per), rows = Math.ceil(part.length / cols);
          const sheet = document.createElement('canvas'); sheet.width = cols * tw; sheet.height = rows * (th + lab);
          const g = sheet.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, sheet.width, sheet.height);
          for (let i = 0; i < part.length; i++) {
            const id = part[i], tp = find(id)[0];
            const design = T.createDesign(tp.templateId, tp.model);
            await CL.exporter.fontCSS(design);
            const c = await CL.renderQuick(design, { width: 600, height: 750, fill: 0.585, lift: 0.0765, size: CL.models.getModel(design.model).h / tallest });
            const x = (i % cols) * tw, y = Math.floor(i / cols) * (th + lab);
            g.drawImage(c, x, y, tw, th);
            const name = tr('templates.' + id);
            g.fillStyle = '#222'; g.font = '600 15px system-ui, sans-serif'; g.textAlign = 'center';
            g.fillText(`${s * per + i + 1}. ${name && name !== 'templates.' + id ? name : id}  (${tp.model})`, x + tw / 2, y + th + 20);
          }
          const blob = await new Promise((done) => sheet.toBlob(done, 'image/webp', 0.9));
          await fetch(`/__save/zz-sheet-${s + 1}.webp`, { method: 'POST', body: blob });
          await say(`sheet ${s + 1} done (${part.length})`);
        }
        await say('ALL DONE');
        return;
      }
      for (const id of ids) {
        const [tp, shot] = find(id);
        if (!tp) { await say('skip ' + id + ': no such template'); continue; }
        // a second renderer may have made it meanwhile (two run at once, from opposite ends)
        if (await fetch('/__save/' + id + suffix + '.webp', { cache: 'no-store' }).then((r) => r.ok, () => false)) { await say('skip ' + id + ': already made'); continue; }
        const t0 = performance.now();
        const empty = shot === 'shape', design = empty ? T.createForModel(tp.model) : T.createDesign(tp.templateId, tp.model);
        await CL.exporter.fontCSS(design); // fonts in first (throws if they cannot be)
        let step = 0; // progress in 5% steps, for the dashboard
        const canvas = await (empty ? shapeShot : CL.renderHQ)(design, {
          width: W, height: H, samples, fill: 0.585, lift: 0.0765, box: T.boxOf(tp.templateId), shot: empty ? 'tube' : shot,
          size: CL.models.getModel(design.model).h / tallest,
          onProgress: (n, total) => { const s = Math.floor((20 * n) / total); if (s > step) { step = s; say(`  ${id} ${n}/${total}`); } },
        });
        const blob = await new Promise((done) => canvas.toBlob(done, 'image/webp', k > 1 ? 0.95 : 0.92));
        const r = await fetch('/__save/' + id + suffix + '.webp', { method: 'POST', body: blob });
        await say(`done ${id} ${Math.round((performance.now() - t0) / 1000)}s ${Math.round(blob.size / 1024)}KB http ${r.status}`);
      }
      await say('ALL DONE');
    } catch (e) {
      await say('ERROR ' + ((e && (e.stack || e.message)) || e));
    }
  });
})();
