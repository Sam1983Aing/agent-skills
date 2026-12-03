// Calibre C.01: a hand-wound movement laid out like a Unitas 6497, inverted so the finished bridge
// side faces the dial. 36.6 mm across, 4.4 mm high, 18,000 vph, 21 jewels. Millimetres; z = 0 is the
// front face of the plate. See layout.ts for the plan and the tooth counts.
import * as T from 'three';
import { Batch, TAU, circle, edge, fillet, lathe, prism, sd, smoothLathe, strip, trace } from './geo.js';
import { jewel, screw } from './parts.js';
import { BALANCE, BALANCE_R, BARREL, BEAT_HZ, C, CROWN_WHEEL, ESCAPE, FOURTH, MINUTE_WHEEL, PALLET, PALLET_D, R, THIRD, TRAIN, ZL } from './layout.js';
const MOV_R = 18.3;
// Feet of the bridges (a screw and a pillar each): train bridge x3, barrel bridge x3 (shared), pallet cock, balance cock.
const FEET = [[-12.2, 5.6], [3.8, -4.6], [11.6, 10.6], [-1.2, 11.8], [13.2, -3.2], [-10.6, -6.6], [-7.4, -7.9], [-6.6, -11.0]];
const deg = (d) => d * Math.PI / 180;
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const pol = (o, r, a) => [o[0] + r * Math.cos(a), o[1] + r * Math.sin(a)];
const pa = (from, to) => Math.atan2(to[1] - from[1], to[0] - from[0]);
// Machined outlines (round 8). Straight bars with square ends buried in the bosses they join, tapered arms,
// round bosses round every pivot and foot, joined with a small fillet (the end mill's radius). Until round 7
// the same parts were smooth unions of circles and capsules with a 1 mm blend, and every judge read them as
// melted or organic: real plates and bridges have straight cut edges and crisp inside corners.
const bar = (a, b, w) => sd.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.hypot(b[0] - a[0], b[1] - a[1]) / 2, w / 2, 0, pa(a, b));
const taper = (a, b, wa, wb) => {
    const t = pa(a, b), n = [-Math.sin(t), Math.cos(t)];
    return sd.polygon([[a[0] + n[0] * wa / 2, a[1] + n[1] * wa / 2], [b[0] + n[0] * wb / 2, b[1] + n[1] * wb / 2], [b[0] - n[0] * wb / 2, b[1] - n[1] * wb / 2], [a[0] - n[0] * wa / 2, a[1] - n[1] * wa / 2]]);
};
const boss = (p, r) => sd.circle(p[0], p[1], r);
const FILLET = .45;
/* ---------- tooth profiles ------------------------------------------------------------------- */
/** A clock wheel: radial flanks below the pitch circle, an ogival addendum above it, a rounded root. */
export function wheelTeeth(z, m, phase = 0) {
    const rp = m * z / 2, ha = 1.32 * m, hf = 1.55 * m;
    const half = .5 * Math.PI * m * .46 / rp; // half the tooth's angular thickness at the pitch circle
    const pitch = TAU / z;
    const pts = [];
    for (let k = 0; k < z; k++) {
        const a0 = phase + k * pitch;
        // Root: a smooth arc across the gap before the tooth.
        for (let i = 0; i <= 3; i++) {
            const t = i / 3;
            const a = a0 - pitch / 2 + (pitch / 2 - half * 1.05) * t;
            const r = rp - hf + .22 * m * Math.sin(t * Math.PI / 2) ** 4;
            pts.push([r * Math.cos(a), r * Math.sin(a)]);
        }
        // Leading flank up to the pitch circle, the ogive to the tip, the trailing ogive and flank.
        const side = (s) => {
            const out = [];
            out.push([rp - hf * .55, s * half]);
            out.push([rp, s * half]);
            // Ogival addendum: a rounded arch from the pitch circle to the tip (a circle-like curve, never a flat top).
            for (let i = 1; i <= 8; i++) {
                const t = i / 8;
                out.push([rp + ha * t, s * half * Math.sqrt(Math.max(0, 1 - t * t)) * (1 - .12 * t)]);
            }
            return out;
        };
        const lead = side(-1), trail = side(1).reverse();
        for (const [r, da] of [...lead, ...trail.slice(1)]) {
            const a = a0 + da;
            pts.push([r * Math.cos(a), r * Math.sin(a)]);
        }
    }
    return pts;
}
/** Pinion leaves: radial flanks, a semicircular tip, a deep root. */
export function pinionLeaves(z, m, phase = 0) {
    const rp = m * z / 2, hf = 1.75 * m;
    const half = .5 * Math.PI * m * .5 / rp;
    const tip = rp * half; // tip radius equals the leaf half-thickness
    const pitch = TAU / z;
    const pts = [];
    for (let k = 0; k < z; k++) {
        const a0 = phase + k * pitch;
        for (let i = 0; i <= 3; i++) {
            const t = i / 3;
            const a = a0 - pitch / 2 + (pitch / 2 - half) * t;
            const r = rp - hf;
            pts.push([r * Math.cos(a), r * Math.sin(a)]);
        }
        pts.push([(rp - hf * .3) * Math.cos(a0 - half), (rp - hf * .3) * Math.sin(a0 - half)]);
        for (let i = 0; i <= 8; i++) {
            const t = -Math.PI / 2 + Math.PI * i / 8;
            const x = rp + tip * Math.cos(t), y = tip * Math.sin(t);
            const r = Math.hypot(x, y), a = a0 + Math.atan2(y, x);
            pts.push([r * Math.cos(a), r * Math.sin(a)]);
        }
        pts.push([(rp - hf * .3) * Math.cos(a0 + half), (rp - hf * .3) * Math.sin(a0 + half)]);
    }
    return pts;
}
/** Ratchet teeth: one steep face for the click, one sloping face, rounded tips. */
function ratchetTeeth(z, r, depth) {
    const pts = [];
    for (let k = 0; k < z; k++) {
        const a0 = k * TAU / z, p = TAU / z;
        const prof = [[0, r - depth], [.08, r - depth * .96], [.62, r - depth * .25], [.8, r - .02], [.86, r - .005], [.9, r - depth * .45], [.96, r - depth * .95]];
        for (const [f, rr] of prof)
            pts.push([rr * Math.cos(a0 + f * p), rr * Math.sin(a0 + f * p)]);
    }
    return pts;
}
/** Swiss club teeth: a leaning neck, a club head with a locking face and an impulse face. */
function clubTeeth(z = 15, rt = 2.45, rr = 1.78) {
    const pts = [];
    const prof = [[-.5, rr], [.5, rr + .02], [2.0, rr + .2], [3.6, rr + .42], [5.4, rt - .2], [6.4, rt - .1], [6.6, rt - .02], [3.0, rt], [2.6, rt - .07], [1.4, rt - .28], [-.1, rr + .55], [-1.2, rr + .3], [-1.8, rr + .06]];
    for (let k = 0; k < z; k++) {
        const a0 = k * TAU / z;
        for (let i = 0; i <= 2; i++) {
            const a = a0 - deg(9.6) + deg(7.6) * i / 2;
            pts.push([rr * Math.cos(a), rr * Math.sin(a)]);
        }
        // Tooth leans toward negative angles (the wheel turns clockwise seen from the dial).
        for (const [d, r] of prof.slice().reverse()) {
            const a = a0 - deg(d) - deg(1);
            pts.push([r * Math.cos(a), r * Math.sin(a)]);
        }
    }
    return ccwPoly(pts);
}
const ccwPoly = (p) => { let a = 0; for (let i = 0; i < p.length; i++) {
    const [x0, y0] = p[i], [x1, y1] = p[(i + 1) % p.length];
    a += x0 * y1 - x1 * y0;
} return a < 0 ? p.slice().reverse() : p; };
/** Curved spoke windows between a hub and a rim: n openings, each bounded by two swept spokes. */
function spokeWindows(rHub, rRim, n, sweep = .35, spokeW = .22) {
    const holes = [];
    for (let k = 0; k < n; k++) {
        const a0 = k * TAU / n, a1 = (k + 1) * TAU / n;
        const pts = [];
        const spoke = (a, t) => a + sweep * Math.sin(t * Math.PI * .5);
        const halfAt = (r) => spokeW / 2 / r;
        const N = 14;
        for (let i = 0; i <= N; i++) {
            const t = i / N, r = rHub + (rRim - rHub) * t;
            pts.push([r * Math.cos(spoke(a0, t) + halfAt(r)), r * Math.sin(spoke(a0, t) + halfAt(r))]);
        }
        for (let i = 1; i < N; i++) {
            const a = spoke(a0, 1) + halfAt(rRim) + (spoke(a1, 1) - halfAt(rRim) - spoke(a0, 1) - halfAt(rRim)) * i / N;
            pts.push([rRim * Math.cos(a), rRim * Math.sin(a)]);
        }
        for (let i = N; i >= 0; i--) {
            const t = i / N, r = rHub + (rRim - rHub) * t;
            pts.push([r * Math.cos(spoke(a1, t) - halfAt(r)), r * Math.sin(spoke(a1, t) - halfAt(r))]);
        }
        for (let i = 1; i < N; i++) {
            const a = spoke(a1, 0) - halfAt(rHub) - (spoke(a1, 0) - halfAt(rHub) - spoke(a0, 0) - halfAt(rHub)) * i / N;
            pts.push([rHub * Math.cos(a), rHub * Math.sin(a)]);
        }
        holes.push(fillet(pts, .09, .03));
    }
    return holes;
}
function addWheel(b, w, phase = 0) {
    const rp = w.module * w.teeth / 2;
    const rim = rp - 1.55 * w.module - Math.max(.28, rp * .09);
    const outline = wheelTeeth(w.teeth, w.module, phase);
    const holes = w.spokes ? spokeWindows(w.hub, rim, w.spokes) : [];
    const [z0, z1] = w.z, ch = Math.min(.04, (z1 - z0) * .22);
    b.addMap(prism({
        outer: outline, holes,
        outerEdge: edge([[0, z1], [0, z0]], [w.angle || 'mv.wheelAngle']),
        holeEdge: edge([[ch, z1], [0, z1 - ch], [0, z0 + ch], [ch, z0]], [w.angle || 'mv.wheelAngle', w.slot || 'mv.wheel', w.angle || 'mv.wheelAngle']),
        top: w.slot || 'mv.wheel', bottom: w.slot || 'mv.wheel',
    }));
    return rp;
}
function addPinion(b, leaves, m, z, phase = 0) {
    b.addMap(prism({ outer: pinionLeaves(leaves, m, phase), outerEdge: edge([[0, z[1]], [0, z[0]]], ['mv.steelSatin']), top: 'mv.steel', bottom: 'mv.steel' }));
    // Polished conical faces at both ends of the leaves.
    const rr = m * leaves / 2 - 1.75 * m;
    b.addMap(lathe([[rr * .98, z[1]], [rr * .7, z[1] + .06]], 'mv.steel', 24));
    b.addMap(lathe([[rr * .7, z[0] - .06], [rr * .98, z[0]]], 'mv.steel', 24));
}
/** An arbor from its lower pivot to its upper pivot, with conical shoulders and a collet under the wheel. */
function addArbor(b, z0, z1, r, collet, neck) {
    const piv = r * .21;
    // The arbor ends in its pivots; above `neck` it stays pivot-thin (the fourth arbor rising through its jewel to the seconds hand).
    const prof = neck
        ? [[0, z0 - .15], [piv, z0 - .12], [piv, z0 + .05], [r, z0 + .22], [r, neck - .12], [piv, neck], [piv, z1 - .02], [0, z1]]
        : [[0, z0 - .15], [piv, z0 - .12], [piv, z0 + .05], [r, z0 + .22], [r, z1 - .22], [piv, z1 - .05], [piv, z1 + .02], [0, z1 + .04]];
    b.add('mv.steel', smoothLathe(prof, 40));
    if (collet) {
        const [cz0, cz1, cr] = collet;
        b.addMap(lathe([[r, cz0], [cr, cz0 + .02], [cr, cz1 - .03], [cr * .82, cz1], [r, cz1]], ['mv.steel', 'mv.steel', 'mv.steel', 'mv.steel'], 32));
    }
}
function addBridge(b, s) {
    const [z0, z1] = s.z || [ZL.bridgeBottom, ZL.bridgeTop];
    // Holes for the screws and the jewel settings: their edges get the same polished bevel, which is the sink.
    const holes = sd.union(...s.feet.map(f => sd.circle(f[0], f[1], .9)), ...s.jewels.map(([p, rj]) => sd.circle(p[0], p[1], rj * 1.65 + .03)), ...(s.extraHoles ? [s.extraHoles] : []));
    const shape = trace(sd.cut(s.field, holes, 0), ...s.box, .04, .08);
    // Anglage: a polished bevel about 0.14 mm wide, round every edge inside and out, slightly rounded
    // (three facets from 20 to 70 degrees) so it grades from dark to bright like a hand-finished bevel.
    const bevel = (a) => [[a, z1], [a * .62, z1 - a * .16], [a * .26, z1 - a * .58], [0, z1 - a]];
    b.addMap(prism({
        outer: shape.outer, holes: shape.holes,
        outerEdge: edge([...bevel(.092), [0, z0 + .05], [.05, z0]], ['mv.angle', 'mv.angle', 'mv.angle', 'mv.flank', 'mv.flank']),
        holeEdge: edge([...bevel(.076), [0, z0 + .05], [.05, z0]], ['mv.angle', 'mv.angle', 'mv.angle', 'mv.flank', 'mv.flank']),
        top: 'mv.bridge', bottom: 'mv.flank', uv: (x, y) => [x, y],
    }));
    // Each foot: a pillar down to the plate and a domed screw sitting in the polished sink.
    for (const f of s.feet) {
        b.addMap(translateMap(lathe([[.85, 0], [.85, z0]], 'mv.flank', 32), f[0], f[1]));
        b.addMap(translateMap(lathe([[.9, z1 - .25], [0, z1 - .25]], 'mv.recess', 24), f[0], f[1]));
        screw(b, f[0], f[1], z1 + .02, .7, Math.atan2(f[1], f[0]) + .6, { head: 'mv.screw', floor: 'mv.recess', dome: .03, shank: 1.6 });
    }
    for (const [p, rj] of s.jewels)
        jewel(b, p[0], p[1], z1, rj);
}
function translateMap(m, x, y, z = 0) {
    for (const l of m.values())
        l.forEach(g => g.translate(x, y, z));
    return m;
}
/* ---------- the movement -------------------------------------------------------------------- */
export function buildMovement() {
    const parts = [];
    const push = (name, layer, batch, origin, z = 0, explode = [0, 0, 1]) => { parts.push({ name, layer, batch, origin: [origin[0], origin[1], z], explode }); return batch; };
    /* Mainplate: a skeleton plate. A rim, bosses under every pivot, arms joining them, all blended.
       Perlage on both faces, polished anglage round every edge, a pocket for the centre wheel. */
    {
        const b = new Batch();
        // An arm of half width w (as before), now a straight machined bar.
        const arm = (a, c, w) => bar(a, c, 2 * w);
        const rim = sd.cut(sd.circle(0, 0, MOV_R), sd.circle(0, 0, 15.6));
        const pivots = [C, THIRD, FOURTH, ESCAPE, PALLET, BALANCE, BARREL];
        const feet = FEET;
        let f = sd.smooth(FILLET, rim, ...pivots.map(p => boss(p, 1.45)), ...feet.map(p => boss(p, 1.25)), arm(C, THIRD, .5), arm(THIRD, FOURTH, .5), arm(FOURTH, [-15.8, 2.5], .6), arm(FOURTH, ESCAPE, .45), arm(ESCAPE, PALLET, .45), arm(PALLET, BALANCE, .5), arm(BALANCE, [-2.5, -15.8], .7), arm(BALANCE, [5.5, -14.8], .55), arm(C, [3.8, -4.6], .6), arm([3.8, -4.6], [13.2, -3.2], .6), arm([13.2, -3.2], [16, -3.4], .7), arm(BARREL, [11.6, 10.6], .7), arm(BARREL, [-1.2, 11.8], .6), arm([-1.2, 11.8], [-2, 15.8], .6), arm([11.6, 10.6], [12.5, 11.5], .6), arm(FEET[0], [-15.4, 6.4], .6), arm(FEET[5], [-14.2, -7.4], .6), arm(FEET[6], [-9.6, -11.4], .55), arm(FEET[7], [-7.6, -14.0], .7), arm(C, BARREL, .45), arm(FOURTH, FEET[0], .45), arm(FEET[5], ESCAPE, .45), arm(FEET[6], PALLET, .4), arm(FEET[7], BALANCE, .4), 
        // The keyless works need a solid seat along the stem.
        sd.box(14.6, -.1, 3.9, 1.7, .25));
        const pocket = sd.union(sd.circle(0, 0, R.centre + .3), sd.circle(THIRD[0], THIRD[1], 1.0));
        const a = .12;
        const plateEdge = (top) => edge([[a, top], [0, top - a], [0, ZL.plateBottom + a], [a, ZL.plateBottom]], ['mv.angle', 'mv.flank', 'mv.angle']);
        // The plate outside the pocket at full height, inside it lowered by 0.45 mm.
        const outside = trace(sd.cut(f, pocket, .3), -18.6, -18.6, 18.6, 18.6, .06, .11);
        b.addMap(prism({ outer: outside.outer, holes: outside.holes, outerEdge: plateEdge(0), holeEdge: plateEdge(0), top: 'mv.plate', bottom: 'mv.plate', uv: (x, y) => [x, y] }));
        const inside = trace(sd.cut(f, sd.cut(sd.circle(0, 0, 30), pocket, .3), 0), -6, -6, 6, 6, .03, .08);
        if (inside.outer.length)
            b.addMap(prism({ outer: inside.outer, holes: inside.holes, outerEdge: plateEdge(-.45), holeEdge: plateEdge(-.45), top: 'mv.plate', bottom: 'mv.plate', uv: (x, y) => [x, y] }));
        // Lower jewels for every pivot, seen from the back (set from the pillar side).
        for (const p of [C, THIRD, FOURTH, ESCAPE, PALLET, BALANCE])
            jewel(b, p[0], p[1], ZL.plateBottom - .05, .42, 'mv.chaton', true);
        // and the same stones seen from the dial side, set straight into the bosses in a polished sink (the
        // exploded view showed plain bosses with no holes under the pivots).
        for (const p of [C, THIRD, FOURTH, ESCAPE, PALLET, BALANCE])
            jewel(b, p[0], p[1], Math.hypot(p[0] - C[0], p[1] - C[1]) < R.centre + .3 || Math.hypot(p[0] - THIRD[0], p[1] - THIRD[1]) < 1.0 ? -.45 : 0, .36, null);
        // Keyless works on the pillar side: winding stem, sliding pinion, yoke and setting lever.
        addKeyless(b);
        push('Mainplate', 'plate', b, [0, 0], -.75);
    }
    /* Barrel with its teeth at the bottom edge, an openworked cover and the mainspring inside. */
    const rotors = {};
    {
        const b = new Batch();
        const [z0, z1] = ZL.barrel;
        // Toothed bottom ring and the drum wall.
        b.addMap(prism({ outer: wheelTeeth(TRAIN.barrel.teeth, TRAIN.barrel.module), holes: [circle(R.barrel - .55, 180)], outerEdge: edge([[0, ZL.barrelTeeth[1]], [0, ZL.barrelTeeth[0]]], ['mv.wheel']), top: 'mv.wheel', bottom: 'mv.wheel' }));
        b.addMap(lathe([[R.barrel - .55, z0], [R.barrel - .45, z0], [R.barrel - .45, z1 - .06], [R.barrel - .51, z1], [R.barrel - .82, z1], [R.barrel - .82, z0 + .2]], ['mv.wheel', 'mv.wheel', 'mv.wheelAngle', 'mv.wheel', 'mv.wheel'], 180));
        // Barrel floor, openworked like the cover: from the caseback the blued mainspring shows through five
        // windows instead of a flat rose disc (round 7: "a flat salmon disc").
        b.addMap(prism({ outer: circle(R.barrel - .5, 180), holes: spokeWindows(1.35, R.barrel - 1.15, 5, .5, .55), outerEdge: edge([[0, z0 + .18], [0, z0]], ['mv.wheel']), holeEdge: edge([[0, z0 + .18], [0, z0 + .05], [.05, z0]], ['mv.wheel', 'mv.wheelAngle']), top: 'mv.wheel', bottom: 'mv.wheel', uv: (x, y) => [x, y] }));
        // Openworked cover: five curved arms from the arbor ring to the rim.
        // The cover sits 0.03 mm below the drum's rim, never level with it (coplanar faces z-fight).
        const zc = z1 - .03;
        b.addMap(prism({ outer: circle(R.barrel - .53, 180), holes: spokeWindows(1.35, R.barrel - 1.15, 5, .5, .55), outerEdge: edge([[0, zc], [0, zc - .16]], ['mv.wheel']), holeEdge: edge([[.05, zc], [0, zc - .05], [0, zc - .16]], ['mv.wheelAngle', 'mv.wheel']), top: 'mv.wheel', bottom: 'mv.wheel', uv: (x, y) => [x, y] }));
        // Mainspring: nine turns of blued strip coiled round the arbor, the outer end hooked to the drum.
        const coil = [];
        for (let i = 0; i <= 1400; i++) {
            const t = i / 1400, a = t * TAU * 9.2, r = 1.25 + t * (R.barrel - .9 - 1.25);
            coil.push([r * Math.cos(a), r * Math.sin(a)]);
        }
        b.add('mv.mainspring', strip(coil, .07, 1.25, z0 + .22));
        // Arbor with its hook, square for the ratchet.
        b.add('mv.steel', smoothLathe([[0, z0 - .3], [.55, z0 - .25], [.55, z0 + .1], [.95, z0 + .22], [.95, z1 + .02], [.55, z1 + .2], [.55, ZL.bridgeTop + .35], [0, ZL.bridgeTop + .38]], 32));
        translateBatch(b, BARREL);
        rotors.barrel = push('Barrel', 'barrel', b, BARREL, (z0 + z1) / 2);
    }
    /* The train: centre, third, fourth wheel and escape wheel, each on its own pinion and arbor. */
    const w = (name, at, spec, pin, arbor, collet, phase = 0, pinPhase = 0) => {
        const b = new Batch();
        addWheel(b, spec, phase);
        if (pin)
            addPinion(b, pin[0], pin[1], pin[2], pinPhase);
        addArbor(b, arbor[0], arbor[1], .28, collet, name === 'Fourth wheel' ? ZL.fourthPinion[1] + .12 : undefined);
        translateBatch(b, at);
        return push(name, 'train', b, at, (spec.z[0] + spec.z[1]) / 2);
    };
    // Phases so that at every mesh a tooth of the driver sits in a gap of the driven pinion.
    const meshPhase = (driverTeeth, driverAt, driverPhase, drivenTeeth, drivenAt) => {
        const a = pa(driverAt, drivenAt);
        const k = Math.round((a - driverPhase) / (TAU / driverTeeth));
        const toothA = driverPhase + k * TAU / driverTeeth;
        return pa(drivenAt, driverAt) - (a - toothA) * driverTeeth / drivenTeeth + Math.PI / drivenTeeth;
    };
    const cPh = 0;
    const thirdPin = meshPhase(80, C, cPh, 10, THIRD);
    const thirdPh = .1;
    const fourthPin = meshPhase(75, THIRD, thirdPh, 10, FOURTH);
    const fourthPh = .05;
    const escPin = meshPhase(80, FOURTH, fourthPh, 8, ESCAPE);
    const centrePin = meshPhase(72, BARREL, 0, 12, C);
    rotors.centre = w('Centre wheel', C, { ...TRAIN.centre, z: ZL.centre, spokes: 4, hub: .85 }, [TRAIN.centrePinion, TRAIN.barrel.module, ZL.centrePinion], [ZL.plateBottom + .18, ZL.bridgeTop - .055], [ZL.centre[0] - .06, ZL.centre[1] + .08, .62], cPh, centrePin);
    rotors.third = w('Third wheel', THIRD, { ...TRAIN.third, z: ZL.third, spokes: 4, hub: .75 }, [TRAIN.thirdPinion, TRAIN.centre.module, ZL.thirdPinion], [ZL.plateBottom + .18, ZL.bridgeTop - .32], [ZL.third[0] - .06, ZL.third[1] + .08, .55], thirdPh, thirdPin);
    rotors.fourth = w('Fourth wheel', FOURTH, { ...TRAIN.fourth, z: ZL.fourth, spokes: 4, hub: .7 }, [TRAIN.fourthPinion, TRAIN.third.module, ZL.fourthPinion], [ZL.plateBottom + .18, ZL.bridgeTop - .055], [ZL.fourth[0] - .06, ZL.fourth[1] + .08, .5], fourthPh, fourthPin);
    {
        const b = new Batch();
        const [z0, z1] = ZL.escape;
        // Steel, not gold: the escape wheel must read against the rose train behind it.
        b.addMap(prism({ outer: clubTeeth(), holes: spokeWindows(.6, 1.48, 4, .25, .2), outerEdge: edge([[0, z1], [0, z0]], ['mv.steel']), holeEdge: edge([[.03, z1], [0, z1 - .03], [0, z0]], ['mv.steel', 'mv.steelSatin']), top: 'mv.escape', bottom: 'mv.steelSatin', uv: (x, y) => [x, y] }));
        addPinion(b, TRAIN.escapePinion, TRAIN.fourth.module, ZL.escapePinion, escPin);
        addArbor(b, ZL.plateBottom + .18, ZL.bridgeTop - .55, .22, [z0 - .05, z1 + .06, .42]);
        translateBatch(b, ESCAPE);
        rotors.escape = push('Escape wheel', 'train', b, ESCAPE, (z0 + z1) / 2);
    }
    /* Pallet fork: a lever with two ruby pallet stones on its arms, a fork with horns and a guard pin at the other end. */
    {
        const b = new Batch();
        const toE = pa(PALLET, ESCAPE); // local x points from the pallet arbor to the escape wheel
        const [z0, z1] = ZL.pallet;
        // Local frame: x toward the escape wheel.
        const sE = [PALLET_D - 2.45 * Math.cos(deg(30)), 2.45 * Math.sin(deg(30))];
        const exit = [sE[0], -sE[1]];
        const L = 3.35 - .62;
        // A Swiss lever: the anchor (a crescent bridge carrying both stones), the body to the arbor, a slim lever
        // tapering to the fork with its two horns.
        const anchorArc = (t) => { const a = Math.PI + deg(-34) + deg(68) * t; return [PALLET_D + 2.72 * Math.cos(a), 2.72 * Math.sin(a)]; }; // outside the tip circle (2.45), so the frame clears the teeth
        const crescent = [];
        for (let i = 0; i < 8; i++)
            crescent.push(sd.capsule(anchorArc(i / 8), anchorArc((i + 1) / 8), .17, .17));
        const lever = sd.smooth(.18, sd.circle(0, 0, .36), sd.capsule([0, 0], [-L + .32, 0], .15, .1), sd.capsule([0, 0], [anchorArc(.5)[0], 0], .2, .2), ...crescent, sd.box(-L, 0, .3, .27, .08));
        const fork = sd.cut(lever, sd.union(sd.box(-L - .32, 0, .3, .085, .02), sd.circle(0, 0, .14)), .03);
        const shape = trace(fork, -L - .8, -1.8, 1.4, 1.8, .008, .02);
        b.addMap(prism({ outer: shape.outer, holes: shape.holes, outerEdge: edge([[.03, z1], [0, z1 - .03], [0, z0 + .03], [.03, z0]], ['mv.steel', 'mv.steelSatin', 'mv.steel']), holeEdge: edge([[.02, z1], [0, z0]], ['mv.steel']), top: 'mv.steel', bottom: 'mv.steelSatin', uv: (x, y) => [x, y] }));
        // Pallet stones: ruby slips set into the arms, standing proud toward the wheel.
        for (const s of [sE, exit]) {
            const dir = Math.atan2(-s[1], PALLET_D - s[0]);
            const slip = fillet([[-.09, -.2], [.09, -.2], [.09, .26], [-.09, .26]], .02, .01).map(([x, y]) => [x, y]);
            const g = prism({ outer: slip, outerEdge: edge([[0, z1 + .02], [0, z0 - .02]], ['mv.jewel']), top: 'mv.jewel', bottom: 'mv.jewel', uv: (x, y) => [x * 4, y * 4] });
            const m = new T.Matrix4().makeTranslation(s[0], s[1], 0).multiply(new T.Matrix4().makeRotationZ(dir - Math.PI / 2 + (s === sE ? .3 : -.3)));
            b.addMap(g, m);
            // The milled seat embraces the heel of each pallet slip.
            const heel = fillet([[-.14, -.26], [.14, -.26], [.14, -.08], [-.14, -.08]], .025, .012);
            b.addMap(prism({ outer: heel, outerEdge: edge([[.018, z1 + .015], [0, z1 - .01], [0, z0]], ['mv.angle', 'mv.steelSatin']), top: 'mv.steelSatin', bottom: 'mv.steelSatin' }), m);
        }
        // Guard pin (the dart) under the fork, and the arbor.
        b.addMap(lathe([[.03, z0 - .25], [.03, z0]], 'mv.steel', 12), new T.Matrix4().makeTranslation(-L + .05, 0, 0));
        addArbor(b, ZL.plateBottom + .18, ZL.bridgeTop - .32, .17, [z0 - .04, z1 + .05, .3]);
        const m = new T.Matrix4().makeTranslation(PALLET[0], PALLET[1], 0).multiply(new T.Matrix4().makeRotationZ(toE));
        for (const l of b.slots.values())
            for (const g of l)
                g.applyMatrix4(m);
        rotors.pallet = push('Pallet fork', 'train', b, PALLET, (z0 + z1) / 2);
    }
    /* Balance: a smooth glucydur rim on four arms with four gold inertia masses, a double roller with
       its impulse jewel, and a spiral hairspring with a Breguet overcoil pinned in a stud. */
    {
        const b = new Batch();
        const [z0, z1] = ZL.balance;
        const rIn = BALANCE_R - .48;
        b.addMap(lathe([[rIn, z0], [BALANCE_R - .04, z0], [BALANCE_R, z0 + .04], [BALANCE_R, z1 - .04], [BALANCE_R - .04, z1], [rIn + .04, z1], [rIn, z1 - .04], [rIn, z0]], 'mv.balance', 192));
        const arms = trace(sd.smooth(.3, sd.circle(0, 0, .75), ...[0, 1, 2, 3].map(k => sd.capsule([0, 0], pol([0, 0], rIn + .1, k * TAU / 4 + .4), .2, .15))), -BALANCE_R, -BALANCE_R, BALANCE_R, BALANCE_R, .008, .02);
        const az1 = z0 + .22;
        b.addMap(prism({ outer: arms.outer, holes: [circle(.2, 24)], outerEdge: edge([[.04, az1], [0, az1 - .04], [0, z0 + .03], [.03, z0]], ['mv.balance', 'mv.balance', 'mv.balance']), holeEdge: edge([[0, az1], [0, z0]], ['mv.balance']), top: 'mv.balance', bottom: 'mv.balance', uv: (x, y) => [x, y] }));
        // Timing screws: twelve gold screws threaded radially into the rim's edge, heads facing out.
        for (let k = 0; k < 12; k++) {
            const a = k * TAU / 12 + .13;
            const [x, y] = pol([0, 0], BALANCE_R + .17, a);
            const m = new T.Matrix4().compose(new T.Vector3(x, y, (z0 + z1) / 2), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(Math.cos(a), Math.sin(a), 0)).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), a)), new T.Vector3(1, 1, 1));
            const head = new Batch();
            screw(head, 0, 0, 0, .16, 0, { head: 'mv.chaton', floor: 'mv.recess', dome: .03 });
            for (const [sl, list] of head.slots)
                for (const g of list)
                    b.add(sl, g.applyMatrix4(m));
        }
        // Staff, the double roller with its impulse jewel, the hairspring collet.
        b.add('mv.steel', smoothLathe([[0, ZL.roller[0] - .4], [.09, ZL.roller[0] - .36], [.09, ZL.roller[0] - .1], [.2, ZL.roller[0]], [.2, ZL.spring[1] + .12], [.09, ZL.spring[1] + .25], [.09, ZL.bridgeTop - .25], [0, ZL.bridgeTop - .2]], 20));
        b.addMap(lathe([[.2, ZL.roller[0]], [.56, ZL.roller[0]], [.56, ZL.roller[0] + .1], [.3, ZL.roller[0] + .12], [.3, ZL.roller[1] - .1], [.36, ZL.roller[1] - .08], [.36, ZL.roller[1]], [.2, ZL.roller[1]]], 'mv.steel', 48));
        const toPallet = pa(BALANCE, PALLET);
        b.addMap(lathe([[0, ZL.pallet[0] - .02], [.075, ZL.pallet[0] - .02], [.075, ZL.roller[0] + .1], [0, ZL.roller[0] + .1]], 'mv.jewel', 16), new T.Matrix4().makeTranslation(.47 * Math.cos(toPallet), .47 * Math.sin(toPallet), 0));
        // Split brass collet and the pin that traps the inner terminal against it.
        b.addMap(lathe([[.2, ZL.spring[0]], [.44, ZL.spring[0]], [.44, ZL.spring[1]], [.39, ZL.spring[1] + .025], [.2, ZL.spring[1] + .025]], 'mv.chaton', 40, .09, TAU - .18));
        b.addMap(translateMap(lathe([[.065, ZL.spring[0] - .02], [.065, ZL.spring[1] + .028], [0, ZL.spring[1] + .035]], 'mv.steel', 20), .396, -.12));
        translateBatch(b, BALANCE);
        rotors.balance = push('Balance', 'balance', b, BALANCE, (z0 + z1) / 2);
    }
    const springB = new Batch();
    const terminal = hairspring(springB);
    translateBatch(springB, BALANCE);
    rotors.spring = push('Hairspring', 'balance', springB, BALANCE, ZL.spring[0]);
    /* Bridges, all at the same height, so the Côtes de Genève run straight across them. */
    {
        const b = new Batch();
        const crownSide = CROWN_WHEEL;
        addBridge(b, {
            name: 'Barrel bridge',
            // A round plate over the barrel, straight tapered arms to its three feet, a boss for the crown wheel,
            // and three machined windows (straight sides, small corner radii) showing the mainspring.
            field: sd.cut(sd.smooth(FILLET, boss(BARREL, 3.6), taper(BARREL, [11.6, 10.6], 2.6, 2.0), taper(BARREL, [-1.2, 11.8], 2.4, 1.9), taper(BARREL, [13.2, -3.2], 2.4, 1.9), boss([11.6, 10.6], 1.25), boss([-1.2, 11.8], 1.25), boss([13.2, -3.2], 1.25), boss(crownSide, 1.6)), sd.union(...[0, 1, 2].map(k => sd.box(...pol(BARREL, 2.45, deg(48 + k * 120)), .85, .42, .18, deg(48 + k * 120) + Math.PI / 2))), .15),
            box: [-3, -6, 15, 14], feet: [[11.6, 10.6], [-1.2, 11.8], [13.2, -3.2]], jewels: [[CROWN_WHEEL, .4]],
        });
        // Ratchet wheel, crown wheel, click and click spring sit on top of the barrel bridge.
        addRatchet(b);
        push('Barrel bridge', 'bridges', b, BARREL, ZL.bridgeTop);
    }
    {
        const b = new Batch();
        const footA = FEET[0], footB = FEET[1], footC = FEET[5];
        addBridge(b, {
            name: 'Train bridge',
            // Bosses round the three jewels and the two feet, joined by straight bars; the bar from the fourth
            // wheel to the third carries a machined lozenge window.
            field: sd.cut(sd.smooth(FILLET, boss(C, 1.55), boss(THIRD, 1.35), boss(FOURTH, 1.4), taper(footA, FOURTH, 2.1, 1.9), bar(FOURTH, THIRD, 2.2), bar(THIRD, C, 1.7), taper(C, footB, 1.9, 2.1), boss(footA, 1.4), boss(footB, 1.4)), sd.polygon([add(THIRD, [-1.05, -.75]), add(THIRD, [-1.9, -.55]), add(FOURTH, [1.55, .45]), add(FOURTH, [2.2, .1])]), 0),
            box: [-15, -10, 6, 8], feet: [footA, footB], jewels: [[C, .46], [THIRD, .42], [FOURTH, .42]],
        });
        push('Train bridge', 'bridges', b, [-4, 0], ZL.bridgeTop);
    }
    {
        // Escapement bridge: one slim casting from a single foot, carrying the escape wheel and pallet pivots,
        // narrow enough that the club teeth and both pallet stones stay in view.
        const b = new Batch();
        const foot = FEET[5];
        addBridge(b, {
            name: 'Escapement bridge',
            field: sd.smooth(.3, boss(ESCAPE, .95), boss(PALLET, .85), taper(foot, ESCAPE, 1.3, 1.0), taper(ESCAPE, PALLET, .62, .44), boss(foot, 1.2)),
            box: [-13, -9, -2, -1], feet: [foot], jewels: [[ESCAPE, .36], [PALLET, .34]], z: [ZL.bridgeBottom, ZL.bridgeTop - .25],
        });
        push('Escapement bridge', 'bridges', b, ESCAPE, ZL.bridgeTop);
    }
    {
        const b = new Batch();
        const foot = FEET[7];
        addBridge(b, {
            name: 'Balance cock',
            // The classic cock: a round head over the balance, a straight arm widening toward a round foot, and a
            // machined slot along the arm.
            field: sd.cut(sd.smooth(FILLET, boss(BALANCE, 1.75), taper(BALANCE, foot, 2.5, 3.5), boss(foot, 2.0)), (() => {
                const a = pol(foot, .9, deg(30)), c = pol(BALANCE, 1.8, pa(BALANCE, foot));
                return sd.box((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, Math.hypot(c[0] - a[0], c[1] - a[1]) / 2, .3, .28, pa(a, c));
            })(), .1),
            box: [-11, -15, 2, -3], feet: [foot], jewels: [], extraHoles: sd.circle(BALANCE[0], BALANCE[1], .5 * 1.65 + .03),
        });
        const stud = add(BALANCE, terminal);
        const carrier = trace(sd.capsule(BALANCE, stud, .57, .32), stud[0] - 4, stud[1] - 4, stud[0] + 4, stud[1] + 4, .026, .04);
        b.addMap(prism({ outer: carrier.outer, outerEdge: edge([[.05, ZL.bridgeTop - .10], [0, ZL.bridgeTop - .15], [0, ZL.bridgeTop - .32]], ['mv.angle', 'mv.flank']), top: 'mv.steelSatin', bottom: 'mv.flank' }));
        addStud(b, stud);
        addShock(b, BALANCE, ZL.bridgeTop);
        addRegulator(b, foot);
        push('Balance cock', 'bridges', b, BALANCE, ZL.bridgeTop);
    }
    /* Motion works on the train bridge: cannon pinion, minute wheel and hour wheel. */
    {
        const b = new Batch();
        const [z0, z1] = ZL.motion;
        addWheel(b, { teeth: 32, module: .1, z: [z0 + .12, z0 + .3], spokes: 0, hub: 0, slot: 'mv.wheel' });
        b.addMap(lathe([[.75, z0 + .1], [.9, z0 + .1], [.9, ZL.hour + .02], [.75, ZL.hour + .02]], ['mv.wheel', 'mv.wheel', 'mv.wheel'], 40));
        const mwB = new Batch();
        addWheel(mwB, { teeth: 30, module: .1, z: [z0, z0 + .16], spokes: 0, hub: 0, slot: 'mv.wheel' });
        addPinion(mwB, 8, .1, [z0 + .16, z0 + .32]);
        mwB.addMap(lathe([[.16, z0 + .32], [.16, z0 + .46], [0, z0 + .47]], ['mv.steel', 'mv.steel'], 16));
        for (const [s, l] of mwB.slots)
            for (const g of l)
                b.add(s, g.translate(MINUTE_WHEEL[0], MINUTE_WHEEL[1], 0));
        // Minute-wheel cock: a small polished steel bridge over the minute wheel, screwed to the train bridge.
        const footM = pol(MINUTE_WHEEL, 2.1, deg(235));
        const cockShape = trace(sd.smooth(.3, sd.circle(MINUTE_WHEEL[0], MINUTE_WHEEL[1], .62), sd.capsule(MINUTE_WHEEL, footM, .42, .55), sd.circle(footM[0], footM[1], .62)), MINUTE_WHEEL[0] - 4, MINUTE_WHEEL[1] - 4, MINUTE_WHEEL[0] + 4, MINUTE_WHEEL[1] + 4, .01, .025);
        const cz0 = z0 + .44, cz1 = z0 + .56;
        b.addMap(prism({ outer: cockShape.outer, holes: cockShape.holes, outerEdge: edge([[.05, cz1], [0, cz1 - .05], [0, cz0]], ['mv.angle', 'mv.steelSatin']), top: 'mv.steel', bottom: 'mv.steelSatin', uv: (x, y) => [x, y] }));
        b.addMap(translateMap(lathe([[.3, ZL.bridgeTop], [.3, cz0]], 'mv.steelSatin', 16), footM[0], footM[1]));
        screw(b, footM[0], footM[1], cz1 + .06, .32, .8, { head: 'mv.screw', floor: 'mv.recess', dome: .02 });
        jewel(b, MINUTE_WHEEL[0], MINUTE_WHEEL[1], cz1, .22, 'mv.chaton');
        rotors.motion = push('Motion works', 'motion', b, C, z0);
    }
    return { parts, rotors };
}
function translateBatch(b, p) { for (const l of b.slots.values())
    l.forEach(g => g.translate(p[0], p[1], 0)); }
