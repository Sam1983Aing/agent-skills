// The turn and the reveal as numbers, with no three.js in them (Ferrow v28-final, js/main.js and js/cabins.js).
// One value drives everything: f, how far through the turn the scroll is (0 to 1). The turn angle, each cabin's scan,
// its plan and its trees are all read off f, so the whole sequence scrubs backwards for free.

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
/** Ferrow's `ss`: a cubic smoothstep from a to b. */
export const ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Ferrow's `ss5`: the quintic smootherstep, zero speed and zero acceleration at both ends. */
export const ss5 = (t) => t * t * t * (t * (t * 6 - 15) + 10);

// Ferrow main.js `TK`: [turn progress f, degrees]. Out to the 80 (+90) and rest, through the stand of trees (180),
// on to the 30 (270) and rest, back to the 50 (360) and rest. Each leg is eased on its own with ss5, so the camera
// slows to a stop at every key, the passing beat at 180 included, though only 90, 270 and 360 hold.
export const TURN_KEYS = [[0, 0], [0.2, 90], [0.3, 90], [0.43, 180], [0.57, 270], [0.67, 270], [0.88, 360], [1, 360]];

/** The turn in degrees at turn progress f (Ferrow `storyAt`, the 'turn' stretch). Never goes back. */
export function turnAt(f) {
  f = clamp(f);
  let i = 0;
  while (i < TURN_KEYS.length - 2 && f >= TURN_KEYS[i + 1][0]) i++;
  const a = TURN_KEYS[i], b = TURN_KEYS[i + 1];
  return a[1] + (b[1] - a[1]) * ss5(clamp((f - a[0]) / (b[0] - a[0])));
}

// Ferrow cabins.js `REVEAL`, in turn progress: the plan drawn in on the floor, the scan that builds the cabin (and
// draws its elevation on the wall behind it), the trees around it. The 80's scan ends exactly as the camera lands on
// it at 90 degrees (f = 0.2). The 30's starts as the camera leaves the trees and ends just inside its rest.
export const REVEAL = {
  m80: { plan: [0.02, 0.08], scan: [0.08, 0.2], trees: [0.12, 0.27] },
  forest: { trees: [0.27, 0.43] },
  m30: { plan: [0.38, 0.45], scan: [0.46, 0.6], trees: [0.52, 0.66] },
};

/** How far a cabin's scan has risen (0 to 1) at turn progress f. */
export const scanK = (key, f) => (REVEAL[key] ? ss(...REVEAL[key].scan, f) : 1);
/** The scan height in metres for a cabin whose highest point (the flue) is `top`: from 5 cm under the floor to the
 *  top. Above 0.999 nothing is cut (9e3), below 0.001 everything is (-1). Ferrow main.js, `HIDE.HY[slot]`. */
export const scanY = (k, top) => (k >= 0.999 ? 9e3 : k <= 0.001 ? -1 : lerp(-0.05, top, k));
/** The red scan plane's opacity: in over the first 5 % of the rise, out over the last 7 %. */
export const scanAlpha = (k) => ss(0, 0.05, k) * (1 - ss(0.93, 1, k));
/** A plan's ink, wiped in from the cabin's back to its steps (0 to 1). */
export const planK = (key, f) => (REVEAL[key] ? ss(...REVEAL[key].plan, f) : 1);

/** Ferrow's `backOut`: a tree stands up past its height and settles (overshoot 1.4). */
export const backOut = (t) => { const c = 1.4; t = clamp(t); return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
/** Growth of the `rank`-th of `n` trees in group `key` at f: staggered over 55 % of the group's window. */
export function treeGrow(key, rank, n, f) {
  if (!REVEAL[key]) return 1;
  if (f >= 1) return 1;
  const [a, b] = REVEAL[key].trees, u = (f - a) / (b - a) - (rank / n) * 0.55;
  return backOut(u / 0.45);
}

/** The dolly that frames each cabin the way the 50 is framed: 17 % further out for the long 80 (40 % on a phone, whose
 *  tall frame crops the long side), 10 % closer for the small 30. Ferrow main.js, placeCamera, "the turntable". */
export const dolly = (phi, phone = false) =>
  1 + (phone ? 0.4 : 0.17) * Math.max(0, Math.sin(phi)) ** 2 - 0.1 * Math.max(0, -Math.sin(phi)) ** 2;

/** A point turned by phi (radians) about the vertical line through the corner: [x, y, z] in, [x, y, z] out.
 *  The same turn three.js applies for rotation.y = phi, so a cabin built where the 50 stands and put in a pivot at the
 *  corner turned by `turn` lands where the camera turned by `turn` will look. */
export function turnAbout([x, y, z], [cx, , cz], phi) {
  const dx = x - cx, dz = z - cz, c = Math.cos(phi), s = Math.sin(phi);
  return [cx + dx * c + dz * s, y, cz - dx * s + dz * c];
}

// Ferrow main.js `TURNCAPS`: one caption per cabin, keyed to the angle it rests at.
export const CAPTIONS = [
  { at: 90, key: 'm80', k: 'Ferrow 80', t: 'For a group of eight.', n: 'A long, low gable in natural larch. Two bedrooms, a loft for four and a table for eight.', c: ['82 m²', '8'] },
  { at: 270, key: 'm30', k: 'Ferrow 30', t: 'For one or two.', n: 'An A-frame in silvered larch. One room under the roof, the bed facing the glass.', c: ['31 m²', '2'] },
  { at: 360, key: 'm50', k: 'Ferrow 50', t: 'For a family of four.', n: 'The vaulted room, a bedroom, a loft for two, the sauna on the side deck.', c: ['50 m²', '4'] },
];
/** Which caption shows at `deg` and how much: fully on within 22 degrees of its cabin, gone by 38, and none for the
 *  first 16 to 30 degrees of the turn (Ferrow `capAt`). */
export function captionAt(deg) {
  let best = -1, o = 0;
  CAPTIONS.forEach((c, i) => {
    const oo = (1 - ss(22, 38, Math.abs(deg - c.at))) * ss(16, 30, deg);
    if (oo > o) { o = oo; best = i; }
  });
  return { i: best, o };
}

/** The rests, as turn progress ranges, for reduced motion (cut from rest to rest) and for checks. */
export const RESTS = [
  { deg: 0, f: [0, 0], mid: 0 },
  { deg: 90, f: [0.2, 0.3], mid: 0.25 },
  { deg: 270, f: [0.57, 0.67], mid: 0.62 },
  { deg: 360, f: [0.88, 1], mid: 0.94 },
];
export const nearestRest = (f) => RESTS.reduce((a, r) => (Math.abs(r.mid - f) < Math.abs(a.mid - f) ? r : a), RESTS[0]);
