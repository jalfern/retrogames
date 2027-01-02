// TIDAL RUSH — art.js: the bay at the MODERN bar (#3104).
// GPU sea with real sun glitter and crest foam, graded sky with a visible
// headland, procedural jetski + leaning rider, additive spray and a stitched
// foam wake. The vertex shader runs the four unrolled Gerstner slots whose
// values arrive from water.js (seaUniforms) — the SAME numbers the sim
// floats the hull on — so the drawn surface and the ridden surface are
// literally the same function, for SUNNY *and* the re-rolled STORM seas.
//
// Phone budget (SHORE's weak spot, fixed by construction): one 96×96 grid,
// unlit custom shaders, no shadow maps, one pooled Points buffer for spray +
// wake (plus a second small one for rain), pixel-ratio capped by the shell.

import * as THREE from 'three'
import { seaGLSLFront, seaUniforms, frontUniforms, sunnySea, wakeRideY, frontW } from './water.js'
import { RX, RZ } from './sim.js' // the moorings anchor to the same ellipse the gates ride

export const SEA_COLOR_DEEP = new THREE.Color(0x0a3648)
export const SEA_COLOR_SHALLOW = new THREE.Color(0x1e93a8)
export const FOAM_COLOR = new THREE.Color(0xeef9ff)
export const SKY_TOP = new THREE.Color(0x2e6fd4)
export const SKY_HORIZON = new THREE.Color(0xcfe6ef)
// #11917 gap 5 — the low sun must READ: the look page is "open water and
// horizon under a low sun", but the old dir (az −37° from +Z, elev 25°) put
// the disk 130° off the chase axis — gate 0 pins the course tangent to +X, so
// the sun sat BEHIND the rider and no frame ever showed it (or its glitter
// path). New dir: az 72°, elev 14° — ~19° right of the travel axis (inside
// the 40° half-FOV, off-centre in composition), low enough that the disk and
// the azK-gated glitter path ride in the first chase frames. Render-side only:
// the sea/sky/land lights all read this one vector; sim untouched.
export const SUN_DIR = new THREE.Vector3(0.92, 0.24, 0.30).normalize()
// STORM BAY palette: bruised sky, leaden horizon, cold flat light
// #4125: the storm used to crush to near-black (#141a24) and read as an
// unrendered void. Hue-rich ceiling (stormy indigo, not black) over a lit
// slate horizon — the clouds get their structure in the shader below.
export const SKY_TOP_STORM = new THREE.Color(0x182238)
export const SKY_HORIZON_STORM = new THREE.Color(0x5d6f86)

// ---- rung 9: the hull reflection (#6168) ------------------------------------
// A real planar reflection: a mirrored virtual camera renders layer-1 objects
// (sky, headlands, buoys, scenery, hulls — never the sea, spray or gulls) into
// a low-res target, and the sea fragment shader samples it. The math below is
// three's Reflector.js adapted to the horizontal plane y=0; the PURE pieces
// (mirror, basis, mat4 helpers, bias·P·V, Lengyel oblique clip) live as plain
// arrays so tidalcheck can pin them without THREE.
export const REFL_LAYER = 1
export const REFL_RT = { w: 512, h: 288 }
// Strength + uv shear, sunny values; index.jsx blends toward the storm pair
// with stormBlend (storm water is choppier and a duller mirror).
export const REFL_STR = { sunny: 1.0, storm: 0.62 }
export const REFL_DISTORT = { sunny: 0.045, storm: 0.065 }

// Mirror across y=0: (x, y, z) -> (x, -y, z).
export function mirrorY(v) { return [v[0], -v[1], v[2]] }

// The virtual camera rig for a horizontal mirror: mirror the eye, the look-at
// point and the up vector. Mirroring is linear, so mirroring the target is
// the same as mirroring eye + forward·L — one reflection of one point each.
export function reflBasis(camPos, camTarget, camUp) {
    return { pos: mirrorY(camPos), target: mirrorY(camTarget), up: mirrorY(camUp) }
}

// Column-major mat4 helpers (three's .elements order).
export function mat4Mul(a, b) {
    const out = new Array(16)
    for (let c = 0; c < 4; c++) {
        for (let r = 0; r < 4; r++) {
            let s = 0
            for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]
            out[c * 4 + r] = s
        }
    }
    return out
}
export function mat4Apply(m, v) {
    const out = [0, 0, 0, 0]
    for (let r = 0; r < 4; r++) out[r] = m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r] * v[3]
    return out
}

// bias·P·V — the textureMatrix that turns a world-space point on the plane
// into the RT's [0,1] uv. The sea mesh sits at the origin, so (unlike
// Reflector's scope.matrixWorld) no plane-model multiply belongs here.
export function reflTextureMatrix(projElems, viewInvElems) {
    const bias = [0.5, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 0.5, 0, 0.5, 0.5, 0.5, 1]
    return mat4Mul(mat4Mul(bias, projElems), viewInvElems)
}

// Lengyel oblique near-plane clip (terathon.com/lengyel/Lengyel-Oblique.pdf):
// replace the projection matrix's third row so the near plane IS the mirror
// plane, and nothing below the water ever leaks into the RT. `plane` is the
// mirror plane in camera space [nx, ny, nz, d]. Returns a NEW 16-array.
export function obliqueClip(projElems, plane, clipBias = 0) {
    const e = projElems.slice()
    const qx = (Math.sign(plane[0]) + e[8]) / e[0]
    const qy = (Math.sign(plane[1]) + e[9]) / e[5]
    const qz = -1.0
    const qw = (1.0 + e[10]) / e[14]
    const s = 2.0 / (plane[0] * qx + plane[1] * qy + plane[2] * qz + plane[3] * qw)
    e[2] = plane[0] * s
    e[6] = plane[1] * s
    e[10] = plane[2] * s + 1.0 - clipBias
    e[14] = plane[3] * s
    return e
}

// The mirror rig: render target, virtual camera, per-frame update + render.
// The virtual camera sees ONLY REFL_LAYER — enable it on everything that
// should reflect (lights are layer-tested too); the sea, spray, wake, rain,
// rings and gulls stay layer-0-only so the mirror never renders them.
export function enableReflectionLayer(root) {
    root.traverse((o) => o.layers.enable(REFL_LAYER))
}

export function makeReflection(renderer) {
    const rt = new THREE.WebGLRenderTarget(REFL_RT.w, REFL_RT.h, { samples: 4 })
    // sRGB so the built-in hull materials encode into the RT exactly as they
    // encode on the canvas — the sea shader mixes reflection and water color
    // in display space, so the two must arrive in the same space.
    rt.texture.colorSpace = THREE.SRGBColorSpace
    rt.texture.generateMipmaps = false
    rt.texture.minFilter = THREE.LinearFilter
    rt.texture.magFilter = THREE.LinearFilter
    const cam = new THREE.PerspectiveCamera()
    cam.layers.set(REFL_LAYER)
    const textureMatrix = new THREE.Matrix4()
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
    const clip = new THREE.Vector4()
    const _pos = new THREE.Vector3()
    const _fwd = new THREE.Vector3()
    const _up = new THREE.Vector3()
    const _look = new THREE.Vector3()
    const _nrm = new THREE.Vector3(0, 1, 0)

    function update(scene, camera) {
        camera.updateMatrixWorld()
        _pos.setFromMatrixPosition(camera.matrixWorld)
        _fwd.set(0, 0, -1).transformDirection(camera.matrixWorld)
        _up.set(0, 1, 0).transformDirection(camera.matrixWorld)
        _look.copy(_pos).addScaledVector(_fwd, 20)
        const b = reflBasis(
            [_pos.x, _pos.y, _pos.z],
            [_look.x, _look.y, _look.z],
            [_up.x, _up.y, _up.z],
        )
        cam.position.fromArray(b.pos)
        cam.up.fromArray(b.up)
        cam.lookAt(b.target[0], b.target[1], b.target[2])
        cam.near = camera.near
        cam.far = camera.far
        cam.updateMatrixWorld()
        cam.matrixWorldInverse.copy(cam.matrixWorld).invert()
        cam.projectionMatrix.copy(camera.projectionMatrix)
        // textureMatrix from the UNCLIPPED projection (Reflector's order:
        // bias·P·V before the oblique rows replace the third row).
        textureMatrix.fromArray(reflTextureMatrix(cam.projectionMatrix.elements, cam.matrixWorldInverse.elements))
        // the mirror plane is y=0 in world — transform it into camera space
        // and clip everything below the water out of the RT
        plane.set(_nrm, 0).applyMatrix4(cam.matrixWorldInverse)
        clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant)
        cam.projectionMatrix.fromArray(obliqueClip(cam.projectionMatrix.elements, [clip.x, clip.y, clip.z, clip.w]))
        cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
    }

    function render(scene, camera) {
        update(scene, camera)
        const prevTarget = renderer.getRenderTarget()
        const prevXR = renderer.xr.enabled
        renderer.xr.enabled = false
        renderer.setRenderTarget(rt)
        renderer.render(scene, cam)
        renderer.setRenderTarget(prevTarget)
        renderer.xr.enabled = prevXR
    }

    return { rt, cam, textureMatrix, update, render, dispose: () => rt.dispose() }
}

