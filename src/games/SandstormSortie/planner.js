// SANDSTORM SORTIE — planner.js · the autopilot.
// Deterministic: reads sim state only, returns one pad. It is the attract
// demo's driver AND the harness's fuel-budget proof (issue #7428: "a solver
// plans a route that finishes with fuel to spare"). No memory: the depot
// rule is a pure function of the tank — fuel below the direct-route estimate
// (with a firing-pass reserve) means DEPOT F1; a full sip flips it by itself.
//
// The mast leg is a radial ping-pong: close in outside 140 px (the face
// rides the velocity, so the approach IS the aim), break off radially inside
// it, fire whenever the face is on target and the range covers the mast.

import { CFG, MAP } from './sim.js'

const angNorm = (a) => {
    while (a > Math.PI) a -= 2 * Math.PI
    while (a < -Math.PI) a += 2 * Math.PI
    return a
}

// Steer toward a point, bleeding the drift first when close and fast —
// the helicopter has inertia; the planner has to respect it.
function steer(pad, h, tx, ty) {
    const dx = tx - h.x, dy = ty - h.y
    const d = Math.hypot(dx, dy)
    const sp = Math.hypot(h.vx, h.vy)
    const toward = (dx * h.vx + dy * h.vy) / (d || 1) > 0.3
    if (d < 64 && sp > 0.9 && toward) {
        if (h.vx > 0.15) pad.left = true; else if (h.vx < -0.15) pad.right = true
        if (h.vy > 0.15) pad.up = true; else if (h.vy < -0.15) pad.down = true
        return
    }
    if (dx < -5) pad.left = true; else if (dx > 5) pad.right = true
    if (dy < -5) pad.up = true; else if (dy > 5) pad.down = true
}

export function plan(gs) {
    const pad = { left: false, right: false, up: false, down: false, a: false }
    if (gs.phase !== 'play') return pad
    const h = gs.heli
    const m = gs.mast
    const dMast = Math.hypot(m.x - h.x, m.y - h.y)
    const dDepot = Math.hypot(MAP.depot.x - h.x, MAP.depot.y - h.y)
    const atDepot = dDepot <= CFG.DEPOT_R - 6

    // The fuel rule: the direct route (distance / cruise × ramp factor, plus
    // a firing-pass reserve) against the tank. Below it: DEPOT F1.
    const need = CFG.FUEL_DRAIN * (dMast / CFG.VMAX * 1.25 + 90)

    if (atDepot && gs.fuel < CFG.FUEL_MAX - 0.5) {
        // hold station on the pad: creep to the middle, kill the drift, wait
        if (dDepot > 18) steer(pad, h, MAP.depot.x, MAP.depot.y)
        else {
            if (h.vx > 0.12) pad.left = true; else if (h.vx < -0.12) pad.right = true
            if (h.vy > 0.12) pad.up = true; else if (h.vy < -0.12) pad.down = true
        }
        return pad
    }

    if (gs.fuel < need) {
        steer(pad, h, MAP.depot.x, MAP.depot.y)
        return pad
    }

    // --- the mast leg ---
    const aim = Math.atan2(m.y - h.y, m.x - h.x)
    const aligned = Math.abs(angNorm(aim - h.face)) < 0.16
    if (m.alive && gs.rack > 0 && aligned && dMast >= 70 && dMast <= 240) pad.a = true
    if (dMast > 140) {
        steer(pad, h, m.x, m.y)
    } else {
        // radial break-off: the orbit that re-aligns the face for the next pass
        // (dead-center guard: directly over the mast, break south)
        const centered = dMast <= 8
        const inv = centered ? 0 : 1 / dMast
        const bx = centered ? 0 : (h.x - m.x) * inv
        const by = centered ? 1 : (h.y - m.y) * inv
        steer(pad, h, m.x + bx * 220, m.y + by * 220)
    }
    return pad
}