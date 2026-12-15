// CAPSULE CHAIN — AMBER REACH (slice 3) in pure, deterministic ticks.
// No Math.random, no Date, no DOM: the same tick sequence in and out of a
// browser, which lets scripts/capsulechaincheck.mjs audit the rules offline —
// and lets the attract demo be the same autopilot that clears the reach.
//
// Slice 3 completes THE CHAIN — shield and beam rungs on two more capsules
// past the wayshrine — and adds THE BOMB: a fixed loadout of two, a C-tap
// clears the wayshrine's shots and grants a moment of invincibility. The
// looping routes are the next slice (the game README's gaps).
//
// The laws this file owns (the issue's spec):
//   speed bar            — three notches; the world scrolls at the notch rate
//   capsule chain        — one capsule, one rung: gun → missile → pods →
//                         shield → beam, one at a time; a capsule at max
//                         chain is a dud
//   the spring chain     — each pod is a critically damped spring chasing the
//                         link in front (pod0 at the ship's trail); at steady
//                         scroll v the train trails by exactly v·(D−K)/K px
//                         per link — the speed bar stretches the chain
//   the multiplication   — pods fire in sync with the ship (same trigger,
//                         same weapon): one volley is 1 + POD_COUNT shots
//   wayshrine            — deterministic schedule: "!" tell, then open, aimed
//                         shots on a fixed volley clock; contact kills
//   death strips chain   — die, and the chain is back to the gun — pods lost
//                         with it (respawn in place, brief invincibility,
//                         the reach goes on)
//   the shield           — rung 3 raises a bubble: one hit pops it (chain
//                         back to 2, no death, brief invincibility); the beam
//                         rung replaces it; death takes it with the chain
//   the beam             — rung 4's weapon: two parallel bolts, faster than
//                         the gun, that pierce the wayshrine (one hit each)
//   the bomb             — two, fixed loadout (deaths don't restock): a
//                         C-tap wipes every wayshrine shot, flashes the
//                         screen and grants invincibility — no score for it
//   the gate             — reach the end of the reach and the stage is clear

export const W = 256, H = 240
export const FIXED_DT = 1000 / 60
export const STAGE_W = 3072
export const HUD_H = 24                   // the bottom strip: speed bar + chain chip

export const SHIP_W = 18, SHIP_H = 10
export const SHIP_SPEED = 2.0
export const SHIP_X0 = 40, SHIP_Y0 = 140
export const SHIP_Y_MIN = 20, SHIP_Y_MAX = H - HUD_H - 16   // 20 .. 200

export const FIRE_CD = 8                  // ticks between shots — hold to autofire
export const BOLT_SPEED = 6.0, BOLT_W = 6, BOLT_H = 2
export const MISSILE_SPEED = 6.5, MISSILE_W = 9, MISSILE_H = 3
export const BEAM_SPEED = 9.0, BEAM_W = 10, BEAM_H = 2   // two parallel, faster, piercing
export const MISSILE_HOME = 300           // the missile's seeker reach, px ahead
export const MISSILE_TURN = 1.4           // the hardest steer the seeker allows

// The speed bar — three notches, the chime on every change.
export const NOTCHES = ['SLOW', 'CRUISE', 'FAST']
export const SCROLL = [0.6, 1.2, 2.0]     // world px per tick, per notch
export const START_NOTCH = 1

// The chain, as data: gun → missile → pods → shield → beam. The WEAPON the
// rung flies: the pods rung still carries the missile — the pods multiply it,
// they don't replace it — and so does the shield rung (the bubble is armor,
// not a gun); the beam rung replaces the missile with the beam.
export const CHAIN = ['gun', 'missile', 'pods', 'shield', 'beam']
export const WEAPON = ['gun', 'missile', 'missile', 'missile', 'beam']

// The escort pods — the laws' spring chain. Each pod is a critically damped
// spring (D = 2√K: the chain settles without overshoot, probed in Node)
// chasing the link in front of it: pod0 at the ship's trail, pod1 at pod0.
// At steady scroll v the train trails by exactly v·(D−K)/K px per link —
// the speed bar physically stretches the chain (the check pins the number).
export const POD_COUNT = 2
export const POD_TRAIL = 14               // px between links
export const POD_K = 0.12                 // the spring constant
export const POD_D = 2 * Math.sqrt(POD_K) // critical damping

