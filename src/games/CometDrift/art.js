// COMET DRIFT GP — runtime art, v2 (#435 polish): SUNSET GULCH as a CANYON,
// not a racetrack. Layered sedimentary strata on the walls, a worn sandstone
// rim instead of painted kerbs, worn wheel grooves in the asphalt, flat-topped
// mesas on the dusk horizon, and exposed-wheel dune buggies instead of winged
// karts. Every colour is a NAMED role (never a literal at the call site) so
// cometcheck can pin the look in one line. No assets; all synthesized.
//
// Node-safe on import: nothing touches `document` until a paint function is
// CALLED, so the harness can grade PALETTE / MESA_* / KART / LIVERY without
// a DOM.

import { TRACK, TX, TEX, ROAD_R, KERB_R, WALL_R, bankAt, wallLatAt } from './track.js'

export const PALETTE = {
    // the dusk sky, top to horizon: plum to ember
    skyTop:    '#1d1230',
    skyMid:    '#7c2f4a',
    skyLow:    '#ff7a30',
    sun:       '#ffe070',
    sunGlow:   '#ff8c30',
    glint:     '#f2b890',
    // flat-topped mesas: far band hazier and higher-pitched, near dark plum
    mesaFar:   '#6b3b52',
    mesaNear:  '#331b32',
    // the canyon wall, foot (road-side shadow) to lit rim, in strata
    rockShadow:'#40201a',
    rockDark:  '#5a2a20',
    rockMid:   '#7c3e2c',
    rockLight: '#a45838',
    rimLit:    '#d09050',
    // #2395 item 3: the crest line carries its own sun-line, a shade hotter
    // than the top stratum — Sunset Gulch's is ember-gold over the rim.
    crest:     '#e8ac68',
    crack:     '#33160f',
    // the sand apron between asphalt and cliff: lit near the road, shaded at
    // the wall foot, with grain and scattered pebbles
    apron:     '#d8a068',
    apronMid:  '#c08850',
    apronShade:'#9a6438',
    grain:     '#b87c44',
    pebble:    '#805632',
    // the Gulch's worn toll-road: plum-slate asphalt, darker wheel grooves,
    // a crumbled sandstone edge where the asphalt meets the sand
    road:      '#3a3244',
    roadPatch: '#322a3c',
    groove:    '#241e2c',
    sandEdge:  '#c8a878',
    // start line: bone over charcoal, set into the asphalt
    bone:      '#ece0cc',
    coal:      '#241c20',
    // trackside flora and hoodoos
    cactus:    '#2a6830',
    cactusLt:  '#3c8040',
    hoodoo:    '#96604a',
    hoodooCap: '#6a4030',
    // #502 item 3: the Bus Stop braking-complex paint (Sandbank only — the
    // cue is drawn where TRACK.brakeCue says): concrete run-off + tire bars
    concrete:  '#8e8488',
    barRed:    '#b02818',
    barWhite:  '#e8e0d0',
    // buggies' shared structure
    wheel:     '#141016',
    wheelLug:  '#9a929c',
    outline:   '#100c12',
    cage:      '#2c2430',
    engine:    '#585060',
    suit:      '#e8dcc4',
}

