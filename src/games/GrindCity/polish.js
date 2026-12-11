// GRIND CITY — the steel remembers this run. #3941 slice 172: SSX and THPS
// rails brighten where boards have ground them; slice 170 gave the concrete
// its memory (wear.js), this gives the steel its own. Every grind paints a
// polished strip along the rail the board rides — session-only, run-mode
// only, wiped by the same new line that wipes the concrete. Pure module:
// Node + browser, zero dependencies, zero randomness, no three.
//
// The laws live HERE, not in the sim or the cabinet: the sim keeps owning the
// world (no polish byte in sim.js — RUN_V stays 12), the cabinet only feeds
// this module the tick's fresh events plus the board state (`rail`, the sim's
// OWN latch index sim.grind.ri; beside it `stallRail`, the sim's OWN hold
// index sim.stall.ri — #3941 slice 173; and beside that `struggle`, the sim's
// OWN live danger tell sim.tell while a stall is held — #3941 slice 175), and
// blits the result. The strips
// themselves (art.buildPolishLayers) hug each cylinder's surface — painted ==
// ridden, the #638 lesson one layer up, on the steel this time.
//
// State: one Float32Array of alpha per RAILS entry, a ring per POLISH_SEG of
// rail length, plus the line anchor (last grind rail + ring) so a line paints
// as SEGMENTS — no gaps at speed, and never a line between disconnected
// states (grind:end disarms; a stale anchor on ANOTHER rail can't jump).

import { RAILS, railLen, railClosest } from './park.js'

export const POLISH_LIFT = 0.004   // the strip floats just above the steel (single source: art.js)
export const POLISH_SAT = 0.9      // alpha saturates below white — polished steel still reads as steel
export const POLISH_A = 0.20       // alpha per pass; a line ground ~5 times reads as a mirror
// #3941 slice 200 — THE STEEL WEARS THE SKY: the finish law. Slice 172's strip
// was the park's last UNLIT alpha mesh — a flat cool-white decal laid over the
// rail. The rail itself is lit brushed steel (art.js railMat: roughness 0.32,
// metalness 0.85) riding slice 196's sky IBL, so a decal on top read as paint,
// not polish. Real ground steel is a MIRROR: smoother and brighter than the
// brushed base. These two single-source that finish — strictly smoother
// (roughness < the rail's 0.32) and more metallic (metalness > the rail's
// 0.85) — so a polished band reflects the dusk sky instead of carrying a
// sticker. art.js imports them; grindcheck proves the mirror-outranks-brushed
// relation against the rail's own numbers. Pure numbers, no three.
export const POLISH_ROUGHNESS = 0.12   // a mirror over the rail's brushed 0.32
export const POLISH_METALNESS = 0.95   // brighter metal over the rail's 0.85
// #3941 slice 201 — THE SHINE IS EARNED: the tint gradient. Slice 200 lit
// the strip as a mirror, but its vertex RGB was a CONSTANT mirror tint at
// every depth — the earned part was only the alpha ramp, so a freshly
// latched strip already reflected full mirror brightness. The shine was
// switched on, not earned. These two single-source the gradient: a ring's
// tint climbs from GROUND STEEL (what unridden steel reads as) toward
// MIRROR as the ring's own composite alpha climbs 0 → POLISH_SAT. With the
// finish's metalness 0.95 the vertex RGB tints the sky the mirror reflects
// (F0), so grading RGB grades the mirror's brightness — physically honest:
// the shine is earned at EVERY depth, not just the ~5-pass mirror payoff.
// art.js composites through polishTint(); the alpha laws are untouched —
// same v, same cap, same dissolve. Pure numbers, no three.
export const POLISH_TINT_RAW = [0.82, 0.85, 0.90]     // ground steel — a freshly latched strip
export const POLISH_TINT_MIRROR = [0.92, 0.95, 1.0]   // the earned end — slice 200's mirror albedo, moved here with its gradient
export function polishTint(v) {
    const t = Math.min(1, Math.max(0, v / POLISH_SAT))
    return [
        POLISH_TINT_RAW[0] + (POLISH_TINT_MIRROR[0] - POLISH_TINT_RAW[0]) * t,
        POLISH_TINT_RAW[1] + (POLISH_TINT_MIRROR[1] - POLISH_TINT_RAW[1]) * t,
        POLISH_TINT_RAW[2] + (POLISH_TINT_MIRROR[2] - POLISH_TINT_RAW[2]) * t,
    ]
}
// #3941 slice 174 — THE STROKE IS ONE LINE: the decimeter. 0.25 m cells held
// their tip still at the park's fastest stride (RUN_V 12 × dt 1/60 = 0.2 m —
// smaller than a cell, so some ticks advanced no ring) and ramped every wear
// boundary across a quarter metre. At 0.1 m the ring under the board advances
// exactly 2 per tick at that stride: the tip tracks the board every tick, wear
// edges are hairlines, and a stall's freeze mark is a decimetre dot, not a
// quarter-metre band (slice 173's own gap sharpened). The mesh budget stays
// trivial: 281 rings × 5 arc points on the longest rail.
export const POLISH_SEG = 0.1      // one polish ring per 0.1 m of rail

