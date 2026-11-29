// #3939 — the pad fit-to-width law. Pure, so padfitcheck gates it in plain
// Node, same style as vpadSize (#735/#885) and padTypes (#3108).
//
// The #885 row law proved the LEGACY pad fits a 390px phone (stick + gap +
// two buttons + padding). The #3108 FULL pad added a second cluster per side
// (d-pad + stick left, diamond + shoulders right) and at portrait widths the
// row grew to ~530px on a 390px phone — everything right of the stick fell
// off the edge (Jon's iPhone: only D-pad and stick usable, #3939).
//
// The law: whatever the pad actually draws must fit the usable width. When it
// does not, the whole pad shrinks by ONE honest factor (uniform — the Sony
// proportions survive, nothing is clipped) down to a floor where buttons are
// still thumbs. Landscape fits the width leg at k=1; the #3986 landscape full
// pad adds the height leg below — every other pad keeps the width law.

// Minimum breathing room between the two side clusters when squeezed.
export const VPAD_CLUSTER_GAP = 8
// A squeezed pad never shrinks below this — below it buttons stop being thumbs.
export const PAD_FIT_FLOOR = 0.5

// #3986 — the landscape full pad's height budget. The stack-free landscape
// layout draws one ~199px-tall row over whatever sits above it, and its
// footprint ignored viewport height entirely: it covered SCORE / SPEED / the
// boost meter / the WATCH pill. The law: the pad may use at most this fraction
// of the viewport height — measured against the real (unscaled) root height,
// the same law shape as the width fit, with the same PAD_FIT_FLOOR floor.
// The budget is a fraction of height (bottom half at 0.5); portrait and every
// other pad type keep the pure width law untouched.
export const VPAD_FULL_HEIGHT_BUDGET = 0.5

// One cluster (or row) into one width.
export const padFitScale = (usable, natural) => {
    if (!(usable > 0) || !(natural > 0)) return 1
    return Math.max(PAD_FIT_FLOOR, Math.min(1, usable / natural))
}

// Two or more clusters sharing one row, with `gap` between each pair.
export const padRowScale = (usable, widths, gap = VPAD_CLUSTER_GAP) =>
    padFitScale(usable, widths.reduce((s, n) => s + (n > 0 ? n : 0), 0) + Math.max(0, widths.length - 1) * gap)
