// COMET DRIFT HD — the SUNSET GULCH as real geometry (MODERN bar, docs/ART.md).
//
// World mapping: the sim lives in a 2048² px plane, y down. The 3D world is
// that plane at 1/60 scale: X = x*S, Z = y*S, up = +Y. A sim heading angle `a`
// becomes three-yaw `-a` (a left turn in the sim turns left on screen). The
// sim (CometDrift/sim.js) and the course data (track.js) are reused UNCHANGED
// — everything here is renderer. Geometry builders are Node-safe (pure math +
// BufferGeometry); anything touching `document` (canvas textures) lives in the
// texture/material factories so scripts/cometdrifthdcheck.mjs can audit the
// circuit in Node without a DOM.

import * as THREE from 'three'
import { TRACK, SCENERY, bankAt, bandRatioAt, wallLatAt, bandContext } from '../CometDrift/track.js'
import { duneCrest } from '../CometDrift/art.js'
import { REFERENCES } from '../CometDrift/reference.js'
import { selectorGeom } from '../CometDrift/selector.js'

export const S = 1 / 60
const T = TRACK
const PERP = (a) => [-Math.sin(a), Math.cos(a)]

// #530 item 2: the road BAND from the real maps (bands.js ← comet-bands.mjs).
// The published track maps paint asphalt + kerbs + run-off, and the band is
// wider at the banked escape areas, narrower where the road threads the trees.
// The ratio law itself lives in track.js (#1498 — the sim's passable wall
// shares it), re-exported here for the renderer's kerb/wall builders.
export { bandRatioAt, wallLatAt }

// painted kerb outer radius: uniform 12px on the Gulch, 8..18px on the
// measured courses (wide escapes get the deeper kerb run).
export const kerbOuterAt = (i, side) => {
    const r = bandRatioAt(i, side)
    return T.ROAD_R + (r === null ? 12 : Math.min(18, Math.max(8, 12 * r)))
}

// per-side wall foot: the map's escape width, floor 220px (the #513 sim-clamp
// margin), ceiling 300px so trackside props (placed from 306px) always stand
// on the plateau, never inside the wall band (#675 floating-prop lesson), and
// inside bends the #542 evolute cap max(48, Rloc−48) applies — the unified
// #1498 law in track.js wallLatAt (the 0.8·R folded-fin cap was pre-#1498).
export const wallOffSideAt = (i, side) => wallLatAt(i, side)

// #530 item 4: the `?ref=1` debug overlay — the traced real-map centerline
// (reference.js) fitted onto the shipped circuit: uniform scale to the
// centerline bbox span, bbox-centred, best of direct / mirror-x (the same
// alignment rule cometcheck grades with). 32 traced points are Catmull-
// smoothed onto the lap and ride 0.14u over the asphalt at the nearest
// centerline height — where the arcade spread/tighten moved the road off the
// map, the line visibly leaves it. Null on courses without a reference.
const CATMULL4 = (p0, p1, p2, p3, t) => {
    const t2 = t * t; const t3 = t2 * t
    return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3)
}
export function refOverlayStats(courseId = T.id) {
    const ref = REFERENCES[courseId]
    if (!ref) return null
    const M = ref.pts.length
    const seg = Math.max(2, Math.round(256 / M))
    const smooth = []
    for (let i = 0; i < M; i++) {
        const p0 = ref.pts[(i - 1 + M) % M]; const p1 = ref.pts[i]
        const p2 = ref.pts[(i + 1) % M]; const p3 = ref.pts[(i + 2) % M]
        for (let j = 0; j < seg; j++) {
            const t = j / seg
            smooth.push([CATMULL4(p0[0], p1[0], p2[0], p3[0], t), CATMULL4(p0[1], p1[1], p2[1], p3[1], t)])
        }
    }
    let rx0 = Infinity; let rx1 = -Infinity; let ry0 = Infinity; let ry1 = -Infinity
    for (const [x, y] of smooth) {
        rx0 = Math.min(rx0, x); rx1 = Math.max(rx1, x)
        ry0 = Math.min(ry0, y); ry1 = Math.max(ry1, y)
    }
    const rcx = (rx0 + rx1) / 2; const rcy = (ry0 + ry1) / 2
    let gx0 = Infinity; let gx1 = -Infinity; let gy0 = Infinity; let gy1 = -Infinity
    for (const p of T.pts) {
        gx0 = Math.min(gx0, p.x); gx1 = Math.max(gx1, p.x)
        gy0 = Math.min(gy0, p.y); gy1 = Math.max(gy1, p.y)
    }
    const gcx = (gx0 + gx1) / 2; const gcy = (gy0 + gy1) / 2
    const span = Math.max(gx1 - gx0, gy1 - gy0)
    const fit = (mirror) => {
        let sum = 0
        const coords = new Float32Array(smooth.length * 3)
        for (let k = 0; k < smooth.length; k++) {
            const wx = gcx + (mirror ? rcx - smooth[k][0] : smooth[k][0] - rcx) * span
            const wy = gcy + (smooth[k][1] - rcy) * span
            const n = T.nearest(wx, wy)
            sum += Math.abs(n.lat)
            coords[k * 3] = wx * S
            coords[k * 3 + 1] = T.pts[n.i].h * S + 0.14
            coords[k * 3 + 2] = wy * S
        }
        return { coords, meanPx: sum / smooth.length }
    }
    const direct = fit(false); const mirrored = fit(true)
    const useMirror = mirrored.meanPx < direct.meanPx
    const best = useMirror ? mirrored : direct
    return { coords: best.coords, count: smooth.length, mirror: useMirror, meanPx: best.meanPx, spanPx: span }
}
// #518: the road's world height at point i (px profile → units, up +Y).
export const elevAt = (i) => T.pts[i].h * S

// #530: the rolled road. World-Y of the asphalt under lateral `lat` (px,
// +PERP direction) at point i, and the surface tilt (rad) the mesh sync rides
// so the buggies sit ON the banked surface instead of floating over it.
export const roadRollYAt = (i, lat) => lat * S * Math.tan(T.pts[i].bank)
export const roadRollAt = (i) => T.pts[i].bank

// #8967 (scout slot c): the off-road seat law. On the road the kart rides the
// cambered surface; past the kerb the DRAWN run-off (gutterGeo, #530) eases
// from the bowl's roll at the kerb edge to flat at the cliff foot — but the
// seat used to extrapolate the road's roll linearly with the lateral offset,
// so a kart in the sand sank up to its cage on the low side of a banked sweep
// and lay at the corner's bank angle on flat sand on the high side (the sunken
// cages read as black debris on the run-off). The seat now follows the surface
// the gutter actually paints: the same ease, and the bank roll eases to flat
// with it. Node-safe; cometdrifthdcheck grades it against gutterGeo's edges.
export const seatRollYAt = (i, lat) => {
    const p = T.pts[i]
    const side = lat < 0 ? -1 : 1
    const al = Math.abs(lat)
    const kr = kerbOuterAt(i, side)
    const rb = S * Math.tan(p.bank)
    if (al <= kr) return lat * rb
    const w = wallOffSideAt(i, side)
    const t = Math.min(1, Math.max(0, (al - kr) / Math.max(1e-6, w - kr)))
    // gutterGeo's two edges minus the elevAt base: kerb edge side*kr*rb + 0.045,
    // cliff foot flat 0.045 — the run-off sinks with the asphalt into a dip.
    return (side * kr * rb + 0.045) * (1 - t) + 0.045 * t
}
export const seatBankAt = (i, lat) => {
    const side = lat < 0 ? -1 : 1
    const al = Math.abs(lat)
    const kr = kerbOuterAt(i, side)
    const w = wallOffSideAt(i, side)
    if (al <= kr) return -T.pts[i].bank
    const t = Math.min(1, Math.max(0, (al - kr) / Math.max(1e-6, w - kr)))
    return -T.pts[i].bank * (1 - t)
}

// rockier than a sine: two detuned waves give the rim a natural profile.
// #471: the shipped walls towered over the road and blocked the view — tops
// dropped to ~1.7–3.3u and the face set back outside the sim's clamp. The
// noise stays small: a big setback wobble self-intersects on tight inner
// curves and grows jagged fins at the apexes.
// #542: with the chase cam closer and lower, the rim came down again to
// ~1.4–2.2u so the eye (≈2.4u over the asphalt) clears it on the straights
// and the wall frames the corners instead of walling off the horizon.
const wallTopAt = (i) => 2.07 + Math.sin(i * 0.37 + 1.7) * 0.35 + Math.sin(i * 0.131) * 0.25
// #513 floor: the sim clamps karts at 216px, so the face must never dip
// inside it, whatever the shared road width does — 4px of visible margin.
const wallOffAt = (i) => wallLatAt(i, 1)
// #518: plateau/wall tops are ABSOLUTE world Y now — the terrain rides the
// course height profile, so anything standing on it (scenery, the camera
// collision lip) reads the elevated value.
export const plateauYAt = (i) => elevAt(i) + wallTopAt(i) - 0.25
export const wallTopYAt = (i) => elevAt(i) + wallTopAt(i)
// #675: where a trackside prop ACTUALLY stands. The old plan used a CONSTANT
// (2.07 − 0.25) above the local road, but the plateau surface follows the wall
// top — wallTopAt swings ±0.6u around the loop and the outside wall climbs
// with banking — so props floated up to ~0.6u off the sand (the "floating
// pines": canopy above the rim, trunk lost behind the wall, no base to read).
// The prop's own side is the law: plateauGeo(side) rides wallTopSideAt.
export const propGroundY = (i, side) => elevAt(i) + wallTopSideAt(i, side) - 0.25
// #502 item 4: the banking cue. Through the bowl's sweepers the OUTSIDE
// strata climb with bankAt(i) (see track.js) — a taller wall against the
// lean, straights untouched. Node-safe; cometdrifthdcheck pins the law.
export const BANK_RISE = 1.15
export const wallTopSideAt = (i, side) => {
    const p = T.pts[i]
    return wallTopAt(i) + (p.k * side < 0 ? bankAt(i) * BANK_RISE : 0)
}

// #718: the sand floor. It was a flat plane at -1.5 — a fit for Gulch that
// #518's elevation work sank under: Sandbank's road dips to -3.1 and
// Corkscomb's to -4.8, so a quarter of those laps drove BELOW the sand. The
// floor now hangs FLOOR_MARGIN under the selected course's lowest asphalt
// edge (camber included, which pushes the outside edge ~0.3u deeper than the
// centerline) and never above the dusk constant, so Gulch keeps its look and
// every course gets a floor its road can't pierce. Node-safe.
export const FLOOR_DUSK = -1.5
export const FLOOR_MARGIN = 0.6
export const asphaltMinY = () => {
    let m = Infinity
    for (let i = 0; i < T.N; i++) m = Math.min(m, elevAt(i) - T.ROAD_R * S * Math.abs(Math.tan(T.pts[i].bank)))
    return m
}
export const courseFloorY = () => Math.min(FLOOR_DUSK, asphaltMinY() - FLOOR_MARGIN)

// #478 item 7 — wall variety: one strata texture tiled the whole loop, so the
// same 8-band pattern read as copy-paste every few seconds at speed. Each lap
// section carries its own rock tint (vertex colours multiply the shared map),
// cycling four stone families 16 times around the lap with smoothstep blends —
// no hard seams, and the exact same field at the start/finish seam because the
// step count divides clean. The two walls run two steps out of phase so a
// straight shows varied stone left AND right, not one mirrored strip.
export const WALL_TINT_PALETTE = [
    [1.00, 0.94, 0.84],
    [0.90, 0.74, 0.58],
    [0.72, 0.54, 0.44],
    [0.96, 0.84, 0.66],
]
export const WALL_TINT_STEPS = 16
const wallPhase = (side) => (side > 0 ? 2 : 0)
export const wallTint = (i, side) => {
    const u = (((i % T.N) + T.N) % T.N) / T.N
    const x = u * WALL_TINT_STEPS + wallPhase(side)
    const k = Math.floor(x)
    const f = x - k
    const sm = f * f * (3 - 2 * f)
    const L = WALL_TINT_PALETTE.length
    const a = WALL_TINT_PALETTE[((k % L) + L) % L]
    const b = WALL_TINT_PALETTE[(((k + 1) % L) + L) % L]
    return [a[0] + (b[0] - a[0]) * sm, a[1] + (b[1] - a[1]) * sm, a[2] + (b[2] - a[2]) * sm]
}

// #530 residual (Jon's post-#518 item 3): dips darken slightly, an ambient-
// occlusion feel cheap enough for vertex colours. The shade is 1 on crests and
// straights and sinks to 1 - AO_MAX in the deepest ground the course reaches,
// driven by whichever is worse: where the asphalt sits in the course's height
// range, or the local dip (#530's crest/dip law) so sharp bottoms darken even
// when the overall range is shallow. A flat course (Gulch: hMax - hMin = 0)
// returns 1 everywhere, so its shipped look is untouched. Node-safe.
export const AO_MAX = 0.28
const AO_FLAT = 1e-6
export const aoShade = (i) => {
    const range = T.hMax - T.hMin
    if (!(range > AO_FLAT)) return 1
    const p = T.pts[((i % T.N) + T.N) % T.N]
    const low = 1 - (p.h - T.hMin) / range
    return 1 - AO_MAX * Math.max(low, p.dip || 0)
}

