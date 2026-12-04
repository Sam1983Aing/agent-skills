// Timber Letters: a block of the page's own text, traced out of a canvas and extruded with three.js (r180).
// No font file, no typeface JSON, no glyph data. The browser paints the text in the page's own webfont, this module
// reads the painted letters back (every boundary between ink and paper as unit edges, linked into closed loops,
// smoothed, thinned), tells the holes of a, b, d, e, g, o from the outsides by their winding, and extrudes them.
// The letters come out in the layout's own pixels with y up, so a group placed at the layout's top-left corner puts
// every letter on top of the text it was traced from.
//
//   const runs = runsFromDom(h1, sheet)                         // or your own draw(ctx) for text painted in a canvas
//   const traced = trace(runs, { fontPx: 132 })                 // 300 canvas pixels per em
//   const letters = buildLetters(traced, { finish: 'timber' })   // a Group: the letters and their contact shadow
//
// From Ferrow (js/title3d-options.js, Dec 2026). The tracing, smoothing, finishes and contact shadow are Ferrow's, in
// em instead of metres. See SKILL.md for the numbers.
import * as THREE from 'three';

// Finishes. Lengths in em of the traced text's font size. Ferrow's title was Barlow 300 at 155 px (1.69 m on the sheet)
// and its cabin names 64 px (0.7 m): timber was 0.2 m on the title, card 2.2 cm on the names.
export const FINISHES = {
  timber: { look: 'timber', depth: 0.119, bevel: 0.0083, segments: 3, shadow: { blur: 0.155, opacity: 0.5 } },
  card: { look: 'card', depth: 0.036, bevel: 0.0024, segments: 1, shadow: { blur: 0.065, opacity: 0.42 } },
  relief: { look: 'relief', depth: 0.036, bevel: 0.0154, segments: 4, shadow: { blur: 0.116, opacity: 0.3 } },
  // small type (the names at 0.41 of the title's size): thinner, so the small words stay crisp
  cardSmall: { look: 'card', depth: 0.032, bevel: 0.0029, segments: 1, shadow: { blur: 0.094, opacity: 0.36 } },
  timberSmall: { look: 'timber', depth: 0.1, bevel: 0.0086, segments: 2, shadow: { blur: 0.125, opacity: 0.42 } },
};
export const TRACE = { pxPerEm: 300, simplify: 0.28, minEdges: 8, relax: 2 };

// ---- 1. What to trace -------------------------------------------------------------------------------------------
// One run per word, at the place the browser laid it out, in px from root's top-left border corner (y down, baseline).
// Each word is wrapped once in a nowrap span that starts with a zero-size inline-block: an empty inline-block sits
// on the baseline, so its offsetTop is the baseline and its offsetLeft the word's start. offsetLeft and offsetTop
// ignore CSS transforms, so this reads the same while the element is tilted in 3D. root must be positioned.
export function runsFromDom(el, root) {
  if (!el.dataset.tlSplit) splitWords(el);
  const runs = [];
  for (const w of el.querySelectorAll('.tl-w')) {
    const mark = w.firstElementChild, cs = getComputedStyle(w);
    let x = root.clientLeft, y = root.clientTop, n = mark;
    while (n && n !== root) {
      x += n.offsetLeft; y += n.offsetTop;
      const p = n.offsetParent;
      if (p && p !== root) { x += p.clientLeft; y += p.clientTop; }
      n = p;
    }
    if (n !== root) throw Error('runsFromDom: root must be a positioned ancestor of the text');
    const fontPx = parseFloat(cs.fontSize);
    runs.push({
      text: transform(w.textContent, cs.textTransform), x, y, fontPx,
      font: `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`,
      letterSpacing: cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing,
      kerning: cs.fontKerning === 'none' ? 'none' : 'normal', stretch: cs.fontStretch,
      width: w.offsetWidth,
    });
  }
  return runs;
}
function splitWords(el) {
  const walk = (node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const frag = document.createDocumentFragment();
      for (const part of node.textContent.split(/(\s+)/)) {
        if (!part) continue;
        if (/^\s+$/.test(part)) { frag.append(part); continue; }
        const w = document.createElement('span'); w.className = 'tl-w'; w.style.whiteSpace = 'nowrap';
        const mark = document.createElement('i'); mark.className = 'tl-b'; mark.setAttribute('aria-hidden', 'true');
        mark.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
        w.append(mark, part); frag.append(w);
      }
      node.parentNode.replaceChild(frag, node);
    } else if (node.nodeType === Node.ELEMENT_NODE && !node.classList.contains('tl-w')) [...node.childNodes].forEach(walk);
  };
  [...el.childNodes].forEach(walk);
  el.dataset.tlSplit = '1';
}
const transform = (s, t) => t === 'uppercase' ? s.toUpperCase() : t === 'lowercase' ? s.toLowerCase()
  : t === 'capitalize' ? s.replace(/(^|\s)(\S)/g, (m, a, b) => a + b.toUpperCase()) : s;

