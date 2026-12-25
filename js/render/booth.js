/* ==========================================================
   COSLAB — product shots by the 3D view's own renderer (preview3d.js): how the product stands in the frame, and the
   pictures themselves. Serves the page (hq-render.js) and the worker that takes the photos of step 01 off it
   (photo-worker.js), so nothing here may need the page.
   ========================================================== */
(function (CL) {
  /** The product angle (radians) a printed design is shot from: the print just right of the middle, like the archive pictures. */
  const PRINT_YAW = -0.28, PRINT_PLAY = 0.04;

  /** Aim a camera for the product shot and return the angle (radians) the product is seen from.
   *  The viewing angle comes from the live view (opts.camera); the distance is set so the container
   *  fills about two thirds of the frame height (opts.fill), with air around it, centred.
   *  Plain numbers, so it serves either copy of three.js: the traced render and the quick picture
   *  each bring a camera of their own and frame the product alike. */
  function aimShot(camera, design, opts, W, H) {
    const TUBE_H = CL.Preview3D.internals.TUBE_H, ty = TUBE_H * 0.5;
    let x = Math.sin(-0.28) * Math.cos(0.09), y = Math.sin(0.09), z = Math.cos(-0.28) * Math.cos(0.09);
    if (opts.camera) {
      const p = opts.camera.position, far = Math.sqrt(p.x * p.x + (p.y - ty) * (p.y - ty) + p.z * p.z);
      // keep the eye close to level, like a product photo
      x = p.x; y = CL.clamp(p.y - ty, -0.05 * far, 0.25 * far); z = p.z;
      const len = Math.sqrt(x * x + y * y + z * z) || 1;
      x /= len; y /= len; z /= len;
    }
    // The live view turns by itself, so the moment of the click could show the print from the
    // side or the back: a design with print is always shot with the printed face to the camera.
    const front = opts.yaw != null; // opts.yaw: this angle and no other (rad, 0 = the front)
    if (front || (design.layers || []).some((l) => l.visible !== false)) {
      const yaw = front ? opts.yaw : CL.clamp(Math.atan2(x, z), PRINT_YAW - PRINT_PLAY, PRINT_YAW + PRINT_PLAY), flat = Math.hypot(x, z);
      x = Math.sin(yaw) * flat;
      z = Math.cos(yaw) * flat;
    }
    const fill = opts.fill || 0.66, tan = Math.tan((camera.fov * Math.PI) / 360);
    const D = (TUBE_H / fill) / (2 * tan);
    // lift: raise the subject by this share of the frame height (room for an overlay at the bottom)
    const aim = ty - (opts.lift || 0) * (TUBE_H / fill);
    // The camera stays level (a shifted lens, as in product photography): it stands a little
    // above the middle of the tube yet looks straight ahead, so the sides of the container stay
    // upright and parallel instead of leaning in; the frame is slid down to keep it centred.
    camera.position.set(x * D, aim + y * D, z * D);
    camera.lookAt(0, aim + y * D, 0);
    camera.aspect = W / H;
    camera.setViewOffset(W, H, 0, Math.round(((H / 2) / tan) * (y / (Math.hypot(x, z) || 1))), W, H);
    camera.updateProjectionMatrix();
    return Math.atan2(x, z);
  }
  /** Where the camera of the quick picture stands (opts as renderQuick), for a view that is to show the product
   *  just as that picture does (the Studio's step 01, Preview3D.shotAt): { yaw, y: its height, far: how far it
   *  is from the product's axis }. It looks at the axis, level. */
  CL.shotPose = (design, opts) => {
    const at = {};
    const camera = { fov: CL.Preview3D.internals.FOV, position: { set(x, y, z) { Object.assign(at, { yaw: Math.atan2(x, z), y, far: Math.hypot(x, z) }); } }, lookAt() {}, setViewOffset() {}, updateProjectionMatrix() {} };
    aimShot(camera, design, opts, 1, 1);
    return at;
  };

  /** Points (from the top left) that show only the backdrop paper in any render: the two top
   *  corners and the middle of each side. */
  const paperPoints = (W, H) => [[2, 2], [W - 3, 2], [2, H >> 1], [W - 3, H >> 1]];
  /** A finished 2D picture that came out black where the light paper should be. */
  function blankCanvas(c, backdrop) {
    if (!(CL.color.luminance(backdrop) > 0.5)) return false;
    try {
      const g = c.getContext('2d');
      return paperPoints(c.width, c.height).some(([x, y]) => { const d = g.getImageData(x, y, 1, 1).data; return Math.max(d[0], d[1], d[2]) < 40; });
    } catch (e) { return false; }
  }

  /** The backdrop of a picture: a colour, or [the middle, the corners], light round the product like the wall of
   *  the Studio's 3D stage (.studio-wall). */
  function layPaper(ctx, backdrop, W, H) {
    if (Array.isArray(backdrop)) {
      ctx.fillStyle = ctx.createRadialGradient(W / 2, H * 0.4, 0, W / 2, H * 0.4, Math.hypot(W / 2, H * 0.6));
      backdrop.forEach((c, i) => ctx.fillStyle.addColorStop(i, c));
    } else ctx.fillStyle = backdrop;
    ctx.fillRect(0, 0, W, H);
  }

  /** No graphics card behind this WebGL: drawn by the processor (SwiftShader, llvmpipe, Basic Render). */
  function cardless(gl) {
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    return /swiftshader|llvmpipe|softpipe|software|basic render/i.test(info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '');
  }

  /** A camera for pictures of one size, in `host` (an element out of sight, W x H): { shoot(design, opts) → a 2D canvas,
   *  dispose() }. live: as the 3D view shows the product, its colours flat, and nothing on the floor; else lit like
   *  the studio render. weak: a device with little room (hq-render.js, weakDevice). patient: what the graphics card has to
   *  learn it learns behind the scenes (Preview3D.brew). shoot's opts as renderQuick (hq-render.js), with a backdrop. Throws where there is no WebGL. */
  function open(host, W, H, { live, weak, patient }) {
    let first = true;
    const view = new CL.Preview3D(host, { autoRotate: false, interactive: false, lit: !live, env: !patient });
    const dispose = () => { if (view.ok) { try { view.dispose(); } catch (e) { /* a view that never got a context has nothing to free */ } } };
    if (!view.ok) { dispose(); throw new Error('3D view unavailable'); }
    if (live) view._floor.visible = false;
    cancelAnimationFrame(view._raf); // each picture is drawn by hand below (it drew by itself until the first one)
    const r = view.renderer, gl = r.getContext();
    // drawn at twice the size where there is room, then scaled down: cleaner edges and print
    const twice = W * H * 4 <= (weak || cardless(gl) ? 4e6 : 9e6) && Math.max(W, H) * 2 <= gl.getParameter(gl.MAX_RENDERBUFFER_SIZE);

    async function shoot(design, opts = {}) {
      if (!(await view.setDesign(design))) throw new Error('3D view unavailable');
      if (opts.signal && opts.signal.aborted) throw new DOMException('cancelled', 'AbortError');
      cancelAnimationFrame(view._raf); // the one frame is drawn by hand below, so a hidden tab works too
      r.setPixelRatio(twice ? 2 : 1);
      r.setSize(W, H, false);
      aimShot(view.camera, design, opts, W, H);
      if (first) {
        const { makeEnv } = CL.Preview3D.internals, env = view.scene.environment;
        if (patient) await view.brew(() => makeEnv(r, !live).dispose());
        if (!live || patient) { // the studio room gives the product its shading
          view.scene.environment = makeEnv(r, !live);
          if (env) env.dispose();
        }
        // what the container is made of is learnt a kind at a time, the page given a turn between two (opts.rest
        // waits for more: a moment of rest). Together they held it for over half a second on a first visit.
        await view.learn(opts.rest || (() => new Promise((turn) => setTimeout(turn, 0))));
        if (opts.signal && opts.signal.aborted) throw new DOMException('cancelled', 'AbortError');
      }
      r.render(view.scene, view.camera);
      const out = document.createElement('canvas');
      out.width = W; out.height = H;
      const ctx = out.getContext('2d');
      layPaper(ctx, opts.backdrop, W, H);
      ctx.imageSmoothingQuality = 'high';
      const s = opts.size || 1;
      if (s < 0.999) {
        // a smaller container (opts.size): the shot, scaled about the spot where it stands on the floor
        const foot = view.camera.position.clone().set(0, 0, 0).project(view.camera);
        const fx = ((foot.x + 1) / 2) * W, fy = ((1 - foot.y) / 2) * H;
        ctx.drawImage(r.domElement, fx - fx * s, fy - fy * s, W * s, H * s);
      } else ctx.drawImage(r.domElement, 0, 0, W, H);
      if (gl.isContextLost()) throw new Error('WebGL context lost');
      // the paper is painted first, so black there means the 3D picture itself came out black
      if (first && blankCanvas(out, [].concat(opts.backdrop)[0])) throw new Error('the 3D picture came out black');
      first = false;
      if (opts.onProgress) opts.onProgress(1, 1, out);
      return out;
    }
    return { shoot, dispose };
  }

  CL.booth = { aimShot, layPaper, blankCanvas, paperPoints, PRINT_YAW, PRINT_PLAY, cardless, open };
})(window.CL);
