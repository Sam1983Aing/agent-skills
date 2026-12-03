// The studio the watch reflects: a near-black room with real softboxes and strip lights,
// rendered as a scene of HDR cards and prefiltered with PMREM. Metal has no colour of its own,
// so these cards and the black between them are what makes every surface read as metal.
import * as T from 'three';
function softbox(w, h, edge = .18, hot = 1) {
    // A diffusion panel: even in the middle, falling off over its last `edge` of width, a little hotter at the centre.
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    const g = c.getContext('2d');
    const img = g.createImageData(256, 256);
    // Feather in the short dimension's physical units all the way to zero on both axes.
    const feather = (distance) => {
        const t = Math.max(0, Math.min(1, distance / (edge * Math.min(w, h))));
        return t * t * (3 - 2 * t);
    };
    for (let y = 0; y < 256; y++)
        for (let x = 0; x < 256; x++) {
            const u = (x + .5) / 256 * 2 - 1, v = (y + .5) / 256 * 2 - 1;
            const ex = feather((1 - Math.abs(u)) * w * .5);
            const ey = feather((1 - Math.abs(v)) * h * .5);
            // A strip lamp offset behind a silk scrim: one bright edge, then a long fall to black.
            const lamp = Math.exp(-((u + .46 + .13 * v) ** 2) / .24 - ((v - .18) ** 2) / 2.6);
            const k = Math.pow(ex * ey, 1.15) * (.16 + hot * .84 * lamp);
            const i = (y * 256 + x) * 4;
            img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(255 * k);
            img.data[i + 3] = 255;
        }
    g.putImageData(img, 0, 0);
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.NoColorSpace;
    return t;
}
// Watch space: dial faces +z, 12 o'clock +y. The camera usually sits at front left, low.
export const STUDIO = [
    // Big overhead softbox, high and a little behind: the soft sheen across the crystal and the dial-side faces.
    { w: 14, h: 9, pos: [-2.5, 3.0, 9], rgb: [10.8, 10.1, 9.3], edge: .32 },
    // Front softbox, low behind the usual camera: faces turned toward the lens catch a broad gradient.
    { w: 9, h: 5, pos: [1.5, -7.5, 6.5], rgb: [4.6, 4.5, 4.3], edge: .38 },
    // Left strip: tall, a little wider and softer than before, so a black flank carries a gradient, not a white slab.
    { w: 2.5, h: 12, pos: [-9, -1.5, 2.5], rgb: [8.9, 8.5, 8.0], edge: .2 },
    // Right strip, cooler, slightly behind: the second line, so curved edges carry two reflections.
    { w: 2.2, h: 11, pos: [8.5, 2.5, 1.5], rgb: [8.5, 9.0, 9.8], edge: .2 },
    // Two grazing rim strips, low and behind: they draw a thin line along black edges and link sides.
    { w: 1.1, h: 10, pos: [-7, 5.5, -1.2], rgb: [8.2, 7.9, 7.7], edge: .2 },
    { w: 1.1, h: 10, pos: [7, -6, -1.2], rgb: [8.0, 8.3, 8.7], edge: .2 },
    // Low kicker under the watch: faces that look down (bracelet undersides, the clasp, the case flank).
    { w: 12, h: 2, pos: [0, -6, -7], rgb: [6, 5.8, 5.5], edge: .3 },
    // A rim card behind the watch for the edge of the bezel and crown.
    { w: 8, h: 1.2, pos: [1.5, 8.5, -2], rgb: [14, 13.4, 12.8], edge: .2 },
    // Small hot card front right: a bright accent for polished screw heads and jewels (soft edged).
    { w: 2.2, h: 2.2, pos: [6, -5, 6.5], rgb: [16, 15.5, 15], edge: .5 },
    // Two big dim reflectors left and right: large dark faces (a case flank, a clasp, ceramic) always carry a gradient.
    { w: 14, h: 10, pos: [-10, -4, -1], rgb: [1.45, 1.2, 1.02], edge: .5 },
    { w: 14, h: 10, pos: [10, 2, -2], rgb: [.95, 1.08, 1.26], edge: .5 },
    // A low raking strip along the flank side: the brushing on a case middle shows in the mid-tones.
    { w: 16, h: .9, pos: [-3, -8.5, .2], rgb: [5, 4.85, 4.6], edge: .25 },
    // A soft, dim panel up and to the right: the gradient a crystal shows at a three-quarter view.
    { w: 7, h: 5, pos: [6.5, 5, 6], rgb: [3.6, 3.6, 3.8], edge: .45 },
    // A long, dim return on the far bracelet keeps the hinge barrels out of solid black.
    { w: 9, h: 7, pos: [-5.5, -8, -4.3], rgb: [2.2, 2.45, 2.64], edge: .57 },
    // Back softbox for caseback shots.
    { w: 10, h: 7, pos: [2, 2.5, -9], rgb: [5.6, 5.2, 4.8], edge: .3 },
];
export function studioEnv(renderer, cards = STUDIO, size = 512) {
    const scene = new T.Scene();
    scene.background = new T.Color(.03, .03, .032);
    // Broad reflected light from a curved sweep. The floor is charcoal and the
    // two side returns graduate up the walls behind the narrower strip sources.
    const sweep = new T.Mesh(new T.SphereGeometry(24, 48, 24), new T.ShaderMaterial({
        side: T.BackSide, depthWrite: false,
        vertexShader: 'varying vec3 dir; void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader: `varying vec3 dir;
      void main(){
        vec3 d=normalize(dir);
        float soft=exp(-2.8*pow(abs(d.y+.25),2.)-2.*pow(abs(d.z+.45),2.));
        float flag=smoothstep(-.82,-.24,d.x)*(1.-smoothstep(.45,.92,abs(d.y)));
        vec3 wall=mix(vec3(.28,.31,.37),vec3(.47,.41,.33),d.x*.5+.5);
        gl_FragColor=vec4(vec3(.02)+wall*soft*(1.-.63*flag),1.);
      }`
    }));
    sweep.renderOrder = -1;
    scene.add(sweep);
    const textures = [];
    for (const c of cards) {
        const tex = softbox(c.w, c.h, c.edge ?? .18);
        textures.push(tex);
        const mesh = new T.Mesh(new T.PlaneGeometry(c.w, c.h), new T.MeshBasicMaterial({ color: new T.Color(...c.rgb), map: tex, side: T.DoubleSide, toneMapped: false, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
        mesh.position.set(...c.pos);
        mesh.lookAt(...(c.look || [0, 0, 0]));
        scene.add(mesh);
    }
    const gen = new T.PMREMGenerator(renderer);
    const target = gen.fromScene(scene, .004, .1, 60, { size });
    gen.dispose();
    scene.traverse(o => { if (o instanceof T.Mesh) {
        o.geometry.dispose();
        o.material.dispose();
    } });
    textures.forEach(t => t.dispose());
    return target.texture;
}
