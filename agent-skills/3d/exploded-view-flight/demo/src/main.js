// Exploded View Flight demo: the Calibre C.01 opened into its layers, and a camera that goes in at the caseback, stops
// at each layer with its name, and leaves through the sapphire crystal. The route is data (flight.js), the watch and
// its studio come from the procedural-watch skill (stage.js). This file is the demo around them: the scroll and its
// autoplay, the two-step opening, the labels, X-ray (the path and the stops) and the first try (one fixed angle).
import * as T from 'three';
import Lenis from 'lenis';
import { createStage } from '../../../procedural-watch/assets/stage.js';
import { keyFrom, makeTrack, ramp, smooth, clamp01 } from './flight.js';

const params = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s) => document.querySelector(s);
const note = $('#note');
const say = (t) => { note.textContent = t; };
// Chronos rig.ts: phone framing (further back, the stack upright at the end) on a narrow portrait touch screen.
const isPhone = () => matchMedia('(max-width: 760px), (pointer: coarse)').matches && innerHeight > innerWidth;
const narrow = () => innerWidth < 1000;   // the demo's own layout: copy on top, panel at the foot

/* ---------- the route, as Chronos wrote it (src/v2/story.ts, anatomy()) ---------- */
// at: the point on the watch's axis the camera looks at, in world units (1 = 21 mm, the dial side is +z).
// dir: where the camera stands, seen from that point. The route goes round the left of the stack because the crown
// sticks out on the right, and each camera stands 2.4 to 2.7 units off the axis, clear of the bezel (1.15).
const STOPS = [
    { id: 'an-enter', at: [0, 0, -.4], dir: [-.55, .2, -1], dist: 3.6, go: 60 },   // a waypoint: in behind the back
    { id: 'an-back', at: [0, 0, -.55], dir: [-.95, .25, -.75], dist: 3.5, hold: 46, go: 55, name: 'Caseback' },
    // 30 degrees behind the plate: from the side it was a grey bar (a disc seen edge-on is a line).
    { id: 'an-plate', at: [0, 0, 1.05], dir: [-1, .2, -.55], dist: 2.6, hold: 46, go: 55, name: 'Mainplate' },
    { id: 'an-train', at: [0, -.05, 2.3], dir: [-1, .35, -.05], dist: 2.45, hold: 46, go: 55, name: 'Wheel train' },
    { id: 'an-bridges', at: [0, 0, 3.6], dir: [-1, .3, .3], dist: 2.45, hold: 46, go: 55, name: 'Bridges' },
    { id: 'an-dial', at: [0, 0, 4.85], dir: [-.9, .25, .65], dist: 2.6, hold: 46, go: 55, name: 'Dial and hands' },
    { id: 'an-crystal', at: [0, 0, 5.8], dir: [-.35, .15, 1], dist: 2.6, hold: 46, go: 70, name: 'Crystal' },
];
// What each stop names (story.ts ANATOMY_LABELS): its layers, one line on what each does. side 2 above, -2 below.
const LABELS = [
    // The page's back was grand feu enamel (back.ts). This watch has the sapphire back, so its words are the page's
    // ?back=glass words.
    { key: 'an-back', layer: 'back', text: 'Caseback', sub: 'Open to the movement, under sapphire', side: 2 },
    { key: 'an-plate', layer: 'plate', text: 'Mainplate', sub: 'The base every part is built on', side: 2 },
    { key: 'an-plate', layer: 'barrel', text: 'Barrel', sub: 'The mainspring, 46 hours by hand', side: -2 },
    { key: 'an-train', layer: 'train', text: 'Wheel train', sub: 'Four wheels carry the power on', side: 2 },
    { key: 'an-train', layer: 'balance', text: 'Balance', sub: 'Five beats a second', side: -2 },
    { key: 'an-bridges', layer: 'bridges', text: 'Bridges', sub: 'Each wheel held on its jewels', side: 2 },
    { key: 'an-dial', layer: 'dial', text: 'Skeleton dial', sub: 'Cut open to the movement', side: 2 },
    { key: 'an-dial', layer: 'hands', text: 'Hands', sub: 'Hours, minutes, the small second', side: -2 },
    { key: 'an-crystal', layer: 'crystal', text: 'Sapphire crystal', sub: 'The last layer on, the first to leave', side: 2 },
];
const NAMES = { caseback: 'The back', study: 'Whole stack', ...Object.fromEntries(STOPS.filter(s => s.name).map(s => [s.id, s.name])) };
// The layers a label's dot may sit on (a hand label is fine on any hand, a caseback label on its screws).
const GROUP = { hands: ['hands', 'handMinute', 'handSeconds'], back: ['back', 'backScrews'], crystal: ['crystal'] };
const groupOf = (layer) => GROUP[layer] || [layer];
const EV = 1.18;   // Midnight's exposure factor in the studio (stage.js EDITIONS), times each key's own ev

/* ---------- build: paint the loading line first, the watch blocks the page for a few seconds ---------- */
await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
const t0 = performance.now();
const stage = createStage({ canvas: $('#gl'), edition: 'midnight' });
const buildMs = performance.now() - t0;
const { watch, camera } = stage;
document.documentElement.classList.add('is-built');
const layerOfMesh = new Map();
watch.parts.forEach(p => p.object.traverse(o => { if (o.isMesh) layerOfMesh.set(o, p.layer); }));

