// probe-tidal-launch-timing.mjs — the launch-timing sampler (chain #6168, launch rung).
//
// THE DISEASE (flagged at rung 23, close 2026-12-12): the storm launch floor is
// the thinnest pin on the board. Rung 21 set "storm launches >=140 per race per
// craft" to separate the retired storm hair (114.4) from the one-law cure
// (166.2). Rung 23's handstand window (HAND_STEP 0.5 -> 0.4, the largest 0.1
// step that fits the air ceiling) legitimately thinned the census 147.6 ->
// 144.4 — margin 4.4 — and no sampler existed to say WHERE the launches come
// from or where they went. `probe-tidal-launch-timing.mjs` never existed until
// this rung; this file is it.
//
// RUNG 25 (close 2026-12-12): the sampler earned its keep — it showed the
// count floor pinned a PROXY: 43.6% of storm launches were vy===0 level skips,
// and real airs per race per craft were CONSTANT (37-41) across the whole
// launch-law family. The cure (shortfall-capped deficit, sim.js rung-25 law)
// drove skip share to 0% while the count settled at 114.2 — the count floor
// read the cure as red. The pins were retargeted (tidalcheck: rung 21 counts
// REAL airs >=30, rung 24 caps the skip share <=0.10) and this sampler's
// criteria lines follow. The launch law is SATURATED: gate, coefficient, kick,
// plain-deficit and cap25 families all measured and rejected — see the rung-25
// README section before measuring another kicker.
//
// WHAT IT MEASURES (observational — the sampler is the measuring stick, never
// the patch; candidates are evaluated live-sweep style, probe23/24 discipline:
// edit the sim constant, run this, keep the winner that holds EVERY pin):
//
//   - launches per race per craft, per protocol × bay, with the REAL-AIR margin
//     against the rung-21 floor (30 real airs >=0.3 s per race per craft) —
//     the numbers the retargeted pins read;
//   - per-seed census (storm): the thinnest seed is where the margin lives;
//   - launch anatomy: airT distribution (tail vs the flip band 0.517 s and the
//     rung-23 full-charge window 1.364 s), vy at launch, speed at launch, pop;
//   - SKIP share: launches whose carry-off floored to exactly 0 (vy === 0 — a
//     level skip, not real air; the rung-20 floor's honest residue under the
//     7.5 speed gate);
//   - REAL-AIR / FLIP / FULL-WINDOW shares (the rung-20/22/23 pin metrics,
//     counted with the pins' own airT protocol — launch tick in, landing tick
//     out);
//   - launch TIMING across the race: rate by race third and by lap — clustered
//     launches mean the margin rides one kicker; spread means the sea itself;
//   - the storm/sunny ratio (rung 20: >=1.5) and the liveness floor (>=40,
//     no zero-launch races);
//   - hero wins per protocol × bay (the sweep criterion: 6/6 + 12/12).
//
// PROTOCOLS (hand-copied from the pins they serve):
//   A: pin protocol — seeds [7, 42, 99, 1234, 6168, 424242] (win-pin seeds +
//      disease seeds), BOTH bays. Serves rung 20 + rung 21.
//   B: anatomy protocol — 12 seeds, BOTH bays. Serves rung 22 + rung 23.
//
// Usage: node scripts/probe-tidal-launch-timing.mjs [--json <path>]
import { makeGame, step, autoPad, FLIP_BAND } from '../src/games/TidalRush/sim.js'

const PIN_SEEDS = [7, 42, 99, 1234, 6168, 424242]
const ANAT_SEEDS = [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed]
const BAYS = ['sunny', 'storm']
const DT = 1 / 60
const REAL_FLOOR = 30                                // rung 21 (retargeted, rung 25): real airs >=0.3 s per race per craft
const SKIP_CAP = 0.10                                // rung 24 (retargeted, rung 25): level-skip (vy===0) share ceiling
const FLIP_T = FLIP_BAND / 11.0                    // 0.5166 s — FLIP_RATE mirrors sim.js
const FULL_T = 1.15 / 7.0 + 3 * 0.4                // 1.364 s — rung 23 full-charge window
const REAL_T = 0.3                                 // rung 20: real-air threshold
const RACE_TICKS = 240 * 60

