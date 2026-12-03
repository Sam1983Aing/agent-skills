// The studio's finishing pass, cut down from the Chronos page (src/v2/post.ts at tag `final`).
// What stays: an HDR multisampled target, contact shading read from depth (the dark line where two parts meet),
// a faint glow around the hottest highlights, local reflections of neighbouring parts in satin flanks, and the tone
// mapping done here, at the very end, so the page can composite the watch over a CSS background.
// What went: the lens blur (at macro it haloed gear teeth and lied about the lume, watch round 1), the blueprint
// mode and the overlay scene. Phones get fewer contact taps and no glow, as on the page.
import * as T from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { contactReflection, localReflectionPass } from './watch/local-reflections.js';

const screenVertex = 'varying vec2 uvScreen; void main(){uvScreen=uv; gl_Position=vec4(position.xy,0.,1.);}';

// Quarter resolution: only light well above white (an energy of 2.25 after exposure) feeds the glow.
function highlightPass(beauty) {
    return new T.ShaderMaterial({
        uniforms: { beauty: { value: beauty }, pixel: { value: new T.Vector2() } },
        depthTest: false, depthWrite: false, blending: T.NoBlending, vertexShader: screenVertex,
        fragmentShader: `
      varying vec2 uvScreen; uniform sampler2D beauty; uniform vec2 pixel;
      vec3 extract(vec2 uv){
        vec4 tap=texture2D(beauty,uv);
        vec3 linear=tap.rgb/max(.001,tap.a);
        float energy=dot(linear,vec3(.2126,.7152,.0722));
        return tap.rgb*(max(energy-2.25,0.)/max(energy,.001));
      }
      void main(){
        vec2 d=pixel*1.25;
        vec3 glow=extract(uvScreen+vec2(d.x,d.y))+extract(uvScreen+vec2(-d.x,d.y))+extract(uvScreen+vec2(d.x,-d.y))+extract(uvScreen-d);
        gl_FragColor=vec4(glow*.25,1.);
      }`,
    });
}

/**
 * studioPost(renderer, { phone }) -> { render(scene, camera), depth, settings, dispose() }
 * settings.contact (0 to 1), settings.glow (the page used 0.095), settings.reflections (true or false) can be changed live.
 */
