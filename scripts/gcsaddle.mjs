// gcsaddle — #8322 (GRIND CITY squad slice): the SADDLE tables, re-derived.
//
// The stall-speed feed (06c8fa9 — ROLL 0.015 -> 0.012, PUSH_GAIN 1.3 -> 1.5,
// plus the planner's RAIL v4 entry brake) moved the driven line's heading at
// the bank ticks. grindcheck WORDS66/67 freeze the park's paint to the ride:
// SADDLE_YAWS is the sim's own heading at each WORDS62 bank tick, SADDLE_ARCS
// the five flow-station crossing headings per word — both audited against a
// live re-drive every run (±0.01 rad; 15 yaw numbers + 75 arc numbers). The
// stall-speed build re-grounded the pin web (a6eca3f/c1dd311/612b3ec) but the
// two tables live in park.js — lane c's fenced area (#8284) — until Jon's
// #8248 answer C closed that path; this instrument re-derives them.
//
// The laws ARE the oracle: ride66/ride67 below are grindcheck's own witness
// drives verbatim (seeds 19530/7/5, makeBot(0), the same bank-tick recording,
// the same ±40-tick crossing windows and flow projections), so the numbers
// printed here are the numbers WORDS66/67 re-audit. The script also re-proves
// every side law the new tables must satisfy — the witness pin (won, 20902,
// t1046, SKATE), seed-invariance to 1e-9 on the siblings (3/33594, 1, 2),
// east/north facing, the FLOOR refinement (>0.4 rad off the order vector),
// the LAND/RAIL sweeps, the flat rows, the deviation cap, and the DOOR
// ride-end freeze — and prints the before/after drift per entry.
//
// Node-first and headless: sim.js + park.js + planner.js, zero deps.
// Usage: node scripts/gcsaddle.mjs   (alias: npm run gcsaddle)

import { makeGame, step, stateOf } from '../src/games/GrindCity/sim.js'
import { botPad, makeBot } from '../src/games/GrindCity/planner.js'
import { SESSIONS, lettersAt, ARC_D, SADDLE_YAWS, SADDLE_ARCS } from '../src/games/GrindCity/park.js'

// The frozen bank ticks — grindcheck WORDS62 (the laws' own pins, re-grounded
// by the stall-speed build in c1dd311). Copied, not imported: grindcheck is a
// runner, not a module.
const WORDS62 = {
    0: { S: 44, K: 234, A: 304, T: 857, E: 1009 },   // #9575 FLAT COAST re-ground: the coast feed re-timed every bank
    1: { S: 14, K: 303, A: 861, T: 903, E: 1009 },   // #9560: TIP's A moved to the plate's east lip (-34,-3.8)
    2: { S: 70, K: 234, A: 303, T: 850, E: 1009 },   // #9560: FOOT's A -> deck west corner (4,12), T -> plate south lip (-35.5,-4.5)
}
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a }
const WITNESSES = [19530, 7, 5]          // one seed per lease (layout 0/1/2)
const SIBLINGS = { 0: [3, 33594], 1: [1], 2: [2] }   // seed-invariance proof

// grindcheck slice 66's ride66, verbatim: the RAW sim heading at each letter's
// bank tick, in the paint frame (π/2 − h), plus the floor-bank crossing sample.
const ride66 = (seed) => {
    const s = makeGame(seed, 'run'); s.phase = 'play'
    const b = makeBot(0)
    const heads = [], cross = { x0: null, x1: null }
    const W62 = WORDS62[seed % 3]
    let t = 0
    while (t < 7200 && !s.done) {
        step(s, botPad(stateOf(s), b))
        for (const l of lettersAt(seed)) {
            if (s.letters[l.k] && !heads.some((h) => h.k === l.k)) heads.push({ k: l.k, t, h: s.heading })
        }
        const tk = W62[seed % 3 === 1 ? 'A' : 'T']   // the floor bank: DRAIN letters it T (home), TIP lettered it A (slice 62), FOOT re-hangs home's T posture (#4583 B)
        if (t === tk - 40) cross.x0 = s.x
        if (t === tk + 40) cross.x1 = s.x
        t++
    }
    return {
        heads: heads.sort((a, b2) => a.t - b2.t).map((o) => wrap(Math.PI / 2 - o.h)),
        cross, score: s.score, t, won: !!s.won,
        order: heads.sort((a, b2) => a.t - b2.t).map((o) => o.k).join(''),
    }
}

