/* ==========================================================
   CL.safeDesign(d) — a design made safe to draw
   ==========================================================
   A design is drawn by writing SVG markup as text (js/render/lipstick-svg.js), so a value that
   reaches that markup unchecked could end an attribute and add its own (a script). Designs come
   from places this page does not control: this browser's storage, and other people's designs
   from the community Archive. Every one is passed through here before it is drawn or edited.

   What it does, in place, and returns the design (null when it is not a design at all):
     - free text is kept only where it is shown as text: a text layer's content and a name
     - a logo's picture must be a base64 data URL of an image, or the layer is dropped
     - every other string may hold only the letters codes, colours, fonts and ids use
     - numbers that are not finite are removed (the drawing then falls back to its defaults)
     - the shape is put right: parts.cap / parts.base exist, layers is a list of known kinds,
       each layer has a plain id and sits on the cap or the base
     - a box made in the Studio keeps its colours, lettering and pictures in the form box.js draws; the
       drawing of an Archive box (art.print, SVG) is kept as text: box.js writes it anew, shape by shape
   ========================================================== */
(function (CL) {
  'use strict';

  const FREE_TEXT = new Set(['content', 'name']);              // shown with textContent only
  const PICTURES = new Set(['src', 'orig']);                    // logo pictures
  const PICTURE = /^data:image\/[a-z0-9.+-]{2,20}(;[a-z0-9=.-]{1,40})*;base64,[A-Za-z0-9+/]+={0,2}$/i;
  const PLAIN = /^[\w#%.,:() +\/-]{0,80}$/;                     // codes, colours, fonts, ids, enums
  const ID = /^[\w-]{1,48}$/;
  const KINDS = new Set(['text', 'image', 'shape']);
  const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
  const MAX_DEPTH = 8, MAX_LAYERS = 60;

  /** Clean one value tree in place; false when the value itself must go. */
  function clean(v, key, depth) {
    if (v === null || typeof v === 'boolean') return true;
    if (typeof v === 'number') return Number.isFinite(v);
    if (typeof v === 'string') {
      if (FREE_TEXT.has(key)) return v.length <= 2000;
      if (PICTURES.has(key)) return PICTURE.test(v);
      if (key === 'print') return v.length <= 20000 && !v.includes('<!');
      return PLAIN.test(v);
    }
    if (typeof v !== 'object' || depth > MAX_DEPTH) return false;
    if (Array.isArray(v)) {
      for (let i = v.length - 1; i >= 0; i--) if (!clean(v[i], key, depth + 1)) v.splice(i, 1);
      return true;
    }
    Object.keys(v).forEach((k) => {
      if (BAD_KEYS.has(k) || !clean(v[k], k, depth + 1)) delete v[k];
    });
    return true;
  }

  const HEX = /^#[0-9a-f]{3,8}$/i;
  const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
  const plainPart = () => ({ fill: { type: 'solid', color: '#fbfaf7' }, finish: 'gloss', surface: 'clear-gradient' });

  /** design.box (js/render/box.js): null when it is not one. Its strings went through clean() already. */
  function safeBox(b) {
    if (!isObj(b) || !HEX.test(b.color || '')) return null;
    if (!isObj(b.lid) || !HEX.test(b.lid.color || '')) b.lid = { color: b.color, pantone: b.pantone };
    if (!isObj(b.text)) b.text = { content: '' };
    if (!HEX.test(b.text.color || '')) b.text.color = '#111111';
    if (typeof b.text.content !== 'string') b.text.content = '';
    if (!isObj(b.note)) b.note = { content: '' };
    if (b.note.content === 'Lip tint' && !b.note.own) b.note.content = ''; // boxes used to start with these words on the back
    if (!isObj(b.logo)) b.logo = null;
    const stops = isObj(b.fade) && Array.isArray(b.fade.stops) ? b.fade.stops.filter((s) => isObj(s) && HEX.test(s.c || '') && Number.isFinite(s.o)).slice(0, 8) : [];
    if (isObj(b.fade)) b.fade = stops.length > 1 ? { on: !!b.fade.on, stops } : { on: false };
    else delete b.fade;
    if (!isObj(b.art) || (typeof b.art.src !== 'string' && typeof b.art.print !== 'string')) b.art = null;
    else if (b.art.print && !Array.isArray(b.art.colors)) b.art.colors = [];
    return b;
  }

  CL.safeDesign = function safeDesign(d) {
    if (!isObj(d)) return null;
    // a logo whose picture is not a clean data URL is dropped whole (before the general pass
    // removes just its src and leaves an empty picture behind)
    if (Array.isArray(d.layers)) {
      d.layers = d.layers.filter((l) => isObj(l) && KINDS.has(l.type)
        && (l.type !== 'image' || (isObj(l.image) && typeof l.image.src === 'string' && PICTURE.test(l.image.src))))
        .slice(0, MAX_LAYERS);
    } else d.layers = [];
    clean(d, '', 0);

    if (!isObj(d.parts)) d.parts = {};
    ['cap', 'base'].forEach((p) => {
      const part = d.parts[p];
      if (!isObj(part)) { d.parts[p] = plainPart(); return; }
      const f = part.fill;
      const fillOk = isObj(f) && (f.type === 'linear'
        ? Array.isArray(f.stops) && f.stops.length >= 2 && f.stops.every((s) => isObj(s) && typeof s.c === 'string' && HEX.test(s.c))
        : typeof f.color === 'string' && HEX.test(f.color));
      if (!fillOk) part.fill = plainPart().fill;
    });
    if (typeof d.model !== 'string' || !ID.test(d.model)) d.model = 'cl-sc01';

    if ('box' in d && !safeBox(d.box)) delete d.box;

    d.layers.forEach((l) => {
      if (typeof l.id !== 'string' || !ID.test(l.id)) l.id = CL.uid('ly');
      if (l.part !== 'cap' && l.part !== 'base') l.part = 'base';
      if (l.type === 'text' && !isObj(l.text)) l.text = { content: '' };
      if (l.type === 'shape' && !isObj(l.shape)) l.shape = { type: 'rect' };
      if (typeof l.opacity === 'number') l.opacity = Math.min(1, Math.max(0, l.opacity));
    });
    return d;
  };
})(window.CL);
