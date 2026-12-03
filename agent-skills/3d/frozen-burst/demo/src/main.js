// Frozen Burst demo. The watch and its studio come from the procedural-watch skill (stage.js, watch/). The technique
// is burst.js. This file is the demo around it: two copies of one watch at two stops, the clocks, a camera driven by a
// stand-in scroll, the timecode, X-ray, the first try, and a hook for checks.
import * as T from 'three';
import { createStage, HERO } from '../../../procedural-watch/assets/stage.js';
import { BEAT_HZ, TRAIN } from '../../../procedural-watch/assets/watch/layout.js';
import { SPRING_U } from '../../../procedural-watch/assets/watch/finish.js';
import { PLAY, clamp01, travel, burstEase, burstSpecs, pose, stepBurst, clockRate, implodeAt, rewindTravel } from './burst.js';

const params = new URLSearchParams(location.search);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s) => document.querySelector(s);
const phone = () => innerWidth < 1000;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
const DEG = Math.PI / 180;

/* ---------- Chronos numbers (src/v2/stage.ts) ---------- */
// How far (mm) and how much (radians) each layer travels in the burst before drag stops it.
const SPEED = { crystal: 110, bezel: 52, bezelScrews: 70, hands: 92, handMinute: 96, handSeconds: 88, backScrews: 50, dial: 70, motion: 64, bridges: 56, balance: 66, train: 60, barrel: 44, plate: 24, case: 0, crown: 46, back: 38, bracelet: 5 };
const SPIN = { crystal: .35, bezel: .22, bezelScrews: 1.4, hands: 1.1, handMinute: 1.0, handSeconds: 1.3, backScrews: 1.2, dial: .28, motion: .9, bridges: .5, balance: 1.2, train: 1.0, barrel: .6, plate: .18, case: 0, crown: 1.3, back: .3, bracelet: .04 };
// The bracelet opens with the burst: its halves hinge off the lugs and the clasp falls back behind everything
// (Sam, 20 Nov: "the first exploded view has a layering issue", the caseback flew straight back into the loop).
const OPEN = {
    "Bracelet, 12 o'clock": { dir: [0, 1, .2], speed: 8, spin: .7 },
    "Bracelet, 6 o'clock": { dir: [0, -1, .2], speed: 8, spin: -.7 },
    'Folding clasp': { dir: [0, 0, -1], speed: 52, spin: 0 },
};
// Chronos started the next watch at 0.6 of the burst's travel, framed for a close-up. The demo frames both stops the
// same way, so it starts from the whole pose (1). ?spread=0.6 shows the page's share.
const SPREAD = Math.max(.2, Math.min(1, Number(params.get('spread')) || 1));

/* ---------- the stand-in scroll: where things happen along it (0 to 1) ---------- */
const BURST_AT = .1;              // the burst is armed here, once the lens has turned to three quarters
const IMPLODE = [.6, .9];         // the next watch assembles over this stretch, in frame, before the camera comes to rest
const NEXT = new T.Vector3(-10, 4, -12);  // the next stop: up, to the left and deeper, like the page's movement station
// Camera keys: `at` is where the camera arrives, `to` where it leaves (a rest with a slow push-in between).
// Angles in degrees, distance in world units (1 unit = 21 mm). Hero angle from stage.js, burst key from story.ts.
// On the way into a key the camera can bend through `via` (a pull-back, so the scattered watch fits the frame), and
// `lead` makes the look turn first: it reaches the next watch by that share of the move, so the watch is in frame
// while it assembles (Chronos: "already looking up toward the movement, so the next watch is in frame early").
const KEYS = [
    { at: 0, to: .06, t: [0, 0, 0], yaw: HERO.yaw, pitch: -22, roll: 0, fov: 24, dist: 11.5, ox: .17, oy: -.02 },
    { at: .30, to: .50, t: [0, -.1, 1.5], yaw: -56, pitch: -10, roll: 4, fov: 30, dist: 11, ox: .22, oy: .02 },
    { at: .94, to: 1, t: NEXT.toArray(), yaw: -35, pitch: -18, roll: 0, fov: 24, dist: 11.5, ox: .17, oy: -.02, via: [-15, .8, 4.5], lead: .44 },
];
// The autoplay: the scroll a visitor might give it, as [seconds, scroll] points (eased between, linear in the rest).
const AUTO = [[0, 0], [.9, 0], [2.4, .30, 'ease'], [7.6, .50, 'line'], [11.8, 1, 'ease']];
const AUTO_END = 13.2;

