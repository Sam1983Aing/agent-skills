// Geometry for the Calibre C.01, in millimetres. Every builder returns indexed geometry with
// position, normal and uv, so pieces of one finish merge into one draw call. UVs are in
// millimetres too, and they carry the direction of the finish: the brushing runs along u.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
export const TAU = Math.PI * 2;
/* ---------- 2D outlines ------------------------------------------------------------- */
export function area(p) {
    let a = 0;
    for (let i = 0; i < p.length; i++) {
        const [x0, y0] = p[i], [x1, y1] = p[(i + 1) % p.length];
        a += x0 * y1 - x1 * y0;
    }
    return a / 2;
}
export const ccw = (p) => area(p) < 0 ? p.slice().reverse() : p;
export const cw = (p) => area(p) > 0 ? p.slice().reverse() : p;
export function circle(r, n = 64, cx = 0, cy = 0, a0 = 0) {
    return Array.from({ length: n }, (_, i) => [cx + r * Math.cos(a0 + TAU * i / n), cy + r * Math.sin(a0 + TAU * i / n)]);
}
/** Round every corner of a polygon with a tangent arc. `radius` may be one value or one per corner. */
export function fillet(pts, radius, step = .08) {
    const out = [];
    const n = pts.length;
    for (let i = 0; i < n; i++) {
        const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n];
        const r0 = Array.isArray(radius) ? radius[i] : radius;
        const ua = norm([a[0] - p[0], a[1] - p[1]]), ub = norm([b[0] - p[0], b[1] - p[1]]);
        const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
        const cosT = ua[0] * ub[0] + ua[1] * ub[1];
        const half = Math.acos(Math.max(-1, Math.min(1, cosT))) / 2;
        if (r0 <= 0 || half < 1e-3 || half > Math.PI / 2 - 1e-3) {
            out.push(p);
            continue;
        }
        let trim = r0 / Math.tan(half);
        trim = Math.min(trim, la * .49, lb * .49);
        const r = trim * Math.tan(half);
        const s = [p[0] + ua[0] * trim, p[1] + ua[1] * trim], e = [p[0] + ub[0] * trim, p[1] + ub[1] * trim];
        const bis = norm([ua[0] + ub[0], ua[1] + ub[1]]);
        const d = r / Math.sin(half);
        const c = [p[0] + bis[0] * d, p[1] + bis[1] * d];
        let a0 = Math.atan2(s[1] - c[1], s[0] - c[0]), a1 = Math.atan2(e[1] - c[1], e[0] - c[0]);
        let da = a1 - a0;
        while (da > Math.PI)
            da -= TAU;
        while (da < -Math.PI)
            da += TAU;
        const k = Math.max(2, Math.ceil(Math.abs(da) * r / step), Math.ceil(Math.abs(da) / .26));
        for (let j = 0; j <= k; j++) {
            const t = a0 + da * j / k;
            out.push([c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)]);
        }
    }
    return out;
}
function norm(v) { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; }
/** Resample a closed outline so no edge is longer than `step` (smooth band normals, even shading). */
export function densify(p, step) {
    const out = [];
    for (let i = 0; i < p.length; i++) {
        const a = p[i], b = p[(i + 1) % p.length];
        const k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
        for (let j = 0; j < k; j++)
            out.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]);
    }
    return out;
}
/** A slot outline: a capsule from a to b with radius r (and r1 at the far end). */
export function capsule(a, b, r, r1 = r, n = 14) {
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const out = [];
    for (let i = 0; i <= n; i++) {
        const t = ang - Math.PI / 2 + Math.PI * i / n;
        out.push([b[0] + r1 * Math.cos(t), b[1] + r1 * Math.sin(t)]);
    }
    for (let i = 0; i <= n; i++) {
        const t = ang + Math.PI / 2 + Math.PI * i / n;
        out.push([a[0] + r * Math.cos(t), a[1] + r * Math.sin(t)]);
    }
    return out;
}
/** Material-side (left) normals, so a positive inset always moves into the metal. Contours: outer CCW, holes CW. */
function miters(p) {
    const n = p.length, m = [];
    for (let i = 0; i < n; i++) {
        const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n];
        const d0 = norm([b[0] - a[0], b[1] - a[1]]), d1 = norm([c[0] - b[0], c[1] - b[1]]);
        const n0 = [-d0[1], d0[0]], n1 = [-d1[1], d1[0]];
        const s = [n0[0] + n1[0], n0[1] + n1[1]];
        const k = 1 + n0[0] * n1[0] + n0[1] * n1[1];
        const scale = Math.min(4, 2 / Math.max(k, .2));
        m.push([s[0] * scale / 2, s[1] * scale / 2]);
    }
    return m;
}
export function offset(p, d) {
    const m = miters(p);
    return untangle(p, p.map((q, i) => [q[0] + m[i][0] * d, q[1] + m[i][1] * d]));
}
/**
 * An inset larger than a corner's radius folds the ring into a little loop (a swallowtail), which
 * renders as a white needle on a chamfer. Wherever a ring segment runs backwards relative to the
 * outline, collapse that run of vertices to one point: the chamfer simply narrows into the corner.
 */
