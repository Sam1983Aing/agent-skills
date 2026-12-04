// The bend rig: one leaf of a book, turned as a bent sheet.
//
// From Ferrow's guestbook (js/table-book.js, sheetGeo and bend). A leaf is a strip of NS segments from the spine to the
// free edge. Instead of moving vertices up and down, each segment gets an ANGLE, and the strip is walked from the spine:
// z += cos(phi) * ds, y += sin(phi) * ds. Every segment keeps its length ds, so the leaf keeps its width (the paper
// never stretches and the writing never swims). The angle is the spine angle theta minus a lag that grows toward the
// free edge, so the edge trails behind the spine and the sheet curls over:
//
//     phi(s) = theta - LAG * sin(theta) * s^POWER        s = 0 at the spine, 1 at the free edge
//
// sin(theta) is 0 at both ends of the turn, so the leaf leaves flat and lands flat. And phi stays between 0 and PI for
// every theta in (0, PI), so y only ever climbs from the spine outward: the turning leaf never dips into the pages
// under it on either side. The same angle-integration trick hangs cloth without stretching its weave (Meng's
// 3d-cloth-material, rule 1).
//
// Frame: the spine runs along x, the right page lies on +z, y is up from the page surface. theta = 0 is flat on the
// right, PI is flat on the left.
import * as THREE from 'three';

export const NS = 32;                       // segments across the leaf (Ferrow: 32 across 18.5 cm, about 5.8 mm each)
export const CURL = { lag: 0.95, power: 1.5 };   // Ferrow's numbers: the free edge trails by up to 0.95 rad (54 deg)
export const LIFT = 0.0007;                 // m the leaf rises at mid-turn, so it clears its neighbours (Ferrow: +0.7 mm)
export const BULGE = 0.035;                 // m, the 'hinge and bulge' comparison only (a 3.5 cm bow along the normal)

/**
 * The leaf's cross-section at spine angle theta: NS + 1 points [z, y] from the spine to the free edge, in metres.
 * mode 'bent' is the technique. 'rigid' (a board hinged at the spine) and 'bulge' (the board plus a bow pushed along
 * its normal) are the two usual shortcuts, kept for teaching: rigid has no lag, bulge has no lag and stretches.
 */
export function leafProfile(theta, width, out = new Float32Array((NS + 1) * 2), { mode = 'bent', lag = CURL.lag, power = CURL.power, bulge = BULGE } = {}) {
  const ds = width / NS;
  if (mode === 'bulge') {
    const c = Math.cos(theta), s = Math.sin(theta), b = bulge * s;
    for (let i = 0; i <= NS; i++) {
      const u = i / NS, w = b * Math.sin(Math.PI * u);
      out[2 * i] = c * u * width - s * w;       // the rigid board, then pushed along its normal (-sin, cos)
      out[2 * i + 1] = s * u * width + c * w;
    }
    return out;
  }
  let z = 0, y = 0;
  for (let i = 0; i <= NS; i++) {
    out[2 * i] = z; out[2 * i + 1] = y;
    if (i === NS) break;
    const s = (i + 0.5) / NS;                   // each segment's angle is taken at its middle (Ferrow)
    const phi = mode === 'rigid' ? theta : theta - lag * Math.sin(theta) * Math.pow(s, power);
    z += Math.cos(phi) * ds; y += Math.sin(phi) * ds;
  }
  return out;
}

/** Arc length of a profile (sum of its segment lengths). For the bent sheet it equals the width to float precision. */
export function arcLength(p) {
  let L = 0;
  for (let i = 0; i < NS; i++) L += Math.hypot(p[2 * i + 2] - p[2 * i], p[2 * i + 3] - p[2 * i + 1]);
  return L;
}

/**
 * The two faces of one leaf: (NS + 1) x 2 vertices sharing positions, the back wound the other way and its u mirrored,
 * so the front reads while the leaf lies on the right and the back reads once it lands on the left. Two rows are
 * enough: the bend only varies across the width.
 */
export function leafGeometry(height, back = false) {
  const pos = new Float32Array((NS + 1) * 2 * 3), uv = [], idx = [];
  for (let j = 0; j < 2; j++) for (let i = 0; i <= NS; i++) uv.push(back ? 1 - i / NS : i / NS, j);
  for (let i = 0; i < NS; i++) {
    const a = i, b = i + 1, c = i + NS + 1, d = c + 1;
    if (back) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);   // the front looks up while the leaf lies on the right
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.userData.height = height;
  return g;
}

const _p = new Float32Array((NS + 1) * 2);
/**
 * Bend the leaf's geometries to spine angle theta. base is the height of the leaf's spine edge over the page surface
 * (where it rests in its stack), and the leaf lifts by LIFT * sin(theta) on top of that while it turns.
 */
export function bendLeaf(geos, theta, width, base, opts) {
  const p = leafProfile(theta, width, _p, opts), lift = base + LIFT * Math.sin(theta);
  for (const g of geos) {
    const a = g.attributes.position.array, h = g.userData.height;
    for (let j = 0; j < 2; j++) for (let i = 0; i <= NS; i++) {
      const k = (j * (NS + 1) + i) * 3;
      a[k] = -h / 2 + h * j; a[k + 1] = lift + p[2 * i + 1]; a[k + 2] = p[2 * i];
    }
    g.attributes.position.needsUpdate = true;
    g.computeVertexNormals();
    g.computeBoundingSphere();
  }
  return p;
}
