// SANDSTORM SORTIE — sim.js · slice 1: fly, shoot, refuel (#7428).
// Pure module: no React, no DOM, no Math.random — slice 1's mission is an
// authored map with no sim-side randomness, so the sim is pad-deterministic
// by construction (the shelf's law-3 shape). Juice lives in index.jsx/art.js.
//
// The laws (issue #7428, faithful to Desert Strike, EA 1992 — mechanics only,
// the content is ours):
//   1. The helicopter has inertia and hover: it accelerates, drifts and
//      settles (accel + drag + cap). Every shot costs from the rack.
//   2. Fuel drains while you fly; DEPOT F1 refuels inside its radius; fuel at
//      zero starts the crash sequence and the mission is failed.
// Slice 1 scope: ONE mission, ONE objective (the relay mast), ONE depot, NO
// SAMs. Honest gaps (README): the SAM sites + radar warning, the branching
// objective graph + bonus objectives, the weapon rack's variety (rockets,
// bombs), the mission-briefing intel screens, further missions.
//
// The proof (issue): each mission is a proven-completable objective graph
// with a fuel budget — sandstormcheck flies the direct route into a dry
// crash AND the planner's depot route to a kill with fuel to spare.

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
    RACK: 18,
    FIRE_CD: 9,       // ticks between shells — the held-fire cadence
    SHELL_V: 5.4,     // shell speed, px/tick along the face
    SHELL_LIFE: 52,   // ticks in flight — the range is ~280 px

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
export const MAP = {
    start: { x: 360, y: 1480 },
    depot: { x: 196, y: 860 },
    mast: { x: 470, y: 210 },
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
        shells: [],        // in flight: {x, y, vx, vy, life}
        fx: [],            // the event queue the shell drains (SFX/particles/chatter)
        phaseT: 0,         // ticks spent in crash/clear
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
                        gs.phase = 'clear'
                        gs.phaseT = 0
                        gs.fx.push({ t: 'kill', x: gs.mast.x, y: gs.mast.y }, { t: 'chatter', key: 'kill' })
                    }
                }
            }
            if (sh.x < 0 || sh.x > CFG.WORLD_W || sh.y < 0 || sh.y > CFG.WORLD_H) sh.life = 0
        }
        gs.shells = gs.shells.filter((sh) => sh.life > 0)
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
        shells: gs.shells.length,
        seed: gs.seed,
        hash: stateHash(gs),
    }
}