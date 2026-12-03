import * as THREE from 'three';

/**
 * Dust in the room, not in the lamp. The motes hang in the air in front of the wall on the room's own
 * slow current. The beam only reveals the ones it passes through, so a swinging lamp sweeps across still
 * air. Depth comes from the camera: nearer motes drift faster across the screen, and because the focus
 * sits on the wall they open into larger, softer discs.
 *
 * Positions depend on time only. The lamp reaches the shader through two uniforms, the beam's mouth
 * (uApex) and its axis (uAxis), and decides nothing but which motes are lit. Call aimRoomDust() every
 * frame after the lamp has moved.
 *
 * Both dust layers also sit on DUST_LAYER, so a camera set to that layer draws the dust alone (the
 * demo's checks and X-ray use it).
 */
export const DUST_LAYER = 5;

export const ROOM_DUST = {
  count: 1800,
  boxMin: new THREE.Vector3(-6.2, -4.6, 0.5), // in front of the wall (z 0) and the type (z 0.45)
  boxSize: new THREE.Vector3(12.4, 7.4, 4.9),
  mouthRadius: 0.64, // the haze cone's radius at the shade's mouth
  slope: (4.9 - 0.64) / 6.6, // radius gained per unit along the beam
};

export function createRoomDust(count = ROOM_DUST.count, cfg = {}) {
  const { boxMin, boxSize, mouthRadius, slope } = { ...ROOM_DUST, ...cfg };
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = boxMin.x + Math.random() * boxSize.x;
    positions[i * 3 + 1] = boxMin.y + Math.random() * boxSize.y;
    positions[i * 3 + 2] = boxMin.z + Math.random() * boxSize.z;
    seeds[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color(0xffd394) },
      uPixelRatio: { value: 1 },
      uFocus: { value: 10.9 }, // camera to wall distance: motes nearer than this blur
      uApex: { value: new THREE.Vector3(0, 2, 1.6) },
      uAxis: { value: new THREE.Vector3(0, -1, 0) },
      uBoxMin: { value: boxMin.clone() },
      uBoxSize: { value: boxSize.clone() },
      uShowAll: { value: 0 }, // X-ray: every mote, lit or not
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uFocus;
      uniform float uShowAll;
      uniform vec3 uApex;
      uniform vec3 uAxis;
      uniform vec3 uBoxMin;
      uniform vec3 uBoxSize;
      attribute float aSeed;
      varying float vFade;
      varying float vSoft;
      varying float vLit;
      void main() {
        float s2 = fract( aSeed * 7.31 );
        float s3 = fract( aSeed * 13.17 );
        vec3 p = position;
        /* The room's own air: one slow sideways draft and a settle, the same for every mote */
        p.x += uTime * ( 0.045 + s2 * 0.02 );
        p.y -= uTime * ( 0.012 + s3 * 0.016 );
        /* and each mote's lazy wander on top of it */
        p.x += sin( uTime * 0.13 + aSeed * 31.0 ) * 0.24 + sin( uTime * 0.37 + s2 * 19.0 ) * 0.06;
        p.y += cos( uTime * 0.11 + aSeed * 17.0 ) * 0.18;
        p.z += sin( uTime * 0.08 + s3 * 23.0 ) * 0.22;
        vec3 q = mod( p - uBoxMin, uBoxSize );
        p = uBoxMin + q;
        vec3 edge = min( q, uBoxSize - q );
        float boxFade = smoothstep( 0.0, 0.4, edge.x ) * smoothstep( 0.0, 0.4, edge.y ) * smoothstep( 0.0, 0.4, edge.z );

        vec4 world = modelMatrix * vec4( p, 1.0 );

        /* Lit only where this frame's beam is */
        vec3 rel = world.xyz - uApex;
        float along = dot( rel, uAxis );
        float across = length( rel - uAxis * along );
        float rNow = ${mouthRadius.toFixed(3)} + ${slope.toFixed(4)} * max( along, 0.0 );
        float inBeam = step( 0.0, along ) * ( 1.0 - smoothstep( 0.5, 0.97, across / rNow ) );
        float reach = smoothstep( 0.25, 0.9, along ) * ( 1.0 - 0.8 * smoothstep( 2.4, 6.4, along ) );
        float glint = 0.5 + 0.5 * sin( uTime * ( 0.5 + aSeed * 0.9 ) + aSeed * 40.0 );
        /* Nearer the bulb a mote catches more light, as the haze does */
        float nearLamp = 1.0 / ( 1.0 + 0.1 * along * along );
        vFade = inBeam * reach * boxFade * ( 0.35 + 0.65 * glint ) * ( 0.6 + 1.6 * nearLamp )
              * smoothstep( 0.5, 1.0, world.z );
        vLit = vFade;
        vFade = max( vFade, uShowAll * 0.55 * boxFade );

        vec4 mv = viewMatrix * world;
        float dist = -mv.z;
        /* Focus is on the wall: motes nearer the eye open into soft discs */
        float coc = clamp( ( uFocus - dist ) / ( uFocus * 0.42 ), 0.0, 1.0 );
        vSoft = coc;
        vFade /= 1.0 + coc * 1.6;
        gl_PointSize = ( 1.3 + aSeed * 2.0 ) * ( 9.5 / dist ) * ( 1.0 + coc * 3.2 ) * uPixelRatio;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uShowAll;
      varying float vFade;
      varying float vSoft;
      varying float vLit;
      void main() {
        float d = length( gl_PointCoord - 0.5 ) * 2.0;
        float sharp = exp( -d * d * 7.0 );
        float disc = ( 1.0 - smoothstep( 0.78, 1.0, d ) ) * ( 0.75 + 0.25 * smoothstep( 0.4, 0.95, d ) );
        float a = mix( sharp, disc * 0.7, vSoft ) * vFade * max( uOpacity, uShowAll );
        if ( a < 0.002 ) discard;
        /* X-ray: unlit motes in a cool blue, so you can see the air the beam has not reached */
        vec3 col = mix( vec3( 0.45, 0.62, 1.0 ), uColor * 1.6, uShowAll > 0.5 ? step( 0.02, vLit ) : 1.0 );
        gl_FragColor = vec4( col, a );
      }
    `,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  points.layers.enable(DUST_LAYER);
  return points;
}

const _axis = new THREE.Vector3();

/**
 * Hand the beam to the dust. `cone` is any object whose origin sits at the shade's mouth with local -Y
 * along the beam (the haze cone here). Its world matrix must be current.
 */
export function aimRoomDust(points, cone) {
  const u = points.material.uniforms;
  cone.getWorldPosition(u.uApex.value);
  u.uAxis.value.copy(_axis.set(0, -1, 0).transformDirection(cone.matrixWorld));
}

/** Keep point size and focus in step with the renderer and camera (call on resize). */
export function sizeRoomDust(points, renderer, camera, wallZ = 0.3) {
  const u = points.material.uniforms;
  u.uPixelRatio.value = renderer.getPixelRatio();
  u.uFocus.value = camera.position.z - wallZ;
}

/**
 * The first try, kept for the demo's switch: the same kind of motes, but built in the haze cone's own
 * space and added as its child. They wrap inside the cone, so every swing of the lamp carries the whole
 * cloud with it. This is what Sam saw on 3 December 2026: "the particles swing with the same momentum
 * of the lamp".
 */
export function createLampDust(count = 240, coneLength = 6.6, topR = 0.64, botR = 4.9) {
  const positions = new Float32Array(count * 3);
  const seeds = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const depth = 0.35 + Math.random() * (coneLength - 1.1);
    const r = (topR + (botR - topR) * (depth / coneLength)) * Math.sqrt(Math.random()) * 0.9;
    const a = Math.random() * Math.PI * 2;
    positions[i * 3] = Math.cos(a) * r;
    positions[i * 3 + 1] = -depth;
    positions[i * 3 + 2] = Math.sin(a) * r;
    seeds[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  const span = (coneLength - 1.1).toFixed(3);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColor: { value: new THREE.Color(0xffd394) },
      uPixelRatio: { value: 1 },
      uShowAll: { value: 0 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uShowAll;
      attribute float aSeed;
      varying float vFade;
      void main() {
        vec3 p = position;
        float span = ${span};
        float depth = mod( -p.y - 0.35 + uTime * ( 0.035 + aSeed * 0.03 ), span ) + 0.35;
        float rNow = ${topR.toFixed(3)} + ( ${botR.toFixed(3)} - ${topR.toFixed(3)} ) * ( depth / ${coneLength.toFixed(3)} );
        p.y = -depth;
        p.x += sin( uTime * 0.21 + aSeed * 31.0 ) * 0.16;
        p.z += cos( uTime * 0.17 + aSeed * 17.0 ) * 0.12;
        float radial = length( p.xz ) / rNow;
        vFade = ( 1.0 - smoothstep( 0.62, 0.95, radial ) )
              * smoothstep( 0.35, 1.2, depth ) * ( 1.0 - smoothstep( 3.2, span, depth ) )
              * ( 0.55 + 0.45 * sin( uTime * ( 0.6 + aSeed ) + aSeed * 40.0 ) );
        vFade = max( vFade, uShowAll * 0.55 );
        vec4 world = modelMatrix * vec4( p, 1.0 );
        vFade *= smoothstep( 0.55, 1.15, world.z );
        vec4 mv = viewMatrix * world;
        gl_PointSize = ( 1.4 + aSeed * 2.2 ) * uPixelRatio * ( 9.0 / -mv.z );
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      uniform float uShowAll;
      varying float vFade;
      void main() {
        float d = length( gl_PointCoord - 0.5 );
        float a = smoothstep( 0.5, 0.0, d ) * vFade * max( uOpacity, uShowAll );
        if ( a < 0.002 ) discard;
        gl_FragColor = vec4( uColor * 1.6, a );
      }
    `,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 5;
  points.layers.enable(DUST_LAYER);
  return points;
}