// Paint runs into a 2D context, the way the browser drew them.
export function paintRuns(ctx, runs) {
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  for (const r of runs) {
    ctx.font = r.font;
    if ('letterSpacing' in ctx) ctx.letterSpacing = r.letterSpacing;
    if ('fontKerning' in ctx) ctx.fontKerning = r.kerning;
    if ('fontStretch' in ctx && r.stretch) ctx.fontStretch = stretchKeyword(r.stretch);
    ctx.fillText(r.text, r.x, r.y);
  }
}
const stretchKeyword = (s) => ({ '50%': 'ultra-condensed', '62.5%': 'extra-condensed', '75%': 'condensed', '87.5%': 'semi-condensed',
  '100%': 'normal', '112.5%': 'semi-expanded', '125%': 'expanded', '150%': 'extra-expanded', '200%': 'ultra-expanded' }[s] || 'normal');

// The box the runs paint into, with room for overhangs: 0.3 em left and right, 1.15 em above the baseline, 0.45 below.
export function boxOf(runs) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const r of runs) {
    const em = r.fontPx, w = r.width ?? r.text.length * em;
    x0 = Math.min(x0, r.x - 0.3 * em); x1 = Math.max(x1, r.x + w + 0.3 * em);
    y0 = Math.min(y0, r.y - 1.15 * em); y1 = Math.max(y1, r.y + 0.45 * em);
  }
  return [x0, y0, x1, y1];
}

// ---- 2. Trace ---------------------------------------------------------------------------------------------------
// source: runs from runsFromDom, or a draw(ctx) function that paints in layout px (then pass box and fontPx).
export function trace(source, { fontPx, box, pxPerEm = TRACE.pxPerEm, simplify = TRACE.simplify } = {}) {
  const t0 = performance.now();
  const runs = Array.isArray(source) ? source : null, draw = runs ? (c) => paintRuns(c, runs) : source;
  fontPx = fontPx || (runs ? runs[0].fontPx : 0);
  if (!fontPx) throw Error('trace: give fontPx (the size the outline detail and the finishes are measured in)');
  box = box || boxOf(runs);
  const SC = pxPerEm / fontPx, [bx0, by0, bx1, by1] = box;
  const W = Math.ceil((bx1 - bx0) * SC), H = Math.ceil((by1 - by0) * SC);
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  c.scale(SC, SC); c.translate(-bx0, -by0); c.fillStyle = '#000'; draw(c);
  const raw = loopsOf(c.getImageData(0, 0, W, H), W, H);
  const loops = raw.map((p) => smooth(p, simplify)).filter((p) => p.length >= 4)
    .map((p) => ({ pts: p.map(([x, y]) => [x / SC + bx0, y / SC + by0]), area: area(p) }));
  // traced with the ink on the left in y-down pixels: outsides wind one way, holes the other
  const outers = loops.filter((l) => l.area < 0), holes = loops.filter((l) => l.area > 0);
  for (const o of outers) { o.holes = []; o.bbox = bboxOf(o.pts); }
  for (const h of holes) {
    const home = outers.filter((o) => inPoly(h.pts[0], o.pts)).sort((a, b) => Math.abs(a.area) - Math.abs(b.area))[0];
    if (home) { home.holes.push(h); h.home = home; }
  }
  // the block's text from its runs: an element's textContent drops the space at a <br> ("One wayof building.")
  const text = runs ? runs.map((r) => r.text).join(' ') : undefined;
  const rawOuters = raw.filter((p) => area(p) < 0).length;
  return { source: draw, runs, text, box, fontPx, pxPerEm, scale: SC, canvas, loops, outers, holes, raw: [rawOuters, raw.length - rawOuters], ms: performance.now() - t0 };
}

