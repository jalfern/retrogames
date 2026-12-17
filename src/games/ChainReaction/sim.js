// CHAIN REACTION — slice 1, "THE FIRST CHAIN", in pure deterministic ticks.
// No Math.random, no Date, no DOM: the same tick sequence in and out of a
// browser, which lets scripts/chainreactioncheck.mjs audit the rules offline
// — and lets the attract demo be the same scripted drop the harness solves.
//
// The laws this file owns (the issue's spec, Puyo Puyo — Sega, 1992 — the
// mechanics only; the cast, names and lines are ours):
//   falling pairs      — two blobs, one pivot; slide, turn about the pivot,
//                        soft-drop; the pair locks when it can fall no more
//   the four-pop       — a connected group of 4+ same color pops (3 never do)
//   gravity re-settle  — after a pop the columns collapse downward, and the
//                        re-formed groups pop in sequence: CHAINS
//   the chain table    — chain n pays 10 × popped × CHAIN_TABLE[n]; the table
//                        is pure pinned data (the check holds it literal)
//   the stone law      — slice 2, "the classic's teeth": a cleared chain sends
//                        nuisance stone up through the floor of the opponent's
//                        well; stone never pops on its own — it only moves when
//                        a color pop touches it (README's honest gaps, item 1)
//   versus             — you and the CPU race two boards; a blocked spawn tops
//                        that side out and ends the match — and since slice 2
//                        the stones can be the reason the spawn is blocked
//   the demo board     — a scripted six-chain waterfall; the harness replays
//                        DEMO_PLAN and proves the chain and the score ledger

export const W = 320, H = 256
export const FIXED_DT = 1000 / 60
export const COLS = 6, ROWS = 12
export const PALETTE = 4 // slice 1: four jelly colors (the classic runs 4–6; gaps in the README)

// ---- the faithful chain table — PURE DATA, pinned literal ----------------
// Chain n is the n-th pop step of one drop (1-based). Shape after the
// classic's: ×1 base, doubling to ×64, then +32 a chain. The check holds
// this array literal; a sim that computes it instead cannot pass.
export const CHAIN_TABLE = [0, 1, 2, 4, 8, 16, 32, 64, 96, 128, 160, 192, 224, 256, 288, 320, 352, 384, 416, 448, 480, 512]

// ---- the nuisance law — PURE DATA, pinned literal ----------------------------
// Slice 2: chain n sends GARBAGE_TABLE[n] stone to the opponent. Our table in
// the classic's shape: ONE stone for a single clear (a careful seat can no
// longer outlive the pressure), doubling to 32, +16 steps to the cap — a
// 6-wide well swallows no more. The check holds this array literal.
export const NUISANCE = 5
export const GARBAGE_TABLE = [0, 1, 2, 4, 8, 16, 32, 48, 64]

// ---- pacing (ticks @ 60 fps) ----------------------------------------------
export const POP_AT = 4          // the law: 4+ of a kind pops
export const FALL_EVERY = 26     // normal fall — one cell per 26 ticks
export const SOFT_EVERY = 3      // soft drop — one cell per 3 ticks
export const LAND_TICKS = 10     // the squash-and-stretch pause before lock
export const POP_TICKS = 16      // the pop flash (popping blobs stay on the board)
export const SETTLE_TICKS = 10   // the gravity slide
export const SPAWN_TICKS = 6     // the next pair's drop-in
export const MOVE_EVERY = 6      // DAS — one cell per 6 held ticks after the edge
export const CPU_MOVE_EVERY = 9  // the CPU slides a touch slower than your DAS
export const SPAWN_R = 1, SPAWN_C = 2 // the pair drops in at the head of the well

// partner offsets by rotation: 0 up, 1 right, 2 down, 3 left (pivot-relative)
export const ROT = [[-1, 0], [0, 1], [1, 0], [0, -1]]