// #493 course pack: the same canyon pipeline under other skies. SUNDBANK runs
// at NOON — blue-white sky, pale sand, bright strata, grey-slate asphalt; the
// named roles stay the same so cometcheck pins every course variant with the
// same lines (road still slate, strata still brighten foot-to-rim).
export const PALETTES = {
    dusk: PALETTE,
    noon: {
        skyTop:    '#1e4c8c',
        skyMid:    '#5c94cc',
        skyLow:    '#a8d0e8',
        sun:       '#fffce0',
        sunGlow:   '#f8e0a0',
        glint:     '#e8f0f8',
        mesaFar:   '#8a7080',
        mesaNear:  '#5c4650',
        rockShadow:'#6a3826',
        rockDark:  '#8a4c30',
        rockMid:   '#b06840',
        rockLight: '#d08c58',
        rimLit:    '#f0c080',
        // #2395 item 3: noon's crest is white-hot gold, sandier than the rim
        crest:     '#ffe0a8',
        crack:     '#4a2416',
        apron:     '#e8c088',
        apronMid:  '#d8a868',
        apronShade:'#b88850',
        grain:     '#c89858',
        pebble:    '#9a6c40',
        road:      '#4a4a52',
        roadPatch: '#42424c',
        groove:    '#34343e',
        sandEdge:  '#e0c090',
        bone:      '#f4ecd8',
        coal:      '#2c2428',
        cactus:    '#347838',
        cactusLt:  '#48904c',
        hoodoo:    '#b07858',
        hoodooCap: '#805038',
        concrete:  '#c8c2b8',
        barRed:    '#d82c1c',
        barWhite:  '#f6f2e6',
        wheel:     '#141016',
        wheelLug:  '#9a929c',
        outline:   '#100c12',
        cage:      '#2c2430',
        engine:    '#585060',
        suit:      '#e8dcc4',
    },
    // CORKSCOMB DUNES at DAWN (#493 course 2): indigo-to-amber first light,
    // rose-lit strata with long shadows, cool grey-slate asphalt still wet-
    // dark. Same named roles so the look-pins grade it like every sibling.
    dawn: {
        skyTop:    '#221a3e',
        skyMid:    '#8c4a68',
        skyLow:    '#ffb070',
        sun:       '#fff0c0',
        sunGlow:   '#ff9848',
        glint:     '#f8d0a8',
        mesaFar:   '#7a4c60',
        mesaNear:  '#3e2438',
        rockShadow:'#46221c',
        rockDark:  '#643226',
        rockMid:   '#8c4a34',
        rockLight: '#b46440',
        rimLit:    '#e0a260',
        // #2395 item 3: the Dunes' crest is sandier than the Gulch's ember
        // line — dawn first-light on a wind-carved dune crest.
        crest:     '#f2d094',
        crack:     '#321410',
        apron:     '#d8a474',
        apronMid:  '#c08a54',
        apronShade:'#986638',
        grain:     '#bc8048',
        pebble:    '#86582e',
        road:      '#3c3a4c',
        roadPatch: '#343244',
        groove:    '#262234',
        sandEdge:  '#d0ac7c',
        bone:      '#efe2cc',
        coal:      '#261e24',
        cactus:    '#2c6a32',
        cactusLt:  '#3e8442',
        hoodoo:    '#a06850',
        hoodooCap: '#744838',
        concrete:  '#988c90',
        barRed:    '#bc2c1c',
        barWhite:  '#eee6d4',
        wheel:     '#141016',
        wheelLug:  '#9a929c',
        outline:   '#100c12',
        cage:      '#2c2430',
        engine:    '#585060',
        suit:      '#e8dcc4',
    },
    // DRY LAKE BED in late-afternoon HEAT (#530 item 3): bleached salt-flat
    // whites, a high white-hot sun and a mirrored horizon shimmer; the same
    // named roles so the look-pins grade it like every sibling.
    heat: {
        skyTop:    '#3a6ca8',
        skyMid:    '#9cc4e0',
        skyLow:    '#f2ead2',
        sun:       '#ffffff',
        sunGlow:   '#f4e6bc',
        glint:     '#ffffff',
        mesaFar:   '#b4967a',
        mesaNear:  '#8a6a50',
        rockShadow:'#7a5434',
        rockDark:  '#a87848',
        rockMid:   '#cc9a64',
        rockLight: '#e4bc84',
        rimLit:    '#f8e0ac',
        // #2395 item 3: the heat-hazed course bleaches its crest near-white
        crest:     '#fff0c8',
        crack:     '#5a3418',
        apron:     '#f0dcc0',
        apronMid:  '#e0c49c',
        apronShade:'#c09c70',
        grain:     '#d0ac7c',
        pebble:    '#a87c50',
        road:      '#54545c',
        roadPatch: '#4a4a54',
        groove:    '#3c3c46',
        sandEdge:  '#eedcc0',
        bone:      '#f8f2e4',
        coal:      '#241c20',
        cactus:    '#3c7c40',
        cactusLt:  '#509850',
        hoodoo:    '#c08860',
        hoodooCap: '#906040',
        concrete:  '#d8d2c8',
        barRed:    '#e03420',
        barWhite:  '#faf6ea',
        wheel:     '#141016',
        wheelLug:  '#9a929c',
        outline:   '#100c12',
        cage:      '#2c2430',
        engine:    '#585060',
        suit:      '#e8dcc4',
    },
}

export const paletteFor = (id) => PALETTES[id] || PALETTE

// #511 item 3: the Dunes' line structure is a wind-carved crest, not the
// Gulch's sandstone arch. Pure profile across the span (x 0..1 → height 0..1):
// one dominant crest with a gentle windward shoulder and a steeper slipface,
// a second, lower dune behind it, and wind ripples across the body. The
// renderer samples it per pixel-column; cometcheck grades the silhouette.
export const DUNE = {
    mainX: 0.42, windW: 0.18, slipW: 0.12, mainH: 1,
    backX: 0.74, backW: 0.12, backH: 0.58,
    ripples: 19, rippleAmp: 0.075,
}

export function duneCrest(x) {
    const bell = (cx, w, hh) => hh * Math.exp(-((x - cx) * (x - cx)) / (2 * w * w))
    const main = x <= DUNE.mainX
        ? DUNE.mainH * Math.exp(-((x - DUNE.mainX) * (x - DUNE.mainX)) / (2 * DUNE.windW * DUNE.windW))
        : DUNE.mainH * Math.exp(-((x - DUNE.mainX) * (x - DUNE.mainX)) / (2 * DUNE.slipW * DUNE.slipW))
    const base = main + bell(DUNE.backX, DUNE.backW, DUNE.backH)
    const rip = DUNE.rippleAmp * Math.sin(x * DUNE.ripples * Math.PI) * Math.min(1, 0.2 + base)
    return Math.max(0, base + rip)
}

// rear-view buggy aspect: WIDER than tall; sprite bank is
// [steer pose][rev frame] — three poses × two rev frames.
export const KART = { w: 76, h: 54, frames: 3 }

// one row per driver: chassis, helmet, and the accent stripe on the nose plate
export const LIVERY = {
    comet: { chassis: '#28c8e8', helmet: '#f8f8f8', accent: '#f0c828' },
    blaze: { chassis: '#e02818', helmet: '#ff8018', accent: '#f8f8f8' },
    dusty: { chassis: '#d8781c', helmet: '#f0c040', accent: '#201820' },
    nova:  { chassis: '#f0c020', helmet: '#202028', accent: '#e02818' },
    rex:   { chassis: '#28a038', helmet: '#b0f060', accent: '#12121a' },
    zeppa: { chassis: '#9030c8', helmet: '#e080f8', accent: '#f0c828' },
    grizz: { chassis: '#6a7058', helmet: '#282820', accent: '#d8d0b8' },
}