// Every boundary between ink and paper as directed unit edges, ink on the left (y down), linked into closed loops.
function loopsOf(img, W, H) {
  const A = img.data, inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H && A[(y * W + x) * 4 + 3] > 127;
  const out = new Map(), key = (x, y) => y * (W + 2) + x;
  const add = (x0, y0, x1, y1) => { const k = key(x0, y0); let a = out.get(k); if (!a) out.set(k, (a = [])); a.push([x1, y1]); };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!inside(x, y)) continue;
    if (!inside(x, y - 1)) add(x + 1, y, x, y);
    if (!inside(x - 1, y)) add(x, y, x, y + 1);
    if (!inside(x, y + 1)) add(x, y + 1, x + 1, y + 1);
    if (!inside(x + 1, y)) add(x + 1, y + 1, x + 1, y);
  }
  const loops = [];
  for (const [k0, list] of out) {
    while (list.length) {
      const x0 = k0 % (W + 2), y0 = Math.floor(k0 / (W + 2)), pts = [[x0, y0]];
      let [cx, cy] = list.pop(), dx = cx - x0, dy = cy - y0;
      while (!(cx === x0 && cy === y0)) {
        pts.push([cx, cy]);
        const c = out.get(key(cx, cy)); if (!c || !c.length) break;   // never expected: every corner has as many ways out as in
        // where two pieces touch only at a corner, keep turning the way a corner of the same piece turns
        let best = 0;
        if (c.length > 1) {
          let bs = 9;
          c.forEach(([nx, ny], i) => { const ex = nx - cx, ey = ny - cy, cr = dx * ey - dy * ex, sc = cr < 0 ? 0 : cr === 0 ? 1 : 2; if (sc < bs) { bs = sc; best = i; } });
        }
        const [nx, ny] = c.splice(best, 1)[0];
        dx = nx - cx; dy = ny - cy; cx = nx; cy = ny;
      }
      if (pts.length >= TRACE.minEdges) loops.push(pts);
    }
  }
  return loops;
}
// The staircase to a smooth line: the middle of every step, relaxed twice, then thinned (Douglas-Peucker).
function smooth(pts, eps) {
  const n = pts.length;
  let p = pts.map((a, i) => { const b = pts[(i + 1) % n]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; });
  for (let it = 0; it < TRACE.relax; it++) p = p.map((a, i) => { const b = p[(i + n - 1) % n], c = p[(i + 1) % n]; return [(b[0] + 2 * a[0] + c[0]) / 4, (b[1] + 2 * a[1] + c[1]) / 4]; });
  const keep = new Uint8Array(n);
  const rdp = (i, j) => {
    const [ax, ay] = p[i], [bx, by] = p[j % n], lx = bx - ax, ly = by - ay, L = Math.hypot(lx, ly) || 1;
    let m = -1, md = 0;
    for (let k = i + 1; k < j; k++) { const [qx, qy] = p[k % n], d = Math.abs((qx - ax) * ly - (qy - ay) * lx) / L; if (d > md) { md = d; m = k; } }
    if (md > eps) { keep[m % n] = 1; rdp(i, m); rdp(m, j); }
  };
  keep[0] = 1; const h = Math.floor(n / 2); keep[h] = 1; rdp(0, h); rdp(h, n);
  return p.filter((_, i) => keep[i]);
}
const area = (p) => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
const inPoly = (pt, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - yi) / (yj - yi) + xi) c = !c; } return c; };
const bboxOf = (p) => { let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [x0, y0, x1, y1]; };

