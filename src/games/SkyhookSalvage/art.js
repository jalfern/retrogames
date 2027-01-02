// art.js — SKYHOOK SALVAGE slice 1: the look, generated in code. No assets.
//
// The bar (docs/ART.md, MODERN): texture not flat fills, everything that
// moves animates, a sound on every action. The sea is the showpiece: one
// analytic swell table (sea.js) mirrored EXACTLY by the water's vertex
// shader — the surface the screen draws is the surface the hull rides.
//
// Palette: a night storm sea — cold blue-greens under a charcoal sky, the
// moon as a silver edge on every crest, the ship's warm windows the only
// hearth-light for miles, signal orange on the nose and fin tips.

import * as THREE from 'three'
import { SEA_GLSL, SEA_COMPS } from './sea.js'
import { mulberry32, RIG_DECK, contractBoard, rigPay, quotaPay } from './sim.js'

export const PALETTE = {
    deep: 0x081c28,        // trough water
    shallow: 0x12384a,     // crest water
    foam: 0xc9dde6,        // crest foam
    skyZenith: 0x0f161e,   // storm charcoal overhead (lifted off pure black)
    skyHorizon: 0x26313b,  // the grey band the sea fades into
    fog: 0x222c35,
    moon: 0xbfd2e2,
    // Moon sits low (~5° elevation, #6367): the chase cam's frame tops out
    // ~10° above the horizon and the attract orbit lower still, so a disc
    // parked at 38° elevation could never enter the shot. Same azimuth,
    // dropped elevation — the disc rides inside both frames, and the attract
    // orbit passes it.
    moonDir: [-0.57, 0.09, -0.81],
    envelope: 0x8a9382,    // weathered sage fabric
    orange: 0xd96a2b,      // signal orange — nose, fin tips
    steel: 0x2b3238,
    windows: 0xffcf8a,     // the gondola's warm strip
    wreck: 0x2a3138,
    rust: 0x6e4630,
    strobe: 0xffd9a0,
    ring: 0xffb35c,        // survey ring — warm, reads at distance
    ringDone: 0x7fe2a0,
    cell: 0x141e28,        // the storm deck overhead — darker than the sky, a
                           // silhouette mass up high (seen on the climb)
    cellWall: 0x3a4754,    // the storm curtain — moonlit slate. From the chase
                           // cam the cells read as walls rising off the black
                           // water; night cloud reads as the thing that
                           // catches light. The crackle drives both toward
                           // the bolt's white.
    bolt: 0xd8ecff,        // the arc itself, cold white-blue
    warn: 0xffc857,        // amber: where the bolt will fall, and the pay chime's kin
}

const MOON_DIR = new THREE.Vector3(...PALETTE.moonDir).normalize()

// — textures —

function canvasTex(w, h, draw) {
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    draw(c.getContext('2d'), w, h)
    const t = new THREE.CanvasTexture(c)
    t.anisotropy = 4
    // Painted colour, not data: the renderer outputs sRGB (index.jsx), so an
    // untagged canvas is treated as linear and lifted by the output conversion
    // — the sage envelope and the orange belt mipped to a washed grey/tan egg.
    // Tag like the sibling 3D titles (SSX, CometDriftHD). Cloud/vapor textures
    // are white-with-alpha, so the decode is a no-op for them.
    t.colorSpace = THREE.SRGBColorSpace
    return t
}

// The storm decks (slice 4, gap 2 of #8307): a layered puff mass, not one
// radial blob. Seeded cumulus puffs composite into an uneven core with soft
// shoulders, then a destination-in radial fade guarantees the deck edge dies
// to nothing — puffy inside, rimless outside. White so the material can tint
// it PALETTE.cell, and lerp toward the bolt's white when a system crackles.
export function cloudTexture() {
    return canvasTex(256, 256, (g, w, h) => {
        const rng = mulberry32(0xc10d)
        // the puff field: a dense core, shoulders that break the circle
        const puffs = 22
        for (let i = 0; i < puffs; i++) {
            // clustered around the middle, spread grows toward the rim
            const a = rng() * Math.PI * 2
            const rr = Math.pow(rng(), 0.62) * w * 0.30
            const x = w / 2 + Math.cos(a) * rr
            const y = h / 2 + Math.sin(a) * rr
            const pr = w * (0.13 + rng() * 0.18) * (1 - rr / (w * 0.46))
            if (pr < 4) continue
            const grad = g.createRadialGradient(x, y, pr * 0.15, x, y, pr)
            const core = 0.48 + rng() * 0.34
            grad.addColorStop(0, `rgba(255,255,255,${core.toFixed(3)})`)
            grad.addColorStop(0.62, `rgba(255,255,255,${(core * 0.62).toFixed(3)})`)
            grad.addColorStop(1, 'rgba(255,255,255,0)')
            g.fillStyle = grad
            g.fillRect(x - pr, y - pr, pr * 2, pr * 2)
        }
        // a few brighter inner puffs — the mass has depth, not just a shape
        for (let i = 0; i < 8; i++) {
            const a = rng() * Math.PI * 2
            const rr = rng() * w * 0.16
            const x = w / 2 + Math.cos(a) * rr
            const y = h / 2 + Math.sin(a) * rr
            const pr = w * (0.07 + rng() * 0.10)
            const grad = g.createRadialGradient(x, y, 1, x, y, pr)
            grad.addColorStop(0, 'rgba(255,255,255,0.62)')
            grad.addColorStop(1, 'rgba(255,255,255,0)')
            g.fillStyle = grad
            g.fillRect(x - pr, y - pr, pr * 2, pr * 2)
        }
        // the law of the deck: every alpha dies before the texture edge, so
        // no matter how the puffs land there is no hard rim to see
        g.globalCompositeOperation = 'destination-in'
        const fade = g.createRadialGradient(w / 2, h / 2, w * 0.12, w / 2, h / 2, w * 0.5)
        fade.addColorStop(0, 'rgba(0,0,0,1)')
        fade.addColorStop(0.66, 'rgba(0,0,0,0.6)')
        fade.addColorStop(1, 'rgba(0,0,0,0)')
        g.fillStyle = fade
        g.fillRect(0, 0, w, h)
        g.globalCompositeOperation = 'source-over'
    })
}

// The storm wall (slice 4, gap 2 of #8307): dense at the waterline, fading
// to nothing at the deck — so the curtain reads as cloud mass, not a cylinder
// with a hard top edge. The vertical grade carries that; seeded horizontal
// billows break the uniform stripe so the column has weather in it. Every
// streak is drawn three times (x-w, x, x+w) so the cylinder seam stays
// watertight. v=0 is the bottom of the cylinder UVs.
export function wallTexture() {
    return canvasTex(128, 128, (g, w, h) => {
        const rng = mulberry32(0xa110)
        const grad = g.createLinearGradient(0, h, 0, 0) // canvas y is flipped: bottom of texture = v 0
        grad.addColorStop(0, 'rgba(255,255,255,0.95)')
        grad.addColorStop(0.45, 'rgba(255,255,255,0.72)')
        grad.addColorStop(0.8, 'rgba(255,255,255,0.30)')
        grad.addColorStop(1, 'rgba(255,255,255,0)')
        g.fillStyle = grad
        g.fillRect(0, 0, w, h)
        // billows: soft vertical streaks of thicker cloud, brighter where the
        // mass piles up. Bright-only — the streaks add alpha, never darken the
        // tint, so the curtain keeps its moonlit grey and the shader's rim
        // (which keys off texel thinness) is not muddied by dark gaps.
        for (let i = 0; i < 16; i++) {
            const x = rng() * w
            const y = h * (0.15 + rng() * 0.6)
            const rw = w * (0.05 + rng() * 0.09)
            const rh = h * (0.10 + rng() * 0.16)
            const a = 0.12 + rng() * 0.16
            for (const dx of [-w, 0, w]) {
                const rg = g.createRadialGradient(x + dx, y, 1, x + dx, y, Math.max(rw, rh))
                rg.addColorStop(0, `rgba(255,255,255,${a.toFixed(3)})`)
                rg.addColorStop(1, 'rgba(255,255,255,0)')
                g.fillStyle = rg
                // squash into a streak: scale y around the centre
                g.save()
                g.translate(x + dx, y)
                g.scale(rw / Math.max(rw, rh), rh / Math.max(rw, rh))
                g.fillRect(-Math.max(rw, rh), -Math.max(rw, rh), Math.max(rw, rh) * 2, Math.max(rw, rh) * 2)
                g.restore()
            }
        }
    })
}