// ---- the sea ---------------------------------------------------------------
export function makeSea() {
    const SIZE = 360, SEG = 96
    const geo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG)
    geo.rotateX(-Math.PI / 2)
    const uniforms = {
        uT: { value: 0 },
        uDeep: { value: SEA_COLOR_DEEP },
        uShallow: { value: SEA_COLOR_SHALLOW },
        uFoam: { value: FOAM_COLOR },
        // #12921 couch split — 0 everywhere except an offline 2P race split,
        // where it damps the sheet foam (face foam + whitecap streaks) so the
        // two chase eyes, metres apart on the same world-space patch field,
        // read as one sea instead of two liquids. mix(t=0) is exact, so every
        // single-player frame and the crest-summit kicker law are untouched.
        uCouch: { value: 0 },
        uSun: { value: SUN_DIR },
        uSunCol: { value: new THREE.Color(0xfff2cf) },
        uCam: { value: new THREE.Vector3() },
        uFogCol: { value: SKY_HORIZON.clone() },
        uStorm: { value: 0 },
        uFlash: { value: 0 },
        // #6168 rung 9: the planar-reflection target (uReflStr 0 — LITE, and
        // any frame before the first RT pass — leaves the water untouched)
        uRefl: { value: null },
        uReflMat: { value: new THREE.Matrix4() },
        uReflStr: { value: 0 },
        uReflDistort: { value: REFL_DISTORT.sunny },
    }
    const su = seaUniforms(sunnySea())
    for (const k in su) {
        uniforms[k] = { value: Array.isArray(su[k]) ? new THREE.Vector2(su[k][0], su[k][1]) : su[k] }
    }
    // rung 3: the incoming table rides in the B slots; the squall front parks
    // off-bay (weight 0 everywhere) until the sim sends one.
    const suB = seaUniforms(sunnySea(), 'B')
    for (const k in suB) {
        uniforms[k] = { value: Array.isArray(suB[k]) ? new THREE.Vector2(suB[k][0], suB[k][1]) : suB[k] }
    }
    uniforms.uFN = { value: new THREE.Vector2(0, 1) }
    uniforms.uFP = { value: -1e4 }
    uniforms.uFH = { value: 0 }
    uniforms.uFW = { value: 1 }
    const mat = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: `
uniform float uT;
varying vec3 vWorld;
varying float vH;
varying float vBeat;
varying vec3 vNormalW;
${seaGLSLFront()}
void main() {
  vec3 p = position;
  vec2 d;
  float beat;
  float h = waveHeight(p.xz, uT, d, beat);
  p.y += h;
  p.xz += d;
  vH = p.y;
  vBeat = beat;
  // analytic normal from the same height function, sampled at the nominal
  // surface point (drift small vs wavelength) — the old screen-space dFdx/dFdy
  // normal was quantized by the 3.75 m triangles and read faceted at speed.
  float eps = 1.05;
  vec2 dTmp = vec2(0.0);
  float bTmp = 0.0;
  float hX = waveHeight(p.xz + vec2(eps, 0.0), uT, dTmp, bTmp);
  float hZ = waveHeight(p.xz + vec2(0.0, eps), uT, dTmp, bTmp);
  vNormalW = normalize(vec3(-(hX - h) / eps, 1.0, -(hZ - h) / eps));
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`,
        fragmentShader: `
precision highp float;
uniform vec3 uDeep, uShallow, uFoam, uSun, uSunCol, uCam, uFogCol;
uniform float uT, uStorm, uFlash, uCouch;
uniform sampler2D uRefl;
uniform mat4 uReflMat;
uniform float uReflStr, uReflDistort;
varying vec3 vWorld;
varying float vH;
varying float vBeat;
varying vec3 vNormalW;
// #7444 item 3 — seeded value noise for the glitter gate: deterministic in
// world space (the sea carries no Math.random anywhere), two octaves of smooth
// cells so the sparkle lands as scattered points, never a tiling row.
float gHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float gNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(gHash(i), gHash(i + vec2(1.0, 0.0)), f.x),
             mix(gHash(i + vec2(0.0, 1.0)), gHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  // smooth analytic normal (varying), not the screen-space derivative
  vec3 n = normalize(vNormalW);
  // #6016 — the sea wears chop. The Gerstner sum is the swell; real bay water
  // carries wind ripple on EVERY face, and without it the mid-field reads as
  // smooth plastic at play distance (the flat-fill failure of ART.md §3).
  // Three seeded sine octaves advect against the wind; their analytic gradient
  // tilts the normal so fresnel, the sun lobe, the glitter and the foam slope
  // term all read ripple structure. Fades with distance (aliasing floor) and
  // steps back in the storm, whose own chop already foams hard. Heights are
  // untouched — this is a render cue, the ridden surface is still the table.
  vec2 rp = vWorld.xz;
  // #7444 item 3 — the lattice breaker. The three octaves below are plane
  // waves: their interference repeats forever, so at grazing angles the
  // glitter tiles into a regular diamond screen-door. A coarse two-octave
  // wander (wavelengths 50–130 m, ~30x the ripple's own, drifting with the
  // wind) bends every wavefront off parallel, so the chop's crosshatch and
  // the dots it feeds stop repeating across the frame. Displacement is
  // low-frequency and small vs the ripple wavelength: the analytic gradient
  // stays exact, the aliasing floor and the ridden surface are untouched.
  rp += vec2(
    1.35 * sin(rp.y * 0.110 + uT * 0.21) + 0.55 * sin((rp.x + rp.y) * 0.047 - uT * 0.13),
    1.15 * cos(rp.x * 0.093 - uT * 0.17) + 0.50 * cos((rp.x - rp.y) * 0.051 + uT * 0.11));
  float ra = 1.7 * rp.x + 1.1 * rp.y - uT * 2.2;
  float rb = 3.1 * rp.x - 2.3 * rp.y + uT * 3.1 + 1.7;
  float rc = 5.3 * (rp.x + rp.y) - uT * 4.4 + 4.2;
  vec2 rgrad = vec2(
    0.85 * cos(ra) + 0.93 * cos(rb) + 1.06 * cos(rc),
    0.55 * cos(ra) - 0.69 * cos(rb) + 1.06 * cos(rc));
  // #8470 — distance-domain corduroy breaker. The Gerstner sum is plane waves:
  // their crest lines are regular, and past ~40 m the foam and crest glow repeat
  // on that rhythm until, at chase-cam distance, the sea reads as corduroy rows
  // (README slot-d honest gap 1). A coarse two-octave value-noise field
  // (cells ~110/48 m — longer than the swell's own wavelengths, so it never
  // aliases) on a second wind axis gates the ripple tilt and the crest terms
  // with DISTANCE only: bk is 0 inside 40 m, so the kicker the player has to
  // read is untouched, and by 160 m the far field breaks into irregular patches
  // instead of full rows. Intensity only — heights, the analytic gradient and
  // the ridden table are unchanged, and no new uniform.
  float bd = length(uCam - vWorld);
  float bk = clamp((bd - 40.0) / 120.0, 0.0, 1.0);
  vec2 bp1 = vWorld.xz * 0.009 + vec2(uT * 0.028, -uT * 0.016);
  vec2 bp2 = vWorld.xz * 0.021 - vec2(uT * 0.045, uT * 0.030);
  float bN = gNoise(bp1) * 0.60 + gNoise(bp2 + 11.3) * 0.40;
  float swellBreak = 1.0 - bk * 0.58 * (1.0 - smoothstep(0.34, 0.72, bN));
  // #9831 scout round (slot a) — THE WIND-PATCH FIELD. Foam was a sheet: in
  // storm the crest gate's low edge (0.65 m) sat under half of every ridge's
  // visible face (storm vH peaks ~2.5 m), so crest*0.85 plus the slope term
  // whitened ridge top-to-mid and the bay read as silver snow dunes wearing
  // corduroy striations (measured on both bays at chase distance). Real wind
  // foam lives in PATCHES: a wind-drifted two-octave value noise (cells ~13 m
  // with ~4 m detail) gates the slope foam, the whitecap streaks and the
  // near-field ripple tilt, so rows break into irregular foam patches at EVERY
  // distance — #8470's distance gate kept the near field rowed, this patches
  // it. Crest tops keep their read: the patch never zeroes the crest band, and
  // the kicker law (#6168 scout 2026-12-16) is untouched — spray still lives
  // on the crests, the sea body keeps its bruise between them. Intensity only:
  // heights, the analytic gradient and the ridden table are unchanged.
  vec2 fp = vWorld.xz * 0.075 + vec2(uT * 0.10, -uT * 0.06);
  float pN = gNoise(fp) * 0.62 + gNoise(fp * 3.1 + 5.7) * 0.38;
  float patchK = smoothstep(0.28, 0.70, pN);
  // #9920 scout round (slot c) — THE PLAY-DISTANCE ROW BREAK. #8470 gated its
  // breaker past 40 m and #9831 patched foam INTENSITY, but the ripple tilt
  // kept a 0.45 floor and the whitecap streaks a 0.30 floor on ONE wind axis,
  // so at chase-cam distance the rows #8470 named still ran unbroken across
  // every face, both bays alike (the scout's frames: corduroy on the near
  // field, storm full-res worst — the look page's "the one thing that gets
  // real care" wearing a ruler). A second, finer wind-crossing field (~10 m
  // cells) now gates the tilt GRADIENT inside the alias floor's reach: cold
  // field at play distance kills the rows, hot field keeps them, and past
  // 150 m #8470's breaker owns the sea again. Intensity only — heights, the
  // analytic gradient and the ridden table are untouched, and the pinned
  // ripK prefix and tilt line stay byte-identical (the gate scales rgrad
  // BEFORE the tilt line reads it).
  float hotC = smoothstep(0.30, 0.66, gNoise(vWorld.xz * 0.105 + vec2(uT * 0.14, -uT * 0.09) + 31.7));
  float nearK = clamp(1.0 - bd / 150.0, 0.0, 1.0);
  float rowKill = mix(1.0, mix(0.30, 1.0, hotC), nearK);
  rgrad *= rowKill;
  float ripK = 0.14 * clamp(1.0 - length(uCam - vWorld) / 150.0, 0.0, 1.0) * (1.0 - uStorm * 0.35) * swellBreak * (0.45 + 0.55 * patchK) * mix(0.55, 1.0, hotC);
  n = normalize(n + vec3(-rgrad.x, 0.0, -rgrad.y) * ripK);
  // #11917 gap 1 — THE SHADING BREAK. The foam iso-contours break (#11905),
  // but the diffuse lobe and the fresnel rim are pure dot-product isolines on
  // the same plane-wave normals, so at chase distance the light/dark bands on
  // the ridge faces still run unbroken and the swells read as striped tubes
  // instead of rolling volumes. The wind-stretched field that dives the foam
  // rings (cwN, read below by crestH) now drifts BOTH isolines with it: one
  // wind field owns every break, so the shading patches land where the foam
  // patches do. Distance-gated by bk like the crest breaker (0 inside 40 m —
  // the near-field kicker law is untouched); intensity only — heights, the
  // analytic gradient and the ridden table are unchanged, and no new uniform.
  vec2 cwD = vec2(-0.867, 0.498); // WAVES[0] travel — the axis the whitecap stretch uses
  float cwN = gNoise(vec2(dot(vWorld.xz, cwD) * 0.045 + uT * 0.055,
                          dot(vWorld.xz, vec2(-cwD.y, cwD.x)) * 0.115 - uT * 0.035));
  float shD = bk * (cwN - 0.5);
  vec3 v = normalize(uCam - vWorld);
  float fres = pow(clamp(1.0 - max(dot(n, v), 0.0) + shD * 0.30, 0.0, 1.0), 3.0);
  // #5133 — the ridden bay reads as water: flat water sits mid-jewel-tone,
  // not in the near-black deep end (the old 0.34 offset left calm water at
  // raw uDeep, and with no diffuse term below the playfield was the darkest
  // region of the frame while the horizon band carried all the light).
  // #11899 rung-7 art pass — the sunny bay keeps its declared jewel tone:
  // flat water sat 2/3 of the way to uShallow, so with the diffuse lobe and
  // the glitter floor on top the playfield washed to pale frost and the look
  // page's "deep teal water" had no region left to live in. Sunny flat water
  // now sits deeper in the mix; the storm's own tuning (0.66, then the slate
  // flatten below) is byte-identical — mix() returns it exactly at uStorm=1.
  vec3 base = mix(uDeep, uShallow, clamp(vH * 0.42 + mix(0.66, 0.50, 1.0 - uStorm), 0.0, 1.0));
  base = mix(base, vec3(0.13, 0.20, 0.24), uStorm * 0.55); // storm flattens the jewel tones
  // #13491 polish pass — the storm sky reflection is the bruised sky's silver,
  // not the sunny pale blue. On the BACK face of every swell at a grazing view
  // dot(n,v) <= 0, so fres = 1 and the whole ridge face returned the sky vector
  // — and in storm that vector was still the sunny (0.62,0.78,0.92) pale: that
  // was the snow-on-the-slopes read (the before frames' pale corduroy band).
  // The look page's storm light is "silver cloud light" over "bruised slate":
  // the storm sky vector steps to a silver-slate here. Sunny byte-identical.
  vec3 sky = mix(uFogCol, mix(vec3(0.62, 0.78, 0.92), vec3(0.40, 0.48, 0.58), uStorm), clamp(n.y, 0.0, 1.0));
  // #12921 couch split — the sky mix is the biggest per-eye tone lever: the
  // two chase cams sit at different poses over the same bay, so the same far
  // water reads pale teal in one eye (grazing fres → sky) and deep blue in
  // the other (base) — the seam cut the bay like weather, not like a split
  // screen (the open bullet). In couch the mix steps back toward the shared
  // jewel base, so both eye passes read ONE liquid; the horizon still blends
  // through fog (untouched below). uCouch=0 is byte-identical (mix t=0).
  vec3 col = mix(base, sky, fres * mix(0.72, 0.48, uStorm) * mix(1.0, 0.22, uCouch));
  // #5133 — sunlit water: a broad diffuse lobe on the analytic normal, so
  // swells get lit and shaded faces and the sea the hull rides catches the
  // sun instead of sitting in flat albedo. Storm keeps its bruise.
  // #11917: the same wind-field drift as the fresnel rim above — the lit/shaded
  // terminator breaks into arcs at chase distance instead of ruling every face.
  float ndl = max(dot(n, uSun) + shD * 0.38, 0.0);
  // #11899: the lobe's ambient floor kept shaded faces lifted, so no patch of
  // playfield held the teal; and the full-albedo ADD clipped sunlit water past
  // 1.0 in G/B, washing the near field to pale frost. Sunny now shades with a
  // small lobe (unlit = pure jewel, lit = sun-kissed teal, never clipped);
  // storm keeps its old add byte-identical (the uStorm*0.6 term IS the old line).
  col += base * (ndl * 0.62 + 0.38) * (uStorm * 0.6) + base * (ndl * 0.22 + 0.02) * (1.0 - uStorm);
  // sun glitter: tight highlight + a wide sheen so the bay sparkles at speed
  // (#5133: sheen widened 14→9 and lifted so the glitter reaches the
  // playfield, not only the grazing horizon band)
  vec3 hv = normalize(v + uSun);
  float spec = pow(max(dot(n, hv), 0.0), 180.0);
  float sheen = pow(max(dot(n, hv), 0.0), 9.0);
  // #7444 item 3 — the sparkle gate. The tight lobe lights every facet the
  // swell aligns with hv, and the swell is regular, so the glitter band
  // resolved as a screen-door lattice at grazing angles (where the #6016
  // chop has already faded by the aliasing floor and nothing breaks the
  // rows). A wind-advected noise field gates the lobe: sparkle points land
  // where the field is hot, the rest keeps a dim base so the sheen band
  // still reads. Intensity only — no new high-frequency geometry, so the
  // aliasing floor holds; storm attenuation unchanged.
  vec2 gp = vWorld.xz * 0.85 + vec2(uT * 0.30, -uT * 0.18);
  float gA = gNoise(gp);
  float gB = gNoise(gp * 2.6 + 7.31);
  float sparkle = smoothstep(0.42, 0.78, gA * 0.62 + gB * 0.38);
  // #11899: the sparkle points lit every facet the chop tilts toward hv, ANYWHERE
  // in the bay — white pills sprinkled over water far off the sun path. A real
  // low sun sparkles only along the glitter path (the water between camera and
  // sun), so an azimuth mask contains it: view-to-point against sun azimuth.
  // Storm's glitter already fades under its own attenuation; the mask is sunny-
  // only and mix() returns 1.0 at uStorm=1 (storm byte-identical).
  vec2 azS = normalize(vec2(uSun.x, uSun.z) + vec2(1e-4));
  vec2 azV = normalize(vec2(-v.x, -v.z) + vec2(1e-4));
  float azK = smoothstep(0.35, 0.85, dot(azV, azS));
  // #12921 couch split — spec/sheen are half-vector terms: hv = normalize(v +
  // uSun) shifts with each eye's view, so the glitter path lands on different
  // facets per eye and the two halves of the split screen sparkle disagree.
  // In couch the whole glitter add steps back toward the shared read; the
  // sparkle gate, azimuth mask and storm attenuation stay exactly as they are.
  col += uSunCol * (spec * (mix(0.22, 0.08, 1.0 - uStorm) + 1.70 * sparkle) + sheen * mix(0.30, 0.18, 1.0 - uStorm)) * (1.0 - uStorm * 0.8) * mix(1.0, azK, 1.0 - uStorm) * mix(1.0, 0.30, uCouch);
  // #11905 gap 2 — THE CREST-RING BREAKER + WINDWARD LEAN. The crest band and
  // the teal glow under it are pure vH iso-contours: a perfect ring wrapping
  // every plane-wave crest line, and the broad breakers (#8470's 110 m cells,
  // #9831's 13 m cells) only DIM the rings — at chase distance the stripes
  // still run unbroken and every ridge reads as a striped tube instead of a
  // rolling volume (#11899's residual, the corduroy the #8470/#9831/#9920
  // rounds kept shrinking). Two render-only moves, both inside the distance
  // gate bk (0 inside 40 m — the near-field kicker law is untouched): (1) a
  // wind-stretched noise (~22 m along the swell, ~9 m across — computed above
  // the shading terms, where #11917 shares it with the fresnel/diffuse drift)
  // wanders the
  // iso-contour ±0.75 m — wider than the crest band's own 0.47 m — so each
  // ring locally dives under the threshold and breaks into arcs; (2) the crest foam leans
  // onto the windward face (real caps sit where the wind catches the crest,
  // the lee stays clean), so each swell reads as a rounded volume with a lit
  // top. Intensity only — heights, the analytic gradient, the ridden table
  // and the summit protection (the 1.15–1.90 m band the kicker reads) are
  // untouched, and no new uniform.
  float crestH = vH + bk * (cwN - 0.5) * 1.5;
  // crest subsurface glow — teal-green at thin crest tops, under the foam;
  // the bruised storm sea swallows it, glitter and glow both fade with weather
  float crestGlow = smoothstep(0.62 - uStorm * 0.10, 1.30, crestH) * swellBreak;
  col += vec3(0.16, 0.46, 0.42) * crestGlow * 0.38 * (1.0 - uStorm * 0.65);
  // foam rides crest tops (height) with a softened band + a gentle slope term;
  // storms foam harder — crests must read white so the next kicker is visible.
  // #6168 scout 2026-12-16 — the storm no longer SHEETS the bay. The old gate
  // dropped to 0.50 in weather and the slope term rose to 0.50, so every
  // tilted face foamed half-white and STORM BAY read as a white ice field at
  // race speed. The gate still drops with weather — kicker tops must read —
  // but the slope term barely grows: in a storm the spray lives on the crests,
  // not on every face, and the sea body keeps its slate between them.
  // #9831 scout round (slot a) — the drop shrank 0.30→0.15: with storm vH
  // peaking ~2.5 m a 0.65 m low edge put the crest band across the WHOLE
  // visible ridge face (silver snow dunes at chase distance). The wind-patch
  // field above now breaks the sheet; the kicker tops (vH above ~1.2 m) still
  // read fully white, which is the law this gate exists for.
  // #13491 polish pass — the re-grade: 0.80/1.17 still whitened everything
  // above ~1.2 m of a ~2.5 m storm swell, i.e. the upper half of every ridge
  // face read as snow dune at chase distance (the issue's pale ice field).
  // The storm edges now keep the white ON the crest — band starts at 1.30 m,
  // fully white above 1.80 m — WR64's wet course is dark chop with whitecaps
  // on the crests, not snow on the slopes; the summit protection above
  // (crestK, 1.15–1.90) still keeps the kicker top un-patched and white.
  // Sunny edges byte-identical (mix() returns them exactly at uStorm=0).
  float crest = smoothstep(mix(0.95, 1.30, uStorm), mix(1.42, 1.80, uStorm), crestH) * swellBreak;
  float face = smoothstep(0.30, 0.60, 1.0 - n.y);
  // #9831: the crest band patches with the wind too, but the SUMMIT band keeps
  // its full read — the kicker the player has to see is the top of the next
  // swell, never its skirt. Below ~1.9 m the patch gates the crest; above it
  // the crest is untouched.
  float crestK = mix(patchK, 1.0, smoothstep(1.15, 1.90, vH));
  // #11905 gap 2: the windward lean — foam concentrates on the face the wind
  // catches (normal against the swell travel), the lee face keeps its bruise;
  // the summit band rides the SAME protection as crestK so the kicker top
  // never dims. Skirt-only asymmetry: the ridge reads as a volume, not a tube.
  float leanK = mix(clamp(0.24 + 0.76 * smoothstep(-0.30, 0.30, -dot(n.xz, cwD)), 0.0, 1.0), 1.0, smoothstep(1.15, 1.90, vH));
  // #12921 couch split — probes 10-12: the wash band died only under foam
  // black, and probe 12's red-weight A/B proved every damper INERT in the
  // band: uCouch=1 read back live, one sea material, gates in the served
  // source, yet the foam weight was pixel-identical at uCouch 0/1. The face
  // and cap dampers are ungated and also did not move it, so the band's foam
  // is 100% crest, and the old distance gate (smoothstep 25-90 m) sat in its
  // protected zone — the low chase cam puts the wash band 25-60 m ahead, not
  // past 90. The law is about HEIGHT, not distance: gate the skirt step-back
  // with the SAME summit protection crestK uses (smoothstep 1.15-1.90 vH), so
  // in couch every skirt below the kicker band reads 0.30 at any range while
  // the summit top keeps its full white. uCouch=0 stays byte-identical.
  float summitK = smoothstep(1.15, 1.90, vH);
  float skirtK = mix(1.0, 0.30, uCouch * (1.0 - summitK));
  // #13491 polish pass — the face wash was the storm's milky sheet: at
  // (0.22 + uStorm*0.08) = 0.30 max, EVERY tilted face foamed a patch-white
  // film over the slate (the #6168 ice-field read, one round deeper). The
  // storm term now SHRINKS to 0.10 — slopes keep the bruise, the spray stays
  // on the crests; sunny byte-identical (mix() returns 0.22 at uStorm=0).
  float foam = clamp(crest * 0.85 * crestK * leanK * skirtK + face * mix(0.22 + uStorm * 0.08, 0.10, uStorm) * (0.25 + 0.75 * patchK) * mix(1.0, 0.10, uCouch), 0.0, 1.0);
  // #6016 — wind-ripple whitecaps: thin streaks where a chop crest rides a
  // rising swell face, so the mid-field carries surface texture instead of
  // waiting for the tallest summits to foam. Crest-only (the swell slope is
  // the wave's own crest line); storms barely add more because they already
  // foam hard on the swell crests.
  // #6168 scout 2026-12-16 — the whitecap RECIPE. The old cap summed the three
  // ripple octaves at their true wavelengths and thresholded the interference:
  // those maxima are isolated points, so the sunny bay wore white star
  // stickers scattered over the whole water (in storm they read as snowflakes
  // on the ice sheet). Real wind-stretched foam is STREAKS — long thin lines
  // down the travel direction. Sample the same three octaves in a wind-stretched
  // frame (0.22x along the dominant swell WAVES[0], 1.5x across): every
  // interference hotspot stretches ~7:1 down the wind into a crest line, and
  // the raised threshold breaks a streak only along its crest third. The
  // cross-wind axis is finer than the old rH, so the term fades with distance
  // like the chop does (aliasing floor).
  vec2 wd = vec2(-0.867, 0.498);
  vec2 sp = vec2(dot(rp, wd) * 0.22, dot(rp, vec2(-wd.y, wd.x)) * 1.5);
  float sA = 1.7 * sp.x + 1.1 * sp.y - uT * 2.2;
  float sB = 3.1 * sp.x - 2.3 * sp.y + uT * 3.1 + 1.7;
  float sC = 5.3 * (sp.x + sp.y) - uT * 4.4 + 4.2;
  // #9920 — STREAK-AXIS WANDER. The stretched frame puts every whitecap streak
  // on one ruler axis, so past the foam patches the rows still read
  // machine-rolled. A noise-driven phase gradient ACROSS the wind axis bends
  // each streak line locally (the cross coefficient gains a bend term),
  // weaving the rows into patches without moving the stretch law or the
  // pinned sp line.
  float bend = (gNoise(vWorld.xz * 0.06 + vec2(uT * 0.05, -uT * 0.04) + 41.3) - 0.5) * 0.5;
  sA += bend * sp.y;
  sB += bend * 0.8 * sp.y;
  sC += bend * 0.6 * sp.y;
  float sH = 0.5 * sin(sA) + 0.3 * sin(sB) + 0.2 * sin(sC);
  float cap = smoothstep(0.60, 0.88, sH) * smoothstep(0.15, 0.60, vH) * (0.55 - uStorm * 0.25);
  cap *= clamp(1.0 - length(uCam - vWorld) / 170.0, 0.0, 1.0) * swellBreak * (0.30 + 0.70 * patchK) * (0.40 + 0.60 * hotC); // #8470: far streaks break with the field; #9831: patches break the rows at every distance; #9920: the cold field dims them further
  // #11899 rung-7 art pass — the sunny whitecap STREAKS read as white pills
  // sprinkled over the whole bay at chase distance (confetti on ice), because
  // the stretched-interference hotspots fire on water far from any hull and off
  // any sun path. A sunny gate dims them to a patch-level read; the storm's own
  // foam law (the kicker read) is byte-identical — mix() returns 1.0 at uStorm=1.
  // The pinned cap line above is untouched (tidalcheck's capoff mutant owns it).
  cap *= mix(1.0, 0.62, 1.0 - uStorm);
  // #12921 couch split — the streaks carry as much of the sheet read as the
  // face term does (probe 9: the far-band milky wash died ONLY under foam
  // black), so they step back with it; the sunny gate above and the storm law
  // stay byte-identical outside couch (uCouch=0).
  cap *= mix(1.0, 0.12, uCouch);
  foam = clamp(foam + cap, 0.0, 1.0);
  float tw = 0.85 + 0.15 * sin(vWorld.x * 7.3 + vWorld.z * 5.1 + uT * 9.0);
  // #3329 — BEAT cue: where the two crossing seas stack ABOVE both swells a
  // real sea breaks white there. Mark exactly those constructive crests extra
  // hard so the beat reads as moving foam lines at phone resolution. vBeat is
  // 0 outside the band and always 0 on sunny water — nothing else changes.
  // #12921 couch split — probe 11: with the crest/face/cap dampers live the
  // far band did NOT move, yet uFoam=black still converged it. uFoam enters
  // only at the final mix, and beatFoam is the one foam-family term no damper
  // touches — the beat stripe is normal play (crossing swells), and the far
  // band's per-eye parallax drops one eye's ray onto the stripe and the other
  // beside it: one bay milky, one deep. In couch the stripe steps back beyond
  // ~90 m with the same gate as the crest skirt; the near beat the player has
  // to read keeps its full white. uCouch=0 stays byte-identical.
  float beatFoam = smoothstep(0.10, 0.70, vBeat) * (0.55 + uStorm * 0.25) * mix(1.0, 0.30, uCouch);
  // #6168 rung 9 — the hull reflection. The mirrored camera's RT holds sky,
  // headlands, buoys and the other hulls; sample it at the NOMINAL plane
  // point (the displaced y would double the ray-direction error at crests).
  // The ripple normal shears the uv, a Schlick fresnel weights it, and white
  // water occludes the mirror. uReflStr = 0 (LITE / pre-first-pass) is a
  // no-op: mix() with t=0 returns the water color exactly.
  vec4 reflUv = uReflMat * vec4(vWorld.x, 0.0, vWorld.z, 1.0);
  vec2 ruv = reflUv.xy / max(reflUv.w, 1e-4) + n.xz * uReflDistort;
  vec3 refl = texture2D(uRefl, clamp(ruv, vec2(0.002), vec2(0.998))).rgb;
  float reflF = 0.02 + 0.98 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  // artistic gamma on the fresnel: pure Schlick hides the hull mirror at
  // chase-cam angles (F≈0.05 looking down at the water), but capillary chop
  // tilts facets toward the viewer everywhere — the 0.6 power lifts mid
  // angles while grazing angles still go to the full mirror.
  float reflW = clamp(pow(reflF, 0.6) * uReflStr * (1.0 - clamp(foam + beatFoam, 0.0, 1.0) * 0.85), 0.0, 1.0);
  // #12921 couch split — the mirror weight rides the same grazing-view lever
  // as the sky mix (reflF is 1 − dot(n,v), and the two chase cams sit at
  // different poses over the same bay), so the couch gets the same step back
  // toward the shared read: one bay, one liquid. The foam-occlusion factor
  // above is untouched — white water still occludes the mirror (rung 9).
  reflW *= mix(1.0, 0.22, uCouch);
  col = mix(col, refl, reflW);
  col = mix(col, uFoam, clamp(foam + beatFoam, 0.0, 1.0) * tw);
  // beach caustics (#3218): water toward the headlands reads shallow — a slow
  // twinned shimmer over a warm sand push. The literal 180.0 is half the mesh
  // span; tidalcheck pins it against SIZE and the storm gate against uStorm.
  float shoreK = length(vWorld.xz) / 180.0;
  float shallow = smoothstep(0.60, 0.95, shoreK);
  float csA = 0.5 + 0.5 * sin(vWorld.x * 1.9 + vWorld.z * 1.2 + uT * 1.35);
  float csB = 0.5 + 0.5 * sin(vWorld.x * 1.1 - vWorld.z * 2.1 - uT * 1.05 + 2.1);
  col += vec3(0.34, 0.58, 0.46) * pow(csA * csB, 2.5) * shallow * (1.0 - uStorm * 0.85);
  col = mix(col, vec3(0.64, 0.55, 0.36), shallow * 0.22 * (1.0 - uStorm * 0.7));
  // lightning paints the whole bay for a beat
  col += vec3(0.85, 0.9, 1.0) * uFlash * (0.35 + fres * 0.4);
  // distance fog to the horizon band — thicker weather in the storm
  float dist = length(uCam - vWorld);
  float fog = 1.0 - exp2(-pow(dist * mix(0.0052, 0.0095, uStorm), 2.2));
  col = mix(col, uFogCol, clamp(fog, 0.0, 1.0));
  gl_FragColor = vec4(col, 1.0);
}`,
    })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.frustumCulled = false
    return { mesh, mat }
}

