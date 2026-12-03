import * as THREE from 'three';
function hash2D(ix, iy, period, seed) {
    const wx = ((ix % period) + period) % period;
    const wy = ((iy % period) + period) % period;
    // Integer-only hash (Math.imul). The float version overflowed 2^53 and was a third slower to bake.
    let n = (Math.imul(wx, 374761393) + Math.imul(wy, 668265263) + Math.imul(seed, 1442695041)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
function periodicNoise(u, v, freq, seed) {
    const x = u * freq;
    const y = v * freq;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const fx = x - ix;
    const fy = y - iy;
    const sx = fx * fx * (3 - 2 * fx);
    const sy = fy * fy * (3 - 2 * fy);
    const n00 = hash2D(ix, iy, freq, seed);
    const n10 = hash2D(ix + 1, iy, freq, seed);
    const n01 = hash2D(ix, iy + 1, freq, seed);
    const n11 = hash2D(ix + 1, iy + 1, freq, seed);
    const nx0 = n00 + (n10 - n00) * sx;
    const nx1 = n01 + (n11 - n01) * sx;
    return nx0 + (nx1 - nx0) * sy;
}
/**
 * Pure data bake of the Venetian plaster (no THREE, no DOM), so the same function runs on the
 * main thread at 1024 for the first frame and inside a Worker at 2048 for the sharp upgrade.
 * Uses only hash2D, periodicNoise and Math, because the Worker is built from their source text.
 */
export function bakePlasterFields(size) {
    const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
    const heightField = new Float32Array(size * size);
    const trowelField = new Float32Array(size * size);
    // Pixel-scale terms (grain hash, mineral pores) are keyed to the 1024 grid so a 2048 bake shows
    // the same plaster at twice the sharpness instead of a finer, different-looking grain.
    const px = size / 1024;
    for (let y = 0; y < size; y++) {
        const v = y / size;
        for (let x = 0; x < size; x++) {
            const u = x / size;
            // Non-periodic-looking domain-warped Venetian Marmorino trowel undulations (coprime frequencies, zero sine grid)
            const warpX = (periodicNoise(u, v, 3, 11) - 0.5) * 0.24 +
                (periodicNoise(u, v, 7, 23) - 0.5) * 0.11;
            const warpY = (periodicNoise(u, v, 3, 37) - 0.5) * 0.24 +
                (periodicNoise(u, v, 7, 53) - 0.5) * 0.11;
            const wu = u + warpX;
            const wv = v + warpY;
            // Soft hand-burnished lime plaster trowel passes
            const ridgeA = 1.0 - Math.abs(2.0 * periodicNoise(wu, wv, 5, 61) - 1.0);
            const ridgeB = 1.0 - Math.abs(2.0 * periodicNoise(wu * 1.0 + 0.17, wv * 1.0 + 0.31, 11, 79) - 1.0);
            const trowelSheen = ridgeA * 0.58 + ridgeB * 0.42;
            // Multi-octave mineral limestone body + fine crushed-marble micro-grain
            const broad = periodicNoise(wu, wv, 9, 89) * 0.30 +
                periodicNoise(u, v, 19, 103) * 0.24;
            const medium = periodicNoise(u, v, 41, 127) * 0.20 +
                periodicNoise(u, v, 83, 151) * 0.16;
            const fineSand = periodicNoise(u, v, 167, 179) * 0.14 +
                periodicNoise(u, v, 331, 199) * 0.11 +
                periodicNoise(u, v, 1024, 223) * 0.075;
            // Delicate microscopic slaked-lime mineral pores (soft-edged at 2048, one 1024 texel wide)
            const pitRaw = periodicNoise(u, v, 1024, 257);
            const pit = pitRaw > 0.986 ? -0.15 * ((pitRaw - 0.986) / 0.014) : 0.0;
            const h = trowelSheen * 0.22 + broad + medium + fineSand + pit;
            const idx = y * size + x;
            heightField[idx] = h;
            trowelField[idx] = trowelSheen;
        }
    }
    const normalData = new Uint8Array(size * size * 4);
    const roughData = new Uint8Array(size * size * 4);
    const albedoData = new Uint8Array(size * size * 4);
    // Height differences shrink with texel size, so scale the slope to keep the same relief at 2048
    const normalStrength = 2.15 * px;
    for (let y = 0; y < size; y++) {
        const ym = (y - 1 + size) % size;
        const yp = (y + 1) % size;
        for (let x = 0; x < size; x++) {
            const xm = (x - 1 + size) % size;
            const xp = (x + 1) % size;
            const idx = y * size + x;
            const hL = heightField[y * size + xm];
            const hR = heightField[y * size + xp];
            const hD = heightField[ym * size + x];
            const hU = heightField[yp * size + x];
            const dx = (hL - hR) * normalStrength;
            const dy = (hD - hU) * normalStrength;
            const dz = 1.0;
            const invLen = 1.0 / Math.sqrt(dx * dx + dy * dy + dz * dz);
            const off = idx * 4;
            normalData[off] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
            normalData[off + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
            normalData[off + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
            normalData[off + 3] = 255;
            // Burnished lime trowel swells have subtle satin sheen; mineral pores stay velvety matte
            const hVal = heightField[idx];
            const tr = trowelField[idx];
            const rough = clamp(0.92 - tr * 0.20 - (hVal - 0.55) * 0.14, 0.56, 0.96);
            const rByte = Math.round(rough * 255);
            roughData[off] = rByte;
            roughData[off + 1] = rByte;
            roughData[off + 2] = rByte;
            roughData[off + 3] = 255;
            // Subtle warm mineral limestone variation
            const tone = clamp(0.94 + (hVal - 0.56) * 0.10 + (tr - 0.5) * 0.03, 0.85, 1.0);
            albedoData[off] = Math.round(248 * tone);
            albedoData[off + 1] = Math.round(241 * tone);
            albedoData[off + 2] = Math.round(231 * tone);
            albedoData[off + 3] = 255;
        }
    }
    return { size, normalData, roughData, albedoData };
}
function configureMap(data, w, h, repX, repY, isColor, maxAnisotropy) {
    const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = maxAnisotropy;
    tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.needsUpdate = true;
    return tex;
}
/** Wraps baked plaster fields as the three maps, at the same 4 x 3 repeat whatever the bake size. */
export function plasterMapsFromFields(fields, maxAnisotropy) {
    const s = fields.size;
    return {
        normalMap: configureMap(fields.normalData, s, s, 4, 3, false, maxAnisotropy),
        roughnessMap: configureMap(fields.roughData, s, s, 4, 3, false, maxAnisotropy),
        albedoMap: configureMap(fields.albedoData, s, s, 4, 3, true, maxAnisotropy),
    };
}
export function createPlasterAndBrassTextures(maxAnisotropy = 8) {
    // 1024 on the main thread (about 0.3 s) so the first frame is already plaster; 2048 follows from a Worker
    const plaster = plasterMapsFromFields(bakePlasterFields(1024), maxAnisotropy);
    // Lathe-turned brushed solid brass micro-grooves (horizontal circumferential lathe bands)
    const bSize = 256;
    const brassRough = new Uint8Array(bSize * bSize * 4);
    const brassBump = new Uint8Array(bSize * bSize * 4);
    for (let y = 0; y < bSize; y++) {
        const v = y / bSize;
        const latheGroove = Math.sin(v * Math.PI * 120.0) * 0.35 +
            Math.sin(v * Math.PI * 290.0 + 1.1) * 0.25 +
            periodicNoise(0.25, v, 64, 307) * 0.4;
        for (let x = 0; x < bSize; x++) {
            const u = x / bSize;
            const microBrush = periodicNoise(u, v, 32, 331) * 0.22 + hash2D(x, y, bSize, 359) * 0.08;
            const val = THREE.MathUtils.clamp(0.5 + latheGroove * 0.32 + (microBrush - 0.15), 0.05, 0.95);
            const roughByte = Math.round(THREE.MathUtils.lerp(42, 86, val));
            const bumpByte = Math.round(val * 255);
            const off = (y * bSize + x) * 4;
            brassRough[off] = roughByte;
            brassRough[off + 1] = roughByte;
            brassRough[off + 2] = roughByte;
            brassRough[off + 3] = 255;
            brassBump[off] = bumpByte;
            brassBump[off + 1] = bumpByte;
            brassBump[off + 2] = bumpByte;
            brassBump[off + 3] = 255;
        }
    }
    const brassRoughnessMap = configureMap(brassRough, bSize, bSize, 2, 3, false, maxAnisotropy);
    const brassBumpMap = configureMap(brassBump, bSize, bSize, 2, 3, false, maxAnisotropy);
    return {
        normalMap: plaster.normalMap,
        roughnessMap: plaster.roughnessMap,
        albedoMap: plaster.albedoMap,
        brassRoughnessMap,
        brassBumpMap,
    };
}
/**
 * Bakes the plaster at `size` in a Worker built from the bake functions' own source, then hands
 * the fields back with zero-copy transfer. If Workers are unavailable the 1024 bake simply stays.
 */
export function startHiResPlasterBake(size, onReady) {
    try {
        const src = `${hash2D.toString()}\n${periodicNoise.toString()}\n${bakePlasterFields.toString()}\n` +
            `self.onmessage = (e) => { const f = bakePlasterFields(e.data.size); ` +
            `self.postMessage(f, [f.normalData.buffer, f.roughData.buffer, f.albedoData.buffer]); };`;
        const url = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
        const worker = new Worker(url);
        const done = () => {
            worker.terminate();
            URL.revokeObjectURL(url);
        };
        worker.onmessage = (e) => {
            done();
            onReady(e.data);
        };
        worker.onerror = () => done();
        worker.postMessage({ size });
    }
    catch {
        // Keep the 1024 plaster
    }
}