export function untangle(orig, ring) {
    const n = ring.length;
    if (n < 4)
        return ring;
    const back = (i) => {
        const j = (i + 1) % n;
        return (orig[j][0] - orig[i][0]) * (ring[j][0] - ring[i][0]) + (orig[j][1] - orig[i][1]) * (ring[j][1] - ring[i][1]) < 0;
    };
    const out = ring.map(p => [p[0], p[1]]);
    let start = 0;
    while (start < n && back((start + n - 1) % n))
        start++;
    for (let k = 0; k < n; k++) {
        const i = (start + k) % n;
        if (!back(i))
            continue;
        // A run of reversed segments from i: gather its vertices (and one either side) and collapse them.
        const run = [i];
        let j = i;
        while (back(j) && run.length < n - 2) {
            j = (j + 1) % n;
            run.push(j);
        }
        const lo = (i + n - 1) % n, hi = (j + 1) % n;
        const ids = [lo, ...run, hi];
        let x = 0, y = 0;
        for (const v of ids) {
            x += ring[v][0];
            y += ring[v][1];
        }
        for (const v of ids)
            out[v] = [x / ids.length, y / ids.length];
        k += run.length - 1;
    }
    return out;
}
/* ---------- builders ------------------------------------------------------------------ */
export function geometry(pos, nor, uv, idx) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    return g;
}
/** One band of a chamfer or wall: the profile from the top cap outward and down. */
export const edge = (rings, slots) => ({ rings: rings.map(([inset, z]) => ({ inset, z })), slots });
/**
 * A machined plate: a top face, profiled edges (chamfer, wall, lower chamfer...) around the outline
 * and around every hole, and a bottom face. Each band keeps its own normals, so the arris between a
 * polished bevel and a grained flank stays crisp while each band is smooth along the outline.
 */
