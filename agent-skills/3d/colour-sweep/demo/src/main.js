// Colour Sweep demo: the Chronos collection as one watch. Four editions of the Calibre C.01 stand in exactly the same
// place, all but one hidden. The camera rests on a part of the front and pans to the next, and on every pan the next
// edition sweeps across the watch in the direction the camera travels, behind a thin seam of light.
// The technique is ../../assets/colour-sweep.js. The watch and its studio come from the procedural-watch skill.
// This file is the demo around them: the rests and pans on a clock, the copy that follows the sweep, X-ray, the
// crossfade (the first try) and the hooks demo/check.mjs measures.
import * as T from 'three';
import { createStage, EDITIONS, EXPOSURE } from '../../../procedural-watch/assets/stage.js';
import { colourSweep, sweepDirection } from '../../assets/colour-sweep.js';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = () => innerWidth < 1000;   // the copy sits above the watch below this width (the CSS breakpoint)
const $ = (s) => document.querySelector(s);
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
const smoother = (x) => { const t = clamp01(x); return t * t * t * (t * (t * 6 - 15) + 10); };
const DEG = Math.PI / 180;

/* ---------- build: paint the loading line first, the watch blocks the page while it builds ---------- */
// The load event fires during the wait below, before the watch exists. A hook with no ready time yet tells
// scripts/shoot.mjs and demo/check.mjs to keep waiting instead of counting from page load.
window.__demo = { ready: null };
await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
const t0 = performance.now();
const stage = createStage({ canvas: $('#gl'), edition: 'midnight' });
const buildMs = performance.now() - t0;
const { renderer, scene, camera, watch } = stage;

// Four full copies of the one watch, one per edition, all at the origin. They share every geometry buffer, and each
// edition has its own material set (watch.setColorway), which is what lets each one wipe on its own side.
watch.root.visible = false;
const copies = EDITIONS.map(e => { const c = watch.clone(e.id); c.name = e.label; scene.add(c); return c; });
const kids = copies.map(c => new Map(watch.parts.map((p, i) => [p.name, c.children[i]])));
// Two editions share the frame during a sweep, so the collection has one exposure for all four instead of each
// edition's own (Chronos main.ts: 1.05 at the collection, against 0.96 to 1.18 per edition elsewhere).
renderer.toneMappingExposure = EXPOSURE * 1.05;

const sweep = colourSweep(copies, { centre: new T.Vector3(0, 0, 0), reach: 2.7 });

/* ---------- the rests (Chronos src/v2/collection.ts, BEATS and SWEEP) ---------- */
// t: the point looked at, relative to the watch (dial +z, twelve o'clock +y, crown +x). frame: how much of the watch
// fills the frame's height, in world units (1 unit = 21 mm). ox: the lens shift that keeps the watch right of the copy.
const BEATS = [
    { t: [-.3, .3, .1], yaw: -22, pitch: 9, fov: 22, frame: 2.6, ox: .2, part: 'the bezel at ten o\'clock, the dial and hands' },
    { t: [.62, .04, 0], yaw: 34, pitch: 3, fov: 22, frame: 2.45, ox: .21, part: 'the crown and the right flank' },
    { t: [-.05, -.2, .05], yaw: -12, pitch: 12, fov: 22, frame: 3.3, ox: .2, pframe: 3.9, part: 'the whole case and dial, three-quarters' },
    { t: [.25, 0, -.8], yaw: 74, pitch: 6, fov: 24, frame: 5, ox: .2, py: .12, pframe: 5.4, part: 'the watch in profile, the whole bracelet loop' },
];
// The direction each new edition sweeps across the watch, the way the camera pans: right, left, then round to the
// back. The page stopped there. The demo loops, so a fourth pan back to the bezel takes the camera's own direction.
const SWEEP = [[1, .15, 0], [-1, -.2, 0], [.6, 0, -1], null];
const PAN = 2.4;      // seconds a pan takes (about 2 s on the approved take, where the scroll drove it)
const REST = 2.6;     // seconds on each part before the next pan (the page held each edition until its story was in)
const FIRST = 1.4;    // the first pan starts soon, so the mechanism shows without a click
const SLOW = .2;

