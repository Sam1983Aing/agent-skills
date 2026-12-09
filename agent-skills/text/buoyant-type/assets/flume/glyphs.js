// Buoyant Type: the letters, their hull paint, the spar buoy and the bubbles (from Pelagic Lab v8,
// buoyantGlyphs.ts). The seven hand-drawn glyphs spell BUOYANT. Any other letter needs a three.js Font.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
const GLYPH_HEIGHT = 1.84;
const HALF_H = GLYPH_HEIGHT * 0.5; // 0.92
// v5: 0.5 deep (was 0.62). Less side wall shows at the ends of the word, so neighbours no longer overlap
const EXTRUDE_DEPTH = 0.5;
/** The letters drawn by hand for Pelagic Lab. Anything else is built from a three.js Font. */
export const HAND_GLYPHS = 'BUOYANT';
function buildLetterShape(char) {
    const s = new THREE.Shape();
    switch (char) {
        case 'B': {
            const w = 1.06;
            // Outer contour CCW
            s.moveTo(-0.52, -HALF_H);
            s.lineTo(0.05, -HALF_H);
            s.absarc(0.05, -0.45, 0.47, -Math.PI * 0.5, Math.PI * 0.35, false);
            s.lineTo(0.19, 0.02);
            s.absarc(0.01, 0.47, 0.45, -Math.PI * 0.34, Math.PI * 0.5, false);
            s.lineTo(-0.52, HALF_H);
            s.closePath();
            // Upper counter hole CW
            const hUp = new THREE.Path();
            hUp.moveTo(-0.20, 0.65);
            hUp.lineTo(-0.02, 0.65);
            hUp.absarc(-0.02, 0.40, 0.25, Math.PI * 0.5, -Math.PI * 0.5, true);
            hUp.lineTo(-0.20, 0.15);
            hUp.closePath();
            s.holes.push(hUp);
            // Lower counter hole CW
            const hLow = new THREE.Path();
            hLow.moveTo(-0.20, -0.13);
            hLow.lineTo(0.01, -0.13);
            hLow.absarc(0.01, -0.39, 0.26, Math.PI * 0.5, -Math.PI * 0.5, true);
            hLow.lineTo(-0.20, -0.65);
            hLow.closePath();
            s.holes.push(hLow);
            return { shape: s, width: w };
        }
        case 'U': {
            const w = 1.04;
            const rOut = 0.52;
            const rIn = 0.20;
            const arcY = -HALF_H + rOut; // -0.40
            s.moveTo(-rOut, HALF_H);
            s.lineTo(-rOut, arcY);
            s.absarc(0, arcY, rOut, Math.PI, Math.PI * 2, false);
            s.lineTo(rOut, HALF_H);
            s.lineTo(rIn, HALF_H);
            s.lineTo(rIn, arcY);
            s.absarc(0, arcY, rIn, Math.PI * 2, Math.PI, true);
            s.lineTo(-rIn, HALF_H);
            s.closePath();
            return { shape: s, width: w };
        }
        case 'O': {
            const w = 1.08;
            const rOut = 0.54;
            const rIn = 0.22;
            const cy = HALF_H - rOut; // 0.38
            s.moveTo(-rOut, cy);
            s.lineTo(-rOut, -cy);
            s.absarc(0, -cy, rOut, Math.PI, Math.PI * 2, false);
            s.lineTo(rOut, cy);
            s.absarc(0, cy, rOut, 0, Math.PI, false);
            s.closePath();
            const hole = new THREE.Path();
            hole.moveTo(-rIn, cy);
            hole.absarc(0, cy, rIn, Math.PI, 0, true);
            hole.lineTo(rIn, -cy);
            hole.absarc(0, -cy, rIn, Math.PI * 2, Math.PI, true);
            hole.closePath();
            s.holes.push(hole);
            return { shape: s, width: w };
        }
        case 'Y': {
            const w = 1.06;
            s.moveTo(-0.165, -HALF_H);
            s.lineTo(0.165, -HALF_H);
            s.lineTo(0.165, -0.08);
            s.lineTo(0.53, HALF_H);
            s.lineTo(0.175, HALF_H);
            s.lineTo(0.0, 0.26);
            s.lineTo(-0.175, HALF_H);
            s.lineTo(-0.53, HALF_H);
            s.lineTo(-0.165, -0.08);
            s.closePath();
            return { shape: s, width: w };
        }
        case 'A': {
            const w = 1.14;
            s.moveTo(-0.57, -HALF_H);
            s.lineTo(-0.235, -HALF_H);
            s.lineTo(-0.15, -0.50);
            s.lineTo(0.15, -0.50);
            s.lineTo(0.235, -HALF_H);
            s.lineTo(0.57, -HALF_H);
            s.lineTo(0.19, HALF_H);
            s.lineTo(-0.19, HALF_H);
            s.closePath();
            const hole = new THREE.Path();
            hole.moveTo(0.0, 0.25);
            hole.lineTo(0.095, -0.21);
            hole.lineTo(-0.095, -0.21);
            hole.closePath();
            s.holes.push(hole);
            return { shape: s, width: w };
        }
        case 'N': {
            const w = 1.06;
            s.moveTo(-0.53, -HALF_H);
            s.lineTo(-0.21, -HALF_H);
            s.lineTo(-0.21, 0.30);
            s.lineTo(0.19, -HALF_H);
            s.lineTo(0.53, -HALF_H);
            s.lineTo(0.53, HALF_H);
            s.lineTo(0.21, HALF_H);
            s.lineTo(0.21, -0.30);
            s.lineTo(-0.19, HALF_H);
            s.lineTo(-0.53, HALF_H);
            s.closePath();
            return { shape: s, width: w };
        }
        case 'T':
        default: {
            const w = 1.02;
            s.moveTo(-0.165, -HALF_H);
            s.lineTo(0.165, -HALF_H);
            s.lineTo(0.165, 0.59);
            s.lineTo(0.51, 0.59);
            s.lineTo(0.51, HALF_H);
            s.lineTo(-0.51, HALF_H);
            s.lineTo(-0.51, 0.59);
            s.lineTo(-0.165, 0.59);
            s.closePath();
            return { shape: s, width: w };
        }
    }
}
/** Hull paint, sRGB. Slate above the line, graded from the waterline up to the crown, orange below it. */
export const PAINT = { line: '#181D22', crown: '#2A333B', below: '#FF4F17', stripe: '#F4F7FA' };
export function createHullMaterial(water, paint = {}) {
    const p = { ...PAINT, ...paint };
    const paintUniforms = {
        uPaintLine: { value: new THREE.Color(p.line) },
        uPaintCrown: { value: new THREE.Color(p.crown) },
        uPaintBelow: { value: new THREE.Color(p.below) },
        uPaintStripe: { value: new THREE.Color(p.stripe) },
    };
    // v4: a painted hull has a lacquer coat. The clearcoat gives the slate faces and their bevels
    // a crisp second highlight above the water, so the dry half no longer reads as flat plastic.
    const mat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.34,
        metalness: 0.04,
        envMapIntensity: 0.72,
        clearcoat: 0.6,
        clearcoatRoughness: 0.2,
    });
    mat.customProgramCacheKey = () => 'buoyant-type-hull';
    mat.userData.paint = paintUniforms;
    mat.onBeforeCompile = (shader) => {
        shader.uniforms.uWaveTex = water.uWaveTex;
        shader.uniforms.uFlumeHalfWidth = water.uFlumeHalfWidth;
        shader.uniforms.uBaseWaterY = water.uBaseWaterY;
        Object.assign(shader.uniforms, paintUniforms);
        shader.vertexShader = shader.vertexShader
            .replace('#include <common>', `#include <common>
        varying vec3 vLocalPos;
        varying vec3 vLocalNorm;
        varying vec3 vWaterWorld;`)
            .replace('#include <begin_vertex>', `#include <begin_vertex>
        vLocalPos = position;
        vLocalNorm = normalize(normal);
        vWaterWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
        shader.fragmentShader = shader.fragmentShader
            .replace('#include <common>', `#include <common>
        varying vec3 vLocalPos;
        varying vec3 vLocalNorm;
        varying vec3 vWaterWorld;
        uniform sampler2D uWaveTex;
        uniform float uFlumeHalfWidth;
        uniform float uBaseWaterY;
        uniform vec3 uPaintLine;
        uniform vec3 uPaintCrown;
        uniform vec3 uPaintBelow;
        uniform vec3 uPaintStripe;`)
            .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        // v5: side walls and bevel flanks are satin, not glossy: at grazing angles a glossy wall
        // mirrored the pale lab and the letters read as slate fronts on white plastic sides
        float faceOn = smoothstep(0.45, 0.85, abs(vLocalNorm.z));
        roughnessFactor = mix(0.62, roughnessFactor, faceOn);
        roughnessFactor = mix(roughnessFactor, 0.1, wetBand);`)
            .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
          material.clearcoat *= mix(0.2, 1.0, faceOn);
        #endif`)
            .replace('#include <aomap_fragment>', `// v3: under water a painted block barely reflects (water and plastic bend light almost alike),
        // so the studio's softboxes stop showing on the submerged walls and bevels.
        float submerged = smoothstep(0.02, -0.08, aboveLine);
        reflectedLight.indirectSpecular *= mix(1.0, 0.12, submerged);
        reflectedLight.directSpecular *= mix(1.0, 0.35, submerged);
        #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect *= 1.0 - submerged;
          clearcoatSpecularDirect *= 1.0 - 0.8 * submerged;
        #endif
        #include <aomap_fragment>`)
            .replace('#include <color_fragment>', `#include <color_fragment>
        // Exact linear RGB equivalents for #111920, #FF4F17, and #F4F7FA
        // v4: the dry slate lifts toward the light at the top, so each face has form, and deepens
        // toward the waterline (linear values, #181D22 at the line up to #2A333B at the crown)
        vec3 deepCarbon = uPaintLine;
        vec3 satinSlate = uPaintCrown;
        vec3 signalOrange = uPaintBelow;
        vec3 titaniumWhite = uPaintStripe;

        float ly = vLocalPos.y;
        float absNz = abs(vLocalNorm.z);
        float isSideOrBevel = 1.0 - smoothstep(0.45, 0.82, absNz);

        // Upper hull: slate, graded from the waterline up to the crown
        vec3 hullCol = mix(deepCarbon, satinSlate, smoothstep(0.0, 0.92, ly));

        // Where the live waterline is on this fragment (shared by the wet band and the submerged dimming)
        float waterU = clamp((vWaterWorld.x / uFlumeHalfWidth) * 0.5 + 0.5, 0.0, 1.0) * 255.0;
        float waterI = floor(waterU);
        float waterEta = mix(
          texture2D(uWaveTex, vec2((waterI + 0.5) / 256.0, 0.5)).r,
          texture2D(uWaveTex, vec2((min(waterI + 1.0, 255.0) + 0.5) / 256.0, 0.5)).r,
          waterU - waterI
        );
        float aboveLine = vWaterWorld.y - (uBaseWaterY + waterEta);
        // v7: a wet band just above the line, darker and glossier, where the film of water clings
        float wetBand = (1.0 - smoothstep(0.0, 0.14, aboveLine)) * step(0.0, aboveLine);

        // v5: one hull paint all round, side walls included: slate above the line, orange below it.
        // The orange trim on the dry side walls read as slivers above the waterline.

        // v4: the orange underbody starts right at the waterline (it used to start 0.24 below it,
        // so a dark band showed under the water and read as a second, offset copy of the word)
        float lowerOrangeMask = 1.0 - smoothstep(-0.012, 0.004, ly);
        hullCol = mix(hullCol, signalOrange, lowerOrangeMask);

        // Crisp 360-degree Plimsoll waterline datum stripe right around ly = +0.02
        float plimsollWhite = (1.0 - smoothstep(0.022, 0.032, abs(ly - 0.026)));
        hullCol = mix(hullCol, titaniumWhite, plimsollWhite);

        // v5: the white draft ticks on the letters' side walls are gone (rows of dashes on every letter
        // were noise); the spar buoy keeps its draft marks, where they belong

        hullCol *= mix(1.0, 0.68, wetBand);
        diffuseColor.rgb *= hullCol;`);
    };
    return mat;
}
/** A three.js Font's glyph as shapes, scaled so a capital H stands GLYPH_HEIGHT tall. */
function fontShapes(font, char, fontScale = 1) {
    const capH = (() => {
        const box = new THREE.Box2();
        for (const sh of font.generateShapes('H', 1)) for (const pt of sh.getPoints(4)) box.expandByPoint(pt);
        return Math.max(box.max.y - box.min.y, 1e-3);
    })();
    return font.generateShapes(char, (GLYPH_HEIGHT / capH) * fontScale);
}
/**
 * One floating body per letter. word: upper case. Spaces are skipped (the layout leaves a gap for them).
 * The hand glyphs cover BUOYANT. Pass font (a three.js Font from FontLoader) for any other letter.
 * Each letter is centred on its own bounding box, so its middle is where the waterline sits at rest.
 */