/* ---------- build: paint the loading line first, the build blocks the page ---------- */
// The hook is there from the start with no ready time, so a recorder waits for the take instead of counting from load.
window.__frozen = { ready: null };
await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
const t0 = performance.now();
const stage = createStage({ canvas: $('#gl'), edition: 'midnight' });
const buildMs = performance.now() - t0;
const { watch } = stage;
const parts = watch.parts;
const N = parts.length;
const homes = parts.map(p => p.home.clone());
const homeQ = parts.map(p => p.object.quaternion.clone());
const specs = burstSpecs(parts, { speed: SPEED, spin: SPIN, override: OPEN });

// Two copies of one build. The hero bursts and stays frozen where it is. The next stop holds a clone that shares every
// geometry and material (clone keeps the child order, so part i is child i in both).
const nextRoot = watch.clone('midnight');
nextRoot.position.copy(NEXT);
stage.scene.add(nextRoot);
const copies = {
    hero: { root: watch.root, kids: parts.map(p => p.object), base: parts.map(() => new T.Quaternion()), rz: new Float64Array(N), tr: 0, spread: 1 },
    next: { root: nextRoot, kids: nextRoot.children.slice(0, N), base: parts.map(() => new T.Quaternion()), rz: new Float64Array(N), tr: 0, spread: SPREAD },
};
document.documentElement.classList.add('is-built');

/* ---------- time on a copy: the watch module's animate(), for any copy and any time ---------- */
const index = Object.fromEntries(parts.map((p, i) => [p.name, i]));
const DIAL0 = 10 * 3600 + 8 * 60 + 37;
const _z = new T.Quaternion(), Z = new T.Vector3(0, 0, 1);
function tick(c, seconds) {
    const set = (n, z) => { const i = index[n]; if (i !== undefined) c.rz[i] = z; };
    const beats = seconds * 2 * BEAT_HZ, beat = Math.floor(beats), f = beats - beat;
    const step = beat + T.MathUtils.smoothstep(f, .02, .16);
    const escape = step * (Math.PI * 2 / TRAIN.escape.teeth / 2);
    const fourth = -escape / 10, third = -fourth * 10 / 75, centre = -third * 10 / 80, barrel = -centre * 12 / 72;
    set('Escape wheel', escape); set('Fourth wheel', fourth); set('Third wheel', third); set('Centre wheel', centre); set('Barrel', barrel);
    const swing = 4.6 * Math.sin(seconds * Math.PI * 2 * BEAT_HZ + .4);
    set('Balance', swing);
    set('Pallet fork', (beat % 2 ? 1 : -1) * .14);
    const dial = DIAL0 + seconds;
    set('Hour hand', -Math.PI * 2 * dial / 43200);
    set('Minute hand', -Math.PI * 2 * dial / 3600);
    set('Small seconds hand', -Math.PI * 2 * Math.floor(dial * 2 * BEAT_HZ) / (2 * BEAT_HZ) / 60);
    for (let i = 0; i < N; i++) c.base[i].copy(homeQ[i]).multiply(_z.setFromAxisAngle(Z, c.rz[i]));
    return swing;
}

