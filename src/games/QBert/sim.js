// Q*BERT — the pure simulation. Zero DOM, zero Math.random: the board is the
// 1982 Gottlieb pyramid (rows 1-6 plus the 4/3 skirt = 28 cubes), hops are
// diagonal-only, every landing flips the cube top. Coily drops after the 9th
// flip and hops at you; discs ride you to the top and lure a nearby snake off
// the edge; red balls ricochet the edges; Ugg/Wrongway run rows from round 2;
// Sam & Slick revert cubes from round 3. `npm run qbertcheck` audits all of
// it against THIS file — the tab runs the same step() the harness proves.

export const FIXED_DT = 1000 / 60
export const W = 256
export const H = 224
export const ROWS = [1, 2, 3, 4, 5, 6, 4, 3]
export const N_CUBES = 28
export const TOP_Y = 56
export const TILE_W = 30
export const TILE_H = 15
export const CUBE_H = 10
export const HOP_TICKS = 12
export const DEATH_TICKS = 78
export const FIRST_SNAKE_FLIPS = 9
// Coily's cabinet entrance: he drops in as a purple ball that bounces randomly
// down the pyramid (the red ball's own pace), hatches at the bottom row of the
// triangle, and only then hops at you. The ball is lethal on contact, like the
// cabinet's, and a disc ride lures it off the edge like the snake it becomes.
export const COILY_HATCH_ROW = 5
export const COILY_BALL_TICKS = 20
export const SINGLE = 25
export const ROUNDTRIP = 50
export const HELI = 100
export const LURE = 500
export const CLEAR_BONUS = 1000
export const CYCLE = 5
export const ONE_UP_AT = 10000
export const MAX_LIVES = 9
// The original only chains the 25/50/100 ledger when consecutive hops land
// within a short window (~1s). A hop landing later than this resets the up-chain
// so a slow climb scores singles instead of building to the heli-jump 100.
export const CHAIN_WINDOW = 60

// ---- the bonus-stage green-field (#6941) ----
// After every BONUS_EVERY-th cleared round the pyramid gives way to a flat
// green field: Q*BERT hops diagonal-only between cells (his pinned law) and
// collects the creatures waiting on the parity class his entry can reach —
// a diagonal hop never changes (r+c)'s parity, so same-parity cells are
// exactly the reachable ones. No hazards on the field: it is the breath
// between pyramids, scored purely on what you gather. The every-3rd-round
// cadence is a NAMED HOMAGE: the arcade's exact bonus table is not in the
// repo's materials, and the README says so (the RANGE-knob pattern).
export const BONUS_EVERY = 3
export const BONUS_ROWS = 4
export const BONUS_COLS = 7
export const BONUS_ENTRY = { r: 0, c: 3 }
export const BONUS_TILE = 30
export const BONUS_HOP_TICKS = 10 // the field's hops are a touch quicker than the pyramid's 12
export const BONUS_VALUES = [100, 200, 300, 400, 500, 600, 700, 800, 900]
export const BONUS_FIELD = {
    x: W / 2 - (BONUS_COLS * BONUS_TILE) / 2,
    y: 52,
    w: BONUS_COLS * BONUS_TILE,
    h: BONUS_ROWS * BONUS_TILE,
}
// a cell's floor point: where Q*BERT's feet (and a creature's) rest
export const bonusXY = (r, c) => ({
    x: BONUS_FIELD.x + TILE_W / 2 + c * TILE_W,
    y: BONUS_FIELD.y + 16 + r * TILE_W,
})
const BONUS_DIR = { ul: [-1, -1], ur: [-1, 1], dl: [1, -1], dr: [1, 1] }

export const id = (r, c) => r * 8 + c
export const rowOf = (i) => i >> 3
export const colOf = (i) => i & 7
export const valid = (r, c) => r >= 0 && r < ROWS.length && c >= 0 && c < ROWS[r]
export const CUBES = []
for (let r = 0; r < ROWS.length; r++) for (let c = 0; c < ROWS[r]; c++) CUBES.push(id(r, c))

