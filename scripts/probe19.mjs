// probe19.mjs — rung 19 diagnosis: the anatomy of the A/C residue (Σ69).
//
// Rung 18 spent the gust-compensation family and left the rival residue split:
//   • A-wide-correct 16 — entry wrong-side −10..−15, overshoot to +0.7..+12.5,
//     never close the 9 m circle. "Turn-limited overshoot."
//   • C-wide-wrong 4 — the crossing never finishes (sqCor < 0, d > 9 at flip).
// KAI's 40 are the head metric (plain line by design, untouchable); gate 3's
// 28 are 22 KAI's. This probe decomposes A + C the way probe18 did A/B/C:
//   • WHICH skip rule fires: along > 14 (geometry) vs progress > targetArc + 14
//     (arc overshoot). A rows with d < 14 at the flip can only be the progress
//     rule — the hull cuts the corner and the centerline projection runs ahead.
//   • WHERE the crossing happens: first tick sqCor >= 0 — upstream of the buoy
//     (along < 0, runway remains) or downstream (along > 0, already too late).
//   • CLOSEST APPROACH: min d in the window + its sqCor — was the circle
//     closable (minD ~9) or never on a reaching line (minD >> 9)?
//   • Was the hull TURN-LIMITED: steer saturation fraction, speed at the flip,
//     airFrac (the air canon fences every steer law; authority ×0.35).
//   • Did the shipped laws engage: drift fire/act (sqCorrect > 9 + widen > 0),
//     staging reads (wrong side, 20–55 m, grounded), ease reads (wrong side,
//     dGate < 35, speed > 10).
// Pure state reads only — zero rng draws, the lockstep stream never moves.
// The 24-race protocol is probe16's (12 seeds × 2 bays).
import { makeGame, step, autoPad } from '../src/games/TidalRush/sim.js'

const GATE_R = 9.0 // mirrors sim.js's GATE_R (not exported); pins keep it honest
const DRIFT_W = 9, DRIFT_R = 55 // mirrors the shipped constants; pins keep them honest
const SQ_EASE_R = 35, SQ_EASE_V = 10 // rung 14's ease window; pins keep them honest
const STAGE_R0 = 20, STAGE_R1 = 55 // rung 15's staging window
const SKIP_MARGIN = 14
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
                        const w = W[i]
                        // THE JUDGMENT STATE IS THE WINDOW'S LAST ENTRY: the flip
                        // is detected in tick T's forEach, BEFORE the push for
                        // tick T — so w[w.length-1] holds P(T−1) with the PRE-advance
                        // targetArc, exactly the state stepCraft judged with. The
                        // post-step read is one tick past judgment AND one gate
                        // past syncTarget's advance (po reads −spacing there).
                        const J = w[w.length - 1]
                        const gt = gs.course.gates[k]
                        const d = J.d, sqCor = J.sqCor, along = J.along, progOver = J.po
                        const ruleAlong = along > SKIP_MARGIN
                        const ruleProg = progOver > SKIP_MARGIN
                        // the crossing: first tick in the window where sqCor >= 0
                        // after a negative entry — upstream (along < 0) = runway
                        // remained; downstream (along > 0) = crossed too late.
                        let cross = null
                        for (let t = 0; t < w.length; t++) {
                            if (w[t].sqCor >= 0 && (t === 0 || w[t - 1].sqCor < 0)) {
                                cross = w[t]
                                break
                            }
                        }
                        // closest approach in the window
                        let minD = null
                        for (const t of w) if (minD === null || t.d < minD.d) minD = t
                        const fired = w.filter((t) => t.fired)
                        const act = w.filter((t) => t.act)
                        const cls = d < GATE_R
                            ? (sqCor < 0 ? 'B-hairline-wrong' : 'skew-read')
                            : (sqCor > 0 ? 'A-wide-correct' : 'C-wide-wrong')
                        if (cls === 'A-wide-correct' || cls === 'C-wide-wrong') {
                            rows.push({
                                seed, bay, name: c.name, gi: k, color: gt.color, cls, lap: c.lap,
                                d: +d.toFixed(1), sqCor: +sqCor.toFixed(1),
                                along: +along.toFixed(1), progOver: +progOver.toFixed(1),
                                rule: ruleAlong ? 'along' : (ruleProg ? 'progress' : '???'),
                                entry: w.length ? +w[0].sqCor.toFixed(1) : null,
                                crossAlong: cross ? +cross.along.toFixed(1) : null,
                                crossD: cross ? +cross.d.toFixed(1) : null,
                                crossSpeed: cross ? +cross.speed.toFixed(1) : null,
                                crossAir: cross ? cross.air : null,
                                crossTickPct: cross && w.length ? +(100 * w.indexOf(cross) / w.length).toFixed(0) : null,
                                minD: minD ? +minD.d.toFixed(1) : null,
                                minDSqCor: minD ? +minD.sqCor.toFixed(1) : null,
                                finSpeed: +c.speed.toFixed(1),
                                airFrac: w.length ? +(w.filter((t) => t.air).length / w.length).toFixed(2) : null,
                                satFrac: fired.length ? +(fired.filter((t) => t.sat).length / fired.length).toFixed(2) : null,
                                fireTicks: fired.length,
                                actTicks: act.length,
                                meanWiden: act.length ? +(act.reduce((s, t) => s + t.widen, 0) / act.length).toFixed(2) : null,
                                stageTicks: w.filter((t) => t.stage).length,
                                easeTicks: w.filter((t) => t.ease).length,
                                winTicks: w.length,
                            })
                        }
                    }
                    W[i].length = 0
                }
            }
            mem[i] = c.judged.slice()
            // push the pending gate's law reads for the window (probe18 pattern)
            const gi = c.judged.findIndex((j) => j === 0)
            if (gi >= 0 && c.id !== 0) {
                const gt = gs.course.gates[gi]
                const lat = { x: gt.tangent.z, z: -gt.tangent.x }
                const sqLat = (c.x - gt.x) * lat.x + (c.z - gt.z) * lat.z
                const sqCor = (gt.color === 'red' ? 1 : -1) * sqLat
                const d = Math.hypot(gt.x - c.x, gt.z - c.z)
                const along = gt.tangent.x * (c.x - gt.x) + gt.tangent.z * (c.z - gt.z)
                const drSign = gt.color === 'red' ? 1 : -1
                const widen = c.speed * drSign * (Math.sin(c.heading) * lat.x + Math.cos(c.heading) * lat.z)
                const fired = !c.airborne && c.trickArmed === 0 && d < DRIFT_R && sqCor > DRIFT_W
                const stage = sqCor < 0 && d > STAGE_R0 && d < STAGE_R1 && !c.airborne
                const ease = !c.airborne && c.trickArmed === 0 && d < SQ_EASE_R && sqCor < 0 && c.speed > SQ_EASE_V
                const w = W[i]
                // po is one tick stale (progress updates from the PRE-drive
                // position at the top of stepCraft) — ~0.2 m at race speed,
                // immaterial against the 14 m threshold except at the boundary.
                w.push({ d, sqCor, widen, fired, act: fired && widen > 0, sat: Math.abs(c.steer) > 0.98, air: c.airborne, along, speed: c.speed, stage, ease, po: c.progress - c.targetArc })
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
    byNameCls[`${r.name}/${r.cls}`] = (byNameCls[`${r.name}/${r.cls}`] || 0) + 1
    byBayCls[`${r.bay}/${r.cls}`] = (byBayCls[`${r.bay}/${r.cls}`] || 0) + 1
}
console.log(`A/C residue ${n}  classes ${JSON.stringify(byCls)}`)
console.log(`byName/class ${JSON.stringify(byNameCls)}`)
console.log(`byBay/class ${JSON.stringify(byBayCls)}`)

