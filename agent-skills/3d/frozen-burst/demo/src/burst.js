// Frozen Burst: one explosion, played forward on real time and backwards on scroll.
//
// Every part gets one spec: a direction, how far it travels, a spin axis and how much it spins. One travel curve turns
// progress into distance. The burst runs that curve forward on its own clock and holds at the end, which is the frozen
// second. The next object (another copy, at the next stop) is posed by the same function with the progress running
// back, so it starts exactly where the burst froze and flies home as the visitor scrolls in. Nothing new appears: the
// change of scene reads as one object, rewound.
//
// From Chronos · Frozen in Time (tag `final`): src/v2/stage.ts (the specs and poseBurst), src/v2/main.ts (the clocks)
// and src/v2/implode.ts (the rewind). Plain three.js, no other dependency. Works on any list of parts that have a home.
import * as T from 'three';

/** Seconds the burst takes on real time, from the first part leaving to the freeze. */
export const PLAY = 4.6;
/** Drag in the travel curve: 2.4 sends a part off fast and lands it softly at the end of its travel. */
export const DRAG = 2.4;
/** Scrolled back above the trigger, the burst plays back this many times faster than it played forward. */
export const REVERSE = 2.5;

export const clamp01 = (x) => Math.max(0, Math.min(1, x));
/** Ken Perlin's smootherstep: zero speed and zero acceleration at both ends, so the rewind lands without a jolt. */
export const smoother = (x) => { const t = clamp01(x); return t * t * t * (t * (t * 6 - 15) + 10); };
/** Distance travelled (0 to 1) at progress e (0 to 1): fast out, slowed by drag, exactly 0 at e = 0 and 1 at e = 1. */
export const travel = (e) => e <= 0 ? 0 : e >= 1 ? 1 : (1 - Math.exp(-DRAG * e)) / (1 - Math.exp(-DRAG));
/** The burst's playback curve on top of drag: squared, not cubed, so the parts are visibly moving for longer. */
export const burstEase = (u) => 1 - Math.pow(1 - clamp01(u), 2);

/** The same small LCG the page uses, so the same seed gives the same explosion on every visit. */
export function seeded(seed) {
    return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

/**
 * One spec per part.
 * parts: [{ name, layer, home: Vector3, burst: Vector3 }], `burst` being the part's own unit direction of travel.
 * speed, spin: per layer, millimetres and radians (each part gets 0.72 to 1.28 of its layer's speed, and a random share
 *   of its spin either way).
 * fan: how much a part's distance from the axis (in mm) widens its direction, so the parts cross the frame instead of
 *   stacking toward the lens. jitter: a random sideways nudge.
 * override: { [name]: { dir, speed, spin, axis } } for parts that must open a certain way (on Chronos, the bracelet).
 * The random numbers are drawn in the page's order, even for overridden parts, so the seed reproduces the page.
 */
export function burstSpecs(parts, { speed = {}, spin = {}, fan = .028, jitter = .35, seed = 7, override = {} } = {}) {
    const rnd = seeded(seed);
    return parts.map(p => {
        const travelMm = (speed[p.layer] ?? 20) * (.72 + .56 * rnd());
        const axis = new T.Vector3(rnd() - .5, rnd() - .5, rnd() - .5).normalize();
        const turn = (spin[p.layer] ?? .5) * (rnd() * 2 - 1);
        const dir = p.burst.clone().add(new T.Vector3(p.home.x, p.home.y, 0).multiplyScalar(fan))
            .add(new T.Vector3(rnd() - .5, rnd() - .5, 0).multiplyScalar(jitter)).normalize();
        const o = override[p.name];
        if (o) return { dir: new T.Vector3(...o.dir).normalize(), speed: o.speed, axis: new T.Vector3(...(o.axis || [1, 0, 0])).normalize(), spin: o.spin };
        return { dir, speed: travelMm, axis, spin: turn };
    });
}

/**
 * Pose one copy at travel `tr` (0 home, 1 the end of the burst). Each part sits at home + dir * speed * tr * spread and
 * turns by spin * tr about its own axis, on top of `base` (its rotation at rest, the ticking wheels and hands included).
 * spread scales the distance only, as the page did: a next stop framed tighter can start from a share of the burst.
 */
export function pose(objects, homes, base, specs, tr, spread = 1) {
    for (let i = 0; i < objects.length; i++) {
        const o = objects[i], s = specs[i];
        o.position.copy(homes[i]).addScaledVector(s.dir, s.speed * tr * spread);
        o.quaternion.setFromAxisAngle(s.axis, s.spin * tr).multiply(base[i]);
    }
}

/**
 * The burst's clock, one step. Real time drives it: once the scroll passes the trigger it plays to PLAY at its own
 * pace and holds there, whatever the scroll does next. Scrolled back above the trigger, it plays back REVERSE times
 * faster. Reduced motion jumps straight to the frozen pose.
 */
export function stepBurst(clock, dt, armed, reduced = false) {
    if (reduced) return armed ? PLAY : 0;
    return armed ? Math.min(PLAY, clock + dt) : Math.max(0, clock - dt * REVERSE);
}

/**
 * How fast the watch's own time runs while the burst plays: 1 before it, then ramping in 0.45 s down to a quarter of the
 * burst's speed (about 1/9 at the start, falling toward 0), and 0 once it is frozen. The balance and the clock slow
 * with the explosion instead of stopping dead.
 */
export function clockRate(clock) {
    if (clock <= 0) return 1;
    if (clock >= PLAY) return 0;
    const u = clock / PLAY, speed = 2 * (1 - u) / PLAY, x = clamp01(clock / .45), ramp = x * x * (3 - 2 * x);
    return 1 + (speed * .25 - 1) * ramp;
}

/** How assembled the next copy is (0 scattered, 1 whole) at smoothed scroll s, between `from` and `to`. */
export const implodeAt = (s, from, to) => smoother((s - from) / (to - from));
/** The rewind's travel: the burst's own curve, run backwards. Parts gather speed toward home and land softly. */
export const rewindTravel = (a) => travel(1 - a);
