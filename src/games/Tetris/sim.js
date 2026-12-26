// TETRIS (NES, 1989) — the pure simulation. Zero Math.random, zero DOM:
// (state, input) -> state, so scripts/tetrischeck.mjs can audit the gravity
// table, DAS, soft-drop cadence, the scoring ledger and the line-clear rules
// in plain Node, tick-for-tick, with the SAME code the renderer runs.
//
// Fidelity contract (issues #208, #228):
//   NTSC A-Type gravity, the full KNOWN table (frames/row):
//   L0-9: 48,43,38,33,28,23,18,13,8,6
//   L10-12: 5    L13-15: 4    L16-18: 3    L19-28: 2    L29+: 1
//   DAS 16/6 (16-frame initial delay, every 6 frames after). Soft drop = one
//   row every 2 frames while held. No hard drop, no hold, no ghost, no kicks.
//   Line clear: the NES flashes the full rows BEFORE anything shifts — the
//   board freezes for the 17-20f clear window (five-step flash, #11482), the
//   score and the next piece wait for the shift, and the ARE (10-18f by lock
//   height) breathes before the next piece enters.
//   Scoring 40/100/300/1200 x (level+1), capped at 999,999. There is NO level
//   cap — the counter keeps going past 29. Starting above L0, the FIRST
//   level-up is delayed to min(start*10+10, max(100, start*10-50)) lines;
//   after that it comes every 10. The piece locks on the first downward
//   attempt that fails (the NES has zero lock delay). Top-out = a spawn that
//   collides.
//   Pieces: 16-bit Galois LFSR (x^16+x^14+x^13+x^11+1, period 65535),
//   piece = state % 7 (this keeps the NES's documented modulo bias). A piece
//   equal to the previous one is rerolled once — repeats are rarer, not banned.
//   B-TYPE (#4265): fixed 25 lines, LEVEL pinned for the whole game, HEIGHT
//   rows of LFSR rubble under the well, clear bonus LEVELx1000+HEIGHTx1000.
//   Every A-path (no opts) is byte-identical to the pre-B simulation.

export const COLS = 10
export const ROWS = 20
export const FIXED_DT = 1000 / 60
// Full NES NTSC gravity table, L0..L28 (frames/row). L29 and above hold at 1.
export const GRAVITY = [48, 43, 38, 33, 28, 23, 18, 13, 8, 6,
    5, 5, 5, 4, 4, 4, 3, 3, 3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2]
export const DAS_DELAY = 16
export const DAS_REPEAT = 6
export const SOFT_FRAMES = 2
// #11482 stage 2 — the cart's ARE (entry delay) and line-clear delay frame
// data (the NES Tetris frame data quoted by StrategyWiki/harddrop/Tetris-Wiki:
// "ARE is 10~18 frames depending on the height at which the piece locked;
// pieces that lock in the bottom two rows are followed by 10 frames of entry
// delay, and each group of 4 rows above that has an entry delay 2 frames
// longer than the last; line clear delay is an additional 17~20 frames
// depending on the frame that the piece locks; the animation has 5 steps that
// advance when the global frame counter modulo 4 equals 0"). The well holds no
// live piece between the lock and the next spawn — the cart breathes, and the
// DAS charge carries through both windows.
export const CLEAR_STEPS = 5
export const CLEAR_STEP_FRAMES = 4
// ARE by lock height: the piece's lowest locked row. Bottom two rows 10f,
// +2 per four-row group above, topping out at 18 (the pinned 10-18 range).
export function entryDelay(lockRow) {
    if (lockRow >= ROWS - 2) return 10
    return Math.min(18, 10 + 2 * Math.ceil((ROWS - 2 - lockRow) / 4))
}
// The clear window: D = 20 - (lockTick % 4) frames — 17..20, and the window
// (lockTick, lockTick+D] always ends on a frame-counter multiple of 4, so the
// five-step flash (a step per %4==0 frame) lands its last step on the shift.
export function clearDelayFrames(lockTick) {
    return CLEAR_STEPS * CLEAR_STEP_FRAMES - (lockTick % CLEAR_STEP_FRAMES)
}
export const SCORE_LINES = [0, 40, 100, 300, 1200]
export const SCORE_CAP = 999999
export const PIECE_NAMES = ['L', 'J', 'O', 'S', 'Z', 'I', 'T']

