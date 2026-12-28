// The Archive server: every address it has, asked as the site asks it (js/core/api.js). node tests/server.mjs   (nothing to install)
import { start } from '../server/local.mjs';

const { origin, close } = await start(0);
const fails = [];
const ok = (yes, what) => { if (!yes) fails.push(what); };
const ask = async (path, { body, key, from = origin, method } = {}) => {
  const headers = { Origin: from };
  if (key) headers.Authorization = 'Bearer ' + key;
  const r = await fetch(origin + '/api/archive' + path, { method: method || (body ? 'POST' : 'GET'), headers, body: body && (typeof body === 'string' ? body : JSON.stringify(body)) });
  const type = r.headers.get('Content-Type') || '';
  return { status: r.status, type, cors: r.headers.get('Access-Control-Allow-Origin'), data: type.includes('json') ? await r.json() : await r.arrayBuffer() };
};
const image = 'data:image/png;base64,iVBORw0KGgo=';
const fill = { type: 'solid', color: '#aa3344' };
const design = () => ({ model: 'cl-sc01', name: 'Test', parts: { cap: { fill }, base: { fill } }, box: { color: '#fff', text: { content: 'hi' } },
  layers: [{ id: 'a', type: 'text', part: 'base', text: { content: 'Xin chào', font: 'Lora' } }, { id: 'b', type: 'image', part: 'base', image: { src: image } }, { id: 'c', type: 'text', text: { font: '"><script>' } }] });
const send = (more) => ask('/submit', { body: { name: 'Test', author: 'An', design: design(), image, ...more } });

// sent, and waiting for review
const one = await send();
ok(one.status === 201 && one.data.id && one.data.token && one.data.status === 'pending', 'submit');
const { id, token } = one.data;
ok((await ask('/status?ids=' + id + ',not-there-1')).data[id] === 'pending', 'status pending');
ok((await ask('/list')).data.length === 0, 'shown before the review');
ok((await ask('/design/' + id)).status === 404, 'full design given before the review');
const pic = await ask('/img/' + id);
ok(pic.status === 200 && pic.type === 'image/png' && pic.data.byteLength === 8, 'picture');

// what is refused
ok((await send({ author: ' ' })).status === 400, 'no author');
ok((await send({ image: 'data:image/svg+xml;base64,AAAA' })).status === 400, 'an SVG picture');
ok((await send({ design: { layers: [] } })).status === 400, 'a design without parts');
ok((await send({ image: 'data:image/png;base64,' + 'A'.repeat(600000) })).status === 413, 'a picture too large');
ok((await ask('/submit', { body: 'not json' })).status === 400, 'not JSON');
ok((await ask('/submit', { body: {}, from: 'https://elsewhere.example' })).status === 403, 'another site');
ok((await ask('/nowhere')).status === 404 && (await ask('/list', { method: 'DELETE' })).status === 404, 'an address there is not');
ok((await ask('/list', { method: 'OPTIONS' })).status === 204 && (await ask('/list')).cors === origin, 'CORS');

// the owner's review
ok((await ask('/admin/pending')).status === 401 && (await ask('/admin/pending', { key: 'wrong' })).status === 401, 'review without the key');
const waiting = await ask('/admin/pending', { key: 'local' });
ok(waiting.data.length === 1 && waiting.data[0].design.layers.length === 2, 'the review list, logos left out');
ok(!JSON.stringify(waiting.data).includes('<script'), 'markup kept in a design');
ok((await ask('/admin/approve', { key: 'local', body: { id } })).data.ok, 'approve');
ok((await ask('/admin/approve', { key: 'local', body: { id } })).status === 404, 'approved twice');
ok((await ask('/status?ids=' + id)).data[id] === 'live', 'status live');
const live = (await ask('/list')).data;
ok(live.length === 1 && live[0].author === 'An' && !live[0].design.layers, 'the list, without layers');
ok((await ask('/design/' + id)).data.layers[0].text.content === 'Xin chào', 'the full design');

// deleted by its sender, or by the owner
ok((await ask('/delete', { body: { id, token: 'x' } })).status === 403, 'deleted with a wrong token');
ok((await ask('/delete', { body: { id, token } })).data.ok && (await ask('/list')).data.length === 0 && (await ask('/img/' + id)).status === 404, 'delete');
ok((await ask('/status?ids=' + id)).data[id] === 'gone', 'status gone');
const two = await send();
ok((await ask('/admin/remove', { key: 'local', body: { id: two.data.id } })).data.ok && (await ask('/admin/pending', { key: 'local' })).data.length === 0, 'remove');

// the limits
let last;
for (let i = 0; i < 6; i++) last = await send();
ok(last.status === 429, 'more than 6 designs an hour');
for (let i = 0; i < 11; i++) last = await ask('/admin/pending', { key: 'wrong' });
ok(last.status === 429 && (await ask('/admin/pending', { key: 'local' })).status === 200, 'many wrong keys; the right one still gets in');

await close();
console.log('FAILS', fails);
process.exit(fails.length ? 1 : 0);
