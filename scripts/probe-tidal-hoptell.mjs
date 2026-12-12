// probe-tidal-hoptell — the rung-28 measurement (#6168 chain): can the wake
// ribbon carry a POST-LANDING tell that a chatter hop paid the send tax?
// Rung 26 measured the harm ("the exit law judges sends, not chatter": every
// hop pays the exit law, mean tax 0.9679 on chatter, chains compound to
// 0.8975) and rung 27 made the sea stop talking over chatter. What the human
// still cannot SEE: the cost side — a 1-tick hop that quietly takes ~3% off
// the hull, over and over, with no acknowledgment on the water.
//
// The candidate surface (STATE's next goal): the ribbon wake — the solid WR64
// streak behind every hull, stitched at the stern while speed > 4, width ∝
// speed, additive-only (#3337: the wake can ADD light, never stain). A
// "settle knot" — a brief pinch/dim of the stitches right after a chatter
// touchdown — would let the water keep the receipt: a chain reads as a string
// of knots trailing the hull.
//
// This probe answers, at TOUCHDOWN (where the census knows the segment):
//   1. rate      — chatter landings per hull-second: is a per-hop knot sparse
//                  enough to read as individual knots, or dense enough to blur
//                  into a continuous dim?
//   2. magnitude — the tax itself: retention = EXIT_MIN + exitQ*(EXIT_MAX-
//                  EXIT_MIN) (sim.js's own exported law), loss = 1-retention,
//                  normalized into [0,1] over the law's whole range. How much
//                  does a typical chatter hop actually take?
//   3. blind spot — how often the EXISTING reward tell (the bow rooster:
//                  exitQ > 0.7 && speed > 5, index.jsx slice-6 block) fires on
//                  chatter landings. If it fires almost never, the knot fills
//                  a real gap; if it fires often, the knot must coexist.
//   4. channel   — the ribbon's own gate (speed > 4 at the landing tick): what
//                  share of chatter landings even has a live ribbon to knot.
//   5. spacing   — ticks between consecutive landings per hull: the knot's
//                  legibility budget.
//   6. contrast  — the same readings on SEND landings: sends announce loudly
//                  (slam + slap, rung 27), so the knot must NOT fire on them —
//                  this measures what the tell would be competing with.
//
// No law changes here and no expectations pinned at seed-derived values: the
// probe prints distributions; the design constants it informs are presentation
// only (sim.js untouched, EXIT_HOP family saturated — do not re-sweep).
//
// Usage: node scripts/probe-tidal-hoptell.mjs [--json <path>]
import { makeGame, step, autoPad, EXIT_MIN, EXIT_MAX } from '../src/games/TidalRush/sim.js'

const PIN_SEEDS = [7, 42, 99, 1234, 6168, 424242]
const ANAT_SEEDS = [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed]
const BAYS = ['sunny', 'storm']
const DT = 1 / 60
const SEND_TICKS = Math.round(0.1 / DT) // the census boundary — index.jsx rung 27
const RACE_TICKS = 240 * 60

const run = (seed, bay) => {
    const gs = makeGame(seed, bay)
    const landings = []
    const airTicks = gs.crafts.map(() => 0)
    const wasAir = gs.crafts.map(() => false)
    const lastLandTick = gs.crafts.map(() => null)
    let tick = 0
    while (tick < RACE_TICKS && !gs.crafts.every((c) => c.finished)) {
        const pad = autoPad(gs)
        step(gs, pad)
        tick++
        gs.crafts.forEach((c, i) => {
            if (c.airborne) airTicks[i] += 1
            if (!c.airborne && wasAir[i]) {
                const nAir = airTicks[i]
                airTicks[i] = 0
                const retention = EXIT_MIN + c.exitQ * (EXIT_MAX - EXIT_MIN)
                landings.push({
                    hull: i, tick, nAir, send: nAir >= SEND_TICKS,
                    exitQ: c.exitQ, retention, loss: 1 - retention,
                    normLoss: (1 - retention) / (1 - EXIT_MIN),
                    speed: c.speed,
                    rooster: c.exitQ > 0.7 && c.speed > 5, // the slice-6 bow tell
                    ribbon: c.speed > 4,                   // the stern stitch gate
                    gap: lastLandTick[i] === null ? null : tick - lastLandTick[i],
                })
                lastLandTick[i] = tick
            }
            wasAir[i] = c.airborne
        })
    }
    return { landings, seconds: tick * DT, hulls: gs.crafts.length }
}

