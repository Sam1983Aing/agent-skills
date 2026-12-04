// The maquette: a paper sheet folded into an L of two walls, the Ferrow 50 in front of them, and the 30 and the 80
// waiting behind them. Each waiting cabin is built where the 50 stands (its "front position") and put in a pivot at the
// corner of the walls turned a quarter turn: the 80 by +90 degrees (behind the section wall), the 30 by -90 (behind
// the elevation wall). The fourth quarter, at 180, holds a stand of trees and a sheet of the three cabins.
// Simple procedural cabins (gable, windows from the plans, glazed gable, door, deck): Ferrow's are 2,300 lines.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scanMaterial, scanDepthMaterial, scanPlane } from './scan.js';

export const A = 13.2, B = 17.2, H = 10.4;            // Ferrow house.js: the plan sheet, A by B, and the walls' height
export const CORNER = new THREE.Vector3(A, 0, 0);     // the vertical line where the two paper walls meet
export const SC = new THREE.Vector3(7, 2, 8);         // the middle of the 50's quarter: the shadow box follows it round
export const PAL = { paper: '#f4f1e9', paper2: '#ece8dd', ink: '#171615', ink2: '#4a4744', red: '#c8372d', desk: '#1b1a19' };
const FFL = 0.4, Y0 = 0.22, T = 0.25, PORCH = 1.8, APRON = 1.0, OV = 0.42;
// Under a 5.0 sun, ACES and exposure 1.3 the page's paper colour burns to white: the materials take it down to the
// cream-grey Ferrow's lit paper reads as on screen.
const PAPER_TINT = '#d3ccbd', WALL_TINT = '#cbc4b5';

// Front-position specs in metres (Ferrow cabins.js SPECS, house.js and plans.js): ox, oz place the cabin's back left
// corner on the 50's sheet, HE is the eaves, pitch the roof's rise per metre, win the windows [u0, u1, sill, head].
export const SPECS = {
  m50: { key: 'm50', name: 'Ferrow 50', turn: 0, W: 5.6, L: 10.8, ox: 4.6, oz: 1.8, HE: 2.5, pitch: 1.0,
    clad: '#2b2724', roof: '#1f1f21', door: [0.95, 1.95], deck: [[-1.5, 5.6, 10.8, 13.6], [-1.5, 0, 4.2, 10.8]],
    win: { back: [[1.1, 4.5, 0.75, 2.45]], left: [[3.65, 4.55, 0.42, 2.42], [7.9, 10.0, 0.9, 1.75]], right: [[3.85, 4.35, 0.7, 2.5], [6.2, 8.4, 1.45, 2.05]] } },
  m80: { key: 'm80', name: 'Ferrow 80', turn: Math.PI / 2, W: 6.4, L: 15.0, ox: 3.8, oz: 1.8, HE: 2.6, pitch: 0.58,
    clad: '#b39572', roof: '#3b3d41', door: [1.0, 2.0], deck: [[-1.2, 6.4, 15.0, 17.8], [-1.2, 0, 9.4, 15.0]],
    win: { back: [[1.0, 2.5, 1.4, 2.3], [4.2, 5.4, 1.4, 2.3]], left: [[7.2, 9.0, 1.3, 2.3], [9.8, 11.8, 0.45, 2.45], [12.7, 14.6, 1.25, 2.3]], right: [[7.0, 9.0, 1.3, 2.3], [11.2, 13.4, 0.75, 2.45]] } },
  m30: { key: 'm30', name: 'Ferrow 30', turn: -Math.PI / 2, W: 4.6, L: 8.0, ox: 5.2, oz: 1.4, HE: FFL + 0.55, pitch: 1.75,
    clad: '#b6b1a7', roof: '#4b3a2b', door: [0.7, 1.6], deck: [[-0.6, 5.2, 8.0, 10.8]],
    win: { back: [[0.95, 1.3, 1.4, 1.9], [2.85, 3.75, 1.35, 2.25]], left: [], right: [] } },
};
export const ORDER = ['m50', 'm80', 'm30'];
const ridgeOf = (S) => S.HE + (S.W / 2) * S.pitch + 0.3;
export const topOf = (S) => ridgeOf(S) + 1.3;         // the scan runs to 1.3 m over the ridge: the flue and its cap

