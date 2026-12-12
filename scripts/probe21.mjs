// probe21.mjs — rung 21 anatomy: the launch-threshold family (#6168).
//
// Rung 20 floored the carry-off and left three measured residues that all
// live in the THRESHOLD family, not the carry-off:
//   1. the 7.5 speed gate blocks ~40% of kicker opportunities in BOTH bays —
//      "a slow hull over a falling face gets no launch" (README residue).
//      What does it block: deep faces with real-air counterfactuals, or
//      level hops nobody misses?
//   2. LAUNCH_VY_STORM (-2.35) is "a hair higher" than sunny (-1.90) —
//      "storm seas are bigger; a hair higher threshold keeps lines rideable"
//      (inferred provenance, probe20 header). What does the hair actually
//      suppress? The band [-2.35, -1.90) may be a thin crossing zone (the
//      bigger sea blows straight through it) or a fat steal.
//   3. storm flip-capable air is 0.0% (max air 0.44 s < FLIP_BAND/FLIP_RATE
//      = 0.517 s). How far is the storm air budget from the band, in vy
//      terms — and is the gap reachable inside the threshold family at all?
// Protocol: probe20's — 12 seeds × 2 bays, autoPad hero + internal rival
// field, pure state reads, zero rng draws. Every counterfactual here is a
// READ (what would fire / what vy it would carry); the sweep proves air.
import { makeGame, step, autoPad, FLIP_BAND, G } from '../src/games/TidalRush/sim.js'

const SEEDS = [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed]
const BAYS = ['sunny', 'storm']
const THR = { sunny: -1.90, storm: -2.35 } // mirrors the PRE-rung-21 sim (the storm hair); rung 21 deleted it — this probe measures the disease
const SPEED_GATE = 7.5
const FLIP_RATE = 11.0                    // mirrors sim.js FLIP_RATE (not exported)
const FLIP_T = FLIP_BAND / FLIP_RATE // 0.5166 s of brake-alone air banks a flip
const VY_FLIP = FLIP_T * G / 2       // flat-water lower bound: vy needed for FLIP_T

const rows = [] // one row per seed × bay

for (const seed of SEEDS) for (const bay of BAYS) {
    const gs = makeGame(seed, bay)
    const thr = THR[bay]
    const T = gs.crafts.map(() => ({
        launches: 0, air: [], launchVy: [], firedSpeed: [],
        opp: 0, blocked: 0,              // grounded surfVy<thr: fired vs speed-gated
        blockedSpeed: [], blockedVy: [], blockedDeep: 0, // gate anatomy
        bandEp: 0, bandStolen: 0, bandStolenVy: [], // hair anatomy
        speedCensus: [],                 // grounded speed samples (every 10th tick)
        grounded: 0,
        maxAir: 0,
        inBand: false, bandTicks: 0, bandMinVy: 0, bandMaxVy: 0,
    }))
    let tick = 0
    const prevAir = gs.crafts.map(() => false)
    while (tick < 240 * 60 && !gs.crafts.every((c) => c.finished)) {
        step(gs, autoPad(gs))
        tick++
        gs.crafts.forEach((c, i) => {
            const t = T[i]
            if (c.airborne && !prevAir[i]) {
                t.launches++
                t.launchVy.push(c.vy)
                t.firedSpeed.push(c.speed)
                t.airT = 0
                t.inBand = false // a launch ends any band episode (it went deep)
            } else if (!c.airborne && prevAir[i]) {
                t.air.push(t.airT)
                t.maxAir = Math.max(t.maxAir, t.airT)
            }
            if (c.airborne) {
                t.airT += 1 / 60
            } else {
                t.grounded++
                if (c.vy < thr) {
                    t.opp++
                    if (c.speed > SPEED_GATE) {
                        // fired territory — census where launches actually happen
                    } else {
                        t.blocked++
                        t.blockedSpeed.push(c.speed)
                        t.blockedVy.push(Math.max(0, c.vy * 0.85 + c.speed * 0.18))
                        if (c.vy < thr * 1.5) t.blockedDeep++ // deep face the gate eats
                    }
                    t.inBand = false // below threshold: the episode (if any) ended
                } else if (c.vy < -1.90) {
                    // the band: sunny would fire here, this bay's threshold doesn't.
                    // Episode-based: a face crossing the band downward and going
                    // deep fires anyway — only a band episode that ENDS without a
                    // launch (face reversed inside the band) is the hair's steal.
                    if (!t.inBand) { t.inBand = true; t.bandEp++; t.bandTicks = 0; t.bandMinVy = c.vy; t.bandMaxVy = c.vy }
                    t.bandTicks++
                    t.bandMinVy = Math.min(t.bandMinVy, c.vy)
                    t.bandMaxVy = Math.max(t.bandMaxVy, c.vy)
                } else if (t.inBand) {
                    // left the band WITHOUT launching: the face reversed in the
                    // band — the sunny threshold would have fired it at entry.
                    t.inBand = false
                    t.bandStolen++
                    // counterfactual: the launch fires at band ENTRY (surfVy just
                    // under -1.90); bandMaxVy is the shallowest in-band sample.
                    const vyEntry = Math.max(0, t.bandMaxVy * 0.85 + c.speed * 0.18)
                    t.bandStolenVy.push(vyEntry)
                }
                if (tick % 10 === 0) t.speedCensus.push(c.speed)
            }
            prevAir[i] = c.airborne
        })
    }
    const hero = gs.crafts[0]
    const heroWin = hero.finished && gs.crafts.every((c) => c.id === 0 || !c.finished || c.finishT >= hero.finishT)
    rows.push({
        seed, bay, heroWin,
        launches: T.map((t) => t.launches),
        airMean: T.map((t) => (t.air.length ? t.air.reduce((a, b) => a + b, 0) / t.air.length : 0)),
        maxAir: T.map((t) => t.maxAir),
        launchVy: T.flatMap((t) => t.launchVy),
        firedSpeed: T.flatMap((t) => t.firedSpeed),
        opp: T.map((t) => t.opp),
        blocked: T.map((t) => t.blocked),
        blockedSpeed: T.flatMap((t) => t.blockedSpeed),
        blockedVy: T.flatMap((t) => t.blockedVy),
        blockedDeep: T.map((t) => t.blockedDeep),
        bandEp: T.map((t) => t.bandEp),
        bandStolen: T.map((t) => t.bandStolen),
        bandStolenVy: T.flatMap((t) => t.bandStolenVy),
        speedCensus: T.flatMap((t) => t.speedCensus),
        grounded: T.map((t) => t.grounded),
    })
}

