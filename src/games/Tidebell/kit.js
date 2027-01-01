// TIDEBELL — the workshop: a little modelling kit and the one clay everything is made of.
// No textures are loaded. Colour lives in vertices; light, wind and wet live in the shader.
import * as THREE from 'three'

export const G = { // uniforms every material shares
    uTime: { value: 0 }, uHero: { value: new THREE.Vector3() }, uToCam: { value: new THREE.Vector3(0, 1, 0) }, uSea: { value: 0 }, uWet: { value: 0 },
    uBell: { value: new THREE.Vector4(0, 0, 0, 99) }, uPeek: { value: 1 }, uGlow: { value: 1 }, uRim: { value: new THREE.Color(1, 0.8, 0.6) }, uCloud: { value: 1 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uHeroScr: { value: new THREE.Vector3(0, 0, 0.2) }, uAspect: { value: 1 }, // hero in NDC x,y + screen radius (#13223 gap 3)
}
const C = new THREE.Color()
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), N3 = new THREE.Matrix3()
export const mat = (p = [0, 0, 0], r = [0, 0, 0], s = 1) => { E.set(r[0], r[1], r[2]); Q.setFromEuler(E); V.set(p[0], p[1], p[2]); if (typeof s === 'number') S.set(s, s, s); else S.set(s[0], s[1], s[2]); return new THREE.Matrix4().compose(V, Q, S) }