// The storm curtain (#6318): a wall is cloud mass, not a glass tube. A unit
// cylinder (radius 1, height 1, base at y=0) whose radius is pushed in and
// out by four seeded sine waves around the column. The envelope pins the
// waterline and the top — the curtain stays planted and the deck still caps
// it — while the puff band breaks the vertical grain and the top rim wanders
// so no perfect ellipse survives. UVs stay on the cylinder mapping, so
// wallTexture still grades dense-at-the-waterline to nothing at the deck.
// Seeded per pool slot: three silhouettes, stable across cell re-spawns.
export function stormCurtainGeometry(seed = 1) {
    const TH = 56   // radial segments — enough for a torn edge, cheap enough
    const H = 10    // height rings — the puff band needs something to bend
    const rng = mulberry32(seed)
    const geo = new THREE.CylinderGeometry(1, 1, 1, TH, H, true)
    geo.translate(0, 0.5, 0) // bottom at y=0 — scale.y sets the height
    // integer k keeps the seam (θ=0 ≡ 2π) watertight
    const waves = [2, 3, 5, 8].map((k, n) => ({
        k,
        a: [0.035, 0.05, 0.03, 0.014][n] * (0.7 + rng() * 0.6),
        tw: (rng() - 0.5) * 2.4,   // twist of the wave up the column
        ph: rng() * Math.PI * 2,
    }))
    const puffPh = rng() * Math.PI * 2
    const rimPh = rng() * Math.PI * 2
    const pos = geo.attributes.position
    const uv = geo.attributes.uv
    for (let j = 0; j <= H; j++) {
        for (let i = 0; i <= TH; i++) {
            const idx = j * (TH + 1) + i
            const v = uv.getY(idx)   // 0 at the waterline, 1 at the deck
            const th = (i / TH) * Math.PI * 2
            // envelope: zero at both ends, billow mid-column
            const env = Math.pow(Math.sin(Math.PI * Math.min(1, v * 1.06)), 1.1)
            let f = 1
            for (const w of waves) f += w.a * Math.sin(w.k * (th + v * w.tw) + w.ph) * env
            f += 0.07 * Math.sin(v * Math.PI * 3.2 + puffPh) * (0.3 + 0.7 * v)
            pos.setX(idx, Math.sin(th) * f)
            pos.setZ(idx, Math.cos(th) * f)
            // the rim wanders ±2.5 m in world; its alpha is 0 anyway — this
            // is for the silhouette when the camera climbs past the deck edge
            pos.setY(idx, pos.getY(idx) + 0.025 * Math.sin(4 * th + rimPh) * v * v)
        }
    }
    pos.needsUpdate = true
    return geo
}

// The cloud material (gap 2 of #8307): the old MeshBasicMaterial could only
// tint a flat silhouette. This shades the same texture with a moon rim — the
// side of the mass facing the moon catches PALETTE.moon silver, weighted to
// the thin/torn parts of the texture so the light rides the silhouette
// instead of washing the slab — and obeys the slice-7 moonDim law through a
// SHARED uniform object (one .value write dims every deck and wall together,
// with the sky disc and the sea's silver edge). No fog: these are masses
// against the sky, as before.
export function buildCloudMaterial(map, moonDimUniform) {
    return new THREE.ShaderMaterial({
        uniforms: {
            uMap: { value: map },
            uTint: { value: new THREE.Color(0xffffff) },
            uOpacity: { value: 0.5 },
            uRimCol: { value: new THREE.Color(PALETTE.moon) },
            uMoonXZ: { value: new THREE.Vector2(MOON_DIR.x, MOON_DIR.z).normalize() },
            uMoonDim: moonDimUniform,   // shared by reference — never cloned
        },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        fog: false,
        vertexShader: `
            varying vec2 vUv;
            varying vec3 vLocal;
            void main() {
                vUv = uv;
                vLocal = position;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform sampler2D uMap;
            uniform vec3 uTint;
            uniform float uOpacity;
            uniform vec3 uRimCol;
            uniform vec2 uMoonXZ;
            uniform float uMoonDim;
            varying vec2 vUv;
            varying vec3 vLocal;
            void main() {
                vec4 tex = texture2D(uMap, vUv);
                float a = tex.a * uOpacity;
                if (a < 0.004) discard;
                // Which side of the mass faces the moon, from its OWN radial
                // direction: view-independent, so the lit side is the moon's
                // side from every angle and both faces of the sheet agree.
                float rl = length(vLocal.xz);
                vec2 dir = rl > 0.001 ? vLocal.xz / rl : vec2(0.0);
                float md = dot(dir, uMoonXZ) * 0.5 + 0.5;
                // Silver lives ONLY on the torn fringe: a linear thin term
                // still lit the dense core (tex.a 0.5-0.8) at ~0.5 weight and
                // the whole moon-side face washed into a fog veil. The
                // smoothstep floors the core at zero rim, so the mass keeps
                // its charcoal tint and the silver reads as a rim on the
                // crown and shoulders. The gain must survive the blend
                // (src*a) at the low alpha of the fringe to be seen.
                float thin = smoothstep(0.45, 0.95, 1.0 - tex.a);
                float rim = pow(md, 2.0) * thin;
                rim *= 1.0 - uMoonDim * 0.85;   // slice 7: the systems' shadow
                // Moonlight on the MASS, not only on its fringe: a 1px silver
                // line dies in the fade shoulder at any real distance. The md
                // fan mixes the core from charcoal (anti-moon side) to a
                // silver-grey lit face, so the deck reads as a mass with a lit
                // side and a dark side; the fringe rim still sparks the crown.
                vec3 col = mix(uTint, uTint + uRimCol * 0.35, md) * tex.rgb
                         + uRimCol * (rim * 1.6);
                gl_FragColor = vec4(col, a);
            }
        `,
    })
}

// The envelope: weathered fabric panels, weld rings, rivets, rust weeps and
// livery sized to survive mipping — a tail-flash panel with the big hull
// number that reads at chase-cam distance, chevron teeth biting the belt
// edges, and a few wide panel-seam grooves. Seeded — same ship every run.
export function envelopeTexture() {
    return canvasTex(512, 256, (g, w, h) => {
        const rng = mulberry32(0x5EA7)
        const grad = g.createLinearGradient(0, 0, 0, h)
        grad.addColorStop(0, '#a7b09c')
        grad.addColorStop(0.55, '#7d8672')
        grad.addColorStop(1, '#59624f')
        g.fillStyle = grad
        g.fillRect(0, 0, w, h)
        // weathering blotches — big enough to survive at chase-cam distance
        for (let i = 0; i < 26; i++) {
            const x = rng() * w, y = rng() * h, r = 24 + rng() * 70
            const rg = g.createRadialGradient(x, y, 2, x, y, r)
            rg.addColorStop(0, `rgba(70,78,64,${0.12 + rng() * 0.18})`)
            rg.addColorStop(1, 'rgba(70,78,64,0)')
            g.fillStyle = rg
            g.fillRect(x - r, y - r, r * 2, r * 2)
        }
        // sun-bleached patches, the counterweight to the grime
        for (let i = 0; i < 6; i++) {
            const x = rng() * w, y = rng() * h, r = 30 + rng() * 60
            const rg = g.createRadialGradient(x, y, 2, x, y, r)
            rg.addColorStop(0, `rgba(196,204,186,${0.08 + rng() * 0.08})`)
            rg.addColorStop(1, 'rgba(196,204,186,0)')
            g.fillStyle = rg
            g.fillRect(x - r, y - r, r * 2, r * 2)
        }
        // Livery, under the weathering so the seams and rust cut across it:
        // a signal-orange belt around the hull and a darkened underside. At
        // chase-cam distance the sage-on-sage fabric mip-blurs to a grey egg;
        // the belt is the ship's colour identity from any angle, and the dark
        // belly grounds the silhouette so the moon rim reads against it.
        const belly = g.createLinearGradient(0, h * 0.72, 0, h)
        belly.addColorStop(0, 'rgba(36,42,34,0)')
        belly.addColorStop(1, 'rgba(36,42,34,0.62)')
        g.fillStyle = belly
        g.fillRect(0, h * 0.72, w, h * 0.28)
        const beltTop = h * 0.26, beltBot = h * 0.42
        const belt = g.createLinearGradient(0, beltTop, 0, beltBot)
        belt.addColorStop(0, '#cf6226')
        belt.addColorStop(0.45, '#ff8b3d')
        belt.addColorStop(1, '#a8511f')
        g.fillStyle = belt
        g.fillRect(0, beltTop, w, beltBot - beltTop)
        // pinstripes framing the belt + a lit sheen along its top edge
        g.fillStyle = 'rgba(30,34,28,0.85)'
        g.fillRect(0, beltTop - 4, w, 4)
        g.fillRect(0, beltBot, w, 4)
        g.fillStyle = 'rgba(240,170,110,0.5)'
        g.fillRect(0, beltTop + 2, w, 2)
        // chevron teeth biting into the belt edges — big charcoal notches that
        // survive mipping where the pinstripes vanish
        g.fillStyle = 'rgba(30,34,28,0.9)'
        for (let x = 0; x < w; x += 32) {
            g.beginPath(); g.moveTo(x, beltTop - 4); g.lineTo(x + 16, beltTop - 13); g.lineTo(x + 32, beltTop - 4); g.closePath(); g.fill()
            g.beginPath(); g.moveTo(x, beltBot + 4); g.lineTo(x + 16, beltBot + 13); g.lineTo(x + 32, beltBot + 4); g.closePath(); g.fill()
        }
        // the tail flash: a wraparound signal-orange panel centered on the tail
        // meridian (u = 0.75) with the hull number stenciled big in moon silver
        // — the one marking sized to read from the chase camera 48 m behind
        // (issue #11909, gap 1). Colors from PALETTE.orange / PALETTE.moon.
        const flashW = 76, flashL = w * 0.75 - flashW / 2, flashT = h * 0.14, flashB = h * 0.56
        g.fillStyle = '#2b3238'
        g.fillRect(flashL - 5, flashT - 5, flashW + 10, flashB - flashT + 10)
        const flash = g.createLinearGradient(0, flashT, 0, flashB)
        flash.addColorStop(0, '#ff9a4d')
        flash.addColorStop(0.5, '#e8752f')
        flash.addColorStop(1, '#b85a22')
        g.fillStyle = flash
        g.fillRect(flashL, flashT, flashW, flashB - flashT)
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.font = 'bold 64px monospace'
        g.lineJoin = 'round'
        g.lineWidth = 9
        g.strokeStyle = '#2b3238'
        g.strokeText('07', w * 0.75, h * 0.35)
        g.fillStyle = '#e9f2f9'
        g.fillText('07', w * 0.75, h * 0.35)
        g.textAlign = 'left'
        g.textBaseline = 'alphabetic'
        // panel seams (meridians) + weld rings (latitudes) — drawn as relief:
        // a dark groove with a lit edge beside it, at a scale mip-blur cannot
        // erase. Fewer and wider than a real panel layout: at chase-cam
        // distance a dense lattice mips to grey, wide grooves stay legible.
        g.strokeStyle = 'rgba(58,64,52,0.9)'
        g.lineWidth = 7
        for (let x = 0; x <= w; x += 128) {
            g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke()
        }
        g.strokeStyle = 'rgba(196,204,186,0.45)'
        g.lineWidth = 2
        for (let x = 5; x <= w; x += 128) {
            g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke()
        }
        g.strokeStyle = 'rgba(58,64,52,0.7)'
        g.lineWidth = 3
        for (let y = 32; y < h; y += 64) {
            g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke()
        }
        g.strokeStyle = 'rgba(196,204,186,0.3)'
        g.lineWidth = 1
        for (let y = 35; y < h; y += 64) {
            g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke()
        }
        // rivets along the wide seams — dark bead with a lit crown
        for (let x = 0; x <= w; x += 128) {
            for (let y = 8; y < h; y += 24) {
                g.fillStyle = 'rgba(58,64,52,0.9)'
                g.beginPath(); g.arc(x, y, 2.2, 0, Math.PI * 2); g.fill()
                g.fillStyle = 'rgba(196,204,186,0.5)'
                g.beginPath(); g.arc(x - 0.7, y - 0.7, 0.9, 0, Math.PI * 2); g.fill()
            }
        }
        // rust weeps from a few seams
        for (let i = 0; i < 12; i++) {
            const x = Math.floor(rng() * 4) * 128 + (rng() < 0.5 ? 0 : 5)
            const y0 = rng() * h * 0.5
            const len = 40 + rng() * 110
            const rg = g.createLinearGradient(0, y0, 0, y0 + len)
            rg.addColorStop(0, 'rgba(110,70,48,0.45)')
            rg.addColorStop(1, 'rgba(110,70,48,0)')
            g.fillStyle = rg
            g.fillRect(x - 2, y0, 4, len)
        }
        // the stencil — big enough to read as marking, not noise
        g.fillStyle = 'rgba(40,46,36,0.85)'
        g.font = 'bold 34px monospace'
        g.fillText('SKYHOOK · 07', w * 0.26, h * 0.70)
        g.font = 'bold 18px monospace'
        g.fillText('SALVAGE COMMAND', w * 0.26, h * 0.70 + 26)
    })
}

