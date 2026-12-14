// SAVE THE FAMILIES — the autopilot. Pure: botPad(gs) reads the sim and answers
// the same inp shape a human's hands would ({ mx, my, fx, fy, fire }). It rides
// in the chunk and drives BOTH the attract demo and the harness's win proof —
// the issue's law: the autopilot attract proves a room can be cleared.
//
// The doctrine: protect the family first, shoot second.
//   * move: away from any GLOOM within 30px (survive), else toward the kin
//     (the rescue is the room).
//   * fire: the GLOOM nearest the KIN within 110px — never a shot that passes
//     near the family (our own ammo kills them, so the bot holds fire when the
//     line of fire crosses them, and never fires with the kin at its feet).

import { CFG, AX0, AX1, AY0, AY1 } from './sim.js'

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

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

    const kin = gs.kin
    const kinAlive = !!(kin && kin.alive)

    // --- the shot: the GLOOM nearest the family, if the line is clean ---------
    let target = null, tScore = Infinity
    if (kinAlive) {
        for (const e of gs.horde) {
            const dk = dist(e, kin)
            if (dk > 110) continue
            // a shot across the family is a killed family: hold fire
            if (segDist(kin, p, e) < 12) continue
            if (dk < tScore) { tScore = dk; target = e }
        }
    } else {
        // nobody to protect: clear the room's eyes — nearest GLOOM to the bot
        for (const e of gs.horde) {
            const d = dist(e, p)
            if (d < 130 && d < tScore) { tScore = d; target = e }
        }
    }
    // never fire with the family at the bot's feet (the bolt spawns 7px out)
    if (target && kinAlive && dist(kin, p) < 16) target = null
    if (target) {
        const dx = target.x - p.x, dy = target.y - p.y
        const l = Math.hypot(dx, dy) || 1
        out.fx = dx / l; out.fy = dy / l
        out.fire = true
    }

    // --- the move: survive, then rescue ---------------------------------------
    let threat = null, td = 30
    for (const e of gs.horde) {
        const d = dist(e, p)
        if (d < td) { td = d; threat = e }
    }
    if (threat) {
        // flee the GLOOM, biased along the wall-free axis so corners don't trap it
        let ax = p.x - threat.x, ay = p.y - threat.y
        const al = Math.hypot(ax, ay) || 1
        ax /= al; ay /= al
        // if fleeing pins us against a wall, slide along it instead
        if ((ax < 0 && p.x < AX0 + 24) || (ax > 0 && p.x > AX1 - 24)) ay += (p.y < (AY0 + AY1) / 2 ? 1 : -1) * 0.8
        if ((ay < 0 && p.y < AY0 + 24) || (ay > 0 && p.y > AY1 - 24)) ax += (p.x < (AX0 + AX1) / 2 ? 1 : -1) * 0.8
        const l = Math.hypot(ax, ay) || 1
        out.mx = ax / l; out.my = ay / l
    } else if (kinAlive) {
        const dx = kin.x - p.x, dy = kin.y - p.y
        const l = Math.hypot(dx, dy) || 1
        out.mx = dx / l; out.my = dy / l
    } else {
        // waiting for the next slip-in: hold the middle of the room
        const cx = (AX0 + AX1) / 2, cy = (AY0 + AY1) / 2
        const dx = cx - p.x, dy = cy - p.y
        const l = Math.hypot(dx, dy)
        if (l > 6) { out.mx = dx / l; out.my = dy / l }
    }
    return out
}