// ---- mesa horizons as PURE profiles (harness-gradable, DOM-free) ----
// A mesa skyline is square waves, not jagged sines: long flat tops separated
// by sharp cliff drops. Each returned band is 512 samples around the full
// circle; `runs` reports the longest flat-top run so the harness can demand
// plateaus (a sine ridge would never have one).
function mesaBand(base, waves) {
    const a = new Float32Array(512)
    for (let i = 0; i < 512; i++) {
        let h = base
        for (const [len, ph, amp, duty] of waves) h += (((i + ph) % len) < len * duty ? amp : 0)
        a[i] = h
    }
    return a
}
export const MESA_FAR = mesaBand(30, [[97, 11, 14, 0.44], [173, 5, 16, 0.38], [61, 29, 8, 0.5]])
export const MESA_NEAR = mesaBand(10, [[131, 47, 12, 0.4], [211, 19, 9, 0.5], [83, 61, 6, 0.42]])
export function longestFlatRun(a) {
    let best = 1; let run = 1
    for (let i = 1; i < a.length; i++) {
        if (a[i] === a[i - 1]) { run++; if (run > best) best = run } else run = 1
    }
    return best
}

const SPR = new Map()
function sprite(key, w, h, draw) {
    if (SPR.has(key)) return SPR.get(key)
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    const g = c.getContext('2d')
    g.imageSmoothingEnabled = false
    draw(g, w, h)
    SPR.set(key, c)
    return c
}

function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16)
    const r = Math.min(255, Math.round(((n >> 16) & 255) * k))
    const g = Math.min(255, Math.round(((n >> 8) & 255) * k))
    const b = Math.min(255, Math.round((n & 255) * k))
    return `rgb(${r},${g},${b})`
}

function roundRect(g, x, y, w, h, r) {
    g.beginPath()
    g.moveTo(x + r, y)
    g.arcTo(x + w, y, x + w, y + h, r)
    g.arcTo(x + w, y + h, x, y + h, r)
    g.arcTo(x, y + h, x, y, r)
    g.arcTo(x, y, x + w, y, r)
    g.closePath()
}

// offset polyline at signed lateral distance from the centerline, as Path2D
function offsetPath(lat) {
    const p = new Path2D()
    for (let i = 0; i < TRACK.N; i++) {
        const q = TRACK.pts[i]
        const x = q.x + Math.cos(q.a + Math.PI / 2) * lat
        const y = q.y + Math.sin(q.a + Math.PI / 2) * lat
        if (i === 0) p.moveTo(x, y); else p.lineTo(x, y)
    }
    p.closePath()
    return p
}

// ---- #1498: the drawn wall IS the escape law --------------------------------
// A constant-width stroke can only paint a constant ring, but the passable
// wall is the per-side measured escape (track.js wallLatAt): the rim sits at
// exactly the lat the sim stops you at (220..300px on the mapped courses),
// and the strata stretch with it — a wide run-off reads as a taller canyon.
// #2388 took the law into the third dimension: these boundaries no longer
// paint the floor, they set the vertical face (wallRise/strataBreaks below,
// drawn by index.jsx drawWalls). The strata boundaries stay monotone (an
// inside evolute fold, #542, collapses them onto the dark foot instead of
// inverting the rock), and the sand/kerb/asphalt lines stay painted at the road.
export function strataAt(i, side) {
    const w = wallLatAt(i, side)
    const grow = Math.max(0, w - WALL_R)
    const b3 = Math.max(KERB_R + 8, KERB_R + 8 + grow * 0.3)   // rockDark foot
    const b2 = Math.max(b3, w - 14)                              // rockMid
    const b1 = Math.max(b2, w - 4)                               // rockLight
    const b0 = Math.max(b1, w)                                   // rim
    return [b0, b1, b2, b3]
}

// #2388: the strata STAND UP. The escape-law rock thickness — rim loop minus
// the rock foot — maps to a world height through STRATA_K, so a wide run-off
// still reads as a taller canyon (the #1498 law, now in z): the face rises
// from exactly the lat the sim clamps a kart at (wallLatAt), foot to rim in
// the same strata order the rings used. Pinch folds (#542) where the rings
// collapsed keep a short rock skirt: the rise floors at WALL_MIN_RISE.
export const ROCK_FOOT = KERB_R + 8
export const STRATA_K = 0.3
export const WALL_MIN_RISE = 18
export function wallRise(i, side) {
    return Math.max(WALL_MIN_RISE, (strataAt(i, side)[0] - ROCK_FOOT) * STRATA_K)
}

// where the strata boundaries cross the face, as height fractions
// (dark→mid, mid→light, light→rim) — the same ring widths the bake painted,
// divided by the total rock thickness. Monotone by construction, with a
// minimum gap so a collapsed ring cannot stack two stops on one gradient
// offset (createLinearGradient throws on non-increasing stops).
export function strataBreaks(i, side) {
    const b = strataAt(i, side)
    const t = Math.max(1, b[0] - ROCK_FOOT)
    const x3 = Math.max(0, Math.min(0.72, (b[3] - ROCK_FOOT) / t))
    const x2 = Math.max(x3 + 0.04, Math.min(0.86, (b[2] - ROCK_FOOT) / t))
    const x1 = Math.max(x2 + 0.04, Math.min(0.94, (b[1] - ROCK_FOOT) / t))
    return [x3, x2, x1]
}