// ---- #502 item 1: per-course sky tint (the 2D `paletteFor` idiom, #493).
// HD used to wear the dusk skin on EVERY circuit — fog, sun, hemisphere/ambient
// fill, dome stops, mesas and the sand floor were dusk constants, so Sandbank's
// noon bowl read as sunset. Each palette id carries the full lighting law the
// scene applies on course swap; dusk is the shipped look (sky ramp re-tuned
// by #11094, everything else unchanged stop for stop). Node-safe: plain data only.
export const COURSE_TINTS = {
    dusk: {
        fog: 0x8a4a3c, fogD: 0.0072,
        sun: 0xffc090, sunI: 3.6, sunElev: 0.12,
        hemiSky: 0xd06a50, hemiGround: 0x553018, hemiI: 1.8,
        // #4904: sky-fill — cool dome bounce so horizontal surfaces read
        // #8227: the dusk legibility lift. The dusk sun sits at ~7°, so the
        // horizontal asphalt took ~12% of it and read as a black void (the
        // road band measured 21/255 against the 2D twin's 80). The fill is the
        // light that exists to lift horizontal surfaces; the ambient bounce
        // lifts the shade with it. Same hues — the palette does not move.
        fill: 0xa8bcd8, fillI: 3.0,
        amb: 0x6a4050, ambI: 2.0,
        mesa: 0x4e222c, floor: 0xa87850, plateau: 0xd8a888, hills: 0x6e3a44,
        starGain: 1, sunWash: 0xffffff,
        // #11094 (rung 7 art pass): the look page promises an "ember-orange sky
        // bleeding to deep blue" — the shipped ramp topped out at near-black
        // plum and ran maroon through the elevation band the camera actually
        // sees, so no blue ever landed in frame. The chase cam only frames the
        // dome's f≈0.43..0.50 slice (frame top ≈13° above the horizon), so the
        // blues are compressed into that band: deep-blue zenith through an
        // indigo at the frame top, bleeding into the untouched ember anchor.
        // Every stop at/below the horizon is stop-identical.
        sky: ['#0a1226', '#101a34', '#14203c', '#2c2c56', '#ff9050', '#e07038', '#8a3a28', '#40201a'],
    },
    noon: {
        fog: 0x9db2c2, fogD: 0.0048,
        sun: 0xfff6d0, sunI: 4.2, sunElev: 0.62,
        hemiSky: 0x9cc4e8, hemiGround: 0x6a5a44, hemiI: 2.2,
        amb: 0x94acc4, ambI: 1.1,
        fill: 0xcfe0f4, fillI: 0.4,
        mesa: 0x8a7080, floor: 0xb89468, plateau: 0xe8c898, hills: 0xa28d9c,
        starGain: 0.08, sunWash: 0xfff4da,
        sky: ['#1e4c8c', '#36649c', '#4c84bc', '#7cb0d8', '#a8d0e8', '#c8d8e0', '#9a8468', '#54443a'],
    },
    dawn: {
        fog: 0x8a6a78, fogD: 0.0062,
        sun: 0xffecc8, sunI: 3.8, sunElev: 0.28,
        hemiSky: 0x9a6a88, hemiGround: 0x4a3440, hemiI: 1.9,
        amb: 0x7a5a70, ambI: 1.0,
        fill: 0xb4c0e0, fillI: 0.7,
        mesa: 0x7a4c60, floor: 0xb08468, plateau: 0xe0b890, hills: 0x94647a,
        starGain: 0.45, sunWash: 0xffecd0,
        sky: ['#221a3e', '#40284c', '#6c3a5c', '#a04c64', '#e08858', '#ffb070', '#8a5048', '#38243a'],
    },
    heat: {
        // #12690 scout round 31: DRY LAKE BED's declared palette was never in
        // this table, so tintFor('heat') silently fell back to dusk and the
        // lake bed raced as a third sunset while its own track data, the 2D
        // twin's heat palette (skyTop #3a6ca8 -> skyMid #9cc4e0 -> skyLow
        // #f2ead2) and the #530 heat ambience all said glare. The twin's ramp
        // is the identity: a high white sun over a bleached lake bed, pale
        // haze, no stars. The #8227 lift is not needed here — the sun rides
        // above noon height, so horizontal surfaces take it head-on.
        fog: 0xc2d4e2, fogD: 0.0042,
        sun: 0xfff6dc, sunI: 4.3, sunElev: 0.68,
        hemiSky: 0xbcd8ee, hemiGround: 0x8a7050, hemiI: 2.3,
        amb: 0xbcccd8, ambI: 1.2,
        fill: 0xe6eef6, fillI: 0.5,
        mesa: 0xb09070, floor: 0xdcc094, plateau: 0xf0dcb4, hills: 0xc4a888,
        starGain: 0.04, sunWash: 0xfff8e4,
        sky: ['#2e5f9c', '#4a7cb4', '#74a0cc', '#a8c8e0', '#f2ead2', '#e6d4b0', '#c0a070', '#8a6a48'],
    },
}
export const SKY_STOPS = [0, 0.28, 0.38, 0.44, 0.49, 0.53, 0.62, 1]
export const tintFor = (id) => COURSE_TINTS[id] || COURSE_TINTS.dusk

// ---- #511 item 2 (rest): per-course env wash. #502 put sky/fog/lights on the
// course palette, but the #471 equirect wash that gives the liveries their
// sky-glass reflections stayed one hard-coded dusk canvas — Sandbank's noon
// bowls reflected sunset. Each palette carries the full wash law; dusk
// reproduces the shipped canvas, its zenith following the #11094 sky re-tune.
// Node-safe: plain data only.
export const ENV_WASHES = {
    dusk: {
        // #11094: the two zenith stops follow the sky re-tune above so the
        // liveries reflect the same deep-blue-to-ember law; horizon + sun shipped.
        stops: [['#101a34', 0], ['#1c2848', 0.36], ['#e07a38', 0.46], ['#8a4428', 0.56], ['#40281c', 1]],
        sun: ['#ffe6aa', '#ff9646'], sunX: 88, sunY: 28, sunR: 20,
    },
    noon: {
        stops: [['#1e4c8c', 0], ['#4c84bc', 0.36], ['#c8d8e0', 0.46], ['#b89468', 0.56], ['#54443a', 1]],
        sun: ['#fffae1', '#fff4da'], sunX: 88, sunY: 10, sunR: 24,
    },
    dawn: {
        stops: [['#221a3e', 0], ['#6c3a5c', 0.36], ['#ffb070', 0.46], ['#b08468', 0.56], ['#38243a', 1]],
        sun: ['#ffecd0', '#ffb070'], sunX: 88, sunY: 20, sunR: 22,
    },
    heat: {
        // #12690: the lake bed's liveries must mirror its own glare sky, not
        // another sunset (#511's law: every palette carries the full wash).
        stops: [['#2e5f9c', 0], ['#74a0cc', 0.36], ['#f2ead2', 0.46], ['#c0a070', 0.56], ['#8a6a48', 1]],
        sun: ['#fffdf0', '#ffe9b0'], sunX: 88, sunY: 8, sunR: 26,
    },
}
export const envWashFor = (id) => ENV_WASHES[id] || ENV_WASHES.dusk

// generic ribbon: sample(i) returns the two edge points in px (with height);
// closed ring, seam duplicated once for continuous UVs.
function buildRibbon(sample, vScale, colorAt, swapUV = false) {
    const pos = []
    const uv = []
    const col = []
    const idx = []
    const N = T.N
    for (let i = 0; i <= N; i++) {
        const j = i % N
        const s0 = sample(j)
        const v = T.pts[j].s * S * vScale
        pos.push(s0.ax * S, s0.ay, s0.az * S)
        pos.push(s0.bx * S, s0.by, s0.bz * S)
        // #6523: the wall ribbon is stood UP, so its default UV put the map's
        // x across the wall HEIGHT and y along the track — the strata bands
        // fell as vertical planks and the erosion ribs as horizontal seams.
        // swapUV turns the ribbon's own frame: x tiles along the track, and y
        // keys off WORLD height (not a 0..1 stretch, which let the bands bend
        // with the wall crest like wood grain) — beds read horizontal like the
        // real ones.
        if (swapUV) uv.push(v, s0.ay * vScale, v, s0.by * vScale)
        else uv.push(0, v, 1, v)
        if (colorAt) {
            const c = colorAt(j)
            col.push(c[0], c[1], c[2], c[0], c[1], c[2])
        }
        if (i < N) {
            const a = i * 2
            idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
        }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    if (colorAt) geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    return geo
}

// The road spans the full width, so build it directly (both edges on one band):
function roadGeo() {
    return buildRibbon((i) => {
        const p = T.pts[i]; const y = p.h * S
        const [pxu, pyu] = PERP(p.a)
        // #530: the bowl rolls about the tangent — the outside edge of a
        // banked bend sits ROAD_R·tan(p.bank) above the inside (track.js).
        const rb = T.ROAD_R * S * Math.tan(p.bank)
        return {
            ax: p.x + pxu * T.ROAD_R, ay: y + 0.06 + rb, az: p.y + pyu * T.ROAD_R,
            bx: p.x - pxu * T.ROAD_R, by: y + 0.06 - rb, bz: p.y - pyu * T.ROAD_R,
        }
    }, 1 / 5, (j) => {
        // #530 residual: asphalt darkens in dips (see aoShade).
        const s = aoShade(j)
        return [s, s, s]
    })
}

function kerbGeo(side) {
    return buildRibbon((i) => {
        const p = T.pts[i]; const y = p.h * S
        const [pxu, pyu] = PERP(p.a)
        // #530: the kerb inherits the bowl's roll at the asphalt edge, so the
        // painted band stays watertight with the road ribbon.
        const rb = S * Math.tan(p.bank)
        // #530 item 2: kerb depth follows the measured band ratio corner to corner.
        const kr = kerbOuterAt(i, side)
        return {
            ax: p.x + pxu * side * kr, ay: y + 0.07 + side * kr * rb, az: p.y + pyu * side * kr,
            bx: p.x + pxu * side * T.ROAD_R, by: y + 0.07 + side * T.ROAD_R * rb, bz: p.y + pyu * side * T.ROAD_R,
        }
    }, 1 / 0.85)
}

function gutterGeo(side) {
    return buildRibbon((i) => {
        const p = T.pts[i]; const y = p.h * S
        const [pxu, pyu] = PERP(p.a)
        // #530 item 2: the run-off's outer edge is the map-measured escape width
        // for THIS side (wallOffSideAt), so wide escapes and tree-tight legs read
        // differently corner to corner instead of one uniform ring.
        const w = wallOffSideAt(i, side)
        const kr = kerbOuterAt(i, side)
        // #530: the runoff eases from the bowl's roll at the kerb edge to
        // flat at the cliff foot — the wall geometry stays put.
        const rb = S * Math.tan(p.bank)
        return {
            ax: p.x + pxu * side * w, ay: y + 0.045, az: p.y + pyu * side * w,
            bx: p.x + pxu * side * kr, by: y + 0.045 + side * kr * rb, bz: p.y + pyu * side * kr,
        }
    }, 1 / 3, (j) => {
        // #530 residual: the run-off sinks with the asphalt into a dip.
        const s = aoShade(j)
        return [s, s, s]
    })
}

function wallGeo(side) {
    return buildRibbon((i) => {
        const p = T.pts[i]; const y = p.h * S
        const [pxu, pyu] = PERP(p.a)
        // offsetting to the INSIDE of a bend collapses the ring once the
        // offset exceeds the local turn radius — the ribbon folded into
        // jagged fins at the hairpins. Clamp inside-wall offsets under the
        // radius so the band stays a band (inside wallOffSideAt, #530 item 2).
        const w = wallOffSideAt(i, side)
        return {
            ax: p.x + pxu * side * w, ay: y + 0.02, az: p.y + pyu * side * w,
            bx: p.x + pxu * side * w, by: y + wallTopSideAt(i, side), bz: p.y + pyu * side * w,
        }
    }, 1 / 7, (j) => {
        // #530 residual: the stone sinks into shadow in a dip too (aoShade ×
        // the #478 per-section tint).
        const s = aoShade(j)
        const t = wallTint(j, side)
        return [t[0] * s, t[1] * s, t[2] * s]
    }, true)
}

function plateauGeo(side) {
    return buildRibbon((i) => {
        const p = T.pts[i]; const y = p.h * S
        const [pxu, pyu] = PERP(p.a)
        const w = wallOffSideAt(i, side)
        const o = w + 430
        const h = y + wallTopSideAt(i, side) - 0.25
        return {
            ax: p.x + pxu * side * o, ay: h, az: p.y + pyu * side * o,
            bx: p.x + pxu * side * w, by: h, bz: p.y + pyu * side * w,
        }
    }, 1 / 9)
}

// Node-safe audit surface for cometdrifthdcheck: ring counts, closures, and the
// hard fact the renderer claims — walls rise, the road is flat, nothing NaNs.
export function trackGeometryStats() {
    const probe = (geo) => {
        const p = geo.getAttribute('position')
        let nan = 0; let minY = Infinity; let maxY = -Infinity
        for (let i = 0; i < p.count; i++) {
            const x = p.getX(i); const y = p.getY(i); const z = p.getZ(i)
            if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) nan++
            minY = Math.min(minY, y); maxY = Math.max(maxY, y)
        }
        return { verts: p.count, nan, minY, maxY }
    }
    const geos = {
        road: roadGeo(),
        kerbL: kerbGeo(-1), kerbR: kerbGeo(1),
        gutterL: gutterGeo(-1), gutterR: gutterGeo(1),
        wallL: wallGeo(-1), wallR: wallGeo(1),
        plateauL: plateauGeo(-1), plateauR: plateauGeo(1),
    }
    const out = {}
    for (const k of Object.keys(geos)) out[k] = probe(geos[k])
    let offMin = Infinity; let offMax = -Infinity; let topMin = Infinity; let topMax = -Infinity
    const N = T.N
    const offL = new Array(N); const offR = new Array(N)
    const kerbL = new Array(N); const kerbR = new Array(N)
    for (let i = 0; i < N; i++) {
        const off = wallOffAt(i); const top = wallTopAt(i)
        offMin = Math.min(offMin, off); offMax = Math.max(offMax, off)
        topMin = Math.min(topMin, top); topMax = Math.max(topMax, top)
        offL[i] = wallOffSideAt(i, -1); offR[i] = wallOffSideAt(i, 1)
        kerbL[i] = kerbOuterAt(i, -1) - T.ROAD_R; kerbR[i] = kerbOuterAt(i, 1) - T.ROAD_R
    }
    const ctx = bandContext(T.id)
    const mean = (v) => v.reduce((a, x) => a + x, 0) / v.length
    const std = (v) => Math.sqrt(mean(v.map((x) => (x - mean(v)) ** 2)))
    const band = {
        id: T.id,
        has: ctx !== null,
        spanPx: ctx ? ctx.span : null,
        offL, offR, kerbL, kerbR,
        offStdL: std(offL), offStdR: std(offR),
        asymMean: mean(offL.map((x, i) => Math.abs(x - offR[i]))),
        kerbMin: Math.min(...kerbL, ...kerbR), kerbMax: Math.max(...kerbL, ...kerbR),
        offMinPx: Math.min(...offL, ...offR), offMaxPx: Math.max(...offL, ...offR),
    }
    return { stats: out, geos, band, laps: { vertsExpected: (N + 1) * 2 }, bounds: { offMin, offMax, topMin, topMax, simClampPx: 216, elevMin: T.hMin * S, elevMax: T.hMax * S, maxGrade: T.maxGrade } }
}

