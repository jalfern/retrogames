// probe14d.mjs — WHY does the field miss? Per-miss approach trace.
// For every judged miss (0 → -1 inside the circle), record the hull's state
// over the previous 90 ticks relative to the pending gate:
//   lateral = (craft - buoy) · lat   (lat = outward normal; red wants lateral<0... 
//   along    = (craft - buoy) · tangent
//   dHead    = heading error to the rivalPad target point
//   speed, strain = readSea/READ_REF clamped, cornerLift active?
// Classify each miss: NEVER-CONVERGED (wrong side already 60 ticks out),
// LATE (crossed the plane inside the last 30 ticks from the right side),
// OSCILLATING (crossed the centerline >= 2 times in the window).
// Also: per-bay miss counts, and the same trace for CLEAN passes as the control.
import { makeGame, step, autoPad, readSea, READ_REF, LEAN_MAX } from '../src/games/TidalRush/sim.js'

const SEEDS = [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed]
const BAYS = ['sunny', 'storm']

function trace(gs, c, gateIdx) {
    const g = gs.course.gates[gateIdx]
    const lat = { x: g.tangent.z, z: -g.tangent.x }
    const want = g.color === 'red' ? -1 : 1
    const hist = []
    return {
        push(c2) {
            const dx = c2.x - g.x, dz = c2.z - g.z
            const along = g.tangent.x * dx + g.tangent.z * dz
            const lateral = lat.x * dx + lat.z * dz
            // clean ⟺ the hull is on the −want side of the buoy in the lat frame
            // (red wants the OUTSIDE: lateral > 0; lat points outward from the ellipse)
            hist.push({ along, lateral, speed: c2.speed, clean: (-Math.sign(lateral)) * want > 0 })
            if (hist.length > 90) hist.shift()
        },
        classify() {
            const last = hist[hist.length - 1]
            const first = hist[0]
            const n = hist.length
            // centerline (lateral sign relative to want) crossings in the window
            let crossings = 0
            for (let i = 1; i < n; i++) if (hist[i].clean !== hist[i - 1].clean) crossings++
            const at60 = hist[Math.max(0, n - 61)]
            const at30 = hist[Math.max(0, n - 31)]
            const wrongAt60 = at60 && !at60.clean
            const wrongAt30 = at30 && !at30.clean
            const wrongNow = last && !last.clean
            let cls
            if (crossings >= 2) cls = 'OSCILLATING'
            else if (!wrongAt60 && wrongNow) cls = 'LATE'
            else if (wrongAt60) cls = 'NEVER'
            else cls = 'OTHER'
            return { cls, crossings, wrongAt60, wrongAt30, wrongNow, lastAlong: last ? last.along : null, lastLateral: last ? last.lateral : null, lastSpeed: last ? last.speed : null }
        },
    }
}

const counts = { MISS: {}, CLEAN: {} }
const perBay = { MISS: { sunny: 0, storm: 0 }, CLEAN: { sunny: 0, storm: 0 } }
const perHull = { MISS: {}, CLEAN: {} }
const samples = []

for (const seed of SEEDS) for (const bay of BAYS) {
    const gs = makeGame(seed, bay)
    // per-hull judged memory + trace arms
    const mem = gs.crafts.map(() => ({ judged: c0(gs, 0), traces: new Map() }))
    function c0(g, i) { return g.crafts[i].judged.slice() }
    let tick = 0
    while (tick < 240 * 60 && !gs.crafts.every((c) => c.finished)) {
        step(gs, autoPad(gs))
        tick++
        gs.crafts.forEach((c, i) => {
            const m = mem[i]
            // find pending gate for this hull
            let pi = c.judged.findIndex((j) => j === 0)
            if (pi < 0) pi = 0
            // arm/extend traces for the pending gate.
            // NOTE: never delete here — the trace must survive the tick where
            // judged flips 0 → ±1, or classify() finds nothing (probe bug #1).
            for (let gi = 0; gi < c.judged.length; gi++) {
                if (c.judged[gi] === 0) {
                    if (!m.traces.has(gi)) m.traces.set(gi, trace(gs, c, gi))
                    m.traces.get(gi).push(c)
                }
            }
            // transitions
            for (let gi = 0; gi < c.judged.length; gi++) {
                const was = m.judged[gi], now = c.judged[gi]
                if (was === 0 && now !== 0) {
                    const tr = m.traces.get(gi)
                    const kind = now === -1 ? 'MISS' : 'CLEAN'
                    perBay[kind][bay]++
                    perHull[kind][c.name] = (perHull[kind][c.name] || 0) + 1
                    if (tr) {
                        const r = tr.classify()
                        counts[kind][r.cls] = (counts[kind][r.cls] || 0) + 1
                        if (kind === 'MISS' && samples.length < 14) {
                            samples.push({ seed, bay, hull: c.name, gate: gi, color: gs.course.gates[gi].color, ...r })
                        }
                    }
                }
            }
            m.judged = c.judged.slice()
        })
    }
}

console.log('=== classification: MISS ==='); console.log(counts.MISS)
console.log('=== classification: CLEAN (control) ==='); console.log(counts.CLEAN)
console.log('per bay MISS:', perBay.MISS, ' CLEAN:', perBay.CLEAN)
console.log('per hull MISS:', perHull.MISS, ' CLEAN:', perHull.CLEAN)
console.log('\nmiss samples (first 14):')
for (const s of samples) console.log(`  seed ${s.seed} ${s.bay} ${s.hull} gate ${s.gate} ${s.color} → ${s.cls} (crossings ${s.crossings}, wrong@60 ${s.wrongAt60}, wrong@30 ${s.wrongAt30}, lastAlong ${(s.lastAlong ?? 0).toFixed(1)}, lastLateral ${(s.lastLateral ?? 0).toFixed(1)}, speed ${(s.lastSpeed ?? 0).toFixed(1)})`)