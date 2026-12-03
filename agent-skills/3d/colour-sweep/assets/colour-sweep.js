// Colour Sweep: one product in several colourways, standing in exactly the same place, all but one hidden. On a change
// the next colourway sweeps across the product behind a thin seam of light, in the direction the camera travels.
// It is a wipe, not a fade: each colourway's shaders throw away the pixels on the wrong side of a moving plane, so
// both stay solid. Only the parts the plane is crossing are drawn twice, so a sweep costs close to one product.
// From Chronos · Frozen in Time (src/v2/collection.ts at tag `final`). Three.js r150 or newer.
//
//   import { colourSweep, sweepDirection } from './colour-sweep.js'
//   const sweep = colourSweep([midnight, glacier, verde, sable], { centre: new T.Vector3() })   // before the first frame
//   sweep.show(0)                                     // at rest: one colourway, no wipe
//   sweep.sweep(0, 1, f, dir)                         // mid-change: 0 ahead of the seam, 1 behind it, f from 0 to 1
//
// Every variant must hold its own materials (a colourway set). They may be shared with copies elsewhere in the scene:
// the wipe only acts within `guard` world units of the centre.
import * as T from 'three';

const smooth = (x) => x * x * (3 - 2 * x);

/**
 * colourSweep(variants, options)
 * - variants: Object3D roots, the same product in each colourway, at the same place.
 * - centre: world point the plane is measured from (the product's centre).
 * - reach: how far either side of the centre a sweep starts and ends, in world units. Past the product's widest
 *   point, so the seam enters and leaves off the product (Chronos 2.7 for a watch 2.1 across with its bracelet loop).
 * - guard: the wipe only acts within this distance of the centre (Chronos 5), for materials shared with other copies.
 * - seam: { colour, width, glow } the light on the incoming side of the plane (Chronos warm white, 0.035 units, 1.6).
 * - parts: root => the pieces culled one by one (default its children). A piece wholly on one side of the plane is
 *   drawn only in the colourway it shows there. Call remember() if the product moves or a piece is shown or hidden.
 */