export function cubeXY(r, c) {
    return { x: W / 2 + (c - (ROWS[r] - 1) / 2) * TILE_W, y: TOP_Y + r * TILE_H }
}

// The tunnel mouths at the pyramid's bottom corners (art.js paints the arches
// to exactly these spans; qbertcheck pins them). Ugg emerges from the left
// mouth and enters the right one; Wrongway the reverse; Slick slides in from
// the right mouth and exits the bottom-left into the left one. The inner
// edges sit flush against the widest row's edges (53-15=38 and 203+15=218).
export const TUNNEL = {
    left: { x0: 12, x1: 38, y0: 104, y1: 174 },
    right: { x0: 218, x1: 244, y0: 104, y1: 144 },
}
export const tunnelCx = (t) => (t.x0 + t.x1) / 2

export function neighbors(i) {
    const r = rowOf(i), c = colOf(i)
    const out = []
    if (valid(r - 1, c - 1)) out.push(id(r - 1, c - 1))
    if (valid(r - 1, c)) out.push(id(r - 1, c))
    if (valid(r + 1, c)) out.push(id(r + 1, c))
    if (valid(r + 1, c + 1)) out.push(id(r + 1, c + 1))
    return out
}

export function edgeDist(a, b) {
    if (a === b) return 0
    let frontier = new Set([a]), seen = new Set([a]), d = 0
    while (frontier.size && d < 12) {
        d++
        const next = new Set()
        for (const n of frontier) for (const m of neighbors(n)) {
            if (m === b) return d
            if (!seen.has(m)) { seen.add(m); next.add(m) }
        }
        frontier = next
    }
    return 99
}

function makeRng(seed) {
    let s = (seed >>> 0) || 0x9e3779b9
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296 }
}

const flipTarget = (gs) => gs.mode === 1 ? 1 : 0

export function neededCubes(gs) {
    if (gs.mode === 1) return CUBES.filter((i) => gs.colors[i] !== 1)
    const count = new Array(CYCLE).fill(0)
    for (const i of CUBES) count[gs.colors[i]]++
    let best = 0
    for (let k = 1; k < CYCLE; k++) if (count[k] > count[best]) best = k
    return CUBES.filter((i) => gs.colors[i] !== best)
}

export function makeGame({ seed = 7, level = 1, lives = 3 } = {}) {
    const gs = {
        seed: seed >>> 0, rng: makeRng(seed ^ (level * 2654435761)),
        level, mode: level === 1 ? 1 : 2,
        // Hot-seat 2P (alternating turns): each player keeps their own score,
        // total (the 10,000 1-up ledger) and lives. Only the ACTIVE player's
        // bird is on the board; when that player runs out of lives the turn
        // passes to the other (a fresh pyramid), and only when BOTH are out
        // does the game end. 1P is just "player 1 never runs out first".
        players: [ { score: 0, total: 0, lives }, { score: 0, total: 0, lives } ],
        active: 0,
        colors: new Array(64).fill(0),
        player: { r: 0, c: 0, hop: null, ride: null, dying: 0, invuln: 0, upChain: 0, lastCube: -1, prevCube: -1, facing: 1, lastLandDown: false, lastDir: null },
        snakes: [], balls: [], runners: [], slicks: [],
        discs: [
            { x: -40, y: 34, v: 0.85, off: 0 },
            { x: W + 40, y: 26, v: -0.85, off: 250 },
        ],
        ballTimer: 170, runnerTimer: 380, slickTimer: 520,
        nextSnakeAt: FIRST_SNAKE_FLIPS,
        flips: 0, snakesWanted: 1, pending: null, phase: 'play', phaseT: 0, bonus: null,
        tick: 0, lastLandTick: -1, end: null, balloon: null, events: [],
    }
    resetRound(gs)
    return gs
}