// #3941 slice 175 — THE FREEZE REMEMBERS THE FIGHT: alpha per tick at full
// tell. A held stall deepens its own dot with its own live danger read (the
// sim's s.tell, fed as `struggle`, 0..100): STRUGGLE_A × (struggle/100) per
// tick — a freeze fought at 100 burns ≈ one POLISH_A pass per second
// (60 × 0.003 = 0.18), a dead-steady freeze (tell 0) burns nothing, and the
// module's own clamp saturates a full-melt hold at POLISH_SAT. The entry
// footprint (POLISH_A, slice 173) stands exactly as it was.
export const STRUGGLE_A = 0.003

// #3941 slice 176 — THE MARK GETS ITS AREA: the smear's edge rate. Slice 175
// deepened the freeze's dot; this gives the same fight an AREA — the ±1 rings
// beside the origin burn at SPREAD_A × (fight/100) per held tick, half the
// heart's rate, because a rocking contact patch spends half its passes at the
// band's edges. A fought freeze marks a 0.3 m smear with lighter edges around
// a deep middle; a calm one still marks only its decimetre footprint.
export const SPREAD_A = STRUGGLE_A / 2

// #3941 slice 177 — THE BAND TRACKS THE FIGHT: the outer ring's rate. Slice
// 176 gave the smear area but a FIXED width — the ±1 band was 0.3 m at every
// fight. A hard fight rocks harder and further, so the band's own shape says:
// a second ±2 ring appears ONLY past a fight of 50 and ramps from zero at that
// gate to full SPREAD_B at fight 100 (the ramp is (fight−50)/50) — half of the
// ±1 rate, so the ladder stays clean (heart : edge : feather = 4 : 2 : 1 at
// fight 100). The
// gate is the law's honesty: at fight 50 the outer band stamps NOTHING (rate
// zero — no pop as the meter crosses 50), fight ≤ 50 leaves slice 176's band
// BYTE-IDENTICAL, and the ramp is linear so a widening fight widens smoothly.
// No wrap, no clamp — a ring past the rail's ends does not exist, same as the
// ±1 band.
export const SPREAD_B = STRUGGLE_A / 4

// #3941 slice 180 — THE WORN PAINT: the band's own grain (#5829's texture
// route, the smear half). Slice 176/177's band was a stamped rectangle:
// every ring burned at the SAME rate, so a fought freeze marked three
// identical strokes — a rectangle, not a mark. Real paint wears unevenly:
// the rocking patch spends more passes at some points of the lip than
// others. So each ring of the band carries its own GRAIN — a multiplier in
// [GRAIN_LO, GRAIN_HI] — decided by the ring's own coordinates and NOTHING
// else: the golden-ratio sequence u = frac(k·φ + ri·ψ), pure and
// deterministic (the same ring always gets the same grain — no chance,
// zero new state), and golden because a Kronecker sequence never lets
// neighbouring rings coincide: |u(k) − u(k±1)| is structurally ≥ 1−φ ≈
// 0.382, so the band's five strokes are five distinct strokes BY
// CONSTRUCTION — the mottle is a law, not luck. Mean u = ½, so the grain's
// mean is 1.0 and the 4:2:1 ladder survives on average; the origin's own
// law (slice 175) stays BYTE-IDENTICAL — the heart is the fight, the grain
// is the rock's path, and #5829 keeps the origin out of the texture route.
export const GRAIN_LO = 0.7
export const GRAIN_HI = 1.3
const GRAIN_PHI = 0.6180339887498949   // (√5−1)/2 — the golden ratio conjugate
const GRAIN_PSI = 0.7071067811865476   // √2/2 — an independent phase per rail
export function polishGrain(ri, k) {
    return GRAIN_LO + ((k * GRAIN_PHI + ri * GRAIN_PSI) % 1) * (GRAIN_HI - GRAIN_LO)
}

