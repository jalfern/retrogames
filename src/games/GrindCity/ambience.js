// GRIND CITY — the living city around the park (#3941 slice 11, #3964 finding 7).
// VISUAL ONLY and pure: the classics framed every plaza against a city — distant
// towers, a ring road, people on their way somewhere. This module is the data +
// math for that backdrop: a skyline ring, plaza walkers and ring-road traffic.
// Zero THREE, zero randomness (every jitter derives from the index), Node-safe —
// grindcheck laws it directly. The sim never imports this file.
import { parkHeight, park2Height, park3Height, park4Height, park5Height, park6Height, park7Height, park9Height, park11Height, PARK2, MESH_RANGE, MESH_EAST } from './park.js'

// deterministic hash — same tower, same world, every run
const fr = (i, salt) => {
    const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453
    return v - Math.floor(v)
}

// ── the ring road + the district law (#8181) ────────────────────────────────
// A superellipse (|x|^n + |z|^n = R^n, n = 8) is a square with soft corners:
// every point keeps |x| and |z| ≥ 48.8, so cars pass on the outside of every
// wall line including the diagonals. Lane offsets split direction of travel.
// #8181: the EAST side steps out past the East District's own bounds (PARK2
// x 56–104) — the road was placed for the plaza's ±52 extent and its east
// band (x 52.5–63.5) crossed the district's west margin near the canal. The
// other three sides keep RROAD byte-for-byte: the plaza's framing is untouched.
export const RROAD = 58
export const RROAD_E = 120
const N_ELL = 8
// the band's half-width, radial — the renderer seats the band at ±this off the
// centre line, so the width stays 11 m on the stretched east side too
export const ROAD_IN = 52.5
export const ROAD_OUT = 63.5
const ROAD_HW = (ROAD_OUT - ROAD_IN) / 2

// #8181 the district keeps its own horizon: no tower box and no road band may
// touch the district's bounds. Towers push radially out (fixed 0.25 m steps,
// capped below the skyline pin's 152) until they clear the district rect plus
// CITY_M and the road band plus ROAD_M; the east road side stepping out means
// the only things the push ever moves are towers near the district. Pure and
// deterministic — the push derives from the same hash, so grindcheck re-proves
// the law over the shipped array.
const CITY_M = 6
const ROAD_M = 2

function peri() { return 4 * RROAD * 2 }   // close enough as a parameterisation clock

function ringPt(s) {
    const a = (s / peri()) * Math.PI * 2
    const cs = Math.abs(Math.cos(a)) ** (2 / N_ELL)
    const sn = Math.abs(Math.sin(a)) ** (2 / N_ELL)
    const sx = Math.cos(a) >= 0 ? 1 : -1
    const sz = Math.sin(a) >= 0 ? 1 : -1
    // the east side runs at RROAD_E; every other side keeps RROAD
    return { x: sx * RROAD * cs * (sx > 0 ? RROAD_E / RROAD : 1), z: sz * RROAD * sn }
}

const ROAD_PTS = Array.from({ length: 96 }, (_, i) => ringPt((i / 96) * peri()))

// circle-vs-rect distance: 0 when the circle's centre is inside the rect
function rectDist(cx, cz, x0, x1, z0, z1) {
    const qx = Math.max(x0 - cx, 0, cx - x1)
    const qz = Math.max(z0 - cz, 0, cz - z1)
    return Math.hypot(qx, qz)
}

/** #8181 the push law: a tower at azimuth a, radius r with footprint w×dp
 *  clears the district's bounds (plus CITY_M) and the road band (plus ROAD_M)
 *  or it does not — one answer, no state, the pin's own question. */
export function towerClears(a, r, w, dp) {
    // conservative circle: the rotated box always sits inside it
    const R = Math.hypot(w, dp) / 2
    if (rectDist(Math.cos(a) * r, Math.sin(a) * r, PARK2.x0 - CITY_M, PARK2.x1 + CITY_M, PARK2.z0 - CITY_M, PARK2.z1 + CITY_M) < R) return false
    for (const p of ROAD_PTS) {
        if (Math.hypot(p.x - Math.cos(a) * r, p.z - Math.sin(a) * r) < R + ROAD_HW + ROAD_M) return false
    }
    return true
}

function pushClear(a, r, w, dp) {
    let rr = r
    while (rr < 150 && !towerClears(a, rr, w, dp)) rr += 0.25
    return rr
}

// ── skyline ─────────────────────────────────────────────────────────────────
// Flat dusk towers at r 72–150 m: beyond every ride line, inside the sky dome
// (r 360 — #9105's coverage law), deep enough in the fog band (far 200) to read as atmosphere.
// #10512 slice 2 — ONE SUN, ONE SOURCE: the disc the dome paints, the light
// that casts the shadows (index.jsx) and the clamp below all read SUN_POS.
// The pair used to disagree — the disc at azimuth atan2(180,-120) ≈ 123.7° /
// elevation 15.5°, the shadow light at 135° / 44° — every lit face and every
// shadow told a different story about where the sun was. Towers near the sun's
// azimuth are clamped low so the disc never gets swallowed whole. #8181: the
// radius is post-push — towers whose box stood on the East District's ground
// (or on the road band) ride out until the district's horizon is the
// district's own.
export const CITY_R0 = 72
export const CITY_R1 = 150
export const SUN_POS = { x: -120, y: 60, z: 180 }  // the dome's disc = the light's direction
const SUN_A = Math.atan2(SUN_POS.z, SUN_POS.x)     // tower-angle convention: a = atan2(z, x)

export const SKYLINE = Array.from({ length: 26 }, (_, i) => {
    const a = (i / 26) * Math.PI * 2 + (fr(i, 3) - 0.5) * 0.22
    let d = Math.abs(((a - SUN_A + Math.PI * 3) % (Math.PI * 2)) - Math.PI)
    const h = d < 0.26 ? 6 + fr(i, 11) * 6 : 8 + Math.pow(fr(i, 7), 1.6) * 34
    const w = 12 + fr(i, 9) * 14
    const dp = 10 + fr(i, 13) * 10
    return {
        a,
        r: pushClear(a, CITY_R0 + fr(i, 5) * (CITY_R1 - CITY_R0), w, dp),
        w,
        dp,
        h,
        tone: fr(i, 17),
    }
})

// ── lamps + signs (static street furniture, placed by hand, seated by math) ─
export const LAMPS = [
    { x: -44, z: -16 }, { x: -44, z: 16 }, { x: 44, z: -16 }, { x: 44, z: 16 },
    { x: -40, z: -44 }, { x: 40, z: -44 }, { x: -14, z: 44 }, { x: 14, z: 44 },
]
export const SIGNS = [
    { x: -24, z: -47.4, ry: 0, art: 'city' },      // faces +z (the plaza)
    { x: 47.4, z: 10, ry: -Math.PI / 2, art: 'loud' }, // faces -x
]

// ── walkers: back-and-forth circuits hugging the wall side ──────────────────
// Segments chosen to miss the built features (pipe x>-45, bowl x<46 south of
// z 2, roof deck z≤23.5 on the south wall); y is seated on parkHeight anyway,
// so a path that grazes a lip reads as a pedestrian using the ramp.
export const WALKERS = [
    { path: [[-22, -24], [20, -24]], speed: 1.4, hue: 0 },
    { path: [[8, 22], [40, 22]], speed: 1.1, hue: 1 },
    { path: [[47, -20], [47, 18]], speed: 1.5, hue: 2 },
    { path: [[-47, -14], [-47, 6]], speed: 1.2, hue: 3 },
    { path: [[-8, 30], [24, 30]], speed: 1.6, hue: 4 },
    { path: [[-44, -40], [-16, -40]], speed: 1.3, hue: 5 },
    // #8320 — three more rounds for the moving crowd, on the same wall-
    // hugging lines the first six proved (bounds ±48, seated, doubling back)
    { path: [[-36, -46], [-8, -46]], speed: 1.25, hue: 1 },
    { path: [[-46, 12], [-46, 34]], speed: 1.35, hue: 3 },
    { path: [[-28, 46], [0, 46]], speed: 1.45, hue: 5 },
    // #8320 slice 2 — the density pass against the fifth sheet: pedestrians
    // near the line, two more rounds on the proven wall-hugging lines
    { path: [[12, -46], [40, -46]], speed: 1.3, hue: 2 },
    { path: [[-46, -32], [-46, -6]], speed: 1.2, hue: 4 },
    // #8359 — the density pass: three more rounds on the proven wall-hugging
    // lines (inside ±48, two-point shuttles so the reversal law holds), one
    // per open wall side so the crowd reads continuous around the plaza.
    { path: [[-16, 44], [16, 44]], speed: 1.3, hue: 0 },
    { path: [[44, -30], [44, -2]], speed: 1.4, hue: 3 },
    { path: [[-44, -4], [-44, 20]], speed: 1.25, hue: 1 },
    // #10866 — the plaza's mid-band wears its street: the walker circuit, two
    // rounds on the band's own circuits — one crossing the band's near edge
    // east-west, one walking the band north-south over the curb lines. Same
    // laws as the rounds above: bounds ±48, seated on parkHeight, doubling back.
    { path: [[-10, -7.5], [-40, -7.5]], speed: 1.3, hue: 2 },
    { path: [[-22, -5], [-22, -27]], speed: 1.15, hue: 4 },
    // #12274 (scout round 20, lane c) — the round above walks the band's EDGE;
    // this one walks through the band the line actually rides: the drop-in
    // run-out corridor (park.js's own box, x -0.8..14.9 / z -24.4..-12.5), so
    // the pedestrian the rider passes is on the skated ground, not on the rim.
    // East-west across the corridor's mouth, doubling back on the same laws.
    { path: [[-14, -18], [18, -18]], speed: 1.25, hue: 5 },
    // #12634 (scout round 22, lane d) — the read's movement half: past the
    // mouth and #9513's early margins, the band's mid-plaza (z ≈ 12..45)
    // wears no walker until the rim. Two circuits on the proven laws (bounds
    // ±48, seated on parkHeight, two-point shuttles, doubling back), and both
    // WALK ALONGSIDE the line like the reference bar's sidewalk pedestrians —
    // never across the ridden ground: a walker has no ack law (#10497's is the
    // standers'), so a circuit crossing the lane puts a pedestrian the rider
    // passes through at point-blank in the chase camera, which reads as a
    // glitch. East one walks the east curb's shoulder, west one the west
    // curb's, so the rider passes moving pedestrians mid-plaza.
    { path: [[16, 8], [16, 32]], speed: 1.3, hue: 2 },
    { path: [[-2, 10], [-2, 34]], speed: 1.2, hue: 4 },
]

const segLen = (p) => Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1])

/** Pose of walker i at world time t: back-and-forth along its circuit, facing
 *  the direction of travel, with a per-step bob. Pure function of t.
 *  #8727 — the shuttle law is generic over its circuit list and its seating
 *  field: the plaza's walkers ride parkHeight, the commons' ride park4Height
 *  (#8727's own people sit on their own ground). The plaza's math is
 *  byte-identical — one law, two parks. */
function shuttlePose(w, i, t, heightAt) {
    const L = segLen(w.path)
    const u = (t * w.speed + i * 13.7) % (2 * L)
    const s = u <= L ? u : 2 * L - u
    const dir = u <= L ? 1 : -1
    const k = (s / L)
    const x = w.path[0][0] + (w.path[1][0] - w.path[0][0]) * k
    const z = w.path[0][1] + (w.path[1][1] - w.path[0][1]) * k
    const dx = (w.path[1][0] - w.path[0][0]) * dir
    const dz = (w.path[1][1] - w.path[0][1]) * dir
    return {
        x, z,
        y: heightAt(x, z),
        heading: Math.atan2(dx, dz),
        bob: Math.abs(Math.sin(t * 6 + i * 2.1)) * 0.07,
        swing: Math.sin(t * 6 + i * 2.1),
        // the gait clock itself (#7800 item 2): bob and swing are both its
        // sine, and the renderer drives knees, elbows and torso counter-rot
        // off the same phase so one source owns the walk cycle
        phase: t * 6 + i * 2.1,
    }
}

export function walkerPose(i, t) {
    return shuttlePose(WALKERS[i % WALKERS.length], i, t, parkHeight)
}

// ── traffic: cars on the ring road (the road's own data lives above, with the
// #8181 district law). Lane offsets split direction of travel.
export const CARS = [
    { lane: 1, speed: 11, phase: 40, hue: 0 },
    { lane: 1, speed: 9.5, phase: 170, hue: 1 },
    { lane: 1, speed: 12.5, phase: 280, hue: 2 },
    { lane: -1, speed: 10.5, phase: 90, hue: 3 },
    { lane: -1, speed: 13, phase: 210, hue: 4 },
    { lane: -1, speed: 9, phase: 330, hue: 5 },
    // #12274 (scout round 20, lane c) — the sixth sheet's bar is traffic IN the
    // sightline, and six cars on a 464 m clock leave the plaza's view band empty
    // at most capture moments (measured: crossings of the -z band at 5.4, 18.7,
    // 19.6, 25.1, 28, 49.6 s — 13 s and 21 s holes where the line looks). This
    // phase puts a car on the -z shopfront band — the band the run-out corridor
    // looks straight down — at the run's opening: s(t) = (t*10 + 248) mod 464
    // crosses ringPt(348) ≈ (0.6, -58) at t=10, the window a scout capture of
    // the opening line lands in (measured: the empty band at t=10.05 is the
    // frame that motivated this slice).
    { lane: 1, speed: 10, phase: 248, hue: 2 },
]

/** Pose of car j at world time t: position on the ring road (lane offsets the
 *  radius so the two directions never share a lane), tangent heading. */
export function carPose(j, t) {
    const c = CARS[j % CARS.length]
    const r = RROAD + c.lane * 2.2
    const s = (((c.lane > 0 ? 1 : -1) * t * c.speed + c.phase) % peri() + peri()) % peri()
    const p = ringPt(s)
    const q = ringPt(s + (c.lane > 0 ? 1 : -1))
    return {
        x: p.x * (r / RROAD), z: p.z * (r / RROAD),
        y: 0.32,
        heading: Math.atan2(q.x - p.x, q.z - p.z),
    }
}

/** Ring-road parameterisation for the renderer: the centre line + its span. */
export function roadPt(u) {   // u ∈ [0,1) walks the block once
    return ringPt((((u % 1) + 1) % 1) * peri())
}

// palette for the little people + cars — sun-faded street colors, original
export const LIFE_HUES = [0xd76a3c, 0x3c86d7, 0x58b368, 0xb04f9e, 0xe0c04a, 0x7d6be0]
export const CAR_HUES = [0xc94f4f, 0x4f7fc9, 0xe0ddcf, 0x40a08c, 0xd78a2e, 0x6a6f7e]

// ── walker looks: one wardrobe per circuit (#7800 item 2) ───────────────────
// Jon, holding the plaza's people next to the skater: "they should not look
// like a lower grade of character." Every field below derives from the index
// hash at the top of the file — zero randomness stays a law of this module,
// and grindcheck pins the palettes, the hat kinds and the build range. The
// renderer (art.js) reads these to build the figure; the sim never sees any
// of it.
export const SKIN_TONES = [0xf0d0b0, 0xd9a878, 0xb07848, 0x8a5a34, 0x5f3d24]
export const PANT_HUES = [0x3a4258, 0x4a4a52, 0x6b5b3e, 0x37474f, 0x2e2b33]
export const SHOE_HUES = [0x23262e, 0x3a2f28, 0x40464e]
export const HAIR_HUES = [0x2a1e16, 0x4a3220, 0x6b4a2a, 0x8a6a3a, 0x9a9a9a, 0x191512]
export const JACKET_HUES = [0x7a4a32, 0x3f4a5a, 0x5a3a52, 0x44584a, 0x6a5a3a]
export const HAT_HUES = [0x2e3440, 0x7a3b30, 0x37584a, 0x54486a, 0x8a6a30]
export const HAT_KINDS = ['none', 'none', 'cap', 'beanie', 'none', 'beanie']

export const WALKER_LOOKS = WALKERS.map((w, i) => {
    const pick = (salt, arr) => arr[Math.min(arr.length - 1, Math.floor(fr(i, salt) * arr.length))]
    return {
        skin: pick(21, SKIN_TONES),
        shirt: LIFE_HUES[w.hue % LIFE_HUES.length],
        pants: pick(22, PANT_HUES),
        shoe: pick(24, SHOE_HUES),
        hair: pick(25, HAIR_HUES),
        hat: pick(23, HAT_KINDS),
        hatHue: pick(26, HAT_HUES),
        jacket: fr(i, 27) < 0.34 ? pick(28, JACKET_HUES) : null,
        longSleeve: fr(i, 29) < 0.5,
        height: 0.95 + fr(i, 30) * 0.13,
        build: 0.92 + fr(i, 31) * 0.16,
    }
})

// #7817 slice 4 — THE EAST DISTRICT wears harbour haze: the port the plaza
// grew away from. Pure data (Node-safe, like the rest of this file): the look
// layer in art.js reads it to grade sky/fog/sun/IBL and to tint the district's
// poured concrete. The plaza's own numbers live in index.jsx/art.js defaults —
// this block only ever describes the SECOND park, so a missing stage simply
// never reads it.
//   sky rows are [t, css] top→bottom, same shape as art.SKY_GRAD;
//   the footprint MIRRORS PARK2 — slice 2 (#7815) owns the authoritative
//   geometry, and if the shape moves, this one constant follows it.
export const EAST_LOOK = {
    key: 'east',
    parkKey: 'east-district',          // the stage field slice 1 sets to bind
    // #10529 (Jon's item 9) — THE EAST DISTRICT WEARS A HELD SODIUM NIGHT.
    // The plaza's ladder cycles sunset → midnight across its cards; the
    // district keeps ONE clock — the port after dark. Night zenith → marine
    // blue → the sodium-dust band the lamps raise → the amber horizon the
    // whole waterfront glows against. The lit kit (QUAY_LAMPS / WATERFRONT_LIGHTS /
    // tram windows, all unlit basic materials) becomes the district's light
    // source, so the night reads dressed, not dark. Deepened from the #7851
    // haze rework (same ladder shape, now curdled by night, not by day).
    sky: [
        [0, '#131c28'],                // night zenith: steel-navy, near-black
        [0.45, '#24323e'],             // marine blue, the harbour air
        [0.75, '#4c4436'],             // sodium-dust band the lamps raise
        [1, '#a5793e'],                // the amber horizon — the port's glow
    ],
    sunSkyCol: '#d9c08a',              // a dim pale sodium disc through the haze
    glowTint: 0x8a6a38,                // the glow plane's sodium tint (plaza: white)
    // #10529 critic-reject rework — THE NIGHT AIR LAYERS READ THE GRADE. The
    // cloud bands and the mist bank are ONE mesh across every grade (their
    // baked textures wear the plaza's day air), so the first night grade left
    // them painting light-grey daylight over a dim scene: murky, underexposed,
    // worse than the day it replaced. The grade now tints both materials —
    // steel-navy cloud masses and dark marine mist — and the scene is made
    // readable by LAMP light (sodium directional + ground bounce + a cooler
    // pour that catches the pools), never by an ambient wash.
    cloudTint: 0x1e2731,               // night cloud masses: a shade above the zenith, never a wash
    hazeTint: 0x2f3831,                // the mist bank as night marine air, not daylight mist
    fog: { color: 0x272d29, near: 32, far: 124 },   // night marine haze: dark; far opened a step so the district reads DEEP, not murky (#7770's near stays)
    envIntensity: 0.3,                 // night IBL: the haze grade's own 0.3 — flatter than the plaza's 0.5, enough that the pour is not black
    sunTint: 0xa8905e, sunIntensity: 1.35,          // a dim sodium directional — the light keeps a direction AND shapes the frame
    hemiSky: 0x38444f, hemiGround: 0x54402a, hemiIntensity: 0.95,   // night fill + sodium ground bounce: the lamps' own wash on every face
    // the district footprint (x 56–104, z −48..48 — east of the ring road)
    footprint: { x0: 56, x1: 104, z0: -48, z1: 48 },
    // poured-marine concrete at night: cool grey-green, a step darker than the
    // haze day — but lifted off the wash's 0.44 so lamp pools and shadows READ
    // on it (#10529: a clean night is readable, not merely dark).
    concrete: { r: 0.52, g: 0.58, b: 0.57 },
    // the drained canal trench reads damp and dark
    canal: { z0: -3.5, z1: -0.5, darken: 0.5 },
    // the loading-dock aprons read oil-stained
    docks: { x0: 60, x1: 85, z0: 20, z1: 30, darken: 0.7 },
}

// #7770 — THE QUARRY's grade: golden hour over the pit. The ladder of places
// keeps descending — plaza is a clean blue day, the district a cold marine
// layer curdled with sodium, and the quarry is dust, bone and amber: a dusk
// that reads WARMER and DUSTIER than the plaza at the same sheet scale, so
// the #7851 sameness test passes at a glance (three grades, three climates —
// never two parks wearing one sky). Same shape as EAST_LOOK: one object, the
// renderer's own readers (lookKeyForStage → applyLookGrade → concreteColor),
// zero new machinery.
export const QUARRY_LOOK = {
    key: 'quarry',
    parkKey: 'the-quarry',             // the stage field #7770 sets to bind
    // dusk zenith → amber-brown mid → golden-hour band → dust-bone horizon:
    // the plaza's blue-and-sand ladder, sun-down and full of pit dust
    sky: [
        [0, '#4a3a5e'],
        [0.45, '#9a6a52'],
        [0.75, '#d8a86a'],
        [1, '#e8c88a'],
    ],
    sunSkyCol: '#ffce7a',              // the disc, low and gold
    glowTint: 0xd8a86a,                // the glow plane's material tint
    fog: { color: 0xd8b88a, near: 30, far: 130 },   // warm dust, pulled in
    envIntensity: 0.38,                // golden hour: between the plaza's 0.5 and the district's 0.3
    sunTint: 0xffb86a, sunIntensity: 2.4,           // low gold sun, stronger than the district's sodium
    hemiSky: 0xd8b088, hemiGround: 0x6a5a48, hemiIntensity: 1.1,
    // the quarry footprint (x 104–152, z −48..48 — east of the tram corridor)
    footprint: { x0: 104, x1: 152, z0: -48, z1: 48 },
    // crushed-stone dust: warmer than the plaza's sun-baked neutral, drier
    // and browner than the district's marine cool — bone and amber concrete.
    concrete: { r: 0.80, g: 0.74, b: 0.62 },
}

// ── #8320 — THE STREET WALL: shopfronts arced outside the ring road ─────────
// The grey band between the road's outer edge and the tower ring was dead
// ground: a real plaza's horizon is a street wall FIRST, towers behind it.
// Low-rise commercial blocks (2–4 storeys), inward-facing, one facade style
// each from the renderer's own makers, an awning and a sign band on most.
// The east arc stays empty on purpose: that horizon belongs to the East
// District (#7817 / #8284), not to this wall — the same law #8181 wrote for
// the towers, applied to the street. Pure data: one hash, zero randomness.
export const AWNING_HUES = [0xc4553b, 0x3b7fc4, 0x4aa06a, 0xd7a03c]
export const SHOPFRONTS = Array.from({ length: 44 }, (_, i) => {
    const a = (i / 44) * Math.PI * 2 + (fr(i, 51) - 0.5) * 0.1
    if (Math.cos(a) * 67 > 50) return null   // the district owns the east horizon
    return {
        a,
        r: 67 + fr(i, 53) * 2.5,
        w: 6 + fr(i, 55) * 8,
        h: 4.5 + Math.pow(fr(i, 57), 1.3) * 5,
        dp: 4 + fr(i, 59) * 1.5,
        style: Math.floor(fr(i, 61) * 3) % 3,
        tint: 0.7 + fr(i, 63) * 0.28,
        awning: fr(i, 65) < 0.72 ? Math.floor(fr(i, 67) * 4) % 4 : -1,
        sign: fr(i, 69) < 0.6,
        tone: fr(i, 71),
        // #8729 inc 3 — the dusk shift: most shopfronts keep their lights on
        // after the sun goes under the towers; the rest sit dark. Hashed, so
        // the lit pattern is the same every run (grindcheck pins the ratio).
        lit: fr(i, 73) < 0.68,
    }
}).filter(Boolean)

