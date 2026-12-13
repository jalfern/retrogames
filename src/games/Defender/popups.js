// popups.js — #7085: view-space placement for the floating score beats.
//
// The smart bomb resolves kills within BOMB_SCREEN = 1000 world px (±500 of
// the ship), but the view slice is only ~283 CSS px on a phone: a volley's
// kills — and the +250 popups naming them — could land up to ~3.5× wider
// than the screen can show, so the player scored off-screen with zero visual
// confirmation, and a glyph at the view edge clipped to "50" instead of
// "+250". placePopup maps each popup into view space: the nearest seam copy
// wins (the planet is a torus, like every other world object), the glyph is
// clamped fully inside the slice, and a popup whose true position was
// off-view comes back faded — the payout still confirms at the edge, with
// the tell that it happened out there.
//
// Pure and render-side only: sim.js is untouched (replay law), the renderer
// draws what this returns, and defendercheck pins the rules here in Node.

import { WORLD_WIDTH } from './sim.js'

export const POPUP_EDGE = 4 // px of breathing room so a glyph never touches the bezel

// pp: {x, y, …} world-space popup beat; cameraX/viewWidth: the view slice;
// glyphW: the measured text width. Returns {cx, faded} — cx is the glyph
// CENTER in view space (always POPUP_EDGE + glyphW/2 clear of both edges),
// faded is true when cx moved off the popup's true screen position, i.e. the
// kill landed outside the slice.
export function placePopup(pp, cameraX, viewWidth, glyphW) {
    const margin = glyphW / 2 + POPUP_EDGE
    // A slice narrower than the glyph itself: center it, nothing else fits.
    if (viewWidth < margin * 2) return { cx: viewWidth / 2, faded: true }
    let best = null
    for (const off of [0, -WORLD_WIDTH, WORLD_WIDTH]) {
        const sx = pp.x + off - cameraX // true screen x of this seam copy
        // distance from the view slice [0, viewWidth]; the nearest copy wins
        const d = Math.max(0, -sx, sx - viewWidth)
        if (!best || d < best.d) best = { d, sx }
    }
    const cx = Math.min(Math.max(best.sx, margin), viewWidth - margin)
    return { cx, faded: cx !== best.sx }
}