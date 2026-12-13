// capture.js — game-side air-steer capture shaping (#6792 item 2).
//
// The barrel law (sim.js, frozen): airborne |steer| > 0.7 accumulates rollSpin
// at BARREL_RATE; landing pays when |rollSpin| >= 2pi - 0.8 (~0.548 s of
// continuous lock). Keys deliver +-1 for free, so keyboard players capture the
// barrel 100% of the time; an analog touch throw only crosses 0.7 beyond
// 41.2 px of the 56 px travel — and never at all beyond 45.6° off-axis — so a
// deliberate mid-size thumb throw (measured: 36 px -> |steer| 0.594) captures
// ~3% of what keys capture. Item 2 says: widen the air-steer capture
// game-side rather than ask for bigger throws.
//
// This module is that widening, and it touches the sim law zero times. It runs
// in readPad() between the analog legs and the +-1 clamp, and ONLY while the
// seat's craft is airborne:
//
//   - below CAPTURE_MIN (a graze near center, < ~17 px of throw): raw — the
//     stick is not being deliberately pushed, leave the fine analog alone;
//   - at or above CAPTURE_MIN: a deliberate airborne push, so the seat gets
//     sign * max(|steer|, CAPTURE_FLOOR). Keys (+-1) pass through untouched;
//     a deliberate 36 px throw reaches 0.75 — comfortably over the 0.7 lock,
//     with headroom for float.
//
// Pure and Node-importable (tidalcapture section D gates it); no game state,
// no imports. Water steering never calls it (the airborne gate lives in
// readPad), so on-water feel is byte-identical.

export const CAPTURE_MIN = 0.2    // graze gate — below this the push is not deliberate
export const CAPTURE_FLOOR = 0.75 // deliberate airborne push -> at least this (lock is > 0.7)

export function shapeAirSteer(steer, airborne) {
    if (!airborne) return steer
    if (!(Math.abs(steer) >= CAPTURE_MIN)) return steer
    return Math.sign(steer) * Math.max(Math.abs(steer), CAPTURE_FLOOR)
}