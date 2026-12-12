// probe14.mjs — rung-14 measurement probe (pure Node, zero DOM).
// Measures FIELD HEALTH across seeds × bays, the rung-13 pattern: run the
// harness head (autoPad on hull 0) against the CPU field (rivalPad), and
// measure per hull —
//   • finish: finished?, finishT, laps at window close
//   • gates: clean passes, misses, penalty seconds
//   • bumps: bumpLaw events — initiator fires, absorber hits, toll paid, sink taken
//   • contact: longest consecutive hull-hull contact streak (ticks)
//   • walls: ticks on the headland ellipse, longest wall streak
//   • stuck: ticks under 2 m/s while racing, longest streak
//   • boost: ticks boosting, boost level min/max/mean
//   • tricks: paid tricks (events), air ticks
//   • rank timeline: rankAt every 300 ticks
// Then aggregates: per-seat means, and the two economy questions —
//   (1) do CPU hulls EVER spend their sprint meter?
//   (2) is ramming net-positive for the initiator (toll vs sink asymmetry)?
//
// Run: node scripts/probe14.mjs [seeds csv]   (default: the 12-seed set below)

import { makeGame, step, autoPad, rankAt, LAPS, BUMP_R, RX, RZ } from '../src/games/TidalRush/sim.js'

const seedsArg = process.argv[2]
const SEEDS = seedsArg ? seedsArg.split(',').map(Number) : [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed]
const BAYS = ['sunny', 'storm']
const WINDOW_T = 240 // s — generous; autoPad finishes ~75-95 s

const WALL_A = RX + 26, WALL_B = RZ + 26

function raceOnce(seed, bay) {
    const gs = makeGame(seed, bay)
    const N = gs.crafts.length
    // per-hull accumulators
    const hull = gs.crafts.map(() => ({
        id: 0, name: '', skill: 0,
        finished: false, finishT: null, laps: 0,
        passes: 0, misses: 0, penaltyS: 0,
        bumpsInit: 0, bumpsAbs: 0, tollPaid: 0, sinkTaken: 0,
        contactStreak: 0, contactMax: 0,
        wallTicks: 0, wallMax: 0,
        stuckTicks: 0, stuckMax: 0,
        boostTicks: 0, boostMin: 1, boostMax: 0, boostSum: 0, boostN: 0,
        tricks: 0, airTicks: 0,
        ranks: [],
        prevJudged: null,
    }))
    gs.crafts.forEach((c, i) => { hull[i].id = c.id; hull[i].name = c.name; hull[i].skill = c.skill; hull[i].prevJudged = c.judged.slice() })
    // contact pair tracking
    const pairStreak = new Map()
    let tick = 0
    const MAX_TICKS = Math.ceil(WINDOW_T * 60)
    while (tick < MAX_TICKS) {
        const pad = gs.crafts[0].finished && tick > 60 ? { throttle: 0, steer: 0, brake: false, a: false, b: false } : autoPad(gs)
        step(gs, pad)
        tick++
        const t = gs.t
        for (let i = 0; i < N; i++) {
            const c = gs.crafts[i], h = hull[i]
            // gate transitions from the judged diff
            for (let gi = 0; gi < c.judged.length; gi++) {
                const was = h.prevJudged[gi], now = c.judged[gi]
                if (was === 0 && now === 1) h.passes++
                if (was === 0 && now === -1) h.misses++
            }
            h.prevJudged = c.judged.slice()
            if (c.penalty > 0) h.penaltyS += 1 / 60
            if (c.finished) { h.finished = true; if (h.finishT === null) h.finishT = c.finishT }
            h.laps = c.lap
            // walls
            const rr = (c.x / WALL_A) ** 2 + (c.z / WALL_B) ** 2
            if (rr > 1) { h.wallTicks++; h.wallMax = Math.max(h.wallMax, h.wallStreak = (h.wallStreak || 0) + 1) } else h.wallStreak = 0
            // stuck
            if (!c.finished && t > 2 && !c.airborne && c.speed < 2.0) { h.stuckTicks++; h.stuckMax = Math.max(h.stuckMax, h.stuckStreak = (h.stuckStreak || 0) + 1) } else h.stuckStreak = 0
            // boost
            if (c.boosting) { h.boostTicks++; h.boostSum += c.boost; h.boostN++ }
            h.boostMin = Math.min(h.boostMin, c.boost); h.boostMax = Math.max(h.boostMax, c.boost)
            if (c.airborne) h.airTicks++
            // rank timeline
            if (tick % 300 === 0) h.ranks.push(rankAt(gs, c.id))
        }
        // events: bumps + tricks
        for (const ev of gs.events) {
            if (ev.type === 'bumpLaw') {
                const init = hull.find((h) => h.id === ev.tollId)
                const abs = hull.find((h) => h.id === ev.sinkId)
                if (init) { init.bumpsInit++; init.tollPaid += ev.toll }
                if (abs) { abs.bumpsAbs++; abs.sinkTaken += ev.sink }
            }
            if (ev.type === 'flip' || ev.type === 'trick' || ev.type === 'barrel' || ev.type === 'handstand') {
                const h = hull.find((x) => x.id === ev.id); if (h) h.tricks++
            }
        }
        // hull-hull contact streaks (pairwise)
        for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
            const a = gs.crafts[i], b = gs.crafts[j]
            const d = Math.hypot(b.x - a.x, b.z - a.z)
            const key = `${i}-${j}`
            if (d < BUMP_R) {
                const s = (pairStreak.get(key) || 0) + 1
                pairStreak.set(key, s)
                hull[i].contactMax = Math.max(hull[i].contactMax, s)
                hull[j].contactMax = Math.max(hull[j].contactMax, s)
            } else pairStreak.set(key, 0)
        }
        // all finished?
        if (gs.crafts.every((c) => c.finished)) break
    }
    return { seed, bay, ticks: tick, t: gs.t, hull }
}

