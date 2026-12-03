// Light Pass demo: the Calibre C.01 in its studio, and a pass of light every time you stop turning it.
// The watch and its studio come from the procedural-watch skill (stage.js). The technique is ../../assets/light-pass.js.
// This file is the demo around it: the input and the rest detection, the warm-up behind the loader, the controls,
// the X-ray (the bar drawn in 3D and a plan seen from above) and the frame-time readout.
import * as T from 'three';
import { createStage } from '../../../procedural-watch/assets/stage.js';
import { createLightPass, PASS } from '../../assets/light-pass.js';

const params = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = () => innerWidth < 1000;
const $ = (s) => document.querySelector(s);
const note = $('#note'), stats = $('#stats');
const DEG = Math.PI / 180;

/* ---------- build: paint the loading line first, the build blocks the page ---------- */
await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
const t0 = performance.now();
const stage = createStage({ canvas: $('#gl'), edition: 'midnight' });
const buildMs = performance.now() - t0;
const { watch, renderer, scene, camera } = stage;
const gl = renderer.getContext();

/* ---------- the technique ---------- */
const pass = createLightPass(scene, { alwaysOn: params.get('mode') === 'always' });
const { bar } = pass;

// X-ray: the bar itself, drawn as an outline that lives on the light (hidden with it, so no light, no outline).
const outline = new T.LineSegments(
    new T.EdgesGeometry(new T.PlaneGeometry(1, 1)),
    new T.LineBasicMaterial({ color: 0xe39a5c, transparent: true, opacity: .85, depthTest: false, depthWrite: false, toneMapped: false }));
outline.renderOrder = 10;
outline.visible = false;
bar.add(outline);

/* ---------- the camera: where the watch is turned to, and how far the input has carried it ---------- */
// The page's hero: nearly face-on through a long lens, the case and dial filling the frame, a little from the left and
// below so the bezel's facets and the polished flank turn toward the arc the bar runs on.
const VIEW = { yaw: +(params.get('yaw') ?? -22), pitch: +(params.get('pitch') ?? -12), distance: +(params.get('dist') ?? 12.5), fov: +(params.get('fov') ?? 16) };
const st = {
    goal: { yaw: VIEW.yaw, pitch: VIEW.pitch }, cam: { yaw: VIEW.yaw, pitch: VIEW.pitch },
    vyaw: 0, drag: null, inputAt: -1e9, restAt: performance.now(), moving: false,
    clock: 0, k: 1, xray: false, frozen: false,
};
const REST_GAP = 300;   // ms with no input before the camera can count as still (the page's rule in main.ts)
const focus = new T.Vector3(0, 0, 0);

function view() {
    const p = phone();
    stage.view({ yaw: st.cam.yaw, pitch: st.cam.pitch, distance: VIEW.distance * (p ? 1.06 : 1), fov: VIEW.fov, offset: p ? [0, -.06] : [.17, -.02] });
}

/* ---------- warm-up: both versions of every shader, behind the loader ---------- */
// Show every mesh (hidden ones too) with culling off, and draw one real frame through the finishing pass, once with the
// bar and once without. renderer.compile alone is not enough: it builds programs for the screen (tone mapped), while
// the stage draws into a float target (not tone mapped), so every program would be built again on the first pass.
// ?nowarm skips the version with the bar, to show what that costs: the first pass compiles mid-page.
function warmUp() {
    const shown = [], culled = [];
    scene.traverse(o => {
        if (o === bar) return;
        if (!o.visible) { shown.push(o); o.visible = true; }
        if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; }
    });
    view();
    pass.place(camera, focus, VIEW.distance, .5);
    const render = () => { stage.invalidate(); stage.render(); };
    if (params.has('nowarm')) { bar.visible = false; render(); }
    else pass.warm(render);
    shown.forEach(o => { o.visible = false; });
    culled.forEach(o => { o.frustumCulled = true; });
    outline.visible = false;
    pass.state.phase = -1;
    pass.setAlwaysOn(pass.state.alwaysOn);
}
warmUp();
const programsAfterWarmUp = renderer.info.programs.length;
document.documentElement.classList.add('is-built');

