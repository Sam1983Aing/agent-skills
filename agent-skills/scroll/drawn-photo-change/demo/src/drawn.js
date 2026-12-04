// The Drawn Photo Change, from Ferrow (js/cphoto-options.js, frozen in versions/v28-final, 4 December 2026).
// One small WebGL2 canvas over a stack of pictures, drawn only while one picture changes into the next (u between 0
// and 1). At rest it is hidden and the real pictures show, so a still page is exactly the page without the effect.
// The change: the picture on show dims to a dark sheet, the next one is drawn on it in paper-white line from left to
// right (an XDoG of the next picture itself, from two blurs out of its mip chain, so the line weight follows the
// screen), a warm nib rides the front while it draws, then the next picture's colour washes in through the drawing.
// The next picture can be a live canvas (Ferrow's walk-through): it is uploaded as a texture, once for the drawing and
// every frame for the end of the wash, so the last frame of the change is the live canvas itself.
//
//   const fx = createDrawnChange(view, { before: shadeEl, onFail })
//   await fx.warm([img0, img1, img2])          // decode, upload one a frame, compile, one hidden draw
//   fx.draw(a, b, u, { fresh })                 // every frame of a change; returns false if it can't (then cross-fade)
//   fx.hide()                                   // at rest
// No three.js, no library. WebGL2 only (no WebGL2, or a lost context, and onFail hands over to a cross-fade).

const VS = `#version 300 es
in vec2 p; out vec2 vUv;
void main() { vUv = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }`;   // vUv.y runs down, like the image

const FS = `#version 300 es
precision highp float;
in vec2 vUv; out vec4 o;
uniform sampler2D uA, uB;
uniform float uU, uLod, uX, uCream;
uniform vec2 uRes, uCov;          // the canvas in pixels; how much of picture A shows (object-fit: cover)
uniform vec4 uBoxB;               // where the next picture sits: its uv = uv * xy + zw (its own cover crop, or a live canvas's box)
vec2 cov(vec2 uv) { return (uv - .5) * uCov + .5; }
vec2 covB(vec2 uv) { return clamp(uv * uBoxB.xy + uBoxB.zw, 0., 1.); }
float h2(vec2 q) { return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 q) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * vn(q); q = q * 2.03 + 17.1; a *= .5; } return s; }
float lum(vec3 c) { return dot(c, vec3(.299, .587, .114)); }
void main() {
  vec2 uv = vUv, q = cov(uv), qb = covB(uv);
  vec3 A = texture(uA, q).rgb, B = texture(uB, qb).rgb;
  // the edge drawing of B: a difference of two blurs (XDoG), both read from the mip chain at a level set by the screen
  float g1 = lum(textureLod(uB, qb, uLod).rgb), g2 = lum(textureLod(uB, qb, uLod + 1.7).rgb);
  float ink = 1. - smoothstep(-.034, -.008, g1 - .975 * g2);
  float fine = 1. - smoothstep(-.024, -.004, lum(textureLod(uB, qb, max(uLod - .6, 0.)).rgb) - .985 * g1);
  ink = max(ink, fine * .45);
  // the sheet: near black, a little lighter where B is light (its tone from far down the mip chain), with paper tooth
  float tone = lum(textureLod(uB, qb, uLod + 3.).rgb);
  vec3 sheet = vec3(.105, .1, .094) * (.85 + .5 * smoothstep(.05, .7, tone));
  vec3 line = vec3(.93, .91, .86);
  // demo only: the cream sheet of the first try, ink line on paper (rebuilt from Ferrow's journal)
  sheet = mix(sheet, vec3(.957, .945, .914) * (.9 + .1 * smoothstep(.05, .7, tone)), uCream);
  line = mix(line, vec3(.11, .1, .095), uCream);
  sheet *= .96 + .06 * vn(uv * uRes / 3.);                 // tooth
  float dim = smoothstep(0., .38, uU);
  vec3 c = mix(A, sheet, dim);
  // the front: left to right, a little wavy down its height
  float front = smoothstep(.1, .55, uU) * 1.35 - .2 + .07 * (fbm(vec2(uv.y * 4., 3.)) - .5);
  float drawn = smoothstep(front, front - .05, uv.x);
  float lines = ink * .8 * drawn * (1. - smoothstep(.78, .98, uU));
  // the wash: B's colour comes in through a soft noise mask, not as a wipe
  float w = fbm(uv * vec2(3.2, 2.6) + 4.);
  float wash = smoothstep(w - .08, w + .08, smoothstep(.52, 1., uU) * 1.45 - .25);
  // the pen's nib: a warm point of light riding the front while it draws
  float nib = exp(-pow((uv.x - front) * 60., 2.)) * smoothstep(.1, .2, uU) * (1. - smoothstep(.5, .56, uU));
  vec3 red = vec3(.78, .25, .18);
  if (uX > .5) {
    // demo only, X-ray: the whole edge drawing (faint ahead of the front), the wash as a blue mask instead of the
    // colour, the front as a red hairline
    c = mix(c, vec3(.16, .4, .6), wash * .8);
    c = mix(c, line, ink * mix(.3, 1., drawn) * (1. - smoothstep(.78, .98, uU)));
    float hair = (1. - smoothstep(0., 1.6 / uRes.x, abs(uv.x - front))) * step(.1, uU) * (1. - step(.58, uU));
    c = mix(c, vec3(.89, .35, .29), hair);
  } else {
    c = mix(c, B, wash);
    c = mix(c, line, lines * (1. - .6 * wash));
  }
  c = mix(c + red * nib * ink * .9, mix(c, red, nib * ink * .9), uCream);
  o = vec4(c, 1.);
}`;