const q = (arr, p) => { const s = [...arr].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : NaN }
const pct = (n, d) => d ? (n / d * 100).toFixed(1) + '%' : '—'
const f3 = (v) => Number.isFinite(v) ? v.toFixed(3) : '—'

const out = {}
for (const [tag, seeds] of [['A', PIN_SEEDS], ['B', ANAT_SEEDS]]) {
    for (const bay of BAYS) {
        const all = []
        let hullSeconds = 0
        for (const s of seeds) {
            const r = run(s, bay)
            all.push(...r.landings)
            hullSeconds += r.seconds * r.hulls // per-run hull-seconds, summed
        }
        const chat = all.filter((l) => !l.send)
        const send = all.filter((l) => l.send)
        // rate: landings per hull-second (hull-seconds = Σ seconds × hulls per run)
        const rec = {
            n: all.length, chatter: chat.length, send: send.length,
            hullSeconds,
            chatterPerHullSec: chat.length / hullSeconds,
            sendPerHullSec: send.length / hullSeconds,
        }
        // burst structure: spacing between consecutive landings of one hull
        const gaps = chat.filter((l) => l.gap !== null).map((l) => l.gap)
        rec.chatterGaps = {
            le2: pct(gaps.filter((g) => g <= 2).length, gaps.length),
            le6: pct(gaps.filter((g) => g <= 6).length, gaps.length),
            le30: pct(gaps.filter((g) => g <= 30).length, gaps.length),
            med: q(gaps, 0.5), p90: q(gaps, 0.9),
        }
        console.log(`\n${tag} ${bay}: ${all.length} landings (${chat.length} chatter / ${send.length} send) over ${Math.round(hullSeconds)} hull-seconds… `
            + `chatter ${f3(rec.chatterPerHullSec)}/hull-s  send ${f3(rec.sendPerHullSec)}/hull-s`)
        console.log(`  chatter gaps: ≤2t ${rec.chatterGaps.le2}  ≤6t ${rec.chatterGaps.le6}  ≤30t ${rec.chatterGaps.le30}  med ${rec.chatterGaps.med}t  p90 ${rec.chatterGaps.p90}t`)
        for (const [name, L] of [['chatter', chat], ['send', send]]) {
            if (!L.length) continue
            const r = {
                n: L.length,
                exitQ: { med: q(L.map((l) => l.exitQ), 0.5), min: q(L.map((l) => l.exitQ), 0), max: q(L.map((l) => l.exitQ), 1) },
                retentionMed: q(L.map((l) => l.retention), 0.5),
                lossMed: q(L.map((l) => l.loss), 0.5),
                normLoss: { med: q(L.map((l) => l.normLoss), 0.5), p90: q(L.map((l) => l.normLoss), 0.9), max: q(L.map((l) => l.normLoss), 1) },
                speedMed: q(L.map((l) => l.speed), 0.5),
                roosterShare: pct(L.filter((l) => l.rooster).length, L.length),
                ribbonShare: pct(L.filter((l) => l.ribbon).length, L.length),
                gapMed: q(L.filter((l) => l.gap !== null).map((l) => l.gap), 0.5),
            }
            rec[name] = r
            console.log(`  ${name}: exitQ med ${f3(r.exitQ.med)} (${f3(r.exitQ.min)}–${f3(r.exitQ.max)})  retention med ${f3(r.retentionMed)}`)
            console.log(`         normLoss med ${f3(r.normLoss.med)} p90 ${f3(r.normLoss.p90)} max ${f3(r.normLoss.max)}  speed med ${f3(r.speedMed)}`)
            console.log(`         bow rooster fires ${r.roosterShare}  ribbon alive ${r.ribbonShare}  median landing gap ${r.gapMed} ticks`)
        }
        out[`${tag}:${bay}`] = rec
    }
}

const jsonIdx = process.argv.indexOf('--json')
if (jsonIdx > 0 && process.argv[jsonIdx + 1]) {
    const { writeFileSync } = await import('node:fs')
    writeFileSync(process.argv[jsonIdx + 1], JSON.stringify(out, null, 2))
    console.log(`\nwrote ${process.argv[jsonIdx + 1]}`)
}
