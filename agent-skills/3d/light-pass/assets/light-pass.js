// Light Pass: once the visitor holds still, a bar of light runs across whatever the camera is looking at, so its
// reflection travels over the polished metal. From Chronos · Frozen in Time (src/v2/sweep.ts at tag `final`).
//
//   import { createLightPass } from './light-pass.js'
//   const pass = createLightPass(scene)                 // before the warm-up, so every shader is built with it
//   pass.warm(() => renderOneRealFrame())               // behind the loader: both versions of every shader
//   // every frame, after the camera is placed:
//   pass.update({ camera, focus, dist, moving, dt })    // moving: the scroll, a drag or the camera is still changing
//
// One tall, thin RectAreaLight that only exists during a pass. Three builds a separate version of each lit shader for
// each count of area lights, so `visible = false` between passes means no fragment pays for it, and because both
// versions were built behind the loader, switching never compiles anything. Always present, even at intensity 0, it
// made the Chronos page about 15% slower.
import * as T from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';

/** The numbers from the page. `hero` values on the first screen, `away` values on every other section. */
export const PASS = {
    colour: 0xfff1dc,       // warm white, a little warmer than the studio
    wait: .6, waitAway: 1.4, // seconds of stillness before the first pass (the hero starts sooner)
    period: 6, periodAway: 7.5, // seconds from one pass to the next while the visitor stays still
    pass: 1.8,              // seconds for one pass, left of the lens to right
    arc: 75,                // degrees either side of the line from the subject to the lens
    radius: .6,             // the arc's radius, times the camera's distance to the subject
    lift: .15,              // raised above the subject, times the radius
    width: .07, height: 1.4, // the bar, times the camera's distance: a macro gets a fine line, a wide shot a broad band
    intensity: 70,          // at the middle of a pass on the hero (sin of the pass), half of it elsewhere
};

const smooth = (x) => x * x * (3 - 2 * x);
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const DEG = Math.PI / 180;

/**
 * createLightPass(scene, options) -> { bar, state, update(), place(), restart(), warm(), setAlwaysOn() }
 * options override PASS. `alwaysOn: true` is the first try (the bar stays in the scene at intensity 0 between passes).
 */
export function createLightPass(scene, options = {}) {
    RectAreaLightUniformsLib.init();
    const o = { ...PASS, ...options };
    const bar = new T.RectAreaLight(o.colour, 0, 1, 1);
    bar.name = 'Light pass';
    bar.visible = !!o.alwaysOn;
    scene.add(bar);
    const right = new T.Vector3(), up = new T.Vector3(), back = new T.Vector3();
    const state = { still: 0, clock: -1, index: -1, phase: -1, alwaysOn: !!o.alwaysOn, passes: 0 };

    /** Put the bar at phase p (0 to 1) of a pass in front of `focus`, in the camera's own frame. */
    function place(camera, focus, dist, p, hero = 1) {
        camera.updateMatrixWorld();
        camera.matrixWorld.extractBasis(right, up, back);   // back points from the subject toward the lens
        const a = (-o.arc + 2 * o.arc * smooth(clamp01(p))) * DEG, r = dist * o.radius;
        bar.position.copy(focus).addScaledVector(back, Math.cos(a) * r).addScaledVector(right, Math.sin(a) * r).addScaledVector(up, r * o.lift);
        bar.lookAt(focus);
        bar.width = dist * o.width;
        bar.height = dist * o.height;
        const passing = p > 0 && p < 1;
        bar.intensity = passing ? o.intensity * (.5 + .5 * hero) * Math.sin(Math.PI * p) : 0;   // sin(PI) is 1e-16, not 0
        bar.visible = state.alwaysOn || passing;
        bar.updateMatrixWorld();
        state.phase = p;
        return a / DEG;
    }

    return {
        bar, state, options: o, place,
        /**
         * Once a frame, after the camera is placed.
         * moving: anything moved the camera this frame (scroll, drag, an ease still settling). Any motion ends a pass at once.
         * hero: 1 on the first screen, 0 elsewhere (sooner, stronger, more often on the hero). busy: something else owns
         * the camera (an opening move), so no pass. dt: seconds on the page's clock.
         */
        update({ camera, focus, dist, moving, dt, hero = 1, busy = false, reduced = false }) {
            state.still = moving || busy ? 0 : state.still + dt;
            const wait = hero > .5 ? o.wait : o.waitAway;
            if (reduced || state.still < wait) {
                bar.intensity = 0;
                bar.visible = state.alwaysOn;
                state.clock = -1;
                state.index = -1;
                state.phase = -1;
                return false;
            }
            // The pass clock only runs while the visitor stays still, and starts again from 0 after any motion.
            state.clock = state.clock < 0 ? 0 : state.clock + dt;
            const period = hero > .5 ? o.period : o.periodAway, index = Math.floor(state.clock / period);
            if (index !== state.index) { state.index = index; state.passes++; }
            place(camera, focus, dist, clamp01((state.clock % period) / o.pass), hero);
            return bar.visible;
        },
        /** As if the visitor had just been still for the whole wait: a pass starts on the next frame. */
        restart() { state.still = Math.max(o.wait, o.waitAway); state.clock = -1; state.index = -1; },
        setAlwaysOn(on) { state.alwaysOn = on; bar.visible = on || (state.phase > 0 && state.phase < 1); if (!bar.visible) bar.intensity = 0; },
        /**
         * Build both versions of every shader behind the loader. `render` must draw one real frame the way the page
         * does (through the same render targets and post chain), with every mesh shown and culling off.
         */
        warm(render) {
            const was = bar.visible;
            bar.visible = true; render();
            bar.visible = false; render();
            bar.visible = was;
        },
        dispose() { scene.remove(bar); bar.dispose(); },
    };
}
