// SANDSTORM SORTIE — sim.js · slice 1: fly, shoot, refuel · slice 2: SAM
// sites + radar warning · slice 3: the branching objective graph (#7428).
// Pure module: no React, no DOM, no Math.random — the mission is an authored
// map with no sim-side randomness, so the sim is pad-deterministic by
// construction (the shelf's law-3 shape). Juice lives in index.jsx/art.js.
//
// The laws (issue #7428, faithful to Desert Strike, EA 1992 — mechanics only,
// the content is ours):
//   1. The helicopter has inertia and hover: it accelerates, drifts and
//      settles (accel + drag + cap). Every shot costs from the rack.
//   2. Fuel drains while you fly; DEPOT F1 refuels inside its radius; fuel at
//      zero starts the crash sequence and the mission is failed.
//   3. (slice 2) SAM sites: ground-to-air pickets with an engagement envelope.
//      Inside it the RWR lights; a LOCK of SAM_LOCK ticks launches a homing
//      missile (slower than the chopper, turn-rate limited, finite motor —
//      break away hard and it dies). The sites are cannon targets: SAM_HP
//      hits each, and a dead site's envelope is dead. The rack cannot kill
//      everything (5+5+9 > 18) — the route kills one and slips the other.
// Slice 2 scope: TWO sites (PICKET-1 on the depot→mast corridor, PICKET-2 on
// the insertion→depot leg), RWR, lock→launch, missiles, site kills.
// Slice 3 scope: the objective graph — the mission map gains a COMMAND BUNKER
// (primary, north-west of the mast: the compound's two primaries are 170 px
// apart, so either order is affordable) and an AMMO DUMP (bonus, sitting ON
// the corridor: the rack decides — 5+4+9 = 18/18 for the canonical route,
// the dump only fits if PICKET-1 is slipped). The mission clears when EVERY
// primary is down; one primary is a tickler, not a win. Honest gaps (README):
// the weapon rack's variety, the mission-briefing intel screens, further
// missions, feel debt.
//
// The proof (issue): each mission is a proven-completable objective graph
// with a fuel budget — sandstormcheck flies the direct route into a dry
// crash AND the planner's depot route through the graph to a kill with fuel
// to spare, in BOTH primary orders, now past the pickets too.

export const W = 320, H = 224 // the Genesis-era view; the map scrolls under it
export const FIXED_DT = 1000 / 60

export const CFG = {
    // --- flight: inertia and hover (law 1) ---
    ACC: 0.095,       // px/tick² per held direction
    DRAG: 0.958,      // velocity kept per tick — the drift, the settle
    VMAX: 2.15,       // px/tick terminal speed (the cap ≈ the drag terminal)
    WORLD_W: 720, WORLD_H: 1600, // the authored mission map
    EDGE: 14,         // the map's soft border — velocity dies at the edge

    // --- fuel (law 2) ---
    FUEL_MAX: 100,
    FUEL_START: 54,   // the start tank CANNOT reach the mast direct (check 8a)
    FUEL_DRAIN: 0.15, // per tick, always burning while alive
    FUEL_LOW: 25,     // the warning threshold (chatter + HUD flash)
    DEPOT_R: 38,      // refuel radius around DEPOT F1
    REFUEL_RATE: 0.75,// per tick inside the radius

    // --- the rack: every shot costs (law 1) ---
    // Slice 3 widened it 18 → 22: the graph's arithmetic (PICKET-1 5 +
    // bunker 3 + mast 9 = 17 kills, plus the dance's waste) needs the slack,
    // and the kill reserve (site hp + the alive primaries' hp) must not sit
    // ON the rack — a reserve that exact flips to the bypass on the first
    // shell spent and strands the dance mid-rotation. Killing BOTH pickets
    // and both primaries is still 22 + waste > 22: the slip is forced.
    RACK: 22,
    FIRE_CD: 9,       // ticks between shells — the held-fire cadence
    SHELL_V: 5.4,     // shell speed, px/tick along the face
    SHELL_LIFE: 52,   // ticks in flight — the range is ~280 px

    // --- the SAM pickets (law 3, slice 2) ---
    SAM_R: 100,       // the engagement envelope — pinned by behavior in the check
    SAM_LOCK: 60,     // ticks inside the envelope before a launch
    SAM_REARM: 300,   // ticks between launches from one site
    SAM_HP: 5,        // shells to drop a site
    SAM_HIT_R: 20,    // the site's hit radius
    SAM_SCORE: 150,   // the kill pays (on top of HIT_SCORE per shell)

    // --- the missile: slower than you, but it turns and it burns ---
    MSL_V: 2.0,       // px/tick — under the chopper's 2.15 cap: break away, live
    MSL_TURN: 0.05,   // rad/tick — the turn-rate limit (~40 px turn radius)
    MSL_BURN: 200,    // motor ticks; after burnout it rides straight
    MSL_FUSE: 14,     // proximity fuse radius
    MSL_LIFE: 340,    // total ticks in flight — then it dies
    MSL_RWR: 300,     // the RWR stays lit for a missile this close

    // --- the objective: the relay mast ---
    MAST_HP: 9,
    MAST_R: 26,       // the hit radius
    HIT_SCORE: 25,
    KILL_SCORE: 500,
    FUEL_BONUS: 2,    // per whole fuel unit left at the kill — conservation pays

    // --- phases ---
    CRASH_TICKS: 96,  // the spin-down before the explosion
    CLEAR_TICKS: 150, // the MISSION COMPLETE banner before the curtain
}