/* ---------- the opening, in two steps (Chronos stage.ts explodeStudy) ---------- */
// The bracelet unclips first, its halves sliding straight up and down out of the lugs, across the axis, so it never
// passes through a layer (Sam: "the bracelet goes through everything, sliding down, it doesn't feel clean"). Only once
// it is mostly clear do the layers lift apart along the axis, at 0.9 of the watch module's spacing.
const SPREAD = .9;
const braceletOut = (p) => new T.Vector3(0, p.name.includes('12') ? 300 : -300, 0);
const BEHIND = new T.Vector3(0, 0, -42);   // the first try: the bracelet stayed on as the last layer behind the back
let shownE = -1, shownFirst = null;
function explodeTo(t, first = false) {
    if (t === shownE && first === shownFirst) return;
    shownE = t; shownFirst = first;
    if (first) for (const p of watch.parts) { p.object.position.copy(p.home).addScaledVector(p.layer === 'bracelet' ? BEHIND : p.study, t); p.object.visible = true; }
    else {
        const tb = smooth(t / .5), tl = smooth((t - .3) / .7);
        for (const p of watch.parts) {
            if (p.layer === 'bracelet') { p.object.position.copy(p.home).addScaledVector(braceletOut(p), tb); p.object.visible = t <= .55; }
            else { p.object.position.copy(p.home).addScaledVector(p.study, tl * SPREAD); p.object.visible = true; }
        }
    }
    watch.root.updateMatrixWorld(true);
    stage.shadowSpan(t > .02 ? 6 : 2.3);
    stage.invalidate();
}
/** The opened stack's bounding sphere, the bracelet left out (Chronos study.ts frame()). */
function stackSphere(first = false) {
    const keep = [shownE, shownFirst];
    explodeTo(1, first);
    const box = new T.Box3();
    for (const p of watch.parts) if (p.layer !== 'bracelet' && p.object.visible) box.expandByObject(p.object);
    explodeTo(keep[0] < 0 ? 0 : keep[0], keep[1] ?? false);
    return box.getBoundingSphere(new T.Sphere());
}
/** Where a layer's label points: the middle of its parts' origins (Chronos stage.ts layerAt). */
function layerAt(layer, out = new T.Vector3()) {
    out.set(0, 0, 0);
    let n = 0;
    const w = new T.Vector3();
    for (const p of watch.parts) if (p.layer === layer && p.object.visible) { out.add(p.object.getWorldPosition(w)); n++; }
    return n ? out.multiplyScalar(1 / n) : null;
}

/* ---------- keys and track ---------- */
let phone = isPhone(), track, FIRST, DIRECTOR, sphere;
/** The lens shift that puts the watch beside the copy (desktop, as the page did) or in the band between the copy and the
 *  panel (narrow screens, measured, the way Chronos fit.ts measured the free space on a phone). */
function lensShift() {
    if (!narrow()) return [.14, 0];
    const top = $('.copy .h').getBoundingClientRect().bottom, foot = $('.panel').getBoundingClientRect().top;
    return [0, ((top + foot) / 2 - innerHeight / 2) / innerHeight];
}
function buildTrack() {
    phone = isPhone();
    sphere = stackSphere(false);
    const [ox, oy] = lensShift(), k = phone ? 1.45 : 1;
    const keys = [
        // The caseback shot from straight behind, the watch still closed (story.ts 'caseback').
        keyFrom({ id: 'caseback', target: [0, 0, 0], dir: [0, -.0001, -1], fov: 24, dist: phone ? 9.5 : 6.6, ox, oy, hold: 50, go: 80, ev: 1.6 }),
        ...STOPS.map(o => keyFrom({ id: o.id, target: o.at, dir: o.dir, fov: 30, dist: o.dist * k, ox, oy, hold: o.hold || 0, go: o.go })),
        // Out past the crystal, a short turn to the whole stack from the dial's side, 34 degrees off the axis (study.ts DIR),
        // left with no velocity so the move after it cannot swing back. On a phone the long stack stands upright.
        keyFrom({ id: 'study', target: sphere.center.toArray(), dir: [-.5, .3, .85], fov: 24, frame: sphere.radius * 2 * (phone ? .7 : .86), ox: narrow() ? 0 : .17, oy, roll: phone ? 90 : 0, hold: 100, calm: true }),
    ];
    track = makeTrack(keys, { scale: .9 });
    // The first try (Chronos v2 round 5): the whole opened stack from one angle, behind and below the back.
    FIRST = keyFrom({ id: 'first', target: [0, 0, 2.14], dir: [-.31, -.81, -1.64], up: [-.92, .35, .2], fov: 24, dist: phone ? 22 : 15, ox: narrow() ? 0 : .2, oy });   // ox .12 on the page, .2 here to clear the panel
    // X-ray: a director's view from above the route's side, the axis across the screen (up the screen when narrow).
    const pts = [];
    for (let s = track.H0('an-back') - 10; s <= track.H1('an-crystal') + 4; s += 2) pts.push(new T.Vector3(...track.at(s).pos));
    const box = new T.Box3().setFromPoints(pts).union(new T.Box3().setFromCenterAndSize(sphere.center, new T.Vector3(1, 1, 1).multiplyScalar(sphere.radius * 2)));
    const ball = box.getBoundingSphere(new T.Sphere());
    // From above the front left: the layers read as ellipses, the axis runs down the screen to the crystal, and the
    // route curves along the near side of the stack.
    DIRECTOR = keyFrom({ id: 'director', target: ball.center.toArray(), dir: [-.45, .62, .64], fov: 30, dist: ball.radius / Math.sin(15 * Math.PI / 180) * (narrow() ? .9 : .7), ox: narrow() ? 0 : .12, oy });
    $('#track').style.height = `${((track.length + 100) * innerHeight / 100).toFixed(0)}px`;
    $('#scrub').max = String(Math.round(track.length));
    buildXray();
    buildTrace();
    measureAnchors();
}

