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

// #8880 — where a DOCKED chip's home actually is chrome. The #7019 law above
// answers "dock vs above-bar" from bar height alone; it cannot see the
// canvas. The top band is chrome only where the canvas is letterboxed below
// it — a width-bound canvas leaves a band under the ARCADE/PAUSE row. A
// HEIGHT-bound canvas (the landscape phone: the canvas fills the viewport
// height, side letterboxes only) puts the top band ON the playfield — DD
// draws its 1UP/HI score row at canvas y=6 — and a chip docked up there is
// a control hiding information for the whole landscape session. The law: a
// docked chip whose top band is playfield rides the SIDE letterbox instead —
// the widest compact label ('FULL PAD ▸') measures 105px, so the letterbox
// (minus the safe-area inset on each side; the notch eats one) must clear
// CHIP_SIDE_MIN_PX — placed in the free band between the corner pills and
// the bar. Where no chrome home exists (narrow side bars — a 16:9 canvas
// leaves ~72px) the #7019 top dock stands: never worse than today, and the
// portrait stack never reaches this law (chipDocked is false there).
export const CHIP_TOP_BAND_MIN_PX = 48 // the docked chip's box is 12..34px (0.75rem + 22px); a canvas starting above this line is playfield under it
export const CHIP_SIDE_MIN_PX = 120 // widest compact label 105px + a thumb margin; the 844x390 letterbox measures 122px and clears it (#13015)
export const CHIP_SIDE_TOP_MIN_PX = 88 // ARCADE (12..41) + FeedbackButton (44..73) + margin — the corner pills own the top of the side band
export const CHIP_SIDE_CHIP_H = 30 // the chip (~22px) + breathing room: the free band must clear it

// The chip's home, one pure law: 'bar' (above the pad — the #4323 anchor),
// 'top' (the #7019 docked chrome band), or 'left'/'right' (the #8880 side
// letterbox). `canvas` is the measured game-canvas rect {x,y,w,h} (null when
// unmeasured); `barTop` the pad bar's measured top edge; sal/sar the
// safe-area insets on each side (0 off-notch). Unmeasured inputs keep the
// #7019 dock — the law never makes a home out of nothing.
export function chipHome(barH, viewH, viewW, canvas, barTop, sal = 0, sar = 0, leftFull = false) {
    if (!chipDocked(barH, viewH)) {
        // #13015 — the above-bar anchor (#4323) is chrome only while the
        // canvas ENDS above it. The #10073 side-band release makes the
        // landscape canvas height-bound (it fills the viewport under the bar),
        // so an undocked chip's bar home floats over the playfield — ARENA
        // ARCHERY's PAD·STICK pill sat on the stone row at 844x390 while the
        // letterboxes stayed empty. The same chrome logic as the docked case
        // below: a chip whose bar home lands on a height-bound canvas rides
        // the side letterbox in its compact form. #13503 widened the bottom
        // test's slack from 2px to 8px: the shell's -8 resize convention
        // (Homebody, GardenGuard) leaves a 4px letterbox under a height-bound
        // canvas, and the old slack read it as width-bound — HOMEBODY's pill
        // kept the above-bar anchor over the lot at 844x390 while both side
        // bands sat empty. `leftFull` marks a bar whose
        // left cluster is a full-height stick well — that drag zone owns the
        // left band, and a chip parked in it steals aim drags — so the chip
        // takes the right band instead. Where no chrome home clears, the #4323
        // anchor stands: never worse than today.
        if (!canvas || !(canvas.h > 0) || !(barTop > 0)) return 'bar'
        if (canvas.y + canvas.h < viewH - 8 || canvas.y >= CHIP_TOP_BAND_MIN_PX) return 'bar'
        if (barTop - CHIP_SIDE_TOP_MIN_PX < CHIP_SIDE_CHIP_H) return 'bar' // no free side band: the anchor stands
        const side = (viewW - canvas.w) / 2
        const left = side - sal
        const right = side - sar
        const useLeft = !leftFull && left >= right
        return (useLeft ? left : right) >= CHIP_SIDE_MIN_PX ? (useLeft ? 'left' : 'right') : 'bar'
    }
    if (!canvas || !(canvas.h > 0) || !(barTop > 0)) return 'top'
    if (canvas.y >= CHIP_TOP_BAND_MIN_PX) return 'top' // width-bound canvas: the top band IS chrome
    if (barTop - CHIP_SIDE_TOP_MIN_PX < CHIP_SIDE_CHIP_H) return 'top' // no free side band: the #7019 dock stands
    const side = (viewW - canvas.w) / 2
    const left = side - sal
    const right = side - sar
    const useLeft = left >= right
    return (useLeft ? left : right) >= CHIP_SIDE_MIN_PX ? (useLeft ? 'left' : 'right') : 'top'
}