const hash = (n) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x) }
export class Kit {
    constructor() { this.p = []; this.n = []; this.c = []; this.a = []; this.i = []; this.m = new THREE.Matrix4(); this.stack = [] }
    push(m) { this.stack.push(this.m.clone()); this.m.multiply(m); return this }
    pop() { this.m = this.stack.pop(); return this }
    // o: em = glow, sw = sway in wind, top = second colour at the top, j = lumpiness, v = colour variation
    add(geo, color, m, o = {}) {
        const { em = 0, sw = 0, top = null, j = 0, v = 0.05, flat = false } = o
        let g = geo
        if (flat || j) { g = geo.index ? (flat ? geo.toNonIndexed() : geo.clone()) : geo.clone() }
        const P = g.attributes.position
        if (j) { for (let k = 0; k < P.count; k++) { const x = P.getX(k), y = P.getY(k), z = P.getZ(k), q = Math.sin(x * 5.1 + y * 3.3) * Math.cos(z * 4.7 + y * 2.9) + Math.sin(x * 11 + z * 9) * 0.4; const l = 1 + q * j; P.setXYZ(k, x * l, y * l, z * l) } }
        if (j && !flat && !geo.index) { const N = g.attributes.normal; for (let k = 0; k < P.count; k++) { V.fromBufferAttribute(P, k).normalize(); N.setXYZ(k, V.x, V.y, V.z) } } else if (flat || j) g.computeVertexNormals()
        M4.copy(this.m); if (m) M4.multiply(m)
        N3.getNormalMatrix(M4)
        const base = this.p.length / 3, NN = g.attributes.normal
        g.computeBoundingBox()
        const y0 = g.boundingBox.min.y, y1 = g.boundingBox.max.y
        const A = new THREE.Color(color), B = top ? new THREE.Color(top) : null, tint = 1 + (hash(base + this.i.length) - 0.5) * 2 * v
        for (let k = 0; k < P.count; k++) {
            const y = P.getY(k)
            V.fromBufferAttribute(P, k).applyMatrix4(M4); this.p.push(V.x, V.y, V.z)
            V.fromBufferAttribute(NN, k).applyMatrix3(N3).normalize(); this.n.push(V.x, V.y, V.z)
            C.copy(A); if (B) C.lerp(B, (y - y0) / (y1 - y0 || 1)); this.c.push(C.r * tint, C.g * tint, C.b * tint)
            this.a.push(em, sw * (top || sw < 0 ? 1 : Math.max(0, V.y)))
        }
        if (g.index) for (let k = 0; k < g.index.count; k++) this.i.push(base + g.index.getX(k)); else for (let k = 0; k < P.count; k++) this.i.push(base + k)
        // a mirrored part needs its triangles turned round
        if (M4.determinant() < 0) { const n = g.index ? g.index.count : P.count; for (let k = this.i.length - n; k < this.i.length; k += 3) { const t = this.i[k]; this.i[k] = this.i[k + 1]; this.i[k + 1] = t } }
        return this
    }
    ball(c, p, s = 1, o = {}) { return this.add(BALL(o.d || 14), c, mat(p, o.r, s), o) }
    box(c, p, s, o = {}) { return this.add(o.sharp ? BOX : RBOX(o.b ?? 0.12), c, mat(p, o.r, s), o) }
    cyl(c, p, r0, r1, h, o = {}) { return this.add(new THREE.CylinderGeometry(r1, r0, h, o.d || 12, o.hs || 1, !!o.open), c, mat(p, o.r, o.s || 1), o) }
    cone(c, p, r, h, o = {}) { return this.cyl(c, p, r, 0.001, h, o) }
    lathe(c, p, pts, o = {}) { return this.add(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), o.d || 20), c, mat(p, o.r, o.s || 1), o) }
    tube(c, pts, r, o = {}) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q))), o.n || 14, r, o.d || 7), c, null, o) }
    torus(c, p, R, r, o = {}) { return this.add(new THREE.TorusGeometry(R, r, o.d || 7, o.n || 20, o.arc || Math.PI * 2), c, mat(p, o.r, o.s || 1), o) }
    ico(c, p, s, o = {}) { return this.add(new THREE.IcosahedronGeometry(1, o.d ?? 1), c, mat(p, o.r, s), o) }
    geo() {
        const g = new THREE.BufferGeometry()
        g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3))
        g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aux', new THREE.Float32BufferAttribute(this.a, 2)); g.setIndex(this.i)
        return g
    }
}
const balls = {}, BALL = (d) => balls[d] || (balls[d] = new THREE.SphereGeometry(1, d, Math.max(6, Math.round(d * 0.7))))
const BOX = new THREE.BoxGeometry(1, 1, 1)
const rb = {}
// a box with soft edges: the corners are pulled in and the normals follow
function RBOX(b) {
    if (rb[b]) return rb[b]
    const g = new THREE.BoxGeometry(1, 1, 1, 5, 5, 5), P = g.attributes.position, N = g.attributes.normal, k = 0.5 - b
    for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i)
        const f = (v) => (Math.abs(v) > 0.4 ? Math.sign(v) * 0.5 : Math.abs(v) > 0.2 ? Math.sign(v) * k : Math.abs(v) > 0.05 ? Math.sign(v) * k * 0.5 : 0)
        const X = f(x), Y = f(y), Z = f(z), c = (v) => Math.max(-k, Math.min(k, v)), ix = c(X), iy = c(Y), iz = c(Z)
        const dx = X - ix, dy = Y - iy, dz = Z - iz, l = Math.hypot(dx, dy, dz) || 1
        P.setXYZ(i, ix + dx / l * b, iy + dy / l * b, iz + dz / l * b); N.setXYZ(i, dx / l, dy / l, dz / l)
    }
    return (rb[b] = g)
}

export const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){return vn(p)*.55+vn(p*2.13+7.1)*.3+vn(p*4.31+3.7)*.15;}
float bayer(vec2 p){ivec2 q=ivec2(p)&3;int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);return (float(m[q.y*4+q.x])+.5)/16.;}
`
// #13223 gap 3: the peek dither used to stipple everything inside a 2.1-unit world-space
// cylinder around the hero->camera ray, so a chest or crate standing near the hero read as a
// yellow checkerboard even where it never covered the hero. The cylinder is now gated by a
// screen-space disc: only fragments that actually overlap the hero on screen are dithered.
export const PEEK = `
  { vec3 pv=vWp-uHero-vec3(0.,.5,0.); float al=dot(pv,uToCam); float pp=length(pv-uToCam*al);
    if(uPeek>.5&&al>.5&&vWp.y>uHero.y+.45){ float k=smoothstep(2.1,1.15,pp)*smoothstep(.5,.9,al);
      vec2 hd=(vScr-uHeroScr.xy)*vec2(uAspect,1.); k*=1.-smoothstep(uHeroScr.z*.7,uHeroScr.z*1.6,length(hd));
      if(k*1.02>bayer(gl_FragCoord.xy)) discard; } }
