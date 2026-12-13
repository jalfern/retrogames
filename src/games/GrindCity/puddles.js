// GRIND CITY — THE PARK HOLDS WATER. #3941 slice 198:
// slice 197's honest gap was "the stain marks where water WOULD pool, not
// named puddles" — this closes it. Three NAMED puddles sit at the park's
// true hydrological basins (probed from parkHeight): the trench floor under
// the gap line (flat, -2.2 m), the halfpipe's parabola floor ON the driven
// line (-2.8 m at its throat), and the bowl's sump where the apron's run-off
// collects (-5.0 m). Presentation only: zero sim bytes — RUN_V stays frozen,
// sim.js never hears the word "puddle". The sim keeps owning the world; the
// cabinet feeds this module the board's fresh tick facts, and this module
// decides WHEN water throws.
//
// The art (art.buildPuddles) hugs the same basins: each puddle's mesh
// duplicates the park's own height field inside its ellipse, lifted by
// PUDDLE_LIFT, so the water lies ON the basin floor and never clips it (the
// #638 lesson one layer up). The vertex alpha IS puddleAt's own k — the
// falloff is single-sourced HERE, so the law and the pixels can never
// disagree about where the water ends.
//
// State: one cooldown per puddle, on the PRESENTATION clock (the cabinet
// hands it worldDt84 — the world's own tempo — so a pause simply holds the
// water, exactly like the wear dissolve). Every new line resets it: the
// harness reset drops in on standing water, same as clean concrete.

// The lift: the water lies a breath above the basin floor (single source:
// art.js — the mesh AND the ripple rings ride it).
export const PUDDLE_LIFT = 0.02

// The splash laws: under PUDDLE_MIN_SPEED the board rolls through silent
// (a wet edge, no throw); each puddle answers once per PUDDLE_COOLDOWN_S,
// so one crossing throws one fan — never a per-tick hose.
export const PUDDLE_MIN_SPEED = 2      // m/s
export const PUDDLE_COOLDOWN_S = 0.35  // s, presentation clock

// The three basins, named. x/z are the true local lows of parkHeight;
// rx/rz are the ellipse the law samples and the art hugs. The trench puddle
// sits entirely on the trench's flat floor (a rain puddle in a drained
// gap); the pipe and bowl sit at the bottoms of their curves.
export const PUDDLES = [
    { id: 'trench', name: 'the trench', x: 5, z: 7, rx: 3.5, rz: 1.8 },
    { id: 'pipe', name: 'the halfpipe', x: -35, z: -6, rx: 1.8, rz: 8 },
    { id: 'bowl', name: 'the bowl', x: 38, z: -7, rx: 1.6, rz: 1.8 },
]

// Where is the water? k = 1 at the basin's heart, falling to 0 at the rim —
// the SAME falloff the art's vertex alpha rides (single source). Junk or
// off-ellipse answers null: the rim is dry concrete.
export function puddleAt(x, z) {
    if (!Number.isFinite(x) || !Number.isFinite(z)) return null
    for (const p of PUDDLES) {
        const dx = (x - p.x) / p.rx, dz = (z - p.z) / p.rz
        const d2 = dx * dx + dz * dz
        if (d2 > 1) continue
        return { puddle: p, k: 1 - d2 }
    }
    return null
}

export function makePuddles() {
    const cd = {}
    for (const p of PUDDLES) cd[p.id] = 0
    return { cd }
}

// A new line: the water stands still again — no cooldown carried from the
// last line (the harness reset drops in on standing water, like clean
// concrete; slice 170's reset law, one layer up).
export function puddleReset(pu) {
    for (const p of PUDDLES) pu.cd[p.id] = 0
}

// The clock law: cooldowns ride the PRESENTATION delta (the cabinet hands
// it worldDt84 — the world's own tempo), so a pause holds the water exactly
// like the wear dissolve. Pure — dt in, state mutated, no clock of its own.
export function puddleTick(pu, dt) {
    if (!(dt > 0)) return
    for (const p of PUDDLES) {
        if (pu.cd[p.id] > 0) pu.cd[p.id] = Math.max(0, pu.cd[p.id] - dt)
    }
}

// The splash gate: the board's OWN fresh facts. Water throws when the board
// is PLAYING, on the ground (not air, not grinding, not manual, not stalled),
// moving at or over PUDDLE_MIN_SPEED, and standing water with a living k is
// under it. Each puddle answers once per PUDDLE_COOLDOWN_S. Returns
// { puddle, k } or null; mutates the cooldown ONLY when it fires — a gated
// tick costs nothing, and the airborne rider over the gap never throws (the
// K1 kicker launches the line OVER the trench: the negative control is the
// park's own geography, not a tuned number).
export function puddleSplash(pu, board) {
    if (!board || board.phase !== 'play') return null
    if (board.air || board.grind || board.manual || board.stall) return null
    if (!Number.isFinite(board.speed) || board.speed < PUDDLE_MIN_SPEED) return null
    const hit = puddleAt(board.x, board.z)
    if (!hit || hit.k <= 0) return null
    if (pu.cd[hit.puddle.id] > 0) return null
    pu.cd[hit.puddle.id] = PUDDLE_COOLDOWN_S
    return hit
}

