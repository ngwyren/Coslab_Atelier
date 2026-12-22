/* ==========================================================
   COSLAB - paper boxes: size per container, print template (dieline) and the 3D box beside a tube.
   A box's artwork is one flat picture (SVG, or PNG at 300 dpi and up) laid out as dieline() draws it.
   How to add one: docs/packaging.md. All lengths in mm.
   ========================================================== */
(function (CL) {
  const BOARD = 0.4, SIDE = 2.2, TOP = 2.2; // carton thickness; play round the tube and above it: 3 mm bigger outside
  const BLEED = 3, SAFE = 2, GLUE = 9, TUCK = 12;
  const GAP = 7, TURN = 0, BACK = 5; // beside the tube: air between them, turned (radians), a little behind

  /** The box for a container: outside width (= depth) and height, and where each panel is on the flat. */
  function layout(modelId) {
    const m = CL.models.getModel(modelId);
    const w = +(m.w + SIDE + 2 * BOARD).toFixed(1), h = +(m.h + TOP + 2 * BOARD).toFixed(1);
    const x = BLEED + GLUE, y = BLEED + TUCK + w;
    const at = (i) => ({ x: x + i * w, y, w, h });
    return {
      model: m, w, h,
      W: x + 4 * w + BLEED, H: h + 2 * (BLEED + TUCK + w),
      front: at(0), right: at(1), back: at(2), left: at(3),
      lid: { x: x + 2 * w, y: y - w, w, h: w }, base: { x: x + 2 * w, y: y + h, w, h: w },
    };
  }

  /** The empty print template: cut lines solid, creases dashed, safe zone dotted. */
  function dieline(modelId) {
    const L = layout(modelId), { w, h } = L, x = L.front.x, y = L.front.y, b = L.back.x, e = x + 4 * w, f = +(w * 0.7).toFixed(2), n = (v) => +v.toFixed(2);
    // round the outside: glue flap, then the top edge left to right, down, and the bottom edge back
    const flap = (x0, s) => `H${n(x0)} l1.5 ${n(-s * f)} H${n(x0 + w - 1.5)} l1.5 ${n(s * f)}`;
    const cut = `M${n(x)} ${n(y)} ${flap(x + w, 1)} V${n(y - w)} q0 ${-TUCK} 3 ${-TUCK} H${n(b + w - 3)} q3 0 3 ${TUCK} V${n(y)} ${flap(x + 3 * w, 1)} V${n(y + h)}`
      + ` l-1.5 ${f} H${n(x + 3 * w + 1.5)} l-1.5 ${-f} V${n(y + h + w)} q0 ${TUCK} -3 ${TUCK} H${n(b + 3)} q-3 0 -3 ${-TUCK} V${n(y + h)}`
      + ` l-1.5 ${f} H${n(x + w + 1.5)} l-1.5 ${-f} H${n(x)} l${-GLUE} -3 V${n(y + 3)} Z`;
    const line = (x1, y1, x2, y2) => `M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}`;
    const folds = [0, 1, 2, 3].map((i) => line(x + i * w, y, x + i * w, y + h)).join('') + line(x + w, y, e, y) + line(x + w, y + h, e, y + h)
      + line(b, y - w, b + w, y - w) + line(b, y + h + w, b + w, y + h + w);
    const panels = ['front', 'right', 'back', 'left', 'lid', 'base'];
    const safe = panels.map((k) => `<rect x="${n(L[k].x + SAFE)}" y="${n(L[k].y + SAFE)}" width="${n(L[k].w - 2 * SAFE)}" height="${n(L[k].h - 2 * SAFE)}"/>`).join('');
    const names = panels.map((k) => `<text x="${n(L[k].x + w / 2)}" y="${n(L[k].y + L[k].h / 2)}">${k.toUpperCase()}</text>`).join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(L.W)}mm" height="${n(L.H)}mm" viewBox="0 0 ${n(L.W)} ${n(L.H)}">
<title>${L.model.name} box, outside ${w} x ${w} x ${h} mm, bleed ${BLEED} mm</title>
<g id="artwork"></g>
<g id="dieline" fill="none" stroke-width="0.25">
<path id="cut" stroke="#e4002b" d="${cut}"/>
<path id="crease" stroke="#0085ca" stroke-dasharray="2 1" d="${folds}"/>
<g id="safe" stroke="#00843d" stroke-dasharray="0.5 0.8">${safe}</g>
<g id="names" fill="#8a8a8a" stroke="none" font-family="sans-serif" font-size="3" text-anchor="middle">${names}</g>
</g>
</svg>
`;
  }

  /** The printed faces of a box as one canvas: the four sides in a row, the lid above the back. */
  async function artCanvas(box, L) {
    const res = await fetch(box.art);
    if (!res.ok) throw new Error('box artwork: ' + box.art + ' ' + res.status);
    let blob = await res.blob();
    if (/svg/.test(blob.type) && (box.fonts || []).length) {
      // a picture cannot reach the page's web fonts: they go into the SVG itself
      const css = await CL.exporter.fontCSS({ layers: box.fonts.map(([font, weight, content]) => ({ type: 'text', visible: true, text: { font, weight, content } })) });
      blob = new Blob([(await blob.text()).replace(/<svg[^>]*>/, (tag) => `${tag}<style>${css}</style>`)], { type: 'image/svg+xml' });
    }
    const url = URL.createObjectURL(blob);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const c = document.createElement('canvas'), g = c.getContext('2d');
      c.width = c.height = 2048; // the path tracer's map size: the faces fill all of it
      const kx = c.width / (4 * L.w), ky = c.height / (L.h + L.w);
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, -L.front.x * kx, -L.lid.y * ky, L.W * kx, L.H * ky);
      return c;
    } finally { URL.revokeObjectURL(url); }
  }

  /** The box as a mesh standing on the floor, in mm: { mesh, texture }. T is the caller's three.js. */
  async function mesh(T, box, modelId) {
    const L = layout(modelId), canvas = await artCanvas(box, L);
    const g = new T.BoxGeometry(L.w, L.h, L.w).translate(0, L.h / 2, 0), uv = g.attributes.uv;
    const total = L.h + L.w, px = 0.5 / canvas.width;
    // faces in three.js's order, four corners each; the lid hinges on the back, so it lies turned round on the flat
    const col = { 0: 1, 1: 3, 4: 0, 5: 2 };
    for (let i = 0; i < uv.count; i++) {
      const face = i >> 2, u = CL.clamp(uv.getX(i), px * 4, 1 - px * 4), v = CL.clamp(uv.getY(i), px, 1 - px);
      if (col[face] !== undefined) uv.setXY(i, (col[face] + u) / 4, (v * L.h) / total);
      else uv.setXY(i, (2 + (1 - u)) / 4, (L.h + (1 - v) * L.w) / total);
    }
    const texture = new T.CanvasTexture(canvas);
    texture.colorSpace = T.SRGBColorSpace;
    // uncoated-feeling carton with a soft matt varnish
    return { mesh: new T.Mesh(g, new T.MeshPhysicalMaterial({ map: texture, roughness: 0.7 })), texture };
  }

  /** Stands tube and box side by side, the pair centred in the frame (`alone`: the box in the middle).
   *  `facing`: the camera's angle. */
  function place(tube, boxMesh, modelId, facing, alone) {
    const L = layout(modelId), k = tube.scale.x, turn = TURN - facing;
    const seen = L.w * (Math.abs(Math.cos(turn)) + Math.abs(Math.sin(turn))), all = L.model.w + GAP + seen;
    const put = (o, side, back) => o.position.set((side * Math.cos(facing) - back * Math.sin(facing)) * k, 0, (-side * Math.sin(facing) - back * Math.cos(facing)) * k);
    if (!alone) {
      put(tube, (L.model.w - all) / 2, 0);
      put(boxMesh, (all - seen) / 2, BACK);
    }
    boxMesh.scale.setScalar(k);
    boxMesh.rotation.y = TURN;
  }

  CL.box = { layout, dieline, mesh, place };
})(window.CL);
