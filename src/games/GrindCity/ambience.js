// GRIND CITY — the living city around the park (#3941 slice 11, #3964 finding 7).
// VISUAL ONLY and pure: the classics framed every plaza against a city — distant
// towers, a ring road, people on their way somewhere. This module is the data +
// math for that backdrop: a skyline ring, plaza walkers and ring-road traffic.
// Zero THREE, zero randomness (every jitter derives from the index), Node-safe —
// grindcheck laws it directly. The sim never imports this file.
import { parkHeight } from './park.js'

// deterministic hash — same tower, same world, every run
const fr = (i, salt) => {
    const v = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453
    return v - Math.floor(v)
}

// ── skyline ─────────────────────────────────────────────────────────────────
// Flat dusk towers at r 72–150 m: beyond every ride line, inside the sky dome
// (r 260), deep enough in the fog band (far 200) to read as atmosphere. The
// sun sits at azimuth atan2(180,-120) ≈ 123.7° — towers near that azimuth are
// clamped low so the disc never gets swallowed whole.
export const CITY_R0 = 72
export const CITY_R1 = 150
const SUN_A = Math.atan2(180, -120)

export const SKYLINE = Array.from({ length: 26 }, (_, i) => {
    const a = (i / 26) * Math.PI * 2 + (fr(i, 3) - 0.5) * 0.22
    let d = Math.abs(((a - SUN_A + Math.PI * 3) % (Math.PI * 2)) - Math.PI)
    const h = d < 0.26 ? 6 + fr(i, 11) * 6 : 8 + Math.pow(fr(i, 7), 1.6) * 34
    return {
        a,
        r: CITY_R0 + fr(i, 5) * (CITY_R1 - CITY_R0),
        w: 12 + fr(i, 9) * 14,
        dp: 10 + fr(i, 13) * 10,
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
]

const segLen = (p) => Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1])

/** Pose of walker i at world time t: back-and-forth along its circuit, facing
 *  the direction of travel, with a per-step bob. Pure function of t. */
export function walkerPose(i, t) {
    const w = WALKERS[i % WALKERS.length]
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
        y: parkHeight(x, z),
        heading: Math.atan2(dx, dz),
        bob: Math.abs(Math.sin(t * 6 + i * 2.1)) * 0.07,
        swing: Math.sin(t * 6 + i * 2.1),
    }
}

// ── traffic: a rounded-square ring road outside the ±48 walls ───────────────
// A superellipse (|x|^n + |z|^n = R^n, n = 8) is a square with soft corners:
// every point keeps |x| and |z| ≥ 48.8, so cars pass on the outside of every
// wall line including the diagonals. Lane offsets split direction of travel.
export const RROAD = 58
const N_ELL = 8

function ringPt(s) {
    const a = (s / peri()) * Math.PI * 2
    const cs = Math.abs(Math.cos(a)) ** (2 / N_ELL)
    const sn = Math.abs(Math.sin(a)) ** (2 / N_ELL)
    const sx = Math.cos(a) >= 0 ? 1 : -1
    const sz = Math.sin(a) >= 0 ? 1 : -1
    return { x: sx * RROAD * cs, z: sz * RROAD * sn }
}
function peri() { return 4 * RROAD * 2 }   // close enough as a parameterisation clock

export const CARS = [
    { lane: 1, speed: 11, phase: 40, hue: 0 },
    { lane: 1, speed: 9.5, phase: 170, hue: 1 },
    { lane: 1, speed: 12.5, phase: 280, hue: 2 },
    { lane: -1, speed: 10.5, phase: 90, hue: 3 },
    { lane: -1, speed: 13, phase: 210, hue: 4 },
    { lane: -1, speed: 9, phase: 330, hue: 5 },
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
export const ROAD_IN = 52.5
export const ROAD_OUT = 63.5

// palette for the little people + cars — sun-faded street colors, original
export const LIFE_HUES = [0xd76a3c, 0x3c86d7, 0x58b368, 0xb04f9e, 0xe0c04a, 0x7d6be0]
export const CAR_HUES = [0xc94f4f, 0x4f7fc9, 0xe0ddcf, 0x40a08c, 0xd78a2e, 0x6a6f7e]
