// sim.js — PRINCE OF PERSIA EX: the pure deterministic engine, step(g, input)
// at 60 Hz. The 1989 rules (Broderbund, Jordan Mechner) taken further: the
// ledge is caught automatically as you fall toward it and the climb-over is
// one fluid motion (the recent-PoP fluidity the #7243 ask names), but the
// hour still owns everything — no lives, death restarts the level while the
// clock keeps running, falls are measured in floors, and the exit is a door
// you reach on foot. No randomness anywhere: the same inputs replay exactly.
//
// Units: pixels and ticks. The prince's (x, y) is his FEET CENTRE; the body
// is BODY_W × BODY_H above it. The level grid is TILE px per cell.

import { LEVELS } from './levels.js'

export const CFG = {
    TILE: 48,
    GRAV: 0.5,
    JUMP_V: 10.5,          // tap-jump apex ≈ 110 px (2.3 floors)
    JUMP_HOLD_G: 0.6,      // gravity while rising WITH jump held (apex ≈ 183 px)
    RUN_MAX: 3.6,
    RUN_ACCEL: 0.16,
    SKID: 0.3,             // decel when reversing a run
    FRICTION: 0.22,
    AIR_ACCEL: 0.09,
    VMAX_FALL: 13,
    BODY_W: 20,
    BODY_H: 44,
    HANG_REACH: 15,        // px past the body edge a ledge top may be caught
    HANG_DROP: 62,         // feet hang this far below the ledge top (arms up)
    CLIMB_TICKS: 26,
    GRAB_COOLDOWN: 14,     // ticks after a release/hang-jump before re-grabbing
    FALL_HURT: 2,          // floors of fall that draw blood (1989: two costs blood)
    FALL_DEATH: 3,         // floors of fall that kill (1989: three kills)
    DYING_TICKS: 96,
    CLEAR_TICKS: 70,
    clock: 60 * 60 * 60,   // one hour; 1 tick = 1 second of game time
    startHP: 3,
}

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0)

export function makeGame(levelIndex = 0, opts = {}) {
    const level = LEVELS[((levelIndex % LEVELS.length) + LEVELS.length) % LEVELS.length]
    const g = {
        tick: 0,
        levelIndex,
        level,
        W: level.W,
        H: level.H,
        p: {
            x: level.start.c * CFG.TILE + CFG.TILE / 2,
            y: (level.start.r + 1) * CFG.TILE,
            vx: 0, vy: 0,
            facing: 1,
            onGround: true,
            state: 'idle',            // idle|run|jump|fall|hang|climb|dying
            hangCol: -1, hangRow: -1, hangX: 0, hangY: 0,
            climbT: 0,
            fallFrom: 0,
            grabCD: 0,
            hurtT: 0,
            hp: opts.hp ?? CFG.startHP,
            maxHP: CFG.startHP,
            jumpHeld: false,
            deathReason: null,
        },
        status: 'play',               // play|dying|clear|won|lost
        statusT: 0,
        clock: opts.clock ?? CFG.clock,
        events: [],
    }
    return g
}

// Stage 2a of #7243: below the grid is the VOID, not bedrock. A hole punched
// in the floor row is a bottomless shaft — step() kills the fall. Spikes
// (value 2) are SOLID like stone but kill on touch, so they block a move the
// same way and the prince dies standing on them just as he dies walking into
// their flank (the 1989 rebuild's rule: solid but lethal — jump the run).
export const isSolid = (g, c, r) =>
    c < 0 || c >= g.W ? true : r < 0 || r >= g.H ? false : g.level.solid[r * g.W + c] === 1 || g.level.solid[r * g.W + c] === 2

// ---- collision ------------------------------------------------------------

