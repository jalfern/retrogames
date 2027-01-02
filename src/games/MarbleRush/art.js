// MARBLE RUSH — art.js: the sky shelf. MODERN bar: courses of satin plates
// with neon rails hanging in a graded sky, and a chrome marble that reflects
// all of it. Every floor tile is extruded from course.pointOf — the SAME
// function the sim rides — so the drawn surface is the ridden surface.
// Everything procedural: no assets.

import * as THREE from 'three'
import { DS, MARBLE_R, cloudDrift } from './course.js'

const SKIES = {
    dawn: { top: 0x14204a, mid: 0x7a4a7e, low: 0xffa458, sun: 0xffd9a0, fog: 0xc98a6a },
    day: { top: 0x1f5fbf, mid: 0x7db9e8, low: 0xdff2ff, sun: 0xfff6d8, fog: 0xbfdcf2 },
    dusk: { top: 0x171040, mid: 0x5b2e77, low: 0xe06a9a, sun: 0xffc2e0, fog: 0x9a6a9a },
    storm: { top: 0x0c1220, mid: 0x2c3a52, low: 0x54617a, sun: 0x9fb0c8, fog: 0x46546c },
}

const hsl = (h, s, l) => new THREE.Color().setHSL(h / 360, s, l)

// ---------- sky dome ----------
export function makeSky(pal) {
    const geo = new THREE.SphereGeometry(900, 24, 16)
    const mat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
            uTop: { value: new THREE.Color(pal.top) },
            uMid: { value: new THREE.Color(pal.mid) },
            uLow: { value: new THREE.Color(pal.low) },
            uSunDir: { value: new THREE.Vector3(0.4, 0.22, 1).normalize() },
            uSunCol: { value: new THREE.Color(pal.sun) },
            // #8380 gap 1: the void below the horizon was a single uLow fill —
            // a flat wall under the ribbon, so "hung in the sky" never read.
            // uDeep is the depth colour the void sinks to (derived from the
            // palette, never a second table). 2027-01 #13285 gap 2: the old
            // low→fog 0.6 × 0.62 still landed in the pale family (day void
            // measured rgb(131,163,189) at frame bottom — a 26% sink, reads
            // as haze, not depth). Pull toward the sky's OWN top hue instead
            // and halve the value: each sky keeps its family (day→deep blue,
            // dawn→ember, dusk→purple-black, storm→near-black) but now sinks.
            uDeep: { value: new THREE.Color(pal.low).lerp(new THREE.Color(pal.top), 0.6).multiplyScalar(0.45) },
        },
        vertexShader: `
            varying vec3 vP;
            void main() {
                vP = normalize(position);
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }`,
        fragmentShader: `
            uniform vec3 uTop, uMid, uLow, uSunCol, uDeep;
            uniform vec3 uSunDir;
            varying vec3 vP;
            void main() {
                float h = vP.y * 0.5 + 0.5;
                vec3 col = mix(uLow, uMid, smoothstep(0.42, 0.62, h));
                col = mix(col, uTop, smoothstep(0.58, 0.92, h));
                // --- the void below the horizon (#8380 gap 1) ---
                // (forward smoothsteps only — inverted edges are undefined
                // in GLSL and read as zero on some drivers)
                // depth: the further below the horizon, the darker the air.
                // Probe #8380 (h as 1/16 grey bands, chase-cam view): the
                // void the frame shows spans h 0.5 down to ~0.19. 2027-01
                // #13285 gap 2 re-measured at 16:9: the frame bottom sits at
                // h ≈ 0.29, so a ramp that only reaches full strength at 0.20
                // is still ~70% mixed down there and the void reads flat.
                // Span 0.24 puts full strength at h 0.26 — inside the visible
                // band at any play camera. Linear, not smoothstep: an S-curve
                // puts ~all its strength in the last two bands and the middle
                // void (the big one) stays flat — measured twice.
                float below = clamp((0.50 - h) / 0.24, 0.0, 1.0) * (1.0 - smoothstep(0.46, 0.50, h));
                col = mix(col, uDeep, below * 0.85);
                // horizon haze: a thin warm band straddling the line where the
                // shelf hangs, so the edge reads as distance, not a seam.
                // Narrow on purpose — a wide band cancels the depth ramp
                // right below the horizon (that was the flat-field bug).
                float haze = (1.0 - smoothstep(0.475, 0.545, h)) * smoothstep(0.43, 0.49, h);
                col = mix(col, uLow * 1.06 + vec3(0.045), haze * 0.45);
                // cloud sea far below: broken lobes in the lower third of the
                // visible void (probe band 0.19-0.36), the weather the shelves
                // hang above (the fall's mist deck's own lore) — wide, soft,
                // slow-varying, never a stripe
                float sea = (1.0 - smoothstep(0.185, 0.36, h)) * smoothstep(0.08, 0.20, h);
                float lobes = sin(vP.x * 13.0 + vP.z * 8.0) * sin(vP.z * 9.0 - vP.x * 6.0);
                lobes = smoothstep(0.25, 0.95, lobes * 0.5 + 0.5);
                col = mix(col, uDeep * 1.35 + vec3(0.05, 0.04, 0.045), sea * lobes * 0.4);
                float d = max(dot(vP, normalize(uSunDir)), 0.0);
                col += uSunCol * pow(d, 420.0) * 2.0;               // disc
                col += uSunCol * pow(d, 60.0) * 0.16;                // soft halo
                // dither: kills gradient banding in the void (bar #3 — texture,
                // not flat fills; a clean ramp bands on 8-bit displays)
                col += (fract(sin(dot(vP.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.012;
                gl_FragColor = vec4(col, 1.0);
            }`,
    })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.frustumCulled = false
    return { mesh, mat }
}

