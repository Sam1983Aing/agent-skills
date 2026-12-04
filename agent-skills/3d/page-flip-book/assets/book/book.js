// The book: cloth boards, two page blocks, headbands, a satin ribbon, a soft contact shadow, and N leaves that turn.
// Ported from Ferrow's guestbook (js/table-book.js, buildBook), where one leaf turned. Here any number of leaves turn,
// each resting at its own height in its stack, so the leaf that lands always lands on top.
//
// buildBook returns `group`, already turned into the reader's frame: the spine runs along z (head away from the
// reader, at -z), the right page lies on +x, y is up from the table top at 0. Inside it, `inner` keeps Ferrow's frame
// (spine along x, right page on +z), which is the frame bend.js works in.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NS, leafGeometry, bendLeaf, leafProfile } from './bend.js';
import { rng } from './pages.js';

// Ferrow's guestbook, a little under A4 open: pages 18.5 x 25 cm, an 11 mm page block on 3 mm boards, 6 mm overhang.
export const DIMS = { PW: 0.185, PH: 0.25, ST: 0.011, CT: 0.003, OV: 0.006 };
// Where the leaves rest over the page surface. The fixed pages sit at 0.32 mm plus up to 0.26 mm of cockle, so the
// lowest leaf rests at 0.7 mm and each one above it 0.22 mm higher (paper is about 0.1 mm, the gap is for the depth buffer).
export const STACK = { rest: 0.0007, gap: 0.00022 };

const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b);
const tex = (cv, srgb = true, aniso = 8) => { const t = new THREE.CanvasTexture(cv); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; };

// a fine plain weave as a bump map, for the green buckram of a cabin's guestbook
function weaveCanvas() {
  const N = 256, cv = document.createElement('canvas'); cv.width = cv.height = N; const c = cv.getContext('2d'), R = rng(9);
  c.fillStyle = '#808080'; c.fillRect(0, 0, N, N);
  const p = 8;
  for (let j = 0; j < N / p; j++) for (let i = 0; i < N / p; i++) { const over = (i + j) & 1, v = 110 + R() * 40 + (over ? 40 : -10); c.fillStyle = `rgb(${v},${v},${v})`; if (over) c.fillRect(i * p + 1, j * p, p - 2, p); else c.fillRect(i * p, j * p + 1, p, p - 2); }
  return cv;
}

