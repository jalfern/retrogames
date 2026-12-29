// Vector stroke font (#7617) — every character on the Asteroids field is
// struck with the same beam language as the hulls and rocks: line segments on
// a 4x6 grid, overplotted wide-and-faint under a bright core so the letters
// read as phosphor (#5612/#3568 beam-burn doctrine). System-font fillText was
// the last paint-only surface on the field; docs/ART.md's vector bar says the
// beam draws everything, letters included.
//
// The glyphs are original: a stroke grid designed for this field, not a trace
// of any cabinet's character set. Draw-time only — no sim field, no hash.

const TRACK = 5 // advance per glyph: 4 units wide + 1 unit of tracking
const CAP = 6 // cap height in grid units, y down

export const STROKE_GLYPHS = {
    ' ': [],
    '+': [[[2, 1], [2, 5]], [[0.5, 3], [3.5, 3]]],
    // Comma — a short tail hanging under the baseline (#12452: "10,000").
    // The beam's wide overplot turns the bend into a head with a tail.
    ',': [[[2.4, 4.6], [1.5, 6.2], [2.0, 7.1]]],
    // Colon — two beam blobs on the center line, high and low (#12452:
    // "SHIFT: HYPERSPACE JUMP"). Short segments read as dots under the burn.
    ':': [[[2, 1.7], [2, 2.5]], [[2, 4.1], [2, 4.9]]],
    A: [[[0, 6], [2, 0], [4, 6]], [[1, 3.5], [3, 3.5]]],
    // B — two beveled bowls off the spine (the D family's cut corners), the
    // lower bowl a shade wider so the letter reads B and not a barred box (#12452).
    B: [[[0, 6], [0, 0], [2.8, 0], [4, 1.2], [4, 2.2], [2.9, 3.2], [0, 3.2]], [[0, 3.2], [3.1, 3.2], [4, 4.1], [4, 5.1], [3, 6], [0, 6]]],
    C: [[[4, 0], [0, 0], [0, 6], [4, 6]]],
    D: [[[0, 6], [0, 0], [3, 0], [4, 1.5], [4, 4.5], [3, 6], [0, 6]]],
    E: [[[4, 0], [0, 0], [0, 6], [4, 6]], [[0, 3], [3, 3]]],
    F: [[[4, 0], [0, 0], [0, 6]], [[0, 3], [3, 3]]],
    G: [[[4, 0], [0, 0], [0, 6], [4, 6], [4, 3.2], [2.2, 3.2]]],
    H: [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3], [4, 3]]],
    I: [[[1, 0], [3, 0]], [[2, 0], [2, 6]], [[1, 6], [3, 6]]],
    // J — the stem rides the right edge and hooks under to the left, the only
    // descender-letter the field strikes (#12452: "JUMP").
    J: [[[4, 0], [4, 4.8], [2.8, 6], [1.1, 6], [0, 4.9]]],
    K: [[[0, 0], [0, 6]], [[4, 0], [0, 3.2]], [[0, 3.2], [4, 6]]],
    L: [[[0, 0], [0, 6], [4, 6]]],
    M: [[[0, 6], [0, 0], [2, 2.4], [4, 0], [4, 6]]],
    N: [[[0, 6], [0, 0], [4, 6], [4, 0]]],
    O: [[[1, 0], [3, 0], [4, 1.2], [4, 4.8], [3, 6], [1, 6], [0, 4.8], [0, 1.2], [1, 0]]],
    P: [[[0, 6], [0, 0], [4, 0], [4, 3], [0, 3]]],
    R: [[[0, 6], [0, 0], [4, 0], [4, 3], [0, 3]], [[1.6, 3], [4, 6]]],
    S: [[[4, 0], [0, 0], [0, 3], [4, 3], [4, 6], [0, 6]]],
    T: [[[0, 0], [4, 0]], [[2, 0], [2, 6]]],
    U: [[[0, 0], [0, 4.8], [1.2, 6], [2.8, 6], [4, 4.8], [4, 0]]],
    V: [[[0, 0], [2, 6], [4, 0]]],
    W: [[[0, 0], [1, 6], [2, 2.2], [3, 6], [4, 0]]],
    // X — the two full diagonals, crossing at the waist like K's arm (#12452:
    // "EXTRA", "FIRE BACK", "HYPERSPACE").
    X: [[[0, 0], [4, 6]], [[4, 0], [0, 6]]],
    Y: [[[0, 0], [2, 3], [4, 0]], [[2, 3], [2, 6]]],
    0: [[[1, 0], [3, 0], [4, 1.2], [4, 4.8], [3, 6], [1, 6], [0, 4.8], [0, 1.2], [1, 0]], [[0.8, 4.8], [3.2, 1.2]]],
    1: [[[1, 1.4], [2, 0], [2, 6]]],
    2: [[[0, 0], [4, 0], [4, 3], [0, 3], [0, 6], [4, 6]]],
    3: [[[0, 0], [4, 0], [4, 6], [0, 6]], [[1.2, 3], [4, 3]]],
    4: [[[3, 0], [0, 4], [4, 4]], [[3, 0], [3, 6]]],
    5: [[[4, 0], [0, 0], [0, 3], [4, 3], [4, 6], [0, 6]]],
    6: [[[4, 0], [0, 0], [0, 6], [4, 6], [4, 3], [0, 3]]],
    7: [[[0, 0], [4, 0], [1.6, 6]]],
    8: [[[0, 0], [4, 0], [4, 6], [0, 6], [0, 0]], [[0, 3], [4, 3]]],
    9: [[[0, 3], [0, 0], [4, 0], [4, 6], [0, 6]], [[0, 3], [4, 3]]],
}

// Width in px of `text` struck at cap height `size`.
export function measureStrokeText(text, size) {
    return Math.max(0, text.length * TRACK - (TRACK - 4)) * (size / CAP)
}

// Strike `text` with the beam: one path, overplotted wide-and-faint under the
// bright core. (x, y) is the top-left / top-centre / top-right of the box
// depending on `align`; returns the drawn width.
export function drawStrokeText(ctx, text, x, y, size, opts = {}) {
    const { alpha = 1, color = '#eaf6ff', align = 'left' } = opts
    const s = size / CAP
    const w = measureStrokeText(text, size)
    let px = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x
    ctx.save()
    ctx.beginPath()
    for (const ch of String(text).toUpperCase()) {
        for (const stroke of STROKE_GLYPHS[ch] || STROKE_GLYPHS[' ']) {
            for (let p = 0; p < stroke.length; p++) {
                const gx = px + stroke[p][0] * s
                const gy = y + stroke[p][1] * s
                if (p === 0) ctx.moveTo(gx, gy)
                else ctx.lineTo(gx, gy)
            }
        }
        px += TRACK * s
    }
    ctx.strokeStyle = color
    ctx.globalAlpha = 0.25 * alpha
    ctx.lineWidth = Math.max(2, size * 0.24)
    ctx.stroke()
    ctx.globalAlpha = alpha
    ctx.lineWidth = Math.max(1.2, size * 0.1)
    ctx.stroke()
    ctx.globalAlpha = 1
    ctx.restore()
    return w
}