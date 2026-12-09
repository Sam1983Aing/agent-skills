// Buoyant Type: the glass tank (from Pelagic Lab v8, flumeOpticalShader.ts). A full-screen composite reads
// the 3D pass and the live wave texture: the bright meniscus line on the front glass, the receding water
// sheet, Snell refraction with a little dispersion below the line, Beer-Lambert water, caustics, and god
// rays marched through the tank at half resolution. The letters are drawn once. The water is all here.
import * as THREE from 'three';
// v2 (3d-underwater-god-rays): one drifting swell field, sampled across the sun direction.
// Shared by the half-resolution shaft march and by the dapple on submerged letters.
export const SUN_DIR = new THREE.Vector3(-0.25, 0.86, 0.44).normalize();
// v6: the floor sits lower, so its front edge (a hard seam that ran between the sentence and the
// button) is below the bottom of the screen on landscape windows
export const FLOOR_Y = -3.4;
/** The tank's colours, sRGB. Air is the lab wall behind the tank, water runs from the surface to the floor. */
export const PALETTE = {
    air: { top: '#F6F9FC', base: '#F4F7FA', low: '#ECF2F7', grid: '#CCD7E1' },
    water: { surface: '#129BA6', mid: '#0A848E', deep: '#04353E', floor: '#053A44' },
};
export function paletteUniforms(palette = {}) {
    const air = { ...PALETTE.air, ...(palette.air || {}) };
    const water = { ...PALETTE.water, ...(palette.water || {}) };
    const c = (hex) => ({ value: new THREE.Color(hex) });
    return {
        uAirTop: c(air.top), uAirBase: c(air.base), uAirLow: c(air.low), uGridInk: c(air.grid),
        uWaterTop: c(water.surface), uWaterMid: c(water.mid), uWaterDeep: c(water.deep), uFloorBase: c(water.floor),
    };
}
const LIGHT_GLSL = /* glsl */ `
  float swell(vec2 p, float t) {
    p += 0.62 * vec2(sin(p.y * 0.57 + t * 0.21), sin(p.x * 0.49 - t * 0.17));
    return (sin(dot(p, vec2(0.86, 0.51)) + t * 0.29)
          + sin(dot(p, vec2(-0.42, 0.91)) * 1.23 - t * 0.24)
          + sin(dot(p, vec2(0.13, -0.99)) * 0.87 + t * 0.19)
          + sin(dot(p, vec2(-0.97, -0.24)) * 1.41 - t * 0.15)) * 0.25;
  }
  // Position across the sun direction, so every shaft stays parallel to the sunlight.
  // A flume's waves run the full width of the tank, so the focused light forms sheets parallel
  // to the glass: the field varies across the sun within the glass plane, and only a little
  // with depth. Varying it fully with depth made every view ray average several shafts into haze.
  vec2 acrossSun(vec3 p) {
    vec3 ex = normalize(vec3(uSunDir.y, -uSunDir.x, 0.0));
    vec3 ey = normalize(cross(ex, uSunDir));
    return vec2(dot(p, ex) * 2.2, dot(p, ey) * 0.55);
  }
  // Sparse peaks, not a ridge web: a ridge web averages into flat haze along a ray
  float shaftLight(vec3 p, float t) {
    vec2 q = acrossSun(p);
    float focus = smoothstep(-0.05, 1.0, swell(q, t));
    float web = pow(1.0 - abs(swell(q * 2.6 + vec2(3.1, 7.7), t * 1.35)), 5.0);
    return focus * focus * (0.45 + 0.9 * web);
  }
`;
const WAVE_GLSL = /* glsl */ `
  vec4 fetchWaveNode(float idx) {
    float tc = (clamp(idx, 0.0, 255.0) + 0.5) / 256.0;
    return texture2D(uWaveTex, vec2(tc, 0.5));
  }
  // C1-smooth Catmull-Rom cubic spline across the 256 shallow-water solver columns
  vec4 sampleWave(float worldX) {
    float u = clamp((worldX / uFlumeHalfWidth) * 0.5 + 0.5, 0.0, 1.0);
    float x = u * 255.0;
    float i = floor(x);
    float f = x - i;
    vec4 p0 = fetchWaveNode(i - 1.0);
    vec4 p1 = fetchWaveNode(i);
    vec4 p2 = fetchWaveNode(i + 1.0);
    vec4 p3 = fetchWaveNode(i + 2.0);
    float f2 = f * f;
    float f3 = f2 * f;
    return 0.5 * (
      (2.0 * p1) +
      (-p0 + p2) * f +
      (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * f2 +
      (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * f3
    );
  }
  vec3 reconstructWorldPos(vec2 uv, float depth) {
    vec4 clip = vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
    vec4 viewPos = uInvProj * clip;
    viewPos /= max(viewPos.w, 1e-5);
    return (uInvView * viewPos).xyz;
  }
`;
/**
 * v2: the god-ray march, at half resolution into its own HalfFloat target.
 * Each pixel's view ray is walked through the tank, from the front glass to whatever stops it
 * (a letter, the rear wall or the floor). Every sample below the live surface picks up sunlight
 * from the swell field, brightened where the real wave above it is cresting and lensing the light.
 */