// ---- report ----------------------------------------------------------------
const byBay = {}
for (const bay of BAYS) byBay[bay] = rows.filter((r) => r.bay === bay)
const sum = (a) => a.reduce((x, y) => x + y, 0)
const mean = (a) => (a.length ? sum(a) / a.length : 0)
const bucket = (a, edges) => edges.slice(0, -1).map((lo, i) => ({ lo, hi: edges[i + 1], n: a.filter((x) => x >= lo && x < edges[i + 1]).length }))

console.log(`probe21 — the launch-threshold family, 12 seeds × 2 bays (autoPad field)`)
console.log(`flip band: ${FLIP_T.toFixed(3)} s (FLIP_BAND/FLIP_RATE); flat-water vy floor for it: ${VY_FLIP.toFixed(2)} m/s\n`)
for (const bay of BAYS) {
    const rs = byBay[bay]
    const allLaunch = rs.flatMap((r) => r.launches)
    const allAir = rs.flatMap((r) => r.airMean).filter((x) => x > 0)
    const allVy = rs.flatMap((r) => r.launchVy)
    const allFired = rs.flatMap((r) => r.firedSpeed)
    const allOpp = rs.flatMap((r) => r.opp)
    const allBlocked = rs.flatMap((r) => r.blocked)
    const allBlockSpd = rs.flatMap((r) => r.blockedSpeed)
    const allBlockVy = rs.flatMap((r) => r.blockedVy)
    const allDeep = rs.flatMap((r) => r.blockedDeep)
    const allBand = rs.flatMap((r) => r.bandEp)
    const allStolen = rs.flatMap((r) => r.bandStolen)
    const allStolenVy = rs.flatMap((r) => r.bandStolenVy)
    const allCensus = rs.flatMap((r) => r.speedCensus)
    const allGrounded = rs.flatMap((r) => r.grounded)
    console.log(`== ${bay.toUpperCase()} ==`)
    console.log(`  launches/race/craft: mean ${mean(allLaunch).toFixed(2)}  air mean ${mean(allAir).toFixed(2)}s  max ${Math.max(...allAir).toFixed(2)}s`)
    const flipFrac = allAir.filter((x) => x >= FLIP_T).length / Math.max(1, allAir.length)
    const realFrac = allAir.filter((x) => x >= 0.3).length / Math.max(1, allAir.length)
    console.log(`  real air (>=0.3 s): ${(realFrac * 100).toFixed(1)}%   flip-capable (>=${FLIP_T.toFixed(3)} s): ${(flipFrac * 100).toFixed(1)}%`)
    console.log(`  launch vy: mean ${mean(allVy).toFixed(2)}  max ${Math.max(...allVy).toFixed(2)}   fired speed: mean ${mean(allFired).toFixed(2)}  min ${Math.min(...allFired).toFixed(2)}`)
    console.log(`  GATE: ${sum(allBlocked)} of ${sum(allOpp)} opportunities blocked (${(sum(allBlocked) / Math.max(1, sum(allOpp)) * 100).toFixed(1)}%)`)
    const spdB = bucket(allBlockSpd, [0, 3, 4.5, 6, 7.51])
    console.log(`    blocked speed: ${spdB.map((b) => `${b.lo}-${b.hi}:${b.n}`).join('  ')}`)
    const vyB = bucket(allBlockVy, [0, 0.1, 0.3, 0.517, 99])
    console.log(`    blocked counterfactual vy: ${vyB.map((b) => `${b.lo}-${b.hi === 99 ? 'inf' : b.hi}:${b.n}`).join('  ')}`)
    const steal = allBlockVy.filter((v) => v >= 0.3).length
    console.log(`    deep faces eaten (surfVy < 1.5×thr): ${sum(allDeep)} of ${sum(allBlocked)} blocked (${(sum(allDeep) / Math.max(1, sum(allBlocked)) * 100).toFixed(1)}%)`)
    console.log(`    stolen REAL air (counterfactual vy >= 0.3): ${steal} (${(steal / Math.max(1, allBlockVy.length) * 100).toFixed(1)}% of blocked)`)
    console.log(`  HAIR: band [${THR[bay].toFixed(2)}, -1.90) episodes: ${sum(allBand)}, of which STOLEN (face reversed inside the band, no launch): ${sum(allStolen)}`)
    if (allStolenVy.length) {
        const real = allStolenVy.filter((v) => v >= 0.3).length
        const flip = allStolenVy.filter((v) => v >= 2.53).length
        console.log(`    stolen counterfactual vy: mean ${mean(allStolenVy).toFixed(2)}  max ${Math.max(...allStolenVy).toFixed(2)}  real-air (>=0.3): ${real} (${(real / allStolenVy.length * 100).toFixed(1)}%)  flip-floor (>=2.53): ${flip}`)
    }
    const sorted = allCensus.slice().sort((a, b) => a - b)
    const pct = (p) => sorted[Math.floor(p * (sorted.length - 1))]
    console.log(`  grounded speed census: p25 ${pct(0.25).toFixed(2)}  p50 ${pct(0.5).toFixed(2)}  p75 ${pct(0.75).toFixed(2)}  p90 ${pct(0.9).toFixed(2)}  max ${sorted[sorted.length - 1].toFixed(2)}`)
    console.log(`    share of grounded ticks under the gate: ${(allCensus.filter((s) => s <= SPEED_GATE).length / allCensus.length * 100).toFixed(1)}%`)
    console.log(`  hero wins: ${rs.filter((r) => r.heroWin).length}/${rs.length}`)
    console.log('')
}