/* ---------- X-ray: the plan seen from above ---------- */
// Lens at the bottom, the watch in the middle, the arc the bar runs on between them. The bar is drawn wider than it
// is (it is 7% of the camera's distance) so it reads, and the line from the bar to the watch to the lens is the
// reflection the camera sees.
const plan = $('#plan');
const P = { cx: 130, cy: 16, scale: 84 };   // the subject in the plan, and pixels per camera distance
plan.innerHTML = `
  <path id="pArc" fill="none" stroke="rgb(227 154 92 / .45)" stroke-dasharray="2 3"/>
  <path id="pFov" fill="rgb(242 228 208 / .05)" stroke="rgb(160 141 120 / .5)"/>
  <circle cx="${P.cx}" cy="${P.cy}" r="7" fill="#1a120e" stroke="#a08d78"/>
  <path id="pRay" fill="none" stroke="#fff1dc" stroke-width=".8" stroke-dasharray="1.5 2"/>
  <line id="pBar" stroke-linecap="round" stroke-width="3.2"/>
  <text x="${P.cx + 11}" y="${P.cy + 3}">watch</text>
  <text id="pLens" text-anchor="middle">lens</text>
  <text id="pLabel" text-anchor="middle"></text>`;
function drawPlan() {
    const r = PASS.radius * P.scale, lens = { x: P.cx, y: P.cy + P.scale };
    const at = (a, rr = r) => ({ x: P.cx + Math.sin(a * DEG) * rr, y: P.cy + Math.cos(a * DEG) * rr });
    const a0 = at(-PASS.arc), a1 = at(PASS.arc);
    plan.querySelector('#pArc').setAttribute('d', `M${a0.x.toFixed(1)} ${a0.y.toFixed(1)} A${r} ${r} 0 0 0 ${a1.x.toFixed(1)} ${a1.y.toFixed(1)}`);
    const half = Math.tan(stage.camera.getEffectiveFOV() * DEG / 2) * camera.aspect * P.scale * .55;
    plan.querySelector('#pFov').setAttribute('d', `M${lens.x} ${lens.y} L${lens.x - half} ${lens.y - P.scale * .55} L${lens.x + half} ${lens.y - P.scale * .55} Z`);
    const lensText = plan.querySelector('#pLens'); lensText.setAttribute('x', lens.x); lensText.setAttribute('y', lens.y + 10);
    const on = bar.visible && bar.intensity > .01, p = pass.state.phase;
    const a = p >= 0 ? -PASS.arc + 2 * PASS.arc * (p * p * (3 - 2 * p)) : -PASS.arc;
    const c = at(a), tx = Math.cos(a * DEG), ty = -Math.sin(a * DEG), w = 9;
    const line = plan.querySelector('#pBar');
    line.setAttribute('x1', (c.x - tx * w).toFixed(1)); line.setAttribute('y1', (c.y - ty * w).toFixed(1));
    line.setAttribute('x2', (c.x + tx * w).toFixed(1)); line.setAttribute('y2', (c.y + ty * w).toFixed(1));
    line.setAttribute('stroke', on ? '#fff1dc' : 'rgb(160 141 120 / .35)');
    line.setAttribute('stroke-dasharray', bar.visible ? '' : '2 2');
    line.style.filter = on ? `drop-shadow(0 0 ${(2 + 4 * bar.intensity / PASS.intensity).toFixed(1)}px #ffd9a8)` : '';
    // The reflection the lens sees: from the bar to the watch's surface, then to the lens.
    plan.querySelector('#pRay').setAttribute('d', on ? `M${c.x.toFixed(1)} ${c.y.toFixed(1)} L${P.cx} ${P.cy + 7} L${lens.x} ${lens.y - 2}` : '');
    const label = plan.querySelector('#pLabel');
    label.setAttribute('x', c.x.toFixed(1)); label.setAttribute('y', (c.y - 10).toFixed(1));
    label.textContent = on ? `bar ${Math.round(bar.intensity)}` : bar.visible ? 'bar, intensity 0' : 'no light in the scene';
}