function moveX(g, dx) {
    const p = g.p
    if (dx === 0) return
    p.x += dx
    const t = p.y - CFG.BODY_H + 6
    const b = p.y - 2
    const r0 = Math.floor(t / CFG.TILE)
    const r1 = Math.floor(b / CFG.TILE)
    if (dx > 0) {
        const c = Math.floor((p.x + CFG.BODY_W / 2) / CFG.TILE)
        for (let r = r0; r <= r1; r++) {
            if (isSolid(g, c, r)) { p.x = c * CFG.TILE - CFG.BODY_W / 2 - 0.01; p.vx = 0; return }
        }
    } else {
        const c = Math.floor((p.x - CFG.BODY_W / 2) / CFG.TILE)
        for (let r = r0; r <= r1; r++) {
            if (isSolid(g, c, r)) { p.x = (c + 1) * CFG.TILE + CFG.BODY_W / 2 + 0.01; p.vx = 0; return }
        }
    }
}

// returns true when the move landed on floor
function moveY(g, dy) {
    const p = g.p
    p.y += dy
    const l = p.x - CFG.BODY_W / 2 + 3
    const r = p.x + CFG.BODY_W / 2 - 3
    const c0 = Math.floor(l / CFG.TILE)
    const c1 = Math.floor(r / CFG.TILE)
    if (dy > 0) {
        const row = Math.floor(p.y / CFG.TILE)
        for (let c = c0; c <= c1; c++) {
            if (isSolid(g, c, row)) {
                p.y = row * CFG.TILE - 0.01
                p.vy = 0
                return true
            }
        }
        return false
    }
    if (dy < 0) {
        const row = Math.floor((p.y - CFG.BODY_H) / CFG.TILE)
        for (let c = c0; c <= c1; c++) {
            if (isSolid(g, c, row)) {
                p.y = (row + 1) * CFG.TILE + CFG.BODY_H
                p.vy = 0
                return false
            }
        }
    }
    return false
}

// the row of floor under the feet (the surface a landing snaps to), or -1
function grounded(g) {
    const p = g.p
    if (p.vy < 0) return -1
    const l = p.x - CFG.BODY_W / 2 + 3
    const r = p.x + CFG.BODY_W / 2 - 3
    const row = Math.floor((p.y + 1) / CFG.TILE)
    for (let c = Math.floor(l / CFG.TILE); c <= Math.floor(r / CFG.TILE); c++) {
        if (isSolid(g, c, row)) return row
    }
    return -1
}

// does the prince touch a spike? The body box runs 1 px wide on each side and
// 1 px below the feet, so the flank-blocked press against a spike run kills on
// contact (the block parks the body exactly at the spike's face) and so does
// standing or landing on top of one. Jumping the run keeps the box above the
// spike row and reads clean.
function spikeAt(g) {
    const p = g.p
    const c0 = Math.floor((p.x - CFG.BODY_W / 2 - 1) / CFG.TILE)
    const c1 = Math.floor((p.x + CFG.BODY_W / 2 + 1) / CFG.TILE)
    const r0 = Math.floor((p.y - CFG.BODY_H) / CFG.TILE)
    const r1 = Math.floor((p.y + 1) / CFG.TILE)
    for (let r = r0; r <= r1; r++) {
        if (r < 0 || r >= g.H) continue
        for (let c = c0; c <= c1; c++) {
            if (c < 0 || c >= g.W) continue
            if (g.level.solid[r * g.W + c] === 2) return true
        }
    }
    return false
}

// ---- outcomes --------------------------------------------------------------

function die(g, why) {
    const p = g.p
    p.state = 'dying'
    p.deathReason = why
    p.vx = 0
    p.vy = 0
    g.status = 'dying'
    g.statusT = 0
    g.events.push({ type: 'die', why })
}

function land(g) {
    const p = g.p
    // the landing snap sits 0.01 px above the tile top, so the floor count
    // carries a hair of epsilon — a true two-floor fall must not read 1.9998
    const fall = (p.y - p.fallFrom + 0.05) / CFG.TILE
    p.onGround = true
    p.state = 'idle'
    p.vy = 0
    if (fall >= CFG.FALL_DEATH) { die(g, 'fall'); return }
    if (fall >= CFG.FALL_HURT) {
        p.hp--
        p.hurtT = 26
        g.events.push({ type: 'hurt', fall: +fall.toFixed(1) })
        if (p.hp <= 0) { die(g, 'fall'); return }
    }
    g.events.push({ type: 'land', fall: +fall.toFixed(1) })
}

