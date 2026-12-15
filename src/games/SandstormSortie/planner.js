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
//      the reserve (the sum of the ALIVE PRIMARIES' hp — slice 3 generalizes
//      the old hardcoded mast-9), else route around it by a bypass waypoint
//      that re-clears itself once past.
//
// Slice 3 generalizes the target itself to the objective graph: the leg aims
// at the nearest ALIVE primary (the mast and the bunker), or at an optional
// order hint (opts.first) — the proof that BOTH primary orders are affordable
// runs the planner twice. The bonus (the ammo dump) is never a duty: with
// opts.bonus the planner takes it iff the rack still fits the primaries'
// reserve (opts.evade slips the picket instead of killing it — the gamble
// route the canonical doctrine never takes).
//
// The target leg is an axial ping-pong: close in outside 140 px, break off
// to the nearest on-map POLE of the 220 px ring (an axis point of the
// target), and run back down the axis — the face rides the velocity, so an
// axial run IS the aim, and every shell is dead center. Fire whenever the
// face is on target and the range covers it. A site under kill gets the SAME
// dance — its envelope (100) sits inside the ring (140..220), so the kill
// happens from outside the lock. See orbitAndFire for why the radial died.

import { CFG, MAP } from './sim.js'

const angNorm = (a) => {
    while (a > Math.PI) a -= 2 * Math.PI
    while (a < -Math.PI) a += 2 * Math.PI
    return a
}

// The map margin the pole filter keeps waypoints inside (the border clamp at
// EDGE=14 pins a ship that chases a waypoint off the map).
const SAFE_EDGE = 40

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

// The dance around a ground target (the mast, a picket under kill, the
// graph's primaries): close in outside 140, break off to the ring, fire
// whenever the shell would ACTUALLY hit — the aim gate is the target's own
// hit cone, atan(hitR/d) × 0.85, not a fixed window. A fixed 0.16 rad is
// wider than the cone at range (5° at 220 px against a 22 px bunker), and
// every long shell then sails past: the first pole-dance probe spent 8
// rounds on PICKET-1's 5 hp and 14 on the mast's 9 — the rack died before
// the graph did. With the cone as the gate, a shell flies only when the
// math says it lands, and the rack lasts the whole mission.
//
// The break-off is a POLE, not a radial — the nearest ON-MAP axis point of
// the 220 px ring (N/S/E/W of the target). Two failures die with the radial:
//   1. The ring runs out of basin at the northern targets — the bunker at
//      y=130 and the mast at y=210 both put a due-north ring point off the
//      map, and the border clamp then PINS the ship (push north, no align,
//      no fire, dry). A pole is chosen only from the points that exist.
//   2. A radial break-off re-approaches along the SAME 45° bang-bang
//      diagonal, whose face rides up to 22.5° off the target's bearing —
//      outside the 0.16 rad fire window, and outside the hit cone (atan
//      (22/d) is 8° at 150 px), forever. The bunker at 30°-west-of-north
//      stranded the default route in a dry limit cycle at d=140: approach
//      never aligned, break-off flipped the face away, the ship chattered on
//      the ring until the tank ran out. An AXIAL break-off makes the next
//      pass run down an axis — face on aim, dead center, every shell a hit.
//      (Slice 2's mast dance only ever worked by luck: its corridor happened
//      to be due-north, the one bearing bang-bang flies straight.)
// The nearest ON-MAP axis point (pole) of the target's 220 px ring: N/S/E/W,
// filtered to the points that exist on the map, closest to the ship. The
// dance's repositioning point AND the far-transit staging point — both want
// the ship on an axis of the target before the run-in starts.
function poleOf(t, h) {
    const onMap = (x, y) => x >= SAFE_EDGE && x <= CFG.WORLD_W - SAFE_EDGE && y >= SAFE_EDGE && y <= CFG.WORLD_H - SAFE_EDGE
    const R = 220
    const poles = [
        { x: t.x, y: t.y - R }, { x: t.x, y: t.y + R },
        { x: t.x + R, y: t.y }, { x: t.x - R, y: t.y },
    ].filter((p) => onMap(p.x, p.y))
    if (!poles.length) return null
    return poles.reduce((best, q) =>
        Math.hypot(q.x - h.x, q.y - h.y) < Math.hypot(best.x - h.x, best.y - h.y) ? q : best)
}