`
export const BELLRING = `
  { float bd=distance(vWp.xz,uBell.xy); float w=uBell.w*15.; float b=exp(-pow((bd-w)*.9,2.))*exp(-uBell.w*.9); totalEmissiveRadiance+=vec3(1.,.82,.5)*b*.55; }
`
// drifting cloud shadow, multiplied into everything the sun touches
export const CLOUD = `float cloudShade(vec2 p){ float c=fb(p*.055+vec2(uTime*.022,uTime*.012)); return mix(1.,mix(.58,1.,smoothstep(.36,.6,c)),uCloud); }`

export function clay(o = {}) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: o.rough ?? 0.78, metalness: o.metal ?? 0, transparent: !!o.alpha, opacity: o.alpha || 1, side: o.side || THREE.FrontSide })
    const u = { uFlash: { value: 0 }, uFade: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) } }
    m.userData.u = u
    const sway = !!o.sway, peek = o.peek !== false
    m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, G, u)
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aux;varying vec2 vAux;varying vec3 vWp;varying vec2 vScr;uniform float uTime;uniform vec3 uHero;')
            .replace('#include <begin_vertex>', `#include <begin_vertex>
              vAux=aux;
              ${sway ? `{ mat4 im=modelMatrix;
                #ifdef USE_INSTANCING
                im=modelMatrix*instanceMatrix;
                #endif
                vec3 wp=(im*vec4(position,1.)).xyz; float a=aux.y; vec2 w=vec2(sin(uTime*1.7+wp.x*.7+wp.z*.4),cos(uTime*1.3+wp.z*.8))*.055*a+vec2(sin(uTime*4.1+wp.x*3.),0.)*.012*a;
                vec2 away=wp.xz-uHero.xz; float dd=length(away); w+=away/max(dd,.1)*smoothstep(.75,.1,dd)*.32*min(a,1.)*step(abs(wp.y-uHero.y),1.4);
                transformed.xz+=w; }` : ''}`)
            .replace('#include <project_vertex>', `#include <project_vertex>
              { vec4 q=vec4(transformed,1.);
              #ifdef USE_INSTANCING
              q=instanceMatrix*q;
              #endif
              vWp=(modelMatrix*q).xyz; vScr=gl_Position.xy/max(gl_Position.w,.001); }`)
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vAux;varying vec3 vWp;varying vec2 vScr;uniform float uTime,uFlash,uFade,uPeek,uGlow,uSea,uCloud,uAspect;uniform vec3 uHero,uToCam,uRim,uTint,uHeroScr;uniform vec4 uBell;' + NOISE + CLOUD)
            .replace('#include <color_fragment>', `#include <color_fragment>
              ${peek ? PEEK : ''}
              if(uFade>0.&&uFade>bayer(gl_FragCoord.xy)) discard;
              diffuseColor.rgb*=uTint*(.93+.14*fb(vWp.xz*3.+vWp.y*4.));
              if(vWp.y<uSea) diffuseColor.rgb*=mix(vec3(1.),vec3(.45,.75,.8),smoothstep(0.,.8,uSea-vWp.y));`)
            .replace('#include <emissivemap_fragment>', `
              totalEmissiveRadiance+=diffuseColor.rgb*vAux.x*uGlow*3.;
              { float fr=pow(1.-max(0.,dot(normalize(vNormal),normalize(vViewPosition))),3.); totalEmissiveRadiance+=uRim*fr*${(o.rim ?? 0.22).toFixed(2)}; }
              ${BELLRING}
              totalEmissiveRadiance=mix(totalEmissiveRadiance,vec3(2.2,1.9,1.6),uFlash);`)
            .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directDiffuse*=cloudShade(vWp.xz); reflectedLight.directSpecular*=cloudShade(vWp.xz);')
    }
    m.customProgramCacheKey = () => 'clay' + sway + peek + (o.rim ?? 0.22) + !!o.alpha
    return m
}
