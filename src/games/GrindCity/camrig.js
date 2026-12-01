// GRIND CITY — the camera is a SOLID BODY (#4316). Jon's play feedback: the
// chase cam could end up under the park — below the floor, inside the bowl —
// looking up through the ground at the skater. Tony Hawk / SSX fix it by never
// letting the camera leave the playable space: it collides with the same ground
// the skater rides, slides in closer and rises rather than clipping, and eases
// back out when the way clears. The park is ONE analytic height field
// (park.js — painted == ridden, the SSX #638 lesson), so this collision is
// exact: a point is inside the geometry iff y < parkHeight(x, z), and
// `camClearance` is a provable number a Node check can assert every tick.
//
// The law (what grindcamcheck proves):
//   L1 NEVAR UNDER — after the rig runs, camera.y ≥ parkHeight(x,z) + MARGIN
//      on EVERY tick, in every mode (chase/action/replay/orbit/attract), after
//      shake, in every feature (bowl, halfpipe, trench, secret, deck, roof).
//   L2 SLIDE + RISE — when the ideal pose sits in geometry, the camera places
//      just before the block along the skater→ideal line (slide closer) and at
//      least MARGIN above the highest ground on that line (rise) — the skater
//      stays framed above the lip line, looking down into the transition.
//   L3 NO SNAPS — the lift eases (never appears in one tick from clear);
//      eases back out at the same rate. Smoothed candidates enter, so a hard
//      camCut lands on an already-resolved pose, never below ground.
//   L4 RAILS ARE SOLID (#4343) — the height field alone let the body pass
//      ~0.22 m over the deckedge coping on the witness line (bar radius 0.055,
//      near plane 0.1, shake 0.25 → the bar stabs the frame). Every RAILS
//      segment is a keep-off cylinder of CAM_RAIL_R around its axis: the slide
//      walk treats a rail like ground (stop before entry), and clamp() pushes
//      the body vertically over the nearest axis — same idiom as L1.
// Pure module: Node + browser, zero randomness. Its one dependency is the
// truth: park.js (the ridden surface) and sim.js's G (the parabola land()
// rides). camPose() is the SOLE pose source — index.jsx renders it,
// grindcamcheck proves it; a second copy of the math would prove nothing.

import { parkHeight, RAILS } from './park.js'
import { G } from './sim.js'

export const CAM_MARGIN = 0.9     // m of clear air the camera body keeps above any surface
export const CAM_MIN_D = 1.7      // never closer to the skater than this (the rig's own volume)
export const CAM_RAIL_R = 0.45    // L4: m of clearance the body keeps from any rail axis (bar 0.055 + near 0.1 + shake 0.25 + slack)
const LIFT_K = 1.6                // blocked-share → extra look-down lift
const LIFT_MAX = 0.5             // that lift's ceiling (m) — more than this is a crane shot, not a fix
export const LIFT_RATE = 3.0      // L3: metres per second the lift may gain or give (grindcamcheck re-derives the no-snap bound from it)
const SAMPLES = 12                // ground samples along the skater→camera line

/** Signed clearance of a camera position: ≥0 ⇔ the body is out of the park. */
export const camClearance = (x, y, z) => y - parkHeight(x, z) - CAM_MARGIN

/** L4: distance from a point to the nearest rail AXIS (3D, segment-clamped),
 *  plus that axis point's height — the vertical push-out is always upward. */
export function railProximity(x, y, z) {
    let best = null
    for (const r of RAILS) {
        const dx = r.bx - r.ax, dy = r.by - r.ay, dz = r.bz - r.az
        const L2 = dx * dx + dy * dy + dz * dz
        let t = L2 === 0 ? 0 : ((x - r.ax) * dx + (y - r.ay) * dy + (z - r.az) * dz) / L2
        t = Math.max(0, Math.min(1, t))
        const ay = r.ay + dy * t
        const d = Math.hypot(x - (r.ax + dx * t), y - ay, z - (r.az + dz * t))
        if (!best || d < best.d) best = { d, y: ay, id: r.id }
    }
    return best
}

/**
 * The ideal camera pose for one frame (before the solid-body pass). `st` is a
 * stateOf() snapshot, `o` = { mode: 'chase'|'action'|'replay', attract }.
 * Features 4 + 5 of #4316 live here: the air pulls back and tilts down at the
 * projected landing (same parabola land() rides), and a tumble settles closer
 * and higher behind the skater while the bail clock runs.
 */