function resetRound(gs) {
    gs.mode = gs.level === 1 ? 1 : 2
    gs.colors.fill(0)
    if (gs.mode === 2) for (const i of CUBES) gs.colors[i] = Math.floor(gs.rng() * CYCLE)
    gs.snakes = []
    gs.balls = []
    gs.runners = []
    gs.slicks = []
    gs.flips = 0
    gs.nextSnakeAt = FIRST_SNAKE_FLIPS
    gs.snakesWanted = Math.min(1 + Math.floor((gs.level - 1) / 2), 3)
    gs.ballTimer = Math.max(120, 200 - gs.level * 10)
    gs.runnerTimer = gs.level >= 2 ? 300 : 1e9
    gs.slickTimer = gs.level >= 3 ? 420 : 1e9
    gs.player.r = 0; gs.player.c = 0
    gs.player.hop = null; gs.player.ride = null; gs.player.dying = 0
    gs.player.invuln = 40; gs.player.upChain = 0; gs.player.lastCube = -1; gs.player.prevCube = -1; gs.player.facing = 1; gs.player.lastLandDown = false; gs.player.lastDir = null
    gs.colors[id(0, 0)] = flipTarget(gs)
    gs.lastLandTick = -1
    gs.pending = null; gs.phase = 'play'; gs.phaseT = 0; gs.bonus = null
}

const px = (gs) => cubeXY(gs.player.r, gs.player.c)
const ap = (gs) => gs.players[gs.active]

function kill(gs, cause) {
    const p = gs.player
    if (p.invuln > 0 || p.dying || gs.end) return false
    p.dying = DEATH_TICKS
    ap(gs).lives--
    gs.balloon = '@!#?@!'
    gs.events.push({ t: 'death', cause, x: px(gs).x, y: px(gs).y, player: gs.active })
    return true
}

function hopTo(gs, tr, tc) {
    const p = gs.player
    const from = px(gs)
    const to = cubeXY(tr, tc)
    p.facing = to.x > from.x ? 1 : to.x < from.x ? -1 : p.facing
    p.prevCube = p.lastCube
    p.lastCube = id(p.r, p.c)
    p.hop = { fr: p.r, fc: p.c, tr, tc, t: 0, x0: from.x, y0: from.y }
    gs.events.push({ t: 'hop' })
}

function land(gs, tr, tc, up) {
    const p = gs.player
    const fromR = p.r
    p.r = tr; p.c = tc
    p.lastLandDown = tr > fromR
    const cube = id(tr, tc)
    const to = cubeXY(tr, tc)
    gs.events.push({ t: 'land', cube, x: to.x, y: to.y })
    if (up) {
        if (gs.lastLandTick >= 0 && gs.tick - gs.lastLandTick > CHAIN_WINDOW) p.upChain = 0
        p.upChain++
    } else p.upChain = 0
    let pts = 0
    if (up && p.prevCube === cube) pts = ROUNDTRIP
    else if (up && p.upChain >= 2) pts = HELI
    else pts = SINGLE
    addScore(gs, pts)
    gs.events.push({ t: 'points', pts, cube, x: to.x, y: to.y })
    gs.lastLandTick = gs.tick
    flipCube(gs, cube)
    checkSnakeContact(gs)
    checkClear(gs)
}

function addScore(gs, n) {
    const p = ap(gs)
    const before = Math.floor(p.total / ONE_UP_AT)
    p.score = Math.min(999999, p.score + n)
    p.total = p.score
    const after = Math.floor(p.total / ONE_UP_AT)
    if (after > before && p.lives < MAX_LIVES) {
        p.lives = Math.min(MAX_LIVES, p.lives + (after - before))
        gs.events.push({ t: 'oneup', lives: p.lives, score: p.score, player: gs.active })
    }
}

function flipCube(gs, cube) {
    if (gs.mode === 1) {
        if (gs.colors[cube] !== 1) { gs.colors[cube] = 1; gs.flips++ }
    } else {
        gs.colors[cube] = (gs.colors[cube] + 1) % CYCLE
        gs.flips++
    }
    if (gs.flips >= gs.nextSnakeAt && gs.snakes.length < gs.snakesWanted) {
        spawnSnake(gs)
        gs.nextSnakeAt = gs.flips + FIRST_SNAKE_FLIPS
    }
}

