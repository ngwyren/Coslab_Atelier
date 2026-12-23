/* Archive render runner: renders Archive cards with the recipe in docs/archive-renders.md and posts each
   picture to /__save/<id>.webp (serve.ps1 writes it to archive-new/ in the repo, git-ignored).
   Loaded by render.html, which serve.ps1 builds from index.html: render.html?ids=a,b,c[&samples=320][&hd=4k]#/design
   Started by render.ps1 in its own headless browser profile. */
(() => {
  const q = new URLSearchParams(location.search);
  // Nobody is using this browser: the tracer's rests between batches (a 3 ms poll, and dt * 0.3, hardly ever
  // a whole number) become plain turns of the event loop, so the GPU is never left idle. Others stay timers.
  const timer = window.setTimeout.bind(window), turns = [], ch = new MessageChannel();
  ch.port1.onmessage = () => { const f = turns.shift(); if (f) f(); };
  window.setTimeout = (fn, ms, ...a) => (typeof fn === 'function' && (ms === 3 || (ms > 0 && ms < 400 && !Number.isInteger(ms))) ? (turns.push(() => fn(...a)), ch.port2.postMessage(0), 0) : timer(fn, ms, ...a));
  const ids = (q.get('ids') || '').split(',').filter(Boolean);
  const samples = +q.get('samples') || 320;
  // hd=4k: 3072 x 3840 (4K tall); hd=2: 1920 x 2400
  const hdq = q.get('hd'), k = hdq === '4k' ? 3.2 : Math.max(1, Math.min(3, +hdq || 1)), W = Math.round(960 * k), H = Math.round(1200 * k), suffix = hdq === '4k' ? '-4k' : k > 1 ? '-' + k + 'x' : '';
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (fn, ms = 60000) => { const t = performance.now(); while (performance.now() - t < ms) { const v = fn(); if (v) return v; await sleep(100); } throw new Error('timeout waiting for the app'); };
  const lines = [];
  const say = (s) => { lines.push(new Date().toISOString().slice(11, 19) + ' ' + s); return fetch('/__save/' + (q.get('log') || 'render-log.txt'), { method: 'POST', body: lines.join('\n') }).catch(() => {}); };
  addEventListener('load', async () => {
    try {
      await until(() => window.CL && CL.templates && CL.models && CL.exporter && CL.loadStudio);
      await CL.loadStudio();
      const gl = document.createElement('canvas').getContext('webgl2');
      const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
      await say('gpu: ' + (dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown') + ' | samples ' + samples + ' | ' + ids.length + ' to do');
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
        const design = T.createDesign(tp.templateId, tp.model);
        await CL.exporter.fontCSS(design); // fonts in first (throws if they cannot be)
        let step = 0; // progress in 5% steps, for the dashboard
        const canvas = await CL.renderHQ(design, {
          width: W, height: H, samples, fill: 0.585, lift: 0.0765, box: T.boxOf(tp.templateId), shot,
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
