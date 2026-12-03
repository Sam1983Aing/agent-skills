// Loader Handover demo, on the Calibre C.01 from the procedural-watch skill.
// The loader is pictures of this watch (pictures.js, rendered by scripts/render-pictures.mjs from this same stage at
// the opening framing and the resting time 10:08:37). They spin while the watch is built. Then the live watch takes
// over in the dark while the hands still spin, its hands glide to rest, the light spreads from them and the camera
// pulls back. The general parts are in ../../assets (handover.js, glint-ring.js). This file wires them to the watch,
// and holds the demo around it: Replay, Slow motion, Hold, X-ray and the first try.
//
// Clocks: the first load spins the pictures with Web Animations on the compositor, because the build blocks the
// page for seconds. From the end of the build on, everything (the pictures' angles included) is set every frame from
// one clock read from performance.now() in requestAnimationFrame, so a stepped clock can record it frame by frame.
import * as T from 'three';
import { createStage } from '../../../../3d/procedural-watch/assets/stage.js';
import { DIM, TIMING, glide, startSpeed, canLand, pullEase, createClock, softSilhouette, createDarkLayer, clamp01, smooth, mod } from '../../assets/handover.js';
import { RINGS, RING_PX, drawRing } from '../../assets/glint-ring.js';
import { PICTURES } from './pictures.js';