// ── #8320 — street furniture: the verge and the plaza margin ────────────────
// Trees, bins, benches, hydrants, news boxes and planters in two rings: the
// planted verge between road and street wall, and a few planters/bins on the
// plaza's own sidewalk margin (#7407's band) so the curb line is lived-in.
// `r < 52` seats on the sidewalk plane, else the city floor — the renderer
// reads the same switch.
export const TREE_HUES = [0x4a7a3a, 0x5d8a44, 0x3a6a34, 0x6a9450]
export const STREET_KIT = Array.from({ length: 88 }, (_, i) => {
    // #8359 — the density pass: a longer kit AND a fatter sidewalk share, so
    // the curb line near the ridden line reads lived-in, not empty (the fifth
    // sheet's bar). The verge keeps the road edge; the sidewalk ring (r<52)
    // carries the bins/benches/planters a player passes at speed.
    const verge = fr(i, 81) < 0.55
    const a = (i / 88) * Math.PI * 2 + (fr(i, 83) - 0.5) * 0.16
    if (Math.cos(a) * 64 > 50) return null
    const kinds = ['tree', 'bin', 'bench', 'hydrant', 'newsbox', 'planter']
    return {
        kind: kinds[Math.floor(fr(i, 85) * 6) % 6],
        a,
        r: verge ? 63.7 + fr(i, 87) * 0.6 : 50.1 + fr(i, 89) * 1.3,
        ry: -a + (fr(i, 91) - 0.5) * 0.6,
        hue: Math.floor(fr(i, 93) * 4) % 4,
        s: 0.9 + fr(i, 95) * 0.25,
    }
}).filter(Boolean)

// ── #10512 slice 3 — PLANTED VERGE: the strip between road and street wall ──
// The #8320 kit seats the verge's furniture but leaves the ground between the
// road's outer edge and the wall as bare floor: trees stand in a row with no
// bed under them and nothing between the row and the storefronts. This slice
// plants that strip — a raised bed (stone curbs both sides, soil within) with
// layered groundcover: grass at the road-side lip, shrubs at the wall-side
// lip, the tree row standing over it. Same laws as the kit it beds: the polar
// circle the wall and the kit already ride (r 64.6–66.4 — at the cardinals it
// fills the 63.5→67 verge gap exactly), the east arc empty (cos(a)·66 > 50 —
// the tram corridor's and the East District's horizon, #8320/#8181's own
// law), and the fr hash: designed, not scattered. At the superellipse's
// corners the band steps OUT past this circle — the kit's own roadside props
// stand on that asphalt in the shipped build too — so the bed keeps the
// circle and the renderer yields what the corners never wore: the curbs skip
// the on-band angles, the soil hides under the band (0.015 < 0.02), and the
// plants keep standing exactly where the kit's trees already do.
// Draw-only data — the sim never imports this module (#8891); the renderer
// (art.js) stands the curbs, the soil and the plants from these numbers.
export const VERGE_BED = { r0: 64.6, r1: 66.4, curbH: 0.26, east: 50 }
export const VERGE_PLANT = Array.from({ length: 220 }, (_, i) => {
    const a = (i / 220) * Math.PI * 2 + (fr(i, 261) - 0.5) * 0.05
    if (Math.cos(a) * 66 > 50) return null   // the east arc belongs to the tram line
    const grass = fr(i, 263) < 0.72
    return {
        kind: grass ? 'grass' : 'shrub',
        a,
        // grass at the road-side lip, shrubs at the wall-side lip — the bed's
        // own layering, low at the kerb and tall at the wall
        r: grass ? 64.8 + fr(i, 265) * 0.6 : 65.6 + fr(i, 265) * 0.6,
        hue: Math.floor(fr(i, 267) * 4) % 4,
        s: grass ? 0.7 + fr(i, 269) * 0.5 : 0.8 + fr(i, 271) * 0.6,
    }
}).filter(Boolean)

// ── #8948 — THE STREET WEARS THE LINE: the line-side dressing ────────────────
// The frozen environment-and-people sheet puts the furniture WITH the line —
// palms, lamp posts, bins, planted planters and a bus stop hugging the walk
// the skater rides past, a planted verge between walk and ridden ground,
// stone planters framing the plaza mouth. The recorded line run (v0's win
// line, baseline/f348c22) crosses the park's north-west quadrant and north
// edge on bare concrete — the city ring starts above ~25 m — so the dressing
// sits on the plaza's own flat: a furniture walk north of the line's last
// leg, the verge between it and the lane, planters flanking the drop-in mouth
// the line enters by, and a palm + lamp beside the line's west leg. Meshes +
// placement only: the sim never sees it, every anchor seats through
// groundHeightAt and sits OFF the ridden ground (grindcheck's street-line law
// measures it: inside the plaza, flat, clear of every feature band AND of the
// recorded win line's legs + 1.5 m). Shelf first (docs/MODELS.md): lamps swap
// to lamp_post, bins to trash_a/trash_b through the street's own loader; what
// no library carries stays code-drawn and is named, not silent — the palms (no
// palm on the shelf; KayKit City Builder Bits enumerated 2026-12-19 carries
// none), the bus stop, the planters, the verge. Explicit anchors, zero
// randomness: the street is designed, not scattered.
export const STREETLINE_KIT = [
    { kind: 'palm', x: -31.0, z: -39.5, ry: 0.12, s: 1.0 },
    { kind: 'lamp', x: -28.1, z: -39.5, ry: 0, s: 1 },
    { kind: 'bin', x: -25.2, z: -39.5, ry: -0.2, s: 1 },
    { kind: 'planter', x: -22.3, z: -39.5, ry: 0.1, s: 1 },
    { kind: 'stop', x: -19.4, z: -39.5, ry: 0, s: 1 },
    { kind: 'palm', x: -16.5, z: -39.5, ry: -0.15, s: 1.05 },
    { kind: 'bin', x: -13.6, z: -39.5, ry: 0.25, s: 1 },
    { kind: 'verge', x: -22.3, z: -37.6, ry: 0, s: 1 },
    { kind: 'planter', x: 0.5, z: -15.0, ry: 0.2, s: 1 },
    { kind: 'planter', x: 9.5, z: -15.0, ry: -0.2, s: 1 },
    { kind: 'palm', x: -29.5, z: -24.5, ry: 0.3, s: 1.05 },
    { kind: 'lamp', x: -32.4, z: -28.6, ry: 0, s: 1 },
]

// ── #9042 — THE PLAZA WEARS ITS MID-GROUND: the band the lane faces ──────────
// The fifth frozen sheet (environment-and-people) and the college-line sheet
// both carry the street's furniture along the ride on BOTH sides, so the
// direction of travel always carries something to its edge. #8948 dressed the
// line's west band (the walk north of the last leg); the recorded line run's
// FORWARD and TRAVEL-SIDE view — the two-thirds of the frame the chase camera
// faces over legs 5-6 — was bare apron out to the transition band. This band
// is that mid-ground: a planted run, two benches, a bollard line, a lamp and
// two signs set AHEAD and BESIDE the line's legs on the plaza's own flat,
// carrying east to the pair of planters #8948 already seated at the drop-in
// mouth's shoulder. Same law as STREETLINE_KIT, extended not broken: draw-only
// (the sim never sees it), seated through groundHeightAt, and clear of every
// ridden surface AND of the recorded win line's legs — grindcheck's #9042 row
// measures it with #8948's own predicates plus the band's pocket. Kit pulls
// only from license-checked shelf sources: the benches ride bench_city and the
// lamp lamp_post through the street's own loader; the bollards and the signs
// stay code-drawn — the street shelf carries neither (the signpost on the
// shelf rides the park kit's loader, not the street's), named here, never
// silent. Explicit anchors, zero randomness: the street is designed.
export const PLAZA_BAND_KIT = [
    { kind: 'planter', x: -16.0, z: -25.0, ry: 0.25, s: 1 },
    { kind: 'bench', x: -13.0, z: -24.2, ry: Math.PI + 0.2, s: 1 },
    { kind: 'bench', x: -10.6, z: -23.2, ry: Math.PI - 0.25, s: 1 },
    { kind: 'bollard', x: -8.6, z: -22.4, ry: 0, s: 1 },
    { kind: 'bollard', x: -7.8, z: -22.0, ry: 0, s: 1 },
    { kind: 'bollard', x: -7.0, z: -21.6, ry: 0, s: 1 },
    { kind: 'planter', x: -5.0, z: -20.8, ry: -0.15, s: 1 },
    { kind: 'sign', x: -4.2, z: -17.6, ry: -0.45, s: 1 },
    { kind: 'lamp', x: -2.6, z: -19.9, ry: 0, s: 1 },
    { kind: 'sign', x: 0.8, z: -14.8, ry: -0.4, s: 1 },
]

// ── #10866 — THE MID-BAND WEARS THE STREET: the plaza's own street life ──────
// The README's OPEN: between the furniture ring (rails, planters, kiosks,
// lamps) and the skyline ring the band is bare concrete to the horizon (ticks
// 14/700/1009) — the layer none of the four shipped surrounds slices filled.
// The fifth sheet (environment-and-people) is the bar for exactly that band:
// the street continuing — parallel curb/ledge lines, clustered street objects,
// a tram crossing behind, pedestrians walking and standing near the line. This
// is that band's fill on the plaza's own flat: two parallel low stone ledges
// (the curb lines), three clusters of street furniture between and behind
// them, and one moving landmark for the plaza's park grade — a streetcar
// shuttling the chord behind the ledges. The walkers' circuit is the WALKERS
// table's own two newest rounds (#10866 above), so the figures, the gait and
// the camera's crowd column come free with the plaza's law.
// Same laws as the kits around it: draw-only (the sim never imports this
// module, #8891), seated through groundHeightAt, OFF the ridden ground (the
// recorded flat line runs z 3..13 through x 6..-48; every anchor here sits
// north of it at r ≤ 48.4, inside the plaza flat and clear of STREETLINE_KIT's
// and PLAZA_BAND_KIT's shipped anchors), and low-kind only (planter 0.65,
// bench 0.5, bin 0.92, bollard 0.89, ledge 0.26 — #9001's low-kind law keeps
// them off every refusal set). The tram is the one moving body: it joins the
// camera's crowd table at the live clock (crowdKeepOff below) — painted ==
// dodged. Explicit anchors, zero randomness: the street is designed, not
// scattered.
export const PLAZA_MIDBAND_LEDGES = [
    { z: -14, x0: -40, x1: -10 },
    { z: -24, x0: -42, x1: -16 },
]
export const PLAZA_MIDBAND_KIT = [
    // cluster one — between the two ledges: trough, bench, bin
    { kind: 'planter', x: -20.0, z: -18.6, ry: 0.2, s: 1 },
    { kind: 'bench', x: -17.4, z: -18.0, ry: Math.PI + 0.25, s: 1 },
    { kind: 'bin', x: -22.4, z: -17.8, ry: 0, s: 1 },
    // cluster two — on the near edge's shoulder, west of ledge one's reach
    { kind: 'planter', x: -34.0, z: -10.6, ry: -0.2, s: 1 },
    { kind: 'bin', x: -31.6, z: -10.2, ry: 0.2, s: 1 },
    { kind: 'bollard', x: -36.2, z: -11.2, ry: 0, s: 1 },
    { kind: 'bollard', x: -37.0, z: -10.4, ry: 0, s: 1 },
    // cluster three — behind ledge two, by the tram chord's west end
    { kind: 'planter', x: -36.0, z: -28.0, ry: 0.15, s: 1 },
    { kind: 'bench', x: -33.4, z: -27.4, ry: Math.PI - 0.2, s: 1 },
    { kind: 'bin', x: -38.2, z: -27.2, ry: 0, s: 1 },
]
// the plaza grade's one moving landmark: a streetcar on the chord behind the
// ledges — the fifth sheet's "a tram crossing behind", at the plaza's own
// depth. Harbour blue, the same street palette the cars and the east tram wear.
export const MIDBAND_TRAM = { x0: -30, x1: -8, z: -32, speed: 2.2, phase: 0 }
export const MIDBAND_TRAM_HUE = 0x3d6e7a

/** Pose of the mid-band tram at world time t: triangle-wave shuttle along the
 *  chord — the east tram's own doubling-back law — facing its travel direction,
 *  with a slow suspension sway. Pure function of t. */
export function midbandTramPose(t) {
    const c = MIDBAND_TRAM
    const L = c.x1 - c.x0
    const u = ((t * c.speed + c.phase) % (2 * L) + 2 * L) % (2 * L)
    const s = Math.abs(u - L)
    const dir = u <= L ? 1 : -1
    return {
        x: c.x0 + s,
        z: c.z,
        y: 0,
        heading: dir > 0 ? Math.PI / 2 : -Math.PI / 2,
        sway: Math.sin(t * 2.2) * 0.015,
    }
}

// road-side lamps: the ring road's own light line, taller than the plaza's
export const ROAD_LAMPS = Array.from({ length: 14 }, (_, i) => {
    const a = (i / 14) * Math.PI * 2 + 0.13
    if (Math.cos(a) * 64 > 50) return null
    return { a, r: 63.9, h: 5.6 + fr(i, 97) * 0.8 }
}).filter(Boolean)

// ── #10512 — ROADSIDE: the band's own furniture ─────────────────────────────
// The verge kit (#8320) dresses the margin OUTSIDE the road and the street
// wall stands past it, but the band itself wore nothing but paint between its
// two travel lanes: no parked cars at the curb, no signals at the crossings,
// no bins for the drivers. The shelf now carries the pieces (KayKit City
// Builder Bits 1.0, CC0 — streetlight, trafficlight_A, car_sedan/taxi/
// hatchback, dumpster, bush_city; de-draco'd through scripts/blender.sh,
// #8734's law) and art.js swaps them in through the street's own loader; the
// code-drawn boxes are the fallback until the fetch lands. Placement law:
// every piece scales the ring's own centre line radially (ringPt × r/RROAD) —
// the band's #8181 width law — because polar cos/sin placement lands
// furniture up to 75 m off the band at the superellipse's diagonals
// (|ringPt| ≈ 75 there, RROAD = 58 at the cardinals). The east arc stays
// empty (x ≤ 50): that horizon belongs to the East District and the tram
// corridor, the same law #8320/#8181 wrote for the wall and the lamps.
// Traffic keeps both lanes clear: the inner lane rides r 55.8, the outer
// 60.2, and no kind sits within 1.5 m of either (cars at the inner curb
// 53.6, lamps and bushes at the inner shoulder 51.9–52.2, signals at the
// outer shoulder 62.9, bins past the verge at 65.3). Pure data: one hash,
// zero randomness; the camera's keep-off reads the SAME array (BAND_
// COLLIDERS below) — painted == dodged, #9001's own law. Draw-only: the sim
// hears zero bytes.
export const ROADSIDE_KIT = (() => {
    const kit = []
    const tan = (a) => {   // the -s tangent's heading — the inner lane's own travel direction
        const s = (((a / (Math.PI * 2)) % 1 + 1) % 1) * peri()
        const p = ringPt(s), q = ringPt((s - 1 + peri()) % peri())
        return Math.atan2(q.x - p.x, q.z - p.z)
    }
    const put = (kind, a, r, ry) => {
        const u = ((a / (Math.PI * 2)) % 1 + 1) % 1
        const p = ringPt(u * peri())
        const x = p.x * (r / RROAD), z = p.z * (r / RROAD)
        if (x > 50) return                       // the east arc belongs to the tram line
        kit.push({ kind, x, z, ry, r, a })
    }
    // parked cars at the inner curb, the traffic's own heading
    for (let i = 0; i < 10; i++) put('car', (i / 10) * Math.PI * 2 + (fr(i, 151) - 0.5) * 0.3, 53.6, tan((i / 10) * Math.PI * 2) + (fr(i, 153) - 0.5) * 0.12)
    // streetlights on the inner shoulder, interleaved with the cars' gaps
    for (let i = 0; i < 8; i++) put('streetlight', (i / 8) * Math.PI * 2 + 0.39, 52.2, tan((i / 8) * Math.PI * 2 + 0.39))
    // bushes between them, a shade lower and greener
    for (let i = 0; i < 12; i++) put('bush', (i / 12) * Math.PI * 2 + 0.65 + (fr(i, 157) - 0.5) * 0.2, 51.9, tan((i / 12) * Math.PI * 2 + 0.65))
    // signals at the three outer-shoulder crossings (west of the tram line)
    for (const a of [Math.PI / 2 + Math.PI / 16, Math.PI + Math.PI / 16, Math.PI * 1.5 - Math.PI / 16]) put('trafficlight', a, 62.9, tan(a))
    // bins past the verge, at the street wall's foot
    for (let i = 0; i < 5; i++) put('dumpster', (i / 5) * Math.PI * 2 + 0.9 + (fr(i, 163) - 0.5) * 0.2, 65.3, tan((i / 5) * Math.PI * 2 + 0.9))
    return kit
})()

// ── #8320 — the far ring: skyline depth behind the first ────────────────────
// A second, slimmer, hazier ring past the first (r 152–178, inside the city
// floor's 180 and the sky dome's 360): the fog band does the rest. Flat
// boxes, no machinery — depth, not detail.
export const FAR_RING = Array.from({ length: 34 }, (_, i) => {
    const a = (i / 34) * Math.PI * 2 + (fr(i, 101) - 0.5) * 0.3
    return {
        a,
        r: 152 + fr(i, 103) * 26,
        w: 10 + fr(i, 105) * 16,
        dp: 8 + fr(i, 107) * 10,
        h: 9 + Math.pow(fr(i, 109), 1.4) * 30,
        tone: fr(i, 111),
        hue: fr(i, 113),               // #12417 — which far-city family the mass wears
    }
})

// ── #8729 — the ground grid: streets and blocks under the surrounds ─────────
// The city floor was one flat tone from the park's edge outward: from any
// ledge the surrounds read as boxes on a parking lot. Pure data for the baked
// streetscape (one canvas, drawn in art.js): ring streets and radial avenues
// with widths, the sidewalk band that frames every block, and the lot tone per
// block. Math stays here; pixels stay there.
export const GRID_RINGS = [
    { r: 78, w: 3.4 },             // first ring street, past the shop wall
    { r: 108, w: 4.2 },            // mid ring street
    { r: 140, w: 4.2 },            // outer ring street
    { r: 170, w: 5.0 },            // the far avenue, past the tower ring
]
export const GRID_AVENUES = Array.from({ length: 12 }, (_, i) => ({
    a: (i / 12) * Math.PI * 2 + 0.13,
    w: 3.4 + fr(i, 131) * 2.0,
}))
export const GRID_SIDEWALK = 1.5   // the walk band flanking every street
// Lot tone per block (ring band k, avenue sector j): 0..1, seeds the baked
// concrete variation so blocks read as parcels, not one slab.
export const lotTone = (k, j) => fr(k * 41 + j * 7, 139)

// ── #8729 — the far mass: the city keeps going past the far ring ────────────
// Low hazed boxes past FAR_RING (r 185–251, on the extended floor, inside the
// dome's 360): ground-level mass so the horizon reads as a city that continues,
// not a cut edge. Flat boxes, no machinery — depth, not detail.
export const FAR_MASS = Array.from({ length: 44 }, (_, i) => {
    const a = (i / 44) * Math.PI * 2 + (fr(i, 141) - 0.5) * 0.25
    return {
        a,
        r: 185 + fr(i, 143) * 66,
        w: 14 + fr(i, 145) * 22,
        dp: 10 + fr(i, 147) * 12,
        h: 5 + Math.pow(fr(i, 149), 1.5) * 17,
        tone: fr(i, 151),
        hue: fr(i, 153),               // #12417 — which far-city family the mass wears
    }
})

// ── #8729 inc 7 — THE HORIZON LAYER: the city that keeps going, unfogged ────
// The plaza's fog ends at 200 and FAR_MASS's boxes (r 185–251) sit past that
// far plane: at chase distance they render as pure fog colour, so the horizon
// read as a blank wash in every direction the wind did not blow from. The far
// 3D rings keep their near job (the parks whose fog reaches that far), but the
// horizon itself needs a layer the fog cannot erase: a silhouette band seated
// inside the dome, tinted by aerial perspective from the SAME sky ladder the
// dome draws — the far rung nearly the sky's own horizon colour, the near rung
// holding its own dark. Tall towers sit on the near rung (the downtown core
// reads dark against the light far band), masts crown a fifth of them, and a
// setback fraction steps each crown. Pure data: one hash, zero randomness,
// Node-safe like the rest of this file; the renderer paints the profile and
// the grade layer repaints the tint — one sky, one source of truth.
export const HORIZON_STEPS = 3          // aerial-perspective rungs, far → near
export const HORIZON_BAND = Array.from({ length: 84 }, (_, i) => {
    const a = (i / 84) * Math.PI * 2 + (fr(i, 191) - 0.5) * 0.05
    const h = 4 + Math.pow(fr(i, 193), 1.6) * 38
    return {
        a,
        w: 5 + fr(i, 195) * 14,         // metres of arc at the band's radius
        h,
        step: h > 20 ? 2 : h > 10 ? 1 : 0,   // the tall core on the near rung
        mast: h > 20 && fr(i, 197) < 0.3,    // masts crown the tall fifth
        setback: fr(i, 199),                 // 0..1 — the crown's step-back
        hue: fr(i, 201),                     // #12417 — which far-city family the profile wears
    }
})

// ── squad slice #12417 — THE FAR CITY'S HUE FAMILIES ────────────────────────
// The reference's far city keeps its hue through the haze; ours was one
// grey-blue at every depth (FAR_RING/FAR_MASS lerped to <=92% haze, the
// painted band flat from the sky ladder). Five muted families — brick,
// sandstone, steel, glass, stone — for the far rings and the band's profiles:
// aerial perspective still mixes them toward the sky ladder per rung (art.js
// owns the mix and the dissolve), so the families stay muted at source and
// dissolve with distance. Pure data: one hash, zero randomness, Node-safe.
export const FAR_CITY_HUES = ['#8a6a52', '#a3907a', '#7e8a96', '#8fa3ac', '#8c8578']

// ── #8729 inc 3 — traffic beyond the ring road ──────────────────────────────
// The ring road's six cars own the plaza's edge; the baked grid past it was
// paint with no motion in it, so from any ledge the streets outside the park
// read as a static model. These lanes put cars back on the grid's own avenues
// — but only on spans that are provably clean: outside the ground frame's
// HOLE (the park mesh's own footprint — skatable ground, never street), outside
// every tower / FAR_RING / FAR_MASS footprint (a car clipping a building reads
// worse than no car at all), and inside the frame's own edge. All of it is
// computed here from the same arrays the renderer stands on: pure, hashed,
// one answer — the module's law. The shuttle law is the tram's own (tramPose
// above): run the clear span, flip the heading at the ends, run it back.
const HOLE = { x0: -MESH_RANGE, x1: MESH_EAST, z0: -MESH_RANGE, z1: MESH_RANGE }
const OUT_R0 = 74                 // past the street wall's own reach (r 67 + dp/2 ≤ 72.3)
const OUT_R1 = 246                // inside the frame's edge and the dome's 360
const OUT_MIN = 40                // a span shorter than this is a alley, not a street

