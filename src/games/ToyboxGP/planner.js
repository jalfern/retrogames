// TOYBOX GP — the player-seat autopilot: the same pure-pursuit drive the rival
// uses, at the player's mood. The attract reel races with this; the proof
// runs with this and demands place 1 — a deterministic racing line is half
// the spec.
import { TRACK, PLAYER_MOOD, pursuit } from './sim.js'

export function plan(gs, car) {
    // steer with a little more urgency than the rival, and hold the gas
    const inp = pursuit(gs, car, PLAYER_MOOD)
    return { ...inp, up: inp.up || inp.a }
}

// next turbo sample index ahead of a car (for attract commentary; unused in
// the sim — the bolt is placed at a fixed fraction of the lap)
export function turboAhead(gs) {
    return gs.turbo.idx
}

export { TRACK }