// BLUE BLUR — HEADWIND HILLS, slice 1: momentum + the loop.
// Pure simulation: no DOM, no drawing, no Math.random — every random the sim
// consumes comes from the seed (mulberry32), so reset(seed) + the same pads
// replay hash-for-hash (the contractcheck law). The shell (index.jsx) paints
// this state and drains s.events; planner.js scripts the attract demo and the
// winnability proof; scripts/blueblurcheck.mjs audits the laws in Node.
//
// The laws (issue #7416 — faithful to Sonic the Hedgehog, Sega 1991; the
// content is ours):
//   - slopes convert height into speed; a dash-launch (draft strip) gets you
//     going; rings are one-hit insurance that scatter when you're hit;
//   - a vertical loop clears only above a minimum entry velocity — below it
//     you slide back down. The loop is an energy gate: v_top^2 = v0^2 - 4gR,
//     so LOOP_MIN_V = sqrt(4gR) * 1.02 is the pinned number the harness tests.
//
// Cast: ZEPH, a blue wind-courier hare; the THISTLE, a hopping spike bur (the
// slice's only enemy); windrings; draft strips; the loop in Headwind Hills.

export const W = 320
export const H = 224
export const FIXED_DT = 1000 / 60

// ---- physics (px per tick at 60 Hz — our own numbers, tuned to the bar) ----
export const ACC = 0.055          // ground acceleration while holding a direction
export const AIR_ACC = 0.03       // air control
export const FRIC = 0.075         // no-input bleed
export const DECEL = 0.16         // opposite-input brake / turn around
export const MAX_V = 6.4          // flat-ground top speed — input alone never exceeds it
export const MAX_SLOPE_V = 11     // hard cap: slopes and drafts may exceed MAX_V, not this
export const GRAV = 0.25
export const JUMP_V = 7.2
export const STOMP_V = 4.6        // bounce after popping a thistle
export const SLOPE_G = 1.0        // slope force: a += SLOPE_G * dy/dx while grounded
export const PAD_ACC = 0.35       // draft strip acceleration
export const PAD_V = 10.5         // draft strip target speed

// ---- the loop ----
export const LOOP_R = 56
export const LOOP_GRAV = GRAV
// Energy gate: at the top, v_top^2 = v0^2 - 4gR. Clear iff v0 >= sqrt(4gR);
// the 1.02 margin keeps the apex speed provably positive (v_top >= 1.3 px/t).
export const LOOP_MIN_V = Math.sqrt(4 * LOOP_GRAV * LOOP_R) * 1.02 // ≈ 7.633
export const LOOP_EXIT_FRICTION = 0.995
export const LOOP_COOLDOWN = 45   // ticks before the entry plane can trigger again