// ---- the demo board — the six-chain waterfall (attract) --------------------
// Rows top(0)→bottom(11), '.' empty, 1..4 colors. Each column is a triple of
// one color (B,G,Y,R,B,G) with a single blob of the NEXT color stacked on
// row 8 — the trigger pair (G over B) lands in column 0, and every pop drops
// the row-8 blob into the next triple: a waterfall of six chains across the
// whole well. No pre-placed group of 4 exists (the check audits this too).
export const DEMO_ROWS = [
    '......',
    '......',
    '......',
    '......',
    '......',
    '......',
    '......',
    '......',
    '.41324',
    '324132',
    '324132',
    '324132',
]
// The scripted drop: slide two columns left (edge + one DAS repeat), then
// soft-drop into the well. Pure data — the harness replays it tick for tick.
export const DEMO_PLAN = [
    { pad: { left: true }, ticks: 13 },
    { pad: { down: true }, ticks: 100000 },
]
// The trigger pair: pivot B(3) at the bottom, partner G(2) above — rot 0.
export const DEMO_PAIR = { r: SPAWN_R, c: SPAWN_C, rot: 0, cols: [3, 2] }

// ---- seeded RNG (the sim's only randomness — mulberry32) -------------------
// #8232: the stream rides INSIDE the state — one integer on gs (the law
// Asteroids/RType/DoubleDragon keep), so the contract's JSON snapshot/restore
// round-trips byte-exact instead of dropping a closure. The arithmetic is the
// classic mulberry32 bit for bit: chainreactioncheck pins literal numbers off
// this stream, so not one bit may drift.
export function rng(s) {
    let a = (s.rngState + 0x6D2B79F5) >>> 0
    s.rngState = a
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export function randomSeed() { return (Math.random() * 0x7fffffff) | 0 }

// ---- board helpers ----------------------------------------------------------
export const emptyGrid = () => Array.from({ length: ROWS }, () => Array(COLS).fill(0))
export const cellAt = (grid, r, c) => (r < 0 || r >= ROWS || c < 0 || c >= COLS ? -1 : grid[r][c])
const occupied = (grid, r, c) => cellAt(grid, r, c) > 0

export function partnerCell(pair) {
    const [dr, dc] = ROT[pair.rot]
    return { r: pair.r + dr, c: pair.c + dc }
}

// can the pair fall one cell? both blobs need their cell below free
export function canFall(grid, pair) {
    const p = partnerCell(pair)
    return !occupied(grid, pair.r + 1, pair.c) && !occupied(grid, p.r + 1, p.c)
        && pair.r + 1 < ROWS && p.r + 1 < ROWS
}

// connected same-color groups of POP_AT+ (4-directional). Stone never seeds a
// group and never joins one — the nuisance law: it pops only when a color pop
// touches it (startPop), never on its own mass.
export function findGroups(grid) {
    const seen = Array.from({ length: ROWS }, () => Array(COLS).fill(false))
    const groups = []
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const col = grid[r][c]
        if (!col || col === NUISANCE || seen[r][c]) continue
        const stack = [[r, c]], group = []
        seen[r][c] = true
        while (stack.length) {
            const [cr, cc] = stack.pop()
            group.push([cr, cc])
            for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const nr = cr + dr, nc = cc + dc
                if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && !seen[nr][nc] && grid[nr][nc] === col) {
                    seen[nr][nc] = true
                    stack.push([nr, nc])
                }
            }
        }
        if (group.length >= POP_AT) groups.push({ col, cells: group })
    }
    return groups
}

// column-wise collapse; returns the moves for the settle animation
export function settle(grid) {
    const falls = []
    for (let c = 0; c < COLS; c++) {
        let write = ROWS - 1
        for (let r = ROWS - 1; r >= 0; r--) {
            const col = grid[r][c]
            if (col) {
                grid[r][c] = 0
                grid[write][c] = col
                if (write !== r) falls.push({ r: write, c, from: r, col })
                write--
            }
        }
    }
    return falls
}

// ---- the game ---------------------------------------------------------------
// The pair queue: two DIFFERENT colors, drawn off the game's shared stream.
export function pairCols(s) {
    const a = 1 + Math.floor(rng(s) * PALETTE)
    // the classic's pairs are two DIFFERENT colors — ours always are
    const b = 1 + ((a + Math.floor(rng(s) * (PALETTE - 1)) + 1) % PALETTE)
    return [a, b]
}

