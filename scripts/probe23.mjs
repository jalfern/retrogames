// probe23.mjs — rung 22 anatomy: the storm flip gap (#6168).
//
// Rung 21 closed the threshold family (one LAUNCH_VY = -1.90, both bays) and
// recorded the flip gap as STRUCTURAL: max storm launch vy 1.40 vs the 2.53
// m/s flat-water flip floor (VY_FLIP = FLIP_T*G/2, FLIP_T = FLIP_BAND/FLIP_RATE
// = 0.517 s of brake-alone air to bank a flip). Only the carry-off coefficients
// (rung 20's pinned law) could close it — this probe measures the disease and
// finds the closable window BEFORE anything is touched (the rung-21 record's
// own order of work).
//
// Three reads, all pure state (probe21's protocol: 12 seeds x 2 bays, autoPad
// field, zero rng draws):
//   1. CENSUS — the current law's air budget per bay: launches, launch vy,
//      airT, flip-capable share (airT >= FLIP_T), real-air share (>= 0.3 s),
//      grounded speed census (the knee anchor), and the near-band air histogram
//      (how close storm air gets to the band — the inflation needed).
//   2. GAP ANATOMY — every launch's deficit to VY_FLIP. The raw (surfVy, speed)
//      pair at a FIRED launch is reconstructed exactly from the post-launch vy
//      (vy = max(0, surfVy*0.85 + speed*0.18), speed unchanged by the launch
//      block; floored launches are counted separately — they are the weak tail,
//      irrelevant to a gap about the STRONG tail).
//   3. CANDIDATE WINDOW — for every fired launch's (surfVy, speed), the vy a
//      candidate law would carry:
//        A(k):   vy = max(0, surfVy*0.85 + k*speed)            (uniform bump)
//        C(K,B): vy = max(0, surfVy*0.85 + speed*0.18)
//                + min(CAP, max(0, speed - K) * B)              (crest-kick bonus)
//      The floor stays EXACTLY rung 20's pinned sum in C — the bonus is an
//      additive rider, so the rung-20 hand-copy pin survives byte-identical.
//      COUNTERFACTUAL READS ONLY: the census re-rolls with landing timing (the
//      rung-20 lesson — floor 0.5 looked fine here and lost the storm win-pin
//      on the re-sim). The table FINDS the window; probe24's win-pin sweep is
//      the verdict.
//   4. WIN BRACKET — the 6-seed pin protocol (7/42/99/1234 + 6168/424242) on
//      the CURRENT sim: the bracket the cure must not lose to (probe22's
//      baseline: 6/6 sunny, 6/6 storm, launches 166.2, real-air 24.7%/740,
//      ratio 2.63 — reproduced here as the sanity check).
import { makeGame, step, autoPad, FLIP_BAND, G } from '../src/games/TidalRush/sim.js'

const SEEDS = [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed]
const PIN_SEEDS = [7, 42, 99, 1234, 6168, 424242]
const BAYS = ['sunny', 'storm']
const THR = -1.90                    // rung 21: one threshold, both bays
const SPEED_GATE = 7.5
const K_SPD = 0.18                   // the pinned speed coefficient
const K_SFC = 0.85                   // the pinned surface coefficient
const FLIP_RATE = 11.0               // mirrors sim.js FLIP_RATE (not exported)
const FLIP_T = FLIP_BAND / FLIP_RATE // 0.5166 s of brake-alone air banks a flip
const VY_FLIP = FLIP_T * G / 2       // flat-water floor: vy needed for FLIP_T

// ---- candidate laws (window-finders; the sweep is the verdict) --------------
const CANDS = []
for (const k of [0.20, 0.22, 0.24, 0.26]) {
    CANDS.push({ name: `A k=${k.toFixed(2)}`, base: false, vy: (sv, sp) => Math.max(0, sv * K_SFC + k * sp) })
}
for (const K of [12, 13, 14, 15]) for (const B of [0.2, 0.3, 0.4]) for (const CAP of [0.8, 1.2, Infinity]) {
    const capName = CAP === Infinity ? 'inf' : CAP.toFixed(1)
    CANDS.push({
        name: `C K=${K} B=${B.toFixed(2)} cap=${capName}`, base: true,
        vy: (sv, sp) => Math.max(0, sv * K_SFC + sp * K_SPD) + Math.min(CAP, Math.max(0, sp - K) * B),
    })
}

const rows = [] // one row per seed x bay