/* ---------- state ---------- */
const st = {
    s: 0, sD: 0,               // the stand-in scroll (target) and its smoothed value, which everything reads
    burst: 0,                  // the burst's clock, seconds (0 to PLAY)
    watchTime: 0, alive: 0, after: 0,
    a: 0,                      // how assembled the next watch is
    implode: params.get('first') !== '1',
    k: params.get('slow') === '1' ? .25 : 1,
    auto: !reduced && params.get('auto') !== '0', T: 0,
    xray: false, phase: '', dragging: false,
};
if (reduced) { st.s = st.sD = .4; st.burst = PLAY; }

/* ---------- the camera, from the smoothed scroll ---------- */
const orbit = (k, push = 0) => {
    const d = k.dist * (1 - .045 * push), cp = Math.cos(k.pitch * DEG);
    return new T.Vector3(...k.t).add(new T.Vector3(Math.sin(k.yaw * DEG) * cp, Math.sin(k.pitch * DEG), Math.cos(k.yaw * DEG) * cp).multiplyScalar(d));
};
/** The camera at smoothed scroll s: its position, what it looks at, its lens and where the subject sits on screen. */
function camAt(s) {
    const p = phone(), off = (k) => [p ? 0 : k.ox, p ? -.04 : k.oy];
    for (let i = 0; i < KEYS.length; i++) {
        const k = KEYS[i];
        if (s > k.to && i < KEYS.length - 1) continue;
        if (s >= k.at || i === 0) {   // resting on a key, pushing in a little
            const push = clamp01((s - k.at) / Math.max(1e-6, k.to - k.at));
            return { pos: orbit(k, push), t: new T.Vector3(...k.t), roll: k.roll, fov: k.fov, off: off(k) };
        }
        const a = KEYS[i - 1], raw = clamp01((s - a.to) / (k.at - a.to)), x = smooth(raw);
        const pa = orbit(a, 1), pb = orbit(k, 0);
        const pos = k.via ? pa.multiplyScalar((1 - x) ** 2).addScaledVector(new T.Vector3(...k.via), 2 * x * (1 - x)).addScaledVector(pb, x * x) : pa.lerp(pb, x);
        const look = k.lead ? smooth(raw / k.lead) : x;
        const t = new T.Vector3(...a.t).lerp(new T.Vector3(...k.t), look);
        const oa = off(a), ob = off(k);
        return { pos, t, roll: lerp(a.roll, k.roll, x), fov: Math.exp(lerp(Math.log(a.fov), Math.log(k.fov), x)), off: [lerp(oa[0], ob[0], x), lerp(oa[1], ob[1], x)] };
    }
}
const focus = new T.Vector3(), _d = new T.Vector3();
let keyAt = null, span = 0;
function placeCamera() {
    const c = camAt(st.sD);
    if (phone()) c.pos.sub(c.t).multiplyScalar(1.15).add(c.t);
    // stage.view takes an orbit, so turn the position and the look target into one.
    const d = c.pos.clone().sub(c.t), dist = d.length();
    stage.view({ yaw: Math.atan2(d.x, d.z) / DEG, pitch: Math.asin(d.y / dist) / DEG, roll: c.roll, fov: c.fov, distance: dist, target: c.t.toArray(), offset: c.off });
    focus.copy(c.t);
    // The shadow-only key light follows the watch the camera looks at (stage.view puts it on the view target, which
    // drifts between stops), with a wide box while that watch is open.
    const near = focus.distanceTo(watch.root.position) < focus.distanceTo(NEXT) ? 'hero' : 'next';
    const at = copies[near].root.position;
    _d.subVectors(at, watch.key.target.position);
    watch.key.position.add(_d);
    watch.key.target.position.copy(at);
    const open = near === 'hero' ? st.burst > 0 : copies.next.tr > 0;
    if (near !== keyAt) { keyAt = near; stage.invalidate(); }
    const want = open ? 6 : 2.3;
    if (want !== span) { span = want; stage.shadowSpan(want); }
    return near;
}