// ---- HEADWIND HILLS, slice 1 geometry ----
export const WORLD_W = 2600
export const GOAL_X = 2520
export const LOOP_X = 1450        // the loop's bottom point (entry plane)
export const RECOVER_X = 1155     // the run-up point: past it, a slide-back recovers
// Linear terrain segments { x0, x1, y0, y1 } — y grows downward, screen coords.
export const TERRAIN = [
    { x0: 0,    x1: 360,  y0: 170, y1: 170 }, // start flat — the first draft strip lives here
    { x0: 360,  x1: 700,  y0: 170, y1: 194 }, // gentle fall — the first payback
    { x0: 700,  x1: 820,  y0: 194, y1: 194 }, // basin — the recovery draft lives here
    { x0: 820,  x1: 1060, y0: 194, y1: 150 }, // the climb — speed is spent here
    { x0: 1060, x1: 1220, y0: 150, y1: 190 }, // the payback fall — steep, feeds the loop
    { x0: 1220, x1: 1560, y0: 190, y1: 190 }, // loop apron (flat, 230px of braking room)
    { x0: 1560, x1: 1900, y0: 190, y1: 190 }, // flat run after the loop
    { x0: 1900, x1: 2300, y0: 190, y1: 208 }, // long glide
    { x0: 2300, x1: 2600, y0: 208, y1: 208 }, // goal flat
]
// Draft strips (dash-launch panels): { x0, x1 } ground spans. They only push
// a runner already moving forward (vx >= 0) — a knockback or a slide-back
// passes through them freely, so no strip can ever wall the player in. The
// basin strip doubles as the recovery guarantee: anywhere in 710..880, holding
// right climbs (the strip's lift outruns the climb's slope) — no soft-lock.
// The apron strip is the slide-back recovery's run-up: retreat to RECOVER_X
// (flat ground — the fall's left face is too steep to retreat over at 6.4),
// then charge, and the fall plus the strip pay the loop's entry price.
export const DRAFTS = [
    { x0: 240,  x1: 320 },  // the teach — launch off the start flat
    { x0: 710,  x1: 880 },  // the recovery — the basin lifts you over the climb's foot
    { x0: 1160, x1: 1240 }, // the run-up — the fall's bottom + apron head, the slide-back's charge
]
// Thistles: hop in place on a patrol sine; the slice's only enemy AI. The
// first sits behind the start ring line — rings are the insurance that teach.
export const THISTLES = [
    { anchor: 210,  hop: 0 },
    { anchor: 1760, hop: 28 },
    { anchor: 2080, hop: 56 },
]

export function groundY(x) {
    const cx = Math.max(0, Math.min(WORLD_W, x))
    for (const s of TERRAIN) {
        if (cx >= s.x0 && cx <= s.x1) {
            const t = s.x1 === s.x0 ? 0 : (cx - s.x0) / (s.x1 - s.x0)
            return s.y0 + (s.y1 - s.y0) * t
        }
    }
    return TERRAIN[TERRAIN.length - 1].y1
}

export function slopeAt(x) {
    const cx = Math.max(0, Math.min(WORLD_W - 1, x))
    for (const s of TERRAIN) {
        if (cx >= s.x0 && cx <= s.x1) return (s.y1 - s.y0) / (s.x1 - s.x0)
    }
    return 0
}

// Thistle position at a tick: patrol sine + parabolic hop. y = the feet line.
export function thistlePos(t, tick) {
    const ph = ((tick + t.hop) % 84) / 84
    const hop = 26 * 4 * ph * (1 - ph)
    const x = t.anchor + 20 * Math.sin((tick + t.hop) * 0.018)
    return { x, y: groundY(x) - hop }
}

// Windring placements — runs of rings lifted off the terrain.
function ringRun(x0, x1, step, lift) {
    const out = []
    for (let x = x0; x <= x1; x += step) out.push({ x, y: groundY(x) - lift })
    return out
}
export const RING_SPOTS = [
    ...ringRun(100, 180, 20, 16),
    ...ringRun(420, 660, 60, 16),
    ...ringRun(900, 1020, 40, 18),
    ...ringRun(1100, 1200, 50, 16),
    ...ringRun(1260, 1380, 30, 16),
    ...ringRun(1500, 1590, 30, 16),
    ...ringRun(1620, 1860, 60, 16),
    ...ringRun(1950, 2250, 60, 16),
    ...ringRun(2380, 2480, 50, 16),
]