// #2395 item 5: fractures are tick-persistent. The renderer used to walk the
// rim each frame with a distance carry (crack every ~30 units of arc); on the
// stride-2 quads that landed a crack on EVERY face and the hash-slant changed
// per quad, so near faces strobed at racing speed. The pick is now a pure
// function of (track index, side): stable forever, ~1 face in 3, cracks every
// ~150px of arc. Node-gated (cometcheck measures the density and stability).
const crackHash = (n) => { const v = Math.sin(n * 78.233) * 43758.5453; return v - Math.floor(v) }
export const WALL_CRACK_AT = 0.66
export function wallCrack(i, side) {
    return crackHash(i * 6 + (side > 0 ? 5 : 3)) > WALL_CRACK_AT
}

// #502 item 4: rim shadow through the banked sweepers. Where bankAt() says
// the bowl leans (see track.js), the tall outside wall throws a dark band
// along the canyon rim — the eye reads "banked" before the tyres do. Pure
// geometry in Node (cometcheck gates it); buildGround paints the dots.
export const RIM_SHADOW_R = WALL_R - 5
export function bankRimDefs() {
    const N = TRACK.N
    const out = []
    for (let i = 0; i < N; i++) {
        const b = bankAt(i)
        if (b < 0.6) continue
        const p = TRACK.pts[i]
        const side = -Math.sign(p.k) || 1
        const r = wallLatAt(i, side) - 5
        out.push({
            i,
            x: p.x + Math.cos(p.a + Math.PI / 2) * side * r,
            y: p.y + Math.sin(p.a + Math.PI / 2) * side * r,
            a: p.a, side, bank: +b.toFixed(3),
        })
    }
    return out
}

// #530: the camber shade. The 2D surface can't show the roll itself, so the
// OUTER HALF of the asphalt reads darker through the banked sweeps — the
// high side of the bowl in shadow, the same outside rule as bankRimDefs.
// alpha rides the bank (0 below the 0.6 threshold, 0.18 at full bank).
export function camberShadeDefs() {
    const N = TRACK.N
    const out = []
    for (let i = 0; i < N; i += 2) {
        const b = bankAt(i)
        if (b < 0.6) continue
        const p = TRACK.pts[i]
        out.push({ i, x: p.x, y: p.y, a: p.a, d: p.d, side: -Math.sign(p.k) || 1, bank: +b.toFixed(3) })
    }
    return out
}

// #502 item 3: the Bus Stop braking complex, 2D. The course declares the
// lap-fraction range (track.js brakeCue); here it becomes PAINT on the
// INSIDE of the bends — a poured concrete apron over the shoulder plus
// red/white tire bars hugging the asphalt, so the driver SEES the slow bit
// coming (HD raises real tire-bar geometry for the same cue). Note the side
// flips with the sign of curvature: the double-kink's two bends point at
// each other, and the cue follows each one's inside. Pure defs in Node;
// buildGround stamps them; cometcheck pins the law.
export const APRON_IN = ROAD_R + 30
export function brakeCueDefs() {
    if (!TRACK.brakeCue) return []
    const [f0, f1] = TRACK.brakeCue
    const N = TRACK.N
    const out = []
    for (let i = 0; i < N; i++) {
        const p = TRACK.pts[i]
        const f = p.s / TRACK.len
        if (f < f0 || f > f1) continue
        // inside of the bend: mirror image of bankRimDefs' outside rule
        out.push({ i, x: p.x, y: p.y, a: p.a, side: Math.sign(p.k) || 1 })
    }
    return out
}

