// THE AUTOPILOT — a deterministic Akira: same world state in, same inputs
// out, tick for tick. It scripts the attract demo AND proves the game can be
// won (scripts/karatekacheck.mjs drives it with nothing but these inputs).
//
// Rules, in strict order, never Math.random:
//   1. If the gap is at your heels, walk right — the bridge is eating you.
//   2. If the enforcer is down, walk to the far ledge and win.
//   3. If the enforcer is telegraphing or swinging, hold the guard.
//   4. If the enforcer is out of reach, walk toward it.
//   5. In clinch range, throw; otherwise punch — fast, reliable, human.

import { GOAL_X } from './sim.js'

export function plan(gs) {
    const inp = {}
    if (!gs || gs.phase === 'banner') return inp
    if (gs.phase === 'won' || gs.phase === 'lost') return inp
    const p = gs.player
    const e = gs.enemy
    if (p.state === 'downed' || e.state === 'downed') {
        // the duel is over: walk the gap and take the far ledge
        if (p.x < GOAL_X) inp.right = true
        return inp
    }
    // the bridge crumbles: stay well clear of the broken edge
    if (gs.gapX > p.x - 26) { inp.right = true; return inp }

    const dist = Math.abs(e.x - p.x)
    if (e.state === 'telegraph' || e.state === 'swing') {
        if (dist < 70) { inp.block = true; return inp }
    }
    if (dist > 50) { inp.right = true; return inp }
    // in range: close the distance with the body
    if (dist > 30 && e.state !== 'hit') { inp.right = true; return inp }
    if (dist <= 26 && e.state !== 'hit') { inp.throw = true; return inp }
    // default: a clean punch — fast and forgiving
    inp.punch = true
    return inp
}
