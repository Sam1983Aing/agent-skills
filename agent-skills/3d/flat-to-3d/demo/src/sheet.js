// The drawing sheet, folded into a corner: plan on the floor, elevation on the back wall, section on the right wall.
// Each sheet shows the model's own render (ink from flatTo3D.renderDrawing) under the notes a draughtsman adds by hand
// on a 2D canvas: titles, levels, dimensions, tree symbols and the red construction lines that carry heights and
// widths from one view to the next. Ferrow's labels and pens, smaller.
import * as THREE from 'three';
import { SHEET, CAB, TREES, silhouettes } from '../../assets/cabin.js';

const INK = '#171615', RED = '#c8372d';
const { A, B, H } = SHEET;

// a canvas in drawing metres: s to the right, t up from the drawing's bottom edge
function board(w, h, ppm) {
  const cv = document.createElement('canvas'); cv.width = Math.round(w * ppm); cv.height = Math.round(h * ppm);
  const c = cv.getContext('2d'), X = (s) => s * ppm, Y = (t) => (h - t) * ppm;
  return {
    cv, c, ppm, w, h,
    line(s0, t0, s1, t1, wm = 0.012, col = INK, a = 1, dash = null) {
      c.save(); c.globalAlpha = a; c.strokeStyle = col; c.lineWidth = Math.max(wm * ppm, 0.8); if (dash) c.setLineDash(dash.map((d) => d * ppm));
      c.beginPath(); c.moveTo(X(s0), Y(t0)); c.lineTo(X(s1), Y(t1)); c.stroke(); c.restore();
    },
    poly(pts, wm = 0.01, col = INK, a = 1, fill = false, close = false) {
      c.save(); c.globalAlpha = a; c.strokeStyle = col; c.fillStyle = col; c.lineWidth = Math.max(wm * ppm, 0.8); c.lineJoin = 'round';
      c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1]))));
      if (close || fill) c.closePath(); fill ? c.fill() : c.stroke(); c.restore();
    },
    dot(s, t, r, col = INK) { c.save(); c.fillStyle = col; c.beginPath(); c.arc(X(s), Y(t), r * ppm, 0, 7); c.fill(); c.restore(); },
    text(str, s, t, size = 0.2, o = {}) {
      c.save(); c.globalAlpha = o.a ?? 1; c.fillStyle = o.col || INK;
      c.font = `${o.weight || 500} ${size * ppm}px "Barlow Condensed", "Arial Narrow", sans-serif`;
      c.textAlign = o.align || 'left'; c.textBaseline = 'alphabetic';
      try { c.letterSpacing = `${size * ppm * (o.track ?? 0.12)}px`; } catch { /* older canvas */ }
      c.translate(X(s), Y(t)); if (o.rot) c.rotate(o.rot); c.fillText(str, 0, 0); c.restore();
    },
    // cut away everything painted so far inside these outlines (trees behind the cabin)
    knock(polys) {
      c.save(); c.globalCompositeOperation = 'destination-out';
      for (const p of polys) { c.beginPath(); p.forEach((q, i) => (i ? c.lineTo(X(q[0]), Y(q[1])) : c.moveTo(X(q[0]), Y(q[1])))); c.closePath(); c.fill(); }
      c.restore();
    },
  };
}

