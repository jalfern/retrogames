// TETRIS (NES) — the autopilot. The SAME module drives the attract demo and
// scripts/tetrischeck.mjs, so the demo is the proof replayed, not theatre.
// Deterministic: no Math.random; ties break by candidate order.
//
// #4271 — EXACT reachability. The old rule ("every column above the landing
// cells must be open") only proved straight drops, so the demo could neither
// pick nor drive its way under an overhang — the README's own honest ceiling:
// "the planner's reachability heuristic is approximate... the attract demo's
// ceiling". A plan is now PROVEN by execution: choosePlan clones the live
// state and drives it with the SAME driveInput the shell uses, at the sim's
// own DAS/soft-drop/gravity clock; only candidates that lock exactly where the
// plan says survive. Slide-ins became possible because the driver gained a
// waypoint (`via`): descend in a clear approach column to the corridor row,
// then slide in below the lip. Proof-is-execution, slice-31 doctrine.

import { SHAPES, COLS, ROWS, fits, step } from './sim.js'

function cellsAfter(type, rot, x, y) {
    return SHAPES[type][rot].map(([r, c]) => [y + r, x + c])
}

export function landingY(s, type, rot, x) {
    let y = 0
    if (!fits(s, type, rot, x, y)) return null
    while (fits(s, type, rot, x, y + 1)) y++
    return y
}

function boardAfter(s, type, rot, x, y) {
    const b = s.board.slice()
    for (const [r, c] of cellsAfter(type, rot, x, y)) {
        if (r >= 0 && r < ROWS && c >= 0 && c < COLS) b[r * COLS + c] = type + 1
    }
    let cleared = 0
    for (let r = ROWS - 1; r >= 0; r--) {
        let full = true
        for (let c = 0; c < COLS; c++) if (!b[r * COLS + c]) { full = false; break }
        if (full) {
            cleared++
            for (let rr = r; rr > 0; rr--) b.copyWithin(rr * COLS, (rr - 1) * COLS, rr * COLS)
            b.fill(0, 0, COLS)
            r++
        }
    }
    return { b, cleared }
}

function evaluate(b, cleared) {
    const heights = new Array(COLS).fill(0)
    let holes = 0
    for (let c = 0; c < COLS; c++) {
        let seen = false
        for (let r = 0; r < ROWS; r++) {
            if (b[r * COLS + c]) {
                if (!seen) { seen = true; heights[c] = ROWS - r }
            } else if (seen) holes++
        }
    }
    let bump = 0, agg = 0, maxH = 0
    for (let c = 0; c < COLS; c++) {
        agg += heights[c]
        if (heights[c] > maxH) maxH = heights[c]
        if (c > 0) bump += Math.abs(heights[c] - heights[c - 1])
    }
    return cleared * cleared * 100 - holes * 120 - bump * 10 - agg - maxH * 4
}

// ---- execution proof (#4271) ----------------------------------------------
// A plan is { x, rot, y } plus an optional waypoint via = { x, y }: reach
// column via.x, drop to at least row via.y, then take the final target.
// provePlan drives a CLONE with the real step() and the real driveInput —
// DAS 16/6, soft-drop cadence, zero lock delay and all — and answers whether
// the piece locks on exactly the planned cells. Same state, same driver, same
// mem shape as the live loop uses at plan time, so the attract replaying the
// plan is the proof itself, byte for byte.
function cloneState(s) {
    return { ...s, board: s.board.slice(), cur: s.cur ? { ...s.cur } : null, clearing: s.clearing ? { ...s.clearing } : null, entry: s.entry ? { ...s.entry } : null, events: [] }
}

function planCells(s, plan) {
    return cellsAfter(s.cur.type, plan.rot, plan.x, plan.y)
}

export function provePlan(s, plan) {
    if (!s.cur || s.over || s.clearing || s.entry) return false
    const want = planCells(s, plan)
    const c = cloneState(s)
    const locks0 = c.locks
    const mem = { lastLocks: locks0 }
    // A soft-dropped piece crosses <= 20 rows in ~40f + a full DAS sweep;
    // 300 ticks is generous and keeps one proof cheap.
    for (let t = 0; t < 300; t++) {
        const input = driveInput(c, plan, mem)
        const restingNow = !fits(c, c.cur.type, c.cur.rot, c.cur.x, c.cur.y + 1)
        const snap = restingNow ? c.board.slice() : null
        const locksBefore = c.locks
        step(c, input)
        if (c.locks > locksBefore) {
            // The piece locked this tick. Its cells: everything that flipped
            // from empty to this piece's id on the resting tick (the board is
            // unchanged between the lock and the clear flash, so the diff is
            // exact even when the lock completes a row).
            if (!snap) return false
            const id = s.cur.type + 1
            const got = []
            for (let i = 0; i < c.board.length; i++) if (!snap[i] && c.board[i] === id) got.push([Math.floor(i / COLS), i % COLS])
            if (got.length !== want.length) return false
            const key = (a) => a[0] * COLS + a[1]
            const set = new Set(got.map(key))
            return want.every((a) => set.has(key(a)))
        }
    }
    return false
}

// The attract demo cycles its start level so the gravity range is visible:
// slow (0), medium (5), fast (9), then around again.
export const DEMO_LEVELS = [0, 5, 9]

export function nextDemoLevel(level) {
    const i = DEMO_LEVELS.indexOf(level)
    return DEMO_LEVELS[(i + 1) % DEMO_LEVELS.length]
}