// The radial span a blocker (polar center, footprint w×dp) takes off the
// avenue at angle va: its conservative circle, widened by the car's length.
function blockSpan(va, ba, br, w, dp) {
    const R = Math.hypot(w, dp) / 2 + 1.4
    const cx = Math.cos(ba) * br, cz = Math.sin(ba) * br
    const sc = cx * Math.cos(va) + cz * Math.sin(va)   // projection on the ray
    const d = Math.abs(cx * Math.sin(va) - cz * Math.cos(va))
    if (d >= R) return null
    const half = Math.sqrt(R * R - d * d) + 2.2
    return [sc - half, sc + half]
}

// The hole's radial span on a ray: where s·(ca,sa) stands inside the rect,
// widened by the car's own reach (its body straddles the span's endpoints) so
// no tail ever parks on skatable ground.
const HOLE_M = 2.5
function holeSpan(ca, sa) {
    let lo = 0, hi = Infinity
    for (const [c, b0, b1] of [[ca, HOLE.x0 - HOLE_M, HOLE.x1 + HOLE_M], [sa, HOLE.z0 - HOLE_M, HOLE.z1 + HOLE_M]]) {
        if (c === 0) { if (0 < b0 || 0 > b1) return null; continue }
        let a0 = b0 / c, a1 = b1 / c
        if (a0 > a1) { const t = a0; a0 = a1; a1 = t }
        lo = Math.max(lo, a0); hi = Math.min(hi, a1)
    }
    return hi > lo ? [lo, hi] : null
}

// One avenue's longest provably clean span: [s0, s1] along its ray, or null.
export function aveClearSpan(v) {
    const ca = Math.cos(v.a), sa = Math.sin(v.a)
    const sMax = Math.min(OUT_R1, 258 / Math.max(Math.abs(ca), Math.abs(sa)) - 8)
    if (sMax <= OUT_R0) return null
    const blocks = []
    const hs = holeSpan(ca, sa)
    if (hs) blocks.push(hs)
    for (const b of SKYLINE) { const s = blockSpan(v.a, b.a, b.r, b.w, b.dp); if (s) blocks.push(s) }
    for (const b of FAR_RING) { const s = blockSpan(v.a, b.a, b.r, b.w, b.dp); if (s) blocks.push(s) }
    for (const b of FAR_MASS) { const s = blockSpan(v.a, b.a, b.r, b.w, b.dp); if (s) blocks.push(s) }
    let best = null, cur = OUT_R0
    for (const [b0, b1] of blocks.sort((p, q) => p[0] - q[0])) {
        if (b0 > cur) { const L = b0 - cur; if (!best || L > best[1] - best[0]) best = [cur, b0] }
        cur = Math.max(cur, b1)
    }
    if (sMax > cur) { const L = sMax - cur; if (!best || L > best[1] - best[0]) best = [cur, sMax] }
    return best && best[1] - best[0] >= OUT_MIN ? best : null
}

// The outer traffic itself: one shuttle per avenue that has a clean span.
export const OUT_LANES = GRID_AVENUES.map((v, i) => {
    const s = aveClearSpan(v)
    if (!s) return null
    return {
        a: v.a, s0: s[0], s1: s[1],
        speed: 7.5 + fr(i, 153) * 4.5,
        phase: fr(i, 155) * 240,
        hue: i % CAR_HUES.length,
    }
}).filter(Boolean)

/** Pose of outer car j at world time t: the shuttle span on its avenue,
 *  tangent heading flipping at the turnarounds (the tram's law). */
export function outCarPose(j, t) {
    const c = OUT_LANES[j % OUT_LANES.length]
    const L = c.s1 - c.s0
    const u = ((t * c.speed + c.phase) % (2 * L) + 2 * L) % (2 * L)
    const s = c.s0 + (u <= L ? u : 2 * L - u)
    const dir = u <= L ? 1 : -1
    const ca = Math.cos(c.a), sa = Math.sin(c.a)
    return {
        x: ca * s, z: sa * s,
        y: 0.32,
        heading: Math.atan2(ca * dir, sa * dir),
    }
}

// ── #8320 — STANDERS: people AT the line, not only on their rounds ──────────
// The reference's pedestrians stand as well as walk: leaning on the curb,
// watching a run, thumb in a pocket. Inside the walls (the walker law's own
// ±48), seated on parkHeight like every other person. Pure idle math.
export const STANDERS = [
    { x: -45.5, z: -8, ry: Math.PI / 2, kind: 'lean' },
    { x: -44, z: 22, ry: Math.PI * 0.75, kind: 'sway' },
    { x: 45.5, z: -2, ry: -Math.PI / 2, kind: 'lean' },
    { x: 44.5, z: 26, ry: -Math.PI * 0.7, kind: 'phone' },
    { x: -12, z: 45.5, ry: Math.PI, kind: 'watch' },
    { x: 16, z: 45, ry: Math.PI * 0.95, kind: 'sway' },
    { x: -20, z: -45.5, ry: 0, kind: 'phone' },
    { x: 24, z: -45, ry: 0.1, kind: 'sway' },
    // #8320 slice 2 — the density pass: more people AT the line, on the same
    // wall-hugging spots the first eight proved (inside ±48, seated, idle)
    { x: -30, z: -46, ry: 0.05, kind: 'watch' },
    { x: 34, z: 44.5, ry: Math.PI * 1.05, kind: 'lean' },
    { x: 46, z: -24, ry: -Math.PI / 2, kind: 'phone' },
    { x: -46.5, z: -30, ry: Math.PI / 2, kind: 'watch' },
    // #8359 — the density pass: more people AT the line, seated on the same
    // wall-hugging ring (inside ±48), plus a few crossing the plaza margin so
    // the run's mid-ground is never empty of life.
    { x: -8, z: -44, ry: 0.1, kind: 'watch' },
    { x: 6, z: -45, ry: -0.05, kind: 'lean' },
    { x: -34, z: 40, ry: Math.PI * 0.6, kind: 'sway' },
    { x: 30, z: -40, ry: Math.PI * 0.2, kind: 'phone' },
    { x: -46, z: 8, ry: Math.PI / 2, kind: 'lean' },
    { x: 46, z: 12, ry: -Math.PI / 2, kind: 'watch' },
    // #12634 (scout round 22, lane d) — the read: past the corridor mouth the
    // skated band's near/mid street level carries no one until the rim, while
    // the reference bar (environment-and-people.png) keeps pedestrians at the
    // curb of the line for its whole band. Curb standers on the ridden
    // corridor's own sides — lane x≈6, lateral ~6 m so the #10497 ack law
    // reads side-on as the rider passes — kinds spread like the rim's, seated
    // by parkHeight like every stander. Placement only: the idle/ack laws and
    // the looks stay byte-for-byte; the sim never sees a byte.
    { x: 12.5, z: 20, ry: -Math.PI / 2 + 0.08, kind: 'watch' },
    { x: 12.5, z: 30, ry: -Math.PI / 2 - 0.06, kind: 'lean' },
    { x: 12.5, z: 40, ry: -Math.PI / 2 + 0.12, kind: 'phone' },
    { x: 0.5, z: 24, ry: Math.PI / 2 - 0.1, kind: 'sway' },
    { x: 0.5, z: 34, ry: Math.PI / 2 + 0.06, kind: 'sway' },
    { x: 0.5, z: 42, ry: Math.PI / 2 - 0.04, kind: 'watch' },
    { x: 12, z: 44, ry: Math.PI, kind: 'phone' },
    { x: -16, z: 44, ry: Math.PI * 1.05, kind: 'lean' },
    // #9042 — the band's own two: a watcher and a phone-thumb beside the new
    // furniture on the plaza's flat, so the mid-ground reads lived-in and not
    // placed (the fifth sheet's NPC law: how they stand, where they sit).
    { x: -12.4, z: -23.4, ry: Math.PI * 0.95, kind: 'watch' },
    { x: -5.8, z: -19.6, ry: Math.PI * 1.05, kind: 'phone' },
    // #9513 — the corridor's crowd edges: standing figures where the line
    // passes, seated on the plaza's flat and clear of the ridden ground —
    // watching the run, never a new density pass
    { x: 8.2, z: -13.25, ry: Math.PI * 0.6, kind: 'watch' },    // the gap-lane east shoulder
    { x: 12.5, z: -14.0, ry: Math.PI * 1.2, kind: 'lean' },
    { x: 9.5, z: 12.0, ry: Math.PI * 0.3, kind: 'watch' },     // the cruise's east wiggle margin
    { x: -23.0, z: 6.5, ry: Math.PI * 0.5, kind: 'lean' },
    { x: -21.0, z: 1.5, ry: Math.PI * 0.8, kind: 'phone' },    // the west diagonal's edge
    { x: -28.6, z: -27.5, ry: Math.PI * 0.2, kind: 'watch' },  // the west field the late run faces
]

/** Pose of stander i at world time t: breathing, a slow weight shift, and a
 *  head turn that widens for the watchers. Pure function of t.
 *  #10497 — two upgrades the fidelity slice asks for: the weight shift SETTLES
 *  (a smoothstep dwell flattens the curve's extremes, so each shift ends with
 *  a beat of stillness instead of rolling straight into the next — "something
 *  settles after a step"), and a slow lateral SWAY rides beneath it (the
 *  'sway' kind wears it wide; everyone else a hash-modest degree, so the line
 *  is never one pose repeated). */
export function standerPose(i, t) {
    const s = STANDERS[i % STANDERS.length]
    const ph = t * 1.7 + i * 2.9
    const s01 = Math.sin(ph * 0.43 + 1.2) * 0.5 + 0.5
    const shift = s01 * s01 * (3 - 2 * s01) // the dwell: settles at each extreme
    const sway = (Math.sin(ph * 0.5 + i * 0.7) * 0.5 + 0.5) * (s.kind === 'sway' ? 1 : 0.3 + fr(i, 133) * 0.25)
    return {
        x: s.x,
        z: s.z,
        y: parkHeight(s.x, s.z),
        ry: s.ry,
        kind: s.kind,
        breathe: Math.sin(ph) * 0.012,
        shift,
        sway,
        headTurn: Math.sin(ph * 0.31 + i) * (s.kind === 'watch' ? 0.55 : 0.22),
        lean: s.kind === 'lean' ? 0.16 : 0,
    }
}

export const STANDER_LOOKS = STANDERS.map((s, i) => {
    const pick = (salt, arr) => arr[Math.min(arr.length - 1, Math.floor(fr(i, salt) * arr.length))]
    return {
        skin: pick(121, SKIN_TONES),
        shirt: LIFE_HUES[(i + 2) % LIFE_HUES.length],
        pants: pick(122, PANT_HUES),
        shoe: pick(124, SHOE_HUES),
        hair: pick(125, HAIR_HUES),
        hat: pick(123, HAT_KINDS),
        hatHue: pick(126, HAT_HUES),
        jacket: fr(i, 127) < 0.4 ? pick(128, JACKET_HUES) : null,
        longSleeve: fr(i, 129) < 0.5,
        height: 0.95 + fr(i, 130) * 0.13,
        build: 0.92 + fr(i, 131) * 0.16,
        // #10497 — the acknowledgement kind off the same hash: ~40% of the
        // line flourishes an arm at a close pass, the rest turn and step.
        ack: fr(i, 132) < 0.4 ? 'flourish' : 'turn',
    }
})

// ── #10497 — the close-pass acknowledgement: the crowd stops being scenery ──
// Jon's gap, verbatim (#7803 item 7): the NPCs "react[] when the rider passes
// close". The plaza's cheer (#7429) owned that moment for the plaza's walkers
// alone; this is the city's law — every stander and every district crowd
// acknowledges a rider threading past. Pure like everything here: the caller
// (stepLife) stamps the figure's ack time while the rider is inside the
// radius; the amplitude decays to stillness after. One radius, one decay,
// zero randomness — a figure's kind (flourish or turn-and-step) rides the
// same deterministic hash the wardrobes do, off the LOOKS tables.
export const ACK_RADIUS = 6.5
export const ACK_DECAY = 1.1
/** Is the rider inside a figure's acknowledgement radius? (figure at px,pz) */
export const ackInRange = (rx, rz, px, pz) => {
    const dx = px - rx, dz = pz - rz
    return dx * dx + dz * dz < ACK_RADIUS * ACK_RADIUS
}
/** Acknowledgement amplitude at world time t for a figure stamped at ackT
 *  (undefined = never): 1 at the stamp, 0 once ACK_DECAY seconds have gone. */
export const ackAmp = (t, ackT) => (ackT === undefined ? 0 : Math.max(0, 1 - (t - ackT) / ACK_DECAY))
/** Bearing from the figure to the rider, in the carrier's own yaw convention
 *  (atan2(dx, dz) — the law the walkers' cheer reads, #7429). */
export const ackBearing = (rx, rz, px, pz) => Math.atan2(rx - px, rz - pz)
/** The close-range fade (#10497 round 2, the critic's read): inside ~2.5 m
 *  the chase camera is in the figure's face and a full acknowledgement reads
 *  as a glitch — a turned back where an idle face was. The ack fades out as
 *  the rider sweeps through and is full by 4.5 m, where the turn reads
 *  side-on. Pure, monotone, zero randomness. */
export const ackNear = (d) => {
    const t = Math.min(1, Math.max(0, (d - 2.5) / 2))
    return t * t * (3 - 2 * t)
}

// ── #8320 slice 2 — THE TRAM: the east side's own street ────────────────────
// The fifth sheet's horizon carries a tram between the park and the skyline;
// the East District's east edge (x 104) and the ring road's east band (114.5)
// leave a 10 m corridor that was dead ground. A dedicated tram line runs it:
// rails on the city floor, catenary masts, two cars shuttling the straight.
// Pure data + shuttle math like the walkers' — one hash, zero randomness,
// Node-safe; the sim never imports this file.
export const TRAM_X = 109.5
export const TRAM_Z0 = -52
export const TRAM_Z1 = 52
// sun-faded brick + harbour blue — the same street palette the cars wear
export const TRAM_HUES = [0xa84a32, 0x3d6e7a]
export const TRAMS = [
    { speed: 7.5, phase: 0, hue: 0 },
    { speed: 6.2, phase: 400, hue: 1 },
]

/** Pose of tram i at world time t: back-and-forth along the east straight —
 *  a triangle-wave shuttle, the walkers' own doubling-back law — facing the
 *  direction of travel, with a slow suspension sway. Pure function of t. */
export function tramPose(i, t) {
    const c = TRAMS[i % TRAMS.length]
    const L = TRAM_Z1 - TRAM_Z0
    const u = ((t * c.speed + c.phase) % (2 * L) + 2 * L) % (2 * L)
    const s = Math.abs(u - L)
    const dir = u <= L ? 1 : -1
    return {
        x: TRAM_X,
        z: TRAM_Z0 + s,
        y: 0,
        heading: dir > 0 ? 0 : Math.PI,
        sway: Math.sin(t * 2.2 + i * 1.7) * 0.018,
    }
}

// ── #8320 slice 2 — THE QUAY: canal furniture in the East District ──────────
// The drained trench (EAST_LOOK.canal, z −3.5..−0.5) had no furniture: a real
// port's canal is lined with bollards, mooring posts, crates and barrels on
// both quays. The renderer seats them on parkHeight like every other prop;
// x stays inside the district's bounds (58..102), one strip per quay edge.
export const CANAL_KIT = Array.from({ length: 26 }, (_, i) => {
    const north = fr(i, 141) < 0.5
    const kinds = ['bollard', 'crate', 'barrel', 'mooring', 'crate', 'bollard']
    return {
        kind: kinds[Math.floor(fr(i, 142) * 6) % 6],
        x: 58 + fr(i, 143) * 44,
        z: north ? -4.25 - fr(i, 144) * 0.7 : 0.25 + fr(i, 145) * 0.7,
        ry: fr(i, 146) * Math.PI,
        s: 0.9 + fr(i, 147) * 0.3,
        hue: Math.floor(fr(i, 148) * 3) % 3,
    }
})

// ── #8351 — THE QUAY DRESSING: work clusters + the quay's light line ─────────
// The fifth sheet's waterfront carries clutter and shopfront light along the
// water; the drained canal's quays held only CANAL_KIT's sparse 26 props and
// nothing between them, so the corridor read as a bare slab at chase distance.
// A working port's quay is never empty: pallet stacks, rope coils, cable reels
// and hand trolleys gather in work clusters on the quay strips, and a line of
// short quay lamps with warm bulbs runs both water edges so the corridor reads
// inhabited at the district's dusk grade. Both stay OFF the canal flight: the
// kicker's ramp and the trench it launches (x 64..80, KICKER2 + CANAL2) carry
// no dressing — the district's own gap must fly clean. Pure data: one hash,
// zero randomness, Node-safe like the rest of this file; the sim never imports
// it, so nothing here can touch a rule.
export const QUAY_CLUSTERS = Array.from({ length: 7 }, (_, i) => {
    const west = i < 2
    const north = fr(i, 161) < 0.5
    const n = 2 + Math.floor(fr(i, 170) * 2)
    return {
        kind: ['pallets', 'rope', 'reel', 'trolley'][Math.floor(fr(i, 162) * 4) % 4],
        x: west ? 58.5 + fr(i, 163) * 5 : 81 + fr(i, 164) * 20,
        z: north ? -4.4 - fr(i, 165) * 0.7 : 0.3 + fr(i, 166) * 0.7,
        ry: fr(i, 167) * Math.PI * 2,
        s: 0.9 + fr(i, 168) * 0.25,
        hue: Math.floor(fr(i, 169) * 3) % 3,
        items: Array.from({ length: n }, (_, j) => ({
            dx: (fr(i * 7 + j, 173) - 0.5) * 2.2,
            dz: (fr(i * 7 + j, 174) - 0.5) * 0.8,
            r: fr(i * 7 + j, 175) * Math.PI,
        })),
    }
})
// The light line: short posts at both water edges (0.4 m off the trench lip),
// alternating sides so the line reads continuous around the flight the lamps
// skip. The bulb is the road lamps' own sodium warm — one light language.
const NORTH_LAMP_X = [59, 63.5, 81, 85.5, 90, 94.5, 99]
const SOUTH_LAMP_X = [61, 83, 87.5, 92, 96.5, 101]
export const QUAY_LAMPS = [
    ...NORTH_LAMP_X.map((x, i) => ({ x, z: -3.9, h: 1.45 + fr(i, 171) * 0.25 })),
    ...SOUTH_LAMP_X.map((x, i) => ({ x, z: -0.1, h: 1.45 + fr(i + 40, 172) * 0.25 })),
]

// ── #8351 gap 1 — THE WATER-EDGE SHOPFRONT LIGHT LINE ────────────────────────
// The quay's light line is 1.45 m bollard bulbs: at chase distance the water
// line reads dark and unlit between the lamp posts, and the trench lip — the
// corridor's strongest horizontal — wears no light of its own. The fifth
// sheet's waterfront carries shopfront-scale light along the water: warm pools
// in the district's sodium family with a couple of sign-colour accents. This
// is that line: low light boxes seated on the quay edge bands (the same 0.4 m
// off the lip as QUAY_LAMPS), their warm faces and additive pools spilling
// onto the strip the rider skates, interleaved with the lamps so the line
// reads continuous. Both runs stay OFF the canal flight: the kicker's ramp
// and the trench it launches (x 64..80, KICKER2 + CANAL2) carry no dressing —
// the district's own gap must fly clean (the #8351 quay law). Pure data:
// explicit anchors, zero randomness, Node-safe like the rest of this file;
// the sim never imports it, so nothing here can touch a rule.
const NORTH_SHOP_X = [61.2, 83.2, 87.7, 92.2, 96.7, 101.2]
const SOUTH_SHOP_X = [58.8, 85.2, 89.7, 94.2, 98.7]
// dir: the side the fixture faces — the strip the rider skates (the north run
// faces −z, the south run +z). accent: an AWNING_HUES index for the sign
// panel, −1 for none — two accents on the whole line, never a rainbow.
export const WATERFRONT_LIGHTS = [
    ...NORTH_SHOP_X.map((x, i) => ({ x, z: -3.9, dir: -1, accent: i === 2 ? 3 : -1 })),
    ...SOUTH_SHOP_X.map((x, i) => ({ x, z: -0.1, dir: 1, accent: i === 3 ? 0 : -1 })),
]

// ── #8351 gap 2 — THE NORTH WALL'S BASE: crates against the face, a light line ──
// The north quay's long boundary wall — the roof butte's crisp 6 m south face
// (x 60..76 at z = -18, the coping steel riding its crest) — is a bare
// concrete face at every distance: no dressing, no light, no grade break, and
// in a north-facing chase view it owns the left half of the frame. The fifth
// sheet's waterfront carries clutter and shopfront light along its walls, so
// the wall now wears its own base: crates and barrels seated against the face
// on the flat court apron (the CANAL_KIT's own kit language — same woods and
// barrel hues), and a low shopfront-light line at the foot (the gap 1 idiom:
// steel plinth, sodium face, additive pool, one sign accent) spilling onto the
// apron the rider crosses. The canal flight keeps its law: the kicker's ramp
// and the trench it launches (x 64..80 over z -8..2) plus a half-metre margin
// stay clean — the wall's base is ten metres north of any flight, so the run
// dresses the whole face while the flight's own footprint flies empty; the
// #8351 wall law in grindcheck pins the band, the flat floor and that
// footprint. Pure data: explicit anchors, zero randomness, Node-safe like the
// rest of this file; the sim never imports it, so nothing here can touch a rule.
const WALL_CRATE_X = [60.6, 63.4, 66.2, 69.0, 71.8, 74.6]
const WALL_LIGHT_X = [61.8, 67.4, 73.0]
export const WALL_BASE_KIT = [
    ...WALL_CRATE_X.map((x, i) => ({
        kind: ['crate', 'barrel', 'crate'][i % 3],
        x,
        z: -17.55 - fr(i, 181) * 0.25,
        ry: (fr(i, 182) - 0.5) * 0.7,
        s: 0.9 + fr(i, 183) * 0.25,
        hue: Math.floor(fr(i, 184) * 3) % 3,
    })),
    ...WALL_LIGHT_X.map((x, i) => ({ kind: 'light', x, z: -17.1, dir: 1, accent: i === 1 ? 2 : -1 })),
]

// ── #8351 gap 3 — THE EAST CLUSTERS' NEAR FIELD: single crates and barrels ────
// The five east clusters (x 81..101) leave bare-slab gaps between their anchors
// at chase distance — the west pair reads fine, but the east run's near field
// is a color: the 2026-12-19 survey measured the slab bare between x 88 and 96
// and again past 97 on both strips. A working port's quay is never empty
// between its work clusters, so single crates and barrels seat in the gaps on
// both quay strips — the CANAL_KIT's own kit language, same woods and barrel
// hues — at explicit anchors the survey's gaps name, one hash for the
// turn/scale/hue, zero randomness. The canal flight keeps its law: x 64..80
// carries no dressing — the district's own gap must fly clean. Pure data:
// explicit anchors, zero randomness, Node-safe like the rest of this file; the
// sim never imports it, so nothing here can touch a rule.
const EAST_FILL_NORTH_X = [82.0, 83.8, 88.6, 93.4, 96.8, 98.6, 100.0]
const EAST_FILL_SOUTH_X = [88.8, 98.0, 99.5, 101.0]
export const QUAY_EAST_FILL = [
    ...EAST_FILL_NORTH_X.map((x, i) => ({
        kind: ['crate', 'barrel', 'crate'][i % 3],
        x,
        z: -4.55 - fr(i, 191) * 0.45,
        ry: (fr(i, 192) - 0.5) * 0.7,
        s: 0.9 + fr(i, 193) * 0.25,
        hue: Math.floor(fr(i, 194) * 3) % 3,
    })),
    ...EAST_FILL_SOUTH_X.map((x, i) => ({
        kind: ['barrel', 'crate', 'crate'][i % 3],
        x,
        z: 0.45 + fr(i + 20, 195) * 0.45,
        ry: (fr(i + 20, 196) - 0.5) * 0.7,
        s: 0.9 + fr(i + 20, 197) * 0.25,
        hue: Math.floor(fr(i + 20, 198) * 3) % 3,
    })),
]

