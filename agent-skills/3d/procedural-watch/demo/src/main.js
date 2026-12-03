// Procedural Watch demo: the Calibre C.01 built in code, in its studio. Everything 3D comes from the skill's assets:
// stage.js (renderer, studio, finishing pass) and watch/ (the watch). This file is only the demo around it:
// the assembly on load, the turntable and drag, the editions, the explode slider, X-ray and the occlusion switch.
import * as T from 'three';
import { createStage, EDITIONS, HERO } from '../../assets/stage.js';

const params = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = () => innerWidth < 1000;
const $ = (s) => document.querySelector(s);
const note = $('#note');
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
const easeInOut = (x) => { const t = clamp01(x); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

/* ---------- the controls' markup that depends on data ---------- */
const SWATCH = { midnight: ['#1c1b1d', '#c99a86'], glacier: ['#a9adb3', '#a9d3e8'], verde: ['#14301f', '#e2cf9a'], sable: ['#c3a98a', '#c99a86'] };
const startEdition = EDITIONS.some(e => e.id === params.get('edition')) ? params.get('edition') : 'midnight';
$('#editions').insertAdjacentHTML('beforeend', EDITIONS.map(e => `<label class="seg"><input type="radio" name="edition" value="${e.id}"${e.id === startEdition ? ' checked' : ''}>` +
    `<span><i style="background:linear-gradient(135deg,${SWATCH[e.id][0]} 0 55%,${SWATCH[e.id][1]} 55%)"></i>${e.label}</span></label>`).join(''));

/* ---------- build: paint the loading line first, the build blocks the page ---------- */
await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
const t0 = performance.now();
const stage = createStage({ canvas: $('#gl'), edition: startEdition });
const buildMs = performance.now() - t0;
const { watch } = stage;
document.documentElement.classList.add('is-built');

/* ---------- the exploded study, as the page opens it ---------- */
// Each layer lifts along the watch's axis by its own step (watch/index.js STUDY), at 0.9 of the module's spacing.
// The bracelet goes first: its halves slide straight out of their lugs, up and down and out of the shot, the clasp
// with the lower half, and only then do the layers lift apart (Chronos src/v2/study.ts and stage.ts: Sam, 21 Nov,
// the bracelet "goes through everything, sliding down, it doesn't feel clean").
const SPREAD = .9;
const braceletOut = (p) => new T.Vector3(0, p.name.includes('12') ? 300 : -300, 0);
function explodeTo(t) {
    const tb = smooth(t / .5), tl = smooth((t - .3) / .7);
    for (const p of watch.parts) {
        if (p.layer === 'bracelet') { p.object.position.copy(p.home).addScaledVector(braceletOut(p), tb); p.object.visible = t <= .55; }
        else p.object.position.copy(p.home).addScaledVector(p.study, tl * SPREAD);
    }
    stage.invalidate();
}
// The opened stack's centre and radius, measured once on the real geometry (the bracelet left out of the box).
function openFrame() {
    explodeTo(1);
    watch.root.updateMatrixWorld(true);
    const box = new T.Box3(), b = new T.Box3();
    for (const p of watch.parts) if (p.layer !== 'bracelet') p.object.traverse(o => { if (o.isMesh) { o.geometry.computeBoundingBox(); box.union(b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)); } });
    const s = box.getBoundingSphere(new T.Sphere());
    explodeTo(0);
    return { target: s.center.toArray(), radius: s.radius };
}
const OPEN = openFrame();
// The page's view of the opened stack: from the dial's side, 34 degrees off the axis (study.ts DIR = [-.5, .3, .85]).
const STUDY_VIEW = { yaw: -30.5, pitch: 16.9 };

/* ---------- state ---------- */
const TURN = 6;          // degrees a second: one turn a minute
const st = {
    explode: reduced ? 0 : 1, yaw: reduced ? HERO.yaw : STUDY_VIEW.yaw, pitch: reduced ? HERO.pitch : STUDY_VIEW.pitch,
    clock: 0, k: 1, xray: false, xw: 0, occlusion: true, turning: !reduced,
    intro: reduced ? null : { t: 0 }, tween: null, drag: null, idleAt: 0, vyaw: 0,
};
const INTRO = { hold: .5, assemble: 2.8 };
// X-ray stands the opened stack upright and looks at it 65 degrees off its axis, so each layer's centre is clear of
// the next and the names can sit left and right of it (the page stood the study upright on phones the same way).
const XRAY_VIEW = { yaw: -64, pitch: 14, explode: .85 };
const DEG = Math.PI / 180;
// The roll that turns the watch's axis (+z, the dial side) to point straight up the screen, for a camera at yaw and
// pitch with the world's y up: the axis lands on screen at (-sin yaw, -cos yaw sin pitch), clockwise from up.
const uprightRoll = (yaw, pitch) => -Math.atan2(-Math.sin(yaw * DEG), -Math.cos(yaw * DEG) * Math.sin(pitch * DEG)) / DEG;