// ---------- env cube for the chrome marble (real reflections, cheap once) ----
export function makeEnv(renderer, pal) {
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 128
    const g = c.getContext('2d')
    const hex = (n) => `#${n.toString(16).padStart(6, '0')}`
    // 2027-01 #13285 gap 3: the chrome read as a striped glass ball — the env
    // was ONE smooth top→mid→low→fog gradient, both hemispheres bright and no
    // horizon, so the reflection was a flat wash and the swirl map carried
    // everything. Split at the equirect horizon (y 64): the sky half keeps the
    // palette ramp, the ground half sinks to a dark void tone (palette-derived,
    // the gap-2 rule — each sky keeps its family) with a crisp horizon edge and
    // a thin haze band above it. A near-mirror sphere now reflects bright sky
    // over dark ground — a horizon line that reads at chase distance, which is
    // the "real reflections" the look page promises.
    const sky = g.createLinearGradient(0, 0, 0, 64)
    sky.addColorStop(0, hex(pal.top))
    sky.addColorStop(0.6, hex(pal.mid))
    sky.addColorStop(1, hex(pal.low))
    g.fillStyle = sky
    g.fillRect(0, 0, 256, 64)
    // Ground half: dim fog just under the horizon, falling to the deep tone.
    const dim = (n, k) => `#${new THREE.Color(n).multiplyScalar(k).getHexString()}`
    const deep = new THREE.Color(pal.top).multiplyScalar(0.42).lerp(new THREE.Color(pal.fog), 0.16)
    const gnd = g.createLinearGradient(0, 64, 0, 128)
    gnd.addColorStop(0, dim(pal.fog, 0.72))
    gnd.addColorStop(1, `#${deep.getHexString()}`)
    g.fillStyle = gnd
    g.fillRect(0, 64, 256, 64)
    // Haze band just above the horizon — atmosphere glow so the edge reads as
    // air, never as a cut.
    const haze = g.createLinearGradient(0, 54, 0, 64)
    haze.addColorStop(0, 'rgba(255,255,255,0)')
    haze.addColorStop(1, 'rgba(255,255,255,0.26)')
    g.fillStyle = haze
    g.fillRect(0, 54, 256, 10)
    // sun glint + cloud bands — both stay above the horizon
    // Tight hard core so a near-mirror sphere catches a distinct glint that
    // travels as it rolls (e″ #6386 fix 1: the old soft blob read as frost).
    const sg = g.createRadialGradient(170, 30, 1, 170, 30, 34)
    sg.addColorStop(0, 'rgba(255,255,250,1)')
    sg.addColorStop(0.18, 'rgba(255,252,235,0.95)')
    sg.addColorStop(0.5, 'rgba(255,244,210,0.35)')
    sg.addColorStop(1, 'rgba(255,240,200,0)')
    g.fillStyle = sg
    g.fillRect(120, 0, 100, 64)
    g.fillStyle = 'rgba(255,255,255,0.16)'
    for (let i = 0; i < 7; i++) g.fillRect((i * 41) % 256, 38 + (i % 3) * 8, 60 + (i % 4) * 22, 5)
    const tex = new THREE.CanvasTexture(c)
    tex.mapping = THREE.EquirectangularReflectionMapping
    tex.colorSpace = THREE.SRGBColorSpace
    const pmrem = new THREE.PMREMGenerator(renderer)
    const env = pmrem.fromEquirectangular(tex).texture
    pmrem.dispose()
    tex.dispose()
    return env
}

// ---------- clouds ----------
// One puff sprite, drawn once and shared by the high sky banks and the fall's
// mist deck (#7149 item 3). #8416 item 1: the old sprite was four soft radial
// blobs — at play size a stretched smear read as lens dirt, not cloud. The new
// one is built like a cumulus: a wide lobe row with a flat-ish base, a crisper
// core pass so the silhouette reads as distinct lobes, a cool underbelly
// (source-atop tint inside the silhouette — volume, never a new hue), a lit
// top rim per billow (the sun is high) and a dense soft core. 256x128 so the
// sprite's wide stretch lands on a texture designed wide. Pure render.
function makePuffTexture() {
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 128
    const g = c.getContext('2d')
    // [x, y, r] — base row then billows; base sits near y 100 like a real cloud
    const lobes = [
        [40, 96, 26], [78, 88, 30], [120, 80, 36], [164, 86, 32], [204, 94, 26], [232, 100, 18],
        [70, 64, 24], [112, 52, 30], [152, 58, 26], [188, 70, 20],
    ]
    // 1) halo: a wide feather so the body blends into sky instead of clipping
    // Edge guard (#11749 gap 1): a radial gradient still carries alpha > 0 at
    // the canvas border when its reach (r*1.6) overruns 256x128 — the base-row
    // and right lobes all do — so the sprite quad showed a hard straight cut
    // where the canvas clipped it: rectangle seams standing in the cloud band.
    // Clamp the reach to the nearest border so every halo fades to 0 exactly
    // at the edge; the reach stays >= core + 6 px on every lobe, so no lobe
    // loses its blend. Render-only, shared with the fall's mist deck.
    for (const [x, y, r] of lobes) {
        const reach = Math.min(r * 1.6, x, 256 - x, y, 128 - y)
        const hg = g.createRadialGradient(x, y, r * 0.5, x, y, reach)
        hg.addColorStop(0, 'rgba(255,255,255,0.30)')
        hg.addColorStop(1, 'rgba(255,255,255,0)')
        g.fillStyle = hg
        g.fillRect(0, 0, 256, 128)
    }
    // 2) core pass: crisper lobes — the silhouette. Light centre offset up-left
    //    (sun high) so each lobe carries its own shading, not one flat blob.
    for (const [x, y, r] of lobes) {
        const lg = g.createRadialGradient(x - r * 0.25, y - r * 0.35, r * 0.15, x, y, r)
        lg.addColorStop(0, 'rgba(255,255,255,0.98)')
        lg.addColorStop(0.55, 'rgba(255,255,255,0.92)')
        lg.addColorStop(0.8, 'rgba(255,255,255,0.66)')
        lg.addColorStop(1, 'rgba(255,255,255,0)')
        g.fillStyle = lg
        g.beginPath()
        g.arc(x, y, r, 0, Math.PI * 2)
        g.fill()
    }
    // 3) underbelly: cool tint inside the silhouette only (source-atop) — the
    //    cloud's shadow side, in the sky family's own cool, never a new hue
    g.globalCompositeOperation = 'source-atop'
    const ug = g.createLinearGradient(0, 30, 0, 128)
    ug.addColorStop(0, 'rgba(150,170,196,0)')
    ug.addColorStop(0.55, 'rgba(150,170,196,0)')
    ug.addColorStop(1, 'rgba(142,163,192,0.42)')
    g.fillStyle = ug
    g.fillRect(0, 0, 256, 128)
    // 4) lit rim: a bright crescent on the top edge of each billow
    g.strokeStyle = 'rgba(255,255,255,0.85)'
    g.lineWidth = 3.5
    for (const [x, y, r] of lobes.slice(6)) {
        g.beginPath()
        g.arc(x, y, r * 0.8, Math.PI * 1.05, Math.PI * 1.95)
        g.stroke()
    }
    // 5) soft core: one dense bright centre so the body has a heart
    const cg = g.createRadialGradient(120, 76, 4, 120, 76, 44)
    cg.addColorStop(0, 'rgba(255,255,255,0.55)')
    cg.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = cg
    g.fillRect(0, 0, 256, 128)
    g.globalCompositeOperation = 'source-over'
    return new THREE.CanvasTexture(c)
}