const run = (seed, bay) => {
    const gs = makeGame(seed, bay)
    const launches = gs.crafts.map(() => [])
    const live = gs.crafts.map(() => null)
    const wasAir = gs.crafts.map(() => false)
    let tick = 0
    while (tick < RACE_TICKS && !gs.crafts.every((c) => c.finished)) {
        step(gs, autoPad(gs)); tick++
        gs.crafts.forEach((c, i) => {
            // the pins' airT protocol: launch tick counted, landing tick not
            if (!wasAir[i] && c.airborne) {
                live[i] = { craft: i, t: tick * DT, lap: c.lap, vy: c.vy, speed: c.speed, pop: c.pop, airT: 0 }
                launches[i].push(live[i])
            } else if (wasAir[i] && !c.airborne) {
                live[i] = null
            }
            if (c.airborne && live[i]) live[i].airT += DT
            wasAir[i] = c.airborne
        })
    }
    const heroWin = gs.crafts[0].finished && gs.crafts.every((c) => c.id === 0 || !c.finished || c.finishT >= gs.crafts[0].finishT)
    for (const L of launches.flat()) L.dur = gs.t // timing buckets normalize per race
    return { launches: launches.flat(), perCraft: launches.map((L) => L.length), heroWin, raceT: gs.t }
}

const census = (launches) => {
    const n = launches.length
    if (n === 0) return { n: 0, skip: 0, real: 0, flip: 0, full: 0, medAir: 0, p90Air: 0, maxAir: 0, medVy: 0, medSpeed: 0, fullN: 0 }
    const airT = launches.map((l) => l.airT).sort((a, b) => a - b)
    const q = (f) => airT[Math.min(airT.length - 1, Math.floor(f * airT.length))]
    const med = (xs) => xs.slice().sort((a, b) => a - b)[Math.floor(n / 2)]
    const fullN = launches.filter((l) => l.airT >= FULL_T).length
    return {
        n,
        skip: launches.filter((l) => l.vy === 0).length / n,
        real: launches.filter((l) => l.airT >= REAL_T).length / n,
        flip: launches.filter((l) => l.airT >= FLIP_T).length / n,
        full: fullN / n, fullN,
        medAir: q(0.5), p90Air: q(0.9), maxAir: airT[airT.length - 1],
        medVy: med(launches.map((l) => l.vy)),
        medSpeed: med(launches.map((l) => l.speed)),
    }
}

