// WHIP & CANDLE — the pure simulation (Slice 1: the Gate Hall of Graymount Keep).
// No DOM, no randomness, no Math.random — the same ticks the browser runs are
// the ticks scripts/whipcandlecheck.mjs audits in plain Node.
//
// The laws this slice carries (from #7415, Castlevania NES 1986 as the spec):
//   · the whip charges in three tiers — tap, hold, full charge — and the
//     tier decides the reach of the slash, never the damage;
//   · a candle, broken by the whip, drops a heart; hearts are AMMO (slice 1
//     banks them; spending them is a later slice);
//   · a bonewright advances and hurls axes in an arc — it telegraphs, so the
//     fight is reading, not reflex;
//   · no air control: a jump commits its horizontal speed at takeoff, like
//     the original;
//   · hurt = knockback + invulnerability flicker; lives, then the end.
//
// Everything else the original has — stairs, the hourglass, sub-weapon use,
// the multi-form final boss — is a later slice (see the game's README).

export const W = 256, H = 240
export const FIXED_DT = 1000 / 60

// The room: one hall of the keep, one screen wide.
export const GROUND_Y = 208            // the floor line (feet)
export const WALL_L = 14, WALL_R = W - 14
export const PLAT = { l: 150, r: 214, y: 158 }   // one-way stone ledge
export const CANDLE = { x: 86, y: 176 }          // the floating candle
export const SPAWN_X = 28                        // the Vigil-keeper's door
export const SKEL_X = 196                        // where the bonewright stands

// The body.
export const PLAYER_HP = 8
export const LIVES = 3
export const WALK = 0.9
export const JUMP_V = -5.4
export const GRAV = 0.22
export const HURT_TICKS = 18
export const INV_TICKS = 70
export const DEAD_TICKS = 100
export const TIME_LIMIT = 300 * 60       // 300 world-seconds, counting down

// The whip: three charge tiers. minHold = ticks the button must be HELD to
// earn the tier; release fires the highest earned tier. Reach grows, damage
// does not — the original's rule.
export const WHIP_TIERS = [
    { minHold: 0, dur: 12, reach: 26 },   // tap
    { minHold: 14, dur: 15, reach: 38 },  // hold
    { minHold: 32, dur: 18, reach: 50 },  // full charge
]
export const WHIP_CHARGE_CAP = 80
export const WHIP_HIT_FROM = 3            // active window of the slash
export const WHIP_HIT_TO = -2             // (relative to dur)

// The bonewright.
export const SKEL_HP = 3
export const SKEL_WALK = 0.45
export const SKEL_RANGE = 130             // throws from here in
export const SKEL_THROW_MIN = 24          // never point-blank — the arc needs room
export const SKEL_WINDUP = 26
export const SKEL_THROW = 8
export const SKEL_COOLDOWN = 70
export const SKEL_HURT = 14
export const SKEL_DEAD = 40               // crumble ticks
export const WIN_HOLD = 60                // hall-cleared pause after the crumble

// The axe.
export const AXE_VX = 1.7
export const AXE_VY = -2.8
export const AXE_GRAV = 0.15

export function tierFor(charge) {
    let t = 0
    for (let i = 0; i < WHIP_TIERS.length; i++) if (charge >= WHIP_TIERS[i].minHold) t = i
    return t
}

export function makeGame() {
    return {
        tick: 0,
        phase: 'play',                    // play | won | lost
        end: null,                        // { reason } once the run is decided
        score: 0,
        lives: LIVES,
        hearts: 0,                        // ammo banked from candles
        timeLeft: TIME_LIMIT,
        player: {
            x: SPAWN_X, y: GROUND_Y, vx: 0, vy: 0,
            facing: 1, onGround: true,
            hp: PLAYER_HP, inv: 0,
            state: 'idle',                // idle|walk|air|charge|whip|hurt|dead
            stateT: 0, anim: 0,
            charge: 0,
            whipT: 0, whipDur: 0, whipReach: 0, whipTier: 0,
            deadT: 0,
        },
        skeleton: {
            x: SKEL_X, y: GROUND_Y, facing: -1,
            hp: SKEL_HP, state: 'walk', stateT: 0, cooldown: 40,
            deadT: 0, anim: 0,
        },
        candle: { x: CANDLE.x, y: CANDLE.y, alive: true },
        heart: null,                      // { x, y, vy, landed } while it exists
        axes: [],                         // { x, y, vx, vy, spin }
        events: [],                       // drained by the shell for SFX/paint
        prevA: false, prevB: false,
        stats: { t1: 0, t2: 0, t3: 0, hearts: 0, kills: 0 },
        _hitSet: null,
    }
}