// ---- 3. Extrude -------------------------------------------------------------------------------------------------
// A Group in layout px with y up: { mesh, shadow }. Put it at the layout's top-left corner. Its foot is at z = 0.
export function buildLetters(traced, { finish = 'timber', grainPx, materials, fitBevel = true } = {}) {
  const F = typeof finish === 'string' ? FINISHES[finish] : finish, em = traced.fontPx;
  const depth = F.depth * em, wanted = F.bevel * em, bevel = fitBevel ? bevelThatFits(traced, wanted) : wanted;
  const v2 = (p) => p.map(([x, y]) => new THREE.Vector2(x, -y));
  const shapes = traced.outers.map((o) => { const s = new THREE.Shape(v2(o.pts)); for (const h of o.holes) s.holes.push(new THREE.Path(v2(h.pts))); return s; });
  // bevelOffset -bevel keeps the widest outline exactly on the traced line: the bevel eats into the letter, never out
  const geo = regroup(new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: F.segments, curveSegments: 4 }));
  const mats = materials || materialsFor(F.look, geo, grainPx || 0.66 * em);
  const mesh = new THREE.Mesh(geo, mats); mesh.castShadow = true; mesh.receiveShadow = true;
  mesh.position.z = bevel + 0.0012 * em;                                 // the bevel reaches below z = 0: lift the foot onto the paper (Ferrow: 2 mm)
  mesh.name = 'letters';
  const g = new THREE.Group(); g.name = `letters (${F.look})`; g.add(mesh);
  const shadow = contactShadow(traced, F.shadow); g.add(shadow);
  g.userData = { finish: F, depth, bevel, bevelCut: bevel < wanted, mesh, shadow, triangles: geo.attributes.position.count / 3 };
  return g;
}

// The inset bevel eats `bevel` into each side of a stroke. Where a stroke is thinner than twice the bevel (the hairlines
// of a high-contrast serif, a light weight at a small size) the top face folds over itself and flickers. Test it: paint
// the runs again, erode every stroke by the bevel (strokeText with destination-out, line width 2 x bevel) and trace.
// If a piece splits, vanishes or loses a hole, the bevel is too wide: try 0.6, 0.36, 0.2 of it. Runs only (a draw
// function cannot be stroked), about one more trace of cost.
export function bevelThatFits(traced, bevel) {
  if (!traced.runs || !(bevel > 0)) return bevel;
  for (const k of [1, 0.6, 0.36, 0.2]) if (survives(traced, bevel * k)) return bevel * k;
  return bevel * 0.1;
}
function survives(traced, b) {
  const { canvas: tc, scale: SC, box: [bx0, by0] } = traced, W = tc.width, H = tc.height;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d', { willReadFrequently: true });
  c.scale(SC, SC); c.translate(-bx0, -by0); c.fillStyle = '#000'; paintRuns(c, traced.runs);
  c.globalCompositeOperation = 'destination-out'; c.lineWidth = 2 * b; c.lineJoin = 'round'; c.strokeStyle = '#000';
  for (const r of traced.runs) { c.font = r.font; if ('letterSpacing' in c) c.letterSpacing = r.letterSpacing; if ('fontKerning' in c) c.fontKerning = r.kerning; c.strokeText(r.text, r.x, r.y); }
  const raw = loopsOf(c.getImageData(0, 0, W, H), W, H);
  const outs = raw.filter((p) => area(p) < 0).length, hs = raw.length - outs;
  return outs === traced.raw[0] && hs === traced.raw[1];
}

