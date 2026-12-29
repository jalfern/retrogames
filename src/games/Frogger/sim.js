// sim.js — FROGGER's seeded dice, world and tick rules (#1473 seedpin batch 15;
// #1637 b25 lifted the whole engine in so the harness drives the SHIPPED physics).
//
// The only dice the engine rolls are here: each floating lane's dive-phase
// offset and which home hosts the fly. Both come from the injected rand
// (seedRng(seed) upstream), so a seeded world reproduces its traffic exactly —
// lane geometry, offsets and bonus house included.
//
// b25: index.jsx used to own hop/update/die/homes in closures. The whole per-tick
// rule set now lives here, verbatim (march, riding, dive drown, crush, off-board,
// clock, homes, lives, levels), so scripts/froggercheck.mjs proves the driver
// against the physics the player actually meets — one implementation, not a
// paraphrase (the b24 Pong law).

import { seedRng } from '../../utils/gameContract.js'

export const CELL = 20
export const COLS = 13
export const W = COLS * CELL
export const DIVE_CYCLE = 4.5 * 60
// #9402 scout — the alligator row. Wikipedia §Gameplay (the sourcing this
// engine already cites for the turtle dive and the scoring laws): "The upper
// half consists of a river with logs, alligators, and turtles… By jumping on
// swiftly moving logs and the backs of alligators and turtles, the player can
// guide the frog to safety. The player must avoid snakes, otters, and the open
// mouths of alligators." The backs ride like logs; the mouth at the head end
// kills while the jaws are open. Jaws cycle on the lane's seeded phase, the
// same machinery as the turtles' dive (lane.t, one phase per lane).
export const GATOR_CYCLE = 4 * 60
export const GATOR_OPEN = 48
// #12285 scout — the home gator. Wikipedia §Gameplay: the five homes "sometimes
// contain bonus insects or deadly alligators", and the death list counts
// "jumping into a home already occupied by a frog or alligator". One home per
// level hosts a gator that peeks out on a seeded cycle — the same jaw machinery
// as the river row (#9402): while it is out the home is deadly AND reads as
// deadly; while it is retracted the home is open. A flat-deadly home would make
// the level unclearable (§Gameplay: "at least one is always open and
// available"), so the peek window is the faithful reading that keeps every
// home reachable while the danger is real.
export const HOME_GATOR_CYCLE = 4 * 60
export const HOME_GATOR_OPEN = 48
export const GATOR_MOUTH = CELL
// #12443 — snakes and otters: the last two names on Wikipedia §Gameplay's
// death list ("The player must avoid snakes, otters, and the open mouths of
// alligators"). The snake sweeps RIVER_BOT in the lane's drift direction on a
// seeded phase; the otter surfaces at a fixed spot on RIVER_TOP on the home
// gator's peek cycle. Both are analytic in (lane.t + dt) — zero new dice
// rolls, so #9402's buildWorld draw order and stateHash stay untouched — and
// both ride the existing log lanes, so every river row stays crossable while
// the danger is real.
export const SNAKE_CYCLE = 4 * 60
export const SNAKE_ACTIVE = 60
export const SNAKE_LEN = 2 * CELL
export const SNAKE_SPEED = (W + SNAKE_LEN) / SNAKE_ACTIVE // 5 px/tick: the sweep clears the board inside SNAKE_ACTIVE
export const OTTER_X = W / 2
export const OTTER_R = CELL

// Row map (top to bottom): 0 = homes, 1-4 = river, 5 = median,
// 6-10 = road (8 is the rest lane), 11 = start.
export const HOME_ROW = 0
export const RIVER_TOP = 1
export const RIVER_BOT = 4
export const MEDIAN_ROW = 5
export const ROAD_TOP = 6
export const ROAD_BOT = 10
export const START_ROW = 11

export const TIME_LIMIT = 30 * 60
export const HOP_ANIM = 9
export const DIE_ANIM = 55
export const HOME_ANIM = 45
export const DIVE_UP = 3.3 * 60
// #3676 gap 0 — the arcade holds the whole field for a beat when the frog
// first enters a new row (rotate + pitched bleep, and the timer pauses with
// the world, so the tell costs the clock nothing). Rows keep: 18 ticks ≈ 0.3 s.
export const ROW_FREEZE = 18
// #3676 gap 0 — arcade scoring (Wikipedia §Scoring): "Ten points are awarded
// per each unused ½ second of time" when a frog reaches home. timeLeft is in
// 60 Hz ticks, so one half-second = 30 ticks.
export const timeBonus = gs => Math.floor(gs.timeLeft / 30) * 10

// The attract demo thinks every 15 ticks (a deliberate hop cadence).
export const DEMO_EVERY = 15

// #3692 — arcade laws from Wikipedia §Gameplay/§Scoring, same sourcing as the
// shipped laws: "A brightly colored female frog is sometimes on a log and may
// be carried for bonus points… Guiding a lady frog home… scores 200"; "A
// single bonus frog is given at 20,000 points"; 99,990 is the cabinet's
// ceiling — players may pass it but the board "rolls over" and keeps only
// the last five digits.
export const LADY_BONUS = 200
export const ONE_UP_AT = 20000
export const SCORE_WRAP = 100000

export const RIVER_CFG = [
    { dir: 1, speed: 0.6, kind: 'log', widths: [3], gap: 2.4 },
    { dir: -1, speed: 0.75, kind: 'turtle', widths: [2, 2], gap: 2.6, dive: true },
    // #9402 scout — row 3 was a plain log lane; the original river carries
    // alligators here ("river with logs, alligators, and turtles"). Four river
    // lanes stay four, so every seeded phase draw keeps its place in the
    // stream and the roads/lady/fly stay byte-identical per seed. Wide gators
    // (3 cells, 40 px of safe back each) at the original log lane's pitch:
    // the lane must stay a usable escape surface for the seat's descent chain
    // (turtle → gator → the left-bound log beneath), not just a hazard.
    { dir: 1, speed: 1.0, kind: 'gator', widths: [3, 3], gap: 2.4 },
    { dir: -1, speed: 1.1, kind: 'log', widths: [1], gap: 2.7 }
]
export const ROAD_CFG = {
    6: { dir: 1, speed: 0.7, kind: 'truck', widths: [2], gap: 3.4 },
    7: { dir: 1, speed: 1.5, kind: 'car', widths: [1, 1], gap: 2.4 },
    9: { dir: -1, speed: 1.2, kind: 'car', widths: [1], gap: 2.3 },
    10: { dir: -1, speed: 0.95, kind: 'car', widths: [1, 1], gap: 3.1 }
}

export const HOUSE_COLS = [1, 4, 6, 8, 11]

