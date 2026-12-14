// WEAKNESS WHEEL — THE SCRAPYARD LINE (slice 1) in pure, deterministic ticks.
// No Math.random, no Date, no DOM: the same tick sequence in and out of a
// browser, which lets scripts/weaknesswheelcheck.mjs audit the rules offline —
// and lets the attract demo be the same autopilot that clears the line.
//
// Slice 1 is the body that will carry the wheel: VOLT-9 runs the scrapyard
// line — run, jump, slide, and a bolt cannon with FINITE ammo refilled from
// pickup cells. RUSTER walkers take three hits and burst. Die, and the line
// you died on restarts (the stage-death law). No weapons yet — the boss
// weapons and the weakness-wheel damage table are the next slices.
//
// The laws this file owns (the issue's spec):
//   run / jump / slide   — the run-and-gun body, slide = down + jump, sparks
//   finite cannon        — one ammo per bolt, cells (+6) and RUSTER drops (+4)
//   walker: 3 hits       — then it bursts and drops a cell
//   stage death          — death burst, then the stage restarts
//   the gate             — reach the end of the line and the stage is clear

export const W = 256, H = 240
export const TILE = 16
export const STAGE_W = 1920
export const GROUND_Y = 196            // the deck every ground segment shares
export const FIXED_DT = 1000 / 60

export const SPAWN_X = 40
export const PLAYER_W = 20, PLAYER_H = 26
export const RUN_SPEED = 1.7
export const JUMP_VY = -5.6
export const GRAVITY = 0.24
export const SLIDE_SPEED = 2.9
export const SLIDE_TICKS = 26
export const SLIDE_H = 14              // the slide's low profile
export const SLIDE_CD = 12

export const PLAYER_HP = 16
export const MAX_AMMO = 16
export const START_AMMO = 16
export const FIRE_COOLDOWN = 10
export const BOLT_SPEED = 5.2
export const BOLT_W = 8, BOLT_H = 3

export const WALKER_W = 22, WALKER_H = 24
export const WALKER_HP = 3
export const WALKER_PATROL = 0.7
export const WALKER_CHARGE = 1.5
export const WALKER_AGRESS = 100       // charge range, same level
export const WALKER_TELEGRAPH = 2      // ticks of wind-up before the first charge tick
export const CONTACT_DMG = 4
export const KNOCKBACK = 12
export const INVULN_TICKS = 70
export const SPAWN_GRACE = 40

export const DEATH_TICKS = 55
export const PIT_Y = H + 24            // the death plane below the line

export const GOAL_X = 1856
export const GATE_BONUS = 1000
export const KILL_SCORE = 200
export const PICKUP_AMMO = 6
export const DROP_AMMO = 4

// The line: four ground segments, three 48px pits, five girder platforms.
export const GROUNDS = [
    { x: 0, w: 560 },
    { x: 608, w: 400 },
    { x: 1056, w: 368 },
    { x: 1472, w: 448 },
]
export const GIRDERS = [
    { x: 288, y: 152, w: 80 },
    { x: 736, y: 144, w: 96 },
    { x: 1184, y: 152, w: 80 },
    { x: 1616, y: 160, w: 64 },
    { x: 1728, y: 144, w: 64 },
]
// Ammo cells: two on the running line, two up on the girders (the explore tax).
export const CELLS = [
    { x: 500, y: GROUND_Y - 10 },
    { x: 1120, y: GROUND_Y - 10 },
    { x: 320, y: 142 },
    { x: 1220, y: 142 },
]
// The RUSTER garrison: three walkers, each patrolling its own segment.
export const WALKER_POSTS = [
    { x: 430, min: 360, max: 540 },
    { x: 900, min: 820, max: 990 },
    { x: 1330, min: 1240, max: 1410 },
]

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)

