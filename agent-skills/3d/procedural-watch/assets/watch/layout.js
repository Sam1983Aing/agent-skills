const dist = (m, a, b) => m * (a + b) / 2;
const polar = (o, r, deg) => [o[0] + r * Math.cos(deg * Math.PI / 180), o[1] + r * Math.sin(deg * Math.PI / 180)];
export const TRAIN = {
    barrel: { teeth: 72, module: .15 }, // drives the centre pinion
    centrePinion: 12,
    centre: { teeth: 80, module: .115 }, // drives the third pinion
    thirdPinion: 10,
    third: { teeth: 75, module: .1 }, // drives the fourth pinion
    fourthPinion: 10,
    fourth: { teeth: 80, module: .085 }, // drives the escape pinion; one turn a minute
    escapePinion: 8,
    escape: { teeth: 15, tip: 2.45 },
};
// Check: centre to fourth = (80/10) * (75/10) = 60, one turn an hour to one a minute.
// Fourth to escape = 80/8 = 10 turns a minute, x 15 teeth x 2 beats = 300 beats a minute = 18,000 vph (2.5 Hz).
export const BEAT_HZ = 2.5;
export const C = [0, 0];
export const BARREL = polar(C, dist(TRAIN.barrel.module, TRAIN.barrel.teeth, TRAIN.centrePinion), 45);
export const FOURTH = [-8.4, 0];
export const THIRD = (() => {
    // Circle-circle intersection: |T| = centre-to-third, |T - F| = third-to-fourth.
    const r0 = dist(TRAIN.centre.module, TRAIN.centre.teeth, TRAIN.thirdPinion);
    const r1 = dist(TRAIN.third.module, TRAIN.third.teeth, TRAIN.fourthPinion);
    const d = Math.hypot(...FOURTH);
    const a = (r0 * r0 - r1 * r1 + d * d) / (2 * d), h = Math.sqrt(r0 * r0 - a * a);
    const ux = FOURTH[0] / d, uy = FOURTH[1] / d;
    return [ux * a + uy * h, uy * a - ux * h]; // the intersection above the centre-fourth line, clear of the escapement
})();
export const ESCAPE = polar(FOURTH, dist(TRAIN.fourth.module, TRAIN.fourth.teeth, TRAIN.escapePinion), -58);
export const LEVER_DEG = -45;
export const PALLET_D = 2.85, LEVER_L = 3.35;
export const PALLET = polar(ESCAPE, PALLET_D, LEVER_DEG);
export const BALANCE = polar(ESCAPE, PALLET_D + LEVER_L, LEVER_DEG);
export const BALANCE_R = 4.4;
export const CROWN_WHEEL = polar(BARREL, 4.25 + 2.65, -52);
export const MINUTE_WHEEL = polar(C, 2.0, 200);
export const R = {
    barrel: TRAIN.barrel.module * TRAIN.barrel.teeth / 2,
    centre: TRAIN.centre.module * TRAIN.centre.teeth / 2,
    third: TRAIN.third.module * TRAIN.third.teeth / 2,
    fourth: TRAIN.fourth.module * TRAIN.fourth.teeth / 2,
    ratchet: 4.25, crownWheel: 2.65,
};
// Heights above the front face of the plate (z = 0). Every pair of wheels that overlaps in plan
// sits at a different height; every wheel meets the pinion it drives at the same height.
export const ZL = {
    plateBottom: -1.5, plateTop: 0,
    centre: [-.32, -.12], centrePinion: [.06, .48],
    barrel: [.1, 1.72], barrelTeeth: [.12, .42],
    // The escapement sits above the fourth wheel, so the club teeth and the pallet stones are in view from the dial.
    thirdPinion: [-.38, -.06], third: [1.1, 1.3],
    fourthPinion: [1.0, 1.4], fourth: [.15, .33],
    escapePinion: [.1, .42], escape: [.62, .76],
    pallet: [.6, .78], roller: [.5, .84],
    balance: [.98, 1.36], spring: [1.5, 1.64],
    bridgeBottom: 1.9, bridgeTop: 2.9,
    motion: [2.95, 3.3],
    ring: [3.2, 3.45], indexTop: 3.95,
    seconds: 3.52, hour: 3.72, minute: 4.08,
};