/* ---------- the autoplay ---------- */
function autoScroll(t) {
    for (let i = 1; i < AUTO.length; i++) {
        const [t1, s1, how] = AUTO[i], [t0a, s0] = AUTO[i - 1];
        if (t <= t1) { const x = clamp01((t - t0a) / (t1 - t0a)); return lerp(s0, s1, how === 'ease' ? smooth(x) : x); }
    }
    return AUTO[AUTO.length - 1][1];
}

/* ---------- X-ray: each part's home, its burst path and where it is now ---------- */
const xr = $('#xr'), xc = xr.getContext('2d');
const centres = parts.map(p => { const box = new T.Box3(); p.object.children.forEach(m => { if (m.isMesh) { m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox); } }); return box; });
const localC = centres.map(b => b.getCenter(new T.Vector3()));
const _p = new T.Vector3(), _q = new T.Quaternion(), _w = new T.Vector3();
let xrayDrawn = 0;
function sizeXray() { const r = Math.min(2, devicePixelRatio || 1); xr.width = Math.round(innerWidth * r); xr.height = Math.round(innerHeight * r); xc.setTransform(r, 0, 0, r, 0, 0); }
function toScreen(v) { v.project(stage.camera); return [(v.x * .5 + .5) * innerWidth, (-v.y * .5 + .5) * innerHeight, v.z]; }
// Where part i's centre is at travel tr on copy c, in world space (the same pose() the parts use).
function centreAt(c, i, tr, out) {
    const s = specs[i];
    _q.setFromAxisAngle(s.axis, s.spin * tr).multiply(c.base[i]);
    out.copy(localC[i]).applyQuaternion(_q).add(homes[i]).addScaledVector(s.dir, s.speed * tr * c.spread);
    return out.applyMatrix4(c.root.matrixWorld);
}
function drawXray() {
    xc.clearRect(0, 0, innerWidth, innerHeight);
    xrayDrawn = 0;
    if (!st.xray) return;
    const accent = '227, 154, 92', ink = '242, 228, 208';
    for (const c of Object.values(copies)) {
        if (!c.root.visible) continue;
        c.root.updateMatrixWorld(true);
        for (let i = 0; i < N; i++) {
            if (specs[i].speed * c.spread < .5) continue;   // the case middle stays put: it is the reference
            const pts = [];
            for (let k = 0; k <= 14; k++) pts.push(toScreen(centreAt(c, i, k / 14, _p)));
            if (pts.some(p => p[2] > 1 || p[2] < -1)) continue;
            xc.beginPath(); pts.forEach(([x, y], k) => k ? xc.lineTo(x, y) : xc.moveTo(x, y));
            xc.strokeStyle = `rgba(${accent}, .62)`; xc.lineWidth = 1.15; xc.setLineDash([4, 3]); xc.stroke(); xc.setLineDash([]);
            const [hx, hy] = pts[0];
            xc.beginPath(); xc.arc(hx, hy, 3.6, 0, Math.PI * 2); xc.strokeStyle = `rgba(${ink}, .85)`; xc.lineWidth = 1.1; xc.stroke();
            const [nx, ny] = toScreen(centreAt(c, i, c.tr, _p));
            xc.beginPath(); xc.arc(nx, ny, 3.2, 0, Math.PI * 2); xc.fillStyle = `rgb(${accent})`; xc.fill();
            xrayDrawn++;
        }
    }
}

/* ---------- the timecode: the watch's own time, what the second is doing, and its speed ---------- */
const clockEl = $('#clock'), clockState = $('#clockState'), clockTime = $('#clockTime'), clockSpeed = $('#clockSpeed');
const stamp = (sec) => {
    const whole = Math.floor(sec), ms = Math.floor((sec - whole) * 1000);
    const hms = [Math.floor(whole / 3600) % 24, Math.floor(whole / 60) % 60, whole % 60].map(n => String(n).padStart(2, '0')).join(':');
    return `${hms}<i>.${String(ms).padStart(3, '0')}</i>`;
};
let lastStamp = '';

