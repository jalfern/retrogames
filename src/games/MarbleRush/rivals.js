// MARBLE RUSH — rivals.js: the shelf's rivals (#7149 item 1, the rival half).
// Pure, no THREE, no localStorage, no Math.random — seeded and JSON-exact,
// the same law ghost.js lives by. A rival is a NAMED pace phantom: the shelf's
// resident, with its own tint and its own synthesized pace curve, racing beside
// the player as an opaque marble that collides with nothing. Render-only: the
// sim never sees any of it — stateHash, autoPad and every pinned bot line are
// untouched by design.
//
// The pace sheet is the ghost's own shape — a [station, clock] staircase,
// monotone in both axes — so ghost.js's stationAt/deltaAt drive a rival
// unchanged: the rival's position is its staircase inverted on your clock, and
// the RIVAL Δ readout is your clock minus its clock at YOUR station. The
// staircase is synthesized once per stage: a seeded wobble over progress
// (kick off the line, weave through the mid, punch at the end) integrated to a
// raw time, then scaled so the rival lands exactly on its calibrated finish —
// a hair inside the gold→silver medal band, so the rival is a real contest and
// never a math problem.

import { STAGES, seedRng, DS } from './course.js'

// The roster: one resident per shelf, index-aligned with STAGES. `f` places
// the finish inside the gold→silver band (0 = gold bound, 1 = silver bound);
// `weave` is the lateral amplitude as a fraction of the deck half-width; `wob`
// scales the mid-course wobble; `kick`/`punch` are the start/finish character
// terms; `seed` drives everything seeded. Tints are original — no shelf's
// resident borrows the player's chrome or the ghost's pale blue.
export const RIVALS = [
    { name: 'PIP', tint: '#ffb84d', glow: '#7a4a10', f: 0.45, weave: 0.55, wob: 0.9, kick: 0.22, punch: 0.05, seed: 11 },   // FIRST ROLL — hot off the line, fades late
    { name: 'NOVAK', tint: '#7de08a', glow: '#1d5a2a', f: 0.70, weave: 0.35, wob: 0.5, kick: 0.05, punch: 0.10, seed: 23 },  // SWITCHBACK — steady through the turns
    { name: 'RUST', tint: '#ff7a5c', glow: '#6e2413', f: 0.90, weave: 0.60, wob: 1.0, kick: 0.12, punch: 0.00, seed: 37 },   // BUMPER ALLEY — rattled, still quick
    { name: 'JUNO', tint: '#c48aff', glow: '#3d2470', f: 0.60, weave: 0.40, wob: 0.4, kick: 0.00, punch: 0.14, seed: 41 },   // SWING BRIDGE — smooth, finishes strong
    { name: 'KIT', tint: '#6ee7f0', glow: '#155a60', f: 0.50, weave: 0.50, wob: 0.7, kick: 0.18, punch: 0.08, seed: 53 },    // SKY SHOT — quick off the lip
    { name: 'MARLO', tint: '#ff8ab0', glow: '#6e2440', f: 0.80, weave: 0.45, wob: 0.6, kick: 0.08, punch: 0.06, seed: 67 },  // UPPER DECK — the deck's regular
    { name: 'SABLE', tint: '#8c9bff', glow: '#2a3470', f: 0.75, weave: 0.50, wob: 0.8, kick: 0.10, punch: 0.10, seed: 71 },  // GHOST LINE — races the memory
    { name: 'TEX', tint: '#b8e34d', glow: '#4a5e14', f: 0.85, weave: 0.55, wob: 0.9, kick: 0.15, punch: 0.00, seed: 83 },    // THE MILL — the mill-floor slugger
    { name: 'ORE', tint: '#5ce0c0', glow: '#14584a', f: 0.65, weave: 0.40, wob: 0.55, kick: 0.00, punch: 0.16, seed: 97 },   // LONG DROP — dives, then delivers
    { name: 'VESPER', tint: '#b06aff', glow: '#4a1d70', f: 0.55, weave: 0.50, wob: 0.7, kick: 0.12, punch: 0.12, seed: 101 }, // THE SPIRE — the last name on the shelf
]

// the finish a rival is calibrated to: inside the gold→silver band of its shelf
export const rivalFinish = (def) => {
    const st = STAGES[RIVALS.indexOf(def)]
    return st.medals[0] + def.f * (st.medals[1] - st.medals[0])
}

// the seeded shape parameters, drawn in one fixed order so the pace sheet and
// the weave agree: p1/p2 wobble the pace, wf/wp the lateral weave.
const shapeOf = (def) => {
    const rnd = seedRng(def.seed)
    const p1 = rnd() * Math.PI * 2
    const p2 = rnd() * Math.PI * 2
    const wf = 0.045 + rnd() * 0.05                // weave frequency, rad/m
    const wp = rnd() * Math.PI * 2                 // weave phase
    return { p1, p2, wf, wp }
}

// Synthesize a rival's pace sheet for a compiled course. Returns
// { x: [[station, clock], ...], gaps: [[s0, s1], ...], finish, def } — the
// staircase ghost.js reads, the gap ranges the hop arc rides, and the calibrated
// finish. Pure and deterministic: same course + def ⇒ byte-identical sheet.
export function rivalPace(course, def) {
    const finish = rivalFinish(def)
    const { p1, p2 } = shapeOf(def)
    // the raw pace: a seeded wobble over progress, with the character terms.
    // v stays in [0.7, 1.4] for every roster entry — the staircase is monotone
    // by construction (dt > 0 everywhere).
    const vAt = (f) => (1
        + def.wob * (0.16 * Math.sin(2 * Math.PI * (1 + 2 * f) + p1) + 0.10 * Math.sin(2 * Math.PI * (1 + 5 * f) + p2))
        + def.kick * Math.exp(-6 * f)
        + def.punch * Math.exp(-6 * (1 - f)))
    const n = Math.max(8, Math.round(course.len / DS))
    const x = [[0, 0]]
    let tRaw = 0
    for (let i = 1; i <= n; i++) {
        // left-endpoint rectangle over the interval just crossed
        tRaw += (course.len / n) / vAt(((i - 0.5) / n))
        const s = (i / n) * course.len
        if (i % Math.max(1, Math.floor(n / 48)) === 0 || i === n) x.push([s, tRaw])
    }
    // scale so the rival lands exactly on its calibrated finish
    const scale = finish / tRaw
    for (let i = 1; i < x.length; i++) x[i][1] *= scale
    // the gap ranges: contiguous runs of hole in the deck, for the hop arc
    const gaps = []
    let g0 = -1
    for (let s = 0; s < course.len; s += DS) {
        const hole = course.gapAt(s) > 0
        if (hole && g0 < 0) g0 = s
        if (!hole && g0 >= 0) { gaps.push([g0, s]); g0 = -1 }
    }
    if (g0 >= 0) gaps.push([g0, course.len])
    return { x, gaps, finish, def }
}

// the rival's lateral position at a station: a seeded weave inside the deck,
// vanishing where the deck vanishes (half-width is 0 over a gap).
export function rivalU(def, course, s) {
    const hw = course.halfWidthOf(s)
    if (hw <= 0) return 0
    const { wf, wp } = shapeOf(def)
    return def.weave * hw * Math.sin(s * wf + wp)
}

// the hop arc over a gap: a sine hump, zero at both lips, peaking mid-hole —
// the rival takes the line and skips what the deck does not carry.
export function rivalHop(gaps, s) {
    for (const [g0, g1] of gaps) {
        if (s > g0 && s < g1) return 1.15 * Math.sin((Math.PI * (s - g0)) / (g1 - g0))
    }
    return 0
}