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

const json = (body, status, cors) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...cors } });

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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    const allowed = (env.ALLOWED_ORIGINS || 'https://ngwyren.github.io').split(',').map((s) => s.trim());
    const ok = allowed.includes(origin);
    const cors = {
      'Access-Control-Allow-Origin': ok ? origin : allowed[0],
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (!env.ARCHIVE) return json({ error: 'KV binding ARCHIVE is not set' }, 500, cors);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    // ---- public ----
    if (request.method === 'GET' && path === '/list') {
      const live = await readList(env, 'live');
      return new Response(JSON.stringify(live), {
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=30', ...cors },
      });
    }
    // a sender's browser asks what became of its designs: 'pending', 'live' or 'gone' (deleted in review)
    if (request.method === 'GET' && path === '/status') {
      const ids = (url.searchParams.get('ids') || '').split(',').filter((id) => ID.test(id)).slice(0, 50);
      const live = new Set((await readList(env, 'live')).map((e) => e.id));
      const state = await Promise.all(ids.map(async (id) => [id,
        live.has(id) ? 'live' : (await env.ARCHIVE.get('wait:' + id)) ? 'pending' : (await env.ARCHIVE.get('own:' + id)) ? 'pending' : 'gone']));
      return json(Object.fromEntries(state), 200, cors);
    }
    if (request.method === 'GET' && path.startsWith('/img/')) {
      const id = path.slice(5);
      if (!ID.test(id)) return json({ error: 'bad id' }, 400, cors);
      const { value: bytes, metadata } = await env.ARCHIVE.getWithMetadata('img:' + id, 'arrayBuffer');
      if (!bytes) return json({ error: 'not found' }, 404, cors);
      const type = /^image\/(webp|jpeg|png)$/.test(metadata && metadata.type) ? metadata.type : 'image/webp';
      return new Response(bytes, { headers: {
        'Content-Type': type, 'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'public, max-age=31536000, immutable', ...cors } });
    }
    // the full design of an approved entry (its card in the list has no layers)
    if (request.method === 'GET' && path.startsWith('/design/')) {
      const id = path.slice(8);
      if (!ID.test(id)) return json({ error: 'bad id' }, 400, cors);
      let design = await env.ARCHIVE.get('des:' + id);
      // an entry approved by an older copy of this worker kept its whole design in the list
      if (!design) {
        const old = (await readList(env, 'live')).find((e) => e.id === id);
        if (old && old.design && Array.isArray(old.design.layers)) design = JSON.stringify(old.design);
      }
      if (!design) return json({ error: 'not found' }, 404, cors);
      return new Response(design, { headers: {
        'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600', ...cors } });
    }
    if (request.method === 'POST' && path === '/submit') {
      if (!ok) return json({ error: 'origin not allowed' }, 403, cors);
      if (Number(request.headers.get('Content-Length') || 0) > LIMITS.image * 1.5 + LIMITS.design + 4096) return json({ error: 'too large' }, 413, cors);
      // a few designs per address per hour, so one person cannot flood the review list
      const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
      const rlKey = `rl:${ip}:${Math.floor(Date.now() / 3600000)}`;
      const sent = Number(await env.ARCHIVE.get(rlKey)) || 0;
      if (sent >= LIMITS.perHour) return json({ error: 'too many, try later' }, 429, cors);

      const body = await readJson(request, LIMITS.image * 1.5 + LIMITS.design + 4096);
      if (!body) return json({ error: 'bad json or too large' }, 400, cors);
      const author = clean(body.author, LIMITS.author);
      const name = clean(body.name, LIMITS.name);
      // WebP from most browsers; Safari may only give JPEG (or PNG) from a canvas
      const m = IMAGE.exec(String(body.image || ''));
      if (!author) return json({ error: 'author required' }, 400, cors);
      if (!m) return json({ error: 'image must be a WebP, JPEG or PNG data URL' }, 400, cors);
      const bytes = Uint8Array.from(atob(m[2]), (c) => c.charCodeAt(0));
      if (bytes.length > LIMITS.image) return json({ error: 'image too large' }, 413, cors);
      if (JSON.stringify(body.design || null).length > LIMITS.design) return json({ error: 'design too large' }, 413, cors);
      const design = cleanDesign(body.design);
      if (!design) return json({ error: 'bad design' }, 400, cors);

      const id = crypto.randomUUID().slice(0, 18);
      const token = crypto.randomUUID() + crypto.randomUUID();
      await env.ARCHIVE.put('img:' + id, bytes, { metadata: { type: m[1] } });
      await env.ARCHIVE.put('own:' + id, await sha256(token));
      await env.ARCHIVE.put('wait:' + id, JSON.stringify({ id, name, author, design, at: Date.now() }));
      await env.ARCHIVE.put(rlKey, String(sent + 1), { expirationTtl: 3700 });
      return json({ id, token, status: 'pending' }, 201, cors);
    }
    // the sender deletes their own design with the token they got for it
    if (request.method === 'POST' && path === '/delete') {
      const body = await readJson(request, 4096);
      if (!body) return json({ error: 'bad json' }, 400, cors);
      const id = String(body.id || '');
      if (!ID.test(id)) return json({ error: 'bad id' }, 400, cors);
      const want = await env.ARCHIVE.get('own:' + id);
      if (!want || !sameSecret(await sha256(String(body.token || '')), want)) return json({ error: 'not yours' }, 403, cors);
      await drop(env, id);
      return json({ ok: true }, 200, cors);
    }

    // ---- owner (Authorization: Bearer <ADMIN_KEY>) ----
    if (path.startsWith('/admin/')) {
      if (!env.ADMIN_KEY) return json({ error: 'ADMIN_KEY is not set' }, 500, cors);
      // a few wrong keys per address per hour, so the key cannot be guessed by trying many. The
      // right key always gets in (someone sharing the owner's address cannot lock them out), and
      // only a request that sends a key is counted, so bots probing /admin/ use up no KV writes
      const key = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
      if (!key) return json({ error: 'wrong key' }, 401, cors);
      if (!sameSecret(key, env.ADMIN_KEY)) {
        const badKey = `bad:${request.headers.get('CF-Connecting-IP') || 'unknown'}:${Math.floor(Date.now() / 3600000)}`;
        const tries = Number(await env.ARCHIVE.get(badKey)) || 0;
        if (tries >= LIMITS.badKeys) return json({ error: 'too many tries, try later' }, 429, cors);
        // KV takes one write a second per key: a burst of wrong keys must not turn into errors
        try { await env.ARCHIVE.put(badKey, String(tries + 1), { expirationTtl: 3700 }); } catch (e) { /* counted enough */ }
        return json({ error: 'wrong key' }, 401, cors);
      }
      if (request.method === 'GET' && path === '/admin/pending') return json(await waiting(env), 200, cors);
      if (request.method === 'POST' && (path === '/admin/approve' || path === '/admin/remove')) {
        const body = await readJson(request, 4096);
        if (!body) return json({ error: 'bad json' }, 400, cors);
        const id = String(body.id || '');
        if (!ID.test(id)) return json({ error: 'bad id' }, 400, cors);
        if (path === '/admin/remove') { await drop(env, id); return json({ ok: true }, 200, cors); }
        const entry = await env.ARCHIVE.get('wait:' + id, 'json');
        if (!entry) return json({ error: 'not pending' }, 404, cors);
        // the full design first, so a card in the list never points at a design not there yet
        await env.ARCHIVE.put('des:' + id, JSON.stringify(entry.design));
        const live = await readList(env, 'live');
        const next = [summary(entry), ...live.filter((e) => e.id !== id)];
        // the oldest that no longer fit are taken out whole (picture, design, token), not left behind
        await writeList(env, 'live', next, LIMITS.live);
        // (directly, not through drop(): that reads the list again and could get the copy from
        // before this write, putting it back without the design just approved)
        for (const old of next.slice(LIMITS.live)) {
          for (const k of ['img:', 'own:', 'des:']) await env.ARCHIVE.delete(k + old.id);
        }
        await env.ARCHIVE.delete('wait:' + id);
        return json({ ok: true }, 200, cors);
      }
    }
    return json({ error: 'not found' }, 404, cors);
  },
};