/* ---------- the scroll: Lenis, a little more weight, and an autoplay that scrolls for you ---------- */
const lenis = reduced ? null : new Lenis({ duration: 1.5, smoothWheel: true, wheelMultiplier: .9, autoRaf: false });   // Chronos main.ts
const vh = () => innerHeight / 100;
const scrollVh = () => scrollY / vh();
function scrollToVh(v) {
    const px = Math.max(0, v) * vh();
    if (lenis) lenis.scrollTo(px, { immediate: true, force: true });
    else scrollTo(0, px);
}
// Autoplay pace (the demo's, not the page's: on the page the visitor scrolls): 1.2 s on each stop, 72 vh a second between.
const AUTO = { first: .7, hold: 1.2, go: 72 };
function autoRate(s) {
    const m = track.map(s);
    if (m.phase === 'hold') { const k = track.keys[m.key]; return (k.h1 - k.h0) / (m.key === 0 ? AUTO.first : AUTO.hold); }
    return AUTO.go;
}
const st = { auto: false, autoS: 0, k: 1, xray: false, mode: 'flight', sD: 0, clock: 0 };
function takeOver() { if (st.auto) { st.auto = false; say(NOTES.takeover); } }
addEventListener('wheel', takeOver, { passive: true, capture: true });
addEventListener('touchstart', e => { if (!e.target.closest('.panel')) takeOver(); }, { passive: true, capture: true });
addEventListener('keydown', e => { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(e.key) && !e.target.closest('input, button')) takeOver(); });

/** Reduced motion: no travel. The scroll cuts from stop to stop, each shown as its composed still. */
function snapToStop(s) {
    let best = null, bd = Infinity;
    for (const k of track.keys) if (k.hold) { const m = (k.h0 + k.h1) / 2, d = Math.abs(s - m); if (d < bd) { bd = d; best = m; } }
    return best;
}

/* ---------- labels: a name at each stop, on its layer (Chronos main.ts placeLabel) ---------- */
const W = () => innerWidth, H = () => innerHeight;
const _p = new T.Vector3();
function project(v) { _p.copy(v).project(camera); return { x: (_p.x * .5 + .5) * W(), y: (-_p.y * .5 + .5) * H(), z: _p.z }; }
const labelsHost = $('#labels');
function makeEl(cls, html) { const el = document.createElement('div'); el.className = cls; el.innerHTML = html; labelsHost.append(el); return el; }
const labels = LABELS.map((d, i) => ({ d, nth: LABELS.slice(0, i).filter(e => e.key === d.key).length,
    el: makeEl('plabel', `<i class="plabel__dot"></i><i class="plabel__line"></i><span class="plabel__text"><b>${d.text}</b><small>${d.sub}</small></span>`) }));
const sizes = new Map();
addEventListener('resize', () => sizes.clear());
document.fonts.ready.then(() => sizes.clear());
function placeLabel(el, at, show, side) {
    if (!at || show <= .01) { el.style.opacity = '0'; el.style.visibility = 'hidden'; return; }
    const p = project(at);
    if (p.z > 1) { el.style.opacity = '0'; el.style.visibility = 'hidden'; return; }
    el.style.visibility = 'visible';
    el.style.opacity = show.toFixed(3);
    // Above or below (side 2 or -2): a vertical leader, the text centred on it, kept on screen sideways.
    if (Math.abs(side) === 2) {
        const text = el.querySelector('.plabel__text');
        let n = sizes.get(el);
        if (!n) { n = { w: text.offsetWidth }; sizes.set(el, n); }
        const shift = Math.max(10 - (p.x - n.w / 2), Math.min(0, W() - 10 - (p.x + n.w / 2)));
        text.style.translate = shift ? `${shift.toFixed(1)}px 0` : '';
        el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, ${side > 0 ? 'calc(-100% + 5.5px)' : '-5.5px'})`;
        el.classList.toggle('is-up', side > 0); el.classList.toggle('is-down', side < 0); el.classList.remove('is-left');
        return;
    }
    el.classList.remove('is-up', 'is-down');
    // Left or right (a phone): short of room on its own side, shorten the leader, then let the words wrap, so labels
    // keep their side rather than flipping onto their neighbours.
    const lineEl = el.querySelector('.plabel__line'), textEl = el.querySelector('.plabel__text');
    let nat = sizes.get(el);
    if (!nat || nat.w !== undefined) {
        lineEl.style.width = ''; textEl.style.maxWidth = ''; textEl.style.whiteSpace = ''; textEl.style.translate = '';
        nat = { room: el.offsetWidth || 180, line: lineEl.offsetWidth, text: textEl.offsetWidth }; sizes.set(el, nat);
    }
    let room = nat.room, line = nat.line;
    const over = side > 0 ? p.x + room - (W() - 10) : side < 0 ? 10 - (p.x - room) : 0;
    const cut = over > 0 ? Math.min(over, line - 10) : 0;
    line -= cut; room -= cut;
    const wrap = over - cut > 0 ? Math.max(70, nat.text - (over - cut)) : 0;
    lineEl.style.width = line === nat.line ? '' : `${line.toFixed(0)}px`;
    textEl.style.maxWidth = wrap ? `${wrap.toFixed(0)}px` : ''; textEl.style.whiteSpace = wrap ? 'normal' : '';
    el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(${side < 0 ? 'calc(-100% + 5.5px)' : '-5.5px'}, -50%)`;
    el.classList.toggle('is-left', side < 0);
}

