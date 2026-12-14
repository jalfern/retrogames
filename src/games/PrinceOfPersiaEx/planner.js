// planner.js — the reactive brain of PRINCE OF PERSIA EX. Hold right, jump at
// walls, spike runs and gaps, climb over whatever the auto-grab catches. The
// SAME code runs the attract demo, answers the DebugKit's PROGNOSIS ("can this
// still be won from here?"), and re-proves the courts winnable in popexcheck
// — one brain, three jobs (the PoP planner's pattern, #7243).

import { CFG } from './sim.js'

const T = CFG.TILE

export const makeDemo = () => ({ jumpT: 0, lastX: -1, stuckT: 0 })

const solidAt = (g, c, r) =>
    c < 0 || c >= g.W ? true : r < 0 || r >= g.H ? false : g.level.solid[r * g.W + c] !== 0

const tileAt = (g, c, r) =>
    c < 0 || c >= g.W || r < 0 || r >= g.H ? 0 : g.level.solid[r * g.W + c]

export function demoInput(d, g) {
    const p = g.p
    const inp = {}
    if (g.status !== 'play') return inp
    if (p.state === 'hang') { inp.up = true; d.jumpT = 0; return inp } // climb over what we caught
    if (p.state === 'climb') { d.jumpT = 0; return inp }
    inp.right = true
    if (!p.onGround) {
        // the hold lives in real ticks and is SENT in the air too: the sim's
        // variable gravity (JUMP_HOLD_G) only engages while the button is held
        // through the rise, so dropping the input — as stage 1 did — made
        // every jump a tap AND froze jumpT across hang/climb, which re-fired
        // as a residual hop on every landing (stage 2a: the chain of hops
        // carried the brain into the moon terrace's shaft).
        if (d.jumpT > 0) { inp.jump = true; d.jumpT-- }
        return inp
    }

    // stuck watchdog: if the court stops moving us, hop again
    if (Math.abs(p.x - d.lastX) < 0.5) d.stuckT++
    else d.stuckT = 0
    d.lastX = p.x
    if (d.stuckT > 90 && d.jumpT <= 0) { d.jumpT = 16; d.stuckT = 0 }

    // a wall at body height ahead …
    const wall = solidAt(g, Math.floor((p.x + 26) / T), Math.floor((p.y - 12) / T))
    // … a spike run — solid but lethal, and unlike a wall you cannot press
    // your flank against it and ride the rise over (the block parks the body
    // exactly at the spike's face, and contact kills), so it gets a longer
    // lead: the held jump needs ~5 ticks of rise to clear a 1-tile spike …
    const spike = tileAt(g, Math.floor((p.x + 44) / T), Math.floor((p.y - 12) / T)) === 2
    // … or no floor within a short fall ahead (two probes: the gap probe must
    // see a step one course down, or it would leap off every ledge edge)
    const cAhead = Math.floor((p.x + 34) / T)
    const gap = !solidAt(g, cAhead, Math.floor((p.y + 8) / T)) &&
        !solidAt(g, cAhead, Math.floor((p.y + 56) / T))
    if ((wall || spike || gap) && d.jumpT <= 0) d.jumpT = 16
    if (d.jumpT > 0) { inp.jump = true; d.jumpT-- }
    return inp
}