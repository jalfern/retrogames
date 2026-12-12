// probe26.mjs — rung 23 candidate census: the handstand's FULL CHARGE is
// unreachable in any air the game generates.
//
// The disease (read off sim.js, to be measured here):
//   The handstand pays HAND_PAY per HAND_STEP (0.5 s) of inverted hold, to
//   HAND_CAP (3) — and a fully-charged handstand (3/3) banks the same 0.34
//   sprint charge the flip pays (#3281 bullet 4). The commitment cost is
//   HAND_VERT/HAND_RATE (0.164 s nose-down to vertical) + 3 × HAND_STEP
//   (1.5 s inverted) = 1.664 s of committed air. The rung-22 census max air
//   is 1.45 s (storm anatomy) — the hardest commit's payoff is 0.21 s (15%)
//   BEYOND the game's own air ceiling. The pin at tidalcheck §6e proves the
//   law on a FORCED air; in real races nobody — hero or CPU — can ever pay
//   it. discHoldCommit releases the rival's brake once the next chunk is
//   unreachable, so the CPU correctly banks at most 2/3 and never the charge.
//
// Reads (per air, sampled off craft state — rivals are silent in gs.events,
// so the census reads hsPaid/flipAng directly):
//   - air-time and INVERTED-hold distribution (invT = seconds airborne with
//     flipAng past -HAND_VERT; the landing tick's own accrual is unobservable
//     — flipAng resets inside the landing step — so invT carries a one-DT
//     allowance when the hull was still inverted pre-splash; noted, ±0.017 s);
//   - pays actually banked per air (max hsPaid sampled in flight) and the
//     landing trick (lastLand);
//   - COUNTERFACTUAL: an air with invT >= CAP*STEP would have paid 3/3 under
//     that STEP (a LOWER bound — the cured discHoldCommit holds longer, and
//     exits/airs shift second-order; the live sweep is the verdict).
// Candidates: STEP {0.5 (baseline), 0.45, 0.42, 0.40, 0.38} and CAP 2 @ 0.5.
import { makeGame, step, autoPad, FLIP_BAND, G } from '../src/games/TidalRush/sim.js'

const PIN_SEEDS = [7, 42, 99, 1234, 6168, 424242]
const ANAT_SEEDS = [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed]
const BAYS = ['sunny', 'storm']
const DT = 1 / 60
const FLIP_T = FLIP_BAND / 11.0
const HAND_VERT = 1.15
const HAND_RATE = 7.0
const TO_VERT = HAND_VERT / HAND_RATE // 0.1643 s committed before hsT starts
const CAP = 3
const CANDIDATES = [
    { tag: 'baseline STEP 0.50', step: 0.5 },
    { tag: 'STEP 0.45', step: 0.45 },
    { tag: 'STEP 0.42', step: 0.42 },
    { tag: 'STEP 0.40', step: 0.40 },
    { tag: 'STEP 0.38', step: 0.38 },
    { tag: 'CAP 2 @ STEP 0.50', step: 0.5, cap: 2 },
]

const run = (seed, bay) => {
    const gs = makeGame(seed, bay)
    const airs = gs.crafts.map(() => [])
    const live = gs.crafts.map(() => null)
    const prev = gs.crafts.map(() => ({ airborne: false, inv: false, paid: 0 }))
    let tick = 0
    while (tick < 240 * 60 && !gs.crafts.every((c) => c.finished)) {
        const pre = gs.crafts.map((c) => ({ airborne: c.airborne, inv: c.flipAng <= -HAND_VERT, paid: c.hsPaid }))
        step(gs, autoPad(gs))
        gs.crafts.forEach((c, i) => {
            if (!pre[i].airborne && c.airborne) {
                live[i] = { airT: 0, invT: 0, maxPaid: 0, vy: c.vy, lastLand: null }
                airs[i].push(live[i])
            }
            if (c.airborne && live[i]) {
                live[i].airT += DT
                if (c.flipAng <= -HAND_VERT) live[i].invT += DT
                live[i].maxPaid = Math.max(live[i].maxPaid, c.hsPaid)
            }
            if (pre[i].airborne && !c.airborne && live[i]) {
                // the landing step resets flipAng/hsPaid inside itself; the
                // pre-splash sample carries the last observable inverted tick
                if (pre[i].inv) live[i].invT += DT
                live[i].maxPaid = Math.max(live[i].maxPaid, pre[i].paid)
                live[i].lastLand = c.lastLand
                live[i] = null
            }
        })
        tick++
    }
    const heroWin = gs.crafts[0].finished && gs.crafts.every((c) => c.id === 0 || !c.finished || c.finishT >= gs.crafts[0].finishT)
    return { airs: airs.flat(), heroWin }
}

const report = (tag, seeds) => {
    const byBay = {}
    for (const bay of BAYS) byBay[bay] = { airs: [], wins: 0, losses: [], races: 0 }
    for (const seed of seeds) for (const bay of BAYS) {
        const r = run(seed, bay)
        byBay[bay].airs.push(...r.airs)
        byBay[bay].races++
        if (r.heroWin) byBay[bay].wins++
        else byBay[bay].losses.push(`${bay}#${seed}`)
    }
    console.log(`--- ${tag}: ${seeds.length} seeds × 2 bays ---`)
    for (const bay of BAYS) {
        const B = byBay[bay]
        const airs = B.airs
        const invs = airs.map((a) => a.invT).sort((a, b) => b - a)
        const maxAir = Math.max(...airs.map((a) => a.airT))
        const paid = { 0: 0, 1: 0, 2: 0, 3: 0 }
        for (const a of airs) paid[Math.min(3, a.maxPaid)]++
        const hsLands = airs.filter((a) => a.lastLand === 'handstand').length
        const flipLands = airs.filter((a) => a.lastLand === 'flip').length
        console.log(`  ${bay}: airs ${airs.length}  maxair ${maxAir.toFixed(2)}s  invT top5 [${invs.slice(0, 5).map((x) => x.toFixed(2)).join(', ')}]`)
        console.log(`    handstand landings ${hsLands}  flip landings ${flipLands}  pays banked: 0=${paid[0]} 1=${paid[1]} 2=${paid[2]} 3=${paid[3]} (3/3 = the charge)`)
        console.log(`    invT >= flip band ${FLIP_T.toFixed(2)}s: ${airs.filter((a) => a.invT >= FLIP_T).length}   hero ${B.wins}/${B.races}${B.losses.length ? ` losses ${B.losses.join(',')}` : ''}`)
        // The AIR tail — the cure's bracket rides the air ceiling, not the
        // armed airs (arming is #6570's): how many airs of each length exist,
        // against each candidate's committed-air cost TO_VERT + CAP*STEP.
        const airT = airs.map((a) => a.airT)
        console.log(`    airT tail: >=1.664s (3/3@0.50): ${airT.filter((x) => x >= 1.664).length}  >=1.424 (0.42): ${airT.filter((x) => x >= 1.424).length}  >=1.364 (0.40): ${airT.filter((x) => x >= 1.364).length}  >=1.304 (0.38): ${airT.filter((x) => x >= 1.304).length}  >=1.164 (2/3@0.50): ${airT.filter((x) => x >= 1.164).length}  >=1.064 (0.30): ${airT.filter((x) => x >= 1.064).length}`)
        console.log('')
    }
    return byBay
}

console.log(`probe26 — handstand reachability census (TO_VERT ${TO_VERT.toFixed(3)} s, flip band ${FLIP_T.toFixed(3)} s, G ${G})\n`)
report('A: pin protocol', PIN_SEEDS)
report('B: anatomy protocol', ANAT_SEEDS)
