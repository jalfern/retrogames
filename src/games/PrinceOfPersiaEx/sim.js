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

import { LEVELS, ROOM_W } from './levels.js'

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
    // ---- stage 2b of #7243: the duel (1989 rules, EX idioms) ----------------
    // The guard's numbers are the 1989 rebuild's, tick for tick: an 18-tick
    // wind-up telegraph, a hit window on ticks 13–19 of the lunge, a 44-tick
    // cool-down after the swing, and a parry that leaves the guard stunned for
    // 28. The prince answers with Strike (X / B — 24 ticks, live on 8–16, a
    // small lunge) and Block (Up while grounded — parries a swing in the
    // window and opens the guard). A guard's reach out-ranges the prince's
    // strike, so the duel is answered with timing, not with speed.
    GUARD_HP: 3,
    GUARD_WALK: 1.2,       // patrol and approach speed
    GUARD_SIGHT: 240,      // px — the guard sees the prince this far along its floor
    GUARD_REACH: 52,       // px — the trigger range (1989: reach + 8); the swing
                           // itself lands at REACH − 4 and the approach stops at
                           // REACH − 14, the old module's offsets
    GUARD_WIND: 18,
    GUARD_HIT0: 13,
    GUARD_HIT1: 19,
    GUARD_COOL: 44,
    GUARD_PATROL: 4,       // tiles of beat either side of the post
    PARRY_STUN: 28,
    STRIKE_DUR: 24,
    STRIKE_HIT0: 8,
    STRIKE_HIT1: 16,
    STRIKE_LUNGE: 1.6,
    STRIKE_LUNGE_T: 10,
    STRIKE_REACH: 44,
    // ---- stage 3 slice 1 of #7243: the flasks (the 1989 rebuild, ported) ------
    // Three of the rebuild's five potions land here: 'r' red (one heart back,
    // capped), '+' large red (a heart AND a max-heart — the reward), 'b' blue
    // poison (a heart lost; at zero, death by poison). The rebuild's 'f'
    // (fire aura) and 'u' (water reverse) are honest cuts — the EX grid is one
    // floor thick and has no water for them to live in. drinkT is animation-
    // only, as in the rebuild: drinking never locks the input.
    DRINK_TICKS: 26,
    FLASK_REACH: 8,        // px of grab slack past the body half-width (rebuild: HW + 8)
    MIRROR_REACH: 24,      // px of glass reach from the mirror's centre (the rebuild's mirrorReach, verbatim)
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
        // stage 3 slice 2: the room-flip chain — every court is nRooms rooms
        // of ROOM_W columns; the prince starts in room 0 and the camera locks
        // to it (the slab slam rides the 'room' event below)
        room: 0,
        nRooms: level.nRooms,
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
            maxHP: opts.maxHP ?? CFG.startHP,
            drinkT: 0,
            jumpHeld: false,
            deathReason: null,
            // stage 2b: the second verb. strikeT counts the swing's elapsed
            // ticks (1..STRIKE_DUR, 0 = no swing); block is the grounded Up
            // stance that parries a swing inside the guard's hit window.
            strikeT: 0,
            strikeHitDone: false,
            strikeHeld: false,
            block: false,
        },
        // stage 3 slice 1: the flasks of the court. Each is a copy of its
        // glyph — taken is per-run state, the grid itself is never mutated.
        pots: level.pots.map((pot) => ({ ...pot, taken: false })),
        // stage 2b: the guard post. A guard is patrol-bound to its post, sees
        // the prince along its own floor, winds up before it swings (the
        // telegraph is the whole lesson) and dies in GUARD_HP strikes.
        guards: level.guards.map((s) => ({
            x: s.c * CFG.TILE + CFG.TILE / 2,
            y: (s.r + 1) * CFG.TILE,
            homeC: s.c,
            room: Math.floor(s.c / ROOM_W),   // the room the guard owns (slice 2)
            dir: -1,
            facing: -1,
            state: 'patrol',          // patrol|alert|wind|cool|stunned|dead
            windT: 0, coolT: 0, stunT: 0, hurtT: 0,
            hp: CFG.GUARD_HP,
            dead: false,
        })),
        // stage 3 slice 3: the magic mirror fires once per court entry; the
        // rebuild's mirrorUsed — reset on every load (death and advance alike)
        mirrorUsed: false,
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
    // death restarts the court — at full health, and with the max-health the
    // flasks earned (the rebuild keeps bonusMax across deaths and rooms)
    const fresh = makeGame(g.levelIndex, { clock: g.clock, hp: g.p.maxHP, maxHP: g.p.maxHP })
    g.p = fresh.p
    g.guards = fresh.guards
    // and the court's flasks come back fresh — the rebuild's loadLevel resets
    // every pot on every room load, deaths included; the max heart you earned
    // is the part that stays yours (a second '+' then lifts it again, as there)
    g.pots = fresh.pots
    g.mirrorUsed = fresh.mirrorUsed   // a death gives the glass back (slice 3)
    g.status = 'play'
    g.statusT = 0
    g.level = fresh.level
    g.levelIndex = fresh.levelIndex
    g.W = fresh.W
    g.H = fresh.H
    g.room = fresh.room          // a death restarts in room 0 (slice 2)
    g.nRooms = fresh.nRooms
    g.events.push({ type: 'restart' })
}