export function makeClouds(seed, n) {
    const tex = makePuffTexture()
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0.8 })
    const group = new THREE.Group()
    const puffs = cloudDrift(seed, n).map((p) => {
        const s = new THREE.Sprite(mat)
        s.position.set(p.x, p.y, p.z)
        s.scale.set(p.sc * 1.9, p.sc * 0.72, 1)
        group.add(s)
        return { sprite: s, v: p.v, x0: p.x }
    })
    return { group, puffs, mat, tex }
}

// ---------- fall drama (#7149 item 3) ----------
// The shelves hang above the weather. When the marble leaves the road a deck
// of mist fades in DECK_DROP metres under the fall's start, wind streaks
// stream past as the drop builds speed, and crossing the deck blooms a burst
// of puffs — the miss reads as a plunge into overcast instead of a pop out of
// existence at FALL_Y. Anchored to the fall, not to world y: shelves sink to
// -6 m and still get their cloud floor. Purely visual — the sim never sees
// any of it, so hashes, pinned bot lines and autoPad are untouched.
export const DECK_DROP = 3.2

// A wind sliver: bright core, feathered sides, so it reads as air rushing up
// past the marble rather than a bar crossing the frame.
function makeStreakTexture() {
    const c = document.createElement('canvas')
    c.width = 32
    c.height = 128
    const g = c.getContext('2d')
    const lg = g.createLinearGradient(0, 0, 0, 128)
    lg.addColorStop(0, 'rgba(255,255,255,0)')
    lg.addColorStop(0.4, 'rgba(255,255,255,0.9)')
    lg.addColorStop(0.6, 'rgba(255,255,255,0.9)')
    lg.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = lg
    g.fillRect(0, 0, 32, 128)
    g.globalCompositeOperation = 'destination-in'
    const hg = g.createLinearGradient(0, 0, 32, 0)
    hg.addColorStop(0, 'rgba(0,0,0,0)')
    hg.addColorStop(0.5, 'rgba(0,0,0,1)')
    hg.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = hg
    g.fillRect(0, 0, 32, 128)
    return new THREE.CanvasTexture(c)
}

export function makeFallFX(lite) {
    const group = new THREE.Group()   // the deck: follows camera x/z, owns its world y
    const world = new THREE.Group()   // bursts + streaks: true world space
    const puffTex = makePuffTexture()
    const streakTex = makeStreakTexture()

    // deck: wide flat puffs, one shared material so the whole floor fades in
    // and out together; it drifts slowly like the high banks
    const deckMat = new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 })
    const deck = []
    for (let i = 0, n = lite ? 9 : 16; i < n; i++) {
        const s = new THREE.Sprite(deckMat)
        s.position.set((Math.random() - 0.5) * 76, (Math.random() - 0.5) * 3.4, (Math.random() - 0.5) * 76)
        s.scale.set(13 + Math.random() * 10, 3 + Math.random() * 2.6, 1)
        group.add(s)
        deck.push({ sprite: s, v: 0.25 + Math.random() * 0.5 })
    }

    // burst: the punch — puffs bloom outward and sag as the marble parts them
    const burstN = lite ? 6 : 10
    const bursts = []
    for (let i = 0; i < burstN; i++) {
        const mat = new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 })
        const s = new THREE.Sprite(mat)
        s.visible = false
        world.add(s)
        bursts.push({ sprite: s, mat, life: 0, max: 1, vx: 0, vy: 0, vz: 0, sc: 1 })
    }
    let burstHead = 0

    // streaks: slivers pinned in world space — the falling marble streams past
    // them, so they read as wind rushing up out of the overcast
    const streakN = lite ? 12 : 24
    const streaks = []
    for (let i = 0; i < streakN; i++) {
        const mat = new THREE.SpriteMaterial({ map: streakTex, transparent: true, depthWrite: false, opacity: 0 })
        const s = new THREE.Sprite(mat)
        s.visible = false
        world.add(s)
        streaks.push({ sprite: s, mat, life: 0, max: 1 })
    }
    let streakHead = 0

    let deckOn = false
    let deckA = 0

    function setDeck(on, y) {
        deckOn = on
        if (on && y != null) group.position.y = y
    }

    function punch(x, y, z) {
        const n = lite ? 4 : 7
        for (let i = 0; i < n; i++) {
            const b = bursts[burstHead]
            burstHead = (burstHead + 1) % burstN
            const a = Math.random() * Math.PI * 2
            const r = 0.25 + Math.random() * 0.7
            b.sprite.position.set(x + Math.cos(a) * r, y + (Math.random() - 0.5) * 0.6, z + Math.sin(a) * r)
            b.vx = Math.cos(a) * (1.4 + Math.random() * 2.0)
            b.vz = Math.sin(a) * (1.4 + Math.random() * 2.0)
            b.vy = -0.4 - Math.random() * 1.2
            b.sc = 0.8 + Math.random() * 0.7
            b.max = b.life = 0.55 + Math.random() * 0.3
            b.sprite.scale.set(b.sc, b.sc * 0.6, 1)
            b.sprite.visible = true
            b.mat.opacity = 0.8
        }
    }

    function wind(x, y, z, speed) {
        const n = speed > 11 ? 3 : speed > 8 ? 2 : 1
        for (let i = 0; i < n; i++) {
            const st = streaks[streakHead]
            streakHead = (streakHead + 1) % streakN
            const a = Math.random() * Math.PI * 2
            const r = 0.7 + Math.random() * 1.7
            st.sprite.position.set(x + Math.cos(a) * r, y + (Math.random() - 0.35) * 3.4, z + Math.sin(a) * r)
            st.sprite.scale.set(0.07 + Math.random() * 0.05, 1.1 + Math.random() * 1.4, 1)
            st.max = st.life = 0.3 + Math.random() * 0.25
            st.sprite.visible = true
        }
    }

    function step(dt) {
        deckA += ((deckOn ? 0.42 : 0) - deckA) * Math.min(1, 3.4 * dt)
        deckMat.opacity = deckA
        group.visible = deckA > 0.004
        if (group.visible) {
            for (const d of deck) {
                d.sprite.position.x += d.v * dt
                if (d.sprite.position.x > 40) d.sprite.position.x -= 80
            }
        }
        for (const b of bursts) {
            if (b.life <= 0) continue
            b.life -= dt
            b.sprite.position.x += b.vx * dt
            b.sprite.position.y += b.vy * dt
            b.sprite.position.z += b.vz * dt
            const k = 1 - Math.max(0, b.life) / b.max
            const grow = b.sc * (1 + k * 3.2)
            b.sprite.scale.set(grow, grow * 0.6, 1)
            b.mat.opacity = 0.8 * (1 - k) * (1 - k)
            if (b.life <= 0) b.sprite.visible = false
        }
        for (const st of streaks) {
            if (st.life <= 0) continue
            st.life -= dt
            st.mat.opacity = 0.45 * Math.max(0, st.life / st.max)
            if (st.life <= 0) st.sprite.visible = false
        }
    }

    function reset() {
        for (const b of bursts) { b.life = 0; b.sprite.visible = false; b.mat.opacity = 0 }
        for (const st of streaks) { st.life = 0; st.sprite.visible = false; st.mat.opacity = 0 }
    }

    function dispose() {
        puffTex.dispose()
        streakTex.dispose()
        deckMat.dispose()
        for (const b of bursts) b.mat.dispose()
        for (const st of streaks) st.mat.dispose()
    }

    return { group, world, setDeck, punch, wind, step, reset, dispose }
}

