// hud.js — the phone-portrait HUD/toast layout law (#13424, gap Britannia#0).
//
// The #1147 letterbox fit shrinks the whole 1280x720 view; on a 390x844 glass
// the fit is 0.3047, so the HUD bar's 15px rows land at ~4.6 CSS px and the
// 18px toast — which carries every teaching line: the captain's fare, the moon
// refusal, the shrine landing, the tithe — at ~5.5. A player cannot read the
// purse they are being charged or the road the moon just named. #13388 grew
// the MENU inside the view by UI_K_PHONE whenever a coarse pointer fits the
// canvas under half size; this module is the same law for the bar and the
// toast: one factor (uiK, read from the live fit every frame), and geometry
// that flows at MEASURED widths instead of the desktop's absolute x stations —
// which assume 15px text across 1280 view px and would collide at ~2x text.
//
// Pure (no canvas): the painter runs these with the live measureText; the
// check runs them with the booked 0.6em monospace advance. Same algorithm,
// same law — the only divergence is estimate error, booked with slack in
// britanniacheck's phone arithmetic.
//
// Desktop and landscape (fit >= 0.5, K=1) never enter these paths: index.jsx
// keeps its literal stations and stays byte-identical.

// Greedy left-to-right flow: items land on rows, wrapping when the next item
// would pass maxWidth. headW is row 0's occupied head (the title) — the first
// item on a row always lands, whatever the width (items are never DROPPED;
// the booked arithmetic proves no single item exceeds the plate). Returns
// rows of { it, x } — x is the item's left edge within the row, head included.
export function flowRows(items, widthOf, gap, maxWidth, headW = 0) {
    const rows = [[]]
    let x = headW
    for (const it of items) {
        const w = widthOf(it)
        if (rows[rows.length - 1].length > 0 && x + gap + w > maxWidth) {
            rows.push([])
            x = 0
        }
        rows[rows.length - 1].push({ it, x })
        x += w + gap
    }
    return rows
}

// Greedy word wrap for the toast: the plate grows up from the booked bottom
// gap instead of the words running off it. A word longer than maxW is placed
// as its own line (never dropped); the booked longest word sits well under
// the plate. Returns the lines in order; an empty message yields [''].
export function wrapLines(msg, widthOf, maxW) {
    const words = String(msg).split(' ')
    const lines = []
    let cur = ''
    for (const wd of words) {
        const next = cur ? `${cur} ${wd}` : wd
        if (cur && widthOf(next) > maxW) { lines.push(cur); cur = wd } else cur = next
    }
    if (cur) lines.push(cur)
    return lines.length ? lines : [String(msg)]
}