// THE BRIDGE (rung 3): this frame's outgoing table → A slots, incoming table →
// B slots, live squall front → uF* — the exact numbers the CPU hull is mixing,
// pushed the same frame. Drawn ≡ ridden across the front, not just in one sea.
export function pushSea(mat, gs) {
    const push = (su) => {
        for (const k in su) {
            const u = mat.uniforms[k]
            if (!u) continue
            if (Array.isArray(su[k])) { u.value.x = su[k][0]; u.value.y = su[k][1] }
            else u.value = su[k]
        }
    }
    push(seaUniforms(gs.seaCur))
    push(seaUniforms(gs.seaTarget, 'B'))
    push(frontUniforms(gs.front))
}

// ---- sky dome + headlands ----------------------------------------------------
// #10049 scout r6 — the LAND fog law. The shared grid (index.jsx's FogExp2,
// tuned at #4129 to eat ~57% of signal at the headlands) is right for the
// race markers — buoys stay readable through the squall — but at 210 m it
// eats 57% of the headland palette too, and the look page's "deep green with
// rock-grey ridges" washed out to arctic white: the horizon lost the only
// rough green thing in it (round-4 bullet 3, re-confirmed rounds 5 and 6).
// The headland and island-rock materials ride the SAME grid at 0.62× density
// — ~15% haze at 150 m, ~28% at 210 m, ~60% at 350 m sunny, ~71% in storm —
// so the near headlands read deep green with rock-grey crags while the far
// shore still dissolves into the haze #4129 asked for. The sea fogs by its
// own formula (untouched). #10060 bullet 2: the pier and huts join the land
// law — fixed-to-the-seabed props in the headlands' distance band, so their
// wood and wall colours stop reading a half-step paler than the green they
// stand against, in both weathers. The buoys keep the full grid on purpose:
// they are race markers that must stay readable, not land.
const LAND_FOG_SCALE = 0.62
// #11917 gap 2 — the land law's facet light. SUN_DIR carries +Z and the chase
// cam faces +Z, so at play distance the headlands are BACKLIT: every
// camera-facing facet sits in hemisphere ambient alone and the dome reads as
// one flat unlit blob — the look page's "ridge-lined headlands" carried no
// facet light and no lit lip at the distance they are judged from. The patch
// adds (a) a wrapped sun lobe, so camera-facing facets keep a sun-side
// gradient instead of the ambient flood, and (b) a sun-facing rim, so the
// silhouette lip catches warm light the way a backlit ridge does. Both ride
// ONE shared gain (landSunK) that index.jsx's draw() sets from the same law
// as sunLight.intensity, so storm and lightning dim the facet light with the
// real sun. Intensity only: geometry, tints, the fog grid and the sim are
// untouched — and the terms land BEFORE the fog mix, so they haze with the
// body instead of popping on top of it.
const landSunK = { value: 1 }
export const setLandSun = (k) => { landSunK.value = k }
const landFog = (mat) => {
    // three caches programs by material parameters and onBeforeCompile is not
    // one of them — without a distinct cache key a patched lambert can be
    // served an unpatched program compiled for another material (the
    // Tidebell/kit.js 'clay' key is the same trap).
    mat.customProgramCacheKey = () => 'tidal-land-fog'
    mat.onBeforeCompile = (sh) => {
        sh.uniforms.uSunK = landSunK
        // world position of the fragment — the facet normal below is built
        // from its screen-space derivatives, the same flat law the
        // flatShading material already uses for its normals.
        sh.vertexShader = sh.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvWPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;')
        // Replace the include, not the chunk text: the directive is three's
        // stable API, the exp2 line inside is an implementation detail.
        // scene.fog is FogExp2 and stays one (#4129's grid), so FOG_EXP2 and
        // fogDensity are declared whenever USE_FOG is.
        sh.fragmentShader = sh.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nuniform float uSunK;')
            .replace(
                '#include <fog_fragment>',
                `// #11917 gap 2: wrapped sun lobe + sun-facing lit lip (see landSunK).
	vec3 fN = normalize( cross( dFdx( vWPos ), dFdy( vWPos ) ) );
	vec3 fV = normalize( cameraPosition - vWPos );
	if ( dot( fN, fV ) < 0.0 ) fN = -fN;
	vec3 fL = normalize( vec3( ${SUN_DIR.x.toFixed(4)}, ${SUN_DIR.y.toFixed(4)}, ${SUN_DIR.z.toFixed(4)} ) );
	float fNdl = dot( fN, fL );
	float fWrap = clamp( ( fNdl + 0.5 ) / 1.5, 0.0, 1.0 );
	fWrap *= fWrap;
	float fLip = pow( 1.0 - clamp( dot( fN, fV ), 0.0, 1.0 ), 3.0 ) * clamp( fNdl * 1.4 + 0.30, 0.0, 1.0 );
	gl_FragColor.rgb += vec3( 0.30, 0.23, 0.14 ) * fWrap * uSunK;
	gl_FragColor.rgb += vec3( 1.00, 0.70, 0.40 ) * fLip * 0.50 * uSunK;
	// the land fog law again, scaled like #10049 r6 asked — the terms above
	// land BEFORE the mix so they haze with the body. Keep the exp2 line here
	// as text: leaving the bare include would resolve three's UNSCALED chunk
	// and re-wash the headlands to arctic white at full grid density.
	#ifdef USE_FOG
	float fogFactor = 1.0 - exp( - ${LAND_FOG_SCALE} * ${LAND_FOG_SCALE} * fogDensity * fogDensity * vFogDepth * vFogDepth );
	gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );
	#endif`,
            )
    }
    return mat
}

