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
//   L1 NEVAR UNDER — after the rig runs, camera.y ≥ parkHeight(x,z) +
//      CAM_FLOOR_MARGIN on EVERY tick, in every mode (chase/action/replay/
//      orbit/attract), after shake, in every feature (bowl, halfpipe, trench,
//      secret, deck, roof). Placement keeps the wider CAM_MARGIN so the bail
//      shake has a budget (#4369 item 4): vertical jitter survives landing
//      instead of dying at the clamp, and only the keep-off strip below
//      CAM_MARGIN is the body's hard floor.
//   L2 SLIDE + RISE — when the ideal pose sits in geometry, the camera places
//      just before the block along the skater→ideal line (slide closer) and at
//      least MARGIN above the highest ground it crosses (rise) — the skater
//      stays framed above the lip line, looking down into the transition.
//   L2b DEPTH-KEYED FRAMING (#4369 item 2) — while pinned, the eased lift's
//      ceiling rises with the pit the skater is IN: cap = LIFT_MAX plus
//      LIFT_DEPTH_K per metre of rim above the skater body, hard-capped at
//      LIFT_DEPTH_MAX. In the 5 m east bowl that lifts the shot off lip-height
//      toward THPS' crane framing; on flat ground (depth 0) it is exactly the
//      old 0.5 m fix, not a crane.
//   L3 NO SNAPS — the lift eases (never appears in one tick from clear);
//      eases back out at the same rate. Smoothed candidates enter, so a hard
//      camCut lands on an already-resolved pose, never below ground.
//   L4 RAILS ARE SOLID (#4343) — the height field alone let the body pass
//      ~0.22 m over the deckedge coping on the witness line (bar radius 0.055,
//      near plane 0.1, shake 0.25 → the bar stabs the frame). Every RAILS
//      segment is a keep-off cylinder of CAM_RAIL_R around its axis: the slide
//      walk treats a rail like ground (stop before entry), and clamp() pushes
//      the body vertically over the nearest axis — same idiom as L1.
//   L5 EASED PIN (#4369 item 3) — the slide distance does not snap: the pin
//      travels the skater→ideal line at PIN_RATE m/s both ways, so a free-cam
//      sweep past a rim reads as a smooth pull-in/let-out, not radial jitter
//      at the seam. A pose change bigger than CAM_PIN_SNAP (a camCut, a mode
//      switch) resets the pin instantly — the Tony Hawk cut grammar survives;
//      everything between cuts is eased. When pinned, the lens also opens by
//      FOV_PIN degrees × the pinch (1 − pin/d, #4369 item 6): THPS widens at
//      the pin so the skater keeps their size in frame at close quarters.
//   L7 PROPS ARE SOLID (#9001) — the rig collided with the ground and the rails
//      and NOTHING else, so the chase camera sat INSIDE the street line's own
//      lampposts and the post stood between lens and skater mid-roll. Every
//      dressing prop's footprint (ambience.js PROP_COLLIDERS — the same kit
//      placements art.js renders) is a keep-off column the sight-line walk reads
//      like a rail (L4): a prop on the line stops the camera before it, eased by
//      the L5 pin like every other block. Placement-only by design — clamp() and
//      the landing ring stay rail-exclusive: a vertical push along a vertical
//      axis widens no radial distance, and rising over a palm's top would be a
//      crane shot L3's grammar forbids. The eased pin may cross a thin prop's
//      column transiently (no-snap spent on a smooth slide-around, not a hitch);
//      the settled body never sits inside a prop itself (grindcamcheck's
//      witness; the padded keep-off can be grazed by at most its own slack at
//      the CAM_MIN_D strip edge — a wide prop nearer than CAM_MIN_D to the
//      skater, where the rig's own minimum distance outranks the margin).
//   L8 THE BAND IS SOLID (#9054) — the street wall's face was surrounds
//      geometry in NO refusal set, so a ride that steers into the band (the
//      line's own direction of travel) left the chase camera INSIDE the
//      dressing cluster: shopfront face eating the frame, a road lamp
//      bisecting it, the skater a sliver behind the wall's edge. The band's
//      face (ambience.js BAND_COLLIDERS — shopfront slabs + the road lamps
//      and curb kit standing on it) is read by the sight-line walk exactly
//      the way L4 reads rails and L7 reads props: a face on the line stops
//      the camera before it, eased by the L5 pin like every other block; the
//      settled body never sits inside the face (grindcamcheck's band-hug
//      witness). Placement-only by design, like L7 — clamp() and the landing
//      ring stay rail-exclusive; ground law, rail keep-off and the prop fence
//      are untouched.
//   L9 THE MAP EDGE IS SOLID (#9078) — the recorded east and lot heads lost the
//      skater to the game's OWN backdrop: the chase camera seated inside the
//      map-edge haze bank (the mist wall at r 66-68, art.js's haze mesh — its
//      texture at point-blank is the "dark angled plane" and the "pale slab"
//      of the sheets) and inside a FAR_MASS box (the lot's untextured pale
//      face, the far-city mass the lot's ground pours through). Neither was in
//      ANY refusal set. The surrounds are now a map-edge keep-in read by the
//      sight-line walk exactly like L4/L7/L8: the haze bank is a cylindrical
//      shell (the cone the paint stands), the rings (SKYLINE/FAR_RING/FAR_MASS,
//      ambience's MASS_BOXES — the boxes art.js stands) oriented-box
//      penetrations; a surround on the line stops the camera before it, eased
//      by the L5 pin like every other block. The cap walks the line with the
//      surround terms ALONE and caps the pin's target even when the endpoint
//      is clear — the lot head's skater rode INSIDE a mass while the ideal
//      lens sat outside it, and endpoint-only blocking eased the body out
//      through the face over ~55 ticks of pale wall. A skater already inside
//      a surround pins at CAM_MIN_D: the body keeps the skater's side of every
//      face (a FrontSide surround culls from inside — the lens sees what the
//      skater sees). Placement-only by design — ground law, rail keep-off and
//      the prop fence are untouched.
//   L10 THE CROWD IS SOLID TO THE CAMERA (#9078) — the point-blank standee
//      graze (east frames 9-10: a draw-only figure's body at frame width as
//      the camera passes through it). The figures stay draw-only by law (#8891
//      — the sim never imports ambience); the rig reads the SAME figure table
//      at the SAME world clock stepLife drives the meshes with (crowdKeepOff)
//      as keep-off columns: a figure on the sight line stops the camera before
//      it, eased by the L5 pin, and the SC cap keeps the body out of the
//      columns entirely — the cap fires whenever the body would land inside
//      one, so no separate push-out exists (dead code is harness bloat).
//      Camera-side only — the sim never sees the crowd, and the crowd never
//      sees the rig.
//   L11 THE FOREGROUND FADES (#10454) — Jon's live-site law: "Anything between
//      lens and rider fades out or the camera moves; the rider is never hidden
//      for more than a moment." The solid-body laws move the camera; #9354's
//      seat verdict scoped the mid-line cap to the band-kit class (the broad
//      cap pulled the park lens in), so plaza line-kit props with a CLEAR
//      endpoint — bus stop, palm, sign, lamp — were MEASURED between lens and
//      rider on the judged runs (flat 56 ticks / longest 0.20 s, line 16 /
//      0.22 s, repro at head a2b927b). The law's other half is the other
//      mechanism Jon named: the camera stays put and anything whose DRAWN
//      volume pierces the rider corridor (lens → board/waist/head) fades out —
//      corridorHits() picks the columns, makeFadeState() eases them, and the
//      opaque window is bounded at FADE_WINDOW_MAX ticks: a moment.
// Pure module: Node + browser, zero randomness. Its one dependency is the
// truth: park.js (the ridden surface) and sim.js's G (the parabola land()
// rides). camPose() is the SOLE pose source — index.jsx renders it,
// grindcamcheck proves it; a second copy of the math would prove nothing.

