// The Calibre C.01, built in code. One call builds the geometry once; every copy shares it.
//   const watch = buildWatch(renderer)
//   scene.add(watch.root)                     // named parts, grouped by assembly layer
//   watch.setColorway('platinum')             // swaps materials, never rebuilds geometry
//   watch.explode(1)                          // the exploded study (0 = assembled)
//   const copy = watch.clone('ivory')         // a second watch sharing geometry and materials
//   watch.animate(seconds)                    // hands, train and balance at a given time
import * as T from 'three';
import { studioEnv } from './env.js';
import { attachVisibility } from './visibility.js';
import { addTangents } from './geo.js';
import { COLORWAY_NAMES, SPRING_U, materialSet, setGlassCard } from './finish.js';
import { buildCase, engraving } from './case.js';
import { buildBracelet, claspEngraving } from './bracelet.js';
import { buildDial, dialPrint } from './dial.js';
import { buildMovement, SPRING } from './movement.js';
import { BEAT_HZ, TRAIN } from './layout.js';
export const MM = 1 / 21;
// The exploded study: each assembly layer lifts along the watch axis by a fixed step,
// so every layer reads at the same spacing. Values in mm.
// One straight axis. The movement explodes part by part (each wheel lifts on its own arbor), the screws
// come out of their holes, and the crown is carried out with its stem (part of the plate's keyless works).
const STUDY = {
    bezelScrews: [0, 0, 150], bezel: [0, 0, 139], crystal: [0, 0, 128], handMinute: [0, 0, 119], hands: [0, 0, 113], handSeconds: [0, 0, 116],
    dial: [0, 0, 104], motion: [0, 0, 94], bridges: [0, 0, 74], balance: [0, 0, 58], train: [0, 0, 44], barrel: [0, 0, 32], plate: [0, 0, 20],
    case: [0, 0, 0], crown: [4, 0, 19.73], back: [0, 0, -16], backScrews: [0, 0, -25], bracelet: [0, 0, 0],
};
// The movement explodes part by part: every wheel on its own arbor line, every bridge at its own depth.
const STUDY_PART = {
    'Centre wheel': [0, 0, 38], 'Third wheel': [0, 0, 42], 'Fourth wheel': [0, 0, 46], 'Escape wheel': [0, 0, 50], 'Pallet fork': [0, 0, 54],
    'Balance': [0, 0, 60], 'Hairspring': [0, 0, 60],
    'Barrel bridge': [0, 0, 72], 'Train bridge': [0, 0, 77], 'Escapement bridge': [0, 0, 82], 'Balance cock': [0, 0, 87],
};
export function buildWatch(renderer, opts = {}) {
    const env = studioEnv(renderer);
    const sets = new Map();
    const print = dialPrint();
    const materials = (name) => {
        if (!sets.has(name))
            sets.set(name, materialSet(name, env, { 'dial.print': { map: print }, 'dial.printPlaque': { map: print }, 'case.engrave': { map: engraving() }, 'clasp.engrave': { map: claspEngraving() } }));
        return sets.get(name);
    };
    const movement = buildMovement();
    const specs = [...buildCase(), ...buildBracelet(), ...buildDial(), ...movement.parts, ...(opts.extra || []).flatMap(f => f())];
    SPRING_U.uSpringLen.value = SPRING.length;
    const root = new T.Group();
    root.name = 'Calibre C.01';
    root.scale.setScalar(MM);
    const toPart = (p) => {
        const object = p.batch.build(p.name, new T.Vector3(...p.origin));
        object.userData.layer = p.layer;
        root.add(object);
        object.traverse(o => {
            if (!(o instanceof T.Mesh))
                return;
            // Positions in the assembled watch let nearby studio cards reflect with parallax.
            // Quantization at 1/256 mm is below the sampled geometry and costs six bytes per vertex.
            const points = o.geometry.getAttribute('position');
            const contactPosition = new Int16Array(points.count * 3);
            for (let i = 0; i < points.count; i++) {
                contactPosition[i * 3] = Math.round((points.getX(i) + p.origin[0]) * 256);
                contactPosition[i * 3 + 1] = Math.round((points.getY(i) + p.origin[1]) * 256);
                contactPosition[i * 3 + 2] = Math.round((points.getZ(i) + p.origin[2]) * 256);
            }
            o.geometry.setAttribute('studioPosition', new T.BufferAttribute(contactPosition, 3));
            addTangents(o.geometry); // c03: smooth grain on curved metal (geo.ts)
            const slot = o.userData.slot;
            attachVisibility(p.name, slot, o.geometry);
            o.castShadow = slot !== 'glass' && !slot.startsWith('dial.print') && slot !== 'case.engrave' && slot !== 'clasp.engrave';
            o.receiveShadow = true;
        });
        const study = new T.Vector3(...(STUDY_PART[p.name] || STUDY[p.layer] || [0, 0, 0]));
        // Burst direction for the page's slow-motion explosion: along the part's own axis of travel,
        // plus an outward spread from the watch centre, so parts fan out instead of stacking.
        const burst = new T.Vector3(...p.explode);
        if (burst.lengthSq() < 1e-6)
            burst.set(0, 0, 1);
        burst.normalize().add(new T.Vector3(p.origin[0], p.origin[1], 0).multiplyScalar(.045));
        return { name: p.name, layer: p.layer, object, home: object.position.clone(), study, burst: burst.normalize() };
    };
    const parts = specs.map(toPart);
    // The bracelet laid flat (catalogue face-on and caseback shots) is built the first time it is asked for.
    let braceletLayout = 'loop';
    function setBracelet(layout) {
        if (layout === 'flat' && !parts.some(p => p.layer === 'braceletFlat')) {
            parts.push(...buildBracelet('flat').map(toPart));
            setColorway(current);
        }
        braceletLayout = layout;
        for (const p of parts) {
            if (p.layer === 'bracelet')
                p.object.visible = layout === 'loop';
            if (p.layer === 'braceletFlat')
                p.object.visible = layout === 'flat';
        }
    }
    // Key light: it only casts the shadow that darkens the studio reflections in recesses (see finish.ts).
    const key = new T.DirectionalLight(0xffffff, 0);
    key.position.set(-.9, 1.4, 3.2).multiplyScalar(4);
    key.castShadow = true;
    key.shadow.mapSize.set(4096, 4096);
    Object.assign(key.shadow.camera, { left: -2.3, right: 2.3, top: 2.3, bottom: -2.3, near: 4, far: 26 });
    key.shadow.bias = -.00015;
    key.shadow.normalBias = .004;
    key.shadow.radius = 3;
    key.shadow.camera.updateProjectionMatrix();
    /* Time: the hands show 10:08:37 plus `seconds`. The escape wheel steps half a tooth per beat
       (five beats a second), and every other wheel follows it through the real ratios. */
    const byName = (n) => parts.find(p => p.name === n)?.object;
    const rot = { hour: byName('Hour hand'), minute: byName('Minute hand'), second: byName('Small seconds hand'), centre: byName('Centre wheel'), third: byName('Third wheel'), fourth: byName('Fourth wheel'), escape: byName('Escape wheel'), pallet: byName('Pallet fork'), balance: byName('Balance'), barrel: byName('Barrel') };
    function animate(seconds) {
        const dial = 10 * 3600 + 8 * 60 + 37 + seconds;
        const beats = seconds * 2 * BEAT_HZ;
        const beat = Math.floor(beats), f = beats - beat;
        // The train only moves during the short impulse at the start of each beat, then locks.
        const step = beat + T.MathUtils.smoothstep(f, .02, .16);
        const escape = step * (Math.PI * 2 / TRAIN.escape.teeth / 2); // CCW
        const fourth = -escape / 10; // CW, one turn a minute
        const third = -fourth * 10 / 75;
        const centre = -third * 10 / 80;
        const barrel = -centre * 12 / 72;
        if (rot.escape)
            rot.escape.rotation.z = escape;
        if (rot.fourth)
            rot.fourth.rotation.z = fourth;
        if (rot.third)
            rot.third.rotation.z = third;
        if (rot.centre)
            rot.centre.rotation.z = centre;
        if (rot.barrel)
            rot.barrel.rotation.z = barrel;
        // Balance: about 270 degrees of amplitude at 2.5 Hz. The pallet flips between its banking pins at each beat.
        const swing = 4.6 * Math.sin(seconds * Math.PI * 2 * BEAT_HZ + .4);
        if (rot.balance)
            rot.balance.rotation.z = swing;
        SPRING_U.uBalance.value = swing;
        if (rot.pallet)
            rot.pallet.rotation.z = (beat % 2 ? 1 : -1) * .14 * (1 - 2 * Math.max(0, .5 - T.MathUtils.smoothstep(f, .0, .14)) * 0);
        if (rot.hour)
            rot.hour.rotation.z = -Math.PI * 2 * dial / 43200;
        if (rot.minute)
            rot.minute.rotation.z = -Math.PI * 2 * dial / 3600;
        if (rot.second)
            rot.second.rotation.z = -Math.PI * 2 * Math.floor(dial * 2 * BEAT_HZ) / (2 * BEAT_HZ) / 60;
    }
    let current = 'midnight';
    function setColorway(name, target = root) {
        const set = materials(name);
        target.traverse(o => {
            if (!(o instanceof T.Mesh))
                return;
            if (o.userData.backFinish === 'enamel')
                return;
            if (o.userData.backFinish === 'engraving') {
                const accent = set.get('accent.polished');
                o.material.color.copy(accent.color).multiplyScalar(.25);
                return;
            }
            const m = set.get(o.userData.slot);
            if (!m) {
                console.warn('No material for slot', o.userData.slot);
                return;
            }
            o.material = m;
        });
        if (target === root)
            current = name;
    }
    setColorway('midnight');
    function explode(t) {
        for (const p of parts)
            p.object.position.copy(p.home).addScaledVector(p.study, t);
    }
    /** 1 for the product shots (a softbox reflected in the crystal), 0 for an exploded view on a light ground. */
    function glassCard(v) { for (const set of sets.values())
        setGlassCard(set, v); }
    function setEnvRotation(e) {
        for (const set of sets.values())
            for (const m of set.values())
                if ('envMapRotation' in m)
                    m.envMapRotation.copy(e);
    }
    /** A copy sharing every geometry and material. `light` drops what a distant copy can't show
     *  (jewels, screws, chatons, the hairspring and the motion works): about 40% fewer draw calls. */
    function clone(colorway = current, opts = {}) {
        const copy = root.clone(true);
        setColorway(colorway, copy);
        if (opts.light)
            copy.traverse(o => {
                if (['Hairspring', 'Motion works'].includes(o.name))
                    o.visible = false;
                if (o instanceof T.Mesh && ['mv.jewel', 'mv.screw', 'mv.chaton', 'mv.recess', 'dial.print', 'case.engrave', 'clasp.engrave'].includes(o.userData.slot))
                    o.visible = false;
            });
        return copy;
    }
    const layerOf = (name) => parts.filter(p => p.layer === name || p.name === name);
    const show = (group, on) => {
        if (group === 'hands') {
            for (const p of parts)
                if (['hands', 'handMinute', 'handSeconds'].includes(p.layer))
                    p.object.visible = on;
            return;
        }
        if (group === 'bracelet') {
            for (const p of parts)
                if (p.layer === 'bracelet' || p.layer === 'braceletFlat')
                    p.object.visible = on && (p.layer === 'bracelet') === (braceletLayout === 'loop');
            return;
        }
        layerOf(group).forEach(p => { p.object.visible = on; });
    };
    function info() {
        let triangles = 0, meshes = 0;
        const geos = new Set();
        root.traverse(o => { if (o instanceof T.Mesh) {
            meshes++;
            if (!geos.has(o.geometry)) {
                geos.add(o.geometry);
                triangles += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
            }
        } });
        const byPart = {};
        for (const p of parts) {
            let t = 0;
            p.object.traverse(o => { if (o instanceof T.Mesh)
                t += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
            byPart[p.name] = Math.round(t / 1000);
        }
        return { parts: parts.length, meshes, uniqueTriangles: Math.round(triangles), kTrianglesByPart: byPart };
    }
    return {
        root, parts, env, key, colorways: COLORWAY_NAMES, setColorway, explode, setEnvRotation, clone, show, info, setBracelet, glassCard,
        get colorway() { return current; },
        animate,
        studio() {
            return {
                root, env, envIntensity: 1, colorways: COLORWAY_NAMES, lights: [key, key.target],
                setColorway: (n) => setColorway(n), explode, animate: (s) => this.animate(s),
                show, info, setEnvRotation, setBracelet, clone, glassCard,
            };
        },
    };
}
