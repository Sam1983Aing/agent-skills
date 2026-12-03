// The studio that shows one Calibre C.01 the way the Chronos page does. Five other skill demos import it, so the API
// below stays small and stable:
//
//   import { createStage } from '<this folder>/stage.js'
//   const stage = createStage({ canvas, edition: 'midnight' })   // builds the watch (blocks for 1 to 6 s)
//   stage.watch                          // buildWatch()'s result: parts, explode, animate, setColorway, clone...
//   stage.view({ yaw: -46, pitch: -28 }) // degrees (and roll, distance, target, fov, offset). The studio turns with the yaw
//   stage.setEdition('glacier')          // swaps materials (never geometry) and sets that edition's exposure
//   stage.resize()                       // after a layout change (it also listens to window resize)
//   stage.render()                       // one frame: the shadow map when due, then the finishing pass
//
// What makes the watch read as Chronos, and where each number came from (Chronos tag `final`):
// - All light comes from the watch's own studio (env.js): HDR cards prefiltered with PMREM. There are no lamps.
// - NeutralToneMapping at exposure 1.2, times a factor per edition: a black watch needs more than a platinum one to
//   read in the same studio (src/v2/main.ts, `EV`).
// - A shadow-only key light (intensity 0) whose shadow darkens the studio's reflections in recesses (finish.js).
// - Pixel ratio: device pixels, capped at 2 on desktop and 1.6 on phones, inside an 8 million pixel budget.
// - Contact shading, a faint glow and local reflections in the finishing pass (post.js). Tone mapping happens there.
// - The pool of warm light behind the watch is CSS under a transparent canvas (Ember palette, src/v2/style.css #sky).
import * as T from 'three';
import { buildWatch } from './watch/index.js';
import { studioPost } from './post.js';

/** The four editions as the page names them, with the exposure factor each needs in the same studio. */
export const EDITIONS = [
    { id: 'midnight', label: 'Midnight', note: 'Black titanium, rose gold', exposure: 1.18 },
    { id: 'glacier', label: 'Glacier', note: 'Platinum, ice blue', exposure: 1 },
    { id: 'verde', label: 'Verde', note: 'Forest green ceramic, pale gold', exposure: 1.06 },
    { id: 'sable', label: 'Sable', note: 'Sand ceramic, rose gold', exposure: .96 },
];
/** The studio's hero angle (front left, low), the one the softboxes were placed for. env is the studio's yaw in radians. */
export const HERO = { yaw: -45.8, pitch: -28.5, roll: 0, distance: 8.2, fov: 24, target: [0, 0, 0], env: .3, offset: [0, 0] };
/** The page's backdrop: a pool of ember light on near black, drawn by CSS behind the transparent canvas. */
export const POOL = 'radial-gradient(ellipse 46% 62% at var(--poolx, 50%) var(--pooly, 50%), #43261a 0%, color-mix(in srgb, #43261a 35%, #0a0605) 45%, transparent 78%), #0a0605';
export const EXPOSURE = 1.2;

const DEG = Math.PI / 180;

/**
 * createStage({ canvas, edition, post, pixelRatio, background, shadowEvery, watch })
 * - post: true (default) for the finishing pass, false to draw straight to the canvas (cheaper, flatter).
 * - pixelRatio: a number to force one, otherwise the page's rule.
 * - background: 'pool' (default) sets POOL on the canvas, null leaves the canvas style alone.
 * - shadowEvery: redraw the shadow map every n frames (2, as in the page's close-ups). invalidate() forces one.
 * - watch: options passed to buildWatch (for example { extra: [() => myParts] }).
 */
