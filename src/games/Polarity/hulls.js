// POLARITY — dart hull geometry (#8613). The light and dark darts used to
// share one delta silhouette: at distance the fleet was a colour mix, not a
// formation read, and the Ikaruga-like rule (thread what you can absorb,
// kill what you cannot) needs the read to be shape-first. Now each pole
// carries its own outline:
//
//   L — the light dart keeps the proven delta: tall, narrow, a sharp nose
//       leading and a notch at the tail. Widest at the TOP (wingtips),
//       tapering to the nose.
//   D — the dark dart is a heavy manta: wide, low, swept-down wingtips, a
//       blunt nose and a dorsal fin. Widest at the BOTTOM (wing lobes),
//       with a solid band across the middle — the profile is the delta's
//       mirror image, so the two hulls never confuse at a glance.
//
// This module is the single source of truth for the dart silhouette: the
// renderer (drawDart in index.jsx) paints exactly these polygons, and the
// footprint gate in polarcheck rasterises exactly these polygons. Coords
// are relative to the hull centre; +y is down (the nose leads, every dart
// flies toward the player below). The two-frame wing spread rides the same
// clock as before (f % 16 < 8).
//
// Renderer-only: the sim never sees any of this, so every hitbox (r: dart
// 7) stays exactly where the sim put it.

// Light dart — the original delta, unchanged shape, per frame width w.
const lightDelta = (w) => ({
    outline: [[0, 8], [w, -6], [0, -2], [-w, -6]],
    shadeHalf: [[0, 8], [w, -6], [0, -2]],   // right wing: nose-to-notch, shadow
    litHalf: [[0, 8], [0, -2], [-w, -6]],    // left wing catches the light
    rim: [[-w, -6], [0, 8], [w, -6]],        // the two leading edges
    gShade: [[0, -2], [w, -6]],
    gLit: [[0, -2], [-w, -6]],
    canopy: [-1, -4, 2, 3],
    glint: [-1, -4],
    plume: [-1, -8, 2, 2],
})

// Dark dart — the heavy manta. Blunt nose at y+7, wingtips swept down to
// y+5, trailing edge sweeping back to the pod, dorsal fin to y-8.
const darkManta = (w) => ({
    outline: [
        [0, 7], [3, 3], [w, 5], [w - 2, -1], [3, -3],
        [2, -6], [1, -8], [-1, -8], [-2, -6], [-3, -3],
        [-(w - 2), -1], [-w, 5], [-3, 3],
    ],
    shadeHalf: [[0, 7], [3, 3], [w, 5], [w - 2, -1], [3, -3], [2, -6], [1, -8], [0, -8]],
    litHalf: [[0, 7], [0, -8], [-1, -8], [-2, -6], [-3, -3], [-(w - 2), -1], [-w, 5], [-3, 3]],
    rim: [[-w, 5], [-3, 3], [0, 7], [3, 3], [w, 5]], // the blunt leading edge
    gShade: [[0, -6], [w, 3]],
    gLit: [[0, -6], [-w, 3]],
    canopy: [-1, -2, 2, 3],
    glint: [-1, -2],
    plume: [-1, -10, 2, 2],
})

// dartHull(color, f) — the geometry for one dart at animation frame f.
export function dartHull(color, f) {
    const w = 9 + (f % 16 < 8 ? 0 : 1) // dark: the wide two-frame pulse
    return color === 'L'
        ? lightDelta(6 + (f % 16 < 8 ? 0 : 1)) // light: the narrow two-frame spread
        : darkManta(w)
}

// Spear hull (#12551) — the fleet's artillery is a LANCE, not a wing: a tall
// vertical shaft with flared barbs near the head, a long tip leading down
// (toward the player), tail fins at the back. It never flaps — the spear's
// animation is the charge (the renderer's lock-line + orb), so the hull is
// static across frames. The footprint gate reads it as its own shape:
// tallest hull of the fleet, narrow waist, widest across the barb row.
export function spearHull() {
    return {
        outline: [
            [0, 12], [2, 6], [2, 2], [7, 4], [8, 0], [3, -2], [2, -6],
            [4, -9], [0, -7], [-4, -9], [-2, -6], [-3, -2],
            [-8, 0], [-7, 4], [-2, 2], [-2, 6],
        ],
        shadeHalf: [[0, 12], [2, 6], [2, 2], [7, 4], [8, 0], [3, -2], [2, -6], [4, -9], [0, -7], [0, 0]],
        litHalf: [[0, 12], [0, 0], [0, -7], [-4, -9], [-2, -6], [-3, -2], [-8, 0], [-7, 4], [-2, 2], [-2, 6]],
        rim: [[-7, 4], [-2, 2], [0, 12], [2, 2], [7, 4]], // the leading lance edges
        gShade: [[0, -4], [5, 1]],
        gLit: [[0, -4], [-5, 1]],
        canopy: [-1, -3, 2, 3],
        glint: [-1, -3],
        plume: [-1, -12, 2, 3],
    }
}