// Death feedback, as pure data so froggercheck can gate it without a browser.
// The arcade distinguishes its deaths: a car crush squashes, a splash/time-out
// rings, and going OFF the board is its own mark — it must NOT reuse the water
// ripple (the whole point of #1508's "distinct off-board splat").
export function deathStyle(cause) {
    if (cause === 'car') return { kind: 'squash', color: '#5adb5a' }
    if (cause === 'time') return { kind: 'ripple', color: '#ffe14d' }
    if (cause === 'off') return { kind: 'splat', color: '#ff7a5c' }
    // #9402 — the jaws clamp: a green snap, distinct from squash/splat/ripple.
    if (cause === 'gator') return { kind: 'snap', color: '#3fae4f' }
    // #12285 — the home gator lunges out of its door: a lunge, not the river
    // row's snap and never the filled-home bonk (#1508's distinct-death law).
    if (cause === 'homegator') return { kind: 'lunge', color: '#b7e34c' }
    // #9506 — the gap between homes is grass, not water: the frog drops into
    // the band, so its mark is a dark hole with debris — never the water
    // ripple ringing over land (#1508's distinct-death law).
    if (cause === 'homegap') return { kind: 'hole', color: '#79c96f' }
    // #12443 — the snake's coil and the otter's chomp: the last two names on
    // Wikipedia §Gameplay's death list get their own marks (#1508's
    // distinct-death law) — a jade coil no other death wears, an otter brown
    // no mark has ever used.
    if (cause === 'snake') return { kind: 'coil', color: '#2fd4a7' }
    if (cause === 'otter') return { kind: 'chomp', color: '#b06a3b' }
    return { kind: 'ripple', color: 'rgba(160,210,255,0.9)' } // water / default
}

// The carry-off splat belongs at the bank edge the frog left — it rides a log
// past the edge, so frog.x is off-canvas and an unclamped splat lands off
// screen. Pure so froggercheck can pin the clamp without a browser.
export const SPLAT_BANK_PAD = CELL / 2
export const bankEdgeX = x => Math.max(SPLAT_BANK_PAD, Math.min(W - SPLAT_BANK_PAD, x))

export function makeLane({ dir, speed, kind, widths, gap, phase = 0, dive = false }, rand) {
    const pattern = [...widths]
    let list = []
    let cycle = 0
    let guard = 0
    while (cycle < W + 4 * CELL && guard++ < 20) {
        list = list.concat(pattern)
        cycle = list.reduce((s, w) => s + (w + gap) * CELL, 0)
    }
    const maxW = Math.max(...list)
    const items = []
    let x = phase * CELL
    for (const w of list) {
        items.push({ x, w })
        x += (w + gap) * CELL
    }
    return { dir, speed, kind, items, cycle, maxW, dive, t: Math.floor(rand() * DIVE_CYCLE) }
}

// #3854 §Gameplay — "the game progresses to the next level with increased
// difficulty. After five levels, the difficulty briefly eases and yet again
// progressively increases after each level." Past the level-5 boundary the ramp
// steps back below level 5 (1.48 → 1.36 at level 6 — the arcade's breath),
// then re-climbs at the same +12%/level; levels 1–5 keep their shipped
// values and the 1.8× cap still lands, one level later than before (level 10).
// Pure function of the level — no dice, no seed stream, replay determinism kept.
export const speedMult = level => {
    const step = level > 5 ? level - 3 : level - 1
    return Math.min(1 + step * 0.12, 1.8)
}

export const spansOf = lane => lane.items.map(it => ({
    x: mod(it.x, lane.cycle) - lane.maxW * CELL,
    w: it.w * CELL
}))

export const mod = (v, c) => ((v % c) + c) % c

export const surfaced = lane => !lane.dive || mod(lane.t, DIVE_CYCLE) < DIVE_UP

// #9402 — the gator's jaws: open for the last GATOR_OPEN ticks of every
// GATOR_CYCLE, on the lane's seeded phase (dt projects the same arithmetic
// the tick takes, like the dive phase). Pure so froggercheck can pin it.
export const jawOpen = (lane, dt = 0) =>
    lane.kind === 'gator' && mod(lane.t + dt, GATOR_CYCLE) >= GATOR_CYCLE - GATOR_OPEN

// The mouth zone: the head end — the leading edge of travel — one cell deep.
// The zone itself, jaws open or closed: the seat's planner refuses to land
// there (a closed mouth is a loaded gun — the ride cannot shift the frog out
// of it), while the physics below stays jaw-aware so a human may still take
// the risk and ride a closed mouth.
export const gatorZoneAt = (gs, row, x, dt = 0, m = 1) => {
    if (row < RIVER_TOP || row > RIVER_BOT) return false
    const lane = gs.riverLanes[row - RIVER_TOP]
    if (lane.kind !== 'gator') return false
    return lane.items.some(it => {
        const sx = mod(it.x + lane.dir * lane.speed * m * dt, lane.cycle) - lane.maxW * CELL
        const m0 = lane.dir > 0 ? sx + it.w * CELL - GATOR_MOUTH : sx
        return x >= m0 - 2 && x <= m0 + GATOR_MOUTH + 2
    })
}

// Touching the zone while the jaws are open is the original's "open mouths of
// alligators" death; with the jaws closed the head rides like the rest.
export const gatorMouthAt = (gs, row, x, dt = 0, m = 1) => {
    if (row < RIVER_TOP || row > RIVER_BOT) return false
    const lane = gs.riverLanes[row - RIVER_TOP]
    if (!jawOpen(lane, dt)) return false
    return gatorZoneAt(gs, row, x, dt, m)
}

// #12285 — is the home gator out of its door at tick t? Analytic in
// (t + seeded phase), like the river row's jaws, so the watch rollout and the
// attract demo predict the peek tick-for-tick instead of meeting it.
export const homeGatorOutAt = (gs, hi, t = gs.tickN) => {
    const h = gs.houses[hi]
    if (!h || !h.gator) return false
    return mod(t + h.gatorT, HOME_GATOR_CYCLE) < HOME_GATOR_OPEN
}
export const homeGatorOut = (gs, hi) => homeGatorOutAt(gs, hi, gs.tickN)

// #12443 — the snake and the otter, the analytic twins of the gator machinery
// above. The snake (RIVER_BOT's lane — the first river row a crossing frog
// meets) sweeps the whole lane in the lane's drift direction: active for
// SNAKE_ACTIVE ticks out of every SNAKE_CYCLE on the lane's seeded phase,
// entering at the trailing board edge and leaving at the leading one —
// SNAKE_SPEED px/tick so the sweep clears the board exactly inside the active
// window. The otter (RIVER_TOP's lane — the last row before the homes)
// surfaces at a fixed spot (OTTER_X) on the home gator's peek cycle
// (HOME_GATOR_CYCLE/OPEN): out is deadly, in is water like any other gap. Both
// are pure functions of (seeded lane.t + dt): zero new dice rolls, so #9402's
// buildWorld draw order and stateHash stay untouched, and both host lanes keep
// their logs, so every river row stays crossable between hazards.
export const snakeActiveAt = (gs, dt = 0) =>
    mod(gs.riverLanes[RIVER_BOT - RIVER_TOP].t + dt, SNAKE_CYCLE) < SNAKE_ACTIVE
// Left edge of the 2-cell body: dir > 0 enters at -SNAKE_LEN and sweeps to W;
// dir < 0 enters at W and sweeps to -SNAKE_LEN (the same 5 px/tick either way).
export const snakeXAt = (gs, dt = 0) => {
    const lane = gs.riverLanes[RIVER_BOT - RIVER_TOP]
    const ph = mod(lane.t + dt, SNAKE_CYCLE)
    return lane.dir > 0 ? -SNAKE_LEN + ph * SNAKE_SPEED : W - ph * SNAKE_SPEED
}
export const otterOutAt = (gs, dt = 0) =>
    mod(gs.riverLanes[0].t + dt, HOME_GATOR_CYCLE) < HOME_GATOR_OPEN
