// GRIND CITY — the park remembers this run. #3941 slice 170 (#5668 item 2):
// SSX leaves run history on the snow; every grind, landing, stall and bail
// this line makes paints into the concrete beneath it — and a new line wipes
// the slate. Pure module: Node + browser, zero dependencies, zero randomness.
//
// The laws live HERE, not in the sim or the cabinet: the sim keeps owning the
// world (no wear byte in sim.js — RUN_V stays 12), the cabinet only feeds
// this module the tick's fresh events plus the board state, and blits the
// result. Slice 199: the blit composites the run's scuffs INTO the park
// mesh's own vertex palette (color = worn + (run − worn) · w, weight capped
// here) — the scuffs ride slice 196's sky and the park's own AO instead of
// sitting on top as an unlit overlay. Painted == ridden, the #638 lesson
// now living inside the grid itself.
//
// State: one Float32Array of alpha over the MESH grid — the mesh's own span,
// (WEAR_COLS)×(WEAR_ROWS) = (NX+1)·(N+1), x running −MESH_RANGE..MESH_EAST
// (#8339: the slate grew east with the mesh in #8161) — plus the
// two line anchors (last grind point, last manual point) so a line paints as
// SEGMENTS — no gaps at speed, and never a line between disconnected states
// (grind:end disarms; manual:start re-anchors; a stale anchor can't jump).

import { MESH_EAST, MESH_RANGE, MESH_STEP } from './park.js'

export const WEAR_SAT = 1         // alpha saturates — the park can never wear THROUGH

// #3941 slice 179 — THE PARK LETS GO: the wipe is a DISSOLVE, not a blink.
// Slice 177 left the two instant transitions honest but abrupt — a new line
// blanked the concrete in one frame. This gives the blank its own body: the
// old alpha moves to `ghost`, alpha zeroes AT ONCE (the reset law's own pin
// stands — a resumed line rides clean concrete from its first stamp), and
// the ghost decays linearly: slice 181 tilts each cell's step by its OWN
// grain, normalized so the deepest band ÷ its own grain takes WEAR_FADE_S
// to reach exactly zero — faint edges leave first, in uneven strokes. The art blit
// composites alpha + ghost capped at WEAR_SAT (single-sourced here), so the
// concrete shows the old run fading UNDER the new one — never through it.
export const WEAR_FADE_S = 0.9   // the pinned window: nothing lingers past it

// #3941 slice 181 — GRAIN RIDES THE DISSOLVE: each cell's fade step is tilted
// by its OWN grain — a multiplier in [WEAR_GRAIN_LO, WEAR_GRAIN_HI] from the
// golden-ratio Kronecker sequence frac(i·φ + j·ψ) over the cell's own grid
// coordinates. Pure, deterministic, zero randomness, and structurally
// non-coincident: moving one cell along an axis shifts u by φ or ψ, and the
// fractional distance to the nearest integer is ≥ 1−φ ≈ 0.382 or ≥ 1−ψ ≈
// 0.293 by construction — neighbouring concrete can NEVER leave at the same
// rate, so a wiped slate wears in distinct strokes as a LAW, not luck. The
// grain tilts the RATE, never the WINDOW: wearReset normalizes the shared
// fadeRate by the worst cell's own grain (deepest alpha ÷ its grain), so the
// deepest band still lands at EXACTLY zero at WEAR_FADE_S — slice 179's
// window pin stands, now per-cell. Stamps are untouched: the grain rides the
// dissolve alone (slice 170's stamp laws stay byte-identical).
export const WEAR_GRAIN_LO = 0.7
export const WEAR_GRAIN_HI = 1.3
const WEAR_PHI = 0.6180339887498949   // golden-ratio conjugate — the i axis's clock
const WEAR_PSI = 0.7071067811865476   // sqrt(1/2) — incommensurate with φ on the j axis

// The grain of one grid cell: i is the x index, j the z index (0..N).
export function wearGrain(i, j) {
    return WEAR_GRAIN_LO + ((i * WEAR_PHI + j * WEAR_PSI) % 1) * (WEAR_GRAIN_HI - WEAR_GRAIN_LO)
}

// Line laws: a grind line is deck-thin (0.45 m — the rail's own width plus a
// breath); a manual is wheels dragging on concrete, a touch wider (0.6 m).
export const WEAR_GRIND_R = 0.45
export const WEAR_MANUAL_R = 0.6
export const WEAR_LINE_A = 0.16   // alpha per stamp; passes accumulate to WEAR_SAT

// Impact laws: a landing stamps by its fall speed — the sim's own byte
// (land:<vy>, 0..9 m/s). Under WEAR_LAND_V0 a landing is a roll-out, not a
// stamp: junk refusal. A stall is a small press; a bail is a WIDE SHALLOW
// wipe — the ground takes the rider, it does not dig a hole.
export const WEAR_LAND_V0 = 1.0
export const WEAR_LAND_A = 0.10
export const WEAR_LAND_VA = 0.05  // extra alpha per m/s of fall
export const WEAR_LAND_R = 0.55
export const WEAR_LAND_VR = 0.07 // extra radius per m/s of fall
export const WEAR_STALL_A = 0.08
export const WEAR_STALL_R = 0.5
export const WEAR_BAIL_A = 0.05
export const WEAR_BAIL_R = 1.4

