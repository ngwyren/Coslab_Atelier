// Writes js/data/font-files.js: the full TrueType file of every lettering face, on Google's font server.
// js/render/outline.js reads the letters' own outlines from them (a browser is only given woff2, in slices).
//   node tools/font-files.mjs        after a face or a weight was added in js/data/fonts.js
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = process.argv[2] || join(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(root, 'js/data/fonts.js'), 'utf8');
const list = (name) => [...new RegExp(`const ${name} = \\[([\\s\\S]*?)\\];`).exec(src)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
const specs = [...list('EXTRA'), ...list('INTL'), 'Plus+Jakarta+Sans:wght@400;600;700'];
const HOME = 'https://fonts.gstatic.com/s/';

async function files(spec) {
  // a program that names no browser is given the whole TrueType files
  const r = await fetch(`https://fonts.googleapis.com/css2?family=${spec}`, { headers: { 'User-Agent': 'curl/8' } });
  if (!r.ok) throw new Error(`${r.status} ${spec}`);
  return (await r.text()).match(/@font-face\s*{[^}]*}/g).map((b) => {
    const url = /url\(([^)]+)\) format\('truetype'\)/.exec(b)[1];
    if (!url.startsWith(HOME)) throw new Error(url);
    return [+/font-weight: (\d+)/.exec(b)[1], /font-style: italic/.test(b) ? 1 : 0, url.slice(HOME.length)];
  });
}
const rows = [];
for (let i = 0; i < specs.length; i += 8) {
  const part = specs.slice(i, i + 8), got = await Promise.all(part.map(files));
  part.forEach((s, j) => rows.push([s.split(':')[0].replace(/\+/g, ' '), got[j]]));
}
rows.sort((a, b) => (a[0] < b[0] ? -1 : 1));
writeFileSync(join(root, 'js/data/font-files.js'), `/* COSLAB — The whole TrueType file of each lettering face: { family: [[weight, italic, file], …] }.
   Written by tools/font-files.mjs, not by hand; read by js/render/outline.js. */
window.CL.fontFiles = {
  home: '${HOME}',
  faces: {
${rows.map(([f, l]) => `    '${f}': [${l.map((x) => `[${x[0]}, ${x[1]}, '${x[2]}']`).join(', ')}],`).join('\n')}
  },
};
`);
console.log(`${rows.length} families, ${rows.reduce((n, r) => n + r[1].length, 0)} files`);