function beat(k) {
    const b = BEATS[k], p = phone();
    return { target: b.t, yaw: b.yaw, pitch: b.pitch, lf: Math.log(b.fov), lfr: Math.log(p ? b.pframe ?? b.frame * 1.12 : b.frame), ox: p ? 0 : b.ox, oy: p ? b.py ?? .1 : 0 };
}
function camAt(a, b, f) {
    const A = beat(a), B = beat(b), m = (x, y) => x + (y - x) * f;
    const fov = Math.exp(m(A.lf, B.lf)), frame = Math.exp(m(A.lfr, B.lfr));
    return { yaw: m(A.yaw, B.yaw), pitch: m(A.pitch, B.pitch), roll: 0, fov, distance: frame / (2 * Math.tan(fov * DEG / 2)),
        target: A.target.map((v, i) => m(v, B.target[i])), offset: [m(A.ox, B.ox), m(A.oy, B.oy)] };
}
/** Where the camera stands for a view, the same formula as stage.view. */
function camPos(v) {
    const t = new T.Vector3(...v.target), cp = Math.cos(v.pitch * DEG);
    return { target: t, position: new T.Vector3(Math.sin(v.yaw * DEG) * cp, Math.sin(v.pitch * DEG), Math.cos(v.yaw * DEG) * cp).multiplyScalar(v.distance).add(t) };
}
function dirOf(pan) {
    if (SWEEP[pan]) return new T.Vector3(...SWEEP[pan]).normalize();
    return sweepDirection(camPos(camAt(pan, (pan + 1) % 4, 0)), camPos(camAt(pan, (pan + 1) % 4, 1)));
}
const order = [0, 1, 2, 3];   // order[rest] = edition. Chronos c04 starts the loop from the edition picked in the hero.

/* ---------- state ---------- */
const st = {
    rest: 0, pan: null, restT: 0, clock: 0, k: 1, mode: 'wipe', xray: false, held: null, queued: false, auto: !reduced, first: true,
};

/* ---------- the copy follows the sweep's own position, so copy and colour can never disagree ---------- */
const stories = EDITIONS.map(e => document.querySelector(`.story[data-edition="${e.id}"]`));
const dots = [...document.querySelectorAll('.dots i')];
const edName = $('#edName'), edNote = $('#edNote'), edBox = $('.ed');
function copyFrame(a, b, f) {
    // The old story leaves as the sweep starts, the new one comes once the seam is past the watch's middle (f 0.28 and
    // 0.6 on the page). Driven from here, not by CSS transitions, so it keeps time with Slow motion and a stepped clock.
    stories.forEach((s, e) => {
        let o = 0, y = 0;
        if (e === a) { o = 1 - smooth((f - .12) / .16); y = -4 * (1 - o); }
        if (e === b && f > 0) { o = Math.max(o, smooth((f - .6) / .25)); y = 6 * (1 - o); }
        s.style.opacity = o.toFixed(3);
        s.style.filter = o > .995 || o < .005 ? '' : `blur(${(3 * (1 - o)).toFixed(2)}px)`;
        s.style.translate = `0 ${y.toFixed(2)}px`;
    });
    // One name out, then the next in (the page's labels: out over f 0.25 to 0.45, in over 0.55 to 0.75).
    const e = f < .5 ? a : b, o = f <= 0 ? 1 : f < .5 ? smooth((.45 - f) / .2) : smooth((f - .55) / .2);
    if (edName.dataset.e !== String(e)) { edName.dataset.e = String(e); edName.textContent = EDITIONS[e].label; edNote.textContent = EDITIONS[e].note; }
    edBox.style.opacity = o.toFixed(3);
    const s = smooth(f);
    dots.forEach((d, k) => d.style.setProperty('--p', String(k === a ? 1 - s : k === b ? s : 0)));
}