export function makeSky() {
    const group = new THREE.Group()
    const skyMat = new THREE.ShaderMaterial({
        uniforms: {
            uTop: { value: SKY_TOP }, uHor: { value: SKY_HORIZON }, uSun: { value: SUN_DIR },
            uTopStorm: { value: SKY_TOP_STORM }, uHorStorm: { value: SKY_HORIZON_STORM },
            uStorm: { value: 0 }, uFlash: { value: 0 },
        },
        side: THREE.BackSide, depthWrite: false,
        vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position,1.0); }`,
        fragmentShader: `
precision highp float; uniform vec3 uTop,uHor,uSun,uTopStorm,uHorStorm; varying vec3 vP;
uniform float uStorm, uFlash;
void main(){
  vec3 d = normalize(vP);
  float t = pow(clamp(d.y,0.0,1.0), 0.55);
  vec3 c = mix(uHor, uTop, t);
  float s = max(dot(d, normalize(uSun)), 0.0);
  c += vec3(1.0,0.92,0.7) * (pow(s, 320.0) * 2.0 + pow(s, 18.0) * 0.35) * (1.0 - uStorm);
  // #4125 storm ceiling: multi-octave rolling clods (darker bases, brighter
  // rims), densest toward the horizon, over a silver under-cloud glow band —
  // weather with readable structure instead of a black void. All mix-gated:
  // uStorm=0 reproduces the sunny sky exactly.
  float cl = 0.55 * sin(d.x * 7.0 + d.z * 4.0 + d.y * 3.0)
           + 0.30 * sin(d.x * 17.0 - d.z * 11.0 - d.y * 5.0)
           + 0.15 * sin(d.x * 37.0 + d.z * 29.0);
  cl = 0.5 + 0.5 * cl;
  float lowf = 1.0 - smoothstep(0.0, 0.5, d.y);          // clods sit heaviest low
  float cover = mix(0.45, 1.30, cl);                     // dark base .. bright rim
  vec3 stormC = mix(uHorStorm, uTopStorm, t);
  stormC *= mix(1.0, cover, 0.5 + 0.5 * lowf);           // strongest at eye level
  float glow = pow(1.0 - clamp(abs(d.y) * 2.2, 0.0, 1.0), 2.5) * (0.35 + 0.65 * cl);
  stormC += vec3(0.55, 0.62, 0.72) * glow * 0.5;        // light leaking between clods
  c = mix(c, stormC, uStorm);
  c += vec3(0.9, 0.94, 1.0) * uFlash * (0.45 + 0.55 * cl);
  gl_FragColor = vec4(c,1.0);
}`,
    })
    const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 12), skyMat)
    sky.renderOrder = -10
    group.add(sky)
    group.userData.mat = skyMat

    // headlands: seeded ridged domes ringing the far shore, plus a beach arc
    // with the shore detail the bay was missing (#7689 scout: the old flat
    // hemispheres read as untextured placeholders against the GPU sea). The
    // silhouette is a ridge line, not a ball: the rim breathes in azimuth, the
    // flanks carry bumps, and per-vertex tint puts rock on the high ridge,
    // vegetation on the flanks and sand at a beach dome's waterline. A hash
    // speckle in the lower band reads as treeline at 210 m. All seeded — no
    // Math.random, same law as the sea table. (#10049 r6: the palette and
    // the fine-ridge gain now survive the horizon — the LAND fog law above.)
    const hillMat = landFog(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }))
    // #10049: the look page's land law — "deep green with rock-grey ridges
    // and sand at the waterline" — has to survive the horizon haze, so the
    // bodies run deeper and the ridge rock runs grey-green instead of the old
    // near-white that the 2.0 sun plus the full-grid wash turned to plaster.
    // Sand stays bright: the waterline band is the one pale thing the page
    // asks for.
    const C_VEG = new THREE.Color(0x1e4634)
    const C_VEG2 = new THREE.Color(0x173a2c)
    const C_DARK = new THREE.Color(0x0f271c)
    const C_ROCK = new THREE.Color(0x5f6a61)
    const C_SAND = new THREE.Color(0xe4cf9a)
    const ridge = (a, s) => 0.55 * Math.sin(a * 3 + s) + 0.3 * Math.sin(a * 7 + s * 1.7) + 0.15 * Math.sin(a * 13 + s * 2.3)
    // #8564 bullet 3: the fine ridge line. The old three-term ridge sampled at
    // 18 azimuth segments aliased its a*13 term away and left the skyline a
    // smooth arc — and FogExp2 eats 57% (sunny) to 96% (storm) of the dome's
    // internal relief at 210 m, so the silhouette is the ONLY signal that
    // survives the horizon. These harmonics stay under the 40-segment Nyquist
    // (20 cycles/turn) and ride one-sided (peaks only): a two-sided fine term
    // cut thin V notches out of the cap that read as cracks, not crags.
    // Incommensurate periods — the rim never repeats around the turn.
    const pos0 = (v) => (v > 0 ? v : 0)
    const ridgeFine = (a, s) => 0.5 * pos0(Math.sin(a * 9 + s * 3.1)) + 0.32 * pos0(Math.sin(a * 15 + s * 1.9)) + 0.18 * pos0(Math.sin(a * 19 + s * 2.7))
    const mkHill = (x, z, r, h, beach, si) => {
        const g = new THREE.SphereGeometry(r, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2)
        const pos = g.attributes.position
        const col = new Float32Array(pos.count * 3)
        const tmp = new THREE.Color()
        for (let i = 0; i < pos.count; i++) {
            const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i)
            const a = Math.atan2(vz, vx)
            const rad = Math.min(1, Math.hypot(vx, vz) / r)
            const yN = Math.max(0, vy / r)
            const rg = ridge(a, si * 1.7)
            const rf = ridgeFine(a, si * 2.2)
            // #10049: the fine ridge rides at double gain — at play distance
            // the skyline has to read as crags, not a smooth arc. The
            // harmonics and their one-sided law are #8564's; only the gain
            // moved (a two-sided fine term cuts V notches that read as cracks).
            const hs = 1 + 0.22 * rg * (0.35 + 0.65 * yN) + 0.10 * rf * rad * (0.4 + 0.6 * yN)
            const hy = 1 + (0.34 * ridge(a * 1.3 + 2.1, si * 2.9) + 0.18 * rf) * yN * (1 - rad * 0.4)
            pos.setXYZ(i, vx * hs, vy * hy, vz * hs)
            const rock = yN > 0.62 + 0.1 * rg
            // #10060 bullet 1: sand is a shoreline law, not a per-dome flag.
            // The look page asks for "sand at the waterline" of the LAND — so
            // every headland meets the water with sand, not only the three the
            // old `i % 3 === 0` flag picked. The 12-segment hemisphere puts its
            // rings at yN 0 / 0.1305 / 0.2588, so the tiers are ring-quantised:
            // 0.22 (the beach domes, the arc the pier and huts stand on) keeps
            // the solid band plus its gradient riser; 0.06 catches only the
            // equator ring below the waterline, leaving the other six a sand
            // wash that fades up the first riser — a waterline rim, not a beach.
            const sand = yN < (beach ? 0.22 : 0.06)
            const spk = hash3(si * 91 + i, i * 7, si)
            if (sand) tmp.copy(C_SAND)
            else if (rock) tmp.copy(C_ROCK).multiplyScalar(0.9 + 0.18 * spk)
            else {
                tmp.copy(C_VEG).lerp(C_VEG2, spk).multiplyScalar(0.9 + 0.2 * spk)
                if (yN < 0.42 && spk > 0.74) tmp.copy(C_DARK) // treeline speckle
            }
            col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b
        }
        g.setAttribute('color', new THREE.BufferAttribute(col, 3))
        g.scale(1, h / r, 1)
        const m = new THREE.Mesh(g, hillMat)
        m.position.set(x, -0.4, z)
        return m
    }
    const R = 210
    for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + 0.35
        const r = 26 + ((i * 37) % 23)
        group.add(mkHill(Math.cos(a) * (R + (i % 3) * 24), Math.sin(a) * (R + (i % 2) * 30), r, r * (0.35 + ((i * 53) % 40) / 90), i % 3 === 0, i))
    }
    // the shore the start line's bay turns past (#7689): a lighthouse on a rock
    // point, a pier reaching off the beach arc and two huts at its waterline — the
    // landmark a player reads against when the course turns, and the roofline
    // the empty horizon was missing. Slim and the tallest thing on the skyline,
    // so it reads as a landmark and not as one more headland.
    group.add(makeShore(0.35, R))
    return group
}

// Deterministic integer hash in [0,1) — the bay's seeded-noise law, no rng.
export function hash3(a, b, c) {
    let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263) + Math.imul(c, 2246822519)) >>> 0
    h = (h ^ (h >>> 13)) >>> 0
    h = Math.imul(h, 1274126177) >>> 0
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function makeShore(a0, R) {
    const g = new THREE.Group()
    const dirX = Math.cos(a0), dirZ = Math.sin(a0)
    const rotY = Math.PI / 2 - a0 // local +z aims along the outward radial
    const lambert = (color, extra) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra })
    // #10060 bullet 2, the deliberate choice: the shore props (pier, huts) ride
    // the 0.62× land fog law with the headlands and rock behind them — one
    // fixed-to-the-seabed band, one haze at play distance, in both weathers
    // (the scale multiplies fogDensity, so storm thickens all of them evenly).
    const landProp = (color, extra) => landFog(lambert(color, extra))
    // rock point + lighthouse, seaward of the beach dome. #10049: the rock
    // rides the land fog law with the headlands — the island stops washing
    // out to arctic white. #10060 bullet 3: the tower deliberately keeps the
    // full grid (a landmark must read through the haze) but its paint is
    // weathered — a neutral off-white instead of raw white, plus a rock-grey
    // waterline band where tower meets rock; the red bands and lantern keep
    // the landmark read without going alpine.
    const rock = new THREE.Mesh(new THREE.SphereGeometry(7, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), landFog(lambert(0x5c665e)))
    rock.scale.set(1.3, 0.55, 1.1)
    rock.position.set(dirX * (R - 12), -0.6, dirZ * (R - 12))
    rock.rotation.y = a0
    g.add(rock)
    const lx = dirX * (R - 13), lz = dirZ * (R - 13)
    const tower = new THREE.Group()
    tower.position.set(lx, 1.6, lz)
    tower.rotation.y = rotY
    const add = (mesh, y) => { mesh.position.y = y; tower.add(mesh); return mesh }
    add(new THREE.Mesh(new THREE.CylinderGeometry(1.5, 2.4, 26, 10), lambert(0xdad8cc)), 13)
    // rock-grey base band: the tower grows out of the point instead of standing
    // on it. The radii clear the 10-sided tower at every height of the band
    // (tower r runs 2.40→2.28 over y 0→3.4), so no facet clips through.
    add(new THREE.Mesh(new THREE.CylinderGeometry(2.38, 2.56, 3.4, 10), lambert(0x5c665e)), 1.7)
    add(new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.35, 2.2, 10), lambert(0xb8402f)), 8)
    add(new THREE.Mesh(new THREE.CylinderGeometry(1.95, 2.05, 2.2, 10), lambert(0xb8402f)), 16)
    add(new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 0.5, 10), lambert(0x33404a)), 26.2)
    add(new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 2.2, 8), lambert(0x2a3138, { emissive: 0xffc46b, emissiveIntensity: 0.85 })), 27.6)
    add(new THREE.Mesh(new THREE.ConeGeometry(1.6, 1.8, 8), lambert(0xb8402f)), 29.6)
    g.add(tower)
    // pier off the beach arc: deck + piles reaching into the water. It used to
    // stand inside the beach dome's own footprint (#7693) — the dome is a
    // 26-radius hill centred on this azimuth, so a deck at y=1.1 sat buried
    // in its slope and the bay camera read nothing. It launches from the
    // waterline now: the seaward half of the deck crosses open water in front
    // of the slope, wide enough to carry a railing that draws a line against
    // the distance haze. It runs ALONG the beach, not out from it: radial meant
    // the bay camera looked straight down the deck and read a post, not a pier.
    const pa = a0 + 0.17, pr = R - 27
    const pier = new THREE.Group()
    pier.position.set(Math.cos(pa) * pr, 0, Math.sin(pa) * pr)
    pier.rotation.y = -pa
    const deck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.4, 24), landProp(0x9a7a52))
    deck.position.y = 1.1
    pier.add(deck)
    for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 23), landProp(0xe8e2d2))
        rail.position.set(side * 2.0, 2.3, 0)
        pier.add(rail)
        for (let i = 0; i < 5; i++) {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.2, 0.16), landProp(0x6b4f36))
            post.position.set(side * 2.0, 1.7, -10 + i * 5)
            pier.add(post)
        }
    }
    for (let i = 0; i < 6; i++) {
        const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 3.4, 6), landProp(0x6b4f36))
        pile.position.set(0, 0.1, -10 + i * 4)
        pier.add(pile)
    }
    g.add(pier)
    // two beach huts on the waterline. Behind the dome they stood on the far
    // side of the ridge the bay camera never sees (#7693); on the visible face
    // at the sand band they read as rooflines against the slope — bigger,
    // brighter-walled, darker-roofed, door facing the bay.
    for (const [da, rad, w, wall] of [[-0.09, R - 24, 5.2, 0xe8dcc2], [0.045, R - 22.5, 4.4, 0xd9cdb2]]) {
        const hut = new THREE.Group()
        const ha = a0 + da
        hut.position.set(Math.cos(ha) * rad, 2.0, Math.sin(ha) * rad)
        hut.rotation.y = rotY + da
        const body = new THREE.Mesh(new THREE.BoxGeometry(w, 3.0, w * 0.85), landProp(wall))
        body.position.y = 1.5
        hut.add(body)
        const door = new THREE.Mesh(new THREE.BoxGeometry(w * 0.3, 1.8, 0.12), landProp(0x4a3a2c))
        door.position.set(0, 0.9, -w * 0.425 - 0.06)
        hut.add(door)
        const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.78, 2.0, 4), landProp(0x9c4632))
        roof.position.y = 4.0
        roof.rotation.y = Math.PI / 4
        hut.add(roof)
        g.add(hut)
    }
    return g
}

// ---- buoys --------------------------------------------------------------------
function buoyMats(color) {
    return new THREE.MeshStandardMaterial({ color, roughness: 0.42, metalness: 0.05 })
}
// Rain dims the gates (#3191): every material on a buoy lerps toward the
// storm-fog colour by k (0..1) — the same rain the hull feels is the rain you
// see through. Base colours are captured once on first apply.
const BUOY_DIM_COL = new THREE.Color(0x1c2731)
export function buoyDim(g, k) {
    g.traverse((m) => {
        if (!m.material) return
        // #10185: the masthead light is exempt — it is the anchor the rule
        // hangs on, not a surface the rain falls on (see makeBuoy).
        if (m.userData.beacon) return
        if (m.userData.base == null) m.userData.base = m.material.color.getHex()
        m.material.color.setHex(m.userData.base).lerp(BUOY_DIM_COL, k)
    })
}

export function makeBuoy(colorHex) {
    const g = new THREE.Group()
    // #9848 bullet 3: at chase distance the dome and its mast fused into one
    // mushroom — a gate line read as a row of blobs. The dome is now a CAP
    // (flattened, hugging the waterline, so its silhouette is a lid not a
    // ball) and the mast a dark STROKE (value separation from the bright
    // water, the white stripe and the coloured cap), a touch thicker so it
    // survives distance instead of vanishing under antialiasing. Shape and
    // value only: position, colour law, the slalom and buoyDim are untouched.
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.85, 12, 10), buoyMats(colorHex))
    ball.scale.set(1, 0.55, 1)
    ball.position.y = 0.15
    g.add(ball)
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 1.6, 5), new THREE.MeshStandardMaterial({ color: 0x232e38, roughness: 0.6 }))
    mast.position.y = 1.5
    g.add(mast)
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.55), new THREE.MeshStandardMaterial({ color: colorHex, side: THREE.DoubleSide, roughness: 0.7 }))
    flag.position.set(0.58, 1.95, 0)
    g.add(flag)
    g.userData.flag = flag
    // stripe keeps the colour legible from the chase-cam at speed
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.11, 6, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }))
    ring.rotation.x = Math.PI / 2
    ring.position.y = 0.15
    g.add(ring)
    // #10185: THE MASTHEAD BEACON — the readability anchor the rule hangs on.
    // The rain law (#3191) dims the SURFACES; a channel light is not a
    // surface, so the bead is exempt from buoyDim and carries the gate's own
    // hue through the storm (the chip says RED RIGHT — the light at the
    // masthead is that red, where the flag has drained to maroon). Emissive
    // is the punch: buoyDim only lerps .color, so the glow survives even if
    // a future law dims the bead's base too. A bead, not a lamp — the sunny
    // bay stays un-blown. The halo is additive and fog-exempt: it fades out
    // on its own against the bright storm sky at distance. On the finish gate
    // it reads as the light mounted at the gantry's centre.
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.9, roughness: 0.4 }))
    bead.position.set(0, 2.45, 0)
    bead.userData.beacon = true
    const halo = new THREE.Mesh(new THREE.SphereGeometry(0.44, 10, 8), new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }))
    halo.position.copy(bead.position)
    halo.userData.beacon = true
    g.add(bead, halo)
    return g
}

// #10585 scout r15 — WR64's Stunt Mode rings: upright gold hoops standing in
// the water on the POINTS RUN course, the rider passing THROUGH them. The
// buoy's family (torus + standard material, additive glint) but standing on
// its edge: the hoop faces the course tangent and rides the swell's height in
// the render loop. Render-only — the sim judges the ring's course position,
// never the mesh.
export function makeStuntRing() {
    const g = new THREE.Group()
    const hoop = new THREE.Mesh(
        new THREE.TorusGeometry(1.5, 0.13, 8, 28),
        new THREE.MeshStandardMaterial({ color: 0xffc94a, metalness: 0.55, roughness: 0.3, emissive: 0x7a4d00, emissiveIntensity: 0.35, transparent: true }),
    )
    hoop.position.y = 1.5
    const glint = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.045, 6, 28), new THREE.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }))
    glint.position.y = 1.5
    g.add(hoop, glint)
    g.userData.hoop = hoop
    g.userData.glint = glint
    return g
}

// #10104: THE LINE wears its own identity. The gate that ends the race (and
// completes every lap) was pixel-identical to every gate since the start —
// WR64 framed its start/finish with a structure of its own. This is that
// structure in the port's language: two dark posts either side of the mark and
// a CHECKERED crossbar strung between them (alternating light/dark quads —
// geometry, never a texture), squared to the course tangent so the bar spans
// the water the hull crosses. It rides as a child of the buoy: bob, roll,
// rain-dim and the reflection layer come free with the parent. Render-only —
// the sim, the laws and the state hash never see the mesh.
export function makeFinishGate() {
    const g = new THREE.Group()
    const postMat = new THREE.MeshStandardMaterial({ color: 0x232e38, roughness: 0.6 })
    for (const s of [-1, 1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 3.0, 6), postMat)
        post.position.set(s * 2.2, 1.5, 0)
        g.add(post)
    }
    const lightMat = new THREE.MeshStandardMaterial({ color: 0xf3f6f8, roughness: 0.5, side: THREE.DoubleSide })
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1b232b, roughness: 0.5, side: THREE.DoubleSide })
    for (let i = 0; i < 8; i++) {
        const q = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.46), i % 2 === 0 ? lightMat : darkMat)
        q.position.set(-1.82 + i * 0.52, 2.62, 0)
        g.add(q)
    }
    return g
}

// ---- the ski + rider -----------------------------------------------------------
// #10286 rank 2: one runtime radial-gradient texture shared by every ski's
// stern glow (additive sprite) — generated once, original, no assets. The
// chase cam sees the burn head-on at speed, where a cone's silhouette is
// foreshortened to nothing; a camera-facing glow is the read that survives.
let sternGlowTex = null
function sternGlowTexture() {
    if (sternGlowTex) return sternGlowTex
    const cv = document.createElement('canvas')
    cv.width = cv.height = 64
    const g = cv.getContext('2d')
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    grad.addColorStop(0, 'rgba(255,255,255,0.95)')
    grad.addColorStop(0.3, 'rgba(170,240,255,0.5)')
    grad.addColorStop(1, 'rgba(120,220,255,0)')
    g.fillStyle = grad
    g.fillRect(0, 0, 64, 64)
    sternGlowTex = new THREE.CanvasTexture(cv)
    return sternGlowTex
}

export function makeSki(colorHex) {
    const root = new THREE.Group()          // world placement (y, heading)
    const tilt = new THREE.Group()         // pitch/roll from the swell
    const lean = new THREE.Group()        // rider body-lean
    root.add(tilt); tilt.add(lean)

    const hullMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.32, metalness: 0.15 })
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1b232b, roughness: 0.6 })
    const deckMat = new THREE.MeshStandardMaterial({ color: 0xf3f6f8, roughness: 0.45 })

    const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), hullMat)
    hull.scale.set(0.62, 0.34, 1.9)
    hull.position.y = 0.05
    tilt.add(hull)
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.3, 12), hullMat)
    bow.rotation.x = Math.PI / 2
    bow.scale.set(1, 1, 0.62)
    bow.position.set(0, 0.12, 2.35)
    tilt.add(bow)
    // #6168 scout slice — the deck was ONE flat slab (0.86 wide) and the rider
    // stood on it like a mannequin on a surfboard. The ski now reads as a ski:
    // a narrow spine, a raised seat at the stern, two footwells where the
    // rider's feet actually go, and sponson pods hugged to the hull flanks —
    // the silhouette a jetski has from the chase cam (hull + bow + pods).
    const spine = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 1.9), deckMat)
    spine.position.set(0, 0.36, 0.25)
    tilt.add(spine)
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.18, 0.72), darkMat)
    seat.position.set(0, 0.46, -0.52)
    seat.rotation.x = -0.14
    tilt.add(seat)
    const wellMat = new THREE.MeshStandardMaterial({ color: 0x2a3540, roughness: 0.7 })
    for (const sx of [-1, 1]) {
        const well = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.6), wellMat)
        well.position.set(sx * 0.3, 0.4, 0.56)
        tilt.add(well)
        const spon = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), hullMat)
        spon.scale.set(0.17, 0.15, 0.85)
        spon.position.set(sx * 0.55, 0.04, 0.4)
        tilt.add(spon)
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.44), darkMat)
        fin.position.set(sx * 0.55, 0.2, -0.42)
        tilt.add(fin)
    }

    // the bar rides close and low now (a crouched rider grips IT, not a plank
    // in front of him): risers off the spine, a bright grip each end so the
    // hand-on-grip reads at chase-cam distance against the dark crossbar.
    const gripMat = new THREE.MeshStandardMaterial({ color: 0xffd35c, roughness: 0.4 })
    for (const sx of [-1, 1]) {
        const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.5, 6), darkMat)
        riser.position.set(sx * 0.18, 0.63, 0.6)
        tilt.add(riser)
    }
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.78, 6), darkMat)
    bar.rotation.z = Math.PI / 2
    bar.position.set(0, 0.88, 0.6)
    tilt.add(bar)
    for (const sx of [-1, 1]) {
        const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.17, 8), gripMat)
        grip.rotation.z = Math.PI / 2
        grip.position.set(sx * 0.32, 0.88, 0.6)
        tilt.add(grip)
    }
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.66, 10), darkMat)
    wheel.rotation.z = Math.PI / 2
    wheel.position.set(0, 0.88, 0.6)
    tilt.add(wheel)

    // rider: torso/head/arms/legs — a crouched figure that leans with `lean`
    // #8560 — the suit was a near-black 0x20272e: against bright water the
    // sleeves and shins merged with the yoke into one dark mass at chase-cam
    // distance (the dominant view). A mid slate keeps the suit a suit and lets
    // the limb chains read as limbs; extent, chains and sim untouched.
    const suitMat = new THREE.MeshStandardMaterial({ color: 0x4d5a66, roughness: 0.55 })
    // #4129 item 5 — two-tone jersey: a dark yoke (the dark suit, as shoulders)
    // over a bright hex chest so the mass reads two-tone from the chase cam
    // instead of one flat box; the total height/extent is unchanged.
    const yoke = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.36), new THREE.MeshStandardMaterial({ color: 0x141a20, roughness: 0.55 }))
    // #6168 scout slice — the riding stance: the torso pitches over the bar
    // (wind at 60 km/h), the mass sits back over the seat, not upright like a
    // museum figure. The pitch is rest geometry; the per-frame verbs still
    // layer on top (absorb sinks, pop springs).
    yoke.position.set(0, 1.28, 0.14)
    yoke.rotation.x = 0.34
    // #8560 — the chase cam lives on the -z side and #4129's bright half of
    // the jersey is the CHEST: from the dominant view the rider read as one
    // dark lump (near-black yoke + dark sleeves over bright water). A thin
    // bright panel on the yoke's back face gives the shoulder mass its second
    // tone from behind — the same two-tone intent, on the side the camera
    // actually sees. Child of the yoke, so it inherits the riding pitch;
    // material-only, no extent/chain/sim change.
    const backPanel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.03), new THREE.MeshStandardMaterial({ color: 0xe8eef2, roughness: 0.5 }))
    backPanel.position.set(0, 0.01, -0.19)
    yoke.add(backPanel)
    lean.add(yoke)
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.4, 0.34), new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.5 }))
    vest.position.set(0, 1.06, 0.06)
    vest.rotation.x = 0.34
    lean.add(vest)
    // head rig: a pivot at the neck so a landing can jolt it (head lag)
    const headPivot = new THREE.Group()
    headPivot.position.set(0, 1.62, 0.24)
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), new THREE.MeshStandardMaterial({ color: 0xf7d9b8, roughness: 0.6 }))
    head.position.set(0, 0.04, 0)
    headPivot.add(head)
    const visor = new THREE.Mesh(new THREE.SphereGeometry(0.27, 12, 8, 0, Math.PI, 0.9, 0.9), new THREE.MeshStandardMaterial({ color: 0x18202a, roughness: 0.15, metalness: 0.4, emissive: 0x1c3040, emissiveIntensity: 0.5 }))
    visor.position.set(0, 0.04, 0)
    headPivot.add(visor)
    // #4129 item 5 — rim light: a thin warm band around the neck of the head,
    // the only back-lit edge the chase cam sees (sun from behind the camera).
    // A full ring, not an arc: the chase cam rotates with the hull, so a
    // half-ring would silently show its flat end. Radius sits just outside the
    // head silhouette (0.26) so it reads as a ridge, not a coating.
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.265, 0.028, 6, 18), new THREE.MeshBasicMaterial({ color: 0xffdf9e }))
    rim.position.set(0, 0.07, 0)
    rim.rotation.x = Math.PI / 2
    headPivot.add(rim)
    lean.add(headPivot)
    const mkLimb = (x1, y1, z1, x2, y2, z2, r, mat) => {
        const a = new THREE.Vector3(x1, y1, z1), b = new THREE.Vector3(x2, y2, z2)
        const dir = b.clone().sub(a)
        const len = dir.length()
        const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), mat)
        m.position.copy(a).addScaledVector(dir, 0.5)
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())
        return m
    }
    // #6168 rider-limb slice — the leg is a real two-bone chain (hip → knee →
    // ankle), not one rigid hinge: the README's honest gap was that a fast pop
    // and a big drop shared the SAME knee geometry, only its depth varied.
    // The rest silhouette is the old straight diagonal EXACTLY — the knee sits
    // on the hip→ankle line and every angle is 0 — so the idle rider is
    // byte-for-byte the old rider; the chain only adds the room the two moments
    // were missing: POP pays through hip push + toe-off point (knee straight —
    // extension, not fold), ABSORB through the knee fold + heel kick
    // (compression), TUCK folds the knee into the bike-tuck.
    const lowerBody = new THREE.Group()
    lowerBody.position.set(0, 0.85, -0.1)
    const legs = []
    const mkLeg = (sx, ex) => {
        const hip = new THREE.Group()
        hip.position.set(sx, 0, 0)
        // #6168 scout slice — SEATED rest: the thigh runs forward along the
        // spine and the shin folds DOWN into the footwell (ankle on the well),
        // knee up at hip level. The old rest was a standing straight diagonal
        // (knee collinear on hip→ankle) — the mannequin-on-a-slab read. The
        // per-frame verbs still layer on top: knee fold = tuck/absorb, foot
        // swing = pop/toe-off, all untouched.
        const d = new THREE.Vector3(ex - sx, -0.42, 0.62)
        const kneePos = new THREE.Vector3(ex - sx + 0.04, 0.04, 0.5)
        hip.add(mkLimb(0, 0, 0, kneePos.x, kneePos.y, kneePos.z, 0.1, suitMat))
        const knee = new THREE.Group()
        knee.position.copy(kneePos)
        const shin = d.clone().sub(kneePos)
        knee.add(mkLimb(0, 0, 0, shin.x, shin.y, shin.z, 0.085, suitMat))
        const foot = new THREE.Group()
        foot.position.copy(shin)
        const footMesh = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.09, 0.34), darkMat)
        foot.add(footMesh)
        knee.add(foot)
        hip.add(knee)
        lowerBody.add(hip)
        legs.push({ hip, knee, foot })
    }
    mkLeg(-0.2, -0.3)
    mkLeg(0.2, 0.3)
    lean.add(lowerBody)
    // arms: shoulder-pivot groups that reach the bar grip — the shell turns them
    // per frame so the rider's hands keep tracking the bar through lean.
    // #6581 rider-limb chain — the arm is a real two-bone chain (shoulder →
    // elbow → hand), the same law the leg chain (#6168) pays through: the rest
    // geometry is COLLINEAR (the elbow sits on the shoulder→hand line, 52% down
    // the upper arm, the leg's convention) so the idle rider is byte-for-byte
    // the old single stick. The chain adds the room the pitch verbs were
    // missing: FLIP folds the elbow deep, HOLD stays stretched, the GRAB pays
    // the fold out (flip-grab pulls the hand to the rail, the handstand reach
    // keeps a light bend instead of reading as one straight stick).
    const mkArm = (sx) => {
        const pivot = new THREE.Group()
        // #6168 scout slice — shoulders drop and move forward with the crouch,
        // so the arm angles DOWN-FORWARD onto the bar instead of a horizontal
        // plank reaching across an upright chest.
        pivot.position.set(sx * 0.96, 1.18, 0.1)
        const upLen = 0.33
        const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.08, upLen, 6), suitMat)
        sleeve.position.set(0, -upLen / 2, 0)
        pivot.add(sleeve)
        const elbow = new THREE.Group()
        elbow.position.set(0, -upLen, 0)
        const foreLen = 0.31
        const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.075, foreLen, 6), suitMat)
        fore.position.set(0, -foreLen / 2, 0)
        elbow.add(fore)
        const hand = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 5), suitMat)
        hand.position.set(0, -foreLen, 0)
        elbow.add(hand)
        pivot.add(elbow)
        lean.add(pivot)
        return { pivot, elbow, shoulder: new THREE.Vector3(sx * 0.96, 1.18, 0.1) }
    }
    const arms = [mkArm(-0.26), mkArm(0.26)]

    // boost flame (#10286 rank 2): the old single flat cone read as a pale
    // disc head-on from the chase cam and vanished into the wake at speed —
    // the burn had no world-space signature of its own, the wake and droplets
    // carried it alone. Now a three-part additive group: a wide sheath cone,
    // a hot core cone, and a camera-facing glow sprite at the stern, so the
    // burn reads head-on AND in side silhouette. Cosmetic: sim untouched.
    const flame = new THREE.Group()
    flame.position.set(0, 0.1, -2.3)
    const mkCone = (r, len, color, opacity) => {
        const mesh = new THREE.Mesh(
            new THREE.ConeGeometry(r, len, 8),
            new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }))
        mesh.rotation.x = -Math.PI / 2
        mesh.position.z = -len / 2 + 0.12
        return mesh
    }
    const sheath = mkCone(0.34, 1.7, 0x59d8ff, 0.55)
    const core = mkCone(0.16, 1.3, 0xeaffff, 1)
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: sternGlowTexture(), color: 0xbdf6ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false }))
    glow.scale.set(2.4, 2.4, 1)
    glow.position.z = -0.1
    flame.add(sheath, core, glow)
    flame.userData = { sheath, core, glow }
    flame.visible = false
    tilt.add(flame)

    return { root, tilt, lean, flame, headPivot, arms, lowerBody, legs, hullMat }
}

// ---- spray + wake: one pooled additive Points buffer ---------------------------
// #4569 art pass — the sprite was ONE soft radial disk, so near-camera spray
// balloons into translucent soap bubbles (the balloon look at 40-90 px). It is
// now a granular droplet cluster: a tighter main puff + six seeded lobes, so
// even a screen-filling particle reads as water shrapnel. The lobe table is
// exported pure data (fixed mulberry32 seed, zero Math.random) so tidalcheck
// can prove the cluster off-DOM, and the bake is identical in every session.
// #6168 scout 2026-12-16 — the ring becomes a COLUMN. Six lobes hung on a
// ring (d 12-26, small r) read at chase-cam size as a white STAR sticker
// stuck on the water — every hull wore them across the bay. Real spray thrown
// by a hull streams: lobes now stack down the sprite's vertical axis (the
// screen-space wake stream toward the chase cam) at a pitch that overlaps them
// into one bumpy droplet column, with the seeded jitter only ACROSS the
// stream. A near particle reads as water shrapnel flung down-stream, never as
// six star points.
export const SPRAY_LOBES = (() => {
    let s = 0x5eed1a17
    const rnd = () => {
        s = (s + 0x6d2b79f5) | 0
        let t = s
        t = Math.imul(t ^ (t >>> 15), t | 1)
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const out = []
    for (let i = 0; i < 6; i++) {
        const a = rnd() * Math.PI * 2
        const d = 12 + rnd() * 14
        const y = 32 + (i - 2.5) * (6.5 + d * 0.10)
        const x = 32 + Math.cos(a) * (2.0 + d * 0.06)
        const r = Math.min(4.5 + rnd() * 6, 31 - Math.abs(y - 32))
        out.push({ x, y, r, a: 0.5 + rnd() * 0.35 })
    }
    return out
})()

const spraySprite = () => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const g = c.getContext('2d')
    const puff = (x, y, r, a0) => {
        const grad = g.createRadialGradient(x, y, r * 0.08, x, y, r)
        grad.addColorStop(0.0, `rgba(255,255,255,${a0})`)
        grad.addColorStop(0.45, `rgba(255,255,255,${a0 * 0.38})`)
        grad.addColorStop(0.75, `rgba(255,255,255,${a0 * 0.08})`)
        grad.addColorStop(1.0, 'rgba(255,255,255,0)')
        g.fillStyle = grad
        g.beginPath()
        g.arc(x, y, r, 0, Math.PI * 2)
        g.fill()
    }
    // #6168 scout 2026-12-16 — the core shrinks 26→15 so the column lobes
    // stand proud of it: the silhouette is a down-stream droplet streak, not
    // a round balloon with a bump or two.
    puff(32, 32, 15, 0.95)
    for (const l of SPRAY_LOBES) puff(l.x, l.y, l.r, l.a)
    return new THREE.CanvasTexture(c)
}

export function makeSpray(n = 700) {
    const pos = new Float32Array(n * 3)
    // #8775 item 2 — per-particle alpha on the spray pool: a vec4 color
    // attribute (the wake pool's #3337/#6168 path) born all-1s, so a
    // camera-less pool renders byte-identical; sprayStep writes the
    // distance-domain sheet alpha into the alpha channel each tick.
    const col = new Float32Array(n * 4).fill(1)
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(col, 4))
    const mat = new THREE.PointsMaterial({
        map: spraySprite(), color: 0xf2fbff, size: 0.30, transparent: true, opacity: 0.9,
        vertexColors: true,
        depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true,
    })
    const pts = new THREE.Points(geo, mat)
    pts.frustumCulled = false
    for (let i = 0; i < n; i++) pos[i * 3 + 1] = -40 // park dead particles under the sea
    const life = new Float32Array(n)
    const vel = new Float32Array(n * 3)
    const wake = new Float32Array(n) // >0 = long-life wake foam (slower fade)
    // #6301 item 4: the pool was ONE ring, so the ambient churn (wake foam at
    // 1.6 s life + boost + carve fans, ~all of the spawn volume) recycled the
    // landing-slap slots mid-flight on a storm trough run — the money moment
    // truncated into static. Two disjoint rings now: ambient [0, ev0) takes the
    // churn, event [ev0, n) is reserved for landings + bow punches and can only
    // be recycled by another event. A pool too small to matter (hand-built
    // test fixtures) reserves nothing and stays all-ambient. Eviction counters
    // feed the DEV census.
    const ev0 = n >= 256 ? n - Math.min(256, Math.max(128, n >> 2)) : n
    // arm: the ±1 toggle wakeSpray flips per emit (#3342) — seeded so every
    // hull starts on the same arm and replays place identically.
    return {
        pts, geo, mat, pos, col, life, vel, wake, n, ev0,
        cursor: 0, cursorE: ev0, arm: 1, evictWake: 0, evictMoney: 0,
    }
}

// #3342 — long-life wake foam rides the ARMS of the V, not the centreline.
// A stitched centre line filled the quiet channel the ribbon carves, so from
// the chase seat the five lanes collapsed into one bright band. Placement is
// heading math off the pool's arm toggle (deterministic — only the churn
// jitter stays random, as it was before).
export function wakeSpray(sp, x, y, z, heading, width) {
    sp.arm = -(sp.arm || 1)
    const off = width * 0.24 * sp.arm // #11917 item 5: the crest line now opens at width·0.30 (wakeStep t=0), so the stream rides the arms' inner shoulder — still knitted to the V, inside the crest line
    const px = Math.cos(heading), pz = -Math.sin(heading)
    // #9884 — WAKE STREAM. The arm droplets used to leave the hull isotropically
    // (spraySpawn's (rand-0.5)*3.4 on both horizontals), so at chase distance each
    // single-particle emit read as one white tick parked on the sea and the whole
    // field dotted the bay (#9831 bullet 2 / #9868 carry-over). The droplets now
    // leave as a coherent stream: aft along the trail axis, biased outward along
    // THIS arm, so they stay knitted to the foam V the ribbon draws instead of
    // scattering into the water beside it. Placement law untouched (#3342 arms,
    // the pinned offset above); only the launch direction is shaped, roost-style
    // (#7444). The speed rides the emit width — the trail's own speed read.
    const sx = -Math.sin(heading) * 0.8 + px * sp.arm * 0.6
    const sz = -Math.cos(heading) * 0.8 + pz * sp.arm * 0.6
    const sl = Math.hypot(sx, sz) || 1
    spraySpawn(sp, x + px * off, y, z + pz * off, 1, 0.34, 0.5, true, 0, false,
        { x: sx / sl, z: sz / sl, speed: 1.1 + width * 0.32 })
}

// #6301 item 4: `event` particles (landing slaps, bow punches — the money
// moments) draw from the reserved ring [ev0, n); everything else, wake foam
// included, draws from the ambient ring [0, ev0). The rings are disjoint, so
// the ambient churn can never recycle a slap mid-flight; only another event
// can, and events are sparse. Counters: evictWake = ambient churn over any
// live slot (harmless by design), evictMoney = an event over a live event
// slot — the true starvation the DEV census watches for (expect ≈ 0).
export function spraySpawn(sp, x, y, z, count, spread, up, isWake, life = 0, event = false, stream = null) {
    // A pool without an explicit reservation (hand-built fixtures) is all-ambient.
    const ev0 = sp.ev0 ?? sp.n
    const useE = event && !isWake && ev0 < sp.n
    for (let k = 0; k < count; k++) {
        let i
        if (useE) { i = sp.cursorE; sp.cursorE = sp.cursorE + 1 >= sp.n ? ev0 : sp.cursorE + 1 }
        else { i = sp.cursor; sp.cursor = sp.cursor + 1 >= ev0 ? 0 : sp.cursor + 1 }
        if (sp.life[i] > 0) { if (i >= ev0) sp.evictMoney++; else sp.evictWake++ }
        sp.pos[i * 3] = x + (Math.random() - 0.5) * spread
        sp.pos[i * 3 + 1] = y + Math.random() * 0.2
        sp.pos[i * 3 + 2] = z + (Math.random() - 0.5) * spread
        if (stream) {
            // #9884 — directional launch: a ±cone fan about the stream axis with
            // speed jitter, so a burst leaves the hull as one thrown stream. The
            // isotropic law below is untouched for every non-stream caller.
            const a = (Math.random() - 0.5) * 0.7
            const ca = Math.cos(a), sa = Math.sin(a)
            const dx = stream.x * ca - stream.z * sa
            const dz = stream.x * sa + stream.z * ca
            const v = stream.speed * (0.7 + Math.random() * 0.6)
            sp.vel[i * 3] = dx * v
            sp.vel[i * 3 + 1] = up * (0.6 + Math.random() * 0.9)
            sp.vel[i * 3 + 2] = dz * v
        } else {
            sp.vel[i * 3] = (Math.random() - 0.5) * 3.4
            sp.vel[i * 3 + 1] = up * (0.6 + Math.random() * 0.9)
            sp.vel[i * 3 + 2] = (Math.random() - 0.5) * 3.4
        }
        if (isWake) {
            // #11565 scout round 24 (slot d): the wake-arm ticks kept the full
            // isotropic jitter AND a 1.6 s life, so at cruise the foam read as
            // loose white ticks scattered over the whole V — confetti on the
            // water the player reads for kickers and gates, worst at phone
            // size. The ribbon (#3368) owns the streak; the ticks only texture
            // it, so they stay on their arm and die close to the hull.
            sp.vel[i * 3] *= 0.45
            sp.vel[i * 3 + 2] *= 0.45
        }
        sp.life[i] = life > 0 ? life * (0.7 + Math.random() * 0.6) : (isWake ? 0.75 : 0.55 + Math.random() * 0.3)
        sp.wake[i] = isWake ? 1 : 0
    }
}

// #7444 item 2 — ROOST: WR64 throws water in SHEETS, not popcorn. spraySpawn
// scatters droplets isotropically ((rand-0.5)*3.4 on both horizontals), so a
// carve reads as blobs loose ON the wake. A roost is directional: droplets
// leave the hull along (dirX, dirZ) inside a ±cone fan, with lift and speed
// jitter, so the curtain arcs OFF the sponson / transom / bow instead of
// sitting on the water. Same pool, same disjoint rings, same eviction
// counters as spraySpawn (#5558: still one pooled Points draw) — only the
// launch velocity is shaped. Pure renderer-side: nothing here feeds the
// lockstep stream, and the churn stays out of the hash like the rest.
//
// #8760 — LINE STITCH: `opts.line` lays the emission base along a lateral
// segment (the hull's contact rail, perpendicular to the launch direction in
// XZ) instead of one point, so consecutive bursts overlap into a continuous
// curtain base — "wider stitch overlap", the #8564 bullet's own first option.
// Without it the base is the old ±0.25 m point jitter and, at chase distance,
// each 2–3-tick burst reads as a loose white tick (the #8564 bullet 2 gap).
// Launch velocity, cone, rings and counters are untouched — placement only.
export function roostSpawn(sp, x, y, z, dirX, dirZ, opts = {}) {
    const count = opts.count ?? 5
    const speed = opts.speed ?? 4.5
    const lift = opts.lift ?? 3.2
    const cone = opts.cone ?? 0.55 // ±radians of the fan
    const life = opts.life ?? 0
    const line = opts.line ?? 0 // #8760 stitch rail length (metres), 0 = point
    const rl = Math.hypot(dirX, dirZ) || 1 // normalized rail: line is true metres
    const rx = -dirZ / rl, rz = dirX / rl
    const ev0 = sp.ev0 ?? sp.n
    const event = !!opts.event && ev0 < sp.n
    for (let k = 0; k < count; k++) {
        let i
        if (event) { i = sp.cursorE; sp.cursorE = sp.cursorE + 1 >= sp.n ? ev0 : sp.cursorE + 1 }
        else { i = sp.cursor; sp.cursor = sp.cursor + 1 >= ev0 ? 0 : sp.cursor + 1 }
        if (sp.life[i] > 0) { if (i >= ev0) sp.evictMoney++; else sp.evictWake++ }
        const a = (Math.random() - 0.5) * 2 * cone
        const ca = Math.cos(a), sa = Math.sin(a)
        const dx = dirX * ca - dirZ * sa
        const dz = dirX * sa + dirZ * ca
        const v = speed * (0.65 + Math.random() * 0.7)
        // #8760: the base rides the stitch rail — t spans ±line/2 along it,
        // so the fan's root is a segment and the next burst lands on it.
        const t = line > 0 ? (Math.random() - 0.5) * line : 0
        sp.pos[i * 3] = x + rx * t + (Math.random() - 0.5) * 0.5
        sp.pos[i * 3 + 1] = y + Math.random() * 0.15
        sp.pos[i * 3 + 2] = z + rz * t + (Math.random() - 0.5) * 0.5
        sp.vel[i * 3] = dx * v + (Math.random() - 0.5) * 1.2
        sp.vel[i * 3 + 1] = lift * (0.6 + Math.random() * 0.9)
        sp.vel[i * 3 + 2] = dz * v + (Math.random() - 0.5) * 1.2
        sp.life[i] = life > 0 ? life * (0.7 + Math.random() * 0.6) : 0.5 + Math.random() * 0.35
        sp.wake[i] = 0
    }
}

// #8775 item 3 — NEAR-CAMERA DISSOLVE. A rival roosting past within a few
// metres of the low chase cam throws droplets that project ABOVE the horizon
// and read as stray white ticks in the sky (README honest-gap 3): the
// projection is physically right — the cam sits 2–3 m over the water — but
// the read is noise. Droplets inside SPRAY_NEAR_R of the lens now burn their
// remaining life faster (the closer, the harder; zero burn at the rim, so
// the handoff is seamless), dissipating before they can balloon into sky
// ticks. The player's own spray fires from the hull, ~8 m ahead of the chase
// cam, outside the radius — untouched. Pure renderer-side: no `cam` argument
// → byte-identical to the old step (the tidalcheck fixtures and every
// camera-less caller are safe), and the census (life > 0 slots) is unchanged
// for camera-less runs.
export const SPRAY_NEAR_R = 5
// #8775 item 2 — SHEET ALPHA: the roost curtain reads loose at chase distance
// because a 2–6 droplet burst compresses into a few pixels 20+ m out — the
// #8760 stitch closed the curtain ROOT, but the far fan still scattered into
// ticks. This is the bullet's own second option: a distance-domain sheet alpha
// that thickens with compression. Droplets inside SPRAY_SHEET_NEAR render at
// alpha 1 (the player's own spray fires ~8 m ahead of the chase cam and stays
// untouched); past SPRAY_SHEET_FAR the per-particle alpha rides
// SPRAY_SHEET_GAIN, so the additive overlaps of a compressed distant fan
// accumulate into one coherent sheet instead of loose white ticks. Additive
// blending makes gain > 1 legal light — the ramp only adds, never stains
// (#3337 law intact), and a recycled slot restarts clean because death resets
// its alpha to 1. Camera-less callers (fixtures, census runs) never enter the
// block: `col` stays all-1s and the pool renders byte-identical.
export const SPRAY_SHEET_NEAR = 8
export const SPRAY_SHEET_FAR = 24
export const SPRAY_SHEET_GAIN = 2.1
export function sprayStep(sp, dt, cam) {
    for (let i = 0; i < sp.n; i++) {
        if (sp.life[i] <= 0) continue
        sp.life[i] -= dt
        if (cam) {
            const dx = sp.pos[i * 3] - cam.x
            const dy = sp.pos[i * 3 + 1] - cam.y
            const dz = sp.pos[i * 3 + 2] - cam.z
            const d = Math.sqrt(dx * dx + dy * dy + dz * dz)
            if (d < SPRAY_NEAR_R) sp.life[i] -= dt * 7 * (1 - d / SPRAY_NEAR_R)
            if (sp.col) {
                const t = (d - SPRAY_SHEET_NEAR) / (SPRAY_SHEET_FAR - SPRAY_SHEET_NEAR)
                sp.col[i * 4 + 3] = t <= 0 ? 1 : t >= 1 ? SPRAY_SHEET_GAIN
                    : 1 + (SPRAY_SHEET_GAIN - 1) * t
            }
        }
        if (sp.life[i] <= 0) {
            sp.pos[i * 3 + 1] = -40
            if (sp.col) sp.col[i * 4 + 3] = 1 // recycled slot restarts clean
            continue
        }
        sp.vel[i * 3 + 1] -= (sp.wake[i] ? 1.2 : 7.5) * dt
        sp.pos[i * 3] += sp.vel[i * 3] * dt
        sp.pos[i * 3 + 1] += sp.vel[i * 3 + 1] * dt
        sp.pos[i * 3 + 2] += sp.vel[i * 3 + 2] * dt
    }
    sp.geo.attributes.position.needsUpdate = true
    if (sp.col) sp.geo.attributes.color.needsUpdate = true
}

// #10005 — POOL CLEAR. A race reset teleports the hulls to the line, but the
// particle pools kept the previous session's droplets: wake foam lives 1.6 s
// and the countdown is 1.4 s, so every race opened under a bay dotted with
// the attract drive's leftover ticks (the round-5 scout's countdown frame).
// The clear parks every slot exactly where sprayStep/rainStep park a death
// (below the water), resets the cursors and the eviction counters, so the
// next race's first droplet is its first droplet. Renderer-side only: the
// sim never reads these pools, and the churn stays out of the hash.
export function sprayClear(sp) {
    for (let i = 0; i < sp.n; i++) {
        sp.life[i] = 0
        sp.pos[i * 3 + 1] = -40
        if (sp.col) sp.col[i * 4 + 3] = 1 // recycled slot restarts clean
    }
    sp.cursor = 0
    sp.cursorE = sp.ev0 ?? sp.n
    sp.evictWake = 0
    sp.evictMoney = 0
}
export function rainClear(sp) {
    for (let i = 0; i < sp.n; i++) {
        sp.life[i] = 0
        sp.pos[i * 3 + 1] = -60
    }
    sp.cursor = 0
}

// #3368 — storm spray headroom. Same law the crest lines use (#3349): under
// storm the near-white droplets cool toward cyan and leave alpha headroom, so
// the spray never saturates over whitecap water. Pure law — the material
// carries the result, the pool math (placement/geometry) is untouched and the
// additive law is intact: the spray still only adds light.
export function sprayTint(storm = 0) {
    const s = Math.max(0, Math.min(1, storm))
    return { r: 0.95 - 0.28 * s, g: 0.98 - 0.06 * s, b: 1.0, opacity: 0.9 * (1 - 0.38 * s) }
}

// ---- roost curtain (#12891) — the thrown sheet the grains ride on ----------------
// #12891 — the gap's own words: at chase distance and at phone scale the roost's
// grains never knit into a coherent curtain. 2–8 droplet bursts project to 1–3 px
// ticks scattered across a 2–3 m fan, and additive blending only accumulates where
// particles overlap — a scattered fan does not overlap, so the bay reads as
// confetti beside a knitted wake ribbon. WR64's bow wake reads as ONE thrown
// sheet because it IS one surface. The curtain is that surface: per hull a small
// pool of vertical quads (the tail rope's #11917 family — additive, depthWrite
// false, DoubleSide, vertex-level only, phone-cheap), pushed by the SAME roost
// emission sites that fire roostSpawn (sponson carve fan, transom roost, landing
// nose sheet). Each emission pushes one section: the base rides the stitch rail
// on the water (#8760's own root), the top throws along the burst's launch
// direction and leans further aft as the section ages (the arc falling), and the
// brightness fades tip-first on the wake's own (1−t)² law (#3337). Consecutive
// sections overlap along the hull's path into one continuous thrown sheet knitted
// to the foam V — and the grain points (#4569 column, #8760 stitch, #9884 fan,
// #8775 sheet alpha) ride ON TOP of it as texture, byte-identical. Pure
// renderer-side: no vertex ever enters the lockstep stream; the spray pool, its
// census, its eviction counters and every pinned law are untouched.
export const ROOST_N = 16
export const ROOST_LITE_N = 10
// the sheet's own arc: a section lives about as long as the fan it textures
export const ROOST_LIFE = 0.68

export function makeRoostCurtain(n = ROOST_N) {
    const pos = new Float32Array(n * 4 * 3)
    const col = new Float32Array(n * 4 * 3)
    const uv = new Float32Array(n * 4 * 2)
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
    // the droplet sprite's own soft radial falloff on every section — the
    // curtain's edges melt into the water the way the grain's do, so overlapping
    // sheets read as one thrown mist instead of a fan of hard-edged quads
    for (let k = 0; k < n; k++) {
        const a = k * 8
        uv[a] = 0; uv[a + 1] = 0
        uv[a + 2] = 1; uv[a + 3] = 0
        uv[a + 4] = 0; uv[a + 5] = 1
        uv[a + 6] = 1; uv[a + 7] = 1
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    const idx = []
    for (let k = 0; k < n; k++) {
        const a = k * 4
        idx.push(a, a + 1, a + 2, a, a + 2, a + 3)
    }
    geo.setIndex(idx)
    // additive like the wake (#3337): the curtain only adds light — a faded
    // section is a black section the sea swallows, no sort fight with the foam
    const mat = new THREE.MeshBasicMaterial({
        map: spraySprite(), vertexColors: true, transparent: true, depthWrite: false,
        opacity: 0.5, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.frustumCulled = false
    mesh.renderOrder = 2
    mesh.visible = false
    const secs = Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, dx: 0, dz: -1, hw: 0.5, h: 0.8, shear: 1.4, life: ROOST_LIFE, age: 1e9, b: 0 }))
    return { mesh, geo, mat, secs, n, cursor: 0 }
}

// One write per roost emission: the section's base sits on the water at the
// burst's own stitch point, its rail perpendicular to the launch direction in XZ
// (roostSpawn's own rail law), its top thrown along dir and risen by h. `b` is
// the root brightness (0..1) — the burst's strength, so a hard carve throws a
// hotter sheet than a soft rail and the nose sheet reads the slam.
export function curtainPush(cu, x, y, z, dirX, dirZ, b, opts = {}) {
    const s = cu.secs[cu.cursor]
    cu.cursor = (cu.cursor + 1) % cu.n
    s.x = x; s.y = y; s.z = z
    const dl = Math.hypot(dirX, dirZ) || 1
    s.dx = dirX / dl; s.dz = dirZ / dl
    s.hw = opts.hw ?? 0.7
    s.h = opts.h ?? 0.8
    s.shear = opts.shear ?? 1.4
    s.life = opts.life ?? ROOST_LIFE
    s.age = 0
    s.b = Math.min(1, Math.max(0, b))
}

// One write per frame: age every section, lean the throw further aft as the arc
// falls, fade the brightness tip-first. A dead section keeps its bytes but
// carries zero color — additive black adds no light, so the dissolve needs no
// draw-range surgery.
//
// The width axis is CAMERA-FACING when the lens is there (#12891, second pass):
// a world-space sheet spanned by the stitch rail and the throw contains the
// chase cam's own view axis for a carve (rail fore-aft, throw lateral), so from
// behind it reads edge-on — a thin streak, not a curtain. The billboarding is
// around the vertical only: the section still stands on its own water point at
// its own height with its own throw, only its width turns to face the lens, the
// way every roost sheet in the genre is drawn. Camera-less callers (the Node
// fixtures) keep the world plane: width = the throw's own perpendicular.
export function curtainStep(cu, dt, cam) {
    const pos = cu.geo.attributes.position.array
    const col = cu.geo.attributes.color.array
    for (let k = 0; k < cu.n; k++) {
        const s = cu.secs[k]
        if (s.age < s.life) s.age += dt
        const t = Math.min(1, s.age / s.life)
        const fade = (1 - t) * (1 - t)
        const br = s.b * fade * 1.7
        let wx, wz, cx = 0, cz = 0
        if (cam) {
            cx = cam.x - s.x; cz = cam.z - s.z
            const cl = Math.hypot(cx, cz) || 1
            cx /= cl; cz /= cl
            wx = cz; wz = -cx // horizontal, perpendicular to the view — the width axis
        } else {
            wx = -s.dz; wz = s.dx // the throw's own perpendicular (the world plane)
        }
        const throwD = s.shear * (0.3 + 0.7 * t)
        const h = s.h * (1 - 0.3 * t)
        // the top leans half its throw along the burst's own direction and half
        // toward the lens — the arc falling aft, the face turned to the eye
        const ox = s.dx * throwD * 0.55 + cx * throwD * 0.45
        const oz = s.dz * throwD * 0.55 + cz * throwD * 0.45
        const a = k * 12
        // base pair on the water, then the thrown top pair
        pos[a] = s.x - wx * s.hw; pos[a + 1] = s.y; pos[a + 2] = s.z - wz * s.hw
        pos[a + 3] = s.x + wx * s.hw; pos[a + 4] = s.y; pos[a + 5] = s.z + wz * s.hw
        pos[a + 6] = s.x - wx * s.hw + ox; pos[a + 7] = s.y + h; pos[a + 8] = s.z - wz * s.hw + oz
        pos[a + 9] = s.x + wx * s.hw + ox; pos[a + 10] = s.y + h; pos[a + 11] = s.z + wz * s.hw + oz
        col[a] = br; col[a + 1] = br; col[a + 2] = br
        col[a + 3] = br; col[a + 4] = br; col[a + 5] = br
        col[a + 6] = br * 0.55; col[a + 7] = br * 0.55; col[a + 8] = br * 0.55
        col[a + 9] = br * 0.55; col[a + 10] = br * 0.55; col[a + 11] = br * 0.55
    }
    cu.geo.attributes.position.needsUpdate = true
    cu.geo.attributes.color.needsUpdate = true
}

// Race reset: park every section dead beside sprayClear, so the next race's
// first curtain is its first curtain (#10005's pool law, the curtain's twin).
export function curtainClear(cu) {
    for (const s of cu.secs) { s.age = 1e9; s.b = 0 }
    cu.cursor = 0
}

// ---- ribbon wake: the WR64 signature streak -------------------------------------
// Not dots — a stitched white ribbon that trails each hull: a ring buffer of
// stern points turned into a triangle strip that widens and fades as it ages.
// One small mesh per craft, additive, no depth write — phone-cheap.
// ---- handstand landing ring (#3280) -------------------------------------------
// A flat additive ring that expands + fades where a handstand slaps the bay —
// the inverted splash signature. Pooled: makeSplashRings(n), ringFlash picks a
// free one; ringStep ages them. One shared geometry, cheap per-ring material.
export function makeSplashRings(n = 3) {
    const geo = new THREE.RingGeometry(0.62, 0.84, 28)
    const rings = []
    for (let i = 0; i < n; i++) {
        const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
            color: 0xbdf0ff, transparent: true, opacity: 0, side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending, depthWrite: false,
        }))
        mesh.rotation.x = -Math.PI / 2
        mesh.visible = false
        rings.push({ mesh, life: 0 })
    }
    // #10286: the optional colour tints THIS flash only — each ring owns its
    // material, so a tinted pay signature never bleeds into the next flash.
    return { rings, geo, flash: (x, y, z, color) => {
        const r = rings.find((q) => q.life <= 0) || rings[0]
        r.mesh.position.set(x, y, z); r.life = 1; r.mesh.visible = true
        r.mesh.material.color.set(color == null ? 0xbdf0ff : color)
    } }
}
export function ringStep(pool, dt) {
    for (const r of pool.rings) {
        if (r.life <= 0) continue
        r.life = Math.max(0, r.life - dt * 2.1)
        const k = 1 - r.life
        r.mesh.scale.setScalar(1 + k * 5.5)
        r.mesh.material.opacity = 0.55 * r.life * r.life
        if (r.life <= 0) r.mesh.visible = false
    }
}

// #6168 rung 10 — the wake foam shader. Vertex passes the vertex color and the
// world point; fragment carries the per-pixel grain: two octaves of
// world-space value noise advected by uT (the foam drifts aft like real
// bubbles), multiplied into alpha by uGrain — 1 at full quality, 0 under
// ?lite=1 (LITE keeps the surface ride + swell modulation, drops the fragment
// term, so CI's SwiftShader timing is untouched). Deterministic: a hash of the
// world point, no state, no Math.random anywhere downstream.
const WAKE_VERT = `
varying vec4 vColor; varying vec3 vW;
void main() {
    vColor = color;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vW = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
}`
const WAKE_FRAG = `
uniform float uGrain; uniform float uT;
varying vec4 vColor; varying vec3 vW;
float wHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float wNoise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(wHash(i), wHash(i + vec2(1.0, 0.0)), f.x),
               mix(wHash(i + vec2(0.0, 1.0)), wHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
    vec2 flow = vec2(uT * 0.55, -uT * 0.85);
    float g = wNoise(vW.xz * 2.6 + flow) * 0.62 + wNoise(vW.xz * 6.3 - flow * 1.6) * 0.38;
    float grain = mix(1.0, 0.58 + 0.42 * g, uGrain);
    // #8461 scout leg — a COARSE octave under the fine grain. The two fine
    // octaves (2.6 / 6.3 per metre) vanish at chase-cam distance: the trail
    // averaged into one uniform translucent sheet. This third octave runs at
    // ~1.2 m patches — big enough to survive the compression — so the foam
    // keeps bubble texture at the distance the game is actually watched from.
    // Same law as the fine grain: light-adding, uGrain-gated (?lite=1 flat),
    // deterministic world-point hash, never a new blend.
    float coarse = 0.72 + 0.28 * wNoise(vW.xz * 1.15 - flow * 0.45);
    gl_FragColor = vec4(vColor.rgb, vColor.a * grain * mix(1.0, coarse, uGrain));
}`

export function makeWake(n = 44) {
    // #3337 — the FOAM V. SEVEN lanes per section: bright crest LINES at the
    // arms, a shoulder falling off inward, and a calm channel down the middle
    // (what a wake actually looks like: two foam lines, quiet water between),
    // plus #8461's FEATHER lanes: one zero-alpha lane outside each arm, so the
    // crest line falls off into the water instead of ending on the quad's cut
    // edge — at the shallow chase angle that cut edge read as a glass sheet.
    // `seq` hands every point its place in the trail's glint wave at emit
    // time — deterministic (no Math.random downstream), and never renumbered,
    // so the shimmer rides with the water instead of popping when the tail
    // shifts. #9848 bullet 1: the step is 0.55 rad/point, ONE smooth wave
    // along the trail (~11 sections per wavelength). The old 1.31 rad step
    // (times the 3.1 in `tw`) left adjacent sections ~232° apart — per-point
    // white noise that read as a row of bright dots at chase distance.
    const pos = new Float32Array(n * 7 * 3)
    const col = new Float32Array(n * 7 * 4)
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(col, 4))
    const idx = []
    for (let i = 0; i < n - 1; i++) {
        const a = i * 7, b = a + 7
        for (let l = 0; l < 6; l++) idx.push(a + l, b + l, b + l + 1, a + l, b + l + 1, a + l + 1)
    }
    geo.setIndex(idx)
    geo.setDrawRange(0, 0)
    // #6168 rung 10 — the crest ribbon is a ShaderMaterial: per-pixel foam
    // grain (two advected noise octaves) keyed to the world point, instead of
    // flat vertex shading. vertexColors + a vec4 color attribute makes three
    // declare `attribute vec4 color` under USE_COLOR_ALPHA — never re-declare
    // it in the shader. Additive blending + depthWrite:false UNTOUCHED: the
    // grain only takes added light away, never stains (#3337 law intact).
    const mat = new THREE.ShaderMaterial({
        uniforms: { uGrain: { value: 1 }, uT: { value: 0 } },
        vertexColors: true, transparent: true, depthWrite: false,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        vertexShader: WAKE_VERT, fragmentShader: WAKE_FRAG,
    })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.frustumCulled = false
    mesh.renderOrder = 2
    // the disturbed-water GLOW: a wider, faint ribbon under the crests. It
    // used to be a normal-blended DARK strip that stained the bay beside the
    // trail (#3218 tail) — it is additive now, so the wake can only ever ADD
    // light to the water, never take it away.
    const dPos = new Float32Array(n * 2 * 3)
    const dCol = new Float32Array(n * 2 * 4)
    const dGeo = new THREE.BufferGeometry()
    dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3))
    dGeo.setAttribute('color', new THREE.BufferAttribute(dCol, 4))
    const dIdx = []
    for (let k = 0; k < n - 1; k++) {
        const a = k * 2, b = a + 1, c = a + 2, d = a + 3
        dIdx.push(a, c, b, b, c, d)
    }
    dGeo.setIndex(dIdx)
    dGeo.setDrawRange(0, 0)
    const dMat = new THREE.MeshBasicMaterial({
        vertexColors: true, transparent: true, depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending, // #3337 — additive: the wake only adds light
    })
    const dMesh = new THREE.Mesh(dGeo, dMat)
    dMesh.frustumCulled = false
    dMesh.renderOrder = 1
    return { mesh, geo, mat, glowMesh: dMesh, glowGeo: dGeo, glowMat: dMat, pts: [], n, life: 2.4, seq: 0 }
}

// #6168 rung 10 — `fm` is the swell-sampled foam modulation captured at EMIT
// time (wakeFoamMod in water.js): the swell this foam was cut through. Optional,
// default 1 — every pre-rung-10 caller stays byte-identical.
export function wakePush(w, x, y, z, heading, width, fm = 1) {
    // bx/bz: the EMIT stamp. #9848 bullet 1 — the drag sways the section off
    // it from the live sea each step, so the stamp never accumulates drift.
    w.pts.push({ x, y: y + 0.05, z, bx: x, bz: z, heading, width, fm, age: 0, ph: (w.seq++ * 0.55) % 6.283185 })
    if (w.pts.length > w.n) w.pts.shift()
}

// #11917 gap 4 — rider readability: the TAIL. Every spray/wake pool element
// has a life (≤2.4 s), so at chase distance — and in ANY frozen frame after a
// driven leg — nothing is left behind the hull: it reads as a dark blob with a
// beige cap and no memory of its motion. The tail is the element that cannot
// expire: a rope of world-space points whose head pins to the stern each sim
// tick and whose rest move ONLY when stretched past TAIL_SEG. It carries the
// hull's recent path, whips on a pop and eases back after a steer — the
// settle the gap asked for — drawn as one tapered foam ribbon. Pure geometry:
// no texture bake, no sim state read or written here; the physics lives in the
// render loop's own cosmetic layer, exactly like the spray/wake spawns.
export const TAIL_N = 12
export const TAIL_SEG = 0.5

export function makeTail(n = TAIL_N) {
    const geo = new THREE.BufferGeometry()
    const pos = new Float32Array(n * 2 * 3)
    const col = new Float32Array(n * 2 * 3)
    const idx = []
    for (let k = 0; k < n - 1; k++) {
        const a = k * 2
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3))
    geo.setIndex(idx)
    // additive like the wake (#3337): the tail only adds light, a faded tip is
    // a black tip the sea swallows, and there is no sort fight with the foam.
    const mat = new THREE.MeshBasicMaterial({
        vertexColors: true, transparent: true, depthWrite: false,
        side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.frustumCulled = false // world-space points; a bounding sphere would lag the ribbon
    mesh.renderOrder = 1
    mesh.visible = false
    const pts = Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0 }))
    return { mesh, geo, mat, pts, n, ready: false }
}

// One write per sim tick: the ribbon width tapers stern→tip and the colour
// fades on the same curve, so the tip dissolves into the water instead of
// ending on a cut edge. `w0` is the root half-width (the caller flares it on
// the sim's pop/absorb transients), `alpha` the head brightness.
export function tailFrame(t, w0, alpha) {
    const { pts, n, geo } = t
    const pos = geo.attributes.position.array
    const col = geo.attributes.color.array
    for (let k = 0; k < n; k++) {
        const p = pts[k]
        // side vector: horizontal, perpendicular to the local rope direction
        const q = pts[Math.min(n - 1, k + 1)]
        const r = pts[Math.max(0, k - 1)]
        const dx = q.x - r.x, dz = q.z - r.z
        const d = Math.hypot(dx, dz) || 1
        const sx = -dz / d, sz = dx / d
        const u = k / (n - 1)
        const w = (w0 * (1 - u) * (1 - u * 0.55) + 0.02) * 0.5
        const f = Math.pow(1 - u, 1.35) * alpha
        const a = k * 6
        pos[a] = p.x + sx * w; pos[a + 1] = p.y; pos[a + 2] = p.z + sz * w
        pos[a + 3] = p.x - sx * w; pos[a + 4] = p.y; pos[a + 5] = p.z - sz * w
        col[a] = 0.78 * f; col[a + 1] = 0.9 * f; col[a + 2] = 1.0 * f
        col[a + 3] = col[a]; col[a + 4] = col[a + 1]; col[a + 5] = col[a + 2]
    }
    geo.attributes.position.needsUpdate = true
    geo.attributes.color.needsUpdate = true
}

// ---- the moorings: bay scenery inside the bounds (#3159) ----------------------
// A sunny bay is never empty water. Moored sloops and one bell buoy sit inside
// the infield, seeded from the course seed so each bay owns its anchorage and it
// holds still for the whole race. Pure geometry, original shapes — flat-shaded
// silhouettes in the headlands' language, dimmed by rain like the gates.
// The spots live here (not in sim.js) because the sim never sees them: props
// ride the drawn sea, never the ridden rules — no collisions, no gameplay.
export function boatSpots(seed) {
    let s = (seed >>> 0) || 1
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
    const hulls = [0xb2472f, 0x2e6f8e, 0xd9a441]
    const out = []
    for (let i = 0; i < hulls.length; i++) {
        const a = (i / hulls.length) * Math.PI * 2 + rnd() * 1.1
        const k = 0.26 + rnd() * 0.22 // fraction inside the gate ellipse — deep infield
        out.push({
            x: RX * k * Math.cos(a), z: RZ * k * Math.sin(a),
            yaw: rnd() * Math.PI * 2, swing: rnd() * Math.PI * 2,
            hue: hulls[i], bell: false,
        })
    }
    // the bell buoy just inside the ring off the beach — close enough that
    // rounding the first gates carries Kai past within earshot
    out.push({ x: RX * 0.8 * Math.cos(-Math.PI / 2 + 0.55), z: RZ * 0.8 * Math.sin(-Math.PI / 2 + 0.55), yaw: 0, swing: 0, hue: 0x2f6b57, bell: true })
    return out
}

export function makeBoat(hullColor) {
    const g = new THREE.Group()
    const hullMat = new THREE.MeshStandardMaterial({ color: hullColor, roughness: 0.55, flatShading: true })
    const cream = new THREE.MeshStandardMaterial({ color: 0xf1e8d4, roughness: 0.6, flatShading: true })
    const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.7 })
    const hull = new THREE.Mesh(new THREE.SphereGeometry(1.7, 10, 8), hullMat)
    hull.scale.set(0.62, 0.3, 1)
    hull.position.y = 0.12
    g.add(hull)
    const bow = new THREE.Mesh(new THREE.ConeGeometry(1.02, 1.5, 8), hullMat)
    bow.rotation.x = -Math.PI / 2
    bow.scale.set(0.62, 0.42, 1)
    bow.position.set(0, 0.14, 2.1)
    g.add(bow)
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.5, 1.15), cream)
    cabin.position.set(0, 0.48, -0.55)
    g.add(cabin)
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 4.2, 5), wood)
    mast.position.set(0, 2.2, 0.35)
    g.add(mast)
    // slack jib: a tall thin cone squashed to a sail plane — canvas, not taut racing kit
    const sail = new THREE.Mesh(new THREE.ConeGeometry(1.15, 3.4, 3), cream)
    sail.scale.set(0.07, 1, 0.92)
    sail.position.set(0, 2.1, 1.05)
    g.add(sail)
    g.userData.swayer = sail // a loose sail twirls a little at its mooring
    return g
}

export function makeBellBuoy() {
    const g = new THREE.Group()
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.7, 10, 8), new THREE.MeshStandardMaterial({ color: 0x2f6b57, roughness: 0.45, flatShading: true }))
    ball.position.y = 0.1
    g.add(ball)
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 5), new THREE.MeshStandardMaterial({ color: 0xdadfe2, roughness: 0.6 }))
    mast.position.y = 1.35
    g.add(mast)
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), new THREE.MeshStandardMaterial({ color: 0xd8b34a, roughness: 0.25, metalness: 0.75 }))
    bell.position.set(0, 2.0, 0)
    g.add(bell)
    g.userData.bell = bell
    return g
}

// ---- gulls: the anchorage has birds (#3218) -----------------------------------
// A small flock wheels over the moored fleet — flat-shaded near-white shapes
// in the headlands' silhouette language, original geometry. Like the sloops
// they are pure decoration: seeded from the course seed (same bay, same gulls
// for the whole race), never seen by the sim.
export function gullSpots(seed) {
    let s = ((seed >>> 0) || 1) ^ 0x9e3779b9
    const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
    const birds = []
    for (let i = 0; i < 3; i++) {
        birds.push({
            r: 8 + rnd() * 7, y: 5.5 + rnd() * 3.5,
            w: 0.28 + rnd() * 0.14, ph: rnd() * Math.PI * 2,
            flap: 6.0 + rnd() * 2.5, dir: rnd() < 0.5 ? -1 : 1,
        })
    }
    return { cx: RX * 0.12 * (rnd() * 2 - 1), cz: RZ * 0.18 * (rnd() * 2 - 1), birds }
}

export function makeGull() {
    const g = new THREE.Group()
    const mat = new THREE.MeshStandardMaterial({ color: 0xf4f1e8, roughness: 0.6, flatShading: true, side: THREE.DoubleSide })
    const tip = new THREE.MeshStandardMaterial({ color: 0x43484f, roughness: 0.6, flatShading: true, side: THREE.DoubleSide })
    const body = new THREE.Mesh(new THREE.ConeGeometry(0.17, 1.0, 5), mat)
    body.rotation.x = Math.PI / 2 // axis along +Z = the way it flies
    g.add(body)
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 5), mat)
    head.position.z = 0.55
    g.add(head)
    const wingPivot = (side) => {
        const p = new THREE.Group()
        const w = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.32), mat)
        w.rotation.x = -Math.PI / 2 // lay the span flat (XZ)
        w.position.x = side * 0.55
        const t = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.26), tip)
        t.rotation.x = -Math.PI / 2
        t.position.x = side * 1.1
        p.add(w); p.add(t)
        g.add(p)
        return p
    }
    g.userData.wings = [wingPivot(-1), wingPivot(1)]
    return g
}

// one bird frame: wheel an ellipse, bank into the turn, flap with a glide beat
export function gullFrame(g, flock, b, t) {
    const a = b.dir * t * b.w + b.ph
    g.position.set(flock.cx + Math.cos(a) * b.r, b.y + Math.sin(t * 0.8 + b.ph) * 0.7, flock.cz + Math.sin(a) * b.r * 0.72)
    g.rotation.y = Math.atan2(-Math.sin(a) * b.dir, Math.cos(a) * 0.72)
    g.rotation.z = -b.dir * 0.16
    const beat = Math.sin(t * b.flap + b.ph)
    const dihedral = 0.18 + Math.max(0, beat) * 0.22
    const [wl, wr] = g.userData.wings
    wl.rotation.z = -(dihedral - beat * 0.55)
    wr.rotation.z = dihedral - beat * 0.55
}

// #6168 rung 10 — `ctx` is the live sea {t, a, b, fr}: with it, every ribbon
// point RIDES the front-mixed surface at its own x/z (wakeRideY) instead of
// hanging at its emit-time height, and the crest/haze alpha carries the
// emit-time swell modulation (p.fm). Without ctx the pre-rung-10 flat law
// holds byte-identical — that fallback is what the §19 pins and the `wakeride`
// mutant test against.
export function wakeStep(w, dt, storm = 0, budget = 1, ctx = null) {
    // #3349 item 1 — storm headroom. On whitecap water the additive wake
    // clipped to a posterized white slab: white-on-white can only win by
    // HUE, never by brightness. Under storm the crest lines cool toward
    // cyan (the sea is grey), the wide glow ribbon almost steps aside
    // (it carries no shape, only pile-up), and the crest alpha leaves
    // headroom so the V shapes the water instead of saturating it.
    // Additive-only law intact — the wake still never takes light away,
    // it just adds smarter. Geometry (V/spread/shoulder/channel) untouched.
    // #3368 item 3 — the pile-up budget: additive is no cap, so a pack of
    // riders converging on the first gate rides 3 wakes at once. Under a
    // convergence signal the crests and haze step BACK — same law, less
    // light, never a new blend. Default 1 keeps the solo law byte-identical.
    const pts = w.pts
    for (let i = 0; i < pts.length; i++) pts[i].age += dt
    while (pts.length && pts[0].age > w.life) pts.shift()
    const pos = w.geo.attributes.position.array
    const col = w.geo.attributes.color.array
    const dPos = w.glowGeo.attributes.position.array
    const dCol = w.glowGeo.attributes.color.array
    const m = pts.length
    for (let i = 0; i < m; i++) {
        const p = pts[i]
        const t = p.age / w.life
        // foam energy: fresh AND fast. `width` at emit time already carries
        // speed + boost (the cabinet passes 0.55 + speed·0.085 + boost·0.5),
        // so the trail reads how hard the hull was driven.
        // #11917 item 5 — the speed-heat ceiling. At race speed the emit width
        // runs ~1.2-2.5, and the old 0.45 + width·0.30 saturated `hot` at 1.0
        // from width ~1.83 on: every fresh crest sat at the additive clip, and
        // with the near-field cross-section compressed to a band the whole V
        // piled into one pale sheet (the gap's "bright pale triangle"). The
        // slope softens (0.22) and the floor drops (0.40): a hot hull still
        // drags a hotter trail than a slow one (#3342 speed law, ratio ~1.8),
        // but the fresh crest keeps headroom below the clip, so the arms read
        // as foam instead of glare. Foam law, cooling, twinkle, budget and
        // storm headroom untouched — only the heat curve's slope and floor.
        const hot = Math.min(1, 0.40 + p.width * 0.22)
        const foam = (1 - t) * (1 - t) * hot
        const tw = 0.82 + 0.18 * Math.sin(p.ph + p.age * 7.0) // deterministic glint — one coherent wave travelling AFT down the trail (#9848: the phase step is smooth now, so sections shear together instead of speckling into dots)
        // hue cools as the bubbles die: crests leave the stern white foam and
        // end cyan against the bay (flat white read as paint; fading reads as
        // water). b stays hot — cyan is the sink, never a muddy grey.
        const r = 0.95 - 0.40 * t - storm * 0.28, g = 0.98 - 0.16 * t - storm * 0.06, bb = 1.0
        // the V arms spread with age; the fresh end stays narrow and hot
        // #11917 item 5 — the V opens at birth. The old 0.22 birth width put
        // the fresh cross-section at ~0.6 m across: at the shallow chase angle
        // the seven lanes compressed into one band and the crest lines never
        // resolved into two arms (the gap's triangle). Birth 0.30 / growth 0.70
        // widens the near field ~35% so the arms and the dark channel between
        // them separate on screen from the stern aft; the spread law still
        // holds with room (#3342: arms wider at ~0.9 s than at birth, ratio
        // ~2.4 vs the 1.8 floor), and the pinned spray offset (width·0.24)
        // now rides the arms' inner shoulder — the droplet stream still knits
        // to the V, it just runs inside the crest line instead of on it.
        const hw = p.width * (0.30 + 0.70 * t)
        const px = Math.cos(p.heading), pz = -Math.sin(p.heading)
        // #6168 rung 10 — ride the swell: the surface height at THIS point now,
        // not the height it was emitted at. Troughs pool the line (fm > 1),
        // crests stretch it thin (fm < 1) — the foam samples the sea it cut.
        // #9848 bullet 1 — DRAG: the section is resampled against the ridden
        // table as a RENDER offset: the centreline snakes as the foam dies
        // (one coherent wave along the trail — the glint's own smooth phase —
        // amplitude growing with age and the storm blend), while the ride
        // above keeps sampling the surface at the emit stamp the pin holds.
        // No-ctx law untouched: the flat fallback stays byte-identical.
        let swx = 0, swz = 0
        if (ctx) {
            const sw = 0.26 * t * (0.7 + 0.5 * storm) * Math.sin(p.ph + p.age * 1.9)
            swx = px * sw; swz = pz * sw
        }
        const ride = ctx ? wakeRideY(p.x, p.z, ctx.t, ctx.a, ctx.b, frontW(p.x, p.z, ctx.fr)) : p.y
        const ea = foam * tw * 0.70 * (1 - storm * 0.38) * budget * p.fm // crest-line alpha (the bright V arms); storm keeps headroom (#3349), convergence steps back (#3368), the swell it was cut through modulates (#6168 rung 10)
        const j = i * 7
        // #3342 crest emphasis: the shoulder falls off HARDER (0.34→0.22) and
        // the channel goes quieter (0.10→0.07) — at the shallow chase angle the
        // cross-section compresses to pixels, and a 0.34 shoulder filled the gap
        // between the arms into one band. Thin hot arms + dark centre resolve.
        // #8461 scout leg — the FEATHER: one zero-alpha lane outside each arm.
        // The arms used to end on the ribbon's cut edge, and at chase distance
        // the whole compressed V read as one translucent glass sheet with hard
        // borders; a zero lane outside the crest line lets the foam fall off
        // into the water the way real bubbles thin out. Crest/shoulder/channel
        // ratios above are UNTOUCHED — the feather only softens the border.
        const lanes = [[-hw * 1.3, 0], [-hw, ea], [-hw * 0.68, ea * 0.22], [0, ea * 0.07], [hw * 0.68, ea * 0.22], [hw, ea], [hw * 1.3, 0]]
        for (let l = 0; l < 7; l++) {
            const o = lanes[l][0]
            pos[(j + l) * 3] = p.x + px * o + swx; pos[(j + l) * 3 + 1] = ride; pos[(j + l) * 3 + 2] = p.z + pz * o + swz
            col[(j + l) * 4] = l === 3 ? r * 0.94 : r
            col[(j + l) * 4 + 1] = l === 3 ? g * 0.98 : g
            col[(j + l) * 4 + 2] = bb
            col[(j + l) * 4 + 3] = lanes[l][1]
        }
        // additive disturbed-water glow: a slightly wider, faint cyan haze under
        // the arms — restrained so the V lines stay the read. Strictly
        // light-adding: the darkening-strip artifact is gone (#3337).
        const dw = hw * 1.18
        // #11917 item 5 — the haze steps back. The glow ribbon "carries no
        // shape, only pile-up" (#3349): at speed its foam-scaled alpha filled
        // the channel between the arms and lifted the whole V toward one pale
        // sheet. 0.05 → 0.035 keeps the disturbed-water glow (storm dim,
        // budget step-back and the swell modulation all byte-identical in
        // structure) but leaves the crest lines as the read.
        const ga = foam * tw * 0.035 * (1 - storm * 0.7) * budget * p.fm // the haze rides out at full storm — on whitecaps it is only pile-up (#3349), and it steps back too under convergence (#3368); the swell modulates the pile-up too (#6168)
        const dy = ride - 0.02
        const q = i * 2
        dPos[q * 3] = p.x + px * dw; dPos[q * 3 + 1] = dy; dPos[q * 3 + 2] = p.z + pz * dw
        dPos[(q + 1) * 3] = p.x - px * dw; dPos[(q + 1) * 3 + 1] = dy; dPos[(q + 1) * 3 + 2] = p.z - pz * dw
        dCol[q * 4] = 0.40; dCol[q * 4 + 1] = 0.66; dCol[q * 4 + 2] = 0.85; dCol[q * 4 + 3] = ga
        dCol[(q + 1) * 4] = 0.40; dCol[(q + 1) * 4 + 1] = 0.66; dCol[(q + 1) * 4 + 2] = 0.85; dCol[(q + 1) * 4 + 3] = ga
    }
    if (ctx) w.mat.uniforms.uT.value = ctx.t // the grain drifts with world time
    w.geo.setDrawRange(0, m >= 2 ? (m - 1) * 36 : 0)
    w.geo.attributes.position.needsUpdate = true
    w.geo.attributes.color.needsUpdate = true
    w.glowGeo.setDrawRange(0, m >= 2 ? (m - 1) * 6 : 0)
    w.glowGeo.attributes.position.needsUpdate = true
    w.glowGeo.attributes.color.needsUpdate = true
}
// #5558 art pass — a bare PointsMaterial has no map, and a map-less point
// rasterises as an axis-aligned SQUARE sprite: the storm sky filled with white
// confetti instead of falling water. The drop now bakes one 64x64 canvas — a
// thin vertical needle from the pinned RAIN_STREAK_STOPS profile — so every
// sprite reads as a streak. Still one Points draw, still pooled, still
// depthWrite off: the phone budget is untouched, only the pixels inside each
// sprite changed. The stops are exported pure data (same rule as SPRAY_LOBES)
// so tidalcheck can pin the profile off-DOM.
export const RAIN_STREAK_STOPS = [
    [0.0, 0.0], [0.30, 0.42], [0.5, 0.95], [0.70, 0.42], [1.0, 0.0],
]

const rainSprite = () => {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const g = c.getContext('2d')
    // the gradient runs along the fall axis (sprite V); the horizontal scale
    // collapses the radial falloff into a needle, not a ribbon
    g.translate(32, 32)
    g.scale(0.17, 1)
    const grad = g.createRadialGradient(0, 0, 1, 0, 0, 31)
    for (const [p, a] of RAIN_STREAK_STOPS) grad.addColorStop(p, `rgba(255,255,255,${a})`)
    g.fillStyle = grad
    g.beginPath()
    g.arc(0, 0, 31, 0, Math.PI * 2)
    g.fill()
    return new THREE.CanvasTexture(c)
}

export function makeRain(n = 420) {
    const pos = new Float32Array(n * 3)
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const mat = new THREE.PointsMaterial({
        color: 0xbfd4e4, size: 0.5, map: rainSprite(), transparent: true, opacity: 0.55, depthWrite: false,
    })
    const pts = new THREE.Points(geo, mat)
    pts.frustumCulled = false
    for (let i = 0; i < n; i++) pos[i * 3 + 1] = -60 // park dead drops well below
    const vel = new Float32Array(n * 3)
    const life = new Float32Array(n)
    return { pts, geo, mat, pos, vel, life, n, cursor: 0 }
}

export function rainSpawn(r, cx, cy, cz, count) {
    for (let k = 0; k < count; k++) {
        const i = r.cursor; r.cursor = (r.cursor + 1) % r.n
        r.pos[i * 3] = cx + (Math.random() - 0.5) * 34
        r.pos[i * 3 + 1] = cy + 6 + Math.random() * 8
        r.pos[i * 3 + 2] = cz + (Math.random() - 0.5) * 34
        r.vel[i * 3] = -1.6 + (Math.random() - 0.5) // wind-slanted
        r.vel[i * 3 + 1] = -13 - Math.random() * 4
        r.vel[i * 3 + 2] = (Math.random() - 0.5) * 2
        r.life[i] = 1.1
    }
}

export function rainStep(r, dt) {
    for (let i = 0; i < r.n; i++) {
        if (r.life[i] <= 0) continue
        r.life[i] -= dt
        if (r.life[i] <= 0) { r.pos[i * 3 + 1] = -60; continue }
        r.pos[i * 3] += r.vel[i * 3] * dt
        r.pos[i * 3 + 1] += r.vel[i * 3 + 1] * dt
        r.pos[i * 3 + 2] += r.vel[i * 3 + 2] * dt
    }
    r.geo.attributes.position.needsUpdate = true
}

// ---- lights ---------------------------------------------------------------------
export function makeLights() {
    const sun = new THREE.DirectionalLight(0xfff3d8, 2.0)
    sun.position.copy(SUN_DIR).multiplyScalar(100)
    const hemi = new THREE.HemisphereLight(0xbfd9ec, 0x0e4a5a, 1.0)
    return [sun, hemi]
}
