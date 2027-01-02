// GAUNTLET character-select geometry + tap test (issue #403).
// index.jsx draws the four hero cards from cardRect and answers touches
// with heroAt, so the pixels a finger hits and the pixels on screen are
// one definition — they cannot drift apart. gauntletcheck proves the
// test in plain Node.

export const CARD_W = 60
// scout round 2 (#13235): the card grew a fourth bar row (POWER), so the body
// grew with it — barYs[3] ends at CARD_Y+78 and the bottom margin stays 6.
export const CARD_H = 84
export const CARD_Y = 108
export const CARD_STEP = 72
export const FIRST_CARD_CX = 52

// One layout language for all four cards (issue #4299): a single portrait
// bounding box, one nameplate baseline, one bar rhythm — every offset measured
// off CARD_Y so the row reads as one system, not four magic numbers. The card
// body itself keeps coming from cardRect() so pixels on screen and pixels a
// finger hits remain one definition; this block is render-only and the
// hit-test constants above (CARD_W/H/Y/STEP, cardCenter, cardRect, heroAt)
// are deliberately untouched (gauntletcheck's select laws + the mutate guard).
export const CARD_LAYOUT = {
    artY: CARD_Y + 20,                                   // portrait centre (art spans +7..+33)
    artSize: 26,                                        // one portrait scale for every hero
    plateY: CARD_Y + 49,                                // nameplate baseline (glyphs +43..+50)
    plateSize: 7,
    digitY: CARD_Y + 12,                                // hero number, top-left corner
    barYs: [CARD_Y + 56, CARD_Y + 62, CARD_Y + 68, CARD_Y + 74], // hp / speed / range / power rows
    barH: 4,
    barW: 48,
    barDX: -24,                                         // bar left edge relative to card centre
}

export function cardCenter(i) { return FIRST_CARD_CX + i * CARD_STEP }

export function cardRect(i) {
    return { x: cardCenter(i) - CARD_W / 2, y: CARD_Y, w: CARD_W, h: CARD_H }
}

// which hero card a canvas-space (x, y) lands on, or null in the gaps
export function heroAt(x, y) {
    for (let i = 0; i < 4; i++) {
        const r = cardRect(i)
        if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i
    }
    return null
}