// The capsules — one pod, one rung of chain inside each. The first two ride
// before and past the wayshrine (the missile, then the train); the shield and
// the beam wait further down the reach, past the second capsule.
export const CAPSULE_X = 896, CAPSULE_Y = 120, CAPSULE_R = 10
export const CAPSULE2_X = 2304, CAPSULE2_Y = 150
export const CAPSULE3_X = 2560, CAPSULE3_Y = 120
export const CAPSULE4_X = 2816, CAPSULE4_Y = 150
export const CAPSULE_SCORE = 500

// The wayshrine — one turret on its pillar, dead ahead of the capsule.
export const SHRINE_X = 1792, SHRINE_EYE_Y = 96
export const SHRINE_W = 26, SHRINE_H = 46
export const SHRINE_HP = 3, SHRINE_SCORE = 300
export const TRIGGER_DX = 170             // it wakes as the ship comes this close
export const TELL_TICKS = 30              // the "!" — always before the first shot
export const OPEN_TICKS = 96
export const SHOT_AT = [56, 16]           // open-elapsed ticks that fire a shot
export const SHOT_SPEED = 2.2
export const CLOSE_TICKS = 90

export const DEATH_TICKS = 55
export const RESPAWN_INVULN = 90
export const BOMB_START = 2               // the fixed loadout — deaths don't restock
export const BOMB_INVULN = 120            // the moment the screen clears grants
export const BOMB_FLASH = 20              // ticks of flash paint on a bomb
export const SHIELD_INVULN = 60           // a popped shield grants this much grace
export const GOAL_X = 3024
export const GATE_BONUS = 1000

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
        camX: 0,
        speedNotch: START_NOTCH,
        shield: false,                   // rung 3's bubble — one hit, then gone
        bombs: BOMB_START,               // the fixed loadout — no pickups
        bombFlash: 0,                    // paint-only: ticks of screen flash
        player: {
            x: SHIP_X0, y: SHIP_Y0,    // the ship's centre
            chain: 0,                  // an index into CHAIN
            pods: [],                  // the escort train — springs, world space
            cooldown: 0,
            invuln: RESPAWN_INVULN,
            prevB: false,
            prevC: false,
        },
        capsule: { x: CAPSULE_X, y: CAPSULE_Y, taken: false },
        capsule2: { x: CAPSULE2_X, y: CAPSULE2_Y, taken: false },
        capsule3: { x: CAPSULE3_X, y: CAPSULE3_Y, taken: false },
        capsule4: { x: CAPSULE4_X, y: CAPSULE4_Y, taken: false },
        shrine: {
            x: SHRINE_X, hp: SHRINE_HP, alive: true,
            state: 'closed',           // closed | tell | open
            t: 0, volleys: 0, hitT: 0,
        },
        shots: [],                     // the wayshrine's aimed bolts
        bolts: [],                     // the ship's gun bolts / missiles
    }
    return gs
}

// The escort train deploys: POD_COUNT pods spring out of the ship's position
// (zero velocity) and the chain pulls them into formation — the attach is
// motion, not a snap.
export function attachPods(gs) {
    const p = gs.player
    p.pods = []
    for (let i = 0; i < POD_COUNT; i++) p.pods.push({ x: p.x, y: p.y, vx: 0, vy: 0 })
}

// The death law: die, and the chain is stripped back to the gun — the pods
// are lost at the moment of death, not at the respawn, and the shield goes
// with them (the bomb loadout is the one thing death never takes).
function respawn(gs) {
    const p = gs.player
    p.chain = 0
    p.invuln = RESPAWN_INVULN
    p.cooldown = 0
    gs.phase = 'play'
    gs.phaseT = 0
    gs.events.push({ t: 'respawn', x: p.x, y: p.y })
}

function playerDies(gs) {
    gs.phase = 'dying'
    gs.phaseT = DEATH_TICKS
    gs.deaths++
    gs.player.pods = []
    gs.shield = false
    gs.events.push({ t: 'death', x: gs.player.x, y: gs.player.y, chain: CHAIN[gs.player.chain] })
}

