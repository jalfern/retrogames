// KARATEKA — The Collapsing Bridge (stage 1) in pure, deterministic ticks.
// No Math.random, no Date, no DOM: the same tick sequence in and out of a
// browser, which lets scripts/karatekacheck.mjs audit the rules offline —
// and lets the attract demo be the same autopilot that wins the stage.
//
// One set-piece: the bridge. You are Akira — a karate master crossing
// enemy country — and the warlord's enforcer bars the way. The bridge
// crumbles behind you (a one-minute discipline); KO the enforcer across
// the duel and reach the far ledge.
//
// The duel's vocabulary (the 1984 spec, one master, one enforcer):
//   punch  — fast, short reach, 1 dmg
//   kick   — slower, long reach, 2 dmg
//   throw  — clinch-range, 3 dmg, knocks the enforcer down
//   block  — hold down: the enforcer's swing does no damage, you stagger
// The enforcer is the player's duel: it reads your rhythm (a whiff feeds it
// more eagerness), telegraphs its swing before it lands, and fights back.

export const W = 320, H = 180
export const GROUND_Y = 118          // the bridge deck
export const FIXED_DT = 1000 / 60

export const SPAWN_X = 46
export const ENEMY_X0 = 190
export const GOAL_X = 292
export const BRIDGE_X = 12
export const MOVE_SPEED = 1.4
// Bodies are bodies (#12031 scout round 1): a living enforcer is a wall, not
// a doorway. Without this the simplest player input — hold right — phased
// Akira through the duel and the two gis rendered as one fused mass on a
// bridge narrow enough that the fall is on both sides. A downed enforcer is
// NOT a wall: the win walk steps over the body to the far ledge.
export const MIN_SEP = 16

export const BANNER_TICKS = 60
export const GAP_START = BRIDGE_X - 18
export const GAP_RATE = 0.32         // px / tick — the bridge crumbles behind you

export const PLAYER_HP = 3
export const ENEMY_HP = 4
export const ENEMY_TELEGRAPH = 9
export const ENEMY_SWING = 4
export const ENEMY_RANGE = 46
export const ENEMY_APPROACH = 0.35
export const ENEMY_BASE_COOLDOWN = 30
export const PLAYER_STAGGER = 8

export const MOVES = {
    punch: { windup: 4, active: 2, recover: 12, range: 46, dmg: 1,  label: 'PUNCH' },
    kick:  { windup: 9, active: 2, recover: 18, range: 58, dmg: 2,  label: 'KICK' },
    throw: { windup: 7, active: 2, recover: 20, range: 30, dmg: 3,  label: 'THROW' },
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)

export function makeGame() {
    const gs = {
        tick: 0,
        phase: 'banner',
        phaseT: BANNER_TICKS,
        // the banner voice queues with the stage (#12075): the shell plays it
        // over THE COLLAPSING BRIDGE instead of opening in silence.
        events: [{ t: 'banner' }],
        gapX: GAP_START,
        score: 0,
        end: null,                       // { reason: 'goal' | 'hurt' | 'fell' }
        player: {
            x: SPAWN_X, face: 1,
            hp: PLAYER_HP,
            state: 'idle',               // idle | walk | block | attack | stagger | downed
            move: null,                  // 'punch' | 'kick' | 'throw' | null
            stateT: 0,
            anim: 0,
        },
        enemy: {
            x: ENEMY_X0, face: -1,
            hp: ENEMY_HP,
            state: 'idle',               // idle | telegraph | swing | hit | recover | downed
            stateT: 0,
            attackCd: 55,
            eager: 0,                    // whiff debt: reads your rhythm
            anim: 0,
            // the body goes with the bridge (#12075): once the crumbling edge
            // passes under a downed enforcer, it falls into the gorge instead
            // of hovering over the void. `falling` is a flag, not a state —
            // the body is still `downed`, so the win walk stands.
            falling: false,
            fallY: 0,
            fallVy: 0,
        },
    }
    return gs
}

function playerStrike(gs, kind) {
    const p = gs.player
    p.state = 'attack'
    p.move = kind
    p.stateT = 0
    p.face = (gs.enemy.x >= p.x) ? 1 : -1
}

// The one-kick fallback is a leg, not a mood — Akira always lands on the deck.
function playerHitFalls(gs) {
    const p = gs.player
    p.hp = 0
    p.state = 'downed'
    p.stateT = 0
    gs.phase = 'lost'
    gs.end = { reason: 'hurt' }
    // the death dirge rings under the over card (#12075) — the duel does not
    // end in silence after the fatal thud.
    gs.events.push({ t: 'lost', reason: 'hurt' })
}

function playerFalls(gs) {
    const p = gs.player
    gs.phase = 'lost'
    gs.end = { reason: 'fell' }
    p.state = 'downed'
    p.stateT = 0
    gs.events.push({ t: 'fell' })
    gs.events.push({ t: 'lost', reason: 'fell' })
}