function title(b, n, name, scale, s, t) {
  b.text(n, s, t, 0.62, { weight: 600, track: 0.02 });
  b.text(name, s + 0.95, t + 0.3, 0.27, { weight: 600, track: 0.16 });
  b.text(scale, s + 0.95, t + 0.02, 0.16, { a: 0.72, track: 0.2 });
  b.line(s, t - 0.22, s + 4.2, t - 0.22, 0.012);
}
function level(b, s, t, label, name, right = true) {
  const k = right ? 1 : -1;
  b.line(s, t, s + k * 1.0, t, 0.009, INK, 0.9);
  b.poly([[s + k * 0.12, t], [s + k * 0.24, t + 0.14], [s + k * 0.36, t]], 0.008, INK, 1, true);
  b.text(label, s + k * 0.44, t + 0.06, 0.17, { weight: 600, align: right ? 'left' : 'right' });
  if (name) b.text(name, s + k * 0.44, t - 0.17, 0.11, { a: 0.72, align: right ? 'left' : 'right', track: 0.16 });
}
function dimension(b, s0, s1, t, label) {
  b.line(s0, t, s1, t, 0.008);
  for (const s of [s0, s1]) { b.line(s, t - 0.18, s, t + 0.18, 0.008); b.line(s - 0.09, t - 0.09, s + 0.09, t + 0.09, 0.016); }
  b.text(label, (s0 + s1) / 2, t + 0.1, 0.17, { align: 'center', weight: 500, track: 0.1 });
}
let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
// in plan: a pine is a ring of needles round a dot, a birch a loose scalloped crown
function treePlan(b, tr, s, t) {
  seed = tr.seed * 31 + 7; const r = tr.r * 0.92;
  if (tr.kind === 'pine') {
    for (let i = 0; i < 22; i++) { const a = (i / 22) * Math.PI * 2 + rnd() * 0.15, r0 = r * (0.3 + rnd() * 0.25), r1 = r * (0.86 + rnd() * 0.16); b.line(s + Math.cos(a) * r0, t + Math.sin(a) * r0, s + Math.cos(a) * r1, t + Math.sin(a) * r1, 0.007); }
    const pts = []; for (let i = 0; i <= 44; i++) { const a = (i / 44) * Math.PI * 2, rr = r * (i % 2 ? 0.86 : 1); pts.push([s + Math.cos(a) * rr, t + Math.sin(a) * rr]); }
    b.poly(pts, 0.007, INK, 0.85);
  } else {
    const pts = [];
    for (let i = 0; i < 11; i++) { const a0 = (i / 11) * Math.PI * 2, a1 = ((i + 1) / 11) * Math.PI * 2, rr = r * (0.88 + rnd() * 0.14);
      for (let k = 0; k <= 6; k++) { const u = k / 6, a = a0 + (a1 - a0) * u, bump = rr + Math.sin(u * Math.PI) * r * 0.1; pts.push([s + Math.cos(a) * bump, t + Math.sin(a) * bump]); } }
    b.poly(pts, 0.008, INK, 0.9, false, true);
    for (let i = 0; i < 5; i++) { const a = rnd() * 6.28; b.line(s + Math.cos(a) * r * 0.25, t + Math.sin(a) * r * 0.25, s + Math.cos(a) * r * (0.45 + rnd() * 0.25), t + Math.sin(a) * r * (0.45 + rnd() * 0.25), 0.006, INK, 0.7); }
  }
  b.dot(s, t, 0.05);
}
// in elevation or section: u along the drawing, standing on t = 0
function treeSide(b, tr, u) {
  seed = tr.seed * 53 + 3; const h = tr.h, r = tr.r, w = 0.008;
  if (tr.kind === 'pine') {
    const y0 = h * 0.16;
    b.line(u - 0.08, 0, u - 0.03, y0 + 0.4, w); b.line(u + 0.08, 0, u + 0.03, y0 + 0.4, w);
    for (const sd of [-1, 1]) {
      const pts = [];
      for (let y = y0; y < h - 0.3; y += 0.42) { const t = (y - y0) / (h - y0), t2 = (y + 0.42 - y0) / (h - y0);
        pts.push([u + sd * (r * Math.pow(1 - t, 0.9) * (0.88 + rnd() * 0.18) + 0.1), y - 0.05], [u + sd * (r * Math.pow(Math.max(1 - t2, 0), 0.9) * 0.7 + 0.06), y + 0.3]); }
      pts.push([u, h]); b.poly(pts, w);
    }
  } else {
    const yc = h * 0.66, ry = h * 0.34;
    b.line(u - 0.07, 0, u - 0.025, h * 0.8, w); b.line(u + 0.07, 0, u + 0.025, h * 0.8, w);
    for (let y = 0.5; y < h * 0.4; y += 0.35 + rnd() * 0.3) b.line(u - 0.06, y, u - 0.01 + rnd() * 0.05, y, w * 0.8);
    const pts = [];
    for (let i = 0; i < 15; i++) { const a0 = (i / 15) * Math.PI * 2, a1 = ((i + 1) / 15) * Math.PI * 2, k = 0.86 + rnd() * 0.2;
      for (let j = 0; j <= 5; j++) { const t = j / 5, a = a0 + (a1 - a0) * t, bump = k + Math.sin(t * Math.PI) * 0.08; pts.push([u + Math.cos(a) * r * bump, yc + Math.sin(a) * ry * bump]); } }
    b.poly(pts, w, INK, 1, false, true);
  }
}

