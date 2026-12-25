/* ==========================================================================
   CL.glassRim(host, opts) — a liquid-glass pane drawn on the GPU: the light moving round its rim,
   and, given a video behind it, that video bent through the glass as through a lens
   ==========================================================================
   A few pockets of light travel round the edge at their own speeds, with dim gaps between them; where one
   passes, the rim swells from a hairline into a soft tongue of light reaching a little way in. Drawn on the
   GPU into a canvas laid under the host's contents (.glass-rim, styled in the page's CSS).

   The host needs position: relative (any .btn has it) and a border-radius. Without WebGL the host gets
   .no-glass-rim and the CSS shows a still rim instead. The light runs only while the host is on screen and
   the tab is shown; with reduced motion it holds still (frames go on only to follow a backdrop video).

   opts.backdrop: a <video> filling its box with object-fit: cover that lies behind the host. Each frame the
   part of it under the host (and a margin round it) is copied small and drawn through the glass: clear in the
   middle, pulled in from beyond the edge near the rim the way a thick lens bends it, split a little into its
   colours there, softened and brightened. While that picture is drawn the host has .has-lens (the CSS then
   drops its own backdrop blur); until the video has a frame, the CSS glass shows instead.

   Returns { stop() }: stop() ends the frames and frees the GPU context.
   ========================================================================== */