// ---------- plate surfaces ----------
// The surface tag (satin / gravel / ice) is sound in plates.js and LOOK here
// (#7149 item 2): at chase-cam distance the tags used to read identical — one
// smooth ribbon per shelf. Now each tag carries its own grain, sheen and wear,
// lit by the sky it hangs in (envMapIntensity per tag):
//   satin  — the brushed sheen, high roughness, dim env catch (#13285 gap 5)
//   gravel — matte, pebbled, edges worn down by the rails, chipped joints
//   ice    — bright, slick, hairline cracks, joints frost bright, sky mirror
// The tile holds TWO plate cells (A/B): each carries a seam treatment at its
// leading edge plus the tag grain, and the cells alternate base tone, grain
// seed and mottle so adjacent 9 m plates never read as one tone (#10551).
// Multiplied over the vertex colors, so the plate shading (and the start/goal
// checkers) keep their read; the texture only adds the surface the flat fill
// was missing. Textures are cached per tag —
// buildStage rebuilds on every shelf switch. Null outside the browser:
// rollercheck imports buildStage in Node, which has no canvas — the floor then
// keeps its vertex colors alone.
const PLATE_LOOK = {
    // #13285 gap 5: the satin deck's env catch was a broad specular leg — the
    // PMREM sky's sun glint and cloud bands mirrored at grazing chase angles,
    // stretching into radial wedge fans over the plates. Roughness up and the
    // catch dimmed: the sheen stays a sheen, the wedges die. The chrome marble
    // keeps its own envMapIntensity 2.0 — the look page's care goes to the roll.
    satin: { roughness: 0.8, metalness: 0.16, envMapIntensity: 0.25 },
    gravel: { roughness: 0.93, metalness: 0.02, envMapIntensity: 0.2 },
    ice: { roughness: 0.16, metalness: 0.34, envMapIntensity: 0.95 },
}
const plateTexCache = {}

function makePlateTexture(tag) {
    if (typeof document === 'undefined') return null
    const key = tag in PLATE_LOOK ? tag : 'satin'
    if (plateTexCache[key]) return plateTexCache[key]
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 512 // two plate cells: adjacent 9 m plates alternate tone (#10551)
    const g = c.getContext('2d')
    plateCell(g, key, 0, 0)
    plateCell(g, key, 256, 1)
    const tex = new THREE.CanvasTexture(c)
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 8 // grazing chase-cam angles keep the grain crisp
    plateTexCache[key] = tex
    return tex
}

// One plate cell (256 px) of the given tag at y-offset oy inside the tile.
// alt picks between the tile's two cells — a slightly different base tone,
// grain seed and mottle, so adjacent plates never read as one tone at
// chase-cam distance (#10551). Each cell carries its leading-edge seam
// treatment; tiling puts one groove at every plate boundary, the same 9 m
// rhythm plateColor's vertex seam uses.
function plateCell(g, key, oy, alt) {
    if (key === 'gravel') {
        // warm matte base a step under satin's brightness — gravel absorbs
        g.fillStyle = alt ? '#d2ccc3' : '#d9d3ca'
        g.fillRect(0, oy, 256, 256)
        // pebble field: deterministic scatter, mixed dark and light grains
        for (let i = 0; i < 420; i++) {
            const x = (i * 67 + ((i * i) % 29) * 7 + alt * 31) % 256
            const y = oy + ((i * 113 + ((i * i) % 23) * 11 + alt * 17) % 256)
            const r = 0.8 + ((i + alt) % 3) * 0.7
            g.fillStyle = (i + alt) % 3 ? 'rgba(58,52,46,0.20)' : 'rgba(255,250,240,0.16)'
            g.beginPath()
            g.arc(x, y, r, 0, 6.2832)
            g.fill()
        }
        // coarse mottle, heavier than satin's faint one
        for (let i = 0; i < 6; i++) {
            const mx = (i * 97 + alt * 43) % 256
            const my = oy + ((i * 61 + alt * 37) % 256)
            const rg = g.createRadialGradient(mx, my, 6, mx, my, 80)
            rg.addColorStop(0, (i + alt) % 2 ? 'rgba(255,252,244,0.05)' : 'rgba(70,62,54,0.06)')
            rg.addColorStop(1, 'rgba(0,0,0,0)')
            g.fillStyle = rg
            g.fillRect(0, oy, 256, 256)
        }
        // chipped joint: a wide dirt groove with jagged light catch dashes on
        // the cell's leading edge (the trailing edge gets the next cell's)
        g.fillStyle = 'rgba(40,34,28,0.42)'
        g.fillRect(0, oy, 256, 5)
        for (let i = 0; i < 32; i++) {
            g.fillStyle = 'rgba(255,248,236,0.18)'
            g.fillRect((i * 41) % 256, oy + (i % 2 ? 1 : 2), 6 + (i % 5), 2)
        }
    } else if (key === 'ice') {
        // cool bright base — ice starts light and stays light
        g.fillStyle = alt ? '#edf3f8' : '#f3f8fc'
        g.fillRect(0, oy, 256, 256)
        // slick streaks: long, smooth, few — sheen lines running with v
        for (let i = 0; i < 26; i++) {
            const x = (i * 53 + alt * 29) % 256
            const a = 0.02 + ((i * 7 + alt * 2) % 4) * 0.006
            g.fillStyle = (i + alt) % 2 ? `rgba(255,255,255,${a})` : `rgba(150,180,205,${a})`
            g.fillRect(x, oy, 2 + (i % 3), 256)
        }
        // hairline cracks: thin wandering dark lines with a small branch each
        g.strokeStyle = 'rgba(90,120,150,0.22)'
        g.lineWidth = 1
        for (let k = 0; k < 3; k++) {
            let x = ((k * 83 + 17 + alt * 23) % 180) + 30
            let y = oy
            g.beginPath()
            g.moveTo(x, y)
            for (let j = 1; j <= 5; j++) {
                x += ((k * 7 + j * 13) % 23) - 11
                y = oy + j * 51
                g.lineTo(x, y)
                if (j === 3) { g.moveTo(x, y); g.lineTo(x + 14, y + 9); g.moveTo(x, y) }
            }
            g.stroke()
        }
        // frost joint: a bright band with a cool shadow under the leading edge
        g.fillStyle = 'rgba(255,255,255,0.5)'
        g.fillRect(0, oy + 2, 256, 3)
        g.fillStyle = 'rgba(120,150,180,0.25)'
        g.fillRect(0, oy + 5, 256, 2)
    } else {
        // base tone: the alt step widened (#13239) — a 4/255 delta tonemapped
        // to nothing at chase-cam distance, so adjacent plates merged
        g.fillStyle = alt ? '#e3e7ef' : '#f0f2f6'
        g.fillRect(0, oy, 256, 256)
        // per-plate grade: light catches the leading lip and sinks toward the
        // trailing edge, so each 9 m slab reads as its own plate even when the
        // seam groove alone cannot (#13239 gap 1)
        const pg = g.createLinearGradient(0, oy, 0, oy + 256)
        pg.addColorStop(0, 'rgba(255,255,255,0.07)')
        pg.addColorStop(0.45, 'rgba(255,255,255,0)')
        pg.addColorStop(1, 'rgba(24,30,42,0.08)')
        g.fillStyle = pg
        g.fillRect(0, oy, 256, 256)
        // brushed satin grain along the road (streaks run with v, the s axis),
        // BUT in dashes that die inside the plate: full-length streaks all
        // converged on the vanishing point and the ribbon read as a radial
        // brushed-metal fan, motion blur at 0 km/h (#13239 gap 1). Fewer,
        // fainter, and broken per plate — the sheen stays a sheen (#5401)
        for (let i = 0; i < 64; i++) {
            const x = (i * 37 + alt * 53) % 256
            const a = 0.014 + ((i * 13 + alt * 3) % 4) * 0.006
            g.fillStyle = (i + alt) % 2 ? `rgba(255,255,255,${a})` : `rgba(30,36,48,${a})`
            const w = 1 + (i % 2)
            g.fillRect(x, oy + 10, w, 104)
            g.fillRect(x, oy + 140, w, 104)
        }
        // faint large-scale mottle so a run of plates never reads as one tone
        for (let i = 0; i < 4; i++) {
            const mx = (i * 97 + alt * 41) % 256
            const my = oy + ((i * 61 + alt * 29) % 256)
            const rg = g.createRadialGradient(mx, my, 4, mx, my, 90)
            rg.addColorStop(0, (i + alt) % 2 ? 'rgba(255,255,255,0.045)' : 'rgba(24,30,42,0.045)')
            rg.addColorStop(1, 'rgba(0,0,0,0)')
            g.fillStyle = rg
            g.fillRect(0, oy, 256, 256)
        }
        // seam groove on the cell's leading edge: wider and deeper than #10551's
        // 4 px @ 0.5, with a cool shadow under the light-catch, so the 9 m plate
        // rhythm survives tonemapping at chase-cam distance (#13239 gap 1)
        g.fillStyle = 'rgba(16,20,30,0.62)'
        g.fillRect(0, oy, 256, 6)
        g.fillStyle = 'rgba(255,255,255,0.55)'
        g.fillRect(0, oy + 6, 256, 3)
        g.fillStyle = 'rgba(24,30,42,0.25)'
        g.fillRect(0, oy + 9, 256, 2)
    }
}