// ── #8476 item 4 — THE QUARRY KIT: the pit gets objects, not just light ──────
// The quarry wore one grade and nothing else: the amber pour and the golden-
// hour fog carried the whole climate, and the apron between the rim and the
// world edge read empty at chase distance — docs/ART.md's bar wants the place,
// not just the light. A working pit is never bare: excavators and a dump truck
// park on the rim and the apron, a conveyor mast stands at the north-east
// corner, flood towers lean over the pit's edges (the quarry works into the
// dusk), and tire stacks, crushed-rock rubble and a site shed scatter between
// them. Every anchor sits OFF the ridden ground: outside the BOWL3 ellipse
// (with a margin — the rim walls are transitions), off the KICKER3 launch lane
// (x 111..117.5, z −4.5..4.5 — the pit must fly clean, the #8351 quay law),
// and clear of the rung-9 drop-in seat (130, −33). The west corridor (x < 111)
// keeps #8320's furniture untouched. Pure data: one hash, zero randomness,
// Node-safe like the rest of this file; the sim never imports it, so nothing
// here can touch a rule.
const QUARRY_ANCHORS = [
    // machinery on the rim and the apron — the silhouettes against the sky
    { kind: 'excavator', x: 124, z: 35.5 },
    { kind: 'excavator', x: 146, z: -34 },
    { kind: 'dumptruck', x: 140, z: -38.5 },
    { kind: 'dumptruck', x: 119.5, z: 38 },
    { kind: 'crane', x: 146.5, z: 26 },
    // the flood towers: the pit's own light line, bulbs the road lamps' warm
    { kind: 'flood', x: 112.5, z: -44.5 },
    { kind: 'flood', x: 131, z: -45.5 },
    { kind: 'flood', x: 148.5, z: -44 },
    { kind: 'flood', x: 117, z: 44.5 },
    { kind: 'flood', x: 135, z: 44.5 },
    // the scatter: tire stacks, rubble piles, one site shed
    { kind: 'tires', x: 127, z: -40 },
    { kind: 'tires', x: 144, z: 33 },
    { kind: 'tires', x: 112, z: -20 },
    { kind: 'rubble', x: 136, z: 40 },
    { kind: 'rubble', x: 122, z: -42 },
    { kind: 'rubble', x: 148, z: -40 },
    { kind: 'shed', x: 141, z: 42 },
    { kind: 'shed', x: 113.5, z: 30 },
]
export const QUARRY_KIT = QUARRY_ANCHORS.map((a, i) => ({
    ...a,
    ry: fr(i, 181) * Math.PI * 2,
    s: 0.9 + fr(i, 182) * 0.25,
    hue: Math.floor(fr(i, 183) * 3) % 3,
    items: Array.from({ length: 3 }, (_, j) => ({
        dx: (fr(i * 7 + j, 185) - 0.5) * 1.6,
        dz: (fr(i * 7 + j, 186) - 0.5) * 1.6,
        r: fr(i * 7 + j, 187) * Math.PI,
    })),
}))

// ── #8727 — THE COMMONS: the fourth park, the city's green edge ──────────────
// East of the quarry (seam x=152): a lawn where the other three parks pour
// concrete, a sunken garden whose rim is the flow line, a berm, a kicker and
// a granite esplanade step (park.js PARK4). The ladder of places keeps
// descending — plaza a clean blue day, the district a cold marine layer
// curdled with sodium, the quarry dust and amber dusk, and the commons is
// EARLY MORNING over the green: pale cool zenith, cream-gold horizon, long
// soft light and a green ground bounce — a fourth climate, so the #7851
// sameness test passes at a glance (never two parks wearing one sky). Same
// shape as EAST_LOOK/QUARRY_LOOK: one object, the renderer's own readers
// (lookKeyForStage → applyLookGrade → concreteColor), zero new machinery.
export const COMMONS_LOOK = {
    key: 'commons',
    parkKey: 'the-commons',             // the stage field #8727 sets to bind
    sky: [
        [0, '#6a8ab0'],                 // morning zenith, cool and pale
        [0.45, '#a8bfa8'],              // the green hour bleeds in
        [0.75, '#e0d8a8'],              // cream-gold band
        [1, '#f2e8c0'],                 // horizon, soft light
    ],
    sunSkyCol: '#ffedbc',               // the disc, low and pale gold
    glowTint: 0xe8dcae,
    fog: { color: 0xc2ccb0, near: 34, far: 150 },   // fresh morning air — the green
                                                    // space pulls the fog BACK (the longest view
                                                    // of the four parks)
    envIntensity: 0.5,                  // morning: with the plaza's day, cooler
    sunTint: 0xffe2a8, sunIntensity: 2.2,
    hemiSky: 0xb0c4d8, hemiGround: 0x55663f, hemiIntensity: 1.15,   // the GREEN ground bounce —
                                                // the commons' own light signature
    // the commons footprint (x 152–196, z −48..48 — east of the quarry)
    footprint: { x0: 152, x1: 196, z0: -48, z1: 48 },
    // lawn: the only green pour in the world — matted summer grass, cooler
    // and darker than the quarry's bone, fresher than the plaza's sun-baked
    // neutral. The depth/slope/mottle laws still ride on top, so the garden
    // darkens cool through the y law like every other bowl in the world.
    concrete: { r: 0.44, g: 0.56, b: 0.33 },
}

// #8780 — THE LOT: the fifth park's grade. The work-light hour: a pale
// overcast zenith with the sun low and warm through haze — the lot's dust
// pulls the fog IN (the shortest view of the five parks, the quarry's own
// trick), and the ground bounce is asphalt, not green: the lot's light
// signature is grey-on-grey with one warm edge. All original, all in code.
export const LOT_LOOK = {
    key: 'lot',
    parkKey: 'the-lot',                 // the stage field #8780 sets to bind
    sky: [
        [0, '#78848f'],                 // overcast zenith, slate and cool
        [0.45, '#9aa4ac'],              // the haze thickens
        [0.75, '#cfc8b8'],              // warm band where the sun sits low
        [1, '#e4dcc8'],                 // horizon, dust-light
    ],
    sunSkyCol: '#ffe9c0',               // the disc, low and hazy warm
    glowTint: 0xd8cfae,
    fog: { color: 0xb4b0a4, near: 26, far: 120 },   // the lot's dust pulls the
                                                    // fog IN — the shortest view
                                                    // of the five parks
    envIntensity: 0.45,                 // overcast: the plaza's day, dampened
    sunTint: 0xffd9a0, sunIntensity: 2.0,
    hemiSky: 0xa8b0b8, hemiGround: 0x4a4d52, hemiIntensity: 1.1,   // the ASPHALT ground bounce —
                                                // the lot's own light signature
    // the lot footprint (x 196–240, z −48..48 — east of the commons)
    footprint: { x0: 196, x1: 240, z0: -48, z1: 48 },
    // asphalt: the city's work ground — poured dark grey with the lot's own
    // wear, cooler and darker than the district's marine concrete, without
    // its oil stains. The depth/slope/mottle laws still ride on top, so the
    // pad and the deck darken cool through the y law like every other pour.
    concrete: { r: 0.34, g: 0.35, b: 0.37 },
}

// #8780 — THE LOT KIT: the work yard's furniture on the flat asphalt. The lot
// is the city's work ground — a parking structure mid-build — so the kit is
// site furniture, not park furniture: barricades mark the ramp's mouth, the
// seam line and the drained foundation; tripod work lights hold the grid's
// corners through the work-light hour; and the dump's gravel spills at the
// mound's flanks, the toe's east shoulder (the landing line runs clean
// between) and the staged fill south of the pad. Same laws as COMMONS_KIT:
// anchors sit on flat asphalt clear of the seat's shoulder, the ramp lane,
// the deck and its pour, the leaning dump, the footing grid, the pad and its
// rims and the street curb; one hash, zero randomness; the sim never imports
// it, so nothing here can touch a rule. The lot's own read: squared to the
// grid — an anchor may carry its own `yaw` where the read matters (the seam
// line's boards run along the line, the mouth's boards across the approach);
// the hash spins the rest.
const LOT_ANCHORS = [
    // the ramp's mouth — the climb's flanks, boards across the approach
    { kind: 'barrier', x: 213, z: -41.5, yaw: 0 },
    { kind: 'barrier', x: 227, z: -41.5, yaw: 0 },
    // the seam line — the yard's west boundary, boards along the line
    { kind: 'barrier', x: 197.5, z: -30, yaw: Math.PI / 2 },
    { kind: 'barrier', x: 197.5, z: -14, yaw: Math.PI / 2 },
    { kind: 'barrier', x: 197.5, z: 2, yaw: Math.PI / 2 },
    { kind: 'barrier', x: 197.5, z: 18, yaw: Math.PI / 2 },
    { kind: 'barrier', x: 197.5, z: 34, yaw: Math.PI / 2 },
    // the drained foundation — the pad's north rim, boards across the mouth
    { kind: 'barrier', x: 229, z: 17, yaw: 0 },
    { kind: 'barrier', x: 233, z: 17, yaw: 0 },
    { kind: 'barrier', x: 237, z: 17, yaw: 0 },
    // the work lights — tripods on the grid's corners and the walks between
    { kind: 'lamp', x: 211, z: -44.5 },
    { kind: 'lamp', x: 229, z: -44.5 },
    { kind: 'lamp', x: 205, z: -20 },
    { kind: 'lamp', x: 235, z: -8 },
    { kind: 'lamp', x: 236, z: 12 },
    { kind: 'lamp', x: 210, z: 24 },
    { kind: 'lamp', x: 222, z: 34 },
    // the dump's gravel — the loader's spill: west flank, east flank, the
    // deck-corner stack, the toe's east shoulder, the staged fill south
    { kind: 'gravel', x: 215, z: -9 },
    { kind: 'gravel', x: 231.5, z: -8 },
    { kind: 'gravel', x: 211, z: -13 },
    { kind: 'gravel', x: 230.5, z: 0.5 },
    { kind: 'gravel', x: 233, z: 40 },
]
export const LOT_KIT = LOT_ANCHORS.map((a, i) => ({
    ...a,
    ry: a.yaw !== undefined ? a.yaw : fr(i, 201) * Math.PI * 2,
    s: 0.9 + fr(i, 202) * 0.25,
    hue: Math.floor(fr(i, 203) * 3) % 3,
    items: Array.from({ length: 3 }, (_, j) => ({
        dx: (fr(i * 7 + j, 205) - 0.5) * 1.6,
        dz: (fr(i * 7 + j, 206) - 0.5) * 1.6,
        r: fr(i * 7 + j, 207) * Math.PI,
    })),
}))

// ── #9061 — THE LOT WEARS ITS CROWD: the work yard's own people ─────────────
// The lot was the run set's last district with no humans at any depth: every
// other park wears its own crowd (WALKERS on the street ring #8729, the
// commons' circuits #8727, STANDERS at the plaza's line #8320) while the lot
// wore kit only. The yard's people belong to the yard's site — spectators at
// the seam line's fence (the yard's west boundary, #8780's barrier row),
// workers by the staged kit (the gravel spills, the tripod lights, the pad's
// rim barriers), kids on the court's flat (LOT_COURT's worn paint, #8840).
// The standers' IDLE law (#8320): seated, idle, they never block the line —
// pure idle math, draw-only, the sim never sees any of it. Anchors ride the
// kit's own flat-floor law: every seat reads park5Height 0 and sits clear of
// the seat's shoulder, the ramp lane, the deck and its pour, the leaning
// dump, the footing grid, the pad and its rims, the street curb and every
// rail corridor (grindcheck's #9061 law measures all of it). The wardrobe is
// the same palettes in the same human build range (#7800 item 2's law), a
// different salt window so the yard's crowd is not the plaza's re-hued — and
// the kids run shorter than the adults' band, the yard's own read.
export const LOT_CROWD = [
    // the spectators at the seam line's fence — west boundary, facing the yard
    { x: 199.1, z: -26, ry: Math.PI / 2, kind: 'watch' },
    { x: 199.1, z: -17, ry: Math.PI / 2, kind: 'sway' },
    { x: 199.4, z: -5, ry: Math.PI * 0.55, kind: 'lean' },
    { x: 199.1, z: 9, ry: Math.PI / 2, kind: 'watch' },
    { x: 199.1, z: 21, ry: Math.PI / 2, kind: 'phone' },
    { x: 199.1, z: 31, ry: Math.PI / 2, kind: 'watch' },
    // the workers by the staged kit — the ramp mouth, the walk lights, the
    // gravel spills, the pad's rim, the staged fill south of the pad
    { x: 211.6, z: -40.6, ry: -Math.PI * 0.4, kind: 'lean' },
    { x: 206.3, z: -19.2, ry: Math.PI * 0.9, kind: 'lean' },
    { x: 213.6, z: -7.6, ry: Math.PI * 1.2, kind: 'phone' },
    { x: 229.6, z: -6.2, ry: -Math.PI * 0.7, kind: 'lean' },
    { x: 234.3, z: -7.4, ry: -Math.PI * 0.6, kind: 'phone' },
    { x: 231.2, z: 16.2, ry: Math.PI * 0.15, kind: 'lean' },
    { x: 231.9, z: 40.5, ry: Math.PI * 0.9, kind: 'phone' },
    // the kids on the court's flat — the worn paint is their ground
    { x: 206.6, z: 24.8, ry: Math.PI * 0.3, kind: 'watch', kid: true },
    { x: 216.9, z: 29.6, ry: Math.PI * 1.1, kind: 'sway', kid: true },
    { x: 210.4, z: 34.8, ry: Math.PI * 0.8, kind: 'watch', kid: true },
    { x: 220.6, z: 21.8, ry: -Math.PI * 0.5, kind: 'lean', kid: true },
    { x: 212.2, z: 18.6, ry: Math.PI * 0.95, kind: 'watch', kid: true },
]

/** Pose of lot-crowd figure i at world time t — the standers' idle law
 *  (breathing, a slow weight shift, the watchers' head turn) seated on the
 *  lot's OWN ground: park5Height at the anchor, which the #9061 law pins to
 *  exactly 0. Pure function of t, draw-only like the rest of this file. */
export function lotCrowdPose(i, t) {
    const c = LOT_CROWD[i % LOT_CROWD.length]
    const ph = t * 1.7 + i * 3.7
    // #10497 — the plaza's two upgrades ride the lot's own body too: the
    // weight shift's smoothstep dwell (it settles at each extreme) and the
    // lateral sway beneath it (wide for the 'sway' kind, hash-modest else).
    const s01 = Math.sin(ph * 0.43 + 1.2) * 0.5 + 0.5
    const shift = s01 * s01 * (3 - 2 * s01)
    const sway = (Math.sin(ph * 0.5 + i * 0.7) * 0.5 + 0.5) * (c.kind === 'sway' ? 1 : 0.3 + fr(i, 134) * 0.25)
    return {
        x: c.x,
        z: c.z,
        y: park5Height(c.x, c.z),
        ry: c.ry,
        kind: c.kind,
        breathe: Math.sin(ph) * 0.012,
        shift,
        sway,
        headTurn: Math.sin(ph * 0.31 + i) * (c.kind === 'watch' ? 0.55 : 0.22),
        lean: c.kind === 'lean' ? 0.16 : 0,
    }
}

// The yard's wardrobe: the same palettes the plaza's and the commons' wear
// (#7800 item 2's law — in-palette, deterministic, human build range), a
// different salt window so the lot's crowd is not either's crowd re-hued;
// the kids ride a shorter band than the adults' — a yard's kids are kids.
export const LOT_CROWD_LOOKS = LOT_CROWD.map((c, i) => {
    const pick = (salt, arr) => arr[Math.min(arr.length - 1, Math.floor(fr(i, salt) * arr.length))]
    return {
        skin: pick(176, SKIN_TONES),
        shirt: LIFE_HUES[(i + 4) % LIFE_HUES.length],
        pants: pick(177, PANT_HUES),
        shoe: pick(178, SHOE_HUES),
        hair: pick(179, HAIR_HUES),
        hat: pick(188, HAT_KINDS),
        hatHue: pick(189, HAT_HUES),
        jacket: fr(i, 190) < 0.34 ? pick(198, JACKET_HUES) : null,
        longSleeve: fr(i, 199) < 0.5,
        height: c.kid ? 0.72 + fr(i, 180) * 0.1 : 0.95 + fr(i, 180) * 0.13,
        build: 0.92 + fr(i, 152) * 0.16,
        // #10497 — the acknowledgement kind, the lot's own salt
        ack: fr(i, 191) < 0.4 ? 'flourish' : 'turn',
    }
})

// ── #9272 — THE THREE DISTRICTS WEAR NO ONE: east, quarry and terminal ──────
// The pass-189 director scout's read, promoted to a slice: the environment-
// and-people sheet puts pedestrians NEAR THE LINE, at depth, in every tile,
// but the census (#9272's reproduce-first numbers) proved EAST (PARK2), THE
// QUARRY (PARK3) and THE TERMINAL (PARK6) anchor ZERO figure families — they
// wear their KIT and their light and nobody. A district with ridden ledges
// and no one in it reads as a set, not a city. This is the lot crowd's law
// (#9061) applied to the three bare districts: ONE family per district, the
// same figure builder and the same wardrobe law, but each district its OWN
// kind mix and its OWN salt window so ART.md Rule 3's sameness test passes
// against the plaza crowd beside it — never a re-hued plaza. Anchors ride
// the kit's flat-floor law: every seat reads its park's height exactly 0 and
// sits clear of every ridden surface (the rails' corridors, the roof/bank/
// bowl/dock/canal/kicker, the quarry's BOWL3 + KICKER3 + SHELF3 + CHUTE3 +
// drop-in seat, the terminal's mezzanine/ramp/wall/kicker/mound/desks + seat).
// Pure data + pure pose: the sim never imports this, so nothing here can
// touch a rule — draw-only, like the rest of this file.

// EAST — shopfront strollers and a newsstand stander on the district's own
// street: the south apron and the mid-block flat the sheet's storefront/verge
// line reads against, plus one stander at the district's east newsstand.
export const EAST_CROWD = [
    { x: 63, z: 39, ry: Math.PI * 0.9, kind: 'watch' },
    { x: 73, z: 43, ry: Math.PI * 1.1, kind: 'sway' },
    { x: 83, z: 37, ry: -Math.PI * 0.4, kind: 'lean' },
    { x: 93, z: 43, ry: Math.PI * 0.6, kind: 'watch' },
    { x: 99, z: 37, ry: -Math.PI * 0.6, kind: 'phone' },
    { x: 61, z: 9, ry: Math.PI * 0.2, kind: 'watch' },
    { x: 69, z: 11, ry: -Math.PI * 0.3, kind: 'lean' },
    { x: 101, z: 5, ry: Math.PI * 0.5, kind: 'watch' },   // the newsstand stander
]

// THE QUARRY — pit crew and haulers at the benches and the pit's own edge:
// the rim and the apron around BOWL3 in the quarry's golden-hour light
// (QUARRY_LOOK), off the launch lane and the drop-in seat.
export const QUARRY_CROWD = [
    { x: 107, z: 29, ry: Math.PI * 0.7, kind: 'lean' },
    { x: 109, z: 31, ry: Math.PI * 0.9, kind: 'watch' },
    { x: 113, z: 39, ry: -Math.PI * 0.5, kind: 'lean' },
    { x: 119, z: 45, ry: Math.PI * 0.1, kind: 'sway' },
    { x: 129, z: 45, ry: Math.PI * 1.2, kind: 'lean' },
    { x: 137, z: -39, ry: -Math.PI * 0.4, kind: 'watch' },
    { x: 149, z: 27, ry: Math.PI * 0.6, kind: 'phone' },
    { x: 151, z: 41, ry: -Math.PI * 0.7, kind: 'lean' },
    // #11372 — the pit crew at the line's own shoulders: the drop-in now
    // faces down the bench line (the seat on its axis), so the crew that
    // watches the line stands OFF the ride surface — two flanking
    // link-south's rail on the flat apron (the first steel, 6 m from the
    // feet), one west of the kicker lane's west end watching the flight,
    // one at the lane's north shoulder, one at link-north's foot watching
    // the line's far end — the busy bar's crowd in the quarry's own
    // language: pit crew at the work, not pedestrians at a street. Every
    // anchor sits on flat apron (park3Height 0, measured — the bowl's
    // transition east of the rim is never used), 2.1+ m off the ride
    // axis, never on a terrace top or a rail — the line stays clear.
    { x: 112.6, z: -34, ry: Math.PI * 0.45, kind: 'watch' },
    { x: 116.8, z: -34, ry: -Math.PI * 0.55, kind: 'lean' },
    { x: 110.4, z: -1.5, ry: -Math.PI * 0.35, kind: 'watch' },
    { x: 116.8, z: 8, ry: Math.PI * 0.65, kind: 'lean' },
    { x: 112.6, z: 34, ry: Math.PI * 0.8, kind: 'lean' },
]

// THE TERMINAL — commuters on the platform edge and a watcher under the dead
// canopy: the seating rows the #9140 fit-out's own floor carries, plus the
// west concourse and the east wall where the hall's light falls.
export const TERMINAL_CROWD = [
    { x: 273, z: -33, ry: Math.PI * 0.8, kind: 'watch' },
    { x: 277, z: -35, ry: -Math.PI * 0.5, kind: 'phone' },
    { x: 255, z: 33, ry: Math.PI * 1.1, kind: 'watch' },
    { x: 259, z: 35, ry: Math.PI * 0.4, kind: 'phone' },
    { x: 267, z: 37, ry: -Math.PI * 0.6, kind: 'sway' },
    { x: 245, z: 9, ry: Math.PI * 0.3, kind: 'lean' },   // the watcher under the dead canopy
    { x: 247, z: 5, ry: -Math.PI * 0.4, kind: 'phone' },
    { x: 285, z: -17, ry: Math.PI * 0.9, kind: 'watch' },
]

/** The idle law the lot crowd rides (#9061): breathing, a slow weight shift,
 *  the watchers' head turn, the lean kind settling back — seated on the
 *  district's OWN ground (the park's height at the anchor, pinned to 0 by the
 *  clearance law above). One shared body, three parks' own floors.
 *  #10497 — the same two upgrades the plaza's standers ride: the weight
 *  shift's smoothstep dwell (it settles at each extreme) and the lateral
 *  sway beneath it (wide for the 'sway' kind, hash-modest for the rest). */
