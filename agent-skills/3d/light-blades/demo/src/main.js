// Light Blades demo: a short dark hall with blades of light down both sides and the Calibre C.01 on a plinth at the
// end. Scroll (or drag) walks the camera toward it, and the blades answer the scroll.
// The watch and its studio come from the procedural-watch skill (stage.js). The technique is ../../assets/blades.js.
// This file is the demo around it: the hall's stone, the walk, the scroll easing, the controls and the X-ray chart.
import * as T from 'three';
import Lenis from 'lenis';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createStage } from '../../../procedural-watch/assets/stage.js';
import { createBlades, scrollSignal, SIGNAL } from '../../assets/blades.js';

const params = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const narrow = matchMedia('(max-width: 760px)').matches;
const phone = () => innerWidth < 1000;
const $ = (s) => document.querySelector(s);
const note = $('#note'), stats = $('#stats');

/* ---------- build: paint the loading line first, the build blocks the page ---------- */
await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
const t0 = performance.now();
const stage = createStage({ canvas: $('#gl'), edition: 'midnight', background: null });
const { watch, renderer, scene, camera } = stage;
const BASE = new T.Color('#0a0605');
scene.background = BASE;                       // an opaque hall: the far end fades into the page's base colour
scene.fog = new T.Fog(BASE, 12, 60);

/* ---------- the hall (staging, from Chronos hall.ts and hall-light.ts, cut down) ---------- */
// The page's hall: blades 14.3 units either side of the nave, a row every 7.2. This one is narrower and shorter, so
// a few blades stand behind the watch whichever way the camera looks.
const FLOOR = -7.5, FOOT = -7.43, TOP = 21.6;
const LANE = narrow ? 6.2 : 10.5, PITCH = 6.4, FIRST = 32, ROWS = 11;   // a phone's lens is narrow, so its nave is too
const positions = [];
for (let r = 0; r < ROWS; r++) for (const side of [-1, 1]) positions.push([side * LANE, FIRST - r * PITCH]);
const accent = new T.Color('#e39a5c');
const tint = new T.Color().setRGB(1, .85, .62).lerp(accent, .27);   // the page's hallTint for the Ember palette
const blades = createBlades({ positions, foot: FOOT, top: TOP, tint, accent, envMap: watch.env, narrow });
scene.add(blades.group);