// ---- the Mode 7 ground: one 2048² texture painted once at boot ----
//
// Concentric strokes over the centerline, WIDEST first — each narrower stroke
// paints the middle of the last and leaves its annulus, so the wall reads as
// stacked strata climbing away from the road:
//   [WALL_R-4,  WALL_R]      rimLit      (sun catching the canyon rim)
//   [WALL_R-14, WALL_R-4]    rockLight
//   [KERB_R+22, WALL_R-14]   rockMid
//   [KERB_R+8,  KERB_R+22]   rockDark
//   [ROAD_R+16, KERB_R+8]    rockShadow  (the wall's cast shade on the sand)
//   [ROAD_R+2,  ROAD_R+16]   apron bands (sand, shade grading toward wall)
//   [ROAD_R,    ROAD_R+2]    sandEdge    (crumbled sandstone eating the edge)
//   [0,         ROAD_R]      road        + grooves, patches, sealed cracks
// Dashed strokes at the strata boundaries lay vertical cracks across the
// bands. There is NO painted kerb and NO centre dash anywhere — this is a
// canyon toll-road, not a circuit.
// #542: the world grew to 8192 but the bake stays at TEX (2560) — a ground
// canvas the 2D renderer can afford on a phone. Everything track-relative is
// drawn under a TEX/TX scale transform (world px in, texture px out); the
// desert-floor noise stays in texture px at the old density.
export function buildGround(pal = PALETTE) {
    const P = pal
    const c = document.createElement('canvas')
    c.width = TEX; c.height = TEX
    const x = c.getContext('2d')

    // desert floor: dune patchwork + grain + pebbles (texture space)
    x.fillStyle = P.apron; x.fillRect(0, 0, TEX, TEX)
    x.fillStyle = P.apronMid
    for (let gy = 0; gy < TEX; gy += 96) for (let gx = ((gy / 96) % 2) * 96; gx < TEX; gx += 192) x.fillRect(gx, gy, 96, 96)
    x.fillStyle = P.grain
    for (let i = 0; i < TEX * TEX / 620; i++) x.fillRect((i * 173) % TEX, (i * 419) % TEX, 2, 3)
    x.fillStyle = P.pebble
    for (let i = 0; i < 520; i++) x.fillRect((i * 307 + 91) % TEX, (i * 733 + 57) % TEX, 3, 2)
    x.scale(TEX / TX, TEX / TX)

    const path = new Path2D()
    path.moveTo(TRACK.pts[0].x, TRACK.pts[0].y)
    for (let i = 1; i < TRACK.N; i++) path.lineTo(TRACK.pts[i].x, TRACK.pts[i].y)
    path.closePath()
    x.lineJoin = 'round'; x.lineCap = 'round'
    // widest first: each narrower stroke masks the middle of the last and
    // leaves its annulus visible
    const band = (color, outer, dash = null) => {
        if (dash) x.setLineDash(dash); else x.setLineDash([])
        x.strokeStyle = color; x.lineWidth = outer * 2; x.stroke(path)
        x.setLineDash([])
    }

    // strata: the foot-shadow out to the lit rim used to be painted here as
    // four concentric rock rings (#1498's escape law in texture). #2388 moved
    // the rock OFF the floor: the rims now extrude to true vertical canyon
    // walls in the renderer (art.js wallRise/wallBreaks → index.jsx
    // drawWalls), so the bake keeps only what the walls CAST — the foot
    // shadow and the sand apron grading toward them — and the crumbled
    // sandstone edge nibbling the last pixels of asphalt.
    band(P.rockShadow, KERB_R + 8)
    band(P.apronShade, ROAD_R + 16)
    band(P.apronMid, ROAD_R + 12)
    band(P.apron, ROAD_R + 7)
    // #13143: the apron keeps its grain. The opaque strokes above wipe the
    // desert floor's speckle off the one band the camera stares at for a whole
    // lap, leaving card-stock tan (the palette promises "grain and scattered
    // pebbles" here). Re-stamp it in world space at the road fleck's texel
    // law — mid grain over the lit sand, a pebble every fifth, BOTH shoulders —
    // so the shoulder reads as sand at play scale, not as printed stock.
    for (let i = 0; i < TRACK.N * 7; i++) {
        const q = TRACK.pts[i % TRACK.N]
        const h1 = crackHash(i * 29 + 13); const h2 = crackHash(i * 31 + 6)
        const lat = (ROAD_R + 3 + h1 * 14) * (i % 2 ? 1 : -1)
        const px = q.x + Math.cos(q.a + Math.PI / 2) * lat + (h2 - 0.5) * 10
        const py = q.y + Math.sin(q.a + Math.PI / 2) * lat + (h2 - 0.5) * 10
        if (i % 5 === 4) { x.fillStyle = P.pebble; x.fillRect(px, py, 4, 3) }
        else { x.fillStyle = P.grain; x.fillRect(px, py, 3, 3) }
    }
    // #502 item 4: the banking cue — the outside rim goes dark through the
    // banked sweepers (tall wall, long shadow), straights stay lit rim-to-rim
    x.fillStyle = 'rgba(28, 14, 8, 0.5)'
    for (const d of bankRimDefs()) {
        x.beginPath()
        x.arc(d.x, d.y, 4.5, 0, Math.PI * 2)
        x.fill()
    }
    // asphalt
    band(P.road, ROAD_R)
    // #530: the camber shade — the outer half of the bowl in shadow through
    // the banked sweeps (see camberShadeDefs). Under the grooves and patches
    // so the worn surface still reads on top of it.
    for (const d of camberShadeDefs()) {
        const mid = ROAD_R / 2
        const px = d.x + Math.cos(d.a + Math.PI / 2) * d.side * mid
        const py = d.y + Math.sin(d.a + Math.PI / 2) * d.side * mid
        x.save(); x.translate(px, py); x.rotate(d.a)
        x.fillStyle = `rgba(28, 14, 8, ${(0.18 * d.bank).toFixed(3)})`
        x.fillRect(-(d.d + 2) / 2, d.side > 0 ? 0 : -ROAD_R, d.d + 2, ROAD_R)
        x.restore()
    }
    // crumbled sandstone eating the road edge: thin dashed rings hugging the
    // asphalt border (a wide dashed stroke would crossbar the whole road)
    x.setLineDash([20, 9])
    x.strokeStyle = P.sandEdge; x.lineWidth = 4
    x.stroke(offsetPath(ROAD_R - 1)); x.stroke(offsetPath(-(ROAD_R - 1)))
    x.setLineDash([])

    // worn racing grooves: twin tracks darker than the fresh asphalt
    x.strokeStyle = P.groove; x.lineWidth = 13
    const groove = ROAD_R - 40
    x.stroke(offsetPath(-groove)); x.stroke(offsetPath(groove))

    // patch kit: deterministic darker repairs scattered along the road.
    // #10854: hash-jittered placement, angle and size. The old kit swept lat
    // linearly and cycled three angles off a constant straight heading, so the
    // repairs tiled into a diamond lattice at speed; repairs now read as
    // repairs. Two-tone: a sealant sliver of fresh asphalt along the leading
    // edge, and every fourth patch carries a companion sliver (the seam of a
    // resurfaced pour).
    for (let i = 0; i < TRACK.N; i += 9) {
        const q = TRACK.pts[i]
        const h1 = crackHash(i * 3 + 1); const h2 = crackHash(i * 7 + 2); const h3 = crackHash(i * 11 + 5)
        const lat = (h1 * 2 - 1) * (ROAD_R - 34)
        const px = q.x + Math.cos(q.a + Math.PI / 2) * lat
        const py = q.y + Math.sin(q.a + Math.PI / 2) * lat
        const w = 26 + h2 * 34; const h = 10 + h3 * 10
        x.save(); x.translate(px, py); x.rotate(q.a + (h1 - 0.5) * 1.1)
        x.fillStyle = P.roadPatch
        x.fillRect(-w / 2, -h / 2, w, h)
        x.fillStyle = P.road
        x.fillRect(-w / 2 + 2, -h / 2, w - 4, 2)
        if (i % 36 === 0) {
            x.fillStyle = P.roadPatch
            x.fillRect(-w / 2 + 4, h / 2 + 1, w * 0.6, h * 0.7)
        }
        x.restore()
    }
    // #10854: asphalt grain — one-texel speckle in two tones (a dark groove
    // fleck and a faint bone fleck) scattered over the road band, so the
    // surface reads worn under the lamp instead of printed flat. Texture-space
    // scale: ~3 world px is one texel, matching the apron grain's speck size.
    for (let i = 0; i < TRACK.N * 5; i++) {
        const q = TRACK.pts[i % TRACK.N]
        const h1 = crackHash(i * 13 + 7); const h2 = crackHash(i * 17 + 3)
        const lat = (h2 * 2 - 1) * (ROAD_R - 6)
        const px = q.x + Math.cos(q.a + Math.PI / 2) * lat + (h1 - 0.5) * 14
        const py = q.y + Math.sin(q.a + Math.PI / 2) * lat + (h2 - 0.5) * 14
        x.fillStyle = i % 3 ? P.groove : 'rgba(242, 230, 210, 0.07)'
        x.fillRect(px, py, 3, 3)
    }
    // sealed cracks crossing the road, every ~60 samples
    x.strokeStyle = P.groove; x.lineWidth = 2
    for (let i = 0; i < TRACK.N; i += 60) {
        const q = TRACK.pts[i]
        const nx = Math.cos(q.a + Math.PI / 2); const ny = Math.sin(q.a + Math.PI / 2)
        const ck = ROAD_R - 6
        x.beginPath()
        x.moveTo(q.x - nx * ck, q.y - ny * ck)
        x.lineTo(q.x + nx * ck, q.y + ny * ck)
        x.stroke()
    }

    // #502 item 3: the Bus Stop braking cue — concrete apron + tire bars on
    // the inside of the double-kink's bends (Sandbank only; brakeCueDefs is
    // empty elsewhere). Per-sample quads overlap into a continuous pour.
    const cue = brakeCueDefs()
    if (cue.length) {
        const apronMid = (ROAD_R + 2 + APRON_IN) / 2
        const apronW = APRON_IN - (ROAD_R + 2)
        x.fillStyle = P.concrete
        for (const d of cue) {
            const px0 = d.x + Math.cos(d.a + Math.PI / 2) * d.side * apronMid
            const py0 = d.y + Math.sin(d.a + Math.PI / 2) * d.side * apronMid
            x.save(); x.translate(px0, py0); x.rotate(d.a)
            x.fillRect(-(TRACK.pts[d.i].d + 2) / 2, -apronW / 2, TRACK.pts[d.i].d + 2, apronW)
            x.restore()
        }
        const barLat = ROAD_R + 6
        for (let n = 0; n < cue.length; n++) {
            const d = cue[n]
            x.fillStyle = n % 2 ? P.barRed : P.barWhite
            const bx = d.x + Math.cos(d.a + Math.PI / 2) * d.side * barLat
            const by = d.y + Math.sin(d.a + Math.PI / 2) * d.side * barLat
            x.save(); x.translate(bx, by); x.rotate(d.a)
            x.fillRect(-(TRACK.pts[d.i].d + 3) / 2, -3.5, TRACK.pts[d.i].d + 3, 7)
            x.restore()
        }
    }

    // start/finish: a bone-over-charcoal band set into the asphalt
    const s0 = TRACK.pts[0]
    x.save(); x.translate(s0.x, s0.y); x.rotate(s0.a)
    for (let r = 0; r < 3; r++) for (let col = 0; col < 15; col++) {
        const step = (2 * ROAD_R) / 15
        x.fillStyle = (r + col) % 2 ? P.bone : P.coal
        x.fillRect(-24 + r * 16, -ROAD_R + col * step, 16, step)
    }
    x.restore()
    return x.getImageData(0, 0, TEX, TEX)
}

