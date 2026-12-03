#!/usr/bin/env node
// Rebake the watch's sky visibility after changing the case, bracelet or movement geometry.
//   node agent-skills/3d/procedural-watch/scripts/bake-visibility.mjs            writes assets/watch/visibility.json
//   node agent-skills/3d/procedural-watch/scripts/bake-visibility.mjs --check    compares, writes nothing
//   options: --out <file>   write somewhere else   --browser   skip Node and bake in headless Chrome
//
// Why: visibility.json holds one byte per vertex for the bracelet, the case and the plates and bridges. If a builder
// changes its vertex count, buildWatch() throws "Rebake watch visibility for <part>/<slot>" (visibility.js). Small
// moves that keep the count only leave the old shading slightly off, so rebake after those too.
//
// Where it runs: in Node when `three` can be imported from here (a project with three installed: copy the skill's
// assets and scripts there and run it). Otherwise it bundles the builders with esbuild and runs them in headless Chrome,
// through this repo's scripts/cdp.mjs, with three.js from the same pinned CDN the demos use. About 20 s either way.
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf('--' + name); return i < 0 ? null : args[i + 1]; };
const target = resolve(opt('out') || join(here, '..', 'assets', 'watch', 'visibility.json'));
const check = args.includes('--check');
const t0 = Date.now();

async function inNode() {
    try { await import('three'); } catch { return null; }
    const { bakeVisibility } = await import(pathToFileURL(join(here, 'visibility-core.js')).href);
    console.log('Baking in Node');
    return bakeVisibility(undefined, { log: (m) => console.log('  ' + m) });
}

async function inChrome() {
    // Find the repo's guarded Chrome session (scripts/cdp.mjs closes Chrome on every way out).
    let dir = here, cdp = null;
    while (dir !== dirname(dir)) { if (existsSync(join(dir, 'scripts', 'cdp.mjs'))) { cdp = join(dir, 'scripts', 'cdp.mjs'); break; } dir = dirname(dir); }
    if (!cdp) throw Error('three is not installed here and no scripts/cdp.mjs was found above this folder. Install three (npm i three@0.180.0) next to the assets and run this again.');
    const root = dirname(dirname(cdp));
    const version = (existsSync(join(root, 'scripts', 'bundle-demo.mjs')) && readFileSync(join(root, 'scripts', 'bundle-demo.mjs'), 'utf8').match(/THREE_VERSION = '([\d.]+)'/)?.[1]) || '0.180.0';
    const { build } = await import(pathToFileURL(join(root, 'node_modules', 'esbuild', 'lib', 'main.js')).href).catch(() => import('esbuild'));
    const { openChrome } = await import(pathToFileURL(cdp).href);
    const entry = `import { bakeVisibility } from ${JSON.stringify(join(here, 'visibility-core.js'))}
      const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s) }
      try {
        const out = bakeVisibility(), slim = {}
        for (const [part, slots] of Object.entries(out)) { slim[part] = {}; for (const [slot, bytes] of Object.entries(slots)) slim[part][slot] = b64(bytes) }
        window.__bake = { ok: true, out: slim }
      } catch (e) { window.__bake = { ok: false, error: String(e && e.stack || e) } }`;
    const bundle = await build({ stdin: { contents: entry, resolveDir: here, loader: 'js' }, bundle: true, write: false, format: 'esm', target: 'es2022', external: ['three', 'three/*'], logLevel: 'warning' });
    const cdn = `https://unpkg.com/three@${version}`;
    const html = `<!doctype html><meta charset="utf-8"><title>bake</title><script type="importmap">{"imports":{"three":"${cdn}/build/three.module.min.js","three/addons/":"${cdn}/examples/jsm/"}}</script><script type="module">${bundle.outputFiles[0].text.replaceAll('</script', '<\\/script')}</script>`;
    const tmp = mkdtempSync(join(tmpdir(), 'watch-bake-'));
    writeFileSync(join(tmp, 'bake.html'), html);
    console.log(`Baking in headless Chrome (three r${version.split('.')[1]} from unpkg)`);
    const page = await openChrome({ timeout: 300000 });
    try {
        await page.goto(pathToFileURL(join(tmp, 'bake.html')).href);
        await page.until('!!window.__bake', 'the bake', 240000);
        const r = await page.js('window.__bake');
        if (!r.ok) throw Error(r.error);
        const out = {};
        for (const [part, slots] of Object.entries(r.out)) { out[part] = {}; for (const [slot, s] of Object.entries(slots)) out[part][slot] = new Uint8Array(Buffer.from(s, 'base64')); }
        return out;
    } finally {
        page.close();
        rmSync(tmp, { recursive: true, force: true });
    }
}

const raw = (!args.includes('--browser') && await inNode()) || await inChrome();
const packed = {};
for (const [part, slots] of Object.entries(raw)) {
    packed[part] = {};
    for (const [slot, bytes] of Object.entries(slots)) packed[part][slot] = deflateRawSync(bytes, { level: 9 }).toString('base64');
}
const json = JSON.stringify(packed);
const secs = ((Date.now() - t0) / 1000).toFixed(1);

if (check) {
    // Compare per slot: a different vertex count is what makes buildWatch() throw.
    const old = existsSync(target) ? JSON.parse(readFileSync(target, 'utf8')) : {};
    let same = 0, moved = 0, counts = 0, missing = 0, worst = 0, strings = 0;
    for (const [part, slots] of Object.entries(raw)) for (const [slot, bytes] of Object.entries(slots)) {
        const enc = old[part]?.[slot];
        if (!enc) { missing++; console.log(`  new      ${part} / ${slot}`); continue; }
        if (enc === packed[part][slot]) strings++;
        const was = inflateRawSync(Buffer.from(enc, 'base64'));
        if (was.length !== bytes.length) { counts++; console.log(`  REBAKE   ${part} / ${slot}: ${was.length} vertices baked, ${bytes.length} now`); continue; }
        let d = 0; for (let i = 0; i < bytes.length; i++) d = Math.max(d, Math.abs(bytes[i] - was[i]));
        worst = Math.max(worst, d);
        d ? moved++ : same++;
    }
    console.log(`${same} slots identical, ${moved} changed (largest step ${worst} of 63), ${counts} with a new vertex count, ${missing} new.${strings === same + moved + counts + missing ? ' The same tables as the file, to the byte.' : ''} (${secs} s)`);
    process.exit(counts || missing ? 1 : 0);
}
writeFileSync(target, json);
console.log(`wrote ${target}: ${Object.keys(packed).length} parts, ${(json.length / 1024).toFixed(0)} KB (${secs} s)`);