export function createShaftMaterial(waveTex, shared) {
    return new THREE.ShaderMaterial({
        uniforms: {
            uDepthTex: shared.uDepthTex,
            uWaveTex: { value: waveTex },
            uInvProj: shared.uInvProj,
            uInvView: shared.uInvView,
            uCameraPos: shared.uCameraPos,
            uFlumeHalfWidth: shared.uFlumeHalfWidth,
            uBaseWaterY: shared.uBaseWaterY,
            uZGlass: shared.uZGlass,
            uZBack: shared.uZBack,
            uTime: shared.uTime,
            uSunDir: shared.uSunDir,
            uFloorY: shared.uFloorY,
        },
        depthTest: false,
        depthWrite: false,
        vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
        fragmentShader: /* glsl */ `
      precision highp float;
      varying vec2 vUv;
      uniform sampler2D uDepthTex;
      uniform sampler2D uWaveTex;
      uniform mat4 uInvProj;
      uniform mat4 uInvView;
      uniform vec3 uCameraPos;
      uniform float uFlumeHalfWidth;
      uniform float uBaseWaterY;
      uniform float uZGlass;
      uniform float uZBack;
      uniform float uTime;
      uniform vec3 uSunDir;
      uniform float uFloorY;
      ${WAVE_GLSL}
      ${LIGHT_GLSL}
      void main() {
        vec3 ro = uCameraPos;
        vec3 rd = normalize(reconstructWorldPos(vUv, 1.0) - ro);
        float tGlass = (uZGlass - ro.z) / rd.z;
        float tEnd = (uZBack - ro.z) / rd.z;
        float depth = texture2D(uDepthTex, vUv).r;
        if (depth < 0.9998) tEnd = min(tEnd, dot(reconstructWorldPos(vUv, depth) - ro, rd));
        if (rd.y < 0.0) tEnd = min(tEnd, (uFloorY - ro.y) / rd.y);
        if (tEnd <= tGlass) { gl_FragColor = vec4(0.0); return; }

        // Stable per-pixel phase (interleaved gradient noise): no banding, no frame-to-frame crawl
        float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        float total = 0.0;
        const int STEPS = 12;
        for (int i = 0; i < STEPS; i++) {
          float f = (float(i) + jitter) / float(STEPS);
          vec3 p = ro + rd * mix(tGlass, tEnd, f);
          float below = uBaseWaterY + sampleWave(p.x).x - p.y;
          if (below <= 0.0) continue;
          // Follow the sunlight back up to where it entered: a crest there focuses it
          vec4 entry = sampleWave(p.x + below * uSunDir.x / uSunDir.y);
          float lens = clamp(1.0 + entry.x * 1.1 - abs(entry.y) * 0.3, 0.35, 2.4);
          total += shaftLight(p, uTime) * lens * exp(-below / max(uSunDir.y, 0.2) * 0.34);
        }
        gl_FragColor = vec4(total / float(STEPS), 0.0, 0.0, 1.0);
      }
    `,
    });
}
export function createFlumeOpticalMaterial(waveTex, palette = {}) {
    const uniforms = {
        uSceneTex: { value: null },
        uDepthTex: { value: null },
        uWaveTex: { value: waveTex },
        uInvProj: { value: new THREE.Matrix4() },
        uInvView: { value: new THREE.Matrix4() },
        uCameraPos: { value: new THREE.Vector3(0, 0.42, 14.8) },
        uFlumeHalfWidth: { value: 5.35 },
        uBaseWaterY: { value: 0.0 },
        uZGlass: { value: 1.15 },
        uZBack: { value: -2.15 },
        uResolution: { value: new THREE.Vector2(1440, 900) },
        uTime: { value: 0.0 },
        uWaveEnergy: { value: 0.05 },
        uShaftTex: { value: null },
        uShaftTexel: { value: new THREE.Vector2(1 / 720, 1 / 450) },
        // v3: centre (uv) and half size (uv) of the patch of calm water behind the dock's words
        uCalm: { value: new THREE.Vector4(0.5, 0.1, 0.2, 0.1) },
        uSunDir: { value: SUN_DIR.clone() },
        uFloorY: { value: FLOOR_Y },
        ...paletteUniforms(palette),
    };
    const material = new THREE.ShaderMaterial({
        uniforms,
        depthTest: false,
        depthWrite: false,
        vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
        fragmentShader: /* glsl */ `
      precision highp float;

      varying vec2 vUv;

      uniform sampler2D uSceneTex;
      uniform sampler2D uDepthTex;
      uniform sampler2D uWaveTex;
      uniform mat4 uInvProj;
      uniform mat4 uInvView;
      uniform vec3 uCameraPos;
      uniform float uFlumeHalfWidth;
      uniform float uBaseWaterY;
      uniform float uZGlass;
      uniform float uZBack;
      uniform vec2 uResolution;
      uniform float uTime;
      uniform float uWaveEnergy;
      uniform sampler2D uShaftTex;
      uniform vec2 uShaftTexel;
      uniform vec4 uCalm;
      uniform vec3 uSunDir;
      uniform float uFloorY;
      uniform vec3 uAirTop;
      uniform vec3 uAirBase;
      uniform vec3 uAirLow;
      uniform vec3 uGridInk;
      uniform vec3 uWaterTop;
      uniform vec3 uWaterMid;
      uniform vec3 uWaterDeep;
      uniform vec3 uFloorBase;

      ${WAVE_GLSL}
      ${LIGHT_GLSL}

      // v2: the shafts were marched at half resolution; a 4-tap tent at half a texel hides the jitter
      float sampleShafts(vec2 uv) {
        vec2 o = uShaftTexel * 0.5;
        return 0.25 * (
          texture2D(uShaftTex, uv + o).r + texture2D(uShaftTex, uv - o).r +
          texture2D(uShaftTex, uv + vec2(o.x, -o.y)).r + texture2D(uShaftTex, uv - vec2(o.x, -o.y)).r
        );
      }

      // v2 (3d-ultra-realistic-water): lacy foam from the edges of a drifting Worley lattice
      vec2 hash22(vec2 p) {
        p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
        return fract(sin(p) * 43758.5453);
      }
      float worleyLace(vec2 p, float t) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        float d1 = 8.0;
        float d2 = 8.0;
        for (int y = -1; y <= 1; y++) {
          for (int x = -1; x <= 1; x++) {
            vec2 g = vec2(float(x), float(y));
            vec2 o = 0.5 + 0.42 * sin(t * 0.9 + 6.2831 * hash22(i + g));
            vec2 r = g + o - f;
            float d = dot(r, r);
            if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
          }
        }
        return 1.0 - smoothstep(0.0, 0.16, sqrt(d2) - sqrt(d1));
      }

      vec3 srgbToLinear(vec3 c) {
        vec3 lo = c / 12.92;
        vec3 hi = pow((c + 0.055) / 1.055, vec3(2.4));
        return mix(lo, hi, step(vec3(0.04045), c));
      }

      vec3 linearToSrgb(vec3 c) {
        vec3 clamped = max(c, vec3(0.0));
        vec3 lo = clamped * 12.92;
        vec3 hi = 1.055 * pow(clamped, vec3(1.0 / 2.4)) - 0.055;
        return mix(lo, hi, step(vec3(0.0031308), clamped));
      }

      vec3 acesFilm(vec3 x) {
        // Gentle highlight rolloff preserving crisp studio whites & vibrant marine hues
        return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
      }

      // 4-tap Rotated-Grid Sub-Texel Supersampling for silky anti-aliased 3D silhouettes above & below water
      vec4 sampleSceneAA(vec2 uv) {
        vec2 texel = 1.0 / max(uResolution, vec2(2.0));
        vec2 o1 = vec2( 0.125,  0.375) * texel;
        vec2 o2 = vec2(-0.375,  0.125) * texel;
        vec2 o3 = vec2( 0.375, -0.125) * texel;
        vec2 o4 = vec2(-0.125, -0.375) * texel;
        return 0.25 * (
          texture2D(uSceneTex, clamp(uv + o1, 0.0005, 0.9995)) +
          texture2D(uSceneTex, clamp(uv + o2, 0.0005, 0.9995)) +
          texture2D(uSceneTex, clamp(uv + o3, 0.0005, 0.9995)) +
          texture2D(uSceneTex, clamp(uv + o4, 0.0005, 0.9995))
        );
      }

      float evalEta3D(float wx, float wz) {
        vec4 w = sampleWave(wx);
        float zRel = max(uZGlass - wz, 0.0);
        float crossSheet =
          w.w * sin(zRel * 1.75 + 0.4) * (1.0 - exp(-zRel * 2.2)) +
          0.026 * sin(wx * 1.55 - uTime * 1.85 + zRel * 2.4) * (1.0 - exp(-zRel * 1.8));
        return uBaseWaterY + w.x + crossSheet;
      }

      // Dual-octave Jacobian ridge interference caustic network
      float evalCausticWeb(vec2 p, float t) {
        mat2 rot1 = mat2(0.84, -0.54, 0.54, 0.84);
        mat2 rot2 = mat2(0.62, 0.78, -0.78, 0.62);

        vec2 q1 = rot1 * p * 1.55;
        vec2 warp1 = vec2(
          sin(q1.y * 1.8 + t * 1.25) + 0.5 * cos(q1.x * 2.9 - t * 0.95),
          cos(q1.x * 1.9 - t * 1.15) + 0.5 * sin(q1.y * 2.7 + t * 1.05)
        );
        float ridge1 = 1.0 - abs(sin(q1.x * 1.65 + warp1.x * 0.85) * cos(q1.y * 1.65 + warp1.y * 0.85));

        vec2 q2 = rot2 * p * 2.45 + vec2(1.7, -2.3);
        vec2 warp2 = vec2(
          cos(q2.y * 1.6 - t * 1.55),
          sin(q2.x * 1.7 + t * 1.35)
        );
        float ridge2 = 1.0 - abs(sin(q2.x * 1.45 + warp2.x * 0.75) * cos(q2.y * 1.45 + warp2.y * 0.75));

        float c1 = pow(clamp(ridge1, 0.0, 1.0), 4.6);
        float c2 = pow(clamp(ridge2, 0.0, 1.0), 5.5);
        return clamp(c1 * 0.72 + c2 * 0.58 + pow(c1 * c2, 0.65) * 0.85, 0.0, 1.6);
      }


      //Crisp studio daylight laboratory backwall (#F4F7FA) with delicate architectural grid
      vec3 evalAirLaboratoryWall(vec3 pBack, vec2 screenUv) {
        vec3 airTop = uAirTop;
        vec3 airBase = uAirBase;
        vec3 airLow = uAirLow;

        float vGrad = clamp((screenUv.y - 0.45) * 1.8, 0.0, 1.0);
        vec3 wall = mix(airLow, mix(airBase, airTop, vGrad), smoothstep(0.32, 0.75, screenUv.y));

        // Ultra-subtle architectural hydro-lab calibration grid on rear observation wall
        vec2 gridCoord = pBack.xy * 1.25;
        vec2 gridDist = abs(fract(gridCoord - 0.5) - 0.5) / max(fwidth(gridCoord), vec2(0.002));
        float gridLine = 1.0 - min(min(gridDist.x, gridDist.y), 1.0);
        vec3 gridInk = uGridInk;
        wall = mix(wall, gridInk, gridLine * 0.24);

        return wall;
      }

      void main() {
        vec3 ro = uCameraPos;
        vec3 farWorld = reconstructWorldPos(vUv, 1.0);
        vec3 rd = normalize(farWorld - ro);

        // Exact intersection with front viewing crown-glass plane z = uZGlass
        float tGlass = (uZGlass - ro.z) / rd.z;
        vec3 pGlass = ro + rd * tGlass;

        // Exact intersection with rear laboratory wall z = uZBack
        float tBack = (uZBack - ro.z) / rd.z;
        vec3 pBack = ro + rd * tBack;

        vec4 wFront = sampleWave(pGlass.x);
        float etaFront = uBaseWaterY + wFront.x;
        float slopeFront = wFront.y;
        float foamFront = wFront.z;

        // Arc-length-corrected signed distance in screen pixels from the live front-glass meniscus
        float worldPerPixel = max(fwidth(pGlass.y), 1e-4);
        float slopeNormFactor = sqrt(1.0 + slopeFront * slopeFront);
        float signedDistWorld = pGlass.y - etaFront;
        float normalPxDist = signedDistWorld / (worldPerPixel * slopeNormFactor);

        // Smooth 1.2px antialiased transition right across the meniscus boundary
        float aboveMask = smoothstep(-0.65, 0.65, normalPxDist);

        // =========================================================================
        // 1. DRY LABORATORY AIR ZONE (pGlass.y > etaFront)
        // =========================================================================
        vec3 airColor = evalAirLaboratoryWall(pBack, vUv);

        vec4 drySample = sampleSceneAA(vUv);
        float dryDepth = texture2D(uDepthTex, vUv).r;
        float hasDryObj = step(dryDepth, 0.9998);
        vec3 dryObjWorld = hasDryObj > 0.5 ? reconstructWorldPos(vUv, dryDepth) : vec3(0.0, 0.0, -999.0);

        // Unpremultiply cleanly and preserve deep-carbon (#111920) & signal-orange (#FF4F17) contrast
        vec3 dryLitRgb = drySample.a > 0.001 ? drySample.rgb / max(drySample.a, 0.002) : vec3(0.0);
        vec3 dryComp = mix(airColor, acesFilm(dryLitRgb * 1.04), drySample.a);

        // Receding 3D Sunlit Water Surface Sheet (stretching from z = uZGlass back to uZBack)
        if (normalPxDist > -1.5 && normalPxDist < 72.0) {
          float zEnd = hasDryObj > 0.5 ? max(dryObjWorld.z, uZBack) : uZBack;
          if (zEnd < uZGlass - 0.02) {
            float hitSheet = 0.0;
            vec3 sheetPos = pGlass;
            const int STEPS = 10;
            float prevDiff = pGlass.y - evalEta3D(pGlass.x, uZGlass);

            for (int s = 1; s <= STEPS; s++) {
              float frac = float(s) / float(STEPS);
              float zTest = mix(uZGlass, zEnd, frac);
              float tRay = (zTest - ro.z) / rd.z;
              vec3 pTest = ro + rd * tRay;
              float surfH = evalEta3D(pTest.x, zTest);
              float diff = pTest.y - surfH;
              if (diff <= 0.0 && hitSheet < 0.5) {
                float blend = clamp(prevDiff / max(prevDiff - diff, 1e-4), 0.0, 1.0);
                float zExact = mix(mix(uZGlass, zEnd, ( float(s) - 1.0 ) / float(STEPS)), zTest, blend);
                sheetPos = ro + rd * ((zExact - ro.z) / rd.z);
                hitSheet = 1.0;
              }
              prevDiff = diff;
            }

            if (hitSheet > 0.5) {
              // Finite-difference 3D normal of receding free-surface water sheet
              float eps = 0.045;
              float hx = evalEta3D(sheetPos.x + eps, sheetPos.z) - evalEta3D(sheetPos.x - eps, sheetPos.z);
              float hz = evalEta3D(sheetPos.x, sheetPos.z + eps) - evalEta3D(sheetPos.x, sheetPos.z - eps);
              vec3 nSheet = normalize(vec3(-hx / (2.0 * eps), 1.0, -hz / (2.0 * eps)));

              float cosV = clamp(dot(nSheet, -rd), 0.0, 1.0);
              float fresnel = 0.02 + 0.98 * pow(1.0 - cosV, 5.0);
              vec3 skyReflect = srgbToLinear(vec3(236.0, 248.0, 252.0) / 255.0);
              vec3 deepTealSheet = uWaterMid * 0.94;

              // Reflect off the lab's overhead light strip; keep R above the horizon so wave backs never go grey
              vec3 R = reflect(rd, nSheet);
              R.y = abs(R.y) + 0.002;
              R = normalize(R);
              vec3 stripLight = normalize(vec3(-0.15, 0.42, -1.0));
              float rl = max(dot(R, stripLight), 0.0);
              float glitter = pow(rl, 90.0) * 1.2 + pow(rl, 12.0) * 0.06 + pow(rl, 1400.0) * 40.0;

              float depthFade = clamp((uZGlass - sheetPos.z) / (uZGlass - uZBack), 0.0, 1.0);
              vec3 sheetCol = mix(deepTealSheet, skyReflect, clamp(fresnel * 0.9 + 0.08, 0.0, 0.94));
              // HDR glitter, rolled off softly so a sparkle never clips to a flat block
              float g = glitter * 0.55;
              sheetCol += vec3(0.95, 1.0, 1.0) * (g / (1.0 + g));

              // Wet capillary contact collar where 3D water sheet meets floating letters or rear wall
              float nearObjCollar = hasDryObj > 0.5 ? (1.0 - smoothstep(0.02, 0.20, abs(sheetPos.z - dryObjWorld.z))) : 0.0;
              float rearMeniscus = 1.0 - smoothstep(0.0, 0.11, abs(sheetPos.z - uZBack));
              sheetCol = mix(sheetCol, srgbToLinear(vec3(215.0, 251.0, 255.0) / 255.0), max(nearObjCollar * 0.65, rearMeniscus * 0.5));
              sheetCol = mix(sheetCol, airColor, depthFade * 0.12);

              dryComp = sheetCol;
            }
          }
        }

        // =========================================================================
        // 2. SUBMERGED PELAGIC WATER COLUMN (pGlass.y <= etaFront)
        // =========================================================================
        float subDepthWorld = max(etaFront - pGlass.y, 0.0);
        float subDepthNorm = clamp(subDepthWorld / max(-uFloorY * 1.18, 3.1), 0.0, 1.0);

        // Pelagic teal-cyan gradient (#129BA6 sub-surface -> #0A848E mid -> #04353E tank floor)
        vec3 colSubSurface = uWaterTop;
        vec3 colMidPelagic = uWaterMid;
        vec3 colAbyssFloor = uWaterDeep;

        vec3 waterBackdrop = mix(
          colSubSurface,
          colMidPelagic,
          smoothstep(0.0, 0.42, subDepthNorm)
        );
        waterBackdrop = mix(
          waterBackdrop,
          colAbyssFloor,
          smoothstep(0.32, 0.96, subDepthNorm)
        );

        // Light entering through the surface above is focused by the live crest there
        float raySlantX = pGlass.x + subDepthWorld * (0.24 + slopeFront * 0.48);
        vec4 wRayOrigin = sampleWave(raySlantX);
        float waveLensFocus = clamp(1.0 + wRayOrigin.x * 0.95 - abs(wRayOrigin.y) * 0.25, 0.42, 2.25);
        vec3 causticTint = srgbToLinear(vec3(120.0, 245.0, 252.0) / 255.0);

        // v2: sunlit subsurface glow through a raised crest, strongest just under the surface
        vec3 crestScatter = srgbToLinear(vec3(64.0, 214.0, 205.0) / 255.0);
        waterBackdrop += crestScatter * max(wFront.x, 0.0) * exp(-subDepthWorld * 2.1) * 0.5;

        // v2: volumetric god rays, marched through the tank in world space (replaces the painted curtain)
        vec3 shaftColor = vec3(0.16, 0.40, 0.47);
        // v3: behind the dock's words the water is calmer and a shade deeper, a local backing
        // that the words get from the tank itself instead of a dark box
        float calmPatch = 1.0 - smoothstep(0.72, 1.12, length((vUv - uCalm.xy) / max(uCalm.zw, vec2(0.01))));
        waterBackdrop += shaftColor * sampleShafts(vUv) * 1.7 * (1.0 - 0.7 * calmPatch);

        // Perspective 3D Tank Floor dappled with animated seabed caustics.
        // Footprint is taken outside the branches (derivatives are undefined in divergent flow),
        // and the web fades to its mean where its cells would shrink below a few pixels.
        float tFloorAll = (uFloorY - ro.y) / min(rd.y, -1e-4);
        vec3 pFloorAll = ro + rd * tFloorAll;
        float floorFootprint = 2.0 * (fwidth(pFloorAll.x) + fwidth(pFloorAll.z));
        float floorDetail = 1.0 - smoothstep(0.18 * 1.9, 0.5 * 1.9, floorFootprint);
        if (rd.y < -0.02) {
          float tFloor = tFloorAll;
          if (tFloor > tGlass) {
            vec3 pFloor = pFloorAll;
            if (pFloor.z <= uZGlass && pFloor.z >= uZBack - 0.8) {
              float floorVis = smoothstep(uZBack - 0.6, uZBack + 0.35, pFloor.z);
              float floorCaustic = mix(0.22, evalCausticWeb(pFloor.xz * 0.92 + vec2(wFront.x * 0.35, 0.0), uTime), floorDetail);
              vec3 floorBase = uFloorBase;
              vec3 floorLit = floorBase + causticTint * floorCaustic * 0.15 * waveLensFocus * (1.0 - 0.88 * calmPatch);
              waterBackdrop = mix(waterBackdrop, floorLit, floorVis * 0.72);
            }
          }
        }

        waterBackdrop *= 1.0 - 0.12 * calmPatch;

        // Physical Snell's Law Refraction + Apparent-Depth Meniscus Lens + RGB Dispersion (IOR 1.333)
        // v3: a slightly thinner apparent-depth lift, so the broken-straw offset reads without doubling the word
        // v6: lift halved again, so each letter's outline carries on through the waterline and the
        // word reads as one word, not a dry row stacked on a wet one
        float meniscusLiftV = 0.0048 * exp(-subDepthWorld * 2.15) + 0.0028 * exp(-subDepthWorld * 8.0);
        float internalRippleU =
          sin(pGlass.y * 7.8 - uTime * 3.2 + pGlass.x * 2.4) * (0.0008 + min(uWaveEnergy, 1.4) * 0.0012);
        float internalRippleV =
          cos(pGlass.x * 5.4 + uTime * 2.5 - pGlass.y * 6.2) * (0.0006 + min(uWaveEnergy, 1.4) * 0.0009);

        // v4: a gentler sideways bend, so a slope no longer kinks the spar into a hook or slides an
        // end letter's underwater half past the screen edge
        // v7: looking through a vertical glass wall, waves on the surface above barely shift what is
        // below them, so the slope term is now small (it was knocking the wet halves out of register)
        float snellLateralU = -slopeFront * 0.01 * exp(-subDepthWorld * 1.2) + internalRippleU;
        float snellVertV = meniscusLiftV + wFront.x * 0.018 * exp(-subDepthWorld * 1.15) + internalRippleV;
        vec2 refractOffset = vec2(snellLateralU, snellVertV);

        // 3-channel chromatic dispersion across crown-glass / pelagic-water interface
        // v3: water's real dispersion is small; a gentler spread keeps the fringe as a hint, not a rainbow
        vec2 uvR = clamp(vUv + refractOffset * 0.94, 0.001, 0.999);
        vec2 uvG = clamp(vUv + refractOffset * 1.00, 0.001, 0.999);
        vec2 uvB = clamp(vUv + refractOffset * 1.06, 0.001, 0.999);

        vec4 sR = sampleSceneAA(uvR);
        vec4 sG = sampleSceneAA(uvG);
        vec4 sB = sampleSceneAA(uvB);

        vec3 rgbR = sR.a > 0.001 ? sR.rgb / max(sR.a, 0.002) : vec3(0.0);
        vec3 rgbG = sG.a > 0.001 ? sG.rgb / max(sG.a, 0.002) : vec3(0.0);
        vec3 rgbB = sB.a > 0.001 ? sB.rgb / max(sB.a, 0.002) : vec3(0.0);

        // Weight each channel by its dispersed alpha so chromatic fringes glow naturally
        vec3 dispersedObj = vec3(rgbR.r * sR.a, rgbG.g * sG.a, rgbB.b * sB.a);
        float subAlpha = clamp((sR.a + sG.a * 2.0 + sB.a) * 0.25, 0.0, 1.0);

        vec3 underwaterComp = waterBackdrop;

        if (subAlpha > 0.002) {
          vec3 cleanDispersed = dispersedObj / max(vec3(max(sR.a, 0.015), max(sG.a, 0.015), max(sB.a, 0.015)), vec3(0.015));
          cleanDispersed = acesFilm(cleanDispersed * 1.12);

          float refDepth = texture2D(uDepthTex, uvG).r;
          vec3 subObjPos = refDepth < 0.9998
            ? reconstructWorldPos(uvG, refDepth)
            : vec3(pGlass.x, pGlass.y, 0.1);

          // True 3D Beer-Lambert pelagic water optical path from front glass to submerged 3D face
          float waterPath = clamp(uZGlass - subObjPos.z, 0.18, 2.6);
          vec3 beerTrans = exp(-vec3(0.38, 0.11, 0.09) * waterPath * 0.68);
          vec3 inScatter = mix(colMidPelagic, colSubSurface, exp(-subDepthWorld * 0.8)) * (1.0 - exp(-0.22 * waterPath));

          // Project animated 3D Voronoi/ridge sunlight caustics onto submerged 3D letter faces & bevels
          vec2 causticCoord =
            subObjPos.xz * 1.18 +
            vec2(subObjPos.y * (-0.34 - slopeFront * 0.46) + subObjPos.x * 0.52, subObjPos.y * 0.24);
          float surfaceCaustic =
            evalCausticWeb(causticCoord, uTime) *
            waveLensFocus *
            exp(-max(etaFront - subObjPos.y, 0.0) * 0.42);

          // v2: a letter passing through a beam brightens, between beams it dims (same swell field)
          float dapple = 0.82 + 0.55 * shaftLight(subObjPos, uTime) * exp(-max(etaFront - subObjPos.y, 0.0) * 0.3);
          vec3 wetLitObj = cleanDispersed * beerTrans * dapple + inScatter;
          // v6: fainter caustics on the letters, so the orange reads as paint under moving light, not marbling
          wetLitObj += causticTint * surfaceCaustic * 0.11;

          // Subtle cyan Fresnel rim glow on submerged edges where dispersion alpha transitions
          float dispersionEdge = clamp(abs(sR.a - sB.a) * 1.6, 0.0, 1.0);
          wetLitObj += vec3(0.25, 0.92, 1.0) * dispersionEdge * 0.1;

          underwaterComp = mix(waterBackdrop, wetLitObj, subAlpha);
        }

        // Liquid-Silver Total Internal Reflection (TIR) underside meniscus shimmer
        float underBandDepth = 0.17 + abs(wFront.x) * 0.18 + abs(wFront.w) * 0.25;
        if (subDepthWorld < underBandDepth) {
          float uFrac = 1.0 - subDepthWorld / max(underBandDepth, 0.01);
          float tirRipple =
            0.5 + 0.5 * sin(pGlass.x * 9.5 + uFrac * 16.0 - uTime * 3.4 + sin(pGlass.x * 4.2 + uTime * 2.1) * 1.6);
          float tirMask = pow(uFrac, 2.3) * (0.38 + 0.62 * tirRipple);
          vec3 tirSilver = srgbToLinear(vec3(198.0, 250.0, 255.0) / 255.0);
          underwaterComp = mix(underwaterComp, tirSilver, clamp(tirMask * 0.56, 0.0, 0.72));
        }

        // =========================================================================
        // 3. COMPOSITE AIR & WATER ACROSS THE RAZOR-BRIGHT FRONT-GLASS MENISCUS
        // =========================================================================
        vec3 finalLinear = mix(underwaterComp, dryComp, aboveMask);

        // Concave crown-glass capillary meniscus double-bead:
        // 1) Crisp dark-teal refractive underside hairline (-2.6px to -0.8px)
        float darkBead = exp(-pow((normalPxDist + 1.7) / 1.05, 2.0));
        vec3 meniscusShadow = uWaterDeep * 0.85;
        finalLinear = mix(finalLinear, meniscusShadow, darkBead * 0.52);

        // 2) Razor-bright specular silver-cyan front-glass capillary meniscus curve (-0.4px to +2.1px)
        float brightWidth = 1.35 + foamFront * 1.75;
        float brightBead = exp(-pow((normalPxDist - 0.55) / brightWidth, 2.0));
        vec3 capillarySilver = srgbToLinear(vec3(234.0, 253.0, 255.0) / 255.0);
        vec3 capillaryCyan = srgbToLinear(vec3(132.0, 244.0, 253.0) / 255.0);
        vec3 beadColor = mix(capillaryCyan, capillarySilver, smoothstep(0.25, 0.85, brightBead));
        finalLinear = mix(finalLinear, beadColor, clamp(brightBead * 0.92, 0.0, 0.96));

        // 3) Aerated breaking-crest micro-foam bead along steep swells
        if (foamFront > 0.04 && abs(normalPxDist) < 14.0) {
          // Lattice in world units, so the lace keeps its size at every resolution
          vec2 laceUv = vec2(pGlass.x * 7.5 - uTime * 0.55, (pGlass.y - etaFront) * 7.5);
          float lace = worleyLace(laceUv, uTime) * 0.65 + worleyLace(laceUv * 2.1 + 4.7, uTime * 1.3) * 0.35;
          float laceFootprint = worldPerPixel * 7.5 * 2.1;
          lace = mix(0.35, lace, 1.0 - smoothstep(0.12, 0.4, laceFootprint));
          float foamBand = exp(-pow((normalPxDist + 1.6) / (2.6 + foamFront * 6.0), 2.0));
          float m = clamp(foamFront * foamBand, 0.0, 1.0);
          float foam = smoothstep(1.0 - m, 1.2 - m, lace * 0.88 + m * 0.22);
          finalLinear = mix(finalLinear, vec3(0.98, 1.0, 1.0), foam * 0.85);
        }

        // Subtle thick optical acrylic tank-edge bevel refraction along far left & right margins
        float sideEdge = min(vUv.x, 1.0 - vUv.x);
        float glassBevel = 1.0 - smoothstep(0.0, 0.011, sideEdge);
        finalLinear = mix(finalLinear, finalLinear * 0.92 + vec3(0.04, 0.08, 0.09), glassBevel * 0.45);

        gl_FragColor = vec4(linearToSrgb(finalLinear), 1.0);
      }
    `,
    });
    return { material, uniforms };
}