// The authored map — a fixed sequence, never rolled. South insertion,
// west-middle depot, north-east mast: the direct line is longer in FUEL than
// the start tank holds, so DEPOT F1 is not decoration, it is the route.
// The pickets (slice 2): PICKET-1 covers the depot→mast corridor (169 px of
// it inside the envelope — kill it or slip it, the rack and the tank each
// pay); PICKET-2 covers the eastern approach (the mast's firing orbit stays
// south-west of it; an overshoot east finds the envelope). Both sit ≥150 px
// off the x=360 insertion lane and clear of the depot pad, so the slice-1
// proofs — the direct route is a FUEL crash, the insertion leg reaches F1 —
// are untouched: refuelling is safe, transiting the corridor is not.
export const MAP = {
    start: { x: 360, y: 1480 },
    depot: { x: 196, y: 860 },
    mast: { x: 470, y: 210 },
    sams: [
        { id: 'PICKET-1', x: 210, y: 690 },
        { id: 'PICKET-2', x: 620, y: 450 },
    ],
    // slice 3 — the objective graph. The BUNKER is the mast's northern pair:
    // 170 px apart, so the corridor route reaches either first and BOTH
    // orders (bunker→mast, mast→bunker) cost within ~35 px of each other —
    // the order is the player's, not the tank's. The DUMP sits ON the
    // depot→corridor line (2 px off it): free to take if the rack allows,
    // and the rack does NOT allow it on the canonical route (PICKET-1 5 +
    // bunker 4 + mast 9 = 18 of 18) — slip PICKET-1 and it fits (2+4+9 = 15).
    // The dump also sits 255 px from the mast, outside the firing dance's
    // 240 px reach, so the compound engagements never stray onto it.
    objectives: [
        { id: 'BUNKER', kind: 'primary', x: 320, y: 130, hp: 3, r: 22, score: 400 },
        { id: 'DUMP', kind: 'bonus', x: 280, y: 380, hp: 2, r: 20, score: 250 },
    ],
}