function orbitAndFire(pad, gs, t, hitR) {
    const h = gs.heli
    const d = Math.hypot(t.x - h.x, t.y - h.y)
    const aim = Math.atan2(t.y - h.y, t.x - h.x)
    const cone = Math.atan2(hitR, Math.max(d, 24)) * 0.85
    // The phase, as a pure function of position AND radial velocity: the
    // approach owns the ship only while it is closing (or settled); an
    // outbound ship always owns its break-off. Without the latch the two
    // branches FIGHT over the 140 ring — the approach re-captures the ship
    // on its way out to the pole, and it chatters on the seam (face frozen
    // off-aim, fuel burning on the tick, not the thrust) until it dies
    // there. With it, any disturbance latches a committed leg within a few
    // ticks: break-off builds outward speed, `outbound` holds the pole run,
    // and the next approach starts clean from the ring.
    const radial = (h.vx * (t.x - h.x) + h.vy * (t.y - h.y)) / (d || 1)
    const outbound = radial < -0.1
    // The fire discipline, three gates: CLOSING (radial > 0.3 — the face is
    // committed to the run, and step() re-aims the face from the NEW
    // velocity before the shell spawns, so a shell fired through a thrust
    // reversal would leave 180° off the aim the cone checked: the reversal
    // never fires), ABSORBABLE (in-flight shells < the target's hp — the
    // cone-gated shells already in the air finish the job, and the last
    // shells of a kill spiral stop sailing past the corpse), and the CONE
    // (the shell lands). A human sees the tracers and holds fire; the
    // autopilot needs the arithmetic.
    if (gs.rack > 0 && radial > 0.3 && gs.shells.length < t.hp
        && Math.abs(angNorm(aim - h.face)) < cone && d >= 70 && d <= 240) pad.a = true
    // The finisher: a target at 1-2 hp inside 200 px does not get the pole
    // detour — the run from here is 3-6 shells and the kill is one pass
    // (the cone gates every shell to land, so hp ≤ 2 is a guaranteed kill).
    // The 1 hp pole detour cost 125 ticks — 19 fuel — to land ONE shell the
    // finisher lands in 50, and on the graph's budget that is the difference
    // between complete and dry.
    const finisher = t.hp <= 2 && d <= 200 && d >= 70
    if (finisher) {
        steer(pad, h, t.x, t.y)
    } else if (d > 140 && !outbound) {
        if (d > 240) {
            // The far transit stages at the nearest pole: the run-in starts
            // ON the axis. Beelining at the target instead crosses the 140
            // ring off-axis, and the recovery back to a pole is the most
            // expensive leg the dance pays — the default route's bunker leg
            // bought 182 px of recovery after its transit and ran dry one
            // pass short of the kill.
            const p = poleOf(t, h)
            if (p) steer(pad, h, p.x, p.y)
            else steer(pad, h, t.x, t.y)
        } else {
            steer(pad, h, t.x, t.y)
        }
    } else {
        const p = poleOf(t, h)
        if (p) {
            steer(pad, h, p.x, p.y)
        } else {
            // no axis point clears the map (a target hugged into a corner):
            // radial break-off, clamped — dead center breaks south
            const centered = d <= 8
            const inv = centered ? 0 : 1 / d
            const bx = centered ? 0 : (h.x - t.x) * inv
            const by = centered ? 1 : (h.y - t.y) * inv
            const R = 220
            const wx = Math.max(SAFE_EDGE, Math.min(CFG.WORLD_W - SAFE_EDGE, t.x + bx * R))
            const wy = Math.max(SAFE_EDGE, Math.min(CFG.WORLD_H - SAFE_EDGE, t.y + by * R))
            steer(pad, h, wx, wy)
        }
    }
}