const params = new URLSearchParams(location.search);
const STEPPED = params.has('step');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s) => document.querySelector(s);
const DEG = Math.PI / 180;
const frames = (n = 2) => new Promise(r => { const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

// The watch's resting time and the angles its hands are pictured at (degrees clockwise from 12).
const DIAL0 = 10 * 3600 + 8 * 60 + 37;
const BASE_M = (DIAL0 % 3600) / 3600 * 360, BASE_H = (DIAL0 % 43200) / 43200 * 360;
// The loader's spin, as on Chronos: the minute hand turns in 1.6 s, the hour hand twelve times slower.
const SPEED_M = 360 / 1.6, SPEED_H = 360 / 19.2;
// The wheels seen through the skeleton dial and how many whole turns each makes per turn of the minute hand
// (clockwise positive, alternating like a real train). Whole numbers, so whenever the minute hand is back in its
// picture's pose, so is every wheel, and they all land with it.
const GEARS = [['Barrel', -1], ['Centre wheel', 1], ['Third wheel', -2], ['Fourth wheel', 3], ['Escape wheel', -5]];
// The opening framing (Chronos hero.ts OPENING): face-on, on the hands' pivot, 1.7 units of height in a 26 degree lens.
// The hero it pulls back to: the case and the open dial, beside the copy (Chronos hero.ts heroKeys).
const OPENING = { frame: 1.7, fov: 26 };
const HERO = { desk: { frame: 2.75, fov: 11, offset: [.175, 0] }, phone: { frame: 3.1, fov: 11, offset: [0, -.035] } };
// On a phone the panel takes the foot of the screen, so the opening is lifted a little. The view offset only slides
// the image, so the loader's pictures slide by the same share of the screen and still sit on the live watch.
const openLift = () => (phone() ? -.1 : 0);
const REPLAY_HOLD = 2400;   // Replay: how long the pictures spin before the handover (the watch is already built)
const AHEAD = { dark: 110, first: 180 };   // where Replay lines the minute hand up, so it lands right after the swap
const FIRST = { land: 1800, bright: 600, fade: 700 };   // the first try (Chronos round 2): land, brighten, crossfade
const lensFit = (a) => Math.pow(Math.max(1, 1.25 / a), .72);   // stage.js widens the lens on narrow windows
const phone = () => innerWidth < 1000;
const distanceFor = (frame, fov) => frame / (2 * Math.tan(fov * DEG / 2));

window.__demo = { ready: null, built: false };
if (params.has('pictures')) await pictureMode();
else await demo();

/* ================================================================================================================ */
/* The pictures: rendered from this stage, at the opening framing, at rest (run by scripts/render-pictures.mjs).     */
/* ================================================================================================================ */
async function pictureMode() {
    for (const s of ['main', '#loader', '.grain', '#legend', '#dark']) $(s).style.display = 'none';
    document.documentElement.style.background = document.body.style.background = 'transparent';
    const canvas = $('#gl');
    canvas.style.background = 'none';
    await frames(2);
    const stage = createStage({ canvas, edition: 'midnight', background: null });
    const { watch } = stage;
    watch.animate(0);   // 10:08:37, the time the hands come to rest on
    stage.view(openingView(pivotOf(watch)));
    stage.shadowSpan(2.3);
    const by = (n) => watch.parts.find(p => p.name === n).object;
    const all = watch.parts.map(p => p.object);
    const shown = new Map(all.map(o => [o, o.visible]));
    const saved = new Map();
    const ghost = new T.MeshBasicMaterial({ colorWrite: false });   // draws depth only, so bridges still hide a wheel
    // three.js sorts opaque meshes by material before depth, so the depth-only meshes must be drawn first (renderOrder),
    // or a wheel drawn before the bridge in front of it stays whole.
    const hidden = new Set();
    const restore = () => { for (const [o, m] of saved) { o.material = m; o.renderOrder = 0; } saved.clear(); for (const o of hidden) o.visible = true; hidden.clear(); for (const [o, v] of shown) o.visible = v; };
    const draw = () => { stage.invalidate(); stage.render(); stage.render(); };
    // The wheel's extent on screen, from its meshes' bounding spheres, in CSS pixels of this square window.
    function boxOf(obj) {
        obj.updateWorldMatrix(true, true);
        const c0 = obj.getWorldPosition(new T.Vector3());
        let r = 0;
        obj.traverse(o => { if (!o.isMesh) return; o.geometry.computeBoundingSphere(); const s = o.geometry.boundingSphere;
            const w = s.center.clone().applyMatrix4(o.matrixWorld); r = Math.max(r, w.distanceTo(c0) + s.radius * o.matrixWorld.getMaxScaleOnAxis()); });
        const cam = stage.camera, right = new T.Vector3(1, 0, 0).applyQuaternion(cam.quaternion), up = new T.Vector3(0, 1, 0).applyQuaternion(cam.quaternion);
        const px = (v) => { const p = v.clone().project(cam); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; };
        const [cx, cy] = px(c0), [rx] = px(c0.clone().addScaledVector(right, r)), [, uy] = px(c0.clone().addScaledVector(up, r));
        return { cx, cy, R: Math.max(Math.abs(rx - cx), Math.abs(uy - cy)) + 3 };
    }
    window.__pictures = {
        ready: true, side: innerWidth,
        /** Sets up one picture and draws it: 'face' (no hands, no turning wheels), 'hour', 'minute', or a wheel's name. */
        pose(name) {
            restore();
            const gears = GEARS.map(g => by(g[0]));
            if (name === 'face') { by('Hour hand').visible = by('Minute hand').visible = false; gears.forEach(g => { g.visible = false; }); draw(); return null; }
            if (name === 'hour' || name === 'minute') { all.forEach(o => { o.visible = false; }); by(name === 'hour' ? 'Hour hand' : 'Minute hand').visible = true; draw(); return null; }
            // A wheel alone: every other mesh draws depth only, the hands are hidden, the wheel is cropped to itself.
            const gear = by(name);
            by('Hour hand').visible = by('Minute hand').visible = false;
            watch.root.traverse(o => { if (!o.isMesh) return; let inGear = false; for (let p = o; p; p = p.parent) if (p === gear) inGear = true;
                if (inGear) return;
                // Glass and printing are see-through: they hide nothing, so they are left out, not turned into depth.
                if (o.material.transparent || o.material.alphaMap || o.material.depthWrite === false) { if (o.visible) { o.visible = false; hidden.add(o); } return; }
                saved.set(o, o.material); o.material = ghost; o.renderOrder = -1; });
            draw();
            return boxOf(gear);
        },
        restore() { restore(); draw(); },
    };
}

/* ================================================================================================================ */
/* The demo                                                                                                          */
/* ================================================================================================================ */
function pivotOf(watch) { return watch.parts.find(p => p.name === 'Minute hand').object.getWorldPosition(new T.Vector3()); }
function openingView(pivot, lift = 0) {
    return { yaw: 0, pitch: 0, roll: 0, fov: OPENING.fov, distance: distanceFor(OPENING.frame, OPENING.fov), target: pivot.toArray(), offset: [0, lift] };
}

async function demo() {
    const loader = $('#loader'), dial = $('#dial'), canvas = $('#gl'), darkCanvas = $('#dark'), note = $('#note'), stats = $('#stats');
    const rings = [...document.querySelectorAll('.lh-ring')], line = $('.lh-line i'), name = $('.lh-name');
    const say = (s) => { note.textContent = s; };
    const xrayOn = params.has('xray');

    /* ---------- the loader's pictures, before anything else ---------- */
    const img = (cls, src) => { const el = document.createElement('img'); el.className = cls; el.alt = ''; el.decoding = 'async'; el.draggable = false; if (src) el.src = src; return el; };
    const pics = { face: img('lh-face', PICTURES?.face), gears: [], hour: img('lh-hand lh-hand--hour', PICTURES?.hour), minute: img('lh-hand lh-hand--minute', PICTURES?.minute) };
    dial.append(pics.face);
    for (const [gname, ratio] of GEARS) {
        const g = PICTURES?.gears?.find(x => x.name === gname);
        if (!g) continue;
        const el = img('lh-gear', g.src);
        Object.assign(el.style, { left: `${g.x * 100}%`, top: `${g.y * 100}%`, width: `${g.w * 100}%`, height: `${g.h * 100}%`, transformOrigin: `${(g.ox * 100).toFixed(3)}% ${(g.oy * 100).toFixed(3)}%` });
        dial.append(el);
        pics.gears.push({ el, name: gname, ratio });
    }
    dial.append(pics.hour, pics.minute);
    const allPics = [pics.face, ...pics.gears.map(g => g.el), pics.hour, pics.minute];

    // The dial picture's size on screen: rendered on a square window, so scaled by the same lens rule the camera uses.
    let dialPx = 0, dpr = 1;
    function sizeLoader() {
        dialPx = innerHeight * lensFit(1) / lensFit(innerWidth / innerHeight);
        dpr = Math.min(devicePixelRatio || 1, 2);
        loader.style.setProperty('--dial', `${dialPx.toFixed(1)}px`);
        loader.style.setProperty('--dial-y', `${(50 + openLift() * 100).toFixed(2)}%`);
        rings.forEach((el, i) => drawRing(el, RINGS[i], dialPx, dpr));
        placeName();
    }
    // The name sits at the foot when the rings leave room for it, otherwise inside the inner ring (Chronos loader.ts).
    const chordY = (cy, r, x) => cy + Math.sqrt(Math.max(0, r * r - x * x));
    function placeName() {
        if (phone()) { loader.style.setProperty('--name-low', `${(innerHeight - 130).toFixed(0)}px`); return; }   // above the dial, clear of the panel
        const W = Math.max(...[...name.children].map(c => c.getBoundingClientRect().width)), hN = name.offsetHeight;
        const half = 70, H = innerHeight, cy = H / 2, margin = Math.max(24, dialPx * .045);
        let low = 40;
        if (chordY(cy, dialPx * .455, W / 2) + margin > H - 40 - 18 - hN) {
            const inner = dialPx * .396 - RING_PX;
            low = Math.max(40, H - chordY(cy, inner, half) + margin, H - chordY(cy, inner, W / 2) + margin - 18);
        }
        loader.style.setProperty('--name-low', `${low.toFixed(1)}px`);
    }
    sizeLoader();
    document.fonts.ready.then(placeName);

    // Show the pictures together once they have decoded (at most 1.5 s), so the face never shows without its hands.
    await Promise.race([Promise.all(allPics.map(i => i.src ? i.decode().catch(() => {}) : null)), sleep(1500)]);
    loader.classList.add('has-pictures');

    // While the watch builds, the pictures spin on the compositor: Web Animations of `rotate` keep running while the
    // build blocks the page. All share one start time, so the wheels stay in step with the minute hand.
    let free = null;
    if (!reduced && !STEPPED) {
        const list = [];
        const add = (el, period, dir) => list.push(el.animate([{ rotate: '0deg' }, { rotate: `${360 * dir}deg` }], { duration: period, iterations: Infinity }));
        add(pics.minute, 360 / SPEED_M * 1000, 1); add(pics.hour, 360 / SPEED_H * 1000, 1);
        pics.gears.forEach(g => add(g.el, 360 / SPEED_M * 1000 / Math.abs(g.ratio), Math.sign(g.ratio)));
        rings.forEach((el, i) => add(el, RINGS[i].period, 1));
        const start = document.timeline.currentTime;
        list.forEach(a => { a.startTime = start; });
        const fill = line.animate([{ scale: '0 1' }, { scale: '.9 1' }], { duration: 3600, easing: 'cubic-bezier(.2,.6,.3,1)', fill: 'forwards' });
        free = { list, fill, minute: list[0] };
    }
    window.__demo.freeSpin = !!free;

    /* ---------- build the watch (blocks the page for seconds), then draw it once behind the loader ---------- */
    await frames(2);
    const t0 = performance.now();
    const stage = createStage({ canvas, edition: 'midnight' });
    const { watch } = stage;
    const by = (n) => watch.parts.find(p => p.name === n).object;
    const hourHand = by('Hour hand'), minuteHand = by('Minute hand');
    const liveGears = GEARS.map(([n, ratio]) => ({ o: by(n), ratio }));
    watch.animate(0);
    const base = Object.fromEntries([['Hour hand', hourHand], ['Minute hand', minuteHand], ...liveGears.map(g => [g.o.name, g.o])].map(([n, o]) => [n, o.rotation.z]));
    const pivot = pivotOf(watch);
    let OPEN = openingView(pivot, openLift());
    stage.view(OPEN);
    stage.shadowSpan(2.3);
    stage.render();   // the first frame compiles every program (about 1.5 s), still behind the loader
    const buildMs = performance.now() - t0;
    window.__demo.buildStart = Date.now() - buildMs; window.__demo.buildEnd = Date.now();
    document.documentElement.classList.add('is-built');

    const dark = createDarkLayer(darkCanvas);
    let masks = [null, null], maskSize = 0;
    function fitDark() {
        dark.fit(innerWidth, innerHeight, dpr);
        const s = Math.round(dialPx * dpr);
        if (s !== maskSize) { maskSize = s; masks = [softSilhouette(pics.hour, s, dpr), softSilhouette(pics.minute, s, dpr)]; }
    }
    fitDark();

    /* ---------- the handover's state ---------- */
    const clock = createClock();
    const H = {
        mode: params.get('mode') === 'first' ? 'first' : 'dark', phase: 'loader', held: params.has('hold'), xray: xrayOn,
        t0: 0, spin0: 0, hold: 0, underAt: null, swapAt: null, landAt: null, lightAt: null, pullAt: null, restAt: null, landedAt: null,
        brightAt: null, fadeAt: null, real: false, instant: false, am: BASE_M, ah: BASE_H,
        fromM: 0, toM: 0, fromH: 0, toH: 0, m0M: 2, m0H: 2, ref: null, lineFrom: 0, lineAt: 0,
    };
    const showLiveHands = (on) => { hourHand.visible = on; minuteHand.visible = on; };
    const spinAt = (t) => { const s = (t - H.spin0) / 1000; return [BASE_M + SPEED_M * s, BASE_H + SPEED_H * s]; };
    const landMs = () => H.mode === 'first' ? FIRST.land : TIMING.land;
    const fillAt = (t) => Math.max(H.lineFrom, .9 * (1 - Math.pow(1 - clamp01((t - H.lineAt) / 3600), 2.2)));

    /** Back to the loader. `under`: the watch has just been built, so the live view starts drawing under it now. */
    function startLoader(t, { hold = REPLAY_HOLD, spin0 = null, under = false } = {}) {
        Object.assign(H, { phase: under ? 'under' : 'loader', t0: t, hold, underAt: under ? t : null, swapAt: null, landAt: null, lightAt: null, pullAt: null,
            restAt: null, landedAt: null, brightAt: null, fadeAt: null, real: false, instant: false, ref: null, lineFrom: under ? .9 : 0, lineAt: t });
        // Replay lines the hand up so it lands right after the swap (the first load lands whenever the angle allows).
        if (spin0 === null) {
            const tLand = t + hold + TIMING.settle + (H.mode === 'first' ? 0 : TIMING.swap);
            spin0 = tLand - (720 - AHEAD[H.mode]) / SPEED_M * 1000;
        }
        H.spin0 = spin0;
        [H.am, H.ah] = spinAt(t);
        showLiveHands(H.mode === 'first');
        loader.classList.remove('is-done');
        loader.style.background = ''; loader.style.opacity = ''; loader.style.removeProperty('--face-b');
        darkCanvas.style.visibility = 'hidden';
        stage.view(OPEN);
    }

    /* ---------- one step of the handover (logic only) ---------- */
    function advance(t) {
        const P = H.phase;
        if (P === 'loader') {
            [H.am, H.ah] = spinAt(t);
            if (!H.held && t - H.t0 >= H.hold) { H.phase = 'under'; H.underAt = t; H.lineFrom = fillAt(t); }
            return;
        }
        if (P === 'under') {
            [H.am, H.ah] = spinAt(t);
            if (H.held) { H.phase = 'loader'; H.t0 = t; H.hold = 0; return; }
            if (t - H.underAt < TIMING.settle) return;
            if (H.mode === 'first') {   // the first try lands its pictures under the opaque loader, no dark layer
                const ahead = mod(BASE_M - H.am, 360), m0 = startSpeed(SPEED_M, FIRST.land, ahead);
                if (canLand(m0) && m0 <= 3) startLanding(t);
                return;
            }
            // Swap when the hand will be where a landing starts at its own speed, a fade later.
            const [amLater] = spinAt(t + TIMING.swap);
            const m0 = startSpeed(SPEED_M, TIMING.land, mod(BASE_M - amLater, 360));
            if (canLand(m0) && m0 <= 3) swap(t);
            return;
        }
        if (P === 'spin') {
            [H.am, H.ah] = spinAt(t);
            const m0 = startSpeed(SPEED_M, TIMING.land, mod(BASE_M - H.am, 360));
            if (t - H.swapAt >= TIMING.swap && canLand(m0)) startLanding(t);
            return;
        }
        if (P === 'land' || P === 'first-land') {
            const u = clamp01((t - H.landAt) / landMs());
            H.am = H.fromM + (H.toM - H.fromM) * glide(u, H.m0M);
            H.ah = H.fromH + (H.toH - H.fromH) * glide(u, H.m0H);
            if (P === 'land') {
                // As the hands settle the light starts to spread and the camera starts to pull back. All but at rest,
                // the live hands take the pictures' place, in the same frame.
                if (H.lightAt === null && u >= TIMING.early) { H.lightAt = H.pullAt = H.landedAt = t; }
                if (!H.real && u >= TIMING.handover) { H.real = true; showLiveHands(true); }
            }
            if (u >= 1) {
                H.restAt = H.landAt + landMs();
                H.am = H.toM; H.ah = H.toH;
                if (P === 'land') H.phase = 'light';
                else { H.phase = 'first-bright'; H.brightAt = t; H.landedAt = t; }
            }
            return;
        }
        if (P === 'light') { if (t - H.lightAt >= TIMING.light) finish(); return; }
        if (P === 'first-bright') { if (t - H.brightAt >= FIRST.bright) { H.phase = 'first-fade'; H.fadeAt = H.pullAt = t; showLiveHands(true); } return; }
        if (P === 'first-fade') { if (t - H.fadeAt >= FIRST.fade) finish(); }
    }
    function swap(t) {
        H.phase = 'spin'; H.swapAt = t;
        loader.style.background = 'transparent';   // the live watch under the dark layer now shows through
        darkCanvas.style.visibility = 'visible';
        H.ref = onScreen();                         // the camera is still held at the loader's framing
        window.__demo.ready = performance.now();
    }
    function startLanding(t) {
        // The hands come to rest on 10:08:37 (the watch's clock starts there), the short way forward, never back.
        H.fromM = H.am; H.toM = H.am + mod(BASE_M - H.am, 360);
        H.fromH = H.ah; H.toH = H.ah + mod(BASE_H - H.ah, 360);
        H.m0M = startSpeed(SPEED_M, landMs(), H.toM - H.fromM);
        H.m0H = startSpeed(SPEED_H, landMs(), H.toH - H.fromH);
        H.landAt = t; H.phase = H.mode === 'first' ? 'first-land' : 'land';
    }
    function finish() {
        H.phase = 'done'; H.real = true; showLiveHands(true);
        loader.classList.add('is-done');
        darkCanvas.style.visibility = 'hidden';
    }

    // The minute hand's pivot and the watch's scale on screen (device pixels), to keep the cut-outs on the live hands
    // while the camera pulls back (Chronos c06: "some like leftover of shadow of the needle that stays there").
    const _p = new T.Vector3(), _q = new T.Vector3(), _r = new T.Vector3();
    function onScreen() {
        minuteHand.getWorldPosition(_p);
        _r.set(1, 0, 0).applyQuaternion(stage.camera.quaternion);
        _q.copy(_p).addScaledVector(_r, .5).project(stage.camera);
        _p.project(stage.camera);
        const w = darkCanvas.width, h = darkCanvas.height, x = (_p.x + 1) / 2 * w, y = (1 - _p.y) / 2 * h;
        return { x, y, d: Math.hypot((_q.x + 1) / 2 * w - x, (1 - _q.y) / 2 * h - y) };
    }

    /* ---------- what the frame shows ---------- */
    const lerp = (a, b, e) => a + (b - a) * e;
    function heroView() { const v = phone() ? HERO.phone : HERO.desk; return { ...v, distance: distanceFor(v.frame, v.fov) }; }
    function cameraAt(e, t) {
        const h = heroView();
        const fov = Math.exp(lerp(Math.log(OPENING.fov), Math.log(h.fov), e)), frame = Math.exp(lerp(Math.log(OPENING.frame), Math.log(h.frame), e));
        // Once in place the watch sways a little, so the hero is alive (blended in with the pullback).
        const sway = reduced ? 0 : e;
        return { yaw: 3.2 * Math.sin(t / 1000 * .35) * sway, pitch: -2 * Math.sin(t / 1000 * .27 + 1) * sway, roll: 0, fov, distance: distanceFor(frame, fov),
            target: OPEN.target.map((v, i) => lerp(v, [0, 0, .1][i], e)), offset: [lerp(OPEN.offset[0], h.offset[0], e), lerp(OPEN.offset[1], h.offset[1], e)] };
    }
    let lastPull = 0;
    function present(t) {
        const P = H.phase, live = P !== 'loader', real = H.real || H.peeled;
        showLiveHands(H.mode === 'first' || real);
        dial.style.visibility = H.peeled ? 'hidden' : '';
        if (H.peeled) loader.style.background = 'transparent';
        else if (H.swapAt === null && P !== 'done') loader.style.background = '';
        const turn = ['loader', 'under', 'spin', 'land', 'first-land'].includes(P) ? H.am - BASE_M : 0;
        // The watch: its clock starts at 10:08:37 the moment the hands come to rest.
        const wt = H.restAt !== null && t > H.restAt ? (t - H.restAt) / 1000 : 0;
        watch.animate(wt);
        if (P !== 'light' && P !== 'done' && P !== 'first-bright' && P !== 'first-fade') { minuteHand.rotation.z = -H.am * DEG; hourHand.rotation.z = -H.ah * DEG; }
        if (turn) for (const g of liveGears) g.o.rotation.z -= g.ratio * turn * DEG;   // the live wheels turn with the pictures
        // The camera: held on the hands, then the pullback (Chronos hero.ts: 3.8 s, 1 - (1-u)^4 (1+4u)).
        const pull = H.pullAt === null ? 0 : clamp01((t - H.pullAt) / TIMING.pull);
        const e = pullEase(pull);
        lastPull = e;
        stage.view(cameraAt(e, t));
        stage.shadowSpan(2.3);
        if (live) stage.render();

        // The pictures turn by the same numbers as the live hands and wheels.
        pics.minute.style.rotate = `${(H.am - BASE_M).toFixed(3)}deg`;
        pics.hour.style.rotate = `${(H.ah - BASE_H).toFixed(3)}deg`;
        for (const g of pics.gears) g.el.style.rotate = `${(g.ratio * turn % 360).toFixed(3)}deg`;
        const ringT = t - H.spin0;
        rings.forEach((el, i) => { el.style.rotate = `${(mod(ringT, RINGS[i].period) / RINGS[i].period * 360).toFixed(3)}deg`; });
        // The still pictures fade at the swap, the moving ones go only as the live hands take over.
        const still = H.swapAt === null ? 1 : H.instant ? 0 : 1 - clamp01((t - H.swapAt) / TIMING.fade);
        pics.face.style.opacity = String(still);
        for (const g of pics.gears) g.el.style.opacity = H.mode === 'first' ? '1' : String(still);
        const handPic = H.mode === 'dark' ? (H.real ? 0 : 1) : 1;
        pics.hour.style.opacity = pics.minute.style.opacity = String(handPic);
        // The first try: the pictured dial brightens, then the whole loader fades over the live watch already moving.
        if (H.mode === 'first') {
            loader.style.setProperty('--face-b', (.22 + .78 * smooth(H.brightAt === null ? 0 : (t - H.brightAt) / FIRST.bright)).toFixed(4));
            loader.style.opacity = H.fadeAt === null ? '' : String(1 - clamp01((t - H.fadeAt) / FIRST.fade));
        }
        // The rings, the name and the line go as the hands land, the vignette with the light (2.2 s).
        const landed = H.landedAt === null ? 0 : t - H.landedAt;
        rings.forEach(el => { el.style.opacity = String(1 - clamp01(landed / 700)); });
        name.style.opacity = $('.lh-line').style.opacity = String(1 - clamp01(landed / 400));
        const v = clamp01(landed / TIMING.light);
        loader.style.setProperty('--vignette', (1 - (v < .5 ? 2 * v * v : 1 - Math.pow(-2 * v + 2, 2) / 2)).toFixed(4));
        // The progress line eases toward 90% while the pictures spin and completes once the live watch draws.
        line.style.scale = `${(P === 'loader' ? fillAt(t) : H.lineFrom + (1 - H.lineFrom) * clamp01((t - (H.underAt ?? t)) / 500)).toFixed(4)} 1`;
        // The copy arrives during the pullback (Chronos hero.ts: from 52% to 85% of it).
        document.documentElement.style.setProperty('--copy', smooth((pull - .52) / .33).toFixed(4));

        // The dark layer: black at 78% over the live watch, the light spreading from the hands, the live hands cut out.
        let lit = 0;
        if (H.mode === 'dark' && (P === 'under' || P === 'spin' || P === 'land' || P === 'light')) {
            lit = H.lightAt === null ? 0 : clamp01((t - H.lightAt) / TIMING.light);
            const size = dialPx * dpr, cx = darkCanvas.width / 2, cy = darkCanvas.height * (.5 + OPEN.offset[1]), cuts = [];
            if (real && H.ref) {
                const now = onScreen(), k = now.d / H.ref.d, mx = now.x + (cx - H.ref.x) * k, my = now.y + (cy - H.ref.y) * k;
                const angle = (o, b) => -o.rotation.z / DEG - b;
                cuts.push({ mask: masks[0], x: mx, y: my, angle: angle(hourHand, BASE_H), scale: k }, { mask: masks[1], x: mx, y: my, angle: angle(minuteHand, BASE_M), scale: k });
            }
            dark.colour = H.xray ? '46,20,80' : '0,0,0';
            dark.draw({ lit, cx, cy, size, cuts });
            if (H.xray && lit > 0 && lit < 1) {   // the light's soft edge, as a dashed ring at its middle
                const c = darkCanvas.getContext('2d'), { R, feather } = dark.radius(lit, size);
                c.save(); c.setLineDash([6 * dpr, 6 * dpr]); c.strokeStyle = 'rgba(255,243,226,.75)'; c.lineWidth = 1.2 * dpr;
                c.beginPath(); c.arc(cx, cy, Math.max(4, R - feather / 2), 0, Math.PI * 2); c.stroke(); c.restore();
            }
        }
        H.lit = lit;
        if (H.xray) xrayFrame(t);
        stats.textContent = `Built in code in ${(buildMs / 1000).toFixed(1)} s · ${phaseName()}${clock.rate < 1 ? ' · 4x slower' : ''}`;
    }
    const PHASES = { loader: 'loader: pictures', under: 'live drawing under the loader', spin: 'live, under the dark layer', land: 'hands gliding to rest', light: 'light spreading',
        done: 'the page', 'first-land': 'first try: pictures landing', 'first-bright': 'first try: the dial lights at once', 'first-fade': 'first try: crossfade, camera moving' };
    const phaseName = () => (H.held && H.phase === 'loader' ? 'held on the loader' : PHASES[H.phase]);

    /* ---------- X-ray: the legend's live state and the timeline ---------- */
    const track = $('#track');
    const SEGS = {
        dark: [['Loader', '#7fd0e6', 2650], ['Swap', '#8f6fc4', 300], ['Land', '#c9b8e8', 770], ['Light 2.2 s', '#fff3e2', 2200], ['Pullback', '#e39a5c', 1600]],
        first: [['Loader', '#7fd0e6', 2650], ['Land 1.8 s', '#c9b8e8', 1800], ['Lights on', '#fff3e2', 600], ['Crossfade', '#ff6f61', 700], ['Pullback', '#e39a5c', 3100]],
    };
    function buildTrack() {
        track.innerHTML = SEGS[H.mode].map(([label, c, w]) => `<span style="--c:${c};--w:${w}">${label}</span>`).join('') + '<b></b>';
    }
    buildTrack();
    function xrayFrame(t) {
        const P = H.phase, first = H.mode === 'first';
        const bounds = first ? [H.t0, H.landAt, H.restAt, H.fadeAt, H.fadeAt === null ? null : H.fadeAt + FIRST.fade, H.pullAt === null ? null : H.pullAt + TIMING.pull]
            : [H.t0, H.swapAt, H.landAt === null ? null : H.landAt, H.lightAt, H.lightAt === null ? null : H.lightAt + TIMING.light, H.pullAt === null ? null : H.pullAt + TIMING.pull];
        const segs = SEGS[H.mode], total = segs.reduce((s, x) => s + x[2], 0);
        let at = 0, idx = 0, cum = 0;
        for (let i = 0; i < segs.length; i++) {
            const a = bounds[i], b = bounds[i + 1], w = segs[i][2];
            if (a === null || t < a) break;
            idx = i;
            at = cum + w * (b === null ? clamp01((t - a) / w) : clamp01((t - a) / Math.max(1, b - a)));
            cum += w;
            if (b === null || t < b) break;
        }
        track.querySelector('b').style.left = `calc(${(at / total * 100).toFixed(2)}% - 1px)`;
        [...track.children].forEach((s, i) => s.classList?.toggle('on', i === idx && s.tagName === 'SPAN'));
        const pic = P === 'loader' || P === 'under' || (!first && !H.real) || (first && P !== 'done');
        $('#lg-pic').classList.toggle('on', pic);
        $('#lg-live').classList.toggle('on', P !== 'loader' && (first ? H.fadeAt !== null : H.swapAt !== null));
        $('#lg-dark').classList.toggle('on', !first && ['spin', 'land', 'light'].includes(P));
        $('#lg-light').classList.toggle('on', !first && H.lightAt !== null && P !== 'done');
        $('#swapflag').classList.toggle('on', !first && H.swapAt !== null && t - H.swapAt < 900);
        $('#swapflag').textContent = first ? 'No swap: the pictures crossfade over the live watch' : 'Swap: picture to live, in the dark';
        if (first) $('#swapflag').classList.toggle('on', H.fadeAt !== null && t - H.fadeAt < FIRST.fade + 300);
    }

    /* ---------- controls ---------- */
    const setPressed = (id, on) => $(id).setAttribute('aria-pressed', String(on));
    function replay() {
        if (reduced) { say('Reduced motion is on, so the page shows its composed still: the watch at rest on 10:08:37, lit, with the copy.'); return; }
        startLoader(clock.t);
        say(H.mode === 'dark'
            ? 'The pictures spin for 2.4 s (the watch is already built), the live watch takes over in the dark at the swap, the hands land on 10:08:37, the light spreads and the camera pulls back.'
            : 'The first try: the pictures land, the pictured dial lights up at once, then the pictures crossfade over the live watch while its camera already moves. Two images of the watch on screen at once.');
    }
    $('#replay').addEventListener('click', replay);
    $('#slow').addEventListener('click', () => {
        clock.rate = clock.rate < 1 ? 1 : .25;
        setPressed('#slow', clock.rate < 1);
        say(clock.rate < 1 ? 'Four times slower. The swap is 0.3 s before the landing starts: watch the hands, nothing else changes.' : 'Back to full speed.');
    });
    $('#hold').addEventListener('click', () => {
        H.held = !H.held;
        setPressed('#hold', H.held);
        if (H.held && H.phase !== 'loader' && H.phase !== 'under') startLoader(clock.t, { hold: 0 });
        if (!H.held && H.phase === 'loader') { H.t0 = clock.t; H.hold = 300; }
        say(H.held ? 'Held on the loader: pictures only. The ring of light runs round the chapter ring and the bezel, the wheels turn a whole number of times per turn of the minute hand.' : 'Released: the handover runs from here.');
    });
    function setXray(on) {
        H.xray = on;
        document.documentElement.classList.toggle('xray', on);
        setPressed('#xray', on);
        say(on ? 'X-ray: pictures have a cyan rim, the dark layer is violet with the live hands cut out of it, the dashed ring is the middle of the light’s soft edge. The timeline marks the swap.' : 'X-ray off.');
    }
    $('#xray').addEventListener('click', () => setXray(!H.xray));
    document.querySelectorAll('input[name="mode"]').forEach(r => {
        r.checked = r.value === H.mode;
        r.addEventListener('change', () => { if (!r.checked) return; H.mode = r.value; buildTrack(); replay(); });
    });
    if (H.held) setPressed('#hold', true);
    if (xrayOn) setXray(true);
    addEventListener('resize', () => { sizeLoader(); fitDark(); OPEN = openingView(pivot, openLift()); stage.resize(); if (reduced || STEPPED) present(clock.t); });

    /* ---------- the hook for checks and recordings ---------- */
    Object.defineProperty(window.__demo, 'state', { configurable: true, get() { return { phase: H.phase, mode: H.mode, t: clock.t, am: H.am, ah: H.ah, swapAt: H.swapAt, landAt: H.landAt, lightAt: H.lightAt, restAt: H.restAt,
            real: H.real, lit: H.lit ?? 0, pull: lastPull, held: H.held, rate: clock.rate, xray: H.xray, distance: stage.viewState.distance, fov: stage.camera.fov }; } });
    Object.assign(window.__demo, {
        built: true, buildMs, base,
        /** Rotation (radians, about the watch's axis) of the live hands and wheels. */
        turns() { return Object.fromEntries([['Hour hand', hourHand], ['Minute hand', minuteHand], ...liveGears.map(g => [g.o.name, g.o])].map(([n, o]) => [n, o.rotation.z])); },
        pictureTurns() { return { minute: parseFloat(pics.minute.style.rotate) || 0, hour: parseFloat(pics.hour.style.rotate) || 0, gears: pics.gears.map(g => ({ name: g.name, ratio: g.ratio, deg: parseFloat(g.el.style.rotate) || 0 })) }; },
        faceBrightness() { return parseFloat(getComputedStyle(pics.face).filter.match(/brightness\(([\d.]+)\)/)?.[1] ?? 'NaN'); },
        /** The dark layer's alpha at a point (device pixels), 0..1, and the share of it the light has cleared. */
        darkAlpha(x = 4, y = 4) { return darkCanvas.getContext('2d').getImageData(x, y, 1, 1).data[3] / 255; },
        darkCleared() {
            const c = darkCanvas.getContext('2d'), w = darkCanvas.width, h = darkCanvas.height, d = c.getImageData(0, 0, w, h).data;
            let s = 0, n = 0;
            for (let i = 3; i < d.length; i += 4 * 7) { s += d[i]; n++; }
            return 1 - s / n / 255 / DIM;
        },
        dialRect() { const r = dial.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; },
        replay, setXray, setMode(m) { H.mode = m; buildTrack(); document.querySelectorAll('input[name="mode"]').forEach(r => { r.checked = r.value === m; }); },
        /** Stepped mode (?step): advance the demo clock by ms, in frames of 1/60 s, then draw once. */
        step(ms) { const n = Math.max(1, Math.round(ms / (1000 / 60))); for (let i = 0; i < n; i++) { clock.t += ms / n; advance(clock.t); } present(clock.t); return this.state; },
        /** For the first-try check: the same moment without the loader's pictures and background (the live watch
         *  alone, its own hands shown), to measure how much of the frame is a second image of the watch. */
        peel(on) { H.peeled = on; present(clock.t); },
        /** For the swap check: swap now with the still pictures gone at once (time stopped at the swap). */
        probe() { swap(clock.t); H.instant = true; present(clock.t); return this.state; },
    });

    /* ---------- start ---------- */
    if (reduced) {
        // The composed still: the watch at rest on 10:08:37, lit, at the hero framing, with the copy. No loader motion.
        finish();
        showLiveHands(true);
        H.pullAt = -1e9; H.restAt = 0;
        present(0);
        say('Reduced motion is on: the composed still, no loader motion. Turn it off to see the handover.');
        return;
    }
    if (STEPPED) { startLoader(0); present(0); say('Stepped clock: advanced by the check.'); return; }
    // The first load: the live view starts drawing under the opaque loader now, while the pictures keep turning.
    // In the first frame the free spin is adopted where it is (read inside requestAnimationFrame, where the page's
    // timeline agrees with the compositor's frame), and from then on the clock turns the pictures.
    startLoader(0, { under: true, spin0: 0 });
    say(`First load: the pictures turned on the compositor while the watch was built in code (the page was blocked for ${(buildMs / 1000).toFixed(1)} s). Replay skips the build.`);
    const loop = (now) => {
        requestAnimationFrame(loop);
        const t = clock.tick(now);
        if (free) {
            window.__demo.adopted = free.minute.currentTime ?? 0;   // how far into its spin the free animation got
            H.spin0 = t - window.__demo.adopted;   // the hand was in its picture's pose that long ago
            free.list.forEach(a => a.cancel()); free.fill.cancel();
            free = null;
        }
        advance(t); present(t);
    };
    requestAnimationFrame(loop);
}