export function colourSweep(variants, { centre = new T.Vector3(), reach = 2.7, guard = 5, seam = {}, parts = (root) => root.children } = {}) {
    const glowPeak = seam.glow ?? 1.6;
    const uniforms = {
        uWipeC: { value: centre.clone() }, uWipeDir: { value: new T.Vector3(1, 0, 0) }, uWipeT: { value: 0 },
        uWipeGlow: { value: 0 }, uWipeGuard: { value: guard }, uWipeWidth: { value: seam.width ?? .035 },
        uWipeColour: { value: new T.Color(...(seam.colour ?? [1, .93, .82])) },
    };
    // -1: the outgoing colourway (keeps what is ahead of the plane), +1: the incoming one (keeps what is behind it),
    // 0: no wipe. One uniform per variant, so the variants' materials must not be shared between them.
    const sides = variants.map(() => ({ value: 0 }));
    const owner = new Map();
    variants.forEach((root, i) => root.traverse((o) => {
        for (const mat of [o.material].flat()) {
            if (!mat) continue;
            if (owner.has(mat)) {
                if (owner.get(mat) !== i) throw Error(`Colour Sweep: material "${mat.name}" is shared by two variants. Give each colourway its own materials.`);
                continue;
            }
            owner.set(mat, i);
            patch(mat, sides[i]);
        }
    }));

    function patch(mat, side) {
        const prev = mat.onBeforeCompile.bind(mat);
        // The key has to be read before onBeforeCompile is replaced: three's default key is the function's source, and
        // every wrapped material would then share one key, and one program (Chronos journal: "a patch layered on another
        // patch needs its own key, or the program without it gets reused").
        const key = mat.customProgramCacheKey();
        mat.onBeforeCompile = (s, r) => {
            prev(s, r);
            Object.assign(s.uniforms, uniforms, { uWipeSide: side });
            s.vertexShader = s.vertexShader
                .replace('#include <common>', '#include <common>\nvarying vec3 vWipeP;')
                .replace('#include <project_vertex>', '#include <project_vertex>\nvWipeP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
            s.fragmentShader = s.fragmentShader
                .replace('#include <common>', `#include <common>
          varying vec3 vWipeP;
          uniform vec3 uWipeC, uWipeDir, uWipeColour; uniform float uWipeT, uWipeGlow, uWipeSide, uWipeGuard, uWipeWidth;
          // Signed distance past the sweep's front: a clean straight edge (a ragged one read as torn paper).
          float wipeS() { return dot(vWipeP - uWipeC, uWipeDir) - uWipeT; }`)
                .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          float wS = 1e3;
          if (uWipeSide != 0. && distance(vWipeP, uWipeC) < uWipeGuard) { wS = wipeS(); if (uWipeSide * wS > 0.) discard; }`)
                .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          if (uWipeSide > 0. && wS < 0.) totalEmissiveRadiance += uWipeColour * (1. - smoothstep(0., uWipeWidth, -wS)) * uWipeGlow;`);
            if (!s.fragmentShader.includes('vWipeP - uWipeC') || !s.fragmentShader.includes('uWipeSide * wS'))
                console.warn(`Colour Sweep: material "${mat.name}" (${mat.type}) has no clipping_planes_fragment chunk, it will not wipe.`);
        };
        mat.customProgramCacheKey = () => key + '|colour-sweep';
        mat.needsUpdate = true;
    }

    // Each piece's bounds and its own visibility (some pieces are hidden by design), measured once: the product stands
    // still while it changes colour. Two bounds per piece. Its world box, tight, for as long as the piece stays where it
    // was measured. And a sphere round its own pivot, for a piece that turns in place (a hand, a wheel): a box measured
    // at ten past ten no longer holds the minute hand at half past.
    let list = [];
    const _m = new T.Matrix4(), _b = new T.Box3(), _v = new T.Vector3();
    function bounds(k) {
        k.updateWorldMatrix(true, true);
        const box = new T.Box3().setFromObject(k), inv = k.matrixWorld.clone().invert(), local = new T.Box3();
        k.traverse((o) => {
            if (!o.geometry) return;
            if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
            local.union(_b.copy(o.geometry.boundingBox).applyMatrix4(_m.multiplyMatrices(inv, o.matrixWorld)));
        });
        let pr = 0;
        if (!local.isEmpty()) for (let i = 0; i < 8; i++) pr = Math.max(pr, _v.set(i & 1 ? local.max.x : local.min.x, i & 2 ? local.max.y : local.min.y, i & 4 ? local.max.z : local.min.z).length());
        return {
            k, own: k.visible, c: box.getCenter(new T.Vector3()), h: box.getSize(new T.Vector3()).multiplyScalar(.5),
            pivot: k.getWorldPosition(new T.Vector3()), pr: pr * k.matrixWorld.getMaxScaleOnAxis(),
            pos: k.position.clone(), quat: k.quaternion.clone(),
        };
    }
    function remember() { list = variants.map((root) => parts(root).map(bounds)); }
    remember();
    /** How far a piece lies past the plane (d) and how far it reaches either side of its centre along the normal (r). */
    function reachOf(p, n, t, c) {
        if (p.k.position.equals(p.pos) && p.k.quaternion.equals(p.quat))
            return { d: _v.copy(p.c).sub(c).dot(n) - t, r: Math.abs(n.x) * p.h.x + Math.abs(n.y) * p.h.y + Math.abs(n.z) * p.h.z };
        return { d: _v.copy(p.pivot).sub(c).dot(n) - t, r: p.pr };
    }

    const state = { a: 0, b: 0, f: 0, sweeping: false, twice: 0 };
    function restore(i) { for (const p of list[i]) p.k.visible = p.own; }

    /** At rest on variant i: it alone is drawn, whole, with no wipe. */
    function show(i) {
        variants.forEach((root, k) => { root.visible = k === i; sides[k].value = 0; restore(k); });
        uniforms.uWipeGlow.value = 0;
        Object.assign(state, { a: i, b: i, f: 0, sweeping: false, twice: 0 });
    }
    /**
     * Mid-change from variant a to variant b. f runs 0 to 1 with the camera's pan, dir is the plane's normal (the way
     * the camera travels, see sweepDirection). cull: false draws both variants whole (the first Chronos version).
     */
    function sweep(a, b, f, dir, { cull = true } = {}) {
        if (f <= .002 || a === b) return show(a);
        if (f >= .998) return show(b);
        uniforms.uWipeDir.value.copy(dir).normalize();
        const t = uniforms.uWipeT.value = -reach + 2 * reach * smooth(f);
        uniforms.uWipeGlow.value = glowPeak * Math.sin(Math.PI * f);
        const n = uniforms.uWipeDir.value, c = uniforms.uWipeC.value;
        let twice = 0;
        variants.forEach((root, k) => {
            const live = k === a || k === b;
            root.visible = live;
            sides[k].value = k === a ? -1 : k === b ? 1 : 0;
            if (!live) return;
            for (const p of list[k]) {
                const { d, r } = reachOf(p, n, t, c);
                // Ahead of the seam the old colourway shows, behind it the new one. A piece the plane crosses shows in both.
                p.k.visible = p.own && (!cull || (k === a ? d > -r : d < r));
                if (k === a && p.own && Math.abs(d) < r) twice++;
            }
        });
        Object.assign(state, { a, b, f, sweeping: true, twice });
    }
    /** The plane right now: a point on it and its normal (for an X-ray, or to project the seam's line). */
    function plane() {
        const n = uniforms.uWipeDir.value.clone();
        return { normal: n, point: uniforms.uWipeC.value.clone().addScaledVector(n, uniforms.uWipeT.value), offset: uniforms.uWipeT.value };
    }
    /** Is this piece crossed by the plane right now (drawn in both colourways)? */
    function crossed(p) { const { d, r } = reachOf(p, uniforms.uWipeDir.value, uniforms.uWipeT.value, uniforms.uWipeC.value); return Math.abs(d) < r; }
    return { show, sweep, plane, remember, crossed, uniforms, sides, get parts() { return list; }, get state() { return { ...state }; }, reach };
}

/**
 * The plane's normal for a pan from one camera rest to the next: the way the camera travels, with the part along the
 * line of sight taken out, so the seam crosses the screen instead of running into it. a and b: { position, target }.
 * Chronos set its three by hand ([1, .15, 0], [-1, -.2, 0], [.6, 0, -1]). Each is within about 20 degrees of this.
 */
export function sweepDirection(a, b) {
    const view = new T.Vector3().addVectors(a.target, b.target).sub(a.position).sub(b.position).normalize();
    const d = new T.Vector3().subVectors(b.position, a.position);
    return d.addScaledVector(view, -d.dot(view)).normalize();
}
