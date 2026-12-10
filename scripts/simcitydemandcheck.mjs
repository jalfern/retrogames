// SIMCITY-MIN — the RCI demand-bars gate (#6056). No browser, no dev server.
//
//   npm run simcitydemandcheck
//
// The original SimCity's signature instrument is the RCI demand readout: three
// bars, one per zone type, green above the line when the city WANTS more of
// that zone and red below when it wants less. SimCityMin computed those exact
// verdicts inside yearTick (the qv branches) and threw them away — the player
// could only infer demand by watching tiles. This gate pins the additive
// `g.demand` snapshot: per zone type, the sim's OWN grow/shrink verdicts for
// the year just past (desire, not the phase-gated build), counted over the
// zones that exist. No economy change, stateHash untouched.
//
// Sections: shape on a cold city · UP demand (a built city wants residents,
// commerce and industry) · DOWN demand (doze the industry, homes shrink) ·
// invariants (0≤up,down≤n, up+down≤n, clone/JSON round-trip, mid-year still,
// hash ignores demand) · shell pin (index.jsx must actually read it).

import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { newCity, step, T, CFG, stateHash } from '../src/games/SimCityMin/sim.js'

const HERE = dirname(fileURLToPath(import.meta.url))

let pass = 0
const fails = []
const ok = (c, m) => { if (c) pass++; else fails.push(m) }
const section = (s) => console.log(`\x1b[1m${s}\x1b[0m`)
const runYears = (g, n) => { for (let k = 0; k < n * CFG.yearTicks && !g.end; k++) step(g, {}) }
const build = (g, x, y, tool) => step(g, { tool, place: [x, y] })
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b)

// The test city (scenario 0 RIVERBEND, $1200): one plant, one road row,
// industry north, homes south, one commerce lot. $440 of build.
//   PLANT (3,5) · ROAD y=6 x=3..9 · IND (4..7,5) · RES (4..7,7)+(8,7),(9,7) · COM (8,5)
// Every assertion year is ≤ 8 — the scripted fire strikes year 9.
function testCity() {
    const g = newCity(0)
    for (let x = 3; x <= 9; x++) build(g, x, 6, T.ROAD)
    build(g, 3, 5, T.PLANT)   // the plant needs a road neighbor like every tool but ROAD
    for (let x = 4; x <= 7; x++) build(g, x, 5, T.IND)
    for (const [x, y] of [[4, 7], [5, 7], [6, 7], [7, 7], [8, 7], [9, 7]]) build(g, x, y, T.RES)
    build(g, 8, 5, T.COM)
    return g
}

// ------------------------------------------------------------------- shape ----
section('SHAPE — A COLD CITY CARRIES THE INSTRUMENT')
{
    const g = newCity(0)
    ok(g.demand && typeof g.demand === 'object', 'newCity carries g.demand')
    for (const k of ['res', 'com', 'ind']) {
        const d = g.demand?.[k]
        ok(d && Number.isInteger(d.up) && Number.isInteger(d.down) && Number.isInteger(d.n) && d.up === 0 && d.down === 0 && d.n === 0,
            `demand.${k} starts at zeroed integers`)
    }
}

// ---------------------------------------------------------------------- up ----
section('UP DEMAND — THE CITY WANTS WHAT ITS OWN RULES SAY')
{
    const g = testCity()
    ok(g.funds === 1200 - 440, `test city costs $440 (funds $${g.funds})`)
    runYears(g, 1)
    ok(g.year === 1, `year 1 after one year (got ${g.year})`)
    // year 1: all four IND lots want up (qv 1.15 — lit, roaded, untaxed);
    // RES wants nothing yet (no jobs: jobF -0.9); COM waits for population.
    ok(g.demand.ind.n === 4 && g.demand.ind.up === 4 && g.demand.ind.down === 0,
        `year 1 industry: 4 lots, 4 up (got ${JSON.stringify(g.demand.ind)})`)
    ok(g.demand.res.n === 6 && g.demand.res.up === 0 && g.demand.res.down === 0,
        `year 1 homes: 6 lots, none up yet — no jobs exist (got ${JSON.stringify(g.demand.res)})`)
    ok(g.demand.com.n === 1 && g.demand.com.up === 0, `year 1 commerce waits for population (got ${JSON.stringify(g.demand.com)})`)

    runYears(g, 3)   // → year 4: jobs ratchet in (J=56 by year 3), pop follows
    ok(g.pop > 0 && g.jobs > 0, `the city is alive by year 4 (pop ${g.pop}, jobs ${g.jobs})`)
    ok(g.demand.res.up === 6, `year 4 homes: residents follow jobs — all 6 lots want up (got ${JSON.stringify(g.demand.res)})`)
    ok(g.demand.ind.up === 4, `year 4 industry: homes in reach, all 4 lots want up (got ${JSON.stringify(g.demand.ind)})`)
    ok(g.demand.com.up === 1, `year 4 commerce: pop past the threshold, the lot wants up (got ${JSON.stringify(g.demand.com)})`)
    ok(g.demand.res.down === 0 && g.demand.ind.down === 0 && g.demand.com.down === 0,
        'a healthy city shows no shrink demand')
}

