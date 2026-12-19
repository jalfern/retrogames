// SSX on the one-pad lane (#2402) — the fold golden traces and the native
// port's parity gate replay through. SSX's own shell (index.jsx) reads keys,
// touch and a gamepad straight into the sim input; a `retrogames-rec/v1`
// recording carries pads, so this is the ONE place a pad becomes
// `{ steer, jump, boost, grab, invert, flip, tuck, scrub }`:
//
//   x (else right − left)  steer, the analog edge (index.jsx: padState.x, else ←/→)
//   up / down              tuck / scrub (↑ / ↓)
//   a                      jump (Space): hold to crouch, release to ollie
//   b                      grab (X)
//   boost                  boost (Shift)
//   ay                     the flip stick, through the sim's own flipDirFromTilt:
//                          ay ≥ 0.5 back flip (Z, flip 1), ay ≤ −0.5 front flip (C, flip 2)
//   |ax| ≥ 0.5             invert (V)
//
// `fuel` (the attract demo's hot refill) is not an input a pad can carry, by
// the sim's own law ("a real input never carries fuel"), so no trace has it.
//
// The mode and the picked rider ride the recording's `rules`
// ({ mode: 'race'|'showoff'|'freeride'|'warmup', rider: 0..5 }); a file without
// them replays as a race on rider 0, makeGame's own defaults.
//
// The adapter drains `g.events` after every step, as the shell does
// (`sfx(g.events.splice(0))`); the drained batch stays on `ctx.ev` for
// scenario assertions. `events` is excluded from the trace for that reason.

import { makeGame, step, stateHash, flipDirFromTilt, STICK_TILT } from '../../src/games/SSX/sim.js'
import { normalizePad } from '../../src/utils/onePad.js'

export function ssxInput(pad) {
    const p = normalizePad(pad || {}, 'stick')
    return {
        steer: p.x ? p.x : (p.right ? 1 : 0) - (p.left ? 1 : 0),
        jump: p.a, grab: p.b, boost: p.boost,
        invert: Math.abs(p.ax) >= STICK_TILT.flip,
        flip: flipDirFromTilt(p.ay),
        tuck: p.up, scrub: p.down,
    }
}

// A sim input (the planner's, or a scripted one) as the pad that folds back to it.
export function ssxPad(inp) {
    const i = inp || {}
    const pad = {}
    const steer = Math.max(-1, Math.min(1, i.steer || 0))
    if (steer) pad.x = steer
    if (i.jump) pad.a = true
    if (i.grab) pad.b = true
    if (i.boost) pad.boost = true
    if (i.invert) pad.ax = 1
    if (i.flip) pad.ay = i.flip === 2 ? -1 : 1
    if (i.tuck) pad.up = true
    if (i.scrub) pad.down = true
    return pad
}

export const ssxAdapter = {
    excludes: ['events'],
    create(seed, players, rec) {
        const rules = (rec && rec.rules) || {}
        return { g: makeGame(rules.mode || 'race', seed, rules.rider || 0), seed, ev: [] }
    },
    stepAll(ctx, pads) {
        step(ctx.g, ssxInput(pads[0]))
        ctx.ev = ctx.g.events.splice(0)
    },
    hash: (ctx) => stateHash(ctx.g),
    tick: (ctx) => ctx.g.tick,
    state: (ctx) => ctx.g,
}