// The notes for each drawing (plan, elevation, section), painted once the webfont is in.
export function paintNotes(ppm) {
  const { x0, z0, W, L, T, FFL, HE, OVH, Rx, ridgeTop, zf, zd, cutSec, partition } = CAB;
  const sil = silhouettes();
  const lv = [[0, '±0.00', 'PAPER'], [FFL, '+' + FFL.toFixed(2), 'FLOOR'], [HE, '+' + HE.toFixed(2), 'EAVES'], [ridgeTop, '+' + ridgeTop.toFixed(2), 'RIDGE']];

  // ---- plan: s = x, t = B - z (the back of the plan is the top edge, against the elevation) ----
  const P = board(A, B, ppm), pz = (z) => B - z;
  P.line(0.3, 0.3, A - 0.02, 0.3, 0.014); P.line(0.3, 0.3, 0.3, B - 0.02, 0.014);
  for (const tr of TREES) treePlan(P, tr, tr.x, pz(tr.z));
  // red construction lines: the cabin's widths run up to the elevation, its lengths across to the section
  for (const x of [x0, x0 + W, Rx]) P.line(x, pz(z0 - OVH - 0.1), x, B, 0.008, RED, 0.75);
  for (const z of [z0, zf, zd]) P.line(x0 + W + OVH + 0.1, pz(z), A, pz(z), 0.008, RED, 0.75);
  const bedA = (W - 2 * T) * (partition - z0 - T), livA = (W - 2 * T) * (zf - T - partition - 0.12);
  P.text('BED', Rx - 0.95, pz(z0 + 1.45), 0.15, { weight: 600, align: 'center', track: 0.16 });
  P.text(bedA.toFixed(1) + ' M²', Rx - 0.95, pz(z0 + 1.45) - 0.21, 0.12, { align: 'center', a: 0.72 });
  P.text('LIVING', Rx - 0.3, pz(z0 + 4.6), 0.15, { weight: 600, align: 'center', track: 0.16 });
  P.text(livA.toFixed(1) + ' M²', Rx - 0.3, pz(z0 + 4.6) - 0.21, 0.12, { align: 'center', a: 0.72 });
  P.text('PORCH', x0 + 3.5, pz(zf + 1.0), 0.13, { align: 'center', a: 0.85, track: 0.2 });
  // the section mark, where the long section cuts
  P.line(cutSec, pz(z0 - 0.75), cutSec, pz(zd + 1.0), 0.009, INK, 0.7, [0.32, 0.08, 0.05, 0.08]);
  for (const z of [z0 - 0.97, zd + 1.25]) { P.c.save(); P.c.strokeStyle = INK; P.c.lineWidth = 0.012 * ppm; P.c.beginPath(); P.c.arc(cutSec * ppm, (B - pz(z)) * ppm, 0.22 * ppm, 0, 7); P.c.stroke(); P.c.restore(); P.text('A', cutSec, pz(z) - 0.07, 0.2, { align: 'center', weight: 600, track: 0 }); }
  dimension(P, x0, x0 + W, pz(0.62), (W * 1000).toFixed(0).replace(/(\d)(\d{3})$/, '$1 $2'));
  // north arrow
  { const s = 11.15, t = pz(8.2); P.poly([[s, t + 0.5], [s - 0.2, t - 0.25], [s, t - 0.1], [s + 0.2, t - 0.25]], 0.009, INK, 1, true); P.text('N', s, t + 0.7, 0.2, { align: 'center', weight: 600, track: 0 }); }
  title(P, '03', 'FLOOR PLAN', 'SCALE 1:50 · CUT AT +' + CAB.cutPlan.toFixed(2), 0.75, 0.9);

  // ---- elevation: s = x, t = y ----
  const E = board(A, H, ppm);
  for (const [y] of lv.slice(1)) E.line(0, y, A, y, 0.008, RED, 0.7);           // heights carried across to the section
  for (const x of [x0, x0 + W]) E.line(x, 0, x, HE, 0.008, RED, 0.5);          // widths carried down to the plan
  { const tb = board(A, H, ppm); for (const tr of TREES) treeSide(tb, tr, tr.x); tb.knock(sil.elev); E.c.drawImage(tb.cv, 0, 0); }
  E.line(0.2, 0, A - 0.02, 0, 0.03);                                             // ground line
  for (const [y, lab, name] of lv) level(E, x0 + W + OVH + 0.45, y, lab, name);
  dimension(E, x0, x0 + W, ridgeTop + 0.9, (W * 1000).toFixed(0).replace(/(\d)(\d{3})$/, '$1 $2'));
  title(E, '01', 'FRONT ELEVATION', 'SCALE 1:50', 0.75, H - 1.0);
  E.line(0.3, 0.3, 0.3, H - 0.3, 0.012); E.line(0.3, H - 0.3, A, H - 0.3, 0.012);

  // ---- section: s = z, t = y (the corner with the elevation is its left edge) ----
  const S = board(B, H, ppm);
  for (const [y] of lv.slice(1)) S.line(0, y, B, y, 0.008, RED, 0.7);
  for (const z of [z0, zf, zd]) S.line(z, 0, z, FFL + 0.2, 0.008, RED, 0.5);
  { const tb = board(B, H, ppm); for (const tr of TREES) if (tr.x >= cutSec) treeSide(tb, tr, tr.z); tb.knock(sil.sec); S.c.drawImage(tb.cv, 0, 0); }
  S.line(0, 0, B - 0.2, 0, 0.03);
  for (const [y, lab, name] of lv) level(S, z0 - OVH - 0.45, y, lab, name, false);
  dimension(S, z0, zf, ridgeTop + 0.9, (L * 1000).toFixed(0).replace(/(\d)(\d{3})$/, '$1 $2'));
  S.text('BED', z0 + 1.45, FFL + 1.1, 0.13, { align: 'center', weight: 600, track: 0.16, a: 0.85 });
  S.text('LIVING', z0 + 5.2, FFL + 1.6, 0.13, { align: 'center', weight: 600, track: 0.16, a: 0.85 });
  title(S, '02', 'LONG SECTION A', 'SCALE 1:50', B - 5.6, H - 1.0);
  S.line(0.02, H - 0.3, B - 0.3, H - 0.3, 0.012); S.line(B - 0.3, 0.3, B - 0.3, H - 0.3, 0.012);
  return [P.cv, E.cv, S.cv];
}