/* ---------- the first try: one fixed angle, and which layers it can see ---------- */
const PIN_LAYERS = [...new Set(LABELS.map(l => l.layer))];
const pins = PIN_LAYERS.map(layer => ({ layer, el: makeEl('pin', ''), hidden: false }));
const ray = new T.Raycaster();
const seeThrough = (m) => /^glass|^dial\.print|engrave/.test(m.userData.slot || '');   // glass and printing hide nothing
const TOL = .12;   // 2.5 mm: a dot this close in front of its own surface still sits on it
/** What the line of sight to a label's dot meets first, from where the camera stands now.
 *  hidden: another layer's surface stands in front of the dot (the layer it is).
 *  on: the first surface there, just past the dot included, is the layer's own (its own glass counts). */
function sight(layer, at) {
    const own = groupOf(layer);
    const from = camera.getWorldPosition(new T.Vector3()), dir = at.clone().sub(from), d = dir.length();
    ray.set(from, dir.normalize()); ray.near = 0; ray.far = d + TOL;
    const list = [];
    watch.root.traverseVisible(o => { if (o.isMesh && (own.includes(layerOfMesh.get(o)) || !seeThrough(o))) list.push(o); });
    const hit = ray.intersectObjects(list, false)[0];
    const by = hit ? layerOfMesh.get(hit.object) : null, mine = !!hit && own.includes(by);
    return { hidden: hit && !mine && hit.distance < d - .02 ? by : null, on: mine };
}
const hiddenBy = (layer, at) => sight(layer, at).hidden;

/* ---------- where each dot sits ---------- */
// Chronos put a layer's dot on its pivot (the middle of its parts' origins) and moved it by hand when the judges found
// one on the wrong part (c01, "labels on hidden pivots"). Here the rule is measured at each stop: the line of sight
// to the dot must meet the layer's own surface first. If the pivot fails (another part stands in front, or the dot
// floats over a gap), the dot slides to the point of that layer nearest the pivot on screen that passes. It is kept
// in the watch's frame from the part's position, so it stays put while a wheel turns under it.
const anchors = new Map();
function anchorOf(lb, out = new T.Vector3()) {
    const a = anchors.get(lb);
    if (!a) return layerAt(lb.d.layer, out);
    return watch.root.localToWorld(out.copy(a.part.object.position).add(a.local));
}
function nearestVisible(layer, pivot) {
    const own = groupOf(layer), pp = project(pivot), cells = new Map(), v = new T.Vector3();
    const panel = $('.panel').getBoundingClientRect(), CELL = 14;
    for (const p of watch.parts) {
        if (!own.includes(p.layer) || !p.object.visible) continue;
        p.object.traverse(o => {
            if (!o.isMesh || seeThrough(o)) return;
            const pos = o.geometry.attributes.position, step = Math.max(1, Math.floor(pos.count / 1500));
            for (let i = 0; i < pos.count; i += step) {
                v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
                const q = project(v);
                if (q.z > 1 || q.x < 40 || q.x > W() - 40 || q.y < 60 || q.y > H() - 60) continue;
                if (q.x > panel.left - 16 && q.x < panel.right + 16 && q.y > panel.top - 16) continue;   // never under the panel
                // One candidate per 14 px cell of the screen, the one nearest the pivot: neighbours share their fate.
                const key = Math.floor(q.x / CELL) + ',' + Math.floor(q.y / CELL), d = Math.hypot(q.x - pp.x, q.y - pp.y);
                if (!cells.has(key) || cells.get(key).d > d) cells.set(key, { w: v.clone(), part: p, d });
            }
        });
    }
    const cands = [...cells.values()].sort((a, b) => a.d - b.d);
    for (let i = 0; i < Math.min(cands.length, 160); i++) {
        const c = cands[i], t = sight(layer, c.w);
        if (t.on && !t.hidden) return { part: c.part, local: watch.root.worldToLocal(c.w.clone()).sub(c.part.object.position), px: c.d, tries: i + 1 };
    }
    return null;
}
/** Which way each name opens at its stop. Two names: the one whose dot sits higher on screen opens upward and the
 *  lower one downward, so they never meet in the middle (the plate's and the barrel's did with the page's fixed sides).
 *  Then each layout is tried for real, in that order and swapped, and the first whose boxes stay on screen, apart and
 *  clear of the panel (and of the copy, where it still shows) is kept. On a phone the names open left and right. */
