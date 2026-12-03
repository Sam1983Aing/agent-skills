// A periodic tile of punched, overlapping swirls. RG stores the tool's radial direction,
// B the height of the recut shoulder, A the local finish. Mips average unresolved cuts.
import * as T from 'three';
let perlage;
export function perlageMap() {
    if (perlage)
        return perlage;
    const size = 512, cells = 8, data = new Uint8Array(size * size * 4);
    const rand = (x, y) => {
        const n = Math.sin((x & 7) * 78.233 + (y & 7) * 41.17) * 43758.5453;
        return n - Math.floor(n);
    };
    for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
            const u = (x + .5) * cells / size, v = (y + .5) * cells / size;
            let dx = 0, dy = 0, radius = 1, offset = 0;
            for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++) {
                const row = u - .5 * (j & 1);
                for (let i = Math.floor(row) - 1; i <= Math.floor(row) + 1; i++) {
                    const a = row - i - .14 * rand(i, j), b = v - j - .12 * rand(j, i);
                    const r = Math.hypot(a, b);
                    if (r > 1.22)
                        continue;
                    dx = a / Math.max(.001, r);
                    dy = b / Math.max(.001, r);
                    radius = r;
                    offset = rand(i, j);
                }
            }
            const cut = Math.sin(radius * 117 + 1.8 * Math.sin(radius * 31 + offset * 6));
            const k = 4 * (y * size + x);
            data[k] = 128 + dx * 126;
            data[k + 1] = 128 + dy * 126;
            data[k + 2] = 42 + 88 * radius / 1.22 + 35 * cut;
            data[k + 3] = 105 + 36 * offset + 30 * cut;
        }
    perlage = new T.DataTexture(data, size, size);
    perlage.wrapS = perlage.wrapT = T.RepeatWrapping;
    perlage.generateMipmaps = true;
    perlage.magFilter = T.LinearFilter;
    perlage.minFilter = T.LinearMipmapLinearFilter;
    perlage.anisotropy = 4;
    perlage.needsUpdate = true;
    return perlage;
}
