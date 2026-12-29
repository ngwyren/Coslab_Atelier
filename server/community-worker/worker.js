/**
 * COSLAB community Archive (Cloudflare Workers + Workers KV).
 *
 * Visitors send a design (its render picture, name, author); it waits for review. The owner
 * approves or removes any design from the site's #/admin page, which signs in with ADMIN_KEY.
 * Approved designs are listed for everyone on the Archive's Community tab. Whoever sent a design
 * gets a secret token for it (kept in their browser) and can delete that one design, no other.
 *
 * Bindings / secrets (Worker > Settings):
 *   ARCHIVE          (KV namespace binding, required)
 *   ADMIN_KEY        (secret, required)  a long password only the owner knows
 *   ALLOWED_ORIGINS  (optional)          comma separated, defaults to https://ngwyren.github.io
 *
 * Keys in KV:
 *   img:<id>        the picture (WebP, JPEG or PNG bytes; its type in the key's metadata)
 *   own:<id>        SHA-256 of the sender's delete token (never listed)
 *   wait:<id>       one design waiting for review { id, name, author, design, at }: one key each,
 *                   so designs sent at the same moment never overwrite one another
 *   live            JSON list of approved entries, newest first (only the owner's review and a
 *                   sender's own delete change it). Each holds only what an Archive card shows
 *                   (the design's model, name and part colours, no layers), so the list every
 *                   visitor loads stays small
 *   des:<id>        the full design of an approved entry, fetched when someone opens it in the
 *                   Studio or downloads it
 *   rl:<ip>:<hour>  how many designs one address sent in that hour
 *   bad:<ip>:<hour> wrong admin keys one address tried in that hour
 *
 * Every design is cleaned before it is kept (cleanDesign below, the same rules as the site's
 * js/core/design-safe.js): it is drawn as SVG markup on other people's screens.
 */
const LIMITS = { image: 400 * 1024, design: 96 * 1024, name: 60, author: 16, perHour: 6, live: 300, pending: 200, badKeys: 10 };
const IMAGE = /^data:(image\/(?:webp|jpeg|png));base64,([A-Za-z0-9+/=]+)$/;
const ID = /^[a-z0-9-]{6,40}$/;

const json = (body, status) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const readList = async (env, key) => (await env.ARCHIVE.get(key, 'json')) || [];
const writeList = (env, key, list, max) => env.ARCHIVE.put(key, JSON.stringify(list.slice(0, max)));

/** The request body as JSON, read no further than max bytes (a body sent in chunks has no
 *  Content-Length, so that header alone cannot keep a huge one out). null when too large or not JSON. */
async function readJson(request, max) {
  if (!request.body) return null;
  const reader = request.body.getReader(), parts = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > max) { try { await reader.cancel(); } catch (e) { /* gone */ } return null; }
    parts.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { all.set(p, at); at += p.length; }
  try { return JSON.parse(new TextDecoder().decode(all)); } catch (e) { return null; }
}