// ---- sky: two parallax mesa bands + a setting sun + ember glint, sampled
// against the camera heading in the renderer (profiles are exported pure) ----
export function buildSky() {
    const glint = new Uint8Array(40 * 256)
    for (let y = 0; y < 40; y++) for (let xx = 0; xx < 256; xx++) {
        const v = Math.sin(xx * 0.09 + y * 0.05) + Math.sin(xx * 0.05 - y * 0.13 + 2) + Math.sin(xx * 0.023 + y * 0.2 + 1)
        glint[y * 256 + xx] = y >= 4 && y <= 34 && v > 1.05 ? 1 : 0
    }
    return { far: MESA_FAR, near: MESA_NEAR, glint }
}

// ---- sun (#440 item 4): ONE pure projection, anchored to a fixed world
// azimuth. Screen x follows pinhole tan(Δ), so the disc glides across the
// sky in step with the road; when the heading turns away from the azimuth
// the sun leaves the frame entirely — glow included, never a stray glow
// band on the opposite straights. The renderer takes this; cometcheck
// audits it across a full lap. ----
export const SUN_AZ = 0.6
const wrapAz = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a }
export function sunLayout(camA, W, pp, u, HZ, sunLift) {
    const half = W / 2
    const discR = 16 * u
    const glowR = 25 * u
    const d = wrapAz(SUN_AZ - camA)
    const visible = Math.abs(d) < Math.atan((half + discR) / pp)
    const sunX = half + pp * Math.tan(d)
    const sunY = HZ - Math.round(sunLift * u)
    return { sunX, sunY, discR, glowR, visible }
}

