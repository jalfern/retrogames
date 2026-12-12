// probe14f.mjs — miss anatomy under the CURRENT law: mode, color, gate, and
// approach correctness. For every judged transition record, at the judgment
// tick (post-step state):
//   mode   'circle' (d < GATE_R at the tick) vs 'skip' (bypassed the circle)
//   side   heading-frame side at the tick (judgeGate's own read)
//   d, along, lateral(tangent frame)
// and over the previous 90 ticks: max correctness = max(−want·lateral)
// (metres toward the correct side; negative = never got there), and whether
// the hull ever crossed to the correct side.
// Control: the same stats for CLEAN passes.
import { makeGame, step, autoPad } from '../src/games/TidalRush/sim.js'

const SEEDS = [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed]
const BAYS = ['sunny', 'storm']
const GATE_R = 9

function arm(gs, c, gi) {
    const g = gs.course.gates[gi]
    const lat = { x: g.tangent.z, z: -g.tangent.x }
    const want = g.color === 'red' ? -1 : 1
    const hist = []
    return {
        push(c2) {
            const dx = c2.x - g.x, dz = c2.z - g.z
            const along = g.tangent.x * dx + g.tangent.z * dz
            const lateral = lat.x * dx + lat.z * dz
            if (along < -40) return // far upstream: not the approach yet
            hist.push({ along, lateral, correct: -want * lateral, d2: dx * dx + dz * dz })
            if (hist.length > 90) hist.shift()
        },
        report(c2) {
            const dx = c2.x - g.x, dz = c2.z - g.z
            const along = g.tangent.x * dx + g.tangent.z * dz
            const lateral = lat.x * dx + lat.z * dz
            const d = Math.sqrt(dx * dx + dz * dz)
            const hx = Math.sin(c2.heading), hz = Math.cos(c2.heading)
            const side = hx * dz - hz * dx
            let maxCorrect = -Infinity, crossed = false
            for (const h of hist) { if (h.correct > maxCorrect) maxCorrect = h.correct; if (h.correct > 0) crossed = true }
            return { mode: d < GATE_R ? 'circle' : 'skip', d: +d.toFixed(1), along: +along.toFixed(1), lateral: +lateral.toFixed(1), side: +side.toFixed(2), maxCorrect: +maxCorrect.toFixed(1), crossed, speed: +c2.speed.toFixed(1) }
        },
    }
}

const stats = {
    MISS: { circle: 0, skip: 0, byColor: { red: 0, yellow: 0 }, byGate: {}, neverCorrect: 0, crossedLate: 0, n: 0, maxCorrectSum: 0 },
    CLEAN: { circle: 0, skip: 0, byColor: { red: 0, yellow: 0 }, byGate: {}, neverCorrect: 0, crossedLate: 0, n: 0, maxCorrectSum: 0 },
}

for (const seed of SEEDS) for (const bay of BAYS) {
    const gs = makeGame(seed, bay)
    const mem = gs.crafts.map((c) => c.judged.slice())
    const traces = gs.crafts.map(() => new Map())
    let tick = 0
    while (tick < 240 * 60 && !gs.crafts.every((c) => c.finished)) {
        step(gs, autoPad(gs))
        tick++
        gs.crafts.forEach((c, i) => {
            // arm/extend the trace for the NEXT PENDING gate only — it is the
            // only gate that can judge, and distant gates' frames pollute the
            // approach window.
            const np = c.judged.findIndex((j) => j === 0)
            if (np >= 0) {
                if (!traces[i].has(np)) traces[i].set(np, arm(gs, c, np))
                traces[i].get(np).push(c)
            }
            for (let gi = 0; gi < c.judged.length; gi++) {
                if (mem[i][gi] === 0 && c.judged[gi] !== 0) {
                    const kind = c.judged[gi] === -1 ? 'MISS' : 'CLEAN'
                    const g = gs.course.gates[gi]
                    const tr = traces[i].get(gi)
                    const s = stats[kind]
                    s.n++
                    s.byColor[g.color]++
                    s.byGate[gi] = (s.byGate[gi] || 0) + 1
                    if (tr) {
                        const r = tr.report(c)
                        s[r.mode]++
                        s.maxCorrectSum += r.maxCorrect
                        if (r.maxCorrect <= 0) s.neverCorrect++
                        else if (!r.crossed || r.maxCorrect < 1) s.crossedLate++
                    }
                    traces[i].delete(gi)
                }
            }
            mem[i] = c.judged.slice()
        })
    }
}

for (const kind of ['MISS', 'CLEAN']) {
    const s = stats[kind]
    console.log(`=== ${kind} (n=${s.n}) ===`)
    console.log(`  mode: circle ${s.circle} / skip ${s.skip}`)
    console.log(`  color: red ${s.byColor.red} / yellow ${s.byColor.yellow}`)
    console.log(`  by gate:`, Object.entries(s.byGate).map(([g, n]) => `g${g}:${n}`).join(' '))
    console.log(`  approach: never-correct ${s.neverCorrect}, marginal(<1m) ${s.crossedLate}, mean maxCorrect ${(s.maxCorrectSum / s.n).toFixed(1)} m`)
}