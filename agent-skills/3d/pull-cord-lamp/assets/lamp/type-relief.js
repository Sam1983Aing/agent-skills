import * as THREE from 'three';
function signedArea(pts) {
    let area = 0;
    for (let i = 0; i < pts.length; i++) {
        const [x1, y1] = pts[i];
        const [x2, y2] = pts[(i + 1) % pts.length];
        area += x1 * y2 - x2 * y1;
    }
    return area * 0.5;
}
function sanitizeLoop(rawPts, minEdge = 0.012, wantCCW = true) {
    const filtered = [];
    for (let i = 0; i < rawPts.length; i++) {
        const p = rawPts[i];
        if (filtered.length === 0) {
            filtered.push(p);
        }
        else {
            const prev = filtered[filtered.length - 1];
            if (Math.hypot(p[0] - prev[0], p[1] - prev[1]) >= minEdge) {
                filtered.push(p);
            }
        }
    }
    while (filtered.length > 3 &&
        Math.hypot(filtered[filtered.length - 1][0] - filtered[0][0], filtered[filtered.length - 1][1] - filtered[0][1]) < minEdge) {
        filtered.pop();
    }
    const isCCW = signedArea(filtered) > 0;
    if (isCCW !== wantCCW) {
        filtered.reverse();
    }
    return filtered;
}
function shapeFromLoops(outerRaw, holesRaw = [], minEdge = 0.012) {
    const outer = sanitizeLoop(outerRaw, minEdge, true);
    const shape = new THREE.Shape();
    shape.moveTo(outer[0][0], outer[0][1]);
    for (let i = 1; i < outer.length; i++) {
        shape.lineTo(outer[i][0], outer[i][1]);
    }
    shape.closePath();
    for (const hRaw of holesRaw) {
        const h = sanitizeLoop(hRaw, minEdge, false);
        const path = new THREE.Path();
        path.moveTo(h[0][0], h[0][1]);
        for (let i = 1; i < h.length; i++) {
            path.lineTo(h[i][0], h[i][1]);
        }
        path.closePath();
        shape.holes.push(path);
    }
    return shape;
}
function sampleArc(cx, cy, rx, ry, a0, a1, steps) {
    const pts = [];
    // Twice the authored samples so S, G, P and R bowls stay round at 2x (3d-high-poly-models)
    const n = steps * 2;
    for (let i = 0; i <= n; i++) {
        const t = i / n;
        const a = a0 + (a1 - a0) * t;
        pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
    }
    return pts;
}
function buildGlyphI() {
    const W = 0.235;
    return {
        width: W,
        shape: shapeFromLoops([
            [0, 0],
            [W, 0],
            [W, 1],
            [0, 1],
        ]),
    };
}
function buildGlyphL() {
    const W = 0.64;
    const t = 0.228;
    const b = 0.205;
    return {
        width: W,
        shape: shapeFromLoops([
            [0, 0],
            [W, 0],
            [W, b],
            [t, b],
            [t, 1],
            [0, 1],
        ]),
    };
}
function buildGlyphT() {
    const W = 0.75;
    const t = 0.228;
    const b = 0.205;
    const xL = (W - t) * 0.5;
    const xR = (W + t) * 0.5;
    return {
        width: W,
        shape: shapeFromLoops([
            [xL, 0],
            [xR, 0],
            [xR, 1 - b],
            [W, 1 - b],
            [W, 1],
            [0, 1],
            [0, 1 - b],
            [xL, 1 - b],
        ]),
    };
}
function buildGlyphH() {
    const W = 0.79;
    const t = 0.228;
    const b = 0.202;
    const yB = 0.505 - b * 0.5;
    const yT = 0.505 + b * 0.5;
    const x1 = t;
    const x2 = W - t;
    return {
        width: W,
        shape: shapeFromLoops([
            [0, 0],
            [x1, 0],
            [x1, yB],
            [x2, yB],
            [x2, 0],
            [W, 0],
            [W, 1],
            [x2, 1],
            [x2, yT],
            [x1, yT],
            [x1, 1],
            [0, 1],
        ]),
    };
}
function buildGlyphE() {
    const W = 0.69;
    const t = 0.225;
    const b = 0.198;
    const bm = 0.188;
    const Wm = 0.61;
    const y1 = b;
    const y2 = 0.505 - bm * 0.5;
    const y3 = 0.505 + bm * 0.5;
    const y4 = 1 - b;
    return {
        width: W,
        shape: shapeFromLoops([
            [0, 0],
            [W, 0],
            [W, y1],
            [t, y1],
            [t, y2],
            [Wm, y2],
            [Wm, y3],
            [t, y3],
            [t, y4],
            [W, y4],
            [W, 1],
            [0, 1],
        ]),
    };
}
function buildGlyphA() {
    const W = 0.88;
    const outer = [
        [0, 0],
        [0.232, 0],
        [0.284, 0.192],
        [0.596, 0.192],
        [0.648, 0],
        [W, 0],
        [0.568, 1.0],
        [0.312, 1.0],
    ];
    const hole = [
        [0.334, 0.378],
        [0.408, 0.695],
        [0.472, 0.695],
        [0.546, 0.378],
    ];
    return {
        width: W,
        shape: shapeFromLoops(outer, [hole]),
    };
}
function buildGlyphM() {
    const W = 0.98;
    const outer = [
        [0, 0],
        [0.212, 0],
        [0.212, 0.59],
        [0.262, 0.59],
        [0.406, 0],
        [0.574, 0],
        [0.718, 0.59],
        [0.768, 0.59],
        [0.768, 0],
        [W, 0],
        [W, 1],
        [0.684, 1],
        [0.525, 0.355],
        [0.455, 0.355],
        [0.296, 1],
        [0, 1],
    ];
    return {
        width: W,
        shape: shapeFromLoops(outer),
    };
}
function buildGlyphP() {
    const W = 0.745;
    const t = 0.226;
    const cx = 0.425;
    const cy = 0.68;
    const rOut = 0.32;
    const outer = [
        [0, 0],
        [t, 0],
        [t, 0.36],
        ...sampleArc(cx, cy, rOut, rOut, -Math.PI * 0.5, Math.PI * 0.5, 22),
        [0, 1.0],
    ];
    const hole = [
        [t, 0.546],
        ...sampleArc(0.41, cy, 0.134, 0.134, -Math.PI * 0.5, Math.PI * 0.5, 16),
        [t, 0.814],
    ];
    return {
        width: W,
        shape: shapeFromLoops(outer, [hole]),
    };
}
function buildGlyphR() {
    const W = 0.775;
    const t = 0.226;
    const cx = 0.43;
    const cy = 0.69;
    const rOut = 0.31;
    const joinAngle = -1.02;
    const outer = [
        [0, 0],
        [t, 0],
        [t, 0.38],
        [0.376, 0.38],
        [0.535, 0],
        [W, 0],
        ...sampleArc(cx, cy, rOut, rOut, joinAngle, Math.PI * 0.5, 20),
        [0, 1.0],
    ];
    const hole = [
        [t, 0.56],
        ...sampleArc(0.415, cy, 0.13, 0.13, -Math.PI * 0.5, Math.PI * 0.5, 16),
        [t, 0.82],
    ];
    return {
        width: W,
        shape: shapeFromLoops(outer, [hole]),
    };
}
function buildGlyphG() {
    const W = 0.82;
    const cx = 0.41;
    const rxOut = 0.41;
    const ryOut = 0.398;
    const rxIn = 0.188;
    const ryIn = 0.204;
    const yTop = 0.62;
    const yBot = 0.38;
    const outerPts = [
        ...sampleArc(cx, yBot, rxOut, ryOut, -Math.PI * 0.5, 0, 12),
        [W, 0.53],
        [0.425, 0.53],
        [0.425, 0.348],
        ...sampleArc(cx, yBot, rxIn, ryIn, -0.16, -Math.PI, 14),
        ...sampleArc(cx, yTop, rxIn, ryIn, Math.PI, 0.36, 14),
        ...sampleArc(cx, yTop, rxOut, ryOut, 0.38, Math.PI, 14),
        ...sampleArc(cx, yBot, rxOut, ryOut, Math.PI, Math.PI * 1.5, 12),
    ];
    return {
        width: W,
        shape: shapeFromLoops(outerPts, [], 0.012),
    };
}
function cubicPoint(p0, p1, p2, p3, t) {
    const u = 1 - t;
    const b0 = u * u * u;
    const b1 = 3 * u * u * t;
    const b2 = 3 * u * t * t;
    const b3 = t * t * t;
    return [
        b0 * p0[0] + b1 * p1[0] + b2 * p2[0] + b3 * p3[0],
        b0 * p0[1] + b1 * p1[1] + b2 * p2[1] + b3 * p3[1],
    ];
}
function buildGlyphS() {
    const W = 0.745;
    // Smooth C1 grotesk S centerline: upper elliptical dome -> diagonal Bezier -> lower elliptical bowl
    const cx1 = 0.368;
    const cy1 = 0.736;
    const rx1 = 0.232;
    const ry1 = 0.18;
    const a1Start = 0.18;
    const a1End = 3.44;
    const cx2 = 0.376;
    const cy2 = 0.268;
    const rx2 = 0.252;
    const ry2 = 0.184;
    const a2Start = 0.28;
    const a2End = -3.32;
    const spine = [];
    const topArc = sampleArc(cx1, cy1, rx1, ry1, a1Start, a1End, 22);
    for (const p of topArc)
        spine.push(p);
    const b0 = topArc[topArc.length - 1];
    const t1x = -rx1 * Math.sin(a1End);
    const t1y = ry1 * Math.cos(a1End);
    const t1Len = Math.hypot(t1x, t1y);
    const botArc = sampleArc(cx2, cy2, rx2, ry2, a2Start, a2End, 24);
    const b3 = botArc[0];
    const t2x = rx2 * Math.sin(a2Start);
    const t2y = -ry2 * Math.cos(a2Start);
    const t2Len = Math.hypot(t2x, t2y);
    const handle = 0.165;
    const b1 = [b0[0] + (t1x / t1Len) * handle, b0[1] + (t1y / t1Len) * handle];
    const b2 = [b3[0] - (t2x / t2Len) * handle, b3[1] - (t2y / t2Len) * handle];
    const diagSteps = 14;
    for (let i = 1; i < diagSteps; i++) {
        spine.push(cubicPoint(b0, b1, b2, b3, i / diagSteps));
    }
    for (const p of botArc)
        spine.push(p);
    const rightSide = [];
    const leftSide = [];
    for (let i = 0; i < spine.length; i++) {
        const pPrev = spine[Math.max(0, i - 1)];
        const pNext = spine[Math.min(spine.length - 1, i + 1)];
        const dx = pNext[0] - pPrev[0];
        const dy = pNext[1] - pPrev[1];
        const len = Math.hypot(dx, dy) || 1;
        const tx = dx / len;
        const ty = dy / len;
        const nxLeft = -ty;
        const nyLeft = tx;
        // Subtle optical stroke modulation: 0.101 at horizontal crowns, 0.107 along spine & vertical curves
        const horizFactor = Math.abs(tx);
        const halfW = 0.107 - 0.007 * horizFactor * horizFactor;
        rightSide.push([spine[i][0] - nxLeft * halfW, spine[i][1] - nyLeft * halfW]);
        leftSide.push([spine[i][0] + nxLeft * halfW, spine[i][1] + nyLeft * halfW]);
    }
    const loop = [...rightSide, ...leftSide.reverse()];
    return {
        width: W,
        shape: shapeFromLoops(loop, [], 0.012),
    };
}
function getGlyphRegistry() {
    return {
        I: buildGlyphI(),
        L: buildGlyphL(),
        T: buildGlyphT(),
        H: buildGlyphH(),
        E: buildGlyphE(),
        A: buildGlyphA(),
        M: buildGlyphM(),
        P: buildGlyphP(),
        R: buildGlyphR(),
        G: buildGlyphG(),
        S: buildGlyphS(),
    };
}
const KERN_PAIRS = {
    LI: 0.01,
    IG: -0.01,
    GH: -0.01,
    HT: -0.025,
    SH: -0.008,
    HA: -0.032,
    AP: -0.028,
    PE: -0.022,
    ES: -0.012,
    MA: -0.028,
    AT: -0.068,
    TT: -0.052,
    TE: -0.028,
    ER: -0.006,
};
/** The letters drawn by hand for Atelier Lux. Any other letter needs a three.js Font (opts.font). */
export const HAND_GLYPHS = 'ILTHEAMPRGS';