/* ---------- notes ---------- */
const note = $('#note');
const say = (t) => { if (note.textContent !== t) note.textContent = t; };
const PHASE = {
    running: 'Running. The watch ticks at its real beat, five times a second.',
    burst: 'The burst runs on its own clock, 4.6 s: each part along its own vector, slowed by drag. The scroll only moves the camera.',
    frozen: 'Frozen. Every part holds where the burst left it, and the clock stands at 0×.',
    rewind: 'Rewind. The next watch starts in that same pose and flies home as you scroll, so it reads as the second played back.',
    whole: 'One second before the burst, the watch was whole. It ticks again.',
    first: 'The first try: the next watch is simply whole. Both blind judges read it as a cut, "the watch is whole again".',
};

/* ---------- one frame ---------- */
const trace = { frames: 0, minClear: Infinity, minClearAt: null, near: 0, frozenMove: 0, frozenFrames: 0, frozenPose: null, frozenErr: null,
    lastStart: null, rewindFrom: null, rewindGap: null, rewindFrames: 0, maxBack: 0, lastDist: null, endErr: null, phases: [] };
const _inv = new T.Matrix4(), _cam = new T.Vector3(), _lp = new T.Vector3();
let prevHero = null;
function snapshot(c) { return c.kids.map(k => ({ p: k.position.clone(), q: k.quaternion.clone() })); }
function poseGap(A, B) {
    let d = 0, ang = 0;
    for (let i = 0; i < N; i++) { d = Math.max(d, A[i].p.distanceTo(B[i].p)); ang = Math.max(ang, A[i].q.angleTo(B[i].q)); }
    return { mm: d, rad: ang };
}
function measure(dt) {
    trace.frames++;
    // Clearance: how close the lens comes to any part (each part's box in its own frame, so a turned part counts right).
    _cam.copy(stage.camera.position);
    trace.near = stage.camera.near;
    for (const [name, c] of Object.entries(copies)) {
        if (!c.root.visible) continue;
        for (let i = 0; i < N; i++) {
            const k = c.kids[i];
            if (!k.visible) continue;
            _lp.copy(_cam).applyMatrix4(_inv.copy(k.matrixWorld).invert());
            const d = centres[i].distanceToPoint(_lp) * k.matrixWorld.getMaxScaleOnAxis();
            if (d < trace.minClear) { trace.minClear = d; trace.minClearAt = { copy: name, part: parts[i].name, s: +st.sD.toFixed(3), phase: st.phase }; }
        }
    }
    // The freeze: once the burst has played, the hero's parts sit at the end of their travel and stay there.
    const hero = snapshot(copies.hero);
    if (st.burst >= PLAY) {
        if (!trace.frozenPose) {
            trace.frozenPose = hero;
            let err = 0;
            for (let i = 0; i < N; i++) err = Math.max(err, hero[i].p.distanceTo(_w.copy(homes[i]).addScaledVector(specs[i].dir, specs[i].speed)));
            trace.frozenErr = err;
        } else if (prevHero) {
            trace.frozenMove = Math.max(trace.frozenMove, poseGap(hero, prevHero).mm);
            trace.frozenFrames++;
        }
    }
    prevHero = hero;
    // The rewind: where the next watch starts, that every part only ever gets closer to home, and where it ends.
    if (st.implode && st.burst >= PLAY) {
        if (st.a <= 0) { trace.lastStart = snapshot(copies.next); trace.lastDist = null; }
        else {
            if (trace.lastStart && !trace.rewindFrom) {
                trace.rewindFrom = trace.lastStart;
                trace.rewindGap = poseGap(trace.lastStart, trace.frozenPose);
            }
            const dist = copies.next.kids.map((k, i) => k.position.distanceTo(homes[i]));
            if (trace.lastDist && st.auto) trace.maxBack = Math.max(trace.maxBack, ...dist.map((d, i) => d - trace.lastDist[i]));
            trace.lastDist = dist;
            if (st.a < 1) trace.rewindFrames++;
            if (st.a >= 1) {
                let mm = 0, rad = 0;
                copies.next.kids.forEach((k, i) => { mm = Math.max(mm, k.position.distanceTo(homes[i])); rad = Math.max(rad, k.quaternion.angleTo(copies.next.base[i])); });
                trace.endErr = { mm, rad };
            }
        }
    }
}

