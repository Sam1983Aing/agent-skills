import * as THREE from 'three';
import { createPlasterAndBrassTextures, startHiResPlasterBake, plasterMapsFromFields } from './plaster.js';
import { createMonumentalWallTypography } from './type-relief.js';
import { VerletPullCord } from './verlet-cord.js';
import { LampFoleyAudio } from './foley.js';
import { installContactHardeningShadows, CONTACT_SHADOW_RADIUS, PLAIN_SHADOW_RADIUS } from './contact-shadows.js';
import { createRoomDust, createLampDust, aimRoomDust, sizeRoomDust, DUST_LAYER, ROOM_DUST } from './room-dust.js';
export const LAMP_PRESETS = {
    tungsten: {
        spotColor: 0xffd596,
        spotIntensity: 21.5,
        spotPenumbra: 0.85,
        bounceColor: 0xd9964e,
        bounceIntensity: 1.55,
        coneColor: 0xffd18e,
        coneOpacity: 0.135,
        bulbEmissive: 0xffe4b8,
        bulbEmissiveIntensity: 6.2,
        innerShadeEmissive: 0xe69c3e,
        innerShadeEmissiveIntensity: 1.12,
        innerShadeEnvIntensity: 1.22,
        clerestoryIntensity: 0.1,
        ambientIntensity: 0.62,
        brassRimIntensity: 8.5,
    },
    candle: {
        spotColor: 0xff9636,
        spotIntensity: 20.5,
        spotPenumbra: 0.88,
        bounceColor: 0xc95e18,
        bounceIntensity: 1.35,
        coneColor: 0xff8d2c,
        coneOpacity: 0.155,
        bulbEmissive: 0xffa442,
        bulbEmissiveIntensity: 5.2,
        innerShadeEmissive: 0xd96b18,
        innerShadeEmissiveIntensity: 1.22,
        innerShadeEnvIntensity: 1.15,
        clerestoryIntensity: 0.07,
        ambientIntensity: 0.52,
        brassRimIntensity: 7.6,
    },
    daylight: {
        spotColor: 0xf0f6ff,
        spotIntensity: 22.5,
        spotPenumbra: 0.78,
        bounceColor: 0xbdd0ee,
        bounceIntensity: 1.5,
        coneColor: 0xd8e7ff,
        coneOpacity: 0.105,
        bulbEmissive: 0xf7fbff,
        bulbEmissiveIntensity: 6.6,
        innerShadeEmissive: 0xd8b274,
        innerShadeEmissiveIntensity: 0.82,
        innerShadeEnvIntensity: 1.18,
        clerestoryIntensity: 0.16,
        ambientIntensity: 0.68,
        brassRimIntensity: 8.0,
    },
    off: {
        spotColor: 0xffbb6e,
        spotIntensity: 0.0,
        spotPenumbra: 0.85,
        bounceColor: 0x2b2926,
        bounceIntensity: 0.45,
        coneColor: 0xffbb6e,
        coneOpacity: 0.0,
        bulbEmissive: 0x26170c,
        bulbEmissiveIntensity: 0.04,
        innerShadeEmissive: 0x120e0a,
        innerShadeEmissiveIntensity: 0.02,
        innerShadeEnvIntensity: 0.16,
        clerestoryIntensity: 11.2,
        ambientIntensity: 1.08,
        brassRimIntensity: 9.8,
    },
};
export const CYCLE_ORDER = ['tungsten', 'candle', 'daylight', 'off'];
export const MODE_STATUS = {
    tungsten: 'Lamp on, 2700 kelvin tungsten',
    candle: 'Lamp on, 2100 kelvin candle',
    daylight: 'Lamp on, 5200 kelvin daylight',
    off: 'Lamp off',
};
/**
 * Builds a persistent warm-gallery studio reflection scene for PMREMGenerator.
 * Kept alive without premature .dispose() to guarantee 0 WebGL warnings.
 */
function buildGalleryEnvironmentScene() {
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x141210);
    const panelGeo = new THREE.PlaneGeometry(1, 1);
    // Overhead warm tungsten gallery softbox strip
    const warmTop = new THREE.Mesh(panelGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffdfa8).multiplyScalar(3.4), side: THREE.DoubleSide }));
    warmTop.scale.set(14, 7, 1);
    warmTop.position.set(1.5, 8.5, 4.0);
    warmTop.lookAt(0, 0, 0);
    envScene.add(warmTop);
    // Right-side champagne studio specular strip (makes the lathe-turned solid brass acorn gleam)
    const rightStrip = new THREE.Mesh(panelGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe7bf).multiplyScalar(4.2), side: THREE.DoubleSide }));
    rightStrip.scale.set(3.4, 13, 1);
    rightStrip.position.set(9.5, 1.5, 5.5);
    rightStrip.lookAt(0, 0, 0);
    envScene.add(rightStrip);
    // Left-upper cool twilight clerestory skylight reflection
    const coolLeft = new THREE.Mesh(panelGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9cb8e8).multiplyScalar(2.4), side: THREE.DoubleSide }));
    coolLeft.scale.set(8, 9, 1);
    coolLeft.position.set(-9.5, 5.5, 4.5);
    coolLeft.lookAt(0, 0, 0);
    envScene.add(coolLeft);
    // Warm Venetian plaster bounce card below
    const floorBounce = new THREE.Mesh(panelGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xdba86c).multiplyScalar(1.3), side: THREE.DoubleSide }));
    floorBounce.scale.set(16, 10, 1);
    floorBounce.position.set(0, -8.5, 2.5);
    floorBounce.lookAt(0, 0, 0);
    envScene.add(floorBounce);
    return envScene;
}
function createVolumetricHazeMaterial() {
    return new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        uniforms: {
            uColor: { value: new THREE.Color(0xffd394) },
            uOpacity: { value: 0.0 },
            uTime: { value: 0.0 },
        },
        vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vViewPos;
      varying vec3 vViewNormal;
      varying float vWorldZ;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldZ = worldPos.z;
        vec4 mvPos = viewMatrix * worldPos;
        vViewPos = -mvPos.xyz;
        vViewNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
        fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uTime;

      varying vec2 vUv;
      varying vec3 vViewPos;
      varying vec3 vViewNormal;
      varying float vWorldZ;

      void main() {
        if (uOpacity <= 0.0005) discard;

        vec3 viewDir = normalize(vViewPos);
        vec3 nrm = normalize(vViewNormal);

        // Silky view-normal Fresnel fade so cone edges dissolve seamlessly into gallery air
        float edgeSoft = pow(clamp(abs(dot(nrm, viewDir)), 0.0, 1.0), 1.95);

        // vUv.y = 1.0 at lamp mouth, 0.0 at bottom flare
        float topEntry = smoothstep(1.0, 0.89, vUv.y);
        float axialDecay = pow(clamp(vUv.y, 0.0, 1.0), 1.65);

        // Smooth depth feathering before z = 0.45 relief & z = 0.0 plaster wall so zero intersection seam appears
        float wallFeather = smoothstep(0.06, 0.82, vWorldZ);

        // Subtle warm gallery air-haze convection shimmer
        float hazeWave = 0.92 + 0.08 * sin(vUv.y * 14.0 - uTime * 0.85 + sin(vUv.x * 12.566 + uTime * 0.4));

        float alpha = uOpacity * edgeSoft * topEntry * axialDecay * wallFeather * hazeWave;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    });
}
/**
 * The whole lamp: plaster wall, extruded type, a pendant on a 1.96 unit cord, a 29 node ball chain with
 * a switch detent, one spotlight with contact-hardening shadows, a haze cone and dust in the room.
 * Fills the window (the renderer follows window size and puts its canvas in `container`).
 *
 * opts
 *   words, font, fontScale   the headline (see type-relief.js)
 *   modeButtons              buttons with data-mode="tungsten|candle|daylight|off": clicks, arrows, Home, End
 *   status                   an aria-live element that gets one sentence per mode
 *   pullTag                  an element the lamp moves beside the acorn every frame. A click on it pulls the cord
 *   root                     where the lamp sets data-lamp-mode, is-ready, is-lit, has-pulled (document.body)
 *   reducedMotion            defaults to the media query: starts lit and still, the dust holds its place
 *   entrance                 false skips the self-pull on load
 *   firstTry                 true starts with the demo's first try (dust inside the cone, plain shadows)
 *   onMode(mode), onReady(), onUserPull(), onNoWebGL()
 * Returns the API described in SKILL.md, or null without WebGL.
 */
