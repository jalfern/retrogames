// planner.js — the autopilot: the SAME brain drives the attract demo and
// graduates weaknesswheelcheck. Run the line, jump the three pits, put three
// bolts in every RUSTER that bars the way, slide when the line is clear.
// Pure: same gs in, same pad out — no clock, no randomness, no DOM.
//
// The discipline, in priority order: the pit jump beats the fight (a fall is
// death, a missed shot is only ammo); the fight beats the spark (the slide is
// flavor, never a risk — it only starts with 105px of clear deck ahead).

import { GROUNDS, GROUND_Y, WALKER_W } from './sim.js'

const hasGround = (x) => GROUNDS.some((g) => x >= g.x && x <= g.x + g.w)

export function plan(gs) {
    if (gs.phase !== 'play') return {}
    const p = gs.player
    const out = { right: true }

    // the pit discipline — jump when the deck ends 16px ahead
    const pitJump = p.grounded && !hasGround(p.x + 16)
    if (pitJump) { out.a = true; return out }

    // the garrison — three bolts for every RUSTER on the running line
    let target = null
    if (Math.abs(p.y - GROUND_Y) < 40) {
        for (const w of gs.walkers) {
            if (!w.alive) continue
            if (w.x + WALKER_W > p.x - 6 && w.x < p.x + 170 && (!target || w.x < target.x)) target = w
        }
    }
    if (target) {
        if (p.ammo > 0 && p.state !== 'slide') out.b = true
        else if (p.grounded && target.x - p.x < 60) out.a = true   // dry: hop the RUSTER
        return out
    }

    // the spark discipline — one slide on the first tick of a clear window
    if (p.grounded && p.state !== 'slide' && p.slideCd <= 0 &&
        hasGround(p.x + 30) && hasGround(p.x + 60) && hasGround(p.x + 105) &&
        (gs.tick % 240) === 40) {
        out.down = true
        out.a = true
    }
    return out
}