function view() {
    const e = smooth((st.explode - .3) / .7);   // the same timing as the layers (explodeTo), so the frame grows with the stack
    const p = phone();
    // Assembled, the case centred at the hero framing. Opened, a frame that holds the whole stack.
    const shutD = p ? 12.5 : 12.5, openD = OPEN.radius / Math.sin(HERO.fov * Math.PI / 360) * (p ? .95 : .92);
    const target = OPEN.target.map(v => v * e);
    let roll = 0;
    if (st.xw > 0) { let r = uprightRoll(st.yaw, st.pitch); while (r > 180) r -= 360; while (r < -180) r += 360; roll = r * smooth(st.xw); }
    const xw = smooth(st.xw);
    stage.view({ yaw: st.yaw, pitch: st.pitch, roll, distance: (shutD + (openD - shutD) * e) * (1 + (p ? .3 : .12) * xw), target, offset: p ? [0, -.01] : [.17, -.02 + .03 * xw] });
    stage.shadowSpan(st.explode > .02 ? 6 : 2.3);
}

/* ---------- X-ray: every assembly layer in its own colour, named beside it ---------- */
const GROUPS = [
    { layers: ['crystal'], text: 'Sapphire crystal', sub: 'Box sapphire, coated inside', c: '#9cc3ff' },
    { layers: ['bezel', 'bezelScrews'], text: 'Bezel', sub: '12 flats, 6 screws', c: '#e39a5c' },
    { layers: ['hands', 'handMinute', 'handSeconds'], text: 'Hands', sub: 'Faceted batons, lume', c: '#f2e4d0' },
    { layers: ['dial'], text: 'Skeleton dial', sub: 'Printed flange, applied indices', c: '#d9b56f' },
    { layers: ['motion'], text: 'Motion works', sub: '12 to 1 for the hour hand', c: '#9fd4b8' },
    { layers: ['bridges'], text: 'Bridges', sub: 'Côtes de Genève, anglage', c: '#8fa8d8' },
    { layers: ['balance'], text: 'Balance', sub: '2.5 Hz, the hairspring breathes', c: '#f0c46a' },
    { layers: ['train'], text: 'Wheel train', sub: '80, 75 and 80 teeth, 15 on the escape', c: '#f08a6c' },
    { layers: ['barrel'], text: 'Barrel', sub: '72 teeth, nine turns of spring', c: '#c58ad8' },
    { layers: ['plate'], text: 'Mainplate', sub: 'Perlage, a jewel under every pivot', c: '#7fc7d9' },
    { layers: ['case', 'crown'], text: 'Case and crown', sub: '44 mm, the crown out on its stem', c: '#b8a08a' },
    { layers: ['back', 'backScrews'], text: 'Caseback', sub: 'Sapphire window, 6 screws', c: '#a3b86f' },
    { layers: ['bracelet'], text: 'Bracelet', sub: 'Three rows, a folding clasp', c: '#8a8f9c' },
];
GROUPS.forEach(g => {
    g.parts = watch.parts.filter(p => g.layers.includes(p.layer));
    g.material = g.layers.includes('crystal') ? new T.MeshBasicMaterial({ color: g.c, transparent: true, opacity: .16, depthWrite: false })
        : new T.MeshStandardMaterial({ color: g.c, roughness: .42, metalness: .15, envMapIntensity: .9 });
    // The label's anchor: the middle of the layer, in each part's own frame (its meshes sit at the part's origin).
    g.centres = g.parts.map(p => { const box = new T.Box3(); p.object.children.forEach(m => { m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox); }); return { p, c: box.getCenter(new T.Vector3()) }; });
    const el = document.createElement('div');
    el.className = 'plabel';
    el.style.setProperty('--c', g.c);
    el.innerHTML = `<i></i><s></s><span><b>${g.text}</b><small>${g.sub}</small></span>`;
    $('#labels').append(el);
    g.el = el;
    g.line = el.querySelector('s');
});
const GLASS = new T.MeshBasicMaterial({ color: '#9cc3ff', transparent: true, opacity: .14, depthWrite: false });
const OVERLAY = /^(dial\.print|case\.engrave|clasp\.engrave)/;
function applyXray(on) {
    st.xray = on;
    document.documentElement.classList.toggle('xray', on);
    $('#xray').setAttribute('aria-pressed', String(on));
    if (on) {
        GROUPS.forEach(g => g.parts.forEach(p => p.object.traverse(o => {
            if (!o.isMesh) return;
            if (OVERLAY.test(o.userData.slot)) { o.visible = false; return; }
            o.material = o.userData.slot.startsWith('glass') ? GLASS : g.material;
        })));
        // Open the watch and stand it upright, then hold it still so the names can be read.
        st.intro = null;
        st.turning = false;
        st.tween = { t: 0, from: { yaw: st.yaw, pitch: st.pitch, explode: st.explode }, to: { ...XRAY_VIEW, explode: Math.max(st.explode, XRAY_VIEW.explode) } };
        if (reduced) { st.tween = null; Object.assign(st, { yaw: XRAY_VIEW.yaw, pitch: XRAY_VIEW.pitch, xw: 1 }); setExplode(Math.max(st.explode, XRAY_VIEW.explode)); }
    } else {
        watch.root.traverse(o => { if (o.isMesh && OVERLAY.test(o.userData.slot)) o.visible = true; });
        stage.setEdition(stage.edition);
        applyOcclusion(st.occlusion);
        st.turning = !reduced;
        st.idleAt = performance.now();
        if (reduced) { st.xw = 0; view(); }
    }
    stage.invalidate();
}
const _v = new T.Vector3(), _r = new T.Vector3();
function screen(v) { v.project(stage.camera); return { x: (v.x * .5 + .5) * innerWidth, y: (-v.y * .5 + .5) * innerHeight, z: v.z }; }
function placeLabels() {
    const show = st.xray && st.xw > .9;
    if (!show) { GROUPS.forEach(g => g.el.classList.remove('is-shown')); return; }
    // The stack's axis on screen and how wide the case is there: the names sit just outside the case, left and right.
    const c = screen(_v.fromArray(OPEN.target));
    _r.setFromMatrixColumn(stage.camera.matrixWorld, 0).multiplyScalar(1.15).add(_v.fromArray(OPEN.target));
    const half = Math.abs(screen(_r).x - c.x) + 14;
    const pts = GROUPS.map(g => {
        _v.set(0, 0, 0);
        let n = 0;
        for (const { p, c: m } of g.centres) { if (!p.object.visible) continue; _v.add(p.object.localToWorld(_r.copy(m))); n++; }
        return n ? screen(_v.multiplyScalar(1 / n)) : null;
    });
    // In order down the screen, alternating sides; a name too close to the last one on its side waits out.
    const order = pts.map((p, i) => ({ p, i })).filter(o => o.p && o.p.z < 1).sort((a, b) => a.p.y - b.p.y);
    const lastY = { l: -1e9, r: -1e9 };
    let side = 'r';
    for (const { p, i } of order) {
        const g = GROUPS[i];
        side = side === 'l' ? 'r' : 'l';
        if (p.y - lastY[side] < 34) side = side === 'l' ? 'r' : 'l';
        const ok = p.y - lastY[side] >= 34;
        g.el.classList.toggle('is-shown', ok);
        if (!ok) continue;
        lastY[side] = p.y;
        const colX = side === 'l' ? c.x - half : c.x + half;
        // Keep the name on screen: a long leader shortens before the words run off the edge.
        const textW = (g.textW ??= g.el.querySelector('span').offsetWidth), room = side === 'l' ? p.x - 6 - 13 - textW : innerWidth - 6 - p.x - 13 - textW;
        g.line.style.width = `${Math.max(8, Math.min(Math.abs(colX - p.x), room)).toFixed(0)}px`;
        g.el.classList.toggle('is-left', side === 'l');
        g.el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(${side === 'l' ? 'calc(-100% + 3.5px)' : '-3.5px'}, -50%)`;
    }
}

/* ---------- the first try: the studio's reflections with nothing occluding them ---------- */
// Watch round 1: "Reflections ignore occlusion, so recesses glowed." Three things occlude them now: the key light's
// shadow (finish.js uEnvShadow), the sky visibility baked per vertex (visibility.js) and contact shading (post.js).
const savedSky = new Map(), zeros = new Map();
function applyOcclusion(on) {
    st.occlusion = on;
    watch.root.traverse(o => {
        if (!o.isMesh) return;
        const u = o.material.userData?.uniforms?.uEnvShadow;
        if (u) { if (u.saved === undefined) u.saved = u.value; u.value = on ? u.saved : 0; }
        const g = o.geometry, sky = g.getAttribute('blockedSky');
        if (!on && sky && !savedSky.has(g)) {
            savedSky.set(g, sky);
            if (!zeros.has(sky.count)) zeros.set(sky.count, new T.BufferAttribute(new Uint8Array(sky.count), 1));
            g.setAttribute('blockedSky', zeros.get(sky.count));
        }
        if (on && savedSky.has(g)) { g.setAttribute('blockedSky', savedSky.get(g)); savedSky.delete(g); }
    });
    if (stage.post) stage.post.settings.contact = on ? 1 : 0;
    stage.invalidate();
}

/* ---------- controls ---------- */
const NOTES = {
    start: 'Every part was built from outlines and profiles in millimetres when the page opened. Drag to turn it.',
    replay: 'The exploded study closing: each layer travels along the watch\'s axis to where it was built.',
    slow: (on) => on ? 'One eighth speed. The escape wheel steps half a tooth per beat, five beats a second, and every wheel follows it through its real ratio.' : 'Real time: the balance at 2.5 Hz, the small seconds hand stepping five times a second.',
    xray: (on) => on ? 'Each assembly layer in its own colour. A part is one Group of meshes, one mesh per finish, so the exploded study only moves Groups.' : 'Back to the finishes: one MeshPhysicalMaterial per finish, shared by every part that wears it.',
    edition: (e) => `${e.label}: ${e.note}. Only the materials changed. The geometry, ${geoCount} buffers, is the same.`,
    explode: 'Each layer lifts by its own step along the axis, so the stack reads at an even spacing.',
    occ: (on) => on ? 'The studio\'s reflections are occluded three ways: a shadow-only key light, sky visibility baked per vertex, and contact shading from depth.' : 'The first try (watch round 1): metal reflects the studio even inside a gap, so every recess glows and the movement goes flat.',
};
const say = (t) => { note.textContent = t; };
const geoCount = (() => { const s = new Set(); watch.root.traverse(o => { if (o.isMesh) s.add(o.geometry); }); return s.size; })();

const slider = $('#explode'), out = $('#explodeOut');
function setExplode(v, fromSlider = false) {
    st.explode = clamp01(v);
    if (!fromSlider) slider.value = String(Math.round(st.explode * 100));
    out.textContent = `${Math.round(st.explode * 100)}%`;
    explodeTo(st.explode);
    view();
    if (reduced) draw();
}
slider.addEventListener('input', () => { st.intro = null; st.tween = null; setExplode(slider.value / 100, true); say(NOTES.explode); });
$('#replay').addEventListener('click', () => {
    say(NOTES.replay);
    if (reduced) { setExplode(0); return; }
    if (st.xray) applyXray(false);
    st.intro = { t: 0, yaw0: STUDY_VIEW.yaw, pitch0: STUDY_VIEW.pitch };
    st.tween = null;
});
$('#slow').addEventListener('click', e => {
    const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', String(on));
    st.k = on ? .125 : 1;
    say(NOTES.slow(on));
});
$('#xray').addEventListener('click', () => { applyXray(!st.xray); say(NOTES.xray(st.xray)); if (reduced) draw(); });
document.querySelectorAll('input[name="edition"]').forEach(r => r.addEventListener('change', () => {
    const e = EDITIONS.find(x => x.id === r.value);
    stage.setEdition(e.id);
    if (st.xray) applyXray(true);
    applyOcclusion(st.occlusion);
    say(NOTES.edition(e));
    if (reduced) draw();
}));
document.querySelectorAll('input[name="occ"]').forEach(r => r.addEventListener('change', () => {
    applyOcclusion(r.value === 'on');
    say(NOTES.occ(st.occlusion));
    if (reduced) draw();
}));

/* ---------- drag to orbit ---------- */
const canvas = $('#gl');
canvas.addEventListener('pointerdown', e => {
    st.drag = { x: e.clientX, y: e.clientY, id: e.pointerId, t: performance.now() };
    st.vyaw = 0;
    st.intro = null;
    try { canvas.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer has nothing to capture */ }
    canvas.classList.add('is-dragging');
});
canvas.addEventListener('pointermove', e => {
    if (!st.drag || e.pointerId !== st.drag.id) return;
    const dx = e.clientX - st.drag.x, dy = e.clientY - st.drag.y, now = performance.now();
    const dt = Math.max(8, now - st.drag.t) / 1000;
    st.drag.x = e.clientX; st.drag.y = e.clientY; st.drag.t = now;
    st.yaw -= dx * .35; st.pitch = Math.max(-80, Math.min(80, st.pitch + dy * .3));
    // A short, heavy carry after letting go: at most 180 degrees a second, gone in about half a second.
    st.vyaw = Math.max(-180, Math.min(180, -dx * .35 / dt));
    view();
    if (reduced) draw();
});
const endDrag = () => { if (!st.drag) return; st.drag = null; st.idleAt = performance.now(); canvas.classList.remove('is-dragging'); };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

/* ---------- frame ---------- */
const info = watch.info();
$('#stats').textContent = `${info.parts} parts · ${info.meshes} meshes · ${Math.round(info.uniqueTriangles / 1000)}k triangles · built in ${(buildMs / 1000).toFixed(1)} s`;
let last = performance.now(), frameAvg = 16, calls = 0;
function draw() {
    watch.animate(st.clock);
    placeLabels();
    stage.render();
    calls = stage.renderer.info.render.calls;
}
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    frameAvg += (dt * 1000 - frameAvg) * .05;
    const k = st.k, sdt = dt * k;
    st.clock += sdt;
    if (st.intro) {
        const it = st.intro;
        it.t += sdt;
        const a = easeInOut((it.t - INTRO.hold) / INTRO.assemble);
        if (it.yaw0 === undefined) { it.yaw0 = st.yaw; it.pitch0 = st.pitch; }
        setExplode(1 - a);
        // The camera comes round to the hero angle while the watch closes, then hands over to the turntable at its speed.
        const span = INTRO.hold + INTRO.assemble;
        const yawEnd = HERO.yaw;
        st.yaw = it.yaw0 + TURN * Math.min(it.t, span) + (yawEnd - it.yaw0 - TURN * span) * a;
        st.pitch = it.pitch0 + (HERO.pitch + 4 - it.pitch0) * a;
        if (it.t >= span) st.intro = null;
    } else if (st.tween) {
        const tw = st.tween;
        tw.t += sdt;
        const a = easeInOut(tw.t / 1.4);
        st.yaw = tw.from.yaw + (tw.to.yaw - tw.from.yaw) * a;
        st.pitch = tw.from.pitch + (tw.to.pitch - tw.from.pitch) * a;
        setExplode(tw.from.explode + (tw.to.explode - tw.from.explode) * a);
        if (tw.t >= 1.4) st.tween = null;
    }
    st.xw += ((st.xray && !st.tween ? 1 : st.xray ? easeInOut((st.tween?.t ?? 0) / 1.4) : 0) - st.xw) * (1 - Math.exp(-dt * 8));
    if (!st.intro && !st.drag) {
        if (Math.abs(st.vyaw) > .5) { st.yaw += st.vyaw * dt; st.vyaw *= Math.exp(-dt * 7); }
        else if (st.turning && now - st.idleAt > 2500) st.yaw += TURN * sdt;
    }
    view();
    draw();
}

/* ---------- start ---------- */
applyOcclusion(true);
setExplode(st.explode);
view();
draw();
say(NOTES.start);
if (!reduced) requestAnimationFrame(frame);
else addEventListener('resize', () => requestAnimationFrame(() => { view(); draw(); }));
addEventListener('resize', () => GROUPS.forEach(g => { g.textW = undefined; }));

// For checks and recordings (demo/check.mjs, scripts/shoot.mjs): when the motion starts, and handles on the state.
const meshes = () => { const m = []; watch.root.traverse(o => { if (o.isMesh) m.push(o); }); return m; };
window.__demo = {
    ready: performance.now(), buildMs, reduced,
    parts: watch.parts.length,
    get state() { return { explode: st.explode, yaw: st.yaw, pitch: st.pitch, xray: st.xray, occlusion: st.occlusion, edition: stage.edition, k: st.k, intro: !!st.intro, turning: st.turning, clock: st.clock, calls, fps: 1000 / frameAvg }; },
    stage, watch, GROUPS,
    hold(freeze = true) { st.intro = null; st.tween = null; st.turning = false; st.vyaw = 0; st.k = freeze ? 0 : 1; },
    setExplode, applyXray, applyOcclusion,
    setEdition(id) { document.querySelector(`input[name="edition"][value="${id}"]`).click(); },
    setView(yaw, pitch) { st.yaw = yaw; st.pitch = pitch; view(); },
    setClock(s) { st.clock = s; draw(); },
    draw,
    /** Every mesh's geometry and material, by uuid (a colourway swap must keep the first and change the second). */
    ids: () => meshes().map(m => [m.geometry.uuid, m.material.uuid]),
    /** NaN or infinite values in any position, normal or tangent. */
    badNumbers() {
        let bad = 0, n = 0;
        for (const g of new Set(meshes().map(m => m.geometry))) for (const k of ['position', 'normal', 'tangent']) {
            const a = g.getAttribute(k)?.array; if (!a) continue;
            n += a.length; for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) bad++;
        }
        return { bad, n };
    },
    /** Each part's offset from where it was built, in millimetres in the watch's own frame. */
    offsets: () => watch.parts.map(p => ({ name: p.name, layer: p.layer, d: p.object.position.clone().sub(p.home).toArray(), visible: p.object.visible })),
    /** Rotations of the moving parts (radians about the watch's axis). */
    turns: () => Object.fromEntries(['Hour hand', 'Minute hand', 'Small seconds hand', 'Centre wheel', 'Third wheel', 'Fourth wheel', 'Escape wheel', 'Balance', 'Barrel'].map(n => [n, watch.parts.find(p => p.name === n).object.rotation.z])),
    /** Draw one frame and read it back: the ground, the watch and its near-white highlights. */
    sample() {
        draw();
        const gl = stage.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const base = [10, 6, 5];   // the page's base colour, what the transparent canvas shows over at the edges
        let bg = 0, dark = 0, watchPx = 0, white = 0, lum = 0, corner = 0, cornerN = 0;
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4, a = px[i + 3] / 255;
            const c = [0, 1, 2].map(k => px[i + k] + base[k] * (1 - a));
            const l = (.2126 * c[0] + .7152 * c[1] + .0722 * c[2]) / 255;
            if (a < .02) bg++;
            if (l < .08) dark++;
            if (a > .9) { watchPx++; lum += l; if (Math.min(px[i], px[i + 1], px[i + 2]) >= 235) white++; }
            if ((x < w * .08 || x > w * .92) && (y < h * .08 || y > h * .92)) { corner += l; cornerN++; }
        }
        const n = w * h;
        return { w, h, background: bg / n, dark: dark / n, corner: corner / cornerN, watch: watchPx / n, white, whiteShare: white / Math.max(1, watchPx), watchLum: lum / Math.max(1, watchPx) };
    },
    /** Frame cost: n frames drawn back to back, each waited for with a one-pixel read. Median and 90th percentile, ms. */
    perf(n = 40, { shadows = false } = {}) {
        const gl = stage.renderer.getContext(), one = new Uint8Array(4), times = [];
        const once = () => { if (shadows) stage.invalidate(); draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); };
        for (let i = 0; i < 5; i++) once();
        for (let i = 0; i < n; i++) { const t = performance.now(); once(); times.push(performance.now() - t); }
        times.sort((a, b) => a - b);
        return { median: +times[n >> 1].toFixed(2), p90: +times[Math.floor(n * .9)].toFixed(2), calls: stage.renderer.info.render.calls, triangles: stage.renderer.info.render.triangles, w: gl.drawingBufferWidth, h: gl.drawingBufferHeight };
    },
    /** The X-ray names on screen: their boxes, to check none overlap or leave the screen. */
    labels: () => GROUPS.filter(g => g.el.classList.contains('is-shown')).map(g => { const r = g.el.querySelector('span').getBoundingClientRect(); return { text: g.text, l: r.left, r: r.right, t: r.top, b: r.bottom, c: g.c }; }),
};
