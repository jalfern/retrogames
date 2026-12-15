// SANDSTORM SORTIE — planner.js · the autopilot.
// Deterministic: reads sim state only, returns one pad. It is the attract
// demo's driver AND the harness's fuel-budget proof (issue #7428: "a solver
// plans a route that finishes with fuel to spare"). No memory: the depot
// rule is a pure function of the tank — fuel below the direct-route estimate
// (with a firing-pass reserve) means DEPOT F1; a full sip flips it by itself.
//
// Slice 2 adds the SAM discipline, still stateless:
//   0. a missile near the ship → break away hard, down the away-vector, no
//      firing — the rule that keeps the mission alive;
//   1. a live picket whose envelope covers the leg to the current target →
//      kill it with the radial dance IF the rack can spare the shells and
//      the mast reserve (hp + 9), else route around it by a bypass waypoint
//      that re-clears itself once past.
//
// The mast leg is a radial ping-pong: close in outside 140 px (the face
// rides the velocity, so the approach IS the aim), break off radially inside
// it, fire whenever the face is on target and the range covers the target.
// A site under kill gets the SAME dance — its envelope (100) sits inside the
// orbit ring (140..220), so the kill happens from outside the lock.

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

// Point-to-segment distance: does `s` cover the leg a→b?
function segDist(ax, ay, bx, by, px, py) {
    const dx = bx - ax, dy = by - ay
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)))
    return Math.hypot(px - (ax + dx * t), py - (ay + dy * t))
}

// The radial dance around a ground target (the mast, or a picket under
// kill): close in outside 140, break off to 220, fire whenever the face is
// on target and the range covers it. The approach IS the aim.
function orbitAndFire(pad, gs, t) {
    const h = gs.heli
    const d = Math.hypot(t.x - h.x, t.y - h.y)
    const aim = Math.atan2(t.y - h.y, t.x - h.x)
    const aligned = Math.abs(angNorm(aim - h.face)) < 0.16
    if (gs.rack > 0 && aligned && d >= 70 && d <= 240) pad.a = true
    if (d > 140) {
        steer(pad, h, t.x, t.y)
    } else {
        // the orbit that re-aligns the face for the next pass
        // (dead-center guard: directly over the target, break south)
        const centered = d <= 8
        const inv = centered ? 0 : 1 / d
        const bx = centered ? 0 : (h.x - t.x) * inv
        const by = centered ? 1 : (h.y - t.y) * inv
        steer(pad, h, t.x + bx * 220, t.y + by * 220)
    }
}

export function plan(gs) {
    const pad = { left: false, right: false, up: false, down: false, a: false }
    if (gs.phase !== 'play') return pad
    const h = gs.heli
    const m = gs.mast

    // 0. A missile is near: break away hard — full throttle down the
    // away-vector, no firing. This is the rule that keeps the mission alive.
    let nearest = null, nd = Infinity
    for (const ms of gs.missiles) {
        const d = Math.hypot(ms.x - h.x, ms.y - h.y)
        if (d < nd) { nd = d; nearest = ms }
    }
    if (nearest && nd <= CFG.MSL_RWR) {
        const inv = 300 / (nd || 1)
        steer(pad, h, h.x + (h.x - nearest.x) * inv, h.y + (h.y - nearest.y) * inv)
        return pad
    }

    // The leg's target: the depot when the tank says so, else the mast.
    const dMast = Math.hypot(m.x - h.x, m.y - h.y)
    const dDepot = Math.hypot(MAP.depot.x - h.x, MAP.depot.y - h.y)
    const atDepot = dDepot <= CFG.DEPOT_R - 6
    // The fuel rule: the direct route (distance / cruise × ramp factor, plus
    // a firing-pass reserve) against the tank. Below it: DEPOT F1.
    const need = CFG.FUEL_DRAIN * (dMast / CFG.VMAX * 1.25 + 90)
    const toDepot = gs.fuel < need
    const tx = toDepot ? MAP.depot.x : m.x
    const ty = toDepot ? MAP.depot.y : m.y

    if (atDepot && gs.fuel < CFG.FUEL_MAX - 0.5) {
        // hold station on the pad: creep to the middle, kill the drift, wait
        if (dDepot > 18) steer(pad, h, MAP.depot.x, MAP.depot.y)
        else {
            if (h.vx > 0.12) pad.left = true; else if (h.vx < -0.12) pad.right = true
            if (h.vy > 0.12) pad.up = true; else if (h.vy < -0.12) pad.down = true
        }
        return pad
    }

    // 1. A live picket covering this leg: kill it from the orbit if the rack
    // can spare the shells AND the mast reserve, else route around it. The
    // bypass rides the +90° side of the site→target line (the corridor side)
    // and re-clears itself the moment the site falls behind the leg.
    //
    // The kill doctrine: REFUEL FIRST, NEGOTIATE LATER. The leg to the depot
    // is the fuel-critical one (the start tank is deliberately short) — a
    // kill orbit there is shopping on an empty tank, so it is slipped. Once
    // the tank says the leg is affordable, the rack decides: kill what the
    // reserve allows, slip the rest.
    for (const s of gs.sams) {
        if (!s.alive) continue
        // The site blocks the leg while it sits inside the envelope's reach
        // AND ahead of the ship — once the ship has slid past the site's
        // closest point (the site falls behind the direction of travel), the
        // leg is committed and the site is left alone. Without this the
        // bypass re-captures on the boundary and the planner oscillates.
        const ahead = (s.x - h.x) * (tx - h.x) + (s.y - h.y) * (ty - h.y) >= 0
        if (ahead && segDist(h.x, h.y, tx, ty, s.x, s.y) <= CFG.SAM_R + 20) {
            if (!toDepot && gs.rack >= s.hp + 9) {
                orbitAndFire(pad, gs, s)
            } else {
                const dx = tx - s.x, dy = ty - s.y
                const dl = Math.hypot(dx, dy) || 1
                steer(pad, h, s.x + (-dy / dl) * (CFG.SAM_R + 60), s.y + (dx / dl) * (CFG.SAM_R + 60))
            }
            return pad
        }
    }

    if (toDepot) {
        steer(pad, h, MAP.depot.x, MAP.depot.y)
        return pad
    }

    // 2. The mast leg — the same dance the picket kill uses.
    orbitAndFire(pad, gs, m)
    return pad
}