function hurtPlayer(gs, src) {
    const p = gs.player
    if (p.inv > 0 || p.state === 'dead') return
    p.hp--
    gs.events.push({ t: 'hit', src })
    if (p.hp <= 0) { killPlayer(gs, src); return }
    p.state = 'hurt'
    p.stateT = 0
    p.inv = INV_TICKS
    const away = src === 'time' ? -p.facing : (gs._lastSrcX != null ? Math.sign(p.x - gs._lastSrcX) || -p.facing : -p.facing)
    p.vx = away * 1.5
    p.vy = -2.2
    p.onGround = false
}

function killPlayer(gs, reason) {
    const p = gs.player
    if (p.state === 'dead') return
    p.hp = 0
    p.state = 'dead'
    p.deadT = 0
    p.vy = -3.2
    p.onGround = false
    gs._endReason = reason
    gs.events.push({ t: 'die', reason })
}

function respawn(gs) {
    const p = gs.player
    p.x = SPAWN_X; p.y = GROUND_Y; p.vx = 0; p.vy = 0
    p.facing = 1; p.onGround = true
    p.hp = PLAYER_HP; p.inv = 90
    p.state = 'idle'; p.stateT = 0; p.charge = 0; p.whipT = 0
    const s = gs.skeleton
    s.x = SKEL_X; s.y = GROUND_Y; s.facing = -1
    s.hp = SKEL_HP; s.state = 'walk'; s.stateT = 0; s.cooldown = 40; s.deadT = 0
    gs.axes = []
    gs.events.push({ t: 'respawn' })
}

function whipRect(p) {
    const x0 = p.facing > 0 ? p.x + 4 : p.x - 4 - p.whipReach
    return { x0, x1: x0 + p.whipReach, y0: p.y - 32, y1: p.y }
}

function overlaps(ax0, ax1, ay0, ay1, bx0, bx1, by0, by1) {
    return ax0 < bx1 && ax1 > bx0 && ay0 < by1 && ay1 > by0
}