export function createPullCordLamp(container, opts = {}) {
    const root = opts.root ?? document.body;
    const REDUCED_MOTION = opts.reducedMotion ?? window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const emit = (name, ...args) => { if (typeof opts[name] === 'function')
        opts[name](...args); };
    // The lamp's own clock: seconds that Slow motion scales and the checks can hold still
    let clockSec = 0;
    let timeScale = 1;
    let heldClock = null;
    let frozen = false;
    let xray = false;
    let firstTry = !!opts.firstTry;
    const audio = new LampFoleyAudio();
    // Renderer (with a fallback that still says something when there is no WebGL)
    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({
            antialias: true,
            powerPreference: 'high-performance',
        });
    }
    catch {
        emit('onNoWebGL');
        return null;
    }
    // Before the first compile. The constants match the pendant spotlight's shadow camera below
    installContactHardeningShadows({ near: 0.35, far: 14.5, angle: 1.08, focus: 0.92, lightSize: 0.42 });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);
    // Scene & Camera
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x12100e);
    const camera = new THREE.PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.2, 45);
    camera.position.set(0, 0, 11.2);
    camera.lookAt(0, 0, 0);
    // Persistent PMREM Environment (never prematurely disposed -> 0 WebGL warnings)
    // Assigned exclusively to metallic fixture & brass materials so the plaster wall keeps true #12100E chiaroscuro
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    const envScene = buildGalleryEnvironmentScene();
    const envRenderTarget = pmremGenerator.fromScene(envScene, 0.012);
    const galleryEnvMap = envRenderTarget.texture;
    // Procedural Venetian plaster & lathe-turned brushed brass textures
    const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const textures = createPlasterAndBrassTextures(maxAniso);
    // 1. Tactile Full-Bleed Architectural Venetian Plaster Wall (z = 0)
    // envMapIntensity = 0.0 ensures unlit gallery regions stay true #12100E moody twilight charcoal
    const wallMaterial = new THREE.MeshStandardMaterial({
        color: 0xf5ece0,
        map: textures.albedoMap,
        normalMap: textures.normalMap,
        normalScale: new THREE.Vector2(0.46, 0.46),
        roughnessMap: textures.roughnessMap,
        roughness: 0.92,
        metalness: 0.01,
        envMapIntensity: 0.0,
        dithering: true,
    });
    const wallMesh = new THREE.Mesh(new THREE.PlaneGeometry(36, 24), wallMaterial);
    wallMesh.position.set(0, 0, 0);
    wallMesh.receiveShadow = true;
    scene.add(wallMesh);
    // 2. Monumental Chiseled 3D Bas-Relief Typography (LIGHT / SHAPES / MATTER, 0.45 units deep)
    const reliefMaterial = new THREE.MeshStandardMaterial({
        color: 0xfaf2e6,
        map: textures.albedoMap,
        normalMap: textures.normalMap,
        normalScale: new THREE.Vector2(0.28, 0.28),
        roughnessMap: textures.roughnessMap,
        roughness: 0.74,
        metalness: 0.02,
        envMapIntensity: 0.02,
        dithering: true,
    });
    const { group: typographyGroup } = createMonumentalWallTypography(reliefMaterial, { words: opts.words, font: opts.font, fontScale: opts.fontScale });
    scene.add(typographyGroup);
    // Shared Architectural Metals & Braided Textile Cord Materials
    const brushedBrassMaterial = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color().setRGB(0.89, 0.72, 0.36, THREE.LinearSRGBColorSpace),
        metalness: 1.0,
        // x lathe roughness map (0.16 to 0.34) = 0.09 to 0.19: satin-polished with visible turning bands
        roughness: 0.55,
        roughnessMap: textures.brassRoughnessMap,
        bumpMap: textures.brassBumpMap,
        bumpScale: 0.0035,
        clearcoat: 0.18,
        clearcoatRoughness: 0.12,
        envMap: galleryEnvMap,
        envMapIntensity: 1.35,
    });
    const matteBlackShadeMaterial = new THREE.MeshStandardMaterial({
        color: 0x171615,
        metalness: 0.34,
        roughness: 0.54,
        envMap: galleryEnvMap,
        envMapIntensity: 0.62,
    });
    const cordFabricMaterial = new THREE.MeshStandardMaterial({
        color: 0x211d19,
        roughness: 0.88,
        metalness: 0.08,
    });
    const innerBrassReflectorMaterial = new THREE.MeshStandardMaterial({
        color: 0xf0be6e,
        metalness: 0.82,
        roughness: 0.28,
        emissive: new THREE.Color(0x1a140d),
        emissiveIntensity: 0.04,
        envMap: galleryEnvMap,
        envMapIntensity: 1.15,
        side: THREE.BackSide,
    });
    // 3. Sculpted Spun-Brass & Matte-Black Conical Architectural Pendant Lamp
    const pendantPivotPos = new THREE.Vector3(-0.22, 4.46, 1.66);
    const pendantCordLen = 1.96;
    const pendantPivotGroup = new THREE.Group();
    pendantPivotGroup.position.copy(pendantPivotPos);
    scene.add(pendantPivotGroup);
    // Braided vertical pendant suspension cord
    const pendantCordMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, pendantCordLen, 14), cordFabricMaterial);
    pendantCordMesh.position.set(0, -pendantCordLen * 0.5, 0);
    pendantPivotGroup.add(pendantCordMesh);
    // Mid-cord solid brass tension-splitter collar (couples to the right-side pull-cord)
    const splitterCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.085, 24), brushedBrassMaterial);
    splitterCollar.position.set(0, -pendantCordLen * 0.48, 0);
    pendantPivotGroup.add(splitterCollar);
    // Articulated Lamp Shade Assembly at end of suspension cord
    const shadeGroup = new THREE.Group();
    shadeGroup.position.set(0, -pendantCordLen, 0);
    pendantPivotGroup.add(shadeGroup);
    // Lathe-turned solid brass strain-relief finial & knurled neck
    const finialProfile = [
        new THREE.Vector2(0.0, 0.22),
        new THREE.Vector2(0.042, 0.22),
        new THREE.Vector2(0.056, 0.18),
        new THREE.Vector2(0.056, 0.11),
        new THREE.Vector2(0.095, 0.08),
        new THREE.Vector2(0.128, 0.02),
        new THREE.Vector2(0.135, 0.0),
    ];
    const finialMesh = new THREE.Mesh(new THREE.LatheGeometry(finialProfile, 36), brushedBrassMaterial);
    shadeGroup.add(finialMesh);
    // Outer matte-black architectural conical shade (SpotLight cone handles beam cutoff cleanly without near-plane self-shadow clipping)
    const shadeHeight = 0.5;
    const shadeTopR = 0.134;
    const shadeBotR = 0.68;
    const outerConeGeo = new THREE.CylinderGeometry(shadeTopR, shadeBotR, shadeHeight, 56, 1, true);
    const outerConeMesh = new THREE.Mesh(outerConeGeo, matteBlackShadeMaterial);
    outerConeMesh.position.set(0, -shadeHeight * 0.5, 0);
    shadeGroup.add(outerConeMesh);
    // Inner spun-brass golden reflector liner
    const innerConeGeo = new THREE.CylinderGeometry(shadeTopR * 0.97, shadeBotR * 0.988, shadeHeight * 0.985, 56, 1, true);
    const innerConeMesh = new THREE.Mesh(innerConeGeo, innerBrassReflectorMaterial);
    innerConeMesh.position.set(0, -shadeHeight * 0.5, 0);
    shadeGroup.add(innerConeMesh);
    // Gleaming rolled solid-brass bottom shade lip
    const brassRimTorus = new THREE.Mesh(new THREE.TorusGeometry(shadeBotR, 0.019, 16, 64), brushedBrassMaterial);
    brassRimTorus.rotation.x = Math.PI * 0.5;
    brassRimTorus.position.set(0, -shadeHeight, 0);
    shadeGroup.add(brassRimTorus);
    // Hand-blown glass filament bulb inside conical shade
    const bulbMaterial = new THREE.MeshStandardMaterial({
        color: 0xfff5e4,
        roughness: 0.15,
        metalness: 0.05,
        emissive: new THREE.Color(0x472812),
        emissiveIntensity: 0.08,
    });
    const bulbMesh = new THREE.Mesh(new THREE.SphereGeometry(0.105, 24, 20), bulbMaterial);
    bulbMesh.scale.set(0.88, 1.28, 0.88);
    bulbMesh.position.set(0, -0.27, 0);
    shadeGroup.add(bulbMesh);
    // Volumetric Tungsten Air-Haze Cone parented to shadeGroup
    const hazeMaterial = createVolumetricHazeMaterial();
    const hazeLength = 6.6;
    const hazeGeo = new THREE.CylinderGeometry(0.64, 4.9, hazeLength, 48, 1, true);
    // Shift cylinder so top mouth sits at (0, -shadeHeight + 0.03, 0) and aims slightly back toward wall
    hazeGeo.translate(0, -hazeLength * 0.5, 0);
    const hazeConeMesh = new THREE.Mesh(hazeGeo, hazeMaterial);
    hazeConeMesh.position.set(0, -shadeHeight + 0.04, 0);
    hazeConeMesh.rotation.x = -0.22; // Angled back toward z = 0 Venetian plaster wall
    hazeConeMesh.renderOrder = 4;
    shadeGroup.add(hazeConeMesh);
    // Dust lives in the room, not on the lamp: the beam sweeps through it
    const beamDust = createRoomDust(opts.dustCount ?? ROOM_DUST.count);
    scene.add(beamDust);
    // The first try, kept for the demo's switch: dust built inside the cone, so it swings with the lamp
    const lampDust = createLampDust(240, hazeLength, 0.64, 4.9);
    lampDust.visible = false;
    hazeConeMesh.add(lampDust);
    // 4. Lighting Rig: Real-Time 2048x2048 PCFSoftShadowMap SpotLight + Moody Twilight Clerestory + Forward Brass Accents
    const ambientLight = new THREE.AmbientLight(0x28231e, LAMP_PRESETS.off.ambientIntensity);
    scene.add(ambientLight);
    // Focused Moody Museum Twilight Clerestory SpotLight (leaves outer wall in #12100E twilight charcoal while sculpting 3D relief)
    const clerestoryLight = new THREE.SpotLight(0xb4c0d2, LAMP_PRESETS.off.clerestoryIntensity, 22.0, 0.96, 0.95, 1.25);
    clerestoryLight.position.set(-4.3, 4.4, 6.8);
    clerestoryLight.target.position.set(-0.18, -0.26, 0.0);
    clerestoryLight.castShadow = true;
    clerestoryLight.shadow.mapSize.set(1024, 1024);
    clerestoryLight.shadow.camera.near = 0.35;
    clerestoryLight.shadow.camera.far = 14.5;
    clerestoryLight.shadow.bias = -0.0003;
    clerestoryLight.shadow.normalBias = 0.018;
    scene.add(clerestoryLight);
    scene.add(clerestoryLight.target);
    // Dual forward-aimed (+Z) Champagne Specular Accents for the right-side solid brass acorn & bead chain
    // Because target.z (1.88) > light.z (0.48), these cones point strictly AWAY from the z = 0 wall (zero wall spill!)
    const brassRimLight = new THREE.SpotLight(0xffe2b5, LAMP_PRESETS.off.brassRimIntensity, 5.4, 0.62, 0.92, 1.45);
    brassRimLight.position.set(1.75, 1.35, 0.48);
    brassRimLight.target.position.set(3.32, 0.15, 1.88);
    scene.add(brassRimLight);
    scene.add(brassRimLight.target);
    const brassKeyLight = new THREE.SpotLight(0xffe9c8, LAMP_PRESETS.off.brassRimIntensity * 0.78, 5.4, 0.6, 0.92, 1.45);
    brassKeyLight.position.set(4.65, 2.05, 0.52);
    brassKeyLight.target.position.set(3.18, 0.1, 1.88);
    scene.add(brassKeyLight);
    scene.add(brassKeyLight.target);
    // Primary Swinging Shadow-Casting Pendant SpotLight (2048x2048 PCFSoftShadowMap)
    // decay = 1.12 yields rich, velvety #F5E3C8 2700K Venetian plaster inside cone while outer wall sinks to #12100E
    const spotLight = new THREE.SpotLight(LAMP_PRESETS.tungsten.spotColor, 0.0, 18.5, 1.08, 0.85, 1.12);
    spotLight.castShadow = true;
    spotLight.shadow.mapSize.set(2048, 2048);
    spotLight.shadow.camera.near = 0.35;
    spotLight.shadow.camera.far = 14.5;
    spotLight.shadow.focus = 0.92;
    spotLight.shadow.bias = -0.00022;
    spotLight.shadow.normalBias = 0.016;
    spotLight.shadow.radius = firstTry ? PLAIN_SHADOW_RADIUS : CONTACT_SHADOW_RADIUS; // above 50 opts this light into the contact-hardening path
    spotLight.position.set(0, -0.34, 0.02);
    shadeGroup.add(spotLight);
    scene.add(spotLight.target);
    // Subtle Warm Venetian Plaster Bounce Fill Light
    const bounceLight = new THREE.PointLight(LAMP_PRESETS.off.bounceColor, LAMP_PRESETS.off.bounceIntensity, 11.0, 1.6);
    bounceLight.position.set(-0.2, -0.2, 3.2);
    scene.add(bounceLight);
    // 5. Lamp State Management & UI Synchronization
    let currentMode = 'off';
    // Smooth interpolated lighting state (for authentic incandescent filament thermal inertia)
    const liveColorSpot = new THREE.Color(LAMP_PRESETS.off.spotColor);
    const liveColorBounce = new THREE.Color(LAMP_PRESETS.off.bounceColor);
    const liveColorCone = new THREE.Color(LAMP_PRESETS.off.coneColor);
    const liveColorBulb = new THREE.Color(LAMP_PRESETS.off.bulbEmissive);
    const liveColorInner = new THREE.Color(LAMP_PRESETS.off.innerShadeEmissive);
    const targetColorTmp = new THREE.Color();
    let liveSpotIntensity = 0.0;
    let liveSpotPenumbra = LAMP_PRESETS.off.spotPenumbra;
    let liveBounceIntensity = LAMP_PRESETS.off.bounceIntensity;
    let liveConeOpacity = 0.0;
    let liveBulbEmissive = LAMP_PRESETS.off.bulbEmissiveIntensity;
    let liveInnerEmissive = LAMP_PRESETS.off.innerShadeEmissiveIntensity;
    let liveInnerEnv = LAMP_PRESETS.off.innerShadeEnvIntensity;
    let liveClerestory = LAMP_PRESETS.off.clerestoryIntensity;
    let liveAmbient = LAMP_PRESETS.off.ambientIntensity;
    let liveBrassRim = LAMP_PRESETS.off.brassRimIntensity;
    // Optional DOM the lamp drives: mode buttons, a live status line and a tag that follows the acorn
    const pillButtons = Array.from(opts.modeButtons ?? []);
    const statusEl = opts.status ?? null;
    const pullTag = opts.pullTag ?? null;
    // Filament warm-up flicker, played once when the entrance switches the lamp on
    let flickerStart = -1;
    let entranceFlickerPending = !REDUCED_MOTION;
    const FLICKER_KEYS = [
        [0, 0], [0.05, 0.5], [0.09, 0.06], [0.17, 0.62], [0.23, 0.18], [0.36, 0.86], [0.46, 0.58], [0.7, 1],
    ];
    function flickerFactor(nowMs) {
        if (flickerStart < 0)
            return 1;
        const t = (nowMs - flickerStart) * 0.001;
        if (t >= 0.7) {
            flickerStart = -1;
            return 1;
        }
        for (let i = 1; i < FLICKER_KEYS.length; i++) {
            const [t1, v1] = FLICKER_KEYS[i];
            if (t <= t1) {
                const [t0, v0] = FLICKER_KEYS[i - 1];
                return v0 + (v1 - v0) * ((t - t0) / (t1 - t0));
            }
        }
        return 1;
    }
    function applyLampMode(mode, instant = false) {
        const wasOff = currentMode === 'off';
        currentMode = mode;
        root.setAttribute('data-lamp-mode', mode);
        root.classList.toggle('is-lit', mode !== 'off' || root.classList.contains('is-lit'));
        emit('onMode', mode);
        audio.setLampMode(mode);
        if (statusEl)
            statusEl.textContent = MODE_STATUS[mode];
        if (wasOff && mode !== 'off' && entranceFlickerPending && !instant) {
            entranceFlickerPending = false;
            flickerStart = clockSec * 1000;
        }
        for (const btn of pillButtons) {
            const isMatch = btn.dataset.mode === mode;
            btn.classList.toggle('is-active', isMatch);
            btn.setAttribute('aria-pressed', String(isMatch));
            btn.tabIndex = isMatch ? 0 : -1;
        }
        if (instant) {
            const p = LAMP_PRESETS[mode];
            liveColorSpot.setHex(p.spotColor);
            liveColorBounce.setHex(p.bounceColor);
            liveColorCone.setHex(p.coneColor);
            liveColorBulb.setHex(p.bulbEmissive);
            liveColorInner.setHex(p.innerShadeEmissive);
            liveSpotIntensity = p.spotIntensity;
            liveSpotPenumbra = p.spotPenumbra;
            liveBounceIntensity = p.bounceIntensity;
            liveConeOpacity = p.coneOpacity;
            liveBulbEmissive = p.bulbEmissiveIntensity;
            liveInnerEmissive = p.innerShadeEmissiveIntensity;
            liveInnerEnv = p.innerShadeEnvIntensity;
            liveClerestory = p.clerestoryIntensity;
            liveAmbient = p.ambientIntensity;
            liveBrassRim = p.brassRimIntensity;
        }
    }
    function cycleNextLampMode() {
        const idx = CYCLE_ORDER.indexOf(currentMode);
        const nextMode = CYCLE_ORDER[(idx + 1) % CYCLE_ORDER.length];
        applyLampMode(nextMode, false);
    }
    // 6. Coupled Pendant Pendulum State & 28-Node Verlet Brass Pull-Cord
    let pendantAngle = 0.0; // Lateral Z-rotation angle (radians; + swings shade right)
    let pendantAngularVel = 0.0;
    let pendantDepthAngle = 0.0; // Subtle X-rotation gallery depth sway
    let pendantDepthVel = 0.0;
    const splitterWorldPos = new THREE.Vector3();
    const bulbWorldPos = new THREE.Vector3();
    const verletCord = new VerletPullCord(brushedBrassMaterial, matteBlackShadeMaterial, cordFabricMaterial, {
        onSwitchDetentClick: () => {
            audio.playSwitchDetentClick();
            cycleNextLampMode();
        },
        onSwitchReturnSnick: () => {
            audio.playSwitchReturnSnick(0);
        },
        onBeadChainMotion: (curvatureVel) => {
            audio.triggerBeadChainGrain(curvatureVel);
        },
    });
    scene.add(verletCord.group);
    // Wire UI Temperature Switch Pills
    for (const btn of pillButtons) {
        btn.addEventListener('keydown', (e) => {
            const i = pillButtons.indexOf(btn);
            let next = -1;
            if (e.key === 'ArrowRight' || e.key === 'ArrowDown')
                next = (i + 1) % pillButtons.length;
            else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp')
                next = (i - 1 + pillButtons.length) % pillButtons.length;
            else if (e.key === 'Home')
                next = 0;
            else if (e.key === 'End')
                next = pillButtons.length - 1;
            if (next < 0)
                return;
            e.preventDefault();
            pillButtons[next].focus();
            pillButtons[next].click();
        });
        btn.addEventListener('click', () => {
            const targetMode = btn.dataset.mode;
            if (targetMode)
                selectMode(targetMode);
        });
    }
    // Choosing a stop from outside the cord: the same click, and a small tug on the chain
    function selectMode(targetMode) {
        cancelAutoPull();
        audio.unlock();
        applyLampMode(targetMode, false);
        audio.playSwitchDetentClick();
        audio.playSwitchReturnSnick(0.11);
        verletCord.triggerPillSwitchTug();
        pendantAngularVel += 0.085;
    }
    // 6b. Scripted pull: the same grab a hand makes, eased down past the detent and released.
    // Plays once as the entrance and again whenever the Pull tag is pressed (keyboard path).
    const autoPull = { active: false, t0: 0, baseY: 0, baseX: 0, baseZ: 0, user: false };
    const pullTarget = new THREE.Vector3();
    function startAutoPull(byUser) {
        if (verletCord.isDragging)
            return;
        const tip = verletCord.acornWorldPosition;
        autoPull.baseX = tip.x;
        autoPull.baseY = tip.y + 0.26;
        autoPull.baseZ = tip.z;
        autoPull.t0 = clockSec * 1000;
        autoPull.active = true;
        autoPull.user = byUser;
        verletCord.beginGrab(verletCord.nodeCount - 1, pullTarget.set(autoPull.baseX, autoPull.baseY, autoPull.baseZ));
    }
    function cancelAutoPull() {
        if (!autoPull.active)
            return;
        autoPull.active = false;
        if (verletCord.isDragging)
            verletCord.endGrab();
    }
    function stepAutoPull(nowMs, dt) {
        if (!autoPull.active)
            return;
        const t = nowMs - autoPull.t0;
        const down = 0.44;
        if (t < 300) {
            const k = 1 - Math.pow(1 - t / 300, 3);
            verletCord.updateGrab(pullTarget.set(autoPull.baseX + 0.02 * k, autoPull.baseY - down * k, autoPull.baseZ + 0.05 * k), dt);
        }
        else if (t > 400) {
            autoPull.active = false;
            const impulse = verletCord.endGrab();
            pendantAngularVel = THREE.MathUtils.clamp(pendantAngularVel + impulse + 0.16, -2.3, 2.3);
        }
    }
    function markUserPulled() {
        root.classList.add('has-pulled');
        emit('onUserPull');
    }
    if (pullTag) {
        pullTag.addEventListener('click', () => {
            audio.unlock();
            markUserPulled();
            startAutoPull(true);
        });
    }
    // 7. Pointer Raycasting & Tactile Grab / Pull / Flick Interaction
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const dragPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -verletCord.anchorPos.z);
    const dragHitWorld = new THREE.Vector3();
    const grabOffset = new THREE.Vector3();
    let activePointerId = null;
    let draggingShadeDirectly = false;
    let lastShadeDragX = 0;
    let lastPointerTime = performance.now();
    function updatePointerNdc(clientX, clientY) {
        const rect = renderer.domElement.getBoundingClientRect();
        pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    }
    function hitTestPendantShade() {
        const hits = raycaster.intersectObjects([outerConeMesh, brassRimTorus, finialMesh], false);
        return hits.length > 0;
    }
    renderer.domElement.addEventListener('pointermove', (e) => {
        updatePointerNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(pointerNdc, camera);
        const now = performance.now();
        const dt = Math.max(0.001, (now - lastPointerTime) * 0.001);
        lastPointerTime = now;
        if (activePointerId === e.pointerId && verletCord.isDragging) {
            dragPlane.constant = -verletCord.anchorPos.z;
            if (raycaster.ray.intersectPlane(dragPlane, dragHitWorld)) {
                dragHitWorld.add(grabOffset);
                verletCord.updateGrab(dragHitWorld, dt);
            }
            return;
        }
        if (activePointerId === e.pointerId && draggingShadeDirectly) {
            dragPlane.constant = -pendantPivotPos.z;
            if (raycaster.ray.intersectPlane(dragPlane, dragHitWorld)) {
                const dx = dragHitWorld.x - lastShadeDragX;
                lastShadeDragX = dragHitWorld.x;
                pendantAngle = THREE.MathUtils.clamp(pendantAngle + dx * 0.34, -0.62, 0.62);
                pendantAngularVel = THREE.MathUtils.clamp((dx / dt) * 0.24, -2.2, 2.2);
            }
            return;
        }
        // Hover cursor affordance
        const cordHit = verletCord.hitTestRay(raycaster.ray);
        const shadeHit = !cordHit && hitTestPendantShade();
        container.classList.toggle('is-hover-cord', Boolean(cordHit || shadeHit));
    });
    renderer.domElement.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse')
            return;
        audio.unlock();
        updatePointerNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(pointerNdc, camera);
        const cordHit = verletCord.hitTestRay(raycaster.ray);
        if (cordHit) {
            cancelAutoPull();
            markUserPulled();
            activePointerId = e.pointerId;
            draggingShadeDirectly = false;
            dragPlane.constant = -verletCord.anchorPos.z;
            if (raycaster.ray.intersectPlane(dragPlane, dragHitWorld)) {
                const nodePos = cordHit.nodeIndex === verletCord.nodeCount - 1
                    ? verletCord.acornWorldPosition.clone().setY(cordHit.hitPoint.y + 0.24)
                    : cordHit.hitPoint;
                grabOffset.subVectors(nodePos, dragHitWorld);
                verletCord.beginGrab(cordHit.nodeIndex, nodePos);
            }
            else {
                grabOffset.set(0, 0, 0);
                verletCord.beginGrab(cordHit.nodeIndex, cordHit.hitPoint);
            }
            lastPointerTime = performance.now();
            container.classList.add('is-dragging-cord');
            try {
                renderer.domElement.setPointerCapture(e.pointerId);
            }
            catch {
                // Synthetic pointer events in automated harnesses may omit active pointerId registration
            }
            return;
        }
        if (hitTestPendantShade()) {
            activePointerId = e.pointerId;
            draggingShadeDirectly = true;
            dragPlane.constant = -pendantPivotPos.z;
            if (raycaster.ray.intersectPlane(dragPlane, dragHitWorld)) {
                lastShadeDragX = dragHitWorld.x;
            }
            lastPointerTime = performance.now();
            container.classList.add('is-dragging-cord');
            try {
                renderer.domElement.setPointerCapture(e.pointerId);
            }
            catch {
                // Safe fallback for synthetic events
            }
        }
    });
    function finishPointerInteraction(e) {
        if (activePointerId !== e.pointerId)
            return;
        if (verletCord.isDragging) {
            const angularImpulse = verletCord.endGrab();
            pendantAngularVel = THREE.MathUtils.clamp(pendantAngularVel + angularImpulse, -2.3, 2.3);
            pendantDepthVel += (Math.random() - 0.5) * 0.14;
        }
        draggingShadeDirectly = false;
        activePointerId = null;
        container.classList.remove('is-dragging-cord');
        try {
            if (renderer.domElement.hasPointerCapture(e.pointerId)) {
                renderer.domElement.releasePointerCapture(e.pointerId);
            }
        }
        catch {
            // Ignore synthetic pointer capture release
        }
    }
    renderer.domElement.addEventListener('pointerup', finishPointerInteraction);
    renderer.domElement.addEventListener('pointercancel', finishPointerInteraction);
    // 8. Responsive Framing (keeps monumental 3D wall typography + right-side brass pull-cord framed on all screens)
    function handleResize() {
        const w = window.innerWidth;
        const h = Math.max(1, window.innerHeight);
        const aspect = w / h;
        camera.aspect = aspect;
        // Pull camera back smoothly on narrow/portrait screens so neither typography nor pull-cord clips
        const baseZ = 11.2;
        camera.position.z = aspect < 1.55 ? baseZ * Math.min(1.85, 1.55 / Math.max(0.68, aspect)) : baseZ;
        camera.updateProjectionMatrix();
        // Keep brass pull-cord comfortably positioned in the right ~22% of the viewport
        const distToCordPlane = camera.position.z - verletCord.anchorPos.z;
        const halfVisH = distToCordPlane * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
        const halfVisW = halfVisH * aspect;
        const desiredAnchorX = THREE.MathUtils.clamp(halfVisW * 0.55, 2.65, 3.45);
        verletCord.setAnchorX(desiredAnchorX);
        renderer.setSize(w, h);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        sizeRoomDust(beamDust, renderer, camera);
        lampDust.material.uniforms.uPixelRatio.value = renderer.getPixelRatio();
    }
    handleResize();
    window.addEventListener('resize', handleResize);
    // 9. Deterministic QA Hook: window.__triggerShowcaseActive()
    // Note: QA harness runs a pointer drag FIRST, calls window.__triggerShowcaseActive(), waits 450ms, and captures active.png.
    const showActive = () => {
        autoPull.active = false;
        entranceFlickerPending = false;
        // Cleanly release any in-flight pointer drag from preliminary QA gesture
        if (verletCord.isDragging) {
            verletCord.endGrab();
        }
        draggingShadeDirectly = false;
        activePointerId = null;
        container.classList.remove('is-dragging-cord');
        // Switch lamp ON immediately to blazing golden 2700K Tungsten radiance
        applyLampMode('tungsten', true);
        // Tuned harmonic initial conditions (theta0 = +0.345 rad, omega0 = +0.62 rad/s with natural freq ~2.12 rad/s)
        // so the pendant sweeps smoothly outward and hits peak ~26 deg (+0.455 rad) right at t = +450ms!
        pendantAngle = 0.345;
        pendantAngularVel = 0.62;
        pendantDepthAngle = 0.045;
        pendantDepthVel = 0.05;
        // Synchronize the 28-node Verlet brass bead-chain & gleaming solid-brass acorn into a sweeping outward arc
        verletCord.triggerDramaticSwing(0.28, 0.56);
    };
    // Entrance: the room opens in moonlight, then the cord pulls itself once and the filament
    // flickers up to tungsten. Reduced motion starts lit and still.
    applyLampMode('off', true);
    if (REDUCED_MOTION) {
        entranceFlickerPending = false;
        applyLampMode('tungsten', true);
        root.classList.add('is-ready', 'is-lit');
        emit('onReady');
    }
    // The entrance clock starts at the first presented frame, not at bootstrap: the first shader
    // compile can take a second on its own, and the moonlit beat would be lost behind it.
    let framesDrawn = 0;
    function beginEntrance() {
        if (REDUCED_MOTION)
            return;
        window.setTimeout(() => { root.classList.add('is-ready'); emit('onReady'); }, 250);
        if (opts.entrance === false)
            return;
        window.setTimeout(() => {
            if (currentMode === 'off' && !verletCord.isDragging)
                startAutoPull(false);
        }, 1300);
    }
    // Sharp plaster: 2048 bake in a Worker, swapped in when ready (3d-high-resolution-textures)
    startHiResPlasterBake(2048, (fields) => {
        const maps = plasterMapsFromFields(fields, maxAniso);
        for (const m of [wallMaterial, reliefMaterial]) {
            m.map = maps.albedoMap;
            m.normalMap = maps.normalMap;
            m.roughnessMap = maps.roughnessMap;
            m.needsUpdate = true;
        }
        textures.albedoMap.dispose();
        textures.normalMap.dispose();
        textures.roughnessMap.dispose();
        root.dataset.plaster = '2048';
    });
    // Pause the loop with the tab (optimize-web-animations); the first frame back has dt reset
    let rafId = 0;
    let running = true;
    document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
            running = false;
            cancelAnimationFrame(rafId);
        }
        else if (!running) {
            running = true;
            prevTime = performance.now();
            rafId = requestAnimationFrame(animate);
        }
    });
    // The pendant's pose and everything aimed by it. The loop calls these every frame, the checks call
    // them directly after debug.pose()
    function applyPose() {
        pendantPivotGroup.rotation.z = pendantAngle;
        pendantPivotGroup.rotation.x = pendantDepthAngle;
        // Counter-articulate shade subtly inward so the beam & volumetric cone rake across the center typography
        shadeGroup.rotation.z = -pendantAngle * 0.24;
        pendantPivotGroup.updateMatrixWorld(true);
        splitterCollar.getWorldPosition(splitterWorldPos);
        bulbMesh.getWorldPosition(bulbWorldPos);
    }
    function aimLight() {
        // Aim SpotLight pool across LIGHT / SHAPES / MATTER while swinging dynamically with the shade
        const swingTargetX = pendantPivotPos.x + Math.sin(pendantAngle) * 0.92;
        const swingTargetY = -0.44 - (1 - Math.cos(pendantAngle)) * 0.18;
        spotLight.target.position.set(swingTargetX, swingTargetY, 0.0);
        spotLight.target.updateMatrixWorld();
        // Move warm plaster bounce fill light dynamically with the swinging spotlight pool
        bounceLight.position.set(THREE.MathUtils.lerp(-0.2, swingTargetX * 0.65, 0.75), -0.25, 3.3);
        // The beam reaches the dust as two uniforms: its mouth and its axis
        aimRoomDust(beamDust, hazeConeMesh);
    }
    // X-ray: the parts that move. The beam's cone, the box of air the dust lives in, every mote
    // (unlit ones in blue) and the 29 nodes of the chain
    const xrayLine = new THREE.LineBasicMaterial({ color: 0x8fb4ff, transparent: true, opacity: 0.45, depthTest: false });
    const coneWireGeo = new THREE.CylinderGeometry(0.64, 4.9, hazeLength, 16, 1, true);
    coneWireGeo.translate(0, -hazeLength * 0.5, 0);
    const coneWire = new THREE.LineSegments(new THREE.WireframeGeometry(coneWireGeo), xrayLine);
    coneWire.renderOrder = 9;
    hazeConeMesh.add(coneWire);
    const dustBox = new THREE.Box3Helper(new THREE.Box3(ROOM_DUST.boxMin.clone(), ROOM_DUST.boxMin.clone().add(ROOM_DUST.boxSize)), 0x8fb4ff);
    dustBox.material.depthTest = false;
    dustBox.material.transparent = true;
    dustBox.material.opacity = 0.35;
    scene.add(dustBox);
    const nodeGeo = new THREE.BufferGeometry();
    nodeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verletCord.nodeCount * 3), 3));
    const cordNodes = new THREE.Points(nodeGeo, new THREE.PointsMaterial({ color: 0xff7a45, size: 5, sizeAttenuation: false, depthTest: false }));
    cordNodes.frustumCulled = false;
    cordNodes.renderOrder = 10;
    scene.add(cordNodes);
    function updateXray() {
        const arr = nodeGeo.attributes.position.array;
        verletCord.nodes.forEach((n, i) => { arr[i * 3] = n.pos.x; arr[i * 3 + 1] = n.pos.y; arr[i * 3 + 2] = n.pos.z; });
        nodeGeo.attributes.position.needsUpdate = true;
    }
    function setXray(on) {
        xray = !!on;
        coneWire.visible = dustBox.visible = cordNodes.visible = xray;
        for (const d of [beamDust, lampDust])
            d.material.uniforms.uShowAll.value = xray ? 1 : 0;
        if (xray)
            updateXray();
    }
    setXray(false);
    function setFirstTry(on) {
        firstTry = !!on;
        spotLight.shadow.radius = firstTry ? PLAIN_SHADOW_RADIUS : CONTACT_SHADOW_RADIUS;
    }
    // Replay the entrance: the lamp goes out, then the cord pulls itself again
    function replay() {
        cancelAutoPull();
        applyLampMode('off', false);
        root.classList.remove('is-lit', 'has-pulled');
        entranceFlickerPending = !REDUCED_MOTION;
        window.setTimeout(() => {
            if (currentMode === 'off' && !verletCord.isDragging)
                startAutoPull(false);
        }, 1300 / Math.max(timeScale, 0.25));
    }
    const toScreen = (v) => {
        const p = v.clone().project(camera);
        return { x: (p.x * 0.5 + 0.5) * window.innerWidth, y: (-p.y * 0.5 + 0.5) * window.innerHeight };
    };
    // 10. Main Physics & Render Loop
    let prevTime = performance.now();
    const tagWorld = new THREE.Vector3();
    function animate(nowMs) {
        if (!running)
            return;
        rafId = requestAnimationFrame(animate);
        const rawDt = (nowMs - prevTime) * 0.001;
        prevTime = nowMs;
        const dt = Math.min(Math.max(rawDt, 0.001), 0.033) * timeScale;
        clockSec += Math.min(Math.max(rawDt, 0), 0.1) * timeScale;
        const elapsedSec = clockSec;
        const motionSec = REDUCED_MOTION ? 5.2 : heldClock ?? elapsedSec;
        stepAutoPull(clockSec * 1000, dt);
        // Step overhead pendant pendulum physics (omega_0 = sqrt(8.9 / 1.96) = 2.13 rad/s -> dignified 2.95s architectural period)
        if (!draggingShadeDirectly && !frozen) {
            const omegaSq = 4.54;
            const damping = 0.32;
            const ambientDraft = REDUCED_MOTION ? 0 : Math.sin(elapsedSec * 0.72) * 0.008;
            const angularAccel = -omegaSq * Math.sin(pendantAngle) -
                damping * pendantAngularVel +
                verletCord.coupledPendantTorque * 0.42 +
                ambientDraft;
            pendantAngularVel += angularAccel * dt;
            pendantAngle = THREE.MathUtils.clamp(pendantAngle + pendantAngularVel * dt, -0.68, 0.68);
            const depthAccel = -3.8 * Math.sin(pendantDepthAngle) - 0.45 * pendantDepthVel;
            pendantDepthVel += depthAccel * dt;
            pendantDepthAngle = THREE.MathUtils.clamp(pendantDepthAngle + pendantDepthVel * dt, -0.18, 0.18);
        }
        applyPose();
        // Step 28-node Verlet brass pull-cord & spring-loaded 18mm canopy microswitch
        if (!frozen)
            verletCord.step(dt, pendantAngle, pendantAngularVel, splitterWorldPos);
        aimLight();
        // Smooth incandescent filament thermal inertia & color temperature transitions
        const preset = LAMP_PRESETS[currentMode];
        const blendRate = 1.0 - Math.exp(-dt * (currentMode === 'off' ? 9.5 : 12.0));
        liveColorSpot.lerp(targetColorTmp.setHex(preset.spotColor), blendRate);
        liveColorBounce.lerp(targetColorTmp.setHex(preset.bounceColor), blendRate);
        liveColorCone.lerp(targetColorTmp.setHex(preset.coneColor), blendRate);
        liveColorBulb.lerp(targetColorTmp.setHex(preset.bulbEmissive), blendRate);
        liveColorInner.lerp(targetColorTmp.setHex(preset.innerShadeEmissive), blendRate);
        // Subtle organic candle-flame breath in 2100K Candle mode
        const candleBreath = currentMode === 'candle'
            ? 1.0 +
                0.032 * Math.sin(elapsedSec * 5.7) +
                0.018 * Math.sin(elapsedSec * 11.3 + 1.4)
            : 1.0;
        liveSpotIntensity = THREE.MathUtils.lerp(liveSpotIntensity, preset.spotIntensity * candleBreath, blendRate);
        liveSpotPenumbra = THREE.MathUtils.lerp(liveSpotPenumbra, preset.spotPenumbra, blendRate);
        liveBounceIntensity = THREE.MathUtils.lerp(liveBounceIntensity, preset.bounceIntensity * candleBreath, blendRate);
        liveConeOpacity = THREE.MathUtils.lerp(liveConeOpacity, preset.coneOpacity * candleBreath, blendRate);
        liveBulbEmissive = THREE.MathUtils.lerp(liveBulbEmissive, preset.bulbEmissiveIntensity * candleBreath, blendRate);
        liveInnerEmissive = THREE.MathUtils.lerp(liveInnerEmissive, preset.innerShadeEmissiveIntensity * candleBreath, blendRate);
        liveInnerEnv = THREE.MathUtils.lerp(liveInnerEnv, preset.innerShadeEnvIntensity, blendRate);
        liveClerestory = THREE.MathUtils.lerp(liveClerestory, preset.clerestoryIntensity, blendRate);
        liveAmbient = THREE.MathUtils.lerp(liveAmbient, preset.ambientIntensity, blendRate);
        liveBrassRim = THREE.MathUtils.lerp(liveBrassRim, preset.brassRimIntensity, blendRate);
        const flicker = flickerFactor(clockSec * 1000);
        spotLight.color.copy(liveColorSpot);
        spotLight.intensity = liveSpotIntensity * flicker;
        spotLight.penumbra = liveSpotPenumbra;
        // Always visible: toggling visibility changes the light count and recompiles every shader
        bounceLight.color.copy(liveColorBounce);
        bounceLight.intensity = liveBounceIntensity * (0.3 + 0.7 * flicker);
        clerestoryLight.intensity = liveClerestory;
        ambientLight.intensity = liveAmbient;
        brassRimLight.intensity = liveBrassRim;
        brassKeyLight.intensity = liveBrassRim * 0.78;
        bulbMaterial.emissive.copy(liveColorBulb);
        bulbMaterial.emissiveIntensity = liveBulbEmissive * flicker;
        innerBrassReflectorMaterial.emissive.copy(liveColorInner);
        innerBrassReflectorMaterial.emissiveIntensity = liveInnerEmissive * flicker;
        innerBrassReflectorMaterial.envMapIntensity = liveInnerEnv;
        hazeMaterial.uniforms.uColor.value.copy(liveColorCone);
        hazeMaterial.uniforms.uOpacity.value = liveConeOpacity * flicker;
        hazeMaterial.uniforms.uTime.value = motionSec;
        hazeConeMesh.visible = liveConeOpacity > 0.001;
        // Dust: the room's motes (or the first try's, riding in the cone), lit by this frame's beam
        for (const d of [beamDust, lampDust]) {
            const u = d.material.uniforms;
            u.uTime.value = motionSec;
            u.uOpacity.value = (liveConeOpacity / 0.135) * flicker;
            u.uColor.value.copy(liveColorCone);
            u.uShowAll.value = xray ? 1 : 0;
        }
        beamDust.visible = !firstTry && (hazeConeMesh.visible || xray);
        lampDust.visible = firstTry;
        if (xray)
            updateXray();
        // The Pull tag hangs beside the acorn, wherever the cord has swung to
        if (pullTag) {
            const acorn = verletCord.acornWorldPosition;
            if (window.innerWidth <= 720) {
                // A fifth of the way down the chain, which is still above the headline on a phone
                tagWorld.lerpVectors(verletCord.anchorPos, acorn, 0.2);
            }
            else {
                tagWorld.copy(acorn);
                tagWorld.y += 0.1;
            }
            tagWorld.project(camera);
            const sx = (tagWorld.x * 0.5 + 0.5) * window.innerWidth;
            const sy = (-tagWorld.y * 0.5 + 0.5) * window.innerHeight;
            pullTag.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0)`;
        }
        renderer.render(scene, camera);
        if (++framesDrawn === 2)
            beginEntrance();
    }
    rafId = requestAnimationFrame(animate);
    const api = {
        renderer, scene, camera, spotLight,
        cord: verletCord, dust: beamDust, firstTryDust: lampDust, haze: hazeConeMesh, type: typographyGroup,
        get mode() { return currentMode; },
        setMode: selectMode,
        cycle: cycleNextLampMode,
        pull() { audio.unlock(); markUserPulled(); startAutoPull(true); },
        replay,
        showActive,
        get timeScale() { return timeScale; },
        set timeScale(v) { timeScale = Math.max(0, +v || 0); },
        get xray() { return xray; },
        set xray(v) { setXray(v); },
        get firstTry() { return firstTry; },
        set firstTry(v) { setFirstTry(v); },
        get pendant() { return { angle: pendantAngle, velocity: pendantAngularVel }; },
        get clock() { return clockSec; },
        acornScreen: () => toScreen(verletCord.acornWorldPosition),
        // For checks and teaching: hold the scene still and render on demand
        debug: {
            THREE,
            freeze(on = true) { frozen = !!on; if (frozen) { pendantAngularVel = 0; pendantDepthVel = 0; } },
            pose(angle, depth = 0) { pendantAngle = angle; pendantDepthAngle = depth; pendantAngularVel = 0; pendantDepthVel = 0; applyPose(); aimLight(); },
            holdClock(sec) { heldClock = sec; for (const d of [beamDust, lampDust]) d.material.uniforms.uTime.value = sec ?? clockSec; },
            setModeInstant(mode) { applyLampMode(mode, true); },
            castLetters(on) { typographyGroup.traverse((o) => { if (o.isMesh) o.castShadow = !!on; }); },
            render() { renderer.render(scene, camera); },
            renderDustOnly() {
                const mask = camera.layers.mask, bg = scene.background;
                camera.layers.set(DUST_LAYER);
                scene.background = null; // clear to transparent black, so only dust has light in it
                renderer.render(scene, camera);
                camera.layers.mask = mask;
                scene.background = bg;
            },
            typeRect() {
                const box = new THREE.Box3().setFromObject(typographyGroup);
                const a = toScreen(new THREE.Vector3(box.min.x, box.max.y, box.max.z)), b = toScreen(new THREE.Vector3(box.max.x, box.min.y, box.max.z));
                return { left: a.x, top: a.y, right: b.x, bottom: b.y };
            },
        },
    };
    return api;
}