// Line stamps ride at half a grid cell so consecutive stamps always overlap —
// a line has no gaps at any speed the sim can reach (RUN_V 12 = 0.2 m/tick).
export const WEAR_SEG = MESH_STEP / 2

const N = Math.ceil((MESH_RANGE * 2) / MESH_STEP)   // the park grid's own count
// #8339 — THE SLATE FOLLOWS THE MESH EAST: #8161 grew the park mesh from the
// plaza's ±MESH_RANGE to MESH_EAST (art.buildPark's NX), but the wear slate
// stayed (N+1)² — wearComposite walks the MESH palette and indexes the slate
// by mesh vertex, so every district vertex (x > MESH_RANGE) read an
// undefined alpha, wearWeight turned it into NaN, and the shipped live
// palette rendered the whole district black under a bright sky (the #7402
// zero-palette shape, one grid east). The slate is now the mesh's own grid:
// (NX+1)·(N+1), row stride unchanged at (N+1), so the plaza's bytes are
// byte-identical and the district finally paints what it rides.
const NX = Math.ceil((MESH_EAST + MESH_RANGE) / MESH_STEP)
/** The slate's own grid law — x columns and z rows, single-sourced so the
 *  checks probe the mesh grid through the module instead of re-deriving it. */
export const WEAR_COLS = NX + 1
export const WEAR_ROWS = N + 1

export function makeWear() {
    return { lastLine: null, lastManual: null, alpha: new Float32Array(WEAR_COLS * WEAR_ROWS), ghost: new Float32Array(WEAR_COLS * WEAR_ROWS), fading: false, fadeRate: 0 }
}

// A new line wipes the concrete: the park remembers the RUN, not the page.
// Slice 179 — the wipe is a dissolve: the old alpha moves to `ghost` (the
// blit composites alpha + ghost, capped at WEAR_SAT), alpha zeroes at once
// (the reset law stands byte-exact). Slice 181 — the arm is grain-normalized:
// fadeRate is the WORST cell's own rate (its alpha ÷ its own grain, scaled to
// WEAR_FADE_S), so every cell — deep or shallow, coarse or fine — lands at
// EXACTLY zero inside the pinned window, and each fade step then rides its
// cell's grain. A clean slate arms nothing (nothing to fade — fading stays
// false and the fade law costs zero).
export function wearReset(w) {
    let worst = 0
    for (let i = 0; i < w.alpha.length; i++) {
        w.ghost[i] = w.alpha[i]
        const r = w.alpha[i] / wearGrain(Math.floor(i / (N + 1)), i % (N + 1))
        if (r > worst) worst = r
        w.alpha[i] = 0
    }
    w.lastLine = null
    w.lastManual = null
    if (worst > 0) { w.fading = true; w.fadeRate = worst / WEAR_FADE_S }
    else { w.fading = false; w.fadeRate = 0 }
}

// The dissolve law: decay every ghost cell linearly at its OWN rate — the
// shared fadeRate tilted by the cell's grain (slice 181), so the strokes wear
// unevenly while the window holds. Pure — dt in, state out, no clock of its
// own (the cabinet hands it the presentation delta, so a pause simply holds
// the dissolve). Returns true while the slate is dissolving (the cabinet
// blits only then — idle frames cost nothing), and the FINAL zeroing tick
// deactivates: `fading` flips false exactly when the last ghost cell hits
// zero, inside the pinned window WEAR_FADE_S. A slate that never faded costs
// one boolean read.
export function wearFade(w, dt) {
    if (!w.fading) return false
    let live = false
    for (let i = 0; i < w.ghost.length; i++) {
        const g = w.ghost[i]
        if (g <= 0) continue
        const step = w.fadeRate * wearGrain(Math.floor(i / (N + 1)), i % (N + 1)) * dt
        const v = g > step ? g - step : 0
        w.ghost[i] = v
        if (v > 0) live = true
    }
    if (!live) { w.fading = false; w.fadeRate = 0 }
    return true
}

// One stamp: linear falloff to zero at the rim, saturating at WEAR_SAT.
function stamp(w, x, z, r, a) {
    const i0 = Math.max(0, Math.floor((x - r + MESH_RANGE) / MESH_STEP))
    const i1 = Math.min(NX, Math.ceil((x + r + MESH_RANGE) / MESH_STEP))
    const j0 = Math.max(0, Math.floor((z - r + MESH_RANGE) / MESH_STEP))
    const j1 = Math.min(N, Math.ceil((z + r + MESH_RANGE) / MESH_STEP))
    let hit = false
    for (let i = i0; i <= i1; i++) {
        const gx = -MESH_RANGE + i * MESH_STEP
        for (let j = j0; j <= j1; j++) {
            const gz = -MESH_RANGE + j * MESH_STEP
            const d = Math.hypot(gx - x, gz - z)
            if (d > r) continue
            const k = i * (N + 1) + j
            const v = w.alpha[k] + a * (1 - d / r)
            w.alpha[k] = v > WEAR_SAT ? WEAR_SAT : v
            hit = true
        }
    }
    return hit
}