// mulberry32 — the sim's one random source (same idiom as GrindCity's sim).
function rnd(s) {
    s.rng = (s.rng + 0x6d2b79f5) >>> 0
    let t = s.rng
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

export function makeGame({ seed = 1 } = {}) {
    return {
        tick: 0,
        seed: seed >>> 0,
        rng: seed >>> 0,
        phase: 'run', // run | dead | clear | won | over
        end: null,    // { reason: 'goal' | 'over' } when done
        stats: { loopsCleared: 0, loopsFailed: 0, loopEntryV: 0, thistlesPopped: 0 },
        player: {
            x: 40, y: groundY(40), vx: 0, vy: 0,
            grounded: true, looping: false, theta: 0,
            invuln: 0, facing: 1, runPhase: 0, deadT: 0,
            loopCooldown: 0, lastLoopExit: null, draftSpan: -1,
        },
        rings: 0,
        lives: 3,
        score: 0,
        recovery: null, // null | 'retreat' | 'charge' — the slide-back recovery ladder
        ringList: RING_SPOTS.map((r) => ({ x: r.x, y: r.y, taken: false })),
        scatter: [],
        thistles: THISTLES.map((t) => ({ anchor: t.anchor, hop: t.hop, alive: true })),
        draftFx: DRAFTS.map(() => 0),
        goalT: 0,
        events: [],
    }
}

function ev(gs, t, extra) {
    gs.events.push(extra ? { t, ...extra } : { t })
}

function respawn(gs) {
    const p = gs.player
    p.x = 40; p.y = groundY(40); p.vx = 0; p.vy = 0
    p.grounded = true; p.looping = false; p.theta = 0
    p.invuln = 60; p.facing = 1; p.runPhase = 0; p.deadT = 0
    p.loopCooldown = 0; p.lastLoopExit = null; p.draftSpan = -1
    gs.rings = 0
    gs.recovery = null
    gs.scatter = []
    for (const r of gs.ringList) r.taken = false
    for (const t of gs.thistles) t.alive = true
    gs.phase = 'run'
}

function hurt(gs) {
    const p = gs.player
    if (gs.rings > 0) {
        // one-hit insurance: the rings scatter (seeded fan — deterministic)
        const n = Math.min(gs.rings, 14)
        for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 + (rnd(gs) - 0.5) * 0.5
            const sp = 2 + rnd(gs) * 2.4
            gs.scatter.push({
                x: p.x, y: p.y - 12,
                vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.2,
                ttl: 300, armed: 24, spin: rnd(gs) * 6.28,
            })
        }
        gs.rings = 0
        p.invuln = 100
        p.vx = -p.facing * 2.5
        p.vy = -3
        p.grounded = false
        ev(gs, 'hit')
    } else {
        gs.lives--
        gs.phase = 'dead'
        p.deadT = 0
        p.vy = -6
        p.vx *= 0.3
        ev(gs, 'death')
    }
}

function attachLoop(gs) {
    const p = gs.player
    p.looping = true
    p.theta = 0.001
    p.grounded = false
    p.loopCooldown = 0
    gs.recovery = null // re-entering the loop ends any recovery ladder
    gs.stats.loopEntryV = Math.abs(p.vx)
    ev(gs, 'loopEnter')
}

// Tangential dynamics on the ring: theta runs 0 (bottom) -> 2PI (bottom again).
// Gravity's tangential component is -g*sin(theta): it bleeds speed up the
// climb and pays it back on the far side. v_top^2 = v0^2 - 4gR decides it.
function loopStep(gs) {
    const p = gs.player
    const baseY = groundY(LOOP_X)
    p.vx += -LOOP_GRAV * Math.sin(p.theta)
    p.theta += p.vx / LOOP_R
    if (p.theta >= Math.PI * 2) {
        p.looping = false
        p.theta = 0
        p.x = LOOP_X + 2
        p.y = baseY
        p.grounded = true
        p.vx = Math.max(1, p.vx * LOOP_EXIT_FRICTION)
        p.loopCooldown = LOOP_COOLDOWN
        p.lastLoopExit = 'clear'
        gs.stats.loopsCleared++
        ev(gs, 'loopClear')
    } else if (p.theta <= 0 && p.vx < 0) {
        p.looping = false
        p.theta = 0
        p.x = LOOP_X - 2
        p.y = baseY
        p.grounded = true
        p.vx = Math.min(-1, p.vx * LOOP_EXIT_FRICTION)
        p.loopCooldown = LOOP_COOLDOWN
        p.lastLoopExit = 'fail'
        gs.stats.loopsFailed++
        gs.recovery = 'retreat' // the planner's ladder: back to the run-up, then charge
        ev(gs, 'loopFail')
    } else {
        p.x = LOOP_X + LOOP_R * Math.sin(p.theta)
        p.y = baseY - LOOP_R + LOOP_R * Math.cos(p.theta)
    }
}

