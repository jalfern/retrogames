// #4583 stage B probe — find SHARED GROUNDED ground for distinct TIP/FOOT K/A/T.
//
// Physics says a letter pays only when a line rolls over it grounded (sim.js
// bank: hypot < 1.5 && |y − yL| < 2.2). Today TIP and FOOT share K/A/T because
// slice 62 found no shared ground left: far COPING and run-out FLATS "fail" —
// but that verdict was about v0–v5. Slice 78 (#4583 A) put v6 on that ground,
// and the slice-78 contrast law proves v0 itself SWINGS PAST the coping on the
// far U-turn (~63 ticks). This probe measures, for every driven line v0–v6 and
// the searched line v3, exactly which ticks sit grounded on:
//   · the far backside strip (x ≤ −45),
//   · the run-out flats between the pipe exit and E,
// and then rides candidate re-sited TIP/FOOT leases by injecting park.js
// variants, checking every pin the stage must keep byte-safe:
//   · v0 rides seeds {7,1,5,3,42,2,33594,19530}: score 19530, win t1035, SKATE;
//   · v3 (searcher) rides seeds {7,5,33594}: score 33594, win t2894, SKATE;
//   · v6 rides seeds {5,7,11,23,42}: score 18970, win t1238, SKATE, no bail.
// Print-only: writes nothing, mutates nothing. Exit 0 always; the TABLES answer.
//
// Usage: node scripts/grindsites.mjs [--quiet]

import { makeGame, step, stateOf } from '../src/games/GrindCity/sim.js'
import { botPad, makeBot } from '../src/games/GrindCity/planner.js'
import { makeSearchBot, searchPad } from '../src/games/GrindCity/search.js'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const PARK = fileURLToPath(new URL('../src/games/GrindCity/park.js', import.meta.url))
const parkRaw = readFileSync(PARK, 'utf8')

// seed sets that every existing law walks (ride61, v3-pin, v6-pin)
const V0_SEEDS = [7, 1, 5, 3, 42, 2, 33594, 19530]
const V3_SEEDS = [7, 5, 33594]
const V6_SEEDS = [5, 7, 11, 23, 42]

const variant = (name, edits) => {
    let src = parkRaw
    for (const [from, to] of edits) {
        if (!src.includes(from)) throw new Error(`${name}: anchor not found: ${from.slice(0, 60)}`)
        src = src.replace(from, to)
    }
    return { name, src }
}

// the current SESSIONS lines for TIP/FOOT K/A/T (from park.js, verbatim)
const TIP_K = "{ k: 'K', x: GAP_LAND.x, z: GAP_LAND.z, y: GAP_LAND.y }"
const TIP_A = "{ k: 'A', x: -35, z: -3.8, y: -2.8 + 1.1 }"
const TIP_T = "{ k: 'T', x: -27, z: -2.7, y: parkHeight(-27, -2.7) + 1.1 }"
// NOTE: TIP/FOOT share identical K rows, identical A rows, identical T rows —
// replaceAll would fuse them; variants below edit whole SESSIONS blocks instead.

// Ride helpers -------------------------------------------------------------

async function loadPark(src) {
    if (src === parkRaw) {
        const m = await import('../src/games/GrindCity/park.js')
        return m
    }
    return import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'))
}
const SIM_URL = new URL('../src/games/GrindCity/sim.js', import.meta.url).href
async function loadSim(src) {
    if (src === parkRaw) return { makeGame, step, stateOf }
    const simRaw = readFileSync(fileURLToPath(new URL('../src/games/GrindCity/sim.js', import.meta.url)), 'utf8')
    return import('data:text/javascript;base64,' + Buffer.from(
        simRaw.replace(/from '\.\/park\.js'/g, `from 'data:text/javascript;base64,${Buffer.from(src).toString('base64')}'`)
            .replace(/from '\.\/levels\.js'/g, `from '${new URL('../src/games/GrindCity/levels.js', import.meta.url).href}'`)
    ).toString('base64'))
}