// #3941 slice 179 — THE PARK LETS GO, on the steel: the strip's wipe is a
// dissolve too. wear.js gave the concrete its ghost; the rails get theirs —
// polishReset moves every ring's alpha to `ghost`, zeroes alpha at once
// (slice 170/172's reset pins stand byte-exact), and polishFade decays the
// ghosts linearly at ONE shared rate: the deepest ring takes POLISH_FADE_S
// to reach exactly zero, faint edges leave first. The art blit composites
// alpha + ghost capped at POLISH_SAT — the steel can never polish THROUGH,
// even mid-dissolve. Same pinned window as the concrete: the slate lets go
// in 0.9 s or it was never a window.
export const POLISH_FADE_S = 0.9

// The ring count is the strip's own resolution — law and art single-source it.
export function polishRings(rail) {
    return Math.max(2, Math.ceil(railLen(rail) / POLISH_SEG) + 1)
}

// #3941 slice 200 — THE STEEL WEARS THE SKY: the strip's own arc frame and its
// OUTWARD unit radial, single-sourced HERE so the mesh's position offset AND
// its normal ride the SAME vector and can never diverge (slice 199's lesson —
// one helper, two readers, is the proof). For a rail r and an arc angle phi
// (radians from the top, the board's own "up" on the side it rides), returns
// the unit vector pointing from the rail's axis out to the strip surface:
// world-up projected perpendicular to the axis (p), crossed with the axis (q =
// a × p), then rotated by phi — radial = cos(phi)·p + sin(phi)·q. It is unit
// by construction (p, q orthonormal, cos² + sin² = 1) and perpendicular to the
// axis (both p and q are), so the lit strip's normal is honest: the polished
// band faces the sky it mirrors. Pure — the rail table only, no three.
// (The degenerate vertical-axis case rides the same `|| 1` guards the strip's
// position math always had; no park rail is vertical.)
export function polishRadial(rail, phi) {
    const ax = rail.bx - rail.ax, ay = rail.by - rail.ay, az = rail.bz - rail.az
    const L3 = Math.hypot(ax, ay, az) || 1
    const ux = ax / L3, uy = ay / L3, uz = az / L3
    let px = -ux * uy, py = 1 - uy * uy, pz = -uz * uy   // world-up ⊥ axis
    const pl = Math.hypot(px, py, pz) || 1
    px /= pl; py /= pl; pz /= pl
    const qx = uy * pz - uz * py, qy = uz * px - ux * pz, qz = ux * py - uy * px   // q = a × p
    const c = Math.cos(phi), s = Math.sin(phi)
    return [c * px + s * qx, c * py + s * qy, c * pz + s * qz]
}

export function makePolish() {
    return { last: null, alpha: RAILS.map((r) => new Float32Array(polishRings(r))), ghost: RAILS.map((r) => new Float32Array(polishRings(r))), fading: false, fadeRate: 0 }
}

// A new line wipes the slate — the park AND the steel remember the RUN, not
// the page (the cabinet calls this beside every wearReset). Slice 179 — the
// wipe is a dissolve: every ring's alpha moves to that rail's `ghost`, alpha
// zeroes at once (the reset law stands byte-exact), and the ghosts are armed
// to decay at ONE shared rate — fadeRate is the deepest ring's own rate, so
// the window from reset to exactly-zero steel is pinned at POLISH_FADE_S for
// every run. Clean steel arms nothing (fading stays false — the fade law
// costs zero).
export function polishReset(p) {
    let max = 0
    for (let ri = 0; ri < p.alpha.length; ri++) {
        const a = p.alpha[ri], g = p.ghost[ri]
        for (let i = 0; i < a.length; i++) {
            g[i] = a[i]
            if (a[i] > max) max = a[i]
            a[i] = 0
        }
    }
    p.last = null
    if (max > 0) { p.fading = true; p.fadeRate = max / POLISH_FADE_S }
    else { p.fading = false; p.fadeRate = 0 }
}