// ---- #478 item 3: wheel-spin blur, driver body, nose art, landing squash.
// All Node-safe pure math + geometry so cometdrifthdcheck can gate the laws
// without a browser.

// Spin blur law: spokes streak in above a trot and fully merge at top speed
// (top ~8.6 px/tick). 0 below 2.5, 1 by 7 — monotonic.
export const spinBlurAt = (v) => Math.min(1, Math.max(0, (v - 2.5) / 4.5))

// Landing squash law: suspension compresses under LOAD at crest/landing
// moments — the road slope dropping away while climbing into it at speed.
// 0 when the slope is steady, rising, or the kart is slow.
export const landingSquash = (prevGrade, grade, v) =>
    (v > 2 && prevGrade > 0.02 ? Math.min(0.16, Math.max(0, prevGrade - grade) * v * 1.4) : 0)

// Spoke set for one wheel: three bars per face (rolls with the wheel) plus a
// lagging ghost set whose opacity rides spinBlurAt — the streak. Shared per-kart
// materials so syncMeshes drives all four wheels with two uniform writes.
export function buildSpokes(sharpMat, ghostMat, { len = 0.32, faceX = 0.071, bar = 0.02 } = {}) {
    const sharp = new THREE.Group()
    const ghost = new THREE.Group()
    const barGeo = new THREE.BoxGeometry(bar, len, bar)
    for (const side of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
            const ang = (i * Math.PI) / 3
            const s = new THREE.Mesh(barGeo, sharpMat)
            s.rotation.x = ang; s.position.x = side * faceX
            sharp.add(s)
            const gh = new THREE.Mesh(barGeo, ghostMat)
            gh.rotation.x = ang - Math.PI / 12; gh.position.x = side * faceX
            ghost.add(gh)
        }
    }
    return { sharp, ghost }
}

// The driver: helmeted head, visor, torso, both arms reaching the wheel —
// the nubs that make an empty cockpit read as a person at speed.
export function buildDriver(accentHex) {
    const g = new THREE.Group()
    const suit = new THREE.MeshStandardMaterial({ color: 0x241c28, roughness: 0.85, metalness: 0.1 })
    const helm = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.4, metalness: 0.3 })
    const dark = new THREE.MeshStandardMaterial({ color: 0x14101a, roughness: 0.6 })
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 12, 10), helm)
    head.position.set(0, 0.52, 0)
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.055, 0.05), dark)
    visor.position.set(0, 0.53, 0.09)
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.16), suit)
    torso.position.set(0, 0.38, -0.02)
    const armGeo = new THREE.BoxGeometry(0.055, 0.055, 0.2)
    const armL = new THREE.Mesh(armGeo, suit); armL.position.set(-0.155, 0.42, 0.05); armL.rotation.x = -0.5
    const armR = new THREE.Mesh(armGeo, suit); armR.position.set(0.155, 0.42, 0.05); armR.rotation.x = -0.5
    g.add(head, visor, torso, armL, armR)
    g.userData.parts = ['head', 'visor', 'torso', 'armL', 'armR']
    return g
}

// Per-livery nose art beyond the one stripe: four deterministic motifs keyed
// to the driver index, so seven karts read as seven entries at a glance.
export function buildNoseArt(accentHex, variant) {
    const g = new THREE.Group()
    const m = new THREE.MeshStandardMaterial({ color: accentHex, metalness: 0.25, roughness: 0.35 })
    m.userData.ghost = true
    const v = ((variant | 0) % 4 + 4) % 4
    if (v === 0) {
        for (let i = 0; i < 2; i++) {
            const c = new THREE.Mesh(new THREE.BoxGeometry(0.26 - i * 0.08, 0.02, 0.05), m)
            c.position.set(0, 0.405, 0.44 + i * 0.12); g.add(c)
        }
    } else if (v === 1) {
        const a = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.02, 0.06), m); a.position.set(0, 0.405, 0.5); g.add(a)
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 0.4), m); b.position.set(0, 0.405, 0.62); g.add(b)
    } else if (v === 2) {
        for (const sx of [-1, 1]) {
            const s = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, 0.7), m)
            s.position.set(sx * 0.24, 0.405, 0.05); g.add(s)
        }
    } else {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.018, 6, 12), m)
        ring.rotation.x = Math.PI / 2; ring.position.set(0, 0.405, 0.72); g.add(ring)
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.02, 0.05), m); cap.position.set(0, 0.53, -0.52); g.add(cap)
    }
    return g
}

// ---- #8986 item 4: per-rival identity at chase distance.
// The seven liveries read as seven at the grid, but mid-pack at speed colour
// compresses — and the nose motifs face FORWARD, inside buildKart's view, so
// the GLB swap removes them with it and the chase camera only ever sees a
// rival's TAIL anyway. So each driver carries a rear glyph board: a dark plate
// with one of seven deterministic accent glyphs, mounted on the kart ROOT (like
// the driver) so it survives the model swap. The board tilts up toward the
// chase eye (rear-upper hemisphere law, gated in cometdrifthdpackcheck) and
// sits behind the tailgate, under the cage top. Node-safe: plain primitives.
export const REAR_ART = {
    // primitive fallback: over the wing (top 0.525), behind the brake lamps (z -0.631)
    primitive: { y: 0.56, z: -0.66 },
    // authored GLB (root units, measured from dune_buggy.glb): the cage/paint
    // mass never passes z -0.73, the chrome exhaust tail ends at z -0.77, the
    // cage tops at y 0.72 (whole model y 0.74), exhaust outlets exit y 0.221 —
    // the board sits behind the cage mass, under the top line, above the pipes.
    glb: { y: 0.58, z: -0.80 },
    plate: { w: 0.56, h: 0.26, t: 0.035, tilt: 0.30 },
    glyphEmissive: 0.45,
}
// One glyph per driver in the pack — the motif count IS the field size.
export const REAR_MOTIFS = 7

export function buildRearArt(accentHex, variant) {
    const g = new THREE.Group()
    const v = ((variant | 0) % REAR_MOTIFS + REAR_MOTIFS) % REAR_MOTIFS
    const plateMat = new THREE.MeshStandardMaterial({ color: 0x14101a, roughness: 0.7, metalness: 0.15 })
    const plate = new THREE.Mesh(new THREE.BoxGeometry(REAR_ART.plate.w, REAR_ART.plate.h, REAR_ART.plate.t), plateMat)
    g.add(plate)
    const m = new THREE.MeshStandardMaterial({
        color: accentHex, emissive: new THREE.Color(accentHex), emissiveIntensity: REAR_ART.glyphEmissive,
        metalness: 0.25, roughness: 0.35,
    })
    m.userData.ghost = true // the accent mirrors in the asphalt smear, like the trim
    const bar = (w, h, x, y, rot = 0) => {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.03), m)
        b.position.set(x, y, -0.03); b.rotation.z = rot; g.add(b)
    }
    const ring = (r, tube, seg, rotZ = 0) => {
        const t = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 6, seg), m)
        t.position.set(0, 0.005, -0.03); t.rotation.z = rotZ; g.add(t)
    }
    if (v === 0) { // twin chevrons over a bar
        bar(0.24, 0.045, -0.065, 0.05, 0.55); bar(0.24, 0.045, 0.065, 0.05, -0.55); bar(0.24, 0.045, 0, -0.06)
    } else if (v === 1) { // ring + centre dot
        ring(0.085, 0.026, 14)
        const d = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.03), m); d.position.set(0, 0.005, -0.03); g.add(d)
    } else if (v === 2) { // cross
        bar(0.3, 0.05, 0, 0.005, Math.PI / 4); bar(0.3, 0.05, 0, 0.005, -Math.PI / 4)
    } else if (v === 3) { // triple stripes
        for (const x of [-0.13, 0, 0.13]) bar(0.05, 0.22, x, 0.005)
    } else if (v === 4) { // arrow
        bar(0.26, 0.05, -0.04, 0.005)
        bar(0.14, 0.045, 0.11, 0.055, -0.7); bar(0.14, 0.045, 0.11, -0.045, 0.7)
    } else if (v === 5) { // diamond ring (a 4-segment torus reads as a diamond)
        ring(0.09, 0.026, 4)
    } else { // zigzag
        bar(0.18, 0.045, -0.08, 0.07); bar(0.18, 0.045, 0.08, 0.005); bar(0.18, 0.045, -0.08, -0.06)
    }
    g.rotation.x = REAR_ART.plate.tilt // face the rear-upper hemisphere the chase eye lives in
    g.userData.parts = ['plate']
    g.userData.variant = v
    return g
}

// ---- karts: exposed-wheel buggies assembled from primitives, livery per
// driver. Node-safe: plain materials, no textures.
// #8227: the livery glow. In canyon shade at a ~7° dusk sun a kart body reads
// as a silhouette whatever its livery, so every body material carries a low
// emissive of its own colour — the field reads by colour in shade. Low enough
// that lit surfaces stay lit by the sun, not by the paint; the ghost smear
// inherits it ×GHOST.emissive (0.12), well under the reflection's own law.
export const KART_EMISSIVE = 0.3

export function buildKart(hex, accentHex, variant = 0) {
    const g = new THREE.Group()
    const body = new THREE.MeshStandardMaterial({ color: hex, metalness: 0.3, roughness: 0.32, emissive: new THREE.Color(hex), emissiveIntensity: KART_EMISSIVE })
    body.userData.ghost = true // #1002: the livery is what the asphalt mirrors
    const dark = new THREE.MeshStandardMaterial({ color: 0x1c161e, metalness: 0.2, roughness: 0.7 })
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 1.0), body)
    chassis.position.y = 0.3
    g.add(chassis)
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.42), body)
    nose.position.set(0, 0.28, 0.62)
    g.add(nose)
    const pod = new THREE.BoxGeometry(0.14, 0.12, 0.55)
    const podL = new THREE.Mesh(pod, dark); podL.position.set(-0.3, 0.26, -0.05); g.add(podL)
    const podR = new THREE.Mesh(pod, dark); podR.position.set(0.3, 0.26, -0.05); g.add(podR)
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.05, 0.22), body)
    wing.position.set(0, 0.5, -0.52)
    g.add(wing)
    const strutGeo = new THREE.BoxGeometry(0.05, 0.18, 0.05)
    for (const sx of [-0.18, 0.18]) {
        const strut = new THREE.Mesh(strutGeo, dark)
        strut.position.set(sx, 0.4, -0.5)
        g.add(strut)
    }
    // #471: the boxes read toy-like — cockpit hollow, nose stripe, brake lights
    const cockpit = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.5), dark)
    cockpit.position.set(0, 0.36, 0.02)
    g.add(cockpit)
    const stripeMat = new THREE.MeshStandardMaterial({ color: accentHex, emissive: new THREE.Color(accentHex), emissiveIntensity: 0.18, metalness: 0.25, roughness: 0.35 })
    stripeMat.userData.ghost = true
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.5), stripeMat)
    stripe.position.set(0, 0.41, 0.55)
    g.add(stripe)
    const brakeMat = new THREE.MeshStandardMaterial({ color: 0x601010, emissive: 0xff2010, emissiveIntensity: BRAKE_IDLE, roughness: 0.6 })
    const brakes = []
    for (const sx of [-0.2, 0.2]) {
        const bl = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.02), brakeMat)
        bl.position.set(sx, 0.5, -0.631)
        g.add(bl)
        brakes.push(bl)
    }
    // #478 item 3: the boxed helmet/visor moved into buildDriver (index.jsx
    // mounts it on every kart, primitive or GLB, so the driver survives the
    // model swap). Per-livery nose art past the single stripe:
    const noseArt = buildNoseArt(accentHex, variant)
    g.add(noseArt)
    g.userData.noseArt = noseArt
    const wheelGeo = new THREE.CylinderGeometry(0.21, 0.21, 0.13, 14)
    wheelGeo.rotateZ(Math.PI / 2)
    // #478 item 3: accent spokes + lagging ghosts — sharp at rest, merged into
    // a streak at top speed (opacities driven by spinBlurAt in syncMeshes).
    const spinMats = {
        sharp: new THREE.MeshStandardMaterial({ color: accentHex, metalness: 0.45, roughness: 0.4, transparent: true, opacity: 1 }),
        ghost: new THREE.MeshStandardMaterial({ color: accentHex, metalness: 0.45, roughness: 0.4, transparent: true, opacity: 0 }),
    }
    const wheels = []
    const wheelDefs = []
    const mk = (sx, sz, front) => {
        const pivot = new THREE.Group()
        pivot.position.set(sx * 0.42, 0.24, sz)
        const w = new THREE.Mesh(wheelGeo, dark)
        pivot.add(w)
        const sp = buildSpokes(spinMats.sharp, spinMats.ghost)
        // on the PIVOT (not the rolling mesh): the roll list drives them once
        pivot.add(sp.sharp, sp.ghost)
        g.add(pivot)
        if (front) wheels.push(pivot)
        wheelDefs.push({ node: pivot, front, baseQuat: pivot.quaternion.clone(), steerSign: 1, rollSign: 1, meshes: [w, sp.sharp, sp.ghost] })
    }
    mk(-1, 0.52, true); mk(1, 0.52, true); mk(-1, -0.45, false); mk(1, -0.45, false)
    g.userData.wheels = wheels
    g.userData.wheelDefs = wheelDefs
    g.userData.spinMats = spinMats
    g.userData.body = body
    g.userData.brakes = brakes
    return g
}

// #477: sim heading -> three yaw. The sim drives along (cos a, sin a) in the
// (x,y) px plane, mapped to world (X,Z) = (x*S, y*S) with up +Y. The buggy's
// nose is local +Z, and rotating +Z by yaw θ lands it on (sin θ, cos θ); to
// chase (cos a, sin a) we need θ = π/2 − a. The old −a pointed the nose 90°
// off — Jon's "drives as if its front were the driver's left door" bug.
export const kartYaw = (a) => Math.PI / 2 - a

// Model footprint: the GLB is ~3.4 m / 1.46 m wide; the road half-width is
// ROAD_R·S ≈ 2.33u and kartR·S ≈ 0.57u, so the authored buggy scales to about
// a kart's footprint at ~0.48×.
export const BUGGY_SCALE = 0.48