export function makeGame(opts = {}) {
    const seed = (opts.seed >>> 0) || 1
    return {
        seed,
        tick: 0,
        phase: 'play', // play | crash | clear | over
        result: null,  // 'complete' | 'crash' — set when phase becomes 'over'
        score: 0,
        heli: { x: MAP.start.x, y: MAP.start.y, vx: 0, vy: 0, face: -Math.PI / 2 },
        fuel: CFG.FUEL_START,
        rack: CFG.RACK,
        fireCd: 0,
        refuelHold: 0,     // ticks inside the depot radius (chatter edge)
        lowFuelSaid: false,
        mast: { x: MAP.mast.x, y: MAP.mast.y, hp: CFG.MAST_HP, alive: true },
        objectives: MAP.objectives.map((o) => ({ ...o, alive: true })),
        sams: MAP.sams.map((s) => ({
            id: s.id, x: s.x, y: s.y, hp: CFG.SAM_HP,
            alive: true, lock: 0, rearm: 0,
        })),
        missiles: [],      // in flight: {x, y, vx, vy, face, burn, life}
        rwr: false,        // the radar warning is lit (lock, or a missile close)
        samLockSaid: false, // the first-envelope-entry chatter edge
        missileSaid: false, // the first-launch chatter edge
        samLaunches: 0,    // launches this mission — the check's pin
        shells: [],        // in flight: {x, y, vx, vy, life}
        fx: [],            // the event queue the shell drains (SFX/particles/chatter)
        phaseT: 0,         // ticks spent in crash/clear
    }
}

// The graph's law (slice 3): the mission clears when EVERY primary is down —
// the mast and the bunker. One primary is a tickler, not a win; the first
// kill says so out loud ('onemore'), the last one clears ('kill').
function primariesDown(gs) {
    return !gs.mast.alive && gs.objectives.every((o) => o.kind !== 'primary' || !o.alive)
}

function finishPrimary(gs) {
    if (primariesDown(gs)) {
        gs.phase = 'clear'
        gs.phaseT = 0
        gs.fx.push({ t: 'chatter', key: 'kill' })
    } else {
        gs.fx.push({ t: 'chatter', key: 'onemore' })
    }
}

