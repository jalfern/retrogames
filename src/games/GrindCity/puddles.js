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