// #481 item 2: the blob shadow was a 0.72r disc fixed to world Z — too big
// for the 0.48× buggy and misaligned the moment the kart pointed anywhere but
// down the axis. Measured from the real GLB bounds: paint+cage span z −1.61..1.83
// (3.44 m) and wheels span x ±0.99 (1.98 m), so the footprint is the ellipse
// the shadow must hug.
export const BUGGY_FOOT = { l: +(3.44 * BUGGY_SCALE).toFixed(3), w: +(1.98 * BUGGY_SCALE).toFixed(3) }

// Two-pass ellipse (Node-safe: no canvas texture): a soft wide halo under a
// tighter dark core fakes the penumbra. Callers steer rotation.y by kartYaw.
export function makeBlobShadow() {
    const g = new THREE.Group()
    const ellipse = (sx, sz) => {
        const geo = new THREE.CircleGeometry(0.5, 20)
        geo.rotateX(-Math.PI / 2)
        geo.scale(sx, 1, sz)
        return geo
    }
    const mk = (sx, sz, opacity) => new THREE.Mesh(
        ellipse(sx * BUGGY_FOOT.w, sz * BUGGY_FOOT.l),
        new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity, depthWrite: false }))
    const halo = mk(1.14, 1.08, 0.14)
    const core = mk(0.8, 0.78, 0.32)
    g.add(halo, core)
    g.userData.parts = ['halo', 'core']
    g.userData.halo = halo
    g.userData.core = core
    return g
}

// #1002: kart reflections. A real probe mirror is out of reach on this
// budget (the README's standing gap), so the asphalt gets the agreed cheap
// version: a stretched, flattened, livery-darkened GHOST under each kart.
// Only meshes whose material carries `userData.ghost` join the clone (body +
// accent trim — the dark wheels are already owned by the blob shadow), the
// clone shares geometry, and each ghost material is its own instance so the
// per-kart opacity can ride distance and speed.
export const GHOST = {
    dark: 0.42,      // livery darken — a smear of the car, not a second car
    emissive: 0.12,  // lamps do not glow in the reflection
    flatten: 0.30,   // y squash: the smear lies on the road
    stretchK: 0.035, // per speed unit the smear stretches along the nose
    stretchMax: 0.45,
    range: 34,       // world units from the camera — ghosts beyond this are gone
    y: 0.03,         // just above the asphalt, under the blob shadow plane
    base: 0.5,       // opacity at the camera, fading linearly to 0 at range
}
export function buildKartGhost(source) {
    const g = new THREE.Group()
    const mats = []
    const cache = new Map()
    const drop = []
    const clone = source.clone(true)
    clone.traverse((o) => {
        if (!o.isMesh) return
        const src = o.material
        if (!src || !src.userData || !src.userData.ghost) { drop.push(o); return }
        if (!cache.has(src)) {
            const m = src.clone()
            m.color.multiplyScalar(GHOST.dark)
            if (m.emissive) { m.emissive.multiplyScalar(GHOST.emissive) }
            m.transparent = true
            m.opacity = 0
            m.depthWrite = false
            m.envMap = null
            m.envMapIntensity = 0
            cache.set(src, m)
            mats.push(m)
        }
        o.material = cache.get(src)
    })
    for (const o of drop) { const p = o.parent; if (p) p.remove(o) }
    g.add(clone)
    return { group: g, mats }
}

// #995: the dusk sun hangs low at a fixed azimuth, so a shadow falls AWAY
// from it, not under the kart's nose — the halo counter-rotates against the
// yaw-steered group to hold the world-fixed sun line, stretches along it, and
// softens as the kart rides higher (crests and banked rims lift the body off
// its own shadow). Pure so cometdrifthdsandcheck gates the law at Node.
export const SUN_SHADOW = { az: 0.92, stretch: 1.7, core: 0.32, halo: 0.14, liftK: 0.3 }
export function sunShadow(h) {
    const lift = Math.max(0, h)
    const soft = 1 - Math.min(0.5, lift * SUN_SHADOW.liftK)
    return {
        az: SUN_SHADOW.az,
        stretch: SUN_SHADOW.stretch + Math.min(0.6, lift * 0.25),
        core: +(SUN_SHADOW.core * soft).toFixed(3),
        halo: +(SUN_SHADOW.halo * soft).toFixed(3),
    }
}

// #481 item 4: exhaust outlets from the authored model, not guessed — the
// chrome pipes run the flanks (x ±0.70 m) and exit at the tail (z −1.61 m,
// y ≈ 0.46 m). In kart-root units (the group scales by BUGGY_SCALE).
export const BUGGY_EXHAUST = { x: 0.70, y: 0.46, z: -1.61 }
export const exhaustOutlets = () => [1, -1].map((s) => ({
    x: +(s * BUGGY_EXHAUST.x * BUGGY_SCALE).toFixed(3),
    y: +(BUGGY_EXHAUST.y * BUGGY_SCALE).toFixed(3),
    z: +(BUGGY_EXHAUST.z * BUGGY_SCALE).toFixed(3),
}))

// #481 item 3: taillights are lamps, not off-black — a dim idle glow so they
// read as lenses before the brake pedal, full blaze behind it.
export const BRAKE_IDLE = 0.35
export const BRAKE_ON = 1.8

// #481 item 5: front-wheel steer travel — 0.45 rad read stiff against the
// body's drift rotation at speed.
export const STEER_MAX = 0.62

// Cached GLB load. Browser-only: dynamic-imports GLTFLoader so importing this
// module in Node (the harness) never pulls DOM/WebGL code. Resolves null on any
// failure so the caller can keep the primitive fallback — the race never dies.
let buggyPromise = null
export function loadBuggy() {
    if (!buggyPromise) {
        buggyPromise = (async () => {
            const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
            const url = `${import.meta.env.BASE_URL || '/'}models/vehicles/dune_buggy.glb`
            const gltf = await new GLTFLoader().loadAsync(url)
            return gltf.scene
        })().catch(() => null)
    }
    return buggyPromise
}

// Wire a cloned dune buggy for one driver: deep-clone every material so rival
// liveries don't bleed, recolour Paint_Orange (body) and Accent_Yellow (trim),
// arm the taillights as brake lamps, and collect the four wheel pivots with the
// signs that make them spin/steer correctly through the model's baked 180° flip
// on the right-hand nodes (derivation and proof in scripts/cometdrifthdcheck).
export function decorateBuggy(root, hex, accentHex) {
    const matCache = new Map()
    let body = null
    let brakeMat = null
    root.traverse((o) => {
        if (!o.isMesh) return
        if (!matCache.has(o.material)) matCache.set(o.material, o.material.clone())
        const m = matCache.get(o.material)
        o.material = m
        const nm = m.name || ''
        if (nm === 'Paint_Orange') { m.color = new THREE.Color(hex); m.emissive = new THREE.Color(hex); m.emissiveIntensity = KART_EMISSIVE; m.userData.ghost = true; body = m }
        else if (nm === 'Accent_Yellow') { m.color = new THREE.Color(accentHex); m.emissive = new THREE.Color(accentHex); m.emissiveIntensity = 0.22; m.userData.ghost = true }
        else if (nm === 'Taillight_Red') { m.emissive = new THREE.Color(0xff2010); m.emissiveIntensity = BRAKE_IDLE; brakeMat = m }
    })
    const wheels = []
    // #478 item 3: accent spokes + ghosts on the authored wheels too, sized in
    // buggy metres (the group later scales by BUGGY_SCALE). They inherit the
    // pivot's baked flip and join the roll list, so they spin with the tires.
    const spinMats = {
        sharp: new THREE.MeshStandardMaterial({ color: accentHex, metalness: 0.45, roughness: 0.4, transparent: true, opacity: 1 }),
        ghost: new THREE.MeshStandardMaterial({ color: accentHex, metalness: 0.45, roughness: 0.4, transparent: true, opacity: 0 }),
    }
    for (const [name, side, front] of [['Wheel_FL', 1, true], ['Wheel_FR', -1, true], ['Wheel_RL', 1, false], ['Wheel_RR', -1, false]]) {
        const node = root.getObjectByName(name)
        if (!node) continue
        const meshes = node.children.filter((c) => c.isMesh)
        const sp = buildSpokes(spinMats.sharp, spinMats.ghost, { len: 0.66, faceX: 0.17, bar: 0.05 })
        node.add(sp.sharp, sp.ghost)
        wheels.push({ node, front, side, baseQuat: node.quaternion.clone(), steerSign: side, rollSign: side, meshes: [...meshes, sp.sharp, sp.ghost] })
    }
    return { group: root, body, brakeMat, wheels, spinMats }
}

// #7069: one soft elliptical sprite shared by every particle and streak
// material — white RGB, alpha falls off from the centre ((1-r²)²), so additive
// neighbours melt into glowing dots/dashes instead of hard square sprites or
// torn-tape ribbons. DataTexture, never canvas: cometdrifthdcheck builds these
// pools headless in Node.
let softDashTex = null
function softDash() {
    if (softDashTex) return softDashTex
    const TS = 32
    const texData = new Uint8Array(TS * TS * 4)
    for (let ty = 0; ty < TS; ty++) {
        for (let tx = 0; tx < TS; tx++) {
            const u = ((tx + 0.5) / TS) * 2 - 1
            const v = ((ty + 0.5) / TS) * 2 - 1
            const d = u * u + v * v
            const a = Math.max(0, 1 - d)
            const o = (ty * TS + tx) * 4
            texData[o] = 255; texData[o + 1] = 255; texData[o + 2] = 255
            texData[o + 3] = Math.round(255 * a * a)
        }
    }
    softDashTex = new THREE.DataTexture(texData, TS, TS, THREE.RGBAFormat)
    softDashTex.needsUpdate = true
    return softDashTex
}

// ---- #9952: camera-facing billboard quad fields — the WebGPU fallback for
// Points draws. The r180 WebGPU backend drops Points topology downstream of
// the PointsMaterial→PointsNodeMaterial conversion (bisect e6107b6: meshes
// survive, ?nopost=1 clears the TSL chain), so on that backend every point
// pool and the star field swap for quads built here. MeshBasicMaterial draws
// on every backend; 4 verts per particle, one soft-dot UV set per quad.
// Node-safe (pure BufferGeometry), like the pools themselves.
export function makeBillboardQuadGeometry(count) {
    const pos = new Float32Array(count * 4 * 3)
    const col = new Float32Array(count * 4 * 3)
    const uv = new Float32Array(count * 4 * 2)
    const idx = new Uint16Array(count * 6)
    for (let i = 0; i < count; i++) {
        const b = i * 4; const q = i * 8
        idx[i * 6] = b; idx[i * 6 + 1] = b + 1; idx[i * 6 + 2] = b + 2
        idx[i * 6 + 3] = b; idx[i * 6 + 4] = b + 2; idx[i * 6 + 5] = b + 3
        uv[q] = 0; uv[q + 1] = 0; uv[q + 2] = 1; uv[q + 3] = 0
        uv[q + 4] = 1; uv[q + 5] = 1; uv[q + 6] = 0; uv[q + 7] = 1
    }
    const geo = new THREE.BufferGeometry()
    const posAttr = new THREE.BufferAttribute(pos, 3)
    posAttr.setUsage(THREE.DynamicDrawUsage)
    const colAttr = new THREE.BufferAttribute(col, 3)
    colAttr.setUsage(THREE.DynamicDrawUsage)
    geo.setAttribute('position', posAttr)
    geo.setAttribute('color', colAttr)
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    geo.setIndex(new THREE.BufferAttribute(idx, 1))
    return { geo, posAttr, colAttr }
}