const races = []
for (const seed of SEEDS) for (const bay of BAYS) races.push(raceOnce(seed, bay))

// --- per-race table ---------------------------------------------------------
console.log('seed      bay     hull  fin?  finishT  laps  pass miss  pen.s  bumpI bumpA  toll  sink  contactMax  wallMax  stuckMax  boostT  tricks  ranks')
for (const r of races) {
    for (const h of r.hull) {
        console.log(
            String(r.seed).padEnd(9), r.bay.padEnd(7),
            `${h.id} ${h.name}`.padEnd(12),
            (h.finished ? 'Y' : 'N').padEnd(4),
            (h.finishT === null ? '—' : h.finishT.toFixed(1)).padStart(7),
            String(Math.min(h.laps, LAPS)).padStart(4),
            String(h.passes).padStart(4), String(h.misses).padStart(4),
            h.penaltyS.toFixed(1).padStart(6),
            String(h.bumpsInit).padStart(5), String(h.bumpsAbs).padStart(5),
            h.tollPaid.toFixed(2).padStart(5), h.sinkTaken.toFixed(2).padStart(5),
            String(h.contactMax).padStart(10), String(h.wallMax).padStart(8), String(h.stuckMax).padStart(8),
            String(h.boostTicks).padStart(6), String(h.tricks).padStart(6),
            '  ' + h.ranks.join(''))
    }
}