// The gondola: dark plating, rivet rows, a few lit portholes baked dark —
// the live warm strip is a separate emissive mesh in buildAirship.
export function gondolaTexture() {
    return canvasTex(256, 128, (g, w, h) => {
        const rng = mulberry32(0x0A7)
        g.fillStyle = '#343b42'
        g.fillRect(0, 0, w, h)
        for (let i = 0; i < 14; i++) {
            const x = rng() * w, y = rng() * h, r = 8 + rng() * 22
            const rg = g.createRadialGradient(x, y, 1, x, y, r)
            rg.addColorStop(0, `rgba(20,24,28,${0.2 + rng() * 0.2})`)
            rg.addColorStop(1, 'rgba(20,24,28,0)')
            g.fillStyle = rg
            g.fillRect(x - r, y - r, r * 2, r * 2)
        }
        g.strokeStyle = 'rgba(22,26,30,0.9)'
        g.lineWidth = 2
        for (let x = 0; x <= w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke() }
        g.fillStyle = 'rgba(90,100,110,0.5)'
        for (let x = 8; x < w; x += 64) {
            for (let y = 8; y < h; y += 14) { g.beginPath(); g.arc(x, y, 1.2, 0, Math.PI * 2); g.fill() }
        }
    })
}

// Wreck steel: rusted plate, one shared texture for every hull.
export function rustTexture() {
    return canvasTex(128, 128, (g, w, h) => {
        const rng = mulberry32(0x5A57)
        g.fillStyle = '#2a3138'
        g.fillRect(0, 0, w, h)
        for (let i = 0; i < 20; i++) {
            const x = rng() * w, y = rng() * h, r = 6 + rng() * 20
            const rg = g.createRadialGradient(x, y, 1, x, y, r)
            rg.addColorStop(0, `rgba(110,70,48,${0.25 + rng() * 0.3})`)
            rg.addColorStop(1, 'rgba(110,70,48,0)')
            g.fillStyle = rg
            g.fillRect(x - r, y - r, r * 2, r * 2)
        }
        g.strokeStyle = 'rgba(18,22,26,0.8)'
        g.lineWidth = 1.5
        for (let y = 0; y <= h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke() }
    })
}

// — the ship —

export function buildAirship() {
    const group = new THREE.Group()
    const props = []
    const strobes = []

    const envTex = envelopeTexture()
    // 0.6 roughness / 0.12 metal: the low moon (#6367, ~5° elevation) needs a
    // material that answers it — at 0.85 the envelope took no sheen and read
    // as clay at chase-cam distance.
    const envMat = new THREE.MeshStandardMaterial({ map: envTex, roughness: 0.5, metalness: 0.12 })
    const envGeo = new THREE.SphereGeometry(1, 40, 20)
    envGeo.scale(6.2, 6.2, 22)
    const envelope = new THREE.Mesh(envGeo, envMat)
    group.add(envelope)

    // Structural ring ribs: thin dark weld rings riding the envelope at three
    // stations. The baked texture's rings vanish at chase-cam distance; these
    // break the egg silhouette at any range and read as a worked-over hull.
    const ringMat = new THREE.MeshStandardMaterial({ color: 0x2b3037, roughness: 0.55, metalness: 0.35 })
    for (const rz of [-10, 0, 10]) {
        const rr = 6.2 * Math.sqrt(1 - (rz / 22) ** 2) + 0.05
        const ring = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.16, 8, 48), ringMat)
        ring.position.z = rz
        group.add(ring)
    }

    // Moon rim — a fresnel shell gated by the moon's bearing, so the envelope
    // separates from the night sea/sky at distance: light catches the grazing
    // edge that faces the moon, a faint ambient rim keeps the far side from
    // going to a hole. Additive, depth-write off, rides the same geometry.
    const rimMat = new THREE.ShaderMaterial({
        uniforms: {
            rimColor: { value: new THREE.Color(PALETTE.moon) },
            moonDir: { value: new THREE.Vector3(...PALETTE.moonDir).normalize() },
        },
        vertexShader: `
            varying vec3 vN; varying vec3 vV;
            void main() {
                vec4 wp = modelMatrix * vec4(position, 1.0);
                vN = normalize(mat3(modelMatrix) * normal);
                vV = normalize(cameraPosition - wp.xyz);
                gl_Position = projectionMatrix * viewMatrix * wp;
            }`,
        fragmentShader: `
            uniform vec3 rimColor; uniform vec3 moonDir;
            varying vec3 vN; varying vec3 vV;
            void main() {
                vec3 n = normalize(vN); vec3 v = normalize(vV);
                float fres = pow(1.0 - abs(dot(n, v)), 2.6);
                float facing = clamp(dot(n, moonDir), 0.0, 1.0);
                float a = fres * (0.38 + 0.62 * facing) * 0.85;
                gl_FragColor = vec4(rimColor, a);
            }`,
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    })
    const rim = new THREE.Mesh(envGeo, rimMat)
    rim.scale.setScalar(1.015)
    group.add(rim)

    // signal-orange nose cap
    const noseGeo = new THREE.ConeGeometry(2.3, 5, 20)
    noseGeo.rotateX(Math.PI / 2)
    const orangeMat = new THREE.MeshStandardMaterial({ color: PALETTE.orange, roughness: 0.6 })
    const nose = new THREE.Mesh(noseGeo, orangeMat)
    nose.position.z = 22.2
    group.add(nose)

    // gondola + the warm window strip (the only hearth-light for miles)
    const gonTex = gondolaTexture()
    const gonMat = new THREE.MeshStandardMaterial({ map: gonTex, roughness: 0.7, metalness: 0.3 })
    const gondola = new THREE.Mesh(new THREE.BoxGeometry(3.0, 2.4, 9), gonMat)
    gondola.position.set(0, -6.8, 0.5)
    group.add(gondola)
    const winMat = new THREE.MeshBasicMaterial({ color: PALETTE.windows })
    const windows = new THREE.Mesh(new THREE.BoxGeometry(3.08, 0.42, 6.5), winMat)
    windows.position.set(0, -6.5, 0.5)
    group.add(windows)

    // struts
    const strutMat = new THREE.MeshStandardMaterial({ color: PALETTE.steel, roughness: 0.6, metalness: 0.4 })
    for (const [sx, sz] of [[-1.2, 3], [1.2, 3], [-1.2, -2], [1.2, -2]]) {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.6, 0.22), strutMat)
        strut.position.set(sx, -4.6, sz)
        group.add(strut)
    }

    // tail: a proper cruciform that stands proud of the envelope — the chase
    // camera lives behind the ship, so the tail carries the silhouette. Panels
    // wear weathered signal orange (the livery accent, extended from the tips)
    // with a faint emissive so they never sink into the night sea.
    const tailMat = new THREE.MeshStandardMaterial({
        color: 0xa8562a, roughness: 0.65, metalness: 0.15,
        emissive: 0x2a120a, emissiveIntensity: 0.55,
    })
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.4, 8.0, 5.2), tailMat)
    fin.position.set(0, 3.6, -19.5)
    group.add(fin)
    // bright orange cap on the fin crown — the topmost point of the ship
    const finCap = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.6, 5.2), orangeMat)
    finCap.position.set(0, 7.35, -19.5)
    group.add(finCap)
    const stab = new THREE.Mesh(new THREE.BoxGeometry(14, 0.34, 4.4), tailMat)
    stab.position.set(0, 0.5, -19.5)
    group.add(stab)
    for (const sx of [-6.7, 6.7]) {
        const tip = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 4.4), orangeMat)
        tip.position.set(sx, 0.5, -19.5)
        group.add(tip)
    }
    // rudder block aft of the envelope's tail point — machinery, not a blob
    const rudder = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.7, 3.2), strutMat)
    rudder.position.set(0, -0.2, -21.6)
    group.add(rudder)

    // nav lights: port red, starboard green, white strobe on top
    const navGeo = new THREE.SphereGeometry(0.24, 8, 8)
    const navL = new THREE.Mesh(navGeo, new THREE.MeshBasicMaterial({ color: 0xff3b30 }))
    navL.position.set(-7.15, 0.5, -19.5)
    const navR = new THREE.Mesh(navGeo, new THREE.MeshBasicMaterial({ color: 0x34c759 }))
    navR.position.set(7.15, 0.5, -19.5)
    const topStrobe = new THREE.Mesh(navGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }))
    topStrobe.position.set(0, 6.35, -6)
    group.add(navL, navR, topStrobe)
    strobes.push(topStrobe)

    // engine pods on pylons, set wide and aft so the chase view sees two
    // spinning props flanking the tail — the old mid-ship pods sat half-buried
    // in the envelope and never read. Props face aft, spin about local z.
    const podGeo = new THREE.CylinderGeometry(0.85, 0.95, 3.4, 12)
    podGeo.rotateX(Math.PI / 2)
    const intakeGeo = new THREE.CylinderGeometry(1.02, 1.02, 0.45, 12)
    intakeGeo.rotateX(Math.PI / 2)
    const bladeGeo = new THREE.BoxGeometry(0.24, 4.0, 0.12)
    // prop-blur discs: faint additive circles the blades spin inside — in the
    // night dark the bare blades vanish, the blur arc reads as spinning motion
    const blurGeo = new THREE.CircleGeometry(2.15, 24)
    const blurMat = new THREE.MeshBasicMaterial({
        color: 0x9fc4d4, transparent: true, opacity: 0.1,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    })
    for (const sx of [-6.6, 6.6]) {
        const pod = new THREE.Mesh(podGeo, strutMat)
        pod.position.set(sx, -3.0, -13)
        group.add(pod)
        // intake ring: an orange band at the pod's forward end — the machinery
        // gets a livery accent so the pods never read as holes in the night
        const intake = new THREE.Mesh(intakeGeo, orangeMat)
        intake.position.set(sx, -3.0, -11.5)
        group.add(intake)
        const arm = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.28, 0.28), strutMat)
        arm.position.set(sx * 0.72, -2.1, -13)
        arm.rotation.z = sx > 0 ? -0.46 : 0.46
        group.add(arm)
        const prop = new THREE.Group()
        const b1 = new THREE.Mesh(bladeGeo, new THREE.MeshStandardMaterial({ color: 0x272e35, roughness: 0.5 }))
        const b2 = b1.clone()
        b2.rotation.z = Math.PI / 2
        const hub = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 8), strutMat)
        prop.add(b1, b2, hub)
        prop.position.set(sx, -3.0, -15.1)
        group.add(prop)
        props.push(prop)
        const blur = new THREE.Mesh(blurGeo, blurMat)
        blur.position.set(sx, -3.0, -15.25)
        group.add(blur)
    }

    // the winch hook — slice 2's tease, slung under the gondola nose
    const hookGroup = new THREE.Group()
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6),
        new THREE.MeshStandardMaterial({ color: 0x7d8890, roughness: 0.4, metalness: 0.6 }))
    cable.position.y = -1.3
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.08, 8, 16, Math.PI * 1.5),
        new THREE.MeshStandardMaterial({ color: 0x8b959d, roughness: 0.35, metalness: 0.7 }))
    hook.position.y = -2.75
    hookGroup.add(cable, hook)
    hookGroup.position.set(0, -8.0, 3.5)
    group.add(hookGroup)

    return { group, props, strobes, hook: hookGroup }
}