// ---- GPU particles: pooled additive point systems (sparks, dust, flames).
// Positions/velocities are integrated here at tick rate; the pool is fixed so
// allocation never happens mid-race. Node-safe: the shared soft sprite is a
// DataTexture (no canvas), so the check can still count pools headless.
// #9952: each pool builds its quad fallback object alongside the points;
// useQuads(true) swaps the render object when the backend is WebGPU.
export function makePool(count, size) {
    const pos = new Float32Array(count * 3)
    // #8572: dead particles are PARKED below the world floor, never left at
    // their last spot. An additive pool's zeroed colour adds nothing, but the
    // dust pool runs NormalBlending — there a zeroed colour rasterizes as a
    // black dot on the track. step() and clear() keep them parked.
    for (let i = 0; i < count; i++) pos[i * 3 + 1] = -9999
    const col = new Float32Array(count * 3)
    const vel = new Float32Array(count * 3)
    const life = new Float32Array(count)
    const maxLife = new Float32Array(count)
    const geo = new THREE.BufferGeometry()
    const posAttr = new THREE.BufferAttribute(pos, 3)
    posAttr.setUsage(THREE.DynamicDrawUsage)
    const colAttr = new THREE.BufferAttribute(col, 3)
    colAttr.setUsage(THREE.DynamicDrawUsage)
    geo.setAttribute('position', posAttr)
    geo.setAttribute('color', colAttr)
    const mat = new THREE.PointsMaterial({
        size, vertexColors: true, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, sizeAttenuation: true, opacity: 1,
        map: softDash(),
    })
    const points = new THREE.Points(geo, mat)
    points.frustumCulled = false
    // #9952: the quad fallback object — built alongside, swapped into the
    // scene by useQuads() when the backend resolves to WebGPU.
    const q = makeBillboardQuadGeometry(count)
    const qp = q.posAttr.array
    const qc = q.colAttr.array
    const quadMat = new THREE.MeshBasicMaterial({
        vertexColors: true, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, side: THREE.DoubleSide, map: softDash(),
    })
    const quads = new THREE.Mesh(q.geo, quadMat)
    quads.frustumCulled = false
    let quadMode = false
    const qRight = new THREE.Vector3()
    const qUp = new THREE.Vector3()
    // one particle's billboard: center ± right·half ± up·half, uniform colour
    const writeQuad = (i, hx, hy, hz, ax, ay, az, bx, by, bz, r, g, bl) => {
        const b = i * 12
        qp[b] = hx - ax - bx; qp[b + 1] = hy - ay - by; qp[b + 2] = hz - az - bz
        qp[b + 3] = hx + ax - bx; qp[b + 4] = hy + ay - by; qp[b + 5] = hz + az - bz
        qp[b + 6] = hx + ax + bx; qp[b + 7] = hy + ay + by; qp[b + 8] = hz + az + bz
        qp[b + 9] = hx - ax + bx; qp[b + 10] = hy - ay + by; qp[b + 11] = hz - az + bz
        qc[b] = r; qc[b + 1] = g; qc[b + 2] = bl
        qc[b + 3] = r; qc[b + 4] = g; qc[b + 5] = bl
        qc[b + 6] = r; qc[b + 7] = g; qc[b + 8] = bl
        qc[b + 9] = r; qc[b + 10] = g; qc[b + 11] = bl
    }
    const parkQuads = () => {
        for (let i = 0; i < count; i++) writeQuad(i, pos[i * 3], -9999, pos[i * 3 + 2], 0, 0, 0, 0, 0, 0, 0, 0, 0)
        q.posAttr.needsUpdate = true
        q.colAttr.needsUpdate = true
    }
    let head = 0
    let alive = 0
    const tmp = new THREE.Color()
    return {
        points,
        quads,
        get aliveCount() { return alive },
        // #9952: switch the pool's render object. At switch time the quad
        // material mirrors the points material (index.jsx pokes map/blending
        // on .points.material after construction), and every particle parks
        // so a NormalBlending dust never flashes a stale dot on the swap frame.
        useQuads(on) {
            quadMode = !!on
            if (quadMode) {
                quadMat.map = mat.map
                quadMat.blending = mat.blending
                quadMat.opacity = mat.opacity
                quadMat.needsUpdate = true
                parkQuads()
            }
        },
        spawn(x, y, z, vx, vy, vz, ttl, colorHex) {
            const i = head; head = (head + 1) % count
            pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z
            vel[i * 3] = vx; vel[i * 3 + 1] = vy; vel[i * 3 + 2] = vz
            life[i] = ttl; maxLife[i] = ttl
            tmp.set(colorHex)
            col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b
        },
        step(gravity, floor = 0, camera = null) {
            // #9952: billboard axes + world half-size for the quad fallback.
            // Point parity: a point of material size s covers s·(H/2)/d device
            // px (three's sizeAttenuation law); a camera-facing quad of world
            // height h covers h·H/(2·d·tan(fov/2)) — equal for h = s·tan(fov/2),
            // constant per pool, so the pixel falloff with distance comes from
            // the projection itself. Identity axes headless (the check never
            // enters quad mode).
            let rx = 1, ry = 0, rz = 0, ux = 0, uy = 1, uz = 0
            let half = 0
            if (quadMode) {
                half = 0.5 * size * Math.tan((camera && camera.fov ? camera.fov : 60) * Math.PI / 360)
                if (camera && camera.quaternion) {
                    qRight.set(1, 0, 0).applyQuaternion(camera.quaternion)
                    qUp.set(0, 1, 0).applyQuaternion(camera.quaternion)
                    rx = qRight.x; ry = qRight.y; rz = qRight.z
                    ux = qUp.x; uy = qUp.y; uz = qUp.z
                }
            }
            const ax = rx * half, ay = ry * half, az = rz * half
            const bx = ux * half, by = uy * half, bz = uz * half
            let n = 0
            for (let i = 0; i < count; i++) {
                if (life[i] <= 0) {
                    col[i * 3] = 0; col[i * 3 + 1] = 0; col[i * 3 + 2] = 0; pos[i * 3 + 1] = -9999
                    if (quadMode) writeQuad(i, pos[i * 3], -9999, pos[i * 3 + 2], 0, 0, 0, 0, 0, 0, 0, 0, 0)
                    continue
                }
                life[i]--
                pos[i * 3] += vel[i * 3]; pos[i * 3 + 1] += vel[i * 3 + 1]; pos[i * 3 + 2] += vel[i * 3 + 2]
                vel[i * 3 + 1] += gravity
                const f = life[i] / maxLife[i]
                col[i * 3] *= 0.86 + 0.12 * f
                col[i * 3 + 1] *= 0.86 + 0.12 * f
                col[i * 3 + 2] *= 0.86 + 0.12 * f
                if (pos[i * 3 + 1] < floor) pos[i * 3 + 1] = floor
                if (quadMode) writeQuad(i, pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], ax, ay, az, bx, by, bz, col[i * 3], col[i * 3 + 1], col[i * 3 + 2])
                n++
            }
            alive = n
            if (quadMode) { q.posAttr.needsUpdate = true; q.colAttr.needsUpdate = true }
            else { posAttr.needsUpdate = true; colAttr.needsUpdate = true }
        },
        clear() {
            life.fill(0); col.fill(0); alive = 0
            for (let i = 0; i < count; i++) pos[i * 3 + 1] = -9999 // #8572: park, don't leave on-track
            posAttr.needsUpdate = true; colAttr.needsUpdate = true
            if (quadMode) parkQuads()
        },
        // #1016: bright live particles for the 2D bloom fallback (refuge tier).
        glowEntries(minLuma) {
            const out = []
            for (let i = 0; i < count; i++) {
                if (life[i] <= 0) continue
                const luma = 0.2126 * col[i * 3] + 0.7152 * col[i * 3 + 1] + 0.0722 * col[i * 3 + 2]
                if (luma < minLuma) continue
                out.push({ x: pos[i * 3], y: pos[i * 3 + 1], z: pos[i * 3 + 2], r: col[i * 3], g: col[i * 3 + 1], b: col[i * 3 + 2], f: life[i] / maxLife[i] })
            }
            return out
        },
    }
}

// ---- gold streaks (#478 item 4): camera-aligned additive quads, not tripled
// points. Each live streak billboards onto the camera plane: its long axis is
// the velocity projected into that plane (screen-right fallback when velocity
// points at/away from the viewer), so a dash always reads as a motion dash at
// any camera angle and never smears into depth. Head/tail taper + per-tick
// fade match the point pools' look. Node-safe: without a camera the axes are
// identity, so the check can measure quad geometry with no renderer.
export const streakLen = (len, speed) => len * (0.3 + 0.7 * Math.min(1, speed / 0.05))
export function makeStreakPool(count, opts = {}) {
    const width = opts.width || 0.075
    const pos = new Float32Array(count * 4 * 3)
    const col = new Float32Array(count * 4 * 3)
    const idx = new Uint16Array(count * 6)
    // #7069: per-quad UVs so the soft-dash map can fade every edge. The raw
    // quads read as torn gold tape at race scale — hard rectangle silhouettes
    // stacked per tick zigzagged under the kart instead of glowing.
    const uv = new Float32Array(count * 4 * 2)
    for (let i = 0; i < count; i++) {
        const b = i * 4; const q = i * 8
        idx[i * 6] = b; idx[i * 6 + 1] = b + 1; idx[i * 6 + 2] = b + 2
        idx[i * 6 + 3] = b; idx[i * 6 + 4] = b + 2; idx[i * 6 + 5] = b + 3
        uv[q] = 0; uv[q + 1] = 0; uv[q + 2] = 1; uv[q + 3] = 0
        uv[q + 4] = 1; uv[q + 5] = 1; uv[q + 6] = 0; uv[q + 7] = 1
    }
    const geo = new THREE.BufferGeometry()
    const posAttr = new THREE.BufferAttribute(pos, 3)
    posAttr.setUsage(THREE.DynamicDrawUsage)
    const colAttr = new THREE.BufferAttribute(col, 3)
    colAttr.setUsage(THREE.DynamicDrawUsage)
    geo.setAttribute('position', posAttr)
    geo.setAttribute('color', colAttr)
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
    geo.setIndex(new THREE.BufferAttribute(idx, 1))
    const mat = new THREE.MeshBasicMaterial({
        vertexColors: true, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, side: THREE.DoubleSide, map: softDash(),
    })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.frustumCulled = false
    const x = new Float32Array(count); const y = new Float32Array(count); const z = new Float32Array(count)
    const vx = new Float32Array(count); const vy = new Float32Array(count); const vz = new Float32Array(count)
    const life = new Float32Array(count); const maxLife = new Float32Array(count)
    const len = new Float32Array(count)
    const r = new Float32Array(count); const g = new Float32Array(count); const b = new Float32Array(count)
    let head = 0
    let alive = 0
    const tint = new THREE.Color()
    const right = new THREE.Vector3()
    const dir = new THREE.Vector3()
    const axis = new THREE.Vector3()
    const side = new THREE.Vector3()
    return {
        mesh,
        get aliveCount() { return alive },
        spawn(px, py, pz, ivx, ivy, ivz, ttl, colorHex, streakLen0) {
            const i = head; head = (head + 1) % count
            x[i] = px; y[i] = py; z[i] = pz
            vx[i] = ivx; vy[i] = ivy; vz[i] = ivz
            life[i] = ttl; maxLife[i] = ttl
            len[i] = streakLen0 || 0.28
            tint.set(colorHex)
            r[i] = tint.r; g[i] = tint.g; b[i] = tint.b
        },
        step(gravity, floor = 0, camera = null) {
            if (camera && camera.quaternion) {
                right.set(1, 0, 0).applyQuaternion(camera.quaternion)
                dir.set(0, 0, -1).applyQuaternion(camera.quaternion)
            } else {
                right.set(1, 0, 0); dir.set(0, 0, -1)
            }
            let n = 0
            for (let i = 0; i < count; i++) {
                const vb = i * 12
                if (life[i] <= 0) { col.fill(0, vb, vb + 12); continue }
                life[i]--
                x[i] += vx[i]; y[i] += vy[i]; z[i] += vz[i]
                vy[i] += gravity
                if (y[i] < floor) y[i] = floor
                const f = life[i] / maxLife[i]
                const k = 0.86 + 0.12 * f
                r[i] *= k; g[i] *= k; b[i] *= k
                const dot = vx[i] * dir.x + vy[i] * dir.y + vz[i] * dir.z
                axis.set(vx[i] - dir.x * dot, vy[i] - dir.y * dot, vz[i] - dir.z * dot)
                const spdSq = vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i]
                if (axis.lengthSq() < 0.01 * spdSq + 1e-12) axis.copy(right)
                axis.normalize()
                side.crossVectors(axis, dir)
                if (side.lengthSq() < 1e-9) side.set(0, 1, 0)
                side.normalize()
                const Lh = streakLen(len[i], Math.hypot(vx[i], vy[i], vz[i])) * 0.5
                const Wh = width * 0.5
                const hx = x[i]; const hy = y[i]; const hz = z[i]
                const ax = axis.x * Lh; const ay = axis.y * Lh; const az = axis.z * Lh
                const sx = side.x * Wh; const sy = side.y * Wh; const sz = side.z * Wh
                pos[vb] = hx - ax - sx; pos[vb + 1] = hy - ay - sy; pos[vb + 2] = hz - az - sz
                pos[vb + 3] = hx + ax - sx; pos[vb + 4] = hy + ay - sy; pos[vb + 5] = hz + az - sz
                pos[vb + 6] = hx + ax + sx; pos[vb + 7] = hy + ay + sy; pos[vb + 8] = hz + az + sz
                pos[vb + 9] = hx - ax + sx; pos[vb + 10] = hy - ay + sy; pos[vb + 11] = hz - az + sz
                const tr = r[i] * 0.35; const tg = g[i] * 0.35; const tb = b[i] * 0.35
                col[vb] = tr; col[vb + 1] = tg; col[vb + 2] = tb
                col[vb + 3] = r[i]; col[vb + 4] = g[i]; col[vb + 5] = b[i]
                col[vb + 6] = r[i]; col[vb + 7] = g[i]; col[vb + 8] = b[i]
                col[vb + 9] = tr; col[vb + 10] = tg; col[vb + 11] = tb
                n++
            }
            alive = n
            posAttr.needsUpdate = true
            colAttr.needsUpdate = true
        },
        clear() {
            life.fill(0); col.fill(0); alive = 0
            posAttr.needsUpdate = true; colAttr.needsUpdate = true
        },
        // #1016: bright live streak heads for the 2D bloom fallback (refuge tier).
        glowEntries(minLuma) {
            const out = []
            for (let i = 0; i < count; i++) {
                if (life[i] <= 0) continue
                const luma = 0.2126 * r[i] + 0.7152 * g[i] + 0.0722 * b[i]
                if (luma < minLuma) continue
                out.push({ x: x[i], y: y[i], z: z[i], r: r[i], g: g[i], b: b[i], f: life[i] / maxLife[i] })
            }
            return out
        },
    }
}

// ---- #1016: the 2D bloom fallback for the classic-WebGL refuge. The refuge
// builds no TSL post chain (no WebGPU/node backend), so the gold-spark payoff
// goes flat there. This is the cheap substitute: the shell hands it the pools'
// bright heads (pool.glowEntries(minLuma)) plus the live camera, and gets back
// additive screen-space glow discs — the same "gold only" law the node chain's
// luminance threshold enforces, in the linear working space three colours in:
// gold heads (luma ≈0.68) pass, violet (0.31) / blue (0.43) and the dusk sky
// never do, and the per-tick ×0.86 decay fades each disc as its spark dies.
// Pure + deterministic: Node and browser agree, so cometdrifthdcheck can gate
// the law headlessly.
export const BLOOM2D_MIN_LUMA = 0.55
export const BLOOM2D_SPREAD = 1.85
export const BLOOM2D_MAX_DISCS = 48
export const bloomLuma = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b
export function bloomDiscs(entries, camera, W, H, opts = {}) {
    const minLuma = opts.minLuma ?? BLOOM2D_MIN_LUMA
    const spread = opts.spread ?? BLOOM2D_SPREAD
    const focal = (H * 0.5) / Math.tan(((camera.fov || 64) * Math.PI) / 360)
    const out = []
    const v = new THREE.Vector3()
    const c = new THREE.Vector3()
    camera.getWorldPosition(c)
    for (const e of entries) {
        const luma = bloomLuma(e.r, e.g, e.b)
        if (luma < minLuma) continue
        v.set(e.x, e.y, e.z)
        const dist = v.distanceTo(c)
        if (dist < 1e-6) continue
        v.project(camera)
        if (v.z > 1) continue
        const sx = (v.x * 0.5 + 0.5) * W
        const sy = (-v.y * 0.5 + 0.5) * H
        if (sx < -80 || sx > W + 80 || sy < -80 || sy > H + 80) continue
        const rad = Math.min(58, Math.max(4, focal * spread / dist))
        out.push({ x: sx, y: sy, r: rad, a: Math.min(0.45, luma * 0.55 * (0.35 + 0.65 * (e.f ?? 1))), c: [e.r, e.g, e.b] })
    }
    out.sort((p, q) => q.r - p.r)
    return out.slice(0, opts.maxDiscs ?? BLOOM2D_MAX_DISCS)
}