// ExtrudeGeometry gives every shape its own two groups (faces, walls): 38 draw calls for "One way of building.".
// Reorder the vertices so all faces come first and all walls after: two groups, two draw calls.
function regroup(geo) {
  const groups = [...geo.groups].sort((a, b) => a.materialIndex - b.materialIndex || a.start - b.start), out = new THREE.BufferGeometry();
  for (const name of Object.keys(geo.attributes)) {
    const src = geo.attributes[name], k = src.itemSize, arr = new src.array.constructor(src.array.length);
    let o = 0;
    for (const g of groups) { arr.set(src.array.subarray(g.start * k, (g.start + g.count) * k), o); o += g.count * k; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, k));
  }
  let start = 0;
  for (const mi of [0, 1]) { const n = groups.filter((g) => g.materialIndex === mi).reduce((sum, g) => sum + g.count, 0); if (n) out.addGroup(start, n, mi); start += n; }
  geo.dispose();
  return out;
}

// The contact shadow: the same text painted again at half resolution, blurred, dark, a hair above the paper.
// shadowBlur (sigma = blur / 2) instead of ctx.filter, which older Safari ignores.
export function contactShadow(traced, { blur, opacity }) {
  const k = 0.5, [bx0, by0, bx1, by1] = traced.box, sigma = blur * traced.fontPx * k, pad = Math.ceil(sigma * 3);
  const aw = Math.ceil((bx1 - bx0) * k), ah = Math.ceil((by1 - by0) * k);
  const cv = document.createElement('canvas'); cv.width = aw + 2 * pad; cv.height = ah + 2 * pad;
  const x = cv.getContext('2d', { willReadFrequently: true }), OFF = 10000;
  x.shadowColor = '#000'; x.shadowBlur = sigma * 2; x.shadowOffsetX = OFF * 1;   // draw the text off the canvas, keep its shadow
  x.translate(pad - OFF, pad); x.scale(k, k); x.translate(-bx0, -by0); x.fillStyle = '#000'; traced.source(x);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const wPx = cv.width / k, hPx = cv.height / k, x0 = bx0 - pad / k, y0 = by0 - pad / k;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(wPx, hPx), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity,
    depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -20 }));
  m.position.set(x0 + wPx / 2, -(y0 + hPx / 2), 0.0012 * traced.fontPx);
  m.renderOrder = 3; m.name = 'contact shadow';
  m.userData = { canvas: cv, k, pad, origin: [x0, y0] };   // layout px -> canvas px: (x - x0) * k
  return m;
}