export function prism(spec) {
    const out = new Map();
    const put = (slot, g) => { if (!out.has(slot))
        out.set(slot, []); out.get(slot).push(g); };
    const uvOf = spec.uv || ((x, y) => [x, y]);
    const outer = ccw(spec.outer);
    const holes = (spec.holes || []).map(cw);
    const holeEdges = holes.map((_, i) => Array.isArray(spec.holeEdge) ? spec.holeEdge[i] : (spec.holeEdge || spec.outerEdge));
    const contours = [{ p: outer, e: spec.outerEdge }, ...holes.map((p, i) => ({ p, e: holeEdges[i] }))];
    const topZ = spec.outerEdge.rings[0].z, botZ = spec.outerEdge.rings[spec.outerEdge.rings.length - 1].z;
    const crown = spec.crown;
    const warp = spec.warp || (crown ? (x, y, z) => z + crown(x, y) * Math.max(0, Math.min(1, (z - botZ) / (topZ - botZ || 1))) : null);
    const Z = (x, y, z) => warp ? warp(x, y, z) : z;
    for (const { p, e } of contours) {
        const m = miters(p);
        const n = p.length;
        // Arc length along the contour gives u: the grain of a flank runs along it.
        const s = [0];
        for (let i = 1; i <= n; i++)
            s.push(s[i - 1] + Math.hypot(p[i % n][0] - p[i - 1][0], p[i % n][1] - p[i - 1][1]));
        let v = 0;
        for (let b = 0; b < e.slots.length; b++) {
            const A = e.rings[b], B = e.rings[b + 1];
            const ringA = untangle(p, p.map((q, i) => [q[0] + m[i][0] * A.inset, q[1] + m[i][1] * A.inset]));
            const ringB = untangle(p, p.map((q, i) => [q[0] + m[i][0] * B.inset, q[1] + m[i][1] * B.inset]));
            // 3D rings: warp sets z, an optional shift then moves x and y (a link end cut back underneath).
            const lift = (r, z) => r.map(([x, y]) => {
                const zz = Z(x, y, z);
                if (!spec.shift)
                    return new T.Vector3(x, y, zz);
                const [sx, sy] = spec.shift(x, y, z);
                return new T.Vector3(sx, sy, zz);
            });
            const RA = lift(ringA, A.z), RB = lift(ringB, B.z);
            const pos = [], nor = [], uv = [], idx = [];
            const len = Math.hypot(A.inset - B.inset, A.z - B.z);
            for (let i = 0; i <= n; i++) {
                const k = i % n;
                const a3 = RA[k], b3 = RB[k];
                const prev = (k + n - 1) % n, next = (k + 1) % n;
                const t = RA[next].clone().sub(RA[prev]);
                if (t.lengthSq() < 1e-12)
                    t.copy(RB[next]).sub(RB[prev]);
                const d = b3.clone().sub(a3);
                const nn = d.clone().cross(t).normalize();
                for (const [q, vv] of [[a3, v], [b3, v + len]]) {
                    pos.push(q.x, q.y, q.z);
                    nor.push(nn.x, nn.y, nn.z);
                    uv.push(s[i], vv);
                }
                if (i < n) {
                    const j = i * 2;
                    idx.push(j, j + 1, j + 2, j + 2, j + 1, j + 3);
                }
            }
            put(e.slots[b], geometry(pos, nor, uv, idx));
            v += len;
        }
    }
    const cap = (top, slot) => {
        const pick = (c) => {
            const r = top ? c.e.rings[0] : c.e.rings[c.e.rings.length - 1];
            return offset(c.p, r.inset);
        };
        const rings = contours.map(pick);
        const z = top ? topZ : botZ;
        const pos = [], nor = [], uv = [], idx = [];
        let flat, faces;
        if (warp) {
            // Bent caps get interior points (Delaunay), sized to the cap's detail setting.
            const m = meshCap(rings[0], rings.slice(1), spec.capStep ?? 1.0);
            flat = m.pts;
            faces = [];
            for (let i = 0; i < m.tris.length; i += 3)
                faces.push([m.tris[i], m.tris[i + 1], m.tris[i + 2]]);
        }
        else {
            faces = T.ShapeUtils.triangulateShape(rings[0].map(([x, y]) => new T.Vector2(x, y)), rings.slice(1).map(r => r.map(([x, y]) => new T.Vector2(x, y))));
            flat = rings.flat();
        }
        const sign = top ? 1 : -1, e = .01;
        for (const [x, y] of flat) {
            if (spec.shift) {
                // Shifted caps: the shift is a function of z, so a flat cap stays flat (its normal unchanged).
                const [sx, sy] = spec.shift(x, y, z);
                pos.push(sx, sy, Z(x, y, z));
                if (warp) {
                    const nx = -(Z(x + e, y, z) - Z(x - e, y, z)) / (2 * e), ny = -(Z(x, y + e, z) - Z(x, y - e, z)) / (2 * e);
                    const l = Math.hypot(nx, ny, 1);
                    nor.push(sign * nx / l, sign * ny / l, sign / l);
                }
                else
                    nor.push(0, 0, sign);
            }
            else if (warp) {
                pos.push(x, y, Z(x, y, z));
                const nx = -(Z(x + e, y, z) - Z(x - e, y, z)) / (2 * e), ny = -(Z(x, y + e, z) - Z(x, y - e, z)) / (2 * e);
                const l = Math.hypot(nx, ny, 1);
                nor.push(sign * nx / l, sign * ny / l, sign / l);
            }
            else {
                pos.push(x, y, z);
                nor.push(0, 0, sign);
            }
            uv.push(...uvOf(x, y));
        }
        for (const [a, b, c] of faces) {
            const ax = flat[a], bx = flat[b], cx = flat[c];
            const up = (bx[0] - ax[0]) * (cx[1] - ax[1]) - (bx[1] - ax[1]) * (cx[0] - ax[0]) > 0;
            if (up === top)
                idx.push(a, b, c);
            else
                idx.push(a, c, b);
        }
        put(slot, geometry(pos, nor, uv, idx));
    };
    if (spec.top !== null)
        cap(true, spec.top ?? spec.outerEdge.slots[0]);
    if (spec.bottom !== null && spec.bottom !== undefined)
        cap(false, spec.bottom);
    return out;
}
/** Midpoint subdivision (no smoothing): more vertices for crowned caps. Long fan triangles are split first. */
export function subdivide(g, levels) {
    let geo = g;
    for (let l = 0; l < levels; l++) {
        const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, I = geo.index;
        const pos = [], nor = [], uv = [], idx = [];
        for (let i = 0; i < P.count; i++) {
            pos.push(P.getX(i), P.getY(i), P.getZ(i));
            nor.push(N.getX(i), N.getY(i), N.getZ(i));
            uv.push(U.getX(i), U.getY(i));
        }
        const mids = new Map();
        const mid = (a, b) => {
            const key = a < b ? a + '_' + b : b + '_' + a;
            if (mids.has(key))
                return mids.get(key);
            const k = pos.length / 3;
            for (const arr of [pos, nor])
                for (let c = 0; c < 3; c++)
                    arr.push((arr[a * 3 + c] + arr[b * 3 + c]) / 2);
            for (let c = 0; c < 2; c++)
                uv.push((uv[a * 2 + c] + uv[b * 2 + c]) / 2);
            mids.set(key, k);
            return k;
        };
        for (let t = 0; t < I.count; t += 3) {
            const a = I.getX(t), b = I.getX(t + 1), c = I.getX(t + 2);
            const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
            idx.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca);
        }
        geo.dispose();
        geo = geometry(pos, nor, uv, idx);
    }
    return geo;
}
/**
 * A surface of revolution about z from a profile of [radius, z] points, with a crisp crease
 * wherever `creases` says (by profile index). u runs around the circumference (mm), v along the profile.
 * Pieces of one profile can carry different finishes: `slots[i]` covers segment i..i+1.
 */