// — the live winch cable (slice 2) —
// A world-space rig: the cable stretches from the gondola's winch point to the
// hook — the sim owns where the hook is (`hookPos`) — and the hook rides at the
// cable's end. Hidden while stowed; the parked tease under the gondola covers
// that look. The cable is a unit cylinder pivoted at its TOP, so scaling.y is
// the length and one quaternion aims it; the hook copies the cable's rotation
// so it hangs in line with the rope however it swings.
export function buildWinchRig() {
    const group = new THREE.Group()
    const cableGeo = new THREE.CylinderGeometry(0.05, 0.05, 1, 6)
    cableGeo.translate(0, -0.5, 0) // top at the origin: scale.y = length, no offset math
    const cable = new THREE.Mesh(cableGeo,
        new THREE.MeshStandardMaterial({ color: 0x7d8890, roughness: 0.4, metalness: 0.6 }))
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.08, 8, 16, Math.PI * 1.5),
        new THREE.MeshStandardMaterial({ color: 0x8b959d, roughness: 0.35, metalness: 0.7 }))
    group.add(cable, hook)
    group.visible = false
    const DOWN = new THREE.Vector3(0, -1, 0)
    const dir = new THREE.Vector3()
    const nrm = new THREE.Vector3()
    // anchor + hook in world meters; the rig places itself at the anchor
    const setCable = (ax, ay, az, hx, hy, hz) => {
        group.position.set(ax, ay, az)
        dir.set(hx - ax, hy - ay, hz - az)
        const len = dir.length()
        if (len < 0.01) { cable.scale.y = 0.01; hook.position.set(0, -0.01, 0); return }
        cable.scale.y = len
        nrm.copy(dir).divideScalar(len)
        cable.quaternion.setFromUnitVectors(DOWN, nrm)
        hook.position.copy(dir)
        hook.quaternion.copy(cable.quaternion)
    }
    return { group, cable, hook, setCable }
}

// — the wrecks —

export function buildWreck(w, rustTex) {
    const group = new THREE.Group()
    // listed silhouettes lift out of the dark water: a faint warm emissive
    // floors them so the hull reads at 200–800 m, not just up close
    const hullMat = new THREE.MeshStandardMaterial({ map: rustTex, color: 0x9aa4ac, roughness: 0.9, emissive: 0x15181d, emissiveIntensity: 0.55 })
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x4a5560, roughness: 0.7, metalness: 0.3, emissive: 0x14181c, emissiveIntensity: 0.6 })
    const strobeMat = new THREE.MeshBasicMaterial({ color: PALETTE.strobe })
    // a bright core with an additive halo: visible far off, still blinks
    const haloMat = new THREE.MeshBasicMaterial({ color: PALETTE.strobe, transparent: true, opacity: 0.26, blending: THREE.AdditiveBlending, depthWrite: false })
    const strobeGeo = new THREE.SphereGeometry(1.05, 10, 10)
    const haloGeo = new THREE.SphereGeometry(3.4, 10, 10)
    let strobe = null

    const box = (gw, gh, gd, x, y, z, mat = hullMat) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(gw, gh, gd), mat)
        m.position.set(x, y, z)
        group.add(m)
        return m
    }

    if (w.kind === 0) {
        // cargo ship — listed, deckhouse aft, mast forward
        box(15, 6, 36, 0, -1.6, 0)
        box(6, 3, 8, 0, 2.6, -9, steelMat)
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 22 * w.mast, 8), steelMat)
        mast.position.set(0, 10.6 * w.mast, 5)
        mast.rotation.z = 0.16
        group.add(mast)
        box(4, 2.5, 8, -3.5, 2.4, 4, new THREE.MeshStandardMaterial({ color: 0x7a4a3a, roughness: 0.9 }))
        box(4, 2.5, 8, 3.5, 2.4, 12, new THREE.MeshStandardMaterial({ color: 0x3a5a7a, roughness: 0.9 }))
        strobe = new THREE.Group()
        strobe.add(new THREE.Mesh(strobeGeo, strobeMat), new THREE.Mesh(haloGeo, haloMat))
        strobe.position.set(-1.75, 21.2 * w.mast, 5)
    } else if (w.kind === 1) {
        // barge — wide, low, one crane arm
        box(20, 4, 30, 0, -1.2, 0)
        const crane = new THREE.Mesh(new THREE.BoxGeometry(0.9, 15.5, 0.9), steelMat)
        crane.position.set(4, 6.2, -4)
        crane.rotation.z = -0.5
        group.add(crane)
        box(5, 2.6, 6, -5, 1.4, 8, steelMat)
        strobe = new THREE.Group()
        strobe.add(new THREE.Mesh(strobeGeo, strobeMat), new THREE.Mesh(haloGeo, haloMat))
        strobe.position.set(7.7, 13.1, -4)
    } else {
        // broken in two — the sea took the middle
        box(14, 5, 18, 0, -1.8, -11)
        const bow = box(13, 5, 16, 1, -3.4, 12)
        bow.rotation.z = 0.42
        bow.rotation.x = -0.1
        const bent = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.35, 10, 8), steelMat)
        bent.position.set(0, 3.5, 0)
        bent.rotation.z = 0.9
        group.add(bent)
        strobe = new THREE.Group()
        strobe.add(new THREE.Mesh(strobeGeo, strobeMat), new THREE.Mesh(haloGeo, haloMat))
        strobe.position.set(0, 3.4, -11)
    }

    group.add(strobe)
    group.rotation.z = w.tilt * 0.5
    return { group, strobe }
}

