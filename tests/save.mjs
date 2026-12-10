// Save button: the Save dialog saves, and with "Send to Archive" on it also renders and sends the design.
import { webkit, devices } from 'playwright';
const BASE = process.env.BASE || 'http://localhost:8000'; // the site under test
const offsite = (u) => !String(u).startsWith(BASE); // other hosts (web fonts…) are blocked: the tests never wait on the Internet
const b = await webkit.launch();
for (const [dn, dev] of Object.entries({ web: { viewport: { width: 1440, height: 900 } }, iphone: devices['iPhone 15 Pro'], ipad: devices['iPad Pro 11'] })) {
  const ctx = await b.newContext(dev); await ctx.route(offsite, (r) => r.abort());
  await ctx.addInitScript(() => { if (!localStorage.getItem('coslab.settings')) localStorage.setItem('coslab.settings', JSON.stringify({ lang: 'vi', seenTour: true })); });
  const p = await ctx.newPage(); const errs = [], fails = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 150)));
  const ok = (c, m) => { if (!c) fails.push(m); };
  await p.goto(`${BASE}/`); await p.waitForFunction(() => window.CL && CL.store);
  await p.evaluate(() => CL.store.saveDraft(CL.templates.createDesign('cherry-jelly', 'cl-sc01')));
  await p.goto(`${BASE}/#/editor`); await p.waitForTimeout(2500);
  await p.evaluate(() => { CL.renderForArchive = (d) => { const tallest = Math.max(...CL.models.MODELS.map((m) => m.h)); return new Promise((r) => setTimeout(r, 1200)).then(() => CL.renderQuick(d, { width: 640, height: 800, fill: 0.68, lift: 0.08, size: CL.models.getModel(d.model).h / tallest })); }; });
  const saved = () => p.evaluate(() => CL.store.getDesigns ? CL.store.getDesigns().length : JSON.parse(localStorage.getItem('coslab.designs') || '[]').length);
  const n0 = await saved();
  const save = p.locator('.editor-topbar .btn-outline');
  // 1. cancel
  await save.click(); await p.waitForTimeout(700);
  await p.screenshot({ path: `out/save-${dn}-dialog.png` });
  ok(await p.locator('.leave-modal').count() === 1, 'no save dialog');
  ok(await p.locator('.leave-actions .btn').count() === 2, 'save dialog should have 2 buttons, has ' + await p.locator('.leave-actions .btn').count());
  await p.locator('.leave-actions .leave-stay').click(); await p.waitForTimeout(500);
  ok(await p.locator('.leave-modal').count() === 0, 'cancel did not close'); ok(await saved() === n0, 'cancel saved anyway');
  // 2. plain save
  await save.click(); await p.waitForTimeout(600); await p.locator('.leave-actions .btn-primary').click(); await p.waitForTimeout(700);
  const n1 = await saved(); ok(n1 === n0 + 1 || n1 >= 1, 'plain save did not save'); ok(await p.evaluate(() => CL.community.mine().length) === 0, 'plain save sent to archive');
  // 3. save + archive, empty author refused
  await save.click(); await p.waitForTimeout(600); await p.locator('.leave-share-head').click(); await p.waitForTimeout(700);
  await p.locator('.leave-author-field input').fill('');
  await p.locator('.leave-actions .btn-primary').click(); await p.waitForTimeout(400);
  ok(await p.locator('.leave-modal').count() === 1, 'empty author was accepted');
  await p.locator('.leave-author-field input').fill('Lan'); await p.screenshot({ path: `out/save-${dn}-share.png` });
  await p.locator('.leave-actions .btn-primary').click();
  const toasts = []; for (let i = 0; i < 10; i++) { await p.waitForTimeout(300); toasts.push((await p.locator('#toastHost .toast').allInnerTexts()).join(' | ')); }
  ok(await p.evaluate(() => CL.community.mine().length) === 1, 'archive entry not added');
  ok(await p.evaluate(() => location.hash) === '#/editor', 'left the Studio after Save');
  console.log(dn, 'FAILS', fails, 'toasts', [...new Set(toasts)].filter(Boolean), errs);
  await ctx.close();
}
await b.close();