export function lathe(profile, slots, seg = 64, phi0 = 0, phiLen = TAU, uvMode = 'around') {
    const out = new Map();
    const slotOf = (i) => Array.isArray(slots) ? slots[i] : slots;
    const full = Math.abs(phiLen - TAU) < 1e-6;
    for (let i = 0; i < profile.length - 1; i++) {
        const [r0, z0] = profile[i], [r1, z1] = profile[i + 1];
        if (Math.hypot(r1 - r0, z1 - z0) < 1e-7)
            continue;
        // Each segment is a band with its own normal (machined faces meet at an arris).
        const pos = [], nor = [], uv = [], idx = [];
        const dr = r1 - r0, dz = z1 - z0, l = Math.hypot(dr, dz);
        const nr = dz / l, nz = -dr / l; // outward normal of the profile segment (profile runs with material on the left)
        const rMean = (r0 + r1) / 2;
        const cols = full ? seg : Math.max(2, Math.ceil(seg * phiLen / TAU));
        for (let j = 0; j <= cols; j++) {
            const a = phi0 + phiLen * j / cols, c = Math.cos(a), s = Math.sin(a);
            for (const [r, z, v] of [[r0, z0, 0], [r1, z1, l]]) {
                pos.push(c * r, s * r, z);
                nor.push(c * nr, s * nr, nz);
                if (uvMode === 'around')
                    uv.push(a * rMean, v + i);
                else
                    uv.push(c * r, s * r);
            }
            if (j < cols) {
                const k = j * 2;
                idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
            }
        }
        const g = geometry(pos, nor, uv, idx);
        const slot = slotOf(i);
        if (!out.has(slot))
            out.set(slot, []);
        out.get(slot).push(g);
    }
    return out;
}
/** A smooth lathe: one band, shared normals along the profile (for domes, pivots, rounded shoulders). */
export function smoothLathe(profile, seg = 48, phi0 = 0, phiLen = TAU, uvMode = 'around') {
    const pos = [], nor = [], uv = [], idx = [];
    const n = profile.length;
    const normals = profile.map((_, i) => {
        const a = profile[Math.max(0, i - 1)], b = profile[Math.min(n - 1, i + 1)];
        const dr = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dr, dz) || 1;
        return [dz / l, -dr / l];
    });
    let v = 0;
    const vs = profile.map((p, i) => (i ? (v += Math.hypot(p[0] - profile[i - 1][0], p[1] - profile[i - 1][1])) : 0));
    for (let j = 0; j <= seg; j++) {
        const a = phi0 + phiLen * j / seg, c = Math.cos(a), s = Math.sin(a);
        for (let i = 0; i < n; i++) {
            const [r, z] = profile[i];
            pos.push(c * r, s * r, z);
            nor.push(c * normals[i][0], s * normals[i][0], normals[i][1]);
            if (uvMode === 'around')
                uv.push(a * Math.max(r, .05), vs[i]);
            else
                uv.push(c * r, s * r);
            if (j < seg && i < n - 1) {
                const k = j * n + i;
                idx.push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
            }
        }
    }
    return geometry(pos, nor, uv, idx);
}
/** A parametric patch with analytic normals (finite differences), u/v mapped to uv in mm along the surface. */
export function patch(f, nu, nv, flip = false, uvScale = [1, 1]) {
    const pos = [], nor = [], uv = [], idx = [];
    const e = 1e-4;
    for (let j = 0; j <= nv; j++)
        for (let i = 0; i <= nu; i++) {
            const u = i / nu, v = j / nv;
            const p = f(u, v);
            const du = f(Math.min(1, u + e), v).sub(f(Math.max(0, u - e), v));
            const dv = f(u, Math.min(1, v + e)).sub(f(u, Math.max(0, v - e)));
            const n = du.cross(dv).normalize().multiplyScalar(flip ? -1 : 1);
            pos.push(p.x, p.y, p.z);
            nor.push(n.x, n.y, n.z);
            uv.push(u * uvScale[0], v * uvScale[1]);
            if (i < nu && j < nv) {
                const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
                if (flip)
                    idx.push(a, c, b, b, c, d);
                else
                    idx.push(a, b, c, b, d, c);
            }
        }
    return geometry(pos, nor, uv, idx);
}
/** A swept tube along a polyline (pins, springs, wires). Parallel-transported frame, no twist. */
export function tube(path, radius, radial = 8, closed = false) {
    const pos = [], nor = [], uv = [], idx = [];
    const n = path.length;
    let normal = new T.Vector3();
    const t0 = path[1].clone().sub(path[0]).normalize();
    normal.set(0, 0, 1);
    if (Math.abs(t0.dot(normal)) > .9)
        normal.set(1, 0, 0);
    normal.sub(t0.clone().multiplyScalar(normal.dot(t0))).normalize();
    let s = 0;
    for (let i = 0; i < n; i++) {
        const t = path[Math.min(n - 1, i + 1)].clone().sub(path[Math.max(0, i - 1)]).normalize();
        normal.sub(t.clone().multiplyScalar(normal.dot(t))).normalize();
        const bin = t.clone().cross(normal);
        if (i)
            s += path[i].distanceTo(path[i - 1]);
        const r = typeof radius === 'number' ? radius : radius(i / (n - 1));
        for (let k = 0; k <= radial; k++) {
            const a = TAU * k / radial, c = Math.cos(a), si = Math.sin(a);
            const d = normal.clone().multiplyScalar(c).addScaledVector(bin, si);
            const p = path[i].clone().addScaledVector(d, r);
            pos.push(p.x, p.y, p.z);
            nor.push(d.x, d.y, d.z);
            uv.push(s, a * r);
            if (i < n - 1 && k < radial) {
                const a0 = i * (radial + 1) + k, b0 = a0 + radial + 1;
                idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1);
            }
        }
    }
    if (closed) { /* closed paths repeat their first point; nothing else to do */ }
    return geometry(pos, nor, uv, idx);
}
/** A thin strip standing on edge along a 2D path (hairspring, mainspring): inner and outer walls, top and bottom.
 *  z0 may vary per point (an overcoil rising). uv.x is the arc length from `s0`. */
