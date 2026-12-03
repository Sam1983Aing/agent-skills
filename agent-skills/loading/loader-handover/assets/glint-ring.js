// The loader's ring of light: a hairline arc with a long trail that runs round one of the object's bright edges
// while it loads. Chronos src/v2/loader.ts at tag `final` (c09, approved live: "It looks great like that").
//
// Each ring is a canvas with the arc drawn into it once per size, and only the canvas turns (a CSS or Web Animation,
// so it keeps turning while the build blocks the page). A conic gradient on a round element cut to a hairline by a
// CSS mask was the first try: Safari sometimes drops a mask from an element turning on the compositor, and then the
// whole cone of light showed (Sam, 22 Nov: "sometimes only the two outlines, sometimes a big light sweep").

/** A ring: its diameter as a share of the dial picture, where its head starts (CSS conic degrees, 0 at 12 o'clock,
 *  clockwise), and its light as conic stops. Fully clear stops use their neighbour's colour, so the fade never greys.
 *  These two sit on the Calibre C.01's chapter ring (79.2% of the picture) and the bezel's inner edge (91%). */
export const RINGS = [
    { r: .792, from: 0, period: 3200, stops: [[0, 'rgba(255,214,178,0)'], [150, 'rgba(255,214,178,0)'], [205, 'rgba(255,218,186,.05)'], [262, 'rgba(255,222,194,.12)'], [312, 'rgba(255,228,204,.28)'], [341, 'rgba(255,234,214,.55)'], [356.5, 'rgba(255,244,232,.92)'], [360, 'rgba(255,244,232,0)']] },
    { r: .91, from: 180, period: 6400, stops: [[0, 'rgba(255,226,200,0)'], [182, 'rgba(255,226,200,0)'], [232, 'rgba(255,226,202,.04)'], [290, 'rgba(255,228,206,.1)'], [330, 'rgba(255,232,210,.24)'], [350, 'rgba(255,236,216,.46)'], [357.5, 'rgba(255,246,236,.72)'], [360, 'rgba(255,246,236,0)']] },
];
export const RING_PX = 2.2;   // the hairline's width in CSS pixels
const PAD = 6;                // CSS pixels of room round the ring, so its soft glow is not cut off at the canvas edge
const hash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Draws one ring into its canvas for a dial picture `dial` CSS pixels wide. Call at start and on every resize. */
export function drawRing(el, ring, dial, dpr = Math.min(devicePixelRatio || 1, 2)) {
    const size = Math.round(ring.r * dial * dpr), pad = Math.round(PAD * dpr), px = size + 2 * pad;
    el.style.width = el.style.height = `${(px / dpr).toFixed(2)}px`;
    if (el.width !== px) el.width = el.height = px; else el.getContext('2d').clearRect(0, 0, px, px);
    const c = el.getContext('2d'), mid = px / 2, lw = RING_PX * dpr, rad = size / 2 - lw / 2;
    c.lineCap = 'butt';
    const a0 = (ring.from - 90) * Math.PI / 180;   // CSS conics start at 12 o'clock, canvas angles at 3 o'clock
    const stops = ring.stops.map(([deg, col]) => [deg, col.match(/[\d.]+/g).map(Number)]);
    const start = stops.find(([, v]) => v[3] > 0)[0], head = stops[stops.length - 2][0];
    const far = (d) => Math.max(0, (head - d) / (head - start));   // 0 at the head, 1 where the trail first shows
    // c09: one continuous line whose light is full for the first half of the trail, then falls off smoothly to nothing.
    // The c07 dust grains were up to three times brighter than the faint line they sat on, so the tail read as grit.
    const colour = (d) => {
        const i = stops.findIndex(([deg]) => deg > d);
        if (i < 0) return stops[stops.length - 1][1];
        if (i === 0) return stops[0][1];
        const [d0, p] = stops[i - 1], [d1, q] = stops[i], u = (d - d0) / (d1 - d0);
        const m = p.map((v, k) => v + (q[k] - v) * u);
        m[3] *= .85 * (1 - sm(.5, 1.25, far(d)));   // .85 leaves room for the glow
        return m;
    };
    const rgba = (m, k = 1) => `rgba(${m[0] | 0},${m[1] | 0},${m[2] | 0},${(m[3] * k).toFixed(4)})`;
    if (typeof c.createConicGradient === 'function') {
        // One stroke round the whole ring with its light in a conic gradient: no seams, no stair-steps.
        const grad = c.createConicGradient(a0, mid, mid);
        const at = new Set(stops.map(([deg]) => deg));
        for (let d = 0; d < 360; d++) at.add(d);
        for (const d of [...at].sort((x, y) => x - y)) grad.addColorStop(Math.min(1, d / 360), rgba(colour(Math.min(d, 359.999))));
        grad.addColorStop(1, rgba(stops[stops.length - 1][1]));
        c.strokeStyle = grad; c.lineWidth = lw;
        c.shadowColor = 'rgba(255,232,214,.3)'; c.shadowBlur = 2.6 * dpr;   // a soft glow, so its edges never look cut
        c.beginPath(); c.arc(mid, mid, rad, 0, Math.PI * 2); c.stroke();
        c.shadowBlur = 0; c.shadowColor = 'transparent';
    } else {
        const STEP = .25;   // browsers without conic gradients on a canvas: the same light in short steps
        for (let d = start - 60; d < 360; d += STEP) {
            const m = colour(d + STEP / 2);
            if (m[3] < .004) continue;
            c.strokeStyle = rgba(m); c.lineWidth = lw;
            c.beginPath(); c.arc(mid, mid, rad, a0 + d * Math.PI / 180, a0 + (d + STEP) * Math.PI / 180); c.stroke();
        }
    }
    // A faint shimmer of specks either side of the fading line, never brighter than the line, fixed in the picture so
    // they turn with it and never flicker, sparse near the head and gone before the end.
    for (let d = start - 40; d < head; d += .5) {
        const f = far(d), seed = Math.floor(d * 2) + ring.r * 1000;
        if (hash(seed) > .32 * sm(.2, .55, f) * (1 - sm(.8, 1.25, f))) continue;
        const m = colour(d);
        const rr = rad + (hash(seed + .31) - .5) * 2 * (.6 + 2.6 * Math.pow(f, 1.3)) * dpr;
        const ang = a0 + d * Math.PI / 180, s = (.35 + .3 * hash(seed + .57)) * dpr;
        c.fillStyle = rgba(m, .45 + .4 * hash(seed + .83));
        c.beginPath(); c.arc(mid + Math.cos(ang) * rr, mid + Math.sin(ang) * rr, s, 0, Math.PI * 2); c.fill();
    }
}
