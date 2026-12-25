// probe-tidal-censusticks — the #11174 re-measurement (#6168 chain):
// the rung-27 census boundary (SEND_TICKS = Math.round(0.1/DT) = 6,
// index.jsx) was chosen from ONE measurement set — rung 26's storm census
// on the pin/anatomy seeds (chatter median ~3 ticks, the shortest real
// sends clearing 6 with room). The rung-27 honest gap said so: "the census
// boundary (6 ticks) is chosen from this measurement, not from a law", and
// #11174 named the debt — "one measurement set the line; a second set has
// never confirmed it."
//
// This probe is that second set. It re-reads the touchdown airtime
// histogram — every hull's airborne tick count at touchdown, nAir, the same
// integer the presentation's census reads (index.jsx: `send = nAir >=
// SEND_TICKS`) — on seed sets that never drew the line, both bays.
//
// The verdict shape: the boundary HOLDS when the distribution is still
// bimodal with 6 inside the valley — the chatter mode below, the send mode
// above, and the boundary band (4-9 ticks) sparse. If the valley has moved
// (chatter mass now at or past 6, or sends crowding under it), the honest
// move is to re-anchor SEND_TICKS in index.jsx and CHATTER_T in the census
// probes, with this histogram as the record.
//
// Usage: node scripts/probe-tidal-censusticks.mjs [--set pin|anat|second] [--json <path>]
//   pin    — the 6 seeds that drew the line (rung 26/27 protocol; reproduces it)
//   anat   — the 12-seed anatomy protocol
//   second — the #11174 confirmation set (8 seeds, never used before) [default]
import { makeGame, step, autoPad } from '../src/games/TidalRush/sim.js'

const SETS = {
    pin: [7, 42, 99, 1234, 6168, 424242],
    anat: [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed],
    second: [5, 13, 27, 88, 202, 314, 1618, 9001],
}
const BAYS = ['sunny', 'storm']
const RACE_TICKS = 240 * 60
const SEND_TICKS = 6 // the census boundary — index.jsx rung 27, same expression
const BUCKETS = [[1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6], [7, 7], [8, 10], [11, 15], [16, 30], [31, Infinity]]

// One race, every hull's touchdown nAir (integer airborne ticks at landing —
// the hopviz driver shape: airborne accrues, touchdown spends).
const landings = (seed, bay) => {
    const gs = makeGame(seed, bay)
    const wasAir = gs.crafts.map(() => false)
    const air = gs.crafts.map(() => 0)
    const out = []
    let tick = 0
    while (tick < RACE_TICKS && !gs.crafts.every((c) => c.finished)) {
        step(gs, autoPad(gs))
        tick++
        gs.crafts.forEach((c, i) => {
            if (c.airborne) air[i] += 1
            else if (wasAir[i]) { out.push(air[i]); air[i] = 0 }
            wasAir[i] = c.airborne
        })
    }
    return out
}

const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : NaN }
const out = {}
const setArg = process.argv.indexOf('--set')
const set = setArg > 0 && SETS[process.argv[setArg + 1]] ? process.argv[setArg + 1] : 'second'
console.log(`censusticks set=${set} seeds=[${SETS[set].join(',')}]`)

for (const bay of BAYS) {
    const all = []
    for (const s of SETS[set]) all.push(...landings(s, bay))
    const n = all.length
    const chatter = all.filter((t) => t < SEND_TICKS)
    const sends = all.filter((t) => t >= SEND_TICKS)
    const band = all.filter((t) => t >= 4 && t <= 9) // the valley around the line
    const hist = BUCKETS.map(([lo, hi]) => all.filter((t) => t >= lo && t <= hi).length)
    console.log(`\n${bay}: ${n} landings`)
    console.log(`  hist (ticks): ` + BUCKETS.map(([lo, hi], i) => `${hi === Infinity ? '31+' : lo === hi ? lo : `${lo}-${hi}`}:${hist[i]}`).join('  '))
    console.log(`  chatter(<6) ${(chatter.length / n * 100).toFixed(1)}% med ${med(chatter)}   send(>=6) ${(sends.length / n * 100).toFixed(1)}% med ${med(sends)}`)
    console.log(`  boundary band 4-9: ${(band.length / n * 100).toFixed(1)}% of landings (${band.length})`)
    out[bay] = { n, hist, chatterPct: chatter.length / n, sendMed: med(sends), chatterMed: med(chatter), bandPct: band.length / n }
}

const jsonIdx = process.argv.indexOf('--json')
if (jsonIdx > 0 && process.argv[jsonIdx + 1]) {
    const { writeFileSync } = await import('node:fs')
    writeFileSync(process.argv[jsonIdx + 1], JSON.stringify({ set, ...out }, null, 2))
    console.log(`\nwrote ${process.argv[jsonIdx + 1]}`)
}