function spawnSnake(gs) {
    gs.snakes.push({ r: 0, c: 0, enter: 14, dropT: COILY_BALL_TICKS, x: cubeXY(0, 0).x, y: cubeXY(0, 0).y, ball: true })
    gs.events.push({ t: 'snakespawn' })
}

const dropInterval = (gs) => Math.max(42, 92 - gs.level * 5)

function checkSnakeContact(gs) {
    const p = gs.player
    const pc = id(p.r, p.c)
    for (const s of gs.snakes) if (id(s.r, s.c) === pc) kill(gs, 'snake')
}

function checkClear(gs) {
    if (gs.end || gs.pending) return
    if (neededCubes(gs).length === 0) {
        gs.pending = { t: 100 }
        addScore(gs, CLEAR_BONUS)
        gs.events.push({ t: 'clear', bonus: CLEAR_BONUS, level: gs.level })
    }
}

// ---- the bonus-stage green-field (#6941) ----
// The field opens when a cleared round's number is a multiple of BONUS_EVERY:
// nine creatures (100..900, sum 4500) seeded onto the parity cells Q*BERT can
// reach from the entry, none of them hazards, all of them collected by
// landing on them. Clearing the field rolls the pyramid on (level++, a fresh
// board) — the bonus is a detour, never a dead end.
function setupBonus(gs) {
    gs.phase = 'bonus'
    gs.phaseT = 0
    gs.pending = null
    const parity = (BONUS_ENTRY.r + BONUS_ENTRY.c) % 2
    const cells = []
    for (let r = 0; r < BONUS_ROWS; r++)
        for (let c = 0; c < BONUS_COLS; c++)
            if ((r + c) % 2 === parity && !(r === BONUS_ENTRY.r && c === BONUS_ENTRY.c)) cells.push({ r, c })
    // the seeded shuffle runs on gs.rng — the same deterministic stream the
    // pyramid uses, so a filed seed replays the exact field (#737)
    for (let i = cells.length - 1; i > 0; i--) {
        const j = Math.floor(gs.rng() * (i + 1))
        const tmp = cells[i]; cells[i] = cells[j]; cells[j] = tmp
    }
    const creatures = cells.slice(0, BONUS_VALUES.length).map((cell, i) => ({ r: cell.r, c: cell.c, value: BONUS_VALUES[i], got: false }))
    gs.bonus = { creatures, taken: 0, total: BONUS_VALUES.reduce((a, b) => a + b, 0) }
    const p = gs.player
    p.hop = null; p.ride = null; p.dying = 0; p.invuln = 0
    p.r = BONUS_ENTRY.r; p.c = BONUS_ENTRY.c
    p.upChain = 0; p.lastLandDown = false; p.lastDir = null; p.facing = 1
    gs.snakes = []; gs.balls = []; gs.runners = []; gs.slicks = []
    gs.lastLandTick = -1
    gs.events.push({ t: 'bonusstart', level: gs.level, total: gs.bonus.total })
}

function stepBonus(gs, input, freshPress) {
    const p = gs.player
    if (gs.pending) {
        gs.pending.t--
        if (gs.pending.t <= 0) {
            // the field is done: roll the pyramid on, fresh board, next round
            gs.bonus = null
            gs.level++
            resetRound(gs)
        }
        return gs
    }
    if (p.hop) {
        p.hop.t++
        p.hop.k = p.hop.t / BONUS_HOP_TICKS
        if (p.hop.t >= BONUS_HOP_TICKS) {
            const h = p.hop
            p.hop = null
            p.r = h.tr; p.c = h.tc
            p.lastLandDown = h.tr > h.fr
            gs.lastLandTick = gs.tick
            landBonus(gs)
        }
        return gs
    }
    const dk = dirKeyOf(input)
    if (dk) {
        const [dr, dc] = BONUS_DIR[dk]
        const tr = p.r + dr, tc = p.c + dc
        if (tr < 0 || tr >= BONUS_ROWS || tc < 0 || tc >= BONUS_COLS) {
            // off the field edge: juice-only nope (never a fall — the field
            // has no bottom), and only on the press edge so a held direction
            // does not machine-gun the honk
            if (freshPress) {
                const at = bonusXY(p.r, p.c)
                gs.events.push({ t: 'nope', x: at.x, y: at.y })
            }
        } else {
            p.facing = dc > 0 ? 1 : dc < 0 ? -1 : p.facing
            const from = bonusXY(p.r, p.c)
            p.hop = { fr: p.r, fc: p.c, tr, tc, t: 0, k: 0, x0: from.x, y0: from.y }
            gs.events.push({ t: 'hop' })
        }
    }
    return gs
}

