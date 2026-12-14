// planner.js — the autopilot: the SAME brain drives the attract demo and
// graduates capsulechaincheck. Fly THE AMBER REACH: hold the anchor lane,
// dive through the first capsule, put three seeking hits in the wayshrine
// before its first volley, dive through the pods capsule past it, and reach
// the gate with the train intact.
// Pure: same gs in, same pad out — no clock, no randomness, no DOM.
//
// The discipline, in priority order: the dodge beats the lane (an inbound
// shot on our height is death, a missed hit is only a tick); the dives beat
// the lane (the capsules are the chain that wins the fight); the fight
// beats everything else — fired from OUTSIDE the shrine's trigger, so the
// shrine dies before its "!" ever becomes a shot.

import { CAPSULE_X, CAPSULE_Y, CAPSULE2_X, CAPSULE2_Y, SHRINE_EYE_Y } from './sim.js'

export function plan(gs) {
    if (gs.phase !== 'play') return {}
    const p = gs.player
    const s = gs.shrine
    const c = gs.capsule
    const c2 = gs.capsule2
    const out = {}

    // the dodge — an inbound shot within 64px on our height steps aside
    if (s.alive && s.state === 'open') {
        for (const sh of gs.shots) {
            if (sh.x > p.x && sh.x - p.x < 64 && Math.abs(sh.y - p.y) < 14) {
                if (sh.y <= p.y) out.down = true
                else out.up = true
                return out
            }
        }
    }

    // ride the right edge — the reach scrolls past, and the edge carries the
    // ship to the gate even after the camera stops at the end of the world
    out.right = true

    // the lane height — dive for the first capsule, hold the shrine's eye
    // line through the fight, then dive for the pods capsule past it
    let ty = SHRINE_EYE_Y
    if (!c.taken && p.x > CAPSULE_X - 150) ty = CAPSULE_Y
    else if (!c2.taken && p.x > CAPSULE2_X - 150) ty = CAPSULE2_Y
    if (p.y < ty - 2) out.down = true
    else if (p.y > ty + 2) out.up = true

    // the fight — three hits for the wayshrine, fired from 260px out
    if (s.alive) {
        const dx = s.x - p.x
        if (dx < 260 && dx > -60) out.a = true
    }
    return out
}