import { parkHeight, RAILS } from './park.js'
import { PROP_COLLIDERS, BAND_KIT_COLLIDERS, BAND_COLLIDERS, HAZE_BANK, MASS_BOXES, crowdKeepOff, CROWD_R, CROWD_H } from './ambience.js' // #9001 L7 — the kit placements ARE the colliders (single source: painted == dodged); #9054 L8 — the street wall's face; #9078 L9/L10 — the map-edge surrounds and the crowd's columns; #9354 rework — BAND_KIT_COLLIDERS, the band kit's occluding columns as their own set (the mid-line cap's whole world)
import { G } from './sim.js'

export const CAM_MARGIN = 0.9      // m of clear air placement keeps above any surface
export const SHAKE_KEEP = 0.25     // #4369 L1: full vertical bail-shake budget (camShake ≤1 × 0.5 axis × ±0.5)
export const CAM_FLOOR_MARGIN = CAM_MARGIN - SHAKE_KEEP  // the hard floor enforced after shake
export const CAM_MIN_D = 1.7       // never closer to the skater than this (the rig's own volume)
export const CAM_RAIL_R = 0.45     // L4: m of clearance the body keeps from any rail axis (bar 0.055 + near 0.1 + shake 0.25 + slack)
const LIFT_K = 1.6                 // blocked-share → extra look-down lift
export const LIFT_MAX = 0.5        // the flat-ground lift ceiling (m) — more than this is a crane shot, not a fix
export const LIFT_DEPTH_K = 0.28   // L2b: extra ceiling per metre of rim above the skater body
export const LIFT_DEPTH_MAX = 1.5  // L2b: hard cap of the depth-keyed framing (deep bowl ≈ 4 m of rim)
export const LIFT_RATE = 3.0       // L3: metres per second the lift may gain or give (grindcamcheck re-derives the no-snap bound from it)
export const PIN_RATE = 4.5        // L5: metres per second the pin may travel along the line
export const CAM_PIN_SNAP = 2.0    // L5: a bigger pose jump is a CUT — reset the pin, don't chase it
export const FOV_PIN = 12          // #4369 item 6: degrees of lens the pin buys at full pinch
export const CAM_MASS_SLACK = 0.35 // L9: m of clear air the body keeps off a surround's faces
export const CAM_CROWD_SLACK = 0.3 // L10: and off a figure's column (shoulders + stride + slack)
const CROWD_DT = 1 / 60            // the fixed-timestep law: the crowd clock is tick × DT world seconds
const SAMPLES = 12                 // ground samples along the skater→camera line

