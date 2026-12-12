// probe17.mjs — rung 16 variant measurement: the 24-race protocol + the two
// field-health numbers probe15 does not carry: the head's finT (must hold —
// P1 24/24 and the head untouched by rival laws) and the FIELD GAP (the
// spread between the first and last finisher per race, averaged — rung 14h
// crawled the field to 29.6 s buying sides; the law must not).
// Variants live in sim.js's rivalPad (the established rung-15 pattern: edit,
// measure, record the shape). Pure state reads only — zero rng draws.
// Rung 16 record: five read-moves were measured through this protocol and all
// five lost to the Σ70 baseline (129 / 121 / 89 / 109 / 95) — the shapes and
// the why are in src/games/TidalRush/README.md §rung 16. The protocol itself
// is the deliverable: the next lever measures the same way.
// Rung 17 record: the drift-derivative convergence WON through this protocol —
// W9/R55/K0.35/B0.4 → Σ69 (P1 24/24, head finT 79.5 held, gap 11.2); the
// sweep and the lost shapes (W5/W7.5/K0.2/R20) are in README.md §rung 17.
// Σ69 is the baseline the next rung measures against.
import { makeGame, step, autoPad } from '../src/games/TidalRush/sim.js'

const SEEDS = [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed]
const BAYS = ['sunny', 'storm']

let races = 0, p1 = 0, totMiss = 0
let headSum = 0, gapSum = 0
const byGate = {}, byName = {}, byBay = {}

for (const seed of SEEDS) for (const bay of BAYS) {
    const gs = makeGame(seed, bay)
    const mem = gs.crafts.map((c) => c.judged.slice())
    let tick = 0
    while (tick < 240 * 60 && !gs.crafts.every((c) => c.finished)) {
        step(gs, autoPad(gs))
        tick++
        gs.crafts.forEach((c, i) => {
            for (let k = 0; k < c.judged.length; k++) {
                if (mem[i][k] === 0 && c.judged[k] !== 0) {
                    if (c.judged[k] === -1) {
                        totMiss++
                        byGate[k] = (byGate[k] || 0) + 1
                        byName[c.name] = (byName[c.name] || 0) + 1
                        byBay[bay] = (byBay[bay] || 0) + 1
                    }
                }
            }
            mem[i] = c.judged.slice()
        })
    }
    races++
    if (gs.crafts[0].finished && gs.rank === 1) p1++
    if (gs.crafts[0].finished) headSum += gs.crafts[0].finishT
    const fin = gs.crafts.filter((c) => c.finished).map((c) => c.finishT)
    if (fin.length > 1) gapSum += Math.max(...fin) - Math.min(...fin)
}

console.log(`races ${races}  P1 ${p1}/${races}  Σ misses ${totMiss}  head finT ${(headSum / races).toFixed(1)}  field gap ${(gapSum / races).toFixed(1)} s`)
console.log(`byBay ${JSON.stringify(byBay)}  byGate ${JSON.stringify(byGate)}`)
console.log(`byName ${JSON.stringify(byName)}`)