// — the oil rigs (slice 3) —
// buildRig(rig, rustTex): a fixed jacket platform in the same waters as the
// wrecks. Four legs through the splash zone, a deck riding RIG_DECK above the
// local water (above every crest the storm can raise), a lattice derrick whose
// height varies per rig, a flare stack with a living flame, amber deck lamps —
// the rigs are the only other hearth-light on the sea — and a red crown beacon
// that blinks. Draw owns the juice: the flame flickers, the beacon blinks, and
// the halos (#6432) keep the rig legible at 200+ m in storm dark.
// the crown beacon wears the rig's TIER colour (slice 5): red → amber →
// green → blue. Slice 9 extends the ramp past four — tiers 5–8 wear their own
// colours (violet → magenta → lime → white-hot) and the ramp CYCLES past
// eight: no tier ever clamps onto another's colour, the old disease. Tiers
// 1–4 are shipped law and never move; the T# the board chip prints beside the
// colour is the authority — the colour is the rank flash.
export const TIER_BEACON = [
    0xff3b30, // T1 red — the original crown
    0xffb340, // T2 amber
    0x9dffb0, // T3 mint-green
    0x7fd7ff, // T4 sky
    0xc79bff, // T5 violet — the ramp turns elite
    0xff6ad5, // T6 magenta
    0xd8ff54, // T7 lime
    0xffffff, // T8 white-hot — the forge's own incandescent
]

// The crown law (slice 9): one pure function, both wearers. The crown beacon
// and the board's tier chip / progress bar read THIS, so they can never lie
// about each other — the old clamp lived twice and could have drifted.
// `(tier || 1)` guards the empty rig; past the ramp the colours cycle.
export function tierBeacon(tier) {
    return TIER_BEACON[((tier || 1) - 1) % TIER_BEACON.length]
}

// The flare law (QA polish, #6424): colour alone stops reading past ~100 m —
// the crowns are a few pixels and eight hues blur into "a light". Each tier
// now also wears its own blink CADENCE: the ramp climbs from a slow patient
// pulse (T1 keeps the shipped 2.0 s period / 0.14 s on — law, never moves) to
// a fast sharp strobe (T8), so an upgrade reads as rhythm at distance even
// when the hue cannot. Same cycling law as the colour: `(tier || 1)` guards
// the empty rig, past the ramp the cadences cycle. Pure — the draw loop reads
// it per frame; nothing here touches state.
export const TIER_FLARE = [
    { period: 2.00, on: 0.14 }, // T1 red — the shipped cadence, law
    { period: 1.80, on: 0.13 }, // T2 amber
    { period: 1.60, on: 0.13 }, // T3 mint-green
    { period: 1.45, on: 0.12 }, // T4 sky
    { period: 1.30, on: 0.12 }, // T5 violet — the ramp turns elite
    { period: 1.15, on: 0.11 }, // T6 magenta
    { period: 1.00, on: 0.11 }, // T7 lime
    { period: 0.85, on: 0.10 }, // T8 white-hot — the forge's own incandescent
]

export function tierFlare(tier) {
    return TIER_FLARE[((tier || 1) - 1) % TIER_FLARE.length]
}

// The jacket's four footprints — the legs' own x/z, reused by the waterline
// treatment below and by anything that must sample the local sea level per leg.
export const LEG_FOOTPRINTS = [[-7, -7], [7, -7], [-7, 7], [7, 7]]

export function buildRig(rig, rustTex, area = 1) {
    const group = new THREE.Group()
    // night legibility (#6432): in storm dark the bare jacket was a pure
    // silhouette past ~200 m — the wrecks already answer this with a faint
    // emissive floor + an additive halo, same answer here. The steel carries
    // a faint emissive floor so the jacket reads against the sky, and the
    // hearth lights wear halos (below) so the rig reads as a ring of light.
    const steelMat = new THREE.MeshStandardMaterial({ color: PALETTE.steel, roughness: 0.6, metalness: 0.4, emissive: 0x14181c, emissiveIntensity: 0.6 })
    const railMat = new THREE.MeshStandardMaterial({ color: 0x4a545c, roughness: 0.6, metalness: 0.5, emissive: 0x14181c, emissiveIntensity: 0.55 })
    const deckMat = new THREE.MeshStandardMaterial({ map: rustTex, color: 0x8a9299, roughness: 0.85, emissive: 0x15181d, emissiveIntensity: 0.55 })
    const D = RIG_DECK
    // one shared halo sphere, scaled per light — the wreck strobe's language
    const haloGeo = new THREE.SphereGeometry(1, 10, 10)

    // jacket: four legs from below the waterline up to the deck, two brace rings
    for (const [lx, lz] of LEG_FOOTPRINTS) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.95, D + 4, 8), steelMat)
        leg.position.set(lx, (D + 4) / 2 - 4, lz)
        group.add(leg)
    }

    // waterline treatment (QA polish, #6430): no foam ring, no spray, no
    // darkening where the legs meet the moving water — the legs simply plunged
    // into the sea. Pure presentation (no sim state): per leg, a flat foam
    // ring riding the local water, a dark wet collar hugging the leg at the
    // waterline, and a small additive spray puff above it. The draw loop rides
    // all three per frame at the leg's OWN footprint (seaHeight at x+lx, z+lz,
    // minus the group origin), so the treatment tracks the same swell the
    // group rides, one level down at each foot.
    const water = []
    const foamGeo = new THREE.RingGeometry(0.98, 1.6, 22)
    const collarGeo = new THREE.CylinderGeometry(0.99, 1.16, 1.15, 12)
    const puffGeo = new THREE.SphereGeometry(0.85, 10, 8)
    const collarMat = new THREE.MeshStandardMaterial({ color: 0x121b19, roughness: 0.28, metalness: 0.55 })
    for (let i = 0; i < LEG_FOOTPRINTS.length; i++) {
        const [lx, lz] = LEG_FOOTPRINTS[i]
        const foam = new THREE.Mesh(foamGeo, new THREE.MeshBasicMaterial({
            color: PALETTE.foam, transparent: true, opacity: 0.45,
            side: THREE.DoubleSide, depthWrite: false,
        }))
        foam.rotation.x = -Math.PI / 2
        foam.position.set(lx, 0, lz)
        group.add(foam)
        const collar = new THREE.Mesh(collarGeo, collarMat)
        collar.position.set(lx, 0, lz)
        group.add(collar)
        const puff = new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({
            color: PALETTE.foam, transparent: true, opacity: 0.2,
            blending: THREE.AdditiveBlending, depthWrite: false,
        }))
        puff.position.set(lx, 0, lz)
        puff.scale.set(1, 1.35, 1)
        group.add(puff)
        water.push({ lx, lz, phase: i * 1.7, foam, collar, puff })
    }
    for (const by of [1.5, D - 3.5]) {
        for (const [bx, bz, gw, gd] of [[0, -7, 14.6, 0.5], [0, 7, 14.6, 0.5], [-7, 0, 0.5, 14.6], [7, 0, 0.5, 14.6]]) {
            const brace = new THREE.Mesh(new THREE.BoxGeometry(gw, 0.5, gd), steelMat)
            brace.position.set(bx, by, bz)
            group.add(brace)
        }
    }

    // deck slab + railings — the catch surface (the sim owns where)
    const deck = new THREE.Mesh(new THREE.BoxGeometry(18, 1.2, 18), deckMat)
    deck.position.y = D - 0.6
    group.add(deck)
    for (const [rx, rz, gw, gd] of [[0, -8.7, 18, 0.18], [0, 8.7, 18, 0.18], [-8.7, 0, 0.18, 18], [8.7, 0, 0.18, 18]]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(gw, 1.1, gd), railMat)
        rail.position.set(rx, D + 0.55, rz)
        group.add(rail)
    }

    // derrick: a tapered tower (square-section, lattice-ish), height rides the rig
    const dH = 15 * rig.derrick
    const derrick = new THREE.Group()
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.7, dH, 4), steelMat)
    mast.position.y = dH / 2
    derrick.add(mast)
    for (let i = 1; i <= 3; i++) {
        const w = 3.4 - i * 0.7
        const ring = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, w), railMat)
        ring.position.y = (dH / 4) * i
        derrick.add(ring)
    }
    derrick.position.set(-5, D, -5)
    group.add(derrick)

    // flare stack + the living flame (draw flickers it)
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.5, 11, 8), steelMat)
    stack.position.set(6.5, D + 5.5, 6.5)
    group.add(stack)
    const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.7, 2.2, 8),
        new THREE.MeshBasicMaterial({
            color: 0xffa040, transparent: true, opacity: 0.9,
            blending: THREE.AdditiveBlending, depthWrite: false,
        }))
    flame.position.set(6.5, D + 12.2, 6.5)
    group.add(flame)
    // the flame's glow — draw flickers its opacity with the flame itself, so
    // the hearth reads at range instead of vanishing to a sub-pixel cone
    const flameHalo = new THREE.Mesh(haloGeo, new THREE.MeshBasicMaterial({
        color: 0xffa040, transparent: true, opacity: 0.3,
        blending: THREE.AdditiveBlending, depthWrite: false,
    }))
    flameHalo.scale.setScalar(2.2)
    flameHalo.position.copy(flame.position)
    group.add(flameHalo)

    // amber deck lamps at the corners — each wears a small additive bloom so
    // the four hearths read at range (steady: the lamps don't flicker)
    const lampGeo = new THREE.SphereGeometry(0.3, 8, 8)
    const lampMat = new THREE.MeshBasicMaterial({ color: PALETTE.windows })
    const lampHaloMat = new THREE.MeshBasicMaterial({
        color: PALETTE.windows, transparent: true, opacity: 0.2,
        blending: THREE.AdditiveBlending, depthWrite: false,
    })
    for (const [lx, lz] of [[-8, -8], [8, -8], [-8, 8], [8, 8]]) {
        const lamp = new THREE.Mesh(lampGeo, lampMat)
        lamp.position.set(lx, D + 1.2, lz)
        group.add(lamp)
        const halo = new THREE.Mesh(haloGeo, lampHaloMat)
        halo.scale.setScalar(1.1)
        halo.position.copy(lamp.position)
        group.add(halo)
    }

    // crown beacon — blinking on the derrick top. It wears the rig's TIER
    // colour from the crown law (slice 9: the full ramp, no clamp) AND the
    // tier's own flare cadence (QA polish, #6424 — the draw loop reads
    // tierFlare) — rebuildRigs on delivery makes the upgrade visible on the
    // steel: new colour, new rhythm. The core is grown from the slice-9 0.35
    // so the flash reads past ~100 m, not just up close.
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 10),
        new THREE.MeshBasicMaterial({ color: tierBeacon(rig.tier) }))
    beacon.position.set(-5, D + dH + 0.5, -5)
    group.add(beacon)
    // the beacon's halo (#6432) waits between blinks: the core still blinks
    // on its duty, but the halo keeps the tier colour alive in the dark so
    // the rig's position reads at range between flashes. A SIBLING, not a
    // child — the core's visible-toggle must not take the halo down with it.
    // Draw swells it when the core fires.
    const beaconHalo = new THREE.Mesh(haloGeo, new THREE.MeshBasicMaterial({
        color: tierBeacon(rig.tier), transparent: true, opacity: 0.16,
        blending: THREE.AdditiveBlending, depthWrite: false,
    }))
    beaconHalo.scale.setScalar(2.8)
    beaconHalo.position.copy(beacon.position)
    group.add(beaconHalo)
    // deck spill (QA polish, #6424): the issue's third leg — "colour spill on
    // the deck". A flat additive disc of the tier colour under the derrick
    // foot: when the crown fires, the flash lands on the deck around it, so
    // the tier's light reads at distance as a pool, not just a pixel. Same
    // additive language as the halos; draw swells it with the blink.
    const beaconSpill = new THREE.Mesh(
        new THREE.CircleGeometry(4.5, 28),
        new THREE.MeshBasicMaterial({
            color: tierBeacon(rig.tier), transparent: true, opacity: 0.08,
            blending: THREE.AdditiveBlending, depthWrite: false,
        }))
    beaconSpill.rotation.x = -Math.PI / 2
    beaconSpill.position.set(-5, D + 0.07, -5)
    group.add(beaconSpill)

    // slice 8: the contract board — the rig's task, painted on steel at the
    // south rail. buildBoard owns the paint; the draw loop yaws it to the
    // pilot and repaints it when contractBoard's read moves. The pay line
    // (#6393 gap 4) rides the current area — the rebuild passes it in.
    const board = buildBoard(rig, area)
    board.group.position.set(0, D, 6.5)
    group.add(board.group)

    return { group, flame, beacon, beaconHalo, beaconSpill, flameHalo, board, water }
}