for (const seed of SEEDS) for (const bay of BAYS) {
    const gs = makeGame(seed, bay)
    const T = gs.crafts.map(() => ({
        launches: 0, air: [], launchVy: [], firedSpeed: [], floored: 0,
        // gap anatomy: reconstructed (surfVy, speed) per fired launch with vy > 0
        pairs: [],            // { sv, sp, vy }
        speedCensus: [],      // grounded speed samples (every 10th tick)
        grounded: 0,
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
                t.launches++
                t.launchVy.push(c.vy)
                t.firedSpeed.push(c.speed)
                t.airT = 0
                if (c.vy <= 0) t.floored++
                else {
                    // exact reconstruction: vy = max(0, sv*0.85 + sp*0.18), vy > 0
                    const sv = (c.vy - c.speed * K_SPD) / K_SFC
                    t.pairs.push({ sv, sp: c.speed, vy: c.vy })
                }
            } else if (!c.airborne && prevAir[i]) {
                t.air.push(t.airT)
                t.maxAir = Math.max(t.maxAir, t.airT)
            }
            if (c.airborne) {
                t.airT += 1 / 60
            } else {
                t.grounded++
                if (tick % 10 === 0) t.speedCensus.push(c.speed)
            }
            prevAir[i] = c.airborne
        })
    }
    const hero = gs.crafts[0]
    const heroWin = hero.finished && gs.crafts.every((c) => c.id === 0 || !c.finished || c.finishT >= hero.finishT)
    rows.push({ seed, bay, heroWin, tick, ...Object.fromEntries(T.map((t, i) => [`c${i}`, t])) })
}

// ---- report ------------------------------------------------------------------
const sum = (a) => a.reduce((x, y) => x + y, 0)
const mean = (a) => (a.length ? sum(a) / a.length : 0)
const pct = (sorted, p) => sorted[Math.floor(p * (sorted.length - 1))]
const fmt = (x) => x.toFixed(2)

console.log(`probe23 — the storm flip gap, 12 seeds x 2 bays (autoPad field, current law)`)
console.log(`flip band: ${FLIP_T.toFixed(3)} s; flat-water vy floor: ${VY_FLIP.toFixed(2)} m/s; gap to close on the STRONG tail\n`)

for (const bay of BAYS) {
    const rs = rows.filter((r) => r.bay === bay)
    const allLaunch = rs.flatMap((r) => [r.c0.launches, r.c1.launches, r.c2.launches])
    const allAir = rs.flatMap((r) => [r.c0, r.c1, r.c2].flatMap((t) => t.air))
    const allVy = rs.flatMap((r) => [r.c0, r.c1, r.c2].flatMap((t) => t.launchVy))
    const allPairs = rs.flatMap((r) => [r.c0, r.c1, r.c2].flatMap((t) => t.pairs))
    const allCensus = rs.flatMap((r) => [r.c0, r.c1, r.c2].flatMap((t) => t.speedCensus))
    const floored = rs.flatMap((r) => [r.c0, r.c1, r.c2].map((t) => t.floored))
    console.log(`== ${bay.toUpperCase()} ==`)
    console.log(`  launches/race/craft: ${fmt(mean(allLaunch))}   air mean ${fmt(mean(allAir))}s  max ${fmt(Math.max(...allAir))}s`)
    const flipFrac = allAir.filter((x) => x >= FLIP_T).length / Math.max(1, allAir.length)
    const realFrac = allAir.filter((x) => x >= 0.3).length / Math.max(1, allAir.length)
    console.log(`  real air (>=0.3 s): ${(realFrac * 100).toFixed(1)}%   flip-capable (>=${FLIP_T.toFixed(3)} s): ${(flipFrac * 100).toFixed(1)}%`)
    const sortedVy = allVy.slice().sort((a, b) => a - b)
    console.log(`  launch vy: mean ${fmt(mean(allVy))}  p90 ${fmt(pct(sortedVy, 0.9))}  max ${fmt(sortedVy[sortedVy.length - 1])}   floored launches: ${sum(floored)}`)
    const sortedSpd = allCensus.slice().sort((a, b) => a - b)
    console.log(`  grounded speed census: p50 ${fmt(pct(sortedSpd, 0.5))}  p75 ${fmt(pct(sortedSpd, 0.75))}  p90 ${fmt(pct(sortedSpd, 0.9))}  max ${fmt(sortedSpd[sortedSpd.length - 1])}`)
    // gap anatomy on the strong tail (vy > 0 launches, exact (surfVy, speed))
    const deficits = allPairs.map((p) => VY_FLIP - p.vy)
    const nearBand = allAir.filter((x) => x >= FLIP_T - 0.12 && x < FLIP_T).length
    console.log(`  gap: fired-launch deficit to floor: mean ${fmt(mean(deficits))}  min ${fmt(Math.min(...deficits))}  within 0.5: ${deficits.filter((d) => d <= 0.5).length}/${deficits.length}  within 1.0: ${deficits.filter((d) => d <= 1.0).length}`)
    console.log(`  near-band air [${fmt(FLIP_T - 0.12)}, ${fmt(FLIP_T)}): ${nearBand} episodes (the inflation needed is small if this is fat)`)
    // what the top launches look like: fastest fired speeds
    const firedSpd = rs.flatMap((r) => [r.c0, r.c1, r.c2].flatMap((t) => t.launchVy)).length
    const topPairs = allPairs.slice().sort((a, b) => b.vy - a.vy).slice(0, 5)
    console.log(`  top-5 launches: ${topPairs.map((p) => `vy ${fmt(p.vy)} @sp ${fmt(p.sp)} sv ${fmt(p.sv)}`).join('  |  ')}`)
    console.log('')
}