// --- aggregates ---------------------------------------------------------------
console.log('\n=== per-seat aggregates (all races) ===')
const names = ['KAI(0)', 'MAKO(1)', 'TUNDRA(2)']
for (let i = 0; i < 3; i++) {
    const hs = races.map((r) => r.hull[i]).filter(Boolean)
    const fin = hs.filter((h) => h.finished)
    const mean = (f) => hs.reduce((a, h) => a + f(h), 0) / hs.length
    console.log(
        names[i].padEnd(10),
        `finished ${fin.length}/${hs.length}`,
        `meanFinishT ${fin.length ? (fin.reduce((a, h) => a + h.finishT, 0) / fin.length).toFixed(1) : '—'}`,
        `passes ${(mean((h) => h.passes)).toFixed(1)}`,
        `misses ${(mean((h) => h.misses)).toFixed(1)}`,
        `bumpI ${(mean((h) => h.bumpsInit)).toFixed(1)}`,
        `bumpA ${(mean((h) => h.bumpsAbs)).toFixed(1)}`,
        `toll ${(mean((h) => h.tollPaid)).toFixed(2)}`,
        `sink ${(mean((h) => h.sinkTaken)).toFixed(2)}`,
        `contactMax mean ${mean((h) => h.contactMax).toFixed(0)} max ${Math.max(...hs.map((h) => h.contactMax))}`,
        `stuckMax mean ${mean((h) => h.stuckMax).toFixed(0)} worst ${Math.max(...hs.map((h) => h.stuckMax))}`,
        `boostTicks ${(mean((h) => h.boostTicks)).toFixed(0)}`,
        `tricks ${(mean((h) => h.tricks)).toFixed(1)}`)
}

// --- the two economy questions --------------------------------------------------
console.log('\n=== Q1: do CPUs spend the sprint meter? ===')
for (let i = 1; i < 3; i++) {
    const hs = races.map((r) => r.hull[i]).filter(Boolean)
    const ever = hs.filter((h) => h.boostTicks > 0).length
    console.log(`${names[i]}: boosted in ${ever}/${hs.length} races; total boost ticks ${hs.reduce((a, h) => a + h.boostTicks, 0)}; mean boost level ${(hs.reduce((a, h) => a + (h.boostMin + h.boostMax) / 2, 0) / hs.length).toFixed(2)}`)
}
const heroBoost = races.map((r) => r.hull[0])
console.log(`KAI(head): boosted in ${heroBoost.filter((h) => h.boostTicks > 0).length}/${heroBoost.length} races; total ${heroBoost.reduce((a, h) => a + h.boostTicks, 0)} ticks`)

console.log('\n=== Q2: ramming economics (bumpLaw events) ===')
let events = 0, tollSum = 0, sinkSum = 0
const byRole = {}
for (const r of races) for (const h of r.hull) { byRole[h.name] = byRole[h.name] || { init: 0, abs: 0, toll: 0, sink: 0 }; byRole[h.name].init += h.bumpsInit; byRole[h.name].abs += h.bumpsAbs; byRole[h.name].toll += h.tollPaid; byRole[h.name].sink += h.sinkTaken }
for (const [n, v] of Object.entries(byRole)) {
    events += v.init
    tollSum += v.toll; sinkSum += v.sink
    console.log(`${n.padEnd(8)} initiates ${String(v.init).padStart(4)} (toll ${v.toll.toFixed(1)} m/s) | absorbs ${String(v.abs).padStart(4)} (sink ${v.sink.toFixed(1)} m/s) | net ${ (v.sink - v.toll).toFixed(1)}`)
}
console.log(`total: ${events} paid events, toll ${tollSum.toFixed(1)} vs sink ${sinkSum.toFixed(1)} — sink/toll ratio ${(sinkSum / Math.max(1e-9, tollSum)).toFixed(2)}`)

// worst offenders table
console.log('\n=== worst stuck / wall / contact per race ===')
for (const r of races) {
    const w = r.hull.map((h) => `${h.name}:stuck${h.stuckMax},wall${h.wallMax},contact${h.contactMax}`).join('  ')
    const unfinished = r.hull.filter((h) => !h.finished).map((h) => h.name).join(',') || 'none'
    console.log(`${String(r.seed).padEnd(7)} ${r.bay.padEnd(6)} t=${r.t.toFixed(0)}s unfinished=[${unfinished}]  ${w}`)
}