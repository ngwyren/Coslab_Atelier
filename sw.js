/* ==========================================================
   COSLAB — service worker: keeps the site's files on the visitor's device
   ==========================================================
   GitHub Pages lets a browser keep any file for 10 minutes only, so each later visit asked again for
   every script, style and picture. Here:
     - the page itself (index.html) always comes from the network first, so a new version shows at
       once; the kept copy is used only offline
     - a file whose address carries ?v=N never changes (a new version gets a new N, see
       docs/architecture.md): kept and served from the device
     - other files of the site (pictures, 3D models) are served from the device and refreshed
       in the background for next time
     - Google's font files never change: kept; its font stylesheets are refreshed in the background
     - videos are left to the browser (it asks for them in ranges, which a kept copy cannot answer),
       and so is everything else (the Cloudflare workers)
   Raise VERSION to throw every kept file away (for example after renaming many files).
   ========================================================== */
const VERSION = 'coslab-v2'; // v2: threw away the R11/R12 models kept on devices
const KEEP = 400; // files kept at most, besides the core (below); the oldest go first

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

/** The site's own scripts and styles (?v=N): never trimmed. Kept first on a first visit, they were the first to go once the
 *  Archive's pictures filled the cache, and every later visit fetched them all again. An older version goes in keep(). */
const core = (req) => { const u = new URL(req.url); return u.origin === self.location.origin && u.searchParams.has('v') && /\.(js|css)$/.test(u.pathname); };

async function trim(cache) {
  const keys = (await cache.keys()).filter((req) => !core(req));
  for (let i = 0; i < keys.length - KEEP; i++) await cache.delete(keys[i]);
}

/** Keep a good answer (not an error, not part of a file) for next time. */
async function keep(req, res) {
  if (!res || !(res.ok || res.type === 'opaque') || res.status === 206) return;
  const cache = await caches.open(VERSION), url = new URL(req.url);
  // an older version of the same file goes: nothing asks for it any more, and it took the place of one that is
  if (url.origin === self.location.origin && url.searchParams.has('v')) await cache.delete(req, { ignoreSearch: true });
  await cache.put(req, res);
  trim(cache);
}

/** The network, asked once more after a moment: one lost answer on a busy first visit left a picture blank. */
const net = (req) => fetch(req.clone()).catch(() => new Promise((r) => setTimeout(r, 400)).then(() => fetch(req)));

/** The kept copy, if this request can read it: a stylesheet kept from a <link> is sealed (opaque) and fails a fetch() of the
 *  same address (exporter.js fetchCSS: the 3D view had its lettering in a stand-in font). */
async function kept(req) {
  const hit = await caches.match(req);
  return hit && hit.type === 'opaque' && req.mode === 'cors' ? undefined : hit;
}

async function fromDevice(req, event) {
  const hit = await kept(req);
  if (hit) return hit;
  const res = await net(req);
  event.waitUntil(keep(req, res.clone()));
  return res;
}

async function refreshed(req, event) {
  const hit = await kept(req);
  const fresh = (hit ? fetch(req) : net(req)).then((res) => { event.waitUntil(keep(req, res.clone())); return res; });
  if (hit) { event.waitUntil(fresh.catch(() => {})); return hit; }
  return fresh;
}

async function networkFirst(req, event) {
  try {
    // ask the server every time (not the browser's 10-minute copy): a new version shows on the first reload
    // (by its address: a page request itself cannot be given options)
    const res = await fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' });
    event.waitUntil(keep(req, res.clone()));
    return res;
  } catch (err) {
    const hit = await caches.match(req, { ignoreSearch: true });
    if (hit) return hit;
    throw err;
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const url = new URL(req.url);
  if (/\.(mp4|webm|mov)$/i.test(url.pathname)) return;

  if (url.origin === self.location.origin) {
    if (!url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;
    if (req.mode === 'navigate') { event.respondWith(networkFirst(req, event)); return; }
    if (url.searchParams.has('v')) { event.respondWith(fromDevice(req, event)); return; }
    event.respondWith(refreshed(req, event));
    return;
  }
  if (url.hostname === 'fonts.gstatic.com') { event.respondWith(fromDevice(req, event)); return; }
  if (url.hostname === 'fonts.googleapis.com') { event.respondWith(refreshed(req, event)); return; }
});