function crowdIdlePose(c, heightAt, i, t) {
    const ph = t * 1.7 + i * 3.7
    const s01 = Math.sin(ph * 0.43 + 1.2) * 0.5 + 0.5
    const shift = s01 * s01 * (3 - 2 * s01) // the dwell: settles at each extreme
    const sway = (Math.sin(ph * 0.5 + i * 0.7) * 0.5 + 0.5) * (c.kind === 'sway' ? 1 : 0.3 + fr(i, 134) * 0.25)
    return {
        x: c.x,
        z: c.z,
        y: heightAt(c.x, c.z),
        ry: c.ry,
        kind: c.kind,
        breathe: Math.sin(ph) * 0.012,
        shift,
        sway,
        headTurn: Math.sin(ph * 0.31 + i) * (c.kind === 'watch' ? 0.55 : 0.22),
        lean: c.kind === 'lean' ? 0.16 : 0,
    }
}
export function eastCrowdPose(i, t) { return crowdIdlePose(EAST_CROWD[i % EAST_CROWD.length], park2Height, i, t) }
export function quarryCrowdPose(i, t) { return crowdIdlePose(QUARRY_CROWD[i % QUARRY_CROWD.length], park3Height, i, t) }
export function terminalCrowdPose(i, t) { return crowdIdlePose(TERMINAL_CROWD[i % TERMINAL_CROWD.length], park6Height, i, t) }

/** The wardrobe law (#7800 item 2): the same palettes in the same human build
 *  range, a DIFFERENT salt window per district so each crowd is its own — the
 *  east, the quarry and the terminal are never the plaza's re-hued. */
function crowdLooks(crowd, saltBase, hueShift) {
    return crowd.map((c, i) => {
        const pick = (salt, arr) => arr[Math.min(arr.length - 1, Math.floor(fr(i, salt) * arr.length))]
        return {
            skin: pick(saltBase + 1, SKIN_TONES),
            shirt: LIFE_HUES[(i + hueShift) % LIFE_HUES.length],
            pants: pick(saltBase + 2, PANT_HUES),
            shoe: pick(saltBase + 3, SHOE_HUES),
            hair: pick(saltBase + 4, HAIR_HUES),
            hat: pick(saltBase + 12, HAT_KINDS),
            hatHue: pick(saltBase + 13, HAT_HUES),
            jacket: fr(i, saltBase + 14) < 0.34 ? pick(saltBase + 22, JACKET_HUES) : null,
            longSleeve: fr(i, saltBase + 23) < 0.5,
            height: 0.95 + fr(i, saltBase + 5) * 0.13,
            build: 0.92 + fr(i, saltBase - 24) * 0.16,
            // #10497 — the acknowledgement kind, the district's own salt so
            // the flourish never lands on the same figures twice across city
            ack: fr(i, saltBase + 24) < 0.4 ? 'flourish' : 'turn',
        }
    })
}
export const EAST_CROWD_LOOKS = crowdLooks(EAST_CROWD, 300, 1)
export const QUARRY_CROWD_LOOKS = crowdLooks(QUARRY_CROWD, 330, 2)
export const TERMINAL_CROWD_LOOKS = crowdLooks(TERMINAL_CROWD, 360, 3)

// THE YARDS — freight hands at the shift hour (#9266), not plaza pedestrians:
// leaners against the stack faces on the two faces the line never rides (the
// west strip beside row A, the east faces of row B — the weaving lane and the
// ledges stay clear), watchers on the ballast by the lamp row, one on his
// phone, and one walker circuit on the worn rail head's edge (yard-track,
// z -23: the circuit walks the ballast shoulder 1.4 south of the rail centre,
// clear of the ridden steel and of the run-out's line east of x 334). Same
// laws as the three districts: anchors inside PARK7 (x 288..336, z -48..48)
// on flat ballast (park7Height 0), the YARDS_KIT clearance law, draw-only —
// the sim never imports this, so nothing here can touch a rule.
export const YARDS_CROWD = [
    { x: 289.2, z: -37, ry: Math.PI * 0.5, kind: 'lean' },    // A1's west face
    { x: 289.2, z: -17, ry: Math.PI * 0.5, kind: 'lean' },    // A3's west face
    { x: 305.2, z: -29, ry: -Math.PI * 0.5, kind: 'lean' },   // B2's east face
    { x: 305.2, z: 5, ry: -Math.PI * 0.5, kind: 'lean' },     // B5's east face
    { x: 301.5, z: 31.5, ry: Math.PI * 0.8, kind: 'sway' },  // the lamp row
    { x: 327.5, z: -19.5, ry: Math.PI * 1.2, kind: 'watch' },
    { x: 308.5, z: 33, ry: -Math.PI * 0.4, kind: 'phone' },
]
// the walker circuit — a two-point shuttle on the rail head's edge, the
// #8727 law generic over its seating field (park7Height's own floor)
export const YARDS_WALKER = { path: [[321.5, -24.4], [333.5, -24.4]], speed: 1.15 }

export function yardsCrowdPose(i, t) { return crowdIdlePose(YARDS_CROWD[i % YARDS_CROWD.length], park7Height, i, t) }
export function yardsWalkerPose(i, t) { return shuttlePose(YARDS_WALKER, i, t, park7Height) }

// the wardrobe law's fourth salt window (#7800 item 2): the yards' hands are
// their own crowd, never the plaza's re-hued — 390/391 keeps the window off
// east (300), quarry (330) and terminal (360).
export const YARDS_CROWD_LOOKS = crowdLooks(YARDS_CROWD, 390, 4)
export const YARDS_WALKER_LOOKS = crowdLooks([YARDS_WALKER], 391, 5)

// ── #11461 — THE VIADUCT's towpath wears its life: the city at the viaduct's
// feet walks and drives. The slice's law: no new asset pack, no new ground —
// the plaza's walkers' and the fleet's own code-drawn systems, extended to
// the towpath (the reference set's bar: "pedestrians walking and standing
// near the line", a street that reads as a district, not a diorama). The
// street's own bands: the piers' fades end at ±7.6 and the boundary walls
// stand at ±10.5 — the walkers ride the sidewalk band at ±8.05 (clear of the
// pier fades and of the road), the traffic runs the road band at ±9.25 (its
// 1.7 m body clears the walls' faces and the 516 lamps), and the standers
// hold the sidewalk's own corners. All seated through park11Height — the
// towpath's flat 0 under the deck — and every circuit is a two-point shuttle
// on the doubling-back law, hash-picked through the crowdLooks salts
// (420/421, the district's own window off yards 390/391). Draw-only: the sim
// never sees a byte of it.
export const VIAD_WALKERS = [
    { path: [[486, -8.05], [522, -8.05]], speed: 1.3, hue: 0 },
    { path: [[488, 8.05], [520, 8.05]], speed: 1.15, hue: 2 },
    { path: [[492, -8.05], [516, -8.05]], speed: 1.5, hue: 4 },
    { path: [[486, 8.05], [524, 8.05]], speed: 1.25, hue: 1 },
    { path: [[498, 8.05], [512, 8.05]], speed: 1.05, hue: 5 },
]
export function viadWalkerPose(i, t) { return shuttlePose(VIAD_WALKERS[i % VIAD_WALKERS.length], i, t, park11Height) }

// the standers — the towpath's own loiterers: one by the west lamp watching
// the run, one leaning in the deck's shade mid-street, one east of the
// missing span, one at the gate's mouth watching the pour. The plaza's own
// idle law (#8727's seat law: people sit on their own ground — here
// park11Height), the districts' crowd kinds unchanged.
export const VIAD_CROWD = [
    { x: 491.2, z: -8.05, ry: Math.PI * 0.5, kind: 'watch' },
    { x: 507.5, z: 8.05, ry: -Math.PI * 0.5, kind: 'lean' },
    { x: 515.2, z: -8.05, ry: Math.PI * 0.5, kind: 'sway' },
    { x: 522.6, z: 8.05, ry: Math.PI, kind: 'watch' },
]
export function viadCrowdPose(i, t) { return crowdIdlePose(VIAD_CROWD[i % VIAD_CROWD.length], park11Height, i, t) }

// the traffic — the towpath's road: four cars on the shuttle law (the outer
// shuttles' #8729 run-it-flip-run-back), the lanes splitting direction the
// ring road's own way. The road band's centre is the pose's law: every car
// rides z = lane × VIAD_ROAD_Z at the fleet's own seat height.
export const VIAD_CARS = [
    { lane: 1, speed: 8.5, hue: 1 },
    { lane: 1, speed: 9.5, hue: 2 },
    { lane: -1, speed: 7.5, hue: 4 },
    { lane: -1, speed: 8, hue: 0 },
]
export const VIAD_ROAD_Z = 9.25
export function viadCarPose(j, t) {
    const c = VIAD_CARS[j % VIAD_CARS.length]
    const z = c.lane * VIAD_ROAD_Z
    // the shuttle law on the towpath's street: east-bound lanes ride
    // 484→526, west-bound 526→484 — run it, flip it, run it back, the
    // heading from the path's own direction (the car's length runs along
    // its travel, like the ring fleet's).
    const path = c.lane > 0 ? [[484, z], [526, z]] : [[526, z], [484, z]]
    const p = shuttlePose({ path, speed: c.speed }, j, t, () => 0.32)
    return { x: p.x, y: 0.32, z: p.z, heading: p.heading }
}

// the wardrobe law's viaduct salts (#7800 item 2): the towpath's people are
// their own crowd, never the plaza's re-hued — 420/421 keeps the window off
// east (300), quarry (330), terminal (360) and yards (390/391).
export const VIAD_WALKER_LOOKS = crowdLooks(VIAD_WALKERS, 421, 1)
export const VIAD_CROWD_LOOKS = crowdLooks(VIAD_CROWD, 420, 4)

// #8820 — THE TERMINAL: the sixth park's grade — the FIRST indoors. Every
// other park wears the sky as its ceiling; the terminal wears a roof, and
// its light is the building's own: cool daylight spills through the skylight
// shafts and the open west mouth while the floor answers warm — terrazzo
// under lamp-gold, not sun-bleached concrete. The fog pulls IN hardest of
// the six (the shed's interior haze, the shortest view of the city), the
// hemispheric pair splits cool-above / warm-below (the interior's own
// signature), and the sky the dome keeps through the open mouth is the
// city's late afternoon — never two parks wearing one sky (#7851). All
// original, all in code.
export const TERMINAL_LOOK = {
    key: 'terminal',
    parkKey: 'the-terminal',           // the stage field #8820 sets to bind
    sky: [
        [0, '#5f7d9c'],                 // late-afternoon zenith, cool city blue
        [0.45, '#93a4ac'],              // the haze of the shed's mouth
        [0.75, '#d9b98e'],              // warm band, the sun already low
        [1, '#efd7a6'],                 // horizon, the city's last warm light
    ],
    sunSkyCol: '#ffdf9e',               // the disc, low and warm through haze
    glowTint: 0xe9c88e,
    fog: { color: 0xc2b6a2, near: 22, far: 105 },   // the shed's interior haze —
                                                    // pulled IN hardest of the six:
                                                    // the shortest view of the city
    envIntensity: 0.5,                  // interior: the shaft light, dampened
    sunTint: 0xffdca0, sunIntensity: 2.1,
    hemiSky: 0x9ab2c6, hemiGround: 0x6e5f4c, hemiIntensity: 1.2,   // the INTERIOR bounce —
                                                // cool skylight above, terrazzo lamp-gold
                                                // below: the terminal's own light signature
    // the terminal footprint (x 240–288, z −48..48 — east of the lot, the
    // world's east edge; mirrors PARK6)
    footprint: { x0: 240, x1: 288, z0: -48, z1: 48 },
    // terrazzo: the polished aggregate floor — warm grey-brown pour with the
    // building's own wear, warmer and lighter than the lot's asphalt, not
    // quarry-bone. The depth/slope/mottle laws still ride on top, so the
    // hall and the concourse darken cool through the y law like every pour.
    concrete: { r: 0.5, g: 0.455, b: 0.395 },
}

// #8820 — THE TERMINAL KIT: the hall's furniture on the flat concourse
// floor. The terminal is a transit shed — the kit is station furniture, not
// park furniture: interior lamp standards hold the hall and the concourse
// through the shed's own hour, the seating rows wait north and south of the
// line, and the sorting crates stack against the walls where the hall's
// freight is staged. Same laws as LOT_KIT: anchors sit on flat floor
// (park6Height 0) clear of every ridden surface — the mezzanine and its
// climb, the rail runs, the bearing wall and its window notch, the kicker,
// the shaft's crown, the desks and the gate line; one hash, zero
// randomness; the sim never imports it, so nothing here can touch a rule.
const TERMINAL_ANCHORS = [
    // the lamp standards — hall north, hall south, concourse, west approach
    { kind: 'lamp', x: 246, z: -30 },
    { kind: 'lamp', x: 258, z: -30 },
    { kind: 'lamp', x: 283, z: -30 },
    { kind: 'lamp', x: 248, z: 24 },
    { kind: 'lamp', x: 260, z: 28 },
    { kind: 'lamp', x: 272, z: 32 },
    { kind: 'lamp', x: 284, z: 26 },
    { kind: 'lamp', x: 286, z: -16 },
    { kind: 'lamp', x: 244, z: 4 },
    // the seating rows — north and south of the line, waiting for departures
    { kind: 'bench', x: 274, z: -36 },
    { kind: 'bench', x: 279, z: -38 },
    { kind: 'bench', x: 254, z: 34 },
    { kind: 'bench', x: 258, z: 36 },
    { kind: 'bench', x: 243, z: 10 },
    { kind: 'bench', x: 266, z: 38 },
    // the sorting crates — staged against the walls, off every line
    { kind: 'crate', x: 244, z: -38 },
    { kind: 'crate', x: 248, z: -40 },
    { kind: 'crate', x: 252, z: -38 },
    { kind: 'crate', x: 246, z: 38 },
    { kind: 'crate', x: 286, z: 36 },
    { kind: 'crate', x: 245, z: -4 },
]
export const TERMINAL_KIT = TERMINAL_ANCHORS.map((a, i) => ({
    ...a,
    ry: fr(i, 211) * Math.PI * 2,
    s: 0.9 + fr(i, 212) * 0.25,
    hue: Math.floor(fr(i, 213) * 3) % 3,
    items: Array.from({ length: 3 }, (_, j) => ({
        dx: (fr(i * 7 + j, 215) - 0.5) * 1.6,
        dz: (fr(i * 7 + j, 216) - 0.5) * 1.6,
        r: fr(i * 7 + j, 217) * Math.PI,
    })),
}))

// #8858 — THE YARDS: the seventh park's grade — the freight hour. The yards
// is OUTdoors where the terminal was indoor: the sky keeps its whole dome
// but an hour LATER than every park before it — the shift light, sun low and
// orange behind the freight side of the city while the yard's sodium lamps
// strike first. The ballast answers cool and neutral (coal-grey gravel, not
// the lot's warm asphalt nor the terminal's terrazzo gold), the fog is the
// open yard's own dust haze (longer view than the shed's interior), and the
// hemispheric pair splits cool-evening-above / ballast-below. Never two parks
// wearing one sky (#7851): the terminal wore late afternoon; the yards wear
// the hour after it. All original, all in code.
export const YARDS_LOOK = {
    key: 'yards',
    parkKey: 'the-yards',           // the stage field #8858 sets to bind
    sky: [
        [0, '#46617e'],                 // early-evening zenith, deepening blue
        [0.45, '#7e8b99'],              // the steel band, the sun already behind the city
        [0.75, '#cf9a6e'],              // orange band, low over the freight side
        [1, '#e0b884'],                 // horizon, the shift light's last warm
    ],
    sunSkyCol: '#ffc98e',               // the disc, low and orange through dust
    glowTint: 0xdfa878,
    // #11331 — the haze opened a band: at near 30 / far 130 the city beyond
    // and the gantry's own legs washed out inside the dust, and the drop-in's
    // four seconds read as flat ground under one wire. The yard keeps its dust
    // (the same colour, still the longest-but-one view in the game) but the
    // band now starts past the maze's shoulder and ends at the crest's own
    // horizon (165): the freight mid-frame reads steel, not smear, and the
    // city beyond the east edge is a skyline instead of a rumor.
    fog: { color: 0xb5aea2, near: 42, far: 172 },
    envIntensity: 0.6,                  // evening: the strike of the yard lamps, dampened
    // #8858 — the light-side cast fix (item 2's remainder): the freight hour's
    // ORANGE lived in this tint, and every up-facing plane takes sun + hemiSky,
    // so the 1.9 hour tanned the mid-ground ballast warm beige even with the
    // cool coal pour under it. The tint now rides near-neutral warm-white: the
    // ballast reads coal-cool (hemiSky's cool evening wins the up-faces), and
    // the hour lands where the look page puts it — the sky's own orange band
    // and disc (sunSkyCol/glowTint, untouched), the painted steel's own hues
    // (oxide / rust / the shift-hour sodium-amber cap), and the sodium lamps'
    // pools. The steel keeps its hour read from its paint, not from a tan.
    sunTint: 0xf2e3d2, sunIntensity: 1.9,
    hemiSky: 0x8fa3b8, hemiGround: 0x5c564e, hemiIntensity: 1.1,   // cool evening above,
                                                 // ballast grey below: the yards' own signature
    // the yards footprint (x 288–336, z −48..48 — east of the terminal, the
    // world's east edge; mirrors PARK7)
    footprint: { x0: 288, x1: 336, z0: -48, z1: 48 },
    // ballast: the gravel bed under the track — cool neutral coal-grey,
    // darker and colder than the lot's asphalt, no warm cast. The
    // depth/slope/mottle laws still ride on top, so the maze and the run-out
    // darken cool through the y law like every pour.
    // #8858 — the pour read warm-leaning AND too light (r 0.44 > b 0.425 at
    // ~0.43), so the 1.9 freight hour tanned the gravel into a warm beige the
    // look page forbids ("cool coal-grey, no warm cast", "darker than the
    // lot's asphalt"). Coal-grey is DARK: dropped the pour to a coal bed
    // (≈0.31, darker than the lot's 0.34-0.37 asphalt) and leaned it cool
    // WITHIN the #8858 neutrality law (every channel pair < 0.02 — the yards
    // stays the one cast-free pour): b 0.325 > r 0.30. A dark cool bed
    // reflects the hour as grey, not tan — the cast lands on the STEEL.
    // Draw-only — zero sim bytes.
    concrete: { r: 0.30, g: 0.31, b: 0.325 },
}

// #10853 — THE CREST's look: the hour BEFORE the plaza's. Clear morning on
// the hillside — cool white sun high and east, long shadows down the steps,
// thin haze on the skyline. The palette is the crest's own: stucco cream and
// sage-green shutters, oxide-red roof tile, cool grey stone caps. It never
// wears the yards' coal grey, the terminal's terrazzo gold or the lot's warm
// asphalt (the sameness test, ART.md Rule 3) — the morning is dry stone and
// stucco, no glare, no water gloss.
export const CREST_LOOK = {
    key: 'crest',
    parkKey: 'the-crest',           // the stage field #10853 sets to bind
    sky: [
        [0, '#8fb8dc'],                 // morning zenith, clear pale blue
        [0.5, '#c4d9e8'],              // the high sky, thinning to white
        [0.8, '#e6ecea'],              // the haze band, cool white
        [1, '#f2f0e6'],                // horizon, the morning's pale cream
    ],
    sunSkyCol: '#fff8ec',               // the disc, high and cool white
    glowTint: 0xe9edee,
    fog: { color: 0xd6dce0, near: 40, far: 165 },   // the morning haze — the
                                                    // longest view in the game,
                                                    // the skyline behind the crest
    envIntensity: 0.8,                  // morning: open air, the bright dome
    // the crest footprint (x 336–384, z −48..48 — east of the yards, the
    // world's new east edge; mirrors PARK8)
    footprint: { x0: 336, x1: 384, z0: -48, z1: 48 },
    // street stone: the hillside's poured ground — pale cream-grey, dry and
    // matte, the stucco's own family a step down. The depth/slope/mottle laws
    // still ride on top, so the terraces darken cool through the y law like
    // every pour. Draw-only — zero sim bytes.
    concrete: { r: 0.58, g: 0.56, b: 0.52 },
    // the morning's light: cool white sun (never the plaza's gold, the
    // yards' orange or the terminal's amber), the dome's pale blue above,
    // stone-stucco below — the crest's own signature.
    sunTint: 0xf6f8f4, sunIntensity: 2.7,
    hemiSky: 0xbdd4ea, hemiGround: 0x9a9284, hemiIntensity: 1.05,
}

// #10921 — THE SPEEDWAY's look: the hour the others hide from. Bleached
// noon on the banked oval — a high white sun straight overhead (short pooled
// shadows, no long raking light), the palest cyan-white sky in the game,
// chalk glare off the pour, thin dust in the air. The palette is the
// speedway's own: chalk-pale bank concrete, dusty warm infield clay, the
// paling's chalk-white paint. It never wears the lot's grey murk (the lot's
// sun sits LOW under haze — the speedway's sits OVERHEAD in clear air), the
// plaza's gold, the yards' orange or the crest's cool morning stone (the
// sameness test, ART.md Rule 3).
export const SPEEDWAY_LOOK = {
    key: 'speedway',
    parkKey: 'the-speedway',          // the stage field #10921 sets to bind
    sky: [
        [0, '#a8c8dc'],                 // noon zenith, the palest cyan-blue
        [0.5, '#c8dce8'],               // the high sky, bleaching out
        [0.8, '#e8ece8'],               // the glare band, white
        [1, '#f4f2e8'],                 // horizon, bleached cream
    ],
    sunSkyCol: '#ffffff',               // the disc, overhead and pure white
    glowTint: 0xf2f4f2,
    fog: { color: 0xe4e8e6, near: 55, far: 175 },   // noon clarity — thin dust,
                                                     // the longest view in the
                                                     // game (the crest's 165)
    envIntensity: 0.95,                 // noon: the bright dome, open air
    // the speedway footprint (x 384–432, z −48..48 — east of the crest, the
    // world's new east edge; mirrors PARK9)
    footprint: { x0: 384, x1: 432, z0: -48, z1: 48 },
    // bank chalk: the oval's poured ground — pale and dry, a step brighter
    // than the crest's morning stone. The depth/slope/mottle laws still ride
    // on top, so the bank darkens cool through the y law like every pour.
    // Draw-only — zero sim bytes.
    concrete: { r: 0.64, g: 0.62, b: 0.57 },
    // the noon's light: pure white sun OVERHEAD (never the plaza's gold, the
    // yards' orange, the crest's cool white), the dome's pale cyan above,
    // chalk-dust below — the speedway's own signature.
    sunTint: 0xffffff, sunIntensity: 3.4,
    hemiSky: 0xcfe0ea, hemiGround: 0xa89e8c, hemiIntensity: 1.15,
}

