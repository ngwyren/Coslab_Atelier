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
 *   img:<id>        the picture (WebP bytes)
 *   own:<id>        SHA-256 of the sender's delete token (never listed)
 *   live / pending  JSON lists of entries { id, name, author, design, at }, newest first
 *   rl:<ip>:<hour>  how many designs one address sent in that hour
 */
const LIMITS = { image: 400 * 1024, design: 96 * 1024, name: 60, author: 16, perHour: 6, live: 300, pending: 200 };

const json = (body, status, cors) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...cors } });

const readList = async (env, key) => (await env.ARCHIVE.get(key, 'json')) || [];
const writeList = (env, key, list, max) => env.ARCHIVE.put(key, JSON.stringify(list.slice(0, max)));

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

/** Take a design out of both lists and delete its picture and token. */
async function drop(env, id) {
  const pending = await readList(env, 'pending'), live = await readList(env, 'live');
  await writeList(env, 'pending', pending.filter((e) => e.id !== id), LIMITS.pending);
  await writeList(env, 'live', live.filter((e) => e.id !== id), LIMITS.live);
  await env.ARCHIVE.delete('img:' + id);
  await env.ARCHIVE.delete('own:' + id);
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
      const ids = (url.searchParams.get('ids') || '').split(',').filter((id) => /^[a-z0-9-]{6,40}$/.test(id)).slice(0, 50);
      const pending = new Set((await readList(env, 'pending')).map((e) => e.id)), live = new Set((await readList(env, 'live')).map((e) => e.id));
      return json(Object.fromEntries(ids.map((id) => [id, live.has(id) ? 'live' : pending.has(id) ? 'pending' : 'gone'])), 200, cors);
    }
    if (request.method === 'GET' && path.startsWith('/img/')) {
      const id = path.slice(5);
      if (!/^[a-z0-9-]{6,40}$/.test(id)) return json({ error: 'bad id' }, 400, cors);
      const bytes = await env.ARCHIVE.get('img:' + id, 'arrayBuffer');
      if (!bytes) return json({ error: 'not found' }, 404, cors);
      return new Response(bytes, { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=31536000, immutable', ...cors } });
    }
    if (request.method === 'POST' && path === '/submit') {
      if (!ok) return json({ error: 'origin not allowed' }, 403, cors);
      if (Number(request.headers.get('Content-Length') || 0) > LIMITS.image * 1.5 + LIMITS.design + 4096) return json({ error: 'too large' }, 413, cors);
      // a few designs per address per hour, so one person cannot flood the review list
      const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
      const rlKey = `rl:${ip}:${Math.floor(Date.now() / 3600000)}`;
      const sent = Number(await env.ARCHIVE.get(rlKey)) || 0;
      if (sent >= LIMITS.perHour) return json({ error: 'too many, try later' }, 429, cors);

      let body;
      try { body = await request.json(); } catch (e) { return json({ error: 'bad json' }, 400, cors); }
      const author = clean(body.author, LIMITS.author);
      const name = clean(body.name, LIMITS.name);
      const m = /^data:image\/webp;base64,([A-Za-z0-9+/=]+)$/.exec(String(body.image || ''));
      if (!author) return json({ error: 'author required' }, 400, cors);
      if (!m) return json({ error: 'image must be a WebP data URL' }, 400, cors);
      const bytes = Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0));
      if (bytes.length > LIMITS.image) return json({ error: 'image too large' }, 413, cors);
      const designText = JSON.stringify(body.design || null);
      if (!body.design || typeof body.design !== 'object' || designText.length > LIMITS.design) return json({ error: 'bad design' }, 400, cors);

      const id = crypto.randomUUID().slice(0, 18);
      const token = crypto.randomUUID() + crypto.randomUUID();
      await env.ARCHIVE.put('img:' + id, bytes);
      await env.ARCHIVE.put('own:' + id, await sha256(token));
      const entry = { id, name, author, design: body.design, at: Date.now() };
      const pending = await readList(env, 'pending');
      await writeList(env, 'pending', [entry, ...pending], LIMITS.pending);
      await env.ARCHIVE.put(rlKey, String(sent + 1), { expirationTtl: 3700 });
      return json({ id, token, status: 'pending' }, 201, cors);
    }
    // the sender deletes their own design with the token they got for it
    if (request.method === 'POST' && path === '/delete') {
      let body;
      try { body = await request.json(); } catch (e) { return json({ error: 'bad json' }, 400, cors); }
      const id = String(body.id || '');
      const want = await env.ARCHIVE.get('own:' + id);
      if (!want || !sameSecret(await sha256(String(body.token || '')), want)) return json({ error: 'not yours' }, 403, cors);
      await drop(env, id);
      return json({ ok: true }, 200, cors);
    }

    // ---- owner (Authorization: Bearer <ADMIN_KEY>) ----
    if (path.startsWith('/admin/')) {
      if (!env.ADMIN_KEY) return json({ error: 'ADMIN_KEY is not set' }, 500, cors);
      const key = (request.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
      if (!sameSecret(key, env.ADMIN_KEY)) return json({ error: 'wrong key' }, 401, cors);
      if (request.method === 'GET' && path === '/admin/pending') return json(await readList(env, 'pending'), 200, cors);
      if (request.method === 'POST' && (path === '/admin/approve' || path === '/admin/remove')) {
        let body;
        try { body = await request.json(); } catch (e) { return json({ error: 'bad json' }, 400, cors); }
        const id = String(body.id || '');
        if (path === '/admin/remove') { await drop(env, id); return json({ ok: true }, 200, cors); }
        const pending = await readList(env, 'pending'), live = await readList(env, 'live');
        const entry = pending.find((e) => e.id === id);
        if (!entry) return json({ error: 'not pending' }, 404, cors);
        await writeList(env, 'pending', pending.filter((e) => e.id !== id), LIMITS.pending);
        await writeList(env, 'live', [entry, ...live.filter((e) => e.id !== id)], LIMITS.live);
        return json({ ok: true }, 200, cors);
      }
    }
    return json({ error: 'not found' }, 404, cors);
  },
};