// #12648 — the chip-lane reserve law. The #7019 'bar' anchor keeps the chip
// in the bottom band of the SCREEN — but a table scaled to sit right above
// the pad glass (#12495 reserve) puts the chip's 22px box on the canvas's
// bottom edge: PINBALL at 390x844 measured the chip at y 633..654 over a
// canvas bottom of 651 — the drain mouth between the flippers, where a tap
// meant for the table cycles the controls mid-run. There is no chrome home
// to fall back to there: canvas.y = 1 (the top band is the table arch) and
// the canvas is full-width (no side letterbox). The shelf already publishes
// the lane: --vcpad-h (#8920) rides the type chip's top edge (#4323), so
// the published band IS "canvas bottom to chrome". The law: on a portrait
// PHONE the table reserves the published band instead of the control scan
// alone — the scan dodges the pad's GLASS, the band dodges the glass AND
// the chip's lane. Landscape and fine-pointer windows keep the scan
// byte-for-byte. The band is a function of the bar/chip layout and never of
// the canvas, so applying it cannot feed back into an oscillation; the lift
// is capped so the table never yields more than this fraction of the column
// even on a short phone where the scan's own cap bit first.
export const CHIP_LANE_MAX = 0.45
export const chipLaneReserve = (scan, band, portrait, coarse, columnH) => {
    if (!portrait || coarse !== true || !(band > 0) || !(columnH > 0)) return scan
    return Math.min(Math.max(scan, band), columnH * CHIP_LANE_MAX)
}

// #885 + #11499 — the pad-band law in one string, the single source of truth
// the shell (App.jsx Layout) and its mirrors (Excitebike's splash) read. The
// touch pad owns the bottom band on PORTRAIT phones (≤480px + coarse) and —
// #11499, measured 844×390 — on LANDSCAPE phones too (coarse + landscape +
// short viewport): there the d-pad and the chip diamond pin the margins and
// the bottom-centre footer mark sat between them, over the playfield, so the
// mark rides the top band wherever the band is live. Fine-pointer windows
// (desktop narrow, landscape tablets over 480px tall) keep the bottom anchor.
export const PAD_BAND_QUERY =
    '(max-width: 480px) and (pointer: coarse), (pointer: coarse) and (orientation: landscape) and (max-height: 480px)'

// #7040 — the footer-yield law. The JALFERN.COM footer (#885) rides the TOP
// band on padBand phones (PAD_BAND_QUERY above — App.jsx Layout) and the
// BOTTOM band everywhere else. The #7019 dock law can park the type chip in
// that same top band on a short landscape viewport (480×320-class: the bar is
// budget-capped near half the screen, so barH + 32 clears the 45% line). The
// two FIXED chips stack. Decoration yields to function: while the chip is
// docked AND the footer owns the top band, the footer fades out; on desktop
// (footer owns the bottom band) or with the chip above the bar, it keeps the
// band untouched. Pure, so padtypecheck pins the law.
//
// #9537 — the same law covers a game that OWNS the top band: a registry
// `topHud` route (the #4715 declaration) paints its HUD in that band on every
// phone, so the watermark has no home there and fades like the chip does.
// Boulder Dash's phone HUD is the case that surfaced it: the top-centre mark
// printed grey through the level/clock/score dock at 390×844.
// #13503 — the same law covers the game's OWN bottom band: a title whose
// canvas bottom row is its buy shelf (HOMEBODY's catalog tabs + cards, drawn
// under the fixed footer on desktop) publishes bandYield while the shelf is
// open, and the watermark fades exactly while the player is choosing.
export const footerYields = (padBand, chipDocked, topHud = false, bandBusy = false) =>
    (padBand === true && (chipDocked === true || topHud === true)) || bandBusy === true

// #10073 — the landscape side-band release. In the landscape side layout the
// pad's clusters pin to the margins (justify-between) and the dead centre
// between them is space the playfield may own: VirtualControls then publishes
// --vcpad-h = 0 and the wrapper reserves nothing, reclaiming the band the
// side pad never uses (measured on DOUBLE DRAGON at 844x390: 3.03x of
// playfield area lost to a reserve the pad does not sit under). The release
// needs a REAL dead centre — a quarter of the bar's usable width between the
// edge clusters — so an overflowed row (one scaled block spanning the bar,
// #8775) or a near-touching full-pad pair keeps the old band law (#3986's
// height budget and #9218's street law stand untouched there). Pure, so
// padfitcheck pins it.
export const VPAD_SIDE_GAP_MIN = 0.25
export const sideBandRelease = (gapPx, usablePx) =>
    usablePx > 0 && gapPx >= usablePx * VPAD_SIDE_GAP_MIN
