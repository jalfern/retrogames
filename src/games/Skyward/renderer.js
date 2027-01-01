// SKYWARD — three.js world. MODERN bar, phone discipline: one 1800 m Gerstner
// sea (the SAME wave table the sim rides, emitted by world.waterGLSL()), a
// gradient sky with sun glitter, vertex-coloured terrain sand→grass→rock→snow
// with procedural grain (#5426),
// billboard cumuli (one per thermal), a rain-shaft storm cell with lightning,
// procedural craft, ring gates, marker beacons, and a chase-cam with FOV kick.
// No shadow maps, pixel ratio capped at 2, single-pass forward — the frame
// budget the SHORE demo never held.

import * as THREE from 'three'
import { sockChain, dustFlow } from './sim.js'
import { scuffTell } from './sim.js'
import { PILOT_COLORS, PILOT_NAMES, PILOT_CSS } from './net.js' // #3429 — seat identity for remote hulls

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const lerp = (a, b, t) => a + (b - a) * t

function softSprite(inner = 'rgba(255,255,255,0.95)') {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const x = c.getContext('2d')
    const g = x.createRadialGradient(32, 32, 4, 32, 32, 30)
    g.addColorStop(0, inner)
    g.addColorStop(1, 'rgba(255,255,255,0)')
    x.fillStyle = g
    x.fillRect(0, 0, 64, 64)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
}

// ── rain streak (#13215 gap 2): the storm shaft's THREE.Points had no map, so
// every drop rendered as an axis-aligned square — inside the cell the shaft
// read as confetti, not weather. This canvas draws ONE falling streak: bright
// head on top, feathered tail below (the sim drops straight down, so the blur
// points up), soft edges so overlapping drops blend into a shaft instead of
// stacking hard pixels. Art only — the sim never sees a sprite.
function rainStreakSprite() {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const x = c.getContext('2d')
    x.lineCap = 'round'
    x.strokeStyle = 'rgba(255,255,255,0.16)' // outer glow, widest + faintest
    x.lineWidth = 9
    x.beginPath(); x.moveTo(32, 10); x.lineTo(32, 50); x.stroke()
    x.strokeStyle = 'rgba(255,255,255,0.38)' // mid feather
    x.lineWidth = 5
    x.beginPath(); x.moveTo(32, 8); x.lineTo(32, 55); x.stroke()
    const g = x.createLinearGradient(0, 4, 0, 60) // bright core, head→tail fade
    g.addColorStop(0, 'rgba(255,255,255,0.95)')
    g.addColorStop(0.45, 'rgba(255,255,255,0.6)')
    g.addColorStop(1, 'rgba(255,255,255,0)')
    x.strokeStyle = g
    x.lineWidth = 2.5
    x.beginPath(); x.moveTo(32, 5); x.lineTo(32, 59); x.stroke()
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
}

// ── cumulus billboards (#13215 rung-7 pass): the old single radial-gradient
// puff read as lens smudges in every sky frame — one soft blob carries no
// cloud structure. These canvases build a cumulus silhouette from overlapping
// lobes with solid cores and a thin feather (lobes read as lobes, not one
// gradient), cut a flat base, then shade INSIDE the silhouette (source-atop):
// white crown, blue-grey underside. Four deterministic variants; the caller
// picks by position so neighbours never repeat. Art only — the sim never sees
// a sprite.
function cumulusSprite(variant) {
    const W = 256, H = 136
    const c = document.createElement('canvas')
    c.width = W; c.height = H
    const x = c.getContext('2d')
    const hash = (n) => ((Math.sin((n + variant * 37.7) * 127.1) * 43758.5453) % 1 + 1) % 1
    const base = H * 0.80
    const lobes = []
    for (let i = 0; i < 5; i++) {
        const t = i / 4
        lobes.push({ cx: W * (0.16 + 0.68 * t) + (hash(i) - 0.5) * 14, cy: base - H * 0.10 - hash(i + 9) * H * 0.05, r: H * (0.16 + hash(i + 3) * 0.07) })
    }
    for (let i = 0; i < 3; i++) {
        lobes.push({ cx: W * (0.3 + 0.2 * i) + (hash(i + 21) - 0.5) * 18, cy: base - H * (0.26 + hash(i + 25) * 0.10), r: H * (0.20 + hash(i + 29) * 0.09) })
    }
    lobes.push({ cx: W * 0.52 + (hash(31) - 0.5) * 12, cy: base - H * (0.42 + hash(33) * 0.08), r: H * (0.17 + hash(35) * 0.07) })
    for (const l of lobes) {
        const g = x.createRadialGradient(l.cx, l.cy, l.r * 0.55, l.cx, l.cy, l.r)
        g.addColorStop(0, 'rgba(255,255,255,1)')
        g.addColorStop(0.8, 'rgba(255,255,255,0.95)')
        g.addColorStop(1, 'rgba(255,255,255,0)')
        x.fillStyle = g
        x.beginPath(); x.arc(l.cx, l.cy, l.r, 0, Math.PI * 2); x.fill()
    }
    // flat base: a soft cut under the base line, the cumulus signature
    x.globalCompositeOperation = 'destination-out'
    const cut = x.createLinearGradient(0, base - 4, 0, base + 6)
    cut.addColorStop(0, 'rgba(0,0,0,0)')
    cut.addColorStop(1, 'rgba(0,0,0,1)')
    x.fillStyle = cut
    x.fillRect(0, base - 4, W, H - base + 4)
    // shade + crown inside the silhouette only
    x.globalCompositeOperation = 'source-atop'
    const sh = x.createLinearGradient(0, H * 0.30, 0, base)
    sh.addColorStop(0, 'rgba(255,255,255,0)')
    sh.addColorStop(0.55, 'rgba(196,208,224,0.35)')
    sh.addColorStop(1, 'rgba(148,164,186,0.75)')
    x.fillStyle = sh
    x.fillRect(0, 0, W, H)
    const cr = x.createLinearGradient(0, 0, 0, H * 0.45)
    cr.addColorStop(0, 'rgba(255,252,244,0.9)')
    cr.addColorStop(1, 'rgba(255,255,255,0)')
    x.fillStyle = cr
    x.fillRect(0, 0, W, H)
    x.globalCompositeOperation = 'source-over'
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
}
let cumulusVariants = null
function cumulusSprites() {
    if (!cumulusVariants) cumulusVariants = [0, 1, 2, 3].map(cumulusSprite)
    return cumulusVariants
}

function labelSprite(text, color = '#ffffff') {
    const c = document.createElement('canvas')
    c.width = 320
    c.height = 72
    const x = c.getContext('2d')
    x.font = 'bold 40px ui-monospace, Menlo, monospace'
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.shadowColor = 'rgba(0,0,0,.65)'
    x.shadowBlur = 8
    x.fillStyle = color
    x.fillText(text, 160, 38)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
}

// #3310 — the zone numbers, painted flat on the asphalt so a first-timer
// learns 150/300/450/700 mid-air instead of only from the banner.
function runwayNumber(text) {
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 160
    const x = c.getContext('2d')
    x.font = 'bold 112px ui-monospace, Menlo, monospace'
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.lineWidth = 12
    x.strokeStyle = 'rgba(10,12,16,.85)'
    x.strokeText(text, 128, 84)
    x.fillStyle = '#f2f4f5'
    x.fillText(text, 128, 84)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
}

function bullseyeTexture() {
    const c = document.createElement('canvas')
    c.width = c.height = 128
    const x = c.getContext('2d')
    const bands = ['#e63b3b', '#ffffff', '#e63b3b', '#ffffff', '#e63b3b']
    for (let i = 0; i < bands.length; i++) {
        x.fillStyle = bands[i]
        x.beginPath()
        x.arc(64, 64, 62 - i * 12, 0, Math.PI * 2)
        x.fill()
    }
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
}