function makeSide(s, grid = null) {
    return {
        grid: grid || emptyGrid(),
        pair: { r: SPAWN_R, c: SPAWN_C, rot: 0, cols: pairCols(s) },
        next: pairCols(s),
        next2: pairCols(s), // slice 3: the classic shows two ahead
        hold: null,        // slice 3: the one-slot hold
        holdUsed: false,   // the hold law: once per pair
        phase: 'spawn', // spawn → fall → land → (pop → settle)* → spawn
        phaseT: SPAWN_TICKS,
        fallT: 0,
        score: 0,
        chain: 0,       // the chain in progress
        bestChain: 0,
        incoming: 0,    // banked stone waiting to rise through this floor
        sent: 0,        // stone this side has sent down the rails
        popCells: [],
        plan: null,     // the CPU's per-pair plan
        prev: { left: false, right: false, up: false, down: false, a: false, b: false },
        moveT: 0,
        // #8232: no functions here — the state is pure JSON, and the stream
        // lives on gs.rngState (shared by both wells, as the closure was)
    }
}

export function makeGame(seed = randomSeed()) {
    const s = {
        tick: 0, seed: seed >>> 0, end: null, winner: null,
        rngState: seed >>> 0, // #8232: the stream rides in the state — JSON-safe
        p: null, c: null,
        events: [],
    }
    s.p = makeSide(s)
    s.c = makeSide(s)
    emit(s, { t: 'spawn', side: 'p' })
    emit(s, { t: 'spawn', side: 'c' })
    return s
}

// the attract demo: both wells get the scripted waterfall
export function makeDemo() {
    const s = makeGame(0x5EED)
    const rows = DEMO_ROWS
    for (const side of [s.p, s.c]) {
        side.grid = rows.map((row) => row.split('').map((ch) => (ch === '.' ? 0 : Number(ch))))
        side.pair = { ...DEMO_PAIR, cols: [...DEMO_PAIR.cols] }
        side.next = [1, 4]
        // slice 3: the demo pins its queue too — the waterfall ends at the
        // first nextPair (chain ≥ 4, well drained), so this literal is never
        // placed; it only keeps the painted HUD honest and the state total.
        side.next2 = [4, 1]
        side.phase = 'spawn'
        side.phaseT = SPAWN_TICKS
    }
    s.demo = true
    return s
}

function emit(s, e) { s.events.push(e) }

// ---- the CPU — a simple, deterministic brain --------------------------------
// One plan per pair: evaluate every (column, rotation) landing, score the
// resulting pops + chains against the height it leaves behind, break ties with
// the seeded jitter. The check proves the drops are hash-for-hash per seed.
export function evalLanding(grid, cols, col, rot) {
    const g = grid.map((row) => [...row])
    // drop the pair from the head of the well until blocked
    const drop = { r: SPAWN_R, c: col, rot, cols }
    const p0 = partnerCell(drop)
    if (occupied(g, drop.r, drop.c) || occupied(g, p0.r, p0.c)) return null
    while (canFall(g, drop)) drop.r++
    if (occupied(g, drop.r, drop.c) || occupied(g, partnerCell(drop).r, partnerCell(drop).c)) return null
    g[drop.r][drop.c] = cols[0]
    const pc = partnerCell(drop)
    if (pc.r < 0) return null
    g[pc.r][pc.c] = cols[1]
    let popped = 0, chains = 0
    for (;;) {
        const groups = findGroups(g)
        if (!groups.length) break
        chains++
        for (const gr of groups) { popped += gr.cells.length; for (const [r, c] of gr.cells) g[r][c] = 0 }
        settle(g)
    }
    let danger = 0
    for (let r = 0; r < 4; r++) for (let c = 0; c < COLS; c++) if (g[r][c]) danger++
    return { popped, chains, danger }
}