// Slide-in waypoints for a candidate: approach columns are the piece's own
// spawn column (drop there first, then slide at the corridor row) and the two
// flanks of the landing footprint. Rows are the plan's own landing row — the
// corridor under a lip sits exactly there; if the row cannot be reached from a
// flank, execution simply fails and the candidate moves on.
export function viasFor(s, cand) {
    const type = s.cur.type
    const cells = cellsAfter(type, cand.rot, cand.x, cand.y)
    let minC = COLS, maxC = -1
    for (const [, c] of cells) { if (c < minC) minC = c; if (c > maxC) maxC = c }
    const out = []
    const push = (x) => {
        if (x < -2 || x > COLS + 1) return
        if (!out.some((v) => v.x === x)) out.push({ x, y: cand.y })
    }
    push(s.cur.x)          // drop in the current column, slide below the lip
    push(minC - 1)        // flank-left approach
    push(maxC + 1)        // flank-right approach
    return out
}

// The old straight-column rule, kept ONLY as the no-provable-plan fallback:
// if nothing can be proven to land (a clogged well mid-top-out), drive the
// best straight-drop candidate exactly like the pre-#4271 autopilot did, so
// behaviour never falls below the old floor.
function columnDrop(s, type, rot, x, y) {
    for (const [, c] of cellsAfter(type, rot, x, y)) {
        if (c < 0 || c >= COLS) return false
    }
    for (const [r, c] of cellsAfter(type, rot, x, y)) {
        for (let rr = 0; rr < r; rr++) if (s.board[rr * COLS + c]) return false
    }
    return true
}

export function choosePlan(s) {
    if (!s.cur || s.over || s.clearing || s.entry) return null
    const type = s.cur.type
    const cands = []
    let fb = null
    // Enumerate every AT-REST placement (fits here, not one row lower) — not
    // just straight-drop landings. landingY models the drop path and stops on
    // the first blocked row, so it structurally cannot see a pocket under a
    // lip; the rest-scan can (fits is non-monotonic under an overhang — two
    // boundaries in one column: the lip top AND the pocket). Whether the
    // piece can actually be driven there is what the execution proof answers
    // — enumerate broadly, prove strictly.
    for (let rot = 0; rot < SHAPES[type].length; rot++) {
        for (let x = -2; x <= COLS + 2; x++) {
            for (let y = ROWS - 1; y >= 0; y--) {
                if (!fits(s, type, rot, x, y + 1) && fits(s, type, rot, x, y)) {
                    const { b, cleared } = boardAfter(s, type, rot, x, y)
                    const v = evaluate(b, cleared)
                    cands.push({ x, rot, y, v })
                    if (columnDrop(s, type, rot, x, y) && (!fb || v > fb.v)) fb = { x, rot, y, v }
                }
            }
        }
    }
    // Best-first: the first candidate that PROVABLY lands is the answer, so
    // an unreachable gem above a reachable stone is no longer a gamble — the
    // gem goes first, fails its drive, and the stone takes the turn.
    cands.sort((a, b) => b.v - a.v)
    for (const cand of cands) {
        const direct = { x: cand.x, rot: cand.rot, y: cand.y }
        if (provePlan(s, direct)) return { ...cand, via: null }
        for (const via of viasFor(s, cand)) {
            const wp = { x: cand.x, rot: cand.rot, y: cand.y, via }
            if (provePlan(s, wp)) return { ...cand, via }
        }
    }
    return fb ? { ...fb, via: null } : null
}

function fitsLocal(b, type, rot, x, y) {
    for (const [r, c] of cellsAfter(type, rot, x, y)) {
        if (c < 0 || c >= COLS || r >= ROWS) return false
        if (r >= 0 && b[r * COLS + c]) return false
    }
    return true
}

// One tick of honest driving: the demo presses keys, so the run obeys the same
// DAS and soft-drop clocks the player is subject to. `mem` is caller-owned
// per-piece memory (the stuck watchdog); pass a fresh {} after each new piece
// you do not want one.
export function driveInput(s, plan, mem = { lastLocks: -1, stuck: 0 }) {
    const input = { left: false, right: false, down: false, rot: false }
    // #11482 stage 2: no live piece inside the clear/ARE windows — the driver
    // rests there (the sim carries the charge; the plan re-selects at spawn).
    if (!plan || s.over || s.clearing || s.entry) return input
    if (mem.lastLocks !== s.locks) { mem.lastLocks = s.locks; mem.same = 0; mem.viaDone = false }
    const posKey = s.cur.x + ',' + s.cur.rot + ',' + s.cur.y
    if (mem.posKey !== posKey) { mem.posKey = posKey; mem.same = 0 } else mem.same++
    if (mem.same > 28) { input.down = true; return input }

    const type = s.cur.type
    const needRot = s.cur.rot !== plan.rot
    if (needRot) {
        const nr = (s.cur.rot + 1) % SHAPES[type].length
        if (fitsLocal(s.board, type, nr, s.cur.x, s.cur.y)) {
            if (!s.prevRot) input.rot = true
            return input
        }
    }

    // #4271 — waypoint phase: slide to the approach column, drop along it to
    // the corridor row, then run the old final approach. One-shot: once the
    // waypoint is hit it stays done (a recaptured waypoint would pull the
    // piece back to the flank mid-slide — the oscillator the proof caught).
    // Proof-of-execution (provePlan) drives this same branch, so a `via` plan
    // never strands.
    if (plan.via && !mem.viaDone) {
        if (s.cur.x === plan.via.x && s.cur.y >= plan.via.y) mem.viaDone = true
        else {
            if (s.cur.x !== plan.via.x) {
                if (s.cur.x < plan.via.x) input.right = true
                else input.left = true
                return input
            }
            input.down = true
            return input
        }
    }

    if (s.cur.x < plan.x) input.right = true
    else if (s.cur.x > plan.x) input.left = true
    else if (!needRot && s.cur.y < plan.y) input.down = true
    return input
}