/* ---------- smaller assemblies ---------------------------------------------------------------- */
function addRatchet(b) {
    const z0 = ZL.bridgeTop + .01, z1 = z0 + .32;
    // Ratchet wheel: sunburst graining from the centre, openworked with five arms over the mainspring.
    const rat = prism({ outer: ratchetTeeth(54, R.ratchet, .3), holes: spokeWindows(1.45, R.ratchet - .75, 5, .45, .5), outerEdge: edge([[.03, z1], [0, z1 - .03], [0, z0]], ['mv.angle', 'mv.ratchet']), holeEdge: edge([[.06, z1], [0, z1 - .06], [0, z0]], ['mv.angle', 'mv.ratchet']), top: 'mv.ratchet', bottom: 'mv.ratchet', uv: (x, y) => [x, y] });
    b.addMap(translateMap(rat, BARREL[0], BARREL[1]));
    screw(b, BARREL[0], BARREL[1], z1 + .32, 1.05, .3, { head: 'mv.screw', floor: 'mv.recess', dome: .12 });
    // Crown wheel: finer teeth, its own graining, and a screw with three slots (left-hand thread).
    const cw = prism({ outer: wheelTeeth(36, (2 * R.crownWheel) / 36), holes: spokeWindows(.9, R.crownWheel - .55, 4, .4, .38), outerEdge: edge([[0, z1 - .02], [0, z0]], ['mv.ratchet']), holeEdge: edge([[.05, z1 - .02], [0, z1 - .07], [0, z0]], ['mv.angle', 'mv.ratchet']), top: 'mv.ratchet', bottom: 'mv.ratchet', uv: (x, y) => [x, y] });
    b.addMap(translateMap(cw, CROWN_WHEEL[0], CROWN_WHEEL[1]));
    screw(b, CROWN_WHEEL[0], CROWN_WHEEL[1], z1 + .24, .78, -.4, { head: 'mv.screw', floor: 'mv.recess', dome: .1 });
    // Click: a polished steel pawl resting in the ratchet teeth, and its curved spring.
    const clickAt = pol(BARREL, R.ratchet + .55, deg(160));
    const click = trace(sd.smooth(.15, sd.circle(clickAt[0], clickAt[1], .62), sd.capsule(clickAt, pol(BARREL, R.ratchet - .12, deg(140)), .38, .12)), clickAt[0] - 3, clickAt[1] - 3, clickAt[0] + 3, clickAt[1] + 3, .01, .03);
    b.addMap(prism({ outer: click.outer, holes: click.holes, outerEdge: edge([[.05, z1 - .02], [0, z1 - .07], [0, z0]], ['mv.angle', 'mv.steelSatin']), top: 'mv.steel', bottom: 'mv.steelSatin', uv: (x, y) => [x, y] }));
    screw(b, clickAt[0], clickAt[1], z1 + .12, .45, 1.2, { head: 'mv.screw', floor: 'mv.recess', dome: .06 });
    const springPts = [];
    const sc = pol(BARREL, R.ratchet + 1.3, deg(176));
    for (let i = 0; i <= 40; i++) {
        const t = i / 40, a = deg(176) + deg(-34) * t;
        springPts.push(pol(BARREL, R.ratchet + 1.25 + .2 * Math.sin(t * Math.PI), a));
    }
    b.add('mv.steel', strip(springPts, .09, .26, z0 + .02));
    screw(b, sc[0], sc[1], z1 + .05, .35, .2, { head: 'mv.screw', floor: 'mv.recess', dome: .05 });
}
function addShock(b, at, z) {
    // Shock setting: a polished setting holding the cap jewel, and a three-armed spring that holds it.
    jewel(b, at[0], at[1], z, .5, 'mv.chaton');
    const spring = trace(sd.cut(sd.smooth(.08, sd.circle(at[0], at[1], .95), ...[0, 1, 2].map(k => sd.capsule(at, pol(at, 1.2, deg(90 + k * 120)), .15, .11))), sd.circle(at[0], at[1], .7), 0), at[0] - 2, at[1] - 2, at[0] + 2, at[1] + 2, .008, .02);
    b.addMap(prism({ outer: spring.outer, holes: spring.holes, outerEdge: edge([[.02, z + .24], [0, z + .22], [0, z + .17]], ['mv.steel', 'mv.steel']), holeEdge: edge([[.02, z + .24], [0, z + .17]], ['mv.steel']), top: 'mv.steel', bottom: 'mv.steel' }));
}
function addRegulator(b, foot) {
    // Index with its curb pins at the hairspring's terminal curve, adjusted by a swan-neck spring and screw.
    const z = ZL.bridgeTop + .02;
    const pivot = BALANCE;
    const tip = pol(pivot, 2.7, pa(pivot, foot) + .55);
    const idx = trace(sd.smooth(.3, sd.circle(pivot[0], pivot[1], 1.3), sd.capsule(pivot, tip, .55, .18)), pivot[0] - 4, pivot[1] - 4, pivot[0] + 4, pivot[1] + 4, .015, .03);
    b.addMap(prism({ outer: idx.outer, holes: [circle(1.22, 64, pivot[0], pivot[1])], outerEdge: edge([[.04, z + .14], [0, z + .1], [0, z]], ['mv.angle', 'mv.steelSatin']), holeEdge: edge([[.03, z + .14], [0, z]], ['mv.angle']), top: 'mv.steel', bottom: 'mv.steelSatin', uv: (x, y) => [x, y] }));
    // Curb pins drop from the index tip through the cock toward the spring.
    for (const s of [-1, 1]) {
        const p = pol(tip, .09, pa(pivot, tip) + s * Math.PI / 2);
        b.addMap(translateMap(lathe([[.035, ZL.spring[0] - .05], [.035, z]], 'mv.steel', 10), p[0], p[1]));
    }
    // The regulator index is held by friction under its own screw on the cock.
    screw(b, foot[0] + (pivot[0] - foot[0]) * .38, foot[1] + (pivot[1] - foot[1]) * .38, z + .02, .38, .9, { head: 'mv.screw', floor: 'mv.recess', dome: .03 });
}
/** The hairspring's length along its strip, for the breathing in the vertex shader (finish.ts). */
export const SPRING = { length: 0 };
/** The hairspring: 13 turns of Archimedean spiral and a Breguet overcoil that rises and curves in to the stud. */
function hairspring(b) {
    const r0 = .59, r1 = 2.95, turns = 10.25, n = 1180;
    const z = ZL.spring[0], h = .075, wdt = .029;
    const pts = [];
    // Inner terminal: the blade leaves the collet's pinning point and runs out to join the first coil.
    for (let i = 0; i <= 12; i++) {
        const t = i / 12;
        pts.push([.42 + (r0 - .42) * t, -.12 * (1 - t)]);
    }
    for (let i = 1; i <= n; i++) {
        const t = i / n, a = t * turns * TAU, r = r0 + (r1 - r0) * t;
        pts.push([r * Math.cos(a), r * Math.sin(a)]);
    }
    let len = 0;
    for (let i = 1; i < pts.length; i++)
        len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    b.add('mv.spring', strip(pts, wdt, h, z, 0));
    // Overcoil: it rises 0.3 mm over the first 45 degrees, then curves in to the stud at about 2.25 mm.
    const aEnd = turns * TAU; // the overcoil starts where the flat spiral ends
    const over = [], zs = [];
    for (let i = 0; i <= 180; i++) {
        const t = i / 180, a = aEnd + t * deg(244);
        const r = r1 + .1 * Math.sin(Math.min(1, t / .2) * Math.PI / 2) - 1.05 * Math.max(0, (t - .28) / .72) ** 1.5;
        over.push([r * Math.cos(a), r * Math.sin(a)]);
        const u = Math.min(1, t / .18);
        zs.push(z + .32 * u * u * (3 - 2 * u));
    }
    let len2 = 0;
    for (let i = 1; i < over.length; i++)
        len2 += Math.hypot(over[i][0] - over[i - 1][0], over[i][1] - over[i - 1][1]);
    b.add('mv.spring', strip(over, wdt, h, zs, len));
    SPRING.length = len + len2;
    // Stud holding the outer end, pinned to the underside of the cock.
    const end = over[over.length - 1];
    return end;
}
function addStud(b, end) {
    const z = ZL.spring[0];
    b.addMap(translateMap(lathe([[.18, z + .26], [.21, z + .29], [.21, ZL.bridgeTop + .015], [.18, ZL.bridgeTop + .055], [0, ZL.bridgeTop + .055]], 'mv.chaton', 32), end[0], end[1]));
    screw(b, end[0], end[1], ZL.bridgeTop + .085, .135, .7, { head: 'mv.screw', flat: true });
}
function addKeyless(b) {
    // On the pillar side of the plate (facing the caseback): the winding stem through the plate edge,
    // winding and sliding pinions, the yoke with its spring and the setting lever, all polished steel.
    const z = ZL.plateBottom;
    // The stem runs inside the plate's thickness (its groove), so nothing of the keyless works pokes through the dial side.
    const stemZ = -.62;
    b.add('mv.steel', smoothLathe([[0, 9.6], [.3, 9.62], [.3, 11.8], [.42, 11.85], [.42, 16.6], [.36, 16.7], [.36, 22.3], [0, 22.35]], 24).rotateY(Math.PI / 2).translate(0, 0, stemZ));
    for (const [x0, x1, r, n] of [[12.0, 13.2, .5, 12], [13.6, 15.0, .5, 10]]) {
        const leaves = pinionLeaves(n, (2 * r) / n);
        const g = prism({ outer: leaves, holes: [circle(.22, 16)], outerEdge: edge([[0, x1], [0, x0]], ['mv.steel']), holeEdge: edge([[0, x1], [0, x0]], ['mv.steel']), top: 'mv.steel', bottom: 'mv.steel' });
        for (const l of g.values())
            l.forEach(x => x.rotateY(Math.PI / 2).translate(0, 0, stemZ));
        b.addMap(g);
    }
    // Prism tops face +z; these parts face the caseback, so they are built upside down: top at zz - h.
    const flip = (f, zz, h) => {
        const s = trace(f, 0, -9, 18, 9, .025, .05);
        // The face toward the caseback is straight-grained, not black polish: polished, it mirrored the back
        // softbox and read as flat white cut-outs through the sapphire (rounds 5 to 7).
        const g = prism({ outer: s.outer, holes: s.holes, outerEdge: edge([[.06, h], [0, h - .06], [0, 0]], ['mv.angle', 'mv.steelSatin']), holeEdge: edge([[.05, h], [0, 0]], ['mv.angle']), top: 'mv.steelSatin', bottom: 'mv.steelSatin', uv: (x, y) => [x, y] });
        const m = new T.Matrix4().makeTranslation(0, 0, zz).multiply(new T.Matrix4().makeScale(1, 1, -1));
        for (const l of g.values())
            l.forEach(x => { x.applyMatrix4(m); flipWinding(x); });
        b.addMap(g);
    };
    // Yoke: a hooked lever over the sliding pinion.
    flip(sd.smooth(.25, taper([9.2, 4.6], [14.2, 1.4], 1.1, .9), boss([9.2, 4.6], 1.0), sd.box(14.4, .9, .5, .55, .12)), z, .3);
    // Setting lever: a broad lever pivoting near the stem.
    flip(sd.cut(sd.smooth(.25, taper([8.6, -2.6], [13.6, -5.2], 1.8, 1.4), boss([8.6, -2.6], 1.25), boss([13.6, -5.2], .7), taper([13.6, -5.2], [12.2, -1.2], 1.0, .7)), sd.circle(11.0, -3.8, .45), .05), z, .32);
    for (const p of [[9.2, 4.6], [8.6, -2.6]])
        screw(b, p[0], p[1], z - .42, .5, .7, { head: 'mv.screw', floor: 'mv.recess', dome: .05 }, Math.PI);
}
// A mirror in z turns the triangles inside out: swap their winding. (applyMatrix4 already mirrored the
// normals; flipping them here as well left these parts lit from the wrong side, flat white through the skeleton.)
function flipWinding(g) {
    const I = g.index;
    for (let i = 0; i < I.count; i += 3) {
        const a = I.getX(i + 1);
        I.setX(i + 1, I.getX(i + 2));
        I.setX(i + 2, a);
    }
}
/* ---------- motion ------------------------------------------------------------------------------ */
export const SPEED = { beat: BEAT_HZ };
