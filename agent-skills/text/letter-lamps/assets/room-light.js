// Letter Lamps: the room light. One WebGL2 fragment shader lights the wall the lamps hang on, the cloth their light
// falls on and the cloth over the table's edge, as surfaces with an albedo, in linear light, then tone maps.
// The lamps only hand it numbers: where each letter is, where its pool lands, how bright it is, how it tilts.
// Returns null without WebGL2, so the page can fall back to CSS gradients.

export const MAX_LAMPS = 8;

/* The Tafel room. Colours are sRGB 0 to 1, the shader linearises them. */
export const ROOM = {
  wall: [.275, .28, .285],      // graphite limewash
  cloth: [.92, .89, .83],       // linen
  ambient: [.31, .325, .355],   // cool room light, so the lamps carry the warmth
  warm: [1, .76, .52],          // lamplight
  hot: [1, .9, .78],            // the middle of a pool
  clothAmbient: .1              // how much room light the cloth gets with no lamp over it. Linen reads dark at .1, raise it for wood
};

const VERT = `#version 300 es
in vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

export const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uPx;
uniform float uTable;
uniform float uFront;
uniform float uBreath;
uniform int uCount;
uniform vec4 uLamp[${MAX_LAMPS}];
uniform vec4 uPool[${MAX_LAMPS}];
uniform float uTilt[${MAX_LAMPS}];
uniform vec3 uWall;
uniform vec3 uCloth;
uniform vec3 uAmb;
uniform float uClothAmb;
uniform vec3 uWarm;
uniform vec3 uHot;
out vec4 frag;

float hash(vec2 p) {
  p = fract(p * vec2(0.1031, 0.1030));
  p += dot(p, p.yx + 33.33);
  return fract((p.x + p.y) * p.x);
}
float vnoise(vec2 x) {
  vec2 i = floor(x), f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }

void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec3 warm = uWarm, hot = uHot, amb = uAmb;
  float clothH = max(uFront - uTable, 1.0);
  float cy = uTable + clothH * 0.48;
  float ry = clothH * 0.62;
  vec3 col;

  if (p.y < uTable) {
    // The wall: limewash mottle at three scales, a halo round each lit letter, its light up the wall and on the ceiling,
    // a faint beam down to the cloth and the cloth's bounce along the wall's foot.
    vec3 alb = lin(uWall);
    float lime = 0.55 * vnoise(p / (260.0 * uPx)) + 0.3 * vnoise(p / (70.0 * uPx)) + 0.15 * vnoise(p / (14.0 * uPx));
    alb *= 0.86 + 0.26 * lime;
    vec3 L = amb * mix(0.6, 1.0, smoothstep(0.0, 1.0, p.y / max(uTable, 1.0)));
    float sheen = 0.0;
    for (int i = 0; i < ${MAX_LAMPS}; i++) {
      if (i >= uCount) break;
      vec4 b = uLamp[i];
      vec4 q = uPool[i];
      if (q.z < 0.002) continue;
      vec2 d = (p - b.xy) / (b.zw * 1.3 + 36.0 * uPx);
      float halo = exp(-dot(d, d) * 0.85);
      L += warm * q.z * 4.6 * halo;
      L += warm * q.z * 0.75 * exp(-length(p - b.xy) / (260.0 * uPx));
      float up = (p.x - b.x) / (b.z * 3.0 + 120.0 * uPx);
      L += warm * q.z * 0.9 * exp(-up * up) * exp(-p.y / (40.0 * uPx));
      float v = (p.y - q.w) / max(uTable - q.w, 1.0);
      if (v > 0.0 && v < 1.0) {
        float axis = b.x + (p.y - b.y) * uTilt[i];
        float hw = mix(b.z * 0.8, q.y * 0.7, v);
        L += warm * q.z * 0.6 * smoothstep(hw, hw * 0.1, abs(p.x - axis)) * (0.35 + 0.65 * v);
      }
      float ex = (p.x - q.x) / q.y;
      L += hot * q.z * 1.4 * exp(-ex * ex * 1.6) * exp(-(uTable - p.y) / (46.0 * uPx));
      sheen += q.z * halo;
    }
    col = alb * L + warm * sheen * 0.014;
  } else if (p.y < uFront) {
    // The cloth: a linen weave and one elliptical pool per lamp, hotter in the middle.
    vec3 alb = lin(uCloth);
    float weave = 0.5 * vnoise(vec2(p.x / (1.6 * uPx), p.y / (26.0 * uPx))) + 0.5 * vnoise(vec2(p.x / (26.0 * uPx), p.y / (1.6 * uPx)));
    alb *= 0.95 + 0.07 * weave;
    vec3 L = amb * uClothAmb;
    for (int i = 0; i < ${MAX_LAMPS}; i++) {
      if (i >= uCount) break;
      vec4 q = uPool[i];
      if (q.z < 0.002) continue;
      float ex = (p.x - q.x) / q.y;
      float ey = (p.y - cy) / ry;
      float e = ex * ex + ey * ey;
      L += mix(warm, hot, exp(-e * 2.2)) * q.z * (2.3 * exp(-e * 1.7) + 1.8 * exp(-e * 6.0));
    }
    L *= uBreath;
    L *= 0.62 + 0.38 * smoothstep(0.0, 16.0 * uPx, p.y - uTable);
    col = alb * L;
  } else {
    // The cloth falling over the table's edge, in shadow: soft folds, a lit lip and a little spill below it.
    vec3 alb = lin(uCloth);
    float weave = 0.5 * vnoise(vec2(p.x / (1.6 * uPx), p.y / (26.0 * uPx))) + 0.5 * vnoise(vec2(p.x / (26.0 * uPx), p.y / (1.6 * uPx)));
    alb *= 0.95 + 0.07 * weave;
    float fold = 0.5 + 0.5 * sin(p.x / (58.0 * uPx) + 2.4 * vnoise(vec2(p.x / (210.0 * uPx), 0.5)));
    float down = (p.y - uFront) / max(uRes.y - uFront, 1.0);
    float spill = 0.0;
    for (int i = 0; i < ${MAX_LAMPS}; i++) {
      if (i >= uCount) break;
      vec4 q = uPool[i];
      float ex = (p.x - q.x) / q.y;
      float ez = (uFront - cy) / ry;
      spill += q.z * exp(-(ex * ex + ez * ez) * 1.7);
    }
    spill *= uBreath;
    float lip = 5.0 * uPx;
    vec3 L = amb * 0.14 * (0.72 + 0.45 * fold) * (1.0 - 0.45 * down);
    if (p.y < uFront + lip) {
      L += hot * spill * 2.2 * (1.0 - 0.4 * (p.y - uFront) / lip);
    } else {
      L += warm * spill * 0.5 * exp(-(p.y - uFront - lip) / (14.0 * uPx));
    }
    col = alb * L;
  }

  col = 1.0 - exp(-col * 1.05);
  col = pow(col, vec3(1.0 / 2.2));
  col += (hash(gl_FragCoord.xy) + hash(gl_FragCoord.xy + 71.7) - 1.0) / 255.0;
  frag = vec4(col, 1.0);
}`;

