/* ==========================================================
   COSLAB Studio — sizes and places of text and logos inside the print area
   CL.studio.fit: plain geometry on one layer of a design whose container is `model`.
   Nothing here draws or touches the page; the Studio (js/pages/editor.js) calls it.
   - maxFit(model, lyr)            largest size that still fits: font size, or a logo's scale
   - applyLevel(model, lyr, level) Small / Medium / Large ('s' | 'm' | 'l'), then keepInside
   - xRange / yRange(model, lyr)   centre limits that keep the whole layer in the print area
   - keepInside(model, lyr)        pulls the whole layer back inside
   - applySpot / spotOf(model, lyr) the Top / Middle / Bottom places
   - refit(from, to, lyr, filled)  the layer on another container: same size level and place, never cut
   ========================================================== */
(function (CL) {
  CL.studio = CL.studio || {};

  const LEVELS = { s: 0.45, m: 0.7, l: 1 };
  const measureCtx = document.createElement('canvas').getContext('2d');
  const safeOf = (model, lyr) => CL.models.layout(model)[lyr.part].safe;

  const isVertical = (lyr) => Math.abs(Math.sin(((lyr.rotation || 0) * Math.PI) / 180)) > 0.7;

  /** Size of a text block at font size 1 (letter spacing excluded). */
  function textUnit(tx) {
    const lines = String(tx.content || '').split('\n');
    // measured as the drawing fits it (lipstick-svg.js lineSpans: the same faces, and a line that
    // swings past its letters, a script tail, needs twice that swing, being centred); measured
    // otherwise, Large was a size the drawing then shrank, and a nudge from it cut the tail
    const spans = CL.render.lineSpans(tx);
    measureCtx.font = CL.render.fontOf(tx, 100);
    return {
      w: Math.max(0.3, ...spans.map((s) => s.span)),
      // the letters' own height (the drawing centres on it): some faces reach past 1.05 em
      h: (() => {
        const a = measureCtx.measureText(lines[0] || 'x'), z = measureCtx.measureText(lines[lines.length - 1] || 'x');
        const ink = (a.actualBoundingBoxAscent + z.actualBoundingBoxDescent) / 100;
        return Math.max(Number.isFinite(ink) ? ink : 0, 1.05) + (lines.length - 1) * (tx.lineHeight || 1.2);
      })(),
      gaps: Math.max(0, ...lines.map((l) => l.length - 1)),
    };
  }

  /** Largest size that still fits the print area: font size for text, scale factor for a logo. */
  function maxFit(model, lyr) {
    const safe = safeOf(model, lyr);
    const [along, across] = isVertical(lyr) ? [safe.h, safe.w] : [safe.w, safe.h];
    if (lyr.type === 'text') {
      const u = textUnit(lyr.text);
      // the room the drawing gives a line (lipstick-svg.js textLayout): the safe zone's chord along
      // the line, less 1, so Large is the very size it draws
      const rad = ((lyr.rotation || 0) * Math.PI) / 180, cos = Math.abs(Math.cos(rad)), sin = Math.abs(Math.sin(rad));
      const chord = Math.min(cos > 0.001 ? safe.w / cos : Infinity, sin > 0.001 ? safe.h / sin : Infinity);
      const room = Math.max(24, Math.min(along, chord) - 1);
      return Math.max(8, Math.min((room - u.gaps * (lyr.text.spacing || 0)) / u.w, across / u.h));
    }
    const box = lyr[lyr.type];
    return Math.min(along / box.w, across / box.h);
  }

  // An image's own height/width, kept on the layer: recomputing it from rounded sizes on every
  // resize let the logo drift out of shape. Older designs take it once from their current size.
  const imgRatio = (img) => img.ratio || (img.ratio = (img.h || 1) / (img.w || 1));

  function applyLevel(model, lyr, level) {
    lyr.fit = level;
    delete lyr.free; // a size level fits the safe zone again
    const k = maxFit(model, lyr) * LEVELS[level];
    if (lyr.type === 'text') {
      lyr.text.size = Math.max(8, Math.floor(k));
    } else {
      const box = lyr[lyr.type];
      const ratio = lyr.type === 'image' ? imgRatio(box) : 0;
      box.w = Math.max(4, Math.round(box.w * k));
      box.h = ratio ? box.w * ratio : Math.max(1, Math.round(box.h * k));
    }
    keepInside(model, lyr);
  }

  /** The layer's width and height on the tube, in the part's SVG units (unrotated). */
  function layerSize(lyr) {
    if (lyr.type === 'text') {
      const u = textUnit(lyr.text);
      return { w: u.w * lyr.text.size + u.gaps * (lyr.text.spacing || 0), h: u.h * lyr.text.size };
    }
    return lyr[lyr.type];
  }

  /** Half of the layer's height (or width) on the tube, as a share of the part's height (width). */
  function half(model, lyr, across) {
    const rect = CL.models.layout(model)[lyr.part];
    const { w, h } = layerSize(lyr);
    const tall = isVertical(lyr) ? w : h, wide = isVertical(lyr) ? h : w;
    return across ? wide / 2 / rect.w : tall / 2 / rect.h;
  }

  /** A corner ('nw' …) or an edge ('n' …) of the frame round something turned by `turn`, pulled to scale it about its middle:
   *  its cursor, and how far from the middle a pointer dx, dy from there has it. */
  const SIDES = { e: 0, se: 45, s: 90, sw: 135, w: 180, nw: 225, n: 270, ne: 315 }, PULLS = ['ew', 'nwse', 'ns', 'nesw'];
  function pull(side, turn = 0) {
    const a = SIDES[side] + turn, r = (a * Math.PI) / 180;
    return {
      cursor: `${PULLS[((Math.round(a / 45) % 4) + 4) % 4]}-resize`,
      reach: (dx, dy) => (side.length === 2 ? Math.hypot(dx, dy) : Math.max(0, dx * Math.cos(r) + dy * Math.sin(r))),
    };
  }

  /* The same corners turn it: pulled round its middle instead of out or in, or from just outside them. */
  /** Whether a drag that has gone dx, dy so far, from a corner x, y from the middle, goes round it. */
  const turns = (x, y, dx, dy) => Math.abs(x * dy - y * dx) > 1.5 * Math.abs(x * dx + y * dy);
  /** A corner pressed at x, y: what of the way since then counts, for each later place { dx, dy }. Nothing before `still` px (null),
   *  and that is made up for on the next ones: it never jumps, and is under the pointer again. */
  const pulled = (x, y, still) => {
    let open = false;
    return (e) => {
      const dx = e.clientX - x, dy = e.clientY - y, far = Math.hypot(dx, dy);
      open = open || far >= still;
      if (!open) return null;
      const k = 1 - (still * CL.clamp(1 - (far - still) / (3 * still), 0, 1)) / Math.max(far, still);
      return { dx, dy, x: x + dx * k, y: y + dy * k };
    };
  };
  /** Which way a pointer dx, dy from the middle is (degrees). */
  const way = (dx, dy) => (Math.atan2(dy, dx) * 180) / Math.PI;
  const short = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
  /** The angle something at `was` has once the pointer went from one way to another: whole degrees, drawn in by every 45 (`near`: from how far). */
  const turned = (was, from, to, near) => { const d = short(was + to - from), at = Math.round(d / 45) * 45; return short(Math.round(Math.abs(d - at) < near ? at : d)); };
  const mouse = matchMedia('(any-hover: hover)');
  /** The cursor for that: an arrow bent round the corner. */
  function spin(side, turn = 0) {
    if (!mouse.matches) return 'grab'; // a phone shows no pointer, and stood still while it drew four of them
    const d = 'M6 7c6.1 0 11 4.9 11 11M9 4 6 7l3 3M14 15l3 3 3-3', line = (ink, w) => `<path d="${d}" stroke="${ink}" stroke-width="${w}"/>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" fill="none" stroke-linecap="round" stroke-linejoin="round"><g transform="rotate(${Math.round(SIDES[side] + turn - 315)} 12 12)">${line('#fff', 4.6)}${line('#111', 1.8)}</g></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 12 12, grab`;
  }

  /** The layer whose lettering or picture is at this place of the lipstick, seen from the front (mm: from its middle, from its foot). */
  function under(design, { x, y }) {
    const L = CL.models.layout(design.model), px = L.scene.cx + x * L.scale, py = L.scene.ground - y * L.scale, NEAR = 9; // a finger's leeway
    return [...design.layers].reverse().find((lyr) => {
      if (lyr.visible === false || !L[lyr.part]) return false;
      const r = L[lyr.part], { w, h } = layerSize(lyr), a = (-(lyr.rotation || 0) * Math.PI) / 180;
      const dx = px - r.x - (lyr.x ?? 0.5) * r.w, dy = py - r.y - (lyr.y ?? 0.5) * r.h;
      return Math.abs(dx * Math.cos(a) - dy * Math.sin(a)) <= w / 2 + NEAR && Math.abs(dx * Math.sin(a) + dy * Math.cos(a)) <= h / 2 + NEAR;
    }) || null;
  }

  // Centre limits that keep the whole layer inside the print area, not only its centre
  function yRange(model, lyr) {
    const safe = safeOf(model, lyr), h = half(model, lyr, false);
    const top = safe.minY + h, bottom = safe.maxY - h;
    return top > bottom ? [0.5, 0.5] : [top, bottom];
  }

  function xRange(model, lyr) {
    const safe = safeOf(model, lyr), w = half(model, lyr, true);
    const left = safe.minX + w, right = safe.maxX - w;
    return left > right ? [0.5, 0.5] : [left, right];
  }

  function keepInside(model, lyr) {
    lyr.x = CL.clamp(lyr.x ?? 0.5, ...xRange(model, lyr));
    lyr.y = CL.clamp(lyr.y ?? 0.5, ...yRange(model, lyr));
  }

  function applySpot(model, lyr, spot) {
    const [top, bottom] = yRange(model, lyr);
    lyr.x = 0.5;
    lyr.y = spot === 'top' ? top : spot === 'bottom' ? bottom : 0.5;
  }

  function spotOf(model, lyr) {
    const [top, bottom] = yRange(model, lyr);
    if (Math.abs((lyr.x ?? 0.5) - 0.5) > 0.01) return null;
    const near = (v) => Math.abs((lyr.y ?? 0.5) - v) < 0.012;
    return near(0.5) ? 'mid' : near(top) ? 'top' : near(bottom) ? 'bottom' : null;
  }

  /** How wide the lip colour stands in a clear body (its cavity, seen from the front). */
  const colourWidth = (model) => { const L = CL.models.layout(model); return 2 * L.scale * Math.max(...L.model.cavity.map((p) => p[1])); };

  /** The layer goes from the container `from` to `to`: Small / Medium / Large and Top / Middle / Bottom stay
   *  what they are there. A size set otherwise is kept, or becomes the largest that fits if it would be cut;
   *  one that ran past the print area by hand (free) does so as far as before.
   *  `filled`: a clear body with lip colour in it. Lettering that stood on that colour still does: it is
   *  slimmer than the print area, and pale letters beside it are lost on the clear wall. */
  function refit(from, to, lyr, filled) {
    const spot = lyr.free ? null : spotOf(from, lyr);
    const wide = () => { const s = layerSize(lyr); return isVertical(lyr) ? s.h : s.w; };
    const onColour = filled && lyr.part === 'base' && wide() <= colourWidth(from);
    if (lyr.fit && !lyr.free) applyLevel(to, lyr, lyr.fit);
    else {
      const room = (model) => maxFit(model, lyr) / (lyr.type === 'text' ? lyr.text.size || 13 : 1);
      const was = room(from), now = room(to), past = !!lyr.free && was < 0.999, k = past ? now / was : Math.min(1, now);
      if (Number.isFinite(k) && k > 0 && Math.abs(k - 1) > 0.001) {
        if (lyr.type === 'text') lyr.text.size = Math.max(7, CL.round(lyr.text.size * k, 1));
        else { const box = lyr[lyr.type]; box.w = CL.round(box.w * k, 2); box.h = CL.round(box.h * k, 2); }
      }
      if (!past) keepInside(to, lyr);
    }
    const k = onColour ? (colourWidth(to) * 0.82) / wide() : 1;
    if (k < 1) {
      delete lyr.fit;
      if (lyr.type === 'text') lyr.text.size = Math.max(7, Math.floor(lyr.text.size * k * 10) / 10);
      else { const box = lyr[lyr.type]; box.w = CL.round(box.w * k, 2); box.h = CL.round(box.h * k, 2); }
    }
    if (spot) applySpot(to, lyr, spot);
    return lyr;
  }

  CL.studio.fit = { isVertical, maxFit, imgRatio, applyLevel, half, xRange, yRange, keepInside, applySpot, spotOf, under, pull, pulled, turns, way, turned, spin, refit };
})(window.CL);
