// SAVE THE FAMILIES — the autopilot. Pure: botPad(gs) reads the sim and answers
// the same inp shape a human's hands would ({ mx, my, fx, fy, fire }). It rides
// in the chunk and drives BOTH the attract demo and the harness's win proof —
// the issue's law: the autopilot attract proves a room can be cleared.
//
// The doctrine: protect the family first, shoot second.
//   * move: away from any GLOOM within 30px (survive), else toward the
//     NEAREST kin (slice 5's crowd — the rescue pull is the closest family).
//   * fire: the GLOOM nearest the family within 110px — never a shot that
//     passes near ANY of them (our own ammo kills them, so the bot holds fire
//     when the line of fire crosses the crowd, and never fires with a kin at
//     its feet).
//   * the plate (slice 2): a BLOCKER facing us EATS the bolt — the bot never
//     fires at a facing plate (direction-dot test, the sim's own law). When a
//     plated GLOOM is the only thing guarding the family, it ORBITS: a tangent
//     swing around the plate (wall-safe side) until the flank opens, then the
//     same clean-line shot falls. Survival always wins — the orbit only rides
//     the move-to-kin branch, never the flee.
//   * the shell (slice 3): an UNCRAKED carapace pays TWO bolts. The bot never
//     holds fire on it (the bolt is progress, not waste) — it carries a
//     preference penalty, so the bot shoots soft targets and cracked shells
//     first and cracks what it must. No orbit: the carapace has no plate to
//     flank — the shell is omnidirectional.
//   * the fuse (slice 4): a FUSED teleporter is a RING, not a body — its reach
//     is the blast, and the bot outruns the reach (threat radius blastR + 12,
//     never the 30px contact range). Defuse first: a fused teleporter carries a
//     target BONUS, so the bomb is shot before the softer threats — while the
//     hold-fire laws still rule (a line across the family is never drawn, even
//     at a bomb: the geometry decides, the doctrine does not cheat it).

import { CFG, AX0, AX1, AY0, AY1 } from './sim.js'

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

// the plate law, the sim's own: a bolt fired from p at e lands on the plate
// when its direction (e - p, normalized) dotted with e's facing is < 0. The
// bot holds fire below PLATE_MARGIN — the plate turns on its cadence, so a
// bolt fired at the boundary can still be eaten in flight.
const PLATE_MARGIN = 0.2
function plateFacing(p, e) {
    const dx = e.x - p.x, dy = e.y - p.y
    const l = Math.hypot(dx, dy) || 1
    return (dx / l) * e.dx + (dy / l) * e.dy
}

// the shell law (slice 3): an uncracked carapace costs two bolts, so its
// target score carries a penalty — a preference, never a hold. The bot shoots
// soft targets and cracked shells first; with nothing better in range it
// cracks the sealed one and the next bolt pays.
const CARAPACE_PENALTY = 60

// the fuse law (slice 4): a fused teleporter is a bomb on a countdown — the
// defuse beats every softer target. A bonus, never a hold: the line laws
// (never across the family) still rule the shot.
const FUSE_URGENCY = 40

// a fused teleporter's threat reach: the RING, not the body (slice 4)
const ringReach = (e) => (e.kind === 'teleporter' && e.tg > 0 ? CFG.blastR + 12 : 30)

// distance from point P to the segment A→B (the shot line), capped at B
function segDist(p, a, b) {
    const abx = b.x - a.x, aby = b.y - a.y
    const l2 = abx * abx + aby * aby
    if (l2 === 0) return dist(p, a)
    let t = ((p.x - a.x) * abx + (p.y - a.y) * aby) / l2
    if (t < 0) t = 0; else if (t > 1) t = 1
    return Math.hypot(p.x - (a.x + abx * t), p.y - (a.y + aby * t))
}