export function makeGame() {
    const gs = {
        tick: 0,
        phase: 'play',                 // play | dying | won
        phaseT: 0,
        deaths: 0,
        score: 0,
        events: [],
        end: null,                     // { reason: 'gate' }
        player: {
            x: SPAWN_X, y: GROUND_Y, vy: 0, face: 1,
            hp: PLAYER_HP, ammo: START_AMMO,
            state: 'idle',             // idle | run | air | slide
            stateT: 0, anim: 0,
            grounded: true,
            invuln: SPAWN_GRACE,
            cooldown: 0, slideCd: 0,
            prevA: false, prevB: false,
        },
        walkers: WALKER_POSTS.map((w) => ({
            x: w.x, min: w.min, max: w.max, face: -1,
            hp: WALKER_HP, alive: true, state: 'patrol', anim: 0, hitT: 0, telegraphT: 0,
        })),
        bolts: [],
        cells: CELLS.map((c) => ({ x: c.x, y: c.y, drop: false, vy: 0, rest: true })),
    }
    return gs
}

// The stage-death law: die, and the stage you died on restarts — fresh body,
// fresh ammo, fresh garrison, restored cells. The run's score and death count
// ride along; the line itself starts over.
function resetStage(gs) {
    const p = gs.player
    p.x = SPAWN_X; p.y = GROUND_Y; p.vy = 0; p.face = 1
    p.hp = PLAYER_HP; p.ammo = START_AMMO
    p.state = 'idle'; p.stateT = 0; p.anim = 0
    p.grounded = true; p.invuln = SPAWN_GRACE
    p.cooldown = 0; p.slideCd = 0; p.prevA = false; p.prevB = false
    gs.walkers = WALKER_POSTS.map((w) => ({
        x: w.x, min: w.min, max: w.max, face: -1,
        hp: WALKER_HP, alive: true, state: 'patrol', anim: 0, hitT: 0, telegraphT: 0,
    }))
    gs.bolts = []
    gs.cells = CELLS.map((c) => ({ x: c.x, y: c.y, drop: false, vy: 0, rest: true }))
    gs.phase = 'play'
    gs.phaseT = 0
    gs.events.push({ t: 'respawn' })
}

function playerDies(gs, how) {
    const p = gs.player
    gs.phase = 'dying'
    gs.phaseT = DEATH_TICKS
    gs.deaths++
    p.state = 'dead'
    p.stateT = 0
    gs.events.push({ t: 'death', how, x: p.x, y: p.y - PLAYER_H / 2 })
}

function groundAt(x) {
    for (const g of GROUNDS) if (x >= g.x && x <= g.x + g.w) return g
    return null
}

// One-way girder tops: land only when falling onto them from above.
function landOn(gs, p, prevFeet) {
    if (p.vy < 0) return false
    const feet = p.y
    // the deck
    if (prevFeet <= GROUND_Y && feet >= GROUND_Y) {
        const g = groundAt(p.x + PLAYER_W / 2) || groundAt(p.x) || groundAt(p.x + PLAYER_W)
        if (g) {
            const impact = p.vy
            p.y = GROUND_Y; p.vy = 0
            if (impact > 4) gs.events.push({ t: 'land' })
            return true
        }
    }
    // girder tops
    for (const gd of GIRDERS) {
        if (prevFeet <= gd.y && feet >= gd.y &&
            p.x + PLAYER_W > gd.x + 2 && p.x < gd.x + gd.w - 2) {
            const impact = p.vy
            p.y = gd.y; p.vy = 0
            if (impact > 4) gs.events.push({ t: 'land' })
            return true
        }
    }
    return false
}