// #3941 slice 138 — THE RIDE LOOKS ITS SPEED. THPS/SSX sell velocity the moment
// you get any: bomb the plaza and the whole frame opens up — the lens widens, the
// dolly backs off — so the ground streaks past the skater who stayed still in
// frame. Grind City read speed on the RAIL (slice 137: sparks + clang scale at the
// bite) but a flat bombing run looked identical to a crawl. This is the honest
// whole-ride counterpart: `rideJuice` maps the board's LIVE committed speed to
// 0..1, and BOTH tells read it — the dolly in camPose (RIDE_BACK/RIDE_LEAD) and
// the lens at the render (FOV_RIDE). It is a GAUGE, not a gift: it consumes
// nothing and grants no m/s (the manual rung stays the only exit kick); the rig
// only reflects a speed the physics already had. RIDE_FAST saturates below MAXV
// (11.5) so the whole playable span varies rather than pinning at the ceiling.
export const RIDE_FAST = 11.5      // m/s — the speed the ride tell saturates at (below MAXV; #8520: 8.5 → 11.5 — the gauge must saturate above the new cruise band (~10) and below MAXV 14, or the ride stops reading its own speed)
export const rideJuice = (speed) => Math.max(0, Math.min(1, speed / RIDE_FAST))
export const FOV_RIDE = 9          // degrees the lens opens at full juice (the frame breathes)
export const RIDE_BACK = 1.6       // m the dolly backs off at full juice
export const RIDE_LEAD = 0.8       // m the look leads out with the back-off (framing holds)

// L6 BANK (#3941 slice 116) — the chase lens rolls INTO the turn, closing
// slice 115's last honest gap ("the camera does not bank"). The bank is read
// off the SAME world-ticked carve lean the rig tips with (`visCarve`, art.js
// carveLean), so it is measured from the sim's OWN heading rate — the quantity
// the drag tax prices — needs no new input, and rides the ghost, replays,
// banked lines and attract lines by construction. Pure orientation: it touches
// neither camPose() nor place()/clamp(), so L1–L5 hold verbatim. Ground-gate
// inherited: visCarve tips out off-ground, so the horizon is level in the air.
export const CAM_BANK_GAIN = 0.8   // camera roll per rad of rig lean (full carve 0.20 → 0.16)
export const CAM_BANK_MAX = 0.16   // rad (~9°) — beyond this it reads as a corkscrew, not a carve
const CAM_BANK_DEAD = 1e-3         // below this the roll is exactly zero (clean exits)
// Which cams sell the bank: the riding cams. The crane tour and free-orbit own
// their own framing, so they never roll.
export const camBank = (lean, mode) => {
    if (mode !== 'chase' && mode !== 'action' && mode !== 'replay') return 0
    const r = (lean || 0) * CAM_BANK_GAIN
    const c = r > CAM_BANK_MAX ? CAM_BANK_MAX : r < -CAM_BANK_MAX ? -CAM_BANK_MAX : r
    return c > CAM_BANK_DEAD || c < -CAM_BANK_DEAD ? c : 0
}

/** Signed clearance of a camera position: ≥0 ⇔ the body is out of the park's
 *  keep-off floor (L1). Placement aims a further SHAKE_KEEP higher. */
export const camClearance = (x, y, z) => y - parkHeight(x, z) - CAM_FLOOR_MARGIN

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

/** L7 (#9001): signed clearance of a camera position from every dressing
 *  prop's keep-off column — ≥0 ⇔ the body is out of ALL of them (each column
 *  carries its kit footprint plus CAM_PROP_SLACK, ambience.js). The walk reads
 *  it the way L4 reads railProximity: a prop on the sight line blocks. */
export function propClearance(x, y, z) {
    let best = Infinity
    for (const c of PROP_COLLIDERS) {
        const ay = y < c.y0 ? c.y0 : y > c.y1 ? c.y1 : y
        const m = Math.hypot(x - c.x, y - ay, z - c.z) - c.r
        if (m < best) best = m
    }
    return best
}

/** #9354 rework — signed clearance of a camera position from the plaza BAND
 *  kit's OCCLUDING columns ALONE (BAND_KIT_COLLIDERS: the sign posts + the
 *  lamp, ambience.js) — ≥0 ⇔ the body is out of ALL of them. The cylinder
 *  measure is propClearance's own. This is the mid-line cap's whole world:
 *  the cap fades/swings only for the flat line's occluder class, so the
 *  park's airs — a block there is some OTHER kit's column, never one of
 *  these plaza band signs — keep their before framing (the seat's verdict
 *  on #9354: the broad prop+band cap had pulled the park leg's lens in to a
 *  close-up). The endpoint walk still reads the FULL propClearance; only the
 *  cap is scoped. */
export function bandKitClearance(x, y, z) {
    let best = Infinity
    for (const c of BAND_KIT_COLLIDERS) {
        const ay = y < c.y0 ? c.y0 : y > c.y1 ? c.y1 : y
        const m = Math.hypot(x - c.x, y - ay, z - c.z) - c.r
        if (m < best) best = m
    }
    return best
}

/** L8 (#9054): signed clearance of a camera position from the street band's
 *  face — ≥0 ⇔ the body is out of ALL of it (BAND_COLLIDERS: shopfront slabs
 *  in their own oriented frame + the road-lamp / curb-kit columns standing on
 *  the face, each padded by CAM_WALL_SLACK, ambience.js). The walk reads it
 *  the way L4 reads railProximity and L7 reads propClearance: a face on the
 *  sight line blocks. Slabs measure the oriented-box penetration (negative
 *  inside, the box's own depth), columns the cylinder like L7. */