// #9489 — the cartridge's TOP SCORE table: top three, six-letter names. Pure
// merge so tetrischeck can pin it without a browser: new entries (score > 0)
// join the board, the best three survive, highest first. The cart erases this
// on power-off; we persist it in localStorage — a deliberate web deviation
// (README). Returns a fresh array; never mutates the input.
export function mergeTop3(list, name, score) {
    const out = [...(list || [])].filter((e) => e && e.score > 0)
    if (score > 0) out.push({ name: String(name || 'AAA').slice(0, 6), score })
    return out.sort((a, b) => b.score - a.score).slice(0, 3)
}

// ---- B-TYPE (the NES cartridge's fixed-lines game, issue #4265) ----
// Official 1989 manual (Nintendo, transcribed at world-of-nintendo.com):
//   "game B where you play for the highest score at the 25th line… the
//    object of this game is to complete 25 lines"
//   "Game B differs from game A in that the level of the game does not change."
//   "LINES Shows the remaining number of lines (decreases from 25)."
//   "Once you have dropped 25 lines, you get a bonus score added to your
//    real score. Clear score = real score + LEVEL No. x 1000 + HEIGHT x 1000."
// HEIGHT 0-5 is "the height of the random blocks"; the manual names the
// control but not the row counts — the table below is the StrategyWiki NES
// page's (0,3,5,8,10,12), flagged as ours in the README's honest-deviations
// list. The hole pattern inside those rows is manual-unspecified ("random
// blocks"): we lay rubble with two random-open columns per row, drawn from
// the game's own LFSR so a seed replays its garbage byte-for-byte.
export const B_TARGET = 25
export const HEIGHT_ROWS = [0, 3, 5, 8, 10, 12]
export const GARBO = 9 // board id for B-TYPE rubble — neutral grey in art.js

function shapeSet(box, cells) {
    const n = box
    const rots = [cells]
    const count = box === 2 ? 1 : box === 4 ? 2 : 4
    for (let k = 1; k < count; k++) {
        rots.push(rots[k - 1].map(([r, c]) => [c, n - 1 - r]))
    }
    return rots
}

// Shapes in PIECE_NAMES order. Boxes: L/J/S/Z/T in a 3x3, O in a 2x2, I in a 4x4.
export const SHAPES = [
    shapeSet(3, [[0, 0], [1, 0], [2, 0], [2, 1]]),          // L
    shapeSet(3, [[0, 2], [1, 2], [2, 1], [2, 2]]),          // J
    shapeSet(2, [[0, 0], [0, 1], [1, 0], [1, 1]]),          // O
    shapeSet(3, [[0, 1], [0, 2], [1, 0], [1, 1]]),          // S
    shapeSet(3, [[0, 0], [0, 1], [1, 1], [1, 2]]),          // Z
    shapeSet(4, [[1, 0], [1, 1], [1, 2], [1, 3]]),          // I
    shapeSet(3, [[0, 1], [1, 0], [1, 1], [1, 2]]),          // T
]
export const SPAWN_X = 3
export const SPAWN_Y = 0

export function gravityFrames(level) {
    const L = level | 0
    if (L < 0) return GRAVITY[0]
    if (L < GRAVITY.length) return GRAVITY[L]
    return 1  // L29+ holds at 1 frame/row (the NES floor)
}

// NES level curve. L0: a level every 10 lines. Starting above L0, the FIRST
// level-up is delayed to min(start*10+10, max(100, start*10-50)) lines, then
// every 10. No cap — the counter keeps going past 29.
export function levelFromLines(start, lines) {
    const firstUp = start > 0 ? Math.min(start * 10 + 10, Math.max(100, start * 10 - 50)) : 10
    if (lines < firstUp) return start
    return start + Math.floor((lines - firstUp) / 10) + 1
}

// 16-bit Galois LFSR, taps x^16+x^14+x^13+x^11+1 -> 0xB400, period 65535.
export function lfsr16(r) {
    const fb = r & 1
    r >>= 1
    if (fb) r ^= 0xB400
    return r & 0xFFFF
}