export function camPose(st, o) {
    const mode = o && o.mode ? o.mode : 'chase'
    const hd = st.heading
    const fx = Math.cos(hd), fz = Math.sin(hd)
    let back = mode === 'action' ? 1.9 : mode === 'replay' ? 3.4 : o && o.attract ? 7.2 : 5.6
    const side = mode === 'action' ? 2.7 : mode === 'replay' ? 0.9 : 0
    let high = mode === 'action' ? 0.9 : mode === 'replay' ? 1.15 : 2.4
    let lead = mode === 'action' ? 1.1 : mode === 'replay' ? 2.2 : 3
    // air: pull back, and aim down-range at where the ground will meet the
    // skater — honest tLand off the live vy/height over the ridden surface.
    let landX = 0, landY = 0, landZ = 0, landB = 0
    if (st.air) {
        const yRel = Math.max(0, st.y - parkHeight(st.x, st.z))
        const tLand = (st.vy + Math.sqrt(Math.max(0, st.vy * st.vy + 2 * G * yRel))) / G
        landX = st.x + fx * st.speed * tLand
        landZ = st.z + fz * st.speed * tLand
        landY = parkHeight(landX, landZ) + 1.0
        landB = Math.min(0.45, 0.18 + st.airRise * 0.09)
        back *= 1 + Math.min(0.55, st.airRise * 0.13)
        lead *= 1 + Math.min(0.6, st.airRise * 0.15)
    }
    // bailed: settle closer and higher behind the skater until control returns
    if (st.phase === 'tumble') { back *= 0.78; high += 0.9; if (lead > 1.6) lead = 1.6 }
    const sx = -fz, sz = fx   // stage right of the board
    const pos = { x: st.x - fx * back + sx * side, y: st.y + high, z: st.z - fz * back + sz * side }
    const look = { x: st.x + fx * lead + sx * side * 0.45, y: st.y + (mode === 'action' ? 0.55 : 0.7), z: st.z + fz * lead + sz * side * 0.45 }
    if (landB > 0) {
        look.x += (landX - look.x) * landB
        look.y += (landY - look.y) * landB
        look.z += (landZ - look.z) * landB
    }
    return { pos, look }
}

export function makeCamRig() {
    let lift = 0

    return {
        // Mutate `pos` (this frame's smoothed camera candidate, world space) so it
        // obeys L1–L3 against the skater at `sk`. Returns evidence of the pass.
        // No frame-rate assumption: dt is this tick's world dt (seconds).
        place(pos, sk, dt) {
            const dx = pos.x - sk.x, dy = pos.y - sk.y, dz = pos.z - sk.z
            const d = Math.hypot(dx, dy, dz)
            let s = d, blocked = false
            if (d > CAM_MIN_D) {
                const ux = dx / d, uy = dy / d, uz = dz / d
                const groundAt = (t) => parkHeight(sk.x + ux * t, sk.z + uz * t)
                // L4: a rail on the sight line is as hard as the ground it crosses.
                const clear = (t) => sk.y + uy * t + 1e-9 >= groundAt(t) + CAM_MARGIN
                    && railProximity(sk.x + ux * t, sk.y + uy * t, sk.z + uz * t).d >= CAM_RAIL_R
                blocked = !clear(d)
                if (blocked) {
                    // Slide closer: coarse walk from the skater outward to the
                    // last ground-fast distance, binary-refine against the block.
                    const step = (d - CAM_MIN_D) / SAMPLES
                    let last = CAM_MIN_D
                    let i = 1
                    for (; i <= SAMPLES; i++) {
                        const t = CAM_MIN_D + step * i
                        if (!clear(t)) break
                        last = t
                    }
                    s = last
                    if (i <= SAMPLES) {
                        let a = last, b = CAM_MIN_D + step * i
                        for (let j = 0; j < 5; j++) {
                            const m = (a + b) / 2
                            if (clear(m)) a = m; else b = m
                        }
                        s = a
                    }
                    pos.x = sk.x + ux * s
                    pos.y = sk.y + uy * s
                    pos.z = sk.z + uz * s
                }
                // Rise: at least MARGIN clear of the highest ground ANYWHERE on
                // the full skater→ideal line — inside a bowl that rim sits in
                // the blocked span, and clearing it lifts the shot to look down
                // the transition (#4316 feature 3). It doubles as the occlusion
                // rule: a sight-line lifted above everything it crosses never
                // grazes the lip it passed.
                let floor = -Infinity
                for (let i = 0; i <= SAMPLES; i++) {
                    const t = 0.5 + (d - 0.5) * (i / SAMPLES)
                    const h = groundAt(t)
                    if (h > floor) floor = h
                }
                pos.y = Math.max(pos.y, floor + CAM_MARGIN)
            }
            // L2's "and rises" headroom: while blocked, float a touch higher so
            // the lip line leaves the skater room in frame. L3: eased both ways.
            const liftT = blocked ? Math.min(LIFT_MAX, LIFT_K * (1 - s / d)) : 0
            const dl = liftT - lift
            const maxStep = LIFT_RATE * dt
            lift += Math.max(-maxStep, Math.min(maxStep, dl))
            if (lift > 0.001) pos.y += lift
            // L1 — the law, after everything (this is the line grindcamcheck
            // kills to prove it can fail; the walkback above alone leaves the
            // post-lerp/shake path unguarded).
            const g = parkHeight(pos.x, pos.z) + CAM_MARGIN
            if (pos.y < g) pos.y = g
            return { blocked, s, d, lift }
        },
        // Post-shake guard: the bail shake jitters the camera; the body's
        // clearance outranks the effect. (Shake ≤0.25 m usually stays inside
        // the margin, but the law is the law.)
        clamp(pos) {
            const g = parkHeight(pos.x, pos.z) + CAM_MARGIN
            if (pos.y < g) pos.y = g
            // L4: and over any rail axis it still touches — push up, never
            // sideways (a lateral pop would read as a camera hitch).
            const h = railProximity(pos.x, pos.y, pos.z)
            if (h.d < CAM_RAIL_R && pos.y < h.y + CAM_RAIL_R) pos.y = h.y + CAM_RAIL_R
        },
        debug() { return { lift } },
    }
}