let last = performance.now(), frameAvg = 16;
const lastTr = [-1, -1];   // a fresh shadow map only when a copy's parts moved
function step(dt, rdt) {
    if (st.auto) { st.T += dt; st.s = autoScroll(st.T); if (st.T > AUTO_END) st.auto = false; }
    st.sD = reduced ? st.s : st.sD + (st.s - st.sD) * (1 - Math.exp(-dt * 3.4));
    if (Math.abs(st.s - st.sD) < 1e-4) st.sD = st.s;
    // Real time drives the burst. The scroll only arms it.
    st.burst = stepBurst(st.burst, dt, st.sD >= BURST_AT, reduced);
    const live = st.burst === 0;
    st.watchTime += dt * clockRate(st.burst);
    st.alive += dt;
    // The next watch: scattered in the burst's pose until the scroll reaches the stretch, whole after it.
    st.a = st.implode && !reduced ? implodeAt(st.sD, IMPLODE[0], IMPLODE[1]) : 1;
    const rewinds = st.implode && !reduced && !live;   // reduced motion: the next watch is simply whole, as on the page
    st.after = rewinds && st.a >= 1 ? st.after + dt : 0;
    const rewound = rewinds ? st.a : 0;

    // Pose both copies with the same function. The hero runs the travel forward on its clock, the next one backwards on
    // the scroll. On the next watch the second also runs back: its wheels start where the hero's froze.
    const swingHero = tick(copies.hero, st.watchTime);
    copies.hero.tr = travel(burstEase(st.burst / PLAY));
    pose(copies.hero.kids, homes, copies.hero.base, specs, copies.hero.tr, 1);
    const swingNext = tick(copies.next, st.implode ? st.watchTime - rewound + st.after : st.alive);
    copies.next.tr = st.implode && !reduced ? rewindTravel(st.a) : 0;
    pose(copies.next.kids, homes, copies.next.base, specs, copies.next.tr, SPREAD);

    const near = placeCamera();
    SPRING_U.uBalance.value = near === 'hero' ? swingHero : swingNext;   // one hairspring uniform: it follows the watch in view
    if (copies.hero.tr !== lastTr[0] || copies.next.tr !== lastTr[1]) { lastTr[0] = copies.hero.tr; lastTr[1] = copies.next.tr; stage.invalidate(); }

    // What the second is doing, for the timecode and the notes.
    const playing = !live && st.burst < PLAY, rewinding = rewound > 0 && rewound < 1;
    const whole = rewinds && st.a >= 1;
    const state = live ? 'Running' : rewinding ? 'Rewind' : playing ? 'Slow motion' : whole ? 'Running' : 'Frozen';
    const rate = clockRate(st.burst);
    const speed = live || whole ? '1×' : rewinding ? '−1×' : playing ? `1/${Math.max(2, Math.round(1 / Math.max(rate, 1e-4)))}×` : '0×';
    const text = stamp(DIAL0 + st.watchTime - rewound + st.after);
    if (text !== lastStamp) { clockTime.innerHTML = text; lastStamp = text; }
    if (clockState.textContent !== state) clockState.textContent = state;
    if (clockSpeed.textContent !== speed) clockSpeed.textContent = speed;
    clockEl.dataset.state = state.toLowerCase().replace(' ', '-');
    const phase = live ? 'running' : playing ? 'burst' : !st.implode && st.sD > IMPLODE[0] ? 'first' : rewinding ? 'rewind' : whole ? 'whole' : 'frozen';
    if (phase !== st.phase) { st.phase = phase; trace.phases.push([phase, +st.sD.toFixed(3)]); if (!st.noteHold) say(PHASE[phase]); }
    if (!st.dragging) scrub.value = String(Math.round(st.s * 1000));
    scrubOut.textContent = `${Math.round(st.s * 100)}%`;
    if (rdt) frameAvg += (rdt * 1000 - frameAvg) * .05;
}
function draw() { stage.render(); drawXray(); }
function frame(now) {
    requestAnimationFrame(frame);
    const rdt = Math.max(0, Math.min(.1, (now - last) / 1000));
    last = now;
    step(rdt * st.k, rdt);
    draw();
    measure(rdt * st.k);
}

