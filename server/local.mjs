/**
 * The site and its Archive server together on this computer, to work on the backend without Cloudflare:
 *
 *   node server/local.mjs          (Node 22 or later, nothing to install)
 *
 * Site: http://localhost:8000   Review page: http://localhost:8000/#/admin, key "local"
 * The Archive's worker answers under /api/archive, with a store in memory: stopping this forgets everything.
 */
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import archive from './community-worker/worker.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml',
  png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', mp4: 'video/mp4', woff2: 'font/woff2', webmanifest: 'application/manifest+json' };

/** The part of Cloudflare's KV the workers use. */
function memoryKV() {
  const kept = new Map(); // key -> { value: bytes, metadata, until }
  const find = (key) => {
    const it = kept.get(key);
    if (it && it.until < Date.now()) { kept.delete(key); return null; }
    return it || null;
  };
  const as = (it, type) => (!it ? null : type === 'arrayBuffer' ? it.value.buffer : type === 'json' ? JSON.parse(new TextDecoder().decode(it.value)) : new TextDecoder().decode(it.value));
  return {
    async get(key, type) { return as(find(key), type); },
    async getWithMetadata(key, type) { const it = find(key); return { value: as(it, type), metadata: it && it.metadata }; },
    async put(key, value, { metadata = null, expirationTtl = Infinity } = {}) {
      kept.set(key, { value: typeof value === 'string' ? new TextEncoder().encode(value) : new Uint8Array(value), metadata, until: Date.now() + expirationTtl * 1000 });
    },
    async delete(key) { kept.delete(key); },
    async list({ prefix = '' } = {}) { return { keys: [...kept.keys()].filter((k) => k.startsWith(prefix) && find(k)).map((name) => ({ name })), list_complete: true }; },
  };
}

/** Starts it; resolves { origin, close }. port 0: any free one. */
export async function start(port = 8000) {
  const env = { ARCHIVE: memoryKV(), ADMIN_KEY: 'local' };
  const server = http.createServer(async (req, res) => {
    const send = (status, body, headers) => { res.writeHead(status, { 'Cache-Control': 'no-store', ...headers }); res.end(body); };
    try {
      const url = new URL(req.url, env.ALLOWED_ORIGINS);
      if (url.pathname.startsWith('/api/archive/')) {
        const chunks = [];
        for await (const c of req) chunks.push(c);
        const answer = await archive.fetch(new Request(new URL(url.pathname.slice('/api/archive'.length) + url.search, env.ALLOWED_ORIGINS),
          { method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined }), env);
        send(answer.status, Buffer.from(await answer.arrayBuffer()), Object.fromEntries(answer.headers));
        return;
      }
      const file = path.join(ROOT, decodeURIComponent(url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname));
      if (!file.startsWith(ROOT + path.sep)) { send(404, 'not found'); return; }
      let body = await readFile(file);
      if (url.pathname === '/js/core/config.js') body = String(body).replace("archiveApi: ''", "archiveApi: '/api/archive'");
      send(200, body, { 'Content-Type': TYPES[path.extname(file).slice(1)] || 'application/octet-stream' });
    } catch (e) {
      if (e.code !== 'ENOENT' && e.code !== 'EISDIR') console.error(e);
      send(e.code === 'ENOENT' || e.code === 'EISDIR' ? 404 : 500, 'not here');
    }
  });
  await new Promise((done, failed) => { server.once('error', failed); server.listen(port, '127.0.0.1', done); });
  env.ALLOWED_ORIGINS = `http://localhost:${server.address().port}`;
  return { origin: env.ALLOWED_ORIGINS, close: () => new Promise((done) => { server.close(done); server.closeAllConnections(); }) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  start(Number(process.env.PORT) || 8000).then(({ origin }) => console.log(`${origin}   (review: ${origin}/#/admin, key "local")`), (e) => { console.error(e.message); process.exit(1); });
}