// ---- #2395 item 2: the dusk sun has a SIDE. Faces used to shade identically
// whatever way they pointed; the low sun sits at one world azimuth, so a wall
// face whose road-facing normal points down-sun catches the warm light and an
// up-sun face sits in cool skylight. wallSun(i, side) is that cosine: the dot
// of the face's inward normal with the sun direction. Pure, so the renderer
// (index.jsx) and cometcheck read the same law; SUN_TINT caps how much either
// pass may shift (the strata stay readable underneath).
export const SUN_TINT = { floor: 0.18, maxWarm: 0.11, maxCool: 0.13 }
export function wallSun(i, side) {
    const q = TRACK.pts[i]
    const nx = Math.cos(q.a + Math.PI / 2) * side
    const ny = Math.sin(q.a + Math.PI / 2) * side
    return -(nx * Math.cos(SUN_AZ) + ny * Math.sin(SUN_AZ))
}

// ---- #440 item 2: an overtaking rival must not blind the chase camera. At
// contact distance (~f<90) the buggy sprite grew past half the portrait
// screen and the road ahead vanished during contact racing. One pure law:
// a rival sprite covering more than dampFrac of screen height darkens
// (the road reads through it), and past capFrac it shrinks so the racing
// line stays visible at the top. Far rivals render untouched. ----
export const RIVAL_VIEW = { dampFrac: 0.25, capFrac: 0.55, minAlpha: 0.55 }
export function rivalViewFx(pxH, H) {
    const frac = pxH / H
    if (frac <= RIVAL_VIEW.dampFrac) return { s: 1, alpha: 1 }
    const over = (frac - RIVAL_VIEW.dampFrac) / (1 - RIVAL_VIEW.dampFrac)
    const alpha = Math.max(RIVAL_VIEW.minAlpha, 1 - over * 1.1)
    const s = frac > RIVAL_VIEW.capFrac ? RIVAL_VIEW.capFrac / frac : 1
    return { s, alpha }
}