// A line segment: stamped every WEAR_SEG so speed never opens a gap. The
// start is SKIPPED — it was stamped where it armed (grind:start /
// manual:start), so every point of a line takes exactly one stamp per pass
// and the alpha is position-honest (no bright endpoints).
function seg(w, x0, z0, x1, z1, r, a) {
    const dist = Math.hypot(x1 - x0, z1 - z0)
    if (dist < 1e-9) return false   // no new ground — the anchor already holds its stamp
    const n = Math.max(1, Math.ceil(dist / WEAR_SEG))
    let hit = false
    for (let t = 1; t <= n; t++) {
        const f = t / n
        if (stamp(w, x0 + (x1 - x0) * f, z0 + (z1 - z0) * f, r, a)) hit = true
    }
    return hit
}

// The feed: this tick's fresh sim events + the board's own state. Returns
// true when the slate changed (the cabinet blits only then — idle ticks cost
// nothing). The line laws read the BOARD (grind/manual are per-tick facts);
// the events arm, disarm and stamp the impacts.
export function wearFromEvents(w, events, board) {
    let hit = false
    // ── the line laws ──
    if (board.grind) {
        if (w.lastLine) hit = seg(w, w.lastLine.x, w.lastLine.z, board.x, board.z, WEAR_GRIND_R, WEAR_LINE_A) || hit
        w.lastLine = { x: board.x, z: board.z }
    } else w.lastLine = null
    if (board.manual) {
        if (w.lastManual) hit = seg(w, w.lastManual.x, w.lastManual.z, board.x, board.z, WEAR_MANUAL_R, WEAR_LINE_A) || hit
        w.lastManual = { x: board.x, z: board.z }
    } else w.lastManual = null
    // ── the event laws ──
    for (const e of events) {
        if (e === 'grind:start') { w.lastLine = { x: board.x, z: board.z }; if (stamp(w, board.x, board.z, WEAR_GRIND_R, WEAR_LINE_A)) hit = true }   // arm AT the latch and stamp it — never paint a jump from a stale anchor
        else if (e === 'grind:end') w.lastLine = null                       // disarm
        else if (e === 'manual:start') { w.lastManual = { x: board.x, z: board.z }; if (stamp(w, board.x, board.z, WEAR_MANUAL_R, WEAR_LINE_A)) hit = true }
        else if (e === 'stall') { if (stamp(w, board.x, board.z, WEAR_STALL_R, WEAR_STALL_A)) hit = true }
        else if (e === 'bail') { if (stamp(w, board.x, board.z, WEAR_BAIL_R, WEAR_BAIL_A)) hit = true }
        else if (e.startsWith('land:')) {
            const vy = Number.parseFloat(e.slice(5))
            if (Number.isFinite(vy) && vy >= WEAR_LAND_V0) {
                if (stamp(w, board.x, board.z, WEAR_LAND_R + WEAR_LAND_VR * vy, WEAR_LAND_A + WEAR_LAND_VA * vy)) hit = true
            }
            // under the floor (or a junk byte) the landing is a roll-out: no stamp
        }
        // `manual` rides every held tick — the board law above already paints it
    }
    return hit
}

// #3941 slice 199 — THE PARK WEARS YOUR LINE: the run's scuffs stop being an
// overlay and become the concrete itself. Slice 170 painted them as an UNLIT
// black mesh lifted over the park; slice 196 lit the ground with a sky IBL,
// so the overlay read as a shadow ON the ground, not ground. The blit now
// composites per-vertex: the park mesh's color attribute is a live buffer,
// `color = worn + (run − worn) · w` with the weight single-sourced HERE —
// the wear law's own cap (min(WEAR_SAT, alpha + ghost)): the same ghost
// dissolve slices 179/181 own, now through a palette instead of an alpha.
// The laws above (stamps, anchors, dissolve, grain) are untouched — only the
// blit target changed. Pure: out, worn, run are RGB vertex palettes over the
// SAME grid (length (N+1)²·3), alpha/ghost are the wear state's planes;
// the composite is a lerp, so run and worn are the two exact endpoints and
// the result can never leave their span (no overshoot, no palette clobber).
export function wearWeight(alpha, ghost) {
    const w = alpha + ghost
    return w > WEAR_SAT ? WEAR_SAT : w
}

export function wearComposite(out, worn, run, alpha, ghost) {
    for (let c = 0, v = 0; c < out.length; c += 3, v++) {
        // no zero-weight skip: worn + (run − worn) · 0 is EXACT in floats, so
        // a fully-dissolved slate lands byte-exact back on the worn bake —
        // the return law below is what that buys.
        const w = wearWeight(alpha[v], ghost[v])
        out[c] = worn[c] + (run[c] - worn[c]) * w
        out[c + 1] = worn[c + 1] + (run[c + 1] - worn[c + 1]) * w
        out[c + 2] = worn[c + 2] + (run[c + 2] - worn[c + 2]) * w
    }
}