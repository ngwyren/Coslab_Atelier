/* COSLAB — reads the 3D files off the page (see js/render/parsers.js). */
importScripts('light.js?v=1', 'parsers.js?v=2');

self.onmessage = async ({ data }) => {
  const { id, kind, url, meta } = data;
  let buf;
  try {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`);
    buf = await r.arrayBuffer();
  } catch (e) {
    self.postMessage({ id, error: String(e && e.message || e), fetch: true });
    return;
  }
  try {
    const result = self.CLParsers.read(kind, buf, meta);
    self.postMessage({ id, result }, self.CLParsers.buffers(result));
  } catch (e) {
    self.postMessage({ id, error: String(e && e.message || e) });
  }
};