// ---- buggies: an exposed-wheel desert racer seen from behind — fat knobby
// rears outside the body, low wide tub, flat nose plate with the livery
// stripe, roll cage hoop over the driver, finned engine block behind the seat,
// twin exhaust bores at the tail. Three steer poses (nose + front wheels
// shift, body leans) × two rev frames (body hops, flames pop). ----
function kartSprite(colorKey, steer, rev) {
    const L = LIVERY[colorKey]
    const so = steer * 3
    const bob = rev ? -1 : 0
    const sink = rev ? 1 : 0
    return sprite(`cd-${colorKey}-${steer}-${rev}`, KART.w, KART.h, (g) => {
        // front knobbies peeking past the nose plate, shifted with the steer
        for (const fx of [27 + so * 0.7, 49 - so * 0.7]) {
            g.fillStyle = PALETTE.wheel
            g.beginPath(); g.arc(fx, 22 + bob, 5.5, 0, Math.PI * 2); g.fill()
            g.fillStyle = PALETTE.wheelLug; g.fillRect(fx - 1, 20 + bob, 2, 2); g.fillRect(fx - 1, 24 + bob, 2, 2)
        }
        // flat nose plate with the livery stripe across it
        g.fillStyle = shade(L.chassis, 1.2)
        roundRect(g, 26 + so * 0.7, 19 + bob, 24, 8, 2); g.fill()
        g.fillStyle = L.accent
        g.fillRect(35 + so * 0.7, 20 + bob, 6, 6)
        g.strokeStyle = PALETTE.outline; g.lineWidth = 1.4
        roundRect(g, 26 + so * 0.7, 19 + bob, 24, 8, 2); g.stroke()
        // fat rear knobbies OUTSIDE the tub, laced with lugs
        for (const wx of [9, 67]) {
            g.fillStyle = PALETTE.wheel
            roundRect(g, wx - 6, 30 + sink, 12, 18, 4); g.fill()
            g.strokeStyle = PALETTE.outline; g.lineWidth = 1.2; g.stroke()
            g.fillStyle = PALETTE.wheelLug
            g.fillRect(wx - 3, 34 + sink, 6, 2); g.fillRect(wx - 3, 40 + sink, 6, 2)
        }
        // the tub: a low wide body with flared shoulders
        g.fillStyle = L.chassis
        g.beginPath()
        g.moveTo(14, 44 + bob); g.lineTo(23 + so, 25 + bob); g.lineTo(53 + so, 25 + bob); g.lineTo(62, 44 + bob)
        g.closePath(); g.fill()
        g.strokeStyle = PALETTE.outline; g.lineWidth = 1.6; g.stroke()
        // #5338: the tub wears the sun the world already has — a lit shoulder
        // band under the top edge and a dark skirt at the sponsons, flat era
        // bands off the named chassis role (no literals at the call site)
        g.fillStyle = shade(L.chassis, 1.28)
        g.beginPath()
        g.moveTo(23 + so, 25 + bob); g.lineTo(53 + so, 25 + bob)
        g.lineTo(52 + so, 29 + bob); g.lineTo(24 + so, 29 + bob)
        g.closePath(); g.fill()
        g.fillStyle = shade(L.chassis, 0.7)
        g.beginPath()
        g.moveTo(16, 44 + bob); g.lineTo(60, 44 + bob)
        g.lineTo(58, 40 + bob); g.lineTo(18, 40 + bob)
        g.closePath(); g.fill()
        // finned engine block behind the seat
        g.fillStyle = PALETTE.engine
        g.fillRect(30 + so * 0.5, 40 + bob, 16, 6)
        g.fillStyle = shade(PALETTE.engine, 1.35)
        for (let f = 0; f < 3; f++) g.fillRect(31 + f * 5 + so * 0.5, 41 + bob, 2, 4)
        // roll cage: hoop + crossbar over the driver
        g.strokeStyle = PALETTE.cage; g.lineWidth = 3
        g.beginPath(); g.arc(38 + so * 0.5, 33 + bob, 9, Math.PI, 0); g.stroke()
        g.strokeStyle = PALETTE.outline; g.lineWidth = 1.2
        g.beginPath(); g.arc(38 + so * 0.5, 33 + bob, 10.5, Math.PI, 0); g.stroke()
        // the driver: shoulders in the suit, helmet under the bar
        g.fillStyle = PALETTE.suit; roundRect(g, 31 + so * 0.5, 34 + bob, 14, 8, 3); g.fill()
        // #5338: shoulder band so the suit is a body, not a slab
        g.fillStyle = shade(PALETTE.suit, 0.72); g.fillRect(31 + so * 0.5, 38 + bob, 14, 2)
        g.fillStyle = L.helmet; g.beginPath(); g.arc(38 + so * 0.5, 32 + bob, 6, 0, Math.PI * 2); g.fill()
        g.strokeStyle = PALETTE.outline; g.lineWidth = 1.2; g.stroke()
        // #5338: the dome reads as a dome — shade rim under it (visible on the
        // near-white helmets a bright gleam would clip to) + a gleam top-left
        g.fillStyle = shade(L.helmet, 0.78)
        g.beginPath(); g.arc(38 + so * 0.5, 32 + bob, 6, 0.15 * Math.PI, 0.85 * Math.PI); g.fill()
        g.fillStyle = shade(L.helmet, 1.4)
        g.beginPath(); g.arc(36 + so * 0.5, 29.5 + bob, 2.4, 0, Math.PI * 2); g.fill()
        g.fillStyle = PALETTE.outline; g.fillRect(34 + so * 0.5, 31 + bob, 8, 3)
        // twin exhaust bores at the tail (flames pop on the rev frame)
        g.fillStyle = '#1c1820'
        g.fillRect(24, 45 + bob, 7, 5); g.fillRect(45, 45 + bob, 7, 5)
        if (rev) {
            g.fillStyle = '#f8a020'
            g.fillRect(25, 50 + bob, 5, 3); g.fillRect(46, 50 + bob, 5, 3)
        }
    })
}

export function buildSprites() {
    const out = {}
    for (const key of Object.keys(LIVERY)) {
        out[key] = []
        for (const steer of [-1, 0, 1]) {
            out[key][steer + 1] = [kartSprite(key, steer, 0), kartSprite(key, steer, 1)]
        }
    }
    return out
}

// the HUD minimap: the centerline folded into a small box, computed once,
// pure — the renderer stamps kart dots onto it live.
export function minimapPath(boxW, boxH) {
    let minX = Infinity; let maxX = -Infinity; let minY = Infinity; let maxY = -Infinity
    for (const p of TRACK.pts) {
        if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x
        if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y
    }
    const sc = Math.min((boxW - 4) / (maxX - minX), (boxH - 4) / (maxY - minY))
    const ox = (boxW - (maxX - minX) * sc) / 2; const oy = (boxH - (maxY - minY) * sc) / 2
    const pts = []
    for (let i = 0; i < TRACK.N; i += 4) {
        pts.push([ox + (TRACK.pts[i].x - minX) * sc, oy + (TRACK.pts[i].y - minY) * sc])
    }
    const project = (x, y) => [ox + (x - minX) * sc, oy + (y - minY) * sc]
    return { pts, project }
}