// ---------- stage floor ----------
// Build solid ribbon runs between gaps. Vertex colors: plate shading along s
// (segment stripes + seam darkening), edge falloff, start/goal checkers.
export function buildStage(course) {
    // plateColor takes the hue in DEGREES — it nudges ±8° for banking and
    // divides by 360 inside hsl(). Normalising here once made every shelf's
    // road render rose-red against its own rails (#6979).
    const hue = course.hue
    const group = new THREE.Group()
    const step = 1.5
    const runs = []
    let runStart = null
    for (let s = 0; s <= course.len + 1e-6; s += step) {
        const solid = !course.gapAt(Math.min(s, course.len - 0.01))
        if (solid && runStart === null) runStart = s
        if (!solid && runStart !== null) { runs.push([runStart, s]); runStart = null }
    }
    if (runStart !== null) runs.push([runStart, course.len])

    // uv: u across the ribbon, v along it in plate cells — the tile holds two
    // cells (18 m per repeat) so adjacent plates alternate tone (#10551), and
    // the seam period stays 9 m, the same rhythm plateColor's seam band uses
    // per-tag floor meshes (#7149 item 2): a run is split into maximal spans
    // of one surface tag; each span gets its own material (grain + sheen +
    // env catch per PLATE_LOOK). Spans share their boundary row — duplicated
    // verts at identical positions, no overlapping faces — so a tag change
    // reads as a hard seam, not a blend. meshes[0] always starts at s = 0:
    // rollercheck pins vertex 0 of `mesh` to the manifold sample.
    const meshes = []
    const mats = []

    for (const [a, b] of runs) {
        const cols = 5
        const rows = Math.max(2, Math.ceil((b - a) / step) + 1)
        const rowS = []
        const rowTag = []
        for (let ri = 0; ri < rows; ri++) {
            const s = Math.min(b, a + (ri / (rows - 1)) * (b - a))
            rowS.push(s)
            rowTag.push(course.plateAt(s))
        }
        // cell k (rows k..k+1) belongs to rowTag[k]; close a span when the
        // next row changes tag or the run ends
        let cell0 = 0
        for (let k = 0; k < rows - 1; k++) {
            if (k < rows - 2 && rowTag[k + 1] === rowTag[k]) continue
            const tag = rowTag[cell0] in PLATE_LOOK ? rowTag[cell0] : 'satin'
            const look = PLATE_LOOK[tag]
            const flat = []
            const flatc = []
            const suv = []
            const sidx = []
            for (let ri = cell0; ri <= k + 1; ri++) {
                const s = rowS[ri]
                const w = Math.max(0.25, course.halfWidthOf(s))
                const goal = s > course.len - 2.5 && s <= course.len
                const start = a === 0 && s < 3.2
                for (let ci = 0; ci < cols; ci++) {
                    const u = -w + (2 * w * ci) / (cols - 1)
                    const p = course.pointOf(s, u)
                    const c = plateColor(course, hue, s, ci, cols, start, goal)
                    flat.push(p.x, p.y, p.z)
                    flatc.push(c.r, c.g, c.b)
                    // v: the tile holds TWO plate cells (18 m per repeat), so
                    // adjacent 9 m plates sample different cells and alternate
                    // tone/grain (#10551); 9 m still equals one texture cell
                    suv.push(ci / (cols - 1), s / 18)
                }
            }
            for (let ri = 0; ri < k + 1 - cell0; ri++) {
                for (let ci = 0; ci < cols - 1; ci++) {
                    const p = ri * cols + ci
                    sidx.push(p, p + 1, p + cols, p + 1, p + cols + 1, p + cols)
                }
            }
            const geo2 = new THREE.BufferGeometry()
            geo2.setAttribute('position', new THREE.Float32BufferAttribute(flat, 3))
            geo2.setAttribute('color', new THREE.Float32BufferAttribute(flatc, 3))
            geo2.setAttribute('uv', new THREE.Float32BufferAttribute(suv, 2))
            geo2.setIndex(sidx)
            geo2.computeVertexNormals()
            const mat2 = new THREE.MeshStandardMaterial({
                vertexColors: true, map: makePlateTexture(tag),
                metalness: look.metalness, roughness: look.roughness,
                envMapIntensity: look.envMapIntensity,
                side: THREE.DoubleSide,
            })
            const m2 = new THREE.Mesh(geo2, mat2)
            group.add(m2)
            meshes.push(m2)
            mats.push(mat2)
            cell0 = k + 1
        }
    }

    // neon rails along every run edge. Core stays BELOW the clipping point:
    // emissive 1.6 on a lightness-0.62 hue tone-mapped to a pale white outline
    // and the hue died at every distance (art pass, #5766 gap 1). A deeper core
    // keeps the hue through tonemapping; an additive halo sheath supplies the
    // glow the scene was missing — cheap bloom without a post pipeline.
    const railCol = hsl(course.hue, 0.95, 0.5)
    const railMat = new THREE.MeshStandardMaterial({ color: railCol, emissive: railCol, emissiveIntensity: 0.85, roughness: 0.35 })
    const haloMat = new THREE.MeshBasicMaterial({
        color: hsl(course.hue, 0.95, 0.6), transparent: true, opacity: 0.26,
        blending: THREE.AdditiveBlending, depthWrite: false,
    })
    for (const [a, b] of runs) {
        for (const side of [-1, 1]) {
            const pts = []
            for (let s = a; s <= b + 1e-6; s += 2) {
                const w = Math.max(0.25, course.halfWidthOf(Math.min(s, course.len - 0.01)))
                const p = course.pointOf(Math.min(s, course.len - 0.01), side * w)
                pts.push(new THREE.Vector3(p.x, p.y + 0.09, p.z))
            }
            if (pts.length < 2) continue
            const curve = new THREE.CatmullRomCurve3(pts)
            const segs = Math.min(160, pts.length * 2)
            group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, segs, 0.075, 6, false), railMat))
            const halo = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, 0.26, 8, false), haloMat)
            halo.renderOrder = 2
            group.add(halo)
        }
    }

    // underside glow rim: cheap slab 0.35 below for depth
    const underMat = new THREE.MeshStandardMaterial({ color: hsl(course.hue, 0.55, 0.16), roughness: 0.9, side: THREE.DoubleSide })
    const upos = []
    const uidx = []
    let uvi = 0
    for (const [a, b] of runs) {
        const rows = Math.max(2, Math.ceil((b - a) / 6) + 1)
        for (let ri = 0; ri < rows; ri++) {
            const s = Math.min(course.len - 0.01, a + (ri / (rows - 1)) * (b - a))
            const w = Math.max(0.25, course.halfWidthOf(s)) + 0.18
            for (const u of [-w, w]) {
                const p = course.pointOf(s, u, -0.35)
                upos.push(p.x, p.y, p.z)
            }
        }
        for (let ri = 0; ri < rows - 1; ri++) {
            const p = uvi + ri * 2
            uidx.push(p, p + 2, p + 1, p + 1, p + 2, p + 3)
        }
        uvi += rows * 2
    }
    const ugeo = new THREE.BufferGeometry()
    ugeo.setAttribute('position', new THREE.Float32BufferAttribute(upos, 3))
    ugeo.setIndex(uidx)
    ugeo.computeVertexNormals()
    group.add(new THREE.Mesh(ugeo, underMat))

    return { group, mesh: meshes[0], meshes, mats, mat: mats[0], railMat, underMat, geo: ugeo, runs }
}