export function step(gs, input = {}) {
    gs.tick++
    const h = gs.heli

    if (gs.phase === 'play') {
        // --- flight: accelerate, drag, cap — it drifts and settles ---
        let ax = 0, ay = 0
        if (input.left) ax -= CFG.ACC
        if (input.right) ax += CFG.ACC
        if (input.up) ay -= CFG.ACC
        if (input.down) ay += CFG.ACC
        h.vx = (h.vx + ax) * CFG.DRAG
        h.vy = (h.vy + ay) * CFG.DRAG
        const sp = Math.hypot(h.vx, h.vy)
        if (sp > CFG.VMAX) { h.vx *= CFG.VMAX / sp; h.vy *= CFG.VMAX / sp }
        h.x += h.vx
        h.y += h.vy
        // the map's border: a soft clamp — the velocity dies at the edge
        if (h.x < CFG.EDGE) { h.x = CFG.EDGE; h.vx = 0 }
        if (h.x > CFG.WORLD_W - CFG.EDGE) { h.x = CFG.WORLD_W - CFG.EDGE; h.vx = 0 }
        if (h.y < CFG.EDGE) { h.y = CFG.EDGE; h.vy = 0 }
        if (h.y > CFG.WORLD_H - CFG.EDGE) { h.y = CFG.WORLD_H - CFG.EDGE; h.vy = 0 }
        // the sprite faces its velocity — the cannon fires along the face
        if (sp > 0.35) h.face = Math.atan2(h.vy, h.vx)

        // --- fuel: law 2. It drains while you fly. ---
        gs.fuel -= CFG.FUEL_DRAIN

        // --- DEPOT F1: refuel inside the radius — AFTER the burn, so a full
        // pad holds the tank at the stop, and a hover over the pad at
        // near-zero fuel is saved by the rate before the crash check sees 0. ---
        const dd = Math.hypot(h.x - MAP.depot.x, h.y - MAP.depot.y)
        if (dd <= CFG.DEPOT_R) {
            if (gs.refuelHold === 0) gs.fx.push({ t: 'chatter', key: 'refuel' })
            gs.refuelHold++
            gs.fuel = Math.min(CFG.FUEL_MAX, gs.fuel + CFG.REFUEL_RATE)
            if (gs.tick % 14 === 0) gs.fx.push({ t: 'refuelpulse' })
        } else {
            gs.refuelHold = 0
        }

        // --- the warning, then the crash: dry = down (law 2) ---
        if (gs.fuel <= CFG.FUEL_LOW && !gs.lowFuelSaid) {
            gs.lowFuelSaid = true
            gs.fx.push({ t: 'chatter', key: 'lowfuel' })
        }
        if (gs.fuel <= 0) {
            gs.fuel = 0
            gs.phase = 'crash'
            gs.phaseT = 0
            gs.fx.push({ t: 'chatter', key: 'dry' }, { t: 'crashstart' })
        }

        // --- the rack: every shot costs (law 1) ---
        if (gs.fireCd > 0) gs.fireCd--
        if (input.a && gs.fireCd <= 0) {
            gs.fireCd = CFG.FIRE_CD
            if (gs.rack > 0) {
                gs.rack--
                const c = Math.cos(h.face), s = Math.sin(h.face)
                gs.shells.push({
                    x: h.x + c * 12, y: h.y + s * 12,
                    vx: c * CFG.SHELL_V, vy: s * CFG.SHELL_V,
                    life: CFG.SHELL_LIFE,
                })
                gs.fx.push({ t: 'shot', x: h.x + c * 12, y: h.y + s * 12 })
            } else {
                gs.fx.push({ t: 'dryfire' }) // the empty rack is a click
            }
        }
        // --- the SAM pickets (law 3): envelope, lock, launch — the RWR ---
        // Inside the envelope the lock counts; at SAM_LOCK the site launches
        // and rearms. Lock resets the moment you are out — breaking the
        // envelope is half the answer, the missile is the other half.
        let rwr = false
        for (const s of gs.sams) {
            if (!s.alive) continue
            if (s.rearm > 0) s.rearm--
            const d = Math.hypot(h.x - s.x, h.y - s.y)
            if (d <= CFG.SAM_R) {
                s.lock++
                if (!gs.samLockSaid) {
                    gs.samLockSaid = true
                    gs.fx.push({ t: 'chatter', key: 'samlock' })
                }
                if (s.lock >= CFG.SAM_LOCK && s.rearm <= 0 && gs.phase === 'play') {
                    s.rearm = CFG.SAM_REARM
                    gs.samLaunches++
                    const a = Math.atan2(h.y - s.y, h.x - s.x)
                    gs.missiles.push({
                        x: s.x + Math.cos(a) * 12, y: s.y + Math.sin(a) * 12,
                        vx: Math.cos(a) * CFG.MSL_V, vy: Math.sin(a) * CFG.MSL_V,
                        face: a, burn: CFG.MSL_BURN, life: CFG.MSL_LIFE,
                    })
                    gs.fx.push({ t: 'samlaunch', x: s.x, y: s.y })
                    if (!gs.missileSaid) {
                        gs.missileSaid = true
                        gs.fx.push({ t: 'chatter', key: 'missile' })
                    }
                }
            } else {
                s.lock = 0
            }
            if (s.lock > 0) rwr = true
        }

        // --- missiles: they turn (limited), they burn (finite), they fuse.
        // A hit is the crash sequence — the same spin-down as a dry tank. ---
        for (const m of gs.missiles) {
            m.life--
            if (m.burn > 0) {
                m.burn--
                const want = Math.atan2(h.y - m.y, h.x - m.x)
                let turn = want - m.face
                while (turn > Math.PI) turn -= 2 * Math.PI
                while (turn < -Math.PI) turn += 2 * Math.PI
                if (turn > CFG.MSL_TURN) turn = CFG.MSL_TURN
                if (turn < -CFG.MSL_TURN) turn = -CFG.MSL_TURN
                m.face += turn
                m.vx = Math.cos(m.face) * CFG.MSL_V
                m.vy = Math.sin(m.face) * CFG.MSL_V
            }
            m.x += m.vx
            m.y += m.vy
            const dm = Math.hypot(h.x - m.x, h.y - m.y)
            if (gs.phase === 'play' && dm <= CFG.MSL_FUSE) {
                m.life = 0 // the tank is untouched — this death is not fuel's
                gs.phase = 'crash'
                gs.phaseT = 0
                gs.fx.push({ t: 'missilehit', x: m.x, y: m.y }, { t: 'chatter', key: 'missilehit' })
            } else if (dm <= CFG.MSL_RWR) {
                rwr = true // terminal warning: the missile is close, lit
            }
        }
        gs.missiles = gs.missiles.filter(
            (m) => m.life > 0 && m.x >= 0 && m.x <= CFG.WORLD_W && m.y >= 0 && m.y <= CFG.WORLD_H)
        gs.rwr = rwr
    } else if (gs.phase === 'crash') {
        // the wobble: control gone, the helicopter settles into the dunes
        gs.phaseT++
        h.vx *= 0.9
        h.vy *= 0.9
        h.x += h.vx
        h.y += h.vy
        h.face += 0.14 // the spin-down
        if (gs.phaseT === CFG.CRASH_TICKS) {
            gs.phase = 'over'
            gs.result = 'crash'
            gs.fx.push({ t: 'explode', x: h.x, y: h.y }, { t: 'chatter', key: 'down' })
        }
    } else if (gs.phase === 'clear') {
        // holding station over the ruin — drift only, the banner runs
        gs.phaseT++
        h.vx *= 0.94
        h.vy *= 0.94
        h.x += h.vx
        h.y += h.vy
        if (gs.phaseT >= CFG.CLEAR_TICKS) {
            gs.phase = 'over'
            gs.result = 'complete'
        }
    }

    // --- shells in flight (every phase but the curtain) ---
    if (gs.phase !== 'over') {
        for (const sh of gs.shells) {
            sh.x += sh.vx
            sh.y += sh.vy
            sh.life--
            if (gs.mast.alive) {
                const dx = sh.x - gs.mast.x, dy = sh.y - gs.mast.y
                if (dx * dx + dy * dy <= CFG.MAST_R * CFG.MAST_R) {
                    sh.life = 0
                    gs.mast.hp--
                    gs.score += CFG.HIT_SCORE
                    gs.fx.push({ t: 'hit', x: sh.x, y: sh.y })
                    if (gs.mast.hp <= 0) {
                        gs.mast.alive = false
                        gs.score += CFG.KILL_SCORE + Math.round(gs.fuel) * CFG.FUEL_BONUS
                        gs.fx.push({ t: 'kill', x: gs.mast.x, y: gs.mast.y, id: 'MAST' })
                        finishPrimary(gs)
                    }
                }
            }
            if (sh.life > 0) {
                // the pickets are cannon targets too (law 3): SAM_HP drops one
                for (const s of gs.sams) {
                    if (!s.alive) continue
                    const dx = sh.x - s.x, dy = sh.y - s.y
                    if (dx * dx + dy * dy <= CFG.SAM_HIT_R * CFG.SAM_HIT_R) {
                        sh.life = 0
                        s.hp--
                        gs.score += CFG.HIT_SCORE
                        gs.fx.push({ t: 'hit', x: sh.x, y: sh.y })
                        if (s.hp <= 0) {
                            s.alive = false
                            s.lock = 0 // a dead site's envelope is dead
                            gs.score += CFG.SAM_SCORE
                            gs.fx.push({ t: 'samkill', x: s.x, y: s.y }, { t: 'chatter', key: 'samkill' })
                        }
                        break
                    }
                }
            }
            if (sh.life > 0) {
                // the graph's targets are cannon targets too (slice 3): the
                // bunker (primary) and the dump (bonus) take their own hits,
                // their own scores, their own voices
                for (const o of gs.objectives) {
                    if (!o.alive) continue
                    const dx = sh.x - o.x, dy = sh.y - o.y
                    if (dx * dx + dy * dy <= o.r * o.r) {
                        sh.life = 0
                        o.hp--
                        gs.score += CFG.HIT_SCORE
                        gs.fx.push({ t: 'hit', x: sh.x, y: sh.y })
                        if (o.hp <= 0) {
                            o.alive = false
                            gs.score += o.score
                            if (o.kind === 'bonus') {
                                gs.fx.push({ t: 'dumpkill', x: o.x, y: o.y }, { t: 'chatter', key: 'dumpkill' })
                            } else {
                                gs.fx.push({ t: 'kill', x: o.x, y: o.y, id: o.id })
                                finishPrimary(gs)
                            }
                        }
                        break
                    }
                }
            }
            if (sh.x < 0 || sh.x > CFG.WORLD_W || sh.y < 0 || sh.y > CFG.WORLD_H) sh.life = 0
        }
        gs.shells = gs.shells.filter((sh) => sh.life > 0)
        // missiles in flight keep flying through the curtain phases — no fuse,
        // no guidance, just the smoke trail riding its arc
        if (gs.phase !== 'play') {
            for (const m of gs.missiles) { m.life--; m.x += m.vx; m.y += m.vy }
            gs.missiles = gs.missiles.filter(
                (m) => m.life > 0 && m.x >= 0 && m.x <= CFG.WORLD_W && m.y >= 0 && m.y <= CFG.WORLD_H)
        }
    }
}

