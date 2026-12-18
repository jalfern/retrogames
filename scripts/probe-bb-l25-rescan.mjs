// probe-bb-l25-rescan.mjs — #8635 measurement: does the 5b posture scan's
// promise expire? Replays plan(0) to the L25 attempt and, every RESCAN ticks
// (default 600), snapshots the live floater state and runs the 5b posture
// scan verbatim (floatPath window 900, huntPlan prove=false, step 6) on it.
// Prints the committing cells per row plus the floater position — if the
// cells vanish as the floater's x-center drifts, the hold's cached promise
// is stale and the wall is the expiry, not the geometry.
// Usage: node scripts/probe-bb-l25-rescan.mjs [rescan] [until]
import { makeGame, step } from '../src/games/BubbleBobble/sim.js'
import { CELL, COLS, FIELD_Y0, FLOOR_ROW } from '../src/games/BubbleBobble/levels.js'
import { plan, floatPath, huntPlan } from '../src/games/BubbleBobble/planner.js'

const RESCAN = Number(process.argv[2] ?? 600)
const UNTIL = Number(process.argv[3] ?? 11400)

const platTop = (row) => FIELD_Y0 + row * CELL
const stand = (lv, r, c) => c >= 0 && c < COLS && (r === FLOOR_ROW || lv.platforms.some((p) => p.row === r && c >= p.c0 && c <= p.c1))

// the 5b scan, verbatim (planner.js:1832-1853)
function postureScan(lv, levelT, free) {
    const cells = []
    const paths = free.map((e) => floatPath(e, levelT, 900))
    const fake = { lv, levelT }
    for (let r = 1; r <= FLOOR_ROW; r++) {
        for (let c = 0; c < COLS; c++) {
            if (!stand(lv, r, c)) continue
            const hp = { x: c * CELL + 8, y: platTop(r) - 8, onGround: true, vy: 0, inWater: false }
            let commit = false
            for (let k = 0; k < 900 && !commit; k += 6) {
                fake.levelT = levelT + k
                for (let fi = 0; fi < free.length; fi++) {
                    const ePh = { ...free[fi], x: paths[fi][k].x, y: paths[fi][k].y }
                    if (huntPlan(fake, hp, ePh, undefined, false)) { commit = true; break }
                }
            }
            if (commit) cells.push({ r, c })
        }
    }
    return cells
}

const r = plan(0)
const gs = makeGame(0)
let inLevel = false
let next = 0
let prevT = -1
for (const inp of r.script) {
    step(gs, inp)
    if (!inLevel && gs.level === 24) { inLevel = true; console.log(`L25 starts at levelT 0`) }
    if (!inLevel) continue
    if (gs.level !== 24) { console.log(`L25 attempt ended at levelT=${prevT} (level=${gs.level})`); break }
    if (gs.levelT < prevT) { next = 0; console.log(`-- L25 retry (levelT reset) --`) } // death retry: rescan grid restarts
    prevT = gs.levelT
    if (gs.levelT >= next && gs.levelT <= UNTIL) {
        const free = gs.enemies.filter((e) => e.state !== 'trap')
        const floats = free.filter((e) => e.state === 'float')
        const cells = postureScan(gs.lv, gs.levelT, floats)
        const rows = {}
        for (const cell of cells) (rows[cell.r] ||= []).push(cell.c)
        const rowStr = Object.entries(rows).map(([r, cs]) => `r${r}[${cs.join(',')}]`).join(' ')
        const f = floats.map((e) => `(${e.x.toFixed(0)},${e.y.toFixed(0)})`).join(' ')
        const p = gs.players[0]
        console.log(`t=${gs.levelT} floater=${f} pilot=(${p.x.toFixed(0)},${p.y}) cells=${cells.length} ${rowStr}`)
        next += RESCAN
    }
    if (gs.levelT > UNTIL) break
}