// — the contract board (slice 8) —
// buildBoard(rig, area): two posts and a slatted panel at the deck's south
// rail — the crew's task board, diegetic steel, not a HUD. The canvas wears
// the contract law's read: CONTRACT header, the tier chip in its beacon
// colour, the big done/len, the progress bar and the pay line (#6393 gap 4)
// — what each drop and the filled contract pay, keyed to tier and area off
// the sim's own rate card. Self-lit (MeshBasicMaterial) like the deck lamps
// and the crown beacon — the board reads at night and in the storm. The
// weathering is seeded: every repaint is the same board.
// redraw(read, area) repaints in place; the mirror in index.jsx calls it
// exactly when contractBoard's read moves (boardDirty), passing the current
// area so the rate card never goes stale (a clear rebuilds the board anyway).
export function buildBoard(rig, area = 1) {
    const group = new THREE.Group()
    const postMat = new THREE.MeshStandardMaterial({ color: 0x4a545c, roughness: 0.6, metalness: 0.5 })
    for (const px of [-3.1, 3.1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 3.6, 6), postMat)
        post.position.set(px, 1.8, 0)
        group.add(post)
    }
    const read0 = contractBoard(rig)
    if (typeof document === 'undefined') {
        // Node (skyhookcheck): no canvas here — the steel still builds, the
        // paint is stubbed. The board's LAWS are pinned in sim.js (§12);
        // the canvas is presentation and browser-only.
        return { group, read: read0, area, redraw(read) { this.read = read } }
    }
    const canvas = document.createElement('canvas')
    canvas.width = 1024; canvas.height = 512
    const ctx = canvas.getContext('2d')
    const tex = new THREE.CanvasTexture(canvas)
    tex.anisotropy = 4
    tex.colorSpace = THREE.SRGBColorSpace   // painted board, not data (see canvasTex)
    // 2x resolution: the plate is a fixed 6.8m x 3.2m world surface — a 512x256
    // canvas left the glyphs blurred at 26m+. Sharper, not bigger: the panel
    // stays 6.8m x 3.2m; the glyphs just stop smearing.
    paintBoard(ctx, 1024, 512, read0, area)
    const faceMat = new THREE.MeshBasicMaterial({ map: tex })
    const plateMat = new THREE.MeshStandardMaterial({ color: 0x39414a, roughness: 0.7, metalness: 0.4 })
    // box material order: +x, −x, +y, −y, +z (the painted face), −z (dark back)
    const panel = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.2, 0.22),
        [plateMat, plateMat, plateMat, plateMat, faceMat, plateMat])
    panel.position.y = 3.6 + 1.7
    group.add(panel)
    return {
        group,
        read: read0,
        area,
        redraw(read, area = this.area) {
            paintBoard(ctx, 1024, 512, read, area)
            tex.needsUpdate = true
            this.read = read
            this.area = area
        },
    }
}

// The board's paint: steel plate, rust blotches, a riveted frame, the header,
// the tier chip in its beacon colour, the big count, the progress bar and the
// pay line. Seeded weathering (0x8A0D) — the plate never shimmers between repaints.
function paintBoard(g, w, h, read, area = 1) {
    const rng = mulberry32(0x8A0D)
    const grad = g.createLinearGradient(0, 0, 0, h)
    grad.addColorStop(0, '#2b333b')
    grad.addColorStop(1, '#1c2229')
    g.fillStyle = grad
    g.fillRect(0, 0, w, h)
    // rust blotches — few, like the jacket's
    for (let i = 0; i < 9; i++) {
        const x = rng() * w, y = rng() * h, r = 32 + rng() * 92
        const rg = g.createRadialGradient(x, y, 4, x, y, r)
        rg.addColorStop(0, `rgba(110,70,48,${0.10 + rng() * 0.13})`)
        rg.addColorStop(1, 'rgba(110,70,48,0)')
        g.fillStyle = rg
        g.fillRect(x - r, y - r, r * 2, r * 2)
    }
    // riveted frame
    g.strokeStyle = 'rgba(96,106,116,0.9)'
    g.lineWidth = 12
    g.strokeRect(14, 14, w - 28, h - 28)
    g.fillStyle = 'rgba(126,136,146,0.85)'
    for (const [rx, ry] of [[44, 44], [w - 44, 44], [44, h - 44], [w - 44, h - 44]]) {
        g.beginPath(); g.arc(rx, ry, 10, 0, Math.PI * 2); g.fill()
    }
    // the chip and the bar wear the crown law — the same function as the beacon
    const tierColor = '#' + tierBeacon(read.tier).toString(16).padStart(6, '0')
    // header — the board's name, stencil-wide
    g.fillStyle = '#aebbc6'
    g.font = 'bold 60px monospace'
    g.textBaseline = 'alphabetic'
    g.textAlign = 'left'
    g.fillText('C O N T R A C T', 72, 124)
    // tier chip — the beacon's colour, right of the header
    g.fillStyle = tierColor
    g.fillRect(w - 316, 68, 64, 64)
    g.strokeStyle = 'rgba(20,24,28,0.8)'
    g.lineWidth = 6
    g.strokeRect(w - 316, 68, 64, 64)
    g.fillStyle = '#e8f0f4'
    g.font = 'bold 60px monospace'
    g.fillText(`T${read.tier}`, w - 228, 122)
    // the big count — deliveries logged on this contract
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = 'bold 172px monospace'
    g.fillStyle = '#e8f0f4'
    g.fillText(`${read.done}/${read.len}`, w / 2, 264)
    // the progress bar — filled in the tier colour, one tick per delivery
    const bx = 80, bw = w - 160, by = 392, bh = 52
    g.fillStyle = '#141a20'
    g.fillRect(bx, by, bw, bh)
    const frac = read.len > 0 ? read.done / read.len : 0
    if (frac > 0) {
        g.fillStyle = tierColor
        g.fillRect(bx + 6, by + 6, (bw - 12) * frac, bh - 12)
    }
    g.strokeStyle = 'rgba(96,106,116,0.9)'
    g.lineWidth = 6
    g.strokeRect(bx, by, bw, bh)
    g.strokeStyle = 'rgba(20,24,28,0.55)'
    g.lineWidth = 4
    for (let i = 1; i < read.len; i++) {
        const tx = bx + (bw * i) / read.len
        g.beginPath(); g.moveTo(tx, by + 6); g.lineTo(tx, by + bh - 6); g.stroke()
    }
    // the pay line (#6393 gap 4) — what this rig actually pays: each drop and
    // the filled contract, keyed to tier and area off the sim's own rate card
    // (rigPay/quotaPay, pinned against the deliver/quota events in §12). The
    // economy behind the ramp, legible before the pilot commits a load.
    g.textAlign = 'center'
    g.textBaseline = 'alphabetic'
    g.font = 'bold 42px monospace'
    g.fillStyle = '#8fa2b0'
    g.fillText(`EACH DROP ${rigPay(read.tier, area)}  ·  FULL +${quotaPay(area)}`, w / 2, 486)
    g.textAlign = 'left'
    g.textBaseline = 'alphabetic'
}