// Lethal bands — the seat-refusal twins of gatorMouthAt/gatorZoneAt. The
// shipped tick kills on ±2 (a human may still take the risk and ride the edge,
// exactly like a closed gator mouth); supportAt/supportedAtT refuse a wider ±5
// (the same-tick-drift margin, #9402) via the margin argument m. dt projects
// the HAZARD (sweep position / peek phase); the caller owns the frog's own
// drift, exactly like gatorMouthAt.
export const snakeZoneAt = (gs, row, x, dt = 0, m = 2) => {
    if (row !== RIVER_BOT) return false
    if (!snakeActiveAt(gs, dt)) return false
    const sx = snakeXAt(gs, dt)
    return x >= sx - m && x <= sx + SNAKE_LEN + m
}
export const otterZoneAt = (gs, row, x, dt = 0, m = 2) => {
    if (row !== RIVER_TOP) return false
    if (!otterOutAt(gs, dt)) return false
    return Math.abs(x - OTTER_X) < OTTER_R + m
}

const laneAt = (gs, row) => (row >= RIVER_TOP && row <= RIVER_BOT)
    ? gs.riverLanes[row - RIVER_TOP]
    : (gs.roadLanes[row] || null)

// "Can the frog stand at x in this row right now?" True on safe ground,
// true on a clear road (the empty rest lane counts), true on a surfaced
// float under the frog. False in water with nothing to ride.
export function supportAt(gs, row, x) {
    if (row === MEDIAN_ROW || row === START_ROW) return true
    if (row === HOME_ROW) return false
    const lane = laneAt(gs, row)
    if (!lane) return row >= ROAD_TOP && row <= ROAD_BOT
    if (row >= ROAD_TOP) return !spansOf(lane).some(s => x + 8 > s.x + 2 && x - 8 < s.x + s.w - 2)
    if (!surfaced(lane)) return false
    // #9402 — an open gator mouth is water, not a back: no support there.
    if (lane.kind === 'gator' && gatorMouthAt(gs, row, x)) return false
    // #12443 — the snake's sweep and the otter's spot are water too, at the
    // wider seat margin so the planner never aims at an edge it can't take.
    if (snakeZoneAt(gs, row, x, 0, 5)) return false
    if (otterZoneAt(gs, row, x, 0, 5)) return false
    return spansOf(lane).some(s => x >= s.x - 4 && x <= s.x + s.w + 4)
}

export function crushAt(gs, row, x) {
    const lane = gs.roadLanes[row]
    if (!lane) return false
    return spansOf(lane).some(s => x + 7 > s.x + 3 && x - 7 < s.x + s.w - 3)
}

// FNV-1a over the live sim — the __game contract's determinism fingerprint
// (#377): equal on two identical seeded runs, different across seeds.
export function stateHash(gs) {
    let h = 2166136261
    const mix = n => { h = (h ^ (Math.trunc(n) | 0)) >>> 0; h = Math.imul(h, 16777619) >>> 0 }
    mix(gs.tickN); mix(gs.score); mix(gs.lives); mix(gs.level); mix(gs.timeLeft)
    mix(gs.frog.row); mix(gs.frog.x * 4); mix(gs.frog.riding + 2); mix(gs.frog.state.length)
    for (const lane of gs.riverLanes) { mix(lane.t); for (const it of lane.items) mix(it.x * 4) }
    for (const r of Object.keys(gs.roadLanes)) { for (const it of gs.roadLanes[r].items) mix(it.x * 4) }
    for (const hs of gs.houses) mix((hs.filled ? 2 : 0) + (hs.fly ? 1 : 0))
    return h >>> 0
}

export const houseAt = x => {
    for (let i = 0; i < HOUSE_COLS.length; i++) {
        const cx = HOUSE_COLS[i] * CELL + CELL / 2
        if (Math.abs(x - cx) <= CELL * 0.6) return i
    }
    return -1
}

// ---------------------------------------------------------------------------
// The world. makeRun(seed) is the whole game state: seeded traffic dice live
// on gs.rand; every spawn draws from it, so ?seed=N replays the exact run.
// ---------------------------------------------------------------------------

export function makeRun(seed, opts = {}) {
    const players = opts.players === 2 ? 2 : 1
    const gs = {
        seed,
        rand: seedRng(seed),
        tickN: 0,
        level: 1,
        score: 0,
        // #3676 gap 0 — alternating two-player mode: scores stays the ACTIVE
        // player's number (every add-through-addScore also mirrors it into
        // scores[player-1]), so 1P runs are byte-identical to before.
        players,
        player: 1,
        scores: [0, 0],
        winner: 0, // 2P only: 1, 2 or 0 (draw) once both are out
        freeze: 0, // row-entry field pause (ROW_FREEZE law)
        banner: 0, // PLAYER n banner ticks
        lives: 3,
        timeLeft: TIME_LIMIT,
        over: false,
        attract: !!opts.attract,
        watching: false,
        levelFlash: 0,
        demoTick: 0,
        // #3692 — §Scoring bonus frog: one extra life at 20,000, once per
        // seat (the arcade grants a SINGLE bonus). oneUp is the sound flag the
        // shell consumes. lady = { lane, idx }: which log carries her (§Gameplay).
        bonusGiven: [false, false],
        oneUp: false,
        lady: null,
        riverLanes: [],
        roadLanes: {},
        houses: [],
        frog: {
            x: 6 * CELL + CELL / 2, row: START_ROW,
            prevX: 6 * CELL + CELL / 2, prevRow: START_ROW,
            bestRow: START_ROW, riding: -1,
            state: 'alive', // alive | dying | home
            cause: '', animT: 0, deadT: 0, homeCol: -1,
            lady: false, // #3692 — riding home with the lady frog
        },
    }
    buildWorld(gs)
    return gs
}

export function buildWorld(gs) {
    gs.riverLanes = RIVER_CFG.map(c => makeLane(c, gs.rand))
    gs.roadLanes = {}
    for (const r of Object.keys(ROAD_CFG)) gs.roadLanes[r] = makeLane(ROAD_CFG[r], gs.rand)
    gs.houses = HOUSE_COLS.map(() => ({ filled: false, fly: false, gator: false, gatorT: 0 }))
    const flyIdx = Math.floor(gs.rand() * gs.houses.length)
    gs.houses[flyIdx].fly = true
    // #3692 — the lady frog's dice (§Gameplay "sometimes on a log"). Rolled
    // AFTER the fly's, so every traffic offset a seed already threw (lane
    // phases t, and the fly house) lands on the same value — the certified
    // driver sweeps (#2869, #1776) keep byte-identical roads. She rides a log
    // only (never the diving turtles) and waits there until delivered home.
    gs.lady = null
    if (gs.rand() < 0.6) {
        const logs = []
        for (let i = 0; i < RIVER_CFG.length; i++) if (RIVER_CFG[i].kind === 'log') logs.push(i)
        const li = logs[Math.floor(gs.rand() * logs.length)]
        gs.lady = { lane: li, idx: Math.floor(gs.rand() * gs.riverLanes[li].items.length) }
    }
    // #12285 — the home gator's dice, rolled LAST: every offset a seed has
    // already thrown (lane phases, the fly house, the lady's log) lands on the
    // same value, so the certified sweeps stay byte-identical (the b25 law).
    // Never the fly's home — §Gameplay: the homes hold "bonus insects OR
    // deadly alligators", and the fly is already this level's bonus.
    const gatorIdx = (flyIdx + 1 + Math.floor(gs.rand() * (gs.houses.length - 1))) % gs.houses.length
    gs.houses[gatorIdx].gator = true
    gs.houses[gatorIdx].gatorT = Math.floor(gs.rand() * HOME_GATOR_CYCLE)
}

