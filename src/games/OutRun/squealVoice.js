// OUT RUN — the tyre-squeal law (#13319, never-dry POLISH on gap OutRun#0).
// The 1986 cabinet screeched its tyres when you hammered the wheel at speed —
// rubber at the edge of grip — and this build's corners were silent: the
// engine voice (#13222) howls and the crash voices (#13289) thud, but the car
// never complains mid-corner. The voice itself is AudioController's bandpass
// squeal bed (the loop-noise #3272 and wind #3300 siblings); this file is
// only the NUMBERS that drive it, so outruncheck can pin the contract without
// a browser and without importing AudioController (side-effect free by
// construction — the #3300 lesson: a non-finite AudioParam setter throws and
// can kill the caller's frame loop, so nothing here may ever produce NaN).
//
// THE LAW IS LOAD × GRIP. Tyres screech when the corner loads them past what
// the road holds: nothing below the load speed, nothing straight, nothing off
// the tarmac (grass bogs — it does not screech; the offroad voice is
// engineVoice's job), nothing mid-spin (the crash voice owns that moment).
// Above the load speed the screech rises with |steer| × road speed, and a
// stick-slip wobble keeps it off a pure tone.

// The bed's ceiling — no law may ask for more (setLoopSqueal clamps to it
// anyway; the check pins it so a loud recipe fails at the gate, not at the
// speaker). Under the engine's 0.05 on purpose: the screech rides ON TOP of
// the howl, it never drowns it.
export const SQUEAL_MAX_GAIN = 0.045

// The modulation rules. A mutable object (like the sim's CFG and the ENGINE_RULES
// above) so outruncheck's --mutate run can mute one factor and require the
// matching pin to go red.
export const SQUEAL_RULES = {
  enterSpeed: 2100, // world z-units/s ≈ 107 km/h — below this a corner does not load the tyres enough to screech
  fullSpeed: 5400,  // ≈ 275 km/h — full intensity here, held above it
  f0: 1500,         // bandpass centre (Hz) at the enter threshold — the screech's birth note
  fSpan: 1100,      // the centre climbs with road load: faster air, higher-pitched bite
  q: 9,             // bandpass Q — a narrow screaming band, not a wind gust
  churnHz: 8.5,     // stick-slip rate — rubber catching and releasing on the tarmac…
  churnAmp: 60,     // …the centre wobbles this many Hz at full intensity (scales with it)
}

// One frame's voice set. steer is the wheel (-1..1 — raw ±1 on keys, the
// pad's smoothed analog), speed the world speed, offroad the grass flag, spin
// the sim's spin countdown (>0 = mid-spin), t seconds (the sim clock, drives
// the stick-slip). Returns { freq, gain, q }; gain 0 means silent. Every field
// is finite by construction for any input, sane or not.
export function squealVoice(steer, speed, offroad, spin, t) {
  // Grass bogs, it does not screech; mid-spin the crash voice owns the moment.
  const spinning = Number.isFinite(spin) && spin > 0
  if (offroad || spinning) return { freq: SQUEAL_RULES.f0, gain: 0, q: SQUEAL_RULES.q }
  // The wheel: |steer| clamped to 0..1 (keys ±1, pad analog). A non-finite
  // wheel parks the screech at silence — never divides into NaN.
  let s = Number.isFinite(steer) ? Math.abs(steer) : 0
  if (s > 1) s = 1
  // The load: 0 at and below the enter speed, 1 at full speed, linear between.
  // An over-cap speed clamps to the top of the band.
  let r = (SQUEAL_RULES.fullSpeed > SQUEAL_RULES.enterSpeed && Number.isFinite(speed))
    ? (speed - SQUEAL_RULES.enterSpeed) / (SQUEAL_RULES.fullSpeed - SQUEAL_RULES.enterSpeed)
    : 0
  if (!(r > 0)) r = 0
  if (r > 1) r = 1
  const i = s * r // intensity — cornering severity × road load
  if (i <= 0) return { freq: SQUEAL_RULES.f0, gain: 0, q: SQUEAL_RULES.q }
  // Stick-slip: the centre saws around the load note, deterministic in t and
  // scaled by intensity — a lazy corner barely chatters, a hammering one saws.
  const tt = Number.isFinite(t) ? t : 0
  const wobble = SQUEAL_RULES.churnAmp * i * Math.sin(Math.PI * 2 * SQUEAL_RULES.churnHz * tt)
  const freq = SQUEAL_RULES.f0 + SQUEAL_RULES.fSpan * r + wobble
  // Clamp to the bed's ceiling so a loud recipe fails at the gate.
  let gain = SQUEAL_MAX_GAIN * i
  if (gain > SQUEAL_MAX_GAIN) gain = SQUEAL_MAX_GAIN
  return { freq, gain, q: SQUEAL_RULES.q }
}