// The dissolve law, per-rail: decay every ghost ring linearly at the shared
// rate. Pure — dt in, state out, no clock of its own (the cabinet hands it
// the presentation delta, so a pause holds the dissolve). Returns true while
// the steel is dissolving (the cabinet blits only then), and the FINAL
// zeroing tick deactivates: `fading` flips false exactly when the last ghost
// ring hits zero, inside the pinned window POLISH_FADE_S.
export function polishFade(p, dt) {
    if (!p.fading) return false
    const step = p.fadeRate * dt
    let live = false
    for (const g of p.ghost) {
        for (let i = 0; i < g.length; i++) {
            const v0 = g[i]
            if (v0 <= 0) continue
            const v = v0 > step ? v0 - step : 0
            g[i] = v
            if (v > 0) live = true
        }
    }
    if (!live) { p.fading = false; p.fadeRate = 0 }
    return true
}

// The ring a world point sits on: the SAME railClosest projection the ground
// wear reads (horizontal t, clamped), mapped onto the rail's ring count.
export function polishRing(rail, x, z) {
    const R = polishRings(rail)
    const t = railClosest(rail, x, z).t
    return Math.min(R - 1, Math.max(0, Math.round(t * (R - 1))))
}

// One ring: saturating at POLISH_SAT — the steel can never polish THROUGH.
function stampRing(p, ri, ring, a) {
    const arr = p.alpha[ri]
    const v = arr[ring] + a
    arr[ring] = v > POLISH_SAT ? POLISH_SAT : v
    return true
}