const losses = rows.filter((r) => !r.heroWin).map((r) => `${r.bay}#${r.seed}`)
console.log(`hero-loss seeds: ${losses.length ? losses.join(', ') : 'none'}`)
const nCraft = 3
const perRace = (bay) => sum(byBay[bay].flatMap((r) => r.launches)) / (byBay[bay].length * nCraft)
const ratio = perRace('storm') / perRace('sunny')
console.log(`VERDICT weather law: launches/race/craft — sunny ${perRace('sunny').toFixed(2)} vs storm ${perRace('storm').toFixed(2)} (ratio ${ratio.toFixed(2)}, pin floor 1.5)`)
const stormVyMax = Math.max(...byBay.storm.flatMap((r) => r.launchVy))
console.log(`VERDICT storm budget: max launch vy ${stormVyMax.toFixed(2)} vs the ${VY_FLIP.toFixed(2)} m/s flat-water flip floor — gap ${(VY_FLIP - stormVyMax).toFixed(2)} m/s`)
const blockSteal = byBay.storm.flatMap((r) => r.blockedVy).filter((v) => v >= 0.3).length + byBay.sunny.flatMap((r) => r.blockedVy).filter((v) => v >= 0.3).length
const blockAll = byBay.storm.flatMap((r) => r.blockedVy).length + byBay.sunny.flatMap((r) => r.blockedVy).length
console.log(`VERDICT gate: ${blockSteal} of ${blockAll} blocked opportunities carry a real-air counterfactual (>=0.3 m/s) across both bays`)