// ---- 4. Finishes ------------------------------------------------------------------------------------------------
// Any other finish in one line: a colour for the faces and one for the walls. Pass it as `materials`, with the depth
// and bevel of the finish you want:  buildLetters(traced, { finish: 'timber', materials: plain('#d9d3c7') })   // stone
//                                    buildLetters(traced, { finish: 'cardSmall', materials: plain('#2b2a28') })  // card
export function plain(color, { walls, roughness = 0.86, metalness = 0 } = {}) {
  const face = new THREE.Color(color), wall = walls ? new THREE.Color(walls) : face.clone().multiplyScalar(0.94);
  return [
    new THREE.MeshStandardMaterial({ color: face, roughness, metalness }),
    new THREE.MeshStandardMaterial({ color: wall, roughness: Math.min(1, roughness + 0.06), metalness }),
  ];
}
// ExtrudeGeometry's material groups: 0 the faces (top and foot), 1 the walls and the bevel.
export function materialsFor(look, geo, grainPx) {
  if (look === 'card') return [
    new THREE.MeshStandardMaterial({ color: '#1b1a18', roughness: 0.82, metalness: 0 }),
    new THREE.MeshStandardMaterial({ color: '#3b3834', roughness: 0.9, metalness: 0 }),
  ];
  if (look === 'relief') {   // the paper pushed up: the faces that look up take the ink, the walls stay paper
    const INK = new THREE.Color('#1b1a18'), PAPER = new THREE.Color('#efebe2'), nz = geo.attributes.normal, col = new Float32Array(nz.count * 3), cl = new THREE.Color();
    for (let i = 0; i < nz.count; i++) { const k = Math.min(1, Math.max(0, (nz.getZ(i) - 0.3) / 0.35)); cl.copy(PAPER).lerp(INK, k * k * (3 - 2 * k)); col.set([cl.r, cl.g, cl.b], i * 3); }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, envMapIntensity: 0.36 });
  }
  const map = larch(); map.repeat.set(1 / grainPx, 1 / grainPx);   // the UVs are layout px: one tile every grainPx
  return [
    new THREE.MeshStandardMaterial({ map, roughness: 0.74 }),
    new THREE.MeshStandardMaterial({ map, color: '#cdbca6', roughness: 0.82 }),
  ];
}
// A small procedural larch: warm stripes along u (the grain), drifting, with darker latewood lines and flecks.
// ExtrudeGeometry's UVs are (x, y) on the faces and (along the wall, depth) on the walls, so the stripes run along
// the reading direction on top and wrap round every wall parallel to the paper: the grain follows the block.
let _larch = null;
export function larch() {
  if (!_larch) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 512; const c = cv.getContext('2d');
    c.fillStyle = '#a58c6e'; c.fillRect(0, 0, 512, 512);              // natural larch, pale and a little grey
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let y = 0; y < 512; y += 1) {
      const w = Math.sin(y * 0.09) * 0.5 + Math.sin(y * 0.023 + 2) * 0.5, a = 0.04 + 0.16 * Math.pow(Math.max(0, Math.sin(y * 0.31 + w * 3)), 6);
      c.fillStyle = `rgba(86, 62, 40, ${a.toFixed(3)})`; c.fillRect(0, y, 512, 1);
    }
    for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(70, 50, 32, ${(rnd() * 0.07).toFixed(3)})`; c.fillRect(rnd() * 512, rnd() * 512, 6 + rnd() * 40, 1); }
    _larch = cv;
  }
  const t = new THREE.CanvasTexture(_larch); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  return t;
}

// ---- 5. Helpers for X-ray and checks ----------------------------------------------------------------------------
// The traced outlines as line loops at the foot (layout px, y up): outsides and holes in their own colours.
export function outlines(traced, { outer = '#c8372d', hole = '#2f5a3f', z = 0.5 } = {}) {
  const g = new THREE.Group(); g.name = 'traced outlines';
  const mo = new THREE.LineBasicMaterial({ color: outer, transparent: true, depthTest: false }), mh = new THREE.LineBasicMaterial({ color: hole, transparent: true, depthTest: false });
  for (const l of traced.loops) {
    const geo = new THREE.BufferGeometry().setFromPoints(l.pts.map(([x, y]) => new THREE.Vector3(x, -y, z)));
    const line = new THREE.LineLoop(geo, l.area < 0 ? mo : mh); line.renderOrder = 6; g.add(line);
  }
  g.userData = { outer: mo, hole: mh };
  return g;
}
// Which character each traced outside belongs to, and how many holes it has: [{ ch, holes }], by the advance of each
// character along its run. Dots of i and j and other extra pieces count as the character they sit over.
export function holesPerCharacter(traced) {
  const c = document.createElement('canvas').getContext('2d'), out = [];
  for (const r of traced.runs || []) {
    c.font = r.font; if ('letterSpacing' in c) c.letterSpacing = r.letterSpacing; if ('fontKerning' in c) c.fontKerning = r.kerning;
    const chars = [...r.text], edges = [r.x];
    for (let i = 1; i <= chars.length; i++) edges.push(r.x + c.measureText(chars.slice(0, i).join('')).width);
    chars.forEach((ch, i) => out.push({ ch, x0: edges[i], x1: edges[i + 1], y: r.y, em: r.fontPx, holes: 0, pieces: 0 }));
  }
  for (const o of traced.outers) {
    const [x0, y0, x1, y1] = o.bbox, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    let ch = null, best = Infinity;   // the character under its middle, on the line whose x-height band is nearest
    for (const q of out) if (cx >= q.x0 && cx < q.x1) { const d = Math.abs(cy - (q.y - 0.35 * q.em)); if (d < best && d < 0.8 * q.em) { best = d; ch = q; } }
    if (ch) { ch.holes += o.holes.length; ch.pieces++; }
  }
  return out.map(({ ch, holes, pieces }) => ({ ch, holes, pieces }));
}