function plateColor(course, hue, s, ci, cols, isStart, isGoal) {
    if (isGoal) {
        return Math.floor(s / 1.25 + ci) % 2 === 0 ? new THREE.Color(0xf4f4f4) : new THREE.Color(0x141414)
    }
    if (isStart) {
        return Math.floor(s / 1.25 + ci) % 2 === 0 ? new THREE.Color(0xf0e6c8) : new THREE.Color(0x1c1c22)
    }
    const seg = course.segs.find((g0) => s >= g0.s0 && s < g0.s1) || course.segs[course.segs.length - 1]
    const stripe = (course.segs.indexOf(seg) % 2) * 0.05
    const edge = Math.abs(ci - (cols - 1) / 2) / ((cols - 1) / 2)
    const bank = seg.k > 0.001 ? 8 : seg.k < -0.001 ? -8 : 0
    // the tag reads in the fill too, not just the texture (#7149 item 2):
    // gravel is darker, pebble-jittered and worn at the rails; ice is lighter,
    // cooler and its joints frost bright instead of grooving dark
    const tag = course.plateAt ? course.plateAt(s) : 'satin'
    if (tag === 'gravel') {
        const hsh = Math.sin(s * 12.9898 + ci * 78.233) * 43758.5453
        const grit = (hsh - Math.floor(hsh) - 0.5) * 0.055
        const seam = 1 - 0.24 * (1 - Math.min(1, (s % 9) / 0.5))
        const l = (0.4 + stripe + grit - edge * 0.16) * seam
        return hsl(hue + bank, 0.4, Math.max(0.12, l))
    }
    if (tag === 'ice') {
        const seam = 1 + 0.14 * (1 - Math.min(1, (s % 9) / 0.5))
        const l = (0.47 + stripe - edge * 0.05) * seam
        return hsl(hue + bank, 0.34, Math.min(0.72, Math.max(0.14, l)))
    }
    const seam = 1 - 0.18 * (1 - Math.min(1, (s % 9) / 0.5))
    const l = (0.42 + stripe - edge * 0.10) * seam
    return hsl(hue + bank, 0.5, Math.max(0.14, l))
}

// ---------- props ----------
export function makeBumper(color) {
    const group = new THREE.Group()
    const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.55, 0.62, 1.0, 16),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.55, metalness: 0.4, roughness: 0.3 }),
    )
    body.position.y = 0.5
    const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.72, 0.08, 8, 24),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: color, emissiveIntensity: 1.4, roughness: 0.3 }),
    )
    ring.rotation.x = Math.PI / 2
    ring.position.y = 0.22
    group.add(body, ring)
    group.userData.ring = ring
    group.userData.body = body
    return group
}