export function newGame(startLevel = 0, seed = 1, opts = {}) {
    let s = {
        board: new Uint8Array(ROWS * COLS),
        cur: null, next: 0,
        rng: 0, last1: -1,
        level: Math.max(0, startLevel | 0),
        startLevel: Math.max(0, startLevel | 0),
        lines: 0, score: 0,
        g: 0, dasDir: 0, dasF: 0, softF: 0,
        clearing: null,
        entry: null,
        prevRot: false,
        prevRotCcw: false,
        over: false,
        tick: 0,
        locks: 0,
        events: [],
        seed: seed >>> 0 || 0x9e37,
        // #4265 B-TYPE: 'A' unless opted in — every A-path stays byte-identical.
        mode: opts.mode === 'B' ? 'B' : 'A',
        height: Math.max(0, Math.min(5, opts.height | 0)),
        complete: false,
    }
    s.rng = (s.seed & 0xFFFF) || 0xB400
    if (s.mode === 'B') layGarbage(s)
    s.next = drawPiece(s)
    s.cur = spawn(s.next)
    s.next = drawPiece(s)
    return s
}

// The random blocks under a B-TYPE well: HEIGHT_ROWS[height] rows of rubble
// on the floor, each row pierced by two random-open columns (a starting row
// must never be a completed row). Drawn from the game's own LFSR, before the
// first piece — the same seed replays the same world.
function layGarbage(s) {
    const rows = HEIGHT_ROWS[s.height]
    for (let i = 0; i < rows; i++) {
        const r = ROWS - 1 - i
        s.rng = lfsr16(s.rng)
        const h1 = s.rng % COLS
        s.rng = lfsr16(s.rng)
        const h2 = (h1 + 1 + (s.rng % (COLS - 1))) % COLS // the second hole, a different column
        for (let c = 0; c < COLS; c++) s.board[r * COLS + c] = GARBO
        s.board[r * COLS + h1] = 0
        s.board[r * COLS + h2] = 0
    }
}

export function drawPiece(s) {
    s.rng = lfsr16(s.rng)
    let p = s.rng % 7
    if (p === s.last1) {  // a piece equal to the previous one: reroll once
        s.rng = lfsr16(s.rng)
        p = s.rng % 7
    }
    s.last1 = p
    return p
}

export function spawn(type) {
    return { type, rot: 0, x: SPAWN_X, y: SPAWN_Y }
}

export function cellsOf(type, rot, x, y) {
    return SHAPES[type][rot % SHAPES[type].length].map(([r, c]) => [y + r, x + c])
}

export function fits(s, type, rot, x, y) {
    for (const [r, c] of cellsOf(type, rot, x, y)) {
        if (c < 0 || c >= COLS || r >= ROWS) return false
        if (r >= 0 && s.board[r * COLS + c]) return false
    }
    return true
}

function lockPiece(s) {
    const { type, rot, x, y } = s.cur
    const cells = cellsOf(type, rot, x, y)
    for (const [r, c] of cells) {
        if (r >= 0 && r < ROWS && c >= 0 && c < COLS) s.board[r * COLS + c] = type + 1
    }
    s.locks++
    s.events.push({ t: 'lock', piece: PIECE_NAMES[type], cells })
    // #11482 stage 2: the piece is gone the tick it locks — the well holds no
    // live piece until the next spawns. The cart breathes between pieces (ARE);
    // ours was metronome-exact. The low row owns the entry delay.
    s.cur = null
    let lowRow = -1
    for (const [r] of cells) if (r > lowRow) lowRow = r
    const full = []
    for (let r = 0; r < ROWS; r++) {
        let done = true
        for (let c = 0; c < COLS; c++) if (!s.board[r * COLS + c]) { done = false; break }
        if (done) full.push(r)
    }
    const n = full.length
    if (n > 0) {
        // The NES flashes the full rows before anything moves: the board
        // freezes for the 17-20f clear window (five steps on the frame
        // counter), the score waits, the next piece does not even spawn until
        // the shift lands. `clearing` owns that window (issue #214); the ARE
        // then breathes before the entry (#11482 stage 2).
        s.clearing = { rows: full, t: clearDelayFrames(s.tick), n, before: s.level, lockRow: lowRow, step: 0 }
        s.events.push({ t: 'clear', n, rows: full })
        return
    }
    s.entry = { t: entryDelay(lowRow), lockRow: lowRow }
}