export function createBuoyantLetters(word, sharedMat, { font = null, fontScale = 1 } = {}) {
    const out = [];
    for (const char of word.toUpperCase()) {
        if (char === ' ') { out.push({ char, space: true, width: 0.62 }); continue; }
        let shapes;
        if (font) shapes = fontShapes(font, char, fontScale);
        else if (HAND_GLYPHS.includes(char)) shapes = [buildLetterShape(char).shape];
        else throw new Error(`Buoyant Type: no hand-drawn glyph for "${char}". Pass a three.js Font as opts.font for letters outside ${HAND_GLYPHS}.`);
        const extrudeGeo = new THREE.ExtrudeGeometry(shapes, {
            depth: EXTRUDE_DEPTH,
            bevelEnabled: true,
            bevelThickness: 0.055,
            bevelSize: 0.046,
            bevelSegments: 5,
            curveSegments: font ? 14 : 36,
        });
        // Centre the letter on its own box, x and y, and the extrusion around z = 0
        extrudeGeo.computeBoundingBox();
        const bb = extrudeGeo.boundingBox;
        extrudeGeo.translate(-(bb.min.x + bb.max.x) * 0.5, -(bb.min.y + bb.max.y) * 0.5, -EXTRUDE_DEPTH * 0.5);
        const width = font ? bb.max.x - bb.min.x - 0.092 : buildLetterShape(char).width;
        const height = font ? bb.max.y - bb.min.y - 0.092 : GLYPH_HEIGHT;
        // v2 (3d-high-poly-models): ExtrudeGeometry is non-indexed, so plain computeVertexNormals() shades
        // every triangle flat and the 5-step bevels and the curves of B, U and O read as facets.
        // Creased normals smooth across the bevel and curve segments (under 35 degrees apart)
        // and keep the designed hard corners of A, N, T and Y sharp.
        const letterGeo = toCreasedNormals(extrudeGeo, THREE.MathUtils.degToRad(35));
        extrudeGeo.dispose();
        const group = new THREE.Group();
        group.add(new THREE.Mesh(letterGeo, sharedMat));
        out.push({ char, width, height, mesh: group });
    }
    return out;
}
function createSparBuoyTexture(label = '025', family = 'Overpass') {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    // Crisp Signal-Orange & Marine White oceanographic calibration bands
    ctx.fillStyle = '#FF4F17';
    ctx.fillRect(0, 0, 512, 512);
    // v3: canvas y maps to the hull as world y = 0.71 - y / 512 * 1.38, and the black rub-rail sits
    // at world 0.04 (canvas 237 to 261). The white band and its 025 now live above it, in the air,
    // instead of straddling the rail where the bumper hid the bottom half of the numerals.
    ctx.fillStyle = '#F4F7FA';
    ctx.fillRect(0, 92, 512, 146);
    // Deep-carbon datum trim ring above the band, and the ballast foot
    ctx.fillStyle = '#111920';
    ctx.fillRect(0, 84, 512, 8);
    ctx.fillRect(0, 444, 512, 68);
    // Stencil "025" centered at u = 0.5 (x = 256, facing +Z front glass) and rear seam
    ctx.fillStyle = '#111920';
    ctx.font = `900 80px "${family}", system-ui`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 256, 168);
    ctx.fillText(label, 0, 168);
    ctx.fillText(label, 512, 168);
    // Millimeter draft scale marks on left/right flanks
    ctx.strokeStyle = 'rgba(244, 247, 250, 0.78)';
    ctx.lineWidth = 3;
    for (let y = 24; y < 490; y += 26) {
        if (y > 78 && y < 266)
            continue;
        ctx.beginPath();
        ctx.moveTo(116, y);
        ctx.lineTo(144, y);
        ctx.moveTo(368, y);
        ctx.lineTo(396, y);
        ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.anisotropy = 8;
    tex.needsUpdate = true;
    return tex;
}
/** The calibrated spar buoy that floats at the end of the word. label is painted on its white band. */
export function createSparBuoy({ label = '025', font = 'Overpass' } = {}) {
    const buoy = new THREE.Group();
    const sparTex = createSparBuoyTexture(label, font);
    // Rotate UV slightly so "025" faces directly toward the front viewing glass (+Z)
    sparTex.offset.x = 0.0;
    const hullMat = new THREE.MeshStandardMaterial({
        map: sparTex,
        roughness: 0.25,
        metalness: 0.06,
        envMapIntensity: 1.15,
    });
    const orangeMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#FF4F17'),
        roughness: 0.24,
        metalness: 0.08,
        envMapIntensity: 1.2,
    });
    const carbonMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#111920'),
        roughness: 0.3,
        metalness: 0.25,
        envMapIntensity: 1.2,
    });
    const steelMat = new THREE.MeshStandardMaterial({
        color: new THREE.Color('#D5E0E8'),
        roughness: 0.2,
        metalness: 0.85,
        envMapIntensity: 1.4,
    });
    // Main cylindrical buoyancy collar straddling the waterline
    const bodyCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.25, 1.38, 40), hullMat);
    bodyCyl.position.y = 0.02;
    // v6: the camera sees the spar from its left, so the hull turns its 025 toward the viewer
    // (atan(4.47 / 16) is about 0.27 rad); without it the 5 curled round the far edge
    bodyCyl.rotation.y = -0.27;
    buoy.add(bodyCyl);
    // Upper conical fairing
    const topCone = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.27, 0.26, 36), orangeMat);
    topCone.position.y = 0.84;
    buoy.add(topCone);
    // Protective rub-rail bumper ring right near waterline
    const bumper = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.032, 14, 36), carbonMat);
    bumper.rotation.x = Math.PI * 0.5;
    bumper.position.y = 0.04;
    buoy.add(bumper);
    // Tall anodized wave-telemetry mast extending high into the crisp air zone
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.044, 0.72, 18), carbonMat);
    mast.position.y = 1.30;
    buoy.add(mast);
    // Cross-bar & radar reflector ring
    const crossArm = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.34, 12), steelMat);
    crossArm.rotation.z = Math.PI * 0.5;
    crossArm.position.y = 1.44;
    buoy.add(crossArm);
    // Signal-orange top beacon finial
    const beaconFinial = new THREE.Mesh(new THREE.SphereGeometry(0.085, 24, 18), orangeMat);
    beaconFinial.position.y = 1.70;
    buoy.add(beaconFinial);
    // Lower submerged ballast spar & hydrodynamic damping heave-plate
    const lowerSpar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.56, 24), carbonMat);
    lowerSpar.position.y = -0.92;
    buoy.add(lowerSpar);
    const heavePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.055, 32), orangeMat);
    heavePlate.position.y = -1.16;
    buoy.add(heavePlate);
    const ballastBulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 18), carbonMat);
    ballastBulb.position.y = -1.26;
    buoy.add(ballastBulb);
    return buoy;
}
export function createBubbleMesh(maxBubbles) {
    const geo = new THREE.SphereGeometry(1, 16, 12);
    const mat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.NormalBlending,
        uniforms: {
            uTime: { value: 0 },
        },
        vertexShader: /* glsl */ `
      varying vec3 vViewNorm;
      varying vec3 vViewDir;

      void main() {
        vec4 mvPos = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        mat3 instMat3 = mat3(instanceMatrix);
        vec3 scaledNorm = normalize(instMat3 * normal);
        vViewNorm = normalize(normalMatrix * scaledNorm);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
        fragmentShader: /* glsl */ `
      varying vec3 vViewNorm;
      varying vec3 vViewDir;

      void main() {
        vec3 n = normalize(vViewNorm);
        vec3 v = normalize(vViewDir);
        float ndotv = clamp(dot(n, v), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.4);

        // Studio overhead key specular glint + underside pelagic caustic bounce
        vec3 keyDir = normalize(vec3(-0.38, 0.78, 0.50));
        vec3 hKey = normalize(keyDir + v);
        float specKey = pow(max(dot(n, hKey), 0.0), 46.0);

        vec3 bounceDir = normalize(vec3(0.42, -0.74, 0.52));
        vec3 hBounce = normalize(bounceDir + v);
        float specBounce = pow(max(dot(n, hBounce), 0.0), 18.0);

        // Linear-light glossy silver-cyan air bubble
        vec3 rimTint = vec3(0.76, 0.98, 1.0);
        vec3 col = rimTint * (0.20 + fresnel * 1.25)
                 + vec3(1.75, 1.85, 1.9) * specKey
                 + vec3(0.42, 0.94, 1.0) * specBounce * 0.92;

        float alpha = clamp(0.16 + fresnel * 0.86 + specKey * 0.98 + specBounce * 0.45, 0.0, 0.98);
        gl_FragColor = vec4(col, alpha);
      }
    `,
    });
    const mesh = new THREE.InstancedMesh(geo, mat, maxBubbles);
    mesh.frustumCulled = false;
    // Hide all instances initially offscreen
    const dummy = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < maxBubbles; i++) {
        mesh.setMatrixAt(i, dummy);
    }
    mesh.instanceMatrix.needsUpdate = true;
    return mesh;
}
