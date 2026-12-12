// probe22.mjs — rung 21 outcome sweep: the launch-threshold family (#6168).
//
// probe21 (anatomy) measured the disease: the inferred storm hair
// (LAUNCH_VY_STORM -2.35 vs LAUNCH_VY -1.90) steals 562 of 1758 band
// episodes, 70.3% of the stolen carry a real-air counterfactual (mean vy
// 0.58, max 1.45) — and the 7.5 speed gate is STRUCTURALLY benign (0 of
// 4379 blocked opportunities carry a real-air counterfactual:
// surfVy < -1.90 && speed <= 7.5 => max(0, surfVy*0.85 + speed*0.18)
// <= max(0, -1.615 + 1.35) = 0 — the gate only ever blocks level skips).
//
// This probe measures the OUTCOME of the cure candidate under the same
// protocol as the rung-20 pins, so the pin brackets can be set between the
// baseline and the cure instead of inferred:
//   A) the 6-seed pin protocol (win-pin seeds 7/42/99/1234 + disease seeds
//      6168/424242) × 2 bays — launches/race/craft, real-air %, flip %,
//      down-throw %, ratio, and the hero win/loss per seed;
//   B) the 12-seed anatomy protocol — hero wins per seed, storm real-air.
// Pure outcome reads: no THR mirror, no counterfactuals (probe21 owns those).
// Run once on the baseline sim, once on the cured sim; the delta is the rung.
import { makeGame, step, autoPad, FLIP_BAND, G } from '../src/games/TidalRush/sim.js'

const PIN_SEEDS = [7, 42, 99, 1234, 6168, 424242]
const ANAT_SEEDS = [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed]
const BAYS = ['sunny', 'storm']
const FLIP_T = FLIP_BAND / 11.0 // 0.5166 s — the flip band (FLIP_RATE mirrors sim.js)

const run = (seed, bay) => {
    const gs = makeGame(seed, bay)
    const T = gs.crafts.map(() => ({ launches: 0, air: [], vy: [], airT: 0 }))
    const prevAir = gs.crafts.map(() => false)
    let tick = 0
    while (tick < 240 * 60 && !gs.crafts.every((c) => c.finished)) {
        step(gs, autoPad(gs)); tick++
        gs.crafts.forEach((c, i) => {
            const t = T[i]
            if (c.airborne && !prevAir[i]) { t.launches++; t.vy.push(c.vy); t.airT = 0 }
            else if (!c.airborne && prevAir[i]) { t.air.push(t.airT) }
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
    }
}

const report = (tag, seeds) => {
    const S = {}
    for (const bay of BAYS) S[bay] = { launches: 0, air: [], vy: [], wins: 0, losses: [] }
    for (const seed of seeds) for (const bay of BAYS) {
        const r = run(seed, bay)
        S[bay].launches += r.launches.reduce((a, b) => a + b, 0)
        S[bay].air.push(...r.air)
        S[bay].vy.push(...r.vy)
        if (r.heroWin) S[bay].wins++; else S[bay].losses.push(`${bay}#${seed}`)
    }
    const frac = (a, f) => (a.length ? a.filter(f).length / a.length : 0)
    const perCraft = (bay) => S[bay].launches / (seeds.length * 3)
    console.log(`--- ${tag}: ${seeds.length} seeds × 2 bays ---`)
    for (const bay of BAYS) {
        console.log(`  ${bay}: launches/race/craft ${perCraft(bay).toFixed(1)}  real-air ${(frac(S[bay].air, (x) => x >= 0.3) * 100).toFixed(1)}% (${S[bay].air.filter((x) => x >= 0.3).length}/${S[bay].air.length})  flip ${(frac(S[bay].air, (x) => x >= FLIP_T) * 100).toFixed(1)}%  down-throws ${(frac(S[bay].vy, (v) => v < 0) * 100).toFixed(1)}%  hero ${S[bay].wins}/${seeds.length}`)
    }
    console.log(`  ratio storm/sunny ${(perCraft('storm') / perCraft('sunny')).toFixed(2)}`)
    console.log(`  hero losses: ${[...S.sunny.losses, ...S.storm.losses].join(', ') || 'none'}`)
    console.log('')
}

console.log(`probe22 — rung 21 outcome sweep (flip band ${FLIP_T.toFixed(3)} s, G ${G})\n`)
report('A: pin protocol', PIN_SEEDS)
report('B: anatomy protocol', ANAT_SEEDS)