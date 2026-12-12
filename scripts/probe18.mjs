// probe18.mjs — rung 18 diagnosis: the anatomy of the rung-17 RESIDUE (Σ69).
//
// Rung 17 shipped the drift-derivative convergence (W9/R55/K0.35/B0.4) and moved
// Σ70 → Σ69. The residue re-decomposed by probe16: 51/69 laterally WRONG,
// 18/69 laterally CORRECT but read WRONG (skew), 34/69 blind-spot. The rival
// misses (MAKO 15 + TUNDRA 14 — KAI's 40 are the head metric, untouchable) split
// into three visible classes:
//   • A: wide-correct skips — red gates, sqCor 2.7–12.5 at judgment, d 10.8–17.9.
//     The drift law's OWN class (gate: sqCorrect > 9). Why did it not converge them?
//   • B: hairline wrong-side reads — yellow gates, IN circle, |sqCor| 0.1–4.1.
//     The opposing class rung 17 named; the balance argument says converging A
//     eats B. Measured here, not assumed.
//   • C: wide wrong-side skips — sqCor < 0 AND d > 9. Staging's class (20–55 m)
//     but inside STAGE_R0 only the plain target + ease read them.
//
// This probe replays the last WINDOW ticks before every rival judgment flip and
// records the LAW's own reads per tick (recomputed pure — zero rng draws, the
// lockstep stream never moves):
//   • drift gate fire: grounded, un-armed, dGate < 55, sqCorrect > 9
//   • drift active: fired AND widen > 0 (the bias actually applied)
//   • steer saturation: |steer| > 0.98 — a saturated plain steer CLAMPS the bias
//     away (the bias can only ADD inward steer inside the ±1 ceiling)
//   • widen magnitude while firing — is the disease slow-stable or fast-widening?
//   • sqCor trajectory: entry value vs judgment value — late-fire or stuck-wide?
// Pure state reads only. The 24-race protocol is probe16's (12 seeds × 2 bays).
import { makeGame, step, autoPad } from '../src/games/TidalRush/sim.js'

const GATE_R = 9.0 // mirrors sim.js's GATE_R (not exported); pins keep it honest
const DRIFT_W = 9, DRIFT_R = 55 // mirrors the shipped constants; pins keep them honest
const WINDOW = 300 // 5 s of ticks before the flip — the approach window

const SEEDS = [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed]
const BAYS = ['sunny', 'storm']

const rows = []