// drive one line; returns bank ticks (first bank per key), win tick, score,
// plus grounded-path stats for strip/flats ground.
function ride(sim, park, seed, kind) {
    const s = sim.makeGame(seed, 'run'); s.phase = 'play'
    const searcher = kind === 'v3'
    const bot = searcher ? makeSearchBot() : makeBot(kind === 'v0' ? 0 : +kind.slice(1))
    const ticks = {}, order = []
    let t = 0, bail = false
    while (t < 7200 && !s.done) {
        s.events.splice(0, s.events.length)
        sim.step(s, searcher ? searchPad(s, bot) : botPad(sim.stateOf(s), bot))
        t++
        for (const e of s.events) if (typeof e === 'string' && e.startsWith('bail')) bail = true
        s.events.splice(0, s.events.length)
        for (const l of park.lettersAt(s.seed)) if (s.letters[l.k] && !(l.k in ticks)) { ticks[l.k] = t; order.push(l.k) }
    }
    return { won: !!s.won, bail, t, score: s.score, order: order.join(''), ticks }
}

// path of grounded positions (for siting candidates on the shared centerline)
function path(sim, park, seed, kind) {
    const s = sim.makeGame(seed, 'run'); s.phase = 'play'
    const searcher = kind === 'v3'
    const bot = searcher ? makeSearchBot() : makeBot(kind === 'v0' ? 0 : +kind.slice(1))
    const rows = []
    let t = 0
    while (t < 7200 && !s.done) {
        sim.step(s, searcher ? searchPad(s, bot) : botPad(sim.stateOf(s), bot))
        const st = sim.stateOf(s); t++
        rows.push({ t, x: +st.x.toFixed(2), z: +st.z.toFixed(2), y: +st.y.toFixed(2), air: st.air, spd: +st.speed.toFixed(2) })
    }
    return rows
}

// ---------------------------------------------------------------------------

const quiet = process.argv.includes('--quiet')
const say = (...a) => { if (!quiet) console.log(...a) }

// Phase 0: where do v0/v3/v6 actually touch the strip and the flats?
say('== phase 0 — shared-ground inventory (baseline park) ==')
const baseSim = { makeGame, step, stateOf }
const basePark = await loadPark(parkRaw)
for (const [label, pred] of [
    ['strip x<=-45 grounded', (r) => r.x <= -45 && !r.air],
    ['flats -24<x<-4 z±2.6 grounded spd>2', (r) => r.x > -24 && r.x < -4 && r.z > -2.6 && r.z < 2.6 && !r.air && r.spd > 2],
]) {
    for (const kind of ['v0', 'v3', 'v4', 'v5', 'v6']) {
        const seed = kind === 'v6' ? 7 : 7
        const rows = path(baseSim, basePark, seed, kind).filter(pred)
        if (!rows.length) { say(`${kind.padEnd(3)} ${label}: NONE`); continue }
        const ticks = rows.map((r) => r.t)
        say(`${kind.padEnd(3)} ${label}: ${rows.length}t t${ticks[0]}..t${ticks[ticks.length - 1]} x ${Math.min(...rows.map((r) => r.x))}..${Math.max(...rows.map((r) => r.x))} z ${Math.min(...rows.map((r) => r.z))}..${Math.max(...rows.map((r) => r.z))}`)
        if (!quiet) say('     ' + JSON.stringify(rows.filter((_, i) => i % Math.max(1, Math.floor(rows.length / 12)) === 0).slice(0, 14)))
    }
}

