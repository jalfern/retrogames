// GRIND CITY — the park remembers this run. #3941 slice 170 (#5668 item 2):
// SSX leaves run history on the snow; every grind, landing, stall and bail
// this line makes paints into the concrete beneath it — and a new line wipes
// the slate. Pure module: Node + browser, zero dependencies, zero randomness.
//
// The laws live HERE, not in the sim or the cabinet: the sim keeps owning the
// world (no wear byte in sim.js — RUN_V stays 12), the cabinet only feeds
// this module the tick's fresh events plus the board state, and blits the
// result. The layer itself (art.buildWearLayer) is a duplicate of the park
// grid lifted by WEAR_LIFT, so wear hugs every slope without ever clipping —
// painted == ridden, the #638 lesson one layer up.
//
// State: one Float32Array of alpha over the MESH grid (131×131), plus the
// two line anchors (last grind point, last manual point) so a line paints as
// SEGMENTS — no gaps at speed, and never a line between disconnected states
// (grind:end disarms; manual:start re-anchors; a stale anchor can't jump).

import { MESH_RANGE, MESH_STEP } from './park.js'

export const WEAR_LIFT = 0.025    // the layer floats above the grid (single source: art.js)
export const WEAR_SAT = 1         // alpha saturates — the park can never wear THROUGH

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

export function makeWear() {
    return { lastLine: null, lastManual: null, alpha: new Float32Array((N + 1) * (N + 1)) }
}

// A new line wipes the concrete: the park remembers the RUN, not the page.
export function wearReset(w) {
    w.alpha.fill(0)
    w.lastLine = null
    w.lastManual = null
}

// One stamp: linear falloff to zero at the rim, saturating at WEAR_SAT.
function stamp(w, x, z, r, a) {
    const i0 = Math.max(0, Math.floor((x - r + MESH_RANGE) / MESH_STEP))
    const i1 = Math.min(N, Math.ceil((x + r + MESH_RANGE) / MESH_STEP))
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