export function makeDeck(course, mi) {
    const m = course.movers[mi]
    const len = m.to - m.from
    const mid = course.pointOf((m.from + m.to) / 2, 0)
    const cols = 3
    const rows = Math.max(2, Math.ceil(len / 2) + 1)
    const pos = []
    const idx = []
    for (let ri = 0; ri < rows; ri++) {
        const s = m.from + (ri / (rows - 1)) * len
        for (let ci = 0; ci < cols; ci++) {
            const u = -m.w + (2 * m.w * ci) / (cols - 1)
            // local to the anchor so the deck can slide across its gap
            const p = course.pointOf(s, u)
            pos.push(p.x - mid.x, p.y - mid.y, p.z - mid.z)
        }
    }
    for (let ri = 0; ri < rows - 1; ri++) {
        for (let ci = 0; ci < cols - 1; ci++) {
            const p = ri * cols + ci
            idx.push(p, p + 1, p + cols, p + 1, p + cols + 1, p + cols)
        }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    const glow = hsl(course.hue, 0.95, 0.6)
    const mat = new THREE.MeshStandardMaterial({ color: hsl(course.hue, 0.6, 0.5), metalness: 0.3, roughness: 0.45, envMapIntensity: 0.7, side: THREE.DoubleSide })
    const mesh = new THREE.Mesh(geo, mat)
    const group = new THREE.Group()
    group.add(mesh)
    for (const side of [-1, 1]) {
        const pts = []
        for (let s = m.from; s <= m.to + 1e-6; s += 2) {
            const p = course.pointOf(s, side * m.w)
            pts.push(new THREE.Vector3(p.x - mid.x, p.y - mid.y, p.z - mid.z))
        }
        const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), Math.min(80, pts.length * 2), 0.07, 6, false),
            new THREE.MeshStandardMaterial({ color: glow, emissive: glow, emissiveIntensity: 1.8, roughness: 0.3 }))
        group.add(tube)
    }
    group.position.set(mid.x, mid.y, mid.z)
    group.userData.anchor = mid
    group.userData.course = course
    group.userData.sMid = (m.from + m.to) / 2
    return { group, mat }
}

export function makeMarble(env) {
    // Glass-marble swirl so the rolling reads on the sphere. The chase-cam
    // distance is the whole game, so the ribbons are bold enough to read across
    // the ribbon (#9427 gap 1 — hairline streaks on a near-white base vanished
    // into the pale floor at play scale; the swirl kept the e″ #6386 fix-1
    // lesson: several turned strokes, never one wide stripe).
    const c = document.createElement('canvas')
    c.width = 256
    c.height = 128
    const g = c.getContext('2d')
    // Cool glass base, a shade deeper than the floor so the sphere never melts
    // into the pale ribbon at distance.
    const base = g.createLinearGradient(0, 0, 0, 128)
    base.addColorStop(0, '#b4c6d8')
    base.addColorStop(0.5, '#d3e1ec')
    base.addColorStop(1, '#a9bdd1')
    g.fillStyle = base
    g.fillRect(0, 0, 256, 128)
    const streak = (x, w, col, lift) => {
        g.lineWidth = w
        g.strokeStyle = col
        g.beginPath()
        g.moveTo(x, 128)
        g.bezierCurveTo(x + 26 * lift, 84, x - 22 * lift, 48, x + 18, 0)
        g.stroke()
    }
    // bold swirl ribbons — deep teal/indigo body with one warm amber accent
    streak(24, 13, 'rgba(23,64,110,0.85)', 1)
    streak(96, 15, 'rgba(18,104,118,0.8)', -1)
    streak(168, 12, 'rgba(30,58,116,0.8)', 0.9)
    streak(228, 13, 'rgba(214,110,52,0.7)', -0.9)
    // hairline counter-strokes and white glints keep the glass read up close
    streak(58, 3, 'rgba(255,255,255,0.7)', -1)
    streak(140, 3, 'rgba(255,255,255,0.65)', 1)
    streak(202, 2.5, 'rgba(190,225,240,0.6)', -1)
    streak(120, 2, 'rgba(23,64,110,0.5)', 0.7)
    // a few trapped bubbles — the glass-marble signature at close range
    for (const [bx, by, br] of [[70, 40, 3], [150, 88, 2.4], [210, 30, 2.8], [40, 96, 2.2]]) {
        const bg = g.createRadialGradient(bx, by, 0.4, bx, by, br)
        bg.addColorStop(0, 'rgba(255,255,255,0.85)')
        bg.addColorStop(0.7, 'rgba(210,230,242,0.35)')
        bg.addColorStop(1, 'rgba(210,230,242,0)')
        g.fillStyle = bg
        g.beginPath()
        g.arc(bx, by, br, 0, Math.PI * 2)
        g.fill()
    }
    const tex = new THREE.CanvasTexture(c)
    tex.colorSpace = THREE.SRGBColorSpace
    const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(MARBLE_R, 28, 20),
        // Chrome-with-body: enough metal for the env glint, enough diffuse for
        // the ribbons to read at chase distance (#9427 gap 1 — metalness 0.92
        // turned the swirl into a tint on a mirror and the ball read as sky).
        new THREE.MeshStandardMaterial({ map: tex, color: 0xffffff, metalness: 0.55, roughness: 0.16, envMap: env, envMapIntensity: 2.0 }),
    )
    // contact shadow blob
    const sc2 = document.createElement('canvas')
    sc2.width = 64
    sc2.height = 64
    const g2 = sc2.getContext('2d')
    // #9427 gap 1: a firm dark core (soft edge kept) — the old single soft
    // stop had no visible center, so the ball floated free of its ribbon.
    const grd2 = g2.createRadialGradient(32, 32, 4, 32, 32, 30)
    grd2.addColorStop(0, 'rgba(0,0,0,0.62)')
    grd2.addColorStop(0.55, 'rgba(0,0,0,0.34)')
    grd2.addColorStop(1, 'rgba(0,0,0,0)')
    g2.fillStyle = grd2
    g2.fillRect(0, 0, 64, 64)
    const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(1.3, 1.3),
        new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc2), transparent: true, depthWrite: false }),
    )
    shadow.rotation.x = -Math.PI / 2
    return { mesh, shadow }
}