/* ---------- controls ---------- */
const scrub = $('#scrub'), scrubOut = $('#scrubOut');
const NOTES = {
    replay: 'From the top: a whole watch, the burst, the freeze, then the rewind into the next stop.',
    slow: (on) => on ? 'Four times slower: the burst clock, the autoplay and the watch all run at a quarter.' : 'Real time. The burst takes 4.6 s.',
    xray: (on) => on ? 'Ring: where a part sits in the whole watch. Dashed line: its burst path, the same on both watches. Dot: where it is now.' : 'X-ray off.',
    scrub: 'The scrub stands in for the page\'s scroll. It moves the camera and rewinds the next watch. Past the trigger, the burst keeps its own clock.',
    next: (on) => on ? 'Rewound: the next watch is the same burst played backwards, Sam\'s Implode.' : PHASE.first,
};
function hold(t) { say(t); st.noteHold = true; clearTimeout(hold.t); hold.t = setTimeout(() => { st.noteHold = false; }, 3200); }
function replay() {
    Object.assign(st, { s: 0, sD: 0, burst: 0, watchTime: 0, alive: 0, after: 0, a: 0, T: 0, auto: !reduced, phase: '' });
    Object.assign(trace, { frames: 0, minClear: Infinity, minClearAt: null, frozenMove: 0, frozenFrames: 0, frozenPose: null, frozenErr: null, lastStart: null, rewindFrom: null, rewindGap: null, rewindFrames: 0, maxBack: 0, lastDist: null, endErr: null, phases: [] });
    prevHero = null;
    if (reduced) { st.s = st.sD = .4; st.burst = PLAY; once(); }
}
$('#replay').addEventListener('click', () => { replay(); hold(NOTES.replay); });
$('#slow').addEventListener('click', e => {
    const on = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    e.currentTarget.setAttribute('aria-pressed', String(on));
    st.k = on ? .25 : 1;
    hold(NOTES.slow(on));
});
function setXray(on) {
    st.xray = on;
    $('#xray').setAttribute('aria-pressed', String(on));
    document.documentElement.classList.toggle('xray', on);
    if (reduced) once();
}
$('#xray').addEventListener('click', () => { setXray(!st.xray); hold(NOTES.xray(st.xray)); });
scrub.addEventListener('input', () => { st.auto = false; st.dragging = true; st.s = scrub.value / 1000; hold(NOTES.scrub); if (reduced) once(); });
scrub.addEventListener('change', () => { st.dragging = false; });
document.querySelectorAll('input[name="next"]').forEach(r => r.addEventListener('change', () => {
    st.implode = r.value === 'rewind';
    hold(NOTES.next(st.implode));
    if (reduced) once();
}));
// The wheel works the stand-in scroll too, when the page itself has nothing to scroll.
addEventListener('wheel', e => {
    if (document.documentElement.scrollHeight > innerHeight + 2 || e.target.closest?.('.panel')) return;
    st.auto = false;
    st.s = clamp01(st.s + e.deltaY * .0006);
    if (reduced) once();
}, { passive: true });
if (params.get('first') === '1') document.querySelector('input[name="next"][value="whole"]').checked = true;
if (params.get('slow') === '1') $('#slow').setAttribute('aria-pressed', 'true');

