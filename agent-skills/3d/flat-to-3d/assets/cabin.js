// A small procedural cabin for the demo, in metres: a gable box with a window band, a door, a porch deck, a chimney,
// exposed collars and rafter tails. Every part is a closed solid (a box or an extruded outline), so a cut through it
// can show its far faces as a filled section, and the plan, elevation and section are rendered from these same solids.
// Ferrow's Ferrow 50 is 2,300 lines of parts. This is the same idea at the size of a demo.
import * as THREE from 'three';

// The sheet folded into a corner: the plan A x B on the floor (y = 0), the elevation A x H on the back wall (z = 0),
// the section B x H on the right wall (x = A). They meet at (A, 0, 0).
export const SHEET = { A: 12, B: 14, H: 8 };
const x0 = 4.2, z0 = 2.2, W = 4.8, L = 7.2, T = 0.22, FFL = 0.45, HE = 2.75, OVH = 0.45, ROOF_T = 0.26;
const Rx = x0 + W / 2, V = ROOF_T * Math.SQRT2, ridgeU = HE + W / 2, zf = z0 + L, zd = zf + 1.8;
const CH = { x0: x0 + 3.14, x1: x0 + 3.56, z0: z0 + 3.16, z1: z0 + 3.58, top: 5.85 };
export const CAB = { x0, z0, W, L, T, FFL, HE, OVH, Rx, ridgeTop: ridgeU + V, ridgeU, zf, zd, chimney: CH,
  // where the drawings cut the model: the plan 1.2 m above the floor, the long section just short of the ridge
  cutPlan: FFL + 1.2, cutSec: Rx - 0.25, partition: z0 + 2.9 };
// The materials, by kind. Shell parts show a filled cut. Pens: 0 heavy (the shell), 1 medium, 2 fine.
export const KIND = { CHAR: 'char', ROOF: 'roof', OAK: 'oak', DECK: 'deck', GLASS: 'glass', STEEL: 'steel', PLINTH: 'plinth', SPRUCE: 'spruce', LINEN: 'linen' };

const box = (a0, a1, b0, b1, c0, c1) => { const g = new THREE.BoxGeometry(a1 - a0, b1 - b0, c1 - c0); g.translate((a0 + a1) / 2, (b0 + b1) / 2, (c0 + c1) / 2); return g; };
const rect = (a0, a1, b0, b1) => [[a0, b0], [a1, b0], [a1, b1], [a0, b1]];
function shape(pts, holes = []) {
  const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(p[0], p[1])));
  for (const h of holes) s.holes.push(new THREE.Path(h.map((p) => new THREE.Vector2(p[0], p[1]))));
  return s;
}
// an outline drawn in (x, y), extruded along z
function prismZ(pts, za, zb, holes = []) {
  const g = new THREE.ExtrudeGeometry(shape(pts, holes), { depth: zb - za, bevelEnabled: false, curveSegments: 1 });
  g.translate(0, 0, za); return g;
}
// an outline drawn in (z, y), extruded along x (built in (-z, y) and turned a quarter, so the winding stays outward)
function prismX(pts, xa, xb, holes = []) {
  const flip = (p) => [-p[0], p[1]];
  const g = new THREE.ExtrudeGeometry(shape(pts.map(flip), holes.map((h) => h.map(flip))), { depth: xb - xa, bevelEnabled: false, curveSegments: 1 });
  g.rotateY(Math.PI / 2); g.translate(xa, 0, 0); return g;
}

