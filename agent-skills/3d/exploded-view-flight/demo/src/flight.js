// Exploded View Flight: the camera's route through an opened product, written as data, and the scroll that drives it.
// No three.js in here, so it ports to any renderer. Ported from Chronos src/v2/rig.ts (mapScroll, sampleKeys),
// story.ts (the anatomy's stops) and shot.ts (a key from a target and a place to stand).
//
//   const track = makeTrack([keyFrom({ id, target, dir, dist, hold, go }), ...])
//   const cam = track.at(scrollInVh)      // { t, yaw, pitch, roll, fov, distance, pos, ox, oy, ev }
//   stage.view({ yaw: cam.yaw, pitch: cam.pitch, roll: cam.roll, distance: cam.distance, target: cam.t, fov: cam.fov, offset: [cam.ox, cam.oy] })
//
// A key with `hold` is a stop: the scroll can move through `hold` units while the camera stands still. `go` is how
// many units the travel to the next key takes. Between two stops the scroll is eased with a half cosine, so the
// camera's speed falls to zero on the way into every stop and rises from zero on the way out. Keys without a hold
// are waypoints: the camera passes them at speed.

const DEG = Math.PI / 180;
export const clamp01 = (x) => Math.max(0, Math.min(1, x));
export const smooth = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
export const ramp = (s, a, b) => clamp01((s - a) / (b - a));
// Catmull-Rom as a Hermite curve, so a tangent can be zeroed. A key where a channel turns round (the keys either side
// lie on the same side of it) gets a flat tangent for that channel, or the curve overshoots it and comes back: on the
// Chronos route the look point swung 0.08 units (1.7 mm) past the crystal before settling, because the next key, the
// whole stack, looks back at the middle of the watch.
function catmull(p0, p1, p2, p3, t, flat = true) {
    let m1 = (p2 - p0) / 2, m2 = (p3 - p1) / 2;
    if (flat && (p1 - p0) * (p2 - p1) < 0) m1 = 0;
    if (flat && (p2 - p1) * (p3 - p2) < 0) m2 = 0;
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * p1 + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2 + (t3 - t2) * m2;
}
const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/**
 * One key of the route.
 * - target: the point the camera looks at (on a product's axis, the layer it names).
 * - dir: from the target toward where the camera stands. Only its direction counts.
 * - dist, or frame (the width of world the lens holds at the target): how far it stands.
 * - up: optional, the roll that brings this vector to the top of the screen. roll adds degrees on top.
 * - ox, oy: lens shift as a fraction of the screen (the subject beside the copy).
 * - calm: leave this key with no velocity, so the next move cannot swing back first.
 */
export function keyFrom({ id, target, dir, dist, frame, fov = 30, up, roll = 0, hold = 0, go = 0, ox = 0, oy = 0, ev = 1.5, calm = false }) {
    const d = norm(dir);
    const yaw = Math.atan2(d[0], d[2]) / DEG, pitch = Math.asin(Math.max(-1, Math.min(1, d[1]))) / DEG;
    let r = roll;
    if (up) {
        // A camera looking along -d with the world's y up has right = up x d and up' = d x right (three.js lookAt).
        // The roll that turns up' toward the asked-for up (shot.ts in Chronos).
        const r0 = norm(cross([0, 1, 0], d)), u0 = cross(d, r0), f = d.map(x => -x);
        const u = norm(up.map((x, i) => x - f[i] * dot(up, f)));
        r += Math.atan2(-dot(u, r0), dot(u, u0)) / DEG;
    }
    const distance = dist ?? frame / (2 * Math.tan(fov * DEG / 2));
    return { id, t: [...target], yaw, pitch, roll: r, fov, dist: distance, hold, go, ox, oy, ev, calm };
}

/**
 * The track: keys laid end to end along the scroll. scale turns hold and go into scroll units (Chronos: 0.9 vh each).
 * map(s) says where the scroll is (a fractional key index), sample(idx) where the camera is.
 * flat: false gives plain Catmull-Rom, as the Chronos page had it.
 */
