// PRINCE OF PERSIA EX — the banner cloth (#7573): a small verlet grid per
// hanging banner. The analytic sway (one sine per row) hung; this billows.
// The top row is pinned to the rod, gravity keeps the hem under tension, and
// a torch draft pushes the cloth off-axis with a phase that drifts per column
// and per band — so the hem flutters unevenly and folds form where the cloth
// compresses. Pure, like music.js: no DOM, no canvas, no audio. art.js steps
// one cloth per banner per drawn tick and shades its quads by compression;
// the sim never reads it. A run that resets (tick goes backwards) re-hangs
// the cloth from rest, so a fresh hour never starts mid-billow.
//
// The look stays ours: the same crimson strip, the same taper, the same rod —
// only the motion is simulated now instead of posed.

export const COLS = 5 // particles across; 4 quads per band
export const ROWS = 8 // particles down; 7 bands (the old strip's seven)
export const BAND_H = 26 // vertical rest length
export const TOP_W = 26 // rest width at the rod
export const TAPER = 1.4 // rest width lost per band (the old strip's taper)

// motion constants, in tick units (60 fps): gravity holds the hem taut, the
// draft is a gentle push — these are indoor banners, not storm flags.
export const GRAV = 0.05
export const DAMP = 0.982
export const WIND = 0.075
export const ITER = 3 // constraint passes per tick
export const MAX_STEP = 3 // px per tick, per particle — the explosion clamp

// rest width of particle row r (the old strip's per-band width)
export function restWidth(r) {
    return TOP_W - TAPER * r
}

// A cloth: particle grid hanging from (ax, ay), top row pinned. `phase` is
// the banner's own wind phase so two banners in one court never sway in lock.
export function makeCloth(ax, ay, phase = 0) {
    const pts = []
    for (let r = 0; r < ROWS; r++) {
        const w = restWidth(r)
        for (let c = 0; c < COLS; c++) {
            const x = ax - w / 2 + (w * c) / (COLS - 1)
            const y = ay + r * BAND_H
            pts.push({ x, y, px: x, py: y, z: 0, pz: 0, pin: r === 0 })
        }
    }
    return { pts, phase, tick: -1 }
}

const at = (cloth, r, c) => cloth.pts[r * COLS + c]

// One world tick of cloth. The draft: a slow gust envelope over a per-band
// push that grows toward the free hem, with a per-column phase drift so
// neighbouring columns pull against each other and folds open and close.
export function stepCloth(cloth, tick) {
    const gust = 0.65 + 0.35 * Math.sin(tick * 0.011 + cloth.phase)
    for (let r = 1; r < ROWS; r++) {
        const droop = 0.25 + (0.75 * r) / (ROWS - 1)
        for (let c = 0; c < COLS; c++) {
            const p = at(cloth, r, c)
            const wind =
                WIND * gust * droop *
                Math.sin(tick * 0.045 + cloth.phase + r * 0.55 + c * 1.7)
            let vx = (p.x - p.px) * DAMP
            let vy = (p.y - p.py) * DAMP
            if (vx > MAX_STEP) vx = MAX_STEP
            else if (vx < -MAX_STEP) vx = -MAX_STEP
            if (vy > MAX_STEP) vy = MAX_STEP
            else if (vy < -MAX_STEP) vy = -MAX_STEP
            p.px = p.x
            p.py = p.y
            p.x += vx + wind
            p.y += vy + GRAV
            // the draft's third axis: a column swings toward or away from the
            // viewer on a phase shifted from its sideways push, so folds read
            // as moving light and dark stripes. Unconstrained — free damped
            // sway, bounded by the same step clamp.
            const wz = WIND * 0.9 * droop *
                Math.sin(tick * 0.045 + cloth.phase + r * 0.55 + c * 1.7 + 1.3)
            let vz = (p.z - p.pz) * DAMP
            if (vz > MAX_STEP) vz = MAX_STEP
            else if (vz < -MAX_STEP) vz = -MAX_STEP
            p.pz = p.z
            p.z += vz + wz
        }
    }
    // relax: the vertical structure and the bend links (skip one, soft) are
    // two-sided; the horizontal structure is a SOFT two-sided spring — stiff
    // enough to hold the strip's width at rest, soft enough that a
    // differential draft closes columns into folds (the shading reads them)
    // instead of pinning every gap at rest. Pinned particles stay immovable.
    for (let it = 0; it < ITER; it++) {
        for (let r = 0; r < ROWS; r++) {
            const w = restWidth(r) / (COLS - 1)
            for (let c = 0; c + 1 < COLS; c++) link(at(cloth, r, c), at(cloth, r, c + 1), w, 0.3)
        }
        for (let r = 0; r + 1 < ROWS; r++) {
            for (let c = 0; c < COLS; c++) link(at(cloth, r, c), at(cloth, r + 1, c), BAND_H, 1)
        }
        for (let r = 0; r + 2 < ROWS; r++) {
            for (let c = 0; c < COLS; c++) link(at(cloth, r, c), at(cloth, r + 2, c), BAND_H * 2, 0.35)
        }
    }
    cloth.tick = tick
}

// One distance constraint: split the correction, pinned particles immovable.
function link(a, b, rest, stiff) {
    const dx = b.x - a.x
    const dy = b.y - a.y
    const d = Math.hypot(dx, dy) || 1e-6
    const diff = ((d - rest) / d) * 0.5 * stiff
    const ox = dx * diff
    const oy = dy * diff
    if (!a.pin) { a.x += ox; a.y += oy }
    if (!b.pin) { b.x -= ox; b.y -= oy }
}

// The hem's swing at the last tick, for the check's pins: how far the free
// end has moved sideways from the rod's centre line.
export function hemSwing(cloth, ax) {
    let max = 0
    for (let c = 0; c < COLS; c++) {
        const p = at(cloth, ROWS - 1, c)
        max = Math.max(max, Math.abs(p.x - ax))
    }
    return max
}

export function topPinned(cloth, ax, ay) {
    for (let c = 0; c < COLS; c++) {
        const p = at(cloth, 0, c)
        if (Math.abs(p.x - (ax - restWidth(0) / 2 + (restWidth(0) * c) / (COLS - 1))) > 1e-9) return false
        if (Math.abs(p.y - ay) > 1e-9) return false
    }
    return true
}