const boxHit = (a, b, pad = 0) => a.left < b.right + pad && b.left < a.right + pad && a.top < b.bottom + pad && b.top < a.bottom + pad;
function chooseSides(id, mine) {
    const [up, down] = phone ? [1, -1] : [2, -2];
    const ys = mine.map(l => project(anchorOf(l)).y);
    const first = mine.length === 2 ? (ys[0] <= ys[1] ? [up, down] : [down, up]) : [mine[0].d.side > 0 ? up : down];
    const tries = mine.length === 2 ? [first, [first[1], first[0]], [up, up], [down, down]] : [first, [-first[0]]];
    const blocks = [$('.panel').getBoundingClientRect()];
    if (id === 'an-back') blocks.push(copy.getBoundingClientRect());   // the copy only goes out once the camera leaves this stop
    for (const sides of tries) {
        mine.forEach((l, i) => placeLabel(l.el, anchorOf(l), 1, sides[i]));
        const boxes = mine.map(l => l.el.querySelector('.plabel__text').getBoundingClientRect());
        const ok = boxes.every(b => b.left >= 4 && b.top >= 4 && b.right <= W() - 4 && b.bottom <= H() - 4 && !blocks.some(k => boxHit(b, k)))
            && !(boxes.length === 2 && boxHit(boxes[0], boxes[1], 6));
        if (ok || sides === tries[tries.length - 1]) { mine.forEach((l, i) => { l.side = (ok ? sides : first)[i]; }); if (ok) return; }
    }
}
function measureAnchors() {
    const keep = [shownE, shownFirst];
    explodeTo(1);
    anchors.clear();
    for (const stop of STOPS.filter(s => s.hold)) {
        const mine = labels.filter(l => l.d.key === stop.id);
        if (!mine.length) continue;
        view(track.sample(track.index(stop.id)), 1);
        for (const lb of mine) {
            const pivot = layerAt(lb.d.layer), t0 = performance.now();
            lb.pivot = sight(lb.d.layer, pivot);
            lb.moved = null;
            if (lb.pivot.on && !lb.pivot.hidden) continue;
            const found = nearestVisible(lb.d.layer, pivot);
            if (found) { anchors.set(lb, found); lb.moved = { px: Math.round(found.px), tries: found.tries, ms: Math.round(performance.now() - t0) }; }
        }
        chooseSides(stop.id, mine);
    }
    explodeTo(keep[0] < 0 ? 0 : keep[0], keep[1] ?? false);
}
function measureFirst() {
    pins.forEach(p => { const at = layerAt(p.layer); p.at = at; p.by = at ? hiddenBy(p.layer, at) : 'gone'; p.hidden = !!p.by; p.el.classList.toggle('is-hidden', p.hidden); });
    return pins.filter(p => p.hidden).length;
}

/* ---------- X-ray: the route, its stops and where each looks ---------- */
const xray = new T.Group();
xray.visible = false;
stage.scene.add(xray);
const ACCENT = new T.Color('#e39a5c'), INK = new T.Color('#f2e4d0');
const overlay = (o, order = 30) => { o.renderOrder = order; o.frustumCulled = false; return o; };
const tag = (o, kind) => { o.userData.kind = kind; return o; };
const lineMat = (color, opacity) => new T.LineBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, toneMapped: false });
const dotMat = (color, opacity = 1) => new T.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, toneMapped: false });
const stopTags = STOPS.filter(s => s.hold).map((s, i) => ({ s, el: makeEl('stoptag', `<b>${i + 1}</b><span>${s.name}</span>`) }));
let marker, sightLine, sightGeo;
function buildXray() {
    xray.clear();
    // The route: the camera's position at every vh of scroll.
    const pts = [];
    for (let s = 0; s <= track.length; s += .5) {
        const p = new T.Vector3(...track.at(s).pos);
        if (!pts.length || p.distanceTo(pts[pts.length - 1]) > 1e-3) pts.push(p);   // the camera stands still at a stop: one point, or the tube's frames turn to NaN
    }
    // A thin tube rather than a line, so the route reads at any pixel ratio (WebGL lines are one pixel wide).
    xray.add(tag(overlay(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), pts.length, .014, 5), dotMat(ACCENT, .95))), 'route'));
    // The watch's axis, dashed: every stop looks at a point on it.
    const axis = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(0, 0, -1.6), new T.Vector3(0, 0, 7.4)]),
        new T.LineDashedMaterial({ color: INK, dashSize: .12, gapSize: .09, transparent: true, opacity: .55, depthTest: false, depthWrite: false, toneMapped: false }));
    axis.computeLineDistances();
    xray.add(overlay(axis));
    const ball = new T.SphereGeometry(1, 16, 12);
    for (const k of track.keys) {
        if (!k.hold || k.id === 'caseback' || k.id === 'study') continue;
        const c = track.sample(track.index(k.id));
        const pos = new T.Vector3(...c.pos), tgt = new T.Vector3(...c.t);
        const stop = tag(overlay(new T.Mesh(ball, dotMat(ACCENT))), 'stop'); stop.scale.setScalar(.075); stop.position.copy(pos); stop.userData.stop = k.id; xray.add(stop);
        const aim = tag(overlay(new T.Mesh(ball, dotMat(INK, .9))), 'route'); aim.scale.setScalar(.04); aim.position.copy(tgt); xray.add(aim);
        xray.add(tag(overlay(new T.Line(new T.BufferGeometry().setFromPoints([pos, tgt]), lineMat(INK, .35))), 'route'));
    }
    // The flying camera: a small frustum that rides the route, and its line of sight.
    const f = [[0, 0, 0], [-.3, -.2, -.56], [.3, -.2, -.56], [.3, .2, -.56], [-.3, .2, -.56]].map(v => new T.Vector3(...v));
    const seg = [0, 1, 0, 2, 0, 3, 0, 4, 1, 2, 2, 3, 3, 4, 4, 1].map(i => f[i]);
    seg.push(new T.Vector3(-.12, .24, -.56), new T.Vector3(.12, .24, -.56), new T.Vector3(.12, .24, -.56), new T.Vector3(0, .37, -.56), new T.Vector3(0, .37, -.56), new T.Vector3(-.12, .24, -.56));   // which way is up
    marker = overlay(new T.LineSegments(new T.BufferGeometry().setFromPoints(seg), lineMat(INK, 1)), 31);
    marker.matrixAutoUpdate = false;
    xray.add(marker);
    sightGeo = new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]);
    sightLine = overlay(new T.Line(sightGeo, lineMat(ACCENT, .8)), 31);
    xray.add(sightLine);
}
/** The speed trace for the panel: how far the camera moves per vh of scroll, along the whole track. */
let traceHead = null;
function buildTrace() {
    const N = 400, v = [];
    let prev = track.at(0).pos, max = 0;
    for (let i = 1; i <= N; i++) {
        const s = track.length * i / N, p = track.at(s).pos;
        const sp = Math.hypot(p[0] - prev[0], p[1] - prev[1], p[2] - prev[2]) / (track.length / N);
        v.push([s, sp]); prev = p;
        if (s > track.H0('an-back') && s < track.H1('an-crystal')) max = Math.max(max, sp);   // scaled to the flight, the pull-back clipped
    }
    const x = (s) => (s / track.length * 1000).toFixed(1);
    const bands = track.keys.filter(k => k.hold).map(k => `<rect class="stopband" x="${x(k.h0)}" y="0" width="${(+x(k.h1) - +x(k.h0)).toFixed(1)}" height="100"/>`).join('');
    const line = v.map(([s, sp]) => `${x(s)},${(96 - Math.min(1.08, sp / max) * 82).toFixed(1)}`).join(' ');
    $('#trace').innerHTML = `<svg viewBox="0 0 1000 100" preserveAspectRatio="none">${bands}<line class="ax" x1="0" y1="96" x2="1000" y2="96"/><polyline class="v" points="${line}"/><line class="head" id="traceHead" x1="0" y1="0" x2="0" y2="100"/></svg><p>Camera speed along the scroll · shaded: the stops</p>`;
    traceHead = $('#traceHead');
}