export function createSkywardGL(canvas, opts = {}) {
    const lite = !!opts.lite
    const world = opts.world
    const renderer = new THREE.WebGLRenderer({
        canvas, antialias: !lite, alpha: false, powerPreference: 'high-performance',
        preserveDrawingBuffer: !!import.meta.env.DEV,
    })
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.setPixelRatio(lite ? 1 : Math.min(window.devicePixelRatio || 1, 2))

    const scene = new THREE.Scene()
    scene.fog = new THREE.Fog(0xbfdcec, 600, 2100)
    const camera = new THREE.PerspectiveCamera(62, 1, 0.5, 3400)
    scene.add(camera)

    const hemi = new THREE.HemisphereLight(0xdff1ff, 0x3f5d4a, 1.1)
    scene.add(hemi)
    const sun = new THREE.DirectionalLight(0xfff3dc, 1.35)
    sun.position.set(-180, 260, 120)
    scene.add(sun)
    const sunDir = sun.position.clone().normalize()

    // ── sky: gradient dome + sun glow, dimmed by the storm, flashed by it ──
    const skyMat = new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false,
        uniforms: { uSun: { value: sunDir }, uFlash: { value: 0 }, uStormDir: { value: new THREE.Vector3(0.86, 0.34, -0.06) }, uCam: { value: new THREE.Vector3(0, 60, 520) } },
        vertexShader: `varying vec3 vP; varying vec3 vW; void main(){ vP = normalize(position); vW = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `
varying vec3 vP; varying vec3 vW; uniform vec3 uSun; uniform float uFlash; uniform vec3 uStormDir; uniform vec3 uCam;
void main(){
    float h = clamp(vP.y * 1.15 + 0.06, 0.0, 1.0);
    vec3 zen = mix(vec3(0.16,0.38,0.66), vec3(0.24,0.52,0.84), h);
    vec3 col = mix(vec3(0.80,0.90,0.95), zen, smoothstep(0.0,0.42,h));
    float s = max(dot(normalize(vP), uSun), 0.0);
    col += vec3(1.0,0.92,0.72) * pow(s, 220.0) * 1.6;
    col += vec3(1.0,0.85,0.6) * pow(s, 10.0) * 0.16;
    // #3272 item 3: dim toward where the CELL is (uStormDir = camera→deck),
    // camera-relative so the darkening sits behind the painted clouds at any
    // point on the course — the old fixed east vector lagged the ±64 m drift.
    float storm = smoothstep(0.35, 0.9, dot(normalize(uStormDir), normalize(vW - uCam)));
    col = mix(col, vec3(0.30,0.33,0.38), storm * 0.55);
    col += vec3(0.85,0.9,1.0) * uFlash * storm;
    gl_FragColor = vec4(col, 1.0);
}`,
    })
    scene.add(new THREE.Mesh(new THREE.SphereGeometry(2400, 24, 16), skyMat))

    // ── sea: the sim's Gerstner table, displaced in the vertex shader ──────
    // #11952 — finer grid: at 11.6 m cells the 24 m swell undersampled into a
    // checker weave across the open sea; 6.5 m cells carry it as chop. The lite
    // path (phones, ?lite=1) stays at 110 — phone discipline, one sea.
    const seaGeo = new THREE.PlaneGeometry(2200, 2200, lite ? 110 : 340, lite ? 110 : 340)
    seaGeo.rotateX(-Math.PI / 2)
    // #12171 gap 1 — the sea must never visibly end. The plane still ends,
    // but it now rides with the camera (snapSea below), so shore can't be a
    // per-vertex attribute: the same vertex has to read the shore of wherever
    // it stands in the world. Bake the shore field once into a 512² R8
    // texture over [-512, 512]² at 2 m/texel — the island's reach is ~±400 m
    // and terrainHeight falls to the -8 sea floor beyond, so the clamp-to-edge
    // border texels are honest deep water.
    // 0 = open deep water (terrain ≈ -8, damp ≈ 1), 1 = the coast
    // shelf (terrain ≈ 3.2 → damp → 0.25, matching the sim's 0.3).
    // The old formula had the sign flipped: deep water read 1.0,
    // which pinned vShore=1 across the whole open sea and made the
    // lace/foam bands fire full-width and crests impossible. (#4159)
    const SHORE_EXTENT = 512
    const SHORE_N = 512 // texels per axis → 2 m per texel across [-512, 512]²
    const shoreData = new Uint8Array(SHORE_N * SHORE_N)
    for (let iz = 0; iz < SHORE_N; iz++) {
        const z = -SHORE_EXTENT + (iz + 0.5) * ((2 * SHORE_EXTENT) / SHORE_N)
        for (let ix = 0; ix < SHORE_N; ix++) {
            const x = -SHORE_EXTENT + (ix + 0.5) * ((2 * SHORE_EXTENT) / SHORE_N)
            const t = world.terrainHeight(x, z)
            shoreData[iz * SHORE_N + ix] = Math.round(clamp((t + 8) / 11.2, 0, 1) * 255)
        }
    }
    const shoreTex = new THREE.DataTexture(shoreData, SHORE_N, SHORE_N, THREE.RedFormat)
    shoreTex.magFilter = THREE.LinearFilter
    shoreTex.minFilter = THREE.LinearFilter
    shoreTex.wrapS = THREE.ClampToEdgeWrapping
    shoreTex.wrapT = THREE.ClampToEdgeWrapping
    shoreTex.needsUpdate = true
    const seaMat = new THREE.ShaderMaterial({
        uniforms: {
            uTime: { value: 0 }, uSun: { value: sunDir }, uCam: { value: new THREE.Vector3() },
            // #12171 gap 1 — the plane's world-space origin (rides the camera,
            // 1 m quantized) and the shore field it samples at world coords.
            uOrigin: { value: new THREE.Vector2() }, uShoreMap: { value: shoreTex },
        },
        vertexShader: `
${world.waterGLSL()}
uniform float uTime;
uniform vec2 uOrigin;
uniform sampler2D uShoreMap;
varying vec3 vW; varying float vH; varying float vShore; varying vec3 vN;
void main(){
    // #12171 gap 1 — position.xz is the local lattice; the true world coord
    // is position.xz + uOrigin. Waves and shore read at WORLD coords, so the
    // swell stays world-locked and the coast lace stays welded to the coast
    // wherever the camera flies — only the lattice slides under a still sea.
    vec2 wp = position.xz + uOrigin;
    float shore = texture2D(uShoreMap, (wp + 512.0) / 1024.0).r;
    float h; float sx; float sz;
    float damp = 1.0 - shore * 0.75;
    waveSum(wp, damp, uTime, h, sx, sz);
    vec3 p = vec3(position.x, h, position.z);
    vN = normalize(vec3(-sx, 1.0, -sz));
    vW = vec3(wp.x, h, wp.y); vH = h; vShore = shore;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`,
        fragmentShader: `
varying vec3 vW; varying float vH; varying float vShore; varying vec3 vN;
uniform vec3 uSun; uniform vec3 uCam; uniform float uTime;
// deterministic value noise (sin-hash, no RNG): bilinear over a unit lattice.
float vnoise(vec2 p){
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453);
    float b = fract(sin(dot(i + vec2(1.0, 0.0), vec2(127.1, 311.7))) * 43758.5453);
    float c = fract(sin(dot(i + vec2(0.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
    float d = fract(sin(dot(i + vec2(1.0, 1.0), vec2(127.1, 311.7))) * 43758.5453);
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
void main(){
    vec3 v = normalize(uCam - vW);
    // #7049 — swell texture: fresnel and specular rode the coarse Gerstner
    // vertex normals (11.6 m cells), so shading patched at wave scale and the
    // open sea read as leopard-spot blobs. Two drifting noise octaves perturb
    // the normal at metre scale: shading and glitter now break into swell
    // texture instead of blotches. Fragment-only — displacement is untouched.
    float n1 = vnoise(vW.xz * 0.35 + vec2(uTime * 0.16, uTime * 0.11));
    float n2 = vnoise(vW.xz * 1.10 - vec2(uTime * 0.22, uTime * 0.17));
    vec3 nN = normalize(vN + vec3((n1 - 0.5) * 0.34 + (n2 - 0.5) * 0.20, 0.0,
                                  (n2 - 0.5) * 0.34 + (n1 - 0.5) * 0.20));
    float fres = pow(1.0 - max(dot(nN, v), 0.0), 4.0);
    vec3 deep = vec3(0.035, 0.22, 0.38);
    vec3 mid = vec3(0.06, 0.45, 0.56);
    vec3 shal = vec3(0.20, 0.72, 0.72);
    vec3 col = mix(mix(deep, mid, smoothstep(0.0,0.5,fres)), shal, vShore);
    // grazing-angle sky reflection: shallow water takes the sky's colour, so
    // the horizon band melts into the sky instead of ending on a hard teal line
    col = mix(col, vec3(0.62, 0.78, 0.90), fres * 0.30);
    // #8654 — swell-scale tone: the sea had colour but no light ON its waves,
    // so every face read the same teal and the largest mass in the frame came
    // out as a tiled texture. Wave faces tilted to the sun now carry it,
    // troughs sit deep, crests catch sky light, and a fine chop octave breaks
    // the remainder. Fragment-only: the Gerstner table (and the sim's wave
    // skim, which reads the same constants on the CPU) is untouched.
    vec3 tN = normalize(vN + vec3((n1 - 0.5) * 1.1, 0.0, (n2 - 0.5) * 1.1));
    float slope = dot(tN, uSun);
    float tone = 0.84 + 0.26 * smoothstep(-0.2, 1.3, slope);
    tone *= 0.88 + 0.26 * smoothstep(-1.1, 1.5, vH);
    tone *= 0.94 + 0.12 * vnoise(vW.xz * 2.3 + vec2(uTime * 0.28, uTime * 0.21));
    // #11952 — swell groups: four pure plane waves shade as one regular lattice,
    // so the bands ran full-width and the sea read woven. A slow two-octave
    // envelope at ~160 m / ~60 m patches breathes the tone, so trains gather
    // into groups and scatter the way real swell does. Fragment-only; the
    // Gerstner table and the sim's wave skim are untouched.
    float grp = vnoise(vW.xz * 0.0062 + vec2(uTime * 0.011, uTime * 0.007));
    float grp2 = vnoise(vW.xz * 0.017 - vec2(uTime * 0.013, uTime * 0.009));
    tone *= 0.80 + 0.40 * grp + 0.14 * (grp2 - 0.5);
    col *= tone;
    // sun glitter rides the perturbed normal and shimmers with the fine octave
    vec3 r = reflect(-uSun, nN);
    float spec = pow(max(dot(r, v), 0.0), 120.0);
    float glint = clamp(0.55 + 0.9 * n2 + 0.5 * sin(vW.x * 0.7 + uTime * 3.0), 0.0, 1.4);
    col += vec3(1.0,0.95,0.8) * spec * glint;
    // #9674 gap 3 — crest light that travels: the pow-120 lobe lit only the
    // mirror path, so at cruise height the swell outside the glitter read as
    // flat teal (the #8654 tone rode the horizon, not the frame). A broad
    // sheen lobe scatters sun scatter around the path, and sunward-tilted
    // crest faces catch a cool diffuse kiss scaled by wave height — light ON
    // the water, not one stripe of it. Fragment-only; the Gerstner table and
    // the sim's wave skim are untouched.
    float sheen = pow(max(dot(r, v), 0.0), 14.0);
    col += vec3(1.0, 0.95, 0.80) * sheen * (0.10 + 0.14 * n1);
    float kiss = max(dot(tN, uSun), 0.0);
    col += vec3(0.72, 0.86, 0.94) * kiss * kiss * smoothstep(-0.6, 3.0, vH) * 0.24;
    // whitecaps (#4159): a bare crest threshold painted every row full-width —
    // comb-stripes that read as geometry, not weather. Crests now pass a raised
    // band AND break into drifting patches: fine-scale value noise carved
    // through the band, so each crest is a run of blobs, never a straight line.
    // Foam stays blue-white (not flat white) with fine-scale grain.
    float clumps = clamp(vnoise(vW.xz * 0.09 + vec2(uTime * 0.02, uTime * 0.013)) * 2.6 - 1.3, 0.0, 1.0);
    float crest = smoothstep(4.0, 4.9, vH) * (1.0 - vShore) * clumps * (0.30 + 0.70 * grp2);
    // #7049 — shore lace: was a ~100 m sine comb gated on the whole offshore
    // shelf, so it streaked white bands into open water. Now gated to the true
    // coast (smoothstep on vShore), narrower bands, carved by fine noise —
    // surf hugging the beach, not comb lines over the sea.
    float laceBand = smoothstep(0.45, 0.20, abs(sin(vW.x * 0.13 + vW.z * 0.11 - uTime * 1.1)));
    float lace = smoothstep(0.62, 0.95, vShore) * laceBand * (0.35 + 0.65 * vnoise(vW.xz * 0.30 + vec2(uTime * 0.35, 0.0)));
    vec3 foam = vec3(0.90, 0.95, 0.98) * (0.64 + 0.36 * vnoise(vW.xz * 0.55));
    col = mix(col, foam, clamp(crest + lace, 0.0, 1.0));
    // #11952 — aerial perspective: the sea held full-saturation teal to the
    // horizon, so the far field read as a printed plane and its weave never
    // softened with distance. Melt it into the same sky-band colour the
    // fresnel melt already uses, so the horizon breathes instead of tiling.
    float haze = smoothstep(240.0, 1500.0, length(uCam - vW));
    col = mix(col, vec3(0.62, 0.78, 0.90), haze * 0.88);
    gl_FragColor = vec4(col, 1.0);
}`,
    })
    const sea = new THREE.Mesh(seaGeo, seaMat)
    sea.position.y = 0
    scene.add(sea)
    // #12171 gap 1 — the sea follows the camera, 1 m quantized so float
    // precision stays exact; waveSum() runs at world coords (uOrigin), so the
    // surface never slides — only the lattice moves under a still sea. Call
    // after the chase/orbit camera move, before the draw (both passes).
    const snapSea = () => {
        sea.position.x = Math.round(camera.position.x)
        sea.position.z = Math.round(camera.position.z)
        seaMat.uniforms.uOrigin.value.set(sea.position.x, sea.position.z)
    }

    // ── terrain: the island, vertex-coloured ────────────────────────────────
    // Surface grain (#5426): the old bake was flat fills with clean contour
    // band edges — smooth brown cones, blurry green washes. Two layers fix it
    // without touching the sim (world.terrainHeight stays the truth):
    //   1. CPU value-noise mottles the vertex colours (~18 m patches, ~1.7 m
    //      speckle) and wobbles every band threshold, so no biome edge is a
    //      clean height contour any more;
    //   2. a tileable fbm grain CanvasTexture multiplies the vertex colour,
    //      giving metre-scale grain on grass, rock and sand alike.
    const vhash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s) }
    function vnoise2(x, z) {
        const i = Math.floor(x), j = Math.floor(z)
        const fx = x - i, fz = z - j
        const sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz)
        const a = vhash(i, j), b = vhash(i + 1, j), c = vhash(i, j + 1), d = vhash(i + 1, j + 1)
        return lerp(lerp(a, b, sx), lerp(c, d, sx), sz)
    }
    const fbm2 = (x, z) => vnoise2(x, z) * 0.55 + vnoise2(x * 2.3 + 11.7, z * 2.3 + 5.1) * 0.3 + vnoise2(x * 5.1 + 3.3, z * 5.1 + 9.2) * 0.15
    const TER_N = lite ? 96 : 132
    const terGeo = new THREE.PlaneGeometry(760, 760, TER_N, TER_N)
    terGeo.rotateX(-Math.PI / 2)
    {
        const pos = terGeo.attributes.position
        const col = new Float32Array(pos.count * 3)
        const c = new THREE.Color()
        const SAND = new THREE.Color(0xe9d9a6), ROCK = new THREE.Color(0x8b7f6d), SNOW = new THREE.Color(0xf1f3f5)
        // #8425 — hue macros: the old mottle was luminance-only, so gentle and
        // mid slopes read as one green wash at chase distance (the grain
        // texture mipmaps to neutral out there). These four sit inside the
        // existing band palette: dry meadow between grass and sand, lush
        // hollow green under it, cool scree and warm ochre around the rock.
        const DRY = new THREE.Color(0x9aa63e), LUSH = new THREE.Color(0x35682f)
        const SCREE = new THREE.Color(0x6f6b64), OCHRE = new THREE.Color(0xa08c58)
        // #9674 — regional pair for the grass band (see the macro block below):
        // warm olive and cool seaweed, same palette family as DRY/LUSH.
        const OLIVE = new THREE.Color(0x7a7d35), SEAWEED = new THREE.Color(0x3d7a5e)
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i)
            const z = pos.getZ(i) - 40
            // Deep ocean sits at its real floor depth (-8), well under the
            // sea's wave troughs (≈ -5.7 in open water) — clamping the floor
            // shallower than that (the old -1.8) leaves sand poking out of
            // wave troughs as scattered beige bars.
            const h = Math.max(world.terrainHeight(x, z), -8)
            pos.setY(i, h)
            pos.setZ(i, z)
            // #5426 — band wobble: ±1.6 m of noise on every threshold turns the
            // contour-clean biome edges into ragged ecotones (sand tongues up
            // the gullies, rock fingers down the flanks).
            const wob = (fbm2(x * 0.05, z * 0.05) - 0.5) * 3.2
            const hb = h + wob * (h > -1 ? 1 : 0) // keep the sea floor band honest
            if (hb < 0.6) c.setHex(0xe9d9a6)
            else if (hb < 9) c.setHex(0x5f9a4f).lerp(SAND, 1 - (hb - 0.6) / 8.4)
            else if (hb < 52) c.setHex(0x58843f).lerp(ROCK, (hb - 9) / 43)
            else if (hb < 82) c.setHex(0x8b7f6d)
            else c.setHex(0x8b7f6d).lerp(SNOW, clamp((hb - 82) / 18, 0, 1))
            // #8375 — slope-aware rock: the height bands alone leave every
            // steep face and ridge flank grass-green, so the isle reads as
            // untextured clay at a glance. Sample the height field on a 3 m
            // cross and let steep ground above the tide line carry rock at
            // ANY height (a cliff is rock whatever its altitude); snowfields
            // keep their own law. Texture-only: same vertex colors, no new
            // meshes, one boot-time cost.
            const e = 3
            const gx = (world.terrainHeight(x + e, z) - world.terrainHeight(x - e, z)) / (2 * e)
            const gz = (world.terrainHeight(x, z + e) - world.terrainHeight(x, z - e)) / (2 * e)
            const slopeRock = hb > 0.6 ? clamp((Math.hypot(gx, gz) - 0.5) / 0.8, 0, 1) * (hb < 82 ? 0.85 : 0.3) : 0
            if (slopeRock > 0) c.lerp(ROCK, slopeRock)
            // #8425 — hue macro: two ~45 m / ~29 m noise fields shift band HUE
            // inside the palette — dry meadow patches and lush hollows on the
            // grass, cool scree and warm ochre on the rock — so a slope reads
            // as ground at chase distance, not one flat green sheet. The rock
            // law keeps the snowfield exemption (hb >= 82 stays snow) and the
            // beach band (hb < 9) stays sand; steep grass faces carried by
            // slopeRock count as rock here too, so scree/ochre follow the
            // #8375 rock law instead of stopping at the 52 m contour.
            const m0 = fbm2(x * 0.0065 + 17.3, z * 0.0065 - 61.7)
            const m1 = fbm2(x * 0.022 + 91.3, z * 0.022 - 47.1)
            const m2 = fbm2(x * 0.034 - 23.7, z * 0.034 + 68.9)
            const rockish = hb >= 52 || slopeRock > 0.25
            if (rockish) {
                if (hb < 82) {
                    const scree = clamp((m2 - 0.5) * 3.2, 0, 1) * 0.62
                    const ochre = clamp((0.5 - m2) * 3.2, 0, 1) * 0.58
                    if (scree > 0) c.lerp(SCREE, scree)
                    if (ochre > 0) c.lerp(OCHRE, ochre)
                }
            } else if (hb >= 9) {
                // #9674 — regional macro: the ~45 m patches average out to a
                // uniform sheet at chase distance (gap 1 of the #9674 pass).
                // A ~150 m field first shifts the whole grass band between
                // warm olive and cool seaweed, so the isle reads in regions
                // from altitude; the patch macros then run on top as before,
                // with a touch more reach (3.4 → 4.0 spread, higher gains).
                const warm = clamp((m0 - 0.5) * 2.6, 0, 1)
                if (warm > 0) c.lerp(OLIVE, warm * 0.55)
                else c.lerp(SEAWEED, -warm * 0.55)
                const dry = clamp((m1 - 0.5) * 4.0, 0, 1) * 0.9
                const lush = clamp((0.5 - m1) * 4.0, 0, 1) * 0.8
                if (dry > 0) c.lerp(DRY, dry)
                if (lush > 0) c.lerp(LUSH, lush)
            }
            // #5426 — mottle: broad patches (~18 m) ±13 % over a slow wash.
            // Every octave in this loop must stay above the vertex grid's
            // Nyquist: the grid is 760/132 ≈ 5.8 m per quad, so anything finer
            // aliases. The old 1.7 m speckle and the 3.7/2.7 m sine wash sat
            // far under it and beat into a diagonal moiré lattice — the sand
            // wore corduroy at chase distance. #8425's "the speckle mipmaps
            // away" never held here: vertex colours have no mips. Metre-scale
            // grain is the ground CanvasTexture's job (it really does mipmap
            // and aniso), so the speckle layer is gone and the wash/mid run
            // at ~30/37 m and ~14 m.
            const mottle = 0.78 + 0.44 * fbm2(x * 0.055 + 40, z * 0.055 - 17)
            const mid = 0.94 + 0.12 * vnoise2(x * 0.07 + 5, z * 0.07 - 9)
            const g = (0.95 + 0.1 * ((Math.sin(x * 0.21) + Math.sin(z * 0.17)) * 0.25 + 0.5)) * mottle * mid
            col[i * 3] = c.r * g; col[i * 3 + 1] = c.g * g; col[i * 3 + 2] = c.b * g
        }
        terGeo.setAttribute('color', new THREE.BufferAttribute(col, 3))
        terGeo.computeVertexNormals()
    }
    // #5426 — tileable grain: 3-octave periodic value noise on an 8-lattice,
    // neutral around 255 (±16 % luminance) so it grains every biome without
    // shifting its hue. One 8.4 m tile × 90 repeats over the 760 m island →
    // the finest octave is ~1 m cells: metre-scale grain, not a wash.
    const groundTex = (() => {
        const N = 256, P = 8
        const c = document.createElement('canvas')
        c.width = c.height = N
        const ctx = c.getContext('2d')
        const img = ctx.createImageData(N, N)
        const th = (i, j) => { i = ((i % P) + P) % P; j = ((j % P) + P) % P; return vhash(i * 1.31 + 7.7, j * 2.17 - 3.3) }
        const tn = (x, y) => {
            const i = Math.floor(x), j = Math.floor(y)
            const fx = x - i, fy = y - j
            const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy)
            const a = th(i, j), b = th(i + 1, j), cc = th(i, j + 1), d = th(i + 1, j + 1)
            return lerp(lerp(a, b, sx), lerp(cc, d, sx), sy)
        }
        for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
            const u = (px / N) * P, v = (py / N) * P
            const n = tn(u * 2, v * 2) * 0.5 + tn(u * 4 + 3, v * 4 + 9) * 0.32 + tn(u * 8 + 15, v * 8 + 21) * 0.18
            const lum = clamp(255 * (0.76 + 0.48 * n), 0, 255)
            const o = (py * N + px) * 4
            img.data[o] = lum; img.data[o + 1] = lum; img.data[o + 2] = lum * 0.985; img.data[o + 3] = 255
        }
        ctx.putImageData(img, 0, 0)
        const t = new THREE.CanvasTexture(c)
        t.colorSpace = THREE.SRGBColorSpace
        t.wrapS = t.wrapT = THREE.RepeatWrapping
        t.repeat.set(90, 90)
        t.anisotropy = 4
        return t
    })()
    const terrain = new THREE.Mesh(terGeo, new THREE.MeshLambertMaterial({ vertexColors: true, map: groundTex }))
    scene.add(terrain)

    // ── scatter: palms on the beach, pines on the slopes, boulders on the flanks (#6395) ──
    // The isle read bald at chase distance: smooth green domes with nothing on
    // them, biome bands doing all the telling. Three instanced meshes of
    // code-generated geometry (no assets) give the island a silhouette from any
    // distance. Placement reads world.terrainHeight — scatter sits on the same
    // ground the sim believes in — and the school/pad/target flats and the
    // runway corridor stay clear so no event loses its ground.
    {
        const shash = (n) => ((Math.sin(n * 127.1) * 43758.5453) % 1 + 1) % 1
        const rw = world.runway
        const SEG2 = (rw.bx - rw.ax) ** 2 + (rw.bz - rw.az) ** 2
        const segD = (x, z) => {
            const t = clamp(((x - rw.ax) * (rw.bx - rw.ax) + (z - rw.az) * (rw.bz - rw.az)) / SEG2, 0, 1)
            return Math.hypot(x - (rw.ax + (rw.bx - rw.ax) * t), z - (rw.az + (rw.bz - rw.az) * t))
        }
        const mergeParts = (parts) => { // [{ geo, color, m? }] → one vertex-coloured geometry
            const list = parts.map(p => {
                const g = p.geo.toNonIndexed()
                if (p.m) g.applyMatrix4(p.m)
                return { g, c: p.color }
            })
            let vc = 0
            for (const { g } of list) vc += g.attributes.position.count
            const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), col = new Float32Array(vc * 3)
            let o = 0
            for (const { g, c } of list) {
                const n = g.attributes.position.count
                pos.set(g.attributes.position.array, o * 3)
                nor.set(g.attributes.normal.array, o * 3)
                for (let i = 0; i < n; i++) { col[(o + i) * 3] = c.r; col[(o + i) * 3 + 1] = c.g; col[(o + i) * 3 + 2] = c.b }
                o += n
                g.dispose()
            }
            const out = new THREE.BufferGeometry()
            out.setAttribute('position', new THREE.BufferAttribute(pos, 3))
            out.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
            out.setAttribute('color', new THREE.BufferAttribute(col, 3))
            return out
        }
        const TRUNK = new THREE.Color(0x8f6b42), FROND = new THREE.Color(0x4a8a3c)
        const PINE_T = new THREE.Color(0x6b4a2f), PINE_D = new THREE.Color(0x2f5d33), PINE_L = new THREE.Color(0x3a6b3c)
        const X = new THREE.Matrix4()
        const palmParts = [{ geo: new THREE.CylinderGeometry(0.13, 0.24, 2.8, 5).translate(0, 1.4, 0), color: TRUNK }]
        for (let k = 0; k < 6; k++) {
            const m = new THREE.Matrix4().makeTranslation(0, 2.75, 0)
                .multiply(new THREE.Matrix4().makeRotationY((k * Math.PI) / 3 + 0.3))
                .multiply(new THREE.Matrix4().makeRotationX(1.85))
                .multiply(new THREE.Matrix4().makeTranslation(0, 1.0, 0))
            palmParts.push({ geo: new THREE.ConeGeometry(0.3, 2.0, 4).translate(0, 0, 0), color: FROND, m })
        }
        const palmGeo = mergeParts(palmParts)
        const pineGeo = mergeParts([
            { geo: new THREE.CylinderGeometry(0.1, 0.16, 1.1, 5).translate(0, 0.55, 0), color: PINE_T },
            { geo: new THREE.ConeGeometry(1.0, 1.7, 6).translate(0, 1.5, 0), color: PINE_D },
            { geo: new THREE.ConeGeometry(0.75, 1.4, 6).translate(0, 2.3, 0), color: PINE_L },
            { geo: new THREE.ConeGeometry(0.5, 1.2, 6).translate(0, 3.0, 0), color: PINE_D },
        ])
        const rockGeo = new THREE.IcosahedronGeometry(1, 0)

        const palms = [], pines = [], rocks = []
        for (let i = 0; i < 9000 && (palms.length < 170 || pines.length < 330 || rocks.length < 170); i++) {
            const x = (shash(i * 3 + 1) - 0.5) * 740
            const z = (shash(i * 3 + 2) - 0.5) * 740 - 40
            const h = world.terrainHeight(x, z)
            if (h < 0.7) continue
            if (segD(x, z) < rw.half + rw.shoulder + 8) continue
            if (Math.hypot(x - world.school.x, z - world.school.z) < 95) continue
            if (Math.hypot(x - world.pad.x, z - world.pad.z) < 75) continue
            if (world.targets.some(t => Math.hypot(x - t.x, z - t.z) < 42)) continue
            const e = 2.5
            const sl = Math.hypot(
                world.terrainHeight(x + e, z) - world.terrainHeight(x - e, z),
                world.terrainHeight(x, z + e) - world.terrainHeight(x, z - e)) / (2 * e)
            const r1 = shash(i * 7 + 3), r2 = shash(i * 11 + 5), r3 = shash(i * 13 + 9)
            if (h < 3.4 && sl < 0.3 && palms.length < 170 && r1 < 0.55) palms.push([x, h, z, r2, r3])
            else if (h > 4.5 && h < 40 && sl < 0.6 && pines.length < 330 && r1 < 0.42) pines.push([x, h, z, r2, r3])
            else if (sl > 0.32 && rocks.length < 170 && r1 < 0.5) rocks.push([x, h, z, r2, r3])
        }

        const scatterMat = new THREE.MeshLambertMaterial({ vertexColors: true })
        const inst = (geo, mat, list, fn) => {
            const m = new THREE.InstancedMesh(geo, mat, Math.max(list.length, 1))
            const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), eu = new THREE.Euler()
            const pv = new THREE.Vector3(), sv = new THREE.Vector3()
            list.forEach((it, i) => {
                fn(it, pv, eu, sv)
                q.setFromEuler(eu)
                mx.compose(pv, q, sv)
                m.setMatrixAt(i, mx)
            })
            m.count = list.length
            m.instanceMatrix.needsUpdate = true
            m.frustumCulled = false // instances span the isle; the geo sphere would cull wrongly
            scene.add(m)
            return m
        }
        const plant = (list, sMin, sVar, tilt) => inst(palmGeo, scatterMat, list, ([x, h, z, r2, r3], p, eu, sv) => {
            p.set(x, h - 0.15, z)
            eu.set((r2 - 0.5) * tilt, r3 * Math.PI * 2, (r3 - 0.5) * tilt)
            const s = sMin + r2 * sVar
            sv.set(s, s, s)
        })
        plant(palms, 0.8, 0.7, 0.12)
        // Gap 4 (#9674): the tree line read as one clone stamped 330 times —
        // identical dark cones on one scale law. Two body plans (slender spruce
        // / broad-crowned pine) picked by a position hash, a wider scale range,
        // a touch of lean and a per-instance tint (the rocks' own setColorAt
        // mechanism, #6395) break the repetition. Placement, counts and the sim
        // stay untouched — instance matrices and colors only.
        const pineMesh = inst(pineGeo, scatterMat, pines, ([x, h, z, r2, r3], p, eu, sv) => {
            p.set(x, h - 0.1, z)
            eu.set((r2 - 0.5) * 0.07, r3 * Math.PI * 2, (r3 - 0.5) * 0.07)
            const spruce = shash(x * 0.731 + z * 1.913) < 0.5
            const s = 0.7 + r2 * 1.0
            const wide = spruce ? 0.78 + r3 * 0.24 : 1.04 + r3 * 0.32
            const tall = spruce ? 1.05 + r3 * 0.35 : 0.76 + r2 * 0.24
            sv.set(s * wide, s * tall, s * wide)
        })
        const pc = new THREE.Color()
        pines.forEach((_, i) => {
            const t1 = shash(i * 23 + 6), t2 = shash(i * 29 + 8), t3 = shash(i * 31 + 10)
            pineMesh.setColorAt(i, pc.setRGB(0.86 + t1 * 0.24, 0.88 + t2 * 0.22, 0.84 + t3 * 0.26))
        })
        if (pineMesh.instanceColor) pineMesh.instanceColor.needsUpdate = true
        const rockMat = new THREE.MeshLambertMaterial({ color: 0xffffff })
        const rc = new THREE.Color()
        const rockMesh = inst(rockGeo, rockMat, rocks, ([x, h, z, r2, r3], p, eu, sv) => {
            p.set(x, h - 0.25, z)
            eu.set(r2 * Math.PI, r3 * Math.PI, (r2 - 0.5) * 0.6)
            const s = 0.6 + r2 * 1.7
            sv.set(s, s * 0.6, s * (0.7 + r3 * 0.5))
        })
        rocks.forEach((_, i) => rockMesh.setColorAt(i, rc.setHex(0x8b8578).offsetHSL(0, 0, (shash(i * 17 + 4) - 0.5) * 0.16)))
        if (rockMesh.instanceColor) rockMesh.instanceColor.needsUpdate = true
    }

    // ── clouds: cumuli over the thermals + scattered fair-weather puffs ─────
    const clouds = []
    const addCloud = (x, y, z, s, tint) => {
        const vs = cumulusSprites()
        const map = vs[Math.abs(Math.round(x * 7 + z * 13)) % vs.length]
        const m = new THREE.SpriteMaterial({ map, transparent: true, opacity: 0.9, depthWrite: false, color: tint })
        const sp = new THREE.Sprite(m)
        sp.position.set(x, y, z)
        sp.scale.set(s, s * 0.52, 1)
        scene.add(sp)
        clouds.push(sp)
        return sp
    }
    const rngp = (n) => ((Math.sin(n * 127.1) * 43758.5453) % 1 + 1) % 1
    const thermalClouds = []
    world.thermals.forEach((c, i) => {
        const a = addCloud(c.x, 96 + i * 7, c.z, 110, 0xffffff)
        const b = addCloud(c.x + 26, 104 + i * 5, c.z - 18, 74, 0xf4f8ff)
        thermalClouds.push({ c, sprites: [a, b] })
    })
    for (let i = 0; i < 14; i++) {
        const a = rngp(i * 3 + 1) * Math.PI * 2
        addCloud(Math.cos(a) * (420 + rngp(i) * 700), 130 + rngp(i * 7) * 90, Math.sin(a) * (420 + rngp(i * 5) * 700) - 60, 90 + rngp(i * 11) * 120, 0xf6faff)
    }
    // storm cell: dark cluster + rain shaft — #3267: the whole deck rides in
    // one group so the painted cell follows stormPos(t); the sim answers for
    // the weather at the same place (thermalPos law → the cloud you see is
    // the weather you get).
    const stormCell = new THREE.Group()
    scene.add(stormCell)
    for (let i = 0; i < 16; i++) {
        const a = rngp(i * 13 + 5) * Math.PI * 2
        const r = rngp(i * 17) * world.storm.r * 0.8
        stormCell.add(addCloud(world.storm.x + Math.cos(a) * r, 150 + rngp(i * 19) * 70, world.storm.z + Math.sin(a) * r, 150 + rngp(i * 23) * 140, 0x57616f))
    }
    const rainN = lite ? 240 : 520
    const rainPos = new Float32Array(rainN * 3)
    for (let i = 0; i < rainN; i++) {
        rainPos[i * 3] = world.storm.x + (rngp(i) - 0.5) * world.storm.r * 1.6
        rainPos[i * 3 + 1] = rngp(i * 3) * 150
        rainPos[i * 3 + 2] = world.storm.z + (rngp(i * 7) - 0.5) * world.storm.r * 1.6
    }
    const rainGeo = new THREE.BufferGeometry()
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3))
    // gap 2 (#13215): map the points to the streak sprite — bare points are
    // squares. Size grows because only the streak's core (~1/12 of the point's
    // width) carries ink; the old 1.8-unit squares read as confetti.
    const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({ color: 0xa8c4e4, map: rainStreakSprite(), size: lite ? 5 : 7, transparent: true, opacity: 0.6, depthWrite: false }))
    stormCell.add(rain)
    // #3362 item 1 — the attract orbit sweeps past the cell's west edge at
    // ~80 m, so the painted shafts engulfed the title card on east frames.
    // orbitAttract parks the camera clear of weather; render() hands the cell
    // back to flight, where being inside the rain is the point.
    const showCell = (on) => { stormCell.visible = on }

    // lightning bolt — a jagged ribbon from the cell base down to the water
    // near the core, flashing on the same peaks the sky goes bright. The sky
    // flash alone is invisible air; something visibly strikes the water.
    const boltSegs = []
    const BOLT_N = 9
    for (let i = 0; i < BOLT_N; i++) {
        const seg = new THREE.Mesh(
            new THREE.BoxGeometry(1, 1, 1),
            new THREE.MeshBasicMaterial({ color: 0xdceaff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false })
        )
        boltSegs.push(seg)
        scene.add(seg)
    }
    const boltGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softSprite('rgba(225,240,255,0.95)'), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }))
    boltGlow.scale.set(48, 30, 1)
    scene.add(boltGlow)
    const boltUp = new THREE.Vector3(0, 1, 0)
    const boltDir = new THREE.Vector3()

    // thermal shimmer columns (where the lift lives). #5771 — the old open
    // cylinder shells read as hard glass buckets: straight silhouettes, a hard
    // top rim, and from above the open mouth of a cup parked on the hillside.
    // Now a soft volumetric shaft: alpha dies at both rims, weights toward the
    // silhouette (a heat veil glows at its edges, not across its face), carries
    // a slow rising banding, and rides the scene fog so a distant column melts
    // into the haze instead of stacking into a grey veil.
    const thermCols = world.thermals.map((c, i) => {
        const m = new THREE.Mesh(
            new THREE.CylinderGeometry(c.r * 0.7, c.r * 0.9, 80, 24, 1, true),
            new THREE.ShaderMaterial({
                transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
                uniforms: THREE.UniformsUtils.merge([
                    THREE.UniformsLib.fog,
                    { uT: { value: 0 }, uPulse: { value: 0.5 }, uPhase: { value: i * 2.09 } },
                ]),
                vertexShader: `
                    #include <fog_pars_vertex>
                    varying vec2 vUv;
                    varying vec3 vN;
                    varying vec3 vW;
                    varying vec3 vV;
                    void main() {
                        vUv = uv;
                        vN = normalize(mat3(modelMatrix) * normal);
                        vec4 wp = modelMatrix * vec4(position, 1.0);
                        vW = wp.xyz;
                        vV = cameraPosition - wp.xyz;
                        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
                        #include <fog_vertex>
                        gl_Position = projectionMatrix * mvPosition;
                    }`,
                fragmentShader: `
                    #include <fog_pars_fragment>
                    uniform float uT;
                    uniform float uPulse;
                    uniform float uPhase;
                    varying vec2 vUv;
                    varying vec3 vN;
                    varying vec3 vW;
                    varying vec3 vV;
                    void main() {
                        vec3 V = normalize(vV);
                        float edge = 1.0 - abs(dot(normalize(vN), V));
                        float vert = smoothstep(0.02, 0.3, vUv.y) * (1.0 - smoothstep(0.66, 0.98, vUv.y));
                        float band = 0.74 + 0.26 * sin(vUv.y * 21.0 - uT * 2.3 + uPhase
                            + sin(vUv.x * 12.5664 + uT * 0.8 + uPhase) * 1.4);
                        float a = (0.026 + uPulse * 0.02) * vert * band * (0.2 + 0.8 * pow(edge, 1.6));
                        gl_FragColor = vec4(vec3(0.98, 0.995, 1.0), a);
                        #include <fog_fragment>
                    }`,
            }),
        )
        m.position.set(c.x, 42, c.z)
        scene.add(m)
        return m
    })

    // ── rings, pads, markers ────────────────────────────────────────────────
    const ringMeshes = world.rings.map((r, i) => {
        const prev = i > 0 ? world.rings[i - 1] : { x: r.x, z: r.z - 100 }
        const next = i < world.rings.length - 1 ? world.rings[i + 1] : { x: r.x, z: r.z + 100 }
        const mat = new THREE.MeshBasicMaterial({ color: 0xff5d5d })
        const mesh = new THREE.Mesh(new THREE.TorusGeometry(9, 0.55, 8, 36), mat)
        mesh.position.set(r.x, r.y, r.z)
        mesh.rotation.y = Math.atan2(next.x - prev.x, next.z - prev.z)
        scene.add(mesh)
        return mesh
    })
    // #12171 gap 2 — the off-screen bearing cue: a gold dart parented to the
    // camera that points back toward the ACTIVE ring whenever it leaves the
    // viewport (or sits behind you after a miss — a missed ring stays active
    // forever, so the dart is the recoverable-course answer). Paint only:
    // with the ring on screen its gold pulse stays the one cue, and the sim
    // never sees the dart. The camera rides the scene graph, so dispose's
    // traverse reaps it like any other mesh.
    const cueGeo = new THREE.BufferGeometry()
    cueGeo.setAttribute('position', new THREE.Float32BufferAttribute([
        0, 1, 0, -0.62, -0.5, 0, 0, -0.18, 0, 0.62, -0.5, 0,
    ], 3))
    cueGeo.setIndex([0, 1, 2, 0, 2, 3]) // a dart: tip forward, notched tail
    const cueMat = new THREE.MeshBasicMaterial({
        color: 0xffd23f, transparent: true, opacity: 0, fog: false,
        depthTest: false, depthWrite: false, side: THREE.DoubleSide,
    })
    const cue = new THREE.Mesh(cueGeo, cueMat)
    cue.renderOrder = 999
    cue.visible = false
    camera.add(cue)
    const cueVec = new THREE.Vector3()
    const cueQ = new THREE.Quaternion()
    const padBands = []
    // thunderpass gates — violet torus rings through the cell, facing along
    // the line (same orientation discipline as the bay rings)
    const passMeshes = world.passRings.map((p, i) => {
        const prev = i > 0 ? world.passRings[i - 1] : { x: p.x - 100, z: p.z }
        const next = i < world.passRings.length - 1 ? world.passRings[i + 1] : { x: p.x + 100, z: p.z }
        const mesh = new THREE.Mesh(new THREE.TorusGeometry(11, 0.6, 8, 36), new THREE.MeshBasicMaterial({ color: 0xb39cff, transparent: true, opacity: 0.8 }))
        mesh.position.set(p.x, p.y, p.z)
        mesh.rotation.y = Math.atan2(next.x - prev.x, next.z - prev.z)
        scene.add(mesh)
        return mesh
    })
    for (let i = 0; i < 4; i++) {
        const rr = [4.5, 9, 15, 24][i]
        const band = new THREE.Mesh(
            new THREE.RingGeometry(rr - (i % 2 ? 2.2 : 0.9), rr, 40),
            new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffffff : 0xe63b3b, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
        )
        band.rotation.x = -Math.PI / 2
        band.position.set(world.pad.x, world.terrainHeight(world.pad.x, world.pad.z) + 0.12, world.pad.z)
        scene.add(band)
        padBands.push(band)
    }
    const bull = bullseyeTexture()
    // #3302 — the second strip: an airfield on the south beach (Pilotwings'
    // landing test in our keys). Readable from cruise height: dark band, white
    // edge lines + piano keys at the threshold, centreline dashes, zone ticks
    // where the score steps, windsock + ground board at the threshold.
    let sockProps = null // #3310 — the windsock's pivot + tail, ridden in render()
    let windBoard = null // #3331 — pulses red when a plane arrives crabbed
    {
        const R = world.runway
        const cx = (R.ax + R.bx) / 2, cz = (R.az + R.bz) / 2
        const len = world.STRIP_LEN, wid = R.half * 2
        const deck = world.terrainHeight(cx, cz) // the carve makes this exact
        // #3310 item 4 — dusk contrast: the cell dims the sand toward grey, and
        // a plain Lambert deck + markings dim with it (dark band on dark sand).
        // Both get an emissive floor so the airfield keeps its silhouette while
        // the storm soaks the beach.
        const asphalt = new THREE.Mesh(new THREE.BoxGeometry(len, 0.14, wid), new THREE.MeshLambertMaterial({ color: 0x3a3f47, emissive: 0x10151c }))
        asphalt.position.set(cx, deck + 0.07, cz)
        scene.add(asphalt)
        const white = new THREE.MeshLambertMaterial({ color: 0xf2f4f5, emissive: 0x7b8187 })
        const mark = (l, w, x, z) => {
            const m = new THREE.Mesh(new THREE.BoxGeometry(l, 0.06, w), white)
            m.position.set(x, deck + 0.16, z)
            scene.add(m)
        }
        mark(len - 1, 0.35, cx, cz - R.half + 0.35)
        mark(len - 1, 0.35, cx, cz + R.half - 0.35)
        for (let d = 14; d < len - 8; d += 16) mark(6, 0.5, R.ax + d, cz)
        for (const off of [-4.5, -1.5, 1.5, 4.5]) mark(9, 1.1, R.ax + 5.5, cz + off) // piano keys
        for (const f of [0.25, 0.5, 0.75]) mark(0.6, wid - 1.4, R.ax + f * len, cz) // zone ticks
        // #3310 item 2 — the score ladder painted in the north lane (centrelines
        // keep their dashes): each zone names its price at its own centre. The
        // glyph tops point down-strip (+x): an inbound west→east pilot reads them
        // upright, exactly like real runway distance paint.
        // #3370 item 2 — and a wheels-abort rolls the other way, so the south
        // lane carries a faint mirrored set (tops toward −x): the builder call
        // is the real-airfield convention — each direction reads its own set,
        // the same price standing at the same place (zones pay by position,
        // not by heading). The faint opacity keeps the primary ladder loud.
        for (let zi = 0; zi < 4; zi++) {
            const dec = new THREE.Mesh(new THREE.PlaneGeometry(11, 6.4),
                new THREE.MeshBasicMaterial({ map: runwayNumber([150, 300, 450, 700][zi]), transparent: true, opacity: 0.94, depthWrite: false }))
            dec.rotation.order = 'YXZ'
            dec.rotation.x = -Math.PI / 2 // flat on the deck
            dec.rotation.y = -Math.PI / 2 // glyph tops → +x (east, down the strip)
            dec.position.set(R.ax + ((zi + 0.5) / 4) * len, deck + 0.17, cz - 3.6)
            scene.add(dec)
            const echo = new THREE.Mesh(new THREE.PlaneGeometry(11, 6.4),
                new THREE.MeshBasicMaterial({ map: runwayNumber([150, 300, 450, 700][zi]), transparent: true, opacity: 0.6, depthWrite: false }))
            echo.rotation.order = 'YXZ'
            echo.rotation.x = -Math.PI / 2
            echo.rotation.y = Math.PI / 2 // mirrored: tops → −x, read by east→west traffic
            echo.position.set(R.ax + ((zi + 0.5) / 4) * len, deck + 0.17, cz + 3.6)
            scene.add(echo)
        }
        { // windsock at the threshold — an airfield is nothing without one,
          // and this one FLIES (#3310 item 6). #3370 item 1 gave it fabric:
          // three tapered joints hinged at the pole top, each drooping a
          // heavier share and flutters on the sim clock lagged one joint
          // behind the last (sockChain) — a gust snap now travels DOWN the
          // tail instead of snapping one rigid cone around.
            const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 5, 8), new THREE.MeshLambertMaterial({ color: 0xd9dde1, emissive: 0x3c4045 }))
            pole.position.set(R.ax - 2, deck + 2.5, cz + R.half + 3)
            scene.add(pole)
            const sockGroup = new THREE.Group()
            sockGroup.position.set(R.ax - 2, deck + 4.95, cz + R.half + 3)
            scene.add(sockGroup)
            const sockSegs = []
            const RADS = [0.55, 0.4, 0.26, 0.1] // throat → tip, same 1.8 m tail
            const segMat = [
                new THREE.MeshLambertMaterial({ color: 0xff8b3d, side: THREE.DoubleSide, emissive: 0x5c2b00 }),
                new THREE.MeshLambertMaterial({ color: 0xf2f4f5, side: THREE.DoubleSide, emissive: 0x595d61 }), // white band reads at dusk too
                new THREE.MeshLambertMaterial({ color: 0xff8b3d, side: THREE.DoubleSide, emissive: 0x5c2b00 }),
            ]
            for (let i = 0; i < segMat.length; i++) {
                const joint = new THREE.Group()
                joint.position.set(i * 0.6, 0, 0) // hinge at the previous junction
                const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(RADS[i + 1], RADS[i], 0.6, 10, 1, true), segMat[i])
                sleeve.rotation.z = -Math.PI / 2 // cylinder axis (y) → +x, tail
                sleeve.position.set(0.3, 0, 0)
                joint.add(sleeve)
                sockGroup.add(joint)
                sockSegs.push(joint)
            }
            sockProps = { group: sockGroup, segs: sockSegs, x: R.ax - 2, z: cz + R.half + 3 }
            const board = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelSprite('RUNWAY', '#ffd23f'), transparent: true, depthWrite: false }))
            board.scale.set(22, 5, 1)
            board.position.set(R.ax - 3, deck + 2.4, cz - R.half - 4)
            scene.add(board)
            windBoard = board
        }
    }
    const _targetMeshes = world.targets.map((t) => {
        const m = new THREE.Mesh(new THREE.CircleGeometry(6.5, 28), new THREE.MeshBasicMaterial({ map: bull, side: THREE.DoubleSide }))
        m.rotation.x = -Math.PI / 2
        m.position.set(t.x, world.terrainHeight(t.x, t.z) + 0.14, t.z)
        scene.add(m)
        return m
    })
    const beamGeo = new THREE.CylinderGeometry(2.4, 3.4, 70, 12, 1, true)
    const markerBeam = (x, z, color, text, yOff = 0) => {
        const g = new THREE.Group()
        const base = world.terrainHeight(x, z)
        const beam = new THREE.Mesh(beamGeo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }))
        beam.position.y = 35
        g.add(beam)
        const lbl = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelSprite(text, '#ffffff'), transparent: true, depthWrite: false }))
        lbl.scale.set(30, 6.8, 1)
        lbl.position.y = 74
        g.add(lbl)
        g.position.set(x, base + yOff, z)
        scene.add(g)
        return g
    }
    const r0 = world.rings[0]
    const beacons = {
        ring: markerBeam(r0.x, r0.z - 150, 0xffd23f, 'RING RUN', 0),
        spot: markerBeam(world.launch.x, world.launch.z, 0x59d7ff, 'SPOT LANDING'),
        drop: markerBeam(world.school.x + 30, world.school.z + 40, 0x6ee7a0, 'TARGET DROP'),
        pass: markerBeam(world.passStart.x, world.passStart.z, 0xb06bff, 'THUNDERPASS'),
    }

    // dock
    {
        const dock = new THREE.Mesh(new THREE.BoxGeometry(6, 0.5, 18), new THREE.MeshLambertMaterial({ color: 0x9a7648 }))
        const dx = world.school.x, dz = world.school.z + 66
        dock.position.set(dx, Math.max(world.terrainHeight(dx, dz), 0.6) + 0.5, dz)
        scene.add(dock)
    }

    // ── craft ───────────────────────────────────────────────────────────────
    const B = (g, geo, color, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => {
        const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color }))
        m.position.set(x, y, z)
        m.rotation.set(rx, ry, rz)
        if (s !== 1) m.scale.setScalar(s)
        g.add(m)
        return m
    }
    const buildPlane = () => {
        const g = new THREE.Group()
        B(g, new THREE.CylinderGeometry(0.55, 0.42, 6.4, 10), 0xf5f6f8, 0, 0, 0, Math.PI / 2)
        B(g, new THREE.BoxGeometry(10.5, 0.16, 1.5), 0xe8453c, 0, 0.05, 0.3)
        B(g, new THREE.BoxGeometry(3.4, 0.12, 1.0), 0xe8453c, 0, 0.15, -2.9)
        B(g, new THREE.BoxGeometry(0.14, 1.3, 1.2), 0xe8453c, 0, 0.75, -2.8)
        B(g, new THREE.SphereGeometry(0.5, 10, 8), 0x2b3d5c, 0, 0.45, 1.4)
        const prop = B(g, new THREE.BoxGeometry(3.2, 0.12, 0.16), 0x333a44, 0, 0, 3.3)
        B(g, new THREE.BoxGeometry(0.5, 0.9, 0.5), 0x2c3038, 0, -0.75, -1.2)
        g.userData.prop = prop
        // #3375 — gear, renderer-only (the sim never hears about it). Two
        // mains at the wing roots, a nose under the cowl: a strut that
        // stretches from the attach point with a wheel on the tip. The
        // render loop springs gearT 0→1 on approach (and on any grounded
        // hull), so a rollout reads as a machine with ground contact and
        // liftoff retracts her away.
        const gearMat = new THREE.MeshLambertMaterial({ color: 0x2c3038 })
        const gearTire = new THREE.MeshLambertMaterial({ color: 0x191c22 })
        const gearHub = new THREE.MeshLambertMaterial({ color: 0x9aa0aa })
        const mkGear = (x, z, strutLen, wheelR) => {
            const mount = new THREE.Group()
            mount.position.set(x, -0.3, z)
            const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 1, 6), gearMat)
            const wheel = new THREE.Group()
            const tire = new THREE.Mesh(new THREE.CylinderGeometry(wheelR, wheelR, 0.2, 12), gearTire)
            tire.rotation.z = Math.PI / 2
            const hub = new THREE.Mesh(new THREE.CylinderGeometry(wheelR * 0.45, wheelR * 0.45, 0.24, 8), gearHub)
            hub.rotation.z = Math.PI / 2
            wheel.add(tire, hub)
            mount.add(strut, wheel)
            mount.visible = false
            g.add(mount)
            return { mount, strut, wheel, strutLen, wheelR }
        }
        g.userData.gear = {
            mains: [mkGear(-1.15, -0.3, 1.02, 0.27), mkGear(1.15, -0.3, 1.02, 0.27)],
            nose: mkGear(0, 2.05, 0.85, 0.22),
        }
        // #3300 item 2 — engine work gets a tell. Twin exhaust streaks off the
        // lower cowl: short dark pipes at the ports, and behind each an
        // additive flame-cone that the render loop stretches, brightens and
        // whiten-heats with the live engine-bed load. Presentation only — the
        // sim never hears about them, nothing here is hashed.
        const heatMat = new THREE.MeshBasicMaterial({ color: 0xff7a33, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
        const streak = (x) => {
            const grp = new THREE.Group()
            B(grp, new THREE.CylinderGeometry(0.09, 0.11, 0.55, 6), 0x24282f, 0, 0, -0.15, Math.PI / 2)
            const geo = new THREE.ConeGeometry(0.12, 1, 8)
            geo.translate(0, 0.5, 0) // base at the port, tip aft
            const s = new THREE.Mesh(geo, heatMat)
            s.rotation.x = -Math.PI / 2
            grp.add(s)
            grp.position.set(x, -0.45, -1.6)
            g.add(grp)
            return s
        }
        g.userData.exhaust = { L: streak(-0.36), R: streak(0.36), mat: heatMat }
        return g
    }
    const buildGlider = () => {
        const g = new THREE.Group()
        const wing = new THREE.Mesh(new THREE.ConeGeometry(4.6, 7.5, 3), new THREE.MeshLambertMaterial({ color: 0xffcf3f }))
        wing.rotation.x = -Math.PI / 2
        wing.scale.set(1, 0.16, 1)
        wing.position.y = 0.4
        g.add(wing)
        B(g, new THREE.BoxGeometry(0.1, 0.1, 3.6), 0x8a6a2a, 0, 0.0, 0.6, 0, 0, 0)
        B(g, new THREE.CapsuleGeometry(0.32, 0.9, 4, 8), 0x2f5fa8, 0, -0.85, 0.2, Math.PI / 2)
        B(g, new THREE.SphereGeometry(0.3, 8, 8), 0xe8c9a0, 0, -0.6, 0.85)
        B(g, new THREE.BoxGeometry(1.6, 0.08, 0.08), 0x8a6a2a, 0, -0.35, 0.5)
        return g
    }
    const buildBelt = () => {
        const g = new THREE.Group()
        B(g, new THREE.CylinderGeometry(0.34, 0.34, 1.7, 8), 0x2fb3a0, -0.5, 0.15, 0)
        B(g, new THREE.CylinderGeometry(0.34, 0.34, 1.7, 8), 0x2fb3a0, 0.5, 0.15, 0)
        B(g, new THREE.BoxGeometry(0.9, 0.5, 0.4), 0x323841, 0, 0.1, 0.35)
        B(g, new THREE.ConeGeometry(0.3, 0.5, 8), 0x555e6b, -0.5, -0.95, 0, Math.PI)
        B(g, new THREE.ConeGeometry(0.3, 0.5, 8), 0x555e6b, 0.5, -0.95, 0, Math.PI)
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.34, 1.6, 8), new THREE.MeshBasicMaterial({ color: 0xffb24d, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending }))
        flame.position.set(0, -1.7, 0)
        flame.scale.set(2.4, 1, 1)
        g.add(flame)
        g.userData.flame = flame
        // #3344 — the chocks. Two wedges tucked under the nozzle feet,
        // hidden while she flies: the park reads through the hull, the
        // chocks and the silenced flame — a settled machine, not a hover.
        const chocks = new THREE.Group()
        const chockMat = new THREE.MeshLambertMaterial({ color: 0x2a2e36 })
        const chockGeo = new THREE.BoxGeometry(0.46, 0.26, 0.52)
        // tucked at deck level under the nozzle feet (local −1.12: the parked
        // hull puts the nozzle tips ~0.05 above the deck)
        for (const sx of [-0.5, 0.5]) {
            const ck = new THREE.Mesh(chockGeo, chockMat)
            ck.position.set(sx, -1.12, 0.15)
            ck.rotation.y = sx < 0 ? 0.32 : -0.32
            chocks.add(ck)
        }
        chocks.visible = false
        g.add(chocks)
        g.userData.chocks = chocks
        B(g, new THREE.SphereGeometry(0.34, 8, 8), 0xe8c9a0, 0, 0.9, 0.1)
        B(g, new THREE.BoxGeometry(0.65, 0.75, 0.4), 0xd64545, 0, 0.35, 0.1)
        return g
    }
    const craft = { plane: buildPlane(), glider: buildGlider(), belt: buildBelt() }
    // #9674 gap 2 — hull rim: an inverted-hull dark outline on every craft
    // part, so the hull reads over the mid-green fields as plainly as over
    // the sea (session-1 critique: the white/red hull sank into the isle at
    // chase distance). One shared BackSide shell per part, 8% proud — the
    // silhouette carries the craft against any backdrop. Presentation only:
    // never hashed, no sim truth. Additive exhaust cones are skipped (they
    // are MeshBasic, not Lambert) so a dark shell never shades the flames.
    const rimMat = new THREE.MeshBasicMaterial({ color: 0x171b22, side: THREE.BackSide })
    Object.values(craft).forEach((c) => {
        const parts = []
        c.traverse((o) => { if (o.isMesh && o.material.isMeshLambertMaterial) parts.push(o) })
        parts.forEach((o) => {
            const rim = new THREE.Mesh(o.geometry, rimMat)
            rim.scale.setScalar(1.08)
            rim.userData.outline = true
            o.add(rim)
        })
    })
    // #3429 — remote pilots share these exact procedural hulls: one tinted
    // clone set per seat, posed from that seat's locked-step instance. No pose
    // bytes ever travel — lockstep means every box computes the same truth —
    // so a remote hull agrees with the referee the same tick as its hash.
    const remoteCraft = {}
    const beaconGeo = new THREE.SphereGeometry(0.55, 10, 8)
    const remoteSet = (seat) => {
        if (remoteCraft[seat]) return remoteCraft[seat]
        const tint = PILOT_COLORS[seat % PILOT_COLORS.length]
        const clones = { plane: craft.plane.clone(true), glider: craft.glider.clone(true), belt: craft.belt.clone(true) }
        Object.values(clones).forEach((c) => c.traverse((o) => {
            if (o.isMesh && !o.userData.outline) { // #9674 gap 2 — rims stay dark, never seat-tinted
                o.material = o.material.clone()
                o.material.color = new THREE.Color(tint) // vertex colors survive: color multiplies
                o.castShadow = false
            }
        }))
        const beacon = new THREE.Mesh(beaconGeo, new THREE.MeshBasicMaterial({ color: tint, transparent: true, opacity: 0.85 }))
        beacon.position.set(0, 2.8, 0)
        const grp = new THREE.Group()
        Object.values(clones).forEach((c) => grp.add(c))
        grp.add(beacon)
        scene.add(grp)
        // #3447 item 3 — a floating nameplate rides above each remote hull.
        // At distance the seat tint is too subtle to say who is who (the
        // honest gap #3429 recorded); the plate names the seat in its own
        // colour. Renderer-only: names come from the seat table every box
        // already shares — no new truth on the wire, never hashed.
        const plate = new THREE.Sprite(new THREE.SpriteMaterial({
            map: labelSprite(PILOT_NAMES[seat % PILOT_NAMES.length], PILOT_CSS[seat % PILOT_CSS.length]),
            transparent: true, depthWrite: false, opacity: 0,
        }))
        scene.add(plate)
        remoteCraft[seat] = { grp, clones, beacon, plate }
        return remoteCraft[seat]
    }
    Object.values(craft).forEach((c) => scene.add(c))

    // blob shadow — no shadow maps (by design), but a craft without ground
    // contact reads as floating clipart. One soft ellipse, pressed onto the
    // exact surface under the hull (terrain or the live Gerstner swell),
    // widening and fading with altitude like a real penumbra. (#3138)
    const shadowMesh = new THREE.Mesh(
        new THREE.CircleGeometry(1, 24),
        new THREE.MeshBasicMaterial({ map: softSprite('rgba(6,14,20,0.75)'), transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    )
    shadowMesh.rotation.x = -Math.PI / 2
    scene.add(shadowMesh)
    const SHADOW_SPAN = { plane: 5.8, glider: 5.0, belt: 1.9 }

    // crates pool
    const cratePool = []
    for (let i = 0; i < 4; i++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 1.1), new THREE.MeshLambertMaterial({ color: 0xb98a4a }))
        m.visible = false
        scene.add(m)
        cratePool.push(m)
    }

    // particle burst pool (splash / dust / spark)
    const PN = lite ? 90 : 160
    const pPos = new Float32Array(PN * 3)
    const pCol = new Float32Array(PN * 3)
    const pVel = new Float32Array(PN * 3)
    const pLife = new Float32Array(PN)
    const pGeo = new THREE.BufferGeometry()
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3))
    pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3))
    const pts = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: lite ? 3 : 2.4, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false }))
    scene.add(pts)
    let pHead = 0
    let dustTick = 0 // #3331 — rollout dust emission rate limiter (view-side only)
    // #3375 — the gear's spring state (renderer-only, lives in the frame loop)
    let gearT = 0, gearV = 0, gearLocked = false
    const burst = (x, y, z, color = [0.9, 0.97, 1.0], n = 18, up = 6) => {
        for (let i = 0; i < n; i++) {
            const j = pHead++ % PN
            pPos[j * 3] = x; pPos[j * 3 + 1] = y; pPos[j * 3 + 2] = z
            const a = Math.random() * Math.PI * 2
            const r = Math.random()
            pVel[j * 3] = Math.cos(a) * r * 5
            pVel[j * 3 + 1] = up * (0.4 + Math.random())
            pVel[j * 3 + 2] = Math.sin(a) * r * 5
            pCol[j * 3] = color[0]; pCol[j * 3 + 1] = color[1]; pCol[j * 3 + 2] = color[2]
            pLife[j] = 1
        }
    }

    // ── per-frame update ────────────────────────────────────────────────────
    const camPos = new THREE.Vector3(0, 60, 520)
    const camLook = new THREE.Vector3(0, 20, 150)
    const tmp = new THREE.Vector3()

    const resize = () => {
        const w = canvas.clientWidth || canvas.parentElement?.clientWidth || 640
        const h = canvas.clientHeight || canvas.parentElement?.clientHeight || 360
        renderer.setSize(w, h, false)
        camera.aspect = w / Math.max(h, 1)
        camera.updateProjectionMatrix()
    }

    const render = (g, dt, fx = null, remoteList = null) => {
        const t = g.t
        seaMat.uniforms.uTime.value = t
        seaMat.uniforms.uCam.value.copy(camera.position)
        const flash = world.stormFlash(t)
        skyMat.uniforms.uFlash.value = flash
        // #3267 — the painted cell tracks the sim's cell: stormPos(t) is the
        // one position both the weather and the sky read this frame.
        const cellP = world.stormPos(t)
        stormCell.position.set(cellP.x - world.storm.x, 0, cellP.z - world.storm.z)
        showCell(true) // flight paints the cell from any distance — incl. inside
        rain.visible = true // and rain is the flight's own weather
        // #3310 item 6 — the sock flies: downwind, drooping at slack wind,
        // fluttering on the sim clock; passing-cell gusts make it snap.
        // #3370 item 1 — the snap runs through the joints: absolute per-joint
        // pose becomes local hinge deltas, so droop accumulates toward the
        // tip and each joint's sway lags the one before it.
        if (sockProps) {
            const gust = world.stormAt(sockProps.x, sockProps.z, t).gust
            const p = sockChain(world.wind, t, gust)
            if (p.dir) {
                const yaw = Math.atan2(-p.dir.z, p.dir.x) // +x-tail → downwind
                let d = yaw - sockProps.group.rotation.y
                while (d > Math.PI) d -= Math.PI * 2
                while (d < -Math.PI) d += Math.PI * 2
                sockProps.group.rotation.y += d * 0.08
            }
            let prevDroop = 0
            let prevSway = 0
            for (let i = 0; i < sockProps.segs.length; i++) {
                const s = p.segs[i]
                sockProps.segs[i].rotation.z = -(s.droop - prevDroop)
                sockProps.segs[i].rotation.y = s.sway - prevSway
                prevDroop = s.droop
                prevSway = s.sway
            }
        }
        // bolt to the water near the core, on flash peaks — re-jittered at
        // 26 Hz so it flickers rather than shimmers
        if (flash > 0) {
            const baseX = cellP.x + 12, baseZ = cellP.z - 8
            const tickQ = Math.floor(t * 26)
            const topY = 150, botY = 2.5
            const pts = []
            for (let i = 0; i <= boltSegs.length; i++) {
                const y = topY + (botY - topY) * (i / boltSegs.length)
                const jag = (i === 0 || i === boltSegs.length) ? 0 : (rngp(tickQ * 7 + i * 13) - 0.5) * 46
                const jagZ = (i === 0 || i === boltSegs.length) ? 0 : (rngp(tickQ * 11 + i * 29) - 0.5) * 34
                pts.push({ x: baseX + jag, y, z: baseZ + jagZ })
            }
            for (let i = 0; i < boltSegs.length; i++) {
                const a = pts[i], b = pts[i + 1]
                const seg = boltSegs[i]
                const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z
                const len = Math.hypot(dx, dy, dz)
                seg.visible = true
                seg.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
                seg.scale.set(1.4, len, 1.4)
                seg.quaternion.setFromUnitVectors(boltUp, boltDir.set(dx, dy, dz).normalize())
                seg.material.opacity = (i === boltSegs.length - 1 ? 1.0 : 0.75) * flash
            }
            boltGlow.visible = true
            boltGlow.position.set(baseX, 3.4, baseZ)
            boltGlow.material.opacity = flash * 0.9
        } else {
            for (const seg of boltSegs) seg.visible = false
            boltGlow.visible = false
        }
        // inside the cell the grey closes in: fog shuts down to gate distance
        const sS = g.stormS || 0
        hemi.intensity = 1.1 + flash * 1.4 - sS * 0.5
        scene.fog.near = lerp(600, 130, sS)
        scene.fog.far = lerp(2100, 760, sS)

        // rain
        const rp = rainGeo.attributes.position
        for (let i = 0; i < rainN; i++) {
            let y = rp.getY(i) - (46 + (i % 7)) * dt
            if (y < 2) y = 150
            rp.setY(i, y)
        }
        rp.needsUpdate = true

        // thermals pulse + drift (rung 2: the cloud IS the lift, same thermalPos)
        for (let i = 0; i < thermCols.length; i++) {
            const th = world.thermals[i]
            const tp = world.thermalPos(th, t)
            const tc = thermalClouds[i]
            if (tc) {
                tc.sprites[0].position.x = tp.x; tc.sprites[0].position.z = tp.z
                tc.sprites[1].position.x = tp.x + 26; tc.sprites[1].position.z = tp.z - 18
            }
            thermCols[i].position.x = tp.x
            thermCols[i].position.z = tp.z
            const pulse = world.thermalLift(tp.x, tp.z, t)
            const uni = thermCols[i].material.uniforms
            uni.uPulse.value = pulse
            uni.uT.value = t
            thermCols[i].rotation.y = t * 0.1
        }

        // rings: active pulses gold, passed dim green
        for (let i = 0; i < ringMeshes.length; i++) {
            const doneI = g.phase === 'ring' ? i < g.ringsPassed : (g.grad.ring != null || i < 0)
            const active = g.phase === 'ring' && i === g.ringsPassed
            const m = ringMeshes[i].material
            if (active) { m.color.setHex(0xffd23f); m.opacity = 0.85 + 0.15 * Math.sin(t * 7); m.transparent = true }
            else if (doneI && g.phase === 'ring') { m.color.setHex(0x3ddc84); m.opacity = 0.8; m.transparent = true }
            else { m.color.setHex(0xff7a6a); m.opacity = 0.7; m.transparent = true }
        }
        // #12171 gap 2 — paint the bearing cue against THIS frame's camera
        // (position + quaternion are fresh from the chase-cam move above, so
        // no stale-matrix dance). Camera space runs -Z forward: project the
        // active ring, hide the dart while the ring is inside the viewport
        // (the gold pulse answers there), and edge-pin it along the direction
        // otherwise — behind the camera the projection mirrors through the
        // vanishing point, so the honest bearing is the flipped lateral.
        cue.visible = false
        if (g.phase === 'ring' && g.ringsPassed < g.world.rings.length) {
            const r = g.world.rings[g.ringsPassed]
            cueQ.copy(camera.quaternion).invert()
            cueVec.set(r.x - camera.position.x, r.y - camera.position.y, r.z - camera.position.z).applyQuaternion(cueQ)
            const tanV = Math.tan((camera.fov * Math.PI) / 360)
            const D = 12
            const halfH = tanV * D
            let dx
            let dy
            if (cueVec.z < -0.05) {
                const ndcX = cueVec.x / -cueVec.z / (tanV * camera.aspect)
                const ndcY = cueVec.y / -cueVec.z / tanV
                if (Math.abs(ndcX) <= 1 && Math.abs(ndcY) <= 1) cue.visible = false // on screen: the pulse is the cue
                else { dx = ndcX * camera.aspect; dy = ndcY } // NDC dir → screen-space dir
            } else {
                dx = -cueVec.x // behind: mirrored projection, flipped lateral
                dy = -cueVec.y
            }
            if (!cue.visible) {
                const len = Math.hypot(dx, dy)
                if (len > 1e-4) { // dead-axis (ring straight behind) has no honest bearing — stay hidden
                    dx /= len
                    dy /= len
                    const m = 0.82 // park the dart just inside the viewport edge
                    const s = Math.min(
                        Math.abs(dx) > 1e-6 ? (m * halfH * camera.aspect) / Math.abs(dx) : Infinity,
                        Math.abs(dy) > 1e-6 ? (m * halfH) / Math.abs(dy) : Infinity,
                    )
                    cue.position.set(dx * s, dy * s, -D)
                    cue.rotation.z = Math.atan2(dy, dx) - Math.PI / 2 // dart geometry points +Y
                    cue.scale.setScalar(halfH * 0.24) // reads the same fraction of frame at any fov/res
                    cue.material.opacity = 0.68 + 0.22 * Math.sin(t * 5.5) // the ring's pulse language, one beat off
                    cue.visible = true
                }
            }
        }
        // thunderpass gates: same active/passed language as the bay rings
        for (let i = 0; i < passMeshes.length; i++) {
            const m = passMeshes[i].material
            if (g.phase === 'pass' && i === g.passIdx) { m.color.setHex(0xffd23f); m.opacity = 0.85 + 0.15 * Math.sin(t * 7) }
            else if (g.phase === 'pass' && i < g.passIdx) { m.color.setHex(0x3ddc84); m.opacity = 0.8 }
            else if (g.stormWings) { m.color.setHex(0x3ddc84); m.opacity = 0.55 }
            else { m.color.setHex(0xb39cff); m.opacity = 0.7 }
        }
        // beacons: pulse when relevant marker is active
        const near = g.marker
        Object.entries(beacons).forEach(([k, bE]) => {
            const on = near === k
            bE.children[0].material.opacity = on ? 0.5 + 0.25 * Math.sin(t * 6) : 0.16
            bE.visible = !(g.phase !== 'free' && !on && k !== (g.phase === 'ring' ? 'ring' : g.phase === 'spot' ? 'spot' : g.phase === 'pass' ? 'pass' : 'drop'))
        })

        // craft pose
        const c = craft[g.craft]
        Object.entries(craft).forEach(([k, cc]) => { cc.visible = k === g.craft })
        c.visible = true
        c.position.set(g.p.x, g.p.y + (g.craft === 'plane' ? 0.9 : g.craft === 'glider' ? 1.1 : 1.4), g.p.z)
        c.rotation.set(-g.pitch * 0.75, -g.heading + Math.PI, g.roll * 0.9, 'YXZ')
        // #3331 item 2 — grounded posture: the wheels-down hull sits low on
        // its gear with a nose-up trim, so a rollout reads as a machine with
        // ground contact, not a low hover (renderer-only; the sim is clean).
        if (g.craft === 'plane' && g.ground) { c.position.y -= 0.14; c.rotation.x -= 0.07 }
        // #3344 — parked read: the hull sits LOW on the deck (the chocks take
        // the weight) and the flame dies — a settled machine, not a hover.
        if (g.craft === 'belt' && g.park) c.position.y = g.p.y + 0.45
        if (g.craft === 'plane') {
            c.userData.prop.rotation.z = t * (8 + g.speed * 0.9)
            // #3300 item 2 — the load tell. Streak length, glow and heat all
            // ride fx.raw (the pre-duck load, so driving through rain still
            // shows the engine WORKING even while the bed ducks); the two
            // flames flicker off the deterministic sim clock, not a RNG.
            const ex = c.userData.exhaust
            const load = fx && Number.isFinite(fx.raw) ? clamp(fx.raw / 0.034, 0, 1) : 0
            const show = load > 0.04 && g.respawnT <= 0
            ex.L.visible = ex.R.visible = show
            if (show) {
                // #3362 item 2 — on a 390px portrait canvas (and lite CI's
                // 426) the tell shrank toward a pixel: scale it up on small
                // render targets (short side < 560 device px) and hold a
                // visibility floor so a loaded engine always reads, while the
                // whitening-when-hot law still rewards full load.
                const legible = clamp(560 / Math.max(1, Math.min(canvas.width || 640, canvas.height || 360)), 1, 2.2)
                const len = (0.45 + load * 2.2) * legible
                const sx = (1 + load * 0.7) * legible
                ex.L.scale.set(sx, len * (0.8 + 0.2 * Math.sin(t * 41)), sx)
                ex.R.scale.set(sx, len * (0.8 + 0.2 * Math.sin(t * 41 + 2.1)), sx)
                ex.mat.opacity = Math.min(0.75, Math.max(0.18, load * (0.3 + 0.45 * load)))
                ex.mat.color.setRGB(1, 0.48 + 0.42 * load, 0.2 + 0.55 * load)
            }
        }
        // #3375 — the gear spring. Down-and-lock on approach or any grounded
        // hull, retracted away after liftoff/abort. Renderer-only, never
        // hashed. The lock gets a small puff of asphalt when the hull is
        // down — the spring itself already overshoots into a bounce.
        const gear = c.userData.gear
        if (gear) {
            const floorY = Math.max(g.world.terrainHeight(g.p.x, g.p.z), g.world.waterHeightAt(g.p.x, g.p.z, t))
            const altAgL = g.p.y - floorY
            const target = g.craft === 'plane' && g.respawnT <= 0 && g.ditchT <= 0
                && (g.ground || (g._depart <= 0 && altAgL < 12)) ? 1 : 0
            const dtC = Math.min(dt, 1 / 30)
            gearV += (64 * (target - gearT) - 9 * gearV) * dtC
            gearT += gearV * dtC
            const vis = gearT > 0.03
            const spin = t * (6 + g.speed * 0.8)
            for (const gr of [...gear.mains, gear.nose]) {
                gr.mount.visible = vis
                if (!vis) continue
                const L = gr.strutLen * gearT
                gr.strut.scale.y = L
                gr.strut.position.y = -L / 2
                gr.wheel.position.y = -L - gr.wheelR
                gr.wheel.rotation.x = spin
            }
            if (target === 1 && !gearLocked && gearT > 0.93) {
                gearLocked = true
                if (g.ground || altAgL < 1.5) burst(g.p.x, floorY + 0.15, g.p.z, [0.85, 0.8, 0.64], 6, 1.3)
            } else if (target === 0) gearLocked = false
        }
        if (g.craft === 'belt') {
            const fl = c.userData.flame
            const parked = !!g.park
            fl.visible = !parked && g.thrusting
            fl.scale.y = 0.7 + Math.abs(Math.sin(t * 30)) * 0.5
            fl.scale.x = 2.4; fl.scale.z = 2.4
            c.userData.chocks.visible = parked
        }

        // #3331 item 2 — dust streaks off the mains: asphalt gripping the
        // hull. View-side tick-rate emission; the sim never sees it.
        // #3370 item 6 — plumes are earned: emission scales with deck speed,
        // so a parked belt (locked, 0 m/s) never puffs and a hot rollout
        // spits hard. dustFlow is the same pure law the cabinet's touchdown
        // puff uses.
        {
            const deckRoll = (g.craft === 'plane' && g.ground) || (g.craft === 'belt' && g.park)
            const flow = deckRoll ? dustFlow(g.speed) : 0
            if (flow > 0.02) {
                if (++dustTick % 3 === 0) {
                    const bx = g.p.x - Math.sin(g.heading) * 3.4, bz = g.p.z - Math.cos(g.heading) * 3.4
                    const bd = Math.max(g.world.terrainHeight(bx, bz), g.world.waterHeightAt(bx, bz, t))
                    burst(bx, bd + 0.25, bz, [0.82, 0.76, 0.6], 2 + Math.round(flow * 3), 0.8 + flow * 1.2)
                }
            } else dustTick = 0
        }

        // blob shadow: pressed onto whatever is under the hull (land or the
        // live swell). Sample the blob's edges too so it rides a slope instead
        // of clipping through it, and fade the whole thing out high up.
        {
            const gy = (x, z) => Math.max(g.world.terrainHeight(x, z), g.world.waterHeightAt(x, z, t))
            // #3331 — a rolling hull presses its shadow: tighter, darker, the
            // ground contact the chase-cam can finally read.
            const grounded = g.craft === 'plane' && g.ground
            const span = SHADOW_SPAN[g.craft] * (1 + Math.max(0, g.p.y - gy(g.p.x, g.p.z)) * 0.014) * (grounded ? 0.88 : 1)
            const gx = g.p.x, gz = g.p.z
            const groundY = Math.max(gy(gx, gz),
                gy(gx + span * 0.5, gz), gy(gx - span * 0.5, gz),
                gy(gx, gz + span * 0.5), gy(gx, gz - span * 0.5))
            const agl = g.p.y - groundY
            if (agl > -0.5 && agl < 110) {
                shadowMesh.visible = true
                shadowMesh.position.set(gx, groundY + 0.22, gz)
                shadowMesh.scale.set(span, span, 1)
                shadowMesh.material.opacity = (grounded ? 0.55 : 0.4) * Math.pow(1 - agl / 110, 1.6)
            } else {
                shadowMesh.visible = false
            }
        }

        // #3331 item 4 — the ground board shouts what the gauge knows: a hull
        // on short final drifting toward the crab limit makes RUNWAY glow hot.
        if (windBoard) {
            const tell = g.craft === 'plane' && g.phase === 'free' && !g.ground && g.respawnT <= 0
                ? scuffTell(g.world, g.p.x, g.p.z, g.heading, g.p.y) : null
            const hot = tell && tell.tell >= 0.55
            windBoard.material.color.setRGB(1, hot ? 0.45 + 0.12 * Math.sin(t * 9) : 1, hot ? 0.3 : 1)
        }

        // crates
        for (let i = 0; i < cratePool.length; i++) {
            const cr = g.crates[i]
            cratePool[i].visible = !!cr
            if (cr) cratePool[i].position.set(cr.x, cr.y, cr.z)
        }

        // particles
        for (let i = 0; i < PN; i++) {
            if (pLife[i] > 0) {
                pLife[i] -= dt * 1.6
                pVel[i * 3 + 1] -= 9 * dt
                pPos[i * 3] += pVel[i * 3] * dt
                pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt
                pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt
            } else {
                pPos[i * 3 + 1] = -50
            }
        }
        pGeo.attributes.position.needsUpdate = true
        pGeo.attributes.color.needsUpdate = true

        // camera
        const fwdX = Math.sin(g.heading), fwdZ = Math.cos(g.heading)
        const trail = g.craft === 'belt' ? 15 : 20
        const lift = g.craft === 'belt' ? 5.5 : 8
        tmp.set(g.p.x - fwdX * trail, g.p.y + lift - g.vy * 0.35, g.p.z - fwdZ * trail)
        camPos.lerp(tmp, 1 - Math.pow(0.0018, dt))
        camLook.lerp(tmp.set(g.p.x + fwdX * 14, g.p.y + 1 - g.vy * 0.5, g.p.z + fwdZ * 14), 1 - Math.pow(0.0008, dt))
        camera.position.copy(camPos)
        camera.lookAt(camLook)
        const fovT = g.craft === 'plane' ? 60 + clamp((g.speed - 32) * 0.45, 0, 16) : g.craft === 'glider' ? 58 : 64
        camera.fov = lerp(camera.fov, fovT, 1 - Math.pow(0.01, dt))
        camera.updateProjectionMatrix()
        snapSea() // #12171 gap 1 — the sea rides THIS frame's camera

        // #3272 item 3 — the sky's dim band aims where the cell STANDS, from
        // this frame's camera (after the chase-cam move, so it matches the
        // pixels the painted clouds land on).
        const sd = world.skyDimDir(t, camera.position.x, camera.position.y, camera.position.z)
        skyMat.uniforms.uStormDir.value.set(sd.x, sd.y, sd.z)
        skyMat.uniforms.uCam.value.copy(camera.position)

        const seen = new Set()
        if (remoteList) {
            for (const rm of remoteList) {
                const rg = rm && rm.g
                if (!rg || rg.tick <= 0) continue
                const rs = remoteSet(rm.seat)
                seen.add(rm.seat)
                rs.grp.visible = true
                rs.grp.position.set(rg.p.x, rg.p.y + (rg.craft === 'plane' ? 0.9 : rg.craft === 'glider' ? 1.1 : 1.4), rg.p.z)
                // the same attitude law the own hull wears — a wing reads the
                // same from any sky; the beacon pulse keeps the seat identity
                // legible even at distance (renderer-only, never hashed)
                rs.grp.rotation.set(-rg.pitch * 0.75, -rg.heading + Math.PI, rg.roll * 0.9, 'YXZ')
                rs.beacon.material.opacity = 0.55 + 0.35 * Math.sin(t * 4 + rm.seat * 1.7)
                // #3447 item 3 — nameplate law: scale ∝ range keeps the type at
                // one screen height from a far duel down to close escort; it
                // fades out inside ~24 m (where the tinted hull and pulsing
                // beacon already answer) and dims past the haze line so four
                // plates never turn the sky into signage.
                const d = camera.position.distanceTo(rs.grp.position)
                const ps = Math.min(7.5, Math.max(0.9, d * 0.047))
                rs.plate.position.set(rg.p.x, rs.grp.position.y + 3.1 + ps * 0.5, rg.p.z)
                rs.plate.scale.set(ps * 4.44, ps, 1) // the 320×72 label canvas aspect
                rs.plate.material.opacity = Math.min(Math.max(0, (d - 24) / 16), Math.max(0.35, (320 - d) / 80))
                Object.entries(rs.clones).forEach(([k, cc]) => { cc.visible = k === rg.craft })
                if (rg.respawnT > 0) rs.grp.visible = false // their crew has her
                rs.plate.visible = rs.grp.visible && rs.plate.material.opacity > 0.02
            }
        }
        Object.entries(remoteCraft).forEach(([seat, rs]) => { if (!seen.has(Number(seat))) rs.grp.visible = rs.plate.visible = false })
        renderer.render(scene, camera)
    }

    const orbitAttract = (g, dt) => {
        // attract camera: a slow vista sweep of the isle. #3370 item 5 — the
        // old loop passed the strip small and low in frame, so once per
        // cycle, as the south leg crests, the look glides down the coast onto
        // the airfield: the painted numbers, the flying sock and the RUNWAY
        // board sell themselves on the idle screen. Camera path only — the
        // attract autopilot still flies its mat-bound line (#3310 honesty).
        // #3362 item 1 — portrait opens the fov (a fixed 62° squeezes a
        // 390-wide frame to ~31° horizontal and cuts the isle in half), and
        // the camera pans a sun-side arc (SW↔WNW, ~84 s) instead of a full
        // circle: the sun sits WSW, so half of the old loop framed the isle's
        // shaded faces as a black slab. The south apex still crosses, so the
        // coast glide keeps its cue; the storm rides behind the isle, and the
        // cell is never painted from inside (flight gets them all back).
        const a = -0.55 + 1.35 * Math.sin(g.t * 0.075) // SW-biased pan, ~84 s sweep
        const portrait = camera.aspect < 0.8
        const R = portrait ? 440 : 480
        const H = portrait ? 112 : 130
        tmp.set(Math.sin(a) * R, H, -40 + Math.cos(a) * R)
        camPos.lerp(tmp, 1 - Math.pow(0.02, dt))
        camera.position.copy(camPos)
        const south = Math.pow(Math.max(0, (Math.cos(a) + 1) / 2), 3) // 1 at the south apex
        camLook.lerp(tmp.set(50 * south, (portrait ? 20 : 30) - 10 * south, -40 + 190 * south), 1 - Math.pow(0.01, dt))
        camera.lookAt(camLook)
        // time-based (not frame-based): software-rendered CI churns frames at
        // a trickle, and the old fixed 0.02/frame never reached the portrait
        // target there — same feel at 60 fps, honest convergence below it.
        camera.fov = lerp(camera.fov, portrait ? 72 : 62, 1 - Math.pow(0.3, dt))
        camera.updateProjectionMatrix()
        snapSea() // #12171 gap 1 — the sea rides the attract camera too
        // The vista orbit existed only as camera math — nothing ever pointed a
        // draw at it, so the canvas sat empty behind the SKYWARD card on every
        // load (found in the #3300 audit). Drive the clock uniforms and draw;
        // and since no hull is flying in attract, park the craft and the blob
        // shadow out of the shot (render() turns them back on with play).
        Object.values(craft).forEach((cc) => { cc.visible = false })
        shadowMesh.visible = false
        showCell(world.stormAt(camera.position.x, camera.position.z, g.t).s <= 0.05)
        // The painted cell follows the weather in attract too (#3267's law
        // lives in render(); since the vista draws it, it owes the drift).
        const cellP = world.stormPos(g.t)
        stormCell.position.set(cellP.x - world.storm.x, 0, cellP.z - world.storm.z)
        // Attract is a fair-weather postcard: the rain shafts belong to the
        // flight, not the title card (as a vista prop the shafts read as a
        // dark slab across the isle, especially on software-rendered phones).
        rain.visible = false
        seaMat.uniforms.uTime.value = g.t
        seaMat.uniforms.uCam.value.copy(camera.position)
        skyMat.uniforms.uFlash.value = world.stormFlash(g.t)
        // Fair-weather postcard: no rain shafts across the title card (they
        // read as a dark slab in a vista; flight re-enables them every frame).
        rain.visible = false
        seaMat.uniforms.uTime.value = g.t
        seaMat.uniforms.uCam.value.copy(camera.position)
        skyMat.uniforms.uFlash.value = world.stormFlash(g.t)
        const sd = world.skyDimDir(g.t, camera.position.x, camera.position.y, camera.position.z)
        skyMat.uniforms.uStormDir.value.set(sd.x, sd.y, sd.z)
        skyMat.uniforms.uCam.value.copy(camera.position)
        renderer.render(scene, camera)
    }

    const dispose = () => {
        scene.traverse((o) => {
            if (o.geometry) o.geometry.dispose()
            if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
                Object.values(m).forEach((v) => { if (v && v.isTexture) v.dispose() })
                m.dispose()
            })
        })
        shoreTex.dispose() // #12171 gap 1 — uniforms aren't reached by the traverse
        renderer.dispose()
    }

    resize()
    return { render, orbitAttract, resize, dispose, burst, camera, cellVisible: () => stormCell.visible }
}