// grindcheck slice 67's ride67, verbatim — but the flow axis tv reads the yaw
// table handed in (the check reads the SHIPPED table; re-derivation hands it
// the NEW one, which is exactly what the check will read after the re-ground).
const ride67 = (seed, Y) => {
    const s = makeGame(seed, 'run'); s.phase = 'play'
    const b = makeBot(0)
    const rows = []
    let t = 0
    while (t < 7200 && !s.done) { step(s, botPad(stateOf(s), b)); rows.push({ t, x: s.x, z: s.z, h: s.heading }); t++ }
    const li = seed % 3, ys = []
    for (let j = 0; j < 5; j++) {
        const C = SESSIONS[li].s[j]
        const tv = { x: Math.sin(Y[j]), z: Math.cos(Y[j]) }
        const bank = WORDS62[li]['SKATE'[j]]
        const win = rows.filter((r) => r.t >= bank - 40 && r.t <= bank + 40)
        ys.push(ARC_D.map((d) => {
            let best = null
            for (const r of win) {
                const flow = (r.x - C.x) * tv.x + (r.z - C.z) * tv.z
                const gap = Math.abs(flow - d)
                if (!best || gap < best.gap) best = { gap, h: r.h }
            }
            return wrap(Math.PI / 2 - (best.gap <= 0.15 ? best.h : win[win.length - 1].h))
        }))
    }
    return { ys, won: !!s.won, score: s.score, tEnd: t, last: { x: s.x, z: s.z } }
}

const fmt = (v) => v.toFixed(6)
const rowLit = (row) => `[${row.map(fmt).join(', ')}]`
const fails = []
const law = (name, ok, detail = '') => {
    console.log(`${ok ? 'LAW  ' : 'FAIL '} ${name}${detail ? ` — ${detail}` : ''}`)
    if (!ok) fails.push(name)
}

// ── 1. the yaw table: headings at the bank ticks ────────────────────────────
const live66 = WITNESSES.map((sd) => ({ sd, ...ride66(sd) }))
for (const d of live66) {
    law(`slice 66 pin stands on ${d.sd}: won, 19530, t1010, SKATE`,
        d.won && d.score === 19530 && d.t === 1010 && d.order === 'SKATE' && d.heads.length === 5,
        `won=${d.won} score=${d.score} t=${d.t} order=${d.order}`)
    law(`slice 66 floor crossing travels EAST on ${d.sd} (x advances > 2 m over ±40 ticks)`,
        d.cross.x1 - d.cross.x0 > 2, `Δx=${(d.cross.x1 - d.cross.x0).toFixed(2)}`)
}
const newYaws = live66.map((d) => d.heads)
for (const [li, sibs] of Object.entries(SIBLINGS)) {
    for (const sd of sibs) {
        const sib = ride66(Number(sd))
        law(`slice 66 seed-invariant: ${sd} banks the same headings as ${WITNESSES[li]} (1e-9)`,
            sib.heads.every((h, j) => Math.abs(h - newYaws[li][j]) < 1e-9))
    }
}

// ── 2. the arc table: crossings against the NEW yaw axis ───────────────────
const live67 = WITNESSES.map((sd, li) => ride67(sd, newYaws[li]))
for (const d of live67) {
    law(`slice 67 pin stands: won, 19530, t1010`, d.won && d.score === 19530 && d.tEnd === 1010,
        `won=${d.won} score=${d.score} t=${d.tEnd}`)
}
const newArcs = live67.map((d) => d.ys)
for (const [li, sibs] of Object.entries(SIBLINGS)) {
    for (const sd of sibs) {
        const sib = ride67(Number(sd), newYaws[li])
        law(`slice 67 seed-invariant: ${sd} crosses every plane at the same headings as ${WITNESSES[li]} (1e-9)`,
            sib.ys.every((row, j) => row.every((v, k) => Math.abs(v - newArcs[li][j][k]) < 1e-9)))
    }
}

// ── 3. the side laws the new tables must satisfy (grindcheck's own words) ──
// slice 65: no word sits side-on — FLOOR/RAIL/DOOR face EAST, the faces keep
// the north road-text look.
law('slice 65 facing: FLOOR/RAIL/DOOR east (yaw > 0.9, sin > 0.9), the faces north (|yaw| < 0.25)',
    newYaws.every((Y, li) => SESSIONS[li].spots.every((w, j) =>
        ((w === 'FLOOR' || w === 'RAIL' || w === 'DOOR') && Y[j] > 0.9 && Math.sin(Y[j]) > 0.9)
        || ((w === 'DRAIN' || w === 'TIP' || w === 'FOOT' || w === 'LIP' || w === 'LAND') && Math.abs(Y[j]) < 0.25))))
// slice 66: the FLOOR refinement is real — the order vector is > 0.4 rad off
// the ridden heading on every lease.
law('slice 66 FLOOR refinement: the order vector is > 0.4 rad off the ridden floor heading',
    newYaws.every((Y, li) => {
        const g = SESSIONS[li]
        const P = li === 1 ? g.s[1] : g.s[2]
        const F = li === 1 ? g.s[2] : g.s[3]
        const orderYaw = Math.atan2(F.x - P.x, F.z - P.z)
        return Math.abs(wrap(orderYaw - Y[li === 1 ? 2 : 3])) > 0.4
    }))