function landBonus(gs) {
    const p = gs.player
    const c = gs.bonus.creatures.find((k) => !k.got && k.r === p.r && k.c === p.c)
    if (!c) return
    c.got = true
    gs.bonus.taken++
    addScore(gs, c.value)
    const at = bonusXY(p.r, p.c)
    gs.events.push({ t: 'bonuspick', value: c.value, taken: gs.bonus.taken, x: at.x, y: at.y })
    if (gs.bonus.taken === gs.bonus.creatures.length) {
        gs.events.push({ t: 'bonusclear', bonus: gs.bonus.total })
        gs.pending = { t: 120 }
    }
}

// The cabinet's 4-way stick can only ever register diagonals, so a SINGLE
// arrow names one diagonal too — exactly what the mobile pad dispatches, one
// arrow per press (#1196: pairs alone left the pad dead). Rotation: up ->
// up-left, right -> up-right, left -> down-left, down -> down-right. An
// explicit arrow pair still names its exact diagonal and outranks singles.
export function padDiagonals(up, dn, lf, rt) {
    if (up && lf) return { ul: true }
    if (up && rt) return { ur: true }
    if (dn && lf) return { dl: true }
    if (dn && rt) return { dr: true }
    if (up) return { ul: true }
    if (rt) return { ur: true }
    if (lf) return { dl: true }
    if (dn) return { dr: true }
    return {}
}

const wantOf = (input) =>
    input.ul ? [-1, -1] : input.ur ? [-1, 0] : input.dl ? [1, 0] : input.dr ? [1, 1] : null

const dirKeyOf = (input) => (input.ul ? 'ul' : input.ur ? 'ur' : input.dl ? 'dl' : input.dr ? 'dr' : null)

// The discs a hop from the apex can board pass within this x-distance of the
// board centre line (qbertcheck pins the boarding outcome, #3145 keeps it honest).
const DISC_BOARD = 22

// Ugg & Wrongway gravity (#13097 scout r2): the arcade's oddballs — "their
// floors are Q*bert's walls" (Atari magazine, Antic vol.1 no.2) — so instead
// of sliding flat along the row they hop it on their own gravity. Ugg hops
// short and fast (g 0.2, v0 1.6: a 16-tick cycle, ~6px apex); Wrongway floats
// in slow high arcs (g 0.05, v0 1.0: a 40-tick cycle, ~10px apex). The x
// crossing and the row kill rule are untouched — this is the bounce the
// cabinet has, and qbertcheck pins the gravity difference plus both.
export const RUN_GRAV = { ugg: 0.2, wrongway: 0.05 }
export const RUN_HOP_V = { ugg: 1.6, wrongway: 1.0 }