function reloadLevel(g) {
    const fresh = makeGame(g.levelIndex, { clock: g.clock, hp: g.p.maxHP })
    g.p = fresh.p
    g.status = 'play'
    g.statusT = 0
    g.level = fresh.level
    g.levelIndex = fresh.levelIndex
    g.W = fresh.W
    g.H = fresh.H
    g.events.push({ type: 'restart' })
}

function advance(g) {
    if (g.levelIndex + 1 >= LEVELS.length) {
        g.status = 'won'
        g.events.push({ type: 'win' })
    } else {
        const next = makeGame(g.levelIndex + 1, { clock: g.clock })
        g.p = next.p
        g.level = next.level
        g.levelIndex = next.levelIndex
        g.W = next.W
        g.H = next.H
        g.status = 'play'
        g.statusT = 0
        g.events.push({ type: 'next' })
    }
}

// ---- the ledge grammar -----------------------------------------------------

function tryGrab(g) {
    const p = g.p
    const T = CFG.TILE
    // one side only — the side you face. Steering away while falling is the
    // leap of faith: no grab, straight down, and the floors are measured.
    const side = p.facing
    const col = Math.floor((p.x + side * (CFG.BODY_W / 2 + 4)) / T)
    const topLo = p.y - 4          // ledge top at or just above the feet …
    const topHi = p.y + CFG.HANG_DROP + 6  // … down to a full hang below
    for (let row = Math.floor(topLo / T); row <= Math.floor(topHi / T); row++) {
        if (!isSolid(g, col, row)) continue
        if (isSolid(g, col, row - 1)) continue          // not a ledge top
        // it must be a WALL face, not the floor he is about to land on: the
        // course below the ledge top has to exist inside the grid (the court's
        // bedrock under the bottom row does not count)
        if (row + 1 >= g.H || !isSolid(g, col, row + 1)) continue
        const topY = row * T
        if (topY < topLo || topY > topHi) continue
        // the gap between the body edge and the wall face: pressing the face
        // (≈0) catches, falling onto the top (body over the column, gap very
        // negative) is a landing, not a grab, and out-of-reach is out of reach
        const edge = side > 0 ? p.x + CFG.BODY_W / 2 : p.x - CFG.BODY_W / 2
        const faceX = side > 0 ? col * T : (col + 1) * T
        const gap = side > 0 ? faceX - edge : edge - faceX
        if (gap < -4 || gap > CFG.HANG_REACH) continue
        // caught it: settle into the hang over the next ticks (no teleport)
        p.state = 'hang'
        p.hangCol = col
        p.hangRow = row
        p.hangX = p.x
        p.hangY = topY + CFG.HANG_DROP
        p.vx = 0
        p.vy = 0
        p.facing = side
        p.onGround = false
        g.events.push({ type: 'grab', c: col, r: row })
        return
    }
}

function stepHang(g, inp, jumpEdge) {
    const p = g.p
    // settle into the hang
    p.y += (p.hangY - p.y) * 0.25
    p.vy = 0
    if (jumpEdge) {
        // hang-jump: push off the wall — the cooldown is what makes the
        // leap of faith a commit, not an accident
        p.state = 'fall'
        p.vy = -8.6
        p.vx = -p.facing * 2.4
        p.fallFrom = p.y
        p.grabCD = CFG.GRAB_COOLDOWN + 6
        g.events.push({ type: 'jump', hang: true })
        return
    }
    if (inp.up) {
        p.state = 'climb'
        p.climbT = 0
        p.climbFromY = p.y
        p.climbFromX = p.x
        g.events.push({ type: 'climb' })
        return
    }
    if (inp.down) {
        p.state = 'fall'
        p.vy = 1
        p.fallFrom = p.y
        p.grabCD = CFG.GRAB_COOLDOWN
        g.events.push({ type: 'drop' })
        return
    }
    // shimmy along the ledge edge
    const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0)
    if (dir !== 0) p.x = clamp(p.x + dir * 0.7, p.hangX - 9, p.hangX + 9)
    p.vx = 0
}