// ---- dusk sky: banding breakers + twinkling stars (#478 item 6). Node-safe
// laws. The 8-bit dusk gradient bands visibly on OLED/phones, so the sky
// texture gets a deterministic ±DITHER_AMP hash noise: same pixels, same
// noise, every boot. Stars live ONLY in the upper band (dir.y >= STAR_Y_MIN)
// so the dusk rim and the sun stay clean, and twinkle() is the brightness law
// the shell animates per tick — additive points, never geometry churn.
export const DITHER_AMP = 1.5
const ihash = (x, y) => {
    let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295
}
export const skyNoise = (x, y) => (ihash(x, y) - 0.5) * 2 * DITHER_AMP
export function applySkyDither(data, w, h, amp = DITHER_AMP) {
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const i = (y * w + x) * 4
            const n = (ihash(x, y) - 0.5) * 2 * amp
            data[i] = Math.min(255, Math.max(0, data[i] + n))
            data[i + 1] = Math.min(255, Math.max(0, data[i + 1] + n))
            data[i + 2] = Math.min(255, Math.max(0, data[i + 2] + n))
        }
    }
    return data
}
export const STAR_COUNT = 56
export const STAR_Y_MIN = 0.55
export const twinkle = (phase, tick) => 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(tick * 0.055 + phase * Math.PI * 2))
export function makeStarDefs(count = STAR_COUNT, seed = 7) {
    const defs = []
    for (let s = 0; s < count; s++) {
        const y = STAR_Y_MIN + (0.98 - STAR_Y_MIN) * ihash(s + 1, seed * 13 + 3)
        const az = ihash(s * 7 + 3, seed + 11) * Math.PI * 2
        const r = Math.sqrt(Math.max(0, 1 - y * y))
        defs.push({
            dir: [r * Math.cos(az), y, r * Math.sin(az)],
            phase: ihash(s + 5, seed * 3 + 1),
            gain: 0.55 + 0.45 * ihash(seed, s + 9),
        })
    }
    return defs
}

// ---- HUD scale + safe-area top (#478 item 8) --------------------------------
// The old law took the SMALLER of the two ratios, so a 390x844 portrait phone
// (width-bound at 0.93) drew an instrument cluster sized for a 420px-wide
// strip — POS read 7px, the ladder pips 3px. A tall narrow viewport has all
// its room vertically: portrait viewports now get a height-driven lift (up to
// 1.3x) on top of the fit ratio, and the floor moves 0.72 -> 0.85 so even a
// 320px phone draws legible digits. Landscape and desktop are untouched: the
// portrait factor is 1 unless h > 1.4w.
export const HUD_MIN = 0.85
export const HUD_PORTRAIT_MAX = 1.3
export const hudScale = (w, h) => {
    const base = Math.min(h / 240, w / 420)
    const portrait = h > w * 1.4 ? Math.min(HUD_PORTRAIT_MAX, h / 560) : 1
    return Math.max(HUD_MIN, Math.min(2, base * portrait))
}
// The #437 corner chrome owns the top band — the LEFT stack is ARCADE at
// y12-38 (12px + ~26px button) and FEEDBACK at y44-70 (2.75rem + ~26px), the
// RIGHT side is PAUSE at y12-38. Dock the HUD row below the TALLEST stack
// (FEEDBACK, ~70px) rather than below ARCADE (~38px), or the POS panel
// re-paints over the FEEDBACK pill. On NOTCHED phones the chrome rides the
// same safe-area inset, so the band adds the identical inset.
export const CHROME_BAND = 78
export const hudTop = (safeTop) => CHROME_BAND + Math.max(0, safeTop)
// #9814 scout round 2: the center callout column's stacking law. Four
// sources ride the center column — the zig lesson band (#7927, rows 50..66u),
// the stall band (#8751, rows 69..85u), the player's LINK pop (#1690, a 14u
// glyph above its baseline) and the named rival readout (#8535, a 12u glyph
// 16u under the player's). With no cross-family law a rival chain paying
// inside a stall blink overprints the lesson (scout repro: phone landscape
// 844x390 — "BLAZE LINK x1!" sitting on "STALLED — S / STICK-DOWN BACKS
// OFF"), and the zig band and the player pop share the same collision the
// other way. One law for every active combination: the pay rows stack 3u
// under the deepest lesson band on (the lesson WINDOW, not the blink phase —
// a row that jittered on the 8-tick blink would strobe), else the sky seat
// (66u). Baselines come back in u units off the HUD top.
export function calloutRows(active) {
    const shift = active && active.stuck ? 36 : active && active.zig ? 17 : 0
    let player = 66 + shift
    // #10102: the wrong-way band holds the row under the stall band (rows
    // 88..104u) whenever it is lit — the pay rows clear its bottom by the
    // same law the lesson bands use (3u gap + the 14u player glyph: the
    // baseline seats at 121u), so a chain pop can never overprint it.
    if (active && active.wrong) player = Math.max(player, 121)
    // #11630: the defend tell holds the row under the wrong-way band (rows
    // 107..123u) whenever it is lit — the pay rows clear its bottom by the
    // same law the lesson bands use (3u gap + the 14u player glyph: the
    // baseline seats at 140u), so a chain pop can never overprint it.
    if (active && active.defend) player = Math.max(player, 140)
    return { player, rival: player + 16, shift }
}
// #7910: the WATCH pill is docked chrome (#4048 law) — top 4.75rem = 76px +
// safe-area, 44px tall (#1656), so its bottom rides 120px + inset; the 8px
// gap the watch toast keeps over it (#1653) puts a clear dock at 8rem =
// 128px + inset. The instrument row starts at CHROME_BAND (78), so a panel
// sharing the top-right corner with the pill docks at hudTop + PILL_DOCK,
// not at the row top: the minimap used to draw at the row top and the pill
// sat on its top arc — and every rival dot near it — on every race frame.
export const PILL_DOCK = 50

// ---- #10523: the attract cycle's control lessons, per device. ONE fixed
// array taught keyboard keys on every form factor, so a phone — the only one
// in the shelf with no keyboard — read 'X GAS · S BRAKE' and 'HOLD SPACE'
// while its real controls (the floating stick, the labelled DRIFT button)
// went unworded on every surface a phone player reads before the PAUSE tap.
// The selector is pure and Node-safe so cometdrifthdcheck can pin both sets:
// the touch set names the stick and the DRIFT button and carries no keyboard
// key name at all; the desktop set is the shipped wording, untouched.
export const ATTRACT_MSGS_DESKTOP = [
    'TAP ‹ › TO PICK CIRCUIT · 4 LAPS · 7 KARTS',
    'X GAS · S BRAKE · ←→ STEER',
    'HOLD SPACE / B THROUGH A BEND',
    'BLUE VIOLET GOLD — THE LADDER PAYS',
    'RE-DRIFT INSIDE A BOOST — LINK x3',
    'C UP — THREE RACES FOR THE COMET CUP',
]
export const ATTRACT_MSGS_TOUCH = [
    'TAP ‹ › TO PICK CIRCUIT · 4 LAPS · 7 KARTS',
    'STICK UP GAS · DOWN BRAKE · ←→ STEER',
    'HOLD THE DRIFT BUTTON IN A BEND',
    'BLUE VIOLET GOLD — THE LADDER PAYS',
    'RE-DRIFT INSIDE A BOOST — LINK x3',
    'TAP THE CUP BADGE — THREE RACES',
]
export const attractMsgs = (touch) => (touch ? ATTRACT_MSGS_TOUCH : ATTRACT_MSGS_DESKTOP)

// ---- #511 item 4: the attract screen's vertical stack. Fractions of H put
// the title baseline 0.06H above the course-name line — at lite scale (u≈1.5
// on 640x426) that gap is ~26px under a 46px title, so 'HD · CORKSCOMB
// DUNES' wrote straight over 'COMET DRIFT', and at 840x420 the letter-spaced
// noon name ran edge-to-edge over the POS panel and the minimap. The stack is
// now computed from the glyph boxes it holds, not from fractions: every block
// clears the next by ATTRACT_GAP, the whole column shrinks (ua, floored so it
// stays readable) when the band runs out, and the spaced name carries a fit
// scale clamped to the corridor between the two HUD columns. Node-safe.
export const ATTRACT_GAP = 6
export const ATTRACT_UA_MIN = 0.55
export const ATTRACT_CHAR_W = 0.62
export const ATTRACT_NAME_LEFT = 70
export const ATTRACT_NAME_RIGHT = 74
export function attractLayout(u, W, H, best = 0, nameLen = 13, topClear = 0) {
    // #4026: the sel line reserved only the caption's glyph box, but the
    // chevron BOXES (attractSelectGeom, ±SELECT_HH·u around the row) reach a
    // thumb-height further — at 1280x720 their tops crossed the spaced name,
    // and the row below never cleared their bottoms either. Reserve the boxes'
    // half-height on both sides (the boxes ride u, never the shrunk ua).
    // topClear: the watch hint rides 6u above the band at 9u tall — the band
    // top must sit below the centre LAP pill (hudTop + 30u) plus that hint.
    const hh = SELECT_HH * u
    const build = (ua) => {
        const gap = ATTRACT_GAP * ua
        const ft = 30 * ua; const fn = 16 * ua; const fs = 11 * ua
        const fm = 10 * ua; const fb = 8 * ua; const fk = 10 * ua
        const pbs = Math.min(52 * ua, H * 0.058)
        const title = { fs: ft, y: ft * 0.78 }
        const name = { fs: fn, y: title.y + ft * 0.22 + gap + fn * 0.78 }
        const sel = { fs: fs, y: name.y + fn * 0.22 + gap * 1.2 + hh + fs * 0.78 }
        const prev = { top: sel.y + Math.max(fs * 0.22 + gap * 1.2, hh + gap), size: pbs }
        const msg = { fs: fm, y: prev.top + pbs + gap + fm * 0.78 }
        const bestO = best > 0
            ? { fs: fb, y: msg.y + fm * 0.22 + gap * 0.6 + fb * 0.78, step: fb + 2 * ua }
            : null
        const lastY = bestO ? bestO.y + (best - 1) * bestO.step + fb * 0.22 : msg.y + fm * 0.22
        const blink = { fs: fk, y: lastY + gap + fk * 0.78 }
        return { ua, ft, fn, title, name, sel, prev, msg, best: bestO, blink, bottom: blink.y + fk * 0.22 }
    }
    const b0 = Math.max(0.16 * H, topClear + 36 * u + Math.max(8, 9 * u) * 0.78 + 4); const b1 = 0.78 * H
    const pad = 8 * u
    let ua = u
    const full = build(ua)
    if (b0 + pad + full.bottom > b1 - pad) ua = Math.max(ATTRACT_UA_MIN, (b1 - b0 - pad * 2) / full.bottom)
    const L = build(ua)
    const availW = Math.max(80, W - (ATTRACT_NAME_LEFT + ATTRACT_NAME_RIGHT) * u)
    const estW = (2 * nameLen + 5) * ATTRACT_CHAR_W * L.name.fs
    // #7683: the selector's OWN band — an opaque seating strip behind the
    // chevron row. The boxes (attractSelectGeom) are near-transparent panels
    // over the 0.55 band scrim, so on a phone the track and roadside signage
    // read straight through them and the row looks glued to the world. The
    // strip spans the DRAWN boxes (±SELECT_HH·u, rounded exactly like the
    // geom) plus a pad: the bottom keeps >= 2px to the minimap lane (derived
    // from prev.top directly, whichever stack branch won, and corrected for
    // the box half's rounding), and 4*ua caps the top side — the spaced
    // name's clearance above the boxes is gap*1.2 + fs*0.78 >= 13*ua. The pad
    // never drops below 0.8px (ua floor 0.55), so the strip always covers the
    // drawn boxes through the +/-0.5px row rounding. Node-safe.
    const selBand = (() => {
        const bh = Math.max(1, Math.round(SELECT_HH * u))
        const pad = Math.max(0, Math.min(4 * ua, L.prev.top - L.sel.y - bh - 2))
        const cy = b0 + L.sel.y
        return { cy, boxHalf: bh, pad, top: cy - bh - pad, bottom: cy + bh + pad }
    })()
    return {
        band: [b0, b1], gap: ATTRACT_GAP * ua, availW, ua, selBand,
        title: { fs: L.ft, y: b0 + L.title.y },
        name: { fs: L.fn, y: b0 + L.name.y, estW, fit: Math.min(1, availW / Math.max(1, estW)) },
        sel: { fs: L.sel.fs, y: b0 + L.sel.y },
        prev: { top: b0 + L.prev.top, size: L.prev.size },
        msg: { fs: L.msg.fs, y: b0 + L.msg.y },
        best: L.best ? { fs: L.best.fs, y: b0 + L.best.y, step: L.best.step } : null,
        blink: { fs: L.blink.fs, y: b0 + L.blink.y },
    }
}

// ---- #794: the HD attract's chevron BUTTONS. The 2D twin solved the phone
// title in #534 (thumb-sized hit-boxes flanking the name, centre stays the
// start zone); HD drew the chevrons as plain text and any tap launched. This
// places the shared #534 contract (selector.js) on the HD stack: the row
// rides attractLayout's sel line, the boxes flank the MEASURED name, and the
// clamp keeps both boxes fully on-screen at any viewport. Returns the same
// geom shape selectorHit consumes, so one hit test serves both twins.
export const SELECT_HW = 34
export const SELECT_HH = 22
export const SELECT_GAP = 8
export function attractSelectGeom(W, H, u, selY, nameHalfW) {
    const hw = Math.max(1, Math.round(SELECT_HW * u))
    const hh = Math.max(1, Math.round(SELECT_HH * u))
    const want = Math.round(nameHalfW + SELECT_GAP * u + hw)
    const off = Math.max(hw + Math.round(16 * u), Math.min(want, Math.round(W / 2 - hw - Math.round(2 * u))))
    return selectorGeom(W, H, u, { rowY: Math.round(selY), off, hw, hh })
}

