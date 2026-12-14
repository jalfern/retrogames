// BLUE BLUR planner — the autopilot behind the attract demo and the
// winnability proof (blueblurcheck runs this same brain to the goal sign).
// Pure: the pad is a function of the sim state alone, so the demo replays
// tick for tick and the proof is reproducible.
//
// The run it scripts: hold right through Headwind Hills, hop the thistles,
// and — the point of the slice — hold the loop's entry plane at the LEGAL
// MINIMUM speed (LOOP_MIN_V + a hair), braking or feeding to stay in the
// band, so the attract demo proves the loop live at its boundary. If a run
// ever slides back down the loop, it retreats over the crest of the payback
// fall and charges — the fall is the only run-up long enough to pay the
// loop's entry price from near standstill.

import { LOOP_X, LOOP_MIN_V, thistlePos } from './sim.js'

const TARGET = LOOP_MIN_V + 0.45 // hold the entry just above the legal minimum
const BAND = 0.2                 // brake/feed hysteresis around the target

export function plan(gs) {
    const p = gs.player
    const pad = { left: false, right: false, a: false }
    if (gs.phase !== 'run' || p.looping) return pad

    // recovery after a slide-back: the sim owns the ladder — 'retreat' holds
    // left past the run-up point, 'charge' holds right and the basin draft
    // pays for the climb, the fall and the loop. One-way, so it can never
    // trap the charge at the switch point.
    if (gs.recovery === 'retreat') { pad.left = true; return pad }
    if (gs.recovery === 'charge') { pad.right = true; return pad }

    // loop approach: hold the entry in the legal-minimum band
    const dLoop = LOOP_X - p.x
    if (dLoop > 0 && dLoop < 300) {
        if (p.vx > TARGET + BAND) { pad.left = true; return pad }
        if (p.vx < TARGET - BAND) { pad.right = true; return pad }
        return pad // coast through the band
    }

    // thistle clearance: hop when one is close ahead — the window scales with
    // speed so the arc is already above the bur's hop apex when it crosses
    // (at 10 px/tick a 48px window is too late: Zeph rises INTO the side).
    // Never hop inside the loop's approach window (the landing would scramble
    // the minimum-speed entry).
    if (p.grounded && p.vx > 1.5 && dLoop > 320) {
        const win = Math.max(48, p.vx * 8 + 10)
        for (const t of gs.thistles) {
            if (!t.alive) continue
            const tp = thistlePos(t, gs.tick)
            const d = tp.x - p.x
            if (d > 0 && d < win) { pad.a = true; return pad }
        }
    }

    pad.right = true
    return pad
}
