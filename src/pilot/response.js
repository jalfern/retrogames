// Arcade OS pilot — the response dimension (#9840), independent of controller
// and presentation. The math is the round-two frozen reference's (dist/tuning.js
// `response`): dead zone first, then normalize absolute displacement to n,
// then Linear (n) or Curved (0.62n + 0.38n³) shaping, then gain — sign kept.
//
// Every value here is PROVISIONAL and per-game configurable. The blind
// stick-vs-ribbon trial is pending; nothing in this file may be read as a
// universal preference (the pilot handoff law).
//
// Pure module: no DOM, no React — Node-checkable (scripts/pilotcheck.mjs).

export const RESPONSE_DEFAULTS = { dead: 0.09, gain: 1, curve: 'Linear' }

export const CURVES = ['Linear', 'Curved']

// The round-two baseline, verbatim: 9% dead zone, linear, unit gain.
export const RACER_BASELINE = { dead: 0.09, curve: 'Linear', gain: 1 }

export function clamp01(x) { return Math.min(1, Math.max(0, x)) }

// One axis: dead zone → normalize → curve → gain. Monotonic, odd-symmetric,
// f(0)=0, f(±1)=±gain-clamped — the same four properties the frozen reference
// asserts in its own test.cjs.
export function response1(x, r = RESPONSE_DEFAULTS) {
  const dead = clamp01(Number(r?.dead) || 0)
  const gain = Number.isFinite(r?.gain) ? Math.max(0, r.gain) : 1
  const n = clamp01((Math.abs(x) - dead) / (1 - dead || 1))
  const shaped = r?.curve === 'Curved' ? 0.62 * n + 0.38 * n * n * n : n
  return Math.sign(x) * Math.min(1, shaped * gain)
}

// A vector (stick/ribbon/tilt): the dead zone is RADIAL (the magnitude below
// it collapses to rest — the same shape as the arcade's shared padState zone,
// but at the pilot's own tunable depth), and the curve shapes each axis after
// the zone. Returns the tuned vector; magnitude ≤ 1 per axis.
export function responseVec(x, y, r = RESPONSE_DEFAULTS) {
  const dead = clamp01(Number(r?.dead) || 0)
  const m = Math.hypot(x, y)
  if (!(m > 0) || m < dead) return { x: 0, y: 0, push: 0 }
  const k = (m - dead) / (1 - dead || 1) / m
  return {
    x: response1(x * k, { ...r, dead: 0 }),
    y: response1(y * k, { ...r, dead: 0 }),
    push: clamp01((m - dead) / (1 - dead || 1)),
  }
}

// Panel bounds — the tuning sliders clamp here.
export const RESPONSE_BOUNDS = {
  dead: [0, 0.3],
  gain: [0.5, 1.5],
}

export function validResponse(r) {
  if (!r || typeof r !== 'object') return false
  if (!CURVES.includes(r.curve)) return false
  const [d0, d1] = RESPONSE_BOUNDS.dead
  const [g0, g1] = RESPONSE_BOUNDS.gain
  return Number.isFinite(r.dead) && r.dead >= d0 && r.dead <= d1
    && Number.isFinite(r.gain) && r.gain >= g0 && r.gain <= g1
}