// Sweeper bar — the stage 2 hazard verb. A spinning saw-drum sweeping across its
// station on the moverDeck sine; index.jsx slides it by the SAME sweeperBar()
// the sim knocks you with (drawn ≡ ridden). Glowing ridge bands spin with the
// drum so speed reads as machinery, not a floating brick; cap-glows mark the
// reach; a deck-shadow quad telegraphs where the drum sits ahead so the
// approach reads before the marble arrives.
export function makeBar(course, si) {
    const sw = course.sweepers[si]
    const glow = hsl((course.hue + 320) % 360, 0.95, 0.62)
    const steel = hsl((course.hue + 320) % 360, 0.45, 0.20)
    const group = new THREE.Group()

    // deck-shadow quad under the drum — the telegraph that reads at distance
    const shadow = new THREE.Mesh(
        new THREE.PlaneGeometry(2 * sw.w + 1.15, 1.75),
        new THREE.MeshBasicMaterial({ color: 0x06080d, transparent: true, opacity: 0.42, depthWrite: false }),
    )
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = 0.045
    group.add(shadow)

    // the spinning drum: long cylinder whose axis lies across the deck
    const spin = new THREE.Group()
    const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.5, 0.5, 2 * sw.w + 0.4, 24),
        new THREE.MeshStandardMaterial({ color: steel, metalness: 0.72, roughness: 0.28, emissive: glow, emissiveIntensity: 0.22 }),
    )
    drum.rotation.z = Math.PI / 2   // axis along local X (across the deck)
    drum.position.y = 0.58
    spin.add(drum)
    // three glowing ridge bands, equatorial — the static machinery read
    for (let i = -1; i <= 1; i++) {
        const band = new THREE.Mesh(
            new THREE.TorusGeometry(0.52, 0.075, 8, 24),
            new THREE.MeshStandardMaterial({ color: glow, emissive: glow, emissiveIntensity: 1.7, roughness: 0.35 }),
        )
        band.rotation.y = Math.PI / 2   // torus axis along local X
        band.position.set(i * (sw.w * 0.55), 0.58, 0)
        spin.add(band)
    }
    // off-axis stripes on the drum skin — they carry the spin (a plain
    // cylinder would read as a frozen brick)
    const stripeGeo = new THREE.BoxGeometry(2 * sw.w + 0.2, 0.07, 0.2)
    const stripeMat = new THREE.MeshStandardMaterial({ color: glow, emissive: glow, emissiveIntensity: 1.5, roughness: 0.3 })
    const stripeTop = new THREE.Mesh(stripeGeo, stripeMat)
    stripeTop.position.set(0, 1.06, 0)
    const stripeBottom = new THREE.Mesh(stripeGeo, stripeMat)
    stripeBottom.position.set(0, 0.10, 0)
    spin.add(stripeTop, stripeBottom)
    // reach caps
    const capGeo = new THREE.SphereGeometry(0.24, 10, 8)
    const capMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: glow, emissiveIntensity: 1.8, roughness: 0.3 })
    const cl = new THREE.Mesh(capGeo, capMat)
    cl.position.set(-(sw.w + 0.15), 0.58, 0)
    const cr = new THREE.Mesh(capGeo, capMat)
    cr.position.set(sw.w + 0.15, 0.58, 0)
    spin.add(cl, cr)
    group.add(spin)

    // a thin static pylon holding the drum up — the machinery read
    const pylon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.085, 0.105, 0.55, 8),
        new THREE.MeshStandardMaterial({ color: 0x30414f, metalness: 0.6, roughness: 0.5 }),
    )
    pylon.position.y = 0.27
    group.add(pylon)

    group.userData.sw = sw
    group.userData.spin = spin
    group.userData.shadow = shadow
    return group
}

// Checkpoint gate — arms green as you cross it, and stays lit for the rest
// of the run: the shelf remembers where you got to.
export function makeGate(course) {
    const W = course.halfWidthOf(course.cp)
    const col = new THREE.Color(0x9fb8cc)
    const group = new THREE.Group()
    const mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.35, metalness: 0.5, roughness: 0.35 })
    const postGeo = new THREE.CylinderGeometry(0.14, 0.14, 3.4, 10)
    const l = new THREE.Mesh(postGeo, mat)
    l.position.set(-(W + 0.5), 1.7, 0)
    const r = new THREE.Mesh(postGeo, mat)
    r.position.set(W + 0.5, 1.7, 0)
    const bannerMat = new THREE.MeshStandardMaterial({ color: 0x6f8aa0, emissive: 0x6f8aa0, emissiveIntensity: 0.4, metalness: 0.3, roughness: 0.4 })
    const banner = new THREE.Mesh(new THREE.BoxGeometry(2 * (W + 0.5), 0.7, 0.12), bannerMat)
    banner.position.y = 3.4
    const strip = new THREE.Mesh(new THREE.BoxGeometry(2 * W, 0.04, 0.3), bannerMat)
    strip.position.y = 0.02
    group.add(l, r, banner, strip)
    group.userData.bannerMat = bannerMat
    return group
}

export function makeGoal() {
    const group = new THREE.Group()
    const col = new THREE.Color(0xffe066)
    const mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.2, roughness: 0.3, metalness: 0.5 })
    const post = new THREE.CylinderGeometry(0.16, 0.16, 4.4, 10)
    const l = new THREE.Mesh(post, mat)
    const r = new THREE.Mesh(post, mat)
    const banner = new THREE.Mesh(new THREE.BoxGeometry(7.4, 0.9, 0.14), mat)
    group.add(l, r, banner)
    group.userData = { l, r, banner }
    return group
}

// ---------- sparks (juice pool, Math.random allowed: never enters sim) ------
export function makeSparks(n) {
    const geo = new THREE.BufferGeometry()
    const pos = new Float32Array(n * 3)
    const life = new Float32Array(n)
    const vel = new Float32Array(n * 3)
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    const mat = new THREE.PointsMaterial({ color: 0xffe9a8, size: 0.16, transparent: true, opacity: 0.9, depthWrite: false })
    const pts = new THREE.Points(geo, mat)
    return { pts, pos, life, vel, n, head: 0, geo, mat }
}

export function sparkSpawn(pool, x, y, z, count, spread, up) {
    for (let i = 0; i < count; i++) {
        const k = pool.head
        pool.head = (pool.head + 1) % pool.n
        pool.pos[k * 3] = x
        pool.pos[k * 3 + 1] = y
        pool.pos[k * 3 + 2] = z
        pool.vel[k * 3] = (Math.random() - 0.5) * spread
        pool.vel[k * 3 + 1] = Math.random() * up
        pool.vel[k * 3 + 2] = (Math.random() - 0.5) * spread
        pool.life[k] = 0.5 + Math.random() * 0.4
    }
}

export function sparkStep(pool, dt) {
    for (let i = 0; i < pool.n; i++) {
        if (pool.life[i] <= 0) continue
        pool.life[i] -= dt
        pool.pos[i * 3] += pool.vel[i * 3] * dt
        pool.pos[i * 3 + 1] += pool.vel[i * 3 + 1] * dt
        pool.pos[i * 3 + 2] += pool.vel[i * 3 + 2] * dt
        pool.vel[i * 3 + 1] -= 7 * dt
    }
    pool.geo.attributes.position.needsUpdate = true
}

export const SKY_PALETTES = SKIES
export { DS }