export function strip(path, width, height, z0 = 0, s0 = 0) {
    const pos = [], nor = [], uv = [], idx = [];
    const n = path.length;
    const zAt = (i) => typeof z0 === 'number' ? z0 : z0[i];
    const arc = [s0];
    for (let i = 1; i < n; i++)
        arc.push(arc[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    const side = (sign, faceUp) => {
        const base = pos.length / 3;
        for (let i = 0; i < n; i++) {
            const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)];
            const d = norm([b[0] - a[0], b[1] - a[1]]), nl = [-d[1], d[0]];
            const zLo = zAt(i), zHi = zAt(i) + height;
            if (faceUp === 0) {
                const off = sign * width / 2;
                for (const z of [zLo, zHi]) {
                    pos.push(path[i][0] + nl[0] * off, path[i][1] + nl[1] * off, z);
                    nor.push(nl[0] * sign, nl[1] * sign, 0);
                    uv.push(arc[i], z);
                }
            }
            else {
                const z = faceUp > 0 ? zHi : zLo;
                for (const o of [-width / 2, width / 2]) {
                    pos.push(path[i][0] + nl[0] * o, path[i][1] + nl[1] * o, z);
                    nor.push(0, 0, faceUp);
                    uv.push(arc[i], o);
                }
            }
            if (i < n - 1) {
                const k = base + i * 2;
                const flip = faceUp === 0 ? sign > 0 : faceUp < 0;
                if (flip)
                    idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
                else
                    idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
            }
        }
    };
    side(1, 0);
    side(-1, 0);
    side(0, 1);
    side(0, -1);
    return geometry(pos, nor, uv, idx);
}
/* ---------- transforms and batching --------------------------------------------------- */
export function place(g, x = 0, y = 0, z = 0, rz = 0, rx = 0, ry = 0) {
    const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'ZYX')), new T.Vector3(1, 1, 1));
    g.applyMatrix4(m);
    return g;
}
/** Collects geometry per finish slot and merges it into one mesh per slot. */
/**
 * Per-vertex tangents (along u) for the brushed and anisotropic finishes. Without them three.js and the finish's own
 * grain frame take the tangent from screen derivatives, which are constant over each triangle, so on any curved
 * surface (a link rolling off at its end, a lug, a chamfer round a corner) the grain's highlight turned a little at
 * every triangle edge and the metal read as faceted (c03, Sam: "rough edges" in the close-ups). A vertex no triangle
 * gives a usable tangent to gets any direction square to its normal, so the shader never normalises a zero vector.
 */