/* canvas: a full-bleed canvas behind the room. Returns { draw(frame), lost } or null. */
export function createRoomLight(canvas, palette = {}) {
  const room = { ...ROOM, ...palette };
  let gl = null, u = {};

  function boot() {
    try { gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' }); }
    catch (error) { gl = null; }
    if (!gl) return false;
    const make = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return gl.getShaderParameter(shader, gl.COMPILE_STATUS) ? shader : null;
    };
    const vertex = make(gl.VERTEX_SHADER, VERT), fragment = make(gl.FRAGMENT_SHADER, FRAG);
    if (!vertex || !fragment) { gl = null; return false; }
    const program = gl.createProgram();
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { gl = null; return false; }
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const position = gl.getAttribLocation(program, 'aPos');
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    u = {};
    for (const name of ['uRes', 'uPx', 'uTable', 'uFront', 'uBreath', 'uCount', 'uLamp', 'uPool', 'uTilt', 'uWall', 'uCloth', 'uAmb', 'uClothAmb', 'uWarm', 'uHot']) u[name] = gl.getUniformLocation(program, name);
    gl.uniform3fv(u.uWall, room.wall);
    gl.uniform3fv(u.uCloth, room.cloth);
    gl.uniform3fv(u.uAmb, room.ambient);
    gl.uniform1f(u.uClothAmb, room.clothAmbient);
    gl.uniform3fv(u.uWarm, room.warm);
    gl.uniform3fv(u.uHot, room.hot);
    return true;
  }
  if (!boot()) return null;

  const api = { lost: false, onChange: null };
  canvas.addEventListener('webglcontextlost', (event) => { event.preventDefault(); gl = null; api.lost = true; api.onChange?.(false); });
  canvas.addEventListener('webglcontextrestored', () => { if (boot()) { api.lost = false; api.onChange?.(true); } });

  const boxes = new Float32Array(MAX_LAMPS * 4), pools = new Float32Array(MAX_LAMPS * 4), tilts = new Float32Array(MAX_LAMPS);

  /* f: { table, front (CSS px from the canvas top), breath, lamps: [{ cx, cy, hw, hh, poolX, poolR, power, bottom, tilt }] } */
  api.draw = (f) => {
    if (!gl) return;
    const cssWidth = canvas.clientWidth, cssHeight = canvas.clientHeight;
    if (!cssWidth || !cssHeight) return;
    const density = Math.min(window.devicePixelRatio || 1, 1.5);
    const width = Math.round(cssWidth * density), height = Math.round(cssHeight * density);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      gl.viewport(0, 0, width, height);
    }
    const k = width / cssWidth;
    const count = Math.min(MAX_LAMPS, f.lamps.length);
    for (let i = 0; i < count; i += 1) {
      const l = f.lamps[i];
      boxes.set([l.cx * k, l.cy * k, l.hw * k, l.hh * k], i * 4);
      pools.set([l.poolX * k, l.poolR * k, l.power, l.bottom * k], i * 4);
      tilts[i] = l.tilt;
    }
    gl.uniform2f(u.uRes, width, height);
    gl.uniform1f(u.uPx, k);
    gl.uniform1f(u.uTable, f.table * k);
    gl.uniform1f(u.uFront, f.front * k);
    gl.uniform1f(u.uBreath, f.breath);
    gl.uniform1i(u.uCount, count);
    gl.uniform4fv(u.uLamp, boxes);
    gl.uniform4fv(u.uPool, pools);
    gl.uniform1fv(u.uTilt, tilts);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  /* For checks: the colour of one CSS pixel of the last frame. Call right after draw. */
  api.sample = (x, y) => {
    if (!gl) return null;
    const k = canvas.width / canvas.clientWidth, out = new Uint8Array(4);
    gl.readPixels(Math.round(x * k), Math.round(canvas.height - y * k), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, out);
    return [...out.slice(0, 3)];
  };
  return api;
}