export function buildCabin() {
  const parts = [];
  const add = (name, geo, kind, shell = true, pen = 1) => { const g = geo.index ? geo.toNonIndexed() : geo; g.computeVertexNormals(); parts.push({ name, geo: g, kind, shell, pen }); };
  const yb = FFL - 0.12;                          // the walls stand on the floor slab's edge

  // walls: the gables carry the openings in (x, y), the long walls in (z, y)
  // the gable stops 2 cm under the roof: coplanar with the roof's underside, a cut through it z-fights instead of filling
  const gable = [[x0, yb], [x0 + W, yb], [x0 + W, HE - 0.02], [Rx, ridgeU - 0.02], [x0, HE - 0.02]];
  add('back gable', prismZ(gable, z0, z0 + T, [rect(x0 + 1.6, x0 + 3.2, FFL + 0.9, FFL + 1.9)]), KIND.CHAR, true, 0);
  add('front gable', prismZ(gable, zf - T, zf, [rect(x0 + 1.0, x0 + 2.0, FFL, FFL + 2.15), rect(x0 + 2.6, x0 + 3.9, FFL + 0.5, FFL + 2.15)]), KIND.CHAR, true, 0);
  add('left wall', prismX(rect(z0 + T, zf - T, yb, HE + T), x0, x0 + T, [rect(z0 + 3.0, z0 + 6.4, FFL + 0.85, FFL + 1.95)]), KIND.CHAR, true, 0);
  add('right wall', prismX(rect(z0 + T, zf - T, yb, HE + T), x0 + W - T, x0 + W, [rect(z0 + 5.0, z0 + 6.4, FFL + 1.0, FFL + 1.9)]), KIND.CHAR, true, 0);
  // roof: one chevron, 45 degrees, 0.45 m past every wall
  add('roof', prismZ([[x0 - OVH, HE - OVH], [Rx, ridgeU], [x0 + W + OVH, HE - OVH], [x0 + W + OVH, HE - OVH + V], [Rx, ridgeU + V], [x0 - OVH, HE - OVH + V]], z0 - OVH, zf + OVH), KIND.ROOF, true, 0);
  // rafter tails under both eaves, every 0.6 m
  for (let z = z0 - 0.3; z <= zf + 0.31; z += 0.6) {
    const e = 0.005, a = OVH - 0.04;
    add('rafter tail', prismZ([[x0 - a, HE - a - 0.16 - e], [x0, HE - 0.16 - e], [x0, HE - e], [x0 - a, HE - a - e]], z - 0.035, z + 0.035), KIND.OAK, true, 2);
    add('rafter tail', prismZ([[x0 + W, HE - 0.16 - e], [x0 + W + a, HE - a - 0.16 - e], [x0 + W + a, HE - a - e], [x0 + W, HE - e]], z - 0.035, z + 0.035), KIND.OAK, true, 2);
  }
  // inside: collars and a ridge beam under the vault
  for (const zc of [z0 + 1.6, z0 + 4.0, z0 + 6.2]) add('collar', box(x0 + 1.16, x0 + 3.64, 3.72, 3.88, zc - 0.04, zc + 0.04), KIND.OAK, true, 2);
  add('ridge beam', box(Rx - 0.09, Rx + 0.09, ridgeU - 0.42, ridgeU - 0.1, z0 + T, zf - T), KIND.OAK, true, 2);
  // base, floor, partition
  add('plinth', box(x0 + 0.15, x0 + W - 0.15, 0, yb, z0 + 0.15, zf - 0.15), KIND.PLINTH, true, 1);
  add('floor', box(x0 + T, x0 + W - T, yb, FFL, z0 + T, zf - T), KIND.DECK, true, 2);
  const pz0 = z0 + 2.9, pz1 = pz0 + 0.12, ptop = HE + 0.35;
  add('partition', box(x0 + T, x0 + 3.3, FFL, ptop, pz0, pz1), KIND.SPRUCE, true, 1);
  add('partition', box(x0 + 4.2, x0 + W - T, FFL, ptop, pz0, pz1), KIND.SPRUCE, true, 1);
  add('partition', box(x0 + 3.3, x0 + 4.2, FFL + 2.05, ptop, pz0, pz1), KIND.SPRUCE, true, 1);
  // door, glass, mullions
  add('door', box(x0 + 1.0, x0 + 2.0, FFL, FFL + 2.15, zf - T / 2 - 0.025, zf - T / 2 + 0.025), KIND.OAK, false, 1);
  add('front window', box(x0 + 2.6, x0 + 3.9, FFL + 0.5, FFL + 2.15, zf - T / 2 - 0.01, zf - T / 2 + 0.01), KIND.GLASS, false, 2);
  add('mullion', box(x0 + 3.22, x0 + 3.28, FFL + 0.5, FFL + 2.15, zf - T / 2 - 0.03, zf - T / 2 + 0.03), KIND.OAK, false, 2);
  add('window band', box(x0 + T / 2 - 0.01, x0 + T / 2 + 0.01, FFL + 0.85, FFL + 1.95, z0 + 3.0, z0 + 6.4), KIND.GLASS, false, 2);
  for (const zm of [z0 + 3.85, z0 + 4.7, z0 + 5.55]) add('mullion', box(x0 + T / 2 - 0.03, x0 + T / 2 + 0.03, FFL + 0.85, FFL + 1.95, zm - 0.03, zm + 0.03), KIND.OAK, false, 2);
  add('back window', box(x0 + 1.6, x0 + 3.2, FFL + 0.9, FFL + 1.9, z0 + T / 2 - 0.01, z0 + T / 2 + 0.01), KIND.GLASS, false, 2);
  add('kitchen window', box(x0 + W - T / 2 - 0.01, x0 + W - T / 2 + 0.01, FFL + 1.0, FFL + 1.9, z0 + 5.0, z0 + 6.4), KIND.GLASS, false, 2);
  // porch deck and steps
  add('deck', box(x0, x0 + W, FFL - 0.13, FFL - 0.03, zf, zd), KIND.DECK, true, 1);
  add('deck frame', box(x0 + 0.2, x0 + W - 0.2, 0, FFL - 0.13, zf + 0.1, zd - 0.15), KIND.PLINTH, true, 2);
  add('step', box(x0 + 0.75, x0 + 2.25, 0, 0.29, zd, zd + 0.3), KIND.DECK, true, 2);
  add('step', box(x0 + 0.75, x0 + 2.25, 0, 0.15, zd + 0.3, zd + 0.6), KIND.DECK, true, 2);
  // stove and chimney
  add('stove', box(CH.x0 + 0.04, CH.x1 - 0.04, FFL, FFL + 0.95, CH.z0 + 0.04, CH.z1 + 0.04), KIND.STEEL, true, 1);
  add('flue', box(x0 + 3.25, x0 + 3.45, FFL + 0.95, 4.0, z0 + 3.27, z0 + 3.47), KIND.STEEL, true, 2);
  add('chimney', box(CH.x0, CH.x1, 3.9, CH.top, CH.z0, CH.z1), KIND.STEEL, true, 1);
  add('chimney cap', box(CH.x0 - 0.05, CH.x1 + 0.05, CH.top, CH.top + 0.06, CH.z0 - 0.05, CH.z1 + 0.05), KIND.STEEL, true, 2);
  // furniture: hollow, so a cut shows its outline, not a filled block
  add('bed', box(x0 + 0.9, x0 + 2.5, FFL, FFL + 0.5, z0 + T + 0.03, z0 + T + 2.03), KIND.LINEN, false, 2);
  add('counter', box(x0 + W - T - 0.62, x0 + W - T, FFL, FFL + 0.86, z0 + 4.9, z0 + 6.9), KIND.SPRUCE, false, 2);
  add('worktop', box(x0 + W - T - 0.64, x0 + W - T, FFL + 0.86, FFL + 0.9, z0 + 4.88, z0 + 6.92), KIND.OAK, false, 2);
  add('bench', box(x0 + T, x0 + T + 0.45, FFL, FFL + 0.45, z0 + 3.1, z0 + 6.3), KIND.OAK, false, 2);

  // the points the projector lines run to: eaves, ridge ends, the chimney, the deck, the window band
  const keyPoints = [
    [x0, HE, z0], [x0 + W, HE, z0], [x0, HE, zf], [x0 + W, HE, zf],
    [Rx, ridgeU + V, z0 - OVH], [Rx, ridgeU + V, zf + OVH], [(CH.x0 + CH.x1) / 2, CH.top + 0.06, (CH.z0 + CH.z1) / 2],
    [x0, FFL - 0.03, zd], [x0, FFL + 1.95, z0 + 6.4],
  ].map((p) => new THREE.Vector3(...p));

  // ink edges, three pen weights: every crease sharper than 20 degrees
  const edges = [[], [], []];
  for (const p of parts) {
    const e = new THREE.EdgesGeometry(p.geo, 20).attributes.position.array;
    for (let i = 0; i < e.length; i++) edges[p.pen].push(e[i]);
  }
  const bounds = new THREE.Box3(); parts.forEach((p) => { p.geo.computeBoundingBox(); bounds.union(p.geo.boundingBox); });
  return { parts, edges: edges.map((e) => new Float32Array(e)), keyPoints, bounds };
}