export function addTangents(g) {
    if (!g.index || !g.getAttribute('uv') || !g.getAttribute('normal') || g.getAttribute('tangent'))
        return g;
    g.computeTangents();
    const tan = g.getAttribute('tangent'), nor = g.getAttribute('normal');
    const n = new T.Vector3(), t = new T.Vector3(), a = new T.Vector3();
    for (let i = 0; i < tan.count; i++) {
        t.set(tan.getX(i), tan.getY(i), tan.getZ(i));
        if (t.lengthSq() > 1e-8 && Number.isFinite(t.x + t.y + t.z))
            continue;
        n.fromBufferAttribute(nor, i);
        a.set(Math.abs(n.x) < .9 ? 1 : 0, Math.abs(n.x) < .9 ? 0 : 1, 0);
        t.crossVectors(a, n).normalize();
        tan.setXYZW(i, t.x, t.y, t.z, 1);
    }
    return g;
}
export class Batch {
    slots = new Map();
    add(slot, g, m) {
        if (g instanceof Map) {
            for (const [s, list] of g)
                for (const x of list)
                    this.add(s, x, m);
            return this;
        }
        if (m)
            g.applyMatrix4(m);
        if (!this.slots.has(slot))
            this.slots.set(slot, []);
        this.slots.get(slot).push(g);
        return this;
    }
    /** Same as add, but every geometry in a slot map goes to its own slot, transformed by m. */
    addMap(map, m) { return this.add('', map, m); }
    /** Rename slots: e.g. map the generic 'top' of a prism to a finish. */
    merge(other, m) { for (const [s, list] of other.slots)
        for (const g of list)
            this.add(s, m ? g.clone() : g, m); return this; }
    build(name, origin) {
        const group = new T.Group();
        group.name = name;
        for (const [slot, list] of this.slots) {
            const g = mergeGeometries(list.map(x => x.index ? x : x), false);
            if (!g)
                throw new Error(`Cannot merge ${name}/${slot}`);
            if (origin)
                g.translate(-origin.x, -origin.y, -origin.z);
            g.computeBoundingSphere();
            const mesh = new T.Mesh(g, undefined);
            mesh.name = `${name} · ${slot}`;
            mesh.userData.slot = slot;
            group.add(mesh);
            list.forEach(x => x.dispose());
        }
        if (origin)
            group.position.copy(origin);
        this.slots.clear();
        return group;
    }
}
export const mat4 = (x = 0, y = 0, z = 0, rz = 0, rx = 0, ry = 0, s = 1) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'ZYX')), new T.Vector3(s, s, s));
export const sd = {
    circle: (cx, cy, r) => (x, y) => Math.hypot(x - cx, y - cy) - r,
    capsule: (a, b, r, r1 = r) => (x, y) => {
        const px = x - a[0], py = y - a[1], bx = b[0] - a[0], by = b[1] - a[1];
        const h = Math.max(0, Math.min(1, (px * bx + py * by) / (bx * bx + by * by)));
        return Math.hypot(px - bx * h, py - by * h) - (r + (r1 - r) * h);
    },
    box: (cx, cy, hx, hy, rad = 0, rot = 0) => (x, y) => {
        const c = Math.cos(-rot), s = Math.sin(-rot);
        const lx = (x - cx) * c - (y - cy) * s, ly = (x - cx) * s + (y - cy) * c;
        const qx = Math.abs(lx) - hx + rad, qy = Math.abs(ly) - hy + rad;
        return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rad;
    },
    polygon: (pts, rad = 0) => (x, y) => {
        let d = Infinity, s = 1;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            const [ax, ay] = pts[j], [bx, by] = pts[i];
            const ex = bx - ax, ey = by - ay, wx = x - ax, wy = y - ay;
            const h = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey)));
            d = Math.min(d, Math.hypot(wx - ex * h, wy - ey * h));
            const c1 = y >= ay, c2 = y < by, c3 = ex * wy > ey * wx;
            if ((c1 && c2 && c3) || (!c1 && !c2 && !c3))
                s = -s;
        }
        return s * d - rad;
    },
    /** A polygon with every convex corner rounded to radius r (shrink by r, then grow by r). */
    rounded: (pts, r) => { const inner = offset(ccw(pts), r); return sd.polygon(inner, r); },
    union: (...f) => (x, y) => Math.min(...f.map(g => g(x, y))),
    smooth: (k, ...f) => (x, y) => {
        let d = f[0](x, y);
        for (let i = 1; i < f.length; i++) {
            const b = f[i](x, y), h = Math.max(k - Math.abs(d - b), 0) / k;
            d = Math.min(d, b) - h * h * k * .25;
        }
        return d;
    },
    cut: (a, b, k = 0) => (x, y) => {
        const da = a(x, y), db = -b(x, y);
        if (k <= 0)
            return Math.max(da, db);
        const h = Math.max(k - Math.abs(da - db), 0) / k;
        return Math.max(da, db) + h * h * k * .25;
    },
    round: (a, r) => (x, y) => a(x, y) - r,
    mirrorX: (a) => (x, y) => a(Math.abs(x), y),
    mirrorY: (a) => (x, y) => a(x, Math.abs(y)),
};
/** Trace the zero contour of a field. Returns the outer loop (CCW) and hole loops (CW), resampled every `ds` mm. */
export function trace(f, x0, y0, x1, y1, cell = .05, ds = .2) {
    const nx = Math.ceil((x1 - x0) / cell) + 1, ny = Math.ceil((y1 - y0) / cell) + 1;
    const v = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++)
        for (let i = 0; i < nx; i++) {
            const val = f(x0 + i * cell, y0 + j * cell);
            v[j * nx + i] = (i === 0 || j === 0 || i === nx - 1 || j === ny - 1) ? Math.max(val, cell) : val;
        }
    // Edge ids: horizontal edge (i,j)-(i+1,j) = 2*(j*nx+i), vertical (i,j)-(i,j+1) = 2*(j*nx+i)+1
    const point = new Map();
    const at = (e) => {
        if (point.has(e))
            return point.get(e);
        const k = e >> 1, i = k % nx, j = (k / nx) | 0;
        const a = v[k], b = (e & 1) ? v[k + nx] : v[k + 1];
        const t = a / (a - b);
        const p = (e & 1) ? [x0 + i * cell, y0 + (j + t) * cell] : [x0 + (i + t) * cell, y0 + j * cell];
        point.set(e, p);
        return p;
    };
    const next = new Map();
    for (let j = 0; j < ny - 1; j++)
        for (let i = 0; i < nx - 1; i++) {
            const k = j * nx + i;
            const a = v[k] < 0, b = v[k + 1] < 0, c = v[k + nx + 1] < 0, d = v[k + nx] < 0;
            const bottom = 2 * k, right = 2 * (k + 1) + 1, top = 2 * (k + nx), left = 2 * k + 1;
            // Segments oriented with the inside on the left (so outer loops come out CCW).
            const code = (a ? 1 : 0) | (b ? 2 : 0) | (c ? 4 : 0) | (d ? 8 : 0);
            const seg = (from, to) => next.set(from, to);
            switch (code) {
                case 1:
                    seg(left, bottom);
                    break;
                case 2:
                    seg(bottom, right);
                    break;
                case 3:
                    seg(left, right);
                    break;
                case 4:
                    seg(right, top);
                    break;
                case 5: {
                    const m = (v[k] + v[k + 1] + v[k + nx] + v[k + nx + 1]) / 4;
                    if (m < 0) {
                        seg(left, top);
                        seg(right, bottom);
                    }
                    else {
                        seg(left, bottom);
                        seg(right, top);
                    }
                    break;
                }
                case 6:
                    seg(bottom, top);
                    break;
                case 7:
                    seg(left, top);
                    break;
                case 8:
                    seg(top, left);
                    break;
                case 9:
                    seg(top, bottom);
                    break;
                case 10: {
                    const m = (v[k] + v[k + 1] + v[k + nx] + v[k + nx + 1]) / 4;
                    if (m < 0) {
                        seg(bottom, left);
                        seg(top, right);
                    }
                    else {
                        seg(bottom, right);
                        seg(top, left);
                    }
                    break;
                }
                case 11:
                    seg(top, right);
                    break;
                case 12:
                    seg(right, left);
                    break;
                case 13:
                    seg(right, bottom);
                    break;
                case 14:
                    seg(bottom, left);
                    break;
            }
        }
    const loops = [];
    const seen = new Set();
    for (const start of next.keys()) {
        if (seen.has(start))
            continue;
        const loop = [];
        let e = start;
        while (!seen.has(e) && next.has(e)) {
            seen.add(e);
            loop.push(at(e));
            e = next.get(e);
        }
        if (loop.length > 8)
            loops.push(resample(loop, ds));
    }
    loops.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
    return { outer: ccw(loops[0]), holes: loops.slice(1).filter(l => Math.abs(area(l)) > ds * ds * 4).map(cw) };
}
/** Even spacing along a closed loop, with one light smoothing pass to remove the grid. */
export function resample(loop, ds) {
    const n = loop.length;
    const sm = loop.map((p, i) => { const a = loop[(i + n - 1) % n], b = loop[(i + 1) % n]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; });
    const s = [0];
    for (let i = 1; i <= n; i++)
        s.push(s[i - 1] + Math.hypot(sm[i % n][0] - sm[i - 1][0], sm[i % n][1] - sm[i - 1][1]));
    const total = s[n], m = Math.max(12, Math.round(total / ds));
    const out = [];
    let j = 0;
    for (let k = 0; k < m; k++) {
        const t = total * k / m;
        while (s[j + 1] < t)
            j++;
        const f = (t - s[j]) / (s[j + 1] - s[j] || 1);
        const a = sm[j], b = sm[(j + 1) % n];
        out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
    }
    return out;
}
/* ---------- caps with interior points ------------------------------------------------------ */
// A bent cap (a lug top sloping, a clasp cover following the loop) needs vertices inside it, not
// just round its edge. Delaunay over the outline plus an even interior grid, keeping the triangles
// whose centre lies inside the shape: far fewer triangles than subdividing earcut's long slivers.
function inside(p, poly) {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i], [xj, yj] = poly[j];
        if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi)
            c = !c;
    }
    return c;
}
export function meshCap(outer, holes, h) {
    const pts = [...outer, ...holes.flat()];
    // Spatial hash of the outline, to keep interior points clear of the edge.
    const cell = h, hash = new Map();
    const key = (x, y) => `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
    for (const p of pts) {
        const k = key(p[0], p[1]);
        if (!hash.has(k))
            hash.set(k, []);
        hash.get(k).push(p);
    }
    const near = (x, y, r) => {
        const cx = Math.floor(x / cell), cy = Math.floor(y / cell);
        for (let i = -1; i <= 1; i++)
            for (let j = -1; j <= 1; j++)
                for (const p of hash.get(`${cx + i},${cy + j}`) || [])
                    if (Math.hypot(p[0] - x, p[1] - y) < r)
                        return true;
        return false;
    };
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of outer) {
        x0 = Math.min(x0, x);
        y0 = Math.min(y0, y);
        x1 = Math.max(x1, x);
        y1 = Math.max(y1, y);
    }
    for (let y = y0 + h / 2, row = 0; y < y1; y += h * .866, row++)
        for (let x = x0 + (row % 2 ? h / 2 : 0); x < x1; x += h) {
            const p = [x, y];
            if (inside(p, outer) && !holes.some(q => inside(p, q)) && !near(x, y, h * .6))
                pts.push(p);
        }
    // Bowyer-Watson.
    const n = pts.length;
    const span = Math.max(x1 - x0, y1 - y0) * 20, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const P = [...pts, [mx - span, my - span], [mx + span, my - span], [mx, my + span]];
    const circ = (a, b, c) => {
        const [ax, ay] = P[a], [bx, by] = P[b], [cx, cy] = P[c];
        const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
        const ux = ((ax * ax + ay * ay) * (by - cy) + (bx * bx + by * by) * (cy - ay) + (cx * cx + cy * cy) * (ay - by)) / d;
        const uy = ((ax * ax + ay * ay) * (cx - bx) + (bx * bx + by * by) * (ax - cx) + (cx * cx + cy * cy) * (bx - ax)) / d;
        return [a, b, c, ux, uy, (ax - ux) ** 2 + (ay - uy) ** 2];
    };
    let tris = [circ(n, n + 1, n + 2)];
    for (let i = 0; i < n; i++) {
        const [px, py] = P[i];
        const bad = [], keep = [];
        for (const t of tris)
            ((px - t[3]) ** 2 + (py - t[4]) ** 2 < t[5] * (1 - 1e-9) ? bad : keep).push(t);
        const edges = new Map();
        for (const t of bad)
            for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
                const k = a < b ? `${a}_${b}` : `${b}_${a}`;
                if (edges.has(k))
                    edges.delete(k);
                else
                    edges.set(k, [a, b]);
            }
        for (const [a, b] of edges.values())
            keep.push(circ(a, b, i));
        tris = keep;
    }
    const out = [];
    for (const [a, b, c] of tris) {
        if (a >= n || b >= n || c >= n)
            continue;
        const g = [(P[a][0] + P[b][0] + P[c][0]) / 3, (P[a][1] + P[b][1] + P[c][1]) / 3];
        if (!inside(g, outer) || holes.some(q => inside(g, q)))
            continue;
        const ccw = (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]) - (P[b][1] - P[a][1]) * (P[c][0] - P[a][0]) > 0;
        out.push(...(ccw ? [a, b, c] : [a, c, b]));
    }
    return { pts, tris: out };
}