// ---- #502 item 3: the Bus Stop braking cue (Sandbank). Tire-bar walls hug
// the INSIDE of every bend inside TRACK.brakeCue, so the double-kink announces
// itself as the slow bit long before the brake mark. Node-safe: defs first,
// meshes only when the browser passes materials.
export const TIRE_R = 0.62
export const TIRE_SPACING = 15
export function brakeCueDefs() {
    if (!T.brakeCue) return []
    const [f0, f1] = T.brakeCue
    const N = T.N
    const bars = []
    let last = -1e9
    for (let i = 0; i < N; i++) {
        const f = i / N
        if (f < f0 || f > f1) continue
        const p = T.pts[i]
        const side = Math.sign(p.k)
        if (!side || Math.abs(p.k) < 0.00008) continue
        const s = p.s
        if (s - last < TIRE_SPACING) continue
        last = s
        const [pxu, pyu] = PERP(p.a)
        const off = T.KERB_R + 16
        bars.push({
            x: p.x + pxu * side * off, z: p.y + pyu * side * off, y: p.h * S,
            a: p.a, side, f: +f.toFixed(3), color: bars.length % 2 ? 'white' : 'red',
        })
    }
    return bars
}

export function buildTireBars(redMat, whiteMat) {
    const g = new THREE.Group()
    const bars = brakeCueDefs()
    if (!bars.length) return g
    const cyl = new THREE.CylinderGeometry(TIRE_R, TIRE_R, 0.5, 10)
    for (const b of bars) {
        const m = new THREE.Mesh(cyl, b.color === 'red' ? redMat : whiteMat)
        m.name = 'tireBar' // #10447: the naming pass — the bars rode unnamed
        m.userData.cull = { x: b.x, z: b.z, r: 40 } // #10447: footprint circle, band-only skirt
        m.position.set(b.x * S, b.y + 0.25, b.z * S)
        m.rotation.x = Math.PI / 2
        m.rotation.z = -b.a
        g.add(m)
    }
    return g
}

// ---- the structure over the line: the Gulch's landmark arch, now standing
// 5 metres off the asphalt. Legs land in the sand gutter, safely outside the
// sim's wall limit — the karts never touch it. Browser can pass a strata
// texture for the rock; Node-safe without one.
// #502 item 2: the landmark is per-course. Sandbank SPEED BOWL's is the
// Daytona-style start/finish gantry — a wide timing-line bridge with twin
// trussed towers and a three-lamp signal board, not a sandstone arch.
// #1867: the dispatch completes for Corkscomb (the dune crest, driven by the
// SAME art.js law the 2D renderer samples) and Dry Lake (the old farm
// windmill), so no HD start line wears another course's structure.
export function buildArch(strataMap) {
    if (T.landmark === 'gantry') return buildGantry(strataMap)
    if (T.landmark === 'dune') return buildDune(strataMap)
    if (T.landmark === 'windmill') return buildWindmill(strataMap)
    const g = new THREE.Group()
    const strata = new THREE.MeshStandardMaterial({ color: 0xb07050, map: strataMap || null, metalness: 0.05, roughness: 0.9 })
    const darker = new THREE.MeshStandardMaterial({ color: 0x6e3c28, map: strataMap || null, metalness: 0.05, roughness: 0.95 })
    const p = T.pts[0]
    const leg = new THREE.BoxGeometry(0.36, 2.3, 0.36)
    for (const s of [-1, 1]) {
        const m = new THREE.Mesh(leg, strata)
        // #10580: the naming pass — the legs rode unnamed, so the cull loops
        // had nothing to address when a stall seated the eye against them.
        m.name = s < 0 ? 'archLegL' : 'archLegR'
        g.add(m)
        m.position.set(s * 3.15, 1.15, 0)
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.22, 0.6), darker)
        foot.name = s < 0 ? 'archFootL' : 'archFootR'
        foot.position.set(s * 3.15, 0.11, 0)
        g.add(foot)
    }
    const span = new THREE.Mesh(new THREE.TorusGeometry(3.15, 0.24, 8, 20, Math.PI), strata)
    span.name = 'archSpan'
    g.add(span)
    span.position.y = 2.3
    const key = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.55, 0.56), darker)
    key.name = 'archKey'
    key.position.set(0, 2.3 + 3.15, 0)
    g.add(key)
    // sit it on the line, squared to the road; #518: the line rides the profile
    g.position.set(p.x * S, p.h * S, p.y * S)
    g.rotation.y = -p.a + Math.PI / 2
    return g
}

export const GANTRY_SPAN = 7.6
export const GANTRY_DECK_Y = 4.6
export function buildGantry(strataMap) {
    const g = new THREE.Group()
    // #9057 (CometDriftHD#1): the gantry was the ONLY scenery metal in the
    // scene (0.35/0.3) — with no env map on scenery materials the metallic
    // component had no IBL to reflect and the deck/board rendered near-black
    // at noon (pixel-read luma 41-51): "a pure-black beam with legs on the
    // ridge", broken geometry to the player. The scenery law is metalness
    // <= 0.05 (arch strata, windmill wood, dunes); the board lifts to a lit
    // sign-grey. The camera-side face still sits in shadow (sun from the
    // right), so both carry a faint emissive rim — a lift independent of
    // face orientation — and the lamps stay emissive as authored.
    const steel = new THREE.MeshStandardMaterial({ color: 0x9aa0a8, map: strataMap || null, metalness: 0.05, roughness: 0.6, emissive: 0x8f96a0, emissiveIntensity: 0.28 })
    const beam = new THREE.MeshStandardMaterial({ color: 0x767e8a, metalness: 0.05, roughness: 0.65, emissive: 0x6f7784, emissiveIntensity: 0.3 })
    const concrete = new THREE.MeshStandardMaterial({ color: 0xb8b0a4, map: strataMap || null, metalness: 0.02, roughness: 0.95 })
    const tower = new THREE.BoxGeometry(0.42, GANTRY_DECK_Y, 0.42)
    for (const s of [-1, 1]) {
        const t = new THREE.Mesh(tower, steel)
        t.position.set(s * 3.5, GANTRY_DECK_Y / 2, 0)
        // #10279: named so index.jsx can hang a footprint cull record on each
        // tower — the point-blank tower face is the scout's slab, and the foot
        // rides as a child so hiding a tower hides its foot with it.
        t.name = s < 0 ? 'gantryTowerL' : 'gantryTowerR'
        g.add(t)
        const foot = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.3, 0.85), concrete)
        foot.position.set(0, -GANTRY_DECK_Y / 2 + 0.15, 0)
        t.add(foot)
    }
    const deck = new THREE.Mesh(new THREE.BoxGeometry(GANTRY_SPAN, 0.55, 0.5), steel)
    deck.position.y = GANTRY_DECK_Y
    g.add(deck)
    const braceGeo = new THREE.BoxGeometry(0.14, 1.9, 0.14)
    for (let i = 0; i < 4; i++) {
        const b = new THREE.Mesh(braceGeo, beam)
        b.position.set(-2.85 + i * 1.9, GANTRY_DECK_Y + 0.85, 0)
        b.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.62
        g.add(b)
    }
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.72, 0.14), beam)
    board.position.set(0, GANTRY_DECK_Y - 0.62, 0)
    g.add(board)
    const lampGeo = new THREE.BoxGeometry(0.3, 0.3, 0.16)
    const lampCols = [0xd03028, 0xe0a030, 0x30b048]
    for (let i = 0; i < 3; i++) {
        const lamp = new THREE.Mesh(lampGeo, new THREE.MeshStandardMaterial({
            color: lampCols[i], emissive: lampCols[i], emissiveIntensity: 0.55, roughness: 0.4,
        }))
        lamp.position.set((i - 1) * 0.78, GANTRY_DECK_Y - 0.62, 0.09)
        g.add(lamp)
    }
    const p = T.pts[0]
    g.position.set(p.x * S, p.h * S, p.y * S)
    g.rotation.y = -p.a + Math.PI / 2
    return g
}

// ---- #1867: CORKSCOMB's dune crest, in the round --------------------------------
// The same wind-carved silhouette the 2D renderer paints from art.js's
// duneCrest law (windward shoulder, crest at mainX, steeper slipface, a
// second dune behind, ripples riding the body) — here as a sculpted sand
// ridge flanking the start line. Both flanks map 0..1 outward from a notch
// that clears the LIVE wall line (physics-aware placement: nothing stands
// over the road the karts use), and the rear row rides taller than the
// front, so from the chase cam it reads as dunes behind the line.
// Presentation-only: no sim, no stateHash, deterministic.
export const DUNE_SPAN = 26
export const DUNE_DEPTH = 7
export const DUNE_BASE = 0.35
export const DUNE_AMP = 3.2
export function duneNotch() {
    const wallM = Math.max(wallOffSideAt(0, -1), wallOffSideAt(0, 1)) * S
    return Math.max(wallM + 0.9, (T.ROAD_R + 20) * S)
}
export function duneSideH(x) {
    const nk = duneNotch()
    const a = Math.abs(x)
    if (a <= nk) return 0
    const t = (a - nk) / (DUNE_SPAN / 2 - nk)
    if (t >= 1) return 0
    return (DUNE_BASE + DUNE_AMP * duneCrest(t)) * Math.min(1, (1 - t) * 5)
}
export function buildDune(strataMap) {
    const g = new THREE.Group()
    g.userData.landmark = 'dune'
    const NX = 48; const NZ = 8
    const pos = []; const col = []
    const lit = new THREE.Color(0xdcae74); const shade = new THREE.Color(0xa97443)
    for (let j = 0; j <= NZ; j++) {
        const z = -2.5 + (DUNE_DEPTH * j) / NZ
        const zs = 0.6 + 0.4 * (j / NZ)
        for (let i = 0; i <= NX; i++) {
            const x = -DUNE_SPAN / 2 + (DUNE_SPAN * i) / NX
            const h = duneSideH(x) * zs
            pos.push(x, h, z)
            const c = shade.clone().lerp(lit, Math.min(1, h / (DUNE_BASE + DUNE_AMP)))
            col.push(c.r, c.g, c.b)
        }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    const idx = []
    for (let j = 0; j < NZ; j++) {
        for (let i = 0; i < NX; i++) {
            const a = j * (NX + 1) + i; const b = a + 1; const c = a + NX + 1; const d = c + 1
            idx.push(a, c, b, b, c, d)
        }
    }
    geo.setIndex(idx); geo.computeVertexNormals()
    const ridge = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
        color: 0xffffff, map: strataMap || null, roughness: 0.97, metalness: 0, vertexColors: true,
    }))
    ridge.name = 'duneRidge'
    g.add(ridge)
    const p = T.pts[0]
    g.position.set(p.x * S, p.h * S, p.y * S)
    g.rotation.y = -p.a + Math.PI / 2
    return g
}

// ---- #1867: DRY LAKE's windmill, in the round ---------------------------------
// GP's sprite was a lattice farm windmill — tapered tower, braced girts, an
// eight-spoke wheel with sail boards, a tail vane, on a concrete pad with the
// course name. HD builds it in wood-and-concrete standing BESIDE the line,
// beyond the live wall line on the roomier side (the lamppost lesson: ask the
// wall law where the road ends before planting anything). The wheel carries
// userData/name so the render loop can spin it off g.tick; nothing else here
// moves, sim untouched.
export const WM_H = 4.6
export const WM_R = 1.35
export function buildWindmill(strataMap) {
    const g = new THREE.Group()
    g.userData.landmark = 'windmill'
    const body = new THREE.Group()
    body.name = 'windmillBody'
    const wood = new THREE.MeshStandardMaterial({ color: 0xb89a6a, map: strataMap || null, roughness: 0.9, metalness: 0.02 })
    const dark = new THREE.MeshStandardMaterial({ color: 0x6b5233, roughness: 0.95 })
    const sail = new THREE.MeshStandardMaterial({ color: 0xd8c9a2, roughness: 0.85, side: THREE.DoubleSide })
    const concrete = new THREE.MeshStandardMaterial({ color: 0xb8b0a4, map: strataMap || null, roughness: 0.95 })
    const pad = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 2.4), concrete)
    pad.name = 'windmillPad'; pad.position.y = 0.09
    body.add(pad)
    const bx = 0.95; const tx = 0.3
    const tilt = Math.atan((bx - tx) / WM_H)
    const legLen = Math.hypot(WM_H, bx - tx)
    const legGeo = new THREE.BoxGeometry(0.09, legLen, 0.09)
    for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
            const m = new THREE.Mesh(legGeo, wood)
            m.position.set((sx * (bx + tx)) / 2, WM_H / 2, (sz * (bx + tx)) / 2)
            m.rotation.x = -sz * tilt
            m.rotation.z = sx * tilt
            body.add(m)
        }
    }
    const girtN = 4
    for (let lvl = 1; lvl <= girtN; lvl++) {
        const t0 = lvl / (girtN + 1)
        const w = bx - (bx - tx) * t0
        for (const rotY of [0, Math.PI / 2]) {
            const bar = new THREE.Mesh(new THREE.BoxGeometry(2 * w, 0.05, 0.05), dark)
            bar.position.y = WM_H * t0; bar.rotation.y = rotY
            body.add(bar)
        }
    }
    for (let lvl = 0; lvl <= girtN; lvl++) {
        const t0 = lvl / (girtN + 1); const t1 = (lvl + 1) / (girtN + 1)
        const y0 = WM_H * t0; const y1 = WM_H * t1
        const w0 = bx - (bx - tx) * t0; const w1 = bx - (bx - tx) * t1
        const L = Math.hypot(w0 + w1, y1 - y0)
        const ang = Math.atan2(y1 - y0, w0 + w1)
        for (const fz of [-1, 1]) {
            for (const dir of [-1, 1]) {
                const b = new THREE.Mesh(new THREE.BoxGeometry(L, 0.045, 0.045), dark)
                b.position.set(dir * (w0 - w1) / 2, (y0 + y1) / 2, fz * (w0 + w1) / 2)
                b.rotation.y = fz * 0 // face sits at a fixed z; the diagonal runs in XY
                b.rotation.z = dir * ang
                body.add(b)
            }
        }
    }
    const hubY = WM_H + 0.18
    const nac = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.7), dark)
    nac.position.set(0, hubY, -0.15)
    body.add(nac)
    const boom = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.9), dark)
    boom.position.set(0, hubY + 0.05, -0.6)
    body.add(boom)
    const vane = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.55, 0.7), sail)
    vane.name = 'windmillVane'
    vane.position.set(0, hubY + 0.2, -0.95)
    body.add(vane)
    const wheel = new THREE.Group()
    wheel.name = 'windmillWheel'
    wheel.position.set(0, hubY, 0.28)
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.16, 8), dark)
    hub.rotation.x = Math.PI / 2
    wheel.add(hub)
    for (let k = 0; k < 4; k++) {
        const sp = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2 * WM_R, 0.035), wood)
        sp.rotation.z = (k * Math.PI) / 4
        wheel.add(sp)
    }
    const rim = new THREE.Mesh(new THREE.TorusGeometry(WM_R, 0.045, 6, 24), wood)
    wheel.add(rim)
    for (let k = 0; k < 8; k++) {
        const an = (k * Math.PI) / 4 + Math.PI / 8
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.92, 0.02), sail)
        blade.position.set(Math.cos(an) * WM_R * 0.62, Math.sin(an) * WM_R * 0.62, 0)
        blade.rotation.z = an - Math.PI / 2
        blade.rotation.y = 0.5
        wheel.add(blade)
    }
    body.add(wheel)
    const offR = wallOffSideAt(0, 1) * S
    const offL = wallOffSideAt(0, -1) * S
    const side = offR >= offL ? 1 : -1
    body.position.x = side * ((side > 0 ? offR : offL) + 1.6)
    g.add(body)
    const p = T.pts[0]
    g.position.set(p.x * S, p.h * S, p.y * S)
    g.rotation.y = -p.a + Math.PI / 2
    return g
}
// cactus / hoodoo from SCENERY, standing on the plateau rim. Node-safe.
export function buildSceneryItem(sc) {
    const g = new THREE.Group()
    const h = sc.h * S
    if (sc.kind === 'cactus') {
        const green = new THREE.MeshStandardMaterial({ color: 0x3f6b34, roughness: 0.8 })
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, h * 1.15, 7), green)
        trunk.position.y = h * 0.575
        g.add(trunk)
        const armGeo = new THREE.CylinderGeometry(0.09, 0.1, h * 0.42, 6)
        const a1 = new THREE.Mesh(armGeo, green); a1.position.set(-0.28, h * 0.62, 0); g.add(a1)
        const a2 = new THREE.Mesh(armGeo, green); a2.position.set(0.26, h * 0.5, 0); g.add(a2)
        const k1 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.22, 6), green); k1.rotation.z = Math.PI / 2; k1.position.set(-0.15, h * 0.44, 0); g.add(k1)
        const k2 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.2, 6), green); k2.rotation.z = Math.PI / 2; k2.position.set(0.14, h * 0.32, 0); g.add(k2)
    } else {
        const rock = new THREE.MeshStandardMaterial({ color: 0x6e3c2a, roughness: 0.92 })
        const cap = new THREE.MeshStandardMaterial({ color: 0x3c2018, roughness: 0.95 })
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.62, h * 1.6, 7), rock)
        shaft.position.y = h * 0.8
        g.add(shaft)
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.5, 0.34, 7), cap)
        top.position.y = h * 1.6 + 0.1
        g.add(top)
    }
    const near = T.nearest(sc.x, sc.y, -1)
    g.position.set(sc.x * S, plateauYAt(near.i), sc.y * S)
    return g
}