export function bandClearance(x, y, z) {
    let best = Infinity
    for (const c of BAND_COLLIDERS) {
        let m
        if (c.slab) {
            const ca = Math.cos(c.rot), sa = Math.sin(c.rot)
            const dx = x - c.x, dz = z - c.z
            const u = dx * ca + dz * sa            // radial: the wall's own depth axis
            const v = -dx * sa + dz * ca           // tangential: the facade's width axis
            const du = Math.abs(u) - c.hx, dv = Math.abs(v) - c.hz
            if (y < c.y0 || y > c.y1) {
                const d2 = Math.hypot(Math.max(du, 0), Math.max(dv, 0))
                m = Math.hypot(d2, y < c.y0 ? c.y0 - y : y - c.y1)
            } else if (du <= 0 && dv <= 0) {
                m = -Math.min(-du, -dv)            // inside: the shallowest axis penetration
            } else {
                m = Math.hypot(Math.max(du, 0), Math.max(dv, 0))
            }
        } else {
            const ay = y < c.y0 ? c.y0 : y > c.y1 ? c.y1 : y
            m = Math.hypot(x - c.x, y - ay, z - c.z) - c.r
        }
        if (m < best) best = m
    }
    return best
}

/** L9 (#9078): signed clearance of a camera position from every map-edge
 *  surround — ≥0 ⇔ the body is out of ALL of them. The haze bank is the
 *  cylindrical mist wall the paint stands (HAZE_BANK, ambience): a cone shell
 *  from rBottom at y0 to rTop at y1, measured radially inside its height band.
 *  The far-city rings are oriented boxes in their painted polar frame (MASS_BOXES
 *  — SKYLINE/FAR_RING/FAR_MASS), measured the way L8 measures its slabs:
 *  penetration negative inside, the box's own shallower axis outside. Polar
 *  pre-filters keep the 104 boxes off the hot path (a sample only ever tests
 *  the boxes whose ring it could plausibly stand in). */
export function massClearance(x, y, z) {
    let best = Infinity
    const r = Math.hypot(x, z)
    if (y > HAZE_BANK.y0 - CAM_MASS_SLACK && y < HAZE_BANK.y1 + CAM_MASS_SLACK) {
        const k = Math.min(1, Math.max(0, (y - HAZE_BANK.y0) / (HAZE_BANK.y1 - HAZE_BANK.y0)))
        const rc = HAZE_BANK.rBottom + (HAZE_BANK.rTop - HAZE_BANK.rBottom) * k
        best = Math.min(best, Math.abs(r - rc) - CAM_MASS_SLACK)
    }
    for (const c of MASS_BOXES) {
        const rc = Math.hypot(c.x, c.z)
        // radial pre-filter (provably safe: a hit needs |u| ≤ hx, and
        // u = r·cos(da) − rc, so |r − rc| ≤ hx + hz inside the box's reach)
        if (Math.abs(r - rc) > c.hx + c.hz + CAM_MASS_SLACK) continue
        const ca = Math.cos(c.rot), sa = Math.sin(c.rot)
        const dx = x - c.x, dz = z - c.z
        const u = dx * ca + dz * sa            // radial: the box's own depth axis
        const v = -dx * sa + dz * ca           // tangential: the box's width axis
        const du = Math.abs(u) - c.hx, dv = Math.abs(v) - c.hz
        let m
        if (y < c.y0 || y > c.y1) {
            const d2 = Math.hypot(Math.max(du, 0), Math.max(dv, 0))
            m = Math.hypot(d2, y < c.y0 ? c.y0 - y : y - c.y1)
        } else if (du <= 0 && dv <= 0) {
            m = -Math.min(-du, -dv)            // inside: the shallowest axis penetration
        } else {
            m = Math.hypot(Math.max(du, 0), Math.max(dv, 0))
        }
        if (m < best) best = m
    }
    return best
}

/** L10 (#9078): signed clearance of a camera position from every figure's
 *  keep-off column at one world-second clock — ≥0 ⇔ out of ALL of them. The
 *  columns are the figure table's own bodies (crowdKeepOff — the SAME poses
 *  stepLife drives the meshes with), each a cylinder CROWD_R off its feet
 *  height plus CAM_CROWD_SLACK. Camera-side only: the sim never imports the
 *  crowd, and the crowd never sees the rig. */
export function crowdClearance(x, y, z, crowd) {
    let best = Infinity
    for (const c of crowd) {
        if (Math.abs(x - c.x) > 3 || Math.abs(z - c.z) > 3) continue
        const ay = y < c.y + 0.2 ? c.y + 0.2 : y > c.y + CROWD_H ? c.y + CROWD_H : y
        const m = Math.hypot(x - c.x, y - ay, z - c.z) - (CROWD_R + CAM_CROWD_SLACK)
        if (m < best) best = m
    }
    return best
}

/** L5/FOV: how hard the rig is pinning its line (0 = free, 1 = at CAM_MIN_D).
 *  The lens widens by FOV_PIN × this — single-sourced so the render and the
 *  proof read the same number. */
export const camPinch = (ev) => (ev && ev.d > CAM_MIN_D ? Math.min(1, Math.max(0, 1 - ev.s / ev.d)) : 0)

