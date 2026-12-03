import * as T from 'three';
// A reduced-resolution trace of the nearest visible component. Integrate its
// footprint before compositing so an intermittently visible gear tooth cannot
// appear as a hard copper cutout in the satin finish of a bridge.
export function localReflectionPass(beauty, depth) {
    return new T.ShaderMaterial({
        uniforms: { beauty: { value: beauty }, depth: { value: depth }, projection: { value: new T.Matrix4() }, inverseProjection: { value: new T.Matrix4() } },
        depthTest: false, depthWrite: false, blending: T.NoBlending,
        vertexShader: 'varying vec2 uvScreen; void main(){uvScreen=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: `
      varying vec2 uvScreen;
      uniform sampler2D beauty,depth;
      uniform mat4 projection,inverseProjection;
      vec3 viewAt(vec2 uv) {
        vec4 h=inverseProjection*vec4(uv*2.-1.,texture2D(depth,uv).r*2.-1.,1.);
        return h.xyz/h.w;
      }
      vec2 projectPoint(vec3 p) {
        vec4 c=projection*vec4(p,1.);
        return c.xy/c.w*.5+.5;
      }
      void main() {
        vec3 p=viewAt(uvScreen), n=normalize(cross(dFdx(p),dFdy(p)));
        vec3 incident=normalize(p);
        float facing=dot(n,-incident);
        gl_FragColor=vec4(0.);
        if(facing<.06||facing>.94||-p.z>12.)return;
        vec3 ray=reflect(incident,n);
        vec3 origin=p+n*.004;
        float nearT=.0;
        for(int i=1;i<=15;i++) {
          float stepNumber=float(i);
          float farT=.0026*stepNumber+.0017*stepNumber*stepNumber;
          vec3 sampleP=origin+ray*farT;
          vec2 uv=projectPoint(sampleP);
          if(any(lessThan(uv,vec2(.003)))||any(greaterThan(uv,vec2(.997))))return;
          vec3 surface=viewAt(uv);
          float gap=surface.z-sampleP.z;
          if(gap>.0002 && gap<.016+farT*.08 && farT>.012) {
            float high=farT, low=nearT;
            for(int j=0;j<3;j++) {
              float mid=(high+low)*.5;
              vec3 m=origin+ray*mid;
              if(viewAt(projectPoint(m)).z>m.z)high=mid; else low=mid;
            }
            uv=projectPoint(origin+ray*high);
            vec3 hit=viewAt(uv);
            float above=dot(hit-p,n);
            float weight=smoothstep(.006,.032,above)*(1.-smoothstep(.19,.41,high));
            weight*=smoothstep(.05,.18,facing)*(1.-smoothstep(.78,.94,facing));
            vec4 col=texture2D(beauty,uv);
            weight*=col.a*(.075+.065*(1.-facing));
            gl_FragColor=vec4(min(col.rgb/max(.01,col.a),vec3(1.4))*weight,weight);
            return;
          }
          nearT=farT;
        }
      }`
    });
}
export const contactReflection = /* glsl */ `
  uniform sampler2D localImage;
  uniform vec2 localPixel;
  vec3 adjacentReflection(vec3 p,vec3 base) {
    // Bound the contribution at polished edges and spread the local colour
    // over the satin lobe. A bright tooth cannot turn a dark flank into a white patch.
    vec2 radius=localPixel*2.2;
    vec4 lobe=.25*(texture2D(localImage,uvScreen+radius)+texture2D(localImage,uvScreen-radius)
                  +texture2D(localImage,uvScreen+vec2(radius.x,-radius.y))
                  +texture2D(localImage,uvScreen+vec2(-radius.x,radius.y)));
    vec3 delta=lobe.rgb-base*lobe.a;
    return base+clamp(delta,-.037*base-.00025,.064*base+.0004);
  }
`;
