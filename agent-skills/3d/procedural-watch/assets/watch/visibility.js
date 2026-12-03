// Sky visibility on each assembly, baked from its own triangles by astra-bake-contacts.mjs.
import * as T from 'three';
import { inflateSync } from 'three/addons/libs/fflate.module.js';
import packed from './visibility.json' with { type: 'json' };
const tables = packed;
const cache = new Map();
export function attachVisibility(part, slot, geometry) {
    // The lower half is the upper half rigidly turned through 180 degrees.
    const name = part.replace("6 o'clock", "12 o'clock");
    const key = name + '/' + slot;
    const encoded = tables[name]?.[slot];
    if (!encoded)
        return;
    let attribute = cache.get(key);
    if (!attribute) {
        const bytes = Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
        attribute = new T.BufferAttribute(inflateSync(bytes), 1);
        cache.set(key, attribute);
    }
    if (attribute.count !== geometry.getAttribute('position').count)
        throw Error('Rebake watch visibility for ' + key);
    geometry.setAttribute('blockedSky', attribute);
}