// Every point the game pays goes through here: the active player's line in
// scores[] plus the mirror on gs.score (the single-player HUD/report field).
// 1P never leaves scores[0], so the mirror and the total are the same number.
export function addScore(gs, n) {
    const p = gs.player - 1
    let s = gs.scores[p] + n
    // #3692 §Scoring — a SINGLE bonus frog at 20,000 (once per seat, not
    // every multiple; the arcade text says "a single bonus frog is given").
    if (!gs.bonusGiven[p] && s >= ONE_UP_AT) {
        gs.bonusGiven[p] = true
        gs.lives++
        gs.oneUp = true
    }
    // #3692 §Scoring rollover — 99,990 is the cabinet ceiling; the score may
    // pass it but the board only keeps the last five digits.
    if (s >= SCORE_WRAP) s %= SCORE_WRAP
    gs.scores[p] = s
    gs.score = s
}

export function resetFrog(gs) {
    const frog = gs.frog
    frog.x = 6 * CELL + CELL / 2
    frog.row = START_ROW
    frog.prevX = frog.x
    frog.prevRow = START_ROW
    frog.bestRow = START_ROW
    frog.riding = -1
    frog.state = 'alive'
    frog.animT = 0
    frog.deadT = 0
    frog.homeCol = -1
    frog.lady = false // #3692 — a drowned carrier loses her; she stays on her log
    gs.timeLeft = TIME_LIMIT
}

export function die(gs, cause) {
    const frog = gs.frog
    if (frog.state !== 'alive') return
    frog.state = 'dying'
    frog.cause = cause
    frog.deadT = DIE_ANIM
    frog.riding = -1
}

// Returns 'life' (next frog in), 'handoff' (player 1 is out; player 2 takes
// the same board with fresh frogs) or 'over'. Alternating turns per
// Wikipedia §Gameplay: "two players alternating turns" — the board and its
// filled homes persist across the handoff; P2 gets own score, 3 frogs, fresh
// clock. Highest total when both are out wins (0 = draw).
export function nextLife(gs) {
    gs.lives--
    if (gs.lives > 0) {
        resetFrog(gs)
        return 'life'
    }
    if (gs.players === 2 && gs.player === 1) {
        gs.player = 2
        gs.lives = 3
        resetFrog(gs)
        gs.banner = 150
        return 'handoff'
    }
    gs.over = true
    if (gs.players === 2) {
        gs.winner = gs.scores[0] === gs.scores[1] ? 0 : (gs.scores[0] > gs.scores[1] ? 1 : 2)
    }
    return 'over'
}

export function completeLevel(gs) {
    addScore(gs, 1000)
    gs.level++
    gs.levelFlash = 120
    buildWorld(gs)
    resetFrog(gs)
}

export function enterHome(gs, hi) {
    const h = gs.houses[hi]
    if (h.filled) { die(gs, 'wall'); return null }
    h.filled = true
    addScore(gs, 50)
    let fly = false
    if (h.fly) {
        addScore(gs, 200)
        h.fly = false
        fly = true
    }
    // #3676 gap 0 — unused-time bonus, paid at the moment of entry, before
    // the clock resets (Wikipedia §Scoring: ten points per unused ½ second).
    const bonus = timeBonus(gs)
    addScore(gs, bonus)
    const frog = gs.frog
    // #3692 §Scoring — "Guiding a lady frog home… scores 200". Delivered:
    // she leaves the river for good this level.
    let lady = false
    if (gs.lady && frog.lady) {
        addScore(gs, LADY_BONUS)
        gs.lady = null
        lady = true
    }
    frog.state = 'home'
    frog.deadT = HOME_ANIM
    frog.homeCol = hi
    frog.riding = -1
    if (gs.houses.every(x => x.filled)) {
        frog.deadT = HOME_ANIM + 40
    } else {
        gs.timeLeft = TIME_LIMIT
    }
    return { fly, bonus, lady }
}

// ------------------------------------------------------------------
// HOP — one grid cell per press. Landing is resolved immediately;
// animT only interpolates the sprite along the arc.
// ------------------------------------------------------------------
export function hop(gs, dx, dy) {
    const frog = gs.frog
    if (frog.state !== 'alive') return null
    const nx = frog.x + dx * CELL
    const nr = frog.row + dy
    if (dx !== 0 && (nx < CELL / 2 + 2 || nx > W - CELL / 2 - 2)) return null
    const row = Math.max(HOME_ROW, Math.min(START_ROW, nr))

    frog.prevX = frog.x
    frog.prevRow = frog.row
    frog.x = nx
    frog.row = row
    frog.animT = HOP_ANIM

    const newBest = dy < 0 && row < frog.bestRow
    if (newBest) {
        frog.bestRow = row
        addScore(gs, 10)
    }
    frog.riding = -1

    if (row === HOME_ROW) {
        const hi = houseAt(nx)
        if (hi >= 0) {
            // #12285 — the gator out of its door is the original's "home
            // already occupied by a frog or alligator": the lunge, not the
            // filled-home bonk and never the river jaws' snap.
            if (homeGatorOut(gs, hi)) { die(gs, 'homegator'); return { kind: 'died', cause: 'homegator', row } }
            const res = enterHome(gs, hi)
            // A filled home is a wall: the frog splats, so the event bag must
            // say died, not home (the home jingle over a splat broke the
            // drawn-state-matches-logic law; #3676 caught it on the seat drive).
            if (!res) return { kind: 'died', cause: 'wall', row }
            return { kind: 'home', row, fly: res.fly, bonus: res.bonus, lady: res.lady }
        }
        // #9506 — a gap between homes is not water: its own death, so the FX
        // never rings a water ripple over the grass band.
        die(gs, 'homegap')
        return { kind: 'died', cause: 'homegap', row }
    } else if (row >= RIVER_TOP && row <= RIVER_BOT) {
        // #9402 — landing in an open mouth is the jaws' death, not a splash.
        if (gatorMouthAt(gs, row, nx)) { die(gs, 'gator'); return { kind: 'died', cause: 'gator', row } }
        // #12443 — landing in the snake's sweep or onto the surfaced otter is
        // its own death, checked before support so the mark is the hazard, not
        // the water behind the gap.
        if (snakeZoneAt(gs, row, nx)) { die(gs, 'snake'); return { kind: 'died', cause: 'snake', row } }
        if (otterZoneAt(gs, row, nx)) { die(gs, 'otter'); return { kind: 'died', cause: 'otter', row } }
        if (supportAt(gs, row, nx)) frog.riding = row - RIVER_TOP
        else { die(gs, 'water'); return { kind: 'died', cause: 'water', row } }
    }
    if (crushAt(gs, row, nx)) { die(gs, 'car'); return { kind: 'died', cause: 'car', row } }
    // #3676 gap 0 — surviving a hop into a row never reached this life pauses
    // the field (rotate + bleep); the tell is paid per NEW row, not repeats.
    // Human seats only: watchStep's rollout predicts lane spans tick-for-tick
    // (the b25 dt law), and an un-modelled pause would desync the certified
    // planner — under the seat the physics stay exact, the tell waits for your hands.
    if (newBest && !gs.watching) gs.freeze = ROW_FREEZE
    return { kind: 'hopped', row, enter: newBest && !gs.watching }
}