// The shield law: one hit pops the bubble — the chain steps back one rung
// (the shield rung was rung 3, so the chain lands on the train), the ship
// lives, and the pop buys a breath of invincibility. The shield exists only
// on rung 3, so the step is always 3 → 2.
function popShield(gs) {
    gs.shield = false
    gs.player.chain = 2
    gs.player.invuln = Math.max(gs.player.invuln, SHIELD_INVULN)
    gs.events.push({ t: 'shieldPop', x: gs.player.x, y: gs.player.y })
}

const shipBox = (p) => ({ x: p.x - SHIP_W / 2, y: p.y - SHIP_H / 2, w: SHIP_W, h: SHIP_H })
const shrineBox = (s) => ({ x: s.x, y: SHRINE_EYE_Y - SHRINE_H / 2, w: SHRINE_W, h: SHRINE_H })
const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y

export function step(gs, input = {}) {
    gs.tick++
    if (gs.phase === 'won') return gs
    if (gs.phase === 'dying') {
        gs.phaseT--
        if (gs.phaseT <= 0) respawn(gs)
        return gs
    }

    const p = gs.player
    const s = gs.shrine

    // ---- the speed bar — a tap walks the notch, and every step chimes ----
    const bEdge = !!input.b && !p.prevB
    p.prevB = !!input.b
    if (bEdge) {
        gs.speedNotch = (gs.speedNotch + 1) % NOTCHES.length
        gs.events.push({ t: 'speed', notch: gs.speedNotch })
    }

    // ---- the bomb — a C-tap wipes the wayshrine's shots and buys a moment --
    // the loadout is fixed: no pickups, and death never restocks it. No score
    // for the wipe — the bomb is a way out, not a way to farm.
    if (gs.bombFlash > 0) gs.bombFlash--
    const cEdge = !!input.c && !p.prevC
    p.prevC = !!input.c
    if (cEdge && gs.bombs > 0) {
        gs.bombs--
        gs.shots.length = 0
        p.invuln = Math.max(p.invuln, BOMB_INVULN)
        gs.bombFlash = BOMB_FLASH
        gs.events.push({ t: 'bomb', x: p.x, y: p.y })
    }

    // ---- the body --------------------------------------------------------
    if (p.invuln > 0) p.invuln--
    if (p.cooldown > 0) p.cooldown--
    const up = !!input.up, down = !!input.down, left = !!input.left, right = !!input.right
    if (up) p.y -= SHIP_SPEED
    if (down) p.y += SHIP_SPEED
    if (left) p.x -= SHIP_SPEED
    if (right) p.x += SHIP_SPEED

    // the world scrolls at the notch rate; the ship rides the screen window
    gs.camX = Math.min(gs.camX + SCROLL[gs.speedNotch], STAGE_W - W)
    p.x = clamp(p.x, gs.camX + 10 + SHIP_W / 2, gs.camX + W - 10 - SHIP_W / 2)
    p.y = clamp(p.y, SHIP_Y_MIN + SHIP_H / 2, SHIP_Y_MAX - SHIP_H / 2)

    // ---- the escort train — the spring chain --------------------------------
    // each pod is a critically damped spring chasing the link in front of it
    // (pod0 at the ship's trail, pod1 at pod0): the chain settles without
    // overshoot, so no pod ever passes the ship or the link ahead of it.
    {
        let tx = p.x - POD_TRAIL, ty = p.y
        for (let i = 0; i < p.pods.length; i++) {
            const pod = p.pods[i]
            pod.vx += (tx - pod.x) * POD_K - pod.vx * POD_D
            pod.vy += (ty - pod.y) * POD_K - pod.vy * POD_D
            pod.x += pod.vx
            pod.y += pod.vy
            tx = pod.x - POD_TRAIL
            ty = pod.y
        }
    }

    // ---- the guns — hold to keep firing; the missile seeks ----------------
    // the pods ride the SAME trigger: one volley is the ship's shot plus one
    // per pod, the same weapon from each muzzle — the multiplication law.
    // The beam rung's weapon is two parallel bolts per muzzle: the same law,
    // twice the swath.
    if (input.a && p.cooldown <= 0) {
        p.cooldown = FIRE_CD
        const kind = WEAPON[p.chain]
        const vx = kind === 'missile' ? MISSILE_SPEED : kind === 'beam' ? BEAM_SPEED : BOLT_SPEED
        const muzzles = [{ x: p.x + SHIP_W / 2 + 2, y: p.y }, ...p.pods.map((q) => ({ x: q.x + 4, y: q.y }))]
        for (const mz of muzzles) {
            if (kind === 'beam') {
                gs.bolts.push({ x: mz.x, y: mz.y - 3, vx, vy: 0, kind, life: 0 })
                gs.bolts.push({ x: mz.x, y: mz.y + 3, vx, vy: 0, kind, life: 0 })
            } else {
                gs.bolts.push({ x: mz.x, y: mz.y, vx, vy: 0, kind, life: 0 })
            }
        }
        gs.events.push({ t: 'fire', kind, x: p.x, y: p.y, pods: p.pods.map((q) => [q.x, q.y]) })
    }

    // ---- the capsules — one pod, one rung, one at a time --------------------
    // the rung follows the grab order, not the capsule: the reach lays the
    // rungs out in order (missile, train, shield, beam), and the beam rung
    // trades the bubble away for the wider swath.
    const grab = (c) => {
        if (c.taken) return
        const box = { x: c.x - CAPSULE_R, y: c.y - CAPSULE_R, w: CAPSULE_R * 2, h: CAPSULE_R * 2 }
        if (overlaps(shipBox(p), box)) {
            c.taken = true
            const next = Math.min(p.chain + 1, CHAIN.length - 1)
            const upgraded = next > p.chain
            p.chain = next
            if (upgraded && CHAIN[next] === 'pods') attachPods(gs)
            if (upgraded && CHAIN[next] === 'shield') gs.shield = true
            if (upgraded && CHAIN[next] === 'beam') gs.shield = false
            gs.score += CAPSULE_SCORE
            gs.events.push({ t: upgraded ? 'upgrade' : 'dud', x: c.x, y: c.y, rung: CHAIN[next] })
        }
    }
    grab(gs.capsule)
    grab(gs.capsule2)
    grab(gs.capsule3)
    grab(gs.capsule4)

    // ---- the wayshrine — a deterministic schedule --------------------------
    // closed → (ship within TRIGGER_DX) → tell ("!") → open → aimed volleys →
    // closed, and again while the ship lingers. Three hits and it is rubble.
    if (s.alive) {
        if (s.hitT > 0) s.hitT--
        if (s.state === 'closed') {
            s.t--
            if (s.t <= 0) {
                const dx = s.x - p.x
                if (dx < TRIGGER_DX && dx > -40) {
                    s.state = 'tell'; s.t = TELL_TICKS
                    gs.events.push({ t: 'tell', x: s.x + SHRINE_W / 2, y: SHRINE_EYE_Y - SHRINE_H / 2 - 10 })
                }
            }
        } else if (s.state === 'tell') {
            s.t--
            if (s.t <= 0) {
                s.state = 'open'; s.t = OPEN_TICKS; s.volleys++
                gs.events.push({ t: 'shrine-open', x: s.x + SHRINE_W / 2, y: SHRINE_EYE_Y })
            }
        } else if (s.state === 'open') {
            const elapsed = OPEN_TICKS - s.t
            if (SHOT_AT.includes(elapsed)) {
                const ex = s.x + 5, ey = SHRINE_EYE_Y
                const dx = p.x - ex, dy = p.y - ey
                const len = Math.max(1, Math.hypot(dx, dy))
                gs.shots.push({ x: ex, y: ey, vx: (dx / len) * SHOT_SPEED, vy: (dy / len) * SHOT_SPEED, life: 0 })
                gs.events.push({ t: 'shrine-shot', x: ex, y: ey })
            }
            s.t--
            if (s.t <= 0) { s.state = 'closed'; s.t = CLOSE_TICKS }
        }
        // contact — the idol is solid; fly around it or don't fly past it
        // (the shield pops in the idol's place — the chain steps back, the
        // ship lives)
        if (p.invuln <= 0 && overlaps(shipBox(p), shrineBox(s))) {
            if (gs.shield) {
                popShield(gs)
            } else {
                playerDies(gs)
                return gs
            }
        }
    }

    // ---- the bolts ---------------------------------------------------------
    gs.bolts = gs.bolts.filter((b) => {
        b.life++
        if (b.kind === 'missile' && s.alive) {
            const dx = s.x - b.x
            if (dx > -30 && dx < MISSILE_HOME) {
                b.vy = clamp((SHRINE_EYE_Y - b.y) * 0.15, -MISSILE_TURN, MISSILE_TURN)
            }
        }
        b.x += b.vx; b.y += b.vy
        if (b.x < gs.camX - 32 || b.x > STAGE_W + 32 || b.life > 240) return false
        if (s.alive) {
            const bw = b.kind === 'missile' ? MISSILE_W : b.kind === 'beam' ? BEAM_W : BOLT_W
            const bh = b.kind === 'missile' ? MISSILE_H : b.kind === 'beam' ? BEAM_H : BOLT_H
            const bb = { x: b.x, y: b.y - bh / 2, w: bw, h: bh }
            if (overlaps(bb, shrineBox(s))) {
                // the beam pierces: it spends one hit on the idol and keeps
                // flying; everything else stops where it hits
                if (!(b.kind === 'beam' && b.pierced)) {
                    s.hp--
                    s.hitT = 6
                    if (b.kind === 'beam') b.pierced = true
                    if (s.hp <= 0) {
                        s.alive = false
                        gs.score += SHRINE_SCORE
                        gs.events.push({ t: 'shrine-boom', x: s.x + SHRINE_W / 2, y: SHRINE_EYE_Y })
                    } else {
                        gs.events.push({ t: 'shrine-hit', x: b.x, y: b.y })
                    }
                    if (b.kind !== 'beam') return false
                }
            }
        }
        return true
    })

    // ---- the wayshrine's shots ----------------------------------------------
    gs.shots = gs.shots.filter((sh) => {
        sh.life++
        sh.x += sh.vx; sh.y += sh.vy
        if (sh.x < gs.camX - 32 || sh.x > STAGE_W + 32 || sh.y < -32 || sh.y > H + 32 || sh.life > 300) return false
        if (p.invuln <= 0) {
            const sb = { x: sh.x - 3, y: sh.y - 3, w: 6, h: 6 }
            if (overlaps(sb, shipBox(p))) {
                if (gs.shield) {
                    popShield(gs)                    // the bubble takes the shot
                    return false
                }
                playerDies(gs)
                return false
            }
        }
        return true
    })

    // ---- the gate -----------------------------------------------------------
    if (p.x >= GOAL_X) {
        gs.phase = 'won'
        gs.score += GATE_BONUS
        gs.end = { reason: 'gate' }
        gs.events.push({ t: 'gate', x: GOAL_X })
    }
    return gs
}