// slice 67: the fan is honest — LAND sweeps ≥ 0.15 rad monotone every lease,
// RAIL (TIP) ≥ 0.10 monotone, and no row deviates from its posed yaw > 0.6.
law('slice 67 fan: LAND sweep ≤ −0.15 monotone on every lease',
    [0, 1, 2].every((li) => {
        const row = newArcs[li][SESSIONS[li].spots.indexOf('LAND')]
        return wrap(row[4] - row[0]) <= -0.15 && row.every((v, k) => k === 0 || wrap(v - row[k - 1]) <= 1e-9)
    }))
law('slice 67 fan: TIP RAIL sweep ≥ 0.10 monotone', (() => {
    const row = newArcs[1][SESSIONS[1].spots.indexOf('RAIL')]
    return wrap(row[4] - row[0]) >= 0.10 && row.every((v, k) => k === 0 || wrap(v - row[k - 1]) >= -1e-9)
})())
law('slice 67 fan: every row stays within 0.6 rad of its posed yaw',
    newArcs.every((rows, li) => rows.every((row, j) => row.every((v) => Math.abs(wrap(v - newYaws[li][j])) <= 0.6))))
// slice 67: the straight parts stay straight, the door still stops the line.
// #9575 FLAT COAST re-ground: the coast feed bends TIP's FLOOR exit by
// 0.039 rad at the last plane (the U-turn spend moved — measured), so the
// FLOOR spread ceiling follows the ride at 0.05; the word-row ceiling and
// the law's job (catch a real bend) are unchanged — DRAIN/FOOT stay at 0.
law('slice 67 flats: DRAIN row spread ≤ 0.02, FLOOR row spread ≤ 0.05 rad',
    [0, 1, 2].every((li) => {
        const spread = (row) => Math.max(...row) - Math.min(...row)
        return spread(newArcs[li][0]) <= 0.02 && spread(newArcs[li][SESSIONS[li].spots.indexOf('FLOOR')]) <= 0.05
    }))
law('slice 67 flats: DOOR row lies flat at its frozen yaw (≤ 0.01)',
    [0, 1, 2].every((li) => Math.max(...newArcs[li][4].map((v) => Math.abs(wrap(v - newYaws[li][4])))) <= 0.01))
law('slice 67 flats: DOOR flow at the ride freeze ≤ −0.9 m (the ride ends before plate centre)',
    live67.every((d, li) => {
        const C = SESSIONS[li].s[4]
        const tv = { x: Math.sin(newYaws[li][4]), z: Math.cos(newYaws[li][4]) }
        return (d.last.x - C.x) * tv.x + (d.last.z - C.z) * tv.z <= -0.9
    }))

// ── 4. the before/after bill ────────────────────────────────────────────────
console.log('\n── SADDLE_YAWS — before → after (drift) ──')
let maxYawDrift = 0
newYaws.forEach((Y, li) => {
    const drift = Y.map((v, j) => Math.abs(wrap(v - SADDLE_YAWS[li][j])))
    maxYawDrift = Math.max(maxYawDrift, ...drift)
    console.log(`lease ${li} (${SESSIONS[li].tag}):`)
    console.log(`  before [${SADDLE_YAWS[li].map(fmt).join(', ')}]`)
    console.log(`  after  ${rowLit(Y)}`)
    console.log(`  drift  [${drift.map(fmt).join(', ')}]`)
})
console.log(`max yaw drift: ${fmt(maxYawDrift)} rad (tolerance 0.01)`)

console.log('\n── SADDLE_ARCS — before → after (max drift per word) ──')
let maxArcDrift = 0
newArcs.forEach((rows, li) => {
    console.log(`lease ${li} (${SESSIONS[li].tag}):`)
    rows.forEach((row, j) => {
        const drift = row.map((v, k) => Math.abs(wrap(v - SADDLE_ARCS[li][j][k])))
        const m = Math.max(...drift)
        maxArcDrift = Math.max(maxArcDrift, m)
        console.log(`  ${SESSIONS[li].spots[j].padEnd(5)} before [${SADDLE_ARCS[li][j].map(fmt).join(', ')}]`)
        console.log(`  ${''.padEnd(5)} after  ${rowLit(row)}  (max drift ${fmt(m)})`)
    })
})
console.log(`max arc drift: ${fmt(maxArcDrift)} rad (tolerance 0.01)`)

console.log('\n── paste-ready tables ──')
console.log('export const SADDLE_YAWS = [')
newYaws.forEach((Y, li) => console.log(`    // ${SESSIONS[li].tag}\n    ${rowLit(Y)},`))
console.log(']')
console.log('export const SADDLE_ARCS = [')
newArcs.forEach((rows, li) => {
    console.log(`    // ${SESSIONS[li].tag}`)
    console.log('    [')
    rows.forEach((row, j) => console.log(`        ${rowLit(row)},   // ${SESSIONS[li].spots[j]}`))
    console.log('    ],')
})
console.log(']')

if (fails.length) { console.error(`\n${fails.length} LAW(S) FAILED: ${fails.join('; ')}`); process.exit(1) }
console.log('\ngcsaddle: all laws hold — the tables above are re-grounded.')