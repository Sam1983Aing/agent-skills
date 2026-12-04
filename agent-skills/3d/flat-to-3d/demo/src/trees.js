// Trees that stand up out of their plan symbols when the material sweep reaches them. Low-poly on purpose: the demo
// is about the sweep reaching them, not about foliage (Ferrow's trees are needle sprays cut in a shader).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TREES } from '../../assets/cabin.js';

let seed = 1; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const tint = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };

function pine(tr) {
  seed = tr.seed * 97 + 1; const { h, r } = tr, parts = [];
  parts.push(tint(new THREE.CylinderGeometry(0.06, 0.13, h * 0.42, 7).translate(0, h * 0.21, 0), '#5b4636'));
  const n = 8;
  for (let i = 0; i < n; i++) {   // whorls, each a cone that droops past the one under it
    const t = i / (n - 1), y = h * (0.17 + 0.66 * t), rr = r * Math.pow(1 - t * 0.86, 0.9) * (0.88 + rnd() * 0.22), hh = h * (0.24 - 0.09 * t);
    const g = new THREE.ConeGeometry(rr, hh, 8, 1).translate((rnd() - 0.5) * 0.08, y + hh / 2, (rnd() - 0.5) * 0.08); g.rotateY(rnd() * 3);
    parts.push(tint(g.toNonIndexed(), ['#2c4430', '#33503a', '#2f4934'][i % 3]));
  }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)));
}
function birch(tr) {
  seed = tr.seed * 89 + 5; const { h, r } = tr, parts = [];
  parts.push(tint(new THREE.CylinderGeometry(0.04, 0.09, h * 0.9, 7).translate(0, h * 0.45, 0).toNonIndexed(), '#ebe7dd'));
  for (let i = 0; i < 9; i++) {   // a loose, tall crown of small leaf clusters, mostly green with a little gold
    const a = rnd() * 6.28, y = h * (0.42 + 0.5 * (i / 8)) + (rnd() - 0.5) * 0.3, d = r * (0.55 - 0.35 * (i / 8)) * (0.4 + rnd() * 0.6);
    const g = new THREE.IcosahedronGeometry(r * (0.3 + rnd() * 0.16) * (1 - 0.35 * (i / 8)), 0);
    g.scale(1, 1.25, 1).translate(Math.cos(a) * d, y, Math.sin(a) * d);
    parts.push(tint(g, rnd() < 0.2 ? '#b3a35a' : ['#7f9150', '#8c9c58', '#74874a'][i % 3]));
  }
  return mergeGeometries(parts);
}

export function buildTrees() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true });
  return TREES.map((tr) => {
    const g = tr.kind === 'pine' ? pine(tr) : birch(tr); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.position.set(tr.x, 0, tr.z); m.castShadow = true; m.receiveShadow = true; m.visible = false;
    m.userData.tree = tr;
    return m;
  });
}
// Ferrow's overshoot when a tree stands up (main.js backOut, c = 1.4)
export const backOut = (t) => { const c = 1.4; t = Math.min(Math.max(t, 0), 1); return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