export function studioPost(renderer, { phone = false } = {}) {
    const hdr = renderer.extensions.has('EXT_color_buffer_float');
    const type = hdr ? T.HalfFloatType : T.UnsignedByteType;
    const gl = renderer.getContext();
    const counts = (format) => Array.from(gl.getInternalformatParameter(gl.RENDERBUFFER, format, gl.SAMPLES) || []);
    const colour = counts(hdr ? gl.RGBA16F : gl.RGBA8), depthCounts = counts(gl.DEPTH_COMPONENT24);
    const common = colour.filter(n => depthCounts.includes(n));
    // WebGL rounds a sample count up to one the GPU supports, so pick a real one that colour and depth share.
    // At 1.9 device pixels per CSS pixel or more, 2 samples are enough (Chronos c03).
    const samples = () => Math.max(0, ...common.filter(n => n <= (phone || renderer.getPixelRatio() >= 1.9 ? 2 : 4)));
    const target = new T.WebGLRenderTarget(1, 1, { type, samples: samples() });
    const depth = new T.DepthTexture(1, 1, T.UnsignedIntType);
    target.depthTexture = depth;
    const highlights = new T.WebGLRenderTarget(1, 1, { type, depthBuffer: false });
    const reflectionTarget = new T.WebGLRenderTarget(1, 1, { type, depthBuffer: false });
    const local = localReflectionPass(target.texture, depth);
    const bloom = highlightPass(target.texture);
    const settings = { contact: 1, glow: hdr && !phone ? .095 : 0, reflections: true };
    const material = new T.ShaderMaterial({
        uniforms: {
            beauty: { value: target.texture }, depth: { value: depth }, highlights: { value: highlights.texture },
            localImage: { value: reflectionTarget.texture }, localPixel: { value: new T.Vector2() }, useLocal: { value: 1 },
            pixel: { value: new T.Vector2() }, glowPixel: { value: new T.Vector2() }, glowStrength: { value: 0 },
            aoTaps: { value: phone ? 5 : 8 }, aoStrength: { value: 1 },
            projection: { value: new T.Matrix4() }, invProjection: { value: new T.Matrix4() },
        },
        depthTest: false, depthWrite: false, blending: T.NoBlending, vertexShader: screenVertex,
        fragmentShader: `
      varying vec2 uvScreen;
      uniform sampler2D beauty,depth,highlights;
      uniform mat4 projection,invProjection;
      uniform float glowStrength,aoStrength,useLocal; uniform int aoTaps;
      uniform vec2 pixel,glowPixel;
      vec3 viewAt(vec2 uv,float d){ vec4 h=invProjection*vec4(uv*2.-1.,d*2.-1.,1.); return h.xyz/h.w; }
      ${contactReflection}
      void main(){
        vec4 color=texture2D(beauty,uvScreen);
        float centerDepth=texture2D(depth,uvScreen).r;
        vec3 p=viewAt(uvScreen,centerDepth);
        vec3 normal=normalize(cross(dFdx(p),dFdy(p)));
        /* Contact shading: a short golden-angle spiral of depth taps, about 2 mm across at the watch (0.095 units). */
        float ao=0.;
        if(color.a>.025 && centerDepth<.99999){
          vec2 radius=vec2(projection[0][0],projection[1][1])*.095/max(.02,-p.z);
          for(int i=0;i<10;i++){
            if(i>=aoTaps)break;
            float j=float(i)+.5,a=j*2.399963;
            vec2 uv=uvScreen+vec2(cos(a),sin(a))*sqrt(j/float(aoTaps))*radius;
            vec3 delta=viewAt(uv,texture2D(depth,uv).r)-p;
            float len=length(delta);
            ao+=max(dot(normal,delta/max(len,.0001))-.08,0.)*(1.-smoothstep(.015,.24,len));
          }
        }
        float alpha=clamp(color.a,0.,1.);
        vec3 shaded=color.rgb/max(.0001,alpha)*exp(-3.5*aoStrength*ao/float(aoTaps));
        if(useLocal>.5 && centerDepth<.99999 && alpha>.9) shaded=adjacentReflection(p,shaded);
        if(glowStrength>0. && alpha>.001){
          vec3 glow=texture2D(highlights,uvScreen).rgb*.2;
          for(int i=0;i<8;i++){
            float angle=(float(i)+.5)*.7853982, offset=mod(float(i),2.)<.5?1.25:2.8;
            glow+=texture2D(highlights,uvScreen+glowPixel*offset*vec2(cos(angle),sin(angle))).rgb*.1;
          }
          shaded+=glow*glowStrength;
        }
        /* Tone map and convert after the nonlinear work, then premultiply: the clear background stays clear. */
        gl_FragColor=vec4(shaded,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb*=alpha;
      }`,
    });
    const quad = new FullScreenQuad(material), dims = new T.Vector2();
    const pass = (output, shader) => { renderer.setRenderTarget(output); quad.material = shader; quad.render(renderer); };
    return {
        depth, settings,
        render(scene, camera) {
            renderer.getDrawingBufferSize(dims);
            const n = samples();
            if (target.samples !== n) { target.samples = n; target.dispose(); }
            if (dims.x !== target.width || dims.y !== target.height) target.setSize(dims.x, dims.y);
            renderer.setRenderTarget(target);
            renderer.render(scene, camera);
            const u = material.uniforms;
            u.pixel.value.set(1 / dims.x, 1 / dims.y);
            u.projection.value.copy(camera.projectionMatrix);
            u.invProjection.value.copy(camera.projectionMatrixInverse);
            u.aoStrength.value = settings.contact;
            u.useLocal.value = settings.reflections ? 1 : 0;
            if (settings.reflections) {
                reflectionTarget.setSize(Math.ceil(dims.x / 4), Math.ceil(dims.y / 4));
                local.uniforms.projection.value.copy(camera.projectionMatrix);
                local.uniforms.inverseProjection.value.copy(camera.projectionMatrixInverse);
                pass(reflectionTarget, local);
                u.localPixel.value.set(1 / reflectionTarget.width, 1 / reflectionTarget.height);
            }
            u.glowStrength.value = settings.glow;
            if (settings.glow > .001) {
                highlights.setSize(Math.max(1, Math.ceil(dims.x / 4)), Math.max(1, Math.ceil(dims.y / 4)));
                bloom.uniforms.pixel.value.copy(u.pixel.value);
                u.glowPixel.value.set(1 / highlights.width, 1 / highlights.height);
                pass(highlights, bloom);
            }
            pass(null, material);
        },
        dispose() {
            for (const x of [target, depth, highlights, reflectionTarget, local, bloom, material, quad]) x.dispose();
        },
    };
}