// The stone takes the blades' light: a warm gradient beside each strip, dark bays between (stone.ts, simplified).
function stone(color, rough, envI) {
    const m = new T.MeshStandardMaterial({ color, roughness: rough, metalness: 0, envMap: watch.env, envMapIntensity: envI });
    m.onBeforeCompile = (s) => {
        s.uniforms.bladeTint = { value: tint };
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vStone;')
            .replace('#include <project_vertex>', '#include <project_vertex>\nvStone = (modelMatrix * vec4(transformed, 1.)).xyz;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vStone;\nuniform vec3 bladeTint;')
            .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        {
          float row = clamp(floor((${FIRST.toFixed(1)} - vStone.z) / ${PITCH.toFixed(1)} + .5), 0., ${(ROWS - 1).toFixed(1)});
          vec3 lamp = vec3(sign(vStone.x) * ${LANE.toFixed(2)}, clamp(vStone.y, ${FOOT.toFixed(2)}, ${TOP.toFixed(2)}), ${FIRST.toFixed(1)} - row * ${PITCH.toFixed(1)});
          vec3 toLamp = lamp - vStone;
          vec3 N = inverseTransformDirection(normal, viewMatrix);
          float incidence = max(0., dot(N, normalize(toLamp + vec3(0., .48, 0.))));
          reflectedLight.directDiffuse += bladeTint * diffuseColor.rgb * (.10 + 3.1 * incidence) / (1. + .30 * dot(toLamp, toLamp));
        }`);
    };
    return m;
}
const floor = new T.Mesh(new T.PlaneGeometry(80, 150), stone(0x0d0a08, .42, .12));
floor.rotation.x = -Math.PI / 2;
floor.position.set(0, FLOOR, 0);
const piers = [];
for (let r = 0; r < ROWS; r++) for (const side of [-1, 1]) {
    const g = new T.BoxGeometry(2.6, TOP - FLOOR + 2, 2.3);
    g.translate(side * (LANE + 1.45), (TOP + FLOOR) / 2 + 1, FIRST - r * PITCH - 1.32);
    piers.push(g);
}
const pierMesh = new T.Mesh(mergeGeometries(piers), stone(0x120d0b, .3, .2));
const plinth = new T.Mesh(new T.BoxGeometry(3.1, 4.2, 3.1), stone(0x120d0b, .3, .2));
plinth.position.set(0, FLOOR + 2.1, 0);
const poolTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,214,170,1)'); r.addColorStop(.45, 'rgba(255,190,130,.4)'); r.addColorStop(1, 'rgba(255,170,110,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(c);
})();
const pool = new T.Mesh(new T.PlaneGeometry(4.4, 4.4), new T.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: .38 }));
pool.rotation.x = -Math.PI / 2;
pool.position.set(0, FLOOR + 4.21, 0);
scene.add(floor, pierMesh, plinth, pool);
watch.root.position.set(0, -.7, 0);            // the watch floats above its plinth, as on the page
const buildMs = performance.now() - t0;

/* ---------- the walk: the scroll moves the camera down the nave toward the watch ---------- */
const lenis = new Lenis({ duration: 1.5, smoothWheel: true, wheelMultiplier: .9, autoRaf: false });   // the page's settings
const vh = () => innerHeight / 100;
const maxVh = () => Math.max(1, (document.documentElement.scrollHeight - innerHeight) / vh());
const signal = scrollSignal();
const st = { sD: 0, k: 1, clock: 0, xray: false, frozen: false, walk: null, drag: null, current: true };
// The camera arcs round the watch on its plinth, from the front left to the front right, the way the page's camera
// arcs round each watch it leaves. The blades behind the watch pass in parallax.
function place(sD) {
    const u = Math.max(0, Math.min(1, sD / maxVh()));
    const p = phone();
    const dist = (15.5 - 3 * u) * (p ? 1.12 : 1);
    const arc = narrow ? 16 : 32;   // degrees either side, so the lens stays inside the nave
    stage.view({ yaw: -arc + 2 * arc * u, pitch: 5 - 9 * u, distance: dist, fov: 26, target: [0, -.3, 0], offset: p ? [0, -.07] : [.1, -.02] });
    // The page's fog: it closes in behind the subject, so only the stretch of hall around it is lit.
    scene.fog.near = dist * .9 + 2.5;
    scene.fog.far = scene.fog.near + (p ? 11 + dist * .5 : 18 + dist * .8);
    return dist;
}

/* ---------- warm-up: every material once, behind the loader ---------- */
place(0);
blades.drive(signal.state, 0, scene.fog);
stage.invalidate();
stage.render();
document.documentElement.classList.add('is-built');

/* ---------- X-ray: the signal chart ---------- */
const chart = $('#chart'), cx = chart.getContext('2d');
const history = [];   // the last 4 s of { input, vel, energy }
function drawChart() {
    const w = chart.clientWidth, h = chart.clientHeight, d = Math.min(2, devicePixelRatio || 1);
    if (chart.width !== Math.round(w * d)) { chart.width = Math.round(w * d); chart.height = Math.round(h * d); }
    cx.setTransform(d, 0, 0, d, 0, 0);
    cx.clearRect(0, 0, w, h);
    const mid = h * .5, amp = h * .44, n = history.length, x = (i) => w - (n - 1 - i) * (w / 240);
    cx.strokeStyle = 'rgb(160 141 120 / .25)'; cx.lineWidth = 1;
    cx.beginPath(); cx.moveTo(0, mid + .5); cx.lineTo(w, mid + .5); cx.stroke();
    cx.fillStyle = 'rgb(160 141 120 / .7)'; cx.font = '9px "DM Mono", ui-monospace, monospace';
    cx.fillText('DOWN', 2, 10); cx.fillText('UP', 2, h - 3);
    if (!n) return;
    // energy as a filled area rising from the middle line (0 to 1), the speeds as lines (-1 to 1)
    cx.fillStyle = 'rgb(255 241 220 / .16)'; cx.strokeStyle = 'rgb(255 241 220 / .8)';
    cx.beginPath(); cx.moveTo(x(0), mid);
    history.forEach((s, i) => cx.lineTo(x(i), mid - s.energy * amp));
    cx.lineTo(x(n - 1), mid); cx.closePath(); cx.fill();
    for (const [key, colour, width] of [['input', '#a08d78', 1], ['vel', '#e39a5c', 1.6]]) {
        cx.strokeStyle = colour; cx.lineWidth = width; cx.beginPath();
        history.forEach((s, i) => (i ? cx.lineTo : cx.moveTo).call(cx, x(i), mid - s[key] * amp));
        cx.stroke();
    }
}

/* ---------- controls ---------- */
const NOTES = {
    start: 'The camera comes round as if you had scrolled: the pulses rush up the blades, then settle. Scroll down or up and they run with you, faster the faster you go.',
    replay: 'The walk down the hall, the way a visitor would scroll it, then a rest. Watch the pulses settle to a slow drift.',
    slow: (on) => on ? 'A quarter speed: the scroll, the camera and the blades all run on the same slowed clock.' : 'Real time.',
    xray: (on) => on ? 'Three numbers from the scroll drive one band term in both shaders: the speed, which follows 0.17 s behind, the energy, held at its peak and fading over 1.6 s, and the distance travelled, which the pulses ride on. The bands are tinted.' : 'Back to the blades alone.',
    mode: (current) => current ? 'Current, the option Sam picked: "I like current. This is premium", then 25% quieter.' : 'The first try: the blades breathe on a slow clock and never hear the scroll. "It feels static, even though we have a nice concept."',
};
const say = (t) => { note.textContent = t; };
const ease = (x) => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
function walk(from, to, seconds) {
    st.walk = { t: 0, from: from * vh(), to: to * maxVh() * vh(), seconds };
    lenis.scrollTo(st.walk.from, { immediate: true, force: true });
}
$('#replay').addEventListener('click', () => { say(NOTES.replay); if (reduced) return; walk(0, 1, 5.2); });
$('#slow').addEventListener('click', e => {
    const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', String(on));
    st.k = on ? .25 : 1;
    say(NOTES.slow(on));
});
function setXray(on) {
    st.xray = on;
    blades.uniforms.xray.value = on ? 1 : 0;
    document.documentElement.classList.toggle('xray', on);
    $('#xray').setAttribute('aria-pressed', String(on));
    drawChart();
    if (reduced) draw();
}
$('#xray').addEventListener('click', () => { setXray(!st.xray); say(NOTES.xray(st.xray)); });
function setCurrent(on) {
    st.current = on;
    blades.uniforms.current.value = on ? 1 : 0;
    const r = document.querySelector(`input[name="mode"][value="${on ? 'current' : 'static'}"]`);
    if (!r.checked) r.checked = true;
    if (reduced) draw();
}
document.querySelectorAll('input[name="mode"]').forEach(r => r.addEventListener('change', () => { setCurrent(r.value === 'current'); say(NOTES.mode(r.value === 'current')); }));
if (params.get('blades') === 'static') setCurrent(false);

/* ---------- input: the wheel goes to Lenis, a mouse drag scrolls the page, touch scrolls natively ---------- */
const canvas = $('#gl');
const stopWalk = () => { st.walk = null; };
addEventListener('wheel', stopWalk, { passive: true });
addEventListener('touchstart', stopWalk, { passive: true });
canvas.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse') return;
    stopWalk();
    st.drag = { y: e.clientY, id: e.pointerId };
    try { canvas.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer has nothing to capture */ }
    canvas.classList.add('is-dragging');
});
canvas.addEventListener('pointermove', e => {
    if (!st.drag || e.pointerId !== st.drag.id) return;
    const dy = e.clientY - st.drag.y;
    st.drag.y = e.clientY;
    lenis.scrollTo(Math.max(0, lenis.targetScroll - dy * 2.2), { immediate: true, force: true });
    if (reduced) draw();
});
const endDrag = () => { st.drag = null; canvas.classList.remove('is-dragging'); };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);

/* ---------- frame ---------- */
function draw() {
    blades.drive(signal.state, st.clock, scene.fog);
    if (st.xray) drawChart();
    stage.render();
}
function showStats() {
    const s = signal.state;
    stats.innerHTML = `<span>speed <b>${s.vel.toFixed(2)}</b></span><span>energy <b>${s.energy.toFixed(2)}</b></span><span>flow <b>${s.flow.toFixed(1)}</b></span>`;
}
/** One step of the demo's clock: the scroll, the eased camera, the signal, the blades. speed overrides the scroll. */
function advance(sdt, speed) {
    st.clock += sdt;
    if (st.walk) {
        const w = st.walk;
        w.t += sdt;
        lenis.scrollTo(w.from + (w.to - w.from) * ease(Math.min(1, w.t / w.seconds)), { immediate: true, force: true });
        if (w.t >= w.seconds) st.walk = null;
    }
    const s = scrollY / vh();
    // The page eases the camera toward the scroll (rate 3.4 a second). The blades read the eased value, not the raw
    // scroll, so they answer how the camera actually moves.
    if (speed === undefined) st.sD += (s - st.sD) * (reduced ? 1 : 1 - Math.exp(-sdt * 3.4));
    place(st.sD);
    signal.update(speed === undefined ? st.sD : null, sdt, speed);
    history.push({ input: signal.state.input, vel: signal.state.vel, energy: signal.state.energy });
    if (history.length > 240) history.shift();
}
let last = performance.now(), statsAt = 0;
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    if (st.frozen) return;
    lenis.raf(now);
    advance(dt * st.k);
    draw();
    if (now - statsAt > 200) { statsAt = now; showStats(); }
}

/* ---------- start ---------- */
say(reduced ? 'Reduced motion: no walk and no pulses. Scroll moves the camera, and the blades hold still.' : NOTES.start);
if (reduced) {
    $('#cue').lastChild.textContent = 'Scroll to move, the blades hold still';
    lenis.destroy();
    addEventListener('scroll', () => { st.sD = scrollY / vh(); place(st.sD); draw(); }, { passive: true });
    addEventListener('resize', () => requestAnimationFrame(() => { place(st.sD); draw(); }));
    draw();
} else {
    walk(0, .55, 3.4);   // the first screen walks in, so the response shows before any input
    requestAnimationFrame(frame);
}
showStats();

// For checks and recordings (demo/check.mjs, scripts/shoot.mjs).
window.__demo = {
    ready: performance.now(), buildMs, reduced, blades: positions.length,
    stage, signal, uniforms: blades.uniforms, lenis,
    get state() {
        const s = signal.state;
        return { sD: st.sD, scroll: scrollY / vh(), max: maxVh(), input: s.input, vel: s.vel, energy: s.energy, flow: s.flow, k: st.k, xray: st.xray,
            current: st.current, walking: !!st.walk, clock: st.clock };
    },
    history,
    /** Stop the live loop: the checks then step the clock themselves. */
    freeze(on = true) { st.frozen = on; if (!on) last = performance.now(); },
    walk, setXray, setCurrent,
    /** Put the camera at a point of the walk (0 to 1), with the signal at rest. */
    at(u) { st.walk = null; lenis.scrollTo(u * maxVh() * vh(), { immediate: true, force: true }); st.sD = u * maxVh(); place(st.sD); signal.reset(); signal.state.last = st.sD; draw(); },
    /** n steps of dt seconds. speed (-1 to 1) feeds the signal as if the camera moved that fast, without moving it. */
    step(n, dt, speed) { for (let i = 0; i < n; i++) advance(dt, speed); draw(); const s = signal.state; return { vel: s.vel, energy: s.energy, flow: s.flow, clock: st.clock }; },
    /**
     * The blade whose tube is longest on screen, and the brightness of the glow along it (bottom to top, `n` samples).
     * bandOnly: the same instant drawn with the response and without, subtracted, which leaves only the scroll's bands.
     */
    profile(n = 240, { bandOnly = false } = {}) {
        const gl = renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
        const grab = () => { draw(); const px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
        const px = grab();
        let base = null;
        if (bandOnly) { const was = blades.uniforms.current.value; blades.uniforms.current.value = 0; base = grab(); blades.uniforms.current.value = was; draw(); }
        const v = new T.Vector3(), sx = (p) => ((p.x + 1) / 2) * W, sy = (p) => ((p.y + 1) / 2) * H;   // GL rows count up
        let best = null;
        for (const [x, z] of positions) {
            const a = v.set(x, FOOT + 1.2, z).project(camera).clone(), b = v.set(x, TOP - 1.2, z).project(camera).clone();
            if (a.z > 1 || b.z > 1 || a.z < -1) continue;
            const depth = camera.position.distanceTo(v.set(x, 0, z));
            if (depth < 8 || depth > scene.fog.far) continue;
            const ax = sx(a), bx = sx(b), ay = Math.max(0, Math.min(H - 1, sy(a))), by = Math.max(0, Math.min(H - 1, sy(b)));
            if (Math.min(ax, bx) < W * .04 || Math.max(ax, bx) > W * .96) continue;
            const len = Math.abs(by - ay);
            if (!best || len > best.len) best = { x, z, ax, bx, ay: sy(a), by: sy(b), len, depth };
        }
        if (!best) return null;
        // The halo's glow falls to a third 0.24 units from the core: sample from 0.1 to 0.4 units out, in pixels.
        const pxPerUnit = best.len / (TOP - FOOT - 2.4), near = Math.max(2, Math.round(pxPerUnit * .1)), far = Math.max(near + 2, Math.round(pxPerUnit * .4));
        const lum = [];
        for (let i = 0; i < n; i++) {
            const f = i / (n - 1), yy = best.ay + (best.by - best.ay) * f, xx = best.ax + (best.bx - best.ax) * f;
            // The glow beside the tube, not the tube itself: its white-hot core is saturated whatever the band does.
            let sum = 0, cnt = 0;
            const L = (a, k) => .2126 * a[k] + .7152 * a[k + 1] + .0722 * a[k + 2];
            for (const sgn of [-1, 1]) for (let dx = near; dx <= far; dx++) {
                const X = Math.round(xx + sgn * dx), Y = Math.round(yy);
                if (X < 0 || X >= W || Y < 0 || Y >= H) continue;
                const k = (Y * W + X) * 4;
                sum += L(px, k) - (base ? L(base, k) : 0); cnt++;
            }
            lum.push(cnt ? sum / cnt : 0);
        }
        return { blade: [best.x, best.z], pixels: Math.round(best.len), units: TOP - FOOT - 2.4, lum };
    },
    /**
     * Frame cost, interleaved so a busy GPU lands on every state alike: the reactive blades ('current'), the static
     * blades of the first try ('static') and no blades ('none'), with the draw calls each way.
     */
    perf(rounds = 12, per = 5) {
        const gl = renderer.getContext(), one = new Uint8Array(4), out = { current: [], static: [], none: [] }, calls = {};
        const time = () => { const t = performance.now(); draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); return performance.now() - t; };
        const was = blades.uniforms.current.value, modes = Object.keys(out);
        for (let r = 0; r < rounds; r++) for (let j = 0; j < modes.length; j++) {
            const m = modes[(j + r) % modes.length];
            blades.group.visible = m !== 'none';
            blades.uniforms.current.value = m === 'current' ? 1 : 0;
            time();
            for (let i = 0; i < per; i++) out[m].push(time());
            calls[m] = renderer.info.render.calls;
        }
        blades.group.visible = true;
        blades.uniforms.current.value = was;
        const med = (a) => { const s = [...a].sort((x, y) => x - y); return +s[s.length >> 1].toFixed(2); };
        // The response's own cost on the CPU: the signal update, per frame.
        const t = performance.now(), probe = scrollSignal();
        for (let i = 0; i < 1e5; i++) probe.update(i * .01, 1 / 60);
        return { current: med(out.current), static: med(out.static), none: med(out.none), calls, signalUs: +((performance.now() - t) / 1e5 * 1000).toFixed(3) };
    },
    SIGNAL,
};
