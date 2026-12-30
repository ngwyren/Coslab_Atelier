// Save button: the Save dialog saves, and with "Send to Archive" on it also renders and sends the design.
import { BASE, launch, visitor } from './browser.mjs';
const b = await launch();
for (const dn of process.argv[2] ? process.argv[2].split(',') : ['web', 'iphone', 'ipad']) {
  const ctx = await visitor(b, dn);
  await ctx.addInitScript(() => { if (!localStorage.getItem('coslab.settings')) localStorage.setItem('coslab.settings', JSON.stringify({ lang: 'vi', seenTour: true })); });
  const p = await ctx.newPage(); const errs = [], fails = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text().slice(0, 150)));
  const ok = (c, m) => { if (!c) fails.push(m); };
  await p.goto(`${BASE}/`); await p.waitForFunction(() => window.CL && CL.store);
  await p.evaluate(() => CL.store.saveDraft(CL.templates.createDesign('cherry-jelly', 'cl-sc01')));
  await p.goto(`${BASE}/#/editor`); await p.waitForTimeout(2500);
  await p.evaluate(() => { CL.renderForArchive = (d) => { const tallest = Math.max(...CL.models.MODELS.map((m) => m.h)); return new Promise((r) => setTimeout(r, 1200)).then(() => CL.renderQuick(d, { width: 640, height: 800, fill: 0.68, lift: 0.08, size: CL.models.getModel(d.model).h / tallest })); }; });
  const saved = () => p.evaluate(() => CL.store.listDesigns().then((list) => list.length));
  const n0 = await saved();
  const save = p.locator('.editor-topbar .btn-second').first();
  // 1. cancel
  await save.click(); await p.waitForTimeout(700);
  await p.screenshot({ path: `out/save-${dn}-dialog.png` });
  ok(await p.locator('.leave-modal').count() === 1, 'no save dialog');
  ok(await p.locator('.leave-actions .btn').count() === 2, 'save dialog should have 2 buttons, has ' + await p.locator('.leave-actions .btn').count());
  await p.locator('.leave-actions .leave-stay').click(); await p.waitForTimeout(500);
  ok(await p.locator('.leave-modal').count() === 0, 'cancel did not close'); ok(await saved() === n0, 'cancel saved anyway');
  // the browser's Back is an answer to the dialog: it closes, and the Studio stays
  await save.click(); await p.waitForTimeout(600); await p.goBack(); await p.waitForTimeout(600);
  ok(await p.locator('.leave-modal').count() === 0, 'Back did not close the dialog'); ok(await p.evaluate(() => location.hash) === '#/editor', 'Back left the Studio');
  // 2. plain save, under the name written on the card
  await save.click(); await p.waitForTimeout(600); await p.locator('.leave-name').fill('Lan Red'); await p.locator('.leave-actions .leave-save').click(); await p.waitForTimeout(700);
  ok((await p.evaluate(() => CL.store.listDesigns().then((list) => list.map((d) => d.name)))).includes('Lan Red'), 'the name was not kept');
  const n1 = await saved(); ok(n1 === n0 + 1 || n1 >= 1, 'plain save did not save'); ok(await p.evaluate(() => CL.community.mine().length) === 0, 'plain save sent to archive');
  // 3. save + archive, empty author refused
  await save.click(); await p.waitForTimeout(600); await p.locator('.leave-share-head').click(); await p.waitForTimeout(700);
  await p.locator('.leave-author-field input').fill('');
  await p.locator('.leave-actions .leave-save').click(); await p.waitForTimeout(400);
  ok(await p.locator('.leave-modal').count() === 1, 'empty author was accepted');
  await p.locator('.leave-author-field input').fill('Lan'); await p.screenshot({ path: `out/save-${dn}-share.png` });
  await p.locator('.leave-actions .leave-save').click();
  const toasts = []; for (let i = 0; i < 10; i++) { await p.waitForTimeout(300); toasts.push((await p.locator('#toastHost .toast').allInnerTexts()).join(' | ')); }
  ok(await p.evaluate(() => CL.community.mine().length) === 1, 'archive entry not added');
  ok(await p.evaluate(() => location.hash) === '#/editor', 'left the Studio after Save');
  console.log(dn, 'FAILS', fails, 'toasts', [...new Set(toasts)].filter(Boolean), errs);
  await ctx.close();
}
await b.close();