function stepClimb(g) {
    const p = g.p
    const T = CFG.TILE
    p.climbT++
    const k = clamp(p.climbT / CFG.CLIMB_TICKS, 0, 1)
    const e = k * k * (3 - 2 * k) // smoothstep — the fluid pull-over
    // the body rises first and swings over the top last, so it never clips
    // the ledge corner mid-climb
    const kx = clamp((k - 0.55) / 0.45, 0, 1)
    const ex = kx * kx
    const topY = p.hangRow * T
    const landX = clamp(p.x, p.hangCol * T + CFG.BODY_W / 2 + 2, (p.hangCol + 1) * T - CFG.BODY_W / 2 - 2)
    p.y = p.climbFromY + (topY - p.climbFromY) * e
    p.x = p.climbFromX + (landX - p.climbFromX) * ex
    if (p.climbT >= CFG.CLIMB_TICKS) {
        p.y = topY - 0.01
        p.x = landX
        p.state = 'idle'
        p.onGround = true
        p.vx = 0
        p.vy = 0
        g.events.push({ type: 'climbed' })
    }
}

// ---- ground and air ----------------------------------------------------------

function stepAirOrGround(g, inp, jumpEdge) {
    const p = g.p
    const dir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0)
    if (dir !== 0) p.facing = dir

    // horizontal: run builds, reverse skids, air keeps a little steer
    if (dir !== 0) {
        const reversing = sign(p.vx) === -dir && Math.abs(p.vx) > 0.5
        const a = p.onGround ? (reversing ? CFG.SKID : CFG.RUN_ACCEL) : CFG.AIR_ACCEL
        p.vx += dir * a
        if (sign(p.vx) === dir && Math.abs(p.vx) > CFG.RUN_MAX) p.vx = dir * CFG.RUN_MAX
    } else if (p.onGround) {
        if (Math.abs(p.vx) <= CFG.FRICTION) p.vx = 0
        else p.vx -= sign(p.vx) * CFG.FRICTION
    }

    // jump — hold to fly farther (variable gravity while rising)
    if (jumpEdge && p.onGround) {
        p.vy = -CFG.JUMP_V
        p.onGround = false
        p.state = 'jump'
        p.fallFrom = p.y
        g.events.push({ type: 'jump' })
    }

    const grav = CFG.GRAV * (p.vy < 0 && inp.jump ? CFG.JUMP_HOLD_G : 1)
    p.vy = Math.min(p.vy + grav, CFG.VMAX_FALL)

    const wasGround = p.onGround
    const yBefore = p.y
    moveX(g, p.vx)
    const landed = moveY(g, p.vy)

    if (landed) {
        if (wasGround || p.state === 'run' || p.state === 'idle') {
            // already walking this floor — settle, no fall math, no re-land
            p.onGround = true
            p.state = Math.abs(p.vx) > 0.3 ? 'run' : 'idle'
        } else {
            land(g)
        }
    } else {
        // walked or fell off an edge: remember where the fall began
        if (wasGround && !p.onGround && p.state !== 'jump') p.fallFrom = yBefore
        const row = grounded(g)
        p.onGround = row >= 0
        if (p.onGround) {
            // snap to the surface so the floor count is exact (the +1 probe
            // can fire a pixel early; a true two-floor fall must read 2)
            p.y = row * CFG.TILE - 0.01
            if (!wasGround) land(g) // settled onto floor without a downward collision
            else p.state = Math.abs(p.vx) > 0.3 ? 'run' : 'idle'
        } else {
            p.state = p.vy < 0 ? 'jump' : 'fall'
            if (p.vy > 1 && p.grabCD === 0) tryGrab(g)
        }
    }
    if (p.onGround && p.state !== 'dying' && p.state !== 'idle' && p.state !== 'run') {
        p.state = Math.abs(p.vx) > 0.3 ? 'run' : 'idle'
    }
}