/* ---------- start ---------- */
function once() { step(0, 0); draw(); }
sizeXray();
addEventListener('resize', () => { sizeXray(); if (reduced) requestAnimationFrame(once); });
$('#stats').textContent = `${N} parts · 2 copies, one build · burst ${PLAY} s on real time · rewind over ${Math.round((IMPLODE[1] - IMPLODE[0]) * 100)}% of the scroll · built in ${(buildMs / 1000).toFixed(1)} s`;
if (params.get('xray') === '1') setXray(true);
once();
if (!reduced) { last = performance.now(); requestAnimationFrame(frame); }

// For checks and recordings (demo/check.mjs, scripts/shoot.mjs): when the motion starts, and handles on the state.
const posesOf = (c) => c.kids.map((k, i) => ({ name: parts[i].name, mm: +k.position.distanceTo(homes[i]).toFixed(4), p: k.position.toArray(), q: k.quaternion.toArray() }));
window.__frozen = {
    ready: performance.now(), buildMs, reduced, parts: N, PLAY, BURST_AT, IMPLODE, SPREAD,
    get state() { return { s: st.s, sD: st.sD, burst: st.burst, a: st.a, phase: st.phase, implode: st.implode, k: st.k, auto: st.auto, xray: st.xray, xrayDrawn, T: st.T, fps: 1000 / frameAvg, heroTr: copies.hero.tr, nextTr: copies.next.tr, near: stage.camera.near }; },
    get trace() {
        return { frames: trace.frames, minClear: trace.minClear, minClearAt: trace.minClearAt, near: trace.near, frozenErr: trace.frozenErr, frozenMove: trace.frozenMove, frozenFrames: trace.frozenFrames,
            frozen: !!trace.frozenPose, rewindGap: trace.rewindGap, rewindFrames: trace.rewindFrames, maxBack: trace.maxBack, endErr: trace.endErr, phases: trace.phases };
    },
    pose: (which) => posesOf(copies[which]),
    /** Each part's home and the end of its burst (home + dir × speed), in millimetres in its watch's frame. */
    ends: () => parts.map((p, i) => ({ name: p.name, home: homes[i].toArray(), end: homes[i].clone().addScaledVector(specs[i].dir, specs[i].speed).toArray() })),
    get clock() { return { state: clockState.textContent, time: clockTime.textContent, speed: clockSpeed.textContent }; },
    /** Ink drawn on the X-ray overlay (alpha summed over a coarse grid), to see that it really draws. */
    xrayInk() { const d = xc.getImageData(0, 0, xr.width, xr.height).data; let ink = 0; for (let i = 3; i < d.length; i += 64) ink += d[i]; return ink; },
    /** Take the stand-in scroll from the autoplay and put it somewhere (0 to 1). The smoothing still eases toward it. */
    scrollTo(s) { st.auto = false; st.s = clamp01(s); if (reduced) once(); },
    replay, setXray, stage, specs,
    /** Cost of one step without drawing (clocks, tick, both poses, camera), and of a drawn frame, in ms (medians). */
    bench(n = 200) {
        const med = (f) => { const t = []; for (let i = 0; i < n; i++) { const a = performance.now(); f(); t.push(performance.now() - a); } t.sort((x, y) => x - y); return +t[n >> 1].toFixed(3); };
        const gl = stage.renderer.getContext(), one = new Uint8Array(4);
        const t0b = performance.now(); for (let i = 0; i < n * 10; i++) step(0, 0); const stepMs = +((performance.now() - t0b) / (n * 10)).toFixed(4);
        const frameMs = med(() => { stage.invalidate(); draw(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); });
        return { stepMs, frameMs, calls: stage.renderer.info.render.calls, w: gl.drawingBufferWidth, h: gl.drawingBufferHeight };
    },
};