// ------------------------------------------------------------------
// ATTRACT DEMO — plays by the same rules the player does. Lifted verbatim
// from index.jsx demoThink (#1637 b25) so the shell and the checks face
// one implementation. The wobble hops ride gs.rand — the seeded stream.
// ------------------------------------------------------------------
export function demoStep(gs) {
    const frog = gs.frog
    if (frog.state !== 'alive') return
    const r = frog.row
    const upClear = row => supportAt(gs, row, frog.x)

    if (r === START_ROW || (r > ROAD_TOP && !gs.roadLanes[r])) {
        if (upClear(r - 1)) hop(gs, 0, -1)
        else if (gs.rand() < 0.25) hop(gs, gs.rand() < 0.5 ? -1 : 1, 0)
    } else if (r >= ROAD_TOP) {
        const lane = gs.roadLanes[r]
        const incoming = lane && spansOf(lane).some(s =>
            lane.dir === 1 ? (s.x + s.w >= frog.x - 4 * CELL && s.x < frog.x) : (s.x <= frog.x + 4 * CELL && s.x + s.w > frog.x))
        if (upClear(r - 1) && !incoming) hop(gs, 0, -1)
        else if (gs.rand() < 0.3) hop(gs, gs.rand() < 0.5 ? -1 : 1, 0)
    } else if (r === MEDIAN_ROW) {
        if (supportAt(gs, RIVER_BOT, frog.x)) hop(gs, 0, -1)
        else if (gs.rand() < 0.3) {
            const d = gs.rand() < 0.5 ? -1 : 1
            if (supportAt(gs, RIVER_BOT, frog.x + d * CELL)) hop(gs, d, 0)
        }
    } else {
        const lane = gs.riverLanes[r - RIVER_TOP]
        const diving = lane.dive && DIVE_UP - mod(lane.t, DIVE_CYCLE) < 45
        // #9402 — the demo keeps the seat's law: open jaws are never a landing,
        // and a ride on an open gator hops sideways out of the mouth's reach.
        const upLane = r - 1 >= RIVER_TOP && r - 1 <= RIVER_BOT ? gs.riverLanes[r - 1 - RIVER_TOP] : null
        const upOpen = !!upLane && upLane.kind === 'gator' && jawOpen(upLane)
        const gatorOpen = lane.kind === 'gator' && jawOpen(lane)
        // #12443 — the snake's sweep on this row, or the otter surfaced near it.
        const snakeSweeping = r === RIVER_BOT && snakeActiveAt(gs)
        const otterSurfaced = r === RIVER_TOP && otterOutAt(gs) && Math.abs(frog.x - OTTER_X) < 3 * CELL
        const fwd = (supportAt(gs, r - 1, frog.x) && !upOpen)
            || (r - 1 === HOME_ROW && houseAt(frog.x) >= 0 && !gs.houses[houseAt(frog.x)].filled
                && !homeGatorOut(gs, houseAt(frog.x)))
        if (fwd && !diving && supportAt(gs, r, frog.x + CELL)) hop(gs, 1, -1)
        else if (fwd && !diving && supportAt(gs, r, frog.x)) hop(gs, 0, -1)
        else if (gatorOpen) {
            const d = gs.rand() < 0.5 ? -1 : 1
            if (supportAt(gs, r, frog.x + d * CELL) && frog.x + d * CELL > CELL && frog.x + d * CELL < W - CELL) hop(gs, d, 0)
        } else if (snakeSweeping || otterSurfaced) {
            // #12443 — the same struggle as the open jaws: run AHEAD of the
            // sweep (the lane's own drift direction), leave the otter's spot
            // BEHIND; one cell of clear log per hop while the row above stays
            // blocked. Dying trapped is honest — the original's hazards did.
            const d = snakeSweeping ? lane.dir : (frog.x < OTTER_X ? -1 : 1)
            if (supportAt(gs, r, frog.x + d * CELL) && frog.x + d * CELL > CELL && frog.x + d * CELL < W - CELL) hop(gs, d, 0)
        } else if (diving) {
            const d = gs.rand() < 0.5 ? -1 : 1
            const s = spansOf(lane).some(sp => frog.x + d * CELL >= sp.x + 2 && frog.x + d * CELL <= sp.x + sp.w - 2)
            if (s && frog.x + d * CELL > CELL && frog.x + d * CELL < W - CELL) hop(gs, d, 0)
        }
    }
}

// ---------------------------------------------------------------------------
// THE DRIVER (#1637 batch 25): survival-rollout crossing brain.

// Where is a lane's item span dt ticks from now? Analytic offset of the SAME
// arithmetic tickFrogger takes (x += dir*speed*mult each tick — a multiply is
// exact for the march since every tick adds the same increment), so the rollout
// sees the traffic the shipped sim will actually show.
const spanAt = (lane, it, dt, m) => mod(it.x + lane.dir * lane.speed * m * dt, lane.cycle) - lane.maxW * CELL

const crushedAtT = (gs, row, x, dt, m) => {
    const lane = gs.roadLanes[row]
    if (!lane) return false
    for (const it of lane.items) {
        const sx = spanAt(lane, it, dt, m)
        if (x + 7 > sx + 3 && x - 7 < sx + it.w * CELL - 3) return true
    }
    return false
}

