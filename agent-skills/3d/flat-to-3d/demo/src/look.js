// The cabin's materials: charred larch outside, spruce inside, black steel on the roof and chimney, pale oak for the
// deck, the door and the timbers. Each one is a MeshStandardMaterial patched by the technique (flatTo3D.patchSolid),
// which adds the box test, the ink stage and the sweep. The board joints are the `hair` lines: the same line of code
// draws them in ink before the sweep, in the three drawings, and as joints in the material behind it.
import * as THREE from 'three';
import { KIND } from '../../assets/cabin.js';

const lin = (hex) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
const hash = (x) => `fract(sin((${x}) * 127.1 + 3.7) * 43758.5453)`;

export function makeMaterials(ft, CAB) {
  const { x0, z0, W, L, T } = CAB;
  const f = (v) => v.toFixed(3);
  const inside = `(p.x > ${f(x0 + T - 0.02)} && p.x < ${f(x0 + W - T + 0.02)} && p.z > ${f(z0 + T - 0.02)} && p.z < ${f(z0 + L - T + 0.02)})`;
  const along = '(abs(n.z) > abs(n.x) ? p.x : p.z)';          // the horizontal coordinate along a wall
  const SPRUCE = lin('#e2d0ad'), OAK = lin('#c49a6c');
  const looks = {
    [KIND.CHAR]: {
      color: '#332c27', roughness: 0.84,
      hair: `if (abs(n.y) > 0.5) return 0.0; return 0.5 * ftLines(${along} / 0.16);`,
      albedo: `float bc = ${along}, r = ${hash('floor(bc / 0.16)')};
        if (${inside}) diffuseColor.rgb = ${SPRUCE} * (0.93 + 0.1 * r);
        else diffuseColor.rgb *= 0.74 + 0.5 * r;
        diffuseColor.rgb *= 1.0 - 0.5 * ftLines(bc / 0.16) * step(abs(n.y), 0.5);`,
      surface: `if (${inside}) roughnessFactor = 0.72;`,
    },
    [KIND.ROOF]: {
      color: '#2c2e30', roughness: 0.42, metalness: 0.55,
      hair: 'if (n.y < 0.3) return 0.0; return 0.55 * ftLines(p.z / 0.5);',
      albedo: `float seam = ftLines(p.z / 0.5) * step(0.3, n.y);
        diffuseColor.rgb *= 1.0 + 1.4 * seam;
        if (n.y < -0.3) diffuseColor.rgb = ${inside} ? ${SPRUCE} : ${OAK} * 0.85;   // the ceiling inside, a larch soffit outside`,
      surface: 'if (n.y < -0.3) { metalnessFactor = 0.0; roughnessFactor = 0.75; }',
    },
    [KIND.OAK]: { color: '#c49a6c', roughness: 0.62, albedo: `diffuseColor.rgb *= 0.92 + 0.12 * ${hash('floor(p.x * 9.0) + floor(p.z * 9.0) * 3.1 + floor(p.y * 9.0) * 7.3')};` },
    [KIND.DECK]: {
      color: '#b78e62', roughness: 0.7,
      hair: 'if (n.y < 0.9) return 0.0; return 0.45 * ftLines(p.z / 0.145);',
      albedo: `float r = ${hash('floor(p.z / 0.145)')}; diffuseColor.rgb *= (0.84 + 0.26 * r) * (1.0 - 0.45 * ftLines(p.z / 0.145) * step(0.9, n.y));`,
    },
    [KIND.GLASS]: { color: '#24323b', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.45, envMapIntensity: 1.8, inkAlpha: 0.3 },
    [KIND.STEEL]: { color: '#1e1f21', roughness: 0.5, metalness: 0.55 },
    [KIND.PLINTH]: { color: '#4d4a46', roughness: 0.95 },
    [KIND.SPRUCE]: { color: '#e2d0ad', roughness: 0.72, hair: `if (abs(n.y) > 0.5) return 0.0; return 0.3 * ftLines(${along} / 0.12);` },
    [KIND.LINEN]: { color: '#ebe5d8', roughness: 0.95 },
  };
  const cache = new Map();
  return function material(kind, shell) {
    const k = kind + '|' + shell;
    if (cache.has(k)) return cache.get(k);
    const L = looks[kind];
    const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(L.color), roughness: L.roughness, metalness: L.metalness ?? 0,
      transparent: !!L.transparent, opacity: L.opacity ?? 1, envMapIntensity: L.envMapIntensity ?? 1 });
    ft.patchSolid(m, { key: kind, shell, hair: L.hair, albedo: L.albedo, surface: L.surface, inkAlpha: L.inkAlpha });
    cache.set(k, m);
    return m;
  };
}
