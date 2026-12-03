import * as THREE from 'three';

/**
 * Contact-hardening (PCSS) shadows for one light. A real bulb is not a point: a letter's shadow is
 * crisp where it meets the plaster and widens as it falls away. Patches three's shadow chunk, so call
 * it once before the first render. A light opts in by setting `shadow.radius` above 50 (the
 * PCF-soft path never reads radius), every other light keeps its ordinary shadow.
 *
 * The constants come from the opted-in light's shadow camera, so they have to match it:
 *   near, far     shadow.camera.near / far
 *   angle, focus  the spotlight's angle and shadow.focus (the shadow camera's half fov is angle * focus)
 *   lightSize     the bulb's size in world units. 0.42 on a pendant 2.3 units from the wall
 *
 * Works on three r170 to r180 with the default depth buffer (it reads the RGBA-packed depth through
 * unpackRGBAToDepth). With USE_REVERSED_DEPTH_BUFFER the comparison flips: not handled here.
 * Returns false and changes nothing when the chunk does not look like the one it was written for.
 */
export function installContactHardeningShadows({
  near = 0.35,
  far = 14.5,
  angle = 1.08,
  focus = 0.92,
  lightSize = 0.42,
  blockerSamples = 16,
  filterSamples = 32,
} = {}) {
  const chunk = THREE.ShaderChunk.shadowmap_pars_fragment;
  if (chunk.includes('luxPCSS')) return true;
  const fnMarker = 'float getShadow(';
  const testMarker = 'if ( frustumTest ) {';
  if (!chunk.includes(fnMarker) || !chunk.includes(testMarker)) return false;
  const f = (v) => v.toFixed(5);
  const pcss = /* glsl */ `
  #define LUX_NEAR ${f(near)}
  #define LUX_FAR ${f(far)}
  #define LUX_TAN_HALF ${f(Math.tan(angle * focus))}
  #define LUX_LIGHT_SIZE ${f(lightSize)}
  #define LUX_BLOCKER_SAMPLES ${blockerSamples | 0}
  #define LUX_FILTER_SAMPLES ${filterSamples | 0}
  float luxLinearDepth( float d ) {
    return ( LUX_NEAR * LUX_FAR ) / ( LUX_FAR - d * ( LUX_FAR - LUX_NEAR ) );
  }
  vec2 luxVogel( int i, int n, float phi ) {
    float r = sqrt( ( float( i ) + 0.5 ) / float( n ) );
    float theta = float( i ) * 2.39996323 + phi;
    return r * vec2( cos( theta ), sin( theta ) );
  }
  float luxPCSS( sampler2D shadowMap, vec2 shadowMapSize, vec4 coord ) {
    float zR = luxLinearDepth( coord.z );
    /* interleaved gradient noise turns the disc per pixel, so 32 taps read as grain, not rings */
    float phi = 6.28318530718 * fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
    float uvPerWorld = 1.0 / ( 2.0 * zR * LUX_TAN_HALF );
    /* 1. blocker search: how far in front of this pixel is whatever shadows it */
    float searchR = min( 0.022, LUX_LIGHT_SIZE * uvPerWorld );
    float blockerSum = 0.0;
    float blockers = 0.0;
    for ( int i = 0; i < LUX_BLOCKER_SAMPLES; i ++ ) {
      float d = unpackRGBAToDepth( texture2D( shadowMap, coord.xy + luxVogel( i, LUX_BLOCKER_SAMPLES, phi ) * searchR ) );
      if ( d < coord.z ) { blockerSum += luxLinearDepth( d ); blockers += 1.0; }
    }
    if ( blockers < 0.5 ) return 1.0;
    /* 2. penumbra from similar triangles: bulb size times receiver-to-blocker over blocker distance */
    float zB = blockerSum / blockers;
    float penumbraWorld = LUX_LIGHT_SIZE * max( zR - zB, 0.0 ) / zB;
    float filterR = max( penumbraWorld * uvPerWorld, 1.25 / shadowMapSize.x );
    /* 3. filter that wide */
    float lit = 0.0;
    for ( int i = 0; i < LUX_FILTER_SAMPLES; i ++ ) {
      lit += texture2DCompare( shadowMap, coord.xy + luxVogel( i, LUX_FILTER_SAMPLES, phi ) * filterR, coord.z );
    }
    return lit / float( LUX_FILTER_SAMPLES );
  }
  `;
  THREE.ShaderChunk.shadowmap_pars_fragment = chunk
    .replace(fnMarker, pcss + '\n\t' + fnMarker)
    .replace(
      testMarker,
      testMarker + '\n\t\tif ( shadowRadius > 50.0 ) return mix( 1.0, luxPCSS( shadowMap, shadowMapSize, shadowCoord ), shadowIntensity );'
    );
  return true;
}

/** The radius that switches a light onto the contact-hardening path, and one that keeps it on plain PCF. */
export const CONTACT_SHADOW_RADIUS = 100;
export const PLAIN_SHADOW_RADIUS = 1;
