// Functional back test of the Studio: every control is pressed and its RESULT is checked.
import { webkit, devices } from 'playwright';
import fs from 'fs';
const BASE = process.env.BASE || 'http://localhost:8000'; // the site under test
const offsite = (u) => !String(u).startsWith(BASE); // other hosts (web fonts…) are blocked: the tests never wait on the Internet
const DEV = { web: { viewport: { width: 1440, height: 900 } }, iphone: devices['iPhone 15 Pro'], ipad: devices['iPad Pro 11'], se: devices['iPhone SE'] };
const only = process.argv[2] ? process.argv[2].split(',') : Object.keys(DEV);
fs.mkdirSync('out', { recursive: true });
const b = await webkit.launch();
const all = {};
for (const dn of only) {
  const ctx = await b.newContext({ ...DEV[dn], acceptDownloads: true });
  await ctx.addInitScript(() => { if (!localStorage.getItem('coslab.settings')) localStorage.setItem('coslab.settings', JSON.stringify({ lang: 'vi', seenTour: true })); });
  await ctx.route(offsite, (r) => r.abort());
  const p = await ctx.newPage();
  const errs = [], fails = [], notes = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message.slice(0, 200)));
  p.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160)); });
  p.on('response', (r) => { if (r.status() >= 400) errs.push('http ' + r.status() + ' ' + r.url().slice(0, 100)); });
  const ok = (cond, msg) => { if (!cond) fails.push(msg); };
  const W = (ms = 700) => p.waitForTimeout(ms);
  const text = () => p.evaluate(() => (CL.store.getDraft().layers || []).find((l) => l.type === 'text'));
  const img = () => p.evaluate(() => (CL.store.getDraft().layers || []).find((l) => l.type === 'image'));
  const seg = (lab) => p.locator('.studio-step-body .fg-seg-btn', { hasText: new RegExp('^' + lab + '$') }).first();
  // every layer drawn inside its dashed safe zone (unclipped box vs the safe rect, on screen)
  const inside = (tag) => p.evaluate((tag) => {
    const root = document.querySelector('#canvasSvgHolder svg.canvas-svg-root'); if (!root) return ['no svg'];
    const out = [];
    root.querySelectorAll('[data-layer]').forEach((el) => {
      const g = el.closest('[clip-path]'); const id = g && (g.getAttribute('clip-path').match(/#([^)]+)/) || [])[1];
      const r = id && root.querySelector('#' + CSS.escape(id) + ' rect'); if (!r) return;
      let a = el.getBoundingClientRect(); const m = g.getScreenCTM();
      const lyr = CL.store.getDraft().layers.find((l) => l.id === el.getAttribute('data-layer'));
      if (lyr && lyr.type === 'text') { const L = CL.models.layout(CL.store.getDraft().model)[lyr.part]; const ink = CL.render.textInk(lyr.text, L, lyr.rotation, !!lyr.free); const M = el.getScreenCTM(); if (ink) { const pts = [[ink.x, ink.y], [ink.x + ink.w, ink.y], [ink.x, ink.y + ink.h], [ink.x + ink.w, ink.y + ink.h]].map(([x, y]) => [M.a * x + M.c * y + M.e, M.b * x + M.d * y + M.f]); a = { left: Math.min(...pts.map((q) => q[0])), right: Math.max(...pts.map((q) => q[0])), top: Math.min(...pts.map((q) => q[1])), bottom: Math.max(...pts.map((q) => q[1])) }; } } const X = +r.getAttribute('x'), Y = +r.getAttribute('y'), RW = +r.getAttribute('width'), RH = +r.getAttribute('height'); const s = { left: m.a * X + m.c * Y + m.e, top: m.b * X + m.d * Y + m.f }; s.right = s.left + RW * m.a; s.bottom = s.top + RH * m.d; const t = 2;
      if (a.left < s.left - t || a.right > s.right + t || a.top < s.top - t || a.bottom > s.bottom + t) out.push(`${tag}: layer ${el.getAttribute('data-layer')} out of safe zone by ${Math.round(Math.max(s.left - a.left, a.right - s.right, s.top - a.top, a.bottom - s.bottom))}px`);
    });
    return out;
  }, tag);
  const box = () => p.evaluate(() => { const el = document.querySelector('#canvasSvgHolder svg.canvas-svg-root [data-layer]'); const r = el.getBoundingClientRect(); const g = el.closest('[clip-path]'); const id = (g.getAttribute('clip-path').match(/#([^)]+)/) || [])[1]; const q = document.querySelector('#' + CSS.escape(id) + ' rect'); const m = g.getScreenCTM(); return { w: r.width, h: r.height, cy: r.top + r.height / 2, sw: +q.getAttribute('width') * m.a, sh: +q.getAttribute('height') * m.d }; });
  const step = async (i) => { await p.locator('.studio-step-pill').nth(i).click(); await W(1100); };
  try {
    await p.goto(`${BASE}/`); await p.waitForFunction(() => window.CL && CL.store);
    await p.evaluate(() => { localStorage.removeItem('coslab.designs'); CL.store.saveDraft(CL.templates.createDesign('cherry-jelly', 'cl-sc01')); });
    await p.goto(`${BASE}/#/editor`); await W(2500);

    // ---------- TEXT ----------
    await step(2);
    await p.locator('.fg-text-input').fill('Hello Coslab'); await W(900);
    ok((await text()).text.content === 'Hello Coslab', 'typing does not reach the layer');
    fails.push(...await inside('typed'));
    const sizes = [];
    for (const lab of ['Nhỏ', 'Vừa', 'Lớn']) { await seg(lab).click(); await W(800); sizes.push(await box()); fails.push(...await inside('size ' + lab)); }
    const len = (x) => Math.max(x.w, x.h);
    ok(len(sizes[0]) < len(sizes[1]) - 3 && len(sizes[1]) < len(sizes[2]) - 3, 'sizes not increasing: ' + sizes.map((x) => Math.round(len(x))).join('<'));
    const L = sizes[2]; ok(Math.max(L.w / L.sw, L.h / L.sh) > 0.9, 'Large does not reach the safe zone: ' + Math.round(100 * Math.max(L.w / L.sw, L.h / L.sh)) + '%');
    for (const lab of ['Dọc', 'Ngang']) {
      await seg(lab).click(); await W(800); const t = await text();
      ok(lab === 'Dọc' ? Math.abs(Math.sin(t.rotation * Math.PI / 180)) > 0.7 : Math.abs(Math.sin(t.rotation * Math.PI / 180)) < 0.3, 'direction ' + lab + ' rotation=' + t.rotation);
      ok(t.fit === 'l', 'direction change lost the size level: ' + t.fit);
      fails.push(...await inside('dir ' + lab));
    }
    const ys = [];
    for (const lab of ['Trên', 'Giữa', 'Dưới']) { await seg(lab).click(); await W(800); ys.push((await box()).cy); fails.push(...await inside('place ' + lab)); ok(await seg(lab).getAttribute('aria-pressed') === 'true', 'place ' + lab + ' not shown as chosen'); }
    ok(ys[0] < ys[1] - 2 && ys[1] < ys[2] - 2, 'places not top<mid<bottom: ' + ys.map(Math.round).join(','));
    // fonts across every group
    const rows = await p.locator('.font-row').count();
    for (let i = 0; i < rows; i += 4) {
      const row = p.locator('.font-row').nth(i); await row.scrollIntoViewIfNeeded(); await row.click(); await W(450);
      const t = await text(); const ws = await p.evaluate((f) => CL.fonts.weights(f), t.text.font);
      ok(ws.includes(t.text.weight), `font ${t.text.font}: weight ${t.text.weight} not one it has (${ws})`);
      const shown = await p.evaluate(() => { const segs = [...document.querySelectorAll('.fg-row .fg-seg')]; return segs.length > 1 ? segs[0].querySelectorAll('.fg-seg-btn').length : 0; });
      ok(shown === (ws.length > 1 ? ws.length : 0), `font ${t.text.font}: ${shown} weight buttons for ${ws.length} weights`);
      fails.push(...await inside('font ' + t.text.font));
    }
    await W(1500); fails.push(...await inside('fonts settled'));
    // italic, colour
    const it0 = (await text()).text.italic;
    await p.locator('.fg-row .fg-seg-btn[aria-label]').first().click({ force: true }).catch(() => p.evaluate(() => document.querySelector('.fg-row .fg-seg-btn[aria-label]').click())); await W(600);
    ok((await text()).text.italic === !it0, 'italic did not toggle');
    const c0 = (await text()).text.color;
    await p.locator('.studio-step-body button.dot:not(.is-active)').nth(2).click(); await W(600);
    const c1 = (await text()).text.color; ok(c1 !== c0, 'text colour dot did not change colour');
    // undo / redo
    await p.locator('.editor-topbar .icon-btn.sm').first().click(); await W(700);
    ok((await text()).text.color === c0, 'undo did not bring the colour back');
    await p.locator('.editor-topbar .icon-btn.sm').nth(1).click(); await W(700);
    ok((await text()).text.color === c1, 'redo did not reapply the colour');
    await p.screenshot({ path: `out/${dn}-text.png` });

    // ---------- COLOUR ----------
    await step(1);
    const d0 = await p.evaluate(() => JSON.stringify(CL.store.getDraft().parts || CL.store.getDraft().colors || CL.store.getDraft()));
    const cards = p.locator('.studio-step-body button.surface-card');
    await cards.nth(2).click(); await W(800);
    const d1 = await p.evaluate(() => JSON.stringify(CL.store.getDraft().parts || CL.store.getDraft().colors || CL.store.getDraft()));
    ok(d0 !== d1, 'colour preset did not change the design');
    await seg('Chuyển màu').click(); await W(800); await p.screenshot({ path: `out/${dn}-gradient.png` });
    await seg('Một màu').click(); await W(600);
    // part chips on the stage
    const chips = p.locator('.canvas-part-chip'); const nc = await chips.count();
    for (let i = 0; i < nc; i++) { if (await chips.nth(i).isVisible()) { await chips.nth(i).click(); await W(400); ok(await chips.nth(i).evaluate((e) => e.classList.contains('is-active')), 'part chip ' + i + ' not active after press'); } }

    // ---------- LOGO ----------
    await step(3);
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60"><rect x="4" y="4" width="112" height="52" rx="12" fill="#e33"/><circle cx="30" cy="30" r="14" fill="#fff"/></svg>');
    await p.locator('.studio-step-body input[type=file]').setInputFiles({ name: 'logo.svg', mimeType: 'image/svg+xml', buffer: svg }); await W(1800);
    let im = await img(); ok(im && im.image.vector, 'SVG upload did not add a vector logo');
    fails.push(...await inside('logo svg'));
    for (const lab of ['Nhỏ', 'Vừa', 'Lớn']) { if (await seg(lab).count()) { await seg(lab).click(); await W(700); fails.push(...await inside('logo ' + lab)); } else notes.push('no logo size ' + lab); }
    // a raster logo, redrawn as vector
    const png = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 400; c.height = 160; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 400, 160); x.fillStyle = '#0a3d91'; x.font = 'bold 110px Georgia'; x.fillText('MOA', 20, 125); return c.toDataURL('image/png').split(',')[1]; });
    const del = p.locator('.studio-step-body button', { hasText: /^Xóa/ }).first();
    if (await del.count()) { await del.click(); await W(800); ok(!(await img()), 'delete logo did not remove it'); } else fails.push('no delete-logo button');
    await p.locator('.studio-step-body input[type=file]').setInputFiles({ name: 'moa.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }); await W(1800);
    im = await img(); ok(im && !im.image.vector, 'PNG upload missing');
    if (await p.locator('.logo-vec-btn').count()) { await p.locator('.logo-vec-btn').click(); await W(4000); im = await img(); ok(im.image.vector && im.image.traced && im.image.detail === 'high', 'redraw: ' + JSON.stringify({ v: im.image.vector, t: im.image.traced, d: im.image.detail })); }
    else fails.push('no redraw-as-vector button');
    fails.push(...await inside('logo traced'));
    await p.screenshot({ path: `out/${dn}-logo.png` });

    // ---------- 3D ----------
    await p.locator('#btnView3D').click(); await W(3500);
    ok(await p.evaluate(() => !!document.querySelector('.preview-3d-host canvas')), '3D did not show a canvas');
    await p.screenshot({ path: `out/${dn}-3d.png` });
    await p.locator('.view-toggle button').first().click(); await W(900);

    // ---------- SAVE, RELOAD, MY DESIGNS ----------
    const name0 = await p.evaluate(() => CL.store.getDraft().layers.length);
    await p.locator('.editor-topbar .btn-outline').click(); await W(1500);
    await p.screenshot({ path: `out/${dn}-save.png` });
    const saved = await p.evaluate(() => (CL.store.listDesigns ? CL.store.listDesigns() : JSON.parse(localStorage.getItem('coslab.designs') || '[]')).length);
    notes.push('saved designs: ' + saved);
    await p.keyboard.press('Escape'); await W(500);
    await p.reload(); await W(3000);
    ok(await p.evaluate(() => CL.store.getDraft().layers.length) === name0, 'draft not kept over a reload');
    ok((await text()).text.content === 'Hello Coslab', 'text lost over reload');

    // ---------- EXPORT ----------
    await p.locator('.editor-topbar .btn-primary').click(); await W(1000);
    await p.screenshot({ path: `out/${dn}-export.png` });
    const opts = await p.locator('[role=dialog] button:visible, .modal button:visible, .sheet button:visible').allInnerTexts();
    notes.push('export dialog: ' + opts.map((x) => x.trim().replace(/\s+/g, ' ')).filter(Boolean).slice(0, 10).join(' | '));
    await p.keyboard.press('Escape'); await W(600);
    for (const fmt of ['svg', 'png', 'pdf']) {
      const [dl] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }).catch(() => null), p.evaluate((fmt) => CL.exporter.exportDesign(CL.store.getDraft(), fmt), fmt).catch((e) => errs.push('export ' + fmt + ': ' + e.message))]);
      if (dl) { const f = `e2e/${dn}.${fmt}`; await dl.saveAs(f); const s = fs.statSync(f).size; ok(s > 2000, fmt + ' export tiny: ' + s); } else fails.push('no ' + fmt + ' download');
    }

    // ---------- MY DESIGNS ----------
    await p.evaluate(() => { location.hash = '#/my-designs'; }); await W(1800);
    const leave = await p.locator('[role=dialog]:visible').count();
    if (leave) { notes.push('leave dialog shown on leaving (saved?)'); await p.screenshot({ path: `out/${dn}-leave.png` }); }
    await p.screenshot({ path: `out/${dn}-mine.png` });
  } catch (e) { errs.push('script: ' + e.message.split('\n')[0].slice(0, 220)); await p.screenshot({ path: `out/${dn}-crash.png` }).catch(() => {}); }
  all[dn] = { fails, errs: [...new Set(errs)], notes };
  console.log('==', dn, '\nFAILS', fails, '\nERRS', all[dn].errs, '\nNOTES', notes);
  await ctx.close();
}
fs.writeFileSync('out/studio-report.json', JSON.stringify(all, null, 1));
await b.close();
