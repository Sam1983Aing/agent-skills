// Scroll-Reactive Light Blades: tall blades of light down both sides of a 3D hall that answer the scroll. Pulses of
// light run up each blade in step with the scroll, faster and brighter the faster you go, and settle to a slow drift
// when you stop. From Chronos · Frozen in Time (src/v2/gallery.ts at tag `final`, option "Current", round 15).
//
//   import { createBlades, scrollSignal } from './blades.js'
//   const blades = createBlades({ positions: [[-14.3, 4.8], [14.3, 4.8], ...], foot: -7.43, top: 21.6, envMap })
//   scene.add(blades.group)
//   const signal = scrollSignal()
//   // every frame, with the eased scroll position in vh and the frame's seconds:
//   blades.drive(signal.update(easedScrollVh, dt), seconds, fog)
//
// The blade itself (a white-hot core in a warm halo with drifting smoke, a glowing tube) follows Meng To's webgl-laser.
// What this module adds is the response: three numbers measured from the scroll drive one band term in both shaders.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** The numbers from the page. */
export const SIGNAL = {
    full: 40,       // vh per second of eased scroll that counts as full speed (vel 1)
    follow: 6,      // how fast the blades catch up with the scroll, per second (a 0.17 s time constant)
    settle: 1.4,    // how fast the energy fades once the scroll stops, per second (half in 0.5 s, a tenth in 1.6 s)
    gain: 6,        // flow: units of travel per unit of speed per second
};
export const BAND = {
    freq: .55,      // radians per unit up the blade: a band every 11.4 units, two or three per blade
    flow: 1.15,     // radians of band phase per unit of flow (the pulses travel with the scroll)
    drift: .25,     // radians per second at rest (the pulses never stop, they only slow)
    sharp: 12,      // the band is (0.5 + 0.5 sin)^12: narrow bright bands, dark gaps
    rest: .45, boost: 1.4, // band brightness: rest + boost × energy (4.1 times brighter at full speed)
    strength: .75,  // Sam: "decrease the intensity a little bit, maybe by 25%"
};

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/**
 * The scroll signal. update(pos, dt) with the eased scroll position in vh (or update(null, dt, speed) to feed a speed
 * from -1 to 1 directly) -> { input, vel, energy, flow }.
 * vel: the scroll's speed, -1 to 1, lagging the scroll by a 0.17 s time constant. energy: how much it has moved lately,
 * 0 to 1, held at the peak and fading over about a second. flow: the distance travelled, which the pulses ride on.
 */
export function scrollSignal(options = {}) {
    const k = { ...SIGNAL, ...options };
    const s = { input: 0, vel: 0, energy: 0, flow: 0, last: NaN };
    return {
        state: s, options: k,
        update(pos, dt, speed) {
            dt = Math.max(1e-4, dt);
            const v = speed ?? (Number.isFinite(s.last) && pos !== null ? clamp((pos - s.last) / dt / k.full, -1, 1) : 0);
            if (pos !== null && pos !== undefined) s.last = pos;
            s.input = v;
            s.vel += (v - s.vel) * (1 - Math.exp(-dt * k.follow));
            s.energy = Math.max(Math.abs(s.vel), s.energy * Math.exp(-dt * k.settle));
            s.flow += s.vel * dt * k.gain;
            return s;
        },
        reset() { s.input = s.vel = s.energy = s.flow = 0; s.last = NaN; },
    };
}

// The band, shared by the halo and the tube so both pulse together. y: height along the blade, seed: per blade.
const bandGLSL = /* glsl */ `
  float bladeBand(float y, float seed) {
    return pow(.5 + .5 * sin(y * ${BAND.freq.toFixed(3)} - flow * ${BAND.flow.toFixed(3)} - time * ${BAND.drift.toFixed(3)} + seed * 6.283), ${BAND.sharp.toFixed(1)});
  }
  float bladeLift() { return (${BAND.rest.toFixed(3)} + ${BAND.boost.toFixed(3)} * energy) * current; }`;

/**
 * createBlades({ positions, foot, top, tint, envMap, narrow }) -> { group, uniforms, drive(signal, seconds, fog), dispose() }
 * positions: [[x, z], ...] the foot of each blade. foot and top: the blade's ends in world y.
 * uniforms.current: 1 for the scroll response, 0 for the static blades (the first try). uniforms.xray: 1 tints the
 * scroll-driven bands in the accent so they can be told from the steady glow.
 */