// far mesas: a dark silhouette ring on the ember horizon. #471: pushed out
// and trimmed down so they frame the sky instead of walling it off.
// #542: the ring used to be pinned at the OLD course's center and radius —
// when the world tripled, the track ran out past it and karts drove under the
// silhouettes. The ring now derives from the live track bounds: always outside
// the furthest track point, so the mesas stay horizon scenery on every course.
// live bounding box of the selected course in world units (x, z, radius) —
// the horizon furniture hangs off this so it rings EVERY course, not just the
// one it was authored for (#542).
export function worldAnchor() {
    let minX = Infinity; let maxX = -Infinity; let minZ = Infinity; let maxZ = -Infinity
    for (const p of T.pts) {
        minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x)
        minZ = Math.min(minZ, p.y); maxZ = Math.max(maxZ, p.y)
    }
    const cx = (minX + maxX) / 2 * S
    const cz = (minZ + maxZ) / 2 * S
    let R = 0
    for (const p of T.pts) {
        const d = Math.hypot(p.x * S - cx, p.y * S - cz)
        if (d > R) R = d
    }
    return { cx, cz, R }
}

export function mesaDefs() {
    const { cx, cz, R } = worldAnchor()
    const shapes = []
    let maxW = 0
    for (let i = 0; i < 14; i++) {
        const h = (4.5 + ((i * 37) % 4) * 2.4) * (R / 60)
        const w = (6.5 + ((i * 53) % 5) * 3) * (R / 60)
        if (w > maxW) maxW = w
        shapes.push({ h, w })
    }
    const base = R + maxW + 12
    const defs = []
    for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2 + Math.sin(i * 3.1) * 0.2
        const r = base + (i % 4) * 14 + Math.sin(i * 7.7) * 5
        defs.push({ x: cx + Math.cos(ang) * r, z: cz + Math.sin(ang) * r, h: shapes[i].h, w: shapes[i].w, ang })
    }
    return defs
}

// #675: rolling hills. The horizon shipped flat-topped mesas but nothing
// between them and the plateau, so the middle distance was empty sand. The
// hills ring sits just OUTSIDE the furthest track point (clearance-checked,
// same #542 law as the mesas) and well INSIDE the mesa base: low, rounded,
// overlapping shoulders — the soft counter-shape to the mesas' hard tops.
export const HILL_RING = 26 // world units past the outermost track point
export function hillDefs() {
    const { cx, cz, R } = worldAnchor()
    const defs = []
    for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2 + Math.sin(i * 5.3) * 0.16
        const w = Math.min((4 + ((i * 29) % 5) * 1.2) * (R / 60), HILL_RING - 5) // keep ≥5u of corridor past the line
        const h = w * (0.30 + ((i * 17) % 3) * 0.08)
        const r = R + HILL_RING + ((i * 41) % 5) * 3
        defs.push({ x: cx + Math.cos(ang) * r, z: cz + Math.sin(ang) * r, w, h, ang })
    }
    return defs
}

export function buildHills(color = 0x6e3a44, floorY = FLOOR_DUSK) {
    const g = new THREE.Group()
    const soil = new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0 })
    for (const d of hillDefs()) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(d.w, 10, 7, 0, Math.PI * 2, 0, Math.PI / 2), soil)
        m.scale.y = d.h / d.w
        m.position.set(d.x, floorY, d.z)
        m.rotation.y = d.ang
        g.add(m)
    }
    return g
}

const w0 = (d) => d.w * 0.9

export function buildMesas(color = 0x4e222c, floorY = FLOOR_DUSK) {
    const g = new THREE.Group()
    const rock = new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0 })
    for (const d of mesaDefs()) {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(w0(d), d.w, d.h, 6), rock)
        m.position.set(d.x, d.h / 2 + floorY + 0.1, d.z)
        m.rotation.y = d.ang
        g.add(m)
    }
    return g
}

// #1002: the mesas cast nothing — at a low dusk sun they should drag long
// soft shadows across the sand. One baked gradient quad per mesa is the
// honest cheap version: dark at the mesa, fading to nothing, oriented on the
// same world shadow line the kart halos hold (SUN_SHADOW.az), and capped so
// no shadow tip ever crosses into the track corridor (#542 law).
export const MESA_SHADOW = {
    az: 0.92,     // must equal SUN_SHADOW.az — one shadow line for the whole world
    lenK: 2.6,    // shadow length per unit of mesa height (the low sun)
    wK: 1.15,     // the penumbra widens the base
    margin: 8,    // the far end stays this far past the outermost track point
    minL: 3,      // shorter than this it cannot read — no quad
    y: 0.02,      // just above the floor, under the mesa footing
    opacity: 0.5,
}
export function buildMesaShadows(floorY = FLOOR_DUSK, mat) {
    const g = new THREE.Group()
    g.name = 'mesaShadows'
    const { cx, cz, R } = worldAnchor()
    const dx = Math.sin(MESA_SHADOW.az)
    const dz = Math.cos(MESA_SHADOW.az)
    const theta = Math.atan2(-dz, dx)
    const m = mat || new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: MESA_SHADOW.opacity, depthWrite: false })
    for (const d of mesaDefs()) {
        const r = Math.hypot(d.x - cx, d.z - cz)
        const L = Math.min(MESA_SHADOW.lenK * d.h, r - (R + MESA_SHADOW.margin))
        if (L < MESA_SHADOW.minL) continue
        const W = MESA_SHADOW.wK * d.w
        const geo = new THREE.PlaneGeometry(L, W)
        geo.rotateX(-Math.PI / 2)
        const q = new THREE.Mesh(geo, m)
        q.rotation.y = theta
        q.position.set(d.x + dx * (L / 2), floorY + MESA_SHADOW.y, d.z + dz * (L / 2))
        g.add(q)
    }
    return g
}

// #542 corridor audit (Node-safe): nothing that is not the track itself may
// stand where the camera or a kart can reach. Mesas must clear the furthest
// track point by their footprint plus a camera margin; cacti/spires must clear
// the centerline past the kart's own reach (it rides ±2.2u, the eye swings
// wider) so tall scenery never passes within arm's length of the lens.
export function cameraCorridorAudit() {
    const REACH = 3.5
    const violations = []
    const clearToTrack = (ux, uz, footprint) => {
        let best = Infinity
        for (let i = 0; i < T.N; i += 3) {
            const p = T.pts[i]
            const d = Math.hypot(p.x * S - ux, p.y * S - uz)
            if (d < best) best = d
        }
        return best - footprint
    }
    for (const d of mesaDefs()) {
        const clr = clearToTrack(d.x, d.z, d.w)
        if (clr < REACH) violations.push({ kind: 'mesa', x: +d.x.toFixed(1), z: +d.z.toFixed(1), clearance: +clr.toFixed(1) })
    }
    for (const d of hillDefs()) {
        const clr = clearToTrack(d.x, d.z, d.w)
        if (clr < REACH) violations.push({ kind: 'hill', x: +d.x.toFixed(1), z: +d.z.toFixed(1), clearance: +clr.toFixed(1) })
    }
    for (const sc of SCENERY) {
        const fp = sc.kind === 'spire' ? 0.8 : 0.4
        const clr = clearToTrack(sc.x * S, sc.y * S, fp)
        if (clr < REACH) violations.push({ kind: sc.kind, x: +(sc.x * S).toFixed(1), z: +(sc.y * S).toFixed(1), clearance: +clr.toFixed(1) })
    }
    return { violations, reach: REACH, sceneryCount: SCENERY.length, mesaCount: mesaDefs().length }
}

// ---- #9866: the run-off frame laws — seat math for the two eye-slide ------
// mechanisms (#9851 round 3's named mechanism, now measured from the
// deterministic seat): the crash shake's lateral jitter and the #8542
// wall-band clamp's reconstruction. The vfov is pinned at 64, so the
// horizontal slit is tan(hfov/2) = tan(32°) * aspect — narrow aspects buy
// every lateral eye offset many times the NDC. The kart's NDC x from a
// lateral eye offset d, with the look-at riding RUNOFF_LOOK u past the kart
// and the eye trailing RUNOFF_B u, reads shakeNdc(d) — measured anchor:
// shake 13.8 (d = 3.795u) at 390x844 reads 1.723, the formula reads 1.696.
// Wide aspects absorb the shipped amplitudes (seatOffset answers Infinity
// past the curve's peak), so both laws are the identity on desktop and
// landscape by construction — narrow-aspect-only is arithmetic, not a flag.
export const RUNOFF_SEAT = 0.5   // the worst |NDC x| the run-off laws spend
export const RUNOFF_B = 4.55     // the camera's nominal trail (fovK = 0)
export const RUNOFF_LOOK = 11    // the look-at rides 11u past the kart
export const RUNOFF_VTAN = Math.tan((64 * Math.PI) / 360) // tan(vfov/2), vfov pinned

export const shakeNdc = (d, aspect, b = RUNOFF_B) =>
    (RUNOFF_LOOK * d) / (b * (b + RUNOFF_LOOK) + d * d) / (RUNOFF_VTAN * aspect)

// The lateral offset whose NDC reads `seat` — the smaller root (the law's
// side of the curve), or Infinity when even the curve's peak (11 / 2√B at
// d = √B) sits under the seat: wide aspects, where the offset is absorbed.
export const seatOffset = (seat, aspect, b = RUNOFF_B) => {
    const s = seat * RUNOFF_VTAN * aspect
    if (s <= 0) return Infinity
    const B = b * (b + RUNOFF_LOOK)
    const disc = RUNOFF_LOOK * RUNOFF_LOOK - 4 * s * s * B
    if (disc <= 0) return Infinity
    return (RUNOFF_LOOK - Math.sqrt(disc)) / (2 * s)
}

// The amplitude scale for a lateral jitter of half-amplitude d: 1 (the
// identity) while the seat absorbs it, else the seat's own offset over d.
export const seatScale = (d, seat, aspect) => {
    if (d <= 0) return 1
    const off = seatOffset(seat, aspect)
    return d <= off ? 1 : off / d
}

// The seat's own horizontal half-angle — the NDC the law spends, as an angle.
export const seatAngle = (seat, aspect) => Math.atan(seat * RUNOFF_VTAN * aspect)

// The least UNIT-DIRECTION blend fraction that pulls the camera axis from
// its shipped aim toward the kart until the kart sits exactly at the seat
// angle: 0 while the axis already shows the kart within the seat (wide
// aspects — identity by arithmetic — or a small miss), rising to 1 as the
// miss approaches pi. Exact, not conservative: with
// f = (cos sa - cos theta) / (1 - cos theta) the blended unit axis sits at
// angle sa from the kart direction, since cos(psi) = (1 - f) cos(theta) + f
// = cos(sa) — graded across the whole range by cometdrifthdcheck. (The
// blend must be on unit directions: the look-at point rides ~11u past the
// kart, so blending the POINTS would leave the axis dominated by the
// longer vector — measured, it missed the seat by 3x.) The blend moves the
// aim, not the eye — the clamp's seat stays exactly as shipped. Horizontal
// only: the vfov is pinned, so the vertical axis law (the crane's lift,
// the crash dip) is aspect-invariant shipped behavior, not a seat law.
export const blendForAngle = (thetaMiss, seat, aspect) => {
    const sa = seatAngle(seat, aspect)
    if (!(thetaMiss > sa)) return 0
    const ct = Math.cos(thetaMiss)
    return (Math.cos(sa) - ct) / (1 - ct)
}