// ---- candidate window (pure reads on the reconstructed pairs) ----------------
console.log(`== CANDIDATE WINDOW (counterfactual reads — the sweep is the verdict) ==`)
console.log(`baseline: vy = max(0, sv*0.85 + sp*0.18). C keeps that floor EXACT (rung-20 pin) + a capped crest-kick bonus above the knee.`)
for (const bay of BAYS) {
    const rs = rows.filter((r) => r.bay === bay)
    const pairs = rs.flatMap((r) => [r.c0, r.c1, r.c2].flatMap((t) => t.pairs))
    if (!pairs.length) continue
    const baseFlip = pairs.filter((p) => p.vy >= VY_FLIP).length
    const baseReal = pairs.filter((p) => p.vy >= 0.3).length
    console.log(`\n-- ${bay}: ${pairs.length} strong-tail launches (vy>0); baseline flip-capable ${baseFlip}, real-air ${baseReal} (${(baseReal / pairs.length * 100).toFixed(1)}%)`)
    const hdr = ['candidate', 'flipPot', 'realAir%', 'meanVy', 'maxVy', 'infl%']
    console.log(`   ${hdr[0].padEnd(22)}${hdr[1].padStart(8)}${hdr[2].padStart(9)}${hdr[3].padStart(8)}${hdr[4].padStart(7)}${hdr[5].padStart(7)}`)
    for (const cand of CANDS) {
        const vys = pairs.map((p) => cand.vy(p.sv, p.sp))
        const flip = vys.filter((v) => v >= VY_FLIP).length
        const real = vys.filter((v) => v >= 0.3).length
        const infl = vys.filter((v, i) => v >= 0.3 && pairs[i].vy < 0.3).length
        console.log(`   ${cand.name.padEnd(22)}${String(flip).padStart(8)}${(real / pairs.length * 100).toFixed(1).padStart(9)}${fmt(mean(vys)).padStart(8)}${fmt(Math.max(...vys)).padStart(7)}${String(infl).padStart(7)}`)
    }
}

// ---- win bracket (6-seed pin protocol, current sim) --------------------------
console.log(`\n== WIN BRACKET (6-seed pin protocol, CURRENT sim — the bracket the cure must not lose to) ==`)
const pinRows = rows.filter((r) => PIN_SEEDS.includes(r.seed))
for (const bay of BAYS) {
    const rs = pinRows.filter((r) => r.bay === bay)
    const wins = rs.filter((r) => r.heroWin).length
    const launches = sum(rs.flatMap((r) => [r.c0.launches, r.c1.launches, r.c2.launches]))
    const perCraft = launches / (rs.length * 3)
    const air = rs.flatMap((r) => [r.c0, r.c1, r.c2].flatMap((t) => t.air))
    const real = air.filter((x) => x >= 0.3).length
    const flip = air.filter((x) => x >= FLIP_T).length
    console.log(`  ${bay}: hero ${wins}/${rs.length}   launches/race/craft ${fmt(perCraft)}   real-air ${(real / air.length * 100).toFixed(1)}% (${real})   flip-capable ${(flip / air.length * 100).toFixed(1)}%`)
    const losses = rs.filter((r) => !r.heroWin).map((r) => r.seed)
    if (losses.length) console.log(`    losses: ${losses.join(', ')}`)
}
const sunnyLaunch = sum(pinRows.filter((r) => r.bay === 'sunny').flatMap((r) => [r.c0.launches, r.c1.launches, r.c2.launches]))
const stormLaunch = sum(pinRows.filter((r) => r.bay === 'storm').flatMap((r) => [r.c0.launches, r.c1.launches, r.c2.launches]))
console.log(`  ratio storm/sunny launches: ${fmt(stormLaunch / Math.max(1, sunnyLaunch))} (pin floor 1.5; probe22 baseline 2.63)`)