export function step(gs, input = {}) {
    if (gs.end || gs.phase !== 'play') return
    gs.tick++
    const p = gs.player
    const s = gs.skeleton

    // ---------------------------------------------------------- clock ----
    gs.timeLeft--
    if (gs.timeLeft <= 0 && p.state !== 'dead') { gs._lastSrcX = null; killPlayer(gs, 'time') }

    // ---------------------------------------------------------- player ----
    p.anim++
    if (p.inv > 0) p.inv--
    const aHeld = !!input.a, bHeld = !!input.b
    const aEdge = aHeld && !gs.prevA
    const bEdge = bHeld && !gs.prevB

    if (p.state === 'dead') {
        p.deadT++
        p.vy += GRAV
        p.y += p.vy
        p.x += p.vx
        if (p.deadT >= DEAD_TICKS) {
            gs.lives--
            if (gs.lives <= 0) { gs.phase = 'lost'; gs.end = { reason: gs._endReason || 'slain' } }
            else respawn(gs)
        }
        gs.prevA = aHeld; gs.prevB = bHeld
        stepSkeleton(gs, input)
        stepProjectiles(gs)
        return
    }

    if (p.state === 'hurt') {
        p.stateT++
        p.vy += GRAV
        p.y += p.vy
        p.x += p.vx
        if (p.y >= GROUND_Y) { p.y = GROUND_Y; p.vy = 0; p.onGround = true }
        if (p.stateT >= HURT_TICKS) p.state = p.onGround ? 'idle' : 'air'
        gs.prevA = aHeld; gs.prevB = bHeld
        stepSkeleton(gs, input)
        stepProjectiles(gs)
        return
    }

    // charge / whip lock the body (the original: you stand and swing)
    if (p.state === 'charge') {
        if (aHeld) {
            p.charge = Math.min(p.charge + 1, WHIP_CHARGE_CAP)
        } else {
            const tier = tierFor(p.charge)
            p.whipTier = tier
            p.whipDur = WHIP_TIERS[tier].dur
            p.whipReach = WHIP_TIERS[tier].reach
            p.whipT = 0
            p.state = 'whip'
            p.charge = 0
            gs._hitSet = new Set()
            gs.stats[tier === 0 ? 't1' : tier === 1 ? 't2' : 't3']++
            gs.events.push({ t: 'whip', tier })
        }
    } else if (p.state === 'whip') {
        p.whipT++
        if (p.whipT >= p.whipDur) { p.state = p.onGround ? 'idle' : 'air'; p.whipT = 0 }
    } else {
        // idle / walk / air — free to move, charge or jump
        if (aEdge) { p.state = 'charge'; p.charge = 0 }
        else if (bEdge && p.onGround) {
            p.vy = JUMP_V
            p.onGround = false
            p.vx = (input.right ? WALK : 0) - (input.left ? WALK : 0)
            p.state = 'air'
            gs.events.push({ t: 'jump' })
        }
        if (p.state !== 'charge' && p.state !== 'whip') {
            if (p.onGround) {
                if (input.left && !input.right) { p.vx = -WALK; p.facing = -1; p.state = 'walk' }
                else if (input.right && !input.left) { p.vx = WALK; p.facing = 1; p.state = 'walk' }
                else { p.vx = 0; if (p.state === 'walk') p.state = 'idle' }
            }
            // air: vx stays locked from takeoff — no air control, ever
        }
    }

    // physics
    if (!p.onGround) {
        p.vy += GRAV
        p.y += p.vy
        p.x += p.vx
        // one-way ledge: land only from above, falling
        if (p.vy > 0 && p.y >= PLAT.y && p.y - p.vy <= PLAT.y + 1 && p.x >= PLAT.l - 2 && p.x <= PLAT.r + 2) {
            p.y = PLAT.y; p.vy = 0; p.onGround = true
            if (p.state === 'air') p.state = 'idle'
        }
        if (p.y >= GROUND_Y) { p.y = GROUND_Y; p.vy = 0; p.onGround = true; if (p.state === 'air') p.state = 'idle' }
    } else {
        p.x += p.vx
        if (p.y < GROUND_Y && !(p.x >= PLAT.l - 2 && p.x <= PLAT.r + 2 && Math.abs(p.y - PLAT.y) < 2)) {
            // walked off the ledge edge into the air
            p.onGround = false; p.vy = 0
        }
    }
    p.x = Math.max(WALL_L + 7, Math.min(WALL_R - 7, p.x))

    // whip hits
    if (p.state === 'whip' && p.whipT >= WHIP_HIT_FROM && p.whipT < p.whipDur + WHIP_HIT_TO) {
        const r = whipRect(p)
        if (gs.candle.alive) {
            const c = gs.candle
            if (overlaps(r.x0, r.x1, r.y0, r.y1, c.x - 7, c.x + 7, c.y - 7, c.y + 7)) {
                c.alive = false
                gs.heart = { x: c.x, y: c.y, vy: -1.2, landed: false }
                gs.score += 100
                gs.events.push({ t: 'candle' })
            }
        }
        if (s.hp > 0 && s.state !== 'dead' && !gs._hitSet.has('sk')) {
            if (overlaps(r.x0, r.x1, r.y0, r.y1, s.x - 8, s.x + 8, s.y - 28, s.y)) {
                gs._hitSet.add('sk')
                s.hp--
                s.state = 'hurt'
                s.stateT = 0
                s.x = Math.max(WALL_L + 8, Math.min(WALL_R - 8, s.x + p.facing * 5))
                gs.events.push({ t: 'hurt' })
                if (s.hp <= 0) {
                    s.state = 'dead'
                    s.deadT = 0
                    gs.score += 500
                    gs.stats.kills++
                    gs.events.push({ t: 'skeldead' })
                }
            }
        }
    }

    // heart pickup
    if (gs.heart && !gs.heart.taken) {
        const h = gs.heart
        if (!h.landed) {
            h.vy += 0.2
            h.y += h.vy
            if (h.y >= GROUND_Y - 5) { h.y = GROUND_Y - 5; h.landed = true; h.vy = 0 }
        }
        if (h.landed && Math.abs(p.x - h.x) < 11 && Math.abs(p.y - h.y) < 24) {
            h.taken = true
            gs.heart = null
            gs.hearts++
            gs.stats.hearts++
            gs.score += 100
            gs.events.push({ t: 'heart' })
        }
    }

    gs.prevA = aHeld; gs.prevB = bHeld
    stepSkeleton(gs)
    stepProjectiles(gs)
}