// ── #10454 L11 — THE FOREGROUND FADES: the corridor math and the fade state ──
// The rider is a volume, not a point: the corridor is the lens → three anchors
// (board, the rig's own waist at +0.9, head) and a column "hits" when any
// anchor segment pierces its DRAWN cylinder. FADE_PROPS (ambience.js) carries
// the drawn dims with no keep-off slack — the padding is the body's budget,
// not the occlusion test's (#9354's measured false positive).
export const FADE_ANCHORS = [0.05, 0.9, 1.6] // m above the deck: board, waist (the rig's skater point), head — camPose looks at +0.7 and rider.js scales the rig past 1.6; a generous head over-fades, the safe direction
export const FADE_OUT_RATE = 9      // opacity/s toward 0 — the "moment": FADE_MID is crossed in ~55 ms
export const FADE_IN_RATE = 2.2     // opacity/s back to 1 — the exit never pops (L3's grammar)
export const FADE_EXIT_DWELL = 6    // clear ticks before an un-fade starts — corridor-edge flicker stays faded
export const FADE_MID = 0.5         // the "hidden" threshold the law's window measures
export const FADE_WINDOW_MAX = 8    // ticks — the moment's bound; grindcamcheck's L11 row asserts it

/** Exact segment-vs-vertical-cylinder pierce: the horizontal 2D segment meets
 *  the circle on a t-interval, y(t) is linear, and the segment pierces the
 *  volume iff the two intervals overlap. */
export function segHitsColumn(p0, p1, c) {
    const dx = p1.x - p0.x, dz = p1.z - p0.z
    const fx = p0.x - c.x, fz = p0.z - c.z
    const a = dx * dx + dz * dz
    let ta = 0, tb = 1
    if (a < 1e-12) {
        if (fx * fx + fz * fz > c.r * c.r) return false
    } else {
        const bq = 2 * (fx * dx + fz * dz)
        const cq = fx * fx + fz * fz - c.r * c.r
        const disc = bq * bq - 4 * a * cq
        if (disc < 0) return false
        const sq = Math.sqrt(disc)
        const t1 = (-bq - sq) / (2 * a), t2 = (-bq + sq) / (2 * a)
        ta = Math.max(0, Math.min(t1, t2))
        tb = Math.min(1, Math.max(t1, t2))
        if (ta > tb) return false
    }
    const ya = p0.y + (p1.y - p0.y) * ta, yb = p0.y + (p1.y - p0.y) * tb
    return Math.max(ya, yb) >= c.y0 && Math.min(ya, yb) <= c.y1
}

/** Which columns does the lens→rider corridor meet? `deck` is the board's own
 *  point; the anchors rise FADE_ANCHORS above it. Returns column indices. */
export function corridorHits(lens, deck, cols) {
    const hits = []
    for (let i = 0; i < cols.length; i++) {
        const c = cols[i]
        for (let a = 0; a < FADE_ANCHORS.length; a++) {
            if (segHitsColumn(lens, { x: deck.x, y: deck.y + FADE_ANCHORS[a], z: deck.z }, c)) { hits.push(i); break }
        }
    }
    return hits
}

/** Per-column fade state — pure, so the check steps it on the judged runs' own
 *  ticks and index.jsx applies the same numbers to the drawn kit. Opacity eases
 *  toward 0 while a column is on the corridor and back toward 1 after
 *  FADE_EXIT_DWELL clear ticks (edge flicker never chatters). step() answers
 *  the count of columns that are BOTH on the corridor and still opaque
 *  (> FADE_MID) — the law's "hidden" set, the number the window bound reads. */
export function makeFadeState(n) {
    const opac = new Float64Array(n).fill(1)
    const clear = new Int32Array(n)
    return {
        opac,
        /** Hard-cut reset (#7780's residue law): every column stands opaque
         *  again, dwell counters zeroed — a run's transits never bleed into
         *  the next drop-in's first frames. */
        reset() { opac.fill(1); clear.fill(0) },
        step(hits, dt) {
            const hit = new Uint8Array(n)
            for (const i of hits) hit[i] = 1
            let opaque = 0
            for (let i = 0; i < n; i++) {
                if (hit[i]) {
                    clear[i] = 0
                    opac[i] = Math.max(0, opac[i] - FADE_OUT_RATE * dt)
                } else {
                    clear[i]++
                    if (clear[i] >= FADE_EXIT_DWELL) opac[i] = Math.min(1, opac[i] + FADE_IN_RATE * dt)
                }
                if (hit[i] && opac[i] > FADE_MID) opaque++
            }
            return opaque
        },
    }
}

/**
 * #10634 — PLAZA READ tunables: how far the open-ground chase lens closes in.
 * The street back-off (5.2 + ride tell) was sized for the wall ring; out in the
 * wide plaza the same pose left the rider at the BOTTOM of the #9340 reference
 * band (15–25% of frame height; the bomb pose read ~13%). The PULL closes the
 * gap where the ground is open and leaves it exactly alone where the walls are;
 * the RISE (#10657 critic round) lifts the lens over the plaza crowd the closer
 * pose passes — see the term below.
 */