const report = (tag, seeds) => {
    const out = {}
    console.log(`--- ${tag}: ${seeds.length} seeds × 2 bays ---`)
    for (const bay of BAYS) {
        const all = []
        const perSeed = []
        const perCraftTotals = [0, 0, 0]
        let wins = 0, zeroRaces = 0
        for (const seed of seeds) {
            const r = run(seed, bay)
            all.push(...r.launches)
            r.perCraft.forEach((n, i) => { perCraftTotals[i] += n })
            perSeed.push({ seed, perCraft: r.perCraft.reduce((a, b) => a + b, 0) / 3, wins: r.heroWin, raceT: r.raceT })
            if (r.heroWin) wins++
            if (r.perCraft.every((x) => x === 0)) zeroRaces++
        }
        const perRaceCraft = all.length / (seeds.length * 3)
        const c = census(all)
        out[bay] = { perRaceCraft, wins, zeroRaces, census: c, perSeed, perCraftTotals: perCraftTotals.map((n) => n / seeds.length) }
        console.log(`  ${bay}: launches/race/craft ${perRaceCraft.toFixed(1)}  hero ${wins}/${seeds.length}${zeroRaces ? `  ZERO-LAUNCH RACES ${zeroRaces}` : ''}`)
        console.log(`    per craft (hero, r1, r2): ${perCraftTotals.map((n) => (n / seeds.length).toFixed(1)).join(' / ')}`)
        if (bay === 'storm') {
            const realPerCraft = perRaceCraft * c.real
            const margin = realPerCraft - REAL_FLOOR
            // THIN is a pin-protocol alarm (the rung-21 pin reads A only); B is
            // diagnostic and its thinner seeds are the census, not a violation.
            const thin = tag.startsWith('A') && margin < 8
            console.log(`    real-air margin vs floor ${REAL_FLOOR}: ${realPerCraft.toFixed(1)} (${margin >= 0 ? '+' : ''}${margin.toFixed(1)})${thin ? '  <<< THIN' : ''}  skip ${(c.skip * 100).toFixed(1)}% (cap ${SKIP_CAP * 100}%)`)
            console.log(`    per seed: ${perSeed.map((s) => `${s.seed}:${s.perCraft.toFixed(0)}`).join(' ')}`)
        }
        console.log(`    anatomy: skip(vy=0) ${(c.skip * 100).toFixed(1)}%  real>=0.3s ${(c.real * 100).toFixed(1)}%  flip>=${FLIP_T.toFixed(2)}s ${(c.flip * 100).toFixed(1)}%  full>=${FULL_T.toFixed(3)}s ${(c.full * 100).toFixed(1)}% (${c.fullN} airs)`)
        console.log(`    air tail: med ${c.medAir.toFixed(2)}s  p90 ${c.p90Air.toFixed(2)}s  max ${c.maxAir.toFixed(2)}s   launch vy med ${c.medVy.toFixed(2)}  speed med ${c.medSpeed.toFixed(1)}`)
        // timing: launches by race third (normalized to each race's OWN length)
        // and by lap — clustered vs spread. A seeded desert shows as a thin
        // seed above, not here: this is WHERE in a race air happens.
        const total = all.length
        if (total > 0) {
            const thirds = [0, 0, 0]
            const laps = {}
            for (const l of all) {
                // launch.t is seconds into the race; the race length differs
                // per seed — bucket against the seed's own finish time
                const dur = l.dur || 240
                thirds[Math.min(2, Math.floor((l.t / dur) * 3))]++
                laps[l.lap] = (laps[l.lap] || 0) + 1
            }
            console.log(`    timing: thirds [${thirds.map((x) => ((x / total) * 100).toFixed(0) + '%').join(' ')}]  laps ${Object.entries(laps).map(([k, v]) => `L${k}:${((v / total) * 100).toFixed(0)}%`).join(' ')}`)
        }
        console.log('')
    }
    return out
}

const jsonIdx = process.argv.indexOf('--json')
const jsonPath = jsonIdx >= 0 ? process.argv[jsonIdx + 1] : null

console.log(`probe-tidal-launch-timing — launch census (real-air floor ${REAL_FLOOR}, skip cap ${SKIP_CAP * 100}%, flip band ${FLIP_T.toFixed(3)} s, full-charge window ${FULL_T.toFixed(3)} s)\n`)
const reportA = report('A: pin protocol', PIN_SEEDS)
const reportB = report('B: anatomy protocol', ANAT_SEEDS)

// the sweep verdict lines — every number a candidate must hold
const ratio = reportA.storm.perRaceCraft / reportA.sunny.perRaceCraft
const realA = reportA.storm.perRaceCraft * reportA.storm.census.real
const realB = reportB.storm.perRaceCraft * reportB.storm.census.real
console.log(`SWEEP CRITERIA (storm): pin real-air ${realA.toFixed(1)}/race/craft (floor ${REAL_FLOOR}, margin ${(realA - REAL_FLOOR).toFixed(1)})  skip ${(reportA.storm.census.skip * 100).toFixed(1)}% (<=${SKIP_CAP * 100})  ratio ${ratio.toFixed(2)} (>=1.5)`)
console.log(`                   realAbs ${realB.toFixed(1)}  anatomy flip ${(reportB.storm.census.flip * 100).toFixed(1)}% (>=16)  full ${reportB.storm.census.fullN} airs (>=1)  hero A ${reportA.storm.wins}/6 B ${reportB.storm.wins}/12  sunny hero A ${reportA.sunny.wins}/6 B ${reportB.sunny.wins}/12`)

if (jsonPath) {
    const { writeFileSync } = await import('node:fs')
    writeFileSync(jsonPath, JSON.stringify({ A: reportA, B: reportB }, null, 2))
    console.log(`\njson: ${jsonPath}`)
}