/* ---------- one frame ---------- */
const cam = {};
function view(c, ev) {
    stage.view({ yaw: c.yaw, pitch: c.pitch, roll: c.roll, distance: c.distance ?? c.dist, target: c.t, fov: c.fov, offset: [c.ox, c.oy], follow: false, env: 0 });
    stage.renderer.toneMappingExposure = ev * EV;
}
const copy = $('#copy'), scrub = $('#scrub'), where = $('#where');
let lastWhere = '';
function render() {
    const s = st.sD, first = st.mode === 'first';
    const sf = reduced ? snapToStop(s) : s;   // reduced motion: the nearest stop, no travel
    track.at(sf, cam);
    if (first) {
        explodeTo(1, true);
        view(FIRST, 1.5);
    } else {
        // Open by the time the camera reaches the first layer (main.ts: from just after the caseback stop).
        explodeTo(ramp(sf, track.H1('caseback') + 4, track.H0('an-back') + 4));
        view(cam, cam.ev);
    }
    // Only the layer names speak during the flight: the copy goes out once the camera leaves the caseback and comes back
    // when the whole stack has settled after the crystal (c04, Sam: "not like low opacity in between").
    const out = first ? 1 : ramp(sf, track.H1('an-back') + 2, track.H1('an-back') + 14) * (1 - ramp(sf, track.H0('study') - 16, track.H0('study') - 4));
    copy.style.opacity = (1 - out).toFixed(3);
    copy.style.translate = `0 ${(10 * out).toFixed(1)}px`;
    copy.style.visibility = out > .99 ? 'hidden' : 'visible';
    const flightLabels = !first && !st.xray;
    labels.forEach((lb) => {
        const show = flightLabels ? track.labelShow(sf, lb.d.key, lb.nth) : 0;
        placeLabel(lb.el, show > .01 ? anchorOf(lb) : null, show, lb.side);
    });
    pins.forEach(p => { if (first && p.at && !st.xray) { const q = project(p.at); p.el.style.transform = `translate3d(${q.x.toFixed(1)}px, ${q.y.toFixed(1)}px, 0)`; p.el.style.visibility = 'visible'; } else p.el.style.visibility = 'hidden'; });
    // X-ray: the flying camera rides the route, and the shot is taken from the director's view.
    xray.visible = st.xray;
    if (st.xray) {
        marker.matrix.copy(camera.matrixWorld);
        const from = new T.Vector3().setFromMatrixPosition(camera.matrixWorld), to = first ? new T.Vector3(...FIRST.t) : new T.Vector3(...cam.t);
        sightGeo.attributes.position.setXYZ(0, from.x, from.y, from.z); sightGeo.attributes.position.setXYZ(1, to.x, to.y, to.z); sightGeo.attributes.position.needsUpdate = true;
        xray.children.forEach(o => { if (o.userData.kind === 'route' || o.userData.kind === 'stop') o.visible = !first; });   // the first try has one camera and no route
        view(DIRECTOR, 1.05);
        stopTags.forEach(({ s, el }) => {
            const k = track.keys[track.index(s.id)], q = project(new T.Vector3(...track.sample(track.index(s.id)).pos));
            el.style.transform = `translate3d(${(q.x + 12).toFixed(1)}px, ${(q.y - 9).toFixed(1)}px, 0)`;
            el.style.visibility = first ? 'hidden' : 'visible';
            el.classList.toggle('is-on', !first && Math.abs(track.map(sf).idx - track.index(k.id)) < .01);
        });
    } else stopTags.forEach(({ el }) => { el.style.visibility = 'hidden'; });
    watch.animate(st.clock);
    stage.render();
    // The panel follows the flight.
    if (document.activeElement !== scrub) scrub.value = String(Math.round(s));
    const m = track.map(sf), id = track.keys[m.key].id, next = track.keys.slice(m.key + 1).find(k => k.hold)?.id;
    const w = first ? 'Fixed angle' : m.phase === 'hold' ? NAMES[id] : `to ${NAMES[next] || NAMES.study}`;
    if (w !== lastWhere) { where.textContent = w; lastWhere = w; }
    if (traceHead) { const x = (sf / track.length * 1000).toFixed(1); traceHead.setAttribute('x1', x); traceHead.setAttribute('x2', x); }
}

