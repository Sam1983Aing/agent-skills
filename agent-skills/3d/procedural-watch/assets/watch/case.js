// The case of the Calibre C.01, in millimetres. 44 mm across the bezel flats, 10.8 mm thick.
// z = 0 is the top of the movement plate. Dial faces +z, 12 o'clock +y, the crown at +x.
import * as T from 'three';
import { Batch, TAU, circle, edge, fillet, lathe, mat4, patch, prism, sd, smoothLathe, trace } from './geo.js';
import { hourglassPieces, screw } from './parts.js';
export const Z = {
    backOuter: -4.9, backTop: -3.3, caseBottom: -3.3, caseTop: 2.6, gasketTop: 3.1, bezelTop: 5.9,
    crystalBottom: 4.85, crystalTop: 6.15, crownZ: -.35,
};
export const LUG = { pinY: 23.4, pinZ: .25, slotHalf: 9.65, slotY: 21.9, tipY: 25.4, halfWidth: 13.9 };
/* ---------- case middle -------------------------------------------------------------- */
function caseOutline() {
    const body = sd.circle(0, 0, 21);
    // Integrated lugs: flared horns that flow out of the case with a 4 mm blend.
    const lug = sd.mirrorY(sd.rounded([[13.2, 13.5], [LUG.halfWidth, LUG.tipY - .7], [LUG.halfWidth - .7, LUG.tipY], [-LUG.halfWidth + .7, LUG.tipY], [-LUG.halfWidth, LUG.tipY - .7], [-13.2, 13.5]], .9));
    // Crown guards: two rounded shoulders that cup the crown, blended into the flank.
    const guard = sd.mirrorY(sd.rounded([[18.6, 3.6], [23.3, 3.6], [23.95, 5.6], [21.6, 8.6], [18.6, 9.6]], .85));
    let f = sd.smooth(4.2, body, lug);
    f = sd.smooth(2.6, f, guard);
    // The slot between the horns where the end link sits, with small radii at its corners.
    f = sd.cut(f, sd.mirrorY(sd.box(0, LUG.slotY + 4.1, LUG.slotHalf, 4.1, .45)), .5);
    // A flat seat for the crown tube between the guards.
    f = sd.cut(f, sd.box(26.4, 0, 5.75, 3.6, .5), 1.3);
    return trace(f, -27, -29, 27, 29, .1, .16);
}
// Lugs slope down toward their tips at the bracelet's own angle (0.16, about 9 degrees), so the end
// link continues the line. Their undersides curve up so the horns thin out.
export const lugTop = (y) => { const t = Math.max(0, Math.abs(y) - 19); return t < 3 ? -.0267 * t * t : -.24 - .16 * (t - 3); };
const lugUnder = (y) => { const t = Math.max(0, Math.abs(y) - 16.5); return .0215 * t * t; };
const THREE_smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** A quarter-round arris of radius r as edge rings (inset, z), from the face at z0 down (dir 1) or up to it (dir -1). */
function roundArris(r, z0, dir) {
    const pts = [];
    for (let i = 0; i <= 4; i++) {
        const a = (Math.PI / 2) * i / 4;
        pts.push([r - r * Math.sin(a), z0 - dir * (r - r * Math.cos(a))]);
    }
    return dir > 0 ? pts : pts.reverse();
}
export function buildCase() {
    const parts = [];
    /* Case middle: brushed flanks running around the case, brushed lug tops running along the bracelet,
       polished chamfers top and bottom, and the screwed bars through the horns. */
    const mid = new Batch();
    const outline = caseOutline();
    mid.addMap(prism({
        outer: outline.outer,
        holes: [circle(19.3, 256)],
        // Rounded polished arrises (four facets each) instead of flat 45 degree chamfers: some facet always
        // faces a light, so the flank's top and bottom edges read as lit lines from any angle (round 6: "no lit chamfer").
        outerEdge: edge([...roundArris(.55, Z.caseTop, 1), ...roundArris(.45, Z.caseBottom, -1)], ['case.polished', 'case.polished', 'case.polished', 'case.polished', 'case.brushed', 'case.polished', 'case.polished', 'case.polished', 'case.polished']),
        holeEdge: edge([[0, Z.caseTop], [0, Z.caseBottom]], ['case.brushed']),
        top: 'case.brushed', bottom: 'case.brushed',
        uv: (x, y) => [y, x],
        warp: (x, y, z) => {
            const k = (z - Z.caseBottom) / (Z.caseTop - Z.caseBottom);
            return z + lugTop(y) * k + lugUnder(y) * (1 - k);
        },
        capDetail: 4,
    }));
    // Bars through the horns, with slotted screw heads on the outer face of each horn.
    for (const sy of [1, -1])
        for (const sx of [1, -1]) {
            const x = sx * (LUG.halfWidth + .005), y = sy * LUG.pinY;
            screw(mid, x, y, LUG.pinZ, .6, sy * .35 + sx * .9, { head: 'accent.polished', floor: 'case.dark', flat: true }, 0, sx * Math.PI / 2);
            const sink = lathe([[.6, .002], [.74, .002]], 'case.dark', 32);
            for (const l of sink.values())
                l.forEach(g => g.applyMatrix4(new T.Matrix4().compose(new T.Vector3(x, y, LUG.pinZ), new T.Quaternion().setFromEuler(new T.Euler(0, sx * Math.PI / 2, 0)), new T.Vector3(1, 1, 1))));
            mid.addMap(sink);
        }
    // Crown tube, polished, from the flat seat out to the crown.
    const tube = lathe([[1.15, 20.4], [1.15, 21.2], [.95, 21.25]], 'accent.polished', 48);
    for (const [s, l] of tube)
        for (const g of l)
            mid.add(s, g.applyMatrix4(mat4(0, 0, Z.crownZ, 0, 0, Math.PI / 2)));
    parts.push({ name: 'Case middle', layer: 'case', batch: mid, origin: [0, 0, 0], explode: [0, 0, 0] });
    /* Composite gasket between case middle and bezel: the black line of a sports watch. */
    const gasket = new Batch();
    gasket.addMap(lathe([[19.6, Z.caseTop], [20.75, Z.caseTop], [20.75, Z.caseTop + .12], [20.62, Z.caseTop + .25], [20.62, Z.gasketTop - .25], [20.75, Z.gasketTop - .12], [20.75, Z.gasketTop], [19.6, Z.gasketTop]], 'case.gasket', 160));
    parts.push({ name: 'Bezel gasket', layer: 'case', batch: gasket, origin: [0, 0, Z.caseTop], explode: [0, 0, 6] });
    /* Bezel: twelve flats with tight corner radii, a circular-brushed top, polished outer and inner
       chamfers and six screws with their slots aligned to the centre. */
    const bezel = new Batch();
    const R = 22.2;
    const dodecagon = Array.from({ length: 12 }, (_, i) => { const a = TAU * (i + .5) / 12; return [R * Math.cos(a), R * Math.sin(a)]; });
    const screwAngles = Array.from({ length: 6 }, (_, i) => i * TAU / 6);
    const screwR = 19.85;
    bezel.addMap(prism({
        outer: fillet(dodecagon, 1.5, .12),
        holes: [circle(17.9, 256), ...screwAngles.map(a => circle(.86, 40, screwR * Math.cos(a), screwR * Math.sin(a)))],
        // A 0.06 mm softened arris between the brushed top and each polished chamfer: the crease no longer aliases into a dotted line.
        outerEdge: edge([[.56, Z.bezelTop], [.49, Z.bezelTop - .025], [.04, Z.bezelTop - .47], [0, Z.bezelTop - .53], [0, Z.gasketTop + .2], [.2, Z.gasketTop]], ['bezel.polished', 'bezel.polished', 'bezel.polished', 'case.brushed', 'bezel.polished']),
        holeEdge: [edge([[.86, Z.bezelTop], [.78, Z.bezelTop - .03], [.04, Z.bezelTop - .52], [0, Z.bezelTop - .58], [0, Z.gasketTop]], ['bezel.polished', 'bezel.polished', 'bezel.polished', 'bezel.polished']),
            ...screwAngles.map(() => edge([[.16, Z.bezelTop], [0, Z.bezelTop - .16], [0, Z.gasketTop]], ['bezel.polished', 'case.dark']))],
        top: 'bezel.top', bottom: 'case.dark',
        // Circular brushing: u runs around the bezel.
        uv: (x, y) => [x, y],
    }));
    parts.push({ name: 'Bezel', layer: 'bezel', batch: bezel, origin: [0, 0, Z.gasketTop], explode: [0, 0, 1] });
    // The six screws are their own part, so the exploded study can lift them out of their holes.
    const bezelScrews = new Batch();
    // Slots indexed: every slot points at the centre of the dial. (Parallel slots read as random on a round bezel: rounds 5 and 6.)
    for (const a of screwAngles)
        screw(bezelScrews, screwR * Math.cos(a), screwR * Math.sin(a), Z.bezelTop - .07, .7, a, { head: 'accent.polished', floor: 'case.dark', flat: true, shank: 3.4 });
    parts.push({ name: 'Bezel screws', layer: 'bezelScrews', batch: bezelScrews, origin: [0, 0, Z.bezelTop], explode: [0, 0, 1] });
    /* Crystal: a box sapphire standing 0.25 mm proud of the bezel, with a polished bevel that catches
       the light as a bright ring, an anti-reflective inner face and a visible edge. */
    const crystal = new Batch();
    const ct = Z.bezelTop + .25;
    crystal.addMap(lathe([[0, Z.crystalBottom], [17.88, Z.crystalBottom]], 'glass.inner', 160));
    crystal.addMap(lathe([[17.88, Z.crystalBottom], [17.88, Z.bezelTop - .6], [17.2, Z.bezelTop - .05], [17.2, ct - .3], [16.85, ct - .065]], ['glass.edge', 'glass.edge', 'glass.edge', 'glass.edge'], 160));
    // The box sapphire has a shallow ground crown. Its highest point stays at the
    // original height and its outer shoulder still seals against the same seat.
    const dome = Array.from({ length: 17 }, (_, i) => {
        const r = 16.85 * (1 - i / 16);
        return [r, ct - .065 * (r / 16.85) ** 2];
    });
    crystal.add('glass', smoothLathe(dome, 160));
    parts.push({ name: 'Sapphire crystal', layer: 'crystal', batch: crystal, origin: [0, 0, Z.crystalBottom], explode: [0, 0, 1] });
    parts.push(buildCrown());
    parts.push(buildBack());
    parts.push(...backParts.splice(0));
    return parts;
}
/* ---------- crown ---------------------------------------------------------------------- */
function buildCrown() {
    const b = new Batch();
    // The crown sits 0.5 mm off the guards' seat: enough to show the tube and a shadow gap, not so much it looks pulled.
    const x0 = 21.25, x1 = 25.2, r = 2.85;
    // Profile along the crown axis (as a lathe about z, then turned onto x).
    const toX = mat4(0, 0, Z.crownZ, 0, 0, Math.PI / 2);
    const put = (m) => { for (const [s, l] of m)
        for (const g of l)
            b.add(s, g.applyMatrix4(toX)); };
    // Skirt over the tube, a polished collar in the accent metal, the grip, the polished end bevel.
    put(lathe([[1.2, x0 - .1], [2.15, x0 - .1], [2.35, x0], [2.6, x0], [2.6, x0 + .32], [r - .02, x0 + .42]], ['case.polished', 'case.polished', 'accent.polished', 'accent.polished', 'case.polished'], 96));
    put(lathe([[r - .02, x1 - .55], [r, x1 - .48], [r - .32, x1 - .1], [r - .52, x1]], ['case.polished', 'case.polished', 'accent.polished'], 96));
    // The grip: 38 cut flutes with flat lands and narrow grooves (a tiny radius on each arris), fading out at both ends.
    const g = patch((u, v) => {
        const a = u * TAU, x = x0 + .42 + v * (x1 - .55 - x0 - .42);
        const ends = Math.min(1, Math.min(v, 1 - v) / .05);
        const f = (u * 38) % 1;
        const groove = 1 - THREE_smooth(.035, .32, Math.abs(f - .5));
        const rr = r - .02 - .19 * groove * ends;
        return new T.Vector3(rr * Math.cos(a), rr * Math.sin(a), x);
    }, 38 * 18, 8, false, [TAU * r, x1 - x0]);
    b.add('crown.grip', g.applyMatrix4(toX));
    // The end face: a polished ring, a dark recess and the raised monogram (two crossed chevrons).
    put(lathe([[r - .52, x1], [2.05, x1], [1.9, x1 - .14]], ['accent.polished', 'accent.polished'], 96, 0, TAU, 'radial'));
    put(lathe([[1.9, x1 - .14], [0, x1 - .14]], 'crown.face', 64, 0, TAU, 'radial'));
    // The monogram: an hourglass, unmistakable at any angle: two triangles meeting at a waist, a bar across each end.
    const mark = new Batch();
    for (const piece of hourglassPieces(1)) {
        mark.addMap(prism({ outer: piece.outer, outerEdge: edge([[.035, .13], [0, .09], [0, 0]], ['accent.polished', 'accent.polished']), top: 'case.dark', bottom: null }));
    }
    for (const [s, l] of mark.slots)
        for (const g2 of l)
            b.add(s, g2.applyMatrix4(mat4(x1 - .14, 0, Z.crownZ, 0, 0, Math.PI / 2).multiply(mat4(0, 0, 0, Math.PI / 2))));
    return { name: 'Crown', layer: 'crown', batch: b, origin: [23.2, 0, Z.crownZ], explode: [7, 0, 0] };
}
/* ---------- caseback ------------------------------------------------------------------- */
let engraveTex = null;
/** The caseback engraving, white on black, used as coverage. Drawn mirrored so it reads from behind. */
export function engraving() {
    if (engraveTex)
        return engraveTex;
    const N = 2048, span = 40, px = N / span;
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, N, N);
    g.fillStyle = g.strokeStyle = '#fff';
    g.setTransform(-px, 0, 0, -px, N / 2, N / 2);
    const ring = (text, r, size, start, dir, track = .16) => {
        g.font = `500 ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
        let a = start;
        for (const ch of text) {
            const w = g.measureText(ch).width + track;
            a -= dir * w / 2 / r;
            g.save();
            g.rotate(a);
            g.translate(0, dir * r);
            g.scale(1, -1);
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillText(ch, 0, 0);
            g.restore();
            a -= dir * w / 2 / r;
        }
    };
    // Upper arc reads clockwise, lower arc reads the other way so both stand upright.
    ring('CHRONOS  ·  CALIBRE C.01  ·  HAND-WOUND', 16.5, .74, -.92, 1);
    ring('21 JEWELS  ·  18 000 A/h  ·  SAPPHIRE  ·  100 M', 16.5, .62, -.88, -1);
    g.lineWidth = .05;
    for (const r of [15.62, 17.38]) {
        g.beginPath();
        g.arc(0, 0, r, 0, Math.PI * 2);
        g.stroke();
    }
    engraveTex = new T.CanvasTexture(c);
    engraveTex.colorSpace = T.NoColorSpace;
    engraveTex.anisotropy = 16;
    engraveTex.repeat.set(1 / span, 1 / span);
    engraveTex.offset.set(.5, .5);
    return engraveTex;
}
function buildBack() {
    const b = new Batch();
    const zt = Z.backTop, zo = Z.backOuter;
    // From the window frame out: inner wall, the ledge the sapphire sits on, a polished bevel, the
    // circular-brushed back face, the polished chamfer, the side.
    b.addMap(lathe([
        [14.6, zt], [14.6, zo + .32], [14.75, zo + .32], [15.35, zo], [19.1, zo], [19.5, zt - 1.25], [20.2, zt - .7], [20.2, zt],
    ], ['case.polished', 'case.polished', 'case.polished', 'case.brushed', 'case.polished', 'case.polished', 'case.brushed'], 192));
    // The flat top of the caseback where it seats against the case middle (seen in the exploded view).
    b.addMap(lathe([[20.2, zt], [14.6, zt]], 'case.brushed', 192));
    // Sapphire display window, recessed 0.3 mm.
    b.addMap(lathe([[0, zo + .32], [14.62, zo + .32], [14.62, zo + 1.2], [0, zo + 1.2]], 'glass.inner', 128));
    // Engraving on the back face (an overlay a hair proud of it, planar uv in mm).
    const eng = lathe([[15.5, zo - .004], [18.0, zo - .004]], 'case.engrave', 256, 0, TAU, 'radial');
    b.addMap(eng);
    const backScrews = new Batch();
    for (let i = 0; i < 6; i++) {
        const a = TAU * (i + .5) / 6;
        const x = 18.55 * Math.cos(a), y = 18.55 * Math.sin(a);
        screw(backScrews, x, y, zo - .03, .62, 0, { head: 'accent.polished', floor: 'case.dark', flat: true, shank: 2.2 }, Math.PI);
        // The gap of the countersink around the head.
        const ring = lathe([[.62, zo - .002], [.76, zo - .002]], 'case.dark', 32);
        for (const l of ring.values())
            l.forEach(g => g.translate(x, y, 0));
        b.addMap(ring);
    }
    backParts.push({ name: 'Caseback screws', layer: 'backScrews', batch: backScrews, origin: [0, 0, zo], explode: [0, 0, -1] });
    return { name: 'Caseback', layer: 'back', batch: b, origin: [0, 0, zt], explode: [0, 0, -1] };
}
const backParts = [];
export { smoothLathe };