// Trees on the plan: drawn as symbols, and standing up out of them when the material sweep reaches them.
// Kept behind and beside the cabin, never between it and the camera.
export const TREES = [
  { x: 10.75, z: 1.35, h: 6.4, r: 1.0, kind: 'pine', seed: 3 },
  { x: 11.0, z: 5.9, h: 7.2, r: 0.95, kind: 'pine', seed: 8 },
  { x: 2.7, z: 0.95, h: 5.6, r: 0.9, kind: 'birch', seed: 5 },
  { x: 10.95, z: 10.3, h: 5.4, r: 0.8, kind: 'birch', seed: 13 },
  { x: 1.6, z: 3.1, h: 5.0, r: 0.85, kind: 'pine', seed: 21 },
  { x: 11.15, z: 12.7, h: 4.8, r: 0.7, kind: 'birch', seed: 34 },
];

// The cabin's outline in each drawing (for cutting the drawn trees away behind it), in drawing metres (s right, t up).
export function silhouettes() {
  const chimE = rect(CH.x0 - 0.05, CH.x1 + 0.05, 0, CH.top + 0.06);
  const elev = [[[x0 - OVH, 0], [x0 + W + OVH, 0], [x0 + W + OVH, HE - OVH + V], [Rx, ridgeU + V], [x0 - OVH, HE - OVH + V]], chimE];
  const top = ridgeU + V;
  const sec = [[[z0 - OVH, 0], [zd + 0.6, 0], [zd + 0.6, 0.15], [zd + 0.3, 0.15], [zd + 0.3, 0.29], [zd, 0.29], [zd, FFL], [zf + OVH, FFL], [zf + OVH, top], [z0 - OVH, top]], rect(CH.z0 - 0.05, CH.z1 + 0.05, 0, CH.top + 0.06)];
  return { elev, sec };
}