(function () {
  'use strict';

  const VS = `#version 300 es
in vec2 aPos; void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

  const FS = `#version 300 es
precision highp float;
uniform vec2 uSize, uPx; uniform float uR, uT, uGain; uniform vec3 uTone;
// the backdrop: a copy of what lies behind the pane, uMargin px larger on every side, at uScale texels per px
uniform sampler2D uTex; uniform float uTexOn, uMargin, uScale; uniform vec2 uTexSize;
out vec4 o;
// how far outside the rounded pane a point is (inside, less than 0)
float rr(vec2 p, vec2 h, float r) {
  r = min(r, min(h.x, h.y)); vec2 q = abs(p) - (h - r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
// the way round the rim, 0 to 2π, in step with its length, so a long pane is lit evenly
float around(vec2 c, vec2 h, float r) {
  r = min(r, min(h.x, h.y));
  float sx = h.x - r, sy = h.y - r, arc = 1.5708 * r, quarter = sy + arc + sx, s;
  vec2 q = abs(c);
  if (q.x > sx && q.y > sy) s = sy + r * atan(q.y - sy, q.x - sx);
  else if (h.x - q.x < h.y - q.y) s = min(q.y, sy);
  else s = quarter - min(q.x, sx);
  s = c.x >= 0.0 ? (c.y >= 0.0 ? s : 4.0 * quarter - s) : (c.y >= 0.0 ? 2.0 * quarter - s : 2.0 * quarter + s);
  return 6.28319 * s / (4.0 * quarter);
}
float near(float a, float b) { return atan(sin(a - b), cos(a - b)); }
vec3 back(vec2 q) { // the backdrop at a point in the pane's px, softened by a small disc of samples
  vec3 s = vec3(0.0);
  for (int i = 0; i < 7; i++) {
    float a = float(i) * 2.39996, m = i == 0 ? 0.0 : sqrt(float(i) / 6.0) * 2.5;
    s += texture(uTex, ((q + uMargin) * uScale + vec2(cos(a), sin(a)) * m * uScale) / uTexSize).rgb;
  }
  return s / 7.0;
}
// the backdrop seen through the glass: towards the rim the lens pulls the picture in from beyond the edge, more
// the nearer the edge, and the colours part a little there
vec3 lens(vec2 p, vec2 c, vec2 h, float inset) {
  vec2 e = vec2(0.5, 0.0);
  vec2 n = normalize(vec2(rr(c + e.xy, h, uR) - rr(c - e.xy, h, uR), rr(c + e.yx, h, uR) - rr(c - e.yx, h, uR)) + 1e-5);
  float reach = min(h.y, 18.0), k = 1.0 - smoothstep(0.0, reach, inset);
  float bend = 12.0 * k * k;
  vec3 col = vec3(back(p + n * bend * 1.08).r, back(p + n * bend).g, back(p + n * bend * 0.92).b);
  float l = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(l), col, 1.3) * 1.08;                    // richer and brighter, as through glass
  col = col * 0.84;                                         // the veil over the film near the middle
  col = mix(col, vec3(1.0), 0.07 + 0.1 * (1.0 - p.y / uSize.y) + 0.1 * k); // a white film, more at the top and the rim
  return clamp(col, 0.0, 1.0);
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, uPx.y - gl_FragCoord.y) * (uSize / uPx), h = uSize * 0.5, c = p - h;
  float sd = rr(c, h, uR), inset = max(-sd, 0.0), inside = 1.0 - smoothstep(-0.75, 0.75, sd);
  if (inside < 0.001) { o = vec4(0.0); return; }
  vec4 base = uTexOn > 0.5 ? vec4(lens(p, c, h, inset), 1.0) : vec4(0.0);
  if (inset > 26.0) { o = base * inside; return; }
  float t = uT, a = around(c, h, uR);
  // three pockets of light, each wobbling a little as it goes
  float w = a + 0.32 * sin(2.0 * a - 0.41 * t + 0.7) + 0.2 * sin(3.0 * a + 0.63 * t + 2.1) + 0.12 * sin(5.0 * a - 0.9 * t + 4.3);
  float d1 = near(w, 0.44 * t) / 0.62, d2 = near(w, -0.29 * t + 2.4) / 0.85, d3 = near(w, 0.19 * t + 4.45) / 0.48;
  float beam = exp(-d1 * d1) + 0.74 * exp(-d2 * d2) + 0.56 * exp(-d3 * d3);
  float swell = smoothstep(0.16, 0.92, 0.5 + 0.23 * sin(3.0 * w - 0.78 * t + 0.5) + 0.18 * sin(5.0 * a + 1.12 * t + 1.9) + 0.09 * sin(8.0 * a - 1.48 * t + 3.4));
  float glint = pow(0.5 + 0.5 * sin(6.0 * w - 1.65 * t + 0.9), 2.6);
  float sg = mix(0.55, 1.15, swell), edge = exp(-(inset / sg) * (inset / sg));
  float iw = mix(1.0, 5.8, pow(swell, 1.25)), inner = exp(-inset / iw) * (1.0 - smoothstep(1.5, 24.0, inset));
  float ww = mix(2.4, 8.0, swell), wash = exp(-inset / ww) * (1.0 - smoothstep(3.0, 26.0, inset)) * mix(0.2, 1.1, swell);
  float b = clamp(beam * mix(0.35, 1.25, swell) * mix(0.85, 1.25, glint), 0.0, 1.8);
  float al = clamp(edge * (0.16 + 1.05 * b) + inner * 0.42 * b + wash * 0.16 * b, 0.0, 1.0) * uGain;
  float hot = smoothstep(0.55, 1.2, b * edge);
  vec3 rc = mix(uTone * 0.86, mix(uTone, vec3(1.0), 0.42), hot); // deeper in the tongues, brighter where it peaks
  o = (vec4(rc * al, al) + base * (1.0 - al)) * inside;
}`;

  CL.glassRim = function glassRim(host, { tone = [1, 1, 1], gain = 0.9, backdrop = null } = {}) {
    const canvas = document.createElement('canvas');
    canvas.className = 'glass-rim';
    canvas.setAttribute('aria-hidden', 'true');
    host.prepend(canvas);

    const fail = () => { host.classList.add('no-glass-rim'); canvas.remove(); return { stop() {} }; };
    const gl = canvas.getContext('webgl2', { premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!gl) return fail();

    const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
    const prog = gl.createProgram();
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
    gl.bindAttribLocation(prog, 0, 'aPos');
    gl.linkProgram(prog);
    // The graphics card makes the program in its own time, and the frames ask each time whether it is
    // done (KHR_parallel_shader_compile). Asked for at once, the answer held the whole page for
    // 0.1-0.3 s on a first visit, before anything of it showed. Meanwhile the CSS glass is on show.
    const par = gl.getExtension('KHR_parallel_shader_compile');
    const U = {};
    let made = false;
    const make = () => {
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return false;
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      ['uSize', 'uPx', 'uR', 'uT', 'uGain', 'uTone', 'uTex', 'uTexOn', 'uMargin', 'uScale', 'uTexSize']
        .forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });
      return (made = true);
    };
    if (!par && !make()) return fail();

    // The backdrop: the part of the video under the pane, copied into a small canvas each frame, then to the GPU
    const MARGIN = 16; // px round the pane: the rim pulls the picture in from this far beyond the edge
    const cap = backdrop ? document.createElement('canvas') : null;
    const capCtx = cap ? cap.getContext('2d', { alpha: false }) : null;
    const tex = cap ? gl.createTexture() : null;
    if (tex) {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }
    // counts the frames the film has shown (without requestVideoFrameCallback: every frame counts as new)
    let vframe = 0, lastKey = '';
    const rvfc = backdrop && backdrop.requestVideoFrameCallback;
    const onVideoFrame = () => { vframe++; if (!stopped) backdrop.requestVideoFrameCallback(onVideoFrame); };
    if (rvfc) backdrop.requestVideoFrameCallback(onVideoFrame);
    // copies the video under the pane; false while the video has no frame to give
    const grab = (w, h, scale) => {
      const v = backdrop;
      if (!capCtx || !v.isConnected || v.readyState < 2 || !v.videoWidth) return false;
      const vr = v.getBoundingClientRect(), hr = host.getBoundingClientRect();
      if (!vr.width || !vr.height) return false;
      // object-fit: cover — the video is scaled to fill its box and centred, its overflow cut away
      const fit = Math.max(vr.width / v.videoWidth, vr.height / v.videoHeight);
      const ox = vr.left + (vr.width - v.videoWidth * fit) / 2, oy = vr.top + (vr.height - v.videoHeight * fit) / 2;
      // the pane as drawn may be scaled (pressed): its own px are clientWidth wide, the screen's hr.width
      const sx = hr.width / w, sy = hr.height / h;
      const cw = Math.round((w + 2 * MARGIN) * scale), ch = Math.round((h + 2 * MARGIN) * scale);
      // copy only when the film shows a new frame or the pane moved: the copy is the costly part
      const key = `${vframe}|${vr.left},${vr.top},${vr.width},${vr.height}|${hr.left},${hr.top},${hr.width},${hr.height}|${cw}x${ch}`;
      if (key === lastKey) return true;
      lastKey = '';
      if (cap.width !== cw || cap.height !== ch) { cap.width = cw; cap.height = ch; }
      try {
        capCtx.drawImage(v,
          (hr.left - MARGIN * sx - ox) / fit, (hr.top - MARGIN * sy - oy) / fit,
          ((w + 2 * MARGIN) * sx) / fit, ((h + 2 * MARGIN) * sy) / fit,
          0, 0, cw, ch);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cap);
        lastKey = key;
      } catch (e) { return false; }
      return true;
    };

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const t0 = performance.now();
    let raf = 0, onScreen = true, stopped = false, r = 1, rFor = 0, drawn = false, litAt = 0, last = 0;

    const frame = (now) => {
      raf = 0;
      if (stopped || !host.isConnected) { stop(); return; }
      if (!made) {
        if (!gl.getProgramParameter(prog, par.COMPLETION_STATUS_KHR)) { raf = requestAnimationFrame(frame); return; }
        if (!make()) { stop(); host.classList.add('no-glass-rim'); canvas.remove(); return; }
      }
      // about 60 a second: on a faster screen the rest were the same film frame drawn again (on a phone, a fifth of its time)
      if (now - last < 12) { raf = requestAnimationFrame(frame); return; }
      last = now;
      const w = host.clientWidth, h = host.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (w && h) {
        const pw = Math.round(w * dpr), ph = Math.round(h * dpr);
        if (canvas.width !== pw || canvas.height !== ph) { canvas.width = pw; canvas.height = ph; }
        // the corner, read again only when the pane changes size (reading styles every frame costs time)
        if (pw !== rFor) { rFor = pw; r = Math.max(1, (parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0) - host.clientLeft); }
        gl.viewport(0, 0, pw, ph);
        gl.useProgram(prog);
        gl.uniform2f(U.uSize, w, h); gl.uniform2f(U.uPx, pw, ph);
        gl.uniform1f(U.uR, r);
        gl.uniform1f(U.uT, still ? 11 : (now - t0) / 1000 + 3);
        gl.uniform1f(U.uGain, gain); gl.uniform3f(U.uTone, tone[0], tone[1], tone[2]);
        const scale = Math.min(dpr, 1.5);
        if (backdrop && !rvfc) vframe++;
        const lit = backdrop ? grab(w, h, scale) : false;
        // the drawn glass melts in over the CSS glass, which goes only once it is covered (home.css)
        if (lit && !litAt) litAt = now;
        host.classList.toggle('has-lens', lit && now - litAt > 450);
        gl.uniform1f(U.uTexOn, lit ? 1 : 0);
        gl.uniform1f(U.uMargin, MARGIN); gl.uniform1f(U.uScale, scale);
        gl.uniform2f(U.uTexSize, cap ? cap.width || 1 : 1, cap ? cap.height || 1 : 1);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(U.uTex, 0);
        gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        if (!drawn) { drawn = true; canvas.classList.add('is-on'); }
      }
      if ((!still || backdrop) && onScreen && !document.hidden) raf = requestAnimationFrame(frame);
    };
    const go = () => { if (!raf && !stopped) raf = requestAnimationFrame(frame); };

    const io = 'IntersectionObserver' in window
      ? new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; if (onScreen) go(); })
      : null;
    if (io) io.observe(host);
    const onVis = () => { if (!document.hidden) go(); };
    document.addEventListener('visibilitychange', onVis);
    canvas.addEventListener('webglcontextlost', () => { stop(); host.classList.remove('has-lens'); host.classList.add('no-glass-rim'); }, { once: true });

    function stop() {
      stopped = true;
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      if (io) io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
      const lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
    }

    go();
    return { stop };
  };
})();