// The spawn-on-delay-end law (#11482 stage 2): the next piece enters exactly
// when the entry delay ends — never early, never late — and the DAS charge
// that carried through the window is already hot.
function enterPiece(s) {
    s.entry = null
    s.cur = spawn(s.next)
    s.next = drawPiece(s)
    s.g = 0
    s.softF = 0
    if (!fits(s, s.cur.type, s.cur.rot, s.cur.x, s.cur.y)) {
        s.over = true
        s.events.push({ t: 'over' })
    }
}

// The DAS bookkeeping with no piece to act on (#11482 stage 2): during the
// clear and ARE windows the charge CARRIES — a held direction keeps charging,
// a fresh press re-aims (its immediate step is lost, there is nothing to
// step), a release resets — and the moment the piece enters, the repeat
// cadence continues from the carried charge. The harddrop ARE page: inputs
// made during the window are "processed in the moment ARE finishes".
function carryDas(s, input) {
    const left = !!input.left, right = !!input.right
    const dir = left && !right ? -1 : right && !left ? 1 : 0
    if (dir !== 0 && dir !== s.dasDir) {
        s.dasDir = dir
        s.dasF = 0
    } else if (dir !== 0) {
        s.dasF++
    } else {
        s.dasDir = 0
        s.dasF = 0
    }
}

function finishClear(s) {
    const { rows, n, before, lockRow } = s.clearing
    s.clearing = null
    for (const r of rows) {
        for (let rr = r; rr > 0; rr--) s.board.copyWithin(rr * COLS, (rr - 1) * COLS, rr * COLS)
        s.board.fill(0, 0, COLS)
    }
    s.score = Math.min(SCORE_CAP, s.score + SCORE_LINES[n] * (before + 1))
    s.lines += n
    // B-TYPE: the level never changes (manual, verbatim) — the gravity you
    // selected is the gravity you play. A-TYPE runs the pinned curve.
    s.level = s.mode === 'B' ? s.startLevel : levelFromLines(s.startLevel, s.lines)
    s.events.push({ t: 'cleared', n, rows, gained: SCORE_LINES[n] * (before + 1) })
    if (s.level > before) s.events.push({ t: 'level', level: s.level })
    if (s.mode === 'B' && s.lines >= B_TARGET) {
        // The 25th line ends the game and pays the clear bonus
        // (real + LEVEL x 1000 + HEIGHT x 1000, capped like every score).
        // High-speed heart levels (#9489): the manual's LEVEL No. is the
        // -10-corrected one — LEVEL 15 plays the bonus as LEVEL 5.
        const bonus = Math.min(SCORE_CAP - s.score, ((s.startLevel >= 10 ? s.startLevel - 10 : s.startLevel) + s.height) * 1000)
        s.score = Math.min(SCORE_CAP, s.score + bonus)
        s.complete = true
        s.over = true
        s.events.push({ t: 'complete', bonus })
        return
    }
    // #11482 stage 2: the shift landed — the cart still breathes before the
    // next piece enters (the line-clear delay was the ADDITIONAL window; the
    // ARE by lock height follows it, then the spawn-on-delay-end law).
    s.entry = { t: entryDelay(lockRow), lockRow }
}

function tryMove(s, dx) {
    if (fits(s, s.cur.type, s.cur.rot, s.cur.x + dx, s.cur.y)) {
        s.cur.x += dx
        s.events.push({ t: 'move', dx })
        return true
    }
    return false
}

// The cart's two rotate buttons (#11468 scout): A turns clockwise, B turns
// counter-clockwise — the right-handed Nintendo Rotation System runs both
// ways. dir is +1/-1; the no-kicks law is the same in both directions: a turn
// that does not fit is refused whole, never nudged.
function tryRotate(s, dir = 1) {
    const n = SHAPES[s.cur.type].length
    const nr = (s.cur.rot + dir + n) % n
    if (nr === s.cur.rot) return false
    if (fits(s, s.cur.type, nr, s.cur.x, s.cur.y)) {
        s.cur.rot = nr
        s.events.push({ t: 'rot', rot: nr })
        return true
    }
    return false
}