// Trees in front-position metres [x, z, height, kind], turned with their quarter (Ferrow cabins.js, 50's mine).
const TREES = {
  m50: [[2.3, 2.6, 8.4, 'pine'], [1.5, 7.4, 7.0, 'birch'], [11.7, 2.4, 8.8, 'pine'], [12.0, 7.2, 7.2, 'birch'], [12.3, 12.2, 8.2, 'pine'], [0.9, 11.6, 6.6, 'birch']],
  m80: [[12.3, 3.2, 8.6, 'pine'], [12.4, 8.4, 7.2, 'birch'], [12.2, 13.8, 9.2, 'pine'], [0.8, 4.0, 8.2, 'pine'], [7.0, 0.7, 6.8, 'birch'], [0.6, 14.2, 7.8, 'pine']],
  forest: [[2.0, 1.0, 9.4, 'pine'], [5.0, 0.9, 7.4, 'birch'], [8.2, 1.3, 9.0, 'pine'], [11.4, 1.0, 7.0, 'birch'], [3.4, 2.2, 6.8, 'birch'], [6.8, 2.0, 8.6, 'pine'], [10.2, 2.3, 9.6, 'pine']],
  m30: [[11.5, 2.4, 8.8, 'pine'], [11.7, 6.8, 7.0, 'birch'], [4.2, 0.7, 8.0, 'pine'], [3.4, 6.2, 6.6, 'birch'], [12.3, 10.6, 8.6, 'pine'], [3.3, 9.2, 7.0, 'birch']],
};
const TURN = { m50: 0, m80: Math.PI / 2, m30: -Math.PI / 2, forest: Math.PI };

/** A pivot at the corner turned by `turn`, with an inner group in front-position coordinates. */
function quarter(turn) {
  const pivot = new THREE.Group(); pivot.position.copy(CORNER); pivot.rotation.y = turn;
  const inner = new THREE.Group(); inner.position.set(-CORNER.x, 0, -CORNER.z); pivot.add(inner);
  return { pivot, inner };
}

// ---- geometry helpers ------------------------------------------------------------------------------------------
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
function finish(g) {                                     // flat normals, outward winding, no uv (they merge cleanly)
  g = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k);
  const p = g.attributes.position; let vol = 0;
  for (let i = 0; i < p.count; i += 3) { _a.fromBufferAttribute(p, i); _b.fromBufferAttribute(p, i + 1); _c.fromBufferAttribute(p, i + 2); vol += _a.dot(_b.cross(_c)); }
  if (vol < 0) for (let i = 0; i < p.count; i += 3) { _b.fromBufferAttribute(p, i + 1); _c.fromBufferAttribute(p, i + 2); p.setXYZ(i + 1, _c.x, _c.y, _c.z); p.setXYZ(i + 2, _b.x, _b.y, _b.z); }
  g.computeVertexNormals();
  return g;
}
const box = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const pathOf = (pts, P) => { const s = new P(); pts.forEach((q, i) => (i ? s.lineTo(q[0], q[1]) : s.moveTo(q[0], q[1]))); s.closePath(); return s; };
/** A profile in (x, y) extruded along z, with rectangular holes. */
function prismZ(pts, z0, z1, holes = []) {
  const s = pathOf(pts, THREE.Shape); holes.forEach((h) => s.holes.push(pathOf(h, THREE.Path)));
  return new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0);
}
/** A profile in (z, y) extruded along x. */
function prismX(pts, x0, x1, holes = []) {
  const g = prismZ(pts, x0, x1, holes), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = p.getX(i); p.setX(i, p.getZ(i)); p.setZ(i, a); }
  return g;
}
const rect = (u0, u1, y0, y1) => [[u0, y0], [u1, y0], [u1, y1], [u0, y1]];