export function stateHash(gs) {
    const s = JSON.stringify({
        tick: gs.tick, phase: gs.phase, deaths: gs.deaths, score: gs.score,
        cam: Math.round(gs.camX * 100), notch: gs.speedNotch,
        px: Math.round(gs.player.x * 100), py: Math.round(gs.player.y * 100),
        chain: gs.player.chain, cd: gs.player.cooldown, iv: gs.player.invuln,
        shield: gs.shield ? 1 : 0, bombs: gs.bombs, flash: gs.bombFlash,
        cap: gs.capsule.taken ? 1 : 0,
        cap2: gs.capsule2.taken ? 1 : 0,
        cap3: gs.capsule3.taken ? 1 : 0,
        cap4: gs.capsule4.taken ? 1 : 0,
        po: gs.player.pods.map((q) => `${Math.round(q.x * 10)},${Math.round(q.y * 10)}`),
        shr: `${gs.shrine.x},${gs.shrine.hp},${gs.shrine.alive ? 1 : 0},${gs.shrine.state},${gs.shrine.t},${gs.shrine.volleys}`,
        sh: gs.shots.map((q) => `${Math.round(q.x * 10)},${Math.round(q.y * 10)}`),
        bo: gs.bolts.map((b) => `${Math.round(b.x * 10)},${Math.round(b.y * 10)},${b.kind}`),
    })
    let h = 2166136261
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
    return (h >>> 0).toString(16)
}