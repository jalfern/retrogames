// probe15.mjs — rung 15 diagnosis: the anatomy of the rung-14 RESIDUE.
//
// Rung 14 cut Σ misses 228→162; the honest residue "tracks the airborne-launch
// anatomy" (README rung 14). This probe measures that claim per miss instead
// of assuming it: for every gate miss across the 24-race protocol it records
//   • airborne at judgment? (the air law cannot reach a mid-air judgment)
//   • the last launch before judgment: tick, correct-side position at launch,
//     speed at launch, trickArmed at launch (2/3 = brake commits — rung 8)
//   • whether the hull landed before judgment, and its correct-side then
//   • steer saturation (|steer|>0.98) in the final second before judgment
//   • whether the rung-14 ease was live in the final grounded window
// Pure state reads only — zero rng draws anywhere (the lockstep rule).
import { makeGame, step, autoPad, SQ_EASE_R, SQ_EASE_V, SQ_EASE_F, RX, RZ } from '../src/games/TidalRush/sim.js'

// wide (outside the ellipse, +) or cutting inside (−) at the judgment point
function radialOff(x, z) {
    const phi = Math.atan2(z, x)
    const rCourse = 1 / Math.sqrt((Math.cos(phi) / RX) ** 2 + (Math.sin(phi) / RZ) ** 2)
    return Math.hypot(x, z) - rCourse
}

const SEEDS = [7, 8, 12, 42, 99, 1234, 2026, 3141, 5150, 6168, 424242, 0x5eed]
const BAYS = ['sunny', 'storm']

function sqCorrectOf(c, g) {
    const lat = { x: g.tangent.z, z: -g.tangent.x }
    const sqLat = (c.x - g.x) * lat.x + (c.z - g.z) * lat.z
    return (g.color === 'red' ? 1 : -1) * sqLat
}

const rows = []
let races = 0, p1 = 0, totMiss = 0

for (const seed of SEEDS) for (const bay of BAYS) {
    const gs = makeGame(seed, bay)
    // per-craft trackers
    const T = gs.crafts.map(() => ({
        air: false, launchTick: -1, launchCorr: NaN, launchSpeed: NaN, launchArmed: 0,
        landTick: -1, landCorr: NaN, satTicks: 0, easeSeen: 0, groundedStreak: 0,
    }))
    const mem = gs.crafts.map((c) => c.judged.slice())
    let tick = 0
    while (tick < 240 * 60 && !gs.crafts.every((c) => c.finished)) {
        step(gs, autoPad(gs))
        tick++
        gs.crafts.forEach((c, i) => {
            const t = T[i]
            const gi = c.judged.findIndex((j) => j === 0)
            const g = gi >= 0 ? gs.course.gates[gi] : null
            // launch / landing edges
            if (c.airborne && !t.air && g) {
                t.launchTick = tick; t.launchCorr = sqCorrectOf(c, g)
                t.launchSpeed = c.speed; t.launchArmed = c.trickArmed
            }
            if (!c.airborne && t.air && g) { t.landTick = tick; t.landCorr = sqCorrectOf(c, g) }
            t.air = c.airborne
            // steer saturation + ease liveness in the approach window
            if (g && !c.airborne) {
                const dGate = Math.hypot(g.x - c.x, g.z - c.z)
                if (dGate < SQ_EASE_R && sqCorrectOf(c, g) < 0 && c.speed > SQ_EASE_V) t.easeSeen++
                if (Math.abs(c.steer) > 0.98 && dGate < 25) t.satTicks++
            }
            // judgment flips
            for (let k = 0; k < c.judged.length; k++) {
                if (mem[i][k] === 0 && c.judged[k] !== 0) {
                    if (c.judged[k] === -1) {
                        totMiss++
                        rows.push({
                            seed, bay, name: c.name, gi: k, color: gs.course.gates[k].color,
                            air: c.airborne,
                            sinceLaunch: tick - t.launchTick,
                            launchCorr: +t.launchCorr.toFixed(1),
                            launchSpeed: +t.launchSpeed.toFixed(1),
                            launchArmed: t.launchArmed,
                            landed: t.landTick > t.launchTick,
                            landCorr: t.landCorr > t.launchTick ? +t.landCorr.toFixed(1) : NaN,
                            speed: +c.speed.toFixed(1),
                            wide: +radialOff(c.x, c.z).toFixed(1),
                            sat: t.satTicks, ease: t.easeSeen,
                        })
                    }
                    // clean judgments reset the trackers' relevance
                    t.launchTick = -1; t.landTick = -1; t.satTicks = 0; t.easeSeen = 0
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
const airAtJudge = rows.filter((r) => r.air).length
const launched = rows.filter((r) => r.sinceLaunch >= 0 && r.sinceLaunch < 240) // within 4 s
const noLaunch = rows.filter((r) => r.sinceLaunch < 0 || r.sinceLaunch >= 240)
const wrongAtLaunch = launched.filter((r) => r.launchCorr < 0).length
const thrownWide = launched.filter((r) => r.launchCorr >= 0).length
const armedLaunch = launched.filter((r) => r.launchArmed === 2 || r.launchArmed === 3).length
const satRun = rows.filter((r) => r.sat > 45).length
const easeLive = rows.filter((r) => r.ease > 0).length
const byGate = {}
for (const r of rows) byGate[r.gi] = (byGate[r.gi] || 0) + 1
const byBay = {}
for (const r of rows) byBay[r.bay] = (byBay[r.bay] || 0) + 1
const byName = {}
for (const r of rows) byName[r.name] = (byName[r.name] || 0) + 1
const wide = rows.filter((r) => r.wide > 0).length
const inside = rows.filter((r) => r.wide <= 0).length
const g3wide = rows.filter((r) => r.gi === 3 && r.wide > 0).length
const g3 = rows.filter((r) => r.gi === 3).length

console.log(`races ${races}  P1 ${p1}/${races}  Σ misses ${totMiss}  byBay ${JSON.stringify(byBay)}  byGate ${JSON.stringify(byGate)}`)
console.log(`byName ${JSON.stringify(byName)}`)
console.log(`at judgment: WIDE (outside the ellipse) ${wide}   inside/cutting ${inside}   gate3 wide ${g3wide}/${g3}`)
console.log(`airborne AT judgment: ${airAtJudge}/${n}   launched within 4 s: ${launched.length}   no recent launch: ${noLaunch.length}`)
console.log(`of launched: wrong side AT launch ${wrongAtLaunch}  thrown wide BY the air/landing ${thrownWide}  brake-armed at launch ${armedLaunch}`)
console.log(`steer saturated >0.75 s in the approach: ${satRun}/${n}   rung-14 ease live somewhere in the window: ${easeLive}/${n}`)
console.log('\nper-miss rows (first 40):')
console.log(' seed bay name gi color air sinceLaunch launchCorr launchSpd armed landed landCorr spd wide sat ease')
for (const r of rows.slice(0, 40)) {
    console.log(` ${r.seed} ${r.bay} ${r.name} ${r.gi} ${r.color} ${r.air ? 1 : 0} ${String(r.sinceLaunch).padStart(6)} ${String(r.launchCorr).padStart(8)} ${String(r.launchSpeed).padStart(8)} ${r.launchArmed} ${r.landed ? 1 : 0} ${String(r.landCorr).padStart(8)} ${String(r.speed).padStart(5)} ${String(r.wide).padStart(6)} ${String(r.sat).padStart(4)} ${String(r.ease).padStart(4)}`)
}