// #10921 — THE SPEEDWAY KIT: the oval's furniture on the flat approach.
// Four floodlight masts ring the ring (the corners' flats — at noon the
// lamps stand dark, the masts read as structure, not light), two gate
// banners and four spectators keep the west approach dressed — the ground's
// own crowd at the gate. Same laws as YARDS_KIT/TERMINAL_KIT: anchors sit
// on flat approach (park9Height 0 — every anchor stands at m2 ≥ 1.9, past
// the pour's own reach at 1.7) clear of every ridden surface — the bank, the
// infield, the paling and its run-out; one hash, zero randomness; the sim
// never imports it, so nothing here can touch a rule.
const SPEEDWAY_ANCHORS = [
    // the floodlight masts — the four corners of the ground
    { kind: 'lamp', x: 388, z: -40 },
    { kind: 'lamp', x: 428, z: -40 },
    { kind: 'lamp', x: 388, z: 40 },
    { kind: 'lamp', x: 428, z: 40 },
    // the gate banners — flanking the approach, north and south
    { kind: 'sign', x: 387, z: -22 },
    { kind: 'sign', x: 387, z: 22 },
    // the spectators — the ground's own crowd at the west gate
    { kind: 'stand', x: 386.5, z: -30 },
    { kind: 'stand', x: 386.5, z: 30 },
    { kind: 'stand', x: 389.5, z: -36 },
    { kind: 'stand', x: 389.5, z: 36 },
    // #12108 — the crowd beside the RIDEN line, not only at the gate: the
    // infield's own watchers stand on the clay's flat (m2 <= 0.30) flanking
    // the chord the drop-in faces — three west of it, three east — where the
    // chord grind and the bank climb pass them at five to six metres. #11352
    // dressed the house's five seconds and the bank's SOUTH foot; a full lap
    // (the line pours down the outside and runs it again) passes this side
    // bare. Same law as the gate crowd — flat ground (park9Height 0 at every
    // anchor; the pump bump's dome at 412,8 r 3.5 left clear), inside the
    // bounds, off every ridden surface: the chord (x 408, >= 5.5 m), the
    // paling, the seat, the start gantry's posts and the cone line all stay
    // clear, and #11352's own crowd (the bank's south foot) is untouched.
    { kind: 'stand', x: 401.5, z: -6 },
    { kind: 'stand', x: 401.5, z: 3 },
    { kind: 'stand', x: 401.5, z: 11 },
    { kind: 'stand', x: 413.5, z: -6 },
    { kind: 'stand', x: 413.5, z: 3 },
    { kind: 'stand', x: 413.5, z: 13 },
    // the run-out's banners on the north apron — the side the line's pour-down
    // and the city row face, dressed the way the gate's approach already is
    { kind: 'sign', x: 417.5, z: -44 },
    { kind: 'sign', x: 414.5, z: -46.5 },
]
export const SPEEDWAY_KIT = SPEEDWAY_ANCHORS.map((a, i) => ({
    ...a,
    ry: fr(i, 273) * Math.PI * 2,
    s: 0.9 + fr(i, 274) * 0.25,
    hue: Math.floor(fr(i, 275) * 3) % 3,
    items: Array.from({ length: 3 }, (_, j) => ({
        dx: (fr(i * 7 + j, 276) - 0.5) * 1.6,
        dz: (fr(i * 7 + j, 277) - 0.5) * 1.6,
        r: fr(i * 7 + j, 278) * Math.PI,
    })),
    look: STANDER_LOOKS[Math.min(STANDER_LOOKS.length - 1, Math.floor(fr(i, 279) * STANDER_LOOKS.length))],
}))

// #11232 — THE SPEEDWAY's grandstand: the drop-in's one big thing. Seated on
// the south apron's flat, facing the track down the chord the line rides:
// every corner of its footprint stands at m2 >= 1.80 (399..417 x 43.2..48.4,
// past the pour's own reach of 1.7), so the ground under it is flat 0 and the
// seam column never feels it. Presentation only, like the kit around it.
export const SPEEDWAY_GRANDSTAND = { x: 408, z: 45.6, ry: 0 }

// #12108 — THE SPEEDWAY's city row: the north apron's flat, inside the bounds
// and clear of the corner mast, wears the city's own near mass. The world is a
// strip of parks eastward and the speedway stands past the skyline ring's reach
// (the ring ends ~130 m from the plaza; the fog ends 175), so from the bank the
// horizon read was plain boxes — the environment-and-people sheet's bar is
// buildings WITH DEPTH between the park and the air. Four rises on the flat
// (m2 >= 2.1 at every footprint corner, past the pour's own reach at 1.7), the
// skyline ring's own facade families hashed per rise, one sun-side read,
// parapet and one AC box each, a water tank on the tallest: the near city the
// bank climb and the pour-down pass. The seam column (432) never feels it —
// the east edge stays 1.2 m clear for the amphitheatre's own furniture.
// Presentation only — the sim never imports it (the kit block's own law,
// #10921).
export const SPEEDWAY_CITY = [
    { x: 423.0, z: -45.5, w: 4.2, d: 3.2, h: 9.0, style: 0 },
    { x: 427.8, z: -46.2, w: 3.4, d: 2.8, h: 14.0, style: 1 },
    { x: 420.6, z: -46.6, w: 2.8, d: 2.4, h: 6.5, style: 2 },
    { x: 429.6, z: -45.2, w: 2.4, d: 2.6, h: 11.5, style: 0 },
]

// #12108 — the speedway's own people on their own rounds: two walkers shuttle
// the infield's clay either side of the chord (the chord grind and the bank
// climb pass them at five to seven metres, clear of the pump bump's dome), and
// one walks the north apron's street between the city row and the oval — the
// side #11352's house dressing never reached. The plaza's shuttle law seated
// on park9Height (#8727's commons precedent): flat circuits only — every
// sample of every path stands at park9Height 0 (infield m2 <= 0.30 outside the
// dome; apron m2 >= 1.78, past the pour's reach at 1.7).
export const SPEEDWAY_WALKERS = [
    { path: [[400, -7], [400, 7]], speed: 1.2, hue: 2 },
    { path: [[415.5, -10], [415.5, 4]], speed: 1.3, hue: 4 },
    { path: [[418, -42], [430, -42]], speed: 1.15, hue: 0 },
]

/** Pose of speedway walker i at world time t — the plaza's shuttle law on the
 *  oval's own circuits, seated on park9Height. Pure function of t. */
export function speedwayWalkerPose(i, t) {
    return shuttlePose(SPEEDWAY_WALKERS[i % SPEEDWAY_WALKERS.length], i, t, park9Height)
}

// The speedway wardrobe: the same palettes the commons' rounds wear (#8727's
// law — the shirt from the walker's own hue, the rest hashed so the three
// never repeat a neighbour), the oval's crowd dressed like the city's.
export const SPEEDWAY_WALKER_LOOKS = SPEEDWAY_WALKERS.map((w, i) => {
    const pick = (salt, arr) => arr[Math.min(arr.length - 1, Math.floor(fr(i, salt) * arr.length))]
    return {
        skin: pick(81, SKIN_TONES),
        shirt: LIFE_HUES[w.hue % LIFE_HUES.length],
        pants: pick(82, PANT_HUES),
        shoe: pick(84, SHOE_HUES),
        hair: pick(85, HAIR_HUES),
        hat: pick(83, HAT_KINDS),
        hatHue: pick(86, HAT_HUES),
        jacket: fr(i, 87) < 0.34 ? pick(88, JACKET_HUES) : null,
        longSleeve: fr(i, 89) < 0.5,
        height: 0.95 + fr(i, 90) * 0.13,
        build: 0.92 + fr(i, 91) * 0.16,
    }
})

// #10939 — THE AMPHITHEATRE's look: the hour the city performs. Dusk on the
// open-air theatre — a low warm sun in the west (long raking light down the
// tier faces, the tops catching the last of it), the sky's violet zenith
// over an amber horizon band, warm haze closing the view, the light masts
// already lit against the cooling sky. The palette is the theatre's own:
// warm sandstone tiers, the stage's dark boards, the apron's packed dust.
// It never wears the speedway's bleached noon (the speedway's sun sits
// OVERHEAD in clear air; the amphitheatre's sits LOW in warm haze), the
// crest's cool morning stone or the plaza's gold (the sameness test,
// ART.md Rule 3).
export const AMPH_LOOK = {
    key: 'amphitheatre',
    parkKey: 'the-amphitheatre',       // the stage field #10939 sets to bind
    sky: [
        [0, '#3c4260'],                 // dusk zenith, deep blue-violet
        [0.5, '#7c6280'],               // the middle sky, mauve
        [0.8, '#d9905e'],               // the amber band, the sun's own hour
        [1, '#f0c890'],                 // horizon, warm gold
    ],
    sunSkyCol: '#ffb45e',               // the disc, low and warm
    glowTint: 0xd98e5f,
    fog: { color: 0x9a8074, near: 50, far: 155 },   // the dusk haze — the view
                                                    // closes warm (the
                                                    // speedway's noon ran
                                                    // farthest at 175)
    envIntensity: 0.75,                 // dusk: the dome cools, the lamps warm
    // the amphitheatre footprint (x 432–480, z −48..48 — east of the
    // speedway, the world's new east edge; mirrors PARK10)
    footprint: { x0: 432, x1: 480, z0: -48, z1: 48 },
    // sandstone: the theatre's poured ground — warm brown, a step warmer and
    // browner than the crest's morning cream and the speedway's bleached
    // chalk. The depth/slope/mottle laws still ride on top, so the tiers
    // darken cool through the y law like every pour. Draw-only — zero sim bytes.
    concrete: { r: 0.56, g: 0.48, b: 0.40 },
    // the dusk's light: warm amber sun LOW in the west (never the plaza's
    // overhead gold, the speedway's white noon), the dome's violet above,
    // sandstone-street below — the amphitheatre's own signature.
    sunTint: 0xffb066, sunIntensity: 2.4,
    hemiSky: 0x8f7a9e, hemiGround: 0x7a6650, hemiIntensity: 0.9,
}

// #10977 — THE VIADUCT's look: the hour the city wears no colour. Overcast
// morning on the last street — a flat white lid with no coloured sun (the
// dome reads as one diffuse source; the light has no direction to speak of),
// wet brick and tarmac carrying the sheen the puddle law already knows, the
// viaduct's soot-darkened brick reading near-black against the white lid.
// The palette is the viaduct's own: soot-dark brick, wet towpath tarmac, the
// deck's crisp edge line. It never wears the speedway's bleached CLEAR noon
// (the speedway's sun sits OVERHEAD in clear air; the viaduct's sky has no
// sun at all), the crest's cool morning stone or the amphitheatre's dusk
// (the sameness test, ART.md Rule 3).
export const VIAD_LOOK = {
    key: 'viaduct',
    parkKey: 'the-viaduct',           // the stage field #10977 sets to bind
    sky: [
        [0, '#b8bec2'],                 // the lid's zenith, flat pale grey
        [0.5, '#c8cdd0'],               // the middle sky, one step lighter
        [0.8, '#dcdfe0'],               // the band under the lid, near white
        [1, '#e8eaea'],                 // horizon, washed out
    ],
    sunSkyCol: '#dfe2e2',               // the disc — a pale spot in the cloud, never coloured
    glowTint: 0xd8dcdc,
    fog: { color: 0xd4d8d8, near: 42, far: 160 },   // the wet morning air — the view
                                                   // closes a step (the speedway's
                                                   // noon ran farthest at 175) but the
                                                   // arch rhythm still recedes pier
                                                   // after pier
    envIntensity: 0.9,                 // overcast: the bright dome, diffuse — no coloured strike
    // the viaduct footprint (x 480–528, z −48..48 — east of the amphitheatre,
    // the world's new east edge; mirrors PARK11)
    footprint: { x0: 480, x1: 528, z0: -48, z1: 48 },
    // wet tarmac: the towpath's ground — dark and cool, the wet sheen the
    // puddle law reads. The deck band, the climb and the pier row wear the
    // soot-dark brick over it (concreteColor's own structure law). The
    // depth/slope/mottle laws still ride on top, so the towpath darkens cool
    // through the y law like every pour. Draw-only — zero sim bytes.
    concrete: { r: 0.25, g: 0.25, b: 0.27 },
    // the overcast's light: a cool white sun with no colour (never the
    // plaza's gold, the speedway's white noon, the amphitheatre's amber),
    // the white lid above, wet-street grey below — the viaduct's signature.
    // #11229 resumption: overcast still, but WITH a direction — the critic
    // named flat light three times (environmental fidelity and lighting): the
    // strike is raised and the sky-fill lowered so cast shadows read on the
    // deck and the iron's own shade lands. The cool white identity is
    // untouched; only its contrast changes (the baths' own note says it: a
    // sky with no direction reads as paper).
    sunTint: 0xe2e6e8, sunIntensity: 2.8,
    hemiSky: 0xcfd4d6, hemiGround: 0x8e9193, hemiIntensity: 1.0,
}

// #11081 — THE BATHS's look: the hour of long shadows. Late-afternoon raking
// light on the drained tank — a warm gold sun low in the WEST (the plaza's own
// sun, a step later and yellower: the plaza wears the sunset's amber, the
// baths wear the afternoon's gold while the sky above is STILL pale blue), and
// the rider skates INTO it — every shadow in the bowl points east. The palette
// is the baths' own: chalk-white tile, worn turquoise, sun-bleached deck
// concrete, rust-stained coping stone. It never wears the viaduct's overcast
// white (the baths' sky HAS a sun, with a direction and shadows that point),
// the speedway's bleached CLEAR noon, the amphitheatre's dusk or the crest's
// cool morning (the sameness test, ART.md Rule 3) — nor the plaza's sunset
// amber: this hour is a step earlier, the gold not yet orange.
export const BATHS_LOOK = {
    key: 'baths',
    parkKey: 'the-baths',           // the stage field #11081 sets to bind
    sky: [
        [0, '#a3b8c8'],                 // late-afternoon zenith — pale tin blue, still daylight
        [0.5, '#c6cec9'],               // the middle sky, thinning warm
        [0.8, '#e6d8b4'],               // the band above the horizon, gold gathering
        [1, '#f2e0a8'],                 // horizon — the low sun's own pale-gold band
    ],
    sunSkyCol: '#ffd98a',               // the disc — low and YELLOW-gold (the plaza's is amber-orange)
    glowTint: 0xffe2a8,
    fog: { color: 0xe8dab6, near: 55, far: 210 },   // the hour's warm haze — the long tank stays
                                                   // readable end to end (the viaduct closed to 160;
                                                   // the baths holds the farthest view of the hour)
    envIntensity: 1.0,                 // the raking gold strikes; the bowl's walls hold their own shade
    // the baths footprint (x 528–576, z −48..48 — east of the viaduct, the
    // world's new east edge; mirrors PARK12)
    footprint: { x0: 528, x1: 576, z0: -48, z1: 48 },
    // sun-bleached deck chalk: the tank's apron and the bowl's tile share one
    // family — the bleached concrete the raking light combs. The pool's own
    // tile pour, its lane stripes and its board read over it (concreteColor's
    // own structure law + surfaces' baths language). The depth/slope/mottle
    // laws still ride on top, so the bowl darkens cool through the y law like
    // every pour. Draw-only — zero sim bytes.
    concrete: { r: 0.87, g: 0.85, b: 0.78 },
    // the raking light: a yellow-gold sun one step under the plaza's golden
    // hour (the bowl holds its own shade; the strike is oblique, not overhead),
    // the pale tin sky above, the warm tile bounce below — the baths' signature.
    sunTint: 0xffd494, sunIntensity: 2.7,
    hemiSky: 0xc8d4dc, hemiGround: 0xb8ac90, hemiIntensity: 1.2,
}

// #11081 — THE BATHS KIT: the tank's furniture on the apron's flat. One
// diving tower stands over the deep end's apron (the bathhouse's own —
// platform, rail and ladder, structure in the raking light, never LIT: the
// hour is late afternoon, not the theatre's dusk), two lamp standards hold
// the apron's corners dark, and the entry banner marks the seat's approach.
// Same laws as AMPH_KIT: anchors sit on flat apron (park12Height 0 at every
// anchor — the pool's rectangle ends at z ±9 and every anchor stands outside
// it; the tower stands 5 m north of the rim rail's line) clear of every ridden
// surface — the pool, its rim rail, the deep bar, the springboard and the
// seat; one hash, zero randomness; the sim never imports it, so nothing here
// can touch a rule.
const BATHS_ANCHORS = [
    // the diving tower — the deep end's apron, north of the rim rail
    { kind: 'tower', x: 566, z: -14 },
    // the lamp standards — the apron's corners, dark at this hour
    { kind: 'lamp', x: 536, z: -13 },
    { kind: 'lamp', x: 560, z: 13 },
    // the entry banner — the seat's approach, west of the tank
    { kind: 'sign', x: 531, z: -12.5 },
]
export const BATHS_KIT = BATHS_ANCHORS.map((a, i) => ({
    ...a,
    ry: fr(i, 290) * Math.PI * 2,
    s: 0.9 + fr(i, 291) * 0.25,
    hue: Math.floor(fr(i, 292) * 3) % 3,
}))

// #11141 — THE CAMPUS's look: the hour of the last lecture. Early-autumn
// late-afternoon light on the city's university — a DEEP CLEAN BLUE sky
// overhead fading pale at the horizon, the sun low and warm in the
// WEST-SOUTHWEST through crisp air: the brick at its most saturated
// oxide-red, the quad's lawn autumn-gold, the evergreens' dark held against
// the sky, the limestone coping and trim pale, the gate's cap cool grey
// stone. It never wears the baths' chalk tile and worn turquoise under a
// pale tin sky (the campus is brick and lawn under autumn's deep blue), the
// commons' open green as ground (the campus's green is a quad hemmed by
// blocks, not a field), the crest's cool morning stucco cream (the campus's
// afternoon brick reads warm, not stucco), the viaduct's overcast white or
// the speedway's bleached noon (the sameness test, ART.md Rule 3) — nor the
// plaza's sunset amber: this hour is a step earlier and the sky is blue, not
// gold.
export const CAMPUS_LOOK = {
    key: 'campus',
    parkKey: 'the-campus',           // the stage field #11141 sets to bind
    sky: [
        [0, '#4a76a8'],                 // autumn zenith — a deep clean blue
        [0.5, '#7ea3c4'],               // the middle sky, easing pale
        [0.8, '#c4d2d0'],               // the band above the horizon, thinning
        [1, '#e6ddc4'],                 // horizon — the low sun's pale warm band
    ],
    sunSkyCol: '#ffe4a0',               // the disc — low and warm through crisp air
    glowTint: 0xffe8b8,
    fog: { color: 0xd4dcd8, near: 60, far: 235 },   // crisp autumn air — the long quad stays readable end to end
    envIntensity: 1.0,                 // the low warm sun strikes; the blocks hold their own shade
    // the campus footprint (x 576–624, z −48..48 — east of the baths, the
    // world's new east edge; mirrors PARK13)
    footprint: { x0: 576, x1: 624, z0: -48, z1: 48 },
    // the quad's autumn lawn: the open ground between the blocks, the gold the
    // low sun combs. The hall's and dorm's oxide-brick pours and the gate's
    // cool stone read over it (concreteColor's own footprint law). Draw-only —
    // zero sim bytes.
    concrete: { r: 0.62, g: 0.55, b: 0.31 },
    // the low warm sun: west-southwest, crisp air, the brick's own saturation —
    // the campus's signature.
    sunTint: 0xffdca0, sunIntensity: 2.6,
    hemiSky: 0x9ab8d0, hemiGround: 0x8a7648, hemiIntensity: 1.15,
}

// #11141 — THE CAMPUS KIT: the quad's furniture in the last light. The clock
// tower stands at the quad's northwest (the campus's own landmark — brick
// shaft, pale stone face and cap, structure in the late light, never LIT: the
// hour is late afternoon, not the theatre's dusk), the evergreens stand dark
// against the sky at the quad's north and south bands, lamp standards hold the
// bands' edges dark, and the entry banners flank the gate's gap (the
// threshold). Same laws as BATHS_KIT: anchors sit on flat quad (park13Height 0
// at every anchor — the hall's rectangle ends at z −14, the dorm's at z 12,
// the gate at x 618, the line rides z −8) clear of every ridden surface — the
// hall, its ramp, the roof rail, the dorm, its deck rail, the gate's gap and
// the seat; one hash, zero randomness; the sim never imports it, so nothing
// here can touch a rule.
const CAMPUS_ANCHORS = [
    // the clock tower — the quad's northwest landmark, north of the hall
    { kind: 'clock', x: 588, z: -20 },
    // the evergreens — the quad's north and south bands, dark against the sky
    { kind: 'tree', x: 596, z: -22 },
    { kind: 'tree', x: 604, z: -19 },
    { kind: 'tree', x: 592, z: 18 },
    { kind: 'tree', x: 600, z: 20 },
    { kind: 'tree', x: 608, z: 17 },
    // the lamp standards — the bands' edges, dark at this hour
    { kind: 'lamp', x: 582, z: -17 },
    { kind: 'lamp', x: 612, z: -17 },
    { kind: 'lamp', x: 582, z: 15 },
    { kind: 'lamp', x: 612, z: 15 },
    // the entry banners — flanking the gatehouse's mouth (#11273: the
    // towers took the jambs, the banners stand clear of their fades at the
    // portal's own corners, on the apron's flat)
    { kind: 'sign', x: 617, z: -18 },
    { kind: 'sign', x: 617, z: 2 },
]
export const CAMPUS_KIT = CAMPUS_ANCHORS.map((a, i) => ({
    ...a,
    ry: fr(i, 300) * Math.PI * 2,
    s: 0.9 + fr(i, 301) * 0.25,
    hue: Math.floor(fr(i, 302) * 3) % 3,
}))
// flat. Four light masts ring the bowl (two at the stage's wings, two
// north and south of the rim — LIT at dusk, the heads warm against the
// cooling sky), two entry banners flank the stage's corners, and four
// spectators keep the stage wings dressed — the crowd at the show. Same
// laws as SPEEDWAY_KIT: anchors sit on flat apron (park10Height 0 at every
// anchor — the stage's z fades end by ±10.6, the tiers' window opens at
// x 446, the rim's reach ends by d 26.6) clear of every ridden surface —
// the tiers, the stage, the stage rail and its run-out, and the seat; one
// hash, zero randomness; the sim never imports it, so nothing here can
// touch a rule.
const AMPH_ANCHORS = [
    // the light masts — the stage's wings and the rim's north/south
    { kind: 'lamp', x: 435, z: -14 },
    { kind: 'lamp', x: 435, z: 14 },
    { kind: 'lamp', x: 456, z: -32 },
    { kind: 'lamp', x: 456, z: 32 },
    // the entry banners — flanking the stage's corners at the seam
    { kind: 'sign', x: 433.2, z: -13 },
    { kind: 'sign', x: 433.2, z: 13 },
    // the spectators — the crowd at the stage wings, past the rail's ends.
    // The south stand steps west off the podium's first slab (#11231 — the
    // line is ridden ground now, the kit law keeps the anchors off it).
    { kind: 'stand', x: 438, z: -16 },
    { kind: 'stand', x: 438, z: 16 },
    { kind: 'stand', x: 441.5, z: -20 },
    { kind: 'stand', x: 439.5, z: 20 },
]
export const AMPH_KIT = AMPH_ANCHORS.map((a, i) => ({
    ...a,
    ry: fr(i, 280) * Math.PI * 2,
    s: 0.9 + fr(i, 281) * 0.25,
    hue: Math.floor(fr(i, 282) * 3) % 3,
    items: Array.from({ length: 3 }, (_, j) => ({
        dx: (fr(i * 7 + j, 283) - 0.5) * 1.6,
        dz: (fr(i * 7 + j, 284) - 0.5) * 1.6,
        r: fr(i * 7 + j, 285) * Math.PI,
    })),
    look: STANDER_LOOKS[Math.min(STANDER_LOOKS.length - 1, Math.floor(fr(i, 286) * STANDER_LOOKS.length))],
}))