/**
 * Extruded plaster letters standing 0.45 units proud of the wall, one row per word, centred on
 * x = -0.24 (the cord hangs to the right). The rows sit 1.2 units apart around y = -0.18.
 *   words  ['LIGHT', 'SHAPES', 'MATTER'] by default. Upper case.
 *   font   a three.js Font (FontLoader). Without one only HAND_GLYPHS can be drawn.
 *   fontScale  em to letter height for a font (1.38 brings a typical cap height to the hand glyphs' 0.96)
 */
export function createMonumentalWallTypography(material, opts = {}) {
    const registry = getGlyphRegistry();
    const geometryCache = new Map();
    const font = opts.font ?? null;
    const fontScale = opts.fontScale ?? 1.38;
    const rowsText = opts.words ?? ['LIGHT', 'SHAPES', 'MATTER'];
    const words = rowsText.map((text, i) => ({ text, y: -0.18 + ((rowsText.length - 1) / 2 - i) * 1.2 }));
    // A glyph from the hand-drawn set, or from the font scaled to the same cap height
    const glyphFor = (ch) => {
        if (!font && registry[ch])
            return registry[ch];
        if (font) {
            const g = font.data.glyphs[ch];
            if (!g)
                throw new Error(`The font has no glyph for: ${ch}`);
            const shapes = font.generateShapes(ch, fontScale);
            return { shape: shapes, width: ((g.ha ?? 0) / font.data.resolution) * fontScale };
        }
        throw new Error(`No hand-drawn glyph for "${ch}". Pass opts.font (a three.js Font) or use only ${HAND_GLYPHS}`);
    };
    // Letter scale: 0.96 world units tall, protruding 0.45 world units out from z = 0
    const letterScale = 0.96;
    const baseTracking = 0.095; // Tight architectural display tracking (-0.04em feel)
    const extrudeSettings = {
        depth: 0.464,
        bevelEnabled: true,
        // A wider rounded arris catches a continuous line of lamplight (3d-high-poly-models). The
        // negative offset insets the front face, so the outline still grows only 0.013 and the TT,
        // AT kerning keeps the same gaps.
        bevelThickness: 0.03,
        bevelSize: 0.024,
        bevelOffset: -0.011,
        bevelSegments: 6,
        curveSegments: 16,
    };
    const getLetterGeometry = (ch) => {
        const cached = geometryCache.get(ch);
        if (cached)
            return cached;
        const def = glyphFor(ch);
        const geom = new THREE.ExtrudeGeometry(def.shape, extrudeSettings);
        geom.scale(letterScale, letterScale, 1.0);
        geom.computeVertexNormals();
        geometryCache.set(ch, geom);
        return geom;
    };
    const group = new THREE.Group();
    // Shift slightly left (-0.24) of geometric 0 so center-stage typography and right-side pull-cord balance harmoniously
    group.position.set(-0.24, 0, 0);
    const letterMeshes = [];
    for (const row of words) {
        const chars = row.text.split('');
        const xOffsets = [];
        let cursor = 0;
        for (let i = 0; i < chars.length; i++) {
            const ch = chars[i];
            if (ch === ' ') {
                xOffsets.push(cursor);
                cursor += 0.42 * letterScale;
                continue;
            }
            const def = glyphFor(ch);
            xOffsets.push(cursor);
            cursor += def.width * letterScale;
            if (i < chars.length - 1) {
                const pair = ch + chars[i + 1];
                const kern = (KERN_PAIRS[pair] ?? 0) * letterScale;
                cursor += baseTracking * letterScale + kern;
            }
        }
        const totalWidth = cursor;
        const startX = -totalWidth * 0.5;
        for (let i = 0; i < chars.length; i++) {
            const ch = chars[i];
            if (ch === ' ')
                continue;
            const worldX = startX + xOffsets[i];
            const worldY = row.y - letterScale * 0.5;
            const geom = getLetterGeometry(ch).clone();
            // Map UVs continuously in world space to match the 36 x 24 Venetian plaster wall 1:1
            const uvAttr = geom.attributes.uv;
            if (uvAttr) {
                for (let k = 0; k < uvAttr.count; k++) {
                    const uWorld = (uvAttr.getX(k) * letterScale + worldX) / 36.0 + 0.5;
                    const vWorld = (uvAttr.getY(k) * letterScale + worldY) / 24.0 + 0.5;
                    uvAttr.setXY(k, uWorld, vWorld);
                }
                uvAttr.needsUpdate = true;
            }
            const mesh = new THREE.Mesh(geom, material);
            // Recessed -0.032 into z=0 wall so back seam is watertight and front bevel reaches z = +0.450
            mesh.position.set(worldX, worldY, -0.032);
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            group.add(mesh);
            letterMeshes.push(mesh);
        }
    }
    return { group, letterMeshes };
}
