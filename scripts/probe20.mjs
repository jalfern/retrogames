// probe20.mjs — rung 20 anatomy: the launch/kicker law (#6168).
//
// The chain's fresh measured target. LAUNCH_VY (-1.90) / LAUNCH_VY_STORM
// (-2.35) are the only launch constants with INFERRED provenance: the storm
// comment says "storm seas are bigger; a hair higher threshold keeps lines
// rideable" — never measured off the sim. The law fires when grounded and
// surfVy < threshold && speed > 7.5. Two questions a player would ask:
//   1. Do the bigger storm seas actually launch the hull MORE than sunny?
//      (If the -2.35 threshold suppresses launches more than the bigger sea
//      promotes them, the storm bay — the marquee weather — has LESS air.)
//   2. What does the speed gate (7.5) block: kickers a slow hull misses?
// Protocol: probe17/19's — 12 seeds × 2 bays, autoPad hero + internal
// rivalPad field, pure state reads, zero rng draws (the lockstep stream
// never moves). Per craft: launches, airtime, launch vy, pop, and the
// grounded surfVy distribution (the kicker opportunity census).
import { makeGame, step, autoPad } from '../src/games/TidalRush/sim.js'

const SEEDS = [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed]
const BAYS = ['sunny', 'storm']
const THR = { sunny: -1.90, storm: -2.35 } // mirrors sim.js; pins keep them honest
const SPEED_GATE = 7.5

const rows = [] // one row per seed × bay

for (const seed of SEEDS) for (const bay of BAYS) {
    const gs = makeGame(seed, bay)
    const thr = THR[bay]
    // per-craft trackers
    const T = gs.crafts.map(() => ({
        launches: 0, air: [], launchVy: [], pops: [],
        blocked: 0,           // grounded ticks: surfVy < thr BUT speed <= gate
        opp: 0,               // grounded ticks: surfVy < thr (any speed)
        grounded: 0,
        surfVy: [],           // grounded surfVy samples (every 10th tick, census)
        maxAir: 0,
    }))
    let tick = 0
    const prevAir = gs.crafts.map(() => false)
    while (tick < 240 * 60 && !gs.crafts.every((c) => c.finished)) {
        step(gs, autoPad(gs))
        tick++
        gs.crafts.forEach((c, i) => {
            const t = T[i]
            if (c.airborne && !prevAir[i]) {
                // launch tick: c.vy is the carry-off (surfVy*0.85 + speed*0.18)
                t.launches++
                t.launchVy.push(c.vy)
                t.pops.push(c.pop)
                t.airT = 0
            } else if (!c.airborne && prevAir[i]) {
                // landing tick: close the air
                t.air.push(t.airT)
                t.maxAir = Math.max(t.maxAir, t.airT)
            }
            if (c.airborne) {
                t.airT += 1 / 60
            } else {
                t.grounded++
                // grounded: c.vy === surfVy (the sim pins it there)
                if (c.vy < thr) {
                    t.opp++
                    if (c.speed <= SPEED_GATE) t.blocked++
                }
                if (tick % 10 === 0) t.surfVy.push(c.vy)
            }
            prevAir[i] = c.airborne
        })
    }
    const hero = gs.crafts[0]
    const fin = gs.crafts.filter((c) => c.finished).length
    const heroWin = hero.finished && gs.crafts.every((c) => c.id === 0 || !c.finished || c.finishT >= hero.finishT)
    rows.push({
        seed, bay, tick,
        heroWin,
        fin,
        launches: T.map((t) => t.launches),
        airMean: T.map((t) => (t.air.length ? t.air.reduce((a, b) => a + b, 0) / t.air.length : 0)),
        maxAir: T.map((t) => t.maxAir),
        launchVy: T.flatMap((t) => t.launchVy),
        pops: T.flatMap((t) => t.pops),
        opp: T.map((t) => t.opp),
        blocked: T.map((t) => t.blocked),
        grounded: T.map((t) => t.grounded),
        surfVy: T.flatMap((t) => t.surfVy),
    })
}

// ---- report ----------------------------------------------------------------
const byBay = {}
for (const bay of BAYS) byBay[bay] = rows.filter((r) => r.bay === bay)