// — the sea —

// buildSeaMesh(sea): the water. The vertex shader carries SEA_GLSL verbatim
// (sea.js owns the formula; skyhookcheck pins this source against it), and
// the fragment mirrors the sky gradient off every swell face, adds trough/
// crest relief, a two-lobe moon glitter and swell-aligned crest foam.
export function buildSeaMesh(sea) {
    const uniforms = THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
            uTime: { value: 0 },
            uStorm: { value: 0 },
            uDir: { value: sea.comps.map((c) => new THREE.Vector2(Math.cos(c.dir), Math.sin(c.dir))) },
            uAmp: { value: sea.comps.map((c) => c.amp) },
            uLen: { value: sea.comps.map((c) => c.len) },
            uSpd: { value: sea.comps.map((c) => c.speed) },
            uPh: { value: sea.comps.map((c) => c.phase) },
            uDeep: { value: new THREE.Color(PALETTE.deep) },
            uShallow: { value: new THREE.Color(PALETTE.shallow) },
            uFoam: { value: new THREE.Color(PALETTE.foam) },
            uSky: { value: new THREE.Color(PALETTE.skyHorizon) },
            uSkyZen: { value: new THREE.Color(PALETTE.skyZenith) },
            uSwell: { value: new THREE.Vector2(Math.cos(sea.comps[0].dir), Math.sin(sea.comps[0].dir)) },
            uMoon: { value: new THREE.Color(PALETTE.moon) },
            uMoonDir: { value: MOON_DIR.clone() },
            uFoamLo: { value: 0.55 },
            uFoamHi: { value: 0.9 },
            uAmpMax: { value: 1 },
        },
    ])

    const mat = new THREE.ShaderMaterial({
        uniforms,
        fog: true,
        vertexShader: `
            uniform float uTime;
            uniform float uStorm;
            uniform vec2 uDir[${SEA_COMPS}];
            uniform float uAmp[${SEA_COMPS}];
            uniform float uLen[${SEA_COMPS}];
            uniform float uSpd[${SEA_COMPS}];
            uniform float uPh[${SEA_COMPS}];
            varying vec3 vWorld;
            varying vec3 vNormal;
            #include <fog_pars_vertex>
            ${SEA_GLSL}
            void main() {
                vec4 wp = modelMatrix * vec4(position, 1.0);
                float h = seaHeight(wp.xz, uTime, uStorm);
                float e = 0.75;
                float hx = seaHeight(wp.xz + vec2(e, 0.0), uTime, uStorm);
                float hz = seaHeight(wp.xz + vec2(0.0, e), uTime, uStorm);
                wp.y += h;
                vNormal = normalize(vec3(-(hx - h) / e, 1.0, -(hz - h) / e));
                vWorld = wp.xyz;
                vec4 mvPosition = viewMatrix * wp;
                gl_Position = projectionMatrix * mvPosition;
                #include <fog_vertex>
            }
        `,
        fragmentShader: `
            uniform vec3 uDeep;
            uniform vec3 uShallow;
            uniform vec3 uFoam;
            uniform vec3 uSky;
            uniform vec3 uSkyZen;
            uniform vec2 uSwell;
            uniform vec3 uMoon;
            uniform vec3 uMoonDir;
            uniform float uFoamLo;
            uniform float uFoamHi;
            uniform float uAmpMax;
            varying vec3 vWorld;
            varying vec3 vNormal;
            #include <fog_pars_fragment>
            uniform float uTime;
            uniform float uStorm;
            uniform vec2 uDir[${SEA_COMPS}];
            uniform float uAmp[${SEA_COMPS}];
            uniform float uLen[${SEA_COMPS}];
            uniform float uSpd[${SEA_COMPS}];
            uniform float uPh[${SEA_COMPS}];
            ${SEA_GLSL}
            float hash21(vec2 p) {
                p = fract(p * vec2(123.34, 456.21));
                p += dot(p, p + 45.32);
                return fract(p.x * p.y);
            }
            // smooth value noise — a per-cell hash turned the foam mask into a
            // checkerboard quilt (#6166 art pass).
            float vnoise(vec2 p) {
                vec2 i = floor(p);
                vec2 f = fract(p);
                f = f * f * (3.0 - 2.0 * f);
                float a = hash21(i);
                float b = hash21(i + vec2(1.0, 0.0));
                float c = hash21(i + vec2(0.0, 1.0));
                float d = hash21(i + vec2(1.0, 1.0));
                return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
            }
            void main() {
                vec3 n = normalize(vNormal);
                vec3 v = normalize(cameraPosition - vWorld);
                // Detail chop (#11906 art pass): the calm seed's swell is a
                // degree of slope, and the frame read as a flat dark slab —
                // no banding, no moon path under it. Two octaves of value-noise
                // slope, stretched along the primary swell (the foam's windrow
                // axis) and drifting at its phase velocity, give every face a
                // tilt of its own: the sky-band relief and the glitter path
                // reach still water too. Fades out past ~350 m so the far
                // water stays smooth under the fog. Fragment-only — the sea law
                // (vertex displacement, the sim's seaHeight) is untouched.
                float dDist = length(cameraPosition - vWorld);
                float dFade = 1.0 - smoothstep(100.0, 350.0, dDist);
                vec2 dPerp = vec2(-uSwell.y, uSwell.x);
                float dPhase = uSpd[0] * (0.7 + 0.6 * uStorm) * uLen[0] / 6.283185307179586;
                vec2 dAx = vec2(dot(vWorld.xz, uSwell), dot(vWorld.xz, dPerp));
                dAx.x += uTime * dPhase;
                float dE = 0.05;
                vec2 dA = vec2(0.16, 0.62);
                vec2 dC = vec2(0.5, 1.5);
                float a0 = vnoise(dAx * dA);
                float aX = vnoise((dAx + vec2(dE, 0.0)) * dA);
                float aZ = vnoise((dAx + vec2(0.0, dE)) * dA);
                float c0 = vnoise(dAx * dC + 17.3);
                float cX = vnoise((dAx + vec2(dE, 0.0)) * dC + 17.3);
                float cZ = vnoise((dAx + vec2(0.0, dE)) * dC + 17.3);
                vec2 dGrad = uSwell * ((aX - a0) / dE * dA.x + (cX - c0) / dE * dC.x * 0.4)
                           + dPerp * ((aZ - a0) / dE * dA.y + (cZ - c0) / dE * dC.y * 0.4);
                // (#13365 art pass) the tilt was too weak to show: at play
                // altitude the swell faces barely differed in sky-mirror value,
                // so the water read as one flat slate slab. Stronger chop tilt
                // lets the mirror bands and the glitter reach more faces.
                n = normalize(n + vec3(-dGrad.x, 0.0, -dGrad.y) * (0.34 * dFade));
                // the crest re-evaluated PER FRAGMENT: the vertex-interpolated
                // one quantised the foam mask onto the 10 m mesh triangles and
                // the storm sea read as a blocky quilt (#6166 art pass).
                float fh = seaHeight(vWorld.xz, uTime, uStorm);
                // normalised by the storm's current amplitude: foam rides the
                // crest tops at every rung of the ladder instead of clipping
                // half the sea at the top rung.
                float cn = fh / max(0.001, uAmpMax);
                // The night sea reads by MIRRORING the sky (#8307 gap 3): every
                // swell face tilts and samples its own band of the sky gradient,
                // so the swell shows as light-and-dark bands instead of a black
                // void with foam freckles dropped on it.
                vec3 r = reflect(-v, n);
                float ry = clamp(r.y, 0.0, 1.0);
                vec3 skyRefl = mix(uSky, uSkyZen, ry * ry);
                float fr = pow(1.0 - max(dot(n, v), 0.0), 3.0);
                // body water: troughs sink darker, crests lift, moon-side faces
                // catch more — the three together give the swell its relief
                vec3 base = mix(uDeep, uShallow, clamp(cn * 0.5 + 0.5, 0.0, 1.0));
                base *= 0.72 + 0.28 * smoothstep(-0.8, 0.8, cn);
                float diff = max(dot(n, uMoonDir), 0.0);
                vec3 col = base * (0.5 + 0.5 * diff);
                // a standing sky ambient under the fresnel mix: at steep view
                // angles the fresnel term vanishes and body colour alone is a
                // black void, but the reflected sky still varies with swell tilt
                // (flat water mirrors the dark zenith, tilted faces the brighter
                // horizon band), so the ambient keeps the relief reading under
                // the ship. Under the mix, so grazing angles stay pure sky.
                col += skyRefl * 0.3;
                col = mix(col, skyRefl, clamp(fr * 0.9, 0.0, 0.9));
                // moon glitter: a tight core plus a wide sheen lobe, so the
                // swell faces toward the moon's azimuth carry a path, not a
                // pinhole
                vec3 hf = normalize(uMoonDir + v);
                float ndh = max(dot(n, hf), 0.0);
                // (#13365 art pass) a third, broad lobe: with the moon's azimuth
                // out of frame the two tight lobes gave the water zero specular
                // response and the sea went matte. The wide lobe keeps moon-side
                // faces breathing even when the disc is off-screen.
                col += uMoon * (pow(ndh, 45.0) * 0.9 + pow(ndh, 10.0) * 0.16
                              + pow(ndh, 3.0) * 0.05);
                // foam: crest caps stretched ALONG the main swell — windrows,
                // not snow. Cross-swell frequency is high, along-swell low.
                vec2 q = vec2(dot(vWorld.xz, uSwell), dot(vWorld.xz, vec2(-uSwell.y, uSwell.x)));
                // (#13365 art pass) windrows, not confetti: longer along-swell
                // cells and a louder noise term break the mask into streaks that
                // follow the crest, and the foam takes the light it sits in
                // (moon diffuse + a touch of the sky it mirrors) instead of
                // landing as pasted white at 0.8.
                float nz = vnoise(vec2(q.x * 0.13, q.y * 2.2));
                float foam = smoothstep(uFoamLo, uFoamHi, cn + (nz - 0.5) * 0.45)
                           * (0.3 + 0.7 * uStorm);
                vec3 foamCol = uFoam * (0.62 + 0.38 * diff) + skyRefl * 0.18;
                col = mix(col, foamCol, foam * 0.66);
                gl_FragColor = vec4(col, 1.0);
                #include <fog_fragment>
                // (#13368 gap 1) horizon seam: the sea mesh ends 1000 m out
                // while the fog far plane sits at 1250, so the last water only
                // reaches ~75% fog and the foam/glitter light left on it
                // encoded to a hard bright band (~#65727D) against the dark
                // scud the sky actually paints at y=0 (~#172029 — the sky
                // shader writes raw values, the sea rides the sRGB chunk).
                // A distance haze takes the far water to the measured sky
                // horizon colour (linear 0.0085/0.0144/0.0222 encodes to
                // 23/32/41) so the two meet continuously. Fragment-only: the
                // sea law (SEA_GLSL swell, vertex displacement, sim
                // seaHeight) is untouched, and rigs/wrecks keep their fog
                // fade — no global fog recolour.
                float hz = smoothstep(500.0, 980.0, dDist);
                gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.0085, 0.0144, 0.0222), hz);
                // The sea writes its own colour (ShaderMaterial, no built-in
                // output chunk): without this the linear palette values land in
                // the 8-bit buffer raw and the whole water reads as a black
                // void (#8307 gap 3 — deep 0x081c28 is 0.002..0.02 in linear).
                #include <colorspace_fragment>
            }
        `,
    })

    const geo = new THREE.PlaneGeometry(2000, 2000, 200, 200)
    geo.rotateX(-Math.PI / 2)
    const mesh = new THREE.Mesh(geo, mat)
    mesh.frustumCulled = false
    return { mesh, uniforms }
}

