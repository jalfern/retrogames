// probe14c.mjs — two candidate rung-14 defects, measured with controls:
//
//   (1) TRICK EV: does arming pitch tricks help or hurt the CPU field?
//       Counterfactual: variant with the arm roll dead (trickArmed never set).
//       Compare per-hull finishT + score, 12 seeds × 2 bays.
//       Also per-air stats under the shipped law: tau at launch vs the wind the
//       trick needs, banked or not, exit quality.
//
//   (2) MISS GEOMETRY: for every gate miss, what was the hull's signed side at
//       judgement and how far off the ideal line was it? Is TUNDRA's wide line
//       (3.6 m) the miss driver, or corner speed?
//
// Run: node scripts/probe14c.mjs
import { execSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

const src = readFileSync(new URL('../src/games/TidalRush/sim.js', import.meta.url), 'utf8')
mkdirSync('/tmp/probe14c', { recursive: true })
// NOARM: the arm roll never fires (trickArmed stays 0 for CPUs)
const NOARM = src.replace(
    'if (!c.airborne && c.vy < -1.2 && rand(gs) < 0.004) {',
    'if (!c.airborne && c.vy < -1.2 && rand(gs) < 0 && false) {')
if (NOARM === src) throw new Error('NOARM replacement failed')
writeFileSync('/tmp/probe14c/sim-NOARM.js', NOARM)
writeFileSync('/tmp/probe14c/sim-HEAD.js', src)
for (const f of ['water.js']) execSync(`cp src/games/TidalRush/${f} /tmp/probe14c/${f}`)

const SEEDS = [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed]
const BAYS = ['sunny', 'storm']

async function runAll(variant, collectMisses) {
    const mod = await import(`/tmp/probe14c/sim-${variant}.js`)
    const { makeGame, step, autoPad } = mod
    const out = []
    const airs = []   // per-air stats under any variant
    const misses = [] // per-miss geometry
    for (const seed of SEEDS) for (const bay of BAYS) {
        const gs = makeGame(seed, bay)
        // track per-hull launch state for air stats
        const prev = gs.crafts.map(() => ({ airborne: false, vy: 0, y: 0, speed: 0, armed: 0 }))
        let tick = 0
        while (tick < 240 * 60 && !gs.crafts.every((c) => c.finished)) {
            step(gs, autoPad(gs))
            tick++
            gs.crafts.forEach((c, i) => {
                const p = prev[i]
                if (!p.airborne && c.airborne) {
                    airs.push({
                        seed, bay, hull: c.id, armed: c.trickArmed,
                        launchSpeed: p.speed, tau: mod.timeToWater(gs, c),
                    })
                }
                if (p.airborne && !c.airborne) {
                    const a = airs[airs.length - 1]
                    if (a && a.seed === seed && a.hull === c.id && a.landing === undefined) {
                        a.landing = true; a.airT = c.airT === 0 ? a.tau : a.airT
                        a.exitQ = c.exitQ; a.lastLand = c.lastLand
                        a.banked = c.lastLand !== 'plain'
                        a.hsPaid = c.hsPaid
                    }
                }
                prev[i] = { airborne: c.airborne, vy: c.vy, y: c.y, speed: c.speed, armed: c.trickArmed }
            })
            // miss detection: judged 0 → -1 transitions, with geometry at the tick
            if (collectMisses) {
                for (const c of gs.crafts) {
                    for (let gi = 0; gi < c.judged.length; gi++) {
                        if (c.judged[gi] === -1 && !(c._missSeen && c._missSeen[gi])) {
                            c._missSeen = c._missSeen || new Array(c.judged.length).fill(0)
                            if (!c._missSeen[gi]) {
                                c._missSeen[gi] = 1
                                const g = gs.course.gates[gi]
                                const dx = c.x - g.x, dz = c.z - g.z
                                const hx = Math.sin(c.heading), hz = Math.cos(c.heading)
                                const side = hx * dz - hz * dx
                                misses.push({
                                    seed, bay, hull: c.id, gate: gi, color: g.color,
                                    side: Math.round(side * 100) / 100,
                                    dist: Math.round(Math.hypot(dx, dz) * 100) / 100,
                                    speed: Math.round(c.speed * 10) / 10,
                                    want: g.color === 'red' ? -1 : 1,
                                })
                            }
                        }
                        if (c.judged[gi] === 0 && c._missSeen) c._missSeen[gi] = 0
                    }
                }
            }
        }
        out.push({ seed, bay, hulls: gs.crafts.map((c) => ({ id: c.id, name: c.name, finishT: c.finishT, finished: c.finished, score: c.score })) })
    }
    return { races: out, airs, misses }
}

const head = await runAll('HEAD', true)
const noarm = await runAll('NOARM', false)

console.log('=== (1) TRICK EV — finishT deltas HEAD−NOARM per hull (KAI/MAKO/TUNDRA; + = HEAD slower) ===')
let kaiD = 0, makoD = 0, tundraD = 0, n = 0
const scoreD = [0, 0, 0]
for (let i = 0; i < head.races.length; i++) {
    const h = head.races[i].hulls, p = noarm.races[i].hulls
    const d = h.map((x, j) => (x.finished && p[j].finished) ? (x.finishT - p[j].finishT) : NaN)
    const ds = h.map((x, j) => p[j].score - x.score)
    d.forEach((x, j) => { if (j === 0) kaiD += x; if (j === 1) makoD += x; if (j === 2) tundraD += x }); n++
    ds.forEach((x, j) => scoreD[j] += x)
    const flag = d.some((x) => Math.abs(x) > 1.5) ? '  <<' : ''
    console.log(`${String(head.races[i].seed).padEnd(7)}${head.races[i].bay.padEnd(7)} ${d.map((x) => (x >= 0 ? '+' : '') + x.toFixed(1)).join(' ')}   scores ${ds.map((x) => (x >= 0 ? '+' : '') + x).join(' ')}${flag}`)
}
console.log(`means: KAI ${(kaiD / n).toFixed(2)}s  MAKO ${(makoD / n).toFixed(2)}s  TUNDRA ${(tundraD / n).toFixed(2)}s | score deltas: KAI ${scoreD[0]} MAKO ${scoreD[1]} TUNDRA ${scoreD[2]}`)

console.log('\n=== airs under the shipped law (all hulls) ===')
const byArmed = {}
for (const a of head.airs) {
    const k = a.hull === 0 ? 'KAI(head)' : `CPU armed=${a.armed}`
    byArmed[k] = byArmed[k] || { n: 0, tauSum: 0, banked: 0, short: 0, exitSum: 0, exitN: 0 }
    const b = byArmed[k]
    b.n++; b.tauSum += a.tau
    if (a.banked) b.banked++
    if (!a.banked) b.short++
    if (a.exitQ !== undefined) { b.exitSum += a.exitQ; b.exitN++ }
}
for (const [k, b] of Object.entries(byArmed)) {
    console.log(`${k.padEnd(14)} airs ${String(b.n).padStart(4)}  mean tau ${ (b.tauSum / b.n).toFixed(2)}s  banked ${b.banked}  not-banked ${b.short}  mean exitQ ${b.exitN ? (b.exitSum / b.exitN).toFixed(3) : '—'}`)
}
// armed airs that could NOT bank: tau vs the wind each trick needs
const need = { 1: (Math.PI * 2 - 0.6) / 9.5, 2: (Math.PI * 2 - 0.6) / 11.0, 3: null }
for (const armed of [1, 2, 3]) {
    const sel = head.airs.filter((a) => a.armed === armed && a.landing)
    if (!sel.length) continue
    const banked = sel.filter((a) => a.banked).length
    console.log(`armed=${armed}: ${sel.length} landed airs, ${banked} banked (${(100 * banked / sel.length).toFixed(0)}%), mean tau ${(sel.reduce((s, a) => s + a.tau, 0) / sel.length).toFixed(2)}s${need[armed] ? ` (needs ~${need[armed].toFixed(2)}s wind)` : ''}`)
}

console.log('\n=== (2) MISS GEOMETRY — every miss, side sign vs want ===')
const byHull = {}
for (const m of head.misses) {
    byHull[m.hull] = byHull[m.hull] || { n: 0, wrongSide: 0, nearSide: 0, distSum: 0, speedSum: 0 }
    const b = byHull[m.hull]
    b.n++; b.distSum += m.dist; b.speedSum += m.speed
    if (Math.sign(m.side) !== m.want) b.wrongSide++
    else b.nearSide++ // right side but... judged -1 means side*want <= 0; nearSide counts side==0 edge
}
for (const [h, b] of Object.entries(byHull)) {
    const name = h === '0' ? 'KAI' : h === '1' ? 'MAKO' : 'TUNDRA'
    console.log(`${name.padEnd(7)} misses ${String(b.n).padStart(4)}  wrong-side ${b.wrongSide}  edge(0) ${b.nearSide}  mean dist from buoy ${(b.distSum / b.n).toFixed(1)}m  mean speed ${(b.speedSum / b.n).toFixed(1)}`)
}
// sample of misses with small |side| (edge cases) vs large wrong-side
const wrong = head.misses.filter((m) => Math.sign(m.side) !== m.want).sort((a, b) => Math.abs(a.side) - Math.abs(b.side))
console.log('wrong-side misses, closest to the line first (first 12):')
for (const m of wrong.slice(0, 12)) console.log(`  seed ${m.seed} ${m.bay} hull ${m.hull} gate ${m.gate} ${m.color} side ${m.side} want ${m.want} dist ${m.dist} speed ${m.speed}`)
const farWrong = head.misses.filter((m) => Math.sign(m.side) !== m.want && Math.abs(m.side) > 3)
console.log(`wrong-side by >3m: ${farWrong.length} of ${wrong.length} wrong-side`)