for (const cls of ['A-wide-correct', 'C-wide-wrong']) {
    const rs = rows.filter((r) => r.cls === cls)
    if (!rs.length) continue
    const ruleA = rs.filter((r) => r.rule === 'along').length
    const ruleP = rs.filter((r) => r.rule === 'progress').length
    const crossUp = rs.filter((r) => r.crossAlong !== null && r.crossAlong < 0).length
    const crossDown = rs.filter((r) => r.crossAlong !== null && r.crossAlong >= 0).length
    const crossNone = rs.filter((r) => r.crossAlong === null).length
    const fired = rs.filter((r) => r.fireTicks > 0).length
    const act = rs.filter((r) => r.actTicks > 0).length
    console.log(`\n${cls} (${rs.length}): rule along ${ruleA} / progress ${ruleP} / ??? ${rs.length - ruleA - ruleP}`)
    console.log(`  laps ${JSON.stringify(rs.reduce((m, r) => (m[r.lap] = (m[r.lap] || 0) + 1, m), {}))}`)
    console.log(`  crossing: upstream(along<0) ${crossUp}, downstream ${crossDown}, never ${crossNone}`)
    console.log(`  drift fire ${fired}, bias active ${act}; stage-read rows ${rs.filter((r) => r.stageTicks > 0).length}, ease-read rows ${rs.filter((r) => r.easeTicks > 0).length}`)
    console.log(`  minD: ${rs.map((r) => r.minD).join(' ')}  (sqCor at minD: ${rs.map((r) => r.minDSqCor).join(' ')})`)
    console.log(`  per-miss: ` + rs.map((r) => `[${r.name} g${r.gi}L${r.lap} ${r.bay === 'sunny' ? 'sun' : 'stm'}${r.seed} ${r.color} d${r.d} sq${r.sqCor} al${r.along} po${r.progOver} ${r.rule} ent${r.entry} cr${r.crossAlong ?? 'NEVER'}${r.crossAlong !== null ? `@${r.crossSpeed}mps${r.crossAir ? '/air' : ''}` : ''} min${r.minD}/${r.minDSqCor} fire${r.fireTicks} act${r.actTicks} w${r.meanWiden ?? '-'} sat${r.satFrac ?? '-'} air${r.airFrac} st${r.stageTicks} ea${r.easeTicks}]`).join('\n           '))
}