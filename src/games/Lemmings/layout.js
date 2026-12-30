// LEMMINGS-LITE — first-run layout, shared with `lemcheck` (#422 items 3-5).
//
// Plain data so the audit can gate it in Node: the dock height that keeps the
// skill bar off the playfield, the HUD count wording, and the badge colors
// that make climbers/diggers readable at a glance. The attract copy moved to
// ./attract.js in the #365 rule-6 sweep (one cycling message, no wall).

export const LAYOUT = {
    panelReserve: 178,                     // px docked ABOVE the canvas while playing (#3132: off the pad zone)
    // Scout round 3 (#12503): the tall dock above is sized for a phone PORTRAIT
    // and a desktop — on a LANDSCAPE phone (~390px tall) it eats 46% of the
    // screen and the fit's integer backing scale then halves the board to
    // 192x108 CSS while the sides stand empty. A short viewport gets a compact
    // dock instead (panel 64, HUD 112, reserve 144): the stage keeps >= 216px
    // and the board holds full scale, 384x216 CSS.
    dockShort: { panelTop: 64, hudTop: 112, reserve: 144 },
    // #12512 (scout round 3 gap, #12503): the panel's content measures 466px
    // wide (NUKE + six skill chips + the SPEED DIAL group + PAUSE + FF), so on
    // a phone PORTRAIT the tail runs off the right edge behind an
    // `overflow-x-auto` scroll — PAUSE and FF invisible until the swipe is
    // discovered. Below 480px the panel wraps to two rows (skills above,
    // dial/PAUSE/FF below) and the dock yields the second row's height, so the
    // HUD row and the stage never fight the wrap. 38 = one 36px row + the 2px
    // row gap (measured, panel-probe #12512).
    panelWrapExtra: 38,
    // #12516 (scout round 3 gap, #12503): the HUD row is ONE flex row — level
    // name, clock bar, OUT/IN PLAY/LOST counts, score — and at 390px the name
    // (the row's only min-w-0 item) truncated to `1. …` under max-w-[38vw]
    // while the score jammed against the counts. Below 480px the row splits
    // into two (name + clock above, counts + score below) and the dock's
    // reserve yields the second row's height so the stage still clears it.
    // 22 = the two-row stack (20px name row + 2px gap + 28px score row) minus
    // the single row it replaces (measured, hud-probe #12516).
    hudNarrowExtra: 22,
    badge: { climber: '#ffd83d', digger: '#9ad6ff' },
    hud: { pre: 'IN PLAY ', mid: ' · LOST ' },
}
