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

// #7778 — the portrait stack's height budget. The #3939 Sony stack (shoulders
// top, d-pad-in-circle left, face-diamond right, stick below) is TALL, not
// wide: its three rows measure 379px on a 390x844 phone — 45% of the
// viewport — and the width leg cannot cap a tall stack (the justify-between
// shoulders row is stretched, so it reports scrollWidth = usable width and
// padFitScale never squeezes). Un-capped, the d-pad circle landed ON the
// rider's rest zone and the stick ring covered the trick meter's left half.
// The law: the portrait stack may use at most the bottom third of the
// viewport — the rider's rest zone and the corridor above it belong to the
// game. Same shape as #3986 (a fraction of height over the real unscaled
// root height, the same PAD_FIT_FLOOR floor); the landscape full pad and
// every other pad type keep their legs untouched.
export const VPAD_STACK_HEIGHT_BUDGET = 0.33

// One cluster (or row) into one width.
export const padFitScale = (usable, natural) => {
    if (!(usable > 0) || !(natural > 0)) return 1
    return Math.max(PAD_FIT_FLOOR, Math.min(1, usable / natural))
}

// Two or more clusters sharing one row, with `gap` between each pair.
export const padRowScale = (usable, widths, gap = VPAD_CLUSTER_GAP) =>
    padFitScale(usable, widths.reduce((s, n) => s + (n > 0 ? n : 0), 0) + Math.max(0, widths.length - 1) * gap)

// #7019 — the type-chip dock law. The chip (#4323) rides FIXED above the pad
// bar; on a short landscape viewport a tall bar (the #3986 full-pad budget is
// half the screen) lifts that anchor into the MIDDLE of the playfield — over
// every title's countdown / GO! / READY (the Super Mario Kart photo in #7019).
// The law: the chip keeps the above-bar anchor only while its top edge stays
// in the bottom band of the screen; past the line it docks in the TOP chrome
// band (the ARCADE/PAUSE row) instead, where the centre of the picture
// belongs to the game — padTypes' own header promise. Portrait phones never
// cross the line (their stack keeps the chip low), so the top-centre footer
// band (padBand, ≤480px coarse) is never competed with. Pure, so padtypecheck
// pins the law itself.
//
// Arithmetic: the chip's bottom offset is barH + ~10px (0.5rem + the 2px gap),
// its height ~22px — its top edge sits barH + 32px above the viewport bottom.
// Dock when that top edge rises past the 45% line (i.e. the chip would enter
// the middle band of a short screen).
export const CHIP_DOCK_BAND = 0.45
export const CHIP_DOCK_TOP_PX = 32
export const chipDocked = (barH, viewH) => barH + CHIP_DOCK_TOP_PX > viewH * CHIP_DOCK_BAND

// #7040 — the footer-yield law. The JALFERN.COM footer (#885) rides the TOP
// band on padBand phones (≤480px, coarse pointer — App.jsx Layout) and the
// BOTTOM band everywhere else. The #7019 dock law can park the type chip in
// that same top band on a short landscape viewport (480×320-class: the bar is
// budget-capped near half the screen, so barH + 32 clears the 45% line). The
// two FIXED chips stack. Decoration yields to function: while the chip is
// docked AND the footer owns the top band, the footer fades out; on desktop
// (footer owns the bottom band) or with the chip above the bar, it keeps the
// band untouched. Pure, so padtypecheck pins the law.
export const footerYields = (padBand, chipDocked) => padBand === true && chipDocked === true
