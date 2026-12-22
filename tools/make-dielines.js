// Writes the empty print template of every container's box: node tools/make-dielines.js
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
global.window = global;
window.CL = {};
for (const f of ['js/data/containers.js', 'js/render/box.js']) (0, eval)(fs.readFileSync(path.join(root, f), 'utf8'));
CL.models = { getModel: (id) => CL.CONTAINERS.find((c) => c.id === id) };
const out = path.join(root, 'assets/boxes/templates');
for (const { id } of CL.CONTAINERS) {
  const L = CL.box.layout(id);
  fs.writeFileSync(path.join(out, id + '.svg'), CL.box.dieline(id));
  console.log(id, `box ${L.w} x ${L.w} x ${L.h} mm, flat ${L.W.toFixed(1)} x ${L.H.toFixed(1)} mm, front x ${L.front.x.toFixed(1)} y ${L.front.y.toFixed(1)}, lid x ${L.lid.x.toFixed(1)} y ${L.lid.y.toFixed(1)}`);
}