function advance(g) {
    if (g.levelIndex + 1 >= LEVELS.length) {
        g.status = 'won'
        g.events.push({ type: 'win' })
    } else {
        // the next court answers to the health you carry (the rebuild keeps
        // hp and bonusMax across rooms — a '+' drunk here is still yours there)
        const next = makeGame(g.levelIndex + 1, { clock: g.clock, hp: g.p.hp, maxHP: g.p.maxHP })
        g.p = next.p
        g.guards = next.guards
        // the next court brings its own flasks, all fresh — the old court's
        // pots must not ride along (the rebuild's loadLevel resets them too)
        g.pots = next.pots
        g.mirrorUsed = next.mirrorUsed   // the next court brings its own glass
        g.level = next.level
        g.levelIndex = next.levelIndex
        g.W = next.W
        g.H = next.H
        g.room = next.room       // the next court starts in its own room 0
        g.nRooms = next.nRooms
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
    // a swing roots the prince (facing locked, no steering) and Block is a
    // stance: standing ground, no walking into the blade's face
    const striking = p.strikeT > 0
    const dir = (striking || p.block) ? 0 : (inp.right ? 1 : 0) - (inp.left ? 1 : 0)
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

    // jump — hold to fly farther (variable gravity while rising). No jump
    // out of a swing: the blade is committed until it recovers.
    if (jumpEdge && p.onGround && !striking) {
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

    // the swing's clock: elapsed ticks 1..STRIKE_DUR, the lunge carries the
    // first STRIKE_LUNGE_T of them, and the blade is live on HIT0..HIT1
    if (striking) {
        p.strikeT++
        if (p.strikeT <= CFG.STRIKE_LUNGE_T) moveX(g, p.facing * CFG.STRIKE_LUNGE)
        if (p.strikeT >= CFG.STRIKE_HIT0 && p.strikeT <= CFG.STRIKE_HIT1) strikeHits(g)
        if (p.strikeT >= CFG.STRIKE_DUR) { p.strikeT = 0; p.strikeHitDone = false }
    }
}

// ---- the duel (stage 2b of #7243) --------------------------------------------
//
// The 1989 rules, tick for tick where the old rebuild kept them: the guard
// patrols its post, sees the prince along its own floor, and winds up for
// GUARD_WIND ticks before the blade is out — the wind-up IS the swing (the
// old module counts one countdown and lands the hit on its last ticks), so
// the telegraph is readable and the parry is a timing answer, not a guess.
// A parry (Block held inside the hit window) leaves the guard reeling for
// PARRY_STUN ticks — that is the opening the prince takes. Steel lands inside
// the prince's own window and knocks the guard back; a trade is possible
// (the old module lets a wind-up finish through a hit — so does this one).
// A live guard is also the corridor wall: bodies do not pass bodies.

// may the guard step to nx? A wall, the lip of a ledge or the prince's body
// all answer no — a guard never leaves its floor and never walks the prince.
function guardWalk(g, gd, nx) {
    const dir = sign(nx - gd.x) || gd.dir
    const edge = nx + dir * 10
    const col = Math.floor(edge / CFG.TILE)
    const feetRow = Math.floor((gd.y + 2) / CFG.TILE)
    const bodyRow = Math.floor((gd.y - CFG.BODY_H + 6) / CFG.TILE)
    // stage 3 slice 2: a guard never crosses its room's doorway — the backstop
    // under the patrol clamp and the seen clause
    if (col < gd.room * ROOM_W || col >= (gd.room + 1) * ROOM_W) return true
    if (isSolid(g, col, bodyRow)) return true          // a wall
    if (!isSolid(g, col, feetRow)) return true         // the lip of the floor
    const p = g.p
    if (p.state !== 'dying' && Math.abs(p.y - gd.y) < 8 &&
        Math.abs(p.x - nx) < CFG.BODY_W / 2 + 12 && sign(p.x - gd.x) === dir) return true
    return false
}

function stepGuard(g, gd) {
    if (gd.dead) return
    const p = g.p
    if (gd.hurtT > 0) gd.hurtT--
    const dx = p.x - gd.x
    // stage 3 slice 2: the guard sees only inside its own room — no sight
    // reaches across the doorway into the next room
    const seen = g.status === 'play' && p.state !== 'dying' && gd.room === g.room &&
        Math.abs(p.y - gd.y) < CFG.TILE * 0.6 && Math.abs(dx) <= CFG.GUARD_SIGHT
    switch (gd.state) {
        case 'patrol': {
            if (seen) { gd.state = 'alert'; g.events.push({ type: 'guardAlert' }); break }
            // walk the beat around the post; turn at the bounds, walls and lips
            // — and at the room's doorway (stage 3 slice 2: the patrol is
            // clamped to the guard's own room, so the cut never strands him)
            const roomLo = gd.room * ROOM_W * CFG.TILE + CFG.TILE / 2
            const roomHi = (gd.room + 1) * ROOM_W * CFG.TILE - CFG.TILE / 2
            const lo = Math.max((gd.homeC - CFG.GUARD_PATROL) * CFG.TILE + CFG.TILE / 2, roomLo)
            const hi = Math.min((gd.homeC + CFG.GUARD_PATROL) * CFG.TILE + CFG.TILE / 2, roomHi)
            let nx = gd.x + gd.dir * CFG.GUARD_WALK
            if (nx < lo) { nx = lo; gd.dir = 1 }
            else if (nx > hi) { nx = hi; gd.dir = -1 }
            if (guardWalk(g, gd, nx)) gd.dir = -gd.dir
            else gd.x = nx
            gd.facing = gd.dir
            break
        }
        case 'alert': {
            if (!seen) { gd.state = 'patrol'; break }
            gd.facing = sign(dx) || gd.facing
            if (Math.abs(dx) <= CFG.GUARD_REACH) {
                // the wind-up: 18 readable ticks before the blade arrives
                gd.state = 'wind'
                gd.windT = CFG.GUARD_WIND
                g.events.push({ type: 'guardWind' })
                break
            }
            if (Math.abs(dx) > CFG.GUARD_REACH - 14) {
                const nx = gd.x + gd.facing * CFG.GUARD_WALK
                if (!guardWalk(g, gd, nx)) gd.x = nx
            }
            break
        }
        case 'wind': {
            // the blade tracks the prince through the telegraph (the old
            // module re-faces every tick of the wind-up)
            gd.facing = sign(dx) || gd.facing
            gd.windT--
            if (gd.windT > 0 &&
                gd.windT <= CFG.GUARD_WIND - CFG.GUARD_HIT0 &&
                gd.windT >= CFG.GUARD_WIND - CFG.GUARD_HIT1 &&
                Math.abs(dx) <= CFG.GUARD_REACH - 4 &&
                Math.abs(p.y - gd.y) < CFG.TILE && p.state !== 'hang') {
                if (p.block && p.onGround) {
                    // parried: the guard reels, open for the riposte
                    gd.state = 'stunned'
                    gd.stunT = CFG.PARRY_STUN
                    gd.windT = 0
                    g.events.push({ type: 'parry' })
                } else if (p.hurtT <= 0) {
                    p.hp--
                    p.hurtT = 26
                    p.vx = sign(p.x - gd.x || gd.facing) * 2.5
                    g.events.push({ type: 'hurt', src: 'guard' })
                    if (p.hp <= 0) die(g, 'guard')
                }
            }
            if (gd.state === 'wind' && gd.windT <= 0) { gd.state = 'cool'; gd.coolT = 0 }
            break
        }
        case 'cool': {
            gd.coolT++
            if (gd.coolT >= CFG.GUARD_COOL) { gd.state = seen ? 'alert' : 'patrol'; gd.coolT = 0 }
            break
        }
        case 'stunned': {
            // the parry's reward: the guard backs away, blade useless
            gd.stunT--
            const nx = gd.x - gd.facing * 1.2
            if (!guardWalk(g, gd, nx)) gd.x = nx
            if (gd.stunT <= 0) gd.state = seen ? 'alert' : 'patrol'
            break
        }
    }
}

// the prince's swing, resolved inside stepAirOrGround's tick: the hit window
// is STRIKE_HIT0..STRIKE_HIT1 elapsed ticks, one guard per swing (the old
// module's atkHitDone), and a downed guard stays down.
function strikeHits(g) {
    const p = g.p
    if (p.strikeHitDone) return
    for (const gd of g.guards) {
        if (gd.dead) continue
        if (Math.abs(gd.y - p.y) >= CFG.TILE) continue
        const dx = gd.x - p.x
        if (Math.abs(dx) > CFG.STRIKE_REACH || sign(dx) !== p.facing) continue
        p.strikeHitDone = true
        gd.hp--
        gd.hurtT = 24
        // the knockback asks blocked() — 8 px into a wall simply does not move
        // (stage 3 slice 2: and a guard never leaves its room — the doorway
        // holds even against a blow)
        const dir = sign(dx) || p.facing
        const nx = gd.x + dir * 8
        const col = Math.floor((nx + dir * 10) / CFG.TILE)
        const row = Math.floor((gd.y - 2) / CFG.TILE)
        const inRoom = col >= gd.room * ROOM_W && col < (gd.room + 1) * ROOM_W
        if (!isSolid(g, col, row) && inRoom) gd.x = nx
        g.events.push({ type: 'guardHit', hp: gd.hp })
        if (gd.hp <= 0) {
            gd.dead = true
            gd.state = 'dead'
            g.events.push({ type: 'guardDown' })
        }
        return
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
    if (p.drinkT > 0) p.drinkT--

    // stage 2b: the second verb. Strike is edge-triggered (X / B) and roots
    // the prince; Block is the grounded Up stance — held inside the guard's
    // hit window it parries, and a parry is the opening. Both are read before
    // the state branch so every grounded state obeys them.
    const strikeEdge = !!inp.strike && !p.strikeHeld
    p.strikeHeld = !!inp.strike
    const groundedIdle = p.state !== 'hang' && p.state !== 'climb' && p.state !== 'dying'
    p.block = !!inp.up && p.onGround && p.strikeT === 0 && groundedIdle
    if (strikeEdge && p.onGround && p.strikeT === 0 && groundedIdle) {
        p.strikeT = 1
        p.strikeHitDone = false
        p.block = false
        g.events.push({ type: 'strike' })
    }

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

    // stage 3 slice 3: the magic mirror. The glass is not solid — the prince
    // walks THROUGH its tile (the rebuild's MIRROR is not in SOLIDISH) — and
    // stepping into it carries him to the far side 'M', once per court entry.
    // The reach is the rebuild's mirrorReach (24 px from the glass's centre),
    // the row gate the flask's own (|stand − r| ≤ 1). It fires after the void
    // and the spikes (a fall through the floor row is still a death) and
    // before the room chain — the far side may be another room, and the flip
    // rides the same tick.
    if (g.level.mirrors.length && !g.mirrorUsed && g.status === 'play' && p.state !== 'dying') {
        for (const m of g.level.mirrors) {
            if (Math.abs(p.x - (m.c + 0.5) * CFG.TILE) < CFG.MIRROR_REACH &&
                Math.abs(Math.floor(p.y / CFG.TILE) - m.r) <= 1) {
                p.x = (m.to.c + 0.5) * CFG.TILE
                p.y = (m.to.r + 1) * CFG.TILE
                p.vx = 0
                p.vy = 0
                p.state = 'idle'
                p.onGround = true
                p.fallFrom = p.y
                g.mirrorUsed = true
                g.events.push({ type: 'mirror' })
                break
            }
        }
    }

    // stage 3 slice 2: the room chain. The prince's centre column crossing a
    // room line flips the court — one event per crossing, and from this tick
    // the sim's room is the truth; the camera is allowed to lag it by the
    // slab slam's cover (index.jsx arms the slam, art.js cuts under it).
    if (g.status === 'play' && p.state !== 'dying') {
        const room = Math.min(g.nRooms - 1, Math.max(0, Math.floor(p.x / (ROOM_W * CFG.TILE))))
        if (room !== g.room) {
            g.events.push({ type: 'room', room, from: g.room })
            g.room = room
        }
    }

    // stage 3 slice 1: the flasks. Walking within grab range on the pot's
    // floor row takes it — the 1989 rebuild's geometry, verbatim: |dx| < the
    // body half-width plus FLASK_REACH, and |stand − pot.r| ≤ 1, with NO
    // onGround check (a jump two floors above reads |Δrow| ≥ 2 — clean air,
    // which is what lets the brain hop the poison; its hop window is measured
    // against EX's longer jump so the radius crossing happens near the apex).
    if (g.status === 'play' && p.state !== 'dying') {
        const stand = Math.floor(p.y / CFG.TILE)
        for (const pot of g.pots) {
            if (pot.taken || p.state === 'dying') continue
            if (Math.abs(p.x - (pot.c + 0.5) * CFG.TILE) < CFG.BODY_W / 2 + CFG.FLASK_REACH &&
                Math.abs(stand - pot.r) <= 1) {
                pot.taken = true
                p.drinkT = CFG.DRINK_TICKS
                g.events.push({ type: 'flask', kind: pot.type })
                if (pot.type === 'r') p.hp = Math.min(p.maxHP, p.hp + 1)
                else if (pot.type === '+') { p.maxHP += 1; p.hp += 1 }
                else if (pot.type === 'b') {
                    p.hp -= 1
                    if (p.hp <= 0) die(g, 'poison')
                }
            }
        }
    }

    // stage 2b: the duel. Guards think after the prince moves, and a live
    // guard is the corridor wall — bodies do not pass bodies (the 1989
    // corridor; EX's own bodies answer to it). A hang or climb is over the
    // guard's head, and a different floor is out of arm's reach.
    for (const gd of g.guards) stepGuard(g, gd)
    for (const gd of g.guards) {
        if (gd.dead || p.state === 'dying' || p.state === 'hang' || p.state === 'climb') continue
        if (Math.abs(p.y - gd.y) >= 8) continue
        const dx = p.x - gd.x
        const sep = CFG.BODY_W / 2 + 10
        if (Math.abs(dx) >= sep) continue
        const side = sign(dx) || -gd.facing
        const nx = gd.x + side * sep
        // the push asks blocked() — never shove the prince into stone
        const col = Math.floor((nx + side * (CFG.BODY_W / 2 + 1)) / CFG.TILE)
        const row = Math.floor((p.y - 2) / CFG.TILE)
        if (!isSolid(g, col, row)) {
            p.x = nx
            if (sign(p.vx) === -side) p.vx = 0
        }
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
    const s = `${g.tick}|${g.clock}|${g.status}|${g.mirrorUsed ? 1 : 0}|${g.levelIndex}|${p.x.toFixed(2)}|${p.y.toFixed(2)}|${p.vx.toFixed(2)}|${p.vy.toFixed(2)}|${p.hp}|${p.maxHP}|${p.drinkT}|${p.state}|${p.facing}|${p.hangCol}|${p.hangRow}|${p.climbT}|${p.deathReason || ''}|${p.strikeT}|${p.block ? 1 : 0}|${g.pots.map((pot) => (pot.taken ? 1 : 0)).join('')}|${g.guards.map((gd) => `${gd.state}${gd.hp}${gd.dead ? 1 : 0}${gd.x.toFixed(2)}${gd.windT}${gd.coolT}${gd.stunT}${gd.hurtT}${gd.dir}`).join(',')}`
    let h = 5381
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0
    return h >>> 0
}

// deep enough for the DebugKit's prognosis: the level grid is shared (never
// mutated), the prince, the guards, the flasks and the clock are copied, events
// are dropped. The pots are copied per-run — a prognosis must not drink them.
export function cloneGame(g) {
    return { ...g, p: { ...g.p }, guards: g.guards.map((gd) => ({ ...gd })), pots: g.pots.map((pot) => ({ ...pot })), events: [] }
}

export { LEVELS }