export const PLAZA_PULL = 0.8   // metres off the back-off at full openness
export const PLAZA_RISE = 0.75  // metres the lens LIFTS at full openness + full juice (the gauge rides SQUARED — see the PLAZA READ block)
export const PLAZA_OPEN = 2.5   // band clearance (m) where the pull starts
export const PLAZA_FULL = 7     // band clearance (m) where the pull is full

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
    let back = mode === 'action' ? 1.9 : mode === 'replay' ? 3.4 : o && o.attract ? 7.2 : 5.2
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
    // #3941 slice 138 — THE RIDE LOOKS ITS SPEED: the CRUISE cams read the board's
    // LIVE speed and open the frame as you bomb — dolly backs, look leads out — so
    // the plaza streams past while the skater keeps their size. The close trick cam
    // (action) and the review cam (replay) keep their fixed framing: this tell sells
    // the run, not the grab. Honest gauge: reads committed speed, feeds none back.
    if (mode === 'chase') {
        const rj = rideJuice(st.speed)
        back += RIDE_BACK * rj
        lead += RIDE_LEAD * rj
    }
    // #10634 — PLAZA READ: the chase lens closes in on OPEN ground, so the rider
    // keeps their size while the wide plaza streams past (the street back-off was
    // sized for the wall ring; in the plaza it read the rider small). The pull
    // keys on the PRE-PULL ideal's band clearance — one honest evaluation, no
    // feedback: inside the street band the term is exactly 0 (the #9054 L8 hug
    // seats keep their proven pose), in the open it is full. Position-only, so
    // the dolly still drives with speed (#3941 s138 L3 measures at a fixed spot,
    // where the term cancels), and attract keeps its tour pose.
    // The RISE is the #10657 critic round's half: the first cut pulled alone and
    // the seat saw the closer lens pass nose-to-nose with the plaza crowd — a
    // bystander loomed over half the frame and ate the line ahead. The lift seats
    // the lens ABOVE the pass-by figures (the near figure measures farther than
    // the before lens' did) and the look rides up with it, so the framing holds
    // (the horizon stays in frame — a bare lift would pitch past it). The rise
    // rides the SAME gauge as the back-off, SQUARED: the #4343 L4 crawl witness
    // pins in the rail tube with ~1 cm of margin, and a linear lift at crawl
    // (≈1.7 cm) slid the ideal pose out of the tube and the witness died; the
    // square is ≈0.001 at crawl (the lens stays at rail height to the millimetre)
    // and ≈0.65 at the plaza cruise the #10657 seat actually rode (6–9 m/s),
    // where it seats the lens at the analyzed clearance height. The rider keeps
    // the size the pull bought.
    let plazaLift = 0
    if (mode === 'chase' && !(o && o.attract)) {
        const open = Math.min(1, Math.max(0, (bandClearance(st.x - fx * back, st.y + high, st.z - fz * back) - PLAZA_OPEN) / (PLAZA_FULL - PLAZA_OPEN)))
        back -= PLAZA_PULL * open
        const rj = rideJuice(st.speed)
        plazaLift = PLAZA_RISE * open * rj * rj
        high += plazaLift
    }
    const sx = -fz, sz = fx   // stage right of the board
    const pos = { x: st.x - fx * back + sx * side, y: st.y + high, z: st.z - fz * back + sz * side }
    const look = { x: st.x + fx * lead + sx * side * 0.45, y: st.y + (mode === 'action' ? 0.55 : 0.7) + plazaLift, z: st.z + fz * lead + sz * side * 0.45 }
    if (landB > 0) {
        look.x += (landX - look.x) * landB
        look.y += (landY - look.y) * landB
        look.z += (landZ - look.z) * landB
    }
    return { pos, look }
}