console.log('probe20 — the launch/kicker law, 12 seeds × 2 bays (autoPad field)\n')
for (const bay of BAYS) {
    const rs = byBay[bay]
    const allLaunch = rs.flatMap((r) => r.launches)
    const allAir = rs.flatMap((r) => r.airMean).filter((x) => x > 0)
    const allVy = rs.flatMap((r) => r.launchVy)
    const allPop = rs.flatMap((r) => r.pops)
    const allOpp = rs.flatMap((r) => r.opp)
    const allBlocked = rs.flatMap((r) => r.blocked)
    const allGrounded = rs.flatMap((r) => r.grounded)
    const allSurf = rs.flatMap((r) => r.surfVy)
    const min = Math.min(...allSurf)
    const sorted = allSurf.slice().sort((a, b) => a - b)
    const pct = (p) => sorted[Math.floor(p * (sorted.length - 1))]
    console.log(`== ${bay.toUpperCase()} ==`)
    console.log(`  launches/race/craft: mean ${(allLaunch.reduce((a, b) => a + b, 0) / allLaunch.length).toFixed(2)}  min ${Math.min(...allLaunch)}  max ${Math.max(...allLaunch)}`)
    console.log(`  races with ZERO launches (any craft): ${rs.filter((r) => r.launches.every((n) => n === 0)).length}/${rs.length}`)
    console.log(`  airtime/launch: mean ${(allAir.reduce((a, b) => a + b, 0) / allAir.length).toFixed(2)}s  max ${Math.max(...allAir).toFixed(2)}s`)
    console.log(`  launch vy (carry-off): mean ${(allVy.reduce((a, b) => a + b, 0) / allVy.length).toFixed(2)}  min ${Math.min(...allVy).toFixed(2)}  max ${Math.max(...allVy).toFixed(2)}`)
    const negFrac = allVy.filter((v) => v < 0).length / allVy.length
    console.log(`  DISEASE: launches thrown DOWN (carry-off < 0): ${(negFrac * 100).toFixed(1)}%`)
    const realAir = allAir.filter((x) => x >= 0.3).length / allAir.length
    const flipAir = allAir.filter((x) => x >= 0.517).length / allAir.length // FLIP_BAND/FLIP_RATE
    console.log(`  real air (>=0.3 s): ${(realAir * 100).toFixed(1)}%   flip-capable air (>=0.517 s): ${(flipAir * 100).toFixed(1)}%`)
    console.log(`  pop: mean ${(allPop.reduce((a, b) => a + b, 0) / allPop.length).toFixed(2)}  max ${Math.max(...allPop).toFixed(2)}`)
    console.log(`  kicker opportunities (grounded, surfVy<thr): ${(allOpp.reduce((a, b) => a + b, 0) / allGrounded.reduce((a, b) => a + b, 0) * 100).toFixed(2)}% of grounded ticks`)
    console.log(`  speed-gate blocks: ${allBlocked.reduce((a, b) => a + b, 0)} of ${allOpp.reduce((a, b) => a + b, 0)} opportunities (${(allBlocked.reduce((a, b) => a + b, 0) / Math.max(1, allOpp.reduce((a, b) => a + b, 0)) * 100).toFixed(1)}%)`)
    console.log(`  surfVy census: min ${min.toFixed(2)}  p1 ${pct(0.01).toFixed(2)}  p5 ${pct(0.05).toFixed(2)}  p25 ${pct(0.25).toFixed(2)}`)
    console.log(`  hero wins: ${rs.filter((r) => r.heroWin).length}/${rs.length}  mean finished: ${(rs.reduce((a, r) => a + r.fin, 0) / rs.length).toFixed(2)}/3`)
    console.log('')
}

// the disease question, straight:
const losses = rows.filter((r) => !r.heroWin).map((r) => `${r.bay}#${r.seed}`)
console.log(`hero-loss seeds: ${losses.length ? losses.join(', ') : 'none'}`)
const sunnyLaunch = byBay.sunny.flatMap((r) => r.launches).reduce((a, b) => a + b, 0)
const stormLaunch = byBay.storm.flatMap((r) => r.launches).reduce((a, b) => a + b, 0)
const nCraft = 3
const perRaceSunny = sunnyLaunch / (byBay.sunny.length * nCraft)
const perRaceStorm = stormLaunch / (byBay.storm.length * nCraft)
console.log(`VERDICT: launches per race per craft — sunny ${perRaceSunny.toFixed(2)} vs storm ${perRaceStorm.toFixed(2)}`)
console.log(`  storm/sunny ratio ${(perRaceStorm / perRaceSunny).toFixed(2)} — ${perRaceStorm < perRaceSunny ? 'STORM LAUNCHES LESS: the -2.35 threshold suppresses more than the bigger sea promotes' : 'storm launches more: the bigger sea dominates the threshold'}`)