// ---- the step -----------------------------------------------------------------

export function step(g, inp = {}) {
    if (g.status !== 'play') {
        g.statusT++
        if (g.status === 'dying' && g.statusT > CFG.DYING_TICKS) reloadLevel(g)
        if (g.status === 'clear' && g.statusT > CFG.CLEAR_TICKS) advance(g)
        g.tick++
        return
    }
    const p = g.p
    g.tick++

    // the hour owns everything — it runs through deaths and restarts alike.
    // Sunrise, though, ends the run: 'lost' is terminal (the original's rule),
    // while a death merely restarts the court with the hour still draining.
    g.clock--
    if (g.clock <= 0) {
        g.clock = 0
        g.status = 'lost'
        g.statusT = 0
        p.state = 'dying'
        p.deathReason = 'time'
        p.vx = 0
        p.vy = 0
        g.events.push({ type: 'die', why: 'time' })
        return
    }

    const jumpEdge = !!inp.jump && !p.jumpHeld
    p.jumpHeld = !!inp.jump
    if (p.hurtT > 0) p.hurtT--
    if (p.grabCD > 0) p.grabCD--

    if (p.state === 'hang') stepHang(g, inp, jumpEdge)
    else if (p.state === 'climb') stepClimb(g)
    else if (p.state === 'dying') { /* handled by status */ }
    else stepAirOrGround(g, inp, jumpEdge)

    // stage 2a's two teeth: below the grid is the void (a hole in the floor
    // row is a bottomless shaft), and a spike is solid but lethal on touch.
    // Both are checked here so every state — run, fall, hang, climb — obeys.
    if (g.status === 'play' && p.state !== 'dying') {
        if (p.y > g.H * CFG.TILE) die(g, 'void')
        else if (spikeAt(g)) die(g, 'spike')
    }

    // the exit door: reach it on foot and the court is cleared
    if (g.status === 'play' && p.state !== 'dying') {
        const ec = g.level.exit.c
        const er = g.level.exit.r
        const l = p.x - CFG.BODY_W / 2
        const r = p.x + CFG.BODY_W / 2
        const t = p.y - CFG.BODY_H
        if (r > ec * CFG.TILE + 8 && l < (ec + 1) * CFG.TILE - 8 &&
            p.y > er * CFG.TILE + 4 && t < (er + 1) * CFG.TILE) {
            g.status = 'clear'
            g.statusT = 0
            p.vx = 0
            g.events.push({ type: 'clear' })
        }
    }
}

// ---- read-outs ------------------------------------------------------------------

export function clockText(g) {
    const s = Math.max(0, g.clock)
    const m = Math.floor(s / 3600)
    const sec = Math.floor((s % 3600) / 60)
    return `${m}:${String(sec).padStart(2, '0')}`
}

export function stateHash(g) {
    const p = g.p
    const s = `${g.tick}|${g.clock}|${g.status}|${g.levelIndex}|${p.x.toFixed(2)}|${p.y.toFixed(2)}|${p.vx.toFixed(2)}|${p.vy.toFixed(2)}|${p.hp}|${p.state}|${p.facing}|${p.hangCol}|${p.hangRow}|${p.climbT}|${p.deathReason || ''}`
    let h = 5381
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
    return h >>> 0
}

// deep enough for the DebugKit's prognosis: the level grid is shared (never
// mutated), the prince and the clock are copied, events are dropped
export function cloneGame(g) {
    return { ...g, p: { ...g.p }, events: [] }
}

export { LEVELS }