export function step(gs, pad) {
    gs.tick++
    const p = gs.player
    if (gs.phase === 'won' || gs.phase === 'over') return

    if (gs.phase === 'dead') {
        // the death hop: Zeph pops up, then tumbles off — no collisions
        p.deadT++
        p.vy += GRAV * 0.6
        p.y += p.vy
        p.x += p.vx * 0.3
        if (p.deadT > 90) {
            if (gs.lives > 0) respawn(gs)
            else {
                gs.phase = 'over'
                gs.end = { reason: 'over' }
                ev(gs, 'gameOver')
            }
        }
        return
    }

    if (gs.phase === 'clear') {
        // act clear: coast to a stop at the sign, then the win books
        gs.goalT++
        p.vx *= 0.9
        if (Math.abs(p.vx) < 0.4) p.vx = 0
        p.x += p.vx
        p.y = groundY(p.x)
        if (gs.goalT > 100) {
            gs.phase = 'won'
            gs.end = { reason: 'goal' }
            ev(gs, 'win')
        }
        return
    }

    // ------------------------------------------------------------ run ----
    if (p.invuln > 0) p.invuln--
    if (p.loopCooldown > 0) p.loopCooldown--
    // the recovery ladder is one-way: retreat past the run-up point, then charge
    if (gs.recovery === 'retreat' && p.x < RECOVER_X) gs.recovery = 'charge'

    const dir = (pad.right ? 1 : 0) - (pad.left ? 1 : 0)

    if (p.looping) {
        loopStep(gs)
    } else {
        const prevX = p.x
        if (p.grounded) {
            // horizontal forces: input / friction, then the slope, then drafts
            if (dir !== 0) {
                const sameWay = p.vx * dir >= 0
                if (!sameWay) p.vx += -Math.sign(p.vx || dir) * DECEL
                else if (Math.abs(p.vx) < MAX_V) p.vx += ACC * dir
                // same way at/above MAX_V: momentum holds — no bleed, no gain
            } else if (Math.abs(p.vx) <= FRIC) {
                p.vx = 0
            } else {
                p.vx -= Math.sign(p.vx) * FRIC
            }
            p.vx += SLOPE_G * slopeAt(p.x)
            for (let i = 0; i < DRAFTS.length; i++) {
                const d = DRAFTS[i]
                // direction-conditional: a strip only pushes a runner already
                // moving forward — knockbacks and slide-backs pass through free
                if (p.x >= d.x0 && p.x <= d.x1 && p.vx >= 0 && p.vx < PAD_V) {
                    p.vx = Math.min(PAD_V, p.vx + PAD_ACC)
                    gs.draftFx[i] = 10
                    if (p.draftSpan !== i) { p.draftSpan = i; ev(gs, 'draft', { i }) }
                }
            }
            if (p.draftSpan >= 0 && (p.x < DRAFTS[p.draftSpan].x0 || p.x > DRAFTS[p.draftSpan].x1)) p.draftSpan = -1
            p.vx = Math.max(-MAX_SLOPE_V, Math.min(MAX_SLOPE_V, p.vx))
            // jump launches this tick
            if (pad.a) {
                p.vy = -JUMP_V
                p.grounded = false
                ev(gs, 'jump')
            }
        }
        if (!p.grounded) {
            if (dir !== 0) p.vx += AIR_ACC * dir
            p.vx = Math.max(-MAX_SLOPE_V, Math.min(MAX_SLOPE_V, p.vx))
            p.vy += GRAV
            p.x += p.vx
            p.y += p.vy
            const gy = groundY(p.x)
            if (p.y >= gy) {
                p.y = gy
                p.vy = 0
                p.grounded = true
                ev(gs, 'land')
            }
        } else {
            p.x += p.vx
            p.y = groundY(p.x)
        }
        p.x = Math.max(8, Math.min(WORLD_W - 8, p.x))

        // the loop's entry plane: a rightward crossing always catches —
        // above LOOP_MIN_V it clears, below it the dynamics slide back down
        if (!p.looping && p.loopCooldown === 0 && prevX < LOOP_X && p.x >= LOOP_X && p.vx > 0) {
            attachLoop(gs)
            loopStep(gs)
        }
    }

    if (Math.abs(p.vx) > 0.3) p.facing = p.vx > 0 ? 1 : -1
    p.runPhase += Math.abs(p.vx) * 0.09

    for (let i = 0; i < gs.draftFx.length; i++) if (gs.draftFx[i] > 0) gs.draftFx[i]--

    // rings: standing windrings
    for (const r of gs.ringList) {
        if (!r.taken && Math.abs(r.x - p.x) < 12 && Math.abs(r.y - (p.y - 12)) < 15) {
            r.taken = true
            gs.rings++
            gs.score += 10
            ev(gs, 'ring', { x: r.x, y: r.y })
        }
    }
    // scattered rings: fly, bounce, then become collectable again
    for (const sr of gs.scatter) {
        sr.ttl--
        if (sr.armed > 0) sr.armed--
        sr.vy += 0.18
        sr.x += sr.vx
        sr.y += sr.vy
        const gy = groundY(sr.x)
        if (sr.y > gy - 5) {
            sr.y = gy - 5
            sr.vy *= -0.45
            sr.vx *= 0.85
            if (Math.abs(sr.vy) < 0.6) sr.vy = 0
        }
        if (sr.armed <= 0 && Math.abs(sr.x - p.x) < 14 && Math.abs(sr.y - (p.y - 12)) < 16) {
            sr.ttl = 0
            gs.rings++
            gs.score += 10
            ev(gs, 'ring', { x: sr.x, y: sr.y })
        }
    }
    gs.scatter = gs.scatter.filter((sr) => sr.ttl > 0)

    // thistles: stomp from above, hurt on contact
    for (const t of gs.thistles) {
        if (!t.alive) continue
        const tp = thistlePos(t, gs.tick)
        const dx = Math.abs(tp.x - p.x)
        const dy = Math.abs(tp.y - 8 - (p.y - 12))
        if (dx < 14 && dy < 16) {
            if (!p.grounded && p.vy > 0.5 && p.y - 12 < tp.y - 8) {
                t.alive = false
                gs.score += 100
                gs.stats.thistlesPopped++
                p.vy = -STOMP_V
                ev(gs, 'stomp', { x: tp.x, y: tp.y })
            } else if (p.invuln <= 0) {
                hurt(gs)
                break
            }
        }
    }

    // the goal sign books the act
    if (gs.phase === 'run' && p.x >= GOAL_X) {
        gs.phase = 'clear'
        gs.goalT = 0
        gs.score += 1000 + gs.rings * 100
        ev(gs, 'goal')
    }
}

// FNV-1a over the load-bearing fields — the contract's replay hash.
export function stateHash(s) {
    const p = s.player
    const str = [
        s.tick, s.phase,
        Math.round(p.x * 64), Math.round(p.y * 64),
        Math.round(p.vx * 1000), Math.round(p.vy * 1000),
        p.looping ? Math.round(p.theta * 1000) : -1,
        s.rings, s.lives, s.score,
        s.stats.loopsCleared, s.stats.loopsFailed, s.stats.thistlesPopped,
        Math.round(s.stats.loopEntryV * 100),
        s.thistles.map((t) => (t.alive ? 1 : 0)).join(''),
        s.scatter.length,
        s.seed,
    ].join('|')
    let h = 2166136261
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i)
        h = Math.imul(h, 16777619)
    }
    return h >>> 0
}
