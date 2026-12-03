// Loader Handover: the parts that don't depend on what the 3D object is.
// From Chronos · Frozen in Time (src/v2/handoff.ts and hero.ts at tag `final`), rewritten as plain JavaScript.
//
// The sequence, for any page whose hero is a 3D object that takes seconds to build:
//   1. The loader is pictures of that object, rendered from the camera the page opens on, at the pose it comes to
//      rest in. One part of it moves (CSS or Web Animations, so it keeps moving while the build blocks the page).
//   2. The live scene draws under the opaque loader for a few frames (SETTLE), so nothing compiles at the swap.
//   3. The swap, in the dark and while the part still moves: the loader's background and still pictures go, and a
//      black layer at 1 - b sits over the live scene, where b is the brightness the loader showed its picture at.
//      The moving part stays a picture until it is all but at rest (HANDOVER), then the live part takes its place.
//   4. The light spreads out from the part that moved (LIGHT), and the camera pulls back as it does (PULL).

/** The loader's face picture is shown at brightness(1 - DIM), so a black layer at DIM over the live scene matches it. */
export const DIM = .78;

/** Milliseconds, and shares of the landing. The values Sam approved on Chronos (rounds 14 to 17, c05 and c06). */
export const TIMING = {
    settle: 250,     // live drawing under the opaque loader before the swap
    swap: 300,       // the moving part spins on at least this long after the swap before it may start to land
    fade: 400,       // the loader's still pictures fade out over the live scene at the swap
    land: 1100,      // the moving part glides to rest
    early: .7,       // the light and the pullback start this far into the landing, not after it
    handover: .9,    // the live part takes over from its picture this far into the landing, all but at rest
    light: 2200,     // the light spreads from the part to the corners
    pull: 3800,      // the camera's pullback from the opening framing to the hero
    maxStep: 50,     // no clock in the handover advances more than this per frame, so a stutter pauses, never skips
};

export const clamp01 = (x) => Math.max(0, Math.min(1, x));
export const smooth = (x) => { const t = clamp01(x); return t * t * (3 - 2 * t); };
export const mod = (a, n) => ((a % n) + n) % n;

/** A glide over a distance in a set time that starts at the speed the part already has and ends at rest, never
 *  turning back. m0 is that start speed in average speeds (start speed x time / distance). */
export function glide(u, m0) {
    if (m0 > 2) return 1 - Math.pow(1 - u, m0);                                // fast start: brake hard, then settle
    return m0 * (u * u * u - 2 * u * u + u) + (3 * u * u - 2 * u * u * u);    // slower start: ease to a stop
}
/** The start speed a landing over `ahead` degrees (or pixels, or any unit) would have, in average speeds. Land only
 *  when this is between 1.5 and 4: the part then only ever slows down. */
export const startSpeed = (speedPerS, landMs, ahead) => speedPerS * landMs / 1000 / Math.max(1e-3, ahead);
export const canLand = (m0) => m0 >= 1.5 && m0 <= 4;

/** The pullback's curve: no jolt at the start (slope 0), half the move done by a third of the time, a long settle. */
export const pullEase = (u) => { const x = clamp01(u); return 1 - Math.pow(1 - x, 4) * (1 + 4 * x); };

/** A clock in milliseconds that advances at most maxStep per frame and can run slow (rate) or be stopped (rate 0). */
export function createClock({ maxStep = TIMING.maxStep } = {}) {
    let last = -1;
    return {
        t: 0, rate: 1,
        /** Call once a frame with performance.now(). Returns the clock's time. */
        tick(now) { if (last >= 0) this.t += Math.min(now - last, maxStep) * this.rate; last = now; return this.t; },
        /** Forget the last frame (after a long pause, so the next frame does not count it). */
        rebase() { last = -1; },
    };
}

/** A soft silhouette of a moving part, from its picture: a touch wider than the part and soft-edged, so a pixel of
 *  misalignment never leaves a dark rim on the live part when the dark layer is cut around it. */
export function softSilhouette(img, size, dpr = 1) {
    if (!img || !img.naturalWidth) return null;   // a picture that never arrived: the layer simply has no cut-out
    const m = document.createElement('canvas');
    m.width = m.height = size;
    const c = m.getContext('2d'), r = 1.5 * dpr;
    c.filter = `blur(${(1.2 * dpr).toFixed(1)}px)`;
    for (let k = 0; k < 8; k++) c.drawImage(img, Math.cos(k * Math.PI / 4) * r, Math.sin(k * Math.PI / 4) * r, size, size);
    c.getImageData(0, 0, 1, 1);   // render it now, while the loader still covers everything, not on first use
    return m;
}

/**
 * The dark layer: a 2D canvas over the live scene, black at DIM, with the light spreading out of it as a soft circle
 * and the live moving parts cut out of it once they show.
 *   const dark = createDarkLayer(canvas)
 *   dark.fit(innerWidth, innerHeight, dpr)
 *   dark.draw({ lit, cx, cy, size, cuts: [{ mask, x, y, angle, scale }] })   // device pixels, angle in degrees
 */
export function createDarkLayer(canvas, { dim = DIM, colour = '0,0,0' } = {}) {
    const ctx = canvas.getContext('2d');
    const layer = {
        dim, colour,
        fit(w, h, dpr) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); },
        /** The light's radius at `lit` (0..1): it grows past the farthest corner, its edge `feather` wide. */
        radius(lit, size) {
            const far = Math.hypot(canvas.width, canvas.height) * .62, feather = size * .95;
            return { R: Math.pow(clamp01(lit), .85) * (far + feather), feather };
        },
        draw({ lit = 0, cx = canvas.width / 2, cy = canvas.height / 2, size = canvas.height, cuts = [] } = {}) {
            const w = canvas.width, h = canvas.height;
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.globalCompositeOperation = 'source-over';
            ctx.clearRect(0, 0, w, h);
            ctx.fillStyle = `rgba(${layer.colour},${layer.dim})`;
            ctx.fillRect(0, 0, w, h);
            ctx.globalCompositeOperation = 'destination-out';
            if (lit > 0) {
                const { R, feather } = layer.radius(lit, size);
                const g = ctx.createRadialGradient(cx, cy, Math.max(0, R - feather), cx, cy, Math.max(1, R));
                g.addColorStop(0, 'rgba(0,0,0,1)');
                g.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = g;
                ctx.fillRect(0, 0, w, h);
            }
            for (const c of cuts) {
                if (!c.mask) continue;
                const s = size * (c.scale ?? 1);
                ctx.setTransform(1, 0, 0, 1, c.x, c.y);
                ctx.rotate((c.angle ?? 0) * Math.PI / 180);
                ctx.drawImage(c.mask, -s / 2, -s / 2, s, s);
            }
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.globalCompositeOperation = 'source-over';
        },
    };
    return layer;
}