const supportedAtT = (gs, row, x, dt, m) => {
    if (row === MEDIAN_ROW || row === START_ROW) return true
    if (row === HOME_ROW) return false
    const lane = laneAt(gs, row)
    if (!lane) return row >= ROAD_TOP && row <= ROAD_BOT
    if (row >= ROAD_TOP) {
        for (const it of lane.items) {
            const sx = spanAt(lane, it, dt, m)
            if (x + 8 > sx + 2 && x - 8 < sx + it.w * CELL - 2) return false
        }
        return true
    }
    if (lane.dive && mod(lane.t + dt, DIVE_CYCLE) >= DIVE_UP) return false
    // #9402 — a gator back supports; the mouth zone never does for the seat,
    // jaws open or closed (a closed mouth is a loaded gun — the ride cannot
    // shift the frog out of it). The tail of an open-jawed gator is safe
    // ground. The physics keeps the jaw-aware rule for human hands.
    //
    // The margin is 5, not 2, because of the SAME-TICK DRIFT: the lane
    // advances before the hop and the riding physics drifts the frog AFTER
    // it (dir*speed*m, ≤1.8 px on the gator lane at the m cap), so the shipped
    // tick checks the mouth at the post-drift position while a dt=0 check sees
    // the landing px. A frog landing 1 px clear drifts into the jaws inside
    // one tick (seed 1000 t3131, pre-gator-density). Judging at ±5 means any
    // landing the seat takes is ≥1.2 px clear of the shipped zone after the
    // drift — and the seat never stands in the widened band, so it never
    // needs the narrower one.
    if (lane.kind === 'gator') {
        for (const it of lane.items) {
            const sx = spanAt(lane, it, dt, m)
            if (x >= sx - 4 && x <= sx + it.w * CELL + 4) {
                const m0 = lane.dir > 0 ? sx + it.w * CELL - GATOR_MOUTH : sx
                if (x >= m0 - 5 && x <= m0 + GATOR_MOUTH + 5) return false
                return true
            }
        }
        return false
    }
    // #12443 — the snake's sweep and the otter's spot never support for the
    // seat either, at the same ±5 same-tick-drift margin as the jaws above.
    if (snakeZoneAt(gs, row, x, dt, 5)) return false
    if (otterZoneAt(gs, row, x, dt, 5)) return false
    for (const it of lane.items) {
        const sx = spanAt(lane, it, dt, m)
        if (x >= sx - 4 && x <= sx + it.w * CELL + 4) return true
    }
    return false
}

export const WATCH_HORIZON = 420 // ticks the rollouts scan ahead (7 s)
// #2869 helpers — ground toward the bank. distToBank: px from x to the nearest
// OPEN house column centre (0 when the house row is done). openSide: -1 when
// every open column sits strictly LEFT of x, +1 when strictly right, 0 when the
// columns straddle x (or none are open). A river row whose lane drifts OPPOSITE
// openSide carries the frog away from every reachable home — ground, not rows,
// is then the only progress metric (#2869 park-loop: hold vs descent tied on
// survival and the +50 row bonus picked the away-carrying lane).
const distToBank = (gs, xx) => {
    let d = Infinity
    for (let i = 0; i < gs.houses.length; i++) {
        if (gs.houses[i].filled) continue
        const dd = Math.abs(xx - (HOUSE_COLS[i] * CELL + CELL / 2))
        if (dd < d) d = dd
    }
    return d === Infinity ? 0 : d
}
const openSide = (gs, xx) => {
    let l = false, r = false
    for (let i = 0; i < gs.houses.length; i++) {
        if (gs.houses[i].filled) continue
        if (HOUSE_COLS[i] * CELL + CELL / 2 < xx) l = true
        else r = true
    }
    return l && !r ? -1 : r && !l ? 1 : 0
}
// true on a river row whose ride drifts away from every open column.
const ridesAway = (gs, row, xx) => {
    if (row < RIVER_TOP || row > RIVER_BOT) return false
    const side = openSide(gs, xx)
    return side !== 0 && gs.riverLanes[row - RIVER_TOP].dir === -side
}
const DRIFT_CAP = 900            // + carried-log projection cap (15 s)

// Greedy continuation used inside the rollout: hop up whenever the landing is
// proven safe at that future instant (open house on the homes row), else the
// diagonals, else hold on (lane drift included). One small policy — the
// rollout asks "what survives if I take THIS first hop and then play it the
// obvious way", which is exactly the seat's behaviour one tick at a time.
// Mutates its scalar copies; returns ticks survived (horizon + 1 = escaped the
// window alive) and whether a home was reached (with the dt it landed).
function greedyRun(gs, m, dt0, row0, x0, riding0, time0) {
    let row = row0
    let x = x0
    let riding = riding0
    let time = time0
    let dt = dt0
    // #2869 position-loop break: the shuffle play (descend when the ride is
    // dying, climb back when the row above is supported) is honest ONCE, but a
    // climb↔descend pair between two opposite-drift lanes nets ~zero ground and
    // the rollout's greedy continuation would run that pair forever — every
    // candidate then "survived" to the horizon and the +50/row bonus alone
    // decided each tick, so the seat oscillated in place for whole clocks
    // (seeds 103/3910, stalled crossings). The continuation therefore notices
    // when it revisits roughly the SAME spot on the SAME river row: that exact
    // spot becomes no-go for the rest of the rollout. The loop dies where it
    // started, the frog keeps the lane it is on, and its real fate (carried to
    // the bank column, or to the edge) decides the candidate's value. Bans are
    // POSITION-keyed, so a later climb at a different x — the winning double-
    // climb above an open house column — is untouched. Pure scalar, local.
    const LOOP_TOL = 3
    const LOOP_MAX = 8
    const LOOP_GRACE = 16      // ticks on the row before a revisit can be judged
    const LOOP_GAIN = 2        // px toward the bank that makes a loop productive
    const lastVisit = []
    const firstVisit = []
    const noGo = []
    const hitsNoGo = (r, xx) => {
        for (const b of noGo) if (b.row === r && Math.abs(xx - b.x) <= LOOP_TOL) return true
        return false
    }
    // #2869 refinement: an arcade shuffle that DRIFTS toward the bank is good
    // play and returns near its start all the time — only a loop that makes no
    // net ground toward any OPEN house column is a stall worth banning.
    let bestD = distToBank(gs, x0)
    for (; dt <= WATCH_HORIZON; dt++) {
        if (--time <= 0) return { died: dt, home: 0, bestDist: bestD }
        if (riding >= 0) {
            const lane = gs.riverLanes[riding]
            x += lane.dir * lane.speed * m
            if (lane.dive && mod(lane.t + dt, DIVE_CYCLE) >= DIVE_UP) return { died: dt, home: 0, bestDist: bestD }
            // #9402 — the jaws catch a rider the drift carries into the mouth.
            if (lane.kind === 'gator' && gatorMouthAt(gs, row, x, dt, m)) return { died: dt, home: 0, bestDist: bestD }
            // #12443 — the same for the sweep and the spot: a rider carried
            // into them dies exactly like a rider carried into the jaws.
            if (snakeZoneAt(gs, row, x, dt, m)) return { died: dt, home: 0, bestDist: bestD }
            if (otterZoneAt(gs, row, x, dt, m)) return { died: dt, home: 0, bestDist: bestD }
        }
        if (crushedAtT(gs, row, x, dt, m)) return { died: dt, home: 0, bestDist: bestD }
        if (x < CELL * 0.4 || x > W - CELL * 0.4) return { died: dt, home: 0, bestDist: bestD }
        if (row >= RIVER_TOP && row <= RIVER_BOT) {
            const d = distToBank(gs, x)
            if (d < bestD) bestD = d
            const f = firstVisit[row] || (firstVisit[row] = { x, dt, dist: d })
            const v = lastVisit[row]
            if (v && dt - v.dt >= 2 && dt - f.dt >= LOOP_GRACE
                && Math.abs(x - v.x) <= LOOP_TOL && f.dist - d < LOOP_GAIN
                && noGo.length < LOOP_MAX) noGo.push({ row, x })
            lastVisit[row] = { x, dt }
        }
        // try to climb: up, then the diagonals — first landing proven safe.
        let moved = false
        for (const [sx, sd] of [[0, -1], [CELL, 1], [-CELL, -1]]) {
            const nx = x + sx
            if (sx !== 0 && (nx < CELL / 2 + 2 || nx > W - CELL / 2 - 2)) continue
            const nr = row + sd
            if (nr === HOME_ROW) {
                const hi = houseAt(nx)
                // #12285 — the peeking gator is denied by the rollout the same
                // way the mouth zone is (#9402): analytic in tick + phase, so
                // the seat never lands where the lunge waits.
                if (hi >= 0 && !gs.houses[hi].filled && !homeGatorOutAt(gs, hi, gs.tickN + dt)) return { died: 0, home: dt }
                continue
            }
            if (nr < HOME_ROW) continue
            // #9402 — the gator mouth zone is denied by supportedAtT below,
            // jaws open or not; the tail of an open-jawed gator is safe ground.
            if (nr >= RIVER_TOP && hitsNoGo(nr, nx)) continue // #2869: no re-entering the stall
            if (!supportedAtT(gs, nr, nx, dt, m)) continue
            if (crushedAtT(gs, nr, nx, dt, m)) continue
            row = nr; x = nx
            riding = (nr >= RIVER_TOP && nr <= RIVER_BOT) ? nr - RIVER_TOP : -1
            moved = true
            break
        }
        if (moved && row === MEDIAN_ROW) { /* safe pocket; keep scanning for the river gap */ }
        // Last-resort descent: when the current ride is about to drown or drop
        // the frog off an edge, the shuffle play is to hop DOWN onto the lane
        // beneath — its opposite drift carries back toward the houses behind.
        // Fires on imminent death (<=60 ticks) or on row 1 with every open
        // house behind (the only way home is the leftward lane beneath). The
        // pair used to be able to oscillate (#2869) — the position-loop break
        // above is what keeps it a single honest escape instead.
        if (!moved && riding >= 0) {
            const lane = gs.riverLanes[riding]
            const per = lane.speed * m
            let rem = lane.dir > 0 ? (W - CELL * 0.4 - x) / per : (x - CELL * 0.4) / per
            if (lane.dive) {
                const toDive = DIVE_UP - mod(lane.t + dt, DIVE_CYCLE)
                if (toDive <= 0) return { died: dt, home: 0 }
                rem = Math.min(rem, toDive)
            }
            const houseBehind = ridesAway(gs, row, x) // #2869: was row-1/columns-left only
            if (rem <= 60 || houseBehind) {
                const nr = row + 1
                if (nr <= MEDIAN_ROW) {
                    for (const sx of [0, CELL, -CELL]) {
                        const nxx = x + sx
                        if (sx !== 0 && (nxx < CELL / 2 + 2 || nxx > W - CELL / 2 - 2)) continue
                        if (nr >= RIVER_TOP && hitsNoGo(nr, nxx)) continue // #2869: no re-entering the stall
                        if (!supportedAtT(gs, nr, nxx, dt, m)) continue
                        row = nr; x = nxx
                        riding = (nr >= RIVER_TOP && nr <= RIVER_BOT) ? nr - RIVER_TOP : -1
                        moved = true
                        break
                    }
                }
            }
        }
    }
    return { died: 0, home: 0, survived: true, row, x, riding, bestDist: bestD }
}

