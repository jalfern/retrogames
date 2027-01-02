// OUT RUN — the engine voice law (#13222 scout round 2). The 1986 cabinet's
// signature is a SUSTAINED revving howl that climbs with speed and drops on the
// overrun; this build shipped silent at 300 km/h. The voice itself is
// AudioController's rich loop engine (#3300 — two detuned saws behind a
// load-opened lowpass, the same bed Skyward and EraHop ride); this file is only
// the NUMBERS that drive it, so outruncheck can pin the contract without a
// browser and without importing AudioController (side-effect free by
// construction — the #3300 lesson: a non-finite AudioParam setter throws and can
// kill the caller's frame loop, so nothing here may ever produce NaN).
//
// THE TWO GEARS ARE THE VOICE. LOW is the tight, fretful, high-revving band
// that claws the hairpins; HIGH is the deep, long-legged band that carries the
// top end. The whole run turns on the gear decision, and the engine says so out
// loud: at the same road speed LOW sits higher in its band (its ceiling is
// lower), so an upshift drops the note and a downshift barks it back up.

import { LOW_TOP, HIGH_TOP } from './sim.js'

// The loop engine's ceiling — no law may ask for more (setLoopEngine clamps to
// it anyway; the check pins it so a loud recipe fails at the gate, not at the
// speaker). Same ceiling EraHop and Skyward ride.
export const ENGINE_MAX_GAIN = 0.05

// One band per gear, indexed like the sim's gear (0 = LOW, 1 = HIGH). The axes,
// all over the IN-GEAR speed ratio r (0..1):
//   f0/fSpan      pitch band (Hz) — f0 is the idle note the engine sits on
//   cut0/cutSpan  lowpass band (Hz) — brightness IS engine load
//   g0/gSpan      gain band (both ends <= ENGINE_MAX_GAIN)
export const GEAR_LAWS = [
  { f0: 105, fSpan: 150, cut0: 650, cutSpan: 1600, g0: 0.030, gSpan: 0.020 }, // LOW  — tight howl
  { f0: 62, fSpan: 105, cut0: 480, cutSpan: 1250, g0: 0.026, gSpan: 0.022 },  // HIGH — deep pull
]

// The modulation rules. A mutable object (like the sim's CFG) so outruncheck's
// --mutate run can mute one factor and require the matching pin to go red.
export const ENGINE_RULES = {
  coastR: 0.62,     // overrun: lifting off drops the note to this fraction of the wheel ratio
  brakeR: 0.42,     // braking drops it further — the engine falls back toward idle
  offroadF: 0.88,   // off the tarmac the engine loads up and bogs: pitch sags…
  offroadCut: 0.60, // …and the filter closes with it
  churnCents: 12,   // combustion churn — a faint detune wobble so the bed never
  churnHz: 7.5,     // reads as a pure tone; it rides the sim clock (deterministic)
  // The rev limiter (#13289 item 1): past the two gears the cabinet's howl
  // stutters against a hard rev ceiling instead of winding out silently. The
  // cut rides the sim clock like the churn — deterministic, and it only ever
  // LOWERS gain, so the ceiling is one-sided by construction.
  limiterRev: 0.93, // wheel-ratio fraction where the limiter bites
  limiterCut: 0.24, // gain multiplier at the trough of the stutter cycle
  limiterHz: 11,    // stutter rate — fast enough to read as a cut, not a wobble
}

// One frame's voice set. gear is the sim's gear (0|1), speed its world speed,
// gas/brake the pedals (0..1 or bool), offroad the grass flag, t seconds (the
// sim clock, drives the churn). Returns { freq, cut, gain, cents } — every
// field finite by construction for any finite input.
export function engineVoice(gear, speed, gas, brake, offroad, t) {
  const g = gear === 0 ? 0 : 1
  const law = GEAR_LAWS[g]
  const top = g === 0 ? LOW_TOP : HIGH_TOP
  // The in-gear speed ratio — the one axis the whole voice rides. A non-finite
  // or non-positive speed parks the ratio at zero (the engine idles, never
  // divides into NaN); an over-cap speed clamps to the top of the band.
  let r = (top > 0 && speed > 0) ? speed / top : 0
  if (!(r > 0)) r = 0
  if (r > 1) r = 1
  // Throttle and overrun. Off the gas (or on the brake) the note falls back
  // toward idle even while the road still rushes past — the cabinet's decel
  // growl, and the exact "drops on the overrun" the scout round flagged.
  if (brake > 0) r *= ENGINE_RULES.brakeR
  else if (!(gas > 0)) r *= ENGINE_RULES.coastR
  let freq = law.f0 + law.fSpan * r
  let cut = law.cut0 + law.cutSpan * r
  let gain = law.g0 + law.gSpan * r
  // Off the tarmac the engine loads up: the note bogs and the filter closes.
  if (offroad) { freq *= ENGINE_RULES.offroadF; cut *= ENGINE_RULES.offroadCut }
  // Combustion churn — more of it at load, none at idle. Deterministic in t.
  const tt = Number.isFinite(t) ? t : 0
  const cents = ENGINE_RULES.churnCents * Math.sin(Math.PI * 2 * ENGINE_RULES.churnHz * tt) * (0.35 + 0.65 * r)
  // Rev limiter: past the ceiling on throttle, the gain stutters between
  // limiterCut and full. Pitch is untouched — a limiter cuts power, it does
  // not shift the note (the pedals already scaled r, so coast/brake never
  // reach here). Cut <= 1 always keeps this a pure lowering.
  if (r > ENGINE_RULES.limiterRev && gas > 0) {
    const stutter = 0.5 + 0.5 * Math.sin(Math.PI * 2 * ENGINE_RULES.limiterHz * tt)
    gain *= ENGINE_RULES.limiterCut + (1 - ENGINE_RULES.limiterCut) * stutter
  }
  // Clamp to the loop engine's ceiling so a loud recipe fails at the gate.
  if (gain > ENGINE_MAX_GAIN) gain = ENGINE_MAX_GAIN
  return { freq, cut, gain, cents }
}