function stepSkeleton(gs) {
    const s = gs.skeleton
    const p = gs.player
    s.anim++
    if (s.state === 'dead') {
        s.deadT++
        if (s.deadT === SKEL_DEAD + WIN_HOLD && !gs.end) {
            gs.phase = 'won'
            gs.end = { reason: 'cleared' }
            gs.events.push({ t: 'win' })
        }
        return
    }
    const dx = p.x - s.x
    const adx = Math.abs(dx)
    if (s.state !== 'hurt') s.facing = dx >= 0 ? 1 : -1

    if (s.state === 'walk') {
        s.cooldown = Math.max(0, s.cooldown - 1)
        if (adx >= SKEL_THROW_MIN && adx <= SKEL_RANGE && s.cooldown <= 0) {
            s.state = 'windup'; s.stateT = 0
        } else if (adx > 12) {
            // it crowds: walks in until it is on top of you — a cornered
            // Vigil-keeper has nowhere to go but through the contact hits
            s.x += Math.sign(dx) * SKEL_WALK
        }
        // inside 12px it stands its ground; the contact check below bites
        s.x = Math.max(WALL_L + 8, Math.min(WALL_R - 8, s.x))
        if (adx < 13 && Math.abs(p.y - s.y) < 20 && p.state !== 'dead') {
            gs._lastSrcX = s.x
            hurtPlayer(gs, 'touch')
        }
    } else if (s.state === 'windup') {
        s.stateT++
        if (s.stateT >= SKEL_WINDUP) {
            s.state = 'throw'; s.stateT = 0
            gs.axes.push({ x: s.x + s.facing * 8, y: s.y - 20, vx: s.facing * AXE_VX, vy: AXE_VY, spin: 0 })
            gs.events.push({ t: 'throw' })
        }
    } else if (s.state === 'throw') {
        s.stateT++
        if (s.stateT >= SKEL_THROW) { s.state = 'walk'; s.cooldown = SKEL_COOLDOWN }
    } else if (s.state === 'hurt') {
        s.stateT++
        if (s.stateT >= SKEL_HURT) { s.state = 'walk'; s.cooldown = Math.max(s.cooldown, 20) }
    }
}

function stepProjectiles(gs) {
    const p = gs.player
    const keep = []
    for (const ax of gs.axes) {
        ax.x += ax.vx
        ax.y += ax.vy
        ax.vy += AXE_GRAV
        ax.spin += 0.25
        if (ax.x < WALL_L - 6 || ax.x > WALL_R + 6) continue
        if (ax.y >= GROUND_Y - 2) { gs.events.push({ t: 'axegone' }); continue }
        if (p.inv <= 0 && p.state !== 'dead' &&
            overlaps(ax.x - 5, ax.x + 5, ax.y - 5, ax.y + 5, p.x - 7, p.x + 7, p.y - 26, p.y)) {
            gs._lastSrcX = ax.x
            hurtPlayer(gs, 'axe')
            gs.events.push({ t: 'axegone' })
            continue
        }
        keep.push(ax)
    }
    gs.axes = keep
}

export function stateHash(gs) {
    let h = 2166136261
    const put = (v) => { h ^= Math.round((v || 0) * 100); h = Math.imul(h, 16777619) }
    put(gs.tick); put(gs.phase === 'won' ? 1 : gs.phase === 'lost' ? 2 : 0)
    put(gs.score); put(gs.lives); put(gs.hearts); put(gs.timeLeft)
    const p = gs.player
    put(p.x); put(p.y); put(p.vx); put(p.vy); put(p.facing); put(p.onGround ? 1 : 0)
    put(p.hp); put(p.inv); put(p.state.length); put(p.charge); put(p.whipT); put(p.whipTier)
    const s = gs.skeleton
    put(s.x); put(s.facing); put(s.hp); put(s.state.length); put(s.stateT); put(s.cooldown); put(s.deadT)
    put(gs.candle.alive ? 1 : 0)
    put(gs.heart ? (gs.heart.x + (gs.heart.landed ? 1000 : 0)) : -1)
    put(gs.axes.length)
    for (const ax of gs.axes) { put(ax.x); put(ax.y) }
    put(gs.stats.t1); put(gs.stats.t2); put(gs.stats.t3); put(gs.stats.hearts); put(gs.stats.kills)
    return h >>> 0
}