// — the sky —

export function buildSky() {
    const uniforms = {
        uZenith: { value: new THREE.Color(PALETTE.skyZenith) },
        uHorizon: { value: new THREE.Color(PALETTE.skyHorizon) },
        uFlash: { value: 0 },
        uMoonDir: { value: MOON_DIR.clone() },
        uMoonDim: { value: 0 },   // slice 7: 0..MOON_DIM_MAX — the systems' shadow on the moon
        // #11909 gap 2: the deck clock and its wind. The drift is presentation
        // only (the sim owns the real wind law); one direction, two speeds —
        // the high deck and the scud band must not slide in lockstep.
        uTime: { value: 0 },
        uDrift: { value: new THREE.Vector2(0.034, 0.017) },
    }
    const mat = new THREE.ShaderMaterial({
        uniforms,
        side: THREE.BackSide,
        fog: false,
        depthWrite: false,
        vertexShader: `
            varying vec3 vDir;
            void main() {
                vDir = position;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform vec3 uZenith;
            uniform vec3 uHorizon;
            uniform float uFlash;
            uniform vec3 uMoonDir;
            uniform float uMoonDim;
            uniform float uTime;
            uniform vec2 uDrift;
            varying vec3 vDir;

            float hash13(vec3 p) {
                p = fract(p * 0.1031);
                p += dot(p, p.zyx + 31.32);
                return fract((p.x + p.y) * p.z);
            }

            // — the deck (#11909 gap 2): cloud mass in the sky band —
            // The chase cam tops out ~4° above horizontal, so the play frame
            // shows only grazing rays — and a plane projected onto those rays
            // smears: the footprint per pixel runs tens of metres horizontally
            // against a fraction of a metre vertically (verified by debug
            // shot: streaks and columns, never lobes). The band is painted in
            // AZIMUTH space instead, the way skyboxes do: features sized in
            // degrees, a bank silhouette with a lobed top edge stacking on
            // the horizon glow, and an overhead overcast sheet with breaks
            // above it. No projection, no aliasing, and the drift is honest
            // wind sliding the silhouettes sideways.
            float hash12(vec2 p) {
                vec3 p3 = fract(vec3(p.xyx) * 0.1031);
                p3 += dot(p3, p3.yzx + 33.33);
                return fract((p3.x + p3.y) * p3.z);
            }
            float vnoise(vec2 p) {
                vec2 i = floor(p);
                vec2 f = fract(p);
                f = f * f * (3.0 - 2.0 * f);
                return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x),
                           mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y);
            }
            float fbm2(vec2 p) {
                float s = 0.0;
                float a = 0.55;
                for (int i = 0; i < 4; i++) {
                    s += a * vnoise(p);
                    p = p * 2.17 + 19.19;
                    a *= 0.5;
                }
                return s;
            }

            void main() {
                vec3 d = normalize(vDir);
                float y = clamp(d.y, 0.0, 1.0);
                vec3 col = mix(uHorizon, uZenith, pow(y, 0.55));
                // storm glow hugging the horizon so the sea line reads
                col += vec3(0.09, 0.12, 0.15) * exp(-y * 7.0);

                // sparse stars, overhead only, thinned toward the horizon
                vec3 sp = d * 90.0;
                vec3 cell = floor(sp);
                float h = hash13(cell);
                vec3 jitter = vec3(hash13(cell + 1.7), hash13(cell + 3.1), hash13(cell + 5.3)) - 0.5;
                float dd = length(fract(sp) - 0.5 - jitter * 0.6);
                float star = step(0.993, h);
                star *= 1.0 - smoothstep(0.05, 0.28, dd);
                star *= smoothstep(0.05, 0.30, y);
                col += star * vec3(0.70, 0.80, 0.90) * 0.8;

                // the moon that drives the water light: a small disc + halo.
                // Slice 7: the systems' shadow dims it — a shred always stays
                // (uMoonDim caps at MOON_DIM_MAX, so this floor never hits 0).
                float md = dot(d, normalize(uMoonDir));
                float mc = clamp(md, 0.0, 1.0);
                float disc = smoothstep(0.99940, 0.99980, md);
                float halo = pow(mc, 220.0) * 0.55 + pow(mc, 36.0) * 0.10;
                col += vec3(0.78, 0.85, 0.92) * (disc * 1.25 + halo) * (1.0 - uMoonDim * 0.9);

                // — the deck mass (#11909 gap 2) —
                // Two silhouettes in azimuth space: the horizon bank (a torn
                // top edge at 2..6° elevation, stacked dark against the glow)
                // and the overhead overcast sheet above it (breaks let the
                // stars and the moon back through). Mixed over both so an
                // overcast hides them; lit on the moon side and rimmed silver
                // on the torn edge under the same moonDim law as the cell
                // masses; the flash catches the deck from below like the real
                // one. The drift slides the silhouettes with the wind.
                vec3 moonN = normalize(uMoonDir);
                float mside = dot(d, moonN) * 0.5 + 0.5;
                float dimK = 1.0 - uMoonDim * 0.9;
                vec3 moonC = vec3(0.78, 0.85, 0.92);
                float wx = uDrift.x * uTime;
                float wy = uDrift.y * uTime;
                float az = atan(d.x, d.z);

                // the bank: lobed top edge, torn interior
                float bankTop = 0.030 + 0.080 * fbm2(vec2(az * 2.1 + wx * 2.2, 3.7));
                float bankShape = smoothstep(bankTop, bankTop * 0.22, d.y);
                float bankTex = fbm2(vec2(az * 4.2 + wx * 3.1, d.y * 6.0 + wy * 2.0));
                float bankD = bankShape * (0.30 + 0.70 * smoothstep(0.32, 0.80, bankTex));

                // the sheet: an overcast ceiling with breaks, fading in above
                // the bank so the two read as one weather system
                float sheetBrk = smoothstep(0.40, 0.80, fbm2(vec2(az * 1.15 + wx * 0.9, d.y * 2.4 + wy * 0.7)));
                float sheetD = smoothstep(0.050, 0.150, d.y) * sheetBrk * 0.55;

                float bA = bankD * 0.82;
                float sA = sheetD;
                // bank: a dark silhouette against the glow; sheet: a grey-blue
                // a step above the zenith so the ceiling reads as mass
                vec3 bankCol = vec3(0.070, 0.096, 0.122);
                vec3 sheetCol = vec3(0.098, 0.130, 0.160);
                col = mix(col, sheetCol * (0.72 + 0.55 * mside), sA);
                float sFr = sA * (1.0 - sA) * 4.0;
                col += moonC * (sFr * 0.16 * mside * mside) * dimK;
                col = mix(col, bankCol * (0.70 + 0.60 * mside), bA);
                float bFr = bA * (1.0 - bA) * 4.0;
                col += moonC * (bFr * 0.26 * mside * mside) * dimK;
                col += uFlash * vec3(0.5, 0.58, 0.68) * (bA + sA) * 0.7;

                col += uFlash * vec3(0.5, 0.58, 0.68) * (0.35 + 0.65 * (1.0 - y));
                gl_FragColor = vec4(col, 1.0);
            }
        `,
    })
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(2800, 32, 16), mat)
    mesh.frustumCulled = false
    return { mesh, uniforms }
}