export function createBlades({ positions, foot = -7.43, top = 21.6, tint = new T.Color(.98, .7, .43), envMap = null, narrow = false, accent = new T.Color(.89, .45, .18) } = {}) {
    const height = top - foot, centreY = (foot + top) / 2;
    const uniforms = {
        tint: { value: tint }, accent: { value: accent }, show: { value: 1 }, fogNear: { value: 10 }, fogFar: { value: 50 },
        time: { value: 0 }, vel: { value: 0 }, energy: { value: 0 }, flow: { value: 0 }, current: { value: 1 }, xray: { value: 0 },
    };
    const group = new T.Group();
    group.name = 'light blades';

    // The halo: a billboard 4 units wide that turns about its vertical axis to face the lens, so the glow always reads
    // as light rather than as a stick. A white-hot core, a warm halo, smoke that drifts up, soft ends (webgl-laser).
    const haloMat = new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms,
        vertexShader: /* glsl */ `
      varying vec2 local; varying float dist; varying float crossView; varying float seed;
      void main(){
        vec3 centre=instanceMatrix[3].xyz;
        vec2 toward=normalize(cameraPosition.xz-centre.xz);
        vec3 p=centre+vec3(toward.y*position.x,position.y,-toward.x*position.x);
        vec4 mv=viewMatrix*vec4(p,1.);
        local=position.xy; dist=-mv.z;
        crossView=length(toward)/max(.7,length(cameraPosition-p)/max(.2,length(cameraPosition.xz-centre.xz)));
        seed=fract(sin(dot(centre.xz,vec2(12.9898,78.233)))*43758.5453);
        gl_Position=projectionMatrix*mv;
      }`,
        fragmentShader: /* glsl */ `
      uniform vec3 tint,accent; uniform float show,fogNear,fogFar,time,vel,energy,flow,current,xray;
      varying vec2 local; varying float dist; varying float crossView; varying float seed;
      float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
      float noise(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);}
      float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<3;i++){v+=a*noise(p);p*=2.02;a*=.5;}return v;}
      ${bandGLSL}
      void main(){
        float x=abs(local.x);
        float core=exp(-pow(x/.06,2.));
        float glow=exp(-pow(x/.24,1.45));
        float scatter=exp(-pow(x/1.25,1.25));
        float pulse=.92+.08*sin(time*1.15+seed*6.283);   // a slow breath on the halo only, never the core
        vec2 f=vec2(local.x*1.7+seed*17.,local.y*.38-time*.07);
        f.x+=sin(local.y*.8+time*.11+seed*4.)*.16;
        float smoke=smoothstep(.30,.86,fbm(f)*.72+fbm(f*2.6+vec2(sin(time*.07)*.35,time*.05))*.28)*scatter;
        float ends=1.-smoothstep(${(height * .44).toFixed(3)},${(height * .5).toFixed(3)},abs(local.y));
        float vis=show*smoothstep(1.5,7.,dist)*(1.-smoothstep(fogNear,fogFar,dist));
        vec3 c=(mix(tint,vec3(.8),.4)*smoke*.20+mix(tint,vec3(1.),.16)*glow*.34*pulse+vec3(1.,.96,.90)*core*.55)*(1.-.5*xray);
        // The scroll response: narrow bright bands running up the blade with the flow, brighter with the energy.
        float band=bladeBand(local.y,seed);
        c+=mix(vec3(1.,.95,.86),accent*1.6,xray)*band*(core*2.4+glow*.95+smoke*.3)*bladeLift()*${BAND.strength.toFixed(2)};
        gl_FragColor=vec4(c,ends*vis*(1.35-.35*crossView)*${narrow ? '.68' : '1.'});
      }`,
    });
    const halo = new T.InstancedMesh(new T.PlaneGeometry(4, height), haloMat, positions.length);
    positions.forEach(([x, z], i) => halo.setMatrixAt(i, new T.Matrix4().makeTranslation(x, centreY, z)));
    halo.computeBoundingSphere();   // the billboard turns in its shader, so the row's bounds come from the instances

    // The tube: a thin cylinder per blade, all merged into one mesh. Each vertex carries its blade's centre, so the tube
    // rebuilds the same seed as its halo and the two pulse together.
    const tubes = [], rails = [], bronze = [];
    for (const [x, z] of positions) {
        const side = Math.sign(x) || 1;
        const tube = new T.CylinderGeometry(.041, .041, height - .51, 12);
        tube.translate(x, centreY + .255, z); tubes.push(tube);
        const lip = new T.CylinderGeometry(.056, .056, .022, 16);   // the light leaves its socket: a short bright ring
        lip.translate(x, foot + .73, z); tubes.push(lip);
        const rail = new T.BoxGeometry(.054, height + .07, .075);
        rail.translate(x + side * .048, centreY, z); rails.push(rail);
        const cup = new T.CylinderGeometry(.068, .082, .19, 24, 1); cup.translate(x, foot + .62, z); bronze.push(cup);
        const flange = new T.CylinderGeometry(.112, .118, .026, 28, 1); flange.translate(x, foot + .538, z); bronze.push(flange);
        const cap = new T.CylinderGeometry(.062, .05, .13, 24, 1); cap.translate(x, top + .02, z); bronze.push(cap);
    }
    for (const [i, [x, z]] of positions.entries()) for (const g of tubes.slice(i * 2, i * 2 + 2)) {
        const n = g.getAttribute('position').count;
        g.setAttribute('bladeCentre', new T.Float32BufferAttribute(new Float32Array(n * 2).map((_, k) => k % 2 ? z : x), 2));
    }
    const tubeMat = new T.ShaderMaterial({
        uniforms, transparent: true, depthWrite: false,
        vertexShader: /* glsl */ `attribute vec2 bladeCentre; varying float d; varying float ny; varying float wy; varying float seed;
      void main(){vec4 mv=modelViewMatrix*vec4(position,1.); d=-mv.z; ny=dot(normalize(normalMatrix*normal),normalize(-mv.xyz));
        wy=(modelMatrix*vec4(position,1.)).y; seed=fract(sin(dot(bladeCentre,vec2(12.9898,78.233)))*43758.5453); gl_Position=projectionMatrix*mv;}`,
        fragmentShader: /* glsl */ `uniform vec3 tint,accent; uniform float show,fogNear,fogFar,time,energy,flow,current,xray; varying float d; varying float ny; varying float wy; varying float seed;
      ${bandGLSL}
      void main(){
        float vis=show*smoothstep(1.5,7.,d)*(1.-smoothstep(fogNear,fogFar,d));
        // White-hot core: above the glow threshold in linear light, warm only at the grazing edge of the tube.
        vec3 hot=mix(mix(tint,vec3(1.,.96,.90),.55),vec3(1.,.97,.92),max(0.,ny));
        float k=1.95*bladeBand(wy-${centreY.toFixed(4)},seed)*bladeLift();
        vec3 c=hot*(1.4+3.4*max(0.,ny))*((1.-.5*xray)+k*(1.-xray))+accent*3.*k*xray;
        gl_FragColor=vec4(c,vis*${narrow ? '.62' : '.95'});
      }`,
    });
    const tube = new T.Mesh(mergeGeometries(tubes), tubeMat);
    const railMat = new T.MeshStandardMaterial({ color: 0x221d19, metalness: .8, roughness: .37, envMap, envMapIntensity: .22 });
    const railMesh = new T.Mesh(mergeGeometries(rails), railMat);
    const bronzeMat = new T.MeshStandardMaterial({ color: new T.Color().setRGB(.34, .24, .15, T.LinearSRGBColorSpace), metalness: 1, roughness: .3, envMap, envMapIntensity: .55 });
    const fittings = new T.Mesh(mergeGeometries(bronze), bronzeMat);
    for (const g of [...tubes, ...rails, ...bronze]) g.dispose();
    group.add(railMesh, fittings, tube, halo);

    return {
        group, uniforms, halo, tube, positions, foot, top,
        /** Once a frame: the signal's numbers, the page's clock in seconds, and the fog the blades fade into. */
        drive(signal, seconds, fog) {
            uniforms.vel.value = signal.vel;
            uniforms.energy.value = signal.energy;
            uniforms.flow.value = signal.flow;
            uniforms.time.value = seconds;
            if (fog) { uniforms.fogNear.value = fog.near; uniforms.fogFar.value = fog.far + 9; }
        },
        dispose() { for (const m of [halo, tube, railMesh, fittings]) { m.geometry.dispose(); m.material.dispose(); } },
    };
}