// The feed: this tick's fresh sim events + the board's own state
// {x, z, rail, stallRail, struggle} — `rail` is the ri the board is grinding
// THIS tick (null otherwise); `stallRail` is the ri the board's tail is
// HOLDING on a coping stall (null otherwise — #3941 slice 173); `struggle`
// is the sim's OWN live danger tell while that stall is held (0..100,
// slice 149's meter — #3941 slice 175). Returns true when the
// steel changed (the cabinet blits only then — idle ticks cost nothing). The
// line law reads the BOARD (grind is a per-tick fact); the events arm and
// disarm the anchor. The start ring is SKIPPED by the segment law — it was
// stamped where it armed (grind:start) — so every ring of a line takes exactly
// one stamp per pass: position-honest alpha, no bright endpoints, and a stale
// anchor on another rail can only re-anchor, never paint a jump between
// disconnected states. A stall is a hold, not a line: its law stamps the ring
// under the tail and NEVER touches the anchor — the feed keeps `rail`
// grind-only, so a stale anchor can never paint across the lip snap.
export function polishFromEvents(p, events, board) {
    let hit = false
    // ── the line law ──
    const ri = board.rail
    if (ri != null && Number.isInteger(ri) && p.alpha[ri]) {
        const ring = polishRing(RAILS[ri], board.x, board.z)
        if (p.last && p.last.ri === ri) {
            const a = p.last.ring
            if (ring > a) { for (let k = a + 1; k <= ring; k++) if (stampRing(p, ri, k, POLISH_A)) hit = true }
            else if (ring < a) { for (let k = ring; k < a; k++) if (stampRing(p, ri, k, POLISH_A)) hit = true }
            // ring === a: the anchor already holds its stamp — no double burn
        }
        p.last = { ri, ring }
    } else p.last = null
    // ── the event laws ──
    for (const e of events) {
        if (e === 'grind:start') {
            // arm AT the latch and stamp it — never paint a jump from a stale anchor
            if (ri != null && Number.isInteger(ri) && p.alpha[ri]) {
                const ring = polishRing(RAILS[ri], board.x, board.z)
                if (stampRing(p, ri, ring, POLISH_A)) hit = true
                p.last = { ri, ring }
            }
        } else if (e === 'stall') {
            // #3941 slice 173 — THE LIP REMEMBERS THE TAIL: a held stall stamps
            // the ring under the board — the sim pins s.x/s.z to the lip point
            // for the whole hold, so the stamp IS the hold's own footprint, at
            // the module's ring resolution and the SAME railClosest projection
            // as everything else (painted == ridden). The stall never touches
            // the line anchor (the feed's `rail` stays grind-only): a held lip
            // is not a passing line, and a stale anchor can never paint a jump
            // across the lip snap — the #638 lesson held by construction. ENTRY
            // ONLY: the event itself stamps exactly one POLISH_A; slice 175's
            // fight law deepens the SAME ring per held tick with the freeze's
            // own tell — the footprint stands, the depth grows. Repeated
            // stalls on the same lip saturate at POLISH_SAT exactly as grinds
            // do. The stamp lives in the SAME per-rail alpha array —
            // polishReset wipes it with the rest of the run.
            const sri = board.stallRail
            if (sri != null && Number.isInteger(sri) && p.alpha[sri]) {
                const ring = polishRing(RAILS[sri], board.x, board.z)
                if (stampRing(p, sri, ring, POLISH_A)) hit = true
            }
        } else if (e === 'grind:end') p.last = null   // disarm
    }
    // ── the fight law ──
    // #3941 slice 175 — THE FREEZE REMEMBERS THE FIGHT: a held stall's own
    // danger tell (the sim's live s.tell, fed as `struggle`, 0..100) deepens
    // the freeze's dot every tick it is held: STRUGGLE_A × (struggle/100) on
    // the SAME ring the entry law stamped (the board is pinned — the ring is
    // stable for the whole hold). struggle 0 — a dead-steady freeze, a fresh
    // entry tick, free plaza steel whose tell is 0 at every tilt — stamps
    // NOTHING: the mark remembers the fight only where there was a fight,
    // and slice 173's footprint stands exactly as it was. The fight law
    // NEVER touches the anchor: a hold is not a line, and the #638
    // impossibility holds by construction.
    // #3941 slice 176 — THE MARK GETS ITS AREA: slice 175's own gap, closed.
    // The dot was one decimetre wide no matter how hard the freeze fought —
    // depth, not area. But a stalled board is not a point on the lip: it is a
    // tail-in freeze fighting its balance meter, and the fight IS movement
    // along the lip — drift and steer rock the contact patch back and forth
    // (the sim pins s.x/s.z for the whole hold, so the rock never shows as
    // travel; slice 173's own measurement). The steel remembers the rock's
    // path: every held tick with fight > 0 stamps the rings BESIDE the origin
    // at SPREAD_A × (fight/100) — half the heart's rate, lighter edges around
    // a deep middle, exactly as a rocking patch is. The smear stops where the
    // steel ends (a ring past the rail's last ring does not exist — no wrap,
    // no clamp: clamping would double-burn the origin and lie about the
    // rock), the origin's own law stands EXACTLY as slice 175 left it, and
    // the anchor is still never touched. Dead-steady (fight 0) and free plaza
    // steel (tell 0 at every tilt) leave the footprint alone.
    // #3941 slice 177 — THE BAND TRACKS THE FIGHT: slice 176's own gap,
    // closed. The smear was a fixed 0.3 m band — a bigger fight deepened its
    // edges but never widened it. But the rock's amplitude IS the fight: a
    // hard stall rocks further along the lip than a soft one, so the steel's
    // memory of the rock grows with it. Past a fight of 50 the ±2 ring joins
    // the band at SPREAD_B × ((fight−50)/50) — zero at the gate (no pop as
    // the meter crosses 50), half of the ±1 rate at full tell (heart :
    // edge : feather = 4 : 2 : 1). fight ≤ 50 leaves slice 176's band
    // byte-identical; a ring past the rail's ends does not exist, same as the
    // ±1 band. The law still never touches the anchor.
    // #3941 slice 180 — THE WORN PAINT: the band's rings burn at their OWN
    // grain — every stamp site multiplies its rate by polishGrain(rail,
    // ring), so the ±1/±2 strokes wear unevenly instead of stamping a
    // rectangle (#5829's texture route). The origin's line above stays
    // byte-identical: the heart is the fight, the grain is the rock's path.
    const fri = board.stallRail
    const fight = Math.min(100, Math.max(0, board.struggle || 0))
    if (fri != null && Number.isInteger(fri) && p.alpha[fri] && fight > 0) {
        const fring = polishRing(RAILS[fri], board.x, board.z)
        if (stampRing(p, fri, fring, STRUGGLE_A * (fight / 100))) hit = true
        const arr = p.alpha[fri]
        for (const d of [-1, 1]) {
            const k = fring + d
            if (k >= 0 && k < arr.length) { if (stampRing(p, fri, k, SPREAD_A * (fight / 100) * polishGrain(fri, k))) hit = true }
        }
        if (fight > 50) {
            const wide = SPREAD_B * ((fight - 50) / 50)
            for (const d of [-2, 2]) {
                const k = fring + d
                if (k >= 0 && k < arr.length) { if (stampRing(p, fri, k, wide * polishGrain(fri, k))) hit = true }
            }
        }
    }
    return hit
}
