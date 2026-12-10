// Translations: keys no code uses, and keys a language is missing.
// Usage: node tools/check-i18n.js .
const fs = require('fs'), path = require('path');
process.chdir(process.argv[2]);
const dicts = {};
global.I18N = { register: (c, d) => { dicts[c] = d; } };
for (const f of fs.readdirSync('js/i18n')) if (f !== 'i18n.js') eval(fs.readFileSync('js/i18n/' + f, 'utf8'));
const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? flat(v, p + k + '.') : [p + k]));
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.js') && !d.includes('i18n') ? [path.join(d, e.name)] : []));
const src = walk('js').map((f) => fs.readFileSync(f, 'utf8')).join('\n') + fs.readFileSync('index.html', 'utf8');
const dyn = [...src.matchAll(/['"`]([a-zA-Z][a-zA-Z0-9]*\.[a-zA-Z0-9.]*)['"`]\s*\+|['"`]([a-zA-Z][a-zA-Z0-9]*\.[a-zA-Z0-9.]*)\$\{/g)].map((m) => m[1] || m[2]);
const en = flat(dicts.en);
const used = (k) => src.includes("'" + k + "'") || src.includes('"' + k + '"') || src.includes('`' + k + '`') || dyn.some((p) => k.startsWith(p));
const unused = en.filter((k) => !used(k));
console.log('keys', en.length, 'dynamic prefixes', [...new Set(dyn)].join(' '));
console.log('unused', unused.length); console.log(unused.join('\n'));
// keys missing in some language
for (const [c, d] of Object.entries(dicts)) { const ks = new Set(flat(d)); const miss = en.filter((k) => !ks.has(k)); const extra = [...ks].filter((k) => !en.includes(k)); if (miss.length || extra.length) console.log(c, 'missing', miss.length, miss.slice(0, 8).join(' '), '| extra', extra.length, extra.slice(0, 8).join(' ')); }
