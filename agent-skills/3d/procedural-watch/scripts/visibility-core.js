// The sky visibility bake, shared by Node and the browser (no Node or DOM APIs in here).
// Ported unchanged from Chronos tools/astra-bake-contacts.mjs (tag `final`), so a rebake of unchanged geometry gives
// the same bytes as assets/watch/visibility.json.
//
// For every vertex: how much of the sky its own assembly hides from it. 40 directions spread over the sphere; for each,
// the assembly is drawn into a 256 x 256 depth map seen from that direction, and a vertex facing that way counts as
// blocked by however much nearer geometry sits in front of it. Stored as one byte per vertex (0 to 63).
// Each assembly sees only itself and its permanently attached hardware, so opening the watch never strands a wheel's
// shadow on the mainplate. The finish shader (finish.js ENV_SHADOW) dims the studio's light by it.
import { buildBracelet } from '../assets/watch/bracelet.js';
import { buildCase } from '../assets/watch/case.js';
import { buildMovement } from '../assets/watch/movement.js';

/** Which parts get a bake: the bracelet (both layouts), the case and the plates and bridges of the movement. */
export function bakedParts() {
    return [...buildBracelet(), ...buildBracelet('flat'), ...buildCase(),
        ...buildMovement().parts.filter(p => p.layer === 'bridges' || p.layer === 'plate')]
        // The lower bracelet half is the upper half turned 180 degrees (visibility.js reuses its table), and the crystal
        // and loose screws are too small or too clear to need one.
        .filter(p => !p.name.includes("6 o'clock") && !['crystal', 'backScrews', 'bezelScrews'].includes(p.layer));
}

/** Returns { [part name]: { [finish slot]: Uint8Array, one byte per vertex } }. Slots with nothing blocked are left out. */
export function bakeVisibility(parts = bakedParts(), { size = 256, directions = 40, log = () => {} } = {}) {
    const dot = (x, y, z, v) => x * v[0] + y * v[1] + z * v[2];
    const output = {};
    for (const part of parts) {
        const meshes = part.batch.build(part.name).children;
        const vertices = [], triangles = [];
        let count = 0;
        for (const mesh of meshes) {
            const pos = mesh.geometry.attributes.position, nor = mesh.geometry.attributes.normal;
            vertices.push({ mesh, pos, nor, start: count });
            const idx = mesh.geometry.index.array;
            for (let i = 0; i < idx.length; i++) triangles.push(idx[i] + count);
            count += pos.count;
        }
        const X = new Float32Array(count), Y = new Float32Array(count), Z = new Float32Array(count);
        const blocked = new Float32Array(count), sum = new Float32Array(count);
        for (let k = 0; k < directions; k++) {
            const dy = 1 - 2 * (k + .5) / directions, a = k * 2.3999632297, r = Math.sqrt(1 - dy * dy);
            const direction = [r * Math.cos(a), dy, r * Math.sin(a)];
            const right = [-Math.sin(a), 0, Math.cos(a)], up = [dy * Math.cos(a), -r, dy * Math.sin(a)];
            let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
            for (const { pos, start } of vertices) for (let j = 0; j < pos.count; j++) {
                const i = start + j, x = pos.getX(j), y = pos.getY(j), z = pos.getZ(j);
                X[i] = dot(x, y, z, right); Y[i] = dot(x, y, z, up); Z[i] = dot(x, y, z, direction);
                minX = Math.min(minX, X[i]); maxX = Math.max(maxX, X[i]);
                minY = Math.min(minY, Y[i]); maxY = Math.max(maxY, Y[i]);
            }
            const scale = (size - 3) / Math.max(maxX - minX, maxY - minY, .001);
            for (let i = 0; i < count; i++) { X[i] = (X[i] - minX) * scale + 1; Y[i] = (Y[i] - minY) * scale + 1; }
            const depth = new Float32Array(size * size).fill(-Infinity);
            for (let i = 0; i < triangles.length; i += 3) {
                const ia = triangles[i], ib = triangles[i + 1], ic = triangles[i + 2];
                const x = X[ia], y = Y[ia], bx = X[ib] - x, by = Y[ib] - y, cx = X[ic] - x, cy = Y[ic] - y;
                const det = bx * cy - by * cx;
                if (Math.abs(det) < .0001) continue;
                const x0 = Math.ceil(Math.min(x, X[ib], X[ic])), x1 = Math.floor(Math.max(x, X[ib], X[ic]));
                const y0 = Math.ceil(Math.min(y, Y[ib], Y[ic])), y1 = Math.floor(Math.max(y, Y[ib], Y[ic]));
                for (let py = y0; py <= y1; py++) for (let px = x0; px <= x1; px++) {
                    const b = ((px - x) * cy - (py - y) * cx) / det, c = (bx * (py - y) - by * (px - x)) / det;
                    if (b < 0 || c < 0 || b + c > 1) continue;
                    const index = py * size + px;
                    depth[index] = Math.max(depth[index], Z[ia] + b * (Z[ib] - Z[ia]) + c * (Z[ic] - Z[ia]));
                }
            }
            for (const { pos, nor, start } of vertices) for (let j = 0; j < pos.count; j++) {
                const i = start + j, facing = dot(nor.getX(j), nor.getY(j), nor.getZ(j), direction);
                if (facing < .025) continue;
                sum[i] += facing;
                const dz = depth[Math.round(Y[i]) * size + Math.round(X[i])] - Z[i];
                const bias = .025 + .7 / (scale * Math.max(facing, .13));
                if (dz > bias) blocked[i] += facing * Math.min(1, (dz - bias) / .14) / (1 + dz * dz / 85);
            }
        }
        const slots = {};
        for (const { mesh, pos, start } of vertices) {
            const cooked = new Uint8Array(pos.count);
            for (let j = 0; j < pos.count; j++) cooked[j] = Math.round(63 * Math.min(1, blocked[start + j] / Math.max(.01, sum[start + j])));
            if (cooked.some(n => n > 2)) slots[mesh.userData.slot] = cooked;
        }
        output[part.name] = slots;
        log(`${part.name}: ${count} vertices`);
    }
    return output;
}
