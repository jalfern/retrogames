// probe24.mjs — rung 22 outcome sweep: the crest-kick bonus (#6168).
//
// probe23 (anatomy) measured the disease and found the window: the storm
// flip gap is STRUCTURAL (rung 21 record) — max storm launch vy 1.40 vs the
// 2.53 m/s flat-water flip floor, and the strong tail (speed above the storm
// p75 knee) is where the deficit lives. The candidate shape keeps rung 20's
// pinned floor BYTE-IDENTICAL and rides an additive crest-kick bonus on top:
//     vy = max(0, surfVy*0.85 + speed*0.18) + max(0, speed - K) * B
// Counterfactual reads (probe23) find the window; THIS probe is the verdict —
// the cure goes into sim.js and the whole census re-rolls with landing timing
// (the rung-20 lesson: floor 0.5 looked fine counterfactually and lost the
// storm win-pin on the re-sim).
//
// Reads (probe22's protocol, extended with the trick the cure is FOR):
//   A) the 6-seed pin protocol (win-pin seeds 7/42/99/1234 + disease seeds
//      6168/424242) × 2 bays — launches/race/craft, real-air %, flip-capable
//      air %, LANDED flips per race (lastLand === 'flip' on the landing
//      transition — rivals arm tricks, autoPad never brakes, so landed flips
//      are the CPU crop), down-throws, ratio, hero win/loss per seed;
//   B) the 12-seed anatomy protocol — same reads, hero wins per seed.
// Run once on the baseline sim, once per cured sim; the delta is the rung.
import { makeGame, step, autoPad, FLIP_BAND, G } from '../src/games/TidalRush/sim.js'

const PIN_SEEDS = [7, 42, 99, 1234, 6168, 424242]
const ANAT_SEEDS = [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed]
const BAYS = ['sunny', 'storm']
const FLIP_T = FLIP_BAND / 11.0 // 0.5166 s — FLIP_RATE mirrors sim.js

const run = (seed, bay) => {
    const gs = makeGame(seed, bay)
    const T = gs.crafts.map(() => ({ launches: 0, air: [], vy: [], airT: 0, flips: 0 }))
    const prevAir = gs.crafts.map(() => false)
    let tick = 0
    while (tick < 240 * 60 && !gs.crafts.every((c) => c.finished)) {
        step(gs, autoPad(gs)); tick++
        gs.crafts.forEach((c, i) => {
            const t = T[i]
            if (c.airborne && !prevAir[i]) { t.launches++; t.vy.push(c.vy); t.airT = 0 }
            else if (!c.airborne && prevAir[i]) {
                t.air.push(t.airT)
                if (c.lastLand === 'flip') t.flips++
            }
            if (c.airborne) t.airT += 1 / 60
            prevAir[i] = c.airborne
        })
    }
    const hero = gs.crafts[0]
    const heroWin = hero.finished && gs.crafts.every((c) => c.id === 0 || !c.finished || c.finishT >= hero.finishT)
    return {
        heroWin,
        launches: T.map((t) => t.launches),
        air: T.flatMap((t) => t.air),
        vy: T.flatMap((t) => t.vy),
        flips: T.reduce((a, t) => a + t.flips, 0),
        heroFlips: T[0].flips,
    }
}

const report = (tag, seeds) => {
    const S = {}
    for (const bay of BAYS) S[bay] = { launches: 0, air: [], vy: [], wins: 0, losses: [], flips: 0 }
    for (const seed of seeds) for (const bay of BAYS) {
        const r = run(seed, bay)
        S[bay].launches += r.launches.reduce((a, b) => a + b, 0)
        S[bay].air.push(...r.air)
        S[bay].vy.push(...r.vy)
        S[bay].flips += r.flips
        if (r.heroWin) S[bay].wins++; else S[bay].losses.push(`${bay}#${seed}`)
    }
    const frac = (a, f) => (a.length ? a.filter(f).length / a.length : 0)
    const perCraft = (bay) => S[bay].launches / (seeds.length * 3)
    const races = seeds.length
    console.log(`--- ${tag}: ${seeds.length} seeds × 2 bays ---`)
    for (const bay of BAYS) {
        console.log(`  ${bay}: launches/race/craft ${perCraft(bay).toFixed(1)}  real-air ${(frac(S[bay].air, (x) => x >= 0.3) * 100).toFixed(1)}% (${S[bay].air.filter((x) => x >= 0.3).length}/${S[bay].air.length})  flip-air ${(frac(S[bay].air, (x) => x >= FLIP_T) * 100).toFixed(1)}%  landed-flips/race ${(S[bay].flips / races).toFixed(2)}  maxair ${Math.max(...S[bay].air).toFixed(2)}s  down-throws ${(frac(S[bay].vy, (v) => v < 0) * 100).toFixed(1)}%  hero ${S[bay].wins}/${seeds.length}`)
    }
    console.log(`  ratio storm/sunny ${(perCraft('storm') / perCraft('sunny')).toFixed(2)}`)
    console.log(`  hero losses: ${[...S.sunny.losses, ...S.storm.losses].join(', ') || 'none'}`)
    console.log('')
}

console.log(`probe24 — rung 22 outcome sweep (flip band ${FLIP_T.toFixed(3)} s, G ${G})\n`)
report('A: pin protocol', PIN_SEEDS)
report('B: anatomy protocol', ANAT_SEEDS)