// #8858 — THE YARDS KIT: the freight yard's furniture on the flat ballast.
// The yards is a working freight side — the kit is yard light and staged
// freight, not park furniture: lamp standards hold the maze's south exit and
// the run-out through the shift hour, and the crates stack against the west
// wall where the hall's freight waits. Same laws as TERMINAL_KIT: anchors sit
// on flat ballast (park7Height 0) clear of every ridden surface — the seat
// stack, the maze walls, the climb, the platform, the legs and the dump, the
// beam and the track; one hash, zero randomness; the sim never imports it, so
// nothing here can touch a rule.
const YARDS_ANCHORS = [
    // the lamp standards — maze south exit, run-out, west approach
    { kind: 'lamp', x: 300, z: 30 },
    { kind: 'lamp', x: 307, z: 34 },
    { kind: 'lamp', x: 326, z: -18 },
    { kind: 'lamp', x: 332, z: -28 },
    { kind: 'lamp', x: 292, z: -44 },
    { kind: 'lamp', x: 306, z: -42 },
    // the staged crates — against the west edge and off the run-out's line
    { kind: 'crate', x: 307, z: 4 },
    { kind: 'crate', x: 330, z: 20 },
    { kind: 'crate', x: 320, z: -40 },
    { kind: 'crate', x: 289.5, z: 10 },
    // #11331 — the east field was bare ballast: the drop-in's four seconds
    // (tick 240, no input — the rider's own no-push roll ends facing east
    // across it) saw flat ground, one wire and fog. The siding answers it:
    // a worn rail-head with ties and two parked freight cars at z -17, on
    // ballast park7Height proves flat (x 305..335 at z -18..-16) and clear
    // of every ridden surface — the maze (x <= 304), the climb and platform
    // (z >= 18), the legs and dump (z -31..-20), the beam and the track
    // (z -23). The crate rows flank the roll's own corridor south of it and
    // stack the north band for depth; the lamp lights the siding's head.
    // Same kit law as #8858: one hash, zero randomness, the sim never sees it.
    { kind: 'siding', x: 325, z: -17, ry: 0 },
    { kind: 'lamp', x: 318, z: -14 },
    { kind: 'crate', x: 312, z: -6 },
    { kind: 'crate', x: 318, z: -4 },
    { kind: 'crate', x: 324, z: -7 },
    { kind: 'crate', x: 326, z: -42 },
    { kind: 'crate', x: 330, z: -38 },
]
export const YARDS_KIT = YARDS_ANCHORS.map((a, i) => ({
    ...a,
    ry: a.ry ?? fr(i, 231) * Math.PI * 2,
    s: 0.9 + fr(i, 232) * 0.25,
    hue: Math.floor(fr(i, 233) * 3) % 3,
    items: Array.from({ length: 3 }, (_, j) => ({
        dx: (fr(i * 7 + j, 235) - 0.5) * 1.6,
        dz: (fr(i * 7 + j, 236) - 0.5) * 1.6,
        r: fr(i * 7 + j, 237) * Math.PI,
    })),
}))
// #9140 — THE FIT-OUT LAW: the terminal's dressing is DISTRIBUTED ALONG THE
// PLAYED LINE, not clustered at the edges. The scout's frame (the terminal
// stream's own seat — tick 520, rider (244,10) facing WSW) showed the hall's
// played surface reading as an empty lot: the edge kit hugging the north,
// south and east walls with nothing at eye level between the lens and the
// horizon along the line the rider crosses. The reference law (the frozen
// sheets' streets and interiors) puts dressing in every meter of the skated
// path. The band is the line's own: the west approach lane (x ~246..254, the
// drop-in's lane), the mouth exit ((251,16) -> (240,7)) and the hall's transit
// toward the gate desks — x 242..262, z -10..16, which clears the mezzanine +
// climb, both rail runs, the bearing wall, the kicker, the crown, the desks
// and the seat by the #8820 kit law's own margins. The kit is station dressing
// in the district's own idiom: planters and benches to wait on, post signs to
// read, and the house's jointed figures (#7800's people law — the same rig the
// plaza's standers ride) standing watch over the concourse. Same laws as
// TERMINAL_KIT: anchors sit on flat floor (park6Height 0) clear of every
// ridden surface, one hash, zero randomness; the sim never imports it, so
// nothing here can touch a rule.
export const TERMINAL_LINE_BAND = { x0: 242, x1: 262, z0: -10, z1: 16 }
// The dressing sits BESIDE the played line, not on it: the lane (x ~251 on
// the approach, the (251,16)->(240,7) diagonal on the exit) stays clear so no
// figure or planter is ever skated through — the band's view is dressed, the
// ride is not obstructed (the same read the reference's curbs and verges make).
const TERMINAL_LINE_ANCHORS = [
    // the planters — the green flanking the lane, east and west
    { kind: 'planter', x: 255, z: 8 },
    { kind: 'planter', x: 256, z: 14 },
    { kind: 'planter', x: 246, z: 2 },
    { kind: 'planter', x: 246.5, z: -4 },
    // the benches — facing the lane, the hall's own waiting
    { kind: 'bench', x: 254, z: 11 },
    { kind: 'bench', x: 246, z: -8 },
    // the post signs — the mouth's wayfinding and the hall's board
    { kind: 'sign', x: 254, z: 2 },
    { kind: 'sign', x: 244.5, z: 14 },
    // the waiting figures — two watchers over the concourse
    { kind: 'stand', x: 253.5, z: 5.5 },
    { kind: 'stand', x: 247, z: 0 },
]
export const TERMINAL_LINE_KIT = TERMINAL_LINE_ANCHORS.map((a, i) => ({
    ...a,
    ry: fr(i, 231) * Math.PI * 2,
    s: 0.9 + fr(i, 232) * 0.25,
    hue: Math.floor(fr(i, 233) * 3) % 3,
    items: Array.from({ length: 3 }, (_, j) => ({
        dx: (fr(i * 7 + j, 241) - 0.5) * 1.6,
        dz: (fr(i * 7 + j, 242) - 0.5) * 1.6,
        r: fr(i * 7 + j, 243) * Math.PI,
    })),
    look: STANDER_LOOKS[Math.min(STANDER_LOOKS.length - 1, Math.floor(fr(i, 234) * STANDER_LOOKS.length))],
}))
// #9169 — THE APRON LAW: the fit-out's own band ended at the transit lane, and
// the hall's OPEN side — the ground band the run exits across, the mouth exit
// ((251,16) -> (240,7)) — stayed the thinnest band in the terminal: pass 175's
// read at the post-fit-out frames (`f2fa0e0`), named again at the repro camera
// (tick 520, rider (244,10) on the exit diagonal): ONE anchor beside the line
// (the post sign at (244.5,14)), ONE at the band's north edge (the lamp at
// (244,4)) and the bench at (243,10) sitting 0.42 m from the traced line — no
// green, no people, no light line, no mid-ground over a band the rider crosses
// every run, against the environment-and-people bar (curb, verge, ledge, bin,
// person in every meter of the skated path; structure at every height). The
// band is the exit's own: x 240..253, z 4..18 — the open (west) side of the
// hall, clear of the mezzanine + climb, both rail runs, the bearing wall, the
// kicker, the crown, the desks and the seat by the #8820 kit law's own margins.
// The dressing is #9140's family at the exit: planters for the green, the
// waiting figures for the people, one bench, one post sign, one lamp standard
// and one sorting crate — nine anchors BESIDE the exit line, both sides, the
// line itself never dressed (measured: every anchor 2.1..4.8 m off the traced
// diagonal, flat park6Height, 1.6 m off every other anchor). The height ladder
// the bar names: 0.46 bench, 0.62 planter trough, 0.85 crate, 1.7 figure,
// 2.4 sign board, 3.4 lamp head — structure at every height over the apron.
// Same laws as TERMINAL_LINE_KIT: one hash, zero randomness; the sim never
// imports it, so nothing here can touch a rule.
export const TERMINAL_APRON_BAND = { x0: 240, x1: 253, z0: 4, z1: 18 }
const TERMINAL_APRON_ANCHORS = [
    // the OPEN side — the strip the exit crosses, the frame's foreground:
    { kind: 'planter', x: 242, z: 13.5 },
    { kind: 'lamp', x: 240.8, z: 12.2 },
    { kind: 'bench', x: 246.5, z: 16.5 },
    { kind: 'stand', x: 244.8, z: 16.8 },
    { kind: 'planter', x: 243.2, z: 15.8 },
    // the HALL side — between the exit and the transit band:
    { kind: 'sign', x: 247.5, z: 8.2 },
    { kind: 'stand', x: 244.6, z: 6.6 },
    { kind: 'crate', x: 242.6, z: 5.6 },
    { kind: 'planter', x: 250.2, z: 12.6 },
]
export const TERMINAL_APRON_KIT = TERMINAL_APRON_ANCHORS.map((a, i) => ({
    ...a,
    ry: fr(i, 251) * Math.PI * 2,
    s: 0.9 + fr(i, 252) * 0.25,
    hue: Math.floor(fr(i, 253) * 3) % 3,
    items: Array.from({ length: 3 }, (_, j) => ({
        dx: (fr(i * 7 + j, 261) - 0.5) * 1.6,
        dz: (fr(i * 7 + j, 262) - 0.5) * 1.6,
        r: fr(i * 7 + j, 263) * Math.PI,
    })),
    look: STANDER_LOOKS[Math.min(STANDER_LOOKS.length - 1, Math.floor(fr(i, 254) * STANDER_LOOKS.length))],
}))
// flat lawn — the north esplanade walk, the garden's south path, the east
// walk, the west cross and the northeast stroll. Every path sits on ground
// that pours flat 0 (checked: park4Height is 0 along every circuit), every
// circuit doubles back (the reversal law the plaza's rounds ride), and the
// seats never ride a feature — the crowd walks the green, not the line.
// Pure data: Node-safe like the rest of this file; the sim never imports it.
export const COMMONS_WALKERS = [
    { path: [[156, -42], [192, -42]], speed: 1.3, hue: 1 },
    { path: [[155, 26], [193, 26]], speed: 1.2, hue: 3 },
    { path: [[194, -28], [194, 18]], speed: 1.4, hue: 0 },
    { path: [[155, -6], [165, -6]], speed: 1.25, hue: 5 },
    { path: [[176, -38], [192, -38]], speed: 1.35, hue: 2 },
]

/** Pose of commons walker i at world time t — the plaza's shuttle law on the
 *  commons' own circuits, seated on park4Height (#8727). Pure function of t. */
export function commonsWalkerPose(i, t) {
    return shuttlePose(COMMONS_WALKERS[i % COMMONS_WALKERS.length], i, t, park4Height)
}

// The commons wardrobe: the same palettes the plaza's rounds wear (#7800 item
// 2's law — in-palette, deterministic, human build range), a different salt
// window so the green's crowd is not the plaza's crowd re-hued.
export const COMMONS_WALKER_LOOKS = COMMONS_WALKERS.map((w, i) => {
    const pick = (salt, arr) => arr[Math.min(arr.length - 1, Math.floor(fr(i, salt) * arr.length))]
    return {
        skin: pick(61, SKIN_TONES),
        shirt: LIFE_HUES[w.hue % LIFE_HUES.length],
        pants: pick(62, PANT_HUES),
        shoe: pick(64, SHOE_HUES),
        hair: pick(65, HAIR_HUES),
        hat: pick(63, HAT_KINDS),
        hatHue: pick(66, HAT_HUES),
        jacket: fr(i, 67) < 0.34 ? pick(68, JACKET_HUES) : null,
        longSleeve: fr(i, 69) < 0.5,
        height: 0.95 + fr(i, 70) * 0.13,
        build: 0.92 + fr(i, 71) * 0.16,
    }
})

// #8727 — THE COMMONS KIT: the park's furniture, off the ridden ground.
// The vines frame the garden (oaks, pines, hedges, flower beds), the walks
// carry the lamps and benches, the garden's north entrance is framed by the
// statue and a hedge pair, the south lawn holds the well, the bandstand and
// the esplanade step's own fence line, and the northeast corner keeps the
// cart the grounds crew abandoned. Same laws as QUARRY_KIT: anchors sit on
// flat lawn clear of the seat, the kicker's lane, the garden's bowl, the
// berm, the esplanade step and every walker circuit; one hash, zero
// randomness; the sim never imports it, so nothing here can touch a rule.
const COMMONS_ANCHORS = [
    // the trees: oaks frame the garden's west and the south lawn, pines mark
    // the north and northeast corners. The west oak stands at 163 (#11330:
    // the crown chain rides the seat's axis at x 158 — the oak's old 157 sat
    // on the third roller's flank).
    { kind: 'oak', x: 163, z: 20 },
    { kind: 'oak', x: 188, z: -18 },
    { kind: 'oak', x: 172, z: 34 },
    { kind: 'oak', x: 193, z: 30 },
    { kind: 'pine', x: 154.5, z: -45 },
    { kind: 'pine', x: 186, z: -30 },
    { kind: 'pine', x: 178, z: 32 },
    // the walks' furniture: benches and lamps on the flat — the west lamp at
    // 154 lights the chain's flank (#11330: 156 sat on the second roller)
    { kind: 'bench', x: 167, z: -2 },
    { kind: 'bench', x: 166, z: 18 },
    { kind: 'bench', x: 176, z: 30 },
    { kind: 'lamp', x: 160, z: -40 },
    { kind: 'lamp', x: 191, z: 30 },
    { kind: 'lamp', x: 154, z: 8 },
    { kind: 'lamp', x: 172, z: -44 },
    { kind: 'lamp', x: 184, z: 36 },
    // the beds: flowers ring the garden and soften the walks — the 162,15 bed
    // frames the chain's east flank (#11330: 160,14 sat on the third roller)
    { kind: 'flower', x: 170, z: -8 },
    { kind: 'flower', x: 191, z: 0 },
    { kind: 'flower', x: 175, z: 29 },
    { kind: 'flower', x: 162, z: 15 },
    { kind: 'flower', x: 188, z: -40 },
    // the commons' stone: the well on the south lawn, the statue framing the
    // garden's north entrance
    { kind: 'well', x: 162, z: 30 },
    { kind: 'statue', x: 180, z: -10 },
    // the fence line: the esplanade's own boundary, west and east
    { kind: 'fence', x: 155, z: 34 },
    { kind: 'fence', x: 185, z: 34 },
    { kind: 'fence', x: 192, z: -14 },
    // the signpost south-east of the drop-in's shoulder — the commons' hello
    // (#8727 kit law: it stands off the seat's drop shoulder and off the
    // esplanade walk at z = -42)
    { kind: 'sign', x: 161, z: -44 },
    // the bandstand on the garden's south lawn, facing the bed across the walk
    { kind: 'stand', x: 180, z: 28 },
    // the grounds crew's cart, abandoned in the northeast
    { kind: 'cart', x: 189, z: -36 },
    // the hedges: the garden's east edge and its north entrance pair
    { kind: 'hedge', x: 192, z: 2 },
    { kind: 'hedge', x: 192, z: 14 },
    { kind: 'hedge', x: 176, z: -8 },
    // #11330 — the chain's own dressing: the crown rollers on the seat axis
    // are the commons' played band now, so the band wears kit (the #9160 line
    // dressing law's own spirit, on the chain's scale): a hedge row on the
    // west flank framing the line, a flower bed and a bench at the chain's
    // head where the berm's fall hands over, a flower and a hedge on the
    // east flank of the first roller (south of the kicker's lane). All on
    // flat lawn, all a meter off the rollers' ellipses (the #8727 kit law's
    // chain clause), clear of the launch lane, the garden's bowl, the berm's
    // foot and the esplanade's step.
    { kind: 'hedge', x: 154, z: 4 },
    { kind: 'hedge', x: 154, z: 12 },
    { kind: 'hedge', x: 154, z: 16 },
    { kind: 'flower', x: 155, z: -12 },
    { kind: 'flower', x: 162, z: 0 },
    { kind: 'bench', x: 155, z: -14 },
    { kind: 'hedge', x: 162, z: -2 },
    // #12184 — the corridor's weave: the dead zone's west flank (z −36..−14,
    // between the apron kit's north edge and the #11330 head bench) wore
    // nothing at all — the blank-plane view the pass-18 scout read (a haze
    // box over the green, then bare lawn to the berm). The ridden axis
    // (x 158, the frozen v5c line) keeps its clear flank: the dressing
    // frames the line the way the #11330 hedge row frames the chain's — a
    // hedge, lamp, bed, bench, hedge zig-zag down the park's west margin
    // (all measured flat park4Height cells, a meter+ off the berm's
    // ellipse, 3.5 m+ off the axis), plus one lamp on the open lawn east
    // of the berm (x 173, z −14 — 4.6 m past the ellipse's edge at that
    // z) closing the corridor's east mid-ground over the crown.
    // #8727 re-ground (slot c, the #11757 carrier rebase): the gate's
    // measured law is the seat's 6 m drop-in shoulder and the berm's 1.15
    // rim — not the axis and the raw ellipse. The two beats that stood
    // inside them moved into the legal pockets: the hedge to (153, −38),
    // below the shoulder (6.40 m out, the south beat's only pocket — the
    // shoulder eats z −38..−30 at the margin), the bed to (153.5, −26),
    // west of the rim (m2 1.274, a meter+ past 1.15). The zig-zag's beats,
    // the band, the flat-cell law (park4Height 0.00 across the whole strip,
    // measured) and the 3.5 m+ axis clearance all stand — the sim never
    // imports ambience, so the frozen pad is untouched by the move.
    // Presentation-only: the sim never imports ambience (the kit law's
    // own clause), so nothing here can touch the frozen pad.
    { kind: 'hedge', x: 153, z: -38 },
    { kind: 'lamp', x: 153, z: -29 },
    { kind: 'flower', x: 153.5, z: -26 },
    { kind: 'bench', x: 153.5, z: -20 },
    { kind: 'hedge', x: 154, z: -17 },
    { kind: 'lamp', x: 173, z: -14 },
]
export const COMMONS_KIT = COMMONS_ANCHORS.map((a, i) => ({
    ...a,
    ry: fr(i, 201) * Math.PI * 2,
    s: 0.9 + fr(i, 202) * 0.25,
    hue: Math.floor(fr(i, 203) * 3) % 3,
    items: Array.from({ length: 3 }, (_, j) => ({
        dx: (fr(i * 7 + j, 205) - 0.5) * 1.6,
        dz: (fr(i * 7 + j, 206) - 0.5) * 1.6,
        r: fr(i * 7 + j, 207) * Math.PI,
    })),
}))

// #9160 — THE LINE DRESSING LAW: the commons' kit sat OFF the ridden ground
// (the COMMONS_KIT note's own law), so the drop-in's played band — the seam
// column's south shoulder and the south apron, the first meters every run
// crosses — wore nothing at all. The pass-175 play-scout's frame (seed 7,
// ?stage=10, right held 240 ticks, 1280x720) carried ONE tree, ONE lamp, TWO
// poles, ONE sign and a SINGLE pedestrian across the whole band: the
// district's kit clustered at the frame's edges (the pit's machinery pile and
// the brick towers left, the poles and the signpost right) while the ground
// the rider circled was a bare jointed slab — no curb, verge, ledge, bin or
// person at eye level or in the mid-band. The reference law (the frozen
// sheets' streets and interiors) puts dressing in every meter of the skated
// path; THE COMMONS was the surface furthest from it. The band is the line's
// own: the south apron (z -46..-36) from the seam column east to the berm's
// south skirt — which clears the seat, the berm's crown, the garden's bowl,
// the kicker's lane, the esplanade step and every walker circuit by the
// COMMONS_KIT law's own margins (measured: flat park4Height cells, 2 m off
// the traced ring). The dressing sits BESIDE the played line, not on it: the
// ring stays clear so no prop is ever skated through — the band's view is
// dressed, the ride is not obstructed (the same read #9140's terminal line
// and the reference's curbs and verges make). The kit is the commons' own
// family at eye level and in the mid-ground — lamps and trees to read,
// benches and beds to wait on, a hedge to close the apron's east — plus the
// pit's own scatter at the seam column where the green edge meets the
// working pit (the site pile's props: the quarry's tires and rubble idiom,
// the same hex, no new palette law). Structure at height stays: the pale
// ghost towers keep the house depth-fade idiom untouched. Same laws as
// COMMONS_KIT: anchors sit on flat lawn, one hash, zero randomness; the sim
// never imports it, so nothing here can touch a rule.
export const COMMONS_LINE_BAND = { x0: 152, x1: 176, z0: -46, z1: -36 }
const COMMONS_LINE_ANCHORS = [
    // the seam column's scatter — the pit's own props at the green edge
    { kind: 'rubble', x: 153.5, z: -41 },
    { kind: 'tires', x: 152.5, z: -44 },
    // the lamps — the apron's light line, eye level
    { kind: 'lamp', x: 155.5, z: -40 },
    { kind: 'lamp', x: 163.5, z: -40 },
    // the trees — shade at eye level and above
    { kind: 'oak', x: 157.5, z: -44 },
    { kind: 'pine', x: 168.5, z: -44 },
    // the benches — facing the apron, the park's own waiting
    { kind: 'bench', x: 158.5, z: -39 },
    { kind: 'bench', x: 162.5, z: -37 },
    // the beds — flowers soften the apron's walks
    { kind: 'flower', x: 158.5, z: -45 },
    { kind: 'flower', x: 161.5, z: -46 },
    // the hedge — the apron's east edge softener
    { kind: 'hedge', x: 165.5, z: -38 },
]
export const COMMONS_LINE_KIT = COMMONS_LINE_ANCHORS.map((a, i) => ({
    ...a,
    ry: fr(i, 251) * Math.PI * 2,
    s: 0.9 + fr(i, 252) * 0.25,
    hue: Math.floor(fr(i, 253) * 3) % 3,
    items: Array.from({ length: 3 }, (_, j) => ({
        dx: (fr(i * 7 + j, 255) - 0.5) * 1.6,
        dz: (fr(i * 7 + j, 256) - 0.5) * 1.6,
        r: fr(i * 7 + j, 257) * Math.PI,
    })),
}))



// ── #9204 — THE PLAZA LINE WEARS ITS DRESSING ──
// The frozen cruise (ticks 340-700, pure ground) circles the plaza's east
// shoulder and runs the west diagonal past bare jointed concrete — only the
// transition wall as mid-ground mass. This is the band's dressing law: the
// plaza's own shipped families (#9042's mid-ground row's vocabulary — bus
// stop, palms, planters, benches, lamps, bins, bollards, signs), a family
// sentence, not invention, seated where the plaza's own kit law leaves legal
// ground: the east shoulder (south of the rider's wiggle, x 5..8.75, z
// 11.5..16.25) and the west diagonal's outer column (off leg 4 by #8948's
// own margins, x -23.5..-18, z 3..8). The sealed mid-section (cruise samples
// s14-s24) stays bare BY THE LAW'S OWN SPEECH — the trench band's margin,
// the rail corridor and leg 3's box seal it, nearest legal ground 5.29 m;
// no invention fills it. Anchors are designed, not scattered: explicit ry/s
// (PLAZA_BAND_KIT's idiom), every one flat plaza concrete, off every ridden
// surface, and >= 1.5 m from the cruise polyline so the lens->skater line
// stays clear. Same laws as COMMONS_LINE: zero randomness — the sim never
// imports it, so nothing here can touch a rule. Structure at height stays:
// the pale ghost towers keep the house depth-fade idiom untouched.
export const PLAZA_LINE_BAND = { x0: -28, x1: 9, z0: 2.5, z1: 16.5 }
const PLAZA_LINE_ANCHORS = [
    // the east shoulder — the rider's wiggle pocket, dressed shoulder-down
    { kind: 'stop', x: 8, z: 11.5, ry: -0.5, s: 1 },           // the stop faces the wiggle
    { kind: 'lamp', x: 8.75, z: 12.75, ry: 0, s: 1 },          // the shoulder's light line
    { kind: 'bin', x: 8.5, z: 14.5, ry: 0.2, s: 1 },
    { kind: 'palm', x: 8.75, z: 15.5, ry: 0.15, s: 1.05 },     // the crown reads over the stop
    { kind: 'planter', x: 5, z: 14.75, ry: 0.2, s: 1 },
    { kind: 'planter', x: 6.75, z: 15.25, ry: -0.15, s: 1 },
    { kind: 'bench', x: 7.5, z: 16, ry: Math.PI - 0.2, s: 1 }, // facing the plaza, waiting
    { kind: 'bench', x: 5.75, z: 15.75, ry: Math.PI + 0.2, s: 1 },
    { kind: 'bollard', x: 7.75, z: 14.75, ry: 0, s: 1 },
    { kind: 'bollard', x: 5.5, z: 15.75, ry: 0, s: 1 },
    { kind: 'sign', x: 6.25, z: 16.25, ry: -0.45, s: 1 },
    // the west diagonal's outer column — off leg 4 by #8948's own margins
    { kind: 'lamp', x: -18, z: 8, ry: 0, s: 1 },
    { kind: 'palm', x: -19, z: 7.75, ry: -0.15, s: 1 },
    { kind: 'bench', x: -20.25, z: 7.25, ry: Math.PI + 0.2, s: 1 },
    { kind: 'sign', x: -21.75, z: 6.75, ry: -0.4, s: 1 },
    { kind: 'planter', x: -22, z: 3.5, ry: 0.1, s: 1 },
    { kind: 'bin', x: -23, z: 3.25, ry: -0.2, s: 1 },
    { kind: 'bollard', x: -23.5, z: 3, ry: 0, s: 1 },
]
export const PLAZA_LINE_KIT = PLAZA_LINE_ANCHORS.map((a) => ({ ...a }))