export function bestMove(s, side) {
    // the SIMPLE CPU: it wants the pop and nothing else — no height
    // discipline, no chain lookahead. It builds, it pops, and sometimes it
    // tops itself out. The strong bot (the harness's, built on evalLanding)
    // is what a careful player looks like.
    const { grid, pair } = side
    let best = null
    for (let rot = 0; rot < 4; rot++) for (let col = 0; col < COLS; col++) {
        const res = evalLanding(grid, pair.cols, col, rot)
        if (!res) continue
        const score = res.popped * 10 + rng(s) * 8
        if (!best || score > best.score) best = { col, rot, score }
    }
    return best || { col: pair.c, rot: pair.rot, score: 0 }
}

export function cpuPad(s, side) {
    if (!side.pair) return normPad({}) // resolving — nothing to steer
    if (!side.plan) side.plan = bestMove(s, side)
    const pair = side.pair
    if (pair.c !== side.plan.col) {
        // hold toward the plan column — slide() owns the DAS pacing
        return side.plan.col > pair.c ? normPad({ right: true }) : normPad({ left: true })
    }
    if (pair.rot !== side.plan.rot) return normPad({ up: true })
    return normPad({ down: true })
}

// ---- one tick ---------------------------------------------------------------
export function step(s, pad = {}) {
    if (s.end) return s
    s.tick++
    stepSide(s, s.p, s.demo ? demoPad(s) : normPad(pad))
    stepSide(s, s.c, s.demo ? demoPad(s) : cpuPad(s, s.c))
    return s
}

const normPad = (p) => ({
    left: !!p.left, right: !!p.right, up: !!p.up, down: !!p.down, a: !!p.a, b: !!p.b,
})

function demoPad(s) {
    // walk DEMO_PLAN by tick; both wells run the same script
    let t = s.tick % 1000000
    for (const seg of DEMO_PLAN) {
        if (t < seg.ticks) return { ...normPad(seg.pad) }
        t -= seg.ticks
    }
    return normPad(DEMO_PLAN[DEMO_PLAN.length - 1].pad)
}

function stepSide(s, side, pad) {
    const prev = side.prev
    side.prev = { ...pad }
    const edge = (k) => pad[k] && !prev[k]

    if (side.phase === 'spawn') {
        side.phaseT--
        slide(side, pad, prev, edge)
        if (edge('up') || edge('a')) turn(side)
        if (edge('b')) { holdPair(side, s); return }
        if (side.phaseT <= 0) {
            // the spawn law: a blocked head of the well tops that side out
            const p = partnerCell(side.pair)
            if (occupied(side.grid, side.pair.r, side.pair.c) || occupied(side.grid, p.r, p.c)) {
                s.end = 'topout'
                s.winner = side === s.p ? 'c' : 'p'
                emit(s, { t: 'topout', side: side === s.p ? 'p' : 'c' })
                return
            }
            side.phase = 'fall'
            side.fallT = 0
            emit(s, { t: 'fall', side: side === s.p ? 'p' : 'c' })
        }
        return
    }

    if (side.phase === 'fall') {
        slide(side, pad, prev, edge)
        if (edge('up') || edge('a')) turn(side)
        if (edge('b')) { holdPair(side, s); return }
        const every = pad.down ? SOFT_EVERY : FALL_EVERY
        side.fallT++
        if (side.fallT >= every) {
            side.fallT = 0
            if (canFall(side.grid, side.pair)) side.pair.r++
            else { side.phase = 'land'; side.phaseT = LAND_TICKS; emit(s, { t: 'land', side: side === s.p ? 'p' : 'c', r: side.pair.r, c: side.pair.c }) }
        }
        return
    }

    if (side.phase === 'land') {
        side.phaseT--
        if (side.phaseT <= 0) lock(side, s)
        return
    }

    if (side.phase === 'pop') {
        side.phaseT--
        if (side.phaseT <= 0) {
            for (const [r, c] of side.popCells) side.grid[r][c] = 0
            side.popCells = []
            side.falls = settle(side.grid)
            side.phase = 'settle'
            side.phaseT = SETTLE_TICKS
            emit(s, { t: 'settle', side: side === s.p ? 'p' : 'c', falls: side.falls })
        }
        return
    }

    if (side.phase === 'settle') {
        side.phaseT--
        if (side.phaseT <= 0) afterSettle(side, s)
        return
    }
}