// Value one candidate action by replaying the game's OWN forward rules —
// landing, riding drift, dive drown, crush, off-board, clock — under the
// greedy continuation (the brain re-decides next tick, so the rollout owes
// only this hop plus the obvious play after it).
// Returns { ok, value }; ok=false when the hop itself is illegal (off bounds).
function rollout(gs, dx, dy) {
    const frog = gs.frog
    if (frog.state !== 'alive') return { ok: false, value: -1 }
    const nx = frog.x + dx * CELL
    if (dx !== 0 && (nx < CELL / 2 + 2 || nx > W - CELL / 2 - 2)) return { ok: false, value: -1 }
    const m = speedMult(gs.level)
    let row = Math.max(HOME_ROW, Math.min(START_ROW, frog.row + dy))
    let riding = -1
    const x = nx

    // Landing resolves exactly like hop().
    if (row === HOME_ROW) {
        const hi = houseAt(nx)
        // Home at dt 0 — the earliness bonus must match greedyRun's formula
        // (1e6 + horizon - dt) or waiting one extra tick would outrank taking
        // the house NOW, and the frog would procrastinate past every door.
        if (hi >= 0 && !gs.houses[hi].filled && !homeGatorOut(gs, hi)) return { ok: true, value: 1e6 + WATCH_HORIZON }
        return { ok: true, value: 1 } // wall or water at the homes row = a loss
    } else if (row >= RIVER_TOP && row <= RIVER_BOT) {
        // #9402 — the seat never lands in a gator's mouth zone: supportedAtT
        // below denies the zone (jaws open or not), so a landing there scores
        // as the splash it would be. The tail of an open-jawed gator is safe
        // ground and scores like any other back — rejecting the whole lane
        // while the jaws are open deadlocked the candidate set (every option
        // value-2, tie-break hopped up into the turtles).
        if (supportedAtT(gs, row, x, 0, m)) riding = row - RIVER_TOP
        else return { ok: true, value: 2 } // splash on landing
    }
    if (crushedAtT(gs, row, x, 0, m)) return { ok: true, value: 1 }

    const r = greedyRun(gs, m, 1, row, x, riding, gs.timeLeft)
    if (r.home) return { ok: true, value: 1e6 + (WATCH_HORIZON - r.home) }
    let survived = r.died
    let bestD = r.bestDist
    // A frog still riding at the horizon end gets its carry-out projected: the
    // slow log lanes reach an edge well past the scan window, and the exact tick
    // the board drops it is pure scalar arithmetic (drift + dive phase).
    if (!survived && r.riding >= 0) {
        const lane = gs.riverLanes[r.riding]
        let xx = r.x
        for (let dt = WATCH_HORIZON + 1; dt < DRIFT_CAP; dt++) {
            xx += lane.dir * lane.speed * m
            const dd = distToBank(gs, xx)
            if (dd < bestD) bestD = dd
            if (lane.dive && mod(lane.t + dt, DIVE_CYCLE) >= DIVE_UP) { survived = dt; break }
            // #9402 — the carried ride ends in the jaws if the mouth opens on it.
            if (lane.kind === 'gator' && gatorMouthAt(gs, RIVER_TOP + r.riding, xx, dt, m)) { survived = dt; break }
            // #12443 — and ends the same way on the sweep or the spot.
            if (snakeZoneAt(gs, RIVER_TOP + r.riding, xx, dt, m)) { survived = dt; break }
            if (otterZoneAt(gs, RIVER_TOP + r.riding, xx, dt, m)) { survived = dt; break }
            if (xx < CELL * 0.4 || xx > W - CELL * 0.4) { survived = dt; break }
        }
    }
    survived = survived || DRIFT_CAP
    let value = survived * 10 + (START_ROW - row) * 50
    // #2869 park-loop rank fix: when the landing's own lane drifts away from
    // EVERY open house column, the row bonus is a lie — the nearer row rides
    // further from home, and hold-vs-escape candidates tie at the clock cap, so
    // the +50 alone kept picking the away-carrying ride (seed 1970: row 1 held
    // over the -1,1 descent onto the left-bound lane for whole clocks). Rank by
    // ground actually made toward the bank: survived ticks still lead, then px
    // gained (5 px = 1 tick, capped below any row shift). No rand, pure scalar.
    if (row >= RIVER_TOP && row <= RIVER_BOT && ridesAway(gs, row, x)) {
        value = survived * 10 + (distToBank(gs, x) - bestD) * 0.2
    }
    return { ok: true, value }
}

