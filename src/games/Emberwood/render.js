// EMBERWOOD — HD-2D renderer: pixel sprites and tiles on a lit 3D diorama.
//
// Coordinate convention: X = east (tileX*TS), Y = south (tileY*TS), Z = height.
// The camera perches south-above and looks north-down (Octopath's tilted stage).
// A +Z-up stage viewed from above with camera.up=(0,-1,0) puts north on top but
// mirrors the X axis (screen-right = world west), so every view-space x passes
// through FX() — east reads right on screen, matching the tile data (#772).
// Floor planes keep their default +Z normal (they face the sky); blob shadows
// lie flat on them. Sprites billboard to the camera. Post chain: bright → blur →
// bloom, big-radius soft blur mixed by tilt-shift focus on the hero, vignette.
// `?lite=1` skips post + shadows.

import * as THREE from 'three'
import { SCREENS, TS, SW, SH, tileAt } from './world.js'
import { up2 } from './art.js'

const WALL_H = 12
const FX = (x) => SW * TS - x

// #789 living foliage — one deterministic wind field drives every plant. The
// vale breathes: gusts (slow gain) ride over two swells so no two spots rock
// in lockstep. Trees sway slow and wide, bushes rustle fast and tight, tall
// grass shivers as a texture offset (the blades shift inside their tile).
export const WIND = {
    gust: (x, y, t) => 0.55 + 0.45 * Math.sin(t * 0.37 + x * 0.008 - y * 0.011),
    field: (x, y, t, sp, ph) => Math.sin(t * sp + x * 0.05 + y * 0.03 + ph) * 0.65 + Math.sin(t * sp * 0.47 - y * 0.041 + x * 0.013 + ph * 1.7) * 0.35,
    tree: (x, y, t) => WIND.field(x, y, t, 1.35, 0) * WIND.gust(x, y, t) * 0.05,
    bush: (x, y, t) => WIND.field(x, y, t, 3.1, 1.9) * WIND.gust(x, y, t) * 0.09,
    grass: (x, y, t) => WIND.field(x, y, t, 2.6, 0.7) * WIND.gust(x, y, t) * 0.06,
}

const SOLID_H = { '#': WALL_H, 'T': 2, 'H': WALL_H, 'R': WALL_H, '=': 5, 'I': 3, 'v': WALL_H }

// #939 shelf pull — the vale's tree/bush mass is real shelf models (#637), not
// painted quads, so the facing law (#901) runs through a game: facingOf(id)
// decides each prop's stance — 'radial' gets a deterministic yaw and stands
// upright on the stage, '+z' billboards square to the camera, 'rigged' keeps
// its pose. If the shelf never attaches, the painted billboards below carry
// the look; the upgrade degrades whole (#638 pattern).
export const SHELF_DECOR = {
    trees: ['tree_pine', 'tree_oak', 'tree_pine_tall'],
    bush: 'bush',
}

// #968 NPC billboards, painted 14x18. The town keeper wears his red livery; the
// elder, grey and ruddy-haired; the colporter is the *secret* travelling merchant
// — hooded, face in shadow, a leather satchel — so he reads as no one's
// shopkeeper. Keyed by id (the colporter is kind:'shop' too), so a new npc with
// a fresh id falls through to the plain robe.
export const NPC_LIVERY = {
    keeper: { body: '#a04a3c', face: '#e8b48a', cap: '#3c2c1c' },
    colporter: { robe: '#463a52', hood: '#5c4a6a', face: '#170f1b', satchel: '#8a6a44' },
    plain: { body: '#7a6a8a', face: '#e8b48a', hair: '#cfc8dc' },
}

// #981 the townsfolk breathe. Each npc gets a deterministic rhythm from its id
// (no two stand in lockstep): a slow squash-breath anchored at the feet, a lean
// toward the hero (rotateZ on the billboard; the camera x-axis is (-1,0,0), so a
// positive lean tips the top east), and a left/right flip when the hero crosses
// to the other side (deadband 12px so passing above/below never jitter-flips).
export const NPC_IDLE = { bob: 0.035, lean: 0.1, deadband: 12, leanK: 0.004 }
export function npcRhythm(id) {
    let h = 7
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0
    h = Math.abs(h)
    return { phase: (h % 628) / 100, spd: 1.8 + (h % 5) * 0.12 }
}
export function paintNpc(n) {
    const cnv = document.createElement('canvas'); cnv.width = 14; cnv.height = 18
    const g = cnv.getContext('2d')
    const L = n.id === 'colporter' ? NPC_LIVERY.colporter : (n.kind === 'shop' ? NPC_LIVERY.keeper : NPC_LIVERY.plain)
    if (n.id === 'colporter') {
        g.fillStyle = L.robe; g.fillRect(3, 6, 8, 8)        // the hooded robe
        g.fillStyle = L.hood; g.fillRect(3, 0, 8, 6)        // hood over the head
        g.fillStyle = L.face; g.fillRect(4, 2, 6, 4)        // face in the hood's shadow
        g.fillStyle = L.satchel; g.fillRect(8, 8, 3, 3)     // a leather satchel, slung at his hip
    } else {
        g.fillStyle = L.body; g.fillRect(3, 6, 8, 8)
        g.fillStyle = L.face; g.fillRect(4, 1, 6, 5)
        g.fillStyle = (n.kind === 'shop' ? L.cap : L.hair); g.fillRect(3, 0, 8, 2)
    }
    // #1511 the townsfolk ride the same 2x pass as the floor, or they read
    // chunkier than the vale around them on the first screen.
    return up2(cnv)
}

// #829 crisp: full quality renders at device resolution (css px x dpr, capped)
// so lighting, bloom, vignette and geometry edges read smooth on phone+desktop;
// the sprite/tile textures stay NearestFilter, so the pixel art keeps its
// identity. `?lite=1` pins the CI buffer to the logical 480x288. Blur radii are
// uv-space (res uniform stays logical), so the look is identical, just sampled
// at more pixels.
const MAX_LONG = 1280
const DPR_CAP = 2

// #6125 art: post-chain tuning lives in one named object so
// scripts/emberwoodcheck.mjs can pin it. The tilt-shift focus must NOT cover
// the playfield: on this perched camera the whole diorama sits at mid
// distance, so a band starting at 0.16 blurred every prop (soft sprites,
// bleed-halos on the void) and lost the HD-2D crisp-in-lit-diorama read.
// The soft band now starts past the town ring and mixes gently; distance
// corners still fall off for depth.
export const POST = {
    bloomMix: 0.7,
    softMix: 0.32,
    softBand: [0.3, 0.6],
    softRadius: 1.7,
}

// #11080: the visible-source law (#11066) — every sign message must have a
// post readable on screen. A sign keyed to an `I` tile wears its post from the
// tile loop; a sign keyed to walkable floor (town's (13,3)/(1,8), the vale's
// gate signs, the dungeons' bossHint boards) answered a press with a bubble
// and no visible source. These are the tiles the object loop boards with the
// same 16×16 post billboard the `I` tiles wear — the renderer draws exactly
// this list, and the harness proves it covers every sign in every room.
// Render-only: the tile stays walkable; topology, paths and the proven route
// never move.
export function signPostTiles(s) {
    return (s.signs || []).filter(v => tileAt(s, v.x, v.y) !== 'I')
}