export function step(gs, input = {}) {
    gs.tick++
    if (gs.phase === 'won') return gs
    if (gs.phase === 'dying') {
        gs.phaseT--
        if (gs.phaseT <= 0) resetStage(gs)
        return gs
    }

    const p = gs.player
    const left = !!input.left, right = !!input.right, down = !!input.down
    const aEdge = !!input.a && !p.prevA
    const bEdge = !!input.b && !p.prevB
    p.prevA = !!input.a; p.prevB = !!input.b
    if (p.invuln > 0) p.invuln--
    if (p.cooldown > 0) p.cooldown--
    if (p.slideCd > 0) p.slideCd--

    const prevFeet = p.y
    const moving = left || right

    // ---- the body ------------------------------------------------------
    if (p.state === 'slide') {
        p.stateT++
        p.x += p.face * SLIDE_SPEED
        p.anim = (p.anim + 1) % 8
        const ended = p.stateT >= SLIDE_TICKS || !groundedUnder(gs, p)
        if (ended) { p.state = 'idle'; p.stateT = 0; p.slideCd = SLIDE_CD }
    } else {
        // the cannon — finite ammo, hold to keep firing, a dry click on the press
        if (input.b && p.cooldown <= 0 && p.ammo > 0 && p.state !== 'slide') {
            p.ammo--
            p.cooldown = FIRE_COOLDOWN
            gs.bolts.push({
                x: p.x + (p.face > 0 ? PLAYER_W + 2 : -BOLT_W - 2),
                y: p.y - 16, vx: p.face * BOLT_SPEED, life: 0,
            })
            gs.events.push({ t: 'fire', x: p.x, y: p.y - 16 })
        } else if (bEdge && p.ammo <= 0) {
            gs.events.push({ t: 'empty' })
        }
        // jump / slide — the press edge, never the hold
        if (aEdge) {
            if (p.grounded && down && moving && p.slideCd <= 0) {
                p.state = 'slide'; p.stateT = 0
                p.face = right ? 1 : -1
                gs.events.push({ t: 'slide', x: p.x, y: p.y })
            } else if (p.grounded) {
                p.vy = JUMP_VY
                p.state = 'air'
                gs.events.push({ t: 'jump' })
            }
        }
        if (p.state !== 'slide') {
            if (moving) {
                p.x += (right ? 1 : -1) * RUN_SPEED
                p.face = right ? 1 : -1
                // the jump tick owns its state: 'air' is never overwritten by 'run'
                if (p.grounded && p.state !== 'air') { p.state = 'run'; p.anim = (p.anim + 1) % 8 }
            } else if (p.grounded && p.state !== 'air') {
                p.state = 'idle'; p.anim = 0
            }
            if (!p.grounded) {
                p.vy += GRAVITY
                p.state = 'air'
            }
        }
    }

    p.x = clamp(p.x, 8, STAGE_W - 8 - PLAYER_W)

    // ---- gravity and landing -------------------------------------------
    if (!p.grounded || p.state === 'air') {
        p.y += p.vy
    }
    const wasGrounded = p.grounded
    p.grounded = false
    if (landOn(gs, p, prevFeet)) {
        p.grounded = true
        if (p.state === 'air') { p.state = 'idle'; p.stateT = 0 }
    }
    // sliding off a ledge ends the slide (the ground check above)
    if (p.state === 'slide' && !wasGrounded && !p.grounded) {
        p.state = 'air'; p.stateT = 0; p.slideCd = SLIDE_CD
    }
    // the pit is a death plane, not a wall
    if (p.y > PIT_Y) { playerDies(gs, 'pit'); return gs }

    // ---- the RUSTER garrison --------------------------------------------
    for (const w of gs.walkers) {
        if (!w.alive) continue
        const dx = p.x + PLAYER_W / 2 - (w.x + WALKER_W / 2)
        const sameLevel = Math.abs(p.y - GROUND_Y) < 40
        const dist = Math.abs(dx)
        if (sameLevel && dist < WALKER_AGRESS && p.state !== 'dead') {
            if (w.state === 'charge') {
                w.x += Math.sign(dx) * WALKER_CHARGE
                w.face = Math.sign(dx) || w.face
            } else if (w.state === 'telegraph') {
                // the wind-up: planted, staring, eye hot — the lunge is coming
                w.face = Math.sign(dx) || w.face
                if (--w.telegraphT <= 0) {
                    w.state = 'charge'
                    w.x += Math.sign(dx) * WALKER_CHARGE
                }
            } else {
                w.state = 'telegraph'
                w.telegraphT = WALKER_TELEGRAPH
                w.face = Math.sign(dx) || w.face
            }
        } else {
            w.state = 'patrol'
            w.x += w.face * WALKER_PATROL
            if (w.x <= w.min) { w.x = w.min; w.face = 1 }
            if (w.x >= w.max) { w.x = w.max; w.face = -1 }
        }
        w.x = clamp(w.x, w.min, w.max)
        // the wind-up plants the tread — a moving tread reads as "still walking"
        if (w.state !== 'telegraph') w.anim = (w.anim + 1) % 8
        if (w.hitT > 0) w.hitT--
        // contact — the bite, the knockback, the mercy window
        if (p.invuln <= 0 && p.state !== 'dead' &&
            p.x < w.x + WALKER_W && p.x + PLAYER_W > w.x &&
            p.y > GROUND_Y - WALKER_H - 2 && p.y - PLAYER_H < GROUND_Y) {
            p.hp -= CONTACT_DMG
            p.invuln = INVULN_TICKS
            p.x = clamp(p.x + (p.x + PLAYER_W / 2 < w.x + WALKER_W / 2 ? -KNOCKBACK : KNOCKBACK), 8, STAGE_W - 8 - PLAYER_W)
            gs.events.push({ t: 'hurt', x: p.x, y: p.y - PLAYER_H / 2 })
            if (p.hp <= 0) { p.hp = 0; playerDies(gs, 'hurt'); return gs }
        }
    }

    // ---- the bolts -------------------------------------------------------
    gs.bolts = gs.bolts.filter((b) => {
        b.x += b.vx; b.life++
        if (b.x < -16 || b.x > STAGE_W + 16 || b.life > 300) return false
        for (const w of gs.walkers) {
            if (!w.alive) continue
            if (b.x < w.x + WALKER_W && b.x + BOLT_W > w.x &&
                b.y > GROUND_Y - WALKER_H && b.y - BOLT_H < GROUND_Y) {
                w.hp--
                w.hitT = 6
                if (w.hp <= 0) {
                    w.alive = false
                    gs.score += KILL_SCORE
                    gs.cells.push({ x: w.x + WALKER_W / 2, y: GROUND_Y - 30, drop: true, vy: 0, rest: false })
                    gs.events.push({ t: 'boom', x: w.x + WALKER_W / 2, y: GROUND_Y - WALKER_H / 2 })
                } else {
                    gs.events.push({ t: 'hit', x: w.x + WALKER_W / 2, y: GROUND_Y - WALKER_H / 2 })
                }
                return false
            }
        }
        return true
    })

    // ---- the cells ---------------------------------------------------------
    gs.cells = gs.cells.filter((c) => {
        if (c.drop && !c.rest) {
            c.vy += 0.3; c.y += c.vy
            if (c.y >= GROUND_Y - 8) { c.y = GROUND_Y - 8; c.vy = 0; c.rest = true }
        }
        if (p.x < c.x + 6 && p.x + PLAYER_W > c.x - 6 &&
            p.y > c.y - 6 && p.y - PLAYER_H < c.y + 6) {
            p.ammo = Math.min(MAX_AMMO, p.ammo + (c.drop ? DROP_AMMO : PICKUP_AMMO))
            gs.events.push({ t: 'pickup', x: c.x, y: c.y, how: c.drop ? 'drop' : 'cell' })
            return false
        }
        return true
    })

    // ---- the gate ----------------------------------------------------------
    if (p.x >= GOAL_X && p.grounded) {
        gs.phase = 'won'
        gs.score += GATE_BONUS
        gs.end = { reason: 'gate' }
        gs.events.push({ t: 'gate', x: GOAL_X })
    }
    return gs
}