/* ---------- controls ---------- */
const NOTES = {
    start: 'You are holding still, so a pass runs every 6 s. Drag or scroll to turn the watch: the pass stops at once and starts again 0.6 s after you stop.',
    replay: 'A pass starts as if you had just come to rest: 1.8 s from the left of the lens to the right.',
    slow: (on) => on ? 'A quarter speed: the pass takes 7.2 s, so you can follow the bar\'s reflection over the bezel, the crystal and the flank.' : 'Real time: a 1.8 s pass, then 4.2 s of nothing, while you stay still.',
    xray: (on) => on ? 'The bar is a RectAreaLight, 7% of the camera distance wide and 1.4 times it tall, on an arc in front of the watch. Between passes it is not in the scene at all.' : 'Back to the watch alone.',
    mode: (always) => always ? 'The first try: the bar stays in the scene at intensity 0 between passes. Every lit pixel evaluates it all the time. On the page, with the hall, it cost about 15%.' : 'The light is only in the scene for the 1.8 s of a pass. Both versions of every shader were built behind the loader, so switching compiles nothing.',
};
const say = (t) => { note.textContent = t; };
$('#replay').addEventListener('click', () => { pass.restart(); say(NOTES.replay); if (reduced) draw(); });
$('#slow').addEventListener('click', e => {
    const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', String(on));
    st.k = on ? .25 : 1;
    say(NOTES.slow(on));
});
function setXray(on) {
    st.xray = on;
    outline.visible = on;
    document.documentElement.classList.toggle('xray', on);
    $('#xray').setAttribute('aria-pressed', String(on));
    drawPlan();
    if (reduced) draw();
}
$('#xray').addEventListener('click', () => { setXray(!st.xray); say(NOTES.xray(st.xray)); });
function setMode(always) {
    pass.setAlwaysOn(always);
    const r = document.querySelector(`input[name="mode"][value="${always ? 'always' : 'pass'}"]`);
    if (!r.checked) r.checked = true;
    times.length = 0;
    if (reduced) draw();
}
document.querySelectorAll('input[name="mode"]').forEach(r => r.addEventListener('change', () => { setMode(r.value === 'always'); say(NOTES.mode(r.value === 'always')); }));
if (pass.state.alwaysOn) document.querySelector('input[name="mode"][value="always"]').checked = true;

/* ---------- input: drag or scroll to turn the watch ---------- */
const canvas = $('#gl');
const log = [];   // input, rest and pass events with their times, for the checks
const touched = (now) => { st.inputAt = now; log.push({ t: now, e: 'input' }); if (log.length > 400) log.shift(); };
canvas.addEventListener('pointerdown', e => {
    st.drag = { x: e.clientX, y: e.clientY, id: e.pointerId, t: performance.now() };
    st.vyaw = 0;
    touched(performance.now());
    try { canvas.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer has nothing to capture */ }
    canvas.classList.add('is-dragging');
});
canvas.addEventListener('pointermove', e => {
    if (!st.drag || e.pointerId !== st.drag.id) return;
    const now = performance.now(), dx = e.clientX - st.drag.x, dy = e.clientY - st.drag.y, dt = Math.max(8, now - st.drag.t) / 1000;
    st.drag.x = e.clientX; st.drag.y = e.clientY; st.drag.t = now;
    st.goal.yaw -= dx * .3;
    st.goal.pitch = Math.max(-60, Math.min(35, st.goal.pitch + dy * .25));
    st.vyaw = Math.max(-150, Math.min(150, -dx * .3 / dt));   // a short, heavy carry after letting go
    touched(now);
    if (reduced) { st.cam.yaw = st.goal.yaw; st.cam.pitch = st.goal.pitch; draw(); }
});
const endDrag = () => { if (!st.drag) return; st.drag = null; canvas.classList.remove('is-dragging'); if (performance.now() - st.inputAt > 80) st.vyaw = 0; };
canvas.addEventListener('pointerup', endDrag);
canvas.addEventListener('pointercancel', endDrag);
addEventListener('wheel', e => {
    if (e.target.closest?.('.panel')) return;
    e.preventDefault();
    st.goal.yaw += Math.max(-40, Math.min(40, e.deltaY)) * .12;
    touched(performance.now());
    if (reduced) { st.cam.yaw = st.goal.yaw; draw(); }
}, { passive: false });