export function botPad(gs) {
    const p = gs.player
    const out = { mx: 0, my: 0, fx: 0, fy: 0, fire: false }
    if (gs.phase === 'over') return out

    // the crowd (slice 5): the NEAREST MARLOW is the rescue pull; every kin
    // is a line the bot must not draw and a family it protects.
    let kin = null, kd = Infinity
    for (const k of gs.kinList) {
        const d = dist(k, p)
        if (d < kd) { kd = d; kin = k }
    }
    const kinAlive = !!kin

    // --- the shot: the GLOOM nearest the family, if the line is clean ---------
    let target = null, tScore = Infinity
    let blocked = null, bScore = Infinity   // a plated GLOOM whose plate faces us
    if (kinAlive) {
        for (const e of gs.horde) {
            let dk = Infinity
            for (const k of gs.kinList) {
                const d = dist(e, k)
                if (d < dk) dk = d
            }
            if (dk > 110) continue
            // a shot across ANY family is a killed family: hold fire
            let across = false
            for (const k of gs.kinList) {
                if (segDist(k, p, e) < 12) { across = true; break }
            }
            if (across) continue
            // a shot at the plate is an eaten bolt: hold fire, orbit instead
            if (e.kind === 'blocker' && plateFacing(p, e) < PLATE_MARGIN) {
                if (dk < bScore) { bScore = dk; blocked = e }
                continue
            }
            const ts = dk + (e.kind === 'carapace' && !e.cracked ? CARAPACE_PENALTY : 0)
                - (e.kind === 'teleporter' && e.tg > 0 ? FUSE_URGENCY : 0)
            if (ts < tScore) { tScore = ts; target = e }
        }
    } else {
        // nobody to protect: clear the room's eyes — nearest GLOOM to the bot
        for (const e of gs.horde) {
            const d = dist(e, p)
            if (d >= 130) continue
            if (e.kind === 'blocker' && plateFacing(p, e) < PLATE_MARGIN) {
                if (d < bScore) { bScore = d; blocked = e }
                continue
            }
            const ts = d + (e.kind === 'carapace' && !e.cracked ? CARAPACE_PENALTY : 0)
                - (e.kind === 'teleporter' && e.tg > 0 ? FUSE_URGENCY : 0)
            if (ts < tScore) { tScore = ts; target = e }
        }
    }
    // never fire with the family at the bot's feet (the bolt spawns 7px out)
    if (target && kinAlive && kd < 16) target = null
    if (target) {
        const dx = target.x - p.x, dy = target.y - p.y
        const l = Math.hypot(dx, dy) || 1
        out.fx = dx / l; out.fy = dy / l
        out.fire = true
    }

    // --- the move: survive, then rescue ---------------------------------------
    // the fuse (slice 4): a fused teleporter threatens at its RING's reach,
    // not at contact range — the bot outruns the blast, it does not dance at
    // its edge. Every other GLOOM threatens at 30px, as ever.
    let threat = null, td = Infinity
    for (const e of gs.horde) {
        const d = dist(e, p)
        if (d < ringReach(e) && d < td) { td = d; threat = e }
    }
    // blink vigilance (slice 5's crowd): a bomb about to blink lands BESIDE
    // its target kin — the bot chasing that kin is caught at point-blank when
    // it lands on them. The landing point is a threat before it exists: the
    // sim's own target rule (nearest kin, the hero when none) says where.
    for (const e of gs.horde) {
        if (e.kind !== 'teleporter' || e.tg > 0 || e.blinkT > 12) continue
        let t = null, tdd = Infinity
        for (const k of gs.kinList) {
            const d = Math.hypot(k.x - e.x, k.y - e.y)
            if (d < tdd) { tdd = d; t = k }
        }
        const ghost = t || gs.player
        const d = dist(ghost, p)
        if (d < CFG.blastR + 12 && d < td) { td = d; threat = ghost }
    }
    if (threat) {
        // flee the GLOOM, biased along the wall-free axis so corners don't trap it
        let ax = p.x - threat.x, ay = p.y - threat.y
        const al = Math.hypot(ax, ay) || 1
        ax /= al; ay /= al
        // if fleeing pins us against a wall, slide along it instead — away from
        // the threat's own row, so the slide never walks back into its reach
        if ((ax < 0 && p.x < AX0 + 24) || (ax > 0 && p.x > AX1 - 24)) ay += (p.y < threat.y ? -1 : 1) * 0.8
        if ((ay < 0 && p.y < AY0 + 24) || (ay > 0 && p.y > AY1 - 24)) ax += (p.x < threat.x ? -1 : 1) * 0.8
        const l = Math.hypot(ax, ay) || 1
        out.mx = ax / l; out.my = ay / l
    } else if (kinAlive) {
        const dx = kin.x - p.x, dy = kin.y - p.y
        const l = Math.hypot(dx, dy) || 1
        out.mx = dx / l; out.my = dy / l
        // soft avoidance (slice 5's crowd): the path to the kin curves AROUND
        // GLOOM in the way — the rescue never walks through a reach, which is
        // what turned the old chase into a boundary oscillation that drifted
        // the bot into the wall corner.
        for (const e of gs.horde) {
            const d = dist(e, p)
            const reach = ringReach(e) + 14
            if (d >= reach || d < 0.01) continue
            const w = 0.9 * (reach - d) / reach
            out.mx += ((p.x - e.x) / d) * w
            out.my += ((p.y - e.y) / d) * w
        }
        const al = Math.hypot(out.mx, out.my) || 1
        out.mx /= al; out.my /= al
        // the orbit: a plated GLOOM guards the family and nothing else is
        // shootable — swing around its plate (the tangent, on the side with
        // room) until the flank opens. A soft blend: the kin stays the pull.
        if (blocked && !target) {
            const tl = Math.hypot(blocked.dx, blocked.dy) || 1
            const tx = -blocked.dy / tl, ty = blocked.dx / tl
            // pick the tangent side that stays off the walls
            const qx = p.x + tx * 24, qy = p.y + ty * 24
            const rx = p.x - tx * 24, ry = p.y - ty * 24
            const inRoom = (x, y) => x > AX0 + 18 && x < AX1 - 18 && y > AY0 + 18 && y < AY1 - 18
            let ox = tx, oy = ty
            if (!inRoom(qx, qy) && inRoom(rx, ry)) { ox = -tx; oy = -ty }
            out.mx += ox * 0.9; out.my += oy * 0.9
            const ol = Math.hypot(out.mx, out.my) || 1
            out.mx /= ol; out.my /= ol
        }
    } else {
        // waiting for the next slip-in: hold the middle of the room
        const cx = (AX0 + AX1) / 2, cy = (AY0 + AY1) / 2
        const dx = cx - p.x, dy = cy - p.y
        const l = Math.hypot(dx, dy)
        if (l > 6) { out.mx = dx / l; out.my = dy / l }
    }
    return out
}