function groundedUnder(gs, p) {
    if (p.y >= GROUND_Y && (groundAt(p.x + PLAYER_W / 2) || groundAt(p.x) || groundAt(p.x + PLAYER_W))) return true
    for (const gd of GIRDERS) {
        if (Math.abs(p.y - gd.y) < 1 && p.x + PLAYER_W > gd.x + 2 && p.x < gd.x + gd.w - 2) return true
    }
    return false
}

export function stateHash(gs) {
    const s = JSON.stringify({
        tick: gs.tick, phase: gs.phase, deaths: gs.deaths, score: gs.score,
        px: Math.round(gs.player.x * 100), py: Math.round(gs.player.y * 100),
        pvy: Math.round(gs.player.vy * 100),
        php: gs.player.hp, pa: gs.player.ammo, ps: gs.player.state, pf: gs.player.face,
        pg: gs.player.grounded ? 1 : 0, pi: gs.player.invuln, pc: gs.player.cooldown,
        w: gs.walkers.map((w) => `${Math.round(w.x * 100)},${w.hp},${w.alive ? 1 : 0},${w.state},${w.hitT}`),
        b: gs.bolts.map((b) => Math.round(b.x * 100)),
        c: gs.cells.map((c) => `${Math.round(c.x)},${Math.round(c.y)}`),
    })
    let h = 2166136261
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
    return (h >>> 0).toString(16)
}