// a fixed page lying on a block: a grid over z0..z1 with a shallow cockle, u across in reading order, v up the page
function pageGeo(z0, z1, PH, top) {
  const NX = 9, NZ = 20, pos = [], uv = [], idx = [];
  for (let j = 0; j <= NX; j++) for (let i = 0; i <= NZ; i++) {
    const u = i / NZ, x = -PH / 2 + PH * j / NX, z = z0 + (z1 - z0) * u;
    const cockle = 0.00026 * (0.5 + 0.5 * Math.sin(47 * x + 2.2 * Math.sin(21 * z))) * Math.sin(Math.PI * u) ** 2;
    pos.push(x, top + 0.00032 + cockle, z); uv.push(u, j / NX);
  }
  for (let j = 0; j < NX; j++) for (let i = 0; i < NZ; i++) { const a = j * (NZ + 1) + i, b = a + 1, c = a + NZ + 1, d = c + 1; idx.push(a, b, c, b, d, c); }   // wound so the face looks up
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/**
 * pages: 2 * leaves + 2 canvases, in reading order. Page 0 is glued inside the front board (the left page of spread 0),
 * leaf k carries pages 2k + 1 (its front, a right page) and 2k + 2 (its back, a left page), and the last page lies under
 * every leaf on the right. Spread s shows pages 2s and 2s + 1.
 */
export function buildBook({ leaves, pages, dims = DIMS, paperTint = 0xd8cdb6, cover = 0x324b37, ribbon = 0x580f15, headbands = [0xdfcaa2, 0x35523a] }) {
  const { PW, PH, ST, CT, OV } = dims, TOP = CT + ST;
  const group = new THREE.Group(); group.name = 'page-flip-book';
  const inner = new THREE.Group(); inner.rotation.y = Math.PI / 2; group.add(inner);   // Ferrow's frame inside the reader's

  // ---- the cover: buckram over rounded boards, worn through at the corners and darker along the hinge
  const bump = tex(weaveCanvas(), false); bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.repeat.set(8, 6);
  const green = new THREE.Color(cover), boardGrey = new THREE.Color(0x938066);
  const cloth = new THREE.MeshPhysicalMaterial({ color: green, roughness: 0.86, sheen: 0.48, sheenColor: new THREE.Color(0x62755c), sheenRoughness: 0.73, bumpMap: bump, bumpScale: 0.00021 });
  const coverMat = cloth.clone(); coverMat.color.set(0xffffff); coverMat.vertexColors = true;
  const halfX = PH / 2 + OV, halfZ = (PW + OV) / 2, rad = 0.005;
  const outline = new THREE.Shape();
  outline.moveTo(-halfX + rad, -halfZ); outline.lineTo(halfX - rad, -halfZ); outline.quadraticCurveTo(halfX, -halfZ, halfX, -halfZ + rad); outline.lineTo(halfX, halfZ - rad);
  outline.quadraticCurveTo(halfX, halfZ, halfX - rad, halfZ); outline.lineTo(-halfX + rad, halfZ); outline.quadraticCurveTo(-halfX, halfZ, -halfX, halfZ - rad); outline.lineTo(-halfX, -halfZ + rad);
  outline.quadraticCurveTo(-halfX, -halfZ, -halfX + rad, -halfZ);
  const pig = new THREE.Color(), boards = [];
  for (const side of [-1, 1]) {
    const bevel = 0.00055;
    const g = new THREE.ExtrudeGeometry(outline, { depth: CT - 2 * bevel, steps: 1, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 5 });
    g.rotateX(-Math.PI / 2); g.translate(0, bevel, side * halfZ);
    const pos = g.attributes.position, col = [], uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), dx = halfX - Math.abs(x), dz = 2 * halfZ - Math.abs(z);
      const nick = clamp(1 - Math.hypot(dx * 0.88, dz) / (x * side < 0 ? 0.008 : 0.0055)) * (0.44 + 0.55 * Math.sin(x * 3341 + z * 1934) ** 2);
      const hinge = Math.exp(-Math.pow((Math.abs(z) - 0.009) / 0.0025, 2));
      pig.copy(green).lerp(boardGrey, nick).multiplyScalar(1 - 0.24 * hinge);
      col.push(pig.r, pig.g, pig.b); uv.setXY(i, x / PH, z / PW + y / PW);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); boards.push(g);
  }
  const boardMesh = new THREE.Mesh(mergeGeometries(boards), coverMat); inner.add(boardMesh);
  const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, PH + 2 * OV, 16, 1, false, Math.PI, Math.PI), cloth);
  spine.rotation.z = Math.PI / 2; spine.position.y = CT + 0.005; inner.add(spine);

  // ---- headbands: striped cream and pine at both ends of the spine
  const bands = [];
  for (const end of [-1, 1]) {
    const g = new THREE.CylinderGeometry(0.0015, 0.0015, 0.014, 8, 14), p = g.attributes.position, col = [], cream = new THREE.Color(headbands[0]), pine = new THREE.Color(headbands[1]);
    for (let i = 0; i < p.count; i++) { const c = Math.floor((p.getY(i) + 0.0071) / 0.001) % 3 === 0 ? pine : cream; col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.rotateX(Math.PI / 2); g.translate(end * (PH / 2 + 0.001), TOP - 0.0014, 0); bands.push(g);
  }
  inner.add(new THREE.Mesh(mergeGeometries(bands), new THREE.MeshStandardMaterial({ roughness: 0.9, vertexColors: true })));

  // ---- the page blocks: uneven leaf edges catch the light in broken lines along the cut
  const edge = document.createElement('canvas'); edge.width = 256; edge.height = 128;
  const ec = edge.getContext('2d'), rand = rng(716);
  ec.fillStyle = '#e8ddc6'; ec.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 128; y += 1.6 + rand() * 1.2) { const lift = rand() * 1.2 - 0.6; ec.strokeStyle = `rgba(99,79,54,${0.13 + 0.18 * rand()})`; ec.lineWidth = 0.52 + rand() * 0.48; ec.beginPath(); ec.moveTo(0, y); ec.quadraticCurveTo(130, y + lift, 256, y + lift * 0.5); ec.stroke(); }
  const edgeMat = new THREE.MeshStandardMaterial({ map: tex(edge), color: paperTint, roughness: 0.95 }), creamMat = new THREE.MeshStandardMaterial({ color: paperTint, roughness: 0.95 });
  const blocks = [], sides = [], faces = [];
  for (const sign of [-1, 1]) {
    const block = new THREE.BoxGeometry(PH, ST, PW - 0.004); block.translate(0, CT + ST / 2, sign * (PW / 2 + 0.002));
    const off = blocks.length * block.attributes.position.count;
    for (const grp of block.groups) { const list = grp.materialIndex === 2 || grp.materialIndex === 3 ? faces : sides; for (let i = grp.start; i < grp.start + grp.count; i++) list.push(block.index.getX(i) + off); }
    blocks.push(block);
  }
  const leavesGeo = mergeGeometries(blocks); leavesGeo.setIndex([...sides, ...faces]); leavesGeo.addGroup(0, sides.length, 0); leavesGeo.addGroup(sides.length, faces.length, 1);
  inner.add(new THREE.Mesh(leavesGeo, [edgeMat, creamMat]));

  // ---- the pages: a shade under white, so warm light warms them instead of burning them out
  const maps = pages.map((cv) => tex(cv));
  const mats = maps.map((map) => new THREE.MeshStandardMaterial({ map, color: paperTint, roughness: 0.92, metalness: 0 }));
  const baseL = new THREE.Mesh(pageGeo(-PW, 0, PH, TOP), mats[0]), baseR = new THREE.Mesh(pageGeo(0, PW, PH, TOP), mats[2 * leaves + 1]);
  inner.add(baseL, baseR);
  const leafs = [];
  for (let k = 0; k < leaves; k++) {
    const fg = leafGeometry(PH, false), bg = leafGeometry(PH, true);
    const front = new THREE.Mesh(fg, mats[2 * k + 1]), back = new THREE.Mesh(bg, mats[2 * k + 2]);
    front.name = `leaf ${k} front`; back.name = `leaf ${k} back`;
    inner.add(front, back);
    leafs.push({ k, geos: [fg, bg], front, back, theta: -1, base: 0, profile: null });
  }

  // ---- the ribbon: out of the gutter at the head, a twist over the page block, down onto the table
  const tailY = 0.00034;   // the table top is y 0 (Ferrow's book lay 1.5 mm up, on the runner)
  const points = [[0.097, TOP - 0.003, -0.001], [0.12, TOP - 0.002, 0], [0.128, TOP - 0.0025, 0.002], [0.134, 0.006, 0.0046], [0.142, tailY + 0.0014, 0.009], [0.154, tailY, 0.012], [0.167, tailY + 0.0005, 0.008], [0.18, tailY, 0.003]].map(p => new THREE.Vector3(...p));
  const path = new THREE.CatmullRomCurve3(points), rpos = [], ruv = [], ridx = [], SEG = 28;
  for (let i = 0; i <= SEG; i++) {
    const t = i / SEG, p = path.getPoint(t), tangent = path.getTangent(t), side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    side.applyAxisAngle(tangent, 0.62 * Math.sin(Math.PI * t) ** 2 * Math.sin(2 * Math.PI * t + 0.5));
    for (const across of [-1, 0, 1]) {
      const q = p.clone().addScaledVector(side, across * 0.0031);
      if (i === SEG && across === 0) q.addScaledVector(tangent, -0.0025);
      const dome = 0.00024 * (1 - Math.abs(across));
      rpos.push(q.x, q.y + dome, q.z, q.x, q.y - 0.00027, q.z); ruv.push(t, (across + 1) / 2, t, (across + 1) / 2);
    }
    if (!i) continue;
    const a = (i - 1) * 6, b = i * 6;
    for (const j of [0, 2]) ridx.push(a + j, a + j + 2, b + j, a + j + 2, b + j + 2, b + j, a + j + 1, b + j + 1, a + j + 3, a + j + 3, b + j + 1, b + j + 3);
    ridx.push(a, b, a + 1, b, b + 1, a + 1, a + 4, a + 5, b + 4, b + 4, a + 5, b + 5);
  }
  const ribbonGeo = new THREE.BufferGeometry(); ribbonGeo.setIndex(ridx); ribbonGeo.setAttribute('position', new THREE.Float32BufferAttribute(rpos, 3)); ribbonGeo.setAttribute('uv', new THREE.Float32BufferAttribute(ruv, 2)); ribbonGeo.computeVertexNormals();
  inner.add(new THREE.Mesh(ribbonGeo, new THREE.MeshPhysicalMaterial({ color: ribbon, roughness: 0.47, sheen: 0.66, sheenRoughness: 0.34, sheenColor: new THREE.Color(ribbon).lerp(new THREE.Color(0xffffff), 0.12), side: THREE.DoubleSide })));

  // ---- a soft contact shadow on the table
  { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const c = cv.getContext('2d'), g = c.createRadialGradient(64, 64, 10, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.55, 'rgba(0,0,0,.7)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(PH + 0.07, PW * 2 + 0.08), new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: tex(cv, false, 1), transparent: true, opacity: 0.55, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.y = 0.0006; m.renderOrder = -1; inner.add(m); }

  inner.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = !o.material.transparent; } });

  // ---- the leaves' heights in their stacks: on the right the next leaf to turn is on top, on the left the last one turned
  const restY = (k, left) => TOP + STACK.rest + (left ? k : leaves - 1 - k) * STACK.gap;

  /**
   * Turn every leaf to its angle (0 flat on the right, PI flat on the left). Only leaves whose angle changed are bent
   * again. A leaf between the stacks casts the shadow, flat ones only receive it.
   */
  function setAngles(thetas, opts) {
    const mode = opts?.mode || 'bent';
    for (const L of leafs) {
      const th = clamp(thetas[L.k], 0, Math.PI);
      if (Math.abs(th - L.theta) < 1e-5 && L.mode === mode) continue;
      const base = restY(L.k, false) + (restY(L.k, true) - restY(L.k, false)) * (th / Math.PI);
      L.profile = Float32Array.from(bendLeaf(L.geos, th, PW, base, { mode }));
      L.theta = th; L.base = base; L.mode = mode;
      const turning = th > 1e-4 && th < Math.PI - 1e-4;
      L.front.castShadow = L.back.castShadow = turning;
    }
  }

  /** Leaf k's vertices along one edge (row 0, the tail edge nearest the reader), in world space. */
  const _v = new THREE.Vector3();
  function section(k) {
    const g = leafs[k].geos[0], a = g.attributes.position.array, out = [];
    group.updateMatrixWorld(true);
    for (let i = 0; i <= NS; i++) { _v.set(a[i * 3], a[i * 3 + 1], a[i * 3 + 2]).applyMatrix4(inner.matrixWorld); out.push([_v.x, _v.y, _v.z]); }
    return out;
  }

  /** The open book's pages as a world-space box (both pages, the surface heights a leaf can rest at). */
  function spreadBox() {
    group.updateMatrixWorld(true);
    const box = new THREE.Box3();
    for (const x of [-PH / 2, PH / 2]) for (const y of [TOP, TOP + 0.003]) for (const z of [-PW, PW]) box.expandByPoint(_v.set(x, y, z).applyMatrix4(inner.matrixWorld));
    return box;
  }

  /** Swap a page's canvas (after the webfont arrives, say) without rebuilding anything. */
  function repaint(p, cv) { maps[p].image = cv; maps[p].needsUpdate = true; }

  return { group, inner, leaves: leafs, materials: mats, maps, dims: { ...dims, TOP }, restY, setAngles, section, spreadBox, repaint, profile: leafProfile };
}
