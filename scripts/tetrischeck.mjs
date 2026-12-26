// tetrischeck — TETRIS (NES) audited in plain Node, no browser.
//
// The contract: sim.js is pure (state, input), so the gravity table, DAS,
// soft-drop cadence, the scoring ledger, the level curve and the RNG are all
// provable offline against the SAME code the tab runs. The autopilot that the
// attract demo replays must clear lines and keep the well alive (the game can
// be won), and every run must be hash-for-hash deterministic.
//
// The piece generator is a 16-bit LFSR, pinned to its maximal 65535-state
// period: over that period piece = state % 7 gives residues
// [9362,9363,9362,9362,9362,9362,9362] — the skew is a documented NES
// property, and a "cleaner" generator that erased it would be a different
// game. The reroll rule (a piece equal to the previous is rerolled once) is
// pinned both as an exact shadow model and as "repeats are rarer, not banned".

import {
    newGame, step, gravityFrames, GRAVITY, DAS_DELAY, DAS_REPEAT, SOFT_FRAMES,
    entryDelay, clearDelayFrames, CLEAR_STEPS, CLEAR_STEP_FRAMES,
    SCORE_LINES, SCORE_CAP, COLS, ROWS, SPAWN_X, SPAWN_Y, cellsOf, fits,
    drawPiece, lfsr16, levelFromLines, stateHash, SHAPES, PIECE_NAMES, resting,
    B_TARGET, HEIGHT_ROWS, GARBO, linesRemain, mergeTop3,
} from '../src/games/Tetris/sim.js'
import { choosePlan, driveInput, nextDemoLevel, DEMO_LEVELS, provePlan, viasFor } from '../src/games/Tetris/planner.js'
import { musicStep, TET_MUSIC_STEPS } from '../src/games/Tetris/music.js'
import { Report } from './lib/harness.mjs'
import { MESSAGES, PRESS } from '../src/games/Tetris/attract.js'
import { readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { plant, pull } from './lib/mutateguard.mjs'

const r = new Report('tetrischeck')
r.info('boot', 'sim.js + planner.js imported in Node, zero DOM, zero Math.random')

// ---------------------------------------------------------- gravity table ----
// Expectation is the literal NTSC table, NOT the sim's own GRAVITY constant —
// a check that imports the number it audits cannot see the number change.
// The literal NES NTSC table, L0..L28 — NOT the sim's own GRAVITY constant,
// a check that imports the number it audits cannot see the number change.
const NES_TABLE = [48, 43, 38, 33, 28, 23, 18, 13, 8, 6,
    5, 5, 5, 4, 4, 4, 3, 3, 3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2]
for (let L = 0; L <= 28; L++) {
    const s = newGame(L, 7)
    const y0 = s.cur.y
    let t = 0
    while (s.cur.y === y0 && !s.over && t < 1000) { step(s, {}); t++ }
    r.check(`gravity L${L} = ${NES_TABLE[L]} frames/row`, t === NES_TABLE[L], `first row after ${t} ticks`)
}
r.check('gravity L29+ holds at 1 frame/row (the NES floor, no level cap below it)',
    gravityFrames(29) === 1 && gravityFrames(50) === 1 && gravityFrames(99) === 1,
    `L29=${gravityFrames(29)} L50=${gravityFrames(50)} L99=${gravityFrames(99)}`)

// ------------------------------------------------------------------ DAS ----
{
    const s = newGame(0, 7)
    Object.assign(s.cur, { type: 2, rot: 0, x: 0, y: 5 }) // O with an 8-wide corridor right
    const moves = []
    let t = 0
    while (t < 40) { step(s, { right: true }); moves.push(s.cur.x); t++ }
    const shifted = []
    let prev = 0
    for (let i = 0; i < moves.length; i++) { if (moves[i] !== prev) shifted.push(i + 1); prev = moves[i] }
    const wantCapped = [1]
    for (let f = 1 + DAS_DELAY; f <= 35; f += DAS_REPEAT) wantCapped.push(f) // 1,17,23,29,35
    r.check(`DAS: first move immediate, then every ${DAS_REPEAT}f after the ${DAS_DELAY}f delay`, JSON.stringify(shifted) === JSON.stringify(wantCapped), `moved at ${shifted.join(',')} vs ${wantCapped.join(',')}`)

    // reversing direction moves immediately and restarts the delay
    const held = { right: true }
    const s2 = newGame(0, 7)
    let tt = 0
    while (tt < DAS_DELAY - 1) { step(s2, held); tt++ }
    const xBefore = s2.cur.x
    step(s2, { left: true })
    r.check('DAS: reversal moves on the tick it is pressed', s2.cur.x === xBefore - 1, `x ${xBefore} -> ${s2.cur.x}`)

    // releasing and re-pressing restarts the initial delay
    const s3 = newGame(0, 7)
    let t3 = 0
    while (t3 < 5) { step(s3, { left: true }); t3++ }
    for (let i = 0; i < 40; i++) step(s3, {})
    const xAfter = s3.cur.x
    let t4 = 0
    while (t4 < DAS_DELAY + 2 && s3.cur.x === xAfter) { step(s3, { left: true }); t4++ }
    r.check('DAS: release resets the delay', t4 === 1, `moved after ${t4}`)
}

// ------------------------------------------------------------ soft drop ----
{
    const s = newGame(0, 7)
    const y0 = s.cur.y
    const ticks = []
    let lastY = y0
    for (let t = 1; t <= SOFT_FRAMES * 6; t++) {
        step(s, { down: true })
        if (s.cur.y !== lastY) { ticks.push(t); lastY = s.cur.y }
    }
    const want = []
    for (let k = 1; k <= 6; k++) want.push(k * SOFT_FRAMES)
    r.check(`soft drop = one row every ${SOFT_FRAMES} frames while held`, JSON.stringify(ticks) === JSON.stringify(want), ticks.join(','))
    r.check('soft drop awards no points', s.score === 0)
}

// ---------------------------------------------------------------- lock ----
{
    // A piece on the floor locks on the first gravity tick that cannot move down.
    const s = newGame(0, 7)
    const type = s.cur.type
    const cells = cellsOf(type, 0, SPAWN_X, SPAWN_Y)
    let lowRow = 0
    for (const [rr] of cells) lowRow = Math.max(lowRow, rr)
    const rowsToFall = ROWS - 1 - lowRow
    let t = 0
    while (s.locks === 0 && t < 5000) { step(s, {}); t++ }
    r.check('locks exactly on the first failed downward attempt', t === (rowsToFall + 1) * GRAVITY[0], `locked after ${t}, expected ${(rowsToFall + 1) * GRAVITY[0]}`)
}

// -------------------------------------------------- line-clear window ----
// The NES flashes the full rows BEFORE anything shifts: the board freezes for
// the 17-20f clear window (five steps on the frame counter), the score waits
// for the shift, and the ARE breathes before the next piece enters (#11482
// stage 2 — the well holds no live piece between the lock and the spawn).
{
    const mk = () => {
        const s = newGame(0, 3)
        s.board.fill(0)
        for (let c = 0; c <= 5; c++) s.board[19 * COLS + c] = 1
        s.board[18 * COLS + 0] = 2 // marker riding the shift
        Object.assign(s.cur, { type: 5, rot: 0, x: 6, y: 0 }) // horizontal I over cols 6-9
        return s
    }
    const s = mk()
    const snap = (x) => JSON.stringify(x.board)
    let clearTick = -1, clearedTick = -1, spawnTick = -1
    let frozen = true, refBoard = null
    let scoreAtClear = -1, nextAtClear = -1
    let t = 0
    while (!s.over && spawnTick < 0 && t++ < 2000) {
        step(s, {})
        for (const e of s.events) {
            if (e.t === 'clear' && clearTick < 0) { clearTick = s.tick; refBoard = snap(s); scoreAtClear = s.score; nextAtClear = s.next }
            if (e.t === 'cleared' && clearedTick < 0) clearedTick = s.tick
        }
        if (clearTick > 0 && clearedTick < 0 && snap(s) !== refBoard) frozen = false
        if (clearedTick > 0 && spawnTick < 0 && s.cur) spawnTick = s.tick
    }
    r.check('clear window: a single flashes, then shifts', clearTick > 0 && clearedTick > 0, `clear@${clearTick} cleared@${clearedTick}`)
    r.check('the board is frozen for the whole flash window', frozen, 'board changed mid-flash')
    r.check('the shift lands 17-20f after the lock, ending on a frame-counter %4 multiple (the five-step flash)',
        clearedTick - clearTick === clearDelayFrames(clearTick) && clearedTick - clearTick >= 17 && clearedTick - clearTick <= 20 && clearedTick % 4 === 0,
        `${clearedTick - clearTick} ticks, D=${clearDelayFrames(clearTick)}`)
    r.check('the score waits for the shift (0 during the flash, 40 after)', scoreAtClear === 0 && s.score === 40, `atClear ${scoreAtClear}, after ${s.score}`)
    r.check('no live piece between the lock and the spawn: the ARE breathes 10f after the shift (a floor lock)',
        spawnTick - clearedTick === entryDelay(19) && entryDelay(19) === 10, `${spawnTick - clearedTick} ticks`)
    r.check('the next piece is the one the flash was holding', s.cur !== null && s.cur.type === nextAtClear,
        `held ${PIECE_NAMES[nextAtClear]}, spawned ${s.cur ? PIECE_NAMES[s.cur.type] : 'n/a'}`)
    r.check('the marker rides the shift: row 18 -> 19, and only then', s.board[19 * COLS + 0] === 2 && s.board[18 * COLS + 0] === 0, `marker at 19=${s.board[19 * COLS + 0]}, 18=${s.board[18 * COLS + 0]}`)

    // inside the window: no piece to move, no events, the timer ticks — and
    // the charge carries (the accumulation law is pinned on the ARE below)
    const s2 = mk()
    let t2 = 0
    while (!s2.clearing && t2++ < 2000) step(s2, { down: true })
    const ev0 = s2.events.length, t0 = s2.clearing.t
    step(s2, { left: true, right: true, down: true, rot: true })
    r.check('the clear window holds no piece and eats no clock: timer ticks, events frozen',
        s2.clearing && s2.cur === null && s2.events.length === ev0 && s2.clearing.t === t0 - 1,
        `t ${s2.clearing && s2.clearing.t}, events +${s2.events.length - ev0}`)
}
// --------------------------------------- ARE + clear frame data (#11482) ----
// The cart's entry delay and line-clear delay, pinned against the NES Tetris
// frame data (StrategyWiki/harddrop/Tetris-Wiki quote it identically): ARE is
// 10-18f by lock height; the clear delay is an additional 17-20f by the frame
// the piece locks, its five-step flash advancing on the global frame counter
// modulo 4; the DAS charge carries through both windows and is hot at spawn.
{
    r.check('the ARE table: bottom two rows 10f, +2 per four-row group above, capped 18',
        [19, 18].every((r0) => entryDelay(r0) === 10) &&
        [17, 14].every((r0) => entryDelay(r0) === 12) &&
        [13, 10].every((r0) => entryDelay(r0) === 14) &&
        [9, 6].every((r0) => entryDelay(r0) === 16) &&
        [5, 2, 0].every((r0) => entryDelay(r0) === 18),
        [19, 17, 13, 9, 5, 0].map(entryDelay).join(','))
    r.check('the clear window is 17-20f by the lock frame and ends on a %4 multiple',
        [0, 1, 2, 3].every((ph) => {
            const lockTick = 100 + ph
            const D = clearDelayFrames(lockTick)
            return D === 20 - ph && D >= 17 && D <= 20 && (lockTick + D) % 4 === 0
        }), [0, 1, 2, 3].map((ph) => clearDelayFrames(100 + ph)).join(','))
}
{
    // end-to-end, both ends of the table: a floor lock breathes 10f, a high
    // lock (rows 0-5) breathes 18f — the spawn-on-delay-end law, no early,
    // no late, no live piece inside the window.
    const run = (mkState) => {
        const s = mkState()
        let lockTick = -1, spawnTick = -1, t = 0
        while (spawnTick < 0 && t++ < 300) {
            step(s, {})
            if (lockTick < 0 && s.cur === null) lockTick = s.tick
            if (lockTick > 0 && s.cur) spawnTick = s.tick
        }
        return { s, lockTick, spawnTick, gap: spawnTick - lockTick }
    }
    const floor = run(() => {
        const s = newGame(0, 7)
        s.board.fill(0)
        Object.assign(s.cur, { type: 2, rot: 0, x: 4, y: 18 }) // O on the floor
        s.g = GRAVITY[0] - 1
        return s
    })
    r.check('spawn-on-delay-end: a floor lock breathes exactly 10f before the next piece',
        floor.lockTick > 0 && floor.gap === entryDelay(19) && entryDelay(19) === 10, `lock@${floor.lockTick} spawn@${floor.spawnTick}`)
    const high = run(() => {
        const s = newGame(0, 7)
        s.board.fill(0)
        for (let r0 = 6; r0 < ROWS; r0++) for (let c = 1; c < COLS; c++) s.board[r0 * COLS + c] = 1 // col 0 open: no row completes
        Object.assign(s.cur, { type: 2, rot: 0, x: 4, y: 4 }) // O rests with its low row at 5
        s.g = GRAVITY[0] - 1
        return s
    })
    r.check('a high lock breathes 18f (the ARE table tops out)', high.gap === 18 && entryDelay(5) === 18, `${high.gap} ticks`)
}
{
    // the DAS charge carries through the ARE window and is hot at spawn: a
    // hand-built charge walks in, keeps charging inside, and the repeat
    // cadence fires within its period once the piece enters.
    const s = newGame(0, 3)
    s.board.fill(0)
    Object.assign(s.cur, { type: 2, rot: 0, x: 4, y: 18 })
    s.g = GRAVITY[0] - 1
    s.dasDir = -1; s.dasF = 20 // a charge built before the lock
    step(s, { left: true })    // locks this tick; the charge carried in: 20 -> 21
    const inCharge = s.dasF
    r.check('the lock opens the ARE window with the charge carried in, no piece on the well',
        s.cur === null && s.entry !== null && s.entry.t === entryDelay(19) && inCharge === 21,
        `entry ${s.entry && s.entry.t}, dasF ${inCharge}`)
    step(s, { left: true })
    r.check('the ARE window carries the charge through (held dir keeps charging)',
        s.cur === null && s.entry !== null && s.dasF === inCharge + 1, `dasF ${s.dasF}`)
    let guard = 0
    while (s.entry && guard++ < 100) step(s, { left: true })
    r.check('the spawn lands at delay end with the carried charge still hot',
        s.cur !== null && s.dasF === inCharge + entryDelay(19), `dasF ${s.dasF}`)
    const evBefore = s.events.length
    for (let k = 0; k < 6 && !s.events.slice(evBefore).some((e) => e.t === 'move'); k++) step(s, { left: true })
    r.check('the carried charge is processed in the moment the piece enters: the repeat fires within its period',
        s.events.slice(evBefore).some((e) => e.t === 'move' && e.dx === -1), `dasF ${s.dasF}`)
}
{
    // the five-step flash: steps 0-4 all appear inside the window, monotone —
    // the sim owns the clock (the art reads it), the window ends on the shift.
    const s = newGame(0, 3)
    s.board.fill(0)
    for (let c = 0; c <= 5; c++) s.board[19 * COLS + c] = 1
    Object.assign(s.cur, { type: 5, rot: 0, x: 6, y: 0 })
    let t = 0
    while (!s.clearing && t++ < 2000) step(s, {})
    const seen = new Set([s.clearing.step])
    let prev = s.clearing.step, monotone = true, t2 = 0
    while (s.clearing && t2++ < 100) {
        step(s, {})
        if (s.clearing) {
            seen.add(s.clearing.step)
            if (s.clearing.step < prev) monotone = false
            prev = s.clearing.step
        }
    }
    r.check('the flash steps five times (0-4 all seen, monotone) and the window ends on the shift',
        [0, 1, 2, 3, 4].every((v) => seen.has(v)) && monotone && s.clearing === null,
        `seen ${[...seen].sort().join(',')} monotone=${monotone}`)
}
{
    // the lock event carries the locked cells (the shell's lock flash reads them)
    const s = newGame(0, 7)
    let t = 0
    while (!s.events.some((e) => e.t === 'lock') && t++ < 5000) step(s, { down: true })
    const ev = s.events.find((e) => e.t === 'lock')
    const id = PIECE_NAMES.indexOf(ev.piece) + 1
    const onBoard = ev.cells.every(([r, c]) => r >= 0 && r < ROWS && c >= 0 && c < COLS && s.board[r * COLS + c] === id)
    r.check('lock event carries the locked cells, and they are on the board', ev.cells.length === 4 && onBoard, `piece ${ev.piece}, ${ev.cells.length} cells`)
}
{
    // the music tempo table (music.js): faster every level, honest floor
    r.check('tetris music: L0 step is the pinned 0.15', TET_MUSIC_STEPS[0] === 0.15 && musicStep(0) === 0.15)
    let nonInc = true
    for (let L = 1; L < TET_MUSIC_STEPS.length; L++) if (TET_MUSIC_STEPS[L] > TET_MUSIC_STEPS[L - 1]) nonInc = false
    r.check('tetris music speeds up every level (non-increasing step L0-9)', nonInc, TET_MUSIC_STEPS.join(','))
    r.check('tetris music tempo floors at 0.06 (L5=0.1, L29/L99=floor)', musicStep(5) === 0.1 && TET_MUSIC_STEPS[9] === 0.06 && musicStep(29) === 0.06 && musicStep(99) === 0.06)
}
{
    // the attract demo cycles its start level so the gravity range is visible
    r.check('attract demo cycles its start level 0 -> 5 -> 9 -> 0', DEMO_LEVELS.join(',') === '0,5,9' && nextDemoLevel(0) === 5 && nextDemoLevel(5) === 9 && nextDemoLevel(9) === 0)
}
{
    // the landing tick reads resting(): no room one row down
    const s = newGame(0, 7)
    Object.assign(s.cur, { type: 2, rot: 0, x: 4, y: 18 })
    r.check('resting: an O on the floor is resting', resting(s) === true)
    Object.assign(s.cur, { y: 0 })
    r.check('resting: the same O at spawn is not', resting(s) === false)
}

// ------------------------------------------------------- scoring ledger ----
// NOTE: the case above is invalid by construction (an I alone never fills a row);
// the two real cases below fill the well. Keep the audit honest: verify the
// invalid one really does NOT score.
{
    const s = newGame(0, 3)
    s.board.fill(0)
    Object.assign(s.cur, { type: 5, rot: 0, x: 6, y: 0 })
    let g = 0
    while (!s.over && g++ < 4000) step(s, {})
    r.check('an unfilled well never pays (no phantom clears)', s.score === 0 && s.lines === 0)
}
{
    // single: row 19 cols 0-5 filled, drop horizontal I into cols 6-9
    const s = newGame(5, 3)
    s.board.fill(0)
    for (let c = 0; c <= 5; c++) s.board[19 * COLS + c] = 1
    Object.assign(s.cur, { type: 5, rot: 0, x: 6, y: 0 })
    let g = 0
    while (!s.over && s.lines === 0 && g++ < 5000) step(s, {})
    r.check('single at L5 = 40x6 = 240', s.score === 240 && s.lines === 1, `score ${s.score}`)
}
{
    // double crossing the level line: 9 lines banked, clear 2 more at L0
    const s = newGame(0, 3)
    s.board.fill(0)
    s.lines = 9
    for (let r0 = 18; r0 <= 19; r0++) for (let c = 0; c <= 7; c++) s.board[r0 * COLS + c] = 1
    Object.assign(s.cur, { type: 2, rot: 0, x: 8, y: 0 })
    let g = 0
    while (!s.over && s.lines < 11 && g++ < 5000) step(s, {})
    r.check('double at L0 (9 banked) = 100, graded at the PREVIOUS level', s.score === 100 && s.lines === 11, `score ${s.score}, lines ${s.lines}`)
    r.check('level 0 -> 1 at 10 lines', s.level === 1, `level ${s.level}`)
}
{
    // triple
    const s = newGame(9, 3)
    s.board.fill(0)
    for (let r0 = 17; r0 <= 19; r0++) for (let c = 0; c <= 8; c++) s.board[r0 * COLS + c] = 1
    Object.assign(s.cur, { type: 5, rot: 1, x: 7, y: 0 })
    let g = 0
    while (!s.over && s.lines === 0 && g++ < 5000) step(s, {})
    r.check('triple at L9 = 300x10', s.score === 3000 && s.lines === 3, `score ${s.score}`)
}
{
    // tetris: vertical I into a 4-deep single-wide shaft at col 9
    const s = newGame(9, 3)
    s.board.fill(0)
    for (let r0 = 16; r0 <= 19; r0++) for (let c = 0; c <= 8; c++) s.board[r0 * COLS + c] = 1
    Object.assign(s.cur, { type: 5, rot: 1, x: 7, y: 0 })
    let g = 0
    while (!s.over && s.lines === 0 && g++ < 5000) step(s, {})
    r.check('tetris at L9 = 1200x10 = 12000', s.score === 12000 && s.lines === 4, `score ${s.score}`)
}
{
    // rows shift down correctly, and only the filled rows clear
    const s = newGame(0, 3)
    s.board.fill(0)
    s.board[18 * COLS + 3] = 3
    for (let c = 0; c <= 5; c++) s.board[19 * COLS + c] = 1
    Object.assign(s.cur, { type: 5, rot: 0, x: 6, y: 0 })
    let g = 0
    while (!s.over && s.lines === 0 && g++ < 5000) step(s, {})
    r.check('clearing shifts the stack down by exactly one row', s.board[19 * COLS + 3] === 3 && s.board[18 * COLS + 3] === 0, `id3 now at row ${s.board[19 * COLS + 3] ? 19 : 18}`)
}
{
    // score cap
    const s = newGame(9, 3)
    s.board.fill(0)
    for (let r0 = 16; r0 <= 19; r0++) for (let c = 0; c <= 8; c++) s.board[r0 * COLS + c] = 1
    s.score = SCORE_CAP - 1
    Object.assign(s.cur, { type: 5, rot: 1, x: 7, y: 0 })
    let g = 0
    while (!s.over && s.score < SCORE_CAP && g++ < 5000) step(s, {})
    r.check('score caps at 999,999', s.score === 999999, `score ${s.score}`)
}
{
    // rule 5: the start-level level curve, pinned against the NES formula —
    // the FIRST up at min(start*10+10, max(100, start*10-50)) lines, then
    // every 10. No cap: the counter keeps going past 29.
    r.check('L0: level-up every 10 lines',
        levelFromLines(0, 0) === 0 && levelFromLines(0, 9) === 0 && levelFromLines(0, 10) === 1 && levelFromLines(0, 19) === 1 && levelFromLines(0, 20) === 2,
        [0, 9, 10, 19, 20].map((l) => levelFromLines(0, l)).join(','))
    r.check('start L5: first up at min(60,100)=60 lines, then every 10',
        levelFromLines(5, 59) === 5 && levelFromLines(5, 60) === 6 && levelFromLines(5, 69) === 6 && levelFromLines(5, 70) === 7,
        [59, 60, 69, 70].map((l) => levelFromLines(5, l)).join(','))
    r.check('start L9: first up at min(100,100)=100 lines (line 10 is still L9)',
        levelFromLines(9, 10) === 9 && levelFromLines(9, 99) === 9 && levelFromLines(9, 100) === 10 && levelFromLines(9, 110) === 11,
        [10, 99, 100, 110].map((l) => levelFromLines(9, l)).join(','))
    r.check('no level cap: the counter keeps going past 29',
        levelFromLines(9, 200) === 20 && levelFromLines(9, 240) === 24 && levelFromLines(0, 1000) === 100,
        [levelFromLines(9, 200), levelFromLines(9, 240), levelFromLines(0, 1000)].join(','))
    // and through the real step loop: 300 lines must land on level 30, not clamp
    const s = newGame(0, 3)
    s.board.fill(0)
    for (let c = 0; c <= 5; c++) s.board[19 * COLS + c] = 1
    s.lines = 299
    s.level = levelFromLines(0, 299)
    Object.assign(s.cur, { type: 5, rot: 0, x: 6, y: 0 })
    let g = 0
    while (!s.over && s.lines === 299 && g++ < 5000) step(s, {})
    r.check('no cap in the live sim: 300 lines -> level 30', s.lines === 300 && s.level === 30, `lines ${s.lines} level ${s.level}`)
}

// ----------------------------------------------------------------- RNG ----
{
    // 16-bit LFSR: maximal 65535-state period, pinned exactly. Over the full
    // period piece = state % 7 gives the documented residues, and the count
    // must also equal the INDEPENDENT theory (iterate x=1..65535, count x%7) —
    // a non-primitive or 8-bit generator could not match both.
    const counts = new Array(7).fill(0)
    let v = 0xB400
    for (let i = 0; i < 65535; i++) { v = lfsr16(v); counts[v % 7]++ }
    const theory = new Array(7).fill(0)
    for (let x = 1; x <= 65535; x++) theory[x % 7]++
    r.check('16-bit LFSR: maximal period 65535, bias [9362,9363,9362,9362,9362,9362,9362]',
        JSON.stringify(counts) === JSON.stringify([9362, 9363, 9362, 9362, 9362, 9362, 9362]) && JSON.stringify(counts) === JSON.stringify(theory),
        counts.join(','))
}
{
    // reroll-once, pinned two ways. (1) A shadow model re-derives every draw
    // from the raw LFSR + the documented rule and must match the sim's piece
    // AND its rng state — an 8-bit LFSR, a ban-triple, a double reroll, or a
    // different mapping all diverge. (2) Behaviourally, repeats are rarer than
    // the raw generator (the reroll fires) but not banned (a double still lands).
    const s = newGame(0, 42)
    let shadowRng = s.rng, shadowLast = s.last1
    let agree = true
    for (let i = 0; i < 20000; i++) {
        const got = drawPiece(s)
        shadowRng = lfsr16(shadowRng)
        let p = shadowRng % 7
        if (p === shadowLast) { shadowRng = lfsr16(shadowRng); p = shadowRng % 7 }
        if (p !== got || shadowRng !== s.rng) { agree = false; break }
        shadowLast = p
    }
    r.check('reroll-once is exact: shadow model re-derives every piece + rng state', agree)
    const s2 = newGame(0, 42)
    const seq = []
    for (let i = 0; i < 50000; i++) seq.push(drawPiece(s2))
    const raw = []
    let rv = 42
    for (let i = 0; i < 50000; i++) { rv = lfsr16(rv); raw.push(rv % 7) }
    const doubles = (a) => { let c = 0; for (let i = 1; i < a.length; i++) if (a[i] === a[i - 1]) c++; return c }
    const pieceDoubles = doubles(seq), rawDoubles = doubles(raw)
    r.check('reroll-once: repeats are rarer than the raw generator (50k draws)', pieceDoubles < rawDoubles, `piece ${pieceDoubles} vs raw ${rawDoubles}`)
    r.check('reroll-once: repeats are not banned (a double still occurs)', pieceDoubles > 0, `doubles=${pieceDoubles}`)
}
{
    const a = newGame(0, 123), b = newGame(0, 123), c = newGame(0, 124)
    let same = true, diff = false, firstDiff = -1
    for (let i = 0; i < 2000; i++) {
        const pa = drawPiece(a), pb = drawPiece(b), pc = drawPiece(c)
        if (pa !== pb) { same = false; if (firstDiff < 0) firstDiff = i }
        if (pc !== pb) diff = true
    }
    r.check('same seed -> same piece stream', same, firstDiff < 0 ? '' : `diverged at draw ${firstDiff}`)
    r.check('different seed -> different stream', diff)
}

// ------------------------------------------------------- pieces & walls ----
{
    const lens = SHAPES.map((s) => s.length).join(',')
    r.check('rotation states: O=1, I=2, JLSTZ=4', lens === '4,4,1,4,4,2,4', lens)
    let inBounds = true
    for (let t = 0; t < 7; t++) {
        for (const [r0, c0] of cellsOf(t, 0, SPAWN_X, SPAWN_Y)) if (r0 >= ROWS || c0 < 0 || c0 >= COLS) inBounds = false
    }
    r.check('every piece fits inside the well at spawn', inBounds)
}
{
    // #11468 scout: the cart's B button — counter-clockwise, the mirror of A.
    // Same no-kicks law in both directions; each button owns its own edge.
    const s = newGame(0, 7)
    Object.assign(s.cur, { type: 0, rot: 0, x: 4, y: 5 }) // T in the open well
    const r0 = s.cur.rot
    step(s, { rotccw: true })
    r.check('B turns counter-clockwise (rot - 1, mod states)', s.cur.rot === (r0 - 1 + SHAPES[0].length) % SHAPES[0].length, `rot ${r0}->${s.cur.rot}`)
    const r1 = s.cur.rot
    step(s, { rot: true })
    r.check('A turns clockwise back (rot + 1)', s.cur.rot === (r1 + 1) % SHAPES[0].length, `rot ${r1}->${s.cur.rot}`)
    r.check('the two turns return to the start state', s.cur.rot === r0, `rot ${s.cur.rot}`)
    // edge law: holding B is one turn, never a repeat (its own edge)
    Object.assign(s.cur, { type: 0, rot: 0, x: 4, y: 5 })
    s.prevRotCcw = false
    step(s, { rotccw: true })
    const held = s.cur.rot
    step(s, { rotccw: true })
    step(s, { rotccw: true })
    r.check('holding B is one turn, not a repeat (its own edge)', s.cur.rot === held, `rot ${held}->${s.cur.rot}`)
    // no kicks in EITHER direction: a turn that does not fit is refused whole
    Object.assign(s.cur, { type: 0, rot: 0, x: 4, y: 5 })
    s.prevRotCcw = false
    s.prevRot = false
    for (const [rr, cc] of cellsOf(0, (0 - 1 + SHAPES[0].length) % SHAPES[0].length, 4, 5)) {
        if (rr >= 0 && rr < ROWS && cc >= 0 && cc < COLS) s.board[rr * COLS + cc] = 1 // wall the CCW target
    }
    const evBefore = s.events.length
    step(s, { rotccw: true })
    r.check('a blocked CCW turn is refused whole (no kicks)', s.cur.rot === 0 && s.events.length === evBefore, `rot ${s.cur.rot}, events +${s.events.length - evBefore}`)
    // O never turns either way (one state); I turns both ways (two states)
    Object.assign(s.cur, { type: 2, rot: 0, x: 4, y: 5 })
    s.prevRotCcw = false
    s.prevRot = false
    step(s, { rotccw: true })
    step(s, { rot: true })
    r.check('O does not turn either way (one rotation state)', s.cur.rot === 0, `rot ${s.cur.rot}`)
    Object.assign(s.cur, { type: 5, rot: 0, x: 4, y: 5 })
    s.board.fill(0) // the blocked-turn wall above must not touch this fixture
    s.prevRotCcw = false
    s.prevRot = false
    step(s, { rotccw: true })
    const iv = s.cur.rot
    step(s, { rot: true })
    r.check('I turns both ways (two states)', iv === 1 && s.cur.rot === 0, `rot ${iv}->${s.cur.rot}`)
}
{
    // top-out: a spawn that collides ends the game
    const s = newGame(0, 7)
    s.board.fill(1)
    s.board[0] = 0 // irrelevant — spawn cols 3-5 rows 0/1 are all buried
    const before = s.over
    s.cur = { type: 0, rot: 0, x: SPAWN_X, y: SPAWN_Y }
    if (!fits(s, s.cur.type, 0, SPAWN_X, SPAWN_Y)) { s.over = true }
    r.check('a blocked spawn collides (top-out condition holds)', before === false && s.over === true)
    // through step(): lock with the spawn buried -> over event
    const s2 = newGame(0, 7)
    for (let r0 = 0; r0 < 14; r0++) for (let c = 0; c < COLS; c++) s2.board[r0 * COLS + c] = 1
    s2.board.fill(0)
    for (let r0 = 1; r0 < ROWS; r0++) for (let c = 0; c < COLS; c++) s2.board[r0 * COLS + c] = 1
    Object.assign(s2.cur, { type: 5, rot: 0, x: SPAWN_X, y: -1 }) // I flat in the only open row
    let g = 0
    while (!s2.over && g++ < 4000) step(s2, { down: true })
    r.check('top-out fires through the real step loop', s2.over && s2.events.some((e) => e.t === 'over'))
}

// ------------------------------------------------------- autopilot demo ----
function autoplay(level, seed, maxPieces) {
    const s = newGame(level, seed)
    let mem = { lastLocks: -1 }
    let plan = choosePlan(s)
    let g = 0
    while (!s.over && s.locks < maxPieces && g++ < 200000) {
        step(s, driveInput(s, plan, mem))
        if (s.locks !== mem.lastLocks && !s.clearing && !s.entry) { mem = { lastLocks: s.locks }; plan = choosePlan(s) }
    }
    return s
}
{
    const seeds = [1, 7, 42, 999, 20261013, 3, 5, 11]
    let allClear = true, minLines = 1e9, allAlive = true
    for (const seed of seeds) {
        const s = autoplay(0, seed, 150)
        if (s.lines < 10) allClear = false
        if (s.lines < minLines) minLines = s.lines
        if (s.over && s.locks < 60) allAlive = false
    }
    r.check('autopilot clears >=10 lines on every probe seed (150 pieces)', allClear, `min ${minLines}`)
    r.check('autopilot never tops out before 60 pieces on any probe seed', allAlive)
}
{
    const a = autoplay(0, 20261013, 150)
    const b = autoplay(0, 20261013, 150)
    r.check('the attract demo replays hash-for-hash', stateHash(a) === stateHash(b) && a.score === b.score, `hash ${stateHash(a)} / ${stateHash(b)}`)
    const c = autoplay(9, 20261013, 150)
    r.check('higher level = faster game: L9 reaches the same piece count with more lines or earlier over', c.lines >= a.lines || c.over, `L9 lines ${c.lines} vs L0 ${a.lines}`)
}

// --------------------------------------------- exact reachability (#4271) ----
// The README's honest ceiling ("the planner's reachability heuristic is
// approximate — that is the attract demo's ceiling") fell at its two joints:
// the enumeration sees EVERY at-rest placement (not just straight drops, so
// pockets under lips exist), and every plan is PROVEN by driving a clone with
// the real step()/driveInput before the demo ever runs it. Pocket fixture:
// lip = row17 cols0-4, pocket floor = row19 cols1-4, the right side open.
// A horizontal I into the pocket (row18 cols1-4) is the best fill there — and
// straight-down it cannot go: it has to slide in along row18 from col 5.
const PF = 'src/games/Tetris/planner.js'
{
    const mkPocket = () => {
        const s = newGame(0, 7)
        s.board.fill(0)
        for (let c = 0; c <= 4; c++) s.board[17 * COLS + c] = 5
        for (let c = 1; c <= 4; c++) s.board[19 * COLS + c] = 5
        s.cur = { type: 5, rot: 0, x: SPAWN_X, y: SPAWN_Y } // forced I
        return s
    }
    const pocket = { x: 1, rot: 0, y: 17 }
    const s0 = mkPocket()
    r.check('#4271 the pocket is real: the I rests below the lip, open to the flank',
        fits(s0, 5, 0, 1, 17) && !fits(s0, 5, 0, 1, 18))
    r.check('#4271 no straight drop reaches the pocket — the execution proof says no',
        provePlan(s0, { ...pocket, via: null }) === false)
    r.check('#4271 the waypoint proof finds the flank-slide route',
        provePlan(s0, { ...pocket, via: { x: 5, y: 17 } }) === true)
    const p = choosePlan(mkPocket())
    r.check('#4271 the planner picks the pocket and carries the slide waypoint',
        !!p && p.x === 1 && p.rot === 0 && p.y === 17 && !!p.via && p.via.x === 5, JSON.stringify(p))
    const s1 = mkPocket() // proof is execution: drive it live, watch it land
    const mem = { lastLocks: s1.locks }
    let t = 0
    while (s1.locks === mem.lastLocks && t++ < 400) step(s1, driveInput(s1, p, mem))
    r.check('#4271 executing the plan locks the I into the pocket',
        [1, 2, 3, 4].every((c) => s1.board[18 * COLS + c] === 6), `locked after ${t} ticks`)
}
{
    // Audit real attract games tick-wise: every plan handed to the demo must
    // keep its promise against the sim's own clock. An unprovable plan is
    // legal only when nothing is provable (the clogged-well fallback) — and
    // that excuse is confirmed by brute force, not trusted.
    const seeds = [1, 7, 42, 999, 20261013, 3, 5, 11]
    const holeCount = (s) => {
        let h = 0
        for (let c = 0; c < COLS; c++) {
            let seen = false
            for (let rr = 0; rr < ROWS; rr++) {
                if (s.board[rr * COLS + c]) seen = true
                else if (seen) h++
            }
        }
        return h
    }
    let plans = 0, clog = 0, broken = 0
    const lines = [0, 0, 0], holes = [0, 0, 0]
    for (const [li, lvl] of [0, 5, 9].entries()) {
        for (const seed of seeds) {
            const s = newGame(lvl, seed)
            let mem = { lastLocks: -1 }
            let plan = choosePlan(s)
            let g = 0
            while (!s.over && s.locks < 150 && g++ < 200000) {
                if (!s.clearing && !s.entry) { // no live piece inside the flash/ARE windows — nothing to audit
                    plans++
                    if (plan && !provePlan(s, plan)) {
                        let someProvable = false
                        const type = s.cur.type
                        outer: for (let rot = 0; rot < SHAPES[type].length; rot++)
                            for (let x = -2; x <= COLS + 2; x++)
                                for (let y = ROWS - 1; y >= 0; y--)
                                    if (!fits(s, type, rot, x, y + 1) && fits(s, type, rot, x, y)) {
                                        const cand = { x, rot, y }
                                        if (provePlan(s, { ...cand, via: null })) { someProvable = true; break outer }
                                        for (const via of viasFor(s, cand)) if (provePlan(s, { ...cand, via })) { someProvable = true; break outer }
                                    }
                        if (someProvable) broken++
                        else clog++
                    }
                }
                step(s, driveInput(s, plan, mem))
                if (s.locks !== mem.lastLocks && !s.clearing && !s.entry) { mem = { lastLocks: s.locks }; plan = choosePlan(s) }
            }
            lines[li] += s.lines
            holes[li] += holeCount(s)
        }
    }
    r.check('#4271 every plan the attract runs is provably executable (clogged wells exempt, brute-forced)',
        broken === 0, `${plans} plans, ${clog} clog fallbacks, ${broken} broken promises`)
    r.check('#4271 the demo keeps clearing lines on every attract level',
        lines[0] >= 415 && lines[1] >= 411 && lines[2] >= 408, `L0 ${lines[0]} L5 ${lines[1]} L9 ${lines[2]}`)
    r.check('#4271 the demo digs fewer holes than the approximate planner',
        holes[0] <= 18 && holes[1] <= 17 && holes[2] <= 19,
        `holes L0 ${holes[0]} L5 ${holes[1]} L9 ${holes[2]} (old planner: 24/18/24)`)
}

// ------------------------------------------------------- B-TYPE (#4265) ----
// The cartridge's fixed-lines game, pinned against the 1989 manual's own words
// (see sim.js for the quotes). The law first: A must not notice any of this.
{
    // Byte-witness for the A path: replan-every-tick L0/seed7/2000 ticks.
    const s = newGame(0, 7)
    for (let t = 0; t < 2000; t++) step(s, driveInput(s, choosePlan(s), {}))
    r.check('#4265 the A path is byte-identical under the B machinery (L0 seed7 2000t)',
        stateHash(s) === 2469409490 && s.score === 200 && s.lines === 5,
        `hash ${stateHash(s)} score ${s.score} lines ${s.lines}`)
    const a = newGame(0, 7)
    r.check('#4265 defaults are A: no mode fields leak onto the old game',
        a.mode === 'A' && a.height === 0 && a.complete === false && a.board.every((v) => v === 0),
        `mode ${a.mode} height ${a.height}`)
}
{
    // Manual: "game B where you play for the highest score at the 25th line";
    // HEIGHT row counts are ours (StrategyWiki NES page), literal here so drift
    // fails loudly.
    r.check('B-TYPE target is the manual literal 25 lines', B_TARGET === 25, String(B_TARGET))
    r.check('HEIGHT rows are the pinned table 0,3,5,8,10,12', HEIGHT_ROWS.join(',') === '0,3,5,8,10,12', HEIGHT_ROWS.join(','))
}
// Scripted clear: wipe the well, bank the line count, stand n full-width-minus-
// column-0 rows on the floor, and let a vertical I drop into the open column.
const forceClear = (s, n) => {
    s.board.fill(0)
    for (let r = ROWS - n; r < ROWS; r++) for (let c = 1; c < COLS; c++) s.board[r * COLS + c] = 9
    s.cur = { type: 5, rot: 1, x: -2, y: 0 }
    s.g = 0
    s.entry = null // #11482 stage 2: a forced piece cancels any open window
    s.clearing = null
    s.events.length = 0
    let guard = 0
    while (!s.over && !s.events.some((e) => e.t === 'cleared') && guard++ < 1000) step(s, {})
    return s
}
{
    const b = newGame(0, 7, { mode: 'B', height: 0 })
    r.check('B opens at 25 lines to go', linesRemain(b) === 25 && b.board.every((v) => v === 0), `remain ${linesRemain(b)}`)
    forceClear(b, 1)
    r.check('lines tick down as you clear (25 to 24)', b.lines === 1 && linesRemain(b) === 24, `remain ${linesRemain(b)}`)
    b.lines = 9
    forceClear(b, 1)
    r.check('THE manual line: level does not change — 10 lines at L0 stay L0 (A would say L1)',
        b.lines === 10 && b.level === 0 && !b.events.some((e) => e.t === 'level'),
        `lines ${b.lines} level ${b.level}`)
    r.check('A still levels where B does not (same seed, same 10 lines)',
        (() => { const x = newGame(0, 7); x.lines = 9; forceClear(x, 1); return x.lines === 10 && x.level === 1 })())
    b.lines = 23
    forceClear(b, 1)
    r.check('24 lines: not yet complete, level still pinned', b.lines === 24 && !b.complete && !b.over && b.level === 0)
    r.check('the 25th line ends the game and speaks complete',
        (() => {
            forceClear(b, 1)
            return b.lines === 25 && b.complete && b.over && b.events[b.events.length - 1].t === 'complete' && linesRemain(b) === 0
        })(),
        `over=${b.over} complete=${b.complete} last=${b.events[b.events.length - 1].t}`)
}
{
    // Manual: "Clear score = real score + LEVEL No. x 1000 + HEIGHT x 1000."
    const w = newGame(9, 7, { mode: 'B', height: 5 })
    w.score = 0
    w.lines = 24
    forceClear(w, 1)
    r.check('clear bonus is LEVELx1000 + HEIGHTx1000 (single at L9 = 400, bonus 14000)',
        w.complete && w.score === 400 + (9 + 5) * 1000, `score ${w.score}`)
    const capped = newGame(9, 7, { mode: 'B', height: 5 })
    capped.score = 999000
    capped.lines = 24
    forceClear(capped, 1)
    r.check('the clear bonus is capped like every other score', capped.complete && capped.score === SCORE_CAP, `score ${capped.score}`)
    // #9489 heart levels: the manual's LEVEL No. carries the -10 correction —
    // LEVEL 15 plays its bonus as LEVEL 5 (single at L15 still pays 40 x 16).
    const heart = newGame(15, 7, { mode: 'B', height: 5 })
    heart.lines = 24
    forceClear(heart, 1)
    r.check('#9489 heart level pays the bonus at the -10-corrected level (L15 H5 -> 5+5)',
        heart.complete && heart.score === 40 * (15 + 1) + (5 + 5) * 1000, `score ${heart.score}`)
}
{
    // #9489 — the cartridge's TOP SCORE table: top three, six-letter names.
    r.check('mergeTop3 keeps the best three, highest first',
        JSON.stringify(mergeTop3([], 'AAA', 500)) === '[{"name":"AAA","score":500}]'
        && mergeTop3([{ name: 'BOB', score: 900 }], 'CAL', 1200)[0].name === 'CAL'
        && mergeTop3([{ name: 'A', score: 10 }, { name: 'B', score: 90 }, { name: 'C', score: 50 }], 'D', 70).map((e) => e.score).join(',') === '90,70,50',
        'table order')
    r.check('mergeTop3 truncates names to six letters and ignores zero scores',
        mergeTop3([], 'CONRAD', 300)[0].name === 'CONRAD'.slice(0, 6) && mergeTop3([], 'X', 0).length === 0,
        'name/score guards')
    r.check('mergeTop3 never mutates its input',
        (() => { const src = [{ name: 'OLD', score: 100 }]; mergeTop3(src, 'NEW', 900); return src.length === 1 && src[0].score === 100 })())
}
{
    // HEIGHT rubble: rows from the floor, two open columns each, never a
    // completed row, deterministic per seed. And HEIGHT 0 must not advance the
    // RNG at all — a plain B seed then streams exactly like its A twin.
    const zero = newGame(9, 7, { mode: 'B', height: 0 })
    const twin = newGame(9, 7)
    r.check('HEIGHT 0 leaves the well empty AND the piece stream untouched (rng equals the A twin)',
        zero.board.every((v) => v === 0) && zero.rng === twin.rng && zero.next === twin.next,
        `rng ${zero.rng}/${twin.rng}`)
    const shapeOf = (s) => {
        const rows = []
        let full = 0
        for (let r = 0; r < ROWS; r++) {
            let rubble = 0, holes = 0
            for (let c = 0; c < COLS; c++) { if (s.board[r * COLS + c] === GARBO) rubble++; if (!s.board[r * COLS + c]) holes++ }
            if (rubble > 0) rows.push({ r, rubble, holes })
            if (rubble === COLS) full++
        }
        return { rows, full }
    }
    const h3 = newGame(0, 4242, { mode: 'B', height: 3 })
    const s3 = shapeOf(h3)
    r.check('HEIGHT 3 lays the pinned 8 rubble rows on the floor (row 11 up stays clean)',
        s3.rows.length === 8 && s3.rows[s3.rows.length - 1].r === 19 && s3.rows[0].r === 12,
        s3.rows.map((x) => x.r).join(','))
    r.check('every rubble row keeps two open columns — no row starts completed',
        s3.rows.every((x) => x.holes === 2) && s3.full === 0, `full rows ${s3.full}`)
    const h5 = newGame(0, 4242, { mode: 'B', height: 5 })
    r.check('HEIGHT 5 reaches the 12-row ceiling', shapeOf(h5).rows.length === 12)
    const again = newGame(0, 4242, { mode: 'B', height: 3 })
    const other = newGame(1, 99, { mode: 'B', height: 3 })
    r.check('the same seed replays the same rubble; another seed shifts it',
        stateHash(h3) === stateHash(again) && (h3.board.join('') !== other.board.join('')),
        `hashes ${stateHash(h3)}/${stateHash(again)}`)
}
{
    // A B-well must still be PLAYABLE: the existing planner, seated on B
    // boards, clears lines and survives. Height kept at 1 (the manual's
    // beginner setting) — rubble-heavy wells are the player's own risk.
    const run = (seed) => {
        const s = newGame(0, seed, { mode: 'B', height: 1 })
        let mem = { lastLocks: -1 }
        let plan = choosePlan(s)
        let g = 0
        while (!s.over && s.locks < 120 && g++ < 200000) {
            step(s, driveInput(s, plan, mem))
            if (s.locks !== mem.lastLocks && !s.clearing && !s.entry) { mem = { lastLocks: s.locks }; plan = choosePlan(s) }
        }
        return s
    }
    let minLines = 1e9, aliveAt = 1e9
    for (const seed of [1, 7, 42, 999, 20261013]) {
        const s = run(seed)
        if (s.lines < minLines) minLines = s.lines
        if (s.locks < aliveAt) aliveAt = s.locks
    }
    r.check('the autopilot clears lines on B rubble-wells too (min across 5 seeds >= 1)', minLines >= 1, `min ${minLines}`)
    r.check('the autopilot survives 30+ pieces on a HEIGHT 1 B-well, every seed', aliveAt >= 30, `earliest out at ${aliveAt}`)
}

// --------------------------------------------------------- honesty pins ----
{
    // gravity claim from the README, restated here so drift fails loudly:
    r.check('NTSC table is exactly the full known L0-28 rows', GRAVITY.join(',') === '48,43,38,33,28,23,18,13,8,6,5,5,5,4,4,4,3,3,3,2,2,2,2,2,2,2,2,2,2', GRAVITY.join(','))
    r.check('DAS constants are the NES 16/6', DAS_DELAY === 16 && DAS_REPEAT === 6)
    r.check('soft drop is the NES 2-frame rate', SOFT_FRAMES === 2)
    const s = newGame(0, 7)
    for (let i = 0; i < 10; i++) step(s, { hard: true })
    r.check('there is no hard drop: a "hard" input moves nothing', s.cur.y === SPAWN_Y)
    r.check('seven tetrominoes L J O S Z I T', PIECE_NAMES.join('') === 'LJOSZIT')
}

// ------------------------------------------------ attract (rule 6, #365) ----
const ATTRACT = {
    JX: 'src/games/Tetris/index.jsx',
    MF: 'src/games/Tetris/attract.js',
    SIM: 'src/games/Tetris/sim.js',
    CHILD: 'scripts/tetrischeck.mjs',
    MSG: `    'DAS 16/6 · SOFT DROP EVERY 2 FRAMES',\n`,
    // #5604: anchor re-pinned to the #5484 line (the 15px style prop landed
    // in the JSX but never in this anchor — the sweep read stale since 12-07).
    // #7545: re-pinned again to the #7324 line (the attract card wraps its own
    // well: mb-6 → mb-3, fixed 15px → tap-scaled fontSize). The stale anchor
    // redlined tetrischeck --mutate on nightly 49438084324.
    STACK: "<AttractMessage className={`mb-3 ${ATTRACT_COLORS[atIdx % ATTRACT_TEXTS.length]}`} messages={ATTRACT_TEXTS} onIndex={setAtIdx} style={{ fontSize: `${tapGeom ? Math.min(15, Math.max(11, Math.round(tapGeom.s * 8))) : 15}px`, lineHeight: '1.4' }} />",
}
{
    const jsx = readFileSync(ATTRACT.JX, 'utf8')
    const block = jsx.slice(jsx.indexOf("{screen === 'attract'"), jsx.indexOf("{screen === 'over'"))
    r.check('attract cycles more than one message', MESSAGES.length >= 2, String(MESSAGES.length))
    r.check('no attract message repeats', new Set(MESSAGES).size === MESSAGES.length)
    r.check('every attract message fits one line', MESSAGES.every((m) => m.length > 0 && m.length <= 44), MESSAGES.map((m) => m.length).join(','))
    r.check('no harness leak in an attract line', !MESSAGES.some((m) => /scripts?\/|\.mjs|audit|autopilot/i.test(m)))
    r.check('the press prompt is short and clear', PRESS.length <= 24 && /ANY KEY/i.test(PRESS), PRESS)
    r.check('exactly one cycling message slot on the attract', block.length > 0 && (block.match(/<AttractMessage/g) || []).length === 1, `${(block.match(/<AttractMessage/g) || []).length}`)
    r.check('only the press prompt is a raw paragraph or span (no stacked hints)', (block.match(/<p\b/g) || []).length === 1 && (block.match(/<span\b/g) || []).length === 0, `p${(block.match(/<p\b/g) || []).length}/span${(block.match(/<span\b/g) || []).length}`)
    r.check('the slot cycles the full copy list', block.includes('messages={ATTRACT_TEXTS}'))
    r.check('the attract reads copy from the shared module', block.includes('{ATTRACT_TEXTS}') && jsx.includes('...MESSAGES, WATCH_ATTRACT_HINT, MODE_HINT]'), jsx.includes('...MESSAGES, WATCH_ATTRACT_HINT, MODE_HINT]') ? 'full cycle' : 'copy list lost')
    r.check('the press prompt comes from the shared module', block.includes('{PRESS}'))
    r.check('the press prompt blinks', block.includes('animate-pulse'))
    const dim = block.match(/bg-black\/(\d+)/)
    r.check('the demo dims behind the attract text', !!dim && Number(dim[1]) >= 40, dim ? dim[0] : 'no scrim')
}

// --------------------------------------------- the phone door (#11482) ----
{
    // The cartridge's setup was keyboard-only: B from the attract, B/Escape
    // back out — keys a phone does not have, so a phone player never saw half
    // the cartridge. Source pins the #4267 way: the tap targets exist, they
    // ride the same handlers the keys use, and they stopPropagation so the
    // any-tap A-start law underneath stays intact.
    const jsx = readFileSync(ATTRACT.JX, 'utf8')
    const attract = jsx.slice(jsx.indexOf("{screen === 'attract'"), jsx.indexOf("{screen === 'over'"))
    const menu = jsx.slice(jsx.indexOf("{(screen === 'type' || screen === 'music' || screen === 'level'"), jsx.indexOf("{screen === 'over'"))
    r.check('the attract wears a SETUP tap door', attract.includes('data-q="setup"'))
    r.check('the SETUP door fires the same KeyB the keyboard sends', attract.includes("code: 'KeyB'"))
    r.check('all three setup screens wear a BACK tap door', (menu.match(/data-q="back"/g) || []).length === 3)
    r.check('the BACK doors ride the menu helpers (keys and taps agree)', menu.includes("menuBack('attract')") && menu.includes("menuBack('type')") && menu.includes("menuBack('music')"))
    r.check('the tap doors stop the tap-to-start underneath', attract.includes('e.stopPropagation()') && (menu.match(/e\.stopPropagation\(\)/g) || []).length >= 13)
    r.check('the drawn menu labels the BACK door', jsx.includes("text5(ctx, 'BACK'"))
    r.check('the any-tap A-start law is intact', jsx.includes("if (sc === 'attract') { startPlay(0); return }"))
}

// ------------------------------------------ the music door (#11482-3) ----
{
    // MUSIC TYPE: the cart's second setup screen, inserted between GAME TYPE
    // and LEVEL. MUSIC-1 is the pinned Korobeiniki bed; MUSIC-OFF is the
    // mute. MUSIC-2/-3 stay unpinned — the menu offers only what is real,
    // never an invented melody wearing the cart's name. The choice gates the
    // bed twice: the start never raises one under silence, and a clear never
    // stages a pendingStep that would leak into the next title's first bed.
    const jsx = readFileSync(ATTRACT.JX, 'utf8')
    const menu = jsx.slice(jsx.indexOf("{(screen === 'type' || screen === 'music' || screen === 'level'"), jsx.indexOf("{screen === 'over'"))
    r.check('the setup wears a MUSIC TYPE screen', jsx.includes("screenRef.current === 'music'"))
    r.check('MUSIC TYPE offers exactly the pinned melody and the mute', (menu.match(/data-q="music-/g) || []).length === 2 && menu.includes('data-q="music-1"') && menu.includes('data-q="music-off"'))
    r.check('the music taps ride the same helpers as the keys', menu.includes('menuSetMusic(1)') && menu.includes('menuSetMusic(0)') && menu.includes("menuNext('level')") && menu.includes("menuBack('type')"))
    r.check('the drawn menu names both options', jsx.includes("'MUSIC-1'") && jsx.includes("'MUSIC-OFF'") && jsx.includes("'MUSIC TYPE'"))
    r.check('the music choice gates the bed at the start', jsx.includes('if (lastOptsRef.current.music === 0) audioController.stopMusic()'))
    r.check('silence never stages a tempo for the next title', jsx.includes('if (lastOptsRef.current.music !== 0) audioController.setMusicStep(musicStep(s.level))'))
    r.check('the setup path carries the music choice', jsx.includes('{ mode: v.type, height: v.height, music: v.music }'))
    r.check('quick play keeps the defaults (the A-start law untouched)', jsx.includes('startPlay(lvl === null ? 0 : lvl)'))
}

// ------------------------------------------------- the well's surface (#5604) ----
{
    const jsx = readFileSync(ATTRACT.JX, 'utf8')
    const artSrc = readFileSync('src/games/Tetris/art.js', 'utf8')
    const pf = jsx.slice(jsx.indexOf('const paintField'), jsx.indexOf('const paintPanel'))
    const at = pf.indexOf('wellLattice(ctx, FX, FY, CELL)')
    const blit = pf.indexOf('drawImage(blockTile(id)')
    r.check('the well lattice is drawn inside paintField', at > 0)
    r.check('the lattice sits under the blocks (drawn before the blits)', at > 0 && blit > at)
    const tone = artSrc.match(/WELL_GRID = '#([0-9a-f]{6})'/)
    // #9487 art pass: the cap was 24, set when the tone was #101010 — a whisper
    // at 3x and invisible at phone canvas scale. The pass steps to #1c1c1c
    // (delta 28); the cap moves to 32 so the family stays near-black (<=12.5%
    // gray, texture not a second palette) while the lattice reads on any panel.
    r.check('the lattice tone is one near-black gray', !!tone && tone[1].slice(0, 2) === tone[1].slice(2, 4) && tone[1].slice(2, 4) === tone[1].slice(4, 6) && parseInt(tone[1].slice(0, 2), 16) <= 32, tone ? tone[1] : 'missing')
}

if (process.argv.includes('--mutate')) {
    const MUTANTS = [
        ['the well goes back to a void', ATTRACT.JX, 'wellLattice(ctx, FX, FY, CELL) // #5604: surface under the blocks, not a void', ''],
        ['the slot pins one message (never cycles)', ATTRACT.JX, 'messages={ATTRACT_TEXTS}', 'messages={[ATTRACT_TEXTS[0]]}'],
        ['a second rules slot stacks over the demo', ATTRACT.JX, ATTRACT.STACK, `${ATTRACT.STACK}\n                    <AttractMessage className="text-white/70" messages={MESSAGES} />`],
        ['the demo stops dimming', ATTRACT.JX, 'bg-black/40', 'bg-black/0'],
        ['the press prompt stops blinking', ATTRACT.JX, 'animate-pulse', 'opacity-100'],
        ['a message wraps the pane again', ATTRACT.MF, ATTRACT.MSG, `    'THE NES RULESET: DAS 16/6, SOFT DROP EVERY TWO FRAMES, NO HARD DROP, NO HOLD, NO KICKS',\n`],
        ['a harness leak lands in a visible line', ATTRACT.MF, `    'A NEW LEVEL EVERY 10 LINES',\n`, `    'tetrischeck.mjs audits the gravity table',\n`],
        ['#4265 un-pin the B level freeze', ATTRACT.SIM, "s.mode === 'B' ? s.startLevel : levelFromLines(s.startLevel, s.lines)", 'levelFromLines(s.startLevel, s.lines)'],
        ['#4265 move the B target off the manual 25', ATTRACT.SIM, 'export const B_TARGET = 25', 'export const B_TARGET = 24'],
        ['#4265 stop paying the clear bonus', ATTRACT.SIM, 'const bonus = Math.min(SCORE_CAP - s.score, ((s.startLevel >= 10 ? s.startLevel - 10 : s.startLevel) + s.height) * 1000)', 'const bonus = 0'],
        ['#9489 pay the heart bonus at the uncorrected level', ATTRACT.SIM, '((s.startLevel >= 10 ? s.startLevel - 10 : s.startLevel) + s.height) * 1000', '(s.startLevel + s.height) * 1000'],
        ['#4265 never lay the HEIGHT rubble', ATTRACT.SIM, "if (s.mode === 'B') layGarbage(s)", ''],
        ['#4271 accept the top-v candidate without proof', PF, 'if (provePlan(s, direct)) return { ...cand, via: null }', 'if (true) return { ...cand, via: null }'],
        ['#4271 let the waypoint recapture mid-slide', PF, 'if (s.cur.x === plan.via.x && s.cur.y >= plan.via.y) mem.viaDone = true', 'if (false) mem.viaDone = true'],
        ['#4271 hide the pocket from the enumeration again', PF, 'if (!fits(s, type, rot, x, y + 1) && fits(s, type, rot, x, y)) {', 'if (y === landingY(s, type, rot, x)) {'],
        ['#4271 starve the execution proof', PF, 'for (let t = 0; t < 300; t++) {', 'for (let t = 0; t < 3; t++) {'],
        ['#11482 the attract loses its SETUP door', ATTRACT.JX, 'data-q="setup"', 'data-q="setupx"'],
        ['#11482 a setup screen loses its BACK door', ATTRACT.JX, 'data-q="back"', 'data-q="backx"'],
        ['#11482 the mute never reaches the bed', ATTRACT.JX, 'if (lastOptsRef.current.music === 0) audioController.stopMusic()', 'if (false) audioController.stopMusic()'],
        ['#11482 a clear stages a tempo under silence', ATTRACT.JX, 'if (lastOptsRef.current.music !== 0) audioController.setMusicStep(musicStep(s.level))', 'audioController.setMusicStep(musicStep(s.level))'],
    ]
    let died = 0
    for (const [name, file, from, to] of MUTANTS) {
        const orig = readFileSync(file, 'utf8')
        if (!orig.includes(from)) { r.check(`mutant anchor: ${name}`, false, file); continue }
        plant(file, orig.replace(from, to))
        const res = spawnSync(process.execPath, [ATTRACT.CHILD], { encoding: 'utf8' })
        if (res.status !== 0) { died++; r.check(`mutant dies: ${name}`, true) }
        else r.check(`mutant dies: ${name}`, false, 'child passed despite the bug')
        pull(file)
    }
    r.check(`all ${MUTANTS.length} attract mutants die`, died === MUTANTS.length, `${died}/${MUTANTS.length}`)
}

r.exit()
