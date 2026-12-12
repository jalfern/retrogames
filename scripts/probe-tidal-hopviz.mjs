// probe-tidal-hopviz — the rung-27 measurement (#6168 chain): can the
// PRESENTATION tell a chatter hop from a real send at the moment the 'air'
// event fires? Rung 26 measured the harm (58.5% of storm launches are 1-tick
// hops; the exit law judges sends, not chatter) and named the cure space:
// presentation, not law (EXIT_HOP is saturated — do not re-sweep).
//
// The question this probe answers: at launch, is there a state signal that
// separates the classes? Two candidates, both read the way the renderer would:
//   - pop  — the crest-kick push, c.pop at the launch tick (sim.js ~906)
//   - vy   — the launch velocity, c.vy at the launch tick
// Airtime is decided by the water the hull LANDS on — future state — so a
// launch-time signal can only correlate, never classify. This probe measures
// the correlation: per bucket (chatter <0.1 s / short 0.1–0.3 / real ≥0.3 s,
// the seaprobe census boundaries) it prints the pop/vy quantiles and the
// mis-silencing rates of candidate gates.
//
// The rung-27 answer (recorded in the README): pop is DEAD (the shortfall
// cap saturates it — every bucket's median is 1.000), vy OVERLAPS badly
// (chatter max 3.28 m/s vs real min 0.003; a vy gate that catches 83% of
// chatter also silences 12–26% of real sends). The hop-aware presentation
// therefore lives at TOUCHDOWN, where airT is known — this probe is the
// record of why.
//
// Usage: node scripts/probe-tidal-hopviz.mjs [--json <path>]
import { makeGame, step, autoPad } from '../src/games/TidalRush/sim.js'
import { surfaceVy, mixVy, frontW } from '../src/games/TidalRush/water.js'

const PIN_SEEDS = [7, 42, 99, 1234, 6168, 424242]
const ANAT_SEEDS = [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed]
const BAYS = ['sunny', 'storm']
const DT = 1 / 60
const REAL_T = 0.3      // rung-21 real-air threshold (seaprobe)
const CHATTER_T = 0.1   // the census hop boundary (seaprobe)
const RACE_TICKS = 240 * 60

const run = (seed, bay) => {
    const gs = makeGame(seed, bay)
    const launches = []
    const live = gs.crafts.map(() => null)
    const wasAir = gs.crafts.map(() => false)
    let tick = 0
    while (tick < RACE_TICKS && !gs.crafts.every((c) => c.finished)) {
        const pad = autoPad(gs)
        step(gs, pad)
        tick++
        gs.crafts.forEach((c, i) => {
            // the same front-mixed surface the sim samples (seaprobe's read)
            const fr = gs.front
            const old = gs.seaCur, next = gs.seaTarget
            const sVy = fr ? mixVy(c.x, c.z, gs.t, old, next, frontW(c.x, c.z, fr)) : surfaceVy(c.x, c.z, gs.t, old)
            if (!wasAir[i] && c.airborne) {
                const rec = { airT: 0, vy: c.vy, surfVy: sVy, speed: c.speed, pop: Math.min(1, Math.max(0, (c.vy - sVy) / 2.5)) }
                launches.push(rec)
                live[i] = rec
            } else if (wasAir[i] && !c.airborne) {
                live[i] = null
            }
            if (c.airborne && live[i]) live[i].airT += DT
            wasAir[i] = c.airborne
        })
    }
    return launches
}

const bucket = (airT) => (airT < CHATTER_T ? 'chatter' : airT < REAL_T ? 'short' : 'real')
const q = (arr, p) => { const s = [...arr].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : NaN }
const pct = (n, d) => d ? (n / d * 100).toFixed(1) + '%' : '—'

const out = {}
for (const [tag, seeds] of [['A', PIN_SEEDS], ['B', ANAT_SEEDS]]) {
    for (const bay of BAYS) {
        const all = []
        for (const s of seeds) all.push(...run(s, bay))
        const by = { chatter: [], short: [], real: [] }
        for (const l of all) by[bucket(l.airT)].push(l)
        const rec = { n: all.length, buckets: {} }
        console.log(`\n${tag} ${bay}: ${all.length} launches  chatter ${by.chatter.length}  short ${by.short.length}  real ${by.real.length}`)
        for (const k of ['chatter', 'short', 'real']) {
            const L = by[k]
            if (!L.length) continue
            const pops = L.map((l) => l.pop), vys = L.map((l) => l.vy)
            rec.buckets[k] = { n: L.length, popMed: q(pops, 0.5), popMin: q(pops, 0), vyMed: q(vys, 0.5), vyMax: q(vys, 1), vyMin: q(vys, 0) }
            console.log(`  ${k}: pop med ${q(pops, 0.5).toFixed(3)} (min ${q(pops, 0).toFixed(3)})   vy med ${q(vys, 0.5).toFixed(3)}  min ${q(vys, 0).toFixed(3)}  max ${q(vys, 1).toFixed(3)}`)
        }
        // candidate launch-time gates: what fraction of each class falls below t
        for (const [sig, ts] of [['pop', [0.5, 0.8, 0.9, 0.95, 0.99]], ['vy', [0.2, 0.3, 0.4, 0.5, 0.6, 0.8]]]) {
            for (const t of ts) {
                const f = (k) => pct(by[k].filter((l) => l[sig] < t).length, by[k].length)
                console.log(`  ${sig}<${t}: chatter ${f('chatter')}  short ${f('short')}  real ${f('real')}`)
                rec.buckets[`${sig}<${t}`] = { chatter: f('chatter'), short: f('short'), real: f('real') }
            }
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