export function plan(gs, opts = {}) {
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

    // The graph (slice 3): the primaries are the mast + every primary
    // objective. The leg aims at the nearest ALIVE one — or at an order hint
    // (opts.first), which is how the check proves the second order too.
    const prim = [m, ...gs.objectives.filter((o) => o.kind === 'primary')]
    const alivePrim = prim.filter((p) => p.alive)
    const primHp = alivePrim.reduce((a, p) => a + p.hp, 0)
    let target = opts.first ? alivePrim.find((p) => p.id === opts.first) : null
    if (!target && alivePrim.length) {
        target = alivePrim.reduce((best, p) =>
            Math.hypot(p.x - h.x, p.y - h.y) < Math.hypot(best.x - h.x, best.y - h.y) ? p : best)
    }
    if (!target) target = m // every primary down — the clear phase owns the ship

    // The leg's target: the depot when the tank says so, else the graph's
    // current primary. The fuel rule: the direct route (distance / cruise ×
    // ramp factor, plus a firing-pass reserve) against the tank. Below it:
    // DEPOT F1.
    const dTarget = Math.hypot(target.x - h.x, target.y - h.y)
    const dDepot = Math.hypot(MAP.depot.x - h.x, MAP.depot.y - h.y)
    const atDepot = dDepot <= CFG.DEPOT_R - 6
    const need = CFG.FUEL_DRAIN * (dTarget / CFG.VMAX * 1.25 + 90)
    // The depot is worth a visit only if she can REACH it: a bail to an
    // unreachable pad is a suicide, and pressing on to the next primary is
    // the only hope left. The law: the tank must cover the straight line at
    // terminal velocity. Full VMAX is the right denominator — at 0.86*VMAX
    // the threshold eroded faster than the burn and flipped false mid-flight,
    // abandoning the thin-slack insertion (t=80). At VMAX the insertion keeps
    // a ~+6 fuel margin all the way in, and the post-mast bail (tank 34,
    // depot 581 px, needs 40.6) is correctly refused — push on instead.
    const depotReachable = gs.fuel >= (dDepot * CFG.FUEL_DRAIN) / CFG.VMAX
    const toDepot = gs.fuel < need && depotReachable

    // The bonus is a choice, not a duty (slice 3): only the gamble policy
    // (opts.bonus) takes it, and only while the rack still fits the
    // primaries' reserve. Decided HERE because the picket block test below
    // must judge the leg the planner will ACTUALLY fly: testing the primary's
    // leg while the bonus orbit flies the dump's let the two disagree about
    // whether PICKET-1 blocks, and the ship crawled on the seam of the
    // disagreement — 160 ticks parked at 123 px burning the tank — until the
    // depot flip swapped the bypass side under it and it flew into the lock.
    const bonusSite = opts.bonus && !toDepot
        ? gs.objectives.find((o) => o.kind === 'bonus' && o.alive && gs.rack >= o.hp + primHp)
        : null
    const legT = bonusSite || target
    const tx = toDepot ? MAP.depot.x : legT.x
    const ty = toDepot ? MAP.depot.y : legT.y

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
    // can spare the shells AND the primaries' reserve, else route around it.
    // The bypass rides whichever perpendicular side of the site→leg line has
    // the APPROACH leg clear of the envelope, and re-clears itself the moment
    // the site falls behind the leg.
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
            if (!toDepot && !opts.evade && gs.rack >= s.hp + primHp) {
                orbitAndFire(pad, gs, s, CFG.SAM_HIT_R)
            } else {
                // Both perpendicular candidates sit SAM_R+60 from the site,
                // but the ship→candidate leg can cut across the site itself:
                // the gamble route's depot flip took the +90° side, whose
                // approach passed 26 px from PICKET-1's center, and the ship
                // flew straight into the lock. Pick the side that stays out —
                // the greater approach clearance wins, +90° breaks ties (the
                // side slice 2's mast dance always rode).
                const dx = tx - s.x, dy = ty - s.y
                const dl = Math.hypot(dx, dy) || 1
                const off = CFG.SAM_R + 60
                const cands = [
                    { x: s.x + (-dy / dl) * off, y: s.y + (dx / dl) * off },
                    { x: s.x + (dy / dl) * off, y: s.y + (-dx / dl) * off },
                ]
                let best = cands[0]
                let bestClr = segDist(h.x, h.y, best.x, best.y, s.x, s.y)
                for (let i = 1; i < cands.length; i++) {
                    const clr = segDist(h.x, h.y, cands[i].x, cands[i].y, s.x, s.y)
                    if (clr > bestClr) { best = cands[i]; bestClr = clr }
                }
                steer(pad, h, best.x, best.y)
            }
            return pad
        }
    }

    if (toDepot) {
        steer(pad, h, MAP.depot.x, MAP.depot.y)
        return pad
    }

    // The bonus orbit (slice 3) — taken only when bonusSite said so above,
    // so the block test and this branch can never disagree about the leg.
    if (bonusSite) {
        orbitAndFire(pad, gs, bonusSite, bonusSite.r)
        return pad
    }

    // 2. The current primary — the same dance the picket kill uses.
    orbitAndFire(pad, gs, target, target.r || CFG.MAST_R)
    return pad
}
