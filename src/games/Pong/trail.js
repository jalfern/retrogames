// trail.js — the phosphor comet's law (#12378, scout round 2).
//
// #5157/#11622 gave the ball a fading comet: the speck the eye follows on a
// fast table. The law had a wound: ANY single step over 30 px dropped the
// whole trail, and the 1.05x return acceleration is uncapped — measured at
// the scout head (12 seeds per tier, watch-step left seat vs the tier
// tracker): HARD rallies reach 43-48 returns with |dx| up to 41.6, TWO with
// a skilled right seat 47 returns at 39.6, while NORMAL tops out at 18.1.
// So through the fastest phase of the longest rallies the comet simply
// vanished — and popped back at the point. The cure is subdivision: a fast
// step is walked in <=30 px substeps, so the comet stays CONNECTED at any
// speed this table can produce; a teleport (serve, reset) and a held ball
// still drop it, because persistence must never smear or fuse.
// Pure dressing law — never physics, never geometry, never the seed.
export const TRAIL_MAX = 12        // samples kept — the comet's length
export const TRAIL_STEP = 30       // px between consecutive samples, never more
export const TRAIL_HELD = 0.75     // a held ball drops the trail (#11622)
export const TRAIL_TELEPORT = 120  // beyond any tick's motion: a teleport drops it

// Mutates `trail` in place (index.jsx owns the array): appends the substeps
// from the last sample to (x, y), drops on hold/teleport, caps at TRAIL_MAX.
export function pushTrail(trail, x, y) {
    const last = trail[trail.length - 1]
    if (!last) { trail.push({ x, y }); return }
    const moved = Math.hypot(x - last.x, y - last.y)
    if (moved < TRAIL_HELD || moved > TRAIL_TELEPORT) {
        trail.length = 0
        trail.push({ x, y })
        return
    }
    if (moved > TRAIL_STEP) {
        // the fast step, walked: n substeps of <=30 px, head included (t=1)
        const n = Math.min(Math.ceil(moved / TRAIL_STEP), TRAIL_MAX)
        for (let i = 1; i <= n; i++) {
            const t = i / n
            trail.push({ x: last.x + (x - last.x) * t, y: last.y + (y - last.y) * t })
        }
    } else {
        trail.push({ x, y })
    }
    while (trail.length > TRAIL_MAX) trail.shift()
}