/* ---------- controls ---------- */
const NOTES = {
    start: 'Playing the flight. Scroll, or drag the Flight slider, to take over.',
    still: 'Reduced motion: no travel. Each stop shows as a still, and the scroll cuts from one to the next.',
    takeover: 'Your scroll now. Each stop holds about 41 vh of scroll with the camera standing still, and each move eases out of one stop and into the next.',
    replay: 'From the back again: the bracelet slides out of the lugs, the layers lift along the axis, and the camera goes in behind the caseback.',
    slow: (on) => on ? 'A quarter speed: the autoplay, the weight on the scroll and the watch\'s own beat.' : 'Full speed.',
    xray: (on) => on ? 'The camera\'s route round the left of the stack (the crown sticks out on the right), a dot at each stop and a line to the point on the axis it looks at. The trace is its speed along the scroll: zero at every stop.' : 'Back in the camera.',
    first: (n) => `The first try (Chronos round 5): the whole stack from one angle, behind and below. The bracelet is the biggest shape in the frame and ${n} of ${PIN_LAYERS.length} layers stand behind another part (hollow dots).`,
    flight: 'The flight: a stop per layer, each framed on its own layer from a side where nothing stands in front of it.',
};
function setSlow(on) { st.k = on ? .25 : 1; $('#slow').setAttribute('aria-pressed', String(on)); }
function setXray(on) { st.xray = on; document.documentElement.classList.toggle('xray', on); $('#xray').setAttribute('aria-pressed', String(on)); }
function setMode(m) {
    st.mode = m;
    document.documentElement.classList.toggle('first', m === 'first');
    document.querySelector(`input[name="mode"][value="${m}"]`).checked = true;
    if (m === 'first') { st.auto = false; explodeTo(1, true); view(FIRST, 1.5); return measureFirst(); }
    return 0;
}
function replay() {
    if (st.mode === 'first') setMode('flight');
    st.sD = 0; st.autoS = 0; scrollToVh(0);
    st.auto = !reduced;
}
$('#replay').addEventListener('click', () => { replay(); say(reduced ? NOTES.still : NOTES.replay); if (reduced) render(); });
$('#slow').addEventListener('click', () => { setSlow(st.k === 1); say(NOTES.slow(st.k < 1)); });
$('#xray').addEventListener('click', () => { setXray(!st.xray); say(NOTES.xray(st.xray)); if (reduced) render(); });
document.querySelectorAll('input[name="mode"]').forEach(r => r.addEventListener('change', () => {
    const n = setMode(r.value);
    say(r.value === 'first' ? NOTES.first(n) : NOTES.flight);
    if (reduced) render();
}));
scrub.addEventListener('input', () => { takeOver(); scrollToVh(+scrub.value); if (reduced) { st.sD = +scrub.value; render(); } });
addEventListener('scroll', () => { if (reduced) { st.sD = scrollVh(); render(); } }, { passive: true });
// A resize rebuilds the keys (the phone framing, the lens shift) and measures the dots again (about 0.3 s), so it waits
// for the window to settle.
let resizing = 0;
addEventListener('resize', () => {
    clearTimeout(resizing);
    resizing = setTimeout(() => {
        const keep = scrollVh();
        buildTrack();
        lenis?.resize();
        scrollToVh(keep);
        if (st.mode === 'first') measureFirst();
        render();
    }, 200);
});

/* ---------- start ---------- */
const tt0 = performance.now();
buildTrack();
const trackMs = performance.now() - tt0;
lenis?.resize();
if (params.get('slow')) setSlow(true);
const startAt = params.get('at');
if (reduced) { st.sD = snapToStop(track.H0('an-train') + 1); scrollToVh(st.sD); say(NOTES.still); }
else if (startAt && track.index(startAt) !== undefined) { const k = track.keys[track.index(startAt)]; st.sD = (k.h0 + k.h1) / 2; scrollToVh(st.sD); say(NOTES.takeover); }
else { st.auto = true; say(NOTES.start); }
if (params.get('xray')) setXray(true);
let firstHidden = 0;
if (params.get('mode') === 'first') { firstHidden = setMode('first'); say(NOTES.first(firstHidden)); }
render();   // the first frame compiles every program, about 1.5 s, before the clock starts

let last = performance.now();
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, Math.max(0, (now - last) / 1000));
    last = now;
    lenis?.raf(now);
    if (st.auto) {
        st.autoS = Math.min(track.length, st.autoS + autoRate(st.autoS) * dt * st.k);
        scrollToVh(st.autoS);
        if (st.autoS >= track.length) st.auto = false;
    }
    // A second layer of weight on top of Lenis (main.ts): the flight follows the scroll at 3.4 per second.
    const target = scrollVh();
    st.sD += (target - st.sD) * (1 - Math.exp(-dt * 3.4 * st.k));
    if (Math.abs(target - st.sD) < 1e-3) st.sD = target;
    st.clock += dt * st.k;
    render();
}
if (!reduced) requestAnimationFrame(frame);