function tryDown(s) {
    if (fits(s, s.cur.type, s.cur.rot, s.cur.x, s.cur.y + 1)) {
        s.cur.y++
        return true
    }
    return false
}

export function step(s, input = {}) {
    if (s.over) return s
    s.tick++
    if (s.clearing) {
        // The clear window: the board is frozen, the five-step flash advances
        // on the global frame counter, and the DAS charge carries (#11482).
        // The shift (with the score) lands after the flash; the ARE breathes
        // before the next piece enters.
        carryDas(s, input)
        if (s.tick % CLEAR_STEP_FRAMES === 0) s.clearing.step = Math.min(CLEAR_STEPS, s.clearing.step + 1)
        if (--s.clearing.t <= 0) finishClear(s)
        return s
    }
    if (s.entry) {
        // The ARE window (#11482 stage 2): no live piece; the held direction's
        // charge carries through to the spawn.
        carryDas(s, input)
        if (--s.entry.t <= 0) enterPiece(s)
        return s
    }
    const left = !!input.left, right = !!input.right, down = !!input.down
    const rot = !!input.rot
    const rotccw = !!input.rotccw

    const dir = left && !right ? -1 : right && !left ? 1 : 0
    if (dir !== 0 && dir !== s.dasDir) {
        tryMove(s, dir)
        s.dasDir = dir
        s.dasF = 0
    } else if (dir !== 0) {
        s.dasF++
        if (s.dasF >= DAS_DELAY && (s.dasF - DAS_DELAY) % DAS_REPEAT === 0) tryMove(s, dir)
    } else {
        s.dasDir = 0
        s.dasF = 0
    }

    if (rot && !s.prevRot) tryRotate(s, 1)
    s.prevRot = rot
    // B's edge is its own (#11468): one press, one counter-clockwise turn,
    // exactly like A's edge clockwise — holding either button never repeats.
    if (rotccw && !s.prevRotCcw) tryRotate(s, -1)
    s.prevRotCcw = rotccw

    if (down) {
        s.softF++
        if (s.softF >= SOFT_FRAMES) {
            s.softF = 0
            if (!tryDown(s)) lockPiece(s)
            else s.g = 0
        }
    } else {
        s.softF = 0
    }

    s.g++
    // #11482 stage 2: the tick a piece locks ends its piece logic — the soft
    // drop above may have locked it already (the well holds no piece until the
    // ARE ends), so gravity only fires on a live well.
    if (s.cur && s.g >= gravityFrames(s.level)) {
        s.g = 0
        if (!tryDown(s)) lockPiece(s)
    }
    return s
}

export function idx(r, c) { return r * COLS + c }

// Is the live piece resting on the floor or the stack (no room one row down)?
// The shell uses the false->true edge for a landing tick. No live piece (the
// lock-to-spawn window, #11482) is never resting.
export function resting(s) {
    if (!s.cur) return false
    return !fits(s, s.cur.type, s.cur.rot, s.cur.x, s.cur.y + 1)
}

// The HUD's LINES figure. B-TYPE counts the way the cartridge prints it —
// "the remaining number of lines (decreases from 25)" — while A-TYPE shows
// lines completed.
export function linesRemain(s) {
    return s.mode === 'B' ? Math.max(0, B_TARGET - s.lines) : s.lines
}

export function stateHash(s) {
    let h = 0x811c9dc5
    const mix = (v) => { h ^= v & 0xFF; h = Math.imul(h, 0x01000193) >>> 0 }
    for (let i = 0; i < s.board.length; i++) mix(s.board[i])
    // #11482 stage 2: between the lock and the spawn the well holds no live
    // piece — the hash mixes a sentinel instead of a null deref.
    if (s.cur) { mix(s.cur.type); mix(s.cur.rot); mix(s.cur.x + 32); mix(s.cur.y + 32) } else mix(0xEE)
    mix(s.next); mix(s.level); mix(s.lines)
    mix(s.score & 0xFF); mix(s.score >>> 8); mix(s.score >>> 16)
    mix(s.over ? 1 : 0)
    // #4265: mixed only under B so every A-run hash keeps its pinned bytes.
    if (s.mode === 'B') { mix(0x42); mix(s.height); mix(s.complete ? 1 : 0) }
    return h >>> 0
}