for (const seed of SEEDS) for (const bay of BAYS) {
    const gs = makeGame(seed, bay)
    // per-craft rolling window of law reads for the PENDING gate
    const W = gs.crafts.map(() => [])
    const mem = gs.crafts.map((c) => c.judged.slice())
    let tick = 0
    while (tick < 240 * 60 && !gs.crafts.every((c) => c.finished)) {
        step(gs, autoPad(gs))
        tick++
        gs.crafts.forEach((c, i) => {
            // judgment flips FIRST — the window must hold the ticks BEFORE the
            // flip, never the post-flip tick aimed at the next gate
            for (let k = 0; k < c.judged.length; k++) {
                if (mem[i][k] === 0 && c.judged[k] !== 0) {
                    if (c.judged[k] === -1 && c.id !== 0) {
                        const gt = gs.course.gates[k]
                        const dx = c.x - gt.x, dz = c.z - gt.z
                        const d = Math.hypot(dx, dz)
                        const along = gt.tangent.x * dx + gt.tangent.z * dz
                        const lat = { x: gt.tangent.z, z: -gt.tangent.x }
                        const sqCor = (gt.color === 'red' ? 1 : -1) * ((c.x - gt.x) * lat.x + (c.z - gt.z) * lat.z)
                        const w = W[i]
                        const fired = w.filter((t) => t.fired)
                        const act = w.filter((t) => t.act)
                        const cls = d < GATE_R
                            ? (sqCor < 0 ? 'B-hairline-wrong' : 'skew-read')
                            : (sqCor > 0 ? 'A-wide-correct' : 'C-wide-wrong')
                        rows.push({
                            seed, bay, name: c.name, gi: k, color: gt.color, cls,
                            d: +d.toFixed(1), sqCor: +sqCor.toFixed(1),
                            winTicks: w.length,
                            fireTicks: fired.length,
                            actTicks: act.length,
                            meanWiden: act.length ? +(act.reduce((s, t) => s + t.widen, 0) / act.length).toFixed(2) : null,
                            maxWiden: act.length ? +Math.max(...act.map((t) => t.widen)).toFixed(2) : null,
                            satFrac: fired.length ? +(fired.filter((t) => t.sat).length / fired.length).toFixed(2) : null,
                            sqCorEntry: w.length ? +w[0].sqCor.toFixed(1) : null,
                            airFrac: w.length ? +(w.filter((t) => t.air).length / w.length).toFixed(2) : null,
                        })
                    }
                    W[i].length = 0
                }
            }
            mem[i] = c.judged.slice()
            // push the pending gate's law reads for the window. After a flip the
            // window was just reset, so this seeds the NEXT gate's approach —
            // the miss record above already used the pre-flip window.
            const gi = c.judged.findIndex((j) => j === 0)
            if (gi >= 0 && c.id !== 0) {
                const gt = gs.course.gates[gi]
                const lat = { x: gt.tangent.z, z: -gt.tangent.x }
                const sqLat = (c.x - gt.x) * lat.x + (c.z - gt.z) * lat.z
                const sqCor = (gt.color === 'red' ? 1 : -1) * sqLat
                const d = Math.hypot(gt.x - c.x, gt.z - c.z)
                const drSign = gt.color === 'red' ? 1 : -1
                const widen = c.speed * drSign * (Math.sin(c.heading) * lat.x + Math.cos(c.heading) * lat.z)
                const fired = !c.airborne && c.trickArmed === 0 && d < DRIFT_R && sqCor > DRIFT_W
                const w = W[i]
                w.push({ d, sqCor, widen, fired, act: fired && widen > 0, sat: Math.abs(c.steer) > 0.98, air: c.airborne, along: gt.tangent.x * (c.x - gt.x) + gt.tangent.z * (c.z - gt.z) })
                if (w.length > WINDOW) w.shift()
            }
        })
    }
}

// ---- aggregate --------------------------------------------------------------
const n = rows.length
const byCls = {}, byNameCls = {}, byBayCls = {}
for (const r of rows) {
    byCls[r.cls] = (byCls[r.cls] || 0) + 1
    const key = `${r.name}/${r.cls}`
    byNameCls[key] = (byNameCls[key] || 0) + 1
    const bk = `${r.bay}/${r.cls}`
    byBayCls[bk] = (byBayCls[bk] || 0) + 1
}
console.log(`rival misses ${n}  classes ${JSON.stringify(byCls)}`)
console.log(`byName/class ${JSON.stringify(byNameCls)}`)
console.log(`byBay/class ${JSON.stringify(byBayCls)}`)

for (const cls of ['A-wide-correct', 'B-hairline-wrong', 'C-wide-wrong']) {
    const rs = rows.filter((r) => r.cls === cls)
    if (!rs.length) continue
    const fired = rs.filter((r) => r.fireTicks > 0).length
    const act = rs.filter((r) => r.actTicks > 0).length
    const satHi = rs.filter((r) => r.satFrac !== null && r.satFrac > 0.8).length
    const meanW = rs.filter((r) => r.meanWiden !== null).map((r) => r.meanWiden)
    console.log(`\n${cls} (${rs.length}): drift gate fired ${fired}, bias active ${act}, sat>0.8 ${satHi}`)
    if (meanW.length) console.log(`  mean widen while active: ${meanW.map((v) => v.toFixed(1)).join(' ')}`)
    console.log(`  sqCor entry→judge: ${rs.map((r) => `${r.sqCorEntry}→${r.sqCor}`).join(' ')}`)
    console.log(`  per-miss: ` + rs.map((r) => `[${r.name} g${r.gi} ${r.bay === 'sunny' ? 'sun' : 'stm'}${r.seed} d${r.d} sq${r.sqCor} fire${r.fireTicks} act${r.actTicks} w${r.meanWiden ?? '-'} sat${r.satFrac ?? '-'} air${r.airFrac}]`).join('\n           '))
}