// ── #3941 slice 202 — THE WATER REMEMBERS THE PASS ──────────────────────────
// Slice 198's honest gap, still open: "the ripples are flat unlit rings, not
// surface displacement." The splash threw a fan and a pale ring STICKER floated
// over the water while the surface itself never answered. This slice moves the
// ripple's own numbers out of art.js and into the law, and gives the water a
// surface to move: a CREST-ONLY swell (≥ 0 everywhere — a swell never digs a
// trough through the basin floor, and PUDDLE_LIFT is only 0.02 m) that fades
// with the ring's life. Pure numbers, one field, no clock of its own — the
// cabinet hands it the live rings' {x, z, age} and reads the answer.

// The ripple's travel: born at RIPPLE_R0, crosses RIPPLE_SPAN metres over its
// RIPPLE_LIFE_S — the SAME motion slice 198's sticker had (scale 0.2 → 1.7),
// now the law's own. The swell is a raised-cosine ridge RIPPLE_BAND wide,
// peaking at RIPPLE_AMP on the crest's own radius and decaying with its life —
// and #6731 clamps it to the ink band [RIPPLE_INNER·r, r] (rippleCrest below):
// the water rises exactly where the film draws, never where it doesn't.
export const RIPPLE_LIFE_S = 0.7   // s, presentation clock — moved from art.js
export const RIPPLE_R0 = 0.2       // m, crest radius at birth
export const RIPPLE_SPAN = 1.5     // m, how far the crest travels over its life
export const RIPPLE_BAND = 0.5     // m, full swell width (crest ± BAND/2)
export const RIPPLE_AMP = 0.05     // m, crest height at birth (fades with life)

// #6731 — THE BAND'S INNER RADIUS MOVES HOME. Slice 212 single-sourced the
// film's annulus [RIPPLE_INNER·r, r] in art.js (the point test, the ring
// geometry and the shader's step edge all read the constant). #6731's kernel
// clamp needs the SAME number inside this module — and puddles.js is imported
// standalone (no imports of its own, so a data-URL check can evaluate it), so
// the constant's home moves HERE and art.js imports it back. One 0.82, two
// alphabets: the ink and the swell can never disagree about where the band is.
export const RIPPLE_INNER = 0.82

// #6731 — THE CLAMP'S FLOAT TOLERANCE. The annulus's inner row sits EXACTLY
// on the boundary by design — its unit radius is a float32 hypot of 0.82
// (±6e-8 relative), and the world-path readers (rippleSwellY and the art
// module's cross pass) re-derive the distance from the float32 position
// buffer — so a strict `<` at RIPPLE_INNER·r would coin-flip every boundary
// vertex between the cosine and 0 per carrier noise: a serrated seam at the
// very edge the film inks, and the own-crest term would stop cancelling
// inside the field sum (cross() would read own + other instead of the
// crossing's lift). The tolerance is 1e-6 m: ten times the noise, a
// millionth of the nearest band feature — the kernel rides the ink to the
// precision the carriers have.
const RIPPLE_EPS = 1e-6

// Where is the crest? age 0 → RIPPLE_R0, clamped through RIPPLE_R0 + SPAN at
// the end of life. Junk answers the birth radius — the crest gate owns death.
export function rippleRadius(age) {
    if (!Number.isFinite(age)) return RIPPLE_R0
    const t = Math.min(1, Math.max(0, age / RIPPLE_LIFE_S))
    return RIPPLE_R0 + RIPPLE_SPAN * t
}

// The swell at a point: 0 outside the band, 0 once the ring is dead, and a
// raised cosine (peak RIPPLE_AMP · fade exactly on the crest's radius) inside
// it. CREST-ONLY: never negative — the water rises where the ring passes and
// the basin floor below is never touched.
// #6731 — THE KERNEL RIDES THE INK: the raised cosine's symmetric support
// (r ± BAND/2) was WIDER than the film's own annulus — it bled 0.25 m past
// the outer ink edge and, at young ages (r < 0.35 m), into the hole the film
// never inks. The kernel is now clamped to the band [RIPPLE_INNER·r, r]
// (within RIPPLE_EPS — the carriers' own float32 noise, so every reader of
// the band's edge answers the SAME side): the swell lives exactly where the
// highlight draws, and the surface and the ink answer ONE law about where
// the water is.
export function rippleCrest(d, age) {
    if (!Number.isFinite(d) || !Number.isFinite(age)) return 0
    if (age < 0 || age >= RIPPLE_LIFE_S) return 0
    const r = rippleRadius(age)
    if (d < RIPPLE_INNER * r - RIPPLE_EPS || d > r + RIPPLE_EPS) return 0
    const u = (d - r) / (RIPPLE_BAND * 0.5)
    if (u <= -1 || u >= 1) return 0
    const fade = 1 - age / RIPPLE_LIFE_S
    return RIPPLE_AMP * fade * 0.5 * (1 + Math.cos(Math.PI * u))
}

// The field: the sum over the live rings at (x, z). A ring only ever swells
// the water near its OWN birth point — far vertices read zero by the band
// gate, so one field serves every basin and the swell can never leap a park.
// Junk rings and junk points answer 0; the rest state is exactly 0.
export function rippleSwellY(rings, x, z) {
    if (!Array.isArray(rings) || !Number.isFinite(x) || !Number.isFinite(z)) return 0
    let y = 0
    for (const ring of rings) {
        if (!ring || !Number.isFinite(ring.x) || !Number.isFinite(ring.z)) continue
        y += rippleCrest(Math.hypot(x - ring.x, z - ring.z), ring.age)
    }
    return y
}