// slide + turn while the pair exists (spawn and fall phases)
function slide(side, pad, prev, edge) {
    if (edge('left')) { side.moveT = 1; trySlide(side, -1) }
    else if (edge('right')) { side.moveT = 1; trySlide(side, 1) }
    else if (pad.left || pad.right) {
        side.moveT++
        if (side.moveT % MOVE_EVERY === 0) trySlide(side, pad.left ? -1 : 1)
    } else side.moveT = 0
}

function trySlide(side, dir) {
    const pair = side.pair
    const p = partnerCell(pair)
    const nc = pair.c + dir, npc = p.c + dir
    if (nc < 0 || nc >= COLS || npc < 0 || npc >= COLS) return
    if (occupied(side.grid, pair.r, nc) || occupied(side.grid, p.r, npc)) return
    pair.c = nc
}

function turn(side) {
    const pair = side.pair
    const rot = (pair.rot + 1) % 4
    const old = pair.rot
    pair.rot = rot
    const p = partnerCell(pair)
    if (p.r < 0 || p.r >= ROWS || p.c < 0 || p.c >= COLS || occupied(side.grid, p.r, p.c)) pair.rot = old
}

// The hold law (slice 3): one slot, once per pair. The held pair — or the
// queue head when the slot is empty — drops in at the well head; the spawn
// phase then runs the topout law on it, as always. A held pair is committed
// the moment it lands: the slot re-arms only with the next pair.
function holdPair(side, s) {
    if (side.holdUsed || !side.pair) return
    side.holdUsed = true
    const held = side.hold
    side.hold = side.pair.cols
    if (held) {
        side.pair = { r: SPAWN_R, c: SPAWN_C, rot: 0, cols: held }
    } else {
        side.pair = { r: SPAWN_R, c: SPAWN_C, rot: 0, cols: side.next }
        side.next = side.next2
        side.next2 = pairCols(s)
    }
    side.phase = 'spawn'
    side.phaseT = SPAWN_TICKS
    side.plan = null
    side.moveT = 0
    emit(s, { t: 'hold', side: side === s.p ? 'p' : 'c' })
}

function lock(side, s) {
    const pair = side.pair
    side.grid[pair.r][pair.c] = pair.cols[0]
    const p = partnerCell(pair)
    if (p.r >= 0) side.grid[p.r][p.c] = pair.cols[1]
    side.chain = 0
    side.pair = null
    side.phase = 'resolve'
    afterLock(side, s)
}

function afterLock(side, s) {
    const groups = findGroups(side.grid)
    if (!groups.length) { nextPair(side, s); return }
    startPop(side, s, groups)
}

function startPop(side, s, groups) {
    side.chain++
    side.popCells = []
    let popped = 0
    const stones = []
    const seenStone = new Set()
    for (const gr of groups) {
        popped += gr.cells.length
        for (const [r, c] of gr.cells) {
            side.popCells.push([r, c])
            // the stone law: a nuisance orthogonally adjacent to a popping
            // color pops with it — one touch, no stone-to-stone spread
            for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const nr = r + dr, nc = c + dc
                if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue
                if (side.grid[nr][nc] !== NUISANCE) continue
                const key = nr * COLS + nc
                if (seenStone.has(key)) continue
                seenStone.add(key)
                stones.push([nr, nc])
                side.popCells.push([nr, nc])
            }
        }
        side.score += 10 * gr.cells.length * CHAIN_TABLE[side.chain]
    }
    side.bestChain = Math.max(side.bestChain, side.chain)
    emit(s, { t: 'pop', side: side === s.p ? 'p' : 'c', cells: side.popCells.map(([r, c]) => [r, c, side.grid[r][c]]).filter(([, , col]) => col !== NUISANCE), chain: side.chain, popped, stones })
    if (side.chain >= 2) emit(s, { t: 'chain', side: side === s.p ? 'p' : 'c', chain: side.chain })
    side.phase = 'pop'
    side.phaseT = POP_TICKS
}

