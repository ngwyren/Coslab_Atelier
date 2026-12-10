// Look check: the computed style and box of every visible element on 90 screens (3 devices, light and dark),
// saved as JSON. Record before a change, record after, compare: 0 differences = nothing on screen moved.
//   node look.mjs before   …change…   node look.mjs after   node look.mjs --diff before after
import { webkit, devices } from 'playwright';
import fs from 'fs';
const BASE = process.env.BASE || 'http://localhost:8000'; // the site under test
const offsite = (u) => !String(u).startsWith(BASE); // other hosts (web fonts…) are blocked: the tests never wait on the Internet
fs.mkdirSync('out', { recursive: true });
if (process.argv[2] === '--diff') {
  const A = JSON.parse(fs.readFileSync(`out/look-${process.argv[3]}.json`)), B = JSON.parse(fs.readFileSync(`out/look-${process.argv[4]}.json`));
  let n = 0;
  for (const scr of Object.keys(A)) {
    const a = A[scr], b = B[scr] || {};
    const out = [];
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      if (!(k in b)) { out.push('  - gone: ' + k); continue; }
      if (!(k in a)) { out.push('  + new: ' + k); continue; }
      for (const p of Object.keys(a[k])) if (a[k][p] !== b[k][p]) out.push(`  ~ ${k} ${p}: ${a[k][p]} -> ${b[k][p]}`);
    }
    if (out.length) { console.log('##', scr, out.length); console.log(out.slice(0, 25).join('\n')); n += out.length; }
  }
  console.log('total differences', n);
  process.exit(0);
}
const name = process.argv[2] || 'run';
const PROPS = ['display', 'position', 'color', 'backgroundColor', 'backgroundImage', 'borderTopWidth', 'borderTopColor', 'borderRadius', 'boxShadow', 'fontSize', 'fontWeight', 'fontFamily', 'lineHeight', 'letterSpacing', 'opacity', 'transform', 'gap', 'gridTemplateColumns', 'paddingTop', 'paddingLeft', 'marginTop', 'marginLeft', 'zIndex', 'overflow', 'cursor', 'textAlign', 'filter', 'backdropFilter', 'outlineStyle'];
const DUMP = (PROPS) => {
  const out = {};
  const seen = new Map();
  for (const el of document.querySelectorAll('body *')) {
    if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue;
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || r.width === 0 && r.height === 0) continue;
    let key = el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/).sort().join('.') : '');
    let p = el.parentElement, depth = 0; let path = key;
    while (p && depth < 2) { path = (p.id ? '#' + p.id : p.tagName.toLowerCase() + (typeof p.className === 'string' && p.className ? '.' + p.className.trim().split(/\s+/)[0] : '')) + '>' + path; p = p.parentElement; depth++; }
    const i = (seen.get(path) || 0) + 1; seen.set(path, i);
    const v = {};
    for (const k of PROPS) v[k] = cs[k];
    v.box = [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)].join(',');
    out[path + '[' + i + ']'] = v;
  }
  return out;
};
const DEV = { web: { viewport: { width: 1440, height: 900 } }, phone: devices['iPhone 15 Pro'], tablet: devices['iPad Pro 11'] };
const b = await webkit.launch();
const res = {};
for (const [dn, dev] of Object.entries(DEV)) for (const theme of ['light', 'dark']) {
  if (theme === 'dark' && dn === 'tablet') continue;
  const ctx = await b.newContext({ ...dev, colorScheme: theme });
  await ctx.route(offsite, (r) => r.abort());
  await ctx.addInitScript((theme) => { localStorage.setItem('coslab.settings', JSON.stringify({ lang: 'vi', theme, seenTour: true })); Math.random = () => 0.42; }, theme);
  const p = await ctx.newPage();
  const freeze = () => p.addStyleTag({ content: '*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;transition:none!important;caret-color:transparent!important}' });
  const snap = async (n) => { await freeze(); await p.waitForTimeout(400); res[`${dn}-${theme}-${n}`] = await p.evaluate(DUMP, PROPS); };
  const go = async (h, wait = 1500) => { await p.evaluate((h) => { location.hash = h; }, h); await p.waitForTimeout(wait); };
  const click = async (sel, wait = 700) => { const l = p.locator(sel).first(); if (await l.count() && await l.isVisible()) { try { await l.click({ timeout: 4000 }); } catch (e) { console.log('  click failed', sel); return false; } await p.waitForTimeout(wait); return true; } console.log('  missing', sel); return false; };
  try {
    await p.goto(`${BASE}/`); await p.waitForFunction(() => window.CL && CL.store); await p.waitForTimeout(1500);
    await snap('home');
    await go('#/about'); await snap('about');
    await go('#/gallery'); await snap('gallery');
    if (await click('.gallery-tab >> nth=1')) await snap('gallery-community');
    await click('.gallery-tab >> nth=0');
    if (await click('.sc-card .sc-plus, .sc-card >> nth=0', 900)) await snap('gallery-card-open');
    await go('#/design'); await snap('design');
    await go('#/my-designs'); await snap('mine-empty');
    await p.evaluate(() => { localStorage.removeItem('coslab.designs'); CL.store.saveDraft(CL.templates.createDesign('cherry-jelly', 'cl-sc01')); });
    await go('#/editor', 2500); await snap('ed-colour');
    await click('.studio-step-pill >> nth=2', 1000); await snap('ed-text');
    await click('.studio-step-body details.easy-advanced > summary', 600); await snap('ed-text-advanced');
    await click('.studio-step-pill >> nth=3', 1000); await snap('ed-logo');
    await click('.editor-topbar .btn-outline', 800); await snap('ed-save-dialog');
    await click('.leave-share-head', 700); await snap('ed-save-share');
    await click('.leave-actions .leave-stay', 500);
    await click('.editor-topbar .btn-primary', 1000); await snap('ed-export');
    await p.keyboard.press('Escape'); await p.waitForTimeout(500);
    await click('#canvasHelp', 1200); await snap('ed-tour'); await p.keyboard.press('Escape'); await p.waitForTimeout(500);
    await click('.studio-step-pill >> nth=1', 1000);
    await click('#btnView3D', 2500); await snap('ed-3d');
    await click('a.studio-back-link', 900); await snap('ed-leave');
    await click('.leave-actions .btn-primary', 1200);
    await go('#/my-designs', 2000); await snap('mine-one');
  } catch (e) { console.log(dn, theme, 'script error', e.message.split('\n')[0]); }
  await ctx.close();
}
fs.writeFileSync(`out/look-${name}.json`, JSON.stringify(res));
console.log('screens', Object.keys(res).length, 'elements', Object.values(res).reduce((a, x) => a + Object.keys(x).length, 0));
await b.close();
