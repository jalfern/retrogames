// camera.js — the per-section camera push-in for MARBLE MADNESS (#1758 item 5).
// On the cabinet the view eased IN as the marble committed to a sky bridge and
// back OUT over an open apron — the void under a one-tile span tightened the
// frame and sold the exposure. #265 gave us a follow camera at a flat 2× zoom
// that scrolls the whole course off every edge; this law makes that zoom breathe
// per section without touching the deterministic sim in sim.js (the same painter-
// side seam the bed (#1752/#1758), dynamics (item 2) and knock wobble (item 4)
// chose). Pure over the heightmap + the marble's tile cell, so stateHash and the
// attract replay stay bit-identical and marblecheck can audit it in plain Node.
// No rng, no Date, no audio, no DOM.
//
// Narrowness is corridor WIDTH, not neighbour density: AERIAL's sky bridges are
// three tiles wide, so a 3×3 solid count reads the same as an open field. The
// tell is that a bridge is LONG along one axis and THIN across the other, while
// an apron is wide both ways — so the shorter contiguous solid run through the
// marble's cell (row vs column) is what measures the section.

export const ZOOM_BASE = 2      // the #265 follow-camera zoom on open ground
export const PUSH_GAIN = 0.45   // extra zoom on a one-tile span (base -> base*1.45)
export const ZOOM_SMOOTH = 0.12 // zoom eases toward its per-section target per tick
export const OPEN_WIDTH = 6     // corridor this wide or wider -> fully pulled back
export const TIGHT_WIDTH = 1    // a one-tile span -> fully pushed in

// contiguous solid cells through `start` along one axis of the grid, `fixed` the
// other index. Out-of-grid and void (height < 0) both break the run.
function span(heights, grid, fixed, start, alongRow) {
    const solid = (i) => {
        const r = alongRow ? fixed : i
        const c = alongRow ? i : fixed
        return r >= 0 && c >= 0 && r < grid && c < grid && heights[r][c] >= 0
    }
    if (!solid(start)) return 0
    let n = 1
    for (let i = start + 1; solid(i); i++) n++
    for (let i = start - 1; solid(i); i--) n++
    return n
}

// corridor width under cell (r,c): the shorter of its solid row-run and column-
// run. An open course tile scores wide both ways; a bridge scores thin across.
export function corridorWidth(heights, grid, r, c) {
    return Math.min(span(heights, grid, r, c, true), span(heights, grid, c, r, false))
}

// 0 over open ground, 1 on a one-tile span, linear between the thresholds.
export function narrowness(heights, grid, r, c) {
    const w = corridorWidth(heights, grid, r, c)
    if (w >= OPEN_WIDTH) return 0
    if (w <= TIGHT_WIDTH) return 1
    return (OPEN_WIDTH - w) / (OPEN_WIDTH - TIGHT_WIDTH)
}

// the zoom this frame is easing toward, given the marble's tile cell.
export function targetZoom(heights, grid, r, c) {
    return ZOOM_BASE * (1 + PUSH_GAIN * narrowness(heights, grid, r, c))
}

// #12064 — the tall-phone push-in. The #9520 stage fits the design WIDTH to the
// CSS width (k = cssW/512) and holds the marble at 40% of the frame; on a tall
// portrait cabinet (the box fills the height, aspect capped 1:2) the iso course
// then reads as a thin band across the middle third and the marble shrinks to a
// glance-dot — "small game, big emptiness". The fill law stays (the box still
// reaches the pad); the painter revises zoom WITHIN it: the taller the frame,
// the harder the world is pushed toward the ball — less course visible, a
// marble the phone glance can read. Pure over the frame shape only (no rng, no
// Date, no DOM): the sim, stateHash and the attract replay never see it, and
// every shape at or below PORTRAIT_START answers exactly 1 — desktop and the
// harness viewports keep their present pixels.
export const PORTRAIT_START = 1.5  // frame aspect (h/w) where the push-in begins
export const PORTRAIT_SLOPE = 1.5  // push-in gained per unit of aspect past the start
export const PORTRAIT_MAX = 1.8    // the hardest push the world ever takes

export function portraitZoom(cssW, cssH) {
    if (!(cssW > 0) || !(cssH > 0)) return 1
    const over = cssH / cssW - PORTRAIT_START
    if (over <= 0) return 1
    return Math.min(PORTRAIT_MAX, 1 + over * PORTRAIT_SLOPE)
}

// #9437 scout round 1 — the goal compass. The cabinet's overview showed the
// whole course at once; the push-in camera loses the goal ring off-screen at
// race start and in every narrow section, so the player steered by feel (the
// scout's top gap). When the ring is off-canvas this says where an edge
// chevron should sit and which way it points; null while the ring is visible.
// Pure geometry: a ray from the marble's screen px toward the goal's screen
// px, first hit on the viewport's inset rect, backed off a few px so the
// chevron never clips an edge. No rng, no Date, no DOM — audited like the rest.
export function goalCompass(gx, gy, mx, my, view) {
    const { w, h, top, margin, slack } = view
    // ring visible? its centre inside the canvas (slack covers the ring's bob
    // and its on-screen radius) — then the world already points the way.
    if (gx >= -slack && gx <= w + slack && gy >= -slack && gy <= h + slack) return null
    const dx = gx - mx, dy = gy - my
    if (!(dx || dy)) return null
    const x0 = margin, y0 = top + margin, x1 = w - margin, y1 = h - margin
    // the marble is anchored mid-frame, so at least one exit is finite; clamp
    // anyway so a weird caller can never emit an off-canvas point.
    const tx = dx > 0 ? (x1 - mx) / dx : dx < 0 ? (x0 - mx) / dx : Infinity
    const ty = dy > 0 ? (y1 - my) / dy : dy < 0 ? (y0 - my) / dy : Infinity
    const t = Math.min(tx, ty)
    const len = Math.hypot(dx, dy) || 1
    const px = Math.min(x1, Math.max(x0, mx + dx * t - (dx / len) * 9))
    const py = Math.min(y1, Math.max(y0, my + dy * t - (dy / len) * 9))
    return { x: px, y: py, angle: Math.atan2(dy, dx) }
}
