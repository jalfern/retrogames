// probe-bb-floatcommit.mjs — Direction B audit (#7607 stage 8): at the L3
// stall, WHICH standable cells can trap the floater at all — jump-fire (the
// 1b hunt's own huntPlan scan, on a synthetic grounded pilot at the cell) or
// stand fire (the engage branch's band: |e.y - (p.y-2)| < 14 within 130px)?
// The sweep phase is sampled over a full x-period so a cell that commits only
// at some phases still counts. Also dumps the level's platform layout.
import { makeGame, step } from '../src/games/BubbleBobble/sim.js'
import { plan, huntPlan, floatPath } from '../src/games/BubbleBobble/planner.js'
import { CELL, COLS, FIELD_Y0, FLOOR_ROW } from '../src/games/BubbleBobble/levels.js'

const stand = (lv, r, c) => c >= 0 && c < COLS && (r === FLOOR_ROW || lv.platforms.some((p) => p.row === r && c >= p.c0 && c <= p.c1))
const platTop = (row) => FIELD_Y0 + row * CELL

// Replay the census run to the first L3 stall (walkers cleared at lt=925).
const r = plan(0)
const gs = makeGame(0)
let inL3 = false
let snap = null
for (const inp of r.script) {
    step(gs, inp)
    if (!inL3 && gs.levelPhase === 'clear' && gs.level + 1 === 3) { /* passed */ }
    if (!inL3 && gs.enemies.length && gs.level + 1 === 3 && gs.levelPhase === 'play') inL3 = true
    if (inL3 && gs.levelT >= 1050) {
        const fl = gs.enemies.find((e) => e.state === 'float')
        if (fl) {
            snap = {
                lv: gs.lv, levelT: gs.levelT,
                p: { x: gs.players[0].x, y: gs.players[0].y },
                fl: { kind: fl.kind, x: fl.x, y: fl.y, phase: fl.phase, angry: fl.angry, angryUntil: fl.angryUntil },
                walkers: gs.enemies.filter((e) => e.state !== 'float').length,
            }
        }
        break
    }
    gs.events.length = 0
}
if (!snap) { console.log('no L3 floater snapshot found'); process.exit(1) }

console.log(`L3 stall snapshot: lt=${snap.levelT} pilot=(${snap.p.x.toFixed(0)},${snap.p.y.toFixed(0)}) floater=${snap.fl.kind}@(${snap.fl.x.toFixed(0)},${snap.fl.y.toFixed(0)}) phase=${snap.fl.phase} others=${snap.walkers}`)
console.log(`platform layout (rows with standable cells):`)
for (let rr = 1; rr <= FLOOR_ROW; rr++) {
    const spans = snap.lv.platforms.filter((p) => p.row === rr).map((p) => `c${p.c0}-${p.c1}`).join(' ')
    const cells = []
    for (let c = 0; c < COLS; c++) if (stand(snap.lv, rr, c)) cells.push(c)
    console.log(`  row ${String(rr).padStart(2)} y=${String(platTop(rr) - 8).padStart(3)}: ${cells.length} cells [${cells.join(',')}] ${spans}`)
}

// The floater's path over the audit window, and the audit itself.
const WINDOW = 900
const path = floatPath(snap.fl, snap.levelT, WINDOW)
let ymin = Infinity, ymax = -Infinity, xmin = Infinity, xmax = -Infinity
for (const pt of path) { ymin = Math.min(ymin, pt.y); ymax = Math.max(ymax, pt.y); xmin = Math.min(xmin, pt.x); xmax = Math.max(xmax, pt.x) }
console.log(`\nsweep over ${WINDOW}t: x [${xmin.toFixed(0)},${xmax.toFixed(0)}] y [${ymin.toFixed(0)},${ymax.toFixed(0)}]`)

const fakeGs = { lv: snap.lv, levelT: snap.levelT }
const rows = []
for (let rr = 1; rr <= FLOOR_ROW; rr++) {
    const py = platTop(rr) - 8
    let huntCells = [], standCells = []
    for (let c = 0; c < COLS; c++) {
        if (!stand(snap.lv, rr, c)) continue
        const px = c * CELL + 8
        // stand fire: the engage branch fires when |e.y - p.y| < 14 on the
        // ground within 130px — the bubble flies at p.y - 2, so the floater
        // must enter [py-16, py+14] while within reach.
        let standHit = false
        for (let k = 0; k < WINDOW; k += 2) {
            if (Math.abs(path[k].y - (py - 2)) < 14 && Math.abs(path[k].x - px) < 130) { standHit = true; break }
        }
        if (standHit) standCells.push(c)
        // jump-fire hunt: the 1b scan on a synthetic grounded pilot.
        let huntHit = -1
        for (let k = 0; k < WINDOW; k += 4) {
            const ePh = { ...snap.fl, x: path[k].x, y: path[k].y }
            const hp = { x: px, y: py, onGround: true, vy: 0, inWater: false }
            fakeGs.levelT = snap.levelT + k
            const hp2 = huntPlan(fakeGs, hp, ePh)
            if (hp2) { huntHit = k; break }
        }
        if (huntHit >= 0) huntCells.push(c)
    }
    rows.push({ r: rr, y: py, hunt: huntCells, stand: standCells })
    console.log(`row ${String(rr).padStart(2)} y=${String(py).padStart(3)}: hunt-committable [${huntCells.join(',')}]  stand-band [${standCells.join(',')}]`)
}

// Where is the nearest hunt-committable cell from the stalled pilot?
const pr = Math.round((snap.p.y - FIELD_Y0) / CELL)
const pc = Math.max(0, Math.min(COLS - 1, Math.floor(snap.p.x / CELL)))
let best = null
for (const row of rows) for (const c of row.hunt) {
    const d = Math.abs(c - pc) + Math.abs(row.r - pr)
    if (!best || d < best.d) best = { r: row.r, c, d }
}
console.log(`\npilot at row ${pr} col ${pc}; nearest hunt-committable cell: ${best ? `row ${best.r} col ${best.c} (manhattan ${best.d})` : 'NONE — no standable cell traps this floater at any phase'}`)