// FNV-1a over the marks that reach state() — the determinism pin.
export function stateHash(gs) {
    let h = 2166136261
    const mix = (v) => {
        h ^= Math.round(v * 1000) | 0
        h = Math.imul(h, 16777619) >>> 0
    }
    mix(gs.tick); mix(gs.score); mix(gs.fuel); mix(gs.rack); mix(gs.fireCd)
    mix(gs.phase === 'play' ? 0 : gs.phase === 'crash' ? 1 : gs.phase === 'clear' ? 2 : 3)
    mix(gs.result === 'complete' ? 1 : gs.result === 'crash' ? 2 : 0)
    const hli = gs.heli
    mix(hli.x); mix(hli.y); mix(hli.vx); mix(hli.vy); mix(hli.face)
    mix(gs.mast.hp); mix(gs.mast.alive ? 1 : 0)
    for (const o of gs.objectives) { mix(o.hp); mix(o.alive ? 1 : 0) }
    mix(gs.samLaunches); mix(gs.rwr ? 1 : 0)
    for (const s of gs.sams) { mix(s.hp); mix(s.alive ? 1 : 0); mix(s.lock); mix(s.rearm) }
    for (const m of gs.missiles) { mix(m.x); mix(m.y); mix(m.face); mix(m.burn); mix(m.life) }
    mix(gs.shells.length)
    for (const sh of gs.shells) { mix(sh.x); mix(sh.y); mix(sh.life) }
    return h >>> 0
}

// Plain-JSON state for the contract (tick, score, done required).
export function publicState(gs) {
    return {
        tick: gs.tick,
        score: gs.score,
        done: gs.phase === 'over',
        phase: gs.phase,
        result: gs.result,
        fuel: gs.fuel,
        rack: gs.rack,
        x: gs.heli.x, y: gs.heli.y,
        vx: gs.heli.vx, vy: gs.heli.vy,
        mastHp: gs.mast.hp,
        mastAlive: gs.mast.alive,
        objectives: gs.objectives.map((o) => ({ id: o.id, kind: o.kind, x: o.x, y: o.y, hp: o.hp, alive: o.alive })),
        sams: gs.sams.map((s) => ({ id: s.id, x: s.x, y: s.y, hp: s.hp, alive: s.alive, locked: s.lock > 0 })),
        missiles: gs.missiles.map((m) => ({ x: m.x, y: m.y, face: m.face })),
        rwr: gs.rwr,
        samLaunches: gs.samLaunches,
        shells: gs.shells.length,
        seed: gs.seed,
        hash: stateHash(gs),
    }
}