export function makeCamRig() {
    let lift = 0
    let pin = null   // L5: this rig's current slide distance along the line
    let lastD = 0

    return {
        // Mutate `pos` (this frame's smoothed camera candidate, world space) so it
        // obeys L1–L5 against the skater at `sk`. Returns evidence of the pass:
        // { blocked, s (the pin actually placed at), d, lift, depth, cap (the
        // mid-line cap the target may not exceed — #9354: what the check's L5
        // model reads back) }.
        // No frame-rate assumption: dt is this tick's world dt (seconds).
        // `tick` is the sim's own tick (#9078 L10): the crowd clock the figure
        // table is read at, the same world seconds stepLife drives the meshes
        // with — default 0 keeps the old call shape honest (no crowd column).
        place(pos, sk, dt, tick = 0) {
            const dx = pos.x - sk.x, dy = pos.y - sk.y, dz = pos.z - sk.z
            const d = Math.hypot(dx, dy, dz)
            let s = d, blocked = false, depth = 0, midCap = d, capCut = false
            if (d > CAM_MIN_D) {
                const ux = dx / d, uy = dy / d, uz = dz / d
                const groundAt = (t) => parkHeight(sk.x + ux * t, sk.z + uz * t)
                // L9 (#9078): the surrounds are read ONCE per call — the clock
                // does not move inside one frame, and 50 figure poses per
                // sight-line sample would be the harness's idea of cheap.
                const crowd = crowdKeepOff((tick || 0) * CROWD_DT)
                // L4: a rail on the sight line is as hard as the ground it crosses.
                // L7 (#9001): and so is a dressing prop — the post that hid the
                // skater mid-roll is a block the walk stops before, like a rail.
                // L8 (#9054): and so is the street band's face — the shopfront
                // wall, the road lamps and the curb kit on it are what a band-hug
                // ride put between lens and skater; the walk stops before them.
                // L9/L10 (#9078): and so is a map-edge surround (the haze bank,
                // the far-city rings) or a figure's column — the backdrop and the
                // crowd the recorded heads put the lens inside are blocks now.
                const clear = (t) => sk.y + uy * t + 1e-9 >= groundAt(t) + CAM_MARGIN
                    && railProximity(sk.x + ux * t, sk.y + uy * t, sk.z + uz * t).d >= CAM_RAIL_R
                    && propClearance(sk.x + ux * t, sk.y + uy * t, sk.z + uz * t) >= 0
                    && bandClearance(sk.x + ux * t, sk.y + uy * t, sk.z + uz * t) >= 0
                    && massClearance(sk.x + ux * t, sk.y + uy * t, sk.z + uz * t) >= 0
                    && crowdClearance(sk.x + ux * t, sk.y + uy * t, sk.z + uz * t, crowd) >= 0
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
                }
                // L5: the pin eases toward wherever the line wants it (the walk
                // result while pinned, the full pose when free) instead of
                // snapping — the rim-seam jitter killer. A pose jump bigger than
                // CAM_PIN_SNAP is a cut: reset, don't chase.
                // L9/L10 cap (#9078): the surrounds and the crowd cap the TARGET
                // even when the endpoint is clear. The recorded lot head had the
                // skater INSIDE a far-city mass and the ideal lens OUTSIDE it:
                // endpoint-only blocking (`blocked = !clear(d)`) let the pin ease
                // the body out through the mass over ~55 ticks of pale wall — the
                // sheet's lot frame-01. The cap walks the same line with the SC
                // terms alone: the first block sets the farthest the target may
                // sit, and a skater already inside a surround pins at CAM_MIN_D —
                // the body stays on the skater's side of every face, which for a
                // FrontSide surround is the side that renders (from inside, the
                // mass culls and the lens sees what the skater sees).
                const clearSC = (t) => massClearance(sk.x + ux * t, sk.y + uy * t, sk.z + uz * t) >= 0
                    && crowdClearance(sk.x + ux * t, sk.y + uy * t, sk.z + uz * t, crowd) >= 0
                let sSC = d
                if (!clearSC(0)) sSC = CAM_MIN_D
                else {
                    const scStep = (d - CAM_MIN_D) / SAMPLES
                    let lastSC = CAM_MIN_D
                    let iSC = 1
                    for (; iSC <= SAMPLES; iSC++) {
                        const t = CAM_MIN_D + scStep * iSC
                        if (!clearSC(t)) break
                        lastSC = t
                    }
                    sSC = lastSC
                    if (iSC <= SAMPLES) {
                        let a = lastSC, b = CAM_MIN_D + scStep * iSC
                        for (let j = 0; j < 5; j++) {
                            const m = (a + b) / 2
                            if (clearSC(m)) a = m; else b = m
                        }
                        sSC = a
                    }
                }
                // #9354 mid-line cap — SCOPED to the flat line's occluder class
                // (#9354 rework, the seat's verdict). The band kit's sign post
                // capped the TARGET even when the endpoint was clear (frame-03's
                // geometry: the post stood BETWEEN lens and skater while the
                // ideal lens sat clear of it — the endpoint-only walk never ran,
                // so the refusal-set half alone could not move that frame). But
                // the first cut walked the FULL prop+band terms, and in the park
                // a NON-band-kit column mid-line pulled the lens in to a close-up
                // where the before framing was wide — the park leg went DOWN. So
                // the cap reads BAND_KIT_COLLIDERS ALONE (bandKitClearance): the
                // flat line's sign post still caps it, and the park's airs —
                // blocked by none of these plaza columns — keep their before
                // framing. The endpoint walk still reads the full propClearance +
                // bandClearance; only the cap is scoped. Ground and rails stay
                // OUT of it — ground mid-line is the rise's to lift over and
                // rails are the landing ring's to push over (an always-walk
                // re-fired `blocked` on ground rims and L2b died: the rise
                // already owns ground mid-segment).
                const clearPB = (t) => bandKitClearance(sk.x + ux * t, sk.y + uy * t, sk.z + uz * t) >= 0
                let sPB = d
                if (!clearPB(0)) sPB = CAM_MIN_D
                else {
                    const pbStep = (d - CAM_MIN_D) / SAMPLES
                    let lastPB = CAM_MIN_D
                    let iPB = 1
                    for (; iPB <= SAMPLES; iPB++) {
                        const t = CAM_MIN_D + pbStep * iPB
                        if (!clearPB(t)) break
                        lastPB = t
                    }
                    sPB = lastPB
                    if (iPB <= SAMPLES) {
                        let a = lastPB, b = CAM_MIN_D + pbStep * iPB
                        for (let j = 0; j < 5; j++) {
                            const m = (a + b) / 2
                            if (clearPB(m)) a = m; else b = m
                        }
                        sPB = a
                    }
                }
                // The cap the target may not exceed — what the check's L5 model
                // reads back (a capped pin against the bare endpoint reads as
                // frozen). min(sSC, sPB) ≤ s_walk whenever blocked (the walks
                // share the grid and clear() implies both terms), so the
                // blocked branch keeps its own target untouched. Named midCap:
                // the LIFT cap below owns the name `cap` at function scope.
                midCap = Math.min(sSC, sPB)
                const target = Math.min(blocked ? s : d, midCap)
                if (pin === null || Math.abs(d - lastD) > CAM_PIN_SNAP) pin = target
                else {
                    const step = PIN_RATE * dt
                    pin += Math.max(-step, Math.min(step, target - pin))
                }
                // #9872 (scout round 9) — THE PIN MAY NOT LAG PAST A CAP.
                // The L9/L10/#9354 caps keep the TARGET on the skater's side
                // of every crowd figure, surround and band-kit column, but the
                // eased PIN trails it: a turn or a pass drops the cap faster
                // than PIN_RATE follows down, and the pin transits the column
                // band — the body seated INSIDE the standee's keep-off, the
                // figure point-blank filling the frame (the recorded occlusion;
                // the symmetric and the asymmetric rate attempts both only
                // SHORTENED this transit — scout round 9 measured the revert).
                // The cap becomes a hard boundary for the pin too: past midCap
                // it is CUT to midCap in one tick (the L5 cut grammar, cap
                // edition) — the camera never crosses a figure, it jumps to the
                // rider's side. The cut is reported as `capCut` so the L5
                // jitter witness exempts it the way it exempts a CAM_PIN_SNAP
                // pose jump. midCap = d (no column on the line) ⇒ the clamp is
                // inert: a pin past d with no column is the existing turn-back
                // hold (the placement branch ignores it), not an occlusion, and
                // stays untouched.
                if (midCap < d - 1e-9 && pin > midCap) { pin = midCap; capCut = true }
                if (pin < d) {
                    pos.x = sk.x + ux * pin
                    pos.y = sk.y + uy * pin
                    pos.z = sk.z + uz * pin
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
                // L2b: how deep a pit is the skater in? (rim height above the
                // body — the same floor the rise cleared, measured at the skater)
                depth = Math.max(0, floor - sk.y)
                lastD = d
            } else {
                pin = null; lastD = d
            }
            // L2's "and rises" headroom: while pinned, float higher so the lip
            // line leaves the skater room in frame — and in a pit, room scales
            // with the pit (L2b). L3: eased both ways.
            const cap = blocked ? Math.min(LIFT_MAX + LIFT_DEPTH_K * depth, LIFT_DEPTH_MAX) : LIFT_MAX
            const liftT = blocked ? Math.min(cap, LIFT_K * (1 - s / d)) : 0
            const dl = liftT - lift
            const maxStep = LIFT_RATE * dt
            lift += Math.max(-maxStep, Math.min(maxStep, dl))
            if (lift > 0.001) pos.y += lift
            // L1 — placement's own floor, after everything but before the
            // caller's shake (post-shake the keep-off floor is CAM_FLOOR_MARGIN,
            // clamp() is the last word).
            const g = parkHeight(pos.x, pos.z) + CAM_MARGIN
            if (pos.y < g) pos.y = g
            // L4 at the landing (#8793): the ring is resolved HERE, not deferred
            // to the clamp. #4369 item 7's law is "rails are resolved by
            // placement, not by clamping" — but the rise, the lift and the pin's
            // ease can leave the body a hair inside an upstream rail's keep-off
            // after the walk placed it (the East's descent chains sit the chase
            // cam exactly over the chain's own roofline: 0.001–0.13 m short of
            // CAM_RAIL_R on the spur ride, and the whole sight line crosses the
            // spur's descent at the bowl-rim entry). The clamp eating that every
            // tick is the hitch-cam the law forbids — so the law's own number is
            // applied where the body lands: push up over any rail axis it still
            // touches, every axis in the column (a dense chain stacks rings the
            // single push would not clear), never sideways. clamp() keeps the
            // same push as the post-shake last word — the rendered frame is
            // unchanged where the clamp already topped up; only the clamp's
            // workload (and the hitch) goes away.
            for (let pass = 0; pass < 4; pass++) {
                const h = railProximity(pos.x, pos.y, pos.z)
                if (h.d >= CAM_RAIL_R || pos.y >= h.y + CAM_RAIL_R) break
                pos.y = h.y + CAM_RAIL_R
            }
            s = Math.min(pin === null ? d : pin, d)
            return { blocked, s, d, lift, depth, cap: midCap, capCut }
        },
        // Post-shake guard: the bail shake jitters the camera; the body's
        // keep-off floor outranks the effect — but only the strip below
        // CAM_MARGIN: SHAKE_KEEP of vertical jitter survives the landing
        // (#4369 item 4), so a bail shot still shakes.
        clamp(pos) {
            const g = parkHeight(pos.x, pos.z) + CAM_FLOOR_MARGIN
            if (pos.y < g) pos.y = g
            // L4: and over any rail axis it still touches — push up, never
            // sideways (a lateral pop would read as a camera hitch).
            const h = railProximity(pos.x, pos.y, pos.z)
            if (h.d < CAM_RAIL_R && pos.y < h.y + CAM_RAIL_R) pos.y = h.y + CAM_RAIL_R
        },
        debug() { return { lift, pin } },
        // #7780 — the harness reset drops the lens in clean: pin/lift/lastD
        // carry attract-era residue, and a held draw (worldDt84 = 0) freezes
        // the lift ease at whatever the attract left behind — the recorded
        // camera would inherit the attract's framing, not the route's.
        reset() { lift = 0; pin = null; lastD = 0 },
    }
}
