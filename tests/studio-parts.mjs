// The Studio parts in js/studio/: the first-visit tour, the leave dialog (Stay / Don't save), the number boxes.
import { webkit, devices } from 'playwright';
const BASE = process.env.BASE || 'http://localhost:8000'; // the site under test
const offsite = (u) => !String(u).startsWith(BASE); // other hosts (web fonts…) are blocked: the tests never wait on the Internet
const b = await webkit.launch();
for (const [dn, dev] of Object.entries({ web: { viewport: { width: 1440, height: 900 } }, iphone: devices['iPhone 15 Pro'] })) {
  const ctx = await b.newContext(dev);
  await ctx.route(offsite, (r) => r.abort());
  await ctx.addInitScript(() => localStorage.setItem('coslab.settings', JSON.stringify({ lang: 'vi' })));
  const p = await ctx.newPage(); const errs = [], F = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto(`${BASE}/#/gallery`); await p.waitForFunction(() => window.CL && CL.loadStudio); await p.evaluate(() => CL.loadStudio()); // the Studio's scripts load on demand
  await p.evaluate(() => { CL.studioOrigin = { nav: 'gallery', hash: '#/gallery' }; CL.store.saveDraft(CL.templates.createDesign('cherry-jelly', 'cl-sc01')); location.hash = '#/editor'; });
  // tour comes by itself (seenTour not set)
  await p.waitForSelector('.tip-card', { timeout: 6000 }).catch(() => F.push('tour did not open'));
  let n = 0;
  while (await p.locator('.tip-card:not(.is-leaving) .btn-primary').count() && n < 10) { await p.locator('.tip-card:not(.is-leaving) .btn-primary').last().click(); await p.waitForTimeout(350); n++; }
  await p.waitForTimeout(400);
  if (await p.locator('.tip-veil').count()) F.push('veil stayed');
  const seen = await p.evaluate(() => CL.store.settings.seenTour);
  if (!seen) F.push('seenTour not saved');
  // ? reopens, Escape closes
  await p.locator('#canvasHelp').click(); await p.waitForSelector('.tip-card');
  await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  if (await p.locator('.tip-veil').count()) F.push('escape did not close tour');
  // scrub field on text step: drag the X label
  await p.locator('.studio-step-pill').nth(2).click(); await p.waitForTimeout(800);
  const adv = p.locator('.studio-step-body details.easy-advanced > summary').first();
  if (await adv.count()) { await adv.click(); await p.waitForTimeout(500); }
  const vals = () => p.evaluate(() => [...document.querySelectorAll('.fg-num-input')].map((i) => (i.id || i.getAttribute('aria-label')) + '=' + i.value).join(' '));
  const changed = [];
  const nf = await p.locator('.fg-prefix.is-scrub').count();
  for (let i = 0; i < nf; i++) {
    const pre = p.locator('.fg-prefix.is-scrub').nth(i);
    if (!(await pre.isVisible())) continue;
    const v0 = await vals(); const bb = await pre.boundingBox();
    await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await p.mouse.move(bb.x - 40, bb.y + bb.height / 2, { steps: 6 }); await p.mouse.up();
    await p.waitForTimeout(300);
    changed.push(v0 !== await vals());
  }
  if (!changed.some(Boolean)) F.push('no scrub moved');
  console.log(dn, 'scrub fields', nf, 'moved', changed.filter(Boolean).length, await vals());
  // leave dialog: Stay keeps, Don't save leaves
  await p.locator('a.studio-back-link').first().click(); await p.waitForSelector('.leave-modal');
  await p.locator('.leave-stay').click(); await p.waitForTimeout(400);
  if (!(await p.evaluate(() => location.hash)).startsWith('#/editor')) F.push('stay left the page');
  await p.locator('a.studio-back-link').first().click(); await p.waitForSelector('.leave-modal');
  await p.locator('.leave-actions .btn-outline').click(); await p.waitForTimeout(900);
  const h = await p.evaluate(() => location.hash); if (h.startsWith('#/editor')) F.push('discard did not leave');
  console.log(dn, 'tour hints', n, 'FAILS', F, 'ERRS', errs);
  await ctx.close();
}
await b.close();