// -------------------------------------------------------------------- down ----
section('DOWN DEMAND — DOZE THE INDUSTRY, THE HOMES KNOW IT')
{
    const g = newCity(0)
    for (let x = 3; x <= 6; x++) build(g, x, 6, T.ROAD)
    build(g, 3, 5, T.PLANT)
    for (let x = 4; x <= 6; x++) build(g, x, 5, T.IND)
    for (let x = 4; x <= 6; x++) build(g, x, 7, T.RES)
    runYears(g, 3)
    ok(g.pop === 12 && g.jobs === 56, `homes stood and industry hired (pop ${g.pop}, jobs ${g.jobs})`)
    for (let x = 4; x <= 6; x++) build(g, x, 5, 'doze')
    runYears(g, 1)   // → year 4: the economy reads LAST year's ledger — J=56 still stands
    ok(g.demand.res.up === 3, `year 4 still remembers the jobs — demand lags one year by the sim's own law (got ${JSON.stringify(g.demand.res)})`)
    runYears(g, 1)   // → year 5: the ledger now reads J=0 — the homes know it
    ok(g.jobs === 0, `the dozed industry left no jobs (got ${g.jobs})`)
    ok(g.demand.ind.n === 0, `dozed industry is not demand (got ${JSON.stringify(g.demand.ind)})`)
    ok(g.demand.res.n === 3 && g.demand.res.down === 3 && g.demand.res.up === 0,
        `year 5 homes: all three lots stand developed and now shrink — demand reads red (got ${JSON.stringify(g.demand.res)})`)
}

// -------------------------------------------------------------- invariants ----
section('INVARIANTS — THE SNAPSHOT IS DATA, NOT A HOLE')
{
    const g = testCity()
    runYears(g, 4)
    for (const k of ['res', 'com', 'ind']) {
        const d = g.demand[k]
        ok(d.up >= 0 && d.down >= 0 && d.n >= 0, `demand.${k}: counts are non-negative`)
        ok(d.up <= d.n && d.down <= d.n && d.up + d.down <= d.n,
            `demand.${k}: up+down never exceeds the lots that exist (got ${JSON.stringify(d)})`)
    }
    const clone = structuredClone(g)
    ok(eq(clone.demand, g.demand), 'structuredClone carries the demand snapshot')
    ok(eq(JSON.parse(JSON.stringify(g)).demand, g.demand), 'JSON round-trip carries the demand snapshot')

    const before = structuredClone(g.demand)
    for (let k = 0; k < 100 && !g.end; k++) step(g, {})   // mid-year: no yearTick yet
    ok(eq(g.demand, before), 'demand is a YEAR snapshot — mid-year ticks leave it alone')

    const h0 = stateHash(g)
    g.demand.res.up = 999
    ok(stateHash(g) === h0, 'stateHash ignores demand — replays and pins are untouched')
}

// ------------------------------------------------------------------ shell ----
section('SHELL PIN — THE BARS ARE PAINTED, NOT JUST COMPUTED')
{
    const raw = readFileSync(join(HERE, '../src/games/SimCityMin/index.jsx'), 'utf8')
    ok(/gs\.demand/.test(raw), 'index.jsx reads gs.demand — an instrument nobody paints is theatre')
}

// ------------------------------------------------------------------ verdict ----
if (fails.length) {
    console.error(`\x1b[31m${fails.length} FAIL\x1b[0m`)
    for (const f of fails) console.error(`  ✗ ${f}`)
    process.exit(1)
}
console.log(`\x1b[32mALL ${pass} PASS\x1b[0m — the RCI demand bars read the sim's own verdicts`)