export function step(gs, input = {}) {
    if (gs.phase === 'won' || gs.phase === 'lost') { gs.tick++; return gs }
    if (gs.phase === 'banner') {
        gs.phaseT--
        if (gs.phaseT <= 0) gs.phase = 'play'
        gs.tick++
        return gs
    }
    gs.tick++
    const p = gs.player
    const e = gs.enemy

    // The bridge crumbles behind you — the one-minute discipline.
    gs.gapX = GAP_START + gs.tick * GAP_RATE
    if (gs.gapX >= p.x) { playerFalls(gs); return gs }
    // The body goes with the bridge (#12075): the crumbling edge takes the
    // deck under a downed enforcer too — the body falls, it does not hover.
    if (e.state === 'downed' && !e.falling && gs.gapX >= e.x) {
        e.falling = true
        e.fallVy = 0
        gs.events.push({ t: 'bodyfall' })
    }

    // ---- the player's own state machine -------------------------------
    if (p.state === 'attack') {
        const m = MOVES[p.move]
        p.stateT++
        if (p.stateT === m.windup) {
            // first active tick: the hit check, honouring the clinch range
            const dist = Math.abs(e.x - p.x)
            if (e.state !== 'downed' && dist <= m.range) {
                e.hp -= m.dmg
                e.state = 'hit'
                e.stateT = 0
                gs.score += m.dmg * 100
                gs.events.push({ t: 'hit', how: p.move })
                if (e.hp <= 0) {
                    e.state = 'downed'
                    e.stateT = 0
                    gs.events.push({ t: 'ko' })
                }
            } else {
                // Whiff — the enforcer reads your rhythm.
                e.eager = Math.min(e.eager + 2, 8)
                gs.events.push({ t: 'whiff', how: p.move })
            }
        }
        if (p.stateT >= m.windup + m.active + m.recover) {
            p.state = input.block ? 'block' : 'idle'
            p.move = null
            p.stateT = 0
        }
    } else if (p.state === 'stagger') {
        p.stateT++
        if (p.stateT >= PLAYER_STAGGER) {
            p.state = input.block ? 'block' : 'idle'
            p.stateT = 0
        }
    } else {
        // free: the guard first — a held block cancels every attack
        if (input.block) {
            p.state = 'block'
            p.stateT = 0
        } else if (input.punch) {
            playerStrike(gs, 'punch')
        } else if (input.kick) {
            playerStrike(gs, 'kick')
        } else if (input.throw) {
            playerStrike(gs, 'throw')
        } else {
            const moving = input.left || input.right
            if (moving) {
                let nx = p.x + (input.right ? 1 : -1) * MOVE_SPEED
                // the duel's spacing law: never walk into (or through) a living
                // body — stop at MIN_SEP from its centre instead (#12031)
                if (e.state !== 'downed' && Math.abs(nx - e.x) < MIN_SEP) {
                    nx = e.x + (nx >= e.x ? MIN_SEP : -MIN_SEP)
                }
                p.x = nx
                p.face = input.right ? 1 : -1
                p.state = 'walk'
                p.anim = (p.anim + 1) % 8
            } else {
                p.state = 'idle'
            }
        }
    }
    p.x = clamp(p.x, BRIDGE_X + 2, W - 12)

    // ---- the enforcer --------------------------------------------------
    if (e.state === 'downed') {
        e.anim = 0
        if (e.falling) {
            // gravity on the body over the void — deterministic, clamped once
            // it is gone below the frame so the hash stays stable afterwards.
            e.fallVy += 0.34
            e.fallY += e.fallVy
            if (e.fallY > 80) { e.fallY = 80; e.fallVy = 0 }
        }
    } else {
        e.stateT++
        switch (e.state) {
            case 'hit':
                if (e.stateT >= 6) {
                    e.state = 'recover'
                    e.stateT = 0
                    // whiff debt pays off: less cooldown, sooner swing
                    e.attackCd = Math.max(8, ENEMY_BASE_COOLDOWN - e.eager * 2)
                }
                break
            case 'recover':
                if (e.stateT >= 10) { e.state = 'idle'; e.stateT = 0 }
                break
            case 'telegraph':
                if (e.stateT >= ENEMY_TELEGRAPH) { e.state = 'swing'; e.stateT = 0 }
                break
            case 'swing':
                if (e.stateT === 1) {
                    // first swing tick: the contact check
                    const dist = Math.abs(p.x - e.x)
                    const reach = ENEMY_RANGE + 4
                    if (dist <= reach && p.state !== 'downed') {
                        if (p.state === 'block') {
                            // no damage — the guard staggers you instead
                            p.state = 'stagger'
                            p.stateT = 0
                            gs.events.push({ t: 'blocked' })
                        } else {
                            p.hp -= 1
                            p.state = 'stagger'
                            p.stateT = 0
                            gs.events.push({ t: 'hurt' })
                            if (p.hp <= 0) { playerHitFalls(gs); return gs }
                        }
                    }
                }
                if (e.stateT >= ENEMY_SWING) { e.state = 'recover'; e.stateT = 0 }
                break
            default: { // idle
                const dist = Math.abs(p.x - e.x)
                if (dist > 34 && e.state === 'idle') {
                    e.x += Math.sign(p.x - e.x) * ENEMY_APPROACH
                    e.x = clamp(e.x, BRIDGE_X + 8, W - 14)
                    e.anim = (e.anim + 1) % 8
                }
                e.face = (p.x >= e.x) ? 1 : -1
                e.attackCd--
                if (e.attackCd <= 0 && dist < 66 && p.state !== 'downed') {
                    e.state = 'telegraph'
                    e.stateT = 0
                }
                break
            }
        }
    }

    // ---- the goal ------------------------------------------------------
    if (e.state === 'downed' && p.state !== 'downed' && p.x >= GOAL_X) {
        gs.phase = 'won'
        gs.score += 1000
        gs.end = { reason: 'goal' }
        gs.events.push({ t: 'won' })
    }
    return gs
}

export function stateHash(gs) {
    const s = JSON.stringify({
        tick: gs.tick, phase: gs.phase,
        px: Math.round(gs.player.x * 10), ph: gs.player.hp, ps: gs.player.state, pmk: gs.player.move,
        ex: Math.round(gs.enemy.x * 10), eh: gs.enemy.hp, es: gs.enemy.state, ee: gs.enemy.eager,
        ef: gs.enemy.falling ? 1 : 0, efy: Math.round(gs.enemy.fallY),
        gapX: Math.round(gs.gapX * 10), score: gs.score,
    })
    let h = 2166136261
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) }
    return (h >>> 0).toString(16)
}