// For checks and recordings (demo/check.mjs, scripts/shoot.mjs): when the motion starts, and handles on the state.
const visibleMeshes = () => { const m = []; watch.root.traverseVisible(o => { if (o.isMesh) m.push(o); }); return m; };
window.__demo = {
    ready: performance.now(), buildMs, trackMs, reduced, phone,
    get state() { const m = track.map(reduced ? snapToStop(st.sD) : st.sD); return { s: st.sD, scroll: scrollVh(), auto: st.auto, k: st.k, xray: st.xray, mode: st.mode, explode: shownE, stop: m.phase === 'hold' ? track.keys[m.key].id : null, idx: m.idx, length: track.length }; },
    stops: () => track.keys.filter(k => k.hold).map(k => ({ id: k.id, h0: k.h0, h1: k.h1, t: k.t, labels: LABELS.filter(l => l.key === k.id).map(l => l.layer) })),
    layers: PIN_LAYERS,
    hold() { st.auto = false; },
    /** Put the flight at scroll s (vh) at once, with no weight, and draw it. */
    at(s) { st.auto = false; st.sD = s; scrollToVh(s); render(); return { ...cam, pos: [...cam.pos], t: [...cam.t], camera: camera.getWorldPosition(new T.Vector3()).toArray() }; },
    /** The route itself, no rendering: the camera at scroll s. */
    sample: (s) => { const c = track.at(s); return { pos: c.pos, t: c.t, yaw: c.yaw, pitch: c.pitch, distance: c.distance, idx: track.map(s).idx }; },
    explodeAt: (s) => ramp(s, track.H1('caseback') + 4, track.H0('an-back') + 4),
    /** Each label layer's anchor and its axial position (world z) with the watch fully open. */
    anchors() { explodeTo(1); return Object.fromEntries(PIN_LAYERS.map(l => [l, layerAt(l).toArray()])); },
    /** From the camera at stop `id` (mid-hold): distance to every layer's anchor, nearest first. */
    nearest(id) {
        const k = track.keys[track.index(id)]; this.at((k.h0 + k.h1) / 2);
        const c = camera.getWorldPosition(new T.Vector3());
        return PIN_LAYERS.map(l => ({ layer: l, d: layerAt(l).distanceTo(c) })).sort((a, b) => a.d - b.d);
    },
    /** From the camera at stop id: every layer's pivot ranked by how far it sits from the line of sight (camera to the
     *  point it looks at). The layers a stop names should be the ones it looks at. */
    sightRank(id) {
        const k = track.keys[track.index(id)]; this.at((k.h0 + k.h1) / 2);
        const c = camera.getWorldPosition(new T.Vector3()), u = new T.Vector3(...track.at((k.h0 + k.h1) / 2).t).sub(c).normalize();
        return PIN_LAYERS.map(l => { const a = layerAt(l).sub(c), along = a.dot(u); return { layer: l, off: a.addScaledVector(u, -along).length(), along }; }).sort((a, b) => a.off - b.off);
    },
    /** The labels on screen now: layer, opacity, the text box, and whether a part stands between the camera and the dot. */
    labels() {
        return labels.filter(({ el }) => el.style.visibility === 'visible' && +el.style.opacity > .01).map((lb) => { const { d, el } = lb;
            const r = el.querySelector('.plabel__text').getBoundingClientRect(), at = anchorOf(lb), q = project(at), t = sight(d.layer, at);
            return { layer: d.layer, text: d.text, key: d.key, o: +el.style.opacity, l: r.left, r: r.right, t: r.top, b: r.bottom, x: q.x, y: q.y, by: t.hidden, on: t.on, moved: lb.moved, pivot: lb.pivot };
        });
    },
    /** Every visible part's box along the route: the closest the camera comes to one (world units) and where. */
    clearance(step = .5) {
        let min = Infinity, worst = null, inside = [];
        const box = new T.Box3();
        for (let s = 0; s <= track.length; s += step) {
            explodeTo(this.explodeAt(s));
            const p = new T.Vector3(...track.at(s).pos), near = Math.max(.02, track.at(s).distance * .02);
            for (const part of watch.parts) {
                if (!part.object.visible) continue;
                box.makeEmpty().expandByObject(part.object);
                const d = box.distanceToPoint(p);
                if (d < min) { min = d; worst = { s: +s.toFixed(1), part: part.name, near }; }
                if (d <= near) inside.push({ s: +s.toFixed(1), part: part.name });
            }
        }
        render();
        return { min, worst, inside: inside.slice(0, 10), count: inside.length };
    },
    /** The first try: which layers it sees. */
    firstTry() { const n = setMode('first'); render(); return { hidden: n, of: PIN_LAYERS.length, layers: pins.map(p => ({ layer: p.layer, by: p.by })) }; },
    setMode, setXray, setSlow, replay, sight, nearestVisible, layerAt,
    xrayInfo: () => ({ visible: xray.visible, stops: xray.children.filter(o => o.userData.kind === 'stop' && o.visible).length, route: xray.children.some(o => o.userData.kind === 'route' && o.geometry.type === 'TubeGeometry' && o.visible), tags: [...document.querySelectorAll('.stoptag')].filter(e => e.style.visibility === 'visible').length }),
    meshes: () => visibleMeshes().length,
    stage, watch, track,
};