/* ---------- frame ---------- */
const times = [];   // frame cost samples (ms): a draw, then a one-pixel read that waits for the GPU to finish it
const one = new Uint8Array(4);
function draw() {
    watch.animate(st.clock);
    if (st.xray) { outline.scale.set(bar.width, bar.height, 1); drawPlan(); }
    stage.render();
}
function timedDraw() {
    const t = performance.now();
    draw();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one);
    times.push(performance.now() - t);
    if (times.length > 40) times.shift();
}
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[s.length >> 1] : 0; };
let last = performance.now(), n = 0, statsAt = 0, wasOn = false;
function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    if (st.frozen) return;
    const sdt = dt * st.k;
    st.clock += sdt;
    // The carry after a drag, then the ease toward where the input left the watch.
    if (!st.drag && Math.abs(st.vyaw) > .5) { st.goal.yaw += st.vyaw * dt; st.vyaw *= Math.exp(-dt * 7); }
    const e = 1 - Math.exp(-dt * 6);
    st.cam.yaw += (st.goal.yaw - st.cam.yaw) * e;
    st.cam.pitch += (st.goal.pitch - st.cam.pitch) * e;
    // Still means: no input for 300 ms and the camera has arrived. Then the pass counts its own wait (0.6 s).
    const settled = Math.abs(st.goal.yaw - st.cam.yaw) < .02 && Math.abs(st.goal.pitch - st.cam.pitch) < .02 && Math.abs(st.vyaw) <= .5;
    const moving = !!st.drag || now - st.inputAt < REST_GAP || !settled;
    if (st.moving && !moving) { st.restAt = now; log.push({ t: now, e: 'rest' }); }
    st.moving = moving;
    view();
    pass.update({ camera, focus, dist: VIEW.distance, moving, dt: sdt, hero: 1, reduced });
    const t = performance.now();
    if (++n % 3 === 0) timedDraw(); else draw();
    // The frame a pass starts on: how many programs exist after drawing it, and how long the draw took on the CPU
    // (a shader compiled here would show as a long draw, the freeze the warm-up removes).
    const on = bar.visible && bar.intensity > 0;
    if (on && !wasOn) log.push({ t: now, e: 'pass', programs: renderer.info.programs.length, ms: performance.now() - t });
    if (!on && wasOn) log.push({ t: now, e: 'end' });
    wasOn = on;
    if (now - statsAt > 250) { statsAt = now; showStats(); }
}
function showStats() {
    const lit = bar.visible ? (bar.intensity > .01 ? `<b class="on">on</b> ${Math.round(bar.intensity)}` : '<b>in the scene</b> at 0') : '<b>not in the scene</b>';
    stats.innerHTML = `<span>frame <b>${times.length ? median(times).toFixed(1) : '…'} ms</b></span><span>light ${lit}</span><span><b>${renderer.info.programs.length}</b> programs</span>`;
}

/* ---------- start ---------- */
view();
say(reduced ? 'Reduced motion: no passes. The light is a moving thing, so the still watch is the composed frame.' : NOTES.start);
if (reduced) $('#cue').lastChild.textContent = 'Passes are off with reduced motion';
timedDraw();
showStats();
if (!reduced) requestAnimationFrame(frame);
else addEventListener('resize', () => requestAnimationFrame(() => { view(); draw(); }));

