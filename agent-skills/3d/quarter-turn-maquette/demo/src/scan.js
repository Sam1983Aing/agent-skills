// The rising scan: a height in world space above which a cabin is not drawn, in its colour pass and in its shadow
// pass, plus the red plane that marks the height. Ferrow does it with a box in the shared house shader (cabins.js,
// installHide) because the 30 and the 80 share materials with the 50. Here each cabin has its own uniform, which is
// the simpler version when the materials are not shared. The test inside the shader is the same.
import * as THREE from 'three';

const VERT_DECL = 'varying vec3 vScanW;';
// world position after skinning, morphs and instancing, before the camera
const VERT_BODY = `{ vec4 sw = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
  sw = instanceMatrix * sw;
  #endif
  vScanW = (modelMatrix * sw).xyz; }`;
const FRAG_DECL = 'varying vec3 vScanW; uniform float uScanY;';
// Above the scan: gone. While a scan is running (uScanY under 8e3), back faces go too, so a cut solid reads as a clean
// shell over the paper instead of a black box (the inside of the solid). Ferrow: "That one line made the scan look clean."
const FRAG_CUT = 'if (vScanW.y > uScanY || (uScanY < 8e3 && !gl_FrontFacing)) discard;';
// The shadow pass draws the side facing away from the light, so it must not drop back faces: only the height.
const DEPTH_CUT = 'if (vScanW.y > uScanY) discard;';

function patch(material, scan, cut, extraFrag) {
  const prev = material.onBeforeCompile;
  material.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.uScanY = scan;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${VERT_DECL}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${VERT_BODY}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAG_DECL}`)
      .replace('#include <clipping_planes_fragment>', `${cut}\n#include <clipping_planes_fragment>`);
    if (extraFrag) extraFrag(sh);
  };
  const key = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${key()}|scan|${cut.length}`;
  material.needsUpdate = true;
  return material;
}

/** Make a material obey a scan: `scan` is a uniform object ({ value: height }) shared by every material of one cabin. */
export const scanMaterial = (material, scan, extraFrag) => patch(material, scan, FRAG_CUT, extraFrag);
/** The matching shadow caster. Without it a waiting cabin's shadow lies on the paper before the cabin is there. */
export const scanDepthMaterial = (scan) => patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), scan, DEPTH_CUT);

/** The red scan plane (Ferrow main.js `frontMat`): a hairline round the edge of a flat rectangle and a 3.5 % wash
 *  inside it, the line kept one pixel wide at any distance with fwidth. */
export function scanPlane(width, depth, red = '#c8372d') {
  const c = new THREE.Color(red);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uA: { value: 0 }, uSize: { value: new THREE.Vector2(width, depth) }, uC: { value: c } },
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 v; uniform float uA; uniform vec2 uSize; uniform vec3 uC;
      void main(){ vec2 d = min(v, 1.0 - v) * uSize; float e = min(d.x, d.y); float w = fwidth(e) * 1.4;
        float ln = 1.0 - smoothstep(w * 0.5, w * 1.5, e);
        gl_FragColor = vec4(uC, uA * (0.035 + 0.85 * ln)); }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m);
  mesh.rotation.x = -Math.PI / 2;
  mesh.scale.set(width, depth, 1);
  mesh.renderOrder = 8;
  mesh.visible = false;
  return mesh;
}

/** For the checks: a flat pass that paints one cabin white (its world height in green) and everything else black, with
 *  the same scan test, so a count of white pixels is exactly what of that cabin reaches the screen. */
export function maskMaterial(scan, target, kind, side = THREE.DoubleSide) {
  return new THREE.ShaderMaterial({
    side,
    uniforms: { uScanY: scan, uTarget: { value: target ? 1 : 0 }, uKind: { value: kind } },
    vertexShader: `${VERT_DECL}
      #include <common>
      void main(){ vec3 transformed = position;
        #include <project_vertex>
        ${VERT_BODY} }`,
    fragmentShader: `${FRAG_DECL} uniform float uTarget, uKind;
      void main(){ ${FRAG_CUT}
        gl_FragColor = uTarget > 0.5 ? vec4(1.0, clamp(vScanW.y / 12.0, 0.0, 1.0), uKind, 1.0) : vec4(0.0, 0.0, 0.0, 1.0); }`,
  });
}