const frame = () => new Promise((r) => requestAnimationFrame(() => r()));

export function createDrawnChange(view, { before = null, dprCap = 1.5, onFail = () => {} } = {}) {
  const cv = document.createElement('canvas');
  cv.className = 'fx'; cv.setAttribute('aria-hidden', 'true');
  view.insertBefore(cv, before);
  let gl = null, prog = null, failed = false, last = '', xray = 0, cream = 0;
  const U = {}, tex = new Map(), stats = { draws: 0 };
  const fail = (why) => { if (failed) return; failed = true; cv.style.visibility = 'hidden'; console.info('drawn: cross-fade instead,', why); onFail(); };
  try {
    gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false });
    if (!gl) throw new Error('no WebGL2');
    // a lost context (the GPU reset, a tab left long in the background): back to the cross-fade, never a black frame
    cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); fail('context lost'); });
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    prog = gl.createProgram();
    gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    // one triangle that covers the screen
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.bindVertexArray(gl.createVertexArray());
    const loc = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(prog);
    for (const n of ['uA', 'uB', 'uU', 'uLod', 'uRes', 'uCov', 'uBoxB', 'uX', 'uCream']) U[n] = gl.getUniformLocation(prog, n);
    gl.uniform1i(U.uA, 0); gl.uniform1i(U.uB, 1);
  } catch (e) { fail(e.message); }

  const size = (el) => [el.naturalWidth || el.videoWidth || el.width, el.naturalHeight || el.videoHeight || el.height];
  // A texture per picture, with its whole mip chain: the drawing reads blurs from it. `src` is what gets uploaded
  // (an ImageBitmap decoded off the main thread, or the element itself).
  function texOf(el, src = el, refresh = false) {
    let t = tex.get(el);
    if (t && !refresh) return t;
    if (!t) {
      t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      tex.set(el, t);
    }
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  }
  const isLive = (el) => el instanceof HTMLCanvasElement;

  function render(a, b, u, fresh) {
    const dpr = Math.min(devicePixelRatio || 1, dprCap);
    const w = Math.max(2, Math.round(cv.clientWidth * dpr)), h = Math.max(2, Math.round(cv.clientHeight * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; last = ''; }
    const ta = texOf(a), tb = isLive(b) ? texOf(b, b, fresh || !tex.has(b)) : texOf(b);
    const [aw, ah] = size(a), ca = w / h;
    const coverOf = (iw, ih) => (ca > iw / ih ? [1, (iw / ih) / ca] : [ca / (iw / ih), 1]);
    const covA = coverOf(aw, ah);
    let box, across;
    if (isLive(b)) {
      // a live canvas: map this canvas's frame into its box, both measured on the screen
      const r = cv.getBoundingClientRect(), rb = b.getBoundingClientRect();
      box = [r.width / rb.width, r.height / rb.height, (r.left - rb.left) / rb.width, (r.top - rb.top) / rb.height];
      across = b.width * box[0];
    } else {
      const [bw, bh] = size(b), c = coverOf(bw, bh);
      box = [c[0], c[1], .5 - .5 * c[0], .5 - .5 * c[1]];
      across = bw * c[0];
    }
    gl.viewport(0, 0, w, h); gl.useProgram(prog);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, ta);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tb);
    gl.uniform1f(U.uU, u); gl.uniform2f(U.uRes, w, h); gl.uniform2f(U.uCov, covA[0], covA[1]);
    gl.uniform4f(U.uBoxB, box[0], box[1], box[2], box[3]);
    // the drawing's line weight follows the screen: one mip level past "one texel per pixel"
    gl.uniform1f(U.uLod, Math.max(0, Math.log2(across / w)) + 1);
    gl.uniform1f(U.uX, xray); gl.uniform1f(U.uCream, cream);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    stats.draws++;
    return [w, h];
  }

  return {
    canvas: cv, stats,
    active: () => !failed,
    // Ahead of the first change: decode the pictures off the main thread, upload one a frame, compile, and draw once
    // while hidden. On Ferrow the first change froze the page for 0.8 s when all of this happened on its first frame.
    async warm(list) {
      if (failed) return;
      const bmps = await Promise.all(list.map((el) => el instanceof HTMLImageElement
        ? el.decode().then(() => (window.createImageBitmap ? createImageBitmap(el) : el)).catch(() => el) : el));
      for (let i = 0; i < list.length && !failed; i++) { await frame(); texOf(list[i], bmps[i]); }
      await frame();
      if (!failed && list.length > 1) render(list[0], list[1], .5, true);   // the program's first real draw, into the hidden canvas
    },
    // a: the picture on show, b: the next one (an image, or a live canvas), u: 0 to 1. fresh: upload a live canvas
    // this frame (a snapshot serves the drawing, the end of the wash needs it live). True while the canvas covers.
    draw(a, b, u, { fresh = true } = {}) {
      if (failed || !a || !b) return false;
      if (!(u > .0005 && u < .9995)) { this.hide(); return false; }
      const key = `${tex.has(a)}|${u.toFixed(5)}|${cv.clientWidth}x${cv.clientHeight}|${xray}|${cream}`;
      const same = key === last && cv.dataset.a === String(a.dataset.i) && cv.dataset.b === String(b.dataset.i);
      if (!same || (isLive(b) && fresh)) render(a, b, u, fresh);   // nothing changed: the canvas keeps its last frame
      last = key; cv.dataset.a = String(a.dataset.i); cv.dataset.b = String(b.dataset.i);
      cv.style.visibility = 'visible';
      return true;
    },
    hide() { if (cv.style.visibility !== 'hidden') cv.style.visibility = 'hidden'; last = ''; },
    setXray(on) { xray = on ? 1 : 0; last = ''; },
    setCream(on) { cream = on ? 1 : 0; last = ''; },
    // For checks: render (a, b, u) now and read the pixels back, rows top to bottom, RGBA bytes.
    probe(a, b, u, fresh = true) {
      if (failed) return null;
      const [w, h] = render(a, b, u, fresh);
      const px = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const out = new Uint8Array(w * h * 4), row = w * 4;
      for (let y = 0; y < h; y++) out.set(px.subarray((h - 1 - y) * row, (h - y) * row), y * row);
      last = '';
      return { w, h, px: out };
    },
  };
}
