// ERA HOP — the engine voice law (#7476 item 4). The cabinet's sustained bed:
// a prop whir under CANOPY YEARS, a jet roar under MACH YEARS, riding the
// player's speed, ducking under the guns. The voice itself is AudioController's
// dual-saw loop engine (#3300 — two magnetos behind a lowpass); this file is
// only the NUMBERS that drive it, so erahopcheck can pin the contract without
// a browser and without importing AudioController (the module is side-effect
// free by construction).

// The loop engine's ceiling — no law may ask for more (setLoopEngine clamps
// to it anyway; the check pins it so a loud recipe fails at the gate, not at
// the speaker).
export const ENGINE_MAX_GAIN = 0.05

// One law per era, indexed like ERAS (slot 0 unused). The axes:
//   f0/fSpan     pitch band over the speed ratio (Hz)
//   cut0/cutSpan lowpass band over the ratio (Hz) — brightness IS engine load
//   g0/gSpan     gain band over the ratio (both ends <= ENGINE_MAX_GAIN)
//   wobble/wobbleHz  blade-pass detune wobble (cents) — the prop's churn;
//                 the jet keeps a faint one, its compressor never quite still
// CANOPY YEARS is low and dark (a grass-fire prop); MACH YEARS rides higher
// and brighter (the stratosphere howls); PHOENIX YEARS burns above both.
export const ENGINE_LAWS = [
  null, // eras are 1-based, like ERAS
  { f0: 62, fSpan: 46, cut0: 460, cutSpan: 640, g0: 0.028, gSpan: 0.020, wobble: 6, wobbleHz: 4.2 },
  { f0: 120, fSpan: 92, cut0: 1250, cutSpan: 1550, g0: 0.024, gSpan: 0.022, wobble: 2, wobbleHz: 6.5 },
  // PHOENIX YEARS (#7476 #1): the phoenix does not so much fly as burn — the
  // bed rides higher and brighter than the jet's, with a combustion churn
  // wobble between the prop's and the jet's (it is not a blade, it is fire).
  { f0: 160, fSpan: 110, cut0: 1500, cutSpan: 1700, g0: 0.026, gSpan: 0.022, wobble: 4, wobbleHz: 7.5 },
]

// A shot ducks the bed for this many ticks (~83 ms at 60 Hz) — enough for the
// muzzle to sit on top, short enough that a burst reads as the engine straining
// under fire, not as the engine cutting out.
export const DUCK_TICKS = 5
export const DUCK_SCALE = 0.45

// Speed ratio 0..1 of the player against the era's cap — the one axis the
// whole voice rides. Zero cap is safe (a paused or dead craft never divides).
export const speedRatio = (vx, vy, top) => {
  if (!(top > 0)) return 0
  const sp = Math.hypot(vx, vy)
  if (!(sp > 0)) return 0
  return Math.min(1, sp / top)
}

// One frame's voice set. t is seconds (drives the wobble), ratio is the
// speedRatio, duck is the ticks remaining under fire (0 = clear). Every field
// is finite by construction — a non-finite AudioParam setter throws and can
// kill the caller's frame loop (the #3300 lesson), so nothing here may ever
// produce NaN.
export function engineVoice(law, t, ratio, duck) {
  const r = ratio > 0 ? (ratio > 1 ? 1 : ratio) : 0
  const freq = law.f0 + law.fSpan * r
  const cut = law.cut0 + law.cutSpan * r
  const gain = (law.g0 + law.gSpan * r) * (duck > 0 ? DUCK_SCALE : 1)
  const cents = law.wobble * Math.sin(Math.PI * 2 * law.wobbleHz * t)
  return { freq, cut, gain, cents }
}