export function step(gs, input = {}) {
    if (gs.end) return gs
    gs.tick++
    const p = gs.player

    // #3145 juice — press-edge tracking: the pad naming a NEW diagonal counts
    // as a press (holding it is one press, not a stream). If the world gives
    // that press no answer this tick — blocked at the apex, ignored mid-hop —
    // the sim pushes a juice-only 'nope' so the shell can honk + puff. It is
    // never hashed and never scored: the rejected press changes no rule.
    const dk = dirKeyOf(input)
    const freshPress = dk !== null && dk !== p.lastDir
    p.lastDir = dk
    let answered = !freshPress

    // the bonus field runs on its own quiet step(): no discs, no hazards, no
    // flip rule — just hops, collects, and the roll-out when the field clears
    if (gs.phase === 'bonus') return stepBonus(gs, input, freshPress)

    for (const d of gs.discs) {
        d.x += d.v
        if (d.v > 0 && d.x > W + 40) d.x = -40
        if (d.v < 0 && d.x < -40) d.x = W + 40
    }

    if (p.hop) {
        p.hop.t++
        const k = p.hop.t / HOP_TICKS
        p.hop.k = k
        if (p.hop.t >= HOP_TICKS) {
            const h = p.hop
            p.hop = null
            land(gs, h.tr, h.tc, h.tr < h.fr)
        }
        if (p.dying) return finish(gs)
    }

    if (p.ride) {
        const d = gs.discs[p.ride.d]
        p.ride.t++
        p.ride.discX = d.x
        if (p.ride.t >= 44) {
            // the original's disc drop: a RANDOM ROW across the whole pyramid
            // (the old rule only ever reached the top two rows), then a random
            // cube in that row — so the ride can deposit Q*BERT anywhere on the
            // board, which is what makes the +50 round-trip a real gamble.
            const row = Math.floor(gs.rng() * ROWS.length)
            const drop = id(row, Math.floor(gs.rng() * ROWS[row]))
            p.ride = null
            land(gs, rowOf(drop), colOf(drop), true)
        }
        if (p.dying) return finish(gs)
    }

    if (p.dying > 0) {
        p.dying--
        if (p.dying === 0) {
            gs.balloon = null
            if (ap(gs).lives <= 0) {
                const other = 1 - gs.active
                if (gs.players[other].lives > 0) {
                    // the active player is out: the OTHER takes the pyramid,
                    // fresh, keeping their own score and their own lives
                    gs.active = other
                    resetRound(gs)
                } else {
                    gs.end = 'over'; gs.events.push({ t: 'over' })
                }
            } else {
                p.r = 0; p.c = 0; p.invuln = 50
            }
        }
        return finish(gs)
    }
    if (gs.pending) {
        gs.pending.t--
        if (gs.pending.t <= 0) {
            // the homage cadence: every BONUS_EVERY-th cleared round rolls
            // into the bonus-stage green-field instead of a fresh pyramid
            if (gs.level % BONUS_EVERY === 0) setupBonus(gs)
            else {
                gs.level++
                resetRound(gs)
            }
        }
        return finish(gs)
    }
    if (p.invuln > 0) p.invuln--

    if (!p.hop && !p.ride && !p.dying) {
        const r = p.r, c = p.c
        const want = wantOf(input)
        if (want) {
            const tr = r + want[0], tc = c + want[1]
            if (valid(tr, tc)) { hopTo(gs, tr, tc); answered = true }
            else if (r === 0 && c === 0 && want[0] === -1) {
                const d = gs.discs.findIndex((x) => Math.abs(x.x - W / 2) < DISC_BOARD)
                if (d >= 0) {
                    p.ride = { d, t: 0 }
                    let lured = 0
                    for (const s of [...gs.snakes]) {
                        if (edgeDist(id(s.r, s.c), id(0, 0)) <= 2) {
                            gs.snakes.splice(gs.snakes.indexOf(s), 1)
                            gs.nextSnakeAt = gs.flips + FIRST_SNAKE_FLIPS
                            lured++
                            gs.events.push({ t: 'snakelure', x: s.x, y: s.y })
                        }
                    }
                    if (lured) addScore(gs, LURE * lured)
                    gs.events.push({ t: 'discride', d })
                    answered = true
                }
            } else {
                answered = kill(gs, 'fall')
                gs.events.push({ t: 'fall' })
            }
        }
    }
    if (!answered) gs.events.push({ t: 'nope', x: px(gs).x, y: px(gs).y })

    // snakes
    for (const s of gs.snakes) {
        if (s.enter > 0) { s.enter--; continue }
        s.dropT--
        if (s.dropT <= 0) {
            const opts = neighbors(id(s.r, s.c))
            if (p.ride) {
                if (edgeDist(id(s.r, s.c), id(0, 0)) <= 2) {
                    gs.snakes.splice(gs.snakes.indexOf(s), 1)
                    gs.nextSnakeAt = gs.flips + FIRST_SNAKE_FLIPS
                    gs.events.push({ t: 'snakelure', x: s.x, y: s.y })
                    addScore(gs, LURE)
                    continue
                }
            }
            if (s.ball) {
                // The purple ball rides its own gravity: every bounce picks one
                // of the two down-cubes at random (the red ball's 20-tick pace),
                // and the row decides everything — no phase field, so the sim's
                // own fixtures and stateHash stay byte-identical. At the bottom
                // row of the triangle it hatches and becomes the chasing snake.
                s.dropT = COILY_BALL_TICKS
                const down = opts.filter((m) => rowOf(m) === s.r + 1)
                const next = down[gs.rng() < 0.5 ? 0 : down.length - 1]
                if (next >= 0) {
                    s.r = rowOf(next); s.c = colOf(next)
                    const to = cubeXY(s.r, s.c)
                    s.x = to.x; s.y = to.y
                    gs.events.push({ t: 'coilyball' })
                }
                if (s.r >= COILY_HATCH_ROW) {
                    s.ball = false
                    s.dropT = 0
                    const to = cubeXY(s.r, s.c)
                    gs.events.push({ t: 'coilyhatch', x: to.x, y: to.y })
                }
                if (id(s.r, s.c) === id(p.r, p.c) && !p.ride) kill(gs, 'snake')
                continue
            }
            s.dropT = dropInterval(gs)
            const pc = id(p.r, p.c)
            let bestD = 1e9, best = null
            for (const m of opts) {
                const d = edgeDist(m, pc)
                if (d < bestD || (d === bestD && gs.rng() < 0.35)) { bestD = d; best = m }
            }
            if (best !== null) {
                s.r = rowOf(best); s.c = colOf(best)
                gs.events.push({ t: 'coilyhop' })
            }
            const to = cubeXY(s.r, s.c)
            s.x = to.x; s.y = to.y
            if (id(s.r, s.c) === pc && !p.ride) kill(gs, 'snake')
        }
    }

    // red balls: ricochet down the chosen edge, cube by cube
    gs.ballTimer--
    if (gs.ballTimer <= 0) {
        gs.ballTimer = Math.max(90, 200 - gs.level * 12)
        const side = gs.rng() < 0.5 ? -1 : 1
        gs.balls.push({ side, r: 0, c: 0, t: 0, stepT: 20, x: W / 2, y: TOP_Y })
        gs.events.push({ t: 'ballspawn' })
    }
    for (const b of gs.balls) {
        b.stepT--
        if (b.stepT <= 0) {
            b.stepT = 20
            const nr = b.r + 1
            const nc = b.side < 0 ? b.c : b.c + 1
            if (valid(nr, nc) && (b.side < 0 || nc < ROWS[nr])) { b.r = nr; b.c = nc }
            else { b.done = true }
            const to = b.done ? null : cubeXY(b.r, b.c)
            if (to) {
                b.x = to.x; b.y = to.y
                if (id(b.r, b.c) === id(p.r, p.c) && !p.ride) kill(gs, 'ball')
            }
        }
        b.t++
    }
    gs.balls = gs.balls.filter((b) => !b.done)

    // Ugg / Wrongway: run one row end to end, hopping on their own gravity
    gs.runnerTimer--
    if (gs.runnerTimer <= 0) {
        gs.runnerTimer = Math.max(260, 520 - gs.level * 30)
        const row = gs.rng() < 0.5 ? 4 : 5
        const dir = gs.rng() < 0.5 ? 1 : -1
        const kind = dir > 0 ? 'ugg' : 'wrongway'
        gs.runners.push({ row, dir, x: dir > 0 ? tunnelCx(TUNNEL.left) : tunnelCx(TUNNEL.right), kind, y: 0, vy: RUN_HOP_V[kind] })
        gs.events.push({ t: 'runnerspawn', row, dir })
    }
    for (const u of gs.runners) {
        u.x += dirSpeed(gs) * u.dir
        // the cabinet's oddball gravity: hop the row instead of sliding flat
        u.vy -= RUN_GRAV[u.kind]
        u.y += u.vy
        if (u.y <= 0) { u.y = 0; u.vy = RUN_HOP_V[u.kind] }
        if (u.row === p.r && !p.ride) {
            const row = cubeXY(u.row, 0)
            const left = row.x - TILE_W / 2, right = row.x + (ROWS[u.row] - 1) * TILE_W + TILE_W / 2
            if (u.x > left && u.x < right && Math.abs(u.x - px(gs).x) < 11) kill(gs, 'runner')
        }
        if (u.dir > 0 ? u.x > tunnelCx(TUNNEL.right) : u.x < tunnelCx(TUNNEL.left)) u.done = true
    }
    gs.runners = gs.runners.filter((u) => !u.done)

    // Sam & Slick: slides in from the right tunnel mouth, across the row and
    // down the left edge reverting cubes, then out the bottom-left into the
    // left mouth (the entry/exit slides are per-tick, 2.5px — a snappy two-
    // cube run at the cube's 30px/step pace)
    gs.slickTimer--
    if (gs.slickTimer <= 0) {
        gs.slickTimer = Math.max(360, 700 - gs.level * 40)
        gs.slicks.push({ r: 5, c: ROWS[5] - 1, x: tunnelCx(TUNNEL.right), in: 1, out: 0, stepT: 24, trail: [], done: false })
        gs.events.push({ t: 'slickspawn' })
    }
    for (const sl of gs.slicks) {
        if (sl.in > 0) {
            sl.x -= 2.5
            if (sl.x <= cubeXY(sl.r, sl.c).x) { sl.x = cubeXY(sl.r, sl.c).x; sl.in = 0 }
        } else if (sl.out > 0) {
            sl.x -= 2.5
            if (sl.x <= tunnelCx(TUNNEL.left)) sl.done = true
        } else {
            sl.stepT--
            if (sl.stepT <= 0) {
                sl.stepT = 24
                let nr = sl.r, nc = sl.c
                if (sl.c > 0) nc = sl.c - 1
                else if (sl.r < ROWS.length - 1 && valid(sl.r + 1, 0)) { nr = sl.r + 1; nc = 0 }
                else { sl.out = 1; sl.x = cubeXY(sl.r, sl.c).x }
                if (!sl.out) {
                    sl.r = nr; sl.c = nc
                    const cube = id(nr, nc)
                    if (gs.colors[cube] !== 0) { gs.colors[cube] = 0; gs.events.push({ t: 'slickwipe', cube }) }
                    sl.trail.push({ cube, t: 0 })
                    if (cube === id(p.r, p.c) && !p.ride) kill(gs, 'slick')
                }
            }
        }
        for (const t of sl.trail) t.t++
        sl.trail = sl.trail.filter((t) => t.t < 40)
    }
    gs.slicks = gs.slicks.filter((s) => !s.done)

    return finish(gs)
}

