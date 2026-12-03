// Small hardware shared by the case and the movement: screws and jewels. Built once per size in a
// local frame (head top at z = 0, axis +z) and copied wherever they are needed.
import * as T from 'three';
import { TAU, edge, fillet, lathe, prism, smoothLathe } from './geo.js';
const cache = new Map();
function clone(map, m) {
    const out = new Map();
    for (const [s, list] of map)
        out.set(s, list.map(g => g.clone().applyMatrix4(m)));
    return out;
}
/** Four independent inlays. Disjoint islands cannot be passed to the triangulator as holes. */
export function hourglassPieces(scale) {
    return [-1, 1].flatMap(side => {
        const triangle = [[-.78, .66], [.78, .66], [0, .05]];
        const bar = [[-1.02, .72], [1.02, .72], [1.02, .96], [-1.02, .96]];
        const contour = (points, radius) => fillet(points.map(([x, y]) => [x * scale, y * side * scale]), radius * scale, .02 * scale);
        return [{ outer: contour(triangle, .035), bar: false }, { outer: contour(bar, .045), bar: true }];
    });
}
/**
 * A slotted screw: two half heads with a polished chamfer all round, including along the slot,
 * a domed or flat top, the slot floor, and a threaded shank (seen only when the watch comes apart).
 */
export function screwGeo(r, opt) {
    const key = `${r}|${opt.head}|${opt.floor}|${opt.dome}|${opt.shank}|${opt.flat}`;
    if (cache.has(key))
        return cache.get(key);
    const h = r * .62, c = r * .11, w = r * .25, d = h * .45;
    const dome = opt.flat ? 0 : (opt.dome ?? r * .12);
    const out = new Map();
    const add = (m) => { for (const [s, l] of m) {
        if (!out.has(s))
            out.set(s, []);
        out.get(s).push(...l);
    } };
    const half = w / 2, x0 = Math.sqrt(r * r - half * half);
    const a0 = Math.asin(half / r);
    const arc = (sign) => {
        const pts = [];
        const n = 40;
        for (let i = 0; i <= n; i++) {
            const a = a0 + (Math.PI - 2 * a0) * i / n;
            pts.push([Math.cos(a) * r, sign * Math.sin(a) * r]);
        }
        return sign > 0 ? pts : pts.reverse();
    };
    for (const sign of [1, -1]) {
        const outline = arc(sign);
        add(prism({
            outer: outline,
            outerEdge: edge([[c, 0], [0, -c], [0, -d]], [opt.head, opt.head]),
            top: opt.head, bottom: null,
            crown: dome ? (x, y) => dome * (1 - (x * x + y * y) / (r * r)) : undefined,
            uv: (x, y) => [x, y], capStep: r * .22,
        }));
        void x0;
    }
    add(lathe([[r * .9999, -h], [r, -d], [0, -d]], [opt.head, opt.floor || 'mv.recess'], 40));
    add(lathe([[0, -h], [r, -h]], opt.head, 32));
    if (opt.shank) {
        const prof = [[r * .5, -h - opt.shank], [r * .5, -h]];
        add(lathe(prof, 'mv.steel', 16));
        // Thread crests, enough to say "screw" in the exploded view.
        for (let z = -h - opt.shank + .05; z < -h - .05; z += r * .22)
            add(lathe([[r * .5, z], [r * .57, z + r * .06], [r * .5, z + r * .12]], 'mv.steel', 16));
    }
    cache.set(key, out);
    return out;
}
/** Add a screw to a batch at (x, y, z) (top of the head), slot at `angle`, axis tilted by rx/ry if needed. */
export function screw(b, x, y, z, r, angle, opt, rx = 0, ry = 0) {
    const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, angle, 'XYZ')), new T.Vector3(1, 1, 1));
    b.addMap(clone(screwGeo(r, opt), m));
}
/**
 * A jewel bearing as it sits in a bridge: a polished chaton proud of the surface, the ruby with a
 * flat ring, a gentle olive and an oil sink, and the end of the steel pivot in the hole.
 * z = 0 is the bridge surface. `rj` is the stone radius (a train jewel is about 0.55 mm).
 */
export function jewelGeo(rj, chaton = 'mv.chaton') {
    const key = `j${rj}${chaton}`;
    if (cache.has(key))
        return cache.get(key);
    const out = new Map();
    const add = (m, slot) => {
        if (m instanceof Map) {
            for (const [s, l] of m) {
                if (!out.has(s))
                    out.set(s, []);
                out.get(s).push(...l);
            }
        }
        else {
            if (!out.has(slot))
                out.set(slot, []);
            out.get(slot).push(m);
        }
    };
    const rc = rj * 1.65, top = .038;
    if (chaton) {
        // Chaton: a pressed gold setting with a bright polished bevel down to the stone.
        add(smoothLathe([[rc, -.35], [rc, top - .035], [rc - .018, top - .009], [rc - .034, top], [rj * 1.18, top], [rj * 1.09, top - .018], [rj * 1.015, -.04]], 64), chaton);
    }
    else {
        // Set straight into the bridge, in a polished conical sink.
        add(lathe([[rj * 1.55, 0], [rj * 1.04, -.06]], 'mv.angle', 48));
    }
    // The stone: flat outer ring, a slight olive rise, then the oil sink falling to the hole.
    const z0 = -.045;
    const stone = [
        [rj, z0 - .02], [rj, z0], [rj * .94, z0 + .009], [rj * .83, z0 + .011],
        [rj * .49, z0 + .011], [rj * .37, z0 + .009], [rj * .29, z0 + .003],
        [rj * .22, z0 - .020], [rj * .16, z0 - .043], [rj * .14, z0 - .045],
    ];
    const g = smoothLathe(stone, 64, 0, TAU, 'radial');
    // uv in units of the stone radius, for the colour falloff from centre to rim.
    const U = g.attributes.uv;
    for (let i = 0; i < U.count; i++)
        U.setXY(i, U.getX(i) / rj, U.getY(i) / rj);
    add(g, 'mv.jewel');
    // The hole and the pivot end: a tiny polished steel dome sitting in the dark.
    add(lathe([[rj * .14, z0 - .045], [rj * .14, z0 - .2], [0, z0 - .2]], 'mv.recess', 16));
    cache.set(key, out);
    return out;
}
export function jewel(b, x, y, z, rj, chaton = 'mv.chaton', flip = false) {
    const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(flip ? Math.PI : 0, 0, 0)), new T.Vector3(1, 1, 1));
    b.addMap(clone(jewelGeo(rj, chaton), m));
}
export function addMap(b, map, m) { b.addMap(m ? clone(map, m) : map); }
