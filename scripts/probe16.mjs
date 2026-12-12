// probe16.mjs — rung 16 diagnosis: the anatomy of the rung-15 RESIDUE (Σ70).
//
// The rung-15 residue: 68/70 misses still WIDE (outside the course ellipse) at
// judgment, gate 3 alone eating 28 — the staging law squares the approach but
// the judgment circle is still the place the side is read. This probe decomposes
// every remaining miss by MECHANISM instead of assuming it:
//   • SKIP vs IN-CIRCLE: was the hull even inside GATE_R (9 m) at the judgment
//     flip, or did it pass the abeam line wide and get skipped (along > 14 /
//     progress)? A wide>9 miss can NEVER be an in-circle wrong-side read.
//   • The judgment read decomposed: sideJ = -(along*sin(skew) + sqLat*cos(skew))
//     — so a miss is either LATERALLY WRONG (sqCor < 0: the line never squared)
//     or LATERALLY CORRECT but READ WRONG by heading skew (sqCor >= 0, sideJ
//     wrong: the hull is on the right side of the buoy and its heading crosses
//     the buoy line at passage — the READ, not the line, is the disease).
//   • the LAW BLIND SPOT: ticks in the final 2 s where the hull is radially
//     wide (radialOff > 2) but laterally correct (sqCor >= 0) — staging and
//     ease BOTH read sqCor only, so a wide-but-lateral-correct hull gets no
//     law at all while drifting toward a skewed read.
//   • per-hull x per-gate matrix, and the staging-law liveness for rivals.
// Pure state reads only — zero rng draws anywhere (the lockstep rule).
import { makeGame, step, autoPad, RX, RZ } from '../src/games/TidalRush/sim.js'

// wide (outside the ellipse, +) or cutting inside (−) at a point
function radialOff(x, z) {
    const phi = Math.atan2(z, x)
    const rCourse = 1 / Math.sqrt((Math.cos(phi) / RX) ** 2 + (Math.sin(phi) / RZ) ** 2)
    return Math.hypot(x, z) - rCourse
}

const GATE_R = 9.0 // mirrors sim.js's GATE_R (not exported); pins keep it honest

function wrapPi(a) { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a }

const SEEDS = [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed]
const BAYS = ['sunny', 'storm']

const rows = []
let races = 0, p1 = 0, totMiss = 0

for (const seed of SEEDS) for (const bay of BAYS) {
    const gs = makeGame(seed, bay)
    // per-craft trackers: law blind-spot ticks + staging liveness in the window
    const T = gs.crafts.map(() => ({ blind: 0, stageSeen: 0, lastStageD: NaN, satTicks: 0 }))
    const mem = gs.crafts.map((c) => c.judged.slice())
    let tick = 0
    while (tick < 240 * 60 && !gs.crafts.every((c) => c.finished)) {
        step(gs, autoPad(gs))
        tick++
        gs.crafts.forEach((c, i) => {
            const t = T[i]
            const gi = c.judged.findIndex((j) => j === 0)
            const g = gi >= 0 ? gs.course.gates[gi] : null
            if (g && !c.airborne) {
                const lat = { x: g.tangent.z, z: -g.tangent.x }
                const sqLat = (c.x - g.x) * lat.x + (c.z - g.z) * lat.z
                const sqCor = (g.color === 'red' ? 1 : -1) * sqLat
                const d = Math.hypot(g.x - c.x, g.z - c.z)
                const wide = radialOff(c.x, c.z)
                // the blind spot: wide radially, correct laterally — no law reads it
                if (d < 40 && wide > 2 && sqCor >= 0) t.blind++
                // staging liveness (rivals only; the head has no staging law)
                if (c.id !== 0) {
                    const stCorr = sqCor
                    if (stCorr < 0 && d > 20 && d < 55) { t.stageSeen++; t.lastStageD = d }
                }
                if (Math.abs(c.steer) > 0.98 && d < 25) t.satTicks++
            }
            // judgment flips
            for (let k = 0; k < c.judged.length; k++) {
                if (mem[i][k] === 0 && c.judged[k] !== 0) {
                    if (c.judged[k] === -1) {
                        totMiss++
                        const gt = gs.course.gates[k]
                        const dx = c.x - gt.x, dz = c.z - gt.z
                        const d = Math.hypot(dx, dz)
                        const along = gt.tangent.x * dx + gt.tangent.z * dz
                        const hx = Math.sin(c.heading), hz = Math.cos(c.heading)
                        const sideJ = hx * dz - hz * dx
                        const wantJ = gt.color === 'red' ? -1 : 1
                        const lat = { x: gt.tangent.z, z: -gt.tangent.x }
                        const sqLat = dx * lat.x + dz * lat.z
                        const sqCor = (gt.color === 'red' ? 1 : -1) * sqLat
                        // heading skew vs the gate tangent (h = atan2(hx, hz))
                        const hAlign = Math.atan2(gt.tangent.x, gt.tangent.z)
                        const skew = wrapPi(c.heading - hAlign)
                        rows.push({
                            seed, bay, name: c.name, id: c.id, gi: k, color: gt.color,
                            inCircle: d < GATE_R, d: +d.toFixed(1), along: +along.toFixed(1),
                            sideJ: +sideJ.toFixed(2), sqCor: +sqCor.toFixed(1),
                            latWrong: sqCor < 0, skewDeg: +(skew * 180 / Math.PI).toFixed(0),
                            wide: +radialOff(c.x, c.z).toFixed(1),
                            spd: +c.speed.toFixed(1), air: c.airborne,
                            blind: t.blind, stage: t.stageSeen, sat: t.satTicks,
                        })
                    }
                    t.blind = 0; t.stageSeen = 0; t.satTicks = 0
                }
            }
            mem[i] = c.judged.slice()
        })
    }
    races++
    if (gs.crafts[0].finished && gs.rank === 1) p1++
}