const dirSpeed = (gs) => 1.0 + gs.level * 0.08

function finish(gs) {
    return gs
}

export function stateHash(gs) {
    let h = 0x811c9dc5
    const mix = (n) => { h ^= n & 0xff; h = Math.imul(h, 0x01000193) >>> 0 }
    mix(gs.level); mix(gs.flips); mix(gs.tick); mix(gs.active)
    mix(gs.phase === 'bonus' ? 1 : 0)
    if (gs.bonus) {
        mix(gs.bonus.taken)
        for (const c of gs.bonus.creatures) mix((c.r * 8 + c.c) * 2 + (c.got ? 1 : 0))
    }
    for (const pl of gs.players) { mix(pl.score); mix(pl.total); mix(pl.lives) }
    for (const i of CUBES) mix(gs.colors[i])
    mix(gs.player.r * 8 + gs.player.c); mix(gs.player.upChain); mix(gs.player.dying ? 1 : 0)
    for (const s of gs.snakes) mix(s.r * 8 + s.c)
    for (const b of gs.balls) mix(b.r * 8 + b.c)
    for (const u of gs.runners) mix(Math.round(u.x))
    for (const s of gs.slicks) mix(s.r * 8 + s.c)
    mix(gs.end ? 1 : 0)
    return h >>> 0
}