// ── #9513 — THE CORRIDOR GETS ITS STREET: the surrounds the line rides through ──
// The scout round (222) read the stage-1 run at eye level: the corridor the
// line ACTUALLY rides — the gap-lane shoulders the drop-in roll crosses, the
// margins flanking the frozen flat run, the west field the late run faces —
// wears bare jointed concrete while the dressed bands sit mid-distance. This
// kit places the plaza line's skated features in designed surrounds: curb
// lines and planted insets the lips sit in, kiosk mass and lamp runs along
// the ride's edges, planters and benches at the shoulders — the fifth sheet's
// street at eye level beside the lane, not behind it. Same law as #8948 and
// #9204, extended not broken: explicit anchors, zero randomness (the street
// is designed, not scattered), draw-only (sim.js hears zero bytes), seated
// through groundHeightAt, and clear of every feature band by #8948's margins,
// of every win-line leg by #9042's predicate, and of the frozen cruise
// polyline by the same 1.5 m the lens->skater line keeps. Two NEW kinds join
// the renderer's box/cylinder language: the curb (a stone edge course with a
// planted inset — the street's line beside the ridden ground) and the kiosk
// (a shop box with an awning in the street's AWNING_HUES family; no kiosk on
// the shelf — docs/MODELS.md enumerated — named here, never silent). The
// crowd edges are STANDERS' own: standing figures where the line passes,
// seated on parkHeight, never a new density pass. grindcheck's #9513 law
// measures every predicate; MUT=corridoroff proves it red.
export const PLAZA_CORRIDOR_ANCHORS = [
    // the gap-lane east shoulder — the drop-in roll's right field: kiosk mass
    // and a lamp run at eye level, the curb line under it, shoulders of planting
    { kind: 'kiosk', x: 9.0, z: -12.0, ry: Math.PI, s: 1 },
    { kind: 'kiosk', x: 12.6, z: -12.0, ry: Math.PI - 0.12, s: 1 },
    { kind: 'lamp', x: 8.0, z: -9.0, ry: 0, s: 1 },
    { kind: 'lamp', x: 11.5, z: -9.0, ry: 0, s: 1 },
    { kind: 'lamp', x: 13.5, z: -9.0, ry: 0, s: 1 },
    { kind: 'curb', x: 9.5, z: -6.0, ry: 0, s: 1 },
    { kind: 'curb', x: 13.6, z: -6.0, ry: 0, s: 1 },
    { kind: 'planter', x: 13.5, z: -8.0, ry: 0.1, s: 1 },
    { kind: 'planter', x: 13.5, z: -4.0, ry: -0.15, s: 1 },
    { kind: 'bench', x: 13.0, z: -11.0, ry: Math.PI + 0.3, s: 1 },
    { kind: 'bollard', x: 8.2, z: -3.0, ry: 0, s: 1 },
    { kind: 'curb', x: 14.0, z: 1.0, ry: 0, s: 1 },
    // the cruise's east wiggle margin — the shoulder's outer edge, where the
    // frozen flat run circles: a curb, a kiosk and a lamp east of the wiggle
    { kind: 'curb', x: 10.5, z: 12.5, ry: 0, s: 1 },
    { kind: 'kiosk', x: 12.5, z: 13.5, ry: -1.2, s: 1 },
    { kind: 'lamp', x: 10.0, z: 14.5, ry: 0, s: 1 },
    // the gap-lane west shoulder — the narrow ribbon west of the lane head:
    // a curb-and-planted line separating the roll from the deck's fade
    { kind: 'curb', x: 1.2, z: -13.0, ry: Math.PI / 2, s: 1 },
    { kind: 'planter', x: 1.2, z: -10.0, ry: 0.2, s: 1 },
    { kind: 'lamp', x: 1.2, z: -7.0, ry: 0, s: 1 },
    { kind: 'curb', x: 1.2, z: -4.0, ry: Math.PI / 2, s: 1 },
    { kind: 'bollard', x: 1.2, z: -1.5, ry: 0, s: 1 },
    // the west diagonal's margins — the lens-side edge of the frozen run and
    // the column below #9204's pocket: curb course, kiosk and lamp flanking
    // the diagonal, planters closing its west edge
    { kind: 'planter', x: -22.8, z: 1.8, ry: -0.2, s: 1 },
    { kind: 'curb', x: -20.5, z: 3.8, ry: -0.3, s: 1 },
    // the lens lane: the judging cam rides 3.6 m side-on, so anything tall
    // inside that lane reads as a full-height pillar in front of the skater
    // (#9513 critic pass) — the north end closes with a planter instead; the
    // lamp run stays south of the lane at -22.5,-3
    { kind: 'planter', x: -22.5, z: 7.81, ry: -0.1, s: 1 },
    { kind: 'curb', x: -22.0, z: 0.5, ry: 1.25, s: 1 },
    { kind: 'lamp', x: -22.5, z: -3.0, ry: 0, s: 1 },
    { kind: 'planter', x: -22.0, z: -6.5, ry: 0.15, s: 1 },
    { kind: 'kiosk', x: -22.0, z: -9.5, ry: 0.9, s: 1 },
    // the west field the late run faces — the north-west column closing the
    // view instead of opening to the ring road
    { kind: 'lamp', x: -28.6, z: -26.0, ry: 0, s: 1 },
    { kind: 'curb', x: -28, z: -24.5, ry: Math.PI / 2, s: 1 },
]
export const PLAZA_CORRIDOR_KIT = PLAZA_CORRIDOR_ANCHORS.map((a) => ({ ...a }))

// ── #9001 — the camera's prop keep-off: the dressing props become solid bodies ──
// camrig.js's sight-line walk treats them the way L4 treats the rails: a prop
// column on the skater→ideal line stops the camera before it, so the post never
// stands between the lens and the skater mid-roll. Single source: the SAME kit
// placements art.js renders (STREETLINE_KIT's palms/lamps/bins/planters/shelter,
// #8948/#8972; LOT_KIT's site props, #8955). Footprints and tops cite the kit's
// own drawn dimensions (art.js: bin r0.34 h0.92, lamp_post 3.2 m, bench 1.5 m
// seat, …); the ground is the park's own truth (parkHeight at the prop's x,z —
// this module already imports it), so a prop on a slope stands on its column.
const PROP_FOOTPRINT = {
    palm: 0.35, tree: 0.35, oak: 0.35, pine: 0.3, lamp: 0.14, bin: 0.34,
    planter: 0.6, flower: 0.5, stop: 1.0, shelter: 1.0, verge: 0.8, barrier: 0.5,
    bench: 0.55, hydrant: 0.18, sign: 0.16, signpost: 0.16, gravel: 0.9,
    curb: 0.6, kiosk: 1.2,
}
const PROP_TOP = {
    palm: 7.0, tree: 6.0, oak: 6.5, pine: 5.5, lamp: 3.2, bin: 0.92,
    planter: 0.65, flower: 0.5, stop: 2.6, shelter: 2.6, verge: 0.4, barrier: 1.0,
    bench: 0.5, hydrant: 0.6, sign: 2.2, signpost: 2.6, gravel: 0.5,
    curb: 0.45, kiosk: 2.8,
}
export const CAM_PROP_SLACK = 0.35  // lens near plane 0.1 + bail-shake budget 0.25 — the same derivation CAM_RAIL_R carries
// #9354 rework — one derivation, two sets. `toPropCollider` is the kit→column
// shape (footprint + slack, top from PROP_TOP, ground from parkHeight); the
// plaza BAND kit's OCCLUDING columns are named once (`BAND_KIT_OCCLUDERS`) so
// they can join PROP_COLLIDERS (the refusal set the sight-line walk reads) AND
// stand as their own `BAND_KIT_COLLIDERS`. The mid-line cap (camrig) reads that
// set ALONE, so it fades/swings only for the flat line's occluder class — the
// park's airs, blocked by none of these plaza columns, keep their before
// framing (the seat's verdict on #9354: the broad prop+band cap pulled the
// park leg's lens in to a close-up where the before framing was wide).
const toPropCollider = (k) => {
    const s = k.s || 1
    const y0 = parkHeight(k.x, k.z)
    return {
        x: k.x, z: k.z, kind: k.kind,
        y0, y1: y0 + (PROP_TOP[k.kind] || 1.5) * s,
        r: (PROP_FOOTPRINT[k.kind] || 0.3) * s + CAM_PROP_SLACK,
    }
}
const BAND_KIT_OCCLUDERS = PLAZA_BAND_KIT.filter((k) => (PROP_TOP[k.kind] || 0) >= 1.5)
export const PROP_COLLIDERS = [
    ...STREETLINE_KIT, ...LOT_KIT,
    // #9160 — the commons line kit's OCCLUDING columns join the refusal set:
    // the sight-line walk refuses a column the lens→skater line can meet, and
    // only the tall kinds meet it (lamp 3.2, oak 6.5, pine 5.5). The line
    // kit's low kinds (bench, beds, hedge, the pit's scatter) stand below the
    // lens→skater line and can never stand between lens and skater — #9001's
    // own low kinds ride the table for propNear's measurement and are never
    // toothed on clean ground (L7's own skip is their whole history), so the
    // law seats them off the set by the same height the geometry gives them.
    ...COMMONS_LINE_KIT.filter((k) => (PROP_TOP[k.kind] || 0) >= 1.5),
    // #9204 — the plaza line kit's OCCLUDING columns join through the same
    // filter: palm 7.0, lamp 3.2, stop 2.6 and sign 2.2 stand above the
    // lens→skater line; bench 0.5, planter 0.65, bin 0.92 and the bollards
    // (no PROP_TOP entry — the table speaks for them) stand below it and
    // stay off the set, #9001's own low-kind law.
    ...PLAZA_LINE_KIT.filter((k) => (PROP_TOP[k.kind] || 0) >= 1.5),
    // #9513 — the corridor kit's OCCLUDING columns join through the same
    // filter: kiosk 2.8 and lamp 3.2 stand above the lens->skater line; the
    // curb's low course and the planters stay off it, #9001's own low-kind law.
    ...PLAZA_CORRIDOR_KIT.filter((k) => (PROP_TOP[k.kind] || 0) >= 1.5),
    // #9354 — the plaza BAND kit's OCCLUDING columns join through the same
    // filter: its two sign posts (2.2) and the lamp (3.2) stand above the
    // lens→skater line; the benches (0.5), planters (0.65) and the bollards
    // (no PROP_TOP entry) stay below it, #9001's own low-kind law. The band
    // is draw-only mid-ground (#9042), so its signs sat in NO refusal set:
    // the recorded flat line's frame-03 put the chase lens behind a band sign
    // and the skater out of frame for ~0.5 s — the slab ate two-thirds of the
    // frame. The walk now stops before the post like any L7 column. (#9354
    // rework: named once in BAND_KIT_OCCLUDERS so the mid-line cap can read
    // exactly this class and nothing else.)
    ...BAND_KIT_OCCLUDERS,
].map(toPropCollider)
// #9354 rework — the band kit's occluding columns in collider shape as their
// OWN set: the mid-line cap's whole world (camrig.bandKitClearance). Same
// derivation as PROP_COLLIDERS' entries — a column here IS the same column
// there, so the cap and the endpoint walk can never disagree about the post.
export const BAND_KIT_COLLIDERS = BAND_KIT_OCCLUDERS.map(toPropCollider)

// ── #9054 — THE BAND IS SOLID: the street wall's face joins the camera's refusal set ──
// camrig's sight-line walk read the ground, the rails and PROP_COLLIDERS and
// NOTHING else, so a ride that steers into the street band — the line's own
// direction of travel (#8948's lane-side dressing, the mid-ground #9042 faces)
// — ended with the chase camera INSIDE the band's dressing cluster: the
// shopfront face ate ~45% of the frame, a road lamp bisected it, a curb kit
// sat at the lens and the skater was a red sliver behind the wall's edge
// (director pass 163's FULL play-scout, frame a-ride-20; the recorded pad
// route never reaches the band, so real play is the only surface). The band's
// face is surrounds geometry (#8320/#8729): not a prop, in NO set. This adds
// the face as keep-off volume in the idiom the rails (L4 cylinders) and the
// props (L7 columns) already use: the shopfronts as oriented slabs — the wall
// itself, local -x facing the plaza like art.js draws them — and the road
// lamps plus the curb kit standing on it as columns, citing the kit's own
// drawn dimensions (art.js:4305-4354: tree canopy 3.4, newsbox 1.05, planter
// bush 1.1, lamp post…). Ground law, rail keep-off and the prop fence are
// UNTOUCHED: #9001's fence holds, props stay PROP_COLLIDERS — this adds the
// wall, it does not re-do the props. Placement-only by design like L7: the
// walk stops before the face and the settled body never sits inside it;
// clamp() and the landing ring stay rail-exclusive (a vertical push along a
// vertical wall is a crane shot L3's grammar forbids). Padded by
// CAM_WALL_SLACK — the same derivation CAM_PROP_SLACK carries.
export const CAM_WALL_SLACK = 0.35  // lens near plane 0.1 + bail-shake budget 0.25
const BAND_FOOTPRINT = { tree: 1.05, bin: 0.34, bench: 0.75, hydrant: 0.14, newsbox: 0.22, planter: 0.65 }
const BAND_TOP = { tree: 3.4, bin: 0.92, bench: 0.92, hydrant: 0.69, newsbox: 1.05, planter: 1.1 }
export const BAND_COLLIDERS = [
    // the wall: one oriented slab per shopfront — radial half-depth dp/2,
    // tangential half-width w/2, its own drawn height above the ground truth
    ...SHOPFRONTS.map((s) => {
        const x = Math.cos(s.a) * s.r, z = Math.sin(s.a) * s.r
        const y0 = parkHeight(x, z)
        return { x, z, rot: s.a, slab: true, hx: s.dp / 2 + CAM_WALL_SLACK, hz: s.w / 2 + CAM_WALL_SLACK, y0, y1: y0 + s.h }
    }),
    // the poles on the face: road lamps, their drawn post heights
    ...ROAD_LAMPS.map((l) => {
        const x = Math.cos(l.a) * l.r, z = Math.sin(l.a) * l.r
        const y0 = parkHeight(x, z)
        return { x, z, r: 0.14 + CAM_WALL_SLACK, y0, y1: y0 + l.h }
    }),
    // the curb kit on the face: the sidewalk ring (r<52, seated on the
    // sidewalk plane like art.js:4306) and the verge ring, kit dims * scale
    ...STREET_KIT.map((k) => {
        const x = Math.cos(k.a) * k.r, z = Math.sin(k.a) * k.r
        const s = k.s || 1
        const y0 = k.r < 52 ? 0.02 : 0
        return { x, z, kind: k.kind, r: (BAND_FOOTPRINT[k.kind] || 0.5) * s + CAM_WALL_SLACK, y0, y1: y0 + (BAND_TOP[k.kind] || 1.5) * s }
    }),
    // #10512 — the roadside kit on the band: the chase camera rides the road,
    // so the band's own furniture keeps the lens off it like the wall does —
    // parked cars as oriented slabs in their own tangent frame (radial
    // half-width, tangential half-length, the shopfronts' own idiom), poles
    // and low kinds as ROAD_LAMPS's columns. Painted == dodged: these ARE the
    // kit's placements, read straight off k.x/k.z.
    ...ROADSIDE_KIT.map((k) => {
        const y0 = parkHeight(k.x, k.z)
        if (k.kind === 'car') {
            return { x: k.x, z: k.z, rot: Math.atan2(k.z, k.x), slab: true, hx: 0.9 + CAM_WALL_SLACK, hz: 2.0 + CAM_WALL_SLACK, y0, y1: y0 + 1.6 }
        }
        const r = k.kind === 'streetlight' ? 0.14 : k.kind === 'trafficlight' ? 0.2 : k.kind === 'dumpster' ? 0.7 : 0.5
        const h = k.kind === 'streetlight' ? 4.8 : k.kind === 'trafficlight' ? 3.2 : k.kind === 'dumpster' ? 1.4 : 1.0
        return { x: k.x, z: k.z, r: r + CAM_WALL_SLACK, y0, y1: y0 + h }
    }),
]

// ── #10454 L11 — THE FOREGROUND FADES: the rider corridor's column table ──────
// The fade law (camrig.js corridorHits) asks what is DRAWN between lens and
// rider — so these columns carry the kits' own drawn dimensions with NO
// CAM_PROP_SLACK/CAM_WALL_SLACK padding: the padding is the body's keep-off
// budget, and padding the occlusion test is the measured false positive that
// scoped #9354's mid-line cap (a post that occluded nothing pulled the park
// lens in to a close-up). Single source, the same law as every refusal set:
// painted == faded. The five kits the plaza/street runs ride — the judged
// runs' ground (#10454 measured its occluders on flat and line); other
// stages' kits join the table the day a judged run rides them. Bollards carry
// no PROP_TOP entry — art.js:5603-5606 draws the post 0.75 under a cap at
// 0.89, cited here. `entry` keeps the kit object the art.js walk drew FROM, so
// the render side can bind a drawn group to its column by identity, never index.
const FADE_BOLLARD = { r: 0.11, top: 0.89 }
const fadeCol = (k, foot, top) => {
    const s = k.s || 1
    const polar = k.x === undefined
    const x = polar ? Math.cos(k.a) * k.r : k.x
    const z = polar ? Math.sin(k.a) * k.r : k.z
    let f = foot[k.kind], t = top[k.kind]
    if (f === undefined && k.kind === 'bollard') { f = FADE_BOLLARD.r; t = FADE_BOLLARD.top }
    if (f === undefined || t === undefined) return null
    const y0 = polar ? (k.r < 52 ? 0.02 : 0) : parkHeight(x, z)
    return { entry: k, kind: k.kind, x, z, r: f * s, y0, y1: y0 + t * s }
}
export const FADE_PROPS = [
    ...STREETLINE_KIT, ...PLAZA_BAND_KIT, ...PLAZA_LINE_KIT, ...PLAZA_CORRIDOR_KIT,
].map((k) => fadeCol(k, PROP_FOOTPRINT, PROP_TOP)).filter(Boolean)
    .concat(STREET_KIT.map((k) => fadeCol(k, BAND_FOOTPRINT, BAND_TOP)).filter(Boolean))

// ── #9078 — THE SURROUNDS AND THE CROWD, as keep-off volumes the rig reads ───
// The L7/L8 law one rung wider, same single-source law: painted == dodged. The
// map-edge haze bank is the mist cylinder art.js stands (its haze mesh reads
// HAZE_BANK — the wall seated just outside the ring road that the recorded
// east head put the chase camera against at point-blank), and the far-city
// rings are the boxes art.js stands at (a, r, w, dp, h): SKYLINE, FAR_RING and
// FAR_MASS. The east district's ground pours through the haze wall and THE LOT
// through the far mass (the slab the lot recording grazed at 0.29 m), so a rig
// with no refusal for them seated the camera INSIDE its own backdrop. The crowd
// is the same law's camera side: the figure tables above are draw-only by law
// (#8891 — the sim never imports ambience), but the rig reads their bodies as
// keep-off columns at the live world clock, never the sim — the standee the
// east recording passed through at frame width is a figure here, not a ghost.
export const HAZE_BANK = { rTop: 66, rBottom: 68, y0: 0, y1: 22 }
// The rings as oriented boxes in their painted frame: u radial (the box's own
// depth), v tangential (its width), seated on the floor like art.js stands them.
//
// ── #12184 — the park-strip cull: painted == stood == dodged ──────────────
// The horizon rings are polar tables around the world origin (r 76–251),
// built when the plaza was the whole world; the park mesh now runs
// −RANGE..MESH_EAST, so their east arc stands INSIDE the skatable strip.
// The traffic law's HOLE reads that rectangle as skatable ground, never
// street; the cull is the same rectangle from the other side — no horizon
// box stands on skatable ground. Eleven intruders: SKYLINE 0/1/25 (a 32 m
// rise inside the quarry's strip), FAR_RING 0/1/32/33 and FAR_MASS
// 0/1/42/43 across the quarry–commons strip — FAR_RING index 1 (x 166,
// z 34) is THE COMMONS' blank slab: a 24×18 m haze wall over the green,
// the frozen sheet's bar (clip 5: "the space between park and horizon
// never empty") answered with a blank plane. Culled at draw time AND
// here: the raw tables stay pure (blockSpan's traffic reads them — moot,
// since aveClearSpan already keeps every car outside the HOLE, and all
// eleven stand inside it), but the camera's refusal follows the paint: a
// box nobody sees must not push the chase cam out of thin air (the rig's
// own law is painted == dodged). HORIZON_BAND is a painted canvas
// silhouette at r 250 — the horizon keeps framing every district.
export function ringOnSkate(b) {
    const x = Math.cos(b.a) * b.r, z = Math.sin(b.a) * b.r
    const rad = Math.hypot(b.w / 2, b.dp / 2)   // the box's conservative circle
    return x + rad > HOLE.x0 && x - rad < HOLE.x1 && z + rad > HOLE.z0 && z - rad < HOLE.z1
}
export const MASS_BOXES = [...SKYLINE, ...FAR_RING, ...FAR_MASS].filter((b) => !ringOnSkate(b)).map((b) => ({
    x: Math.cos(b.a) * b.r,
    z: Math.sin(b.a) * b.r,
    rot: b.a,
    hx: b.dp / 2,
    hz: b.w / 2,
    y0: 0,
    y1: b.h,
}))
export const CROWD_R = 0.55   // a figure's body column: shoulders at stride
export const CROWD_H = 1.8    // and its height off its own feet
// The figure table at one world-second clock — the SAME poses stepLife drives
// the meshes with (walkerPose / standerPose / lotCrowdPose / commonsWalkerPose),
// so the column the rig refuses is the column the player sees.
export function crowdKeepOff(t) {
    const out = []
    for (let i = 0; i < WALKERS.length; i++) { const p = walkerPose(i, t); out.push(p) }
    for (let i = 0; i < STANDERS.length; i++) { const p = standerPose(i, t); out.push(p) }
    for (let i = 0; i < LOT_CROWD.length; i++) { const p = lotCrowdPose(i, t); out.push(p) }
    for (let i = 0; i < COMMONS_WALKERS.length; i++) { const p = commonsWalkerPose(i, t); out.push(p) }
    // #10866 — the band's tram: three columns along its chord at the live
    // clock, the crowd table's own law for a moving body (painted == dodged,
    // #9001) — the sight-line walk stops before the streetcar like any column.
    const mbTram = midbandTramPose(t)
    for (let k = -1; k <= 1; k++) out.push({ x: mbTram.x + k * 1.4, z: mbTram.z, y: 0, heading: mbTram.heading, bob: 0, swing: 0, phase: 0 })
    return out
}