// ---- aggregate --------------------------------------------------------------
const n = rows.length
const skip = rows.filter((r) => !r.inCircle).length
const circle = n - skip
const latWrong = rows.filter((r) => r.latWrong).length
const latRightReadWrong = rows.filter((r) => !r.latWrong).length
const blindMiss = rows.filter((r) => r.blind > 30).length // >0.5 s in the blind spot
const wideMiss = rows.filter((r) => r.wide > 0).length
const byGate = {}, byName = {}, byNameGate = {}
for (const r of rows) {
    byGate[r.gi] = (byGate[r.gi] || 0) + 1
    byName[r.name] = (byName[r.name] || 0) + 1
    const key = `${r.name}/g${r.gi}`
    byNameGate[key] = (byNameGate[key] || 0) + 1
}
const g3 = rows.filter((r) => r.gi === 3)

console.log(`races ${races}  P1 ${p1}/${races}  Σ misses ${totMiss}`)
console.log(`MECHANISM: skip (never entered the circle) ${skip}/${n}   in-circle wrong-side ${circle}/${n}`)
console.log(`SIDE READ: laterally WRONG ${latWrong}/${n}   laterally CORRECT but read WRONG (heading skew) ${latRightReadWrong}/${n}`)
console.log(`wide ${wideMiss}/${n}   blind-spot (>0.5 s wide-but-lateral-correct, no law reads it) ${blindMiss}/${n}`)
console.log(`byGate ${JSON.stringify(byGate)}`)
console.log(`byName ${JSON.stringify(byName)}`)
console.log(`gate3: ${g3.length} misses — skip ${g3.filter((r) => !r.inCircle).length}, latWrong ${g3.filter((r) => r.latWrong).length}, skew-read ${g3.filter((r) => !r.latWrong).length}`)
console.log(`byName/Gate ${JSON.stringify(byNameGate)}`)
console.log('\nper-miss rows:')
console.log(' seed bay name gi color circle d along sideJ sqCor skew wide spd air blind stage sat')
for (const r of rows) {
    console.log(` ${String(r.seed).padStart(6)} ${r.bay.padEnd(5)} ${r.name.padEnd(6)} ${r.gi} ${r.color.padEnd(6)} ${r.inCircle ? 1 : 0} ${String(r.d).padStart(5)} ${String(r.along).padStart(5)} ${String(r.sideJ).padStart(6)} ${String(r.sqCor).padStart(5)} ${String(r.skewDeg).padStart(4)} ${String(r.wide).padStart(5)} ${String(r.spd).padStart(5)} ${r.air ? 1 : 0} ${String(r.blind).padStart(4)} ${String(r.stage).padStart(4)} ${String(r.sat).padStart(4)}`)
}