// the teeth: when a chain ends, send GARBAGE_TABLE[chain] stone to the other
// side. The attract demo is a proof of chains, not of versus — it sends
// nothing, so the scripted ledger and the draining well stay exactly as pinned.
function sendGarbage(side, s) {
    if (s.demo || side.chain < 1) return
    const n = GARBAGE_TABLE[Math.min(side.chain, GARBAGE_TABLE.length - 1)]
    const opp = side === s.p ? s.c : s.p
    opp.incoming += n
    side.sent += n
    emit(s, { t: 'garbage', side: side === s.p ? 'p' : 'c', to: side === s.p ? 'c' : 'p', count: n, chain: side.chain })
}

// the rise: banked garbage lands between pairs — the lowest column takes each
// stone, that column's stack is pushed one cell up, and the stone enters at
// the floor. A full column refuses its share; when every column is full the
// rest is spent — and the spawn law tops that side out a moment later.
function landGarbage(side, s) {
    if (side.incoming <= 0) return
    const cells = []
    let left = side.incoming
    side.incoming = 0
    while (left > 0) {
        let bestC = -1, bestH = Infinity
        for (let c = 0; c < COLS; c++) {
            let h = 0
            for (let r = ROWS - 1; r >= 0; r--) { if (side.grid[r][c]) h++; else break }
            if (h < bestH) { bestH = h; bestC = c }
        }
        if (bestH >= ROWS) break // nowhere to rise — the rest is spent
        for (let r = 0; r < ROWS - 1; r++) side.grid[r][bestC] = side.grid[r + 1][bestC]
        side.grid[ROWS - 1][bestC] = NUISANCE
        cells.push([ROWS - 1, bestC])
        left--
    }
    if (cells.length) emit(s, { t: 'rise', side: side === s.p ? 'p' : 'c', cells, count: cells.length })
}

function afterSettle(side, s) {
    const groups = findGroups(side.grid)
    if (!groups.length) { sendGarbage(side, s); nextPair(side, s); return }
    startPop(side, s, groups)
}

function nextPair(side, s) {
    landGarbage(side, s)
    side.pair = { r: SPAWN_R, c: SPAWN_C, rot: 0, cols: side.next }
    side.next = side.next2
    side.next2 = pairCols(s)
    side.holdUsed = false // the slot re-arms with the new pair
    side.phase = 'spawn'
    side.phaseT = SPAWN_TICKS
    side.plan = null
    side.moveT = 0
    emit(s, { t: 'spawn', side: side === s.p ? 'p' : 'c' })
    if (s.demo && side.chain >= 4) {
        // the waterfall is done — let the well empty and loop the attract
        let blobs = 0
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (side.grid[r][c]) blobs++
        if (blobs <= 2) s.end = 'demo'
    }
}

// ---- the hash ---------------------------------------------------------------
export function stateHash(s) {
    let h = 0x811c9dc5
    const put = (n) => { h ^= n & 0xff; h = Math.imul(h, 0x01000193); h ^= (n >>> 8) & 0xff; h = Math.imul(h, 0x01000193) }
    put(s.tick); put(s.seed)
    put(s.end === 'topout' ? 1 : s.end === 'demo' ? 2 : 0)
    put(s.winner === 'p' ? 1 : s.winner === 'c' ? 2 : 0)
    for (const side of [s.p, s.c]) {
        put(side.score); put(side.chain); put(side.bestChain)
        put(side.incoming); put(side.sent)
        put(side.phase === 'spawn' ? 1 : side.phase === 'fall' ? 2 : side.phase === 'land' ? 3 : side.phase === 'pop' ? 4 : side.phase === 'settle' ? 5 : 6)
        put(side.phaseT)
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) put(side.grid[r][c])
        if (side.pair) { put(side.pair.r); put(side.pair.c); put(side.pair.rot); put(side.pair.cols[0]); put(side.pair.cols[1]) } else put(-1)
        put(side.next[0]); put(side.next[1])
        put(side.next2[0]); put(side.next2[1])
        put(side.hold ? side.hold[0] : -1); put(side.hold ? side.hold[1] : -1)
        put(side.holdUsed ? 1 : 0)
    }
    return h >>> 0
}