export function createRenderer(canvas, { lite = false, width = 480, height = 288 } = {}) {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, preserveDrawingBuffer: true })
    renderer.setPixelRatio(1)
    renderer.setSize(width, height, false)
    renderer.shadowMap.enabled = !lite
    renderer.shadowMap.type = THREE.PCFShadowMap
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    // #12149 dusk-amber pass: 1.35 left the workbench margin near-black and
    // the grass at dark-moss luminance under the low sun; 1.45 lifts the whole
    // diorama a stop so the amber grade reads on green, not just on roofs.
    // #13476 rung-7 pass: exposure stays 1.45 (the cave torch pins ride it);
    // the dusk-amber carrier is delivered by the per-leg key/fill table below.
    renderer.toneMappingExposure = 1.45
    const gl2 = renderer.capabilities.isWebGL2

    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#1a1626')

    const aspect = width / height
    // #959: full-bleed portrait. viewH grows on narrow aspects so the world
    // width never drops below COVER_W — the 16-tile screen keeps its east/west
    // columns (today's 4:3 portrait framed exactly 280 units) and the extra
    // height lands in the diorama's dark ground instead of letterbox bars.
    const BASE_VIEW_H = 210
    const COVER_W = 280
    let viewH = Math.max(BASE_VIEW_H, COVER_W / aspect)
    const camera = new THREE.OrthographicCamera(-viewH * aspect / 2, viewH * aspect / 2, viewH / 2, -viewH / 2, 1, 900)
    const CAM_Y = 88 + 120 // perch south of the screen centre
    camera.position.set(128, CAM_Y, 150)
    camera.up.set(0, -1, 0)
    camera.lookAt(128, 88, 2)
    // #1063 charge squeeze: while the Gale Charm winds up the ortho frustum
    // eases in ~6% and the vignette tightens (both ease back on release).
    let chargeZ = 1

    // #4416 art pass: the vale is the declared "dusk-amber" mood, but a bright
    // cool sky fill (0xbfd8ff) flooded every shadow blue and flattened ground,
    // trees and rock into one murky band. Warm the sky to dusk rose-amber and
    // let the amber sun be the key: deeper shadow separation, warm light, the
    // mood the palette already promises. Intensity trimmed so the sun leads.
    // (These are fallbacks — the per-leg table at setScreen owns the values.)
    const hemi = new THREE.HemisphereLight(0xd8b49a, 0x463422, 1.02)
    scene.add(hemi)
    const sun = new THREE.DirectionalLight(0xffc987, 2.5)
    // #12149 dusk-amber pass: the diorama floor faces +Z (the camera side),
    // not +Y — the old sun (y=200, z=150) hit it at cos 0.54 while the flat
    // hemi fill out-shone it (the round-43 murk: dark-moss grass, roofs the
    // only warm things). (y=230, z=220) lifts the floor's cos to 0.66 and
    // keeps a 3/4 key: shadows still rake up-screen, dusk read intact.
    sun.position.set(FX(-80), 230, 220)
    sun.target.position.set(128, 88, 0)
    if (!lite) {
        sun.castShadow = true
        sun.shadow.mapSize.set(1024, 1024)
        sun.shadow.camera.left = -180; sun.shadow.camera.right = 180
        sun.shadow.camera.top = 180; sun.shadow.camera.bottom = -180
        sun.shadow.camera.near = 1; sun.shadow.camera.far = 600
        sun.shadow.bias = -0.0018
    }
    scene.add(sun); scene.add(sun.target)
    const lantern = new THREE.PointLight(0xffb36b, 0, 90, 1.4)
    scene.add(lantern)
    const torchLights = []
    for (let i = 0; i < 4; i++) {
        const l = new THREE.PointLight(0xff9a3c, 0, 72, 1.3)
        scene.add(l); torchLights.push(l)
    }

    const makeTex = (cnv) => {
        const t = new THREE.CanvasTexture(cnv)
        t.magFilter = THREE.NearestFilter
        t.minFilter = THREE.NearestFilter
        t.generateMipmaps = false
        t.colorSpace = THREE.SRGBColorSpace
        return t
    }
    let TEX = null
    const texCache = new Map()
    const T = (key) => {
        if (!TEX) return null
        const raw = key.split('/').reduce((o, k) => o && o[k], TEX)
        if (!raw) return null
        if (!texCache.has(key)) texCache.set(key, makeTex(raw))
        return texCache.get(key)
    }

    const mkRT = (w, h, srgb = false, samples = 0) => {
        const opts = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }
        if (samples > 0 && gl2) opts.samples = samples
        const rt = new THREE.WebGLRenderTarget(w, h, opts)
        if (srgb) rt.texture.colorSpace = THREE.SRGBColorSpace
        return rt
    }
    let bufW = width, bufH = height
    let samples = 0
    const rtScene = mkRT(bufW, bufH, true, 4)
    const rtA = mkRT(bufW / 2, bufH / 2)
    const rtB = mkRT(bufW / 2, bufH / 2)
    const rtC = mkRT(bufW / 2, bufH / 2)
    const rtD = mkRT(bufW / 2, bufH / 2)
    samples = lite ? 0 : (gl2 ? 4 : 0)

    // #829: match the drawing buffer to the canvas's CSS size x devicePixelRatio
    // (capped DPR_CAP x MAX_LONG); lite stays at the logical resolution.
    function resize() {
        const cw = canvas.clientWidth || width
        const ch = canvas.clientHeight || height
        let bw, bh
        if (lite) {
            // #959: lite follows the box aspect too — landscape stays pinned at
            // the 480-wide CI buffer, portrait gets a 640-tall narrow buffer so a
            // full-bleed phone never stretches the scene.
            const bar = cw / ch
            if (bar >= 1) { bw = width; bh = Math.round(width / bar) }
            else { bh = 640; bw = Math.round(640 * bar) }
        } else {
            const dpr = Math.min(window.devicePixelRatio || 1, DPR_CAP)
            bw = Math.round(cw * dpr)
            bh = Math.round(ch * dpr)
            const long = Math.max(bw, bh)
            if (long > MAX_LONG) {
                const k = MAX_LONG / long
                bw = Math.round(bw * k); bh = Math.round(bh * k)
            }
        }
        bw = Math.max(2, bw); bh = Math.max(2, bh)
        if (bw === bufW && bh === bufH) return
        bufW = bw; bufH = bh
        renderer.setSize(bw, bh, false)
        rtScene.setSize(bw, bh)
        const hw = Math.max(1, Math.round(bw / 2)), hh = Math.max(1, Math.round(bh / 2))
        rtA.setSize(hw, hh); rtB.setSize(hw, hh); rtC.setSize(hw, hh); rtD.setSize(hw, hh)
        const ar = bw / bh
        viewH = Math.max(BASE_VIEW_H, COVER_W / ar)
        camera.left = -viewH * ar / 2; camera.right = viewH * ar / 2
        camera.top = viewH / 2; camera.bottom = -viewH / 2
        camera.updateProjectionMatrix()
    }
    const quadGeo = new THREE.PlaneGeometry(2, 2)
    const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    const quad = new THREE.Mesh(quadGeo, null)
    const quadScene = new THREE.Scene()
    quadScene.add(quad)

    const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }'
    const brightMat = new THREE.ShaderMaterial({
        uniforms: { tSrc: { value: null } },
        vertexShader: VS,
        fragmentShader: 'uniform sampler2D tSrc; varying vec2 vUv; void main(){ vec3 c=texture2D(tSrc,vUv).rgb; float l=dot(c,vec3(.25,.6,.15)); gl_FragColor=vec4(c*smoothstep(0.55,0.92,l),1.0); }',
    })
    const blurMat = new THREE.ShaderMaterial({
        uniforms: { tSrc: { value: null }, dir: { value: new THREE.Vector2(1, 0) }, r: { value: 1.0 }, res: { value: new THREE.Vector2(width, height) } },
        vertexShader: VS,
        fragmentShader: 'uniform sampler2D tSrc; uniform vec2 dir; uniform float r; uniform vec2 res; varying vec2 vUv; void main(){ vec2 px=dir*r/res; vec3 s=texture2D(tSrc,vUv).rgb*0.227; s+=texture2D(tSrc,vUv+px*1.384).rgb*0.316; s+=texture2D(tSrc,vUv-px*1.384).rgb*0.316; s+=texture2D(tSrc,vUv+px*3.230).rgb*0.070; s+=texture2D(tSrc,vUv-px*3.230).rgb*0.070; gl_FragColor=vec4(s,1.0); }',
    })
    const compMat = new THREE.ShaderMaterial({
        uniforms: { tScene: { value: null }, tBloom: { value: null }, tSoft: { value: null }, focus: { value: new THREE.Vector2(0.5, 0.5) }, vig: { value: 0 }, grade: { value: new THREE.Color(1, 1, 1) }, gradeMix: { value: 0 } },
        vertexShader: VS,
        fragmentShader: `
uniform sampler2D tScene; uniform sampler2D tBloom; uniform sampler2D tSoft;
uniform vec2 focus; uniform float vig; uniform vec3 grade; uniform float gradeMix; varying vec2 vUv;
vec3 lin2srgb(vec3 c){
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
}
void main(){
  vec3 c = texture2D(tScene, vUv).rgb;
  c += texture2D(tBloom, vUv).rgb * ${POST.bloomMix};
  float f = smoothstep(${POST.softBand[0]}, ${POST.softBand[1]}, distance(vUv, focus));
  c = mix(c, texture2D(tSoft, vUv).rgb, f * ${POST.softMix});
  // #10504 gap 2: the declared dusk-amber grade, per screen. The vale legs wear
  // it (amber multiply over the green); town wears its own dusk sky, the dark
  // legs their torch-orange and the snowline its cold blue-white, so gradeMix
  // is 0 for everything but the open vale.
  c = mix(c, c * grade, gradeMix);
  float v = 1.0 - (0.4 + vig) * pow(length(vUv - 0.5) * 1.42, 2.2);
  c *= clamp(v, 0.55, 1.0);
  // The scene RT samples back as linear; the canvas is blitted raw, so encode
  // here or the whole diorama lands near-black (#773 — measured mean 15.8/255
  // on town in plain Chrome, lite path 58). WebKit and Blink agree once the
  // encode lives in the shader instead of depending on the framebuffer.
  gl_FragColor = vec4(lin2srgb(c), 1.0);
}`,
    })

    let screenGroup = new THREE.Group()
    scene.add(screenGroup)
    // #7727 scout: the valley floor under the margins. On a phone portrait the
    // 16x11 diorama is a quarter-height band (#959 keeps the east/west columns
    // at viewW 280) and everything above and below it was flat sky colour —
    // the vale read as a stamp on dead space. The skirt lays a grain ground in
    // the screen's own tone, dark edge silhouettes seeded per screen, and a
    // distance falloff under and around the island so the margins read as the
    // vale continuing. Render-only: the sim, solver and bot never see it, and
    // the camera and #959's gates stay exactly where they are.
    let skirtGroup = new THREE.Group()
    scene.add(skirtGroup)
    resize()
    let currentScreen = null
    let structureSig = ''
    const staticMeshes = []
    const canopies = []
    const bushes = []
    const grassTiles = []
    // #7754 pond pass: shore-foam strips and drifting sun glints over water —
    // animated from waterTime in draw(), cleared per screen in disposeScreen.
    const foamStrips = []
    const glintStrips = []
    // #8268 ripple rings: one expanding ring per glint, thrown at the glint's
    // peak in draw() — the shimmer reads as an event on the water. Cleared per
    // screen in disposeScreen, like the strips above. Render-only.
    const rippleRings = []
    // #8488 dark-room floor seams: dark&&!snow floor tiles wear T.floorSeam as
    // an emissive map whose intensity sync() eases with the hero's distance
    // from the lantern, so the stone grid reads a few tiles around the player
    // and the room stays dark beyond. Render-only; cleared per screen.
    const darkFloorSeams = []
    // #7844 pond-life pass: per-tile water clones (each crests on its own
    // phase, so the surface never slides as one slab), the gliding sun sheen,
    // and the live pond bbox (frame pixels, for the harness) — all cleared
    // per screen in disposeScreen. Render-only: the sim never sees these.
    const waterTiles = []
    let sheen = null
    // #10370 scout round 23: the water's own tint for this screen, captured at
    // build and handed to the harness through water().tint — the dark branch
    // below is what the gate proves (a cave pond must not wear the vale's
    // daylight pale). Render state only; the sim never sees it.
    let waterTint = null
    let waterBoxLive = null
    // #7752 snowline: falling flakes on snow screens — wrapped fall + sway in
    // draw(), spawned per screen in buildScreen, cleared in disposeScreen.
    const snowStrips = []
    const braziers = []
    const vents = []
    const signPostsDrawn = [] // #11080: every sign post built for this screen (tile `I` seats + floor billboards)
    const dynamic = { doors: new Map(), cracks: new Map(), chests: new Map(), switches: new Map(), npcs: new Map() }

    // #939 shelf state: templates load once; geometry/material maps are shared
    // across clones and screens, so disposeScreen must never free them.
    let shelf = null
    let lastScreenArgs = null
    const shelfShared = new Set()

    async function attachShelf() {
        try {
            const { loadModel, facingOf } = await import('../../utils/modelShelf.js')
            const ids = [...new Set([...SHELF_DECOR.trees, SHELF_DECOR.bush])]
            const loaded = await Promise.all(ids.map(async (id) => ({ id, root: await loadModel(id), facing: await facingOf(id) })))
            if (loaded.some((l) => !l.root || !l.facing)) return
            const map = {}
            for (const l of loaded) {
                const box = new THREE.Box3().setFromObject(l.root)
                const size = box.getSize(new THREE.Vector3())
                const src = l.root.clone(true)
                src.traverse((o) => {
                    if (o.geometry) shelfShared.add(o.geometry)
                    if (o.material) {
                        shelfShared.add(o.material)
                        if (o.material.map) shelfShared.add(o.material.map)
                    }
                })
                map[l.id] = { src, facing: l.facing, h: size.y || size.z || 1 }
            }
            shelf = map
            if (currentScreen && lastScreenArgs) buildScreen(...lastScreenArgs)
        } catch { shelf = null }
    }

    const STAND_UP = Math.PI / 2

    // #10315: the town's dusk-light pass. The look page names the vale's mood
    // dusk amber, but TOWN wore daylight: cool flat air, midday-green ground,
    // no cast on the shading. One warm multiplier over the ground / prop /
    // sprite materials, town screen only — every other screen stays
    // byte-identical. Render-only: the sim, solver and bot never see it.
    const DUSK_CAST = [1.0, 0.85, 0.66]
    function duskCast(mats) {
        const seen = new Set() // a house's six faces share one material — tint once
        for (const m of mats || []) {
            if (!m || !m.color || seen.has(m)) continue
            seen.add(m)
            const c = m.color
            c.setRGB(Math.min(1, c.r * DUSK_CAST[0]), Math.min(1, c.g * DUSK_CAST[1]), Math.min(1, c.b * DUSK_CAST[2]))
        }
    }
    let townPass = false // set per build: putShelfProp tints without a param
    let bgTex = null     // the town's gradient sky, disposed on every rebuild

    // Place one shelf prop on the stage (origin on the ground, Y-up model into
    // Z-up stage via rotation.x = 90°; fronted ids billboard to the camera).
    function putShelfProp(id, x, y, targetH, yaw, tint = 1) {
        const t = shelf && shelf[id]
        if (!t) return null
        const src = t.src.clone(true)
        const mats = []
        src.traverse((o) => {
            if (!o.isMesh) return
            o.material = o.material.clone()
            mats.push(o.material)
            if (!lite) o.castShadow = true
        })
        // #6733 art pass — the vale's canopy should not read as a hedge row of
        // identical bleached conifers. tint in [0,1]: 0 = cool deep pine,
        // 1 = warm sunlit. Every tree picks its own per-tile value, so nearby
        // trees never share one silhouette or colour (and re-entering the
        // screen keeps the same identity — deterministic per-tile).
        if (tint !== 1) src.traverse((o) => {
            if (!o.isMesh) return
            const m = o.material, c0 = m.color
            const cool = [0.25, 0.48, 0.95], warm = [1.40, 1.45, 0.50]
            const r = cool[0] + (warm[0] - cool[0]) * tint
            const g = cool[1] + (warm[1] - cool[1]) * tint
            const b = cool[2] + (warm[2] - cool[2]) * tint
            m.color.setRGB(Math.min(1.4, c0.r * r), Math.min(1.4, c0.g * g), Math.min(1.4, c0.b * b))
        })
        if (townPass) duskCast(mats)
        src.scale.setScalar(targetH / t.h)
        if (t.facing === '+z') src.quaternion.copy(camera.quaternion)
        // #2440: yaw BEFORE stand-up (rotating about the model's own +Y while
        // it is still the world-vertical axis) so every yaw leaves it upright
        // and only spins it on the turntable. rotation.set(STAND_UP, 0, yaw)
        // stood the model up and then tilted it back over by yaw — props lay
        // flat (Jon: the native port found the double-STAND_UP on the wrapper;
        // the yaw axis was the second half of the same bug).
        else src.rotation.set(STAND_UP, yaw, 0)
        const g = new THREE.Group()
        g.add(src)
        g.position.set(FX(x), y, 0)
        screenGroup.add(g); staticMeshes.push(g)
        return { group: g, mats, facing: t.facing }
    }

    // #9644: the market — stalls on the plaza corners north of the pond. Decor
    // only: the sim never sees render props, so the hero's walk stays exactly
    // as it was, and these tiles carry no wander route (the keeper's loop ends
    // at x=9, the elder and colporter stay south).
    const TOWN_STALLS = [[10, 2], [11, 2], [10, 4]]
    function putStall(x, y) {
        const g = new THREE.Group()
        const wood = new THREE.MeshLambertMaterial({ color: '#6e4c28' })
        for (const dx of [-6, 6]) {
            const p = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 11), wood)
            p.position.set(dx, 0, 5.5)
            if (!lite) p.castShadow = true
            g.add(p)
        }
        const counter = new THREE.Mesh(new THREE.BoxGeometry(14, 7, 5), new THREE.MeshLambertMaterial({ color: '#7c5a34' }))
        counter.position.set(0, 0, 2.5)
        if (!lite) { counter.castShadow = true; counter.receiveShadow = true }
        g.add(counter)
        ;['#c8503c', '#d8b060', '#7aa050'].forEach((col, i) => {
            const b = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, 2.4), new THREE.MeshLambertMaterial({ color: col }))
            b.position.set(-4 + i * 4, 0.5, 6.2)
            g.add(b)
        })
        const aw = new THREE.Mesh(new THREE.PlaneGeometry(17, 11),
            new THREE.MeshLambertMaterial({ map: T('awning'), transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }))
        aw.rotation.x = -0.35
        aw.position.set(0, 1.5, 11.4)
        if (!lite) aw.castShadow = true
        g.add(aw)
        g.position.set(FX(x * TS + 8), y * TS + 8, 0)
        screenGroup.add(g); staticMeshes.push(g)
        { // #10315: one warm cast over the stall's materials — unique first, the posts share one
            const ms = new Set()
            g.traverse((o) => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m && ms.add(m)) })
            duskCast([...ms])
        }
    }

    const tileTexKey = (ch) => ({
        '.': 'grass', '"': 'tallgrass', ',': 'path', '~': 'water', 'T': 'grass', '#': 'stone', 'a': 'ash', 'v': 'crag',
        '=': 'grass', 'H': 'house', 'R': 'roof', 'I': 'grass', 'C': 'stone', 'S': 'stairs', '<': 'stone', 'A': 'cinderface',
    }[ch] || 'grass')

    // #981 facing survives a room rebuild: the townsfolk keep the side they were
    // watching when you walk back into town (visual only — the sim never sees it).
    const npcFacing = new Map()

    // #7752: the snowline — a dark screen whose map is mostly ashfall (ash and
    // vine tiles outnumber cave rock) is the high-altitude ascent, not a brown
    // dungeon. Deterministic from world.js, never from rng state. Verified over
    // every screen: exactly ow-20 trips it (d3-e2/d3-f0 carry a few ash tiles
    // but stay cave-dominated).
    function isSnow(s) {
        let ash = 0, cave = 0
        for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
            const ch = tileAt(s, x, y)
            if (ch === 'a' || ch === 'v') ash++
            else if (ch === '#' || ch === 'C') cave++
        }
        return ash > cave
    }

    // #7727: the margin skirt's tone comes from the screen's own map data —
    // vale green outside, snow for the snowline ascent (#7752), cave brown
    // underground. Deterministic from world.js, never from rng state.
    function skirtTone(s, dark) {
        if (s.summit) return { ground: '#6e675c', prop: '#3a352c' } // #9221: pale summit rock
        if (s.id === 'ow-11') return { ground: '#6b5a33', prop: '#3a3120' } // #10315: dusk amber margin
        if (!dark) return { ground: '#4a6b3c', prop: '#263c22' }
        if (isSnow(s)) return { ground: '#7e8798', prop: '#39414f' }
        return { ground: '#5d4a3a', prop: '#2e261e' }
    }

    // FNV-seeded LCG: the skyline is identical on every re-entry of a screen
    // and identical across runs — no rng state, no Math.random.
    const seedOf = (str) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) } return h >>> 0 }
    const lcg = (s0) => () => (s0 = (Math.imul(s0, 1664525) + 1013904223) >>> 0) / 4294967296

    // #7985: what the last built skirt planted, per silhouette — the gates read
    // it to prove a cave grew no forest and a snowline no broadleaves.
    let skirtCounts = { tree: 0, boulder: 0, spire: 0, dead: 0 }

    function buildSkirt(id, s, dark) {
        const tone = skirtTone(s, dark)
        const cx = SW * TS / 2, cy = SH * TS / 2
        // #9799 scout round 13 (phone leg): the skirt was calibrated at the
        // landscape perch (viewH 210). #959's portrait full-bleed grows viewH
        // to ~2.9x at 390x844, so the falloff bottomed out at 22% brightness
        // INSIDE the visible margin band and the ring's silhouettes stood alone
        // in flat dark — the look page's workbench ring (#7727/#7985) read as
        // dead void above and below the island on a phone. Scale the skirt's
        // reach with the frame: k=1 at the perch (landscape byte-identical),
        // falloff reach, ring spread, ring count and silhouette height all
        // follow, silhouette density held near the perch's.
        const k = Math.max(1, viewH / BASE_VIEW_H)
        // #9799 scout round 15 (phone leg): round 13 scaled the falloff reach
        // and the ring with k but the PLANE stayed 760x980, so at portrait the
        // grain and the silhouettes ran out inside the visible margin — the
        // margin read as a stamp on dead space again. The plane (and its grain
        // density, so texels stay perch-sized) follow k; at the perch k=1 every
        // byte is unchanged.
        const geo = new THREE.PlaneGeometry(760 * k, 980 * k, 24, 30)
        const pos = geo.attributes.position
        const col = []
        for (let i = 0; i < pos.count; i++) {
            const wx = pos.getX(i), wy = pos.getY(i)
            const dx = Math.max(0, Math.abs(wx) - SW * TS / 2)
            const dy = Math.max(0, Math.abs(wy) - SH * TS / 2)
            const f = 1 - 0.78 * Math.min(1, Math.hypot(dx, dy) / (190 * k))
            col.push(f, f, f)
        }
        geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
        const tex = T('skirt')
        if (tex) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(10 * k, 13 * k) }
        const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: tone.ground, map: tex || undefined, vertexColors: true }))
        m.position.set(cx, cy, -1.6)
        skirtGroup.add(m)
        // The margin silhouettes ring the island, seeded per screen id so the
        // skyline never reshuffles — and #7985 they wear their own country:
        // the vale keeps its treeline, a cave grows crag spires and boulders
        // (no forest underground), the snowline stands sparse dead trees and
        // snow-capped stone. The old ring planted the vale's tree on EVERY
        // screen, 72% of the time, plus an opaque rock slab that read as a
        // floating dark rectangle.
        const snow = dark && isSnow(s)
        const kind = snow ? 'snow' : dark ? 'cave' : s.summit ? 'summit' : 'vale'
        // the ring widens with the frame too: a phone's margin band is ~2.9x
        // the perch's, so the perch's 14 silhouettes spread into lone strays;
        // the count follows (held denser than the perch's ~1 per 70 units) and
        // the radius scales by sqrt(k) — full k threw the treeline past the
        // portrait's visible depth (~303 units), leaving the band empty; at
        // sqrt(k) the ring lands inside the band it is meant to ring (#9799).
        const ring = Math.round((kind === 'vale' ? 14 : kind === 'cave' ? 12 : kind === 'summit' ? 10 : 9) * (1 + (k - 1) * 0.5))
        const rndS = lcg(seedOf(id))
        skirtCounts = { tree: 0, boulder: 0, spire: 0, dead: 0 }
        for (let i = 0; i < ring; i++) {
            const a = (i / ring) * Math.PI * 2 + rndS() * 0.5
            // The summit's ring stands farthest: crags below the eye line, the
            // view the sign keeps. Every other kind rings per side of the visible
            // margin (#10504 audit): one circular 26..176 budget threw the ring
            // out of frame — the tilted perch shows a thin north band (~17
            // units), side bands (~58) and a wide south band, so the north half
            // projected above the frame and the east/west halves outside the side
            // band: ~4 of 14 silhouettes landed in frame and the margin read as
            // a grainy wash with strays, not #7985's workbench ring. Per-side
            // budgets ring the band instead — but the phone's margin runs ~2.9x
            // deeper in EVERY direction (#9799), where a clamp would hug the
            // island edge and leave the outer grain empty. tb blends the clamps
            // back into #9799's omnidirectional spread as the frame grows: tb=0
            // at the perch, tb=1 at the phone — at tb=1 every budget IS the old
            // formula (offsets 26/22/22, spread rr) and the two-rndS() stream
            // keeps the phone's ring byte-identical to the round-13 calibration.
            const far = kind === 'summit'
            const rr = (kind === 'snow' ? 70 : 150) * Math.sqrt(k)
            const tb = Math.min(1, (k - 1) / 1.9)
            const rSpread = far ? 190 * Math.sqrt(k) : rr
            const north = Math.sin(a) > 0
            const px = cx + Math.cos(a) * (SW * TS / 2 + 26
                + rndS() * (far ? rSpread : 30 + (rSpread - 30) * tb))
            const py = cy + Math.sin(a) * (SH * TS / 2 + (far || !north ? 22 : 6 + 16 * tb)
                + rndS() * (far ? rSpread : north ? 10 + (rSpread - 10) * tb
                    : 60 + (rSpread - 60) * tb))
            const h = (16 + rndS() * 22) * (1 + (k - 1) * 0.35)
            const pick = kind === 'vale' ? (rndS() < 0.72 ? 'tree' : 'boulder')
                : kind === 'cave' ? (rndS() < 0.7 ? 'spire' : 'boulder')
                    : kind === 'summit' ? (rndS() < 0.7 ? 'spire' : 'dead')
                        : (rndS() < 0.5 ? 'dead' : 'spire')
            skirtCounts[pick]++
            const t = T(pick)
            if (!t) continue
            // width/height follow the silhouette's own aspect, not the old flat 0.8
            const rw = pick === 'boulder' ? 1.34 : pick === 'spire' ? 0.69 : 0.8
            const rh = pick === 'boulder' ? 0.62 : 1
            const pm = new THREE.Mesh(new THREE.PlaneGeometry(h * rw, h * rh),
                new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.4, color: tone.prop }))
            pm.quaternion.copy(camera.quaternion)
            pm.position.set(FX(px), py, 4 + rndS() * 4)
            skirtGroup.add(pm)
        }
    }

    function buildScreen(id, flags, cut) {
        disposeScreen()
        currentScreen = id
        lastScreenArgs = [id, flags, cut]
        const s = SCREENS[id]
        signPostsDrawn.length = 0 // #11080: rebuilt per screen with the posts themselves
        const dark = !!s.dark
        // #9221 scout round 6: the clifftop is a summit, not more vale — its own
        // floor rock, no canopy on the ring, no brush, crag margins, thin pale sun.
        const summit = !!s.summit
        // #7752 snowline: the ashfall screen reads cold — cool void, blue-white
        // fill, dimmed lantern and torches so the snow itself carries the light.
        const snow = dark && isSnow(s)
        // #10315: the town is the one screen that wears dusk — warm air, warm
        // ground cast, amber sun. Set before anything tints a material.
        const town = id === 'ow-11'
        townPass = town
        buildSkirt(id, s, dark)
        // #5716 art pass: the daytime void behind the island was slate blue
        // (#22305a) — the "navy" half of the frame that fought the declared
        // dusk-amber vale. #9799 scout round 15 (phone leg): on a phone
        // portrait (#959 grows viewH to ~606) the tilted frustum's bottom-edge
        // rays start BELOW the skirt plane and descend away from it — they hit
        // nothing at any plane extent, so the clear colour showed as a dead
        // band under the island on every portrait screen. The clear colour now
        // wears the skirt's own outer falloff stop (ground x 0.22, the same
        // value the vertex colours bottom out at), so that band reads as the
        // margin continuing instead of dead plum. Landscape perch unchanged in
        // practice: its frame is fully skirt-covered, the clear never shows.
        if (town) {
            // #10315: dusk amber sky — plum overhead falling through an amber
            // mid-stop to a bright horizon band. A 2×256 canvas stretched over
            // the frame; disposed with the screen (bgTex).
            const cnv = document.createElement('canvas')
            cnv.width = 2; cnv.height = 256
            const g2 = cnv.getContext('2d')
            const gr = g2.createLinearGradient(0, 0, 0, 256)
            gr.addColorStop(0, '#241a2e')
            gr.addColorStop(0.55, '#54362c')
            gr.addColorStop(0.8, '#96552c')
            gr.addColorStop(0.92, '#c87a38')
            gr.addColorStop(1, '#7a4c28')
            g2.fillStyle = gr
            g2.fillRect(0, 0, 2, 256)
            bgTex = new THREE.CanvasTexture(cnv)
            bgTex.colorSpace = THREE.SRGBColorSpace
            scene.background = bgTex
        } else {
            // #12149: the void behind the margin wore 0.22 — the workbench band
            // read near-black at the frame edge; 0.30 keeps the silhouette ring
            // but lets the tabletop it sits on read as a surface.
            scene.background = new THREE.Color(skirtTone(s, dark).ground).multiplyScalar(0.3)
        }
        hemi.color.set(town ? 0xf2b26e : summit ? 0xe4d0b2 : snow ? 0xcfd9e6 : 0xd8b49a)
        hemi.groundColor.set(town ? 0x5c4226 : summit ? 0x4e4438 : snow ? 0x59616e : 0x463422)
        // #12149 dusk-amber pass: the fill steps down a notch per leg so the
        // (raised, brighter) sun leads instead of sharing the frame — the murk
        // was ambient ≈ sun on every overworld leg. Colours stay declared:
        // town its dusk sky, the snowline its cold blue-white, dark its lantern.
        // #13476 rung-7 pass: the table still left the carrier prop-only —
        // town's key:fill was 2.7:1 with no grade on its green (the #10504
        // vale-only gate), so the home screen read night-olive under the
        // margin. Town and the open vale now both carry the dusk amber: key
        // leads (town 3.4/0.72, vale 3.6/0.78), town wears a lighter dusk
        // grade than the vale's. Snowline and dark legs untouched (cold pin).
        hemi.intensity = town ? 0.72 : summit ? 1.2 : snow ? 0.9 : dark ? 0.62 : 0.78
        sun.color.set(town ? 0xff9e52 : summit ? 0xffd9a0 : snow ? 0xdde6f2 : 0xffc987)
        sun.intensity = town ? 3.4 : summit ? 3.1 : snow ? 0.85 : dark ? 0.12 : 3.6
        // #10504 gap 2: the look page declares "dusk amber on green", but the
        // open overworld legs read green-at-midday — warm light alone was
        // cancelled by the green palette under the noon exposure. The grade
        // rides the compose shader per screen (linear multiply, components set
        // raw so no color-space conversion touches it); town wears its own dusk
        // sky, dark legs their torch-orange, snowline its cold blue-white and
        // the summit its pale sun, so only the open vale takes the amber.
        // #13476: town joins the carrier at a lighter mix — its green is the
        // first green a player sees and the look page names dusk amber on it.
        const vale = !town && !dark && !summit
        const gu = compMat.uniforms.grade.value
        gu.r = vale ? 1.16 : town ? 1.12 : 1
        gu.g = vale ? 0.9 : town ? 0.95 : 1
        gu.b = vale ? 0.68 : town ? 0.8 : 1
        compMat.uniforms.gradeMix.value = vale ? 0.6 : town ? 0.45 : 0
        // #9644: the cave's hero lantern carries the room — at 4 with decay 1.4
        // its pool never reached the floor, so the diorama read as a black
        // field. Physical falloff (intensity/d^decay) needs tens, not single
        // digits: 25 gives the walking hero a real warm circle of light.
        lantern.intensity = snow ? 1.6 : dark ? 25 : 0
        const spots = []
        if (dark) {
            for (const d of s.doors || []) spots.push([d.x, d.y === 0 ? 1 : d.y - 1])
            for (const c of s.chests || []) spots.push([c.x, c.y === 0 ? 1 : c.y - 1])
            spots.push([2, 1], [13, 9])
        }
        spots.slice(0, 4).forEach((p, i) => {
            torchLights[i].position.set(FX(p[0] * TS + 8), p[1] * TS + 8, 10)
            // #7752: the flicker pass reads userData.base per light, so snow
            // torches smoulder instead of roaring (design: 2.6 vs 6.5).
            // #9644: cave torches roar at 16 (was 6.5) — with decay 1.3 the old
            // base left no pool on the floor at all; the look page's
            // torch-orange near-dark read needs the light to land on rock.
            torchLights[i].userData.base = snow ? 2.6 : 45
            torchLights[i].intensity = dark ? (snow ? 2.6 : 45) : 0
        })

        const floorGeo = new THREE.PlaneGeometry(TS, TS)
        const reserved = new Set()
        for (const arr of [s.doors, s.chests, s.switches, s.plates, s.cracks, s.npcs, s.signs, s.warps, s.enemies]) {
            for (const e of arr || []) reserved.add(`${e.x},${e.y}`)
        }
        if (s.spawn) reserved.add(`${s.spawn[0]},${s.spawn[1]}`)
        // #7754 pond pass: track the water's bounding box so the glints below
        // can drift inside the pond instead of wandering the whole screen.
        let waterBox = null
        // #11432: the water cells themselves, for the sheen anchor's flood
        // fill (render-only; the sim and solver never see this list).
        const waterCells = []
        // #7844: per-tile crest phases from a per-screen seeded stream (never
        // the global rnd() — the sim's seeded sequence stays untouched).
        const rndW = lcg(seedOf(id + ':water'))
        // #7862 foam-lap pass: each shore strip's lap motion comes from its own
        // seeded stream — a new ':foam' key, so the ':water' / ':glints' /
        // ':sheen' sequences and the sim's seedN order never shift. Render-only:
        // the sim, solver and bot never see it.
        const rndF = lcg(seedOf(id + ':foam'))
        for (let y = 0; y < SH; y++) {
            for (let x = 0; x < SW; x++) {
                const ch = tileAt(s, x, y)
                // #7392: dark rooms read as caves — moss-over-stone floor, not lawn.
                // #7752: on the snowline the ash floor drifts over in pale snow.
                const tex = T(snow && ch === 'a' ? 'snowAsh' : dark && ch === '.' ? 'dungeonFloor' : summit && (ch === '.' || ch === 'T') ? 'summitRock' : summit && ch === '"' ? 'summitTuft' : tileTexKey(ch))
                const z0 = ch === '~' ? -0.6 : 0
                const m = new THREE.Mesh(floorGeo, new THREE.MeshLambertMaterial({ map: tex }))
                m.position.set(FX(x * TS + 8), y * TS + 8, z0)
                m.receiveShadow = !lite
                if (town && ch !== '~') duskCast([m.material]) // #10315: warm ground cast
                // #7844: a paler tint — under the diorama's dim light the old
                // '#9fc8e8' multiplied down to a dark-teal slab; water should
                // read as water even at chase distance.
                // #8268: region tints + body lift. The snowline (#7752) wears
                // its own cold light but its ponds followed the vale's global
                // tint — cold-country water now wears a colder, deeper blue.
                // And the pale tint still multiplied down to navy at chase
                // distance: a faint emissive of the water's own hue keeps the
                // interior reading between glides instead of sitting dark.
                // Render-only: the sim, solver and bot never see render state.
                if (ch === '~') {
                    // #10370 scout round 23: cave ponds wore the vale's daylight
                    // water — the look page's "dungeon screens flip to torch-orange
                    // in near-dark" left one cold, bright slab in every dark room.
                    // The dark branch follows the #8268 region-tint pattern: torch-
                    // warm surface, a faint ember emissive so the interior still
                    // reads between glides (the vale's pale law, cave-shaped).
                    m.material.color.set(dark ? '#8a6a44' : snow ? '#a9cbe2' : '#d9eefb')
                    // #11996 scout round 43: the vale's water wore a near-black
                    // emissive under the dusk light and the pond read as a flat
                    // dark slab no crest could show; lifted a step toward the
                    // dusk-blue the look page promises. The cave keeps its
                    // torch-dark trough untouched (#10370's law).
                    m.material.emissive.set(dark ? '#241408' : snow ? '#1a2c3a' : '#1e3547')
                    if (!waterTint) waterTint = '#' + m.material.color.getHexString()
                }
                if (ch === '~') {
                    waterCells.push({ x, y }) // #11432: sheen-anchor flood fill
                    // #7844 pond-life pass: each water tile wears its own clone
                    // of the water texture with a seeded phase, so draw() drifts
                    // the crests out of lockstep — the surface stops reading as
                    // one sliding slab. Repeat wrap so the offset tiles cleanly.
                    const wt0 = T('water')
                    if (wt0) {
                        const cl = wt0.clone()
                        cl.wrapS = cl.wrapT = THREE.RepeatWrapping
                        cl.needsUpdate = true
                        m.material.map = cl
                        waterTiles.push({ tex: cl, ph: rndW() * Math.PI * 2 })
                    }
                    // #7754 pond pass: foam hugs every water/land boundary — a
                    // thin overlay strip on the shore side of each wet edge,
                    // phased per edge so the bands never pulse in lockstep.
                    // Render-only: the sim, solver and attract never see these.
                    // #10504 gap 3: each edge picks the foam variant whose wash
                    // side faces the WATER (foamHi = v=1 side, foamLo = v=0
                    // side), and the north-south coast strips rotate -90° so the
                    // band runs ALONG the shore instead of across it — together
                    // with the continuous-wash texture, consecutive strips fuse
                    // into an unbroken fringe instead of a dashed picket.
                    const ftHi = T('foamHi')
                    const ftLo = T('foamLo')
                    if (ftHi && ftLo) {
                        waterBox = waterBox
                            ? { x0: Math.min(waterBox.x0, x * TS), x1: Math.max(waterBox.x1, (x + 1) * TS), y0: Math.min(waterBox.y0, y * TS), y1: Math.max(waterBox.y1, (y + 1) * TS) }
                            : { x0: x * TS, x1: (x + 1) * TS, y0: y * TS, y1: (y + 1) * TS }
                        const D = 3.5
                        // [neighbour, px, py, w, h, rotZ, texture key] — wash side
                        // faces the water: N/W coasts take foamLo, S/E take foamHi.
                        const edges = [
                            [x, y - 1, x * TS + 8, y * TS + D / 2, TS, D, 0, ftLo],
                            [x, y + 1, x * TS + 8, (y + 1) * TS - D / 2, TS, D, 0, ftHi],
                            [x - 1, y, x * TS + D / 2, y * TS + 8, TS, D, -Math.PI / 2, ftLo],
                            [x + 1, y, (x + 1) * TS - D / 2, y * TS + 8, TS, D, -Math.PI / 2, ftHi],
                        ]
                        for (const [nx, ny, px, py, w, h, rz, ft] of edges) {
                            if (tileAt(s, nx, ny) === '~') continue
                            // #7862 foam-lap pass: each strip wears its own clone of
                            // the foam texture so draw() can slide the fringe pattern
                            // along the shore. The lap lives in the texture, not the
                            // mesh: a mesh wash toward the bank would clip under the
                            // land floor (foam sits at z -0.5, land at 0, water sunk
                            // at -0.6) and read as a hard cut at the tile boundary.
                            const fc = ft.clone()
                            fc.wrapS = fc.wrapT = THREE.RepeatWrapping
                            fc.needsUpdate = true
                            const fm = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
                                new THREE.MeshBasicMaterial({ map: fc, transparent: true, depthWrite: false, opacity: 0.7, color: dark ? '#c9a06a' : '#ffffff' }))
                            fm.rotation.z = rz
                            fm.position.set(FX(px), py, -0.5)
                            screenGroup.add(fm)
                            foamStrips.push({
                                mesh: fm, tex: fc,
                                // #10370: cave foam is torch-lit, not sun-lit — a
                                // dimmer breathe on the same lap (draw() multiplies
                                // this in; the sine window itself is unchanged).
                                // #11996 round 43: the vale's foam window dropped
                                // to a fringe (see draw()), so the cave's dimmer
                                // has to ride higher to stay a torch-lit lap.
                                op: dark ? 0.8 : 1,
                                ph: ((x * 7 + y * 13 + nx * 3 + ny * 5) % 12) / 12 * Math.PI * 2,
                                // seeded slide speed + direction along the shore and a
                                // slow cross-band undulation, so no two strips lap in
                                // lockstep and the fringe reads as water, not a border.
                                sp: (0.05 + rndF() * 0.09) * (rndF() < 0.5 ? -1 : 1),
                                sp2: 0.5 + rndF() * 0.7,
                                und: 0.04 + rndF() * 0.05,
                                ph2: rndF() * Math.PI * 2,
                            })
                        }
                    }
                }
                if (ch === '"' && cut && cut[`${id}:${x},${y}`]) m.material.map = T('grass')
                else if (ch === '"' && T('tallgrass')) {
                    const cl = T('tallgrass').clone()
                    cl.wrapS = cl.wrapT = THREE.MirroredRepeatWrapping
                    cl.needsUpdate = true
                    m.material.map = cl
                    grassTiles.push({ tex: cl, x: x * TS + 8, y: y * TS + 8 })
                }
                // #8488: the dark rooms read as a black void — the dungeonFloor
                // seam stroke (#2a2731) is DARKER than the stone (#37333f), so
                // under hemi 0.62 / sun 0.12 the grid reads at zero contrast
                // and the path is guesswork. These tiles wear the seam pattern
                // (black stone, pale strokes) as an emissive map at intensity
                // 0; sync() eases it up with the hero's distance so the grid
                // reads around the lantern and stays dark beyond. Render-only:
                // the sim, solver and bot never see render state.
                if (dark && !snow && ch === '.') {
                    const seamTex = T('floorSeam')
                    if (seamTex) {
                        m.material.emissive.set('#d9d2ec')
                        m.material.emissiveMap = seamTex
                        m.material.emissiveIntensity = 0
                        darkFloorSeams.push({ m, fx: FX(x * TS + 8), fy: y * TS + 8 })
                    }
                }
                screenGroup.add(m); staticMeshes.push(m)
                if (ch === '.' && !summit) {
                    const nearTree = tileAt(s, x - 1, y) === 'T' || tileAt(s, x + 1, y) === 'T' || tileAt(s, x, y - 1) === 'T' || tileAt(s, x, y + 1) === 'T'
                    if (nearTree && x > 0 && y > 0 && x < SW - 1 && y < SH - 1 && !reserved.has(`${x},${y}`) && (x * 7 + y * 13) % 3 === 0 && T('bush')) {
                        const px = x * TS + 8, py = y * TS + 8
                        const sp = putShelfProp(SHELF_DECOR.bush, px, py, 10, ((x * 11 + y * 5) % 12) * Math.PI / 6)
                        if (sp) {
                            bushes.push({ mesh: sp.group, mats: sp.mats, facing: sp.facing, x: px, y: py })
                        } else {
                            const bu = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), new THREE.MeshLambertMaterial({ map: T('bush'), transparent: true, alphaTest: 0.4 }))
                            if (townPass) duskCast([bu.material])
                            bu.quaternion.copy(camera.quaternion)
                            bu.position.set(FX(px), py, 5)
                            screenGroup.add(bu); staticMeshes.push(bu)
                            bushes.push({ mesh: bu, x: px, y: py })
                        }
                    }
                }
                if (ch === 'T' && !summit) {
                    const px = x * TS + 8, py = y * TS + 8
                    const hv = (((x * 7 + y * 13) % 12) + 12) % 12 / 12
                    const treeH = 20 + hv * 20 // 20..40u, no two twins
                    const sp = putShelfProp(SHELF_DECOR.trees[(x * 7 + y * 13) % SHELF_DECOR.trees.length], px, py + 4, treeH, ((x * 5 + y * 7) % 12) * Math.PI / 6, hv)
                    if (sp) {
                        canopies.push({ mesh: sp.group, mats: sp.mats, facing: sp.facing, x: px, y: py, o: 1 })
                    } else {
                        const tr = new THREE.Mesh(new THREE.PlaneGeometry(24, 30), new THREE.MeshLambertMaterial({ map: T('tree'), transparent: true, alphaTest: 0.4 }))
                        if (townPass) duskCast([tr.material])
                        tr.quaternion.copy(camera.quaternion)
                        tr.position.set(FX(px), py + 6, 12)
                        screenGroup.add(tr); staticMeshes.push(tr)
                        canopies.push({ mesh: tr, x: px, y: py, o: 1 })
                    }
                }
                if (ch === 'I') {
                    const sg = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshLambertMaterial({ map: T('sign'), transparent: true, alphaTest: 0.4 }))
                    if (townPass) duskCast([sg.material])
                    sg.quaternion.copy(camera.quaternion)
                    sg.position.set(FX(x * TS + 8), y * TS + 6, 8)
                    screenGroup.add(sg); staticMeshes.push(sg)
                    signPostsDrawn.push({ x, y, src: 'tile' }) // #11080: the `I` seat is a visible source too
                }
                if (id === 'ow-11' && TOWN_STALLS.some(([sx, sy]) => sx === x && sy === y)) putStall(x, y)
                if (ch === '<') {
                    const pt = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({ map: T('portal'), transparent: true }))
                    pt.position.set(FX(x * TS + 8), y * TS + 8, 0.2)
                    screenGroup.add(pt); staticMeshes.push(pt)
                }
                // #11587 scout r38: a warp mouth wore nothing but its own flat
                // charcoal tile — on open grass it read as a shadow patch, and the
                // scout plus two walker drivers drove past dungeon 1's stair twice
                // without ever seeing an entrance. A dungeon mouth reads as a
                // structure: a stone arch now frames every warp tile, vale or cave.
                if ((s.warps || []).some(w => w.x === x && w.y === y)) {
                    const mx = FX(x * TS + 8), my = y * TS + 8
                    // #9644's law carries: in a torch-lit cave the masonry wears
                    // warm rock, never the lavender that read as UI chrome.
                    const caveStone = dark && !snow
                    const postM = new THREE.MeshLambertMaterial({ color: caveStone ? '#8a6f52' : '#9a95ad' })
                    const lintM = new THREE.MeshLambertMaterial({ color: caveStone ? '#6e5844' : '#7d7890' })
                    if (caveStone) {
                        postM.emissive.set('#5a3a20'); postM.emissiveIntensity = 0.55
                        lintM.emissive.set('#5a3a20'); lintM.emissiveIntensity = 0.55
                    }
                    if (townPass) duskCast([postM, lintM])
                    for (const sx of [-6.5, 6.5]) {
                        const post = new THREE.Mesh(new THREE.BoxGeometry(3, 6, 20), postM)
                        post.position.set(mx + sx, my, 10)
                        if (!lite) { post.castShadow = true; post.receiveShadow = true }
                        screenGroup.add(post); staticMeshes.push(post)
                    }
                    const lint = new THREE.Mesh(new THREE.BoxGeometry(16, 6, 4), lintM)
                    lint.position.set(mx, my, 22)
                    if (!lite) { lint.castShadow = true; lint.receiveShadow = true }
                    screenGroup.add(lint); staticMeshes.push(lint)
                    const key = new THREE.Mesh(new THREE.BoxGeometry(4, 7, 3), lintM)
                    key.position.set(mx, my, 25.5)
                    if (!lite) key.castShadow = true
                    screenGroup.add(key); staticMeshes.push(key)
                }
                const h = SOLID_H[ch]
                if (ch === 'H' || ch === 'R') {
                    // #9644: the shop reads as a house at last — plank walls with
                    // door and lit window below (the house texture existed but the
                    // 3D pass never wore it), shingled courses above and a ridge
                    // cap so the roof has a silhouette. The old build wore the
                    // roof texture on every face of both rows at one height: a
                    // flat red grid with no ridge and no wall.
                    const hh = ch === 'R' ? WALL_H : 9
                    const roofM = new THREE.MeshLambertMaterial({ map: T('roof') })
                    const mats = ch === 'R'
                        ? [roofM, roofM, roofM, roofM, roofM, roofM]
                        : [new THREE.MeshLambertMaterial({ map: T('house') }), new THREE.MeshLambertMaterial({ map: T('house') }),
                            new THREE.MeshLambertMaterial({ map: T('house') }), new THREE.MeshLambertMaterial({ map: T('house') }),
                            new THREE.MeshLambertMaterial({ map: T('roof'), color: '#6e322a' }), new THREE.MeshLambertMaterial({ map: T('roof'), color: '#6e322a' })]
                    const box = new THREE.Mesh(new THREE.BoxGeometry(TS, TS, hh), mats)
                    if (townPass) duskCast(mats)
                    box.position.set(FX(x * TS + 8), y * TS + 8, hh / 2)
                    if (!lite) { box.castShadow = true; box.receiveShadow = true }
                    screenGroup.add(box); staticMeshes.push(box)
                    if (ch === 'R') {
                        const cap = new THREE.Mesh(new THREE.BoxGeometry(TS, 6, 3), new THREE.MeshLambertMaterial({ color: '#84382e' }))
                        if (townPass) duskCast([cap.material])
                        cap.position.set(FX(x * TS + 8), y * TS + 8, WALL_H + 1.5)
                        if (!lite) cap.castShadow = true
                        screenGroup.add(cap); staticMeshes.push(cap)
                    }
                } else if (h && ch !== 'T' && ch !== 'I' && ch !== '<' && ch !== 'C') {
                    // #7752: on the snowline the rock faces wear snow caps.
                    const topKey = ch === '#' ? 'wallTop' : (ch === 'H' || ch === 'R' ? 'roof' : (ch === '=' ? 'fence' : (snow ? 'snowCrag' : 'rock')))
                    // #9644 art pass: the cave's masonry wears warm rock, not the
                    // above-ground pale stone — the look page flips dungeons to
                    // torch-orange in near-dark, and a lavender ring read as UI
                    // chrome around a black field. Snow keeps the cold stone.
                    const box = new THREE.Mesh(new THREE.BoxGeometry(TS, TS, h), new THREE.MeshLambertMaterial({ map: ch === '#' ? T('wall') : (ch === '=' ? T('fence') : T(topKey)), color: ch === '#' ? (dark && !snow ? '#8a6f52' : '#9a95ad') : 0xffffff }))
                    if (townPass) duskCast([box.material])
                    box.position.set(FX(x * TS + 8), y * TS + 8, h / 2)
                    // #7392: at cabinet scale the sun is 0.12 underground — plain
                    // Lambert walls read as a black void ring. A faint emissive on
                    // the masonry lets the torches model the blocks instead; the
                    // floor and the void stay moody (the brightness gate).
                    if (dark && ch === '#') {
                        // #9644: cave masonry glows faint warm so the torch pool
                        // models the blocks; the snowline keeps its cold glow.
                        box.material.emissive.set(dark && !snow ? '#5a3a20' : '#3f3850')
                        box.material.emissiveIntensity = dark && !snow ? 0.55 : 0.8
                    }
                    if (!lite) { box.castShadow = true; box.receiveShadow = true }
                    screenGroup.add(box); staticMeshes.push(box)
                }
            }
        }
        // #7844 pond-life pass: the live bbox leaves buildScreen for the
        // harness (water() projects it to frame pixels) and the sheen below.
        waterBoxLive = waterBox
        // #11432 sheen-anchor pass: the glare hung off the WHOLE-SCREEN water
        // bbox's centre. Fern Hollow's lake is two pools split by a grass band,
        // so that centre is the band: the glide carried the glare across lawn
        // and shore, and where it touched a pool it clipped at the coast and
        // read as a stain at play distance. Flood-fill the water cells and
        // hand the sheen the largest pool's own box — single-pond screens are
        // unchanged (their pool IS the bbox), and the glide amplitudes are
        // relative to that box, so the glare stays on water at its extremes.
        let sheenBox = waterBox
        if (waterCells.length) {
            const ck = (x, y) => x + ',' + y
            const wet = new Set(waterCells.map((c) => ck(c.x, c.y)))
            const seen = new Set()
            let best = null
            for (const c of waterCells) {
                if (seen.has(ck(c.x, c.y))) continue
                const stack = [c]
                seen.add(ck(c.x, c.y))
                let n = 0
                let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
                while (stack.length) {
                    const t = stack.pop()
                    n += 1
                    x0 = Math.min(x0, t.x); x1 = Math.max(x1, t.x)
                    y0 = Math.min(y0, t.y); y1 = Math.max(y1, t.y)
                    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                        const nk = ck(t.x + dx, t.y + dy)
                        if (wet.has(nk) && !seen.has(nk)) { seen.add(nk); stack.push({ x: t.x + dx, y: t.y + dy }) }
                    }
                }
                if (!best || n > best.n) best = { n, x0, x1, y0, y1 }
            }
            if (best) sheenBox = { x0: best.x0 * TS, x1: (best.x1 + 1) * TS, y0: best.y0 * TS, y1: (best.y1 + 1) * TS }
        }
        // #7844 pond-life pass: the sun sheen — one wide, soft glare that
        // glides over the pond in draw(), the moving highlight the still pond
        // was missing. Sized to stay inside the bbox even at the glide's
        // extremes (the pond is small; a wider band would glow the shore).
        // #10309: at play distance the wide additive band (0.58x0.9 of the
        // bbox, opacity <=0.48) read as a grey-tan smudge lying ON the water,
        // not sun IN it: an additive lift over already-light teal sums toward
        // grey no matter the hue (the glints read gold because they alpha-
        // blend their true colour, they never sum). So the sheen joins the
        // glint's recipe — NormalBlending, a hot-plateau warm gradient
        // (T.sheen) and an opacity window that reaches ~0.95 — a pool of
        // reflected light laid on the water, tighter than before so the
        // core stays hot.
        // #10370 scout round 23: the sheen is a SUN glare — underground there is
        // no sun, and at full opacity it was the brightest slab in every torch-
        // dark room. The cave's water keeps its crest drift and torch-lit foam;
        // the glare belongs to the vale (and the snowline's cold light).
        if (sheenBox && T('sheen') && !dark) {
            const gwS = sheenBox.x1 - sheenBox.x0, ghS = sheenBox.y1 - sheenBox.y0
            // plane aspect matches the blob's footprint in the texture (60x20
            // of 64x64) so the glare lands as a compact band, not a ball
            const sm = new THREE.Mesh(new THREE.PlaneGeometry(gwS * 0.4, ghS * 0.72),
                new THREE.MeshBasicMaterial({ map: T('sheen'), transparent: true, depthWrite: false, opacity: 0 }))
            sm.position.set(FX((sheenBox.x0 + sheenBox.x1) / 2), (sheenBox.y0 + sheenBox.y1) / 2, -0.42)
            sm.rotation.z = -0.12 // a hair of tilt: organic, but the band still reads horizontal
            screenGroup.add(sm)
            // own seeded stream: where in the sweep each screen's glare starts,
            // identical on re-entry, and never touching the ':water'/':glints'
            // sequences above or below.
            const rndS = lcg(seedOf(id + ':sheen'))
            sheen = { mesh: sm, cx: FX((sheenBox.x0 + sheenBox.x1) / 2), cy: (sheenBox.y0 + sheenBox.y1) / 2, gw: gwS, gh: ghS, ph: rndS() }
        }
        // #7754 pond pass: sun glints — a few soft dashes drifting over the
        // water's bbox, each with its own wander speed and a sine opacity
        // envelope, so the pond shimmers instead of sitting as a flat slab.
        // Seeded per screen (lcg over the screen id): identical every re-entry.
        // #7844: wider dashes on a higher floor — at chase distance the old
        // 5-13u slivers at opacity 0 half the time vanished into the tile.
        // #10370: the glints are sun glints — same law as the sheen above: no
        // sun in a cave, so the pond's sparkle is the torch's, not the sky's.
        if (waterBox && T('glint') && !dark) {
            const rndG = lcg(seedOf(id + ':glints'))
            // #8268: the rings' own sizes/lifetimes come from a NEW seeded
            // stream (':ripples'), so the ':glints' sequence above and the
            // sim's seedN order never shift. Render-only.
            const rndR = lcg(seedOf(id + ':ripples'))
            const gw = waterBox.x1 - waterBox.x0, gh = waterBox.y1 - waterBox.y0
            for (let i = 0; i < 9; i++) {
                const gm = new THREE.Mesh(new THREE.PlaneGeometry(8 + rndG() * 10, 2.4),
                    new THREE.MeshBasicMaterial({ map: T('glint'), transparent: true, depthWrite: false, opacity: 0 }))
                const gx = waterBox.x0 + rndG() * gw
                const gy = waterBox.y0 + rndG() * gh
                gm.position.set(FX(gx), gy, -0.45)
                screenGroup.add(gm)
                glintStrips.push({ mesh: gm, x: gx, y: gy, sp: 0.4 + rndG() * 0.7, amp: 4 + rndG() * 8, ph: rndG() * Math.PI * 2, ph2: rndG() * Math.PI * 2 })
                // #8268 ripple rings: one ring per glint, opened at the
                // glint's peak in draw() and travelled out from its live
                // position — the sparkle finally reads as cause and effect.
                // Sits a hair above the glint (-0.43 vs -0.45) so the ring
                // draws over the dash it came from.
                if (T('ripple')) {
                    const rm = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
                        new THREE.MeshBasicMaterial({ map: T('ripple'), transparent: true, depthWrite: false, opacity: 0 }))
                    rm.position.set(FX(gx), gy, -0.43)
                    rm.visible = false
                    screenGroup.add(rm)
                    rippleRings.push({ mesh: rm, base: 2.5 + rndR() * 2, grow: 6 + rndR() * 5, life: 1.2 + rndR() * 0.6, op: 0.5 + rndR() * 0.25 })
                }
            }
        }
        // #7752 snowline: 24 flakes drift down the whole frame on snow screens.
        // Deterministic LCG per screen id (same room, same snow, every run);
        // z 13–17 sits above the 12-unit walls, in front of the camera. The
        // wrapped fall and sway live in draw(); render-only, the sim never sees.
        if (snow) {
            const rndS = lcg(seedOf(id + ':snow'))
            for (let i = 0; i < 24; i++) {
                const gm = new THREE.Mesh(
                    new THREE.PlaneGeometry(2 + rndS() * 1.8, 2 + rndS() * 1.8),
                    new THREE.MeshBasicMaterial({ map: T('snowflake'), transparent: true, depthWrite: false, opacity: 0 }))
                const sx = rndS() * SW * TS
                const sy = rndS() * (SH * TS + 8)
                gm.position.set(FX(sx), sy, 13 + rndS() * 4)
                screenGroup.add(gm)
                snowStrips.push({ mesh: gm, x: sx, y: sy, fall: 2.5 + rndS() * 3.5, sway: 2 + rndS() * 5, ph: rndS() * Math.PI * 2 })
            }
        }
        // #7392: the undergrounds earn the overworld's diorama bar — crag rocks,
        // broken pillar stumps and rubble as real geometry, scattered on the
        // walkable floor the screen data leaves free (`reserved` keeps every
        // interactable clear, so nothing readable is ever covered). Visual only:
        // the sim never sees it, so no path can ever be blocked. Deterministic
        // per (screen, tile): same room, same dressing, every run.
        if (dark) {
            const seed = id.length * 131 + id.charCodeAt(0)
            for (let y = 1; y < SH - 1; y++) {
                for (let x = 1; x < SW - 1; x++) {
                    if (tileAt(s, x, y) !== '.' || reserved.has(`${x},${y}`)) continue
                    // mixing hash, not a linear one: (a*x + b*y) % n bands into
                    // diagonals and reads as a pattern, not as scattered rubble
                    let h = Math.abs(Math.imul(x + 1 + seed, 374761393) + Math.imul(y + 1, 668265263)) % 97
                    if (h > 11) continue
                    const px = FX(x * TS + 8), py = y * TS + 8
                    const kind = h % 3
                    if (kind === 0) {
                        const rock = new THREE.Mesh(new THREE.BoxGeometry(8, 7, 6), new THREE.MeshLambertMaterial({ map: T('crag'), emissive: '#332b3d', emissiveIntensity: 0.5 }))
                        rock.position.set(px, py, 3)
                        rock.rotation.y = ((x * 11 + y * 7) % 12) * Math.PI / 6
                        if (!lite) rock.castShadow = true
                        screenGroup.add(rock); staticMeshes.push(rock)
                    } else if (kind === 1) {
                        const stump = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.4, 11, 6), new THREE.MeshLambertMaterial({ map: T('stone'), emissive: '#332b3d', emissiveIntensity: 0.5 }))
                        stump.position.set(px, py, 5.5)
                        stump.rotation.y = ((x * 5 + y * 3) % 6) * Math.PI / 3
                        if (!lite) stump.castShadow = true
                        screenGroup.add(stump); staticMeshes.push(stump)
                    } else {
                        for (const [ox, oy, w] of [[-3, 2, 3], [3, -2, 2.4], [0, 4, 2]]) {
                            const r = new THREE.Mesh(new THREE.BoxGeometry(w, w, w * 0.7), new THREE.MeshLambertMaterial({ map: T('stoneDark'), emissive: '#332b3d', emissiveIntensity: 0.5 }))
                            r.position.set(px + ox, py + oy, w * 0.35)
                            r.rotation.y = ((x + y + ox) % 8) * Math.PI / 4
                            if (!lite) r.castShadow = true
                            screenGroup.add(r); staticMeshes.push(r)
                        }
                    }
                }
            }
        }
        for (const p of s.plates || []) {
            const ring = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshBasicMaterial({ map: T('plate'), transparent: true, color: 0xc9a24a }))
            ring.position.set(FX(p.x * TS + 8), p.y * TS + 8, 0.15)
            screenGroup.add(ring); staticMeshes.push(ring)
        }
        for (const sw of s.switches || []) {
            const plaque = new THREE.Mesh(new THREE.PlaneGeometry(12, 12), new THREE.MeshLambertMaterial({ map: T(sw.via === 'gust' ? 'runeGust' : 'switchP') }))
            plaque.position.set(FX(sw.x * TS + 8), sw.y * TS + 8, 8)
            // #1063 the wind-rune flutters with the vale's wind; arrow-switches
            // sit dead still — motion is the at-a-glance tell.
            plaque.userData.gustRune = sw.via === 'gust'
            plaque.userData.phase = (sw.x * 31 + sw.y * 17) % 13
            screenGroup.add(plaque); staticMeshes.push(plaque)
            dynamic.switches.set(sw.id, plaque)
        }
        for (const c of s.chests || []) {
            const ch2 = new THREE.Mesh(new THREE.PlaneGeometry(14, 12), new THREE.MeshLambertMaterial({ map: T('chest/closed'), transparent: true, alphaTest: 0.4 }))
            ch2.quaternion.copy(camera.quaternion)
            ch2.position.set(FX(c.x * TS + 8), c.y * TS + 8, 6)
            screenGroup.add(ch2); staticMeshes.push(ch2)
            dynamic.chests.set(c.id, ch2)
        }
        for (const d of s.doors || []) {
            const box = new THREE.Mesh(new THREE.BoxGeometry(TS, TS, WALL_H), new THREE.MeshLambertMaterial({ map: T(d.kind === 'bigkey' ? 'doorBig' : (d.kind === 'heart' ? 'doorHeart' : 'door')) }))
            box.position.set(FX(d.x * TS + 8), d.y * TS + 8, WALL_H / 2)
            if (!lite) box.castShadow = true
            screenGroup.add(box); staticMeshes.push(box)
            dynamic.doors.set(d.id, box)
        }
        for (const cr of s.cracks || []) {
            const box = new THREE.Mesh(new THREE.BoxGeometry(TS, TS, WALL_H), new THREE.MeshLambertMaterial({ map: T('crack') }))
            box.position.set(FX(cr.x * TS + 8), cr.y * TS + 8, WALL_H / 2)
            if (!lite) box.castShadow = true
            screenGroup.add(box); staticMeshes.push(box)
            dynamic.cracks.set(cr.id, box)
        }
        braziers.length = 0
        for (const b of s.braziers || []) {
            const mb = new THREE.Mesh(new THREE.PlaneGeometry(12, 16), new THREE.MeshLambertMaterial({ map: T('brazier'), transparent: true, alphaTest: 0.4 }))
            mb.quaternion.copy(camera.quaternion)
            mb.position.set(FX(b.x * TS + 8), b.y * TS + 8, 8)
            screenGroup.add(mb); staticMeshes.push(mb)
            braziers.push({ mesh: mb, x: b.x * TS + 8, y: b.y * TS + 8 })
        }
        vents.length = 0
        for (const v of s.vents || []) {
            const mv = new THREE.Mesh(new THREE.PlaneGeometry(14, 12), new THREE.MeshLambertMaterial({ map: T('vent'), transparent: true, alphaTest: 0.4 }))
            mv.position.set(FX(v.x * TS + 8), v.y * TS + 8, 0.2)
            mv.userData.vid = v.id
            screenGroup.add(mv); staticMeshes.push(mv)
            vents.push({ mesh: mv, id: v.id, x: v.x * TS + 8, y: v.y * TS + 8 })
        }
        for (const n of s.npcs || []) {
            const cnv = paintNpc(n)
            const nn = new THREE.Mesh(new THREE.PlaneGeometry(14, 18), new THREE.MeshLambertMaterial({ map: makeTex(cnv), transparent: true, alphaTest: 0.4 }))
            if (townPass) duskCast([nn.material]) // #10315: townsfolk wear the dusk too
            nn.quaternion.copy(camera.quaternion)
            nn.position.set(FX(n.x * TS + 8), n.y * TS + 8, 9)
            if (n.requires) { nn.userData.requires = n.requires; nn.visible = false }
            const r = npcRhythm(n.id)
            nn.userData.phase = r.phase; nn.userData.spd = r.spd
            nn.userData.nx = n.x; nn.userData.ny = n.y
            nn.userData.face = npcFacing.get(n.id) || 1
            screenGroup.add(nn); staticMeshes.push(nn)
            dynamic.npcs.set(n.id, nn)
        }
        // #11080: the visible-source law — every say bubble gets a post
        // readable on screen. The tile loop boards signs keyed to `I` tiles;
        // signs keyed to walkable floor answered a press with a bubble and no
        // visible source (town's (13,3)/(1,8) — the two the scout logged — plus
        // the vale's gate signs and the dungeons' bossHint boards). Each one
        // wears the same 16×16 post billboard the `I` tiles wear: same sprite,
        // same seat, same dusk tint. Render-only: the tile stays walkable, and
        // topology, paths and the proven route never move.
        for (const sg of signPostTiles(s)) {
            const pb = new THREE.Mesh(new THREE.PlaneGeometry(16, 16), new THREE.MeshLambertMaterial({ map: T('sign'), transparent: true, alphaTest: 0.4 }))
            if (townPass) duskCast([pb.material])
            pb.quaternion.copy(camera.quaternion)
            pb.position.set(FX(sg.x * TS + 8), sg.y * TS + 6, 8)
            screenGroup.add(pb); staticMeshes.push(pb)
            signPostsDrawn.push({ x: sg.x, y: sg.y, src: 'board' })
        }
    }

    function disposeScreen() {
        if (bgTex) { bgTex.dispose(); bgTex = null } // #10315: the town's sky
        const cached = new Set(texCache.values())
        screenGroup.traverse(o => {
            if (o.geometry && !shelfShared.has(o.geometry)) o.geometry.dispose()
            // #9644: a mesh may carry a material ARRAY (the shop's per-face
            // walls/roof/eave). Array.prototype.map is truthy and has no
            // .dispose, so flatten first or the traverse throws here.
            const mats = Array.isArray(o.material) ? o.material : (o.material ? [o.material] : [])
            for (const m of mats) {
                if (m.map && !cached.has(m.map) && !shelfShared.has(m.map)) m.map.dispose()
                if (!shelfShared.has(m)) m.dispose()
            }
        })
        scene.remove(screenGroup)
        screenGroup = new THREE.Group()
        scene.add(screenGroup)
        // #7727: the skirt is per-screen too (its tone and skyline follow the
        // map); its maps live in texCache, so only geometry and materials go
        skirtGroup.traverse(o => {
            if (o.geometry) o.geometry.dispose()
            if (o.material) o.material.dispose()
        })
        scene.remove(skirtGroup)
        skirtGroup = new THREE.Group()
        scene.add(skirtGroup)
        staticMeshes.length = 0
        canopies.length = 0
        bushes.length = 0
        grassTiles.length = 0
        foamStrips.length = 0
        glintStrips.length = 0
        rippleRings.length = 0
        waterTiles.length = 0
        sheen = null
        waterTint = null
        waterBoxLive = null
        snowStrips.length = 0
        darkFloorSeams.length = 0
        braziers.length = 0
        vents.length = 0
        dynamic.doors.clear(); dynamic.cracks.clear(); dynamic.chests.clear(); dynamic.switches.clear(); dynamic.npcs.clear()
    }

    // ---- entity billboards ----
    const billboards = []
    const mkBillboard = (w, h) => {
        const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat)
        m.quaternion.copy(camera.quaternion)
        scene.add(m)
        const shadow = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.8, h * 0.5), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false }))
        scene.add(shadow)
        const b = { mesh: m, shadow, mat, texKey: '' }
        billboards.push(b)
        return b
    }
    const heroBB = mkBillboard(16, 18)
    // ---- #7985 the hero's scarf (ART.md Rule 2): a render-only trailing chain ----
    // Eight plates (knot + six woven strips + fringed tip) ride a spring chain
    // stepped every frame: running whips it taut trailing behind the motion,
    // stopping lets it settle into a droop, a slash kicks a flick, a hurt kicks
    // a flutter. The chain state lives in this closure — the sim, solver, bot,
    // save and hash never see it (same law as #888's tail and #981's breath).
    const SCARF_N = 8
    const SCARF_SEG = 1.8
    const scarfPool = []
    for (let i = 0; i < SCARF_N; i++) {
        const b = i === 0 ? mkBillboard(5, 5) : i === SCARF_N - 1 ? mkBillboard(6, 6) : mkBillboard(7, 4)
        b.shadow.visible = false
        b.lastYaw = 0
        scarfPool.push(b)
    }
    const scarf = Array.from({ length: SCARF_N }, () => ({ x: 0, y: 0, vx: 0, vy: 0 }))
    let scarfReady = false
    let scarfScreen = ''
    let scarfFlick = 0 // slash impulse, decays
    let scarfFlutter = 0 // hurt impulse, decays
    let scarfLastSwing = 0
    let scarfLastHurt = 0
    // #8054 stop/turn accents (ART.md Rule 2, the PRINCE's stage-2 model): the
    // PRINCE owns its turn/skid timers in the sim, but they "never feed the
    // physics" — here they live render-side only, and frame-counted rather than
    // wall-clock so a slow box stretches the beat instead of skipping it. A stop
    // braces through stop1→stop2 into a still idle; a facing change plants
    // (turn1) and leans the head into the new dir (turn2) before the gait
    // resumes. The sim never sees any of it — the determinism hash is untouched.
    const TURN_T = 9 // frames — the PRINCE's turnT
    const STOP_T = 7 // frames — the PRINCE's skidT
    let heroDirSeen = ''
    let heroMovingSeen = false
    let turnT = 0
    let stopT = 0
    let heroPose = 'idle'
    // facing vectors in FX space (FX mirrors x: world +x east reads right, so
    // 'right' facing decreases FX-x; y passes through unmirrored)
    const SCARF_DIRV = { up: [0, -1], down: [0, 1], left: [1, 0], right: [-1, 0] }

    // ---- sword swipe arc: additive crescent that sweeps in the facing direction ----
    const ARC_DUR = 12
    const ARC_DIRS = { up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 }
    const ARC_DIRV = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }
    const arcCnv = document.createElement('canvas'); arcCnv.width = 32; arcCnv.height = 32
    {
        const g = arcCnv.getContext('2d')
        g.clearRect(0, 0, 32, 32)
        g.lineCap = 'round'
        g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 4
        g.beginPath(); g.arc(16, 23, 15, Math.PI * 1.12, Math.PI * 1.88); g.stroke()
        g.strokeStyle = 'rgba(255,244,210,1)'; g.lineWidth = 2
        g.beginPath(); g.arc(16, 23, 15, Math.PI * 1.18, Math.PI * 1.82); g.stroke()
    }
    const arcMat = new THREE.MeshBasicMaterial({ map: makeTex(arcCnv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })
    const arcMesh = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), arcMat)
    arcMesh.quaternion.copy(camera.quaternion)
    arcMesh.visible = false
    scene.add(arcMesh)
    // #8444 the bow draw-charge tell: the 12-tick hold that flips tap-slash into
    // a fired arrow had no readable cue at play distance — a 2-particle blip at
    // draw START and a ~2px pose shift, so a player could not tell the bow was
    // drawn. This ring fills over the hold and snaps bright at the threshold.
    // Render-only: it reads sim.holdT / sim.drawing and owns a fade/flash timer;
    // the sim, solver, bot, save and hash never see it.
    const DRAW_TICKS = 12
    const cueCnv = document.createElement('canvas'); cueCnv.width = 32; cueCnv.height = 32
    const cueTex = makeTex(cueCnv)
    let cueStep = -1
    let cueLock = false
    const paintCue = (step, locked) => {
        if (step === cueStep && locked === cueLock) return
        cueStep = step; cueLock = locked
        const g = cueCnv.getContext('2d')
        g.clearRect(0, 0, 32, 32)
        g.lineCap = 'round'
        const frac = Math.min(1, step / DRAW_TICKS)
        g.strokeStyle = locked ? 'rgba(255,244,210,0.95)' : 'rgba(140,224,255,0.5)'
        g.lineWidth = locked ? 4 : 3
        g.beginPath(); g.arc(16, 16, 13, -Math.PI / 2, -Math.PI / 2 + frac * Math.PI * 2); g.stroke()
        if (locked) {
            g.strokeStyle = 'rgba(255,244,210,0.85)'
            g.lineWidth = 1.5
            g.beginPath(); g.arc(16, 16, 13, 0, Math.PI * 2); g.stroke()
        }
        cueTex.needsUpdate = true
    }
    const cueMat = new THREE.MeshBasicMaterial({ map: cueTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })
    const cueMesh = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), cueMat)
    cueMesh.quaternion.copy(camera.quaternion)
    cueMesh.visible = false
    scene.add(cueMesh)
    let cueFade = 0
    let cueFlash = 0
    let cueWasDrawing = false
    const bbPool = []
    for (let i = 0; i < 12; i++) bbPool.push(mkBillboard(16, 16))
    const projPool = []
    for (let i = 0; i < 10; i++) projPool.push(mkBillboard(12, 8))
    const dropPool = []
    for (let i = 0; i < 14; i++) dropPool.push(mkBillboard(10, 10))
    // #888 the Wyrm tail gets its own shingled segment billboards — never the
    // drop pool. 20 plates sample the 60-point spine; each orients along the
    // spine tangent, z-shingles head→tip, tapers, and lifts with the drive.
    const tailPool = []
    for (let i = 0; i < 20; i++) tailPool.push(Object.assign(mkBillboard(12, 12), { lastYaw: 0, yaw: 0, spd: 0, oriented: 0 }))
    let tailLive = 0
    const bombPool = []
    for (let i = 0; i < 4; i++) bombPool.push(mkBillboard(10, 12))
    const blockBBs = []
    for (let i = 0; i < 2; i++) {
        const b = mkBillboard(14, 14)
        const cnv = document.createElement('canvas'); cnv.width = 14; cnv.height = 14
        const g = cnv.getContext('2d')
        g.fillStyle = '#6e6a7e'; g.fillRect(1, 1, 12, 12)
        g.fillStyle = '#84809a'; g.fillRect(2, 2, 10, 4)
        g.strokeStyle = '#3f3c4c'; g.strokeRect(1.5, 1.5, 11, 11)
        // #1511 the push-block rides the 2x pass too (attract pushes it live).
        b.mat.map = makeTex(up2(cnv)); b.mat.needsUpdate = true
        blockBBs.push(b)
    }

    const setTex = (b, key) => {
        if (b.texKey === key) return
        const t = T(key)
        if (t) { b.mat.map = t; b.mat.needsUpdate = true; b.texKey = key }
    }

    // ---- particles ----
    const PARTS = 90
    const parts = []
    const partGeo = new THREE.PlaneGeometry(3, 3)
    for (let i = 0; i < PARTS; i++) {
        const m = new THREE.Mesh(partGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }))
        m.visible = false
        scene.add(m)
        parts.push({ m, life: 0, vx: 0, vy: 0, vz: 0 })
    }
    let partIdx = 0
    function spawnParts(x, y, colors, n, spread = 2.4, up = 1.6) {
        for (let i = 0; i < n; i++) {
            const p = parts[partIdx]; partIdx = (partIdx + 1) % PARTS
            p.m.visible = true
            p.m.material.color.set(colors[Math.floor(Math.random() * colors.length)])
            p.m.position.set(FX(x), y, 6 + Math.random() * 8)
            p.vx = (Math.random() - 0.5) * spread
            p.vy = (Math.random() - 0.5) * spread
            p.vz = Math.random() * up
            p.life = 18 + Math.random() * 18
        }
    }
    const JUICE = { hit: ['#ffd27a', '#ff9a3c'], blood: ['#8a4030', '#c96a4a'], cut: ['#8cc45f', '#b7e08a'], boom: ['#ffd27a', '#ff9a3c', '#ff5a2a'], coin: ['#ffe08a', '#ffb238'], magic: ['#8ce0ff', '#bff2ff'], dust: ['#9b8254', '#8a714a', '#6e5a3a'], shard: ['#7c3d30', '#5c2f2f', '#c9613a'], mote: ['#ffd27a', '#ff9a3c', '#ffb238'] }

    function spawnDust(x, y, dirx, diry, n) {
        // ground-hugging earth puffs that drift back along the charge line
        for (let i = 0; i < n; i++) {
            const p = parts[partIdx]; partIdx = (partIdx + 1) % PARTS
            p.m.visible = true
            p.m.material.color.set(JUICE.dust[Math.floor(Math.random() * JUICE.dust.length)])
            p.m.position.set(FX(x + (Math.random() - 0.5) * 4), y + (Math.random() - 0.5) * 3, 1 + Math.random() * 2)
            p.vx = dirx * 0.5 + (Math.random() - 0.5) * 0.7
            p.vy = diry * 0.5 + (Math.random() - 0.5) * 0.7
        p.vz = 0.15 + Math.random() * 0.35
        p.life = 12 + Math.random() * 10
    }
}
    function spawnMotes(x, y, z) {
        // #1063 Ashfell snowline: warm ember motes that drift slowly upward
        for (let i = 0; i < 2; i++) {
            const p = parts[partIdx]; partIdx = (partIdx + 1) % PARTS
            p.m.visible = true
            p.m.material.color.set(JUICE.mote[Math.floor(Math.random() * JUICE.mote.length)])
            p.m.position.set(FX(x + (Math.random() - 0.5) * 12), y + (Math.random() - 0.5) * 12, (z || 6) + (Math.random() - 0.5) * 6)
            p.vx = (Math.random() - 0.5) * 0.35
            p.vy = -(0.15 + Math.random() * 0.25)
            p.vz = (Math.random() - 0.5) * 0.15
            p.life = 55 + Math.random() * 45
        }
    }
    let shake = 0
    function onFx(events) {
        if (!events || !events.length) return
        for (const e of events) {
            switch (e.k) {
                case 'ready': spawnParts(e.x + (e.dir === 'left' ? -6 : e.dir === 'right' ? 6 : 0), e.y + (e.dir === 'down' ? 6 : e.dir === 'up' ? -6 : 0), ['#cfd6e6', '#ffffff'], 2, 1.1, 0.8); break // #3148 hilt-spark pairing the grip-tick
                case 'sword': spawnParts(e.x + (e.dir === 'left' ? -8 : e.dir === 'right' ? 8 : 0), e.y + (e.dir === 'down' ? 8 : e.dir === 'up' ? -8 : 0), ['#ffffff', '#ffd87a'], 3, 1.4, 1); break
                case 'hit': spawnParts(e.x, e.y, JUICE.hit, 7); shake = Math.max(shake, 3); break
                case 'die': spawnParts(e.x, e.y, JUICE.blood, 12); shake = Math.max(shake, 4); break
                case 'cut': spawnParts(e.x, e.y, JUICE.cut, 6, 1.8, 1.2); break
                case 'boom': spawnParts(e.x, e.y, JUICE.boom, 26, 4.5, 3); shake = Math.max(shake, 7); break
                case 'crack': spawnParts(e.x, e.y, ['#8d8999', '#4e4a5a', '#ffd27a'], 16, 3.5, 2.4); break
                case 'coin': spawnParts(e.x, e.y, JUICE.coin, 4, 1.2, 1.4); break
                case 'heart': spawnParts(e.x, e.y, ['#ff8896', '#e8384a'], 5, 1.4, 1.4); break
                case 'key': spawnParts(e.x, e.y, ['#e8c24a', '#fff3cf'], 8, 2, 1.6); break
                case 'unlock': spawnParts(e.x, e.y, ['#e8c24a', '#fff3cf'], 8, 2, 1.6); shake = Math.max(shake, 2); break // #8054 the turn of the key lands with a thump
                case 'switch': spawnParts(e.x, e.y, ['#c9a24a', '#ffe08a'], 10, 2.2, 1.8); break
                case 'shoot': spawnParts(e.x, e.y, ['#e8e2d0'], 2, 1, 0.6); break
                case 'spit': spawnParts(e.x, e.y, JUICE.magic, 4, 1.6, 1); break
                case 'hurt': shake = Math.max(shake, 6); break
                case 'clank': spawnParts(e.x, e.y, ['#ffffff', '#cfd6e6'], 5, 2, 1.2); break
                case 'stagger': spawnParts(e.x, e.y, ['#ff9a3c', '#ffd27a', '#ffffff'], 22, 4, 3); shake = Math.max(shake, 8); break
                case 'pop': spawnParts(e.x, e.y, JUICE.cut, 6, 2, 1.4); break
                case 'dust': spawnDust(e.x, e.y + 3, e.dirx || 0, e.diry || 0, 3); break
                case 'split': spawnParts(e.x, e.y, JUICE.shard, 10, 3.2, 2); spawnParts(e.x, e.y, ['#ff9a3c', '#ffd87a'], 6, 2, 2.4); shake = Math.max(shake, 3); break
                case 'warp': spawnParts(e.x, e.y, ['#8ce0ff', '#bff2ff'], 12, 2.4, 2); break
                case 'grant': spawnParts(e.x, e.y, ['#ffd27a', '#fff3cf', '#8ce0ff'], 14, 2.6, 2.2); break
                case 'gust': case 'galecharge': spawnParts(e.x, e.y, ['#e8f4ff', '#8ce0ff', '#bff2ff'], 8, 2.6, 1.4); break
                case 'mote': spawnMotes(e.x, e.y, e.z); break
                case 'seal': spawnParts(e.x, e.y, ['#8cc45f', '#cfd6e6', '#6fae4e'], 12, 2.4, 1.8); break
                case 'spore': spawnParts(e.x, e.y, ['#8cc45f', '#4c8438'], 6, 2, 1.2); break
                case 'mantle': spawnParts(e.x, e.y, ['#57506a', '#2c2733', '#ff7a3c'], 14, 3.2, 2.2); shake = Math.max(shake, 5); break
                case 'roar': spawnParts(e.x, e.y, ['#ff9a3c', '#ffd27a'], 18, 3.6, 2.6); shake = Math.max(shake, 7); break
                // #8054 item 4 — small-verb juice: every verb the sim emits now lands.
                case 'draw': spawnParts(e.x, e.y, ['#8ce0ff', '#ffffff'], 2, 1, 0.8); break
                case 'placebomb': spawnDust(e.x, e.y + 2, 0, 0.4, 2); spawnParts(e.x, e.y - 2, ['#ffd27a', '#ff9a3c'], 3, 1.2, 1); break
                case 'potion': spawnParts(e.x, e.y, ['#ff8896', '#ffd0d8', '#ffffff'], 8, 1.6, 2.2); break
                case 'heroDeath': spawnParts(e.x, e.y, JUICE.blood, 16, 3.6, 2.6); spawnParts(e.x, e.y, ['#ffd27a', '#ff9a3c'], 10, 2.8, 2.2); shake = Math.max(shake, 8); break
                case 'ui': spawnParts(e.x, e.y, ['#ffe08a', '#fff3cf'], 6, 1.6, 1.6); break
                case 'buy': spawnParts(e.x, e.y, JUICE.coin, 10, 2.2, 2); shake = Math.max(shake, 2); break
                case 'read': spawnParts(e.x, e.y - 6, ['#e8e2d0', '#ffffff'], 4, 1.2, 1.2); break
                case 'chest': spawnParts(e.x, e.y, ['#e8c24a', '#ffe08a', '#fff3cf'], 10, 2.2, 2); shake = Math.max(shake, 2); break
                case 'push': spawnDust(e.x, e.y + 4, 0, 0.5, 2); break
                case 'thunk': spawnDust(e.x, e.y, 0, 0, 2); shake = Math.max(shake, 1); break
                case 'grunt': spawnDust(e.x, e.y + 2, 0, 0.3, 2); break
                case 'revive': spawnParts(e.x, e.y, ['#8ce0ff', '#ffffff', '#bff2ff'], 12, 2.2, 2.4); break
            }
        }
    }

    const probeLight = (x, y, dark) => {
        if (!dark) return 1
        let v = 0.5
        for (const l of torchLights) {
            if (l.intensity <= 0) continue
            const d = Math.hypot(l.position.x - FX(x), l.position.y - y)
            v += Math.max(0, 1 - d / 70) * 1.6
        }
        const dl = Math.hypot(lantern.position.x - FX(x), lantern.position.y - y)
        v += Math.max(0, 1 - dl / 66) * 0.9
        return Math.min(1.3, v)
    }

    const simFocus = [128, 88]
    let waterTime = 0
    let lastSim = null

    // #7985 — step the scarf chain one frame. The knot rides the neck (a touch
    // behind the facing); every free point springs to its predecessor at rest
    // length, hangs screen-down (world +y = south), breathes on a slow
    // deterministic breeze, and integrates with damping — so motion trails,
    // stops settle, and the rest state is a bounded droop, never a stretch.
    function stepScarf(sim, tSec) {
        const ax = FX(sim.hero.x), ay = sim.hero.y - 4.5
        // Re-knot on a room change or a teleport (warp, death respawn, goto) so
        // the chain never stretches across the stage.
        if (!scarfReady || sim.screen !== scarfScreen || Math.hypot(ax - scarf[0].x, ay - scarf[0].y) > 26) {
            scarfScreen = sim.screen
            scarfReady = true
            scarfFlick = 0; scarfFlutter = 0
            for (let i = 0; i < SCARF_N; i++) {
                const p = scarf[i]
                p.x = ax; p.y = ay + i * SCARF_SEG * 0.6; p.vx = 0; p.vy = 0
            }
            return
        }
        const [fdvx, fdvy] = SCARF_DIRV[sim.hero.dir] || [0, 1]
        // impulse transitions: a swing onset flicks the tail along the blade,
        // a hurt onset flutters it (the sim's hurt window is 12 ticks)
        if (sim.swing > 0 && scarfLastSwing <= 0) scarfFlick = 1
        if (sim.hero.hurt > 0 && scarfLastHurt <= 0) scarfFlutter = 1
        scarfLastSwing = sim.swing
        scarfLastHurt = sim.hero.hurt
        scarf[0].x = ax - fdvx * 2; scarf[0].y = ay - fdvy * 1.5
        scarf[0].vx = 0; scarf[0].vy = 0
        for (let i = 1; i < SCARF_N; i++) {
            const p = scarf[i], prev = scarf[i - 1]
            const dx = p.x - prev.x, dy = p.y - prev.y
            const d = Math.hypot(dx, dy) || 1e-6
            const k = 0.3
            // spring to the predecessor at rest length: stretched pulls the
            // point home, compressed pushes it away (sign matters — flipped,
            // the chain feeds on itself and explodes)
            p.vx -= (d - SCARF_SEG) * k * dx / d
            p.vy -= (d - SCARF_SEG) * k * dy / d
            p.vy += 0.05 * (1 + i * 0.08) // hang: screen down, weighted to the tip
            p.vx += Math.sin(tSec * 1.4 + i * 0.85) * 0.011 // breeze: a bounded breath
            p.vy += Math.cos(tSec * 1.15 + i * 0.6) * 0.007
            if (scarfFlick > 0.01) {
                p.vx += fdvx * scarfFlick * 0.9 * (i / SCARF_N)
                p.vy += fdvy * scarfFlick * 0.9 * (i / SCARF_N)
            }
            if (scarfFlutter > 0.01) {
                p.vx += Math.sin(i * 2.4 + tSec * 30) * scarfFlutter * 0.7
                p.vy += Math.cos(i * 1.7 + tSec * 26) * scarfFlutter * 0.7
            }
            p.vx *= 0.78; p.vy *= 0.78
            p.x += p.vx; p.y += p.vy
            // hard constraint: a segment never stretches past 3x rest, and the
            // clamp projects the outward velocity out too — snapping position
            // alone leaves the velocity feeding the oscillation (a quivering tip)
            const cx = p.x - prev.x, cy = p.y - prev.y
            const cd = Math.hypot(cx, cy)
            if (cd > SCARF_SEG * 3) {
                p.x = prev.x + cx / cd * SCARF_SEG * 3; p.y = prev.y + cy / cd * SCARF_SEG * 3
                const ux = cx / cd, uy = cy / cd
                const vo = p.vx * ux + p.vy * uy
                if (vo > 0) { p.vx -= vo * ux; p.vy -= vo * uy }
            }
        }
        scarfFlick *= 0.78
        scarfFlutter *= 0.85
    }

    function sync(sim, tSec) {
        if (!TEX) return
        lastSim = sim
        const dark = !!SCREENS[sim.screen]?.dark
        const sig = sim.screen + '|' + Object.keys(sim.flags.cracked).length + '|' + Object.keys(sim.flags.doorsOpen).length + '|' + Object.keys(sim.flags.chestsOpen).length + '|' + Object.keys(sim.flags.ventsOff || {}).length
        if (sig !== structureSig || sim.screen !== currentScreen) {
            buildScreen(sim.screen, sim.flags, sim.cut)
            structureSig = sig
            for (const [cid, mesh] of dynamic.chests) if (sim.flags.chestsOpen[cid]) { mesh.material.map = T('chest/open'); mesh.material.needsUpdate = true }
            for (const [did, mesh] of dynamic.doors) if (sim.flags.doorsOpen[did]) mesh.visible = false
            for (const [kid, mesh] of dynamic.cracks) if (sim.flags.cracked[kid]) mesh.visible = false
            for (const [sid2, mesh] of dynamic.switches) if (sim.flags.switchesOn[sid2]) mesh.material.color.set('#4aff7a')
            for (const vt of vents) if (sim.flags.ventsOff[vt.id]) vt.mesh.material.map = T('ventSealed')
        }
        const s = SCREENS[sim.screen]
        for (const d of s.doors || []) {
            const mesh = dynamic.doors.get(d.id)
            if (!mesh) continue
            const open = (d.kind === 'switch' ? !!sim.flags.switchesOn[d.switch] : !!sim.flags.doorsOpen[d.id])
            mesh.visible = !open
        }
        const hx = sim.hero.x, hy = sim.hero.y
        const nmap = new Map((sim.npcs || []).map(n => [n.id, n]))
        for (const [npcId, mesh] of dynamic.npcs) {
            if (mesh.userData.requires) mesh.visible = !!sim.items[mesh.userData.requires]
            if (!mesh.visible) continue
            const u = mesh.userData
            const n = nmap.get(npcId)
            // #994 the townsfolk stroll: the billboard rides the sim's live
            // position; a walk adds a step-bob on top of the idle breath.
            const bx = n ? n.x : u.nx * TS + 8
            const by = n ? n.y : u.ny * TS + 8
            const breathe = Math.sin(tSec * u.spd + u.phase)
            const gait = n && n.moving ? Math.sin(tSec * 11 + u.phase * 7) * 0.045 : 0
            const s = 1 + breathe * NPC_IDLE.bob + gait
            const dxp = hx - bx
            if (n && n.moving && (n.wx - n.x) !== 0) u.face = n.wx > n.x ? 1 : -1
            else if (dxp > NPC_IDLE.deadband) u.face = 1
            else if (dxp < -NPC_IDLE.deadband) u.face = -1
            npcFacing.set(npcId, u.face)
            const lean = Math.max(-NPC_IDLE.lean, Math.min(NPC_IDLE.lean, dxp * NPC_IDLE.leanK))
            u.lean = lean
            mesh.quaternion.copy(camera.quaternion)
            mesh.rotateZ(lean)
            mesh.scale.set(u.face, s, 1)
            mesh.position.x = FX(bx)
            mesh.position.y = by
            mesh.position.z = 9 * s
        }
        for (const cp of canopies) {
            const under = Math.abs(hx - cp.x) < 11 && hy > cp.y - 10 && hy < cp.y + 12
            cp.o += ((under ? 0.5 : 1) - cp.o) * 0.25
            if (cp.mats) {
                const faded = cp.o < 0.999
                for (const m of cp.mats) {
                    m.opacity = cp.o
                    m.transparent = faded
                    m.depthWrite = !faded
                }
                // #2440: the wrapper carries ONLY the wind lean; the model is
                // already stood up inside putShelfProp. Writing STAND_UP here
                // too doubled the rotation — props lay flat (native port #2439
                // found it; the check only proved they MOVED, never STOOD).
                cp.mesh.rotation.x = WIND.tree(cp.x, cp.y, tSec)
            } else {
                cp.mesh.material.opacity = cp.o
                cp.mesh.quaternion.copy(camera.quaternion)
                cp.mesh.rotateZ(WIND.tree(cp.x, cp.y, tSec))
            }
        }
        for (const b of bushes) {
            if (b.mats) {
                b.mesh.rotation.x = WIND.bush(b.x, b.y, tSec) // #2440 wind only — see canopies above
            } else {
                b.mesh.quaternion.copy(camera.quaternion)
                b.mesh.rotateZ(WIND.bush(b.x, b.y, tSec))
            }
            b.mesh.position.x = FX(b.x) + Math.sin(tSec * 4.7 + b.x * 0.11) * WIND.gust(b.x, b.y, tSec) * 0.35
        }
        for (const gt of grassTiles) gt.tex.offset.x = WIND.grass(gt.x, gt.y, tSec)
        // declared here, before the brazier loop below reads it — a `const`
        // declared later in the same scope is in the TDZ up to its line, and
        // every brazier screen (all of act two) used to throw on this (#1063).
        const anim = Math.floor(tSec * 7) % 2
        for (const bz of braziers) {
            // #1063 the brazier flame is a two-frame animation (T.brazier is the
            // frame pair); the old `T(anim ? 'brazier' : 'brazier')` resolved the
            // raw array into a texture — an invalid texSubImage2D source.
            const lit = T('brazier/' + anim)
            if (lit) bz.mesh.material.map = lit
            bz.mesh.material.color.setRGB(1 + (anim ? 0.25 : 0), 1 + (anim ? 0.1 : 0), 1)
        }
        for (const vt of vents) {
            const off = sim.flags.ventsOff[vt.id]
            vt.mesh.material.map = T(off ? 'ventSealed' : 'vent')
            if (off) vt.mesh.material.color.setRGB(1, 1, 1)
            else {
                // #1063 an unsealed vent pulses amber — the room telegraphs what
                // still breathes, so the King's mantle rule reads without the HUD.
                const k = 0.5 + 0.5 * Math.sin(tSec * 3.2 + vt.x * 0.13 + vt.y * 0.07)
                vt.mesh.material.color.setRGB(1.2, 0.6 + 0.3 * k, 0.25 + 0.15 * k)
            }
            if (!off && Math.random() < 0.06) spawnParts(vt.x, vt.y, ['#8cc45f', '#6fae4e', '#b7e08a'], 1, 1.2, 1.1)
        }
        for (const [_swId, mesh] of dynamic.switches) {
            if (!mesh.userData.gustRune) continue
            const w = WIND.gust(mesh.position.x, mesh.position.y, tSec)
            mesh.rotation.z = Math.sin(tSec * 1.7 + mesh.userData.phase) * 0.12 * w
            mesh.position.z = 8 + Math.sin(tSec * 2.3 + mesh.userData.phase) * 0.4 * w
        }
        camera.position.x += (FX(128 + (hx - 128) * 0.5) - camera.position.x) * 0.08
        camera.position.y += ((CAM_Y + (hy - 88) * 0.5) - camera.position.y) * 0.08
        const lookX = camera.position.x, lookY = camera.position.y - 120
        camera.lookAt(lookX, lookY, 2)
        // #1063 the gust charge squeezes the stage: ease the frustum in while the
        // charm holds (fast in, slow back) and tighten the vignette to match.
        chargeZ += ((sim.galing ? 0.94 : 1) - chargeZ) * (sim.galing ? 0.2 : 0.05)
        const ar2 = bufW / bufH
        const vh2 = Math.max(BASE_VIEW_H, COVER_W / ar2)
        camera.left = -vh2 * ar2 / 2 / chargeZ; camera.right = vh2 * ar2 / 2 / chargeZ
        camera.top = vh2 / 2 / chargeZ; camera.bottom = -vh2 / 2 / chargeZ
        camera.updateProjectionMatrix()
        compMat.uniforms.vig.value = (1 - chargeZ) * 5.5
        if (shake > 0.2) {
            camera.position.x += (Math.random() - 0.5) * shake
            camera.position.y += (Math.random() - 0.5) * shake
            shake *= 0.82
        }
        lantern.position.set(FX(hx), hy, 12)
        // #8488: the dark-room floor seams follow the lantern — intensity
        // smoothsteps from full at the hero's tile to zero at R = 3.5 tiles,
        // so the pool has no hard rim. The room stays dark beyond it; the fear
        // penalty is sim-side and untouched.
        if (dark && darkFloorSeams.length) {
            const lfx = FX(hx), lfy = hy, R = 3.5 * TS
            for (const fs of darkFloorSeams) {
                const d = Math.hypot(fs.fx - lfx, fs.fy - lfy) / R
                const t = d >= 1 ? 0 : 1 - d
                fs.m.material.emissiveIntensity = 0.62 * t * t * (3 - 2 * t)
            }
        }

        // #8054 — stop/turn accents. Priority matches the PRINCE's ladder: the
        // story verbs (slash, draw) outrank the accents; the accents outrank the
        // gait; idle is the floor. Frame-counted — each drawn frame spends one.
        if (!heroDirSeen) { heroDirSeen = sim.hero.dir; heroMovingSeen = sim.moving }
        if (sim.hero.dir !== heroDirSeen) { turnT = TURN_T; heroDirSeen = sim.hero.dir }
        if (!sim.moving && heroMovingSeen) stopT = STOP_T
        heroMovingSeen = sim.moving
        let pose
        if (sim.swing > 0) pose = 'slash'
        else if (sim.drawing) pose = 'draw'
        else if (turnT > 0) { turnT--; pose = turnT > TURN_T / 2 ? 'turn1' : 'turn2' }
        else if (stopT > 0) { stopT--; pose = stopT > STOP_T / 2 ? 'stop1' : 'stop2' }
        else pose = sim.moving ? 'w' + (anim + 1) : 'idle'
        heroPose = pose
        setTex(heroBB, `hero/${sim.hero.dir}/${pose}`)
        heroBB.mesh.position.set(FX(hx), hy, 9)
        heroBB.mesh.scale.x = 1
        const hl = probeLight(hx, hy, dark)
        heroBB.mat.color.setRGB(hl, hl, hl)
        if (sim.hero.hurt > 0 && Math.floor(tSec * 14) % 2 === 0) heroBB.mat.color.set('#ff5c5c')
        heroBB.shadow.position.set(FX(hx), hy, 0.12)

        // #7985 the scarf (ART.md Rule 2): trail, sway, settle. Render-only —
        // the chain stepped above never touches the sim.
        stepScarf(sim, tSec)
        const scarfPulse = sim.hero.hurt > 0 && Math.floor(tSec * 14) % 2 === 0
        for (let i = 0; i < SCARF_N; i++) {
            const p = scarf[i]
            const b = scarfPool[i]
            setTex(b, i === 0 ? 'scarf/knot' : i === SCARF_N - 1 ? 'scarf/tip' : (i % 2 ? 'scarf/b' : 'scarf/a'))
            // orient the plate along the chain (the #888 tail idiom): the
            // tangent through this plate, pointing toward the tip
            const pa = scarf[Math.max(0, i - 1)], pb = scarf[Math.min(SCARF_N - 1, i + 1)]
            const tx = pb.x - pa.x, ty = pb.y - pa.y
            if (Math.abs(tx) + Math.abs(ty) > 0.01) b.lastYaw = Math.atan2(ty, tx)
            b.mesh.quaternion.copy(camera.quaternion)
            b.mesh.rotateZ(b.lastYaw)
            const taper = 1 - i * 0.07
            b.mesh.scale.set(taper, taper, 1)
            // in front of the hero plane (z 9): a scarf worn over the shoulders
            // reads on every facing — behind it, the droop hid inside the sprite
            b.mesh.position.set(p.x, p.y, 9.4 - i * 0.08)
            const wl = probeLight(SW * TS - p.x, p.y, dark)
            if (scarfPulse) b.mat.color.setRGB(1.2, 0.45, 0.42)
            else b.mat.color.setRGB(wl, wl, wl)
        }

        if (sim.arc > 0) {
            const af = sim.arc / ARC_DUR
            const [avx, avy] = ARC_DIRV[sim.arcDir] || [0, -1]
            arcMesh.visible = true
            arcMesh.quaternion.copy(camera.quaternion)
            arcMesh.rotateZ((ARC_DIRS[sim.arcDir] || 0) + (0.5 - af) * 0.9)
            arcMesh.position.set(FX(hx + avx * 11), hy + avy * 11, 10)
            const grow = 0.82 + (1 - af) * 0.4
            arcMesh.scale.set(grow, grow, 1)
            arcMat.opacity = af
            arcMat.color.setRGB(...(sim.items.blade ? [1.25, 0.72, 0.38] : [1.15, 1.0, 0.72]))
        } else {
            arcMesh.visible = false
        }

        // #8444 the draw-charge ring: fills over the 12-tick hold, snaps bright
        // at the threshold (the flash pop), fades out on release. Render-local
        // timers only — no sim state is written here.
        {
            // #9799 r14: the ring is bow vocabulary — cyan fill, bright lock,
            // the tick-12 "THE BOW NEEDS ARROWS" rule. sim.holdT counts ANY A
            // hold, so a bow-less hero grew the same ring: a false tell
            // promising a draw the sim's own gate says will never come. The
            // ring now lives only while the hold can become a draw — bow in
            // hand AND arrows in the quiver, the same possession the tick-12
            // rule checks. Render-only; sim, solver, bot never see the gate.
            const canDraw = !!sim.items.bow && sim.items.arrows > 0
            const holdT = sim.holdT || 0
            const drawing = !!sim.drawing
            if (drawing && !cueWasDrawing) cueFlash = 10
            cueWasDrawing = drawing
            if (cueFlash > 0) cueFlash--
            if (canDraw && (drawing || holdT > 0)) cueFade = 14
            else if (cueFade > 0) cueFade--
            const live = canDraw && (drawing || holdT > 0 || cueFade > 0) && !sim.death && !sim.win
            cueMesh.visible = live
            if (live) {
                const step = drawing ? DRAW_TICKS : Math.min(DRAW_TICKS, holdT)
                paintCue(step, drawing)
                cueMesh.quaternion.copy(camera.quaternion)
                const pop = cueFlash > 0 ? 1 + cueFlash * 0.035 : 1
                cueMesh.scale.set(pop, pop, 1)
                cueMesh.position.set(FX(hx), hy, 9.8)
                const base = drawing ? 0.95 : 0.3 + 0.55 * (step / DRAW_TICKS)
                cueMat.opacity = base * (cueFade > 0 && !drawing && holdT === 0 ? cueFade / 14 : 1)
                cueMat.color.setRGB(drawing ? 1.3 : 1, drawing ? 1.15 : 1, drawing ? 0.95 : 1)
            }
        }

        for (let i = 0; i < bbPool.length; i++) {
            const b = bbPool[i]
            const e = sim.enemies[i]
            if (!e || e.dead || e.hidden) { b.mesh.visible = false; b.shadow.visible = false; continue }
            b.mesh.visible = true; b.shadow.visible = true
            let key
            if (e.type === 'bat') key = `bat/${anim}`
            else if (e.type === 'spitter') key = `spitter/${e.t % 60 < 8 ? 1 : 0}`
            else if (e.type === 'husk') key = `husk/${anim}`
            else if (e.type === 'wisp') key = `wisp/${anim}`
            else if (e.type === 'sprig') key = `sprig/${e.hidden ? 0 : 1}`
            else if (e.type === 'tuskroot') key = `tuskroot/${e.charging > 0 ? 3 : e.st > 0 ? 2 : anim}`
            else if (e.type === 'pod') key = `pod/${e.t % 70 < 26 ? 1 : 0}`
            else if (e.type === 'maw') key = `maw/${e.open ? 'open' : 'closed'}`
            else if (e.type === 'wyrm') key = `wyrm/${e.open ? 'open' : 'closed'}`
            else if (e.type === 'king') key = `king/${e.mantle <= 0 ? 'core' : (e.t % 30 < 15 ? 'mantle0' : 'mantle1')}`
            else if (e.type === 'hawk') key = `hawk/${e.charging > 0 ? 'stoop' : e.st > 0 ? 'call' : e.rest > 0 ? 'perch' : 'glide'}`
            else key = `cinder/${anim}`
            setTex(b, key)
            b.mesh.scale.set(1, 1, 1)
            if (e.type === 'maw') b.mesh.scale.set(28 / 16, 28 / 16, 1)
            if (e.type === 'wyrm') b.mesh.scale.set(24 / 16, 20 / 16, 1)
            if (e.type === 'king') b.mesh.scale.set(28 / 16, 28 / 16, 1)
            if (e.type === 'hawk') b.mesh.scale.set(22 / 16, 18 / 16, 1)
            b.mesh.position.set(FX(e.x), e.y, 8 + (e.type === 'bat' || e.type === 'wisp' ? 6 : (e.type === 'hawk' && e.rest <= 0 ? 5 : 0)))
            b.mesh.scale.x *= (e.fx > 0.1 ? -1 : 1)
            const el = e.hitT > 0 ? 1.7 : probeLight(e.x, e.y, dark)
            b.mat.color.setRGB(Math.min(1.6, el), e.hitT > 0 ? 1.1 : el, e.hitT > 0 ? 1.1 : el)
            b.mat.opacity = e.type === 'wisp' ? 0.65 + 0.3 * Math.sin(tSec * 6 + e.i) : 1
            b.shadow.position.set(FX(e.x), e.y, 0.12)
            b.shadow.scale.setScalar(e.boss ? 2 : 1)
        }
        const wyrm = sim.enemies.find(en => en.type === 'wyrm' && !en.dead)
        tailLive = 0
        for (let i = 0; i < tailPool.length; i++) {
            const t = tailPool[i]
            const si = wyrm && wyrm.seg ? i * 3 + 1 : -1
            const p = si >= 0 && si < wyrm.seg.length ? wyrm.seg[si] : null
            if (!p) { t.mesh.visible = false; t.shadow.visible = false; continue }
            const pa = wyrm.seg[si - 1] || p
            const pb = wyrm.seg[Math.min(wyrm.seg.length - 1, si + 1)] || p
            tailLive++
            t.mesh.visible = true
            // #11080: the last two plates wear the spine point — the tail
            // ends in a tip instead of a blunt disc.
            setTex(t, i >= tailPool.length - 2 ? 'wyrm/tip' : (i % 2 ? 'wyrm/segB' : 'wyrm/seg'))
            // orient along the spine tangent in screen space (FX mirrors x);
            // the plate is head-tail symmetric so the sign of the tangent is free
            const tx = FX(pa.x) - FX(pb.x)
            const ty = pa.y - pb.y
            if (Math.abs(tx) + Math.abs(ty) > 0.01) { t.lastYaw = Math.atan2(ty, tx); t.oriented = 1 }
            t.mesh.quaternion.copy(camera.quaternion)
            t.mesh.rotateZ(t.lastYaw)
            // drive lift: how fast this slice of the chain is moving (samples
            // are 3 ticks apart); a diving wyrm presses the front plates down
            // and the ripple runs back along the body
            const spd = Math.hypot(p.x - pb.x, p.y - pb.y) / 3
            // #11080: curved taper — the mid-tail keeps its weight and the
            // last plates narrow fast into the point, so the silhouette ends
            // in a tip instead of a blunt band (the rope read).
            const taper = 1 - 0.78 * Math.pow(i / (tailPool.length - 1), 1.5)
            t.mesh.scale.set(taper * (1 + Math.min(0.16, spd * 0.16)), taper * (1 - Math.min(0.22, spd * 0.2)), 1)
            t.mesh.position.set(FX(p.x), p.y, 7.4 - i * 0.17 + Math.min(1.1, spd * 1.3) * (1 - i / tailPool.length))
            const wl = probeLight(p.x, p.y, dark)
            if (wyrm.hitT > 0) t.mat.color.setRGB(1.7, 1.2, 1.2)
            else if (wyrm.stagger > 0 && (i + Math.floor(tSec * 12)) % 3 === 0) t.mat.color.setRGB(1.5, 0.85, 0.4)
            else t.mat.color.setRGB(wl, wl, wl)
            t.shadow.visible = false
            t.yaw = t.lastYaw
            t.spd = spd
        }
        for (let i = 0; i < dropPool.length; i++) {
            const d = dropPool[i]
            const dr = sim.drops[i]
            if (!dr) { d.mesh.visible = false; d.shadow.visible = false; continue }
            d.mesh.visible = true; d.shadow.visible = true
            setTex(d, dr.kind === 'ember' ? `ember/${anim}` : dr.kind)
            d.mesh.position.set(FX(dr.x), dr.y, 5 + Math.sin(tSec * 5 + dr.t * 0.1) * 1.5)
            const dl2 = probeLight(dr.x, dr.y, dark)
            // #3966 waiting heart: pulses where it lies while the hero is at
            // full health — the same fuse-pulse idiom as the bomb — so the
            // kept heal reads without a word.
            const wating = dr.kind === 'heart' && sim.hero.hp >= sim.hero.max
            if (wating) {
                const wp = Math.floor(tSec * 5 + dr.t * 0.1) % 2 === 0 ? 1.9 : 1
                d.mat.color.setRGB(dl2 * wp, dl2 * (wp > 1 ? 0.7 : 1), dl2 * (wp > 1 ? 0.7 : 1))
            } else d.mat.color.setRGB(dl2, dl2, dl2)
            d.shadow.position.set(FX(dr.x), dr.y, 0.12)
        }
        for (let i = 0; i < projPool.length; i++) {
            const p = projPool[i]
            const pr = sim.projectiles[i]
            if (!pr) { p.mesh.visible = false; p.shadow.visible = false; continue }
            p.mesh.visible = true
            setTex(p, pr.kind === 'arrow' ? 'arrow' : (pr.kind === 'gust' ? 'gust' : 'orb'))
            p.mat.opacity = pr.kind === 'gust' ? Math.max(0.2, Math.min(1, pr.life / 24)) : 1
            p.mesh.position.set(FX(pr.x), pr.y, 8)
            p.mesh.rotation.z = Math.atan2(pr.vy, pr.vx)
            const pl = probeLight(pr.x, pr.y, dark)
            p.mat.color.setRGB(pl, pl, pl)
            p.shadow.visible = false
        }
        for (let i = 0; i < bombPool.length; i++) {
            const b = bombPool[i]
            const bb = sim.bombs[i]
            if (!bb) { b.mesh.visible = false; b.shadow.visible = false; continue }
            b.mesh.visible = true; setTex(b, 'bomb')
            const puls = bb.fuse < 22 && Math.floor(tSec * 10) % 2 === 0
            b.mesh.position.set(FX(bb.x), bb.y, 6)
            b.mat.color.setRGB(puls ? 2 : 1, puls ? 1.2 : 1, puls ? 1.2 : 1)
            b.shadow.position.set(FX(bb.x), bb.y, 0.12)
        }
        const blocks = sim.blocks || []
        for (let i = 0; i < blockBBs.length; i++) {
            const b = blockBBs[i]
            const bk = blocks[i]
            if (!bk) { b.mesh.visible = false; b.shadow.visible = false; continue }
            b.mesh.visible = true
            b.mesh.position.set(FX(bk.x * TS + 8), bk.y * TS + 8, 7)
            const bl = probeLight(bk.x * TS + 8, bk.y * TS + 8, dark)
            b.mat.color.setRGB(bl, bl, bl)
            b.shadow.position.set(FX(bk.x * TS + 8), bk.y * TS + 8, 0.12)
        }
        for (const p of parts) {
            if (p.life <= 0) { p.m.visible = false; continue }
            p.life--
            p.m.position.x += p.vx
            p.m.position.y += p.vy
            p.m.position.z += p.vz
            p.vz -= 0.06
            p.m.material.opacity = Math.min(1, p.life / 14)
            p.m.quaternion.copy(camera.quaternion)
        }
        // #7752: per-light base — snow torches smoulder (2.6), cave torches
        // roar (6.5); the old hard-coded 6.5 would override the snow dimming.
        for (const l of torchLights) if (l.intensity > 0) l.intensity = (l.userData.base ?? 6.5) + Math.sin(tSec * 11 + l.position.x) * 0.25 + Math.random() * 0.12
    }

    function draw() {
        if (!TEX) return
        // wall-clock seconds, not per-frame: on a slow (software-rendered) box
        // a per-frame tick runs the whole pond in slow motion and the motion
        // gates sample a nearly static surface. Bounded sines/offsets below,
        // so a large base value is safe.
        waterTime = performance.now() / 1000
        // #7844 pond-life pass: every water tile drifts on its own seeded
        // phase — the crest rows no longer slide as one slab — and the sun
        // sheen glides over the top of the pond. Render clock, so it survives
        // ?lite=1 like the foam and glints below.
        for (const wtile of waterTiles) {
            wtile.tex.offset.x = Math.sin(waterTime * 0.7 + wtile.ph) * 0.09
            wtile.tex.offset.y = waterTime * 0.05 + wtile.ph * 0.2
        }
        if (sheen) {
            // Linear sweep, not a sine: a sine lingers at its extremes, so a
            // short sample window can catch the band parked. Constant speed
            // means any two samples see motion; the wrap hides in the edge
            // fade below (opacity reaches 0 exactly at the wrap point).
            const u = ((waterTime * 0.2 + sheen.ph) % 1 + 1) % 1
            const edgeX = Math.abs(u - 0.5) * 2
            sheen.mesh.position.x = sheen.cx + (u - 0.5) * sheen.gw * 0.42
            sheen.mesh.position.y = sheen.cy + Math.cos(waterTime * 0.23) * sheen.gh * 0.16
            const edge = edgeX <= 0.8 ? 1 : Math.max(0, 1 - (edgeX - 0.8) * 5)
            // #10309: alpha-blend window, not an additive lift — 0.48..0.96 so
            // the plateau shows the gradient's true gold (T.sheen) the way
            // T.glint's dashes do, and the dim phase stays a warm wash rather
            // than a grey haze. The edge fade still hides the sweep's wrap.
            // #11996 scout round 43: at 0.48-0.96 the glare was an opaque
            // cream ellipse lying ON the dark water — a sandbar, not sun in
            // it. The glide law is unchanged; the window is a pool of
            // reflected light now, hot-cored but see-through.
            sheen.mesh.material.opacity = Math.max(0, (0.30 + 0.16 * Math.sin(waterTime * 0.47 + 1.3)) * edge)
        }
        // #7754 pond pass: the foam bands breathe and the glints drift and
        // shimmer off waterTime — driven here (not in the wind pass) so the
        // motion survives ?lite=1, which returns below.
        for (const f of foamStrips) {
            // #11996 scout round 43: the shore foam ran 0.25-0.85 white along
            // EVERY wet edge and fused into an unbroken bright ring — the pond
            // read as a framed slab, a picture of water instead of water in the
            // vale. The lap law is unchanged (slide + undulation below); only
            // the window dropped to a fringe that laps ON the bank.
            f.mesh.material.opacity = (0.18 + 0.14 * Math.sin(waterTime * 2.1 + f.ph)) * f.op
            // #7862 foam-lap pass: the fringe slides along the shore on its own
            // seeded speed and direction, with a slow cross-band undulation —
            // the bank reads as water lapping, not a border blinking. Linear
            // slide over RepeatWrapping, so any two samples see motion (the
            // sheen's law above); render clock, so ?lite=1 keeps it.
            f.tex.offset.x = waterTime * f.sp
            f.tex.offset.y = Math.sin(waterTime * f.sp2 + f.ph2) * f.und
        }
        for (const gp of glintStrips) {
            gp.mesh.position.x = FX(gp.x + Math.sin(waterTime * gp.sp + gp.ph) * gp.amp)
            gp.mesh.position.y = gp.y + Math.cos(waterTime * gp.sp * 0.6 + gp.ph) * 2
            const env = Math.sin(waterTime * 1.3 + gp.ph2)
            // #7844: a small floor while the envelope is up — with nine wider
            // dashes some shimmer is always on the water, never all-dark
            gp.mesh.material.opacity = env > 0 ? 0.15 + env * env * 0.75 : 0
        }
        // #8268 ripple rings: each glint's sine envelope peaks once per cycle;
        // at the peak its ring opens at the glint's live position and travels
        // out, fading — the shimmer reads as cause and effect (a sparkle tied
        // to the water) instead of decoration. Phase-locked to the glint's own
        // envelope (same 1.3 + ph2, peak at sin = 1), render clock, so it
        // survives ?lite=1 like the foam and glints above.
        const TAU = Math.PI * 2
        for (let i = 0; i < glintStrips.length; i++) {
            const gp = glintStrips[i], rg = rippleRings[i]
            if (!rg) continue
            const since = ((((waterTime * 1.3 + gp.ph2 - Math.PI / 2) % TAU) + TAU) % TAU) / 1.3
            const p = since / rg.life
            if (p >= 1) { rg.mesh.visible = false; rg.mesh.material.opacity = 0; continue }
            rg.mesh.visible = true
            rg.mesh.position.x = gp.mesh.position.x
            rg.mesh.position.y = gp.mesh.position.y
            const s = rg.base + p * rg.grow
            rg.mesh.scale.set(s, s, 1)
            rg.mesh.material.opacity = rg.op * (1 - p) * (1 - p) * Math.min(1, p * 10)
        }
        // #7752 snowline: flakes fall on a wrapped column (waterTime is in
        // seconds; the ×6 scale turns the 2.5–6.0 design fall into a calm
        // 8–20 s traverse of the 184-unit frame) and sway on a slow sine.
        // Runs before the lite return so the motion survives ?lite=1 too.
        const snowSpan = SH * TS + 8
        for (const sn of snowStrips) {
            sn.mesh.position.y = ((sn.y - waterTime * sn.fall * 6) % snowSpan + snowSpan) % snowSpan
            sn.mesh.position.x = FX(sn.x + Math.sin(waterTime * 0.9 + sn.ph) * sn.sway)
            sn.mesh.material.opacity = 0.3 + Math.abs(Math.sin(waterTime * 0.7 + sn.ph)) * 0.45
        }
        if (lite) {
            renderer.setRenderTarget(null)
            renderer.render(scene, camera)
            return
        }
        renderer.setRenderTarget(rtScene); renderer.render(scene, camera)
        quad.material = brightMat; brightMat.uniforms.tSrc.value = rtScene.texture
        renderer.setRenderTarget(rtA); renderer.render(quadScene, quadCam)
        quad.material = blurMat
        blurMat.uniforms.r.value = 1
        blurMat.uniforms.tSrc.value = rtA.texture; blurMat.uniforms.dir.value.set(1, 0)
        renderer.setRenderTarget(rtB); renderer.render(quadScene, quadCam)
        blurMat.uniforms.tSrc.value = rtB.texture; blurMat.uniforms.dir.value.set(0, 1)
        renderer.setRenderTarget(rtA); renderer.render(quadScene, quadCam)
        blurMat.uniforms.r.value = POST.softRadius
        blurMat.uniforms.tSrc.value = rtScene.texture; blurMat.uniforms.dir.value.set(1, 0)
        renderer.setRenderTarget(rtC); renderer.render(quadScene, quadCam)
        blurMat.uniforms.tSrc.value = rtC.texture; blurMat.uniforms.dir.value.set(0, 1)
        renderer.setRenderTarget(rtD); renderer.render(quadScene, quadCam)
        quad.material = compMat
        compMat.uniforms.tScene.value = rtScene.texture
        compMat.uniforms.tBloom.value = rtA.texture
        compMat.uniforms.tSoft.value = rtD.texture
        const v = new THREE.Vector3(FX(simFocus[0]), simFocus[1], 0).project(camera)
        compMat.uniforms.focus.value.set((v.x + 1) / 2, (v.y + 1) / 2)
        renderer.setRenderTarget(null)
        renderer.render(quadScene, quadCam)
    }

    function setFocus(x, y) { simFocus[0] = x; simFocus[1] = y }
    function screenPos(x, y, z = 0) {
        const v = new THREE.Vector3(FX(x), y, z).project(camera)
        return { x: (v.x + 1) / 2, y: (1 - v.y) / 2 }
    }
    function loadTex(texObj) { TEX = texObj; texCache.clear() }
    function dispose() {
        disposeScreen()
        billboards.forEach(b => { b.mesh.geometry.dispose(); b.mesh.material.dispose(); b.shadow.geometry.dispose(); b.shadow.material.dispose() })
        parts.forEach(p => { p.m.geometry.dispose(); p.m.material.dispose() })
        rtScene.dispose(); rtA.dispose(); rtB.dispose(); rtC.dispose(); rtD.dispose()
        renderer.dispose()
    }

    return {
        loadTex, buildScreen, sync, draw, onFx, setFocus, screenPos, dispose, resize, attachShelf,
        // #8444 draw-charge probe: what the ring is showing right now — fill
        // 0..1 over the 12-tick hold, locked at the threshold, flash/fade timers
        // for the snap and the release. Render state only; gates read it live.
        drawCue: () => ({ fill: cueStep < 0 ? 0 : Math.min(1, cueStep / DRAW_TICKS), locked: cueLock, visible: cueMesh.visible, flash: cueFlash, fade: cueFade }),
        // #1063 act-two polish tells for the audit: rune flutters + vent tints
        switchTells: () => [...dynamic.switches.entries()].map(([id, m]) => ({ id, gust: !!m.userData.gustRune, rot: m.rotation.z, z: m.position.z })),
        ventTints: () => vents.map(v => ({ off: v.mesh.material.map === T('ventSealed'), r: v.mesh.material.color.r, g: v.mesh.material.color.g, b: v.mesh.material.color.b })),
        renderInfo: () => ({
            bufferW: bufW, bufferH: bufH,
            cssW: canvas.clientWidth || width, cssH: canvas.clientHeight || height,
            // base frustum, not the charge-zoomed one (#1063) — coverage gates
            // must see the at-rest window
            viewW: viewH * (bufW / bufH), viewH,
            charge: 1 - chargeZ,
            dpr: Math.min(window.devicePixelRatio || 1, DPR_CAP),
            samples, lite, gl2,
        }),
        get camera() { return camera },
        // #7985 skirt probe: what the last built margin planted, per silhouette
        // (a cave must grow spires and boulders, never the vale's tree; a
        // snowline stands dead trees and snow stone, never broadleaves).
        skirt: () => ({ ...skirtCounts }),
        // #11080 sign-post probe: every post drawn on this screen — the tile
        // loop's `I` seats and the floor-tile billboards — proving the #11066
        // law live: every sign message has a visible source. Render state only;
        // the sim, solver and bot never see it.
        signPosts: () => signPostsDrawn.map(p => ({ ...p })),
        // #7844 pond-life probe: per-tile crest phases (distinct values = the
        // surface is not one slab), the sheen's glide position and opacity
        // (the moving highlight), and the pond bbox in frame pixels — the
        // harness samples that box to prove the water reads at play distance.
        // Render state only; the sim, solver and bot never see it.
        water: () => {
            let box = null
            if (waterBoxLive) {
                const b = waterBoxLive
                let px0 = 1e9, px1 = -1e9, py0 = 1e9, py1 = -1e9
                for (const [wx, wy] of [[FX(b.x0), b.y0], [FX(b.x1), b.y0], [FX(b.x0), b.y1], [FX(b.x1), b.y1]]) {
                    const v = new THREE.Vector3(wx, wy, 0).project(camera)
                    px0 = Math.min(px0, v.x); px1 = Math.max(px1, v.x)
                    py0 = Math.min(py0, v.y); py1 = Math.max(py1, v.y)
                }
                box = {
                    x: Math.max(0, Math.round((px0 + 1) / 2 * bufW)), y: Math.max(0, Math.round((1 - py1) / 2 * bufH)),
                    w: Math.round((px1 - px0) / 2 * bufW), h: Math.round((py1 - py0) / 2 * bufH),
                }
            }
            return {
                tiles: waterTiles.length,
                ph: waterTiles.slice(0, 8).map(w => +w.ph.toFixed(3)),
                sheenX: sheen ? +sheen.mesh.position.x.toFixed(2) : null,
                sheenOp: sheen ? +sheen.mesh.material.opacity.toFixed(3) : null,
                // #11996 round 43: the live foam opacity the frame law paints
                // (max over strips) — the gate's eye on the fringe, as sheenOp
                // is on the glare.
                foamOp: foamStrips.length
                    ? +Math.max(...foamStrips.map(f => f.mesh.material.opacity)).toFixed(3)
                    : null,
                // #10370: the sun glints on this screen (the cave law suppresses
                // them; the vale keeps nine) — same count foliage() reports.
                glint: glintStrips.length,
                // #10370: the water's own tint for this screen (the cave's warm
                // law vs the vale's pale) — the gate reads it straight off here.
                tint: waterTint,
                // #7862 foam-lap probe: strip count + per-strip slide offsets —
                // distinct and moving between samples = the fringe laps, not
                // blinks. Render state only; the sim never sees it.
                foam: foamStrips.length,
                foamOff: foamStrips.slice(0, 8).map(f => +f.tex.offset.x.toFixed(3)),
                // #8268 ripple probe: one ring per glint; ringOp/ringScale
                // sampled over a window prove a glint's peak opens a ring and
                // it travels out (scale grows while opacity fades). Render
                // state only; the sim never sees it.
                rings: rippleRings.length,
                ringOp: rippleRings.map(r => +r.mesh.material.opacity.toFixed(3)),
                ringScale: rippleRings.map(r => +r.mesh.scale.x.toFixed(2)),
                box,
            }
        },
        foliage: () => ({
            trees: canopies.length, bushes: bushes.length, grass: grassTiles.length,
            // #7754 pond pass: shore-foam strips and sun glints on water screens
            foam: foamStrips.length, glint: glintStrips.length,
            // #7752 snowline: flake count on snow screens (0 elsewhere)
            snow: snowStrips.length,
            // motion probe: sampled twice over time these prove the water
            // animates (foam opacity breathes, glints drift) — harness reads them
            foamOp: foamStrips.slice(0, 4).map(f => +f.mesh.material.opacity.toFixed(3)),
            glintX: glintStrips.slice(0, 4).map(g => +g.mesh.position.x.toFixed(2)),
            // #7752: flake heights move between samples on snow screens
            snowY: snowStrips.slice(0, 4).map(sn => +sn.mesh.position.y.toFixed(2)),
            shelfTrees: canopies.filter((c) => c.mats).length,
            shelfBushes: bushes.filter((b) => b.mats).length,
            shelfAttached: !!shelf,
            // billboard quads sway around z; shelf props stand on the stage and
            // lean around x (the upright base is STAND_UP, the wind rides on top)
            treeRot: canopies.slice(0, 5).map(c => (c.mats ? c.mesh.rotation.x : c.mesh.rotation.z)),
            bushRot: bushes.slice(0, 5).map(b => (b.mats ? b.mesh.rotation.x : b.mesh.rotation.z)),
            // #2440: does the MODEL stand? World-space +Y of the prop model
            // (local up through matrixWorld); the stage is z-up, so an upright
            // prop scores z ≈ +1 and a fallen one ≈ −1.
            treeUp: canopies.filter(c => c.mats).slice(0, 5).map(c => {
                c.mesh.updateWorldMatrix(true, true)
                const src = c.mesh.children[0]
                return src ? +new THREE.Vector3(0, 1, 0).transformDirection(src.matrixWorld).z.toFixed(3) : 0
            }),
            bushUp: bushes.filter(b => b.mats).slice(0, 5).map(b => {
                b.mesh.updateWorldMatrix(true, true)
                const src = b.mesh.children[0]
                return src ? +new THREE.Vector3(0, 1, 0).transformDirection(src.matrixWorld).z.toFixed(3) : 0
            }),
            grassOff: grassTiles.slice(0, 6).map(g => g.tex.offset.x),
            // #2440: the tile's own pixels — corner (0,0) is between blades;
            // it must be painted, not a transparent hole (holes sampled black
            // on the opaque floor material).
            grassBaseAlpha: (() => {
                if (!grassTiles.length) return -1
                const im = grassTiles[0].tex.image
                const g2 = im && im.getContext && im.getContext('2d', { willReadFrequently: true })
                return g2 ? g2.getImageData(0, 0, 1, 1).data[3] : -1
            })(),
        }),
        tailStats: () => {
            const live = tailPool.filter(t => t.mesh.visible)
            return {
                n: tailLive,
                yaws: live.map(t => +t.yaw.toFixed(3)),
                zs: live.map(t => +t.mesh.position.z.toFixed(2)),
                scales: live.map(t => +t.mesh.scale.x.toFixed(3)),
                oriented: live.filter(t => t.oriented).length,
                dropVis: dropPool.filter(d => d.mesh.visible).length,
            }
        },
        // #7985 — the hero's scarf chain, live: plate count, world points,
        // per-segment lengths (the trail/settle signal), tip yaw and the two
        // impulse decays. Renderer-local state; the sim never sees it.
        scarfStats: () => ({
            n: SCARF_N,
            ready: scarfReady,
            screen: scarfScreen,
            vis: scarfPool.filter(b => b.mesh.visible).length,
            pts: scarf.map(p => ({ x: +p.x.toFixed(2), y: +p.y.toFixed(2), vx: +p.vx.toFixed(3), vy: +p.vy.toFixed(3) })),
            segLens: scarf.slice(1).map((p, i) => +Math.hypot(p.x - scarf[i].x, p.y - scarf[i].y).toFixed(2)),
            tipYaw: +(scarfPool[SCARF_N - 1].lastYaw || 0).toFixed(3),
            flick: +scarfFlick.toFixed(3),
            flutter: +scarfFlutter.toFixed(3),
        }),
        // #968 — paint a town NPC's billboard and hand back the pixels as a dataURL,
        // so the audit can read exactly what the colporter/keeper/elder look like.
        npcSprite: (id) => {
            const n = (SCREENS['ow-11'].npcs || []).find(x => x.id === id)
            return n ? paintNpc(n).toDataURL() : null
        },
        // #1511 — report the live texture resolution and the rendered hit tell.
        // The 2x pass doubles every painted buffer before the GPU stretch, so
        // the audit can pin the buffer sizes; the hit tell counts the enemy
        // billboards currently wearing the hot tint. The tint sets G/B to 1.1
        // while R stays the local light (or vice-versa in bright spots), so the
        // signature is a split between channels: an unlit-by-hit billboard has
        // R and G set from the very same float, bit-identical.
        texInfo: () => {
            if (!TEX) return null
            const n = (SCREENS['ow-11'].npcs || [])[0]
            const npc = n ? paintNpc(n) : null
            return {
                heroW: TEX.hero.up.w1.width, heroH: TEX.hero.up.w1.height,
                tileW: TEX.grass.width, tileH: TEX.grass.height,
                npcW: npc ? npc.width : 0, npcH: npc ? npc.height : 0,
            }
        },
        hitTell: () => bbPool.reduce((n, b) => n + (b.mesh.visible && Math.abs(b.mat.color.g - b.mat.color.r) > 1e-3 ? 1 : 0), 0),
        // #981 — report each visible town npc's live pose so the gates can prove
        // the idle breath, foot-anchored squash, rhythm spread and hero-facing;
        // #994 adds the live walk position + flag.
        npcAnim: () => {
            const out = []
            const nmap = lastSim ? new Map((lastSim.npcs || []).map(n => [n.id, n])) : null
            for (const [id, mesh] of dynamic.npcs) {
                const u = mesh.userData
                const n = nmap ? nmap.get(id) : null
                out.push({
                    id, visible: mesh.visible, face: u.face,
                    scaleY: +mesh.scale.y.toFixed(3), posZ: +mesh.position.z.toFixed(2),
                    lean: +(u.lean || 0).toFixed(3),
                    phase: +u.phase.toFixed(3), spd: +u.spd.toFixed(2),
                    x: +(n ? n.x : u.nx * TS + 8).toFixed(2),
                    y: +(n ? n.y : u.ny * TS + 8).toFixed(2),
                    moving: !!(n && n.moving),
                })
            }
            return out
        },
        // #8054 — the hero's live pose, so the gates can prove the stop/turn
        // accents without reading pixels (the npcAnim idiom, hero side). pose is
        // what the billboard wears this frame: idle | w1 | w2 | stop1 | stop2 |
        // turn1 | turn2 | slash | draw.
        heroAnim: () => ({ pose: heroPose, dir: lastSim ? lastSim.hero.dir : '', moving: !!(lastSim && lastSim.moving) }),
    }
}