export function createStage({ canvas, edition = 'midnight', post = true, pixelRatio, background = 'pool', shadowEvery = 2, watch: watchOpts } = {}) {
    const phone = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
    const renderer = new T.WebGLRenderer({ canvas, antialias: !post, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
    renderer.setClearColor(0x000000, 0);
    renderer.toneMapping = T.NeutralToneMapping;
    renderer.toneMappingExposure = EXPOSURE;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.info.autoReset = false;
    if (background === 'pool') canvas.style.background = POOL;

    const scene = new T.Scene();
    const camera = new T.PerspectiveCamera(HERO.fov, 1, .05, 200);
    const watch = buildWatch(renderer, watchOpts);
    scene.add(watch.root, watch.key, watch.key.target);
    scene.environment = watch.env;
    const finishing = post ? studioPost(renderer, { phone }) : null;

    const KEY_OFFSET = new T.Vector3(-.9, 1.4, 3.2).multiplyScalar(4);   // where the module puts the key light
    const envEuler = new T.Euler(0, 0, 0, 'YXZ');
    const state = { ...HERO, target: [...HERO.target], offset: [...HERO.offset], follow: true };
    let editionId = edition, frame = 0, dirty = true;

    function pixelRatioNow() {
        if (pixelRatio) return pixelRatio;
        const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
        return Math.max(1, Math.min(devicePixelRatio || 1, phone ? 1.6 : 2, Math.sqrt(8e6 / (w * h))));
    }
    /** Place the camera. Angles in degrees, distance in world units (1 unit = 21 mm, the case is 44 mm across). */
    function view(v = {}) {
        Object.assign(state, v);
        if (v.target) state.target = [...v.target];
        if (v.offset) state.offset = [...v.offset];
        const t = new T.Vector3(...state.target), cp = Math.cos(state.pitch * DEG);
        camera.position.set(t.x + Math.sin(state.yaw * DEG) * cp * state.distance, t.y + Math.sin(state.pitch * DEG) * state.distance, t.z + Math.cos(state.yaw * DEG) * cp * state.distance);
        camera.up.set(0, 1, 0);
        camera.lookAt(t);
        if (state.roll) camera.rotateZ(state.roll * DEG);   // roll in degrees about the view axis, as the page's camera keys have
        // Narrow windows widen the lens rather than crop the watch (the page's rule in src/v2/rig.ts).
        const fit = Math.pow(Math.max(1, 1.25 / camera.aspect), .72);
        camera.fov = 2 * Math.atan(Math.tan(state.fov * DEG / 2) * fit) / DEG;
        camera.near = Math.max(.02, state.distance * .02);
        camera.far = Math.max(120, state.distance * 4);
        // offset: [x, y] in fractions of the canvas, to sit the watch beside the copy (the page's lens shift).
        const [ox, oy] = state.offset || [0, 0], w = canvas.width || 1, h = canvas.height || 1;
        if (ox || oy) camera.setViewOffset(w, h, -ox * w, -oy * h, w, h); else camera.clearViewOffset();
        // The pool of light follows the watch across the screen (the page sets --poolx and --pooly the same way).
        canvas.style.setProperty('--poolx', `${(50 + ox * 100).toFixed(2)}%`);
        canvas.style.setProperty('--pooly', `${(50 + oy * 100).toFixed(2)}%`);
        camera.updateProjectionMatrix();
        camera.updateMatrixWorld();
        // The studio turns with the camera, so whatever faces the lens is lit the way the hero angle was tuned.
        // A rotation of the environment by +a about y moves its cards by +a, the same sense as the camera's yaw.
        const env = state.follow ? state.env + (state.yaw - HERO.yaw) * DEG : state.env;
        envEuler.set(0, env, 0, 'YXZ');
        scene.environmentRotation.copy(envEuler);
        watch.setEnvRotation(envEuler);
        // The shadow-only key light turns with it, so the recesses it darkens are the ones facing the lens.
        watch.key.target.position.copy(t);
        watch.key.position.copy(KEY_OFFSET).applyAxisAngle(new T.Vector3(0, 1, 0), env - HERO.env).add(t);
        // No shadow redraw forced here: the regular one every `shadowEvery` frames keeps up with a moving camera.
        return state;
    }
    function resize(w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight) {
        renderer.setPixelRatio(pixelRatioNow());
        renderer.setSize(w, h, false);
        camera.aspect = w / Math.max(1, h);
        view();
    }
    function setEdition(id) {
        const e = EDITIONS.find(x => x.id === id) || EDITIONS[0];
        editionId = e.id;
        watch.setColorway(e.id);
        renderer.toneMappingExposure = EXPOSURE * e.exposure;
        dirty = true;
    }
    function render() {
        frame++;
        renderer.info.reset();   // so renderer.info counts the whole frame (shadow, scene and passes), not the last pass
        if (dirty || frame % shadowEvery === 0) renderer.shadowMap.needsUpdate = true;
        dirty = false;
        if (finishing) finishing.render(scene, camera);
        else { renderer.setRenderTarget(null); renderer.render(scene, camera); }
    }
    const onResize = () => resize();
    addEventListener('resize', onResize);
    setEdition(edition);
    resize();

    return {
        renderer, scene, camera, watch, post: finishing,
        get edition() { return editionId; },
        get viewState() { return { ...state, target: [...state.target], offset: [...state.offset] }; },
        view, resize, setEdition, render,
        /** Ask for a fresh shadow map on the next frame (after moving parts yourself, outside animate). */
        invalidate() { dirty = true; },
        /** Half the width of the key light's shadow box, in world units: 2.3 holds the assembled watch, an opened or
         *  burst watch needs about 6 (the page's numbers). A wider box spreads the same 4096 px over more watch. */
        shadowSpan(span = 2.3) {
            const c = watch.key.shadow.camera;
            if (c.right === span) return;
            Object.assign(c, span > 3 ? { left: -span, right: span, top: span, bottom: -span, near: 1, far: 40 } : { left: -span, right: span, top: span, bottom: -span, near: 4, far: 26 });
            c.updateProjectionMatrix();
            dirty = true;
        },
        dispose() { removeEventListener('resize', onResize); finishing?.dispose(); renderer.dispose(); },
    };
}