// ---- materials: board grooves in the cabin's own frame, then the scan ------------------------------------------
function grooves(period, depth, along) {          // along: 'boards' (u from the wall's facing) or 'z' (roof seams)
  return (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj; varying vec3 vObjN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position; vObjN = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vObj; varying vec3 vObjN;
      float gHash(float n){ return fract(sin(n * 91.345) * 47453.53); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { float u = ${along === 'z' ? 'vObj.z' : '(abs(vObjN.x) > 0.5 ? vObj.z : vObj.x)'} / ${period.toFixed(3)};
        float x = fract(u), d = min(x, 1.0 - x), aw = fwidth(u);
        float g = 1.0 - smoothstep(0.045, 0.045 + aw * 1.5, d);
        diffuseColor.rgb *= (1.0 - ${depth.toFixed(2)} * g) * (0.95 + 0.1 * gHash(floor(u))); }`);
  };
}
function cabinMats(S, scan) {
  const std = (o) => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o });
  return {
    clad: scanMaterial(std({ color: S.clad, roughness: 0.86 }), scan, grooves(0.13, 0.38, 'boards')),
    roof: scanMaterial(std({ color: S.roof, roughness: 0.5, metalness: 0.35 }), scan, grooves(0.5, 0.3, 'z')),
    metal: scanMaterial(std({ color: '#1b1b1c', roughness: 0.42, metalness: 0.6 }), scan),
    glass: scanMaterial(std({ color: '#26302f', roughness: 0.1, metalness: 0, envMapIntensity: 1.6 }), scan),
    wood: scanMaterial(std({ color: '#b98656', roughness: 0.72 }), scan),
    oak: scanMaterial(std({ color: '#8a5a32', roughness: 0.6 }), scan),
    dark: scanMaterial(std({ color: '#2c2b29', roughness: 0.9 }), scan),
  };
}

// ---- one cabin --------------------------------------------------------------------------------------------------
function buildCabin(S) {
  const { W, L, HE, pitch } = S, ru = (lx) => HE + (W / 2 - Math.abs(lx - W / 2)) * pitch, RU = ru(W / 2), RIDGE = RU + 0.3;
  const parts = { clad: [], roof: [], metal: [], glass: [], wood: [], oak: [], dark: [] };
  const add = (kind, g) => parts[kind].push(finish(g));
  // plinth and floor
  add('dark', box(0.15, W - 0.15, 0, Y0, 0.15, L - 0.15));
  add('dark', box(0, W, Y0, FFL, 0, L));
  // back gable, with its windows
  add('clad', prismZ([[0, FFL], [W, FFL], [W, HE], [W / 2, RU], [0, HE]], 0, T, S.win.back.map((w) => rect(...w))));
  // the long walls, with the windows from the plan (an A-frame's knee walls have none)
  for (const [side, x0] of [['left', 0], ['right', W - T]]) add('clad', prismX(rect(T, L - 0.18, FFL, HE), x0, x0 + T, S.win[side].map((w) => rect(...w))));
  // windows: a frame and a pane in each opening
  const glaze = (side, u0, u1, y0, y1) => {
    const f = 0.05;
    if (side === 'back') { add('metal', box(u0, u1, y0, y1, 0.09, 0.15)); add('glass', box(u0 + f, u1 - f, y0 + f, y1 - f, 0.04, 0.09)); return; }
    const xi = side === 'left' ? 0.09 : W - 0.15;
    add('metal', box(xi, xi + 0.06, y0, y1, u0, u1)); add('glass', box(side === 'left' ? 0.04 : W - 0.09, side === 'left' ? 0.09 : W - 0.04, y0 + f, y1 - f, u0 + f, u1 - f));
  };
  for (const side of ['back', 'left', 'right']) for (const w of S.win[side]) glaze(side, ...w);
  // the glazed gable: a pane to the roof line, mullions, a transom, and an oak door
  const zg = L - 0.18;
  add('glass', prismZ([[0.1, FFL], [W - 0.1, FFL], [W - 0.1, HE], [W / 2, RU - 0.08], [0.1, HE]], zg - 0.03, zg));
  const mull = (x) => add('metal', box(x - 0.035, x + 0.035, FFL, ru(x) - 0.02, zg - 0.08, zg + 0.02));
  for (let i = 0; i <= 4; i++) mull(0.06 + (W - 0.12) * i / 4);
  add('metal', box(0.06, W - 0.06, FFL + 2.3, FFL + 2.37, zg - 0.08, zg + 0.02));
  add('oak', box(S.door[0], S.door[1], FFL, FFL + 2.1, zg - 0.06, zg + 0.03));
  add('metal', box(S.door[1] - 0.16, S.door[1] - 0.12, FFL + 0.9, FFL + 1.25, zg + 0.03, zg + 0.07));
  // the roof: two slabs from the eaves to the ridge, on past the glass to cover the porch
  const t = 0.24 / Math.cos(Math.atan(pitch)), zb = -0.3, zf = L + PORCH + 0.08;
  add('roof', prismZ([[-OV, ru(0) - OV * pitch], [W / 2, RU], [W / 2, RU + t], [-OV, ru(0) - OV * pitch + t]], zb, zf));
  add('roof', prismZ([[W + OV, ru(W) - OV * pitch], [W / 2, RU], [W / 2, RU + t], [W + OV, ru(W) - OV * pitch + t]], zb, zf));
  add('metal', box(W / 2 - 0.09, W / 2 + 0.09, RU + t - 0.04, RU + t + 0.05, zb, zf));
  // a black flue with a cap, 1 m over the ridge (the reason the scan runs to the ridge + 1.3)
  const fx = W * 0.72, fz = L * 0.42;
  add('metal', new THREE.CylinderGeometry(0.11, 0.11, RIDGE + 1.0 - ru(fx), 14).translate(fx, (ru(fx) + RIDGE + 1.0) / 2, fz));
  add('metal', new THREE.CylinderGeometry(0.2, 0.2, 0.08, 14).translate(fx, RIDGE + 1.05, fz));
  // porch posts under the roof's front corners
  for (const x of [0.12, W - 0.12]) add('metal', box(x - 0.06, x + 0.06, FFL, ru(x) - 0.02, zf - 0.32, zf - 0.2));
  // the deck: boards across, on two bearers, and two steps down from it
  for (const [x0, x1, z0, z1] of S.deck) {
    const across = x1 - x0 >= z1 - z0;
    add('dark', box(x0 + 0.1, x1 - 0.1, 0.06, FFL - 0.06, z0 + 0.2, z0 + 0.3)); add('dark', box(x0 + 0.1, x1 - 0.1, 0.06, FFL - 0.06, z1 - 0.3, z1 - 0.2));
    const n = Math.floor((across ? z1 - z0 : x1 - x0) / 0.15);
    for (let i = 0; i < n; i++) {
      const a = i * 0.15, b = a + 0.135;
      add('wood', across ? box(x0, x1, FFL - 0.06, FFL - 0.02, z0 + a, z0 + b) : box(x0 + a, x0 + b, FFL - 0.06, FFL - 0.02, z0, z1));
    }
  }
  const zs = S.deck[0][3], sx = (S.door[0] + S.door[1]) / 2;
  add('wood', box(sx - 0.8, sx + 0.8, 0.12, 0.25, zs, zs + 0.34)); add('wood', box(sx - 0.8, sx + 0.8, 0, 0.12, zs + 0.34, zs + 0.68));
  const out = {};
  for (const k of Object.keys(parts)) if (parts[k].length) out[k] = mergeGeometries(parts[k]).translate(S.ox, 0, S.oz);
  return { geoms: out, ridge: RIDGE };
}

// ---- paper: the four quarter sheets, the walls and their drawings ------------------------------------------------
const PXM = 64;                                             // pixels per metre on the sheets
function sheetCanvas(w, h, clear = false) {
  const cv = document.createElement('canvas'); cv.width = Math.round(w * PXM); cv.height = Math.round(h * PXM);
  const c = cv.getContext('2d'); c.scale(PXM, PXM);
  if (!clear) { c.fillStyle = PAL.paper; c.fillRect(0, 0, w, h); }
  return { cv, c };
}
const tex = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const caps = (c, size, text, x, y, color = PAL.ink2, track = 0.18, weight = 500) => {
  c.save(); c.fillStyle = color; c.font = `${weight} ${size}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  c.letterSpacing = `${(size * track).toFixed(3)}px`; c.fillText(text.toUpperCase(), x, y); c.restore();
};
/** The base of a quarter sheet: border, title block, north arrow. Front-position metres, x across, z down the sheet. */
function sheetBase(c, title, sub, num) {
  c.strokeStyle = 'rgba(23,22,21,.55)'; c.lineWidth = 0.025; c.strokeRect(0.35, 0.35, A - 0.7, B - 0.7);
  c.lineWidth = 0.012; c.strokeRect(0.5, 0.5, A - 1.0, B - 1.0);
  c.strokeStyle = PAL.red; c.lineWidth = 0.03; c.beginPath(); c.moveTo(0.5, B - 2.2); c.lineTo(5.6, B - 2.2); c.stroke();
  caps(c, 0.42, num, 0.75, B - 1.45, PAL.red, 0.12, 600);
  caps(c, 0.42, title, 1.55, B - 1.45, PAL.ink, 0.16, 600);
  caps(c, 0.3, sub, 0.75, B - 0.92, PAL.ink2, 0.2, 500);
}
function planInk(c, S) {
  const { W, L, ox, oz } = S;
  c.save(); c.translate(ox, oz);
  c.fillStyle = 'rgba(23,22,21,.82)';
  c.fillRect(0, 0, W, T); c.fillRect(0, 0, T, L - 0.18); c.fillRect(W - T, 0, T, L - 0.18);
  c.strokeStyle = PAL.ink; c.lineWidth = 0.03; c.strokeRect(0, 0, W, L);
  c.lineWidth = 0.015; c.beginPath(); c.moveTo(0, L - 0.18); c.lineTo(W, L - 0.18); c.stroke();
  // a partition or two and the door's swing
  c.beginPath(); c.moveTo(T, L * 0.36); c.lineTo(W * 0.62, L * 0.36); c.moveTo(W * 0.62, T); c.lineTo(W * 0.62, L * 0.36); c.stroke();
  c.beginPath(); c.arc(S.door[0], L - 0.18, S.door[1] - S.door[0], -Math.PI / 2, 0); c.stroke();
  // the deck's boards
  c.strokeStyle = 'rgba(23,22,21,.45)'; c.lineWidth = 0.01;
  for (const [x0, x1, z0, z1] of S.deck) { c.strokeRect(x0, z0, x1 - x0, z1 - z0); for (let z = z0 + 0.3; z < z1; z += 0.3) { c.beginPath(); c.moveTo(x0, z); c.lineTo(x1, z); c.stroke(); } }
  // dimensions in red
  c.strokeStyle = PAL.red; c.fillStyle = PAL.red; c.lineWidth = 0.014;
  c.beginPath(); c.moveTo(0, -0.7); c.lineTo(W, -0.7); c.moveTo(0, -0.85); c.lineTo(0, -0.55); c.moveTo(W, -0.85); c.lineTo(W, -0.55); c.stroke();
  caps(c, 0.28, `${Math.round(W * 1000)}`, W / 2 - 0.45, -0.85, PAL.red, 0.1, 500);
  c.restore();
}
function trees2d(c, list) {
  c.strokeStyle = 'rgba(23,22,21,.5)'; c.lineWidth = 0.014;
  for (const [x, z, h] of list) { c.beginPath(); c.arc(x, z, 0.35 + h * 0.06, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.arc(x, z, 0.05, 0, Math.PI * 2); c.stroke(); }
}
function forestSheet(c) {
  c.save(); c.fillStyle = PAL.ink; c.font = '300 1.25px Barlow, "Helvetica Neue", Arial, sans-serif'; c.letterSpacing = '-0.02px';
  c.fillText('One way of building.', 0.9, 6.1); c.restore();
  caps(c, 0.32, 'Ferrow 30 · 50 · 80 · sleeps two to eight', 0.95, 7.0, PAL.ink2, 0.2);
  let x = 0.95;
  for (const key of ['m30', 'm50', 'm80']) {           // the three footprints at one scale
    const S = SPECS[key], k = 0.32;
    c.strokeStyle = PAL.ink; c.lineWidth = 0.02; c.strokeRect(x, 8.0, S.W * k, S.L * k);
    c.fillStyle = 'rgba(23,22,21,.12)'; c.fillRect(x, 8.0, S.W * k, S.L * k);
    caps(c, 0.3, S.name, x, 8.0 + S.L * k + 0.55, PAL.ink, 0.16, 600);
    x += Math.max(S.W * k, 1.9) + 1.3;
  }
}
/** The elevations on the walls, outlines only: a cabin's gable or its long side, at its real place on the wall. */
function elevation(c, S, u0, view, groundY) {
  const { W, L, HE, pitch } = S, ru = (lx) => HE + (W / 2 - Math.abs(lx - W / 2)) * pitch, gy = (y) => groundY - y;
  c.strokeStyle = PAL.ink; c.lineWidth = 0.035; c.lineJoin = 'round';
  c.beginPath();
  if (view === 'gable') {
    c.moveTo(u0 - OV, gy(ru(0) - OV * pitch)); c.lineTo(u0 + W / 2, gy(ru(W / 2) + 0.24)); c.lineTo(u0 + W + OV, gy(ru(W) - OV * pitch));
    c.moveTo(u0, gy(FFL)); c.lineTo(u0, gy(HE)); c.moveTo(u0 + W, gy(FFL)); c.lineTo(u0 + W, gy(HE));
    c.moveTo(u0 - 1.2, gy(FFL)); c.lineTo(u0 + W + 1.2, gy(FFL));
    for (let i = 0; i <= 4; i++) { const x = 0.06 + (W - 0.12) * i / 4; c.moveTo(u0 + x, gy(FFL)); c.lineTo(u0 + x, gy(ru(x) - 0.05)); }
  } else {
    c.moveTo(u0 - 0.3, gy(HE + 0.1)); c.lineTo(u0 + L + PORCH, gy(HE + 0.1)); c.lineTo(u0 + L + PORCH, gy(ru(W / 2) + 0.24)); c.lineTo(u0 - 0.3, gy(ru(W / 2) + 0.24)); c.closePath();
    c.moveTo(u0, gy(FFL)); c.lineTo(u0 + L, gy(FFL)); c.lineTo(u0 + L, gy(HE)); c.moveTo(u0, gy(FFL)); c.lineTo(u0, gy(HE));
    for (const [a, b, s, h] of S.win.left) c.rect(u0 + a, gy(h), b - a, h - s);
  }
  c.stroke();
  c.strokeStyle = PAL.red; c.lineWidth = 0.016; c.setLineDash([0.18, 0.12]);
  c.beginPath(); c.moveTo(u0 - 1.4, gy(ru(W / 2) + 0.3)); c.lineTo(u0 + (view === 'gable' ? W : L) + 1.4, gy(ru(W / 2) + 0.3)); c.stroke(); c.setLineDash([]);
}

function wallSheet(w, title, num, draw, clear = false) {
  const { cv, c } = sheetCanvas(w, H, clear);
  if (!clear) {
    c.strokeStyle = 'rgba(23,22,21,.4)'; c.lineWidth = 0.02; c.strokeRect(0.35, 0.35, w - 0.7, H - 0.7);
  }
  caps(c, 0.42, num, 0.8, 1.25, PAL.red, 0.12, 600); caps(c, 0.42, title, 1.65, 1.25, PAL.ink, 0.16, 600);
  draw(c);
  return cv;
}

/** The scene's maquette. Returns the groups, each cabin's scan state and the paper's moving parts. */
export function buildMaquette() {
  const root = new THREE.Group(); root.name = 'maquette';
  const cabins = {};
  for (const key of ORDER) {
    const S = SPECS[key], { pivot, inner } = quarter(S.turn);
    pivot.name = `cabin-${key.slice(1)}`;
    const scan = { value: key === 'm50' ? 9e3 : -1 }, mats = cabinMats(S, scan), depth = scanDepthMaterial(scan);
    const { geoms, ridge } = buildCabin(S);
    const meshes = [];
    for (const [kind, g] of Object.entries(geoms)) {
      const m = new THREE.Mesh(g, mats[kind]); m.castShadow = kind !== 'glass'; m.receiveShadow = true; m.customDepthMaterial = depth;
      m.userData = { cabin: key, kind }; inner.add(m); meshes.push(m);
    }
    root.add(pivot);
    // the world box round the cabin, its decks and steps: the scan plane's size and the X-ray's footprint
    const xs = [], zs = [];
    for (const [lx, lz] of [[-1.8, -0.4], [S.W + 0.8, -0.4], [-1.8, S.L + PORCH + APRON + 0.9], [S.W + 0.8, S.L + PORCH + APRON + 0.9]]) {
      const p = new THREE.Vector3(S.ox + lx, 0, S.oz + lz).sub(CORNER).applyAxisAngle(new THREE.Vector3(0, 1, 0), S.turn).add(CORNER);
      xs.push(p.x); zs.push(p.z);
    }
    const bx = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)];
    const plane = scanPlane(bx[2] - bx[0], bx[3] - bx[1], PAL.red);
    plane.position.set((bx[0] + bx[2]) / 2, 0, (bx[1] + bx[3]) / 2); root.add(plane);
    cabins[key] = { S, pivot, inner, meshes, scan, depth, plane, box: bx, ridge, top: ridge + 1.3, centre: new THREE.Vector3((bx[0] + bx[2]) / 2, 0, (bx[1] + bx[3]) / 2) };
  }

  // the four quarter sheets: the 50's, and the same sheet turned for the 80, the trees and the 30
  const sheets = {};
  const up = new THREE.Vector3(0, 1, 0);
  for (const key of ['m50', 'm80', 'forest', 'm30']) {
    const { pivot, inner } = quarter(TURN[key]); root.add(pivot);
    const { cv, c } = sheetCanvas(A, B);
    if (key === 'forest') { sheetBase(c, 'Three cabins', 'Sheet 04 / 04 · scale 1:50', '04'); forestSheet(c); trees2d(c, TREES.forest); }
    else { const S = SPECS[key]; sheetBase(c, `Plan · ${S.name}`, `${key === 'm50' ? 'Sheet 03' : 'Sheet 03 turned'} · scale 1:50`, '03'); trees2d(c, TREES[key]); }
    const geo = new THREE.PlaneGeometry(A, B), mat = new THREE.MeshStandardMaterial({ map: tex(cv), color: PAPER_TINT, roughness: 0.95, envMapIntensity: 0.4 });
    const mesh = new THREE.Mesh(geo, mat); mesh.rotation.x = -Math.PI / 2; mesh.position.set(A / 2, 0.004, B / 2); mesh.receiveShadow = true; inner.add(mesh);
    let ink = null, wipe = null;
    if (SPECS[key]) {
      const ic = sheetCanvas(A, B, true); planInk(ic.c, SPECS[key]);
      // the plan draws in along the cabin, from its back to its steps: a clipping plane across the cabin's length
      const dirZ = new THREE.Vector3(0, 0, 1).applyAxisAngle(up, TURN[key]);
      wipe = new THREE.Plane(dirZ.clone().negate(), 0);
      ink = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex(ic.cv), color: PAPER_TINT, transparent: true, depthWrite: false, roughness: 0.95, envMapIntensity: 0.4,
        polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, clippingPlanes: key === 'm50' ? [] : [wipe] }));
      ink.rotation.x = -Math.PI / 2; ink.position.set(A / 2, 0.008, B / 2); ink.receiveShadow = true; ink.renderOrder = 2; inner.add(ink);
      sheets[key] = { mesh, ink, wipe, dirZ, offset: dirZ.dot(CORNER) };
    }
  }

  // the walls: the elevation along x at z = 0, the section along z at x = A, paper both sides
  const wallMat = new THREE.MeshStandardMaterial({ color: WALL_TINT, roughness: 0.95, envMapIntensity: 0.4 });
  const elev = new THREE.Mesh(new THREE.BoxGeometry(A, H, 0.05).translate(A / 2, H / 2, -0.025), wallMat);
  const sect = new THREE.Mesh(new THREE.BoxGeometry(0.05, H, B).translate(A + 0.025, H / 2, B / 2), wallMat);
  for (const w of [elev, sect]) { w.castShadow = w.receiveShadow = true; w.userData.wall = true; w.name = 'wall'; root.add(w); }
  const drawing = (cv, transparent = false, clip = null) => new THREE.MeshStandardMaterial({ map: tex(cv), color: WALL_TINT, roughness: 0.95, envMapIntensity: 0.4, transparent, depthWrite: !transparent,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, clippingPlanes: clip ? [clip] : [] });
  const S50 = SPECS.m50, S80 = SPECS.m80, S30 = SPECS.m30;
  // fronts (the 50's side): its front elevation and its long section, where the 50 stands
  const fElev = new THREE.Mesh(new THREE.PlaneGeometry(A, H), drawing(wallSheet(A, 'Front elevation', '01', (c) => elevation(c, S50, S50.ox, 'gable', H))));
  fElev.position.set(A / 2, H / 2, 0.006);
  const fSect = new THREE.Mesh(new THREE.PlaneGeometry(B, H), drawing(wallSheet(B, 'Long section', '02', (c) => elevation(c, S50, S50.oz, 'side', H))));
  fSect.position.set(A - 0.006, H / 2, B / 2); fSect.rotation.y = -Math.PI / 2;
  // backs: the 80's elevation on the section wall, the 30's on the elevation wall, drawn in from the ground up with
  // each cabin's scan (a clipping plane at y = k * (H + 0.1))
  const cut80 = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), cut30 = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  // the 80 turned +90 stands with its back to the section wall, its width along world z from A - ox - W to A - ox.
  // Seen from +x the sheet's u runs from z = B down to 0, so its gable starts at u = B - (A - ox).
  const bSect = new THREE.Mesh(new THREE.PlaneGeometry(B, H), drawing(wallSheet(B, 'Front elevation · Ferrow 80', '01', (c) => elevation(c, S80, B - A + S80.ox, 'gable', H), true), true, cut80));
  bSect.position.set(A + 0.056, H / 2, B / 2); bSect.rotation.y = Math.PI / 2;
  // the 30 turned -90 has the elevation wall at its side, its long side along world x from A - oz (the back) down to
  // A - oz - L (the glass). Seen from -z the sheet's u runs from x = A down to 0, so u = the 30's own z.
  const bElev = new THREE.Mesh(new THREE.PlaneGeometry(A, H), drawing(wallSheet(A, 'Side elevation · Ferrow 30', '02', (c) => elevation(c, S30, S30.oz, 'side', H), true), true, cut30));
  bElev.position.set(A / 2, H / 2, -0.056); bElev.rotation.y = Math.PI;           // seen from -z: u runs from x = A down to 0
  for (const m of [fElev, fSect, bSect, bElev]) { m.receiveShadow = true; m.renderOrder = 2; root.add(m); }
  bSect.visible = bElev.visible = false;

  // the trees: model trees, a pine (three cones) and a birch, instanced, each grown in with its quarter
  // model trees, the kind an architect's maquette has: smooth stacked cones for a pine, a white stem and a soft crown
  // for a birch (Sam turned low-poly trees down on Ferrow as "polygon")
  const pine = mergeGeometries([
    colour(new THREE.CylinderGeometry(0.011, 0.015, 0.24, 10).translate(0, 0.12, 0), '#4a3a2c'),
    colour(new THREE.ConeGeometry(0.105, 0.42, 24, 1, true).translate(0, 0.33, 0), '#2a4230'),
    colour(new THREE.ConeGeometry(0.088, 0.38, 24, 1, true).translate(0, 0.52, 0), '#2f4934'),
    colour(new THREE.ConeGeometry(0.07, 0.34, 24, 1, true).translate(0, 0.7, 0), '#34503a'),
    colour(new THREE.ConeGeometry(0.048, 0.28, 24, 1, true).translate(0, 0.86, 0), '#3a5740'),
  ]);
  const birch = mergeGeometries([
    colour(new THREE.CylinderGeometry(0.009, 0.013, 0.8, 10).translate(0, 0.4, 0), '#e4dfd3'),
    colour(new THREE.CapsuleGeometry(0.075, 0.3, 8, 18).translate(0, 0.7, 0), '#9aab76'),
    colour(new THREE.IcosahedronGeometry(0.062, 3).translate(0.045, 0.62, 0.02), '#93a470'),
  ]);
  const treeMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide });
  const list = [];
  for (const grp of ['m50', 'm80', 'forest', 'm30']) TREES[grp].forEach(([x, z, h, kind], rank) => {
    const p = new THREE.Vector3(x, 0, z).sub(CORNER).applyAxisAngle(up, TURN[grp]).add(CORNER);
    list.push({ p, h, kind, grp, rank, n: TREES[grp].length });
  });
  const inst = {};
  for (const kind of ['pine', 'birch']) {
    const these = list.filter((t) => t.kind === kind);
    const im = new THREE.InstancedMesh(kind === 'pine' ? pine : birch, treeMat, these.length);
    im.castShadow = im.receiveShadow = true; im.frustumCulled = false; im.userData.trees = these; root.add(im); inst[kind] = im;
  }
  const _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _q = new THREE.Quaternion();
  const growTrees = (grow) => {                       // grow(t) -> 0..1.1
    for (const im of Object.values(inst)) {
      im.userData.trees.forEach((t, i) => { const g = Math.max(1e-4, grow(t)); _s.setScalar(t.h * g); _m.compose(t.p, _q, _s); im.setMatrixAt(i, _m); });
      im.instanceMatrix.needsUpdate = true;
    }
  };

  // the cutting mat under the sheet
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), new THREE.MeshStandardMaterial({ map: matTexture(), roughness: 0.92, envMapIntensity: 0.25 }));
  mat.rotation.x = -Math.PI / 2; mat.position.set(A, -0.01, 0); mat.receiveShadow = true; root.add(mat);

  return { root, cabins, sheets, walls: { elev, sect }, backs: { m80: { mesh: bSect, cut: cut80 }, m30: { mesh: bElev, cut: cut30 } }, growTrees, trees: inst };
}

function colour(g, hex) {
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv');
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
function matTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 320; const c = cv.getContext('2d');
  c.fillStyle = '#22251f'; c.fillRect(0, 0, 320, 320);
  for (let i = 0; i <= 5; i++) { const x = i * 64 + 0.5; c.strokeStyle = i % 5 === 0 ? 'rgba(236,232,221,.14)' : 'rgba(236,232,221,.06)'; c.lineWidth = i % 5 === 0 ? 1.6 : 1;
    c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 320); c.moveTo(0, x); c.lineTo(320, x); c.stroke(); }
  const t = tex(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(48, 48); return t;   // a 5 m tile, a line every metre
}
