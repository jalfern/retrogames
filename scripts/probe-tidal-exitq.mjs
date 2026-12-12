// probe-tidal-exitq — the rung-33 measurement (#6168 chain): does the exit-quality
// read the PRESENTATION consumes sit exactly on the law's commit grid?
//
// Rungs 30/31 receipted the sheet and jolt reads; slice 6's exit quality `q`
// (exitQuality/exitMultiplier, sim.js) is the third player-visible read — the
// settle knot, the rooster plume gate (q > 0.7) and the sound split all consume
// it — and it had no census receipt. The law's brake term is the only
// input-side one (per hull, per path), so the receipt records the craft-side
// triple the law read (post-cap throttle, lean, clamped absorb) plus the q
// consumed. This probe measures, on natural races (the sim's own step, read
// at the exact tick boundary the presentation census reads — after step
// returns, same tick):
//
//   1. coverage — every non-trick landing consumes a read; trick landings
//      (flip/handstand) set exitQ in the sim but the presentation never reads it.
//   2. grid membership — q must equal clamp01(0.55·commit + 0.35·level +
//      0.10·(1−absorb)) for SOME commit ∈ {EXIT_BRAKE 0.2, EXIT_COAST 0.5,
//      gas 1}, bit-for-bit (1e-12). A stale (decayed), constant, transposed,
//      or multiplier-instead-of-quality read falls off the grid.
//   3. discrimination — the same check re-run against the diseases the leg
//      exists to catch (one-tick-stale read, constant read, stored multiplier):
//      the pass rate must collapse, or the leg proves nothing.
//
// Usage: node scripts/probe-tidal-exitq.mjs [--json <path>]
import { makeGame, step, autoPad, EXIT_COMMIT, EXIT_LEVEL, EXIT_SOFT, EXIT_BRAKE, EXIT_COAST } from '../src/games/TidalRush/sim.js'

const SEEDS = [7, 11, 42, 99, 1234, 6168]
const BAYS = ['sunny', 'storm']
const RACE_TICKS = 240 * 60
const EPS = 1e-12
const COMMITS = [EXIT_BRAKE, EXIT_COAST, 1] // brake | coast | gas-on commit bands
const LEAN_MAX = 0.62

// the receipt's own re-derivation: q reachable from the craft-side triple?
const onGrid = (throttle, lean, absorb, q) => {
    const level = 1 - Math.min(1, Math.abs(lean) / LEAN_MAX)
    return COMMITS.some((commit) => {
        const expect = Math.min(1, Math.max(0, EXIT_COMMIT * commit + EXIT_LEVEL * level + EXIT_SOFT * (1 - absorb)))
        return Math.abs(expect - q) < EPS
    })
}

const run = (seed, bay) => {
    const gs = makeGame(seed, bay)
    const recs = [] // one per landing transition, every hull
    const wasAir = gs.crafts.map(() => false)
    let tick = 0
    while (tick < RACE_TICKS && !gs.crafts.every((c) => c.finished)) {
        step(gs, autoPad(gs))
        tick++
        gs.crafts.forEach((c, i) => {
            if (wasAir[i] && !c.airborne) {
                // the presentation census reads exactly here: after step
                // returns, same tick, craft-side state untouched since the
                // landing block set exitQ.
                recs.push({
                    trick: c.lastLand === 'flip' || c.lastLand === 'handstand',
                    throttle: c.throttle, lean: c.lean,
                    absorb: Math.min(1, Math.max(0, c.absorb)),
                    q: c.exitQ,
                })
            }
            wasAir[i] = c.airborne
        })
    }
    return { seed, bay, ticks: tick, recs }
}

const stats = (recs) => {
    const plain = recs.filter((r) => !r.trick)
    const pass = plain.filter((r) => onGrid(r.throttle, r.lean, r.absorb, r.q)).length
    const qs = plain.map((r) => r.q)
    // discrimination: the same pairs against the diseases
    const stale = plain.filter((r) => onGrid(r.throttle, r.lean, r.absorb, Math.max(0, r.q - 2.2 / 60))).length
    const constant = plain.filter((r) => onGrid(r.throttle, r.lean, r.absorb, 0.85)).length
    const asMult = plain.filter((r) => {
        // stored multiplier instead of quality: q' = 0.80 + 0.20·q_law — we
        // only have the consumed q, so test the multiplier OF the consumed
        // read (the wiring disease reads one field over)
        const m = 0.80 + 0.20 * r.q
        return onGrid(r.throttle, r.lean, r.absorb, m)
    }).length
    return {
        landings: recs.length, tricks: recs.length - plain.length, plain: plain.length,
        gridPass: pass, gridFail: plain.length - pass,
        qLo: qs.length ? Math.min(...qs) : NaN, qHi: qs.length ? Math.max(...qs) : NaN,
        thLo: plain.length ? Math.min(...plain.map((r) => r.throttle)) : NaN,
        thHi: plain.length ? Math.max(...plain.map((r) => r.throttle)) : NaN,
        aLo: plain.length ? Math.min(...plain.map((r) => r.absorb)) : NaN,
        aHi: plain.length ? Math.max(...plain.map((r) => r.absorb)) : NaN,
        stalePass: stale, constantPass: constant, asMultPass: asMult,
    }
}

const all = []
const json = process.argv.includes('--json') ? process.argv[process.argv.indexOf('--json') + 1] : null
for (const seed of SEEDS) {
    for (const bay of BAYS) {
        const r = run(seed, bay)
        const s = stats(r.recs)
        all.push({ ...s, seed, bay, ticks: r.ticks })
        if (!json) {
            console.log(`seed ${seed} ${bay}: landings=${s.landings} (plain=${s.plain} trick=${s.tricks}) ticks=${r.ticks}`)
            console.log(`  grid: pass=${s.gridPass} FAIL=${s.gridFail}  q=[${s.qLo.toFixed(4)},${s.qHi.toFixed(4)}]  throttle=[${s.thLo.toFixed(3)},${s.thHi.toFixed(3)}]  absorb=[${s.aLo.toFixed(3)},${s.aHi.toFixed(3)}]`)
            console.log(`  discrimination: stale-read pass=${s.stalePass}/${s.plain}  constant(0.85) pass=${s.constantPass}/${s.plain}  multiplier pass=${s.asMultPass}/${s.plain}`)
        }
    }
}
if (json) {
    const { writeFileSync } = await import('node:fs')
    writeFileSync(json, JSON.stringify(all, null, 1))
    console.log(`wrote ${json}`)
}
const tot = all.reduce((a, s) => ({
    plain: a.plain + s.plain, gridFail: a.gridFail + s.gridFail, tricks: a.tricks + s.tricks,
    stalePass: a.stalePass + s.stalePass, constantPass: a.constantPass + s.constantPass, asMultPass: a.asMultPass + s.asMultPass,
}), { plain: 0, gridFail: 0, tricks: 0, stalePass: 0, constantPass: 0, asMultPass: 0 })
console.log(`\nTOTAL: plain=${tot.plain} trick=${tot.tricks} gridFail=${tot.gridFail} | stale pass=${tot.stalePass} constant pass=${tot.constantPass} mult pass=${tot.asMultPass}`)
process.exit(tot.gridFail === 0 && tot.plain > 0 ? 0 : 1)