// The paper: a lit sheet with a faint fibre, the model's ink render, the notes, and the red outline of the box the
// model may appear in (flatTo3D's PAPER_GLSL), where each front crosses this sheet.
export function paperMaterial(ft, i, drawTex, notesCanvas, aniso) {
  const notes = new THREE.CanvasTexture(notesCanvas); notes.colorSpace = THREE.SRGBColorSpace; notes.anisotropy = aniso;
  drawTex.anisotropy = aniso;
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93, metalness: 0, map: notes });
  const paper = new THREE.Color('#f4f1e9'), ink = new THREE.Color('#171615');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, ft.uniforms, { uDrawTex: { value: drawTex }, uPaperL: { value: paper }, uInkL: { value: ink } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
${ft.PAPER_GLSL}
uniform sampler2D uDrawTex; uniform vec3 uPaperL, uInkL; varying vec3 vWp;
float pHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float pNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(pHash(i), pHash(i + vec2(1, 0)), f.x), mix(pHash(i + vec2(0, 1)), pHash(i + vec2(1, 1)), f.x), f.y); }`)
      .replace('#include <map_fragment>', `{
  vec2 q = vMapUv * vec2(${(ft.drawings[i].w).toFixed(2)}, ${(ft.drawings[i].h).toFixed(2)});
  float fib = mix(0.5, pNoise(q * vec2(260.0, 34.0)), 1.0 - smoothstep(0.1, 0.4, fwidth(q.x * 260.0)));
  vec3 col = uPaperL * (0.975 + 0.035 * fib);
  float inkV = 1.0 - texture2D(uDrawTex, vMapUv).r;
  col = mix(col, uInkL, inkV);
  vec4 nt = texture2D(map, vMapUv);
  col = mix(col, nt.rgb, nt.a);
  diffuseColor.rgb = col;
}`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
gl_FragColor.rgb = mix(gl_FragColor.rgb, uFtRed, ftOutline(vWp, ${i}));`);
  };
  m.customProgramCacheKey = () => 'paper' + i;
  return m;
}