// Phase 1: candidate variants. Ground truth decides the exact numbers; these
// bracket it — strip crest points + a west→east flats series.
say('\n== phase 1 — closure matrix (variant park, all pins) ==')
const variants = [
    // baseline control
    { name: 'baseline', edits: [] },
    // FOOT only: K onto the far COPING strip, A holds floor, T onto west flats
    variant('foot-strip', [
        ["tag: 'THE FOOT',", "tag: 'THE FOOT',"],
        ["{ k: 'K', x: GAP_LAND.x, z: GAP_LAND.z, y: GAP_LAND.y },           // t331 — THE LANDING (structural: GAP_LAND)\n            { k: 'A', x: -35, z: -3.8, y: -2.8 + 1.1 },                         // t868 — THE FLOOR, deepest letter (same pose as home T)\n            { k: 'T', x: -27, z: -2.7, y: parkHeight(-27, -2.7) + 1.1 },        // t911 — THE RAIL — the pipe's exit trick",
            "{ k: 'K', x: -45.2, z: -3.6, y: parkHeight(-45.2, -3.6) + 1.1 },\n            { k: 'A', x: -35, z: -3.8, y: -2.8 + 1.1 },\n            { k: 'T', x: -20, z: 0.4, y: parkHeight(-20, 0.4) + 1.1 }"],
    ]),
    // TIP only: K holds rail, A west flats, T doorstep
    variant('tip-flats', [
        ["{ k: 'K', x: GAP_LAND.x, z: GAP_LAND.z, y: GAP_LAND.y },           // t331 — THE LANDING (structural: GAP_LAND)\n            { k: 'A', x: -35, z: -3.8, y: -2.8 + 1.1 },                         // t868 — THE FLOOR (same pose as home T)\n            { k: 'T', x: -27, z: -2.7, y: parkHeight(-27, -2.7) + 1.1 },        // t911 — THE RAIL — pipe-exit lip",
            "{ k: 'K', x: -27, z: -2.7, y: parkHeight(-27, -2.7) + 1.1 },\n            { k: 'A', x: -17, z: 0.2, y: parkHeight(-17, 0.2) + 1.1 },\n            { k: 'T', x: -14.2, z: -1.5, y: parkHeight(-14.2, -1.5) + 1.1 }"],
    ]),
    // both leases re-sited (distinct K/A/T per lease)
    variant('both', [
        ["{ k: 'K', x: GAP_LAND.x, z: GAP_LAND.z, y: GAP_LAND.y },           // t331 — THE LANDING (structural: GAP_LAND)\n            { k: 'A', x: -35, z: -3.8, y: -2.8 + 1.1 },                         // t868 — THE FLOOR (same pose as home T)\n            { k: 'T', x: -27, z: -2.7, y: parkHeight(-27, -2.7) + 1.1 },        // t911 — THE RAIL — pipe-exit lip",
            "{ k: 'K', x: -27, z: -2.7, y: parkHeight(-27, -2.7) + 1.1 },\n            { k: 'A', x: -17, z: 0.2, y: parkHeight(-17, 0.2) + 1.1 },\n            { k: 'T', x: -14.2, z: -1.5, y: parkHeight(-14.2, -1.5) + 1.1 }"],
        ["{ k: 'K', x: GAP_LAND.x, z: GAP_LAND.z, y: GAP_LAND.y },           // t331 — THE LANDING (structural: GAP_LAND)\n            { k: 'A', x: -35, z: -3.8, y: -2.8 + 1.1 },                         // t868 — THE FLOOR, deepest letter (same pose as home T)\n            { k: 'T', x: -27, z: -2.7, y: parkHeight(-27, -2.7) + 1.1 },        // t911 — THE RAIL — the pipe's exit trick",
            "{ k: 'K', x: -45.2, z: -3.6, y: parkHeight(-45.2, -3.6) + 1.1 },\n            { k: 'A', x: -35, z: -3.8, y: -2.8 + 1.1 },\n            { k: 'T', x: -20, z: 0.4, y: parkHeight(-20, 0.4) + 1.1 }"],
    ]),
]

for (const vr of variants) {
    const sim = await loadSim(vr.src)
    const park = await loadPark(vr.src)
    const out = { name: vr.name }
    out.v0 = V0_SEEDS.map((sd) => { const r = ride(sim, park, sd, 'v0'); return `${sd}:${r.score}/t${r.t}${r.won ? '' : '!W'}${r.bail ? '!B' : ''}/${r.order}` })
    out.v3 = V3_SEEDS.map((sd) => { const r = ride(sim, park, sd, 'v3'); return `${sd}:${r.score}/t${r.t}${r.won ? '' : '!W'}${r.bail ? '!B' : ''}/${r.order}` })
    out.v6 = V6_SEEDS.map((sd) => { const r = ride(sim, park, sd, 'v6'); return `${sd}:${r.score}/t${r.t}${r.won ? '' : '!W'}${r.bail ? '!B' : ''}/${r.order}` })
    out.v45 = [4, 5].map((k) => [7, 5].map((sd) => { const r = ride(sim, park, sd, 'v' + k); return `v${k}@${sd}:${r.score}/t${r.t}${r.won ? '' : '!W'}/${r.order}` }))
    console.log(JSON.stringify(out, null, 1))
}
