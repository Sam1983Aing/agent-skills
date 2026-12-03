// The skeleton dial and hands. The dial is a ring: a printed flange (rehaut), a chapter ring with
// applied, lumed indices, a name plaque at 12 and a floating small-seconds ring at 9. The centre is
// open on the movement. Hands are faceted batons with lume; the small seconds has a counterweight.
import * as T from 'three';
import { Batch, TAU, circle, edge, fillet, lathe, smoothLathe, prism, sd, trace } from './geo.js';
import { FOURTH, ZL } from './layout.js';
const RING_IN = 13.3, RING_OUT = 15.95, FLANGE_OUT = 17.86, FLANGE_TOP = 4.8;
const PRINT_SPAN = 36; // the print texture covers a 36 mm square centred on the dial
const SUB_IN = 2.5, SUB_OUT = 3.45;
let printTex = null;
/** All the dial printing on one canvas: flange minute track, small-seconds track, plaque lettering. White ink on black, used as an alpha map. */
export function dialPrint() {
    if (printTex)
        return printTex;
    const N = 3072, px = N / PRINT_SPAN;
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const g = c.getContext('2d');
    g.fillStyle = '#000';
    g.fillRect(0, 0, N, N);
    g.fillStyle = g.strokeStyle = '#fff';
    // Canvas y runs down; the dial's y runs up. Draw in dial millimetres.
    g.setTransform(px, 0, 0, -px, N / 2, N / 2);
    // Flange: a railway track, 60 minute ticks, heavier at the fives, numerals every five.
    // The flange slopes, so its plan radii are 15.95 to 17.86.
    g.lineWidth = .045;
    for (const r of [16.12, 16.62]) {
        g.beginPath();
        g.arc(0, 0, r, 0, TAU);
        g.stroke();
    }
    for (let i = 0; i < 300; i++) {
        const a = Math.PI / 2 - TAU * i / 300;
        const five = i % 25 === 0, minute = i % 5 === 0;
        const r0 = five ? 16.0 : 16.12, r1 = five ? 16.9 : minute ? 16.62 : 16.36;
        g.lineWidth = five ? .2 : minute ? .085 : .04;
        g.beginPath();
        g.moveTo(r0 * Math.cos(a), r0 * Math.sin(a));
        g.lineTo(r1 * Math.cos(a), r1 * Math.sin(a));
        g.stroke();
    }
    const text = (s, x, y, size, rot, font = 'Helvetica Neue, Helvetica, Arial, sans-serif', weight = 500, track = 0) => {
        g.save();
        g.translate(x, y);
        g.rotate(rot);
        g.scale(1, -1);
        g.font = `${weight} ${size}px ${font}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        if (track)
            g.letterSpacing = `${track}px`;
        g.fillText(s, 0, 0);
        g.restore();
    };
    for (let i = 1; i <= 12; i++) {
        const a = Math.PI / 2 - TAU * i / 12;
        const r = 17.38;
        // Numerals stand upright around the top half and turn over around the bottom half, as on a rehaut.
        const upright = Math.sin(a) < -.05;
        text(String(i * 5).padStart(2, '0'), r * Math.cos(a), r * Math.sin(a), .62, a - Math.PI / 2 + (upright ? Math.PI : 0));
    }
    // Small seconds at 9: sixty ticks, heavier every five, and four numerals.
    const [fx, fy] = FOURTH;
    for (let i = 0; i < 60; i++) {
        const a = Math.PI / 2 - TAU * i / 60;
        const five = i % 5 === 0;
        const r0 = five ? 2.88 : 3.05, r1 = 3.32;
        g.lineWidth = five ? .085 : .04;
        g.beginPath();
        g.moveTo(fx + r0 * Math.cos(a), fy + r0 * Math.sin(a));
        g.lineTo(fx + r1 * Math.cos(a), fy + r1 * Math.sin(a));
        g.stroke();
    }
    g.lineWidth = .035;
    g.beginPath();
    g.arc(fx, fy, 3.36, 0, TAU);
    g.stroke();
    for (const [n, i] of [['60', 0], ['15', 15], ['30', 30], ['45', 45]]) {
        const a = Math.PI / 2 - TAU * i / 60;
        text(n, fx + 2.66 * Math.cos(a), fy + 2.66 * Math.sin(a), .34, 0);
    }
    // Plaque lettering at 12.
    text('CHRONOS', 0, 12.12, .74, 0, 'Didot, "Bodoni 72", "Bodoni MT", Georgia, serif', 500, .16);
    text('CALIBRE  C.01', 0, 11.4, .27, 0, 'Helvetica Neue, Helvetica, Arial, sans-serif', 500, .06);
    // On the chapter ring either side of 6: the movement's description, tiny, set along the ring and clear of the index.
    const arc = (s, centre, r, size) => {
        g.font = `500 ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
        const widths = [...s].map(ch => g.measureText(ch).width + .045);
        const total = widths.reduce((a, b) => a + b, 0);
        let a = centre - total / 2 / r;
        for (let i = 0; i < s.length; i++) {
            a += widths[i] / 2 / r;
            g.save();
            g.rotate(a);
            g.translate(0, -r);
            g.scale(1, -1);
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillText(s[i], 0, 0);
            g.restore();
            a += widths[i] / 2 / r;
        }
    };
    arc('HAND-WOUND', -.27, 14.62, .29);
    arc('21 JEWELS', .27, 14.62, .29);
    printTex = new T.CanvasTexture(c);
    printTex.colorSpace = T.NoColorSpace;
    printTex.anisotropy = 16;
    printTex.generateMipmaps = true;
    printTex.minFilter = T.LinearMipmapLinearFilter;
    printTex.repeat.set(1 / PRINT_SPAN, 1 / PRINT_SPAN);
    printTex.offset.set(.5, .5);
    return printTex;
}
/** Print overlay: the same surface, a hair above it, with planar uv in dial millimetres. */
function planarUV(map, lift) {
    for (const list of map.values())
        for (const g of list) {
            const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
            for (let i = 0; i < P.count; i++) {
                P.setXYZ(i, P.getX(i) + N.getX(i) * lift, P.getY(i) + N.getY(i) * lift, P.getZ(i) + N.getZ(i) * lift);
                U.setXY(i, P.getX(i), P.getY(i));
            }
        }
    return map;
}
export function buildDial() {
    const b = new Batch();
    const top = ZL.ring[1], bot = ZL.ring[0];
    // Flange: a cone from the chapter ring up to the crystal, radially brushed, printed.
    // Underside, outer wall, the sloped face (facing in and up), the inner wall.
    b.addMap(lathe([[RING_OUT - .02, bot], [FLANGE_OUT, bot + .4], [FLANGE_OUT, FLANGE_TOP], [RING_OUT, top], [RING_OUT - .02, bot]], ['dial.ring', 'dial.ring', 'dial.flange', 'dial.ring'], 256, 0, TAU, 'radial'));
    for (const [s, l] of planarUV(lathe([[FLANGE_OUT, FLANGE_TOP], [RING_OUT, top]], 'dial.print', 256, 0, TAU, 'radial'), .006))
        for (const g of l)
            b.add(s, g);
    // Chapter ring with a polished inner edge in the accent metal.
    b.addMap(lathe([[RING_IN, bot], [RING_OUT, bot], [RING_OUT, top], [RING_IN + .12, top], [RING_IN, top - .1], [RING_IN, bot]], ['dial.ring', 'dial.ring', 'dial.ring', 'accent.polished', 'accent.polished'], 256, 0, TAU, 'radial'));
    // Applied indices: polished batons with a polished chamfer and a lume channel.
    const baton = (w, len) => {
        const out = fillet([[-w / 2, 0], [w / 2, 0], [w / 2, len], [-w / 2, len]], .1, .03);
        const ch = fillet([[-w / 2 + .2, .22], [w / 2 - .2, .22], [w / 2 - .2, len - .22], [-w / 2 + .2, len - .22]], .08, .03);
        const h = ZL.indexTop - top;
        const g = prism({ outer: out, holes: [ch], outerEdge: edge([[.11, h], [0, h - .11], [0, 0]], ['accent.polished', 'accent.polished']), holeEdge: edge([[0, h], [0, h - .16]], ['accent.polished']), top: 'accent.polished', bottom: null });
        const lume = prism({ outer: ch, outerEdge: edge([[0, h - .05], [0, h - .16]], ['dial.lume']), top: 'dial.lume', bottom: null });
        for (const [s, l] of lume)
            for (const x of l) {
                if (!g.has(s))
                    g.set(s, []);
                g.get(s).push(x);
            }
        return g;
    };
    for (let i = 0; i < 12; i++) {
        const a = -TAU * i / 12;
        const place = (dx) => new T.Matrix4().makeRotationZ(a).multiply(new T.Matrix4().makeTranslation(dx, RING_IN + .32, top));
        if (i === 0)
            for (const dx of [-.5, .5])
                b.addMap(cloneMap(baton(.66, 2.15)), place(dx));
        else if (i === 9)
            b.addMap(cloneMap(baton(1.0, 1.55)), new T.Matrix4().makeRotationZ(a).multiply(new T.Matrix4().makeTranslation(0, RING_IN + .32 + .6, top)));
        else
            b.addMap(cloneMap(baton(i % 3 === 0 ? 1.12 : .95, 2.15)), place(0));
    }
    // Print on the chapter ring (the signature at 6) shares the canvas.
    for (const [s, l] of planarUV(lathe([[RING_IN + .15, top], [RING_OUT - .05, top]].reverse(), 'dial.print', 256, 0, TAU, 'radial'), .004))
        for (const g of l)
            b.add(s, g);
    // Name plaque at 12: a polished frame around a dark enamel field, held from the chapter ring by two tabs.
    const plaqueField = fillet([[-3.35, 10.95], [3.35, 10.95], [3.35, 12.75], [-3.35, 12.75]], .5, .04);
    // The plaque is a plain polished frame; it sits on two feet under it (no tabs showing above).
    const plaqueOuter = trace(sd.box(0, 11.85, 3.62, 1.17, .7), -5, 9, 5, 15, .02, .06);
    const pz = top + .02, ph = .2;
    b.addMap(prism({ outer: plaqueOuter.outer, holes: [plaqueField], outerEdge: edge([[.12, pz + ph], [0, pz + ph - .1], [0, pz]], ['accent.polished', 'accent.polished']), holeEdge: edge([[.06, pz + ph], [0, pz + ph - .08]], ['accent.polished']), top: 'accent.polished', bottom: 'mv.plate' }));
    // Its back is a plain dark plate: seen through the skeleton from the caseback, a polished frame with no back
    // read as a floating gold outline (rounds 5 to 7).
    b.addMap(prism({ outer: plaqueField, outerEdge: edge([[0, pz + ph - .08], [0, pz]], ['dial.plaque']), top: 'dial.plaque', bottom: 'mv.plate' }));
    for (const [s, l] of planarUV(prism({ outer: plaqueField, outerEdge: edge([[0, pz + ph - .08], [0, pz + ph - .081]], ['dial.printPlaque']), top: 'dial.printPlaque', bottom: null }), .004))
        for (const g of l)
            b.add(s, g);
    // Small-seconds ring at 9, carried on a strut from the chapter ring.
    const [fx, fy] = FOURTH;
    const subField = sd.union(sd.circle(fx, fy, SUB_OUT), sd.box(fx - 3.3, fy, 2.0, .55, .2));
    const sub = trace(sd.cut(sd.smooth(.6, subField, sd.circle(-RING_IN - 2, fy, 1.2)), sd.circle(fx, fy, SUB_IN)), fx - 6, fy - 4, fx + 4, fy + 4, .025, .05);
    const sz0 = top - .2, sz1 = top - .05;
    b.addMap(prism({ outer: sub.outer, holes: sub.holes, outerEdge: edge([[.07, sz1], [0, sz1 - .07], [0, sz0]], ['accent.polished', 'dial.ring']), holeEdge: edge([[.07, sz1], [0, sz1 - .07], [0, sz0]], ['accent.polished', 'dial.ring']), top: 'dial.ring', bottom: 'dial.ring', uv: (x, y) => [x - fx, y - fy] }));
    for (const [s, l] of planarUV(prism({ outer: circle(SUB_OUT - .08, 128, fx, fy), holes: [circle(SUB_IN + .08, 128, fx, fy)], outerEdge: edge([[0, sz1], [0, sz1 - .001]], ['dial.print']), top: 'dial.print', bottom: null }), .004))
        for (const g of l)
            b.add(s, g);
    // Two polished pillars carry the ring down to the train bridge, so it visibly sits on something.
    for (const a of [Math.PI * .62, Math.PI * 1.38]) {
        const px = fx + (SUB_OUT - .45) * Math.cos(a), py = fy + (SUB_OUT - .45) * Math.sin(a);
        const pillar = lathe([[.22, ZL.bridgeTop], [.22, sz0]], 'accent.polished', 24);
        for (const l of pillar.values())
            l.forEach(g => g.translate(px, py, 0));
        b.addMap(pillar);
    }
    return [{ name: 'Dial', layer: 'dial', batch: b, origin: [0, 0, top], explode: [0, 0, 1] }, ...buildHands()];
}
function cloneMap(m) {
    const out = new Map();
    for (const [s, l] of m)
        out.set(s, l.map(g => g.clone()));
    return out;
}
/* ---------- hands ---------------------------------------------------------------------------- */
function batonHand(length, w0, w1, tail, hub, z, thick, pipe) {
    const b = new Batch();
    // Outline: hub circle, a short tail, a gently tapering blade, a pointed tip.
    const f = sd.smooth(.35, sd.circle(0, 0, hub), sd.polygon([[-w0 / 2, -tail], [w0 / 2, -tail], [w1 / 2, length - w1 * .9], [0, length], [-w1 / 2, length - w1 * .9]], 0));
    const body = trace(sd.cut(f, sd.circle(0, 0, pipe), 0), -w0 - hub, -tail - hub, w0 + hub, length + .2, .012, .03);
    // Lume channel along the blade.
    // The channel must stay clear of the edge chamfer plus its own, or the top face can't be triangulated round it.
    // c04 (Sam, 2 Dec: the hands "feel not as sharp... off compared to the rest of the material, polishing"): the lume
    // filled most of the blade, a matte cream that glows, inside a hairline of metal, so the hands read as paint. Now the
    // channel is narrower (0.3 in from each edge, was 0.25) and sunk deeper (0.075, was 0.035) behind a polished inner
    // bevel, so a band of faceted, mirror-polished gold frames it and catches the light like the case's bevels.
    const IN = .3;
    const ch = fillet([[-w0 / 2 + IN, hub + .38], [w0 / 2 - IN, hub + .38], [w1 / 2 - IN, length - w1 * 1.55], [0, length - .7], [-w1 / 2 + IN, length - w1 * 1.55]], [.06, .06, .05, .03, .05], .02);
    // Two facets meeting on a ridge along the hand's spine (dauphine-like), so each half catches its own light. c04: a
    // steeper pitch (0.12, was 0.07), so one side of each hand is lit while the other is dark, which is what reads sharp.
    // c05 (Sam: the long hand's end "feels like soft on the end and not like part of the needle"): the ridge was measured
    // against the blade's full width, so at the narrow point it stayed high right to the edge and folded over the bevel
    // into jumbled facets. Now it follows the blade's own width as it tapers, and fades out over the last 1.2 mm, so the
    // point is a clean, flat-chamfered tip.
    const halfW = (y) => y < 0 ? w0 / 2 : y < length - w1 * .9 ? w0 / 2 + (w1 / 2 - w0 / 2) * (y / (length - w1 * .9)) : (w1 / 2) * Math.max(0, (length - y) / (w1 * .9));
    const tipFade = (y) => 1 - Math.min(1, Math.max(0, (y - (length - 1.6)) / 1.2));
    const ridge = (x, y, z) => z + Math.max(0, (z - (thick - .1)) / .1) * .12 * tipFade(y) * (1 - Math.min(1, Math.abs(x) / Math.max(.05, halfW(y))));
    b.addMap(prism({ outer: body.outer, holes: [...body.holes, ch], outerEdge: edge([[.16, thick], [0, thick - .12], [0, 0]], ['hand.metal', 'hand.metal']), holeEdge: [...body.holes.map(() => edge([[.06, thick], [0, thick - .04], [0, 0]], ['hand.metal', 'hand.metal'])), edge([[.06, thick], [0, thick - .05], [0, 0]], ['hand.metal', 'hand.metal'])], top: 'hand.metal', bottom: 'hand.metal', warp: ridge, capStep: .1 }));
    b.addMap(prism({ outer: ch, outerEdge: edge([[0, thick - .075], [0, 0]], ['dial.lume']), top: 'dial.lume', bottom: 'dial.lume' }));
    // The pipe the hand is pressed onto.
    b.addMap(lathe([[pipe + .14, -.35], [pipe + .14, 0]], 'hand.metal', 40));
    for (const l of b.slots.values())
        l.forEach(g => g.translate(0, 0, z));
    return b;
}
function buildHands() {
    const hour = batonHand(8.9, 1.25, .95, 1.4, 1.15, 0, .2, .62);
    const minute = batonHand(16.25, 1.0, .68, 2.2, .95, 0, .2, .38);
    // A polished domed cap on the minute hand.
    minute.add('hand.metal', smoothLathe([[.62, .20], [.62, .27], [.59, .32], [.50, .365], [.34, .42], [.15, .45], [0, .46]], 64));
    // Small seconds: a fine needle with a round counterweight.
    const sec = new Batch();
    const needle = sd.smooth(.12, sd.circle(0, 0, .36), sd.polygon([[-.11, -1.0], [.11, -1.0], [.055, 3.12], [0, 3.2], [-.055, 3.12]], 0), sd.circle(0, -1.0, .38));
    const n = trace(sd.cut(sd.cut(needle, sd.circle(0, 0, .14), 0), sd.circle(0, -1.0, .17), 0), -.6, -1.5, .6, 3.3, .006, .015);
    sec.addMap(prism({ outer: n.outer, holes: n.holes, outerEdge: edge([[.03, .12], [0, .09], [0, 0]], ['hand.second', 'hand.second']), holeEdge: edge([[.02, .12], [0, .1], [0, 0]], ['hand.second', 'hand.second']), top: 'hand.second', bottom: null }));
    sec.addMap(lathe([[.3, .12], [.3, .2], [.2, .27], [0, .29]], ['hand.second', 'hand.second', 'hand.second'], 32));
    // Removable hand pipe continues the seconds pivot above its bearing.
    sec.addMap(lathe([[.054, ZL.bridgeTop - ZL.seconds - .065], [.085, ZL.bridgeTop - ZL.seconds + .01], [.095, -.03], [.14, 0]], 'mv.steel', 28));
    const [fx, fy] = FOURTH;
    return [
        { name: 'Hour hand', layer: 'hands', batch: hour, origin: [0, 0, ZL.hour], explode: [0, 0, 1] },
        { name: 'Minute hand', layer: 'handMinute', batch: minute, origin: [0, 0, ZL.minute], explode: [0, 0, 1] },
        { name: 'Small seconds hand', layer: 'handSeconds', batch: sec, origin: [fx, fy, ZL.seconds], explode: [0, 0, 1] },
    ].map(p => {
        // Hands are built about their own pivot: move the geometry to watch space so Batch.build can re-centre it.
        for (const l of p.batch.slots.values())
            l.forEach(g => g.translate(p.origin[0], p.origin[1], p.origin[2]));
        return p;
    });
}
