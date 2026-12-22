// pixfont — the party strip's bitmap pixel font (TEN-DEEP #9913).
//
// The foot strip used to paint its names and figures through canvas `fillText`
// at 5-7 px. At that size the browser's text anti-aliasing fringes every 1 px
// stroke: the glyph rasterises as a 3-4 px smear with half-intensity pixels on
// both edges, so a name reads doubled and crushed in every frame at every
// scale — the one place in the frame that is not built from the same exact
// integer `fillRect` language as everything else (docs/ART.md, one pixel
// language). These glyphs are drawn as whole pixels instead: 3 wide, 5 tall,
// advance 4 (3 + one space column), scale 1 by default. No anti-aliasing can
// touch a fillRect, so the strip is as crisp as the keep it sits under.
//
// Original bitmaps, hand-set on the 3x5 grid (letterforms in the public
// pixel-font tradition, not traced from any font or game). Browser-free on
// purpose: width and fit are pure integer math, provable in `tendeepcheck`
// (pure Node, no canvas) the way hudfit.js was for #1282 — measuring, never
// assuming, is kept; only the raster is now ours.

// char -> five row strings of three cells ('#' ink, '.' blank)
export const GLYPHS = {
    A: ['.#.', '#.#', '###', '#.#', '#.#'],
    B: ['##.', '#.#', '##.', '#.#', '##.'],
    C: ['.##', '#..', '#..', '#..', '.##'],
    D: ['##.', '#.#', '#.#', '#.#', '##.'],
    E: ['###', '#..', '##.', '#..', '###'],
    F: ['###', '#..', '##.', '#..', '#..'],
    G: ['.##', '#..', '#.#', '#.#', '.##'],
    H: ['#.#', '#.#', '###', '#.#', '#.#'],
    I: ['###', '.#.', '.#.', '.#.', '###'],
    J: ['..#', '..#', '..#', '#.#', '.#.'],
    K: ['#.#', '##.', '#..', '##.', '#.#'],
    L: ['#..', '#..', '#..', '#..', '###'],
    M: ['#.#', '###', '#.#', '#.#', '#.#'],
    N: ['#.#', '###', '###', '#.#', '#.#'],
    O: ['.##', '#.#', '#.#', '#.#', '.##'],
    P: ['##.', '#.#', '##.', '#..', '#..'],
    Q: ['.##', '#.#', '#.#', '##.', '.##'],
    R: ['##.', '#.#', '##.', '#.#', '#..'],
    S: ['.##', '#..', '.##', '..#', '##.'],
    T: ['###', '.#.', '.#.', '.#.', '.#.'],
    U: ['#.#', '#.#', '#.#', '#.#', '.##'],
    V: ['#.#', '#.#', '#.#', '#.#', '.#.'],
    W: ['#.#', '#.#', '###', '###', '#.#'],
    X: ['#.#', '#.#', '.#.', '#.#', '#.#'],
    Y: ['#.#', '#.#', '.#.', '.#.', '.#.'],
    Z: ['###', '..#', '.#.', '#..', '###'],
    0: ['###', '#.#', '#.#', '#.#', '###'],
    1: ['.#.', '##.', '.#.', '.#.', '###'],
    2: ['##.', '..#', '.#.', '#..', '###'],
    3: ['###', '..#', '.##', '..#', '###'],
    4: ['#.#', '#.#', '###', '..#', '..#'],
    5: ['###', '#..', '###', '..#', '###'],
    6: ['.##', '#..', '###', '#.#', '.##'],
    7: ['###', '..#', '.#.', '#..', '#..'],
    8: ['.##', '#.#', '.##', '#.#', '.##'],
    9: ['###', '#.#', '###', '..#', '###'],
    '/': ['..#', '..#', '.#.', '#..', '#..'],
    '-': ['...', '...', '###', '...', '...'],
    '.': ['...', '...', '...', '...', '.#.'],
}

// Exact width: one advance (4 px at scale 1) per character, no trailing space.
export const pixWidth = (text, scale = 1) => (text.length === 0 ? 0 : text.length * 4 * scale - scale)

// Cut characters from the end until `text` fits `maxW` — the #1282 overflow
// guard, in integers. A name never spills past its panel into its neighbour.
export const fitPix = (text, maxW, scale = 1) => {
    let out = text
    while (out.length > 0 && pixWidth(out, scale) > maxW) out = out.slice(0, -1)
    return out
}

// Paint `text` at (x, y) in whole pixels. Unknown characters advance but draw
// nothing, so a stray glyph can never corrupt the row's width contract.
export const paintPix = (ctx, text, x, y, scale = 1, color = '#fff') => {
    ctx.fillStyle = color
    for (let i = 0; i < text.length; i++) {
        const g = GLYPHS[text[i]]
        if (!g) continue
        const gx = x + i * 4 * scale
        for (let r = 0; r < 5; r++) {
            const row = g[r]
            for (let c = 0; c < 3; c++) {
                if (row[c] === '#') ctx.fillRect(gx + c * scale, y + r * scale, scale, scale)
            }
        }
    }
}