/* ---------- the first try: a crossfade, both editions drawn whole at part strength ---------- */
// Sam's first thought was opacity ("Find a way, maybe opacity"). Fading one opaque watch into another shows both
// through each other at half strength, the movement shows through the case, and see-through metal sorts badly.
const matsOf = copies.map(c => { const s = new Set(); c.traverse(o => { if (o.isMesh) s.add(o.material); }); return [...s].filter(m => !m.transparent); });
const ownTransparent = new Set();   // the crystal and the printing are see-through on their own, in both modes
copies.forEach(c => c.traverse(o => { if (o.isMesh && o.material.transparent) ownTransparent.add(o.material); }));
function setFadeMaterials(on) {
    matsOf.flat().forEach(m => { m.transparent = on; m.opacity = 1; m.needsUpdate = true; });
}
function opacity(e, v) { matsOf[e].forEach(m => { m.opacity = v; }); }
function fadeFrame(a, b, f) {
    sweep.show(a);
    const s = smooth(f);
    copies[b].visible = f > .002 && a !== b;
    opacity(a, a === b ? 1 : 1 - s);
    if (a !== b) opacity(b, s);
}

/* ---------- X-ray: the plane, the sweep's path, and the parts drawn twice ---------- */
const R = 2.3;
const planeMat = new T.ShaderMaterial({
    transparent: true, depthWrite: false, side: T.DoubleSide,
    uniforms: { uC: { value: new T.Color('#e39a5c') } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vUv; uniform vec3 uC;
    void main(){
      vec2 g = abs(fract(vUv * 12.) - .5) / fwidth(vUv * 12.);
      float grid = 1. - min(min(g.x, g.y), 1.);
      vec2 e = min(vUv, 1. - vUv) / fwidth(vUv);
      float edge = 1. - min(min(e.x, e.y) / 1.5, 1.);
      float fall = 1. - smoothstep(.25, .5, length(vUv - .5));
      gl_FragColor = vec4(uC * 2.2, (.025 + .12 * grid) * fall + .7 * edge);
    }`,
});
const planeMesh = new T.Mesh(new T.PlaneGeometry(2 * R, 2 * R), planeMat);
planeMesh.visible = false;
planeMesh.renderOrder = 10;
planeMesh.castShadow = false;
const arrow = new T.ArrowHelper(new T.Vector3(1, 0, 0), new T.Vector3(), 5.4, 0xe39a5c, .28, .14);
arrow.visible = false;
arrow.traverse(o => { if (o.material) { o.material.transparent = true; o.material.opacity = .85; o.material.depthTest = false; o.material.color.multiplyScalar(2.2); } o.renderOrder = 11; });
scene.add(planeMesh, arrow);
const svg = $('#xr');
const Z = new T.Vector3(0, 0, 1), _p = new T.Vector3(), _q = new T.Vector3();
function project(v) { _q.copy(v).project(camera); return { x: (_q.x * .5 + .5) * innerWidth, y: (-_q.y * .5 + .5) * innerHeight, z: _q.z }; }
function xrayFrame(pan) {
    const sw = sweep.state, on = st.xray && pan !== null;
    planeMesh.visible = on && sw.sweeping && st.mode === 'wipe';
    arrow.visible = on;
    if (!on) { if (svg.childElementCount) svg.replaceChildren(); xrayTwice = null; return; }
    const d = dirOf(pan), pl = sweep.plane();
    arrow.setDirection(d);
    arrow.position.copy(d).multiplyScalar(-sweep.reach);
    let html = '';
    const tag = (v, text, cls = '') => {
        const q = project(v); if (q.z > 1) return '';
        const w = text.length * 7.4 + 18, x = Math.max(8, Math.min(innerWidth - w - 8, q.x - w / 2));
        return `<rect class="tag" x="${x.toFixed(0)}" y="${(q.y - 12).toFixed(0)}" width="${w.toFixed(0)}" height="22" rx="3"/><text class="${cls}" x="${(x + 9).toFixed(0)}" y="${(q.y + 3).toFixed(0)}">${text}</text>`;
    };
    if (sw.sweeping && st.mode === 'wipe') {
        planeMesh.position.copy(pl.point);
        planeMesh.quaternion.setFromUnitVectors(Z, pl.normal);
        // A dot on every part the plane is crossing: the only parts drawn in both editions.
        let n = 0;
        for (const p of sweep.parts[sw.a]) {
            if (!p.own || !sweep.crossed(p)) continue;
            n++;
            const c = project(p.c);
            if (c.z < 1) html += `<circle class="dot" cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="3.5"/>`;
        }
        xrayTwice = n;
        // Which edition each side keeps.
        html += tag(pl.point.clone().addScaledVector(pl.normal, .8), `${EDITIONS[sw.a].label}, ahead of the plane`);
        html += tag(pl.point.clone().addScaledVector(pl.normal, -.8), `${EDITIONS[sw.b].label}, behind it`);
    } else {
        xrayTwice = 0;
        html += tag(d.clone().multiplyScalar(sweep.reach * .55), 'The next sweep\'s path');
    }
    svg.innerHTML = html;
}
let xrayTwice = null;

/* ---------- one frame of the collection: camera, sweep (or fade), copy, X-ray ---------- */
let current = { a: 0, b: 0, f: 0, pan: null };
function apply(rest, pan, f) {
    let a, b, v;
    if (pan === null) { a = b = order[rest]; v = camAt(rest, rest, 0); sweep.show(a); if (st.mode === 'fade') opacity(a, 1); }
    else {
        const to = (pan + 1) % 4;
        a = order[pan]; b = order[to]; v = camAt(pan, to, f);
        if (st.mode === 'wipe') sweep.sweep(a, b, f, dirOf(pan));
        else fadeFrame(a, b, f);
    }
    stage.view(v);
    copyFrame(a, b, pan === null ? 0 : f);
    current = { a, b, f: pan === null ? 0 : f, pan };
    xrayFrame(pan === null ? (st.xray ? st.rest : null) : pan);
}
/** The watch's moving parts on every copy on screen (the watch module's own animate, for any copy). */
const MOVING = ['Hour hand', 'Minute hand', 'Small seconds hand', 'Centre wheel', 'Third wheel', 'Fourth wheel', 'Escape wheel', 'Pallet fork', 'Balance', 'Barrel']
    .map(n => [watch.parts.find(p => p.name === n)?.object, kids.map(m => m.get(n))]).filter(([o]) => o);
function tick(seconds) {
    watch.animate(seconds);   // the hidden original keeps time (and sets the hairspring's shared uniform), the copies follow
    for (const [o, ks] of MOVING) ks.forEach((k, i) => { if (k && copies[i].visible) k.rotation.z = o.rotation.z; });
}
let calls = 0, lastCalls = 0;
function draw() {
    tick(st.clock);
    stage.render();
    const c = renderer.info.render.calls;
    calls = Math.min(c, lastCalls || c);   // the shadow map is redrawn every second frame, so the smaller of two frames
    lastCalls = c;
}

/* ---------- warm-up: every program the four editions need, compiled behind the loader ---------- */
// The page drew every mesh once behind its loader. Here: all four copies whole, through the real finishing pass.
copies.forEach(c => { c.visible = true; });
stage.render();
sweep.sweep(0, 1, .5, new T.Vector3(1, 0, 0));
stage.render();
copies.forEach(c => { c.visible = false; });
let postCalls = Infinity;   // the finishing pass's own full-screen draws, with no watch at all
for (let i = 0; i < 2; i++) { stage.render(); postCalls = Math.min(postCalls, renderer.info.render.calls); }
apply(0, null, 0);
draw(); draw();
const oneWatch = calls, bothWhole = 2 * (oneWatch - postCalls) + postCalls;
document.documentElement.classList.add('is-built');

/* ---------- controls ---------- */
const note = $('#note');
const say = (t) => { note.textContent = t; };
const NOTES = {
    start: 'Four editions stand in the same place, all but one hidden. Each pan brings the next one across the watch, the way the camera travels.',
    next: (k) => `Panning to ${BEATS[(k + 1) % 4].part}. ${EDITIONS[order[(k + 1) % 4]].label} sweeps across behind the seam.`,
    replay: 'Back to Midnight on the bezel, and the first pan again.',
    slow: (on) => on ? 'Five times slower. The seam crosses the watch in the middle of the pan, when the camera moves fastest.' : 'Real time: the seam crosses the watch face in about a third of a second.',
    xray: (on) => on ? 'The plane and its path. Ahead of it the old edition draws, behind it the new one, each discarding its pixels on the wrong side. Dots: the parts drawn twice.' : 'Back to the watch.',
    mode: (m) => m === 'wipe' ? 'The wipe: both editions stay solid, so there is never a moment with two watches.' : 'The first try: one edition fading out as the next fades in. Midway you see two watches through each other.',
    reduced: 'Reduced motion: no pans. Next edition cuts to the next part in its edition.',
};
function startPan() {
    if (st.pan) { st.queued = true; return; }
    if (reduced) { st.rest = (st.rest + 1) % 4; apply(st.rest, null, 0); draw(); return; }
    st.pan = { from: st.rest, t: 0 };
    st.first = false;
}
$('#next').addEventListener('click', () => { say(reduced ? NOTES.reduced : NOTES.next(st.pan ? (st.pan.from + 1) % 4 : st.rest)); st.held = null; startPan(); });
$('#replay').addEventListener('click', () => {
    say(NOTES.replay);
    st.held = null; st.pan = null; st.queued = false; st.rest = 0; st.restT = 0; st.first = true;
    if (reduced) { apply(0, null, 0); draw(); }
});
$('#slow').addEventListener('click', e => {
    const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', String(on));
    st.k = on ? SLOW : 1;
    say(NOTES.slow(on));
});
function setXray(on) {
    st.xray = on;
    $('#xray').setAttribute('aria-pressed', String(on));
    // Reduced motion: X-ray shows the next pan frozen halfway, as a still diagram.
    if (reduced) { if (on) st.held = { rest: st.rest, pan: st.rest, f: .5 }; else st.held = null; showStill(); }
}
$('#xray').addEventListener('click', () => { setXray(!st.xray); say(NOTES.xray(st.xray)); });
function setMode(m) {
    if (m === st.mode) return;
    st.mode = m;
    setFadeMaterials(m === 'fade');
    document.querySelector(`input[name="mode"][value="${m}"]`).checked = true;
    if (reduced) showStill();
}
document.querySelectorAll('input[name="mode"]').forEach(r => r.addEventListener('change', () => { setMode(r.value); say(NOTES.mode(r.value)); }));

/* ---------- the clock: requestAnimationFrame and performance.now ---------- */
let last = performance.now(), statAt = 0;
const stats = $('#stats');
function showStats(now) {
    if (now - statAt < 250) return;
    statAt = now;
    stats.textContent = `Draw calls ${calls} · one watch ${oneWatch} · both whole ${bothWhole}` +
        (xrayTwice !== null && st.mode === 'wipe' ? ` · drawn twice ${xrayTwice} of ${sweep.parts[0].filter(p => p.own).length} parts` : '');
}
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.25, Math.max(0, (now - last) / 1000));
    last = now;
    if (st.held) { apply(st.held.rest, st.held.pan, st.held.f); draw(); showStats(now); return; }
    const sdt = dt * st.k;
    st.clock += sdt;
    if (st.pan) {
        st.pan.t += sdt;
        if (st.pan.t >= PAN) {
            st.rest = (st.pan.from + 1) % 4; st.pan = null; st.restT = 0;
            if (st.queued) { st.queued = false; startPan(); }
        }
    } else {
        st.restT += sdt;
        if (st.auto && st.restT >= (st.first ? FIRST : REST)) startPan();
    }
    apply(st.pan ? st.pan.from : st.rest, st.pan ? st.pan.from : null, st.pan ? smoother(st.pan.t / PAN) : 0);
    draw();
    showStats(now);
}
function showStill() {
    if (st.held) apply(st.held.rest, st.held.pan, st.held.f); else apply(st.rest, null, 0);
    draw(); draw();
    showStats(performance.now() + 1e4);
}

/* ---------- start ---------- */
say(reduced ? NOTES.reduced : NOTES.start);
const ready = performance.now();
if (!reduced) requestAnimationFrame(frame);
else { showStill(); addEventListener('resize', () => requestAnimationFrame(showStill)); }

/* ---------- hooks for demo/check.mjs and recordings ---------- */
const gl = renderer.getContext();
function readCanvas() {
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return { w, h, px };
}
// Which side of the plane each pixel's surface lies on, and how far: r = ahead, g = behind, b = distance / 0.25 units.
const sideMat = new T.ShaderMaterial({
    uniforms: { uC: sweep.uniforms.uWipeC, uN: sweep.uniforms.uWipeDir, uT: sweep.uniforms.uWipeT },
    vertexShader: 'varying vec3 vP; void main(){ vP = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }',
    fragmentShader: 'uniform vec3 uC, uN; uniform float uT; varying vec3 vP; void main(){ float s = dot(vP - uC, uN) - uT; gl_FragColor = vec4(s > 0. ? 1. : 0., s < 0. ? 1. : 0., clamp(abs(s) / .25, 0., 1.), 1.); }',
});
function sideMap(e) {
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    const rt = new T.WebGLRenderTarget(w, h);
    const hidden = [];
    copies.forEach((c, k) => { c.visible = k === e; });
    copies[e].traverse(o => { if (o.isMesh && o.visible && ownTransparent.has(o.material)) { o.visible = false; hidden.push(o); } });
    sweep.parts[e].forEach(p => { p.k.visible = p.own; });
    const xr = [planeMesh.visible, arrow.visible]; planeMesh.visible = arrow.visible = false;
    scene.overrideMaterial = sideMat;
    const clear = renderer.getClearAlpha();
    renderer.setRenderTarget(rt); renderer.setClearAlpha(0); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null);
    scene.overrideMaterial = null; renderer.setClearAlpha(clear);
    const px = new Uint8Array(w * h * 4);
    renderer.readRenderTargetPixels(rt, 0, 0, w, h, px);
    rt.dispose();
    hidden.forEach(o => { o.visible = true; });
    [planeMesh.visible, arrow.visible] = xr;
    return px;
}
const lum = (p, i) => (.2126 * p[i] + .7152 * p[i + 1] + .0722 * p[i + 2]) / 255;
/** Chamfer distance (in pixels) from every pixel to the nearest pixel of a mask. */
function distanceTo(mask, w, h) {
    const d = new Float32Array(w * h).fill(1e9);
    for (let i = 0; i < w * h; i++) if (mask[i]) d[i] = 0;
    const a = 1, b = Math.SQRT2;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x; let v = d[i];
        if (x > 0) v = Math.min(v, d[i - 1] + a);
        if (y > 0) { v = Math.min(v, d[i - w] + a); if (x > 0) v = Math.min(v, d[i - w - 1] + b); if (x < w - 1) v = Math.min(v, d[i - w + 1] + b); }
        d[i] = v;
    }
    for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
        const i = y * w + x; let v = d[i];
        if (x < w - 1) v = Math.min(v, d[i + 1] + a);
        if (y < h - 1) { v = Math.min(v, d[i + w] + a); if (x < w - 1) v = Math.min(v, d[i + w + 1] + b); if (x > 0) v = Math.min(v, d[i + w - 1] + b); }
        d[i] = v;
    }
    return d;
}
function hold(pan, f, rest = pan) { st.held = { rest, pan, f }; apply(rest, pan, f); }

window.__demo = {
    ready, buildMs, reduced, oneWatch, bothWhole, postCalls, PAN, REST, FIRST,
    get state() {
        return { rest: st.rest, pan: st.pan ? { from: st.pan.from, f: smoother(st.pan.t / PAN) } : null, mode: st.mode, xray: st.xray, k: st.k, held: !!st.held,
            clock: st.clock, current: { ...current }, visible: copies.map(c => c.visible), sweep: sweep.state, calls };
    },
    stage, sweep, copies, BEATS,
    hold, release() { st.held = null; }, setMode, setXray,
    /** Draw calls for one frame at a pan and fraction (the smaller of two frames, as the shadow map alternates). */
    cost(pan, f, { cull = true } = {}) {
        hold(pan, f);
        if (!cull && st.mode === 'wipe' && f > .002 && f < .998) sweep.sweep(order[pan], order[(pan + 1) % 4], f, dirOf(pan), { cull: false });
        let m = Infinity;
        for (let i = 0; i < 2; i++) { stage.render(); m = Math.min(m, renderer.info.render.calls); }
        return m;
    },
    /** What X-ray is drawing right now. */
    xrayShown: () => ({ plane: planeMesh.visible, arrow: arrow.visible, dots: svg.querySelectorAll('.dot').length, tags: [...svg.querySelectorAll('text')].map(t => t.textContent) }),
    /** Frame cost at a pan and fraction: n frames drawn back to back, each waited for with a one-pixel read. ms. */
    perf(pan, f, n = 30) {
        hold(pan, f);
        const one = new Uint8Array(4), times = [];
        const once = () => { stage.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); };
        for (let i = 0; i < 4; i++) once();
        for (let i = 0; i < n; i++) { const t = performance.now(); once(); times.push(performance.now() - t); }
        times.sort((p, q) => p - q);
        return { median: +times[n >> 1].toFixed(2), p90: +times[Math.floor(n * .9)].toFixed(2) };
    },
    /** Which editions actually drew in one frame, counted per mesh by onBeforeRender (the main pass only). */
    draws(pan, f) {
        hold(pan, f);
        const n = copies.map(() => 0), meshes = [];
        copies.forEach((c, k) => c.traverse(o => { if (o.isMesh) { meshes.push([o, o.onBeforeRender]); o.onBeforeRender = () => { n[k]++; }; } }));
        stage.render();
        meshes.forEach(([o, f0]) => { o.onBeforeRender = f0; });
        return n;
    },
    /** The plane's normal against the camera's travel for one pan: in the world, and on the screen. */
    direction(pan) {
        const to = (pan + 1) % 4, d = dirOf(pan);
        const A = camPos(camAt(pan, to, 0)), B = camPos(camAt(pan, to, 1)), travel = B.position.clone().sub(A.position);
        hold(pan, .5);
        const right = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
        const cam2 = [travel.dot(right), travel.dot(up)];
        const at = (f) => { hold(pan, f); return project(sweep.plane().point); };
        const s0 = at(.35), s1 = at(.65), seam2 = [s1.x - s0.x, -(s1.y - s0.y)];
        const cos2 = (cam2[0] * seam2[0] + cam2[1] * seam2[1]) / (Math.hypot(...cam2) * Math.hypot(...seam2) || 1);
        return { world: d.dot(travel.clone().normalize()), screen: cos2, seamPx: Math.hypot(...seam2), auto: !SWEEP[pan], computed: sweepDirection(A, B).dot(d) };
    },
    /**
     * Mid-sweep, read the frame back and compare it with each edition drawn whole from the same camera. Pixels whose
     * surface lies ahead of the plane should match the old edition, pixels behind it the new one. The pixels the seam
     * brightens should sit on the plane (within 0.06 units) and on the line where it cuts the watch on screen.
     */
    probe(pan, f) {
        const a = order[pan], b = order[(pan + 1) % 4];
        hold(pan, f);
        draw(); draw();
        const M = readCanvas();
        // Each edition whole and solid, from the same camera (in crossfade mode too).
        const whole = (e) => { sweep.show(e); if (st.mode === 'fade') opacity(e, 1); stage.render(); return readCanvas().px; };
        const A = whole(a), B = whole(b);
        hold(pan, f);
        const S = sideMap(a);
        hold(pan, f); draw();
        const { w, h, px } = M, dpr = renderer.getPixelRatio();
        let aheadN = 0, aheadOk = 0, behindN = 0, behindOk = 0, glow = 0, glowOn = 0, glowBehind = 0, alpha = 0, alphaN = 0, diffN = 0, solid = 0;
        const boundary = new Uint8Array(w * h), glowPx = [];
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const i = (y * w + x), j = i * 4;
            const surf = S[j] > 127 || S[j + 1] > 127;
            if (surf && x > 0 && y > 0) {
                const l = j - 4, u = j - w * 4, side = S[j] > 127;
                if ((S[l] > 127 || S[l + 1] > 127) && (S[l] > 127) !== side) boundary[i] = 1;
                if ((S[u] > 127 || S[u + 1] > 127) && (S[u] > 127) !== side) boundary[i] = 1;
            }
            if (A[j + 3] < 200 || B[j + 3] < 200 || !surf) continue;
            alpha += px[j + 3] / 255; alphaN++;
            const dist = S[j + 2] / 255 * .25, ahead = S[j] > 127;
            const dAB = Math.abs(A[j] - B[j]) + Math.abs(A[j + 1] - B[j + 1]) + Math.abs(A[j + 2] - B[j + 2]);
            const dA = Math.abs(px[j] - A[j]) + Math.abs(px[j + 1] - A[j + 1]) + Math.abs(px[j + 2] - A[j + 2]);
            const dB = Math.abs(px[j] - B[j]) + Math.abs(px[j + 1] - B[j + 1]) + Math.abs(px[j + 2] - B[j + 2]);
            if (dAB > 36 && dist > .06) {
                if (ahead) { aheadN++; if (dA < dB) aheadOk++; } else { behindN++; if (dB < dA) behindOk++; }
                diffN++; if (Math.min(dA, dB) < dAB * .25) solid++;   // clearly one edition, not a mix of both
            }
            if (lum(px, j) - Math.max(lum(A, j), lum(B, j)) > 20 / 255) { glow++; if (dist < .06) glowOn++; if (!ahead) glowBehind++; glowPx.push(i); }
        }
        const dmap = distanceTo(boundary, w, h);
        const gd = glowPx.map(i => dmap[i] / dpr).sort((p, q) => p - q);
        let bN = 0; for (let i = 0; i < boundary.length; i++) bN += boundary[i];
        return {
            w, h, dpr, ahead: aheadN, aheadMatchA: aheadN ? aheadOk / aheadN : 0, behind: behindN, behindMatchB: behindN ? behindOk / behindN : 0,
            glow, glowOnPlane: glow ? glowOn / glow : 0, glowBehind: glow ? glowBehind / glow : 0, boundary: bN,
            glowToLine: gd.length ? { median: gd[gd.length >> 1], p95: gd[Math.floor(gd.length * .95)] } : null,
            watchAlpha: alphaN ? alpha / alphaN : 0, solid: diffN ? solid / diffN : 0, twice: sweep.state.twice, mode: st.mode,
        };
    },
};