/** Same length compare that does not stop at the first different letter. */
function sameSecret(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

async function sha256(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** The designs waiting for review, newest first. */
async function waiting(env) {
  const keys = [];
  let cursor;
  do {
    const page = await env.ARCHIVE.list({ prefix: 'wait:', cursor });
    keys.push(...page.keys);
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor && keys.length < LIMITS.pending);
  const entries = await Promise.all(keys.slice(0, LIMITS.pending).map((k) => env.ARCHIVE.get(k.name, 'json')));
  return entries.filter(Boolean).sort((a, b) => b.at - a.at);
}

/** Take a design out of review and the live list, and delete its picture and token. */
async function drop(env, id) {
  await env.ARCHIVE.delete('wait:' + id);
  const live = await readList(env, 'live');
  if (live.some((e) => e.id === id)) await writeList(env, 'live', live.filter((e) => e.id !== id), LIMITS.live);
  await env.ARCHIVE.delete('img:' + id);
  await env.ARCHIVE.delete('own:' + id);
  await env.ARCHIVE.delete('des:' + id);
}

/** What the live list keeps of an entry: enough for its Archive card, not the design's layers. */
const summary = (e) => ({ id: e.id, name: e.name, author: e.author, at: e.at,
  design: { model: e.design.model, name: e.design.name, parts: e.design.parts } });

/* ---- Design clean-up (same rules as js/core/design-safe.js) ----
   Free text only where the site shows it as text; logos are not shared (a picture of someone's
   brand is theirs, and the render already shows it), so image layers are left out; every other
   string may hold only the letters codes, colours, fonts and ids use; numbers must be finite. */
const FREE_TEXT = new Set(['content', 'name']);
const PLAIN = /^[\w#%.,:() +\/-]{0,80}$/;
const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
function cleanValue(v, key, depth) {
  if (v === null || typeof v === 'boolean') return true;
  if (typeof v === 'number') return Number.isFinite(v);
  if (typeof v === 'string') return FREE_TEXT.has(key) ? v.length <= 2000 : PLAIN.test(v);
  if (typeof v !== 'object' || depth > 8) return false;
  if (Array.isArray(v)) {
    for (let i = v.length - 1; i >= 0; i--) if (!cleanValue(v[i], key, depth + 1)) v.splice(i, 1);
    return true;
  }
  for (const k of Object.keys(v)) if (BAD_KEYS.has(k) || !cleanValue(v[k], k, depth + 1)) delete v[k];
  return true;
}
function cleanDesign(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
  d.layers = Array.isArray(d.layers)
    ? d.layers.filter((l) => l && typeof l === 'object' && (l.type === 'text' || l.type === 'shape')).slice(0, 60) : [];
  cleanValue(d, '', 0);
  if (!d.parts || typeof d.parts !== 'object' || !d.parts.cap || !d.parts.base) return null;
  if (typeof d.model !== 'string') return null;
  return d;
}

const clean = (s, max) => String(s || '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);

/* ---- What the worker answers ----
   Each takes { env, request, url, id, body, ip } and returns data (sent as JSON), a Response of its own, or throws
   fail(status, message). id is checked before a handler runs: the end of the address for a GET, body.id for a POST. */
const fail = (status, message) => Object.assign(new Error(message), { status });
const hour = () => Math.floor(Date.now() / 3600000);
const count = async (env, key) => Number(await env.ARCHIVE.get(key)) || 0;

/** Counts one more. KV takes one write a second per key: a burst must not turn into errors (counted enough by then). */
const countOne = (env, key, n) => env.ARCHIVE.put(key, String(n + 1), { expirationTtl: 3700 }).catch(() => {});

/** The approved designs, as the Archive's cards need them. Asked for every time: a kept copy showed a deleted one again. */
const list = async ({ env }) => new Response(JSON.stringify(await readList(env, 'live')), {
  headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});

/** A sender's browser asks what became of its designs: 'pending', 'live' or 'gone' (deleted in review). */
async function status({ env, url }) {
  const ids = (url.searchParams.get('ids') || '').split(',').filter((id) => ID.test(id)).slice(0, 50);
  const live = new Set((await readList(env, 'live')).map((e) => e.id));
  return Object.fromEntries(await Promise.all(ids.map(async (id) => [id,
    live.has(id) ? 'live' : (await env.ARCHIVE.get('wait:' + id)) || (await env.ARCHIVE.get('own:' + id)) ? 'pending' : 'gone'])));
}

async function picture({ env, id }) {
  const { value: bytes, metadata } = await env.ARCHIVE.getWithMetadata('img:' + id, 'arrayBuffer');
  if (!bytes) throw fail(404, 'not found');
  const type = /^image\/(webp|jpeg|png)$/.test(metadata && metadata.type) ? metadata.type : 'image/webp';
  return new Response(bytes, { headers: { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'public, max-age=31536000, immutable' } });
}

/** The full design of an approved entry (its card in the list has no layers). */
async function design({ env, id }) {
  const text = await env.ARCHIVE.get('des:' + id);
  if (!text) throw fail(404, 'not found');
  return new Response(text, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' } });
}

async function submit({ env, body, ip }) {
  // a few designs per address per hour, so one person cannot flood the review list
  const rl = `rl:${ip}:${hour()}`, sent = await count(env, rl);
  if (sent >= LIMITS.perHour) throw fail(429, 'too many, try later');
  const author = clean(body.author, LIMITS.author), name = clean(body.name, LIMITS.name);
  if (!author) throw fail(400, 'author required');
  // WebP from most browsers; Safari may only give JPEG (or PNG) from a canvas
  const m = IMAGE.exec(String(body.image || ''));
  if (!m) throw fail(400, 'image must be a WebP, JPEG or PNG data URL');
  const bytes = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
  if (bytes.length > LIMITS.image) throw fail(413, 'image too large');
  if (JSON.stringify(body.design || null).length > LIMITS.design) throw fail(413, 'design too large');
  const safe = cleanDesign(body.design);
  if (!safe) throw fail(400, 'bad design');

  const id = crypto.randomUUID().slice(0, 18), token = crypto.randomUUID() + crypto.randomUUID();
  await env.ARCHIVE.put('img:' + id, bytes, { metadata: { type: m[1] } });
  await env.ARCHIVE.put('own:' + id, await sha256(token));
  await env.ARCHIVE.put('wait:' + id, JSON.stringify({ id, name, author, design: safe, at: Date.now() }));
  await countOne(env, rl, sent);
  return { id, token, status: 'pending' };
}

/** The sender deletes their own design with the token they got for it. */
async function removeOwn({ env, id, body }) {
  const want = await env.ARCHIVE.get('own:' + id);
  if (!want || !sameSecret(await sha256(String(body.token || '')), want)) throw fail(403, 'not yours');
  await drop(env, id);
  return { ok: true };
}

async function approve({ env, id }) {
  const entry = await env.ARCHIVE.get('wait:' + id, 'json');
  if (!entry) throw fail(404, 'not pending');
  // the full design first, so a card in the list never points at a design not there yet
  await env.ARCHIVE.put('des:' + id, JSON.stringify(entry.design));
  const next = [summary(entry), ...(await readList(env, 'live')).filter((e) => e.id !== id)];
  // the oldest that no longer fit are taken out whole (picture, design, token), not left behind
  await writeList(env, 'live', next, LIMITS.live);
  // (directly, not through drop(): that reads the list again and could get the copy from
  // before this write, putting it back without the design just approved)
  for (const old of next.slice(LIMITS.live)) {
    for (const k of ['img:', 'own:', 'des:']) await env.ARCHIVE.delete(k + old.id);
  }
  await env.ARCHIVE.delete('wait:' + id);
  return { ok: true };
}

async function remove({ env, id }) {
  await drop(env, id);
  return { ok: true };
}

/** The owner's calls carry Authorization: Bearer <ADMIN_KEY>. A few wrong keys per address per hour, so the key cannot be
 *  guessed by trying many. The right key always gets in (someone sharing the owner's address cannot lock them out), and
 *  only a request that sends a key is counted, so bots probing /admin/ use up no KV writes. */
async function checkOwner({ env, request, ip }) {
  if (!env.ADMIN_KEY) throw fail(500, 'ADMIN_KEY is not set');
  const key = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (key && sameSecret(key, env.ADMIN_KEY)) return;
  if (key) {
    const bad = `bad:${ip}:${hour()}`, tries = await count(env, bad);
    if (tries >= LIMITS.badKeys) throw fail(429, 'too many tries, try later');
    await countOne(env, bad, tries);
  }
  throw fail(401, 'wrong key');
}

const SMALL = 4096, BIG = LIMITS.image * 1.5 + LIMITS.design + SMALL;
/** Every address there is. id: it names a design; max: the largest body it takes; site: only from the site's own pages. */
const ROUTES = {
  'GET /list': { run: list },
  'GET /status': { run: status },
  'GET /img/': { run: picture, id: true },
  'GET /design/': { run: design, id: true },
  'POST /submit': { run: submit, max: BIG, site: true, ok: 201 },
  'POST /delete': { run: removeOwn, max: SMALL, id: true },
  'GET /admin/pending': { run: ({ env }) => waiting(env), owner: true },
  'POST /admin/approve': { run: approve, max: SMALL, id: true, owner: true },
  'POST /admin/remove': { run: remove, max: SMALL, id: true, owner: true },
};

async function answer(request, env, fromSite) {
  if (!env.ARCHIVE) throw fail(500, 'KV binding ARCHIVE is not set');
  const url = new URL(request.url), path = url.pathname.replace(/\/+$/, '');
  const [, folder, last] = /^(\/(?:img|design)\/)(.*)$/.exec(path) || [];
  const route = ROUTES[`${request.method} ${folder || path}`];
  if (!route) throw fail(404, 'not found');
  const c = { env, request, url, ip: request.headers.get('CF-Connecting-IP') || 'unknown' };
  if (route.owner) await checkOwner(c);
  if (route.site && !fromSite) throw fail(403, 'origin not allowed');
  if (route.max) {
    if (Number(request.headers.get('Content-Length') || 0) > route.max) throw fail(413, 'too large');
    c.body = await readJson(request, route.max);
    if (!c.body || typeof c.body !== 'object') throw fail(400, 'bad json or too large');
  }
  if (route.id) {
    c.id = route.max ? String(c.body.id || '') : last;
    if (!ID.test(c.id)) throw fail(400, 'bad id');
  }
  const out = await route.run(c);
  return out instanceof Response ? out : json(out, route.ok || 200);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const allowed = (env.ALLOWED_ORIGINS || 'https://ngwyren.github.io').split(',').map((s) => s.trim());
    const fromSite = allowed.includes(origin);
    let res;
    if (request.method === 'OPTIONS') res = new Response(null, { status: 204 });
    else {
      try { res = await answer(request, env, fromSite); }
      catch (e) {
        if (!e.status) console.error(e);
        res = json({ error: e.status ? e.message : 'server error' }, e.status || 500);
      }
    }
    for (const [k, v] of Object.entries({
      'Access-Control-Allow-Origin': fromSite ? origin : allowed[0],
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    })) res.headers.set(k, v);
    return res;
  },
};