export function makeTrack(keys, { scale = .9, flat = true } = {}) {
    const K = keys.map(k => ({ ...k, lf: Math.log(k.fov), lfr: Math.log(k.dist * 2 * Math.tan(k.fov * DEG / 2)) }));
    // Each yaw the short way round from the one before, or the camera spins a full turn between two keys.
    for (let i = 1; i < K.length; i++) {
        while (K[i].yaw - K[i - 1].yaw > 180) K[i].yaw -= 360;
        while (K[i].yaw - K[i - 1].yaw < -180) K[i].yaw += 360;
    }
    let acc = 0;
    for (const k of K) { k.h0 = acc; acc += k.hold * scale; k.h1 = acc; acc += k.go * scale; k.g1 = acc; }
    const LAST = K.length - 1;

    /** Scroll position to route position: { idx (fractional key), key (the stop it rests on or left last), phase, f }. */
    function map(s) {
        if (s <= 0) return { idx: 0, key: 0, phase: 'hold', f: 0 };
        for (let i = 0; i <= LAST; i++) {
            const k = K[i];
            if (s < k.h0) break;
            if (k.h1 > k.h0 && s <= k.h1) return { idx: i, key: i, phase: 'hold', f: (s - k.h0) / (k.h1 - k.h0) };
        }
        let a = 0;
        for (let i = 0; i <= LAST; i++) if (K[i].hold && K[i].h1 <= s) a = i;
        if (a >= LAST) return { idx: LAST, key: LAST, phase: 'hold', f: 1 };
        let b = a + 1;
        while (b < LAST && !K[b].hold) b++;
        // The whole way from one stop to the next is eased as one move, waypoints included.
        const s0 = K[a].h1, s1 = K[b].h0;
        const f = clamp01((s - s0) / (s1 - s0));
        const se = s0 + (.5 - .5 * Math.cos(Math.PI * f)) * (s1 - s0);
        let i = a;
        while (i < b - 1 && se > K[i].g1) i++;
        const span = K[i].g1 - K[i].h1;
        return { idx: i + (span > 0 ? clamp01((se - K[i].h1) / span) : 1), key: a, phase: 'go', f };
    }

    /** Route position to camera: Catmull-Rom through the keys for target, angles and lens (log of fov and frame). */
    function sample(idx, out = {}) {
        const i = Math.min(LAST - 1, Math.floor(idx)), f = Math.max(0, idx - i);
        const k1 = K[i], k2 = K[i + 1], k3 = K[Math.min(LAST, i + 2)];
        const k0 = k1.calm ? k2 : K[Math.max(0, i - 1)];   // a calm key: zero tangent, nothing overshoots backward
        const c = (sel) => catmull(sel(k0), sel(k1), sel(k2), sel(k3), f, flat);
        out.t = [c(k => k.t[0]), c(k => k.t[1]), c(k => k.t[2])];
        out.yaw = c(k => k.yaw); out.pitch = c(k => k.pitch); out.roll = c(k => k.roll);
        out.fov = Math.exp(c(k => k.lf));
        const frame = Math.exp(c(k => k.lfr));
        out.distance = frame / (2 * Math.tan(out.fov * DEG / 2));
        const sf = smooth(f);
        out.ox = k1.ox + (k2.ox - k1.ox) * sf; out.oy = k1.oy + (k2.oy - k1.oy) * sf; out.ev = k1.ev + (k2.ev - k1.ev) * sf;
        // Where the camera stands (the same orbit as stage.view and Chronos applyCamera).
        const cp = Math.cos(out.pitch * DEG);
        out.pos = [out.t[0] + Math.sin(out.yaw * DEG) * cp * out.distance, out.t[1] + Math.sin(out.pitch * DEG) * out.distance, out.t[2] + Math.cos(out.yaw * DEG) * cp * out.distance];
        return out;
    }

    const byId = Object.fromEntries(K.map((k, i) => [k.id, i]));
    return {
        keys: K, last: LAST, length: K[LAST].h1, map, sample,
        at: (s, out) => sample(map(s).idx, out),
        H0: (id) => K[byId[id]].h0, H1: (id) => K[byId[id]].h1, index: (id) => byId[id],
        /** How much a stop's label shows at scroll s: in just before the camera settles, out just before it leaves.
         *  nth: labels of one stop arrive one after another, 6 units apart (Chronos main.ts, anatomyLabels). */
        labelShow(s, id, nth = 0) {
            const k = K[byId[id]], lag = nth * 6;
            return ramp(s, k.h0 - 8 + lag, k.h0 + 6 + lag) * (1 - ramp(s, k.h1 - 8, k.h1 + 6));
        },
    };
}