// Candidate order IS the tie-break: forward first, then the diagonals that
// keep climbing, then wait, then the sidesteps, and last the descents — the
// shuffle-back the shuffle play reserves for when forward is out of road.
const CANDIDATES = [[0, -1], [1, -1], [-1, -1], [0, 0], [1, 0], [-1, 0], [0, 1], [1, 1], [-1, 1]]

// Reactive against live state every tick (Rogue law): seats anywhere, steers
// back, re-seats from exactly there. No rand — fully deterministic, so the
// Node sweep and the seat drive one identical policy. Null = hold (or the
// life/frog is not steerable: honest wait for the respawn).
export function watchStep(gs) {
    if (gs.over || gs.attract) return null
    if (gs.frog.state !== 'alive') return null
    let best = null
    let bestV = -Infinity
    for (const [dx, dy] of CANDIDATES) {
        const r = rollout(gs, dx, dy)
        if (!r.ok) continue
        if (r.value > bestV) { bestV = r.value; best = [dx, dy] }
    }
    if (!best) return null
    if (best[0] === 0 && best[1] === 0) return null
    return { dx: best[0], dy: best[1] }
}

// ---------------------------------------------------------------------------
// One full play tick, lifted verbatim from index.jsx update() (#1637 b25) so
// froggercheck proves the SHIPPED physics: lane march (dive phase included),
// the frog's riding/crush/off-board/clock rules, the attract demo's cadence,
// home/lives/level sequencing. Mutates gs; returns the events index.jsx turns
// into sound. `humanHop` (from a keydown) is applied before physics, exactly
// where a press landed between frames pre-lift.
// ---------------------------------------------------------------------------
export function tickFrogger(gs, humanHop = null) {
    const ev = { hopped: 0, died: null, home: 0, fly: false, level: false, beep: false, over: false,
        enter: 0, bonus: 0, handoff: 0, winner: 0, frozen: false, lady: false, ladyPick: false }
    gs.tickN++
    const frog = gs.frog
    if (frog.animT > 0) frog.animT--
    if (gs.banner > 0) gs.banner--
    // #3676 gap 0 — the row-entry tell: the whole field holds still (lanes,
    // clock and all — the pause costs the player nothing) while the frog
    // rotates. Inputs during the hold are dropped, as on the arcade board.
    if (gs.freeze > 0) { gs.freeze--; ev.frozen = true; return ev }
    const m = speedMult(gs.level)
    gs.riverLanes.forEach(lane => {
        lane.t++
        lane.items.forEach(it => { it.x += lane.dir * lane.speed * m })
    })
    Object.values(gs.roadLanes).forEach(lane => {
        lane.items.forEach(it => { it.x += lane.dir * lane.speed * m })
    })
    if (gs.levelFlash > 0) gs.levelFlash--

    if (gs.attract) {
        gs.demoTick++
        if (gs.demoTick >= DEMO_EVERY) {
            gs.demoTick = 0
            demoStep(gs)
        }
        if (frog.state === 'dying' && --frog.deadT <= 0) resetFrog(gs)
        if (frog.state === 'home' && --frog.deadT <= 0) resetFrog(gs)
        return ev
    }

    if (gs.over) { ev.over = true; return ev }

    if (humanHop) {
        const r = hop(gs, humanHop.dx, humanHop.dy)
        if (r) stamp(ev, r)
    } else if (gs.watching) {
        const act = watchStep(gs)
        if (act) {
            const r = hop(gs, act.dx, act.dy)
            if (r) stamp(ev, r)
        }
    }

    if (frog.state === 'alive') {
        if (frog.riding >= 0) {
            const lane = gs.riverLanes[frog.riding]
            frog.x += lane.dir * lane.speed * m
            if (!surfaced(lane)) { die(gs, 'water'); ev.died = 'water' }
            // #9402 — the ride drifts the frog into the jaws: standing in an
            // open mouth kills exactly like landing in one.
            else if (lane.kind === 'gator' && gatorMouthAt(gs, frog.row, frog.x)) { die(gs, 'gator'); ev.died = 'gator' }
            // #12443 — the drift carries the rider into the sweep or the spot
            // the same way: every river death cause gets its own honest event.
            else if (snakeZoneAt(gs, frog.row, frog.x)) { die(gs, 'snake'); ev.died = 'snake' }
            else if (otterZoneAt(gs, frog.row, frog.x)) { die(gs, 'otter'); ev.died = 'otter' }
        }
        if (frog.state === 'alive') {
            if (crushAt(gs, frog.row, frog.x)) { die(gs, 'car'); ev.died = 'car' }
            if (frog.state === 'alive') {
                if (frog.x < CELL * 0.4 || frog.x > W - CELL * 0.4) { die(gs, 'off'); ev.died = 'off' }
                gs.timeLeft--
                if (gs.timeLeft <= 0) { die(gs, 'time'); ev.died = 'time' }
                else if (gs.timeLeft < 5 * 60 && gs.timeLeft % 60 === 0) ev.beep = true
                // #3692 — lady frog pickup (§Gameplay): standing on her log
                // takes her along. Checked only in the deepest alive branch —
                // a crush, splash or time-out this tick never rings the pickup
                // jingle over a death (the event-honesty law, #3676).
                if (gs.lady && !frog.lady && frog.riding === gs.lady.lane) {
                    const sp = spansOf(gs.riverLanes[gs.lady.lane])[gs.lady.idx]
                    if (sp && frog.x >= sp.x + 2 && frog.x <= sp.x + sp.w - 2) {
                        frog.lady = true
                        ev.ladyPick = true
                    }
                }
            }
        }
    } else if (frog.state === 'dying') {
        if (gs.over) return ev // frozen splat under the GAME OVER screen
        if (--frog.deadT <= 0) {
            const r = nextLife(gs)
            if (r === 'handoff') ev.handoff = gs.player
            if (gs.over) { ev.over = true; ev.winner = gs.winner }
        }
    } else if (frog.state === 'home') {
        if (--frog.deadT <= 0) {
            if (gs.houses.every(h => h.filled)) { completeLevel(gs); ev.level = true }
            else resetFrog(gs)
        }
    }
    return ev
}

// Fold a hop() result into the event bag (sound contract for index.jsx).
function stamp(ev, r) {
    if (r.kind === 'hopped') { ev.hopped = r.row; if (r.enter) ev.enter = r.row }
    else if (r.kind === 'died') ev.died = r.cause
    else if (r.kind === 'home') { ev.home = 1; if (r.fly) ev.fly = true; if (r.bonus) ev.bonus = r.bonus; if (r.lady) ev.lady = true }
}
