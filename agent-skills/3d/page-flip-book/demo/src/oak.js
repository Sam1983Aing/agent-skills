// Staging, not the technique: a pale oak table drawn on a canvas (planks, grain, cathedral figure, ray flecks, pores),
// and the guest's pencil beside the book. Procedural, no image files.
import * as THREE from 'three';
import { rng } from '../../assets/book/pages.js';

/** A 2048 px tile covering 1.2 x 1.2 m of table: eight planks running across the view. */
function oakCanvas(N = 2048) {
  const cv = document.createElement('canvas'); cv.width = cv.height = N;
  const c = cv.getContext('2d'), R = rng(23), planks = 8, ph = N / planks;
  for (let p = 0; p < planks; p++) {
    const y0 = p * ph, hue = 32 + R() * 5, sat = 30 + R() * 9, lit = 55 + R() * 7;
    c.fillStyle = `hsl(${hue} ${sat}% ${lit}%)`; c.fillRect(0, y0, N, ph);
    c.save(); c.beginPath(); c.rect(0, y0, N, ph); c.clip();
    // long soft bands of earlywood and latewood
    for (let i = 0; i < 9; i++) { const y = y0 + R() * ph, h = 10 + R() * 50; c.fillStyle = R() < 0.5 ? `hsla(${hue - 3} ${sat + 8}% ${lit - 12}% / .14)` : `hsla(${hue + 2} ${sat}% ${lit + 8}% / .16)`; c.fillRect(0, y, N, h); }
    // grain lines with a slow wander, some planks with a cathedral arch
    const arch = R() < 0.55, ax = R() * N, ay = y0 + ph * (0.35 + R() * 0.3);
    for (let i = 0; i < 150; i++) {
      const base = y0 + R() * ph, f1 = 0.002 + R() * 0.003, f2 = 0.011 + R() * 0.01, p1 = R() * 6.28, p2 = R() * 6.28, a1 = 2 + R() * 6, a2 = 0.6 + R() * 1.4;
      c.strokeStyle = `hsla(${hue - 6} ${sat + 12}% ${lit - 26 - R() * 12}% / ${0.05 + R() * 0.12})`; c.lineWidth = 0.6 + R() * 1.8;
      c.beginPath();
      for (let x = -20; x <= N + 20; x += 16) {
        let y = base + a1 * Math.sin(x * f1 + p1) + a2 * Math.sin(x * f2 + p2);
        if (arch) { const dx = (x - ax) / N, k = (base - ay) / ph; y += -Math.exp(-dx * dx * 18) * (60 + 140 * Math.abs(k)) * Math.sign(k || 1) * 0.4; }
        x < 0 ? c.moveTo(x, y) : c.lineTo(x, y);
      }
      c.stroke();
    }
    // medullary ray flecks, oak's tell: short pale dashes across the grain
    for (let i = 0; i < 220; i++) { const x = R() * N, y = y0 + R() * ph, l = 3 + R() * 10; c.fillStyle = `rgba(255,240,215,${0.06 + R() * 0.1})`; c.fillRect(x, y, l, 1 + R() * 1.4); }
    // pores: tiny dark dashes along the grain
    for (let i = 0; i < 2600; i++) { const x = R() * N, y = y0 + R() * ph; c.fillStyle = `rgba(70,45,25,${0.06 + R() * 0.12})`; c.fillRect(x, y, 2 + R() * 5, 0.8 + R() * 0.6); }
    // a butt joint somewhere along most planks
    if (R() < 0.7) { const x = R() * N; c.fillStyle = 'rgba(60,40,22,.45)'; c.fillRect(x, y0, 2, ph); c.fillStyle = 'rgba(255,245,225,.18)'; c.fillRect(x + 2, y0, 1, ph); }
    c.restore();
    // the seam between planks, with a lit arris
    c.fillStyle = 'rgba(55,36,20,.55)'; c.fillRect(0, y0, N, 2.5); c.fillStyle = 'rgba(255,245,225,.16)'; c.fillRect(0, y0 + 2.5, N, 1.2);
  }
  return cv;
}

export function buildTable({ size = [3.6, 2.4], tile = 1.2, anisotropy = 8 } = {}) {
  const map = new THREE.CanvasTexture(oakCanvas());
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(size[0] / tile, size[1] / tile); map.anisotropy = anisotropy;
  const mat = new THREE.MeshPhysicalMaterial({ map, roughness: 0.6, clearcoat: 0.18, clearcoatRoughness: 0.42, bumpMap: map, bumpScale: 0.00035 });
  const top = new THREE.Mesh(new THREE.PlaneGeometry(size[0], size[1]), mat);
  top.rotation.x = -Math.PI / 2; top.receiveShadow = true; top.name = 'oak table';
  return top;
}

/** A guest's pencil, sharpened, lying beside the book. */
export function buildPencil() {
  const g = new THREE.Group(); g.name = 'pencil';
  const L = 0.165, r = 0.0036;
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L, 6), new THREE.MeshPhysicalMaterial({ color: 0x24322a, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.2, flatShading: true }));
  const wood = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.98, 0.0009, 0.019, 6), new THREE.MeshStandardMaterial({ color: 0xd9b48a, roughness: 0.8, flatShading: true }));
  const lead = new THREE.Mesh(new THREE.CylinderGeometry(0.0009, 0.0001, 0.004, 8), new THREE.MeshStandardMaterial({ color: 0x2a2a2c, roughness: 0.4, metalness: 0.3 }));
  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.04, r * 1.04, 0.012, 16), new THREE.MeshStandardMaterial({ color: 0xb59b6a, roughness: 0.35, metalness: 1 }));
  const eraser = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.96, r * 0.96, 0.008, 16), new THREE.MeshStandardMaterial({ color: 0xc8372d, roughness: 0.9 }));
  wood.position.y = L / 2 + 0.0095; lead.position.y = L / 2 + 0.019 + 0.002; ferrule.position.y = -L / 2 - 0.006; eraser.position.y = -L / 2 - 0.016;
  g.add(body, wood, lead, ferrule, eraser);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.rotation.z = Math.PI / 2; g.rotation.y = 0.0;
  const holder = new THREE.Group(); holder.add(g); g.position.y = r;
  return holder;
}