// For checks and recordings (demo/check.mjs, scripts/shoot.mjs).
window.__demo = {
    ready: performance.now(), buildMs, reduced, programsAfterWarmUp, warmed: !params.has('nowarm'),
    stage, pass, bar, log,
    get state() {
        return { still: pass.state.still, phase: pass.state.phase, passes: pass.state.passes, on: bar.visible && bar.intensity > 0, inScene: bar.visible,
            alwaysOn: pass.state.alwaysOn, k: st.k, xray: st.xray, moving: st.moving, inputAt: st.inputAt, restAt: st.restAt,
            programs: renderer.info.programs.length, frame: median(times), yaw: st.cam.yaw };
    },
    /** Stop the live loop (the checks then draw frames themselves). */
    freeze(on = true) { st.frozen = on; },
    /** Back to the hero view, at once. */
    home() { st.vyaw = 0; st.goal.yaw = st.cam.yaw = VIEW.yaw; st.goal.pitch = st.cam.pitch = VIEW.pitch; view(); },
    setMode, setXray,
    /**
     * Draw the watch with the bar at phase p and without it, at the same instant, and compare: where on screen the light
     * landed (centroid of the added light), how much, and where the watch is (its opaque pixels).
     */
    sampleAt(p) {
        const read = () => { const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); return { w, h, px }; };
        const was = pass.state.alwaysOn;
        pass.setAlwaysOn(false);
        view();
        pass.place(camera, focus, VIEW.distance, 0); bar.visible = false; stage.invalidate(); draw();
        const a = read();
        pass.place(camera, focus, VIEW.distance, p); stage.invalidate(); draw();
        const b = read();
        pass.setAlwaysOn(was);
        let sx = 0, sy = 0, sum = 0, minX = 1e9, maxX = -1e9, peak = 0;
        const lum = (px, i) => .2126 * px[i] + .7152 * px[i + 1] + .0722 * px[i + 2];
        const d = new Float32Array(a.w * a.h);
        for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) {
            const i = (y * a.w + x) * 4, k = y * a.w + x;
            if (a.px[i + 3] > 230) { if (x < minX) minX = x; if (x > maxX) maxX = x; }
            d[k] = lum(b.px, i) - lum(a.px, i);
            if (d[k] > 6) { sx += x * d[k]; sy += y * d[k]; sum += d[k]; if (d[k] > peak) peak = d[k]; }
        }
        // The brightest 2% of the added light, to follow the bar's reflection rather than the broad wash.
        const lit = [...d].filter(v => v > 6).sort((u, v) => v - u), cut = lit.length ? lit[Math.floor(lit.length * .02)] : Infinity;
        let tx = 0, tn = 0; const bins = new Array(16).fill(0);
        for (let k = 0; k < d.length; k++) {
            if (d[k] <= 6) continue;
            const x = k % a.w, u = (x - minX) / Math.max(1, maxX - minX);
            if (u >= 0 && u < 1) bins[Math.floor(u * 16)] += d[k];
            if (d[k] >= cut) { tx += x; tn++; }
        }
        const total = bins.reduce((s, v) => s + v, 0) || 1;
        return { p, x: sum ? sx / sum / a.w : null, y: sum ? 1 - sy / sum / a.h : null, top: tn ? tx / tn / a.w : null, added: sum / (a.w * a.h), peak,
            watch: [minX / a.w, maxX / a.w], bins: bins.map(v => +(v / total).toFixed(3)) };
    },
    /**
     * Frame cost in four states, interleaved so a busy GPU affects them alike: 'none' (the bar removed from the scene),
     * 'off' (between passes: in the scene, not visible), 'zero' (the first try: visible at intensity 0), 'on' (mid-pass).
     */
    perf(rounds = 8, per = 6) {
        const was = { alwaysOn: pass.state.alwaysOn };
        const out = { none: [], off: [], zero: [], on: [] };
        view();
        const set = (m) => {
            if (m === 'none') { scene.remove(bar); return; }
            if (!bar.parent) scene.add(bar);
            pass.place(camera, focus, VIEW.distance, .5);
            if (m === 'off') { bar.visible = false; bar.intensity = 0; }
            if (m === 'zero') { bar.visible = true; bar.intensity = 0; }
        };
        const time = () => { const t = performance.now(); draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); return performance.now() - t; };
        const modes = Object.keys(out);
        for (const m of modes) { set(m); time(); time(); }
        // The order turns every round, so whatever else is using the GPU lands on every state alike.
        for (let r = 0; r < rounds; r++) for (let j = 0; j < modes.length; j++) {
            const m = modes[(j + r) % modes.length];
            set(m); time();
            for (let i = 0; i < per; i++) out[m].push(time());
        }
        if (!bar.parent) scene.add(bar);
        pass.setAlwaysOn(was.alwaysOn);
        return Object.fromEntries(Object.entries(out).map(([m, a]) => [m, +median(a).toFixed(2)]));
    },
    /** The program one watch material uses with the bar and without it (two different programs, both already built). */
    programSwap() {
        let mesh = null;
        watch.root.traverse(o => { if (!mesh && o.isMesh && o.material.isMeshPhysicalMaterial && o.visible) mesh = o; });
        const props = renderer.properties.get(mesh.material);
        view();
        pass.place(camera, focus, VIEW.distance, .5); stage.invalidate(); draw();
        const withBar = props.currentProgram?.id;
        bar.visible = false; stage.invalidate(); draw();
        const without = props.currentProgram?.id;
        pass.setAlwaysOn(pass.state.alwaysOn);
        return { withBar, without, programs: renderer.info.programs.length, cached: props.programs?.size ?? null };
    },
};
