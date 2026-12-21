// font.js — the cabinet's video type: 5×7 block capitals, drawn as pixels.
//
// #9507 art audit. The 1981 cabinet had no fonts: every letter on the screen
// — SCORE, BONUS, HELP!, GAME OVER — was a grid of lit pixels. `fillText` with
// `monospace` never read as the machine (macOS Chrome maps it to Courier's
// hairline serifs — the #4318 law that retired the serif attract title), and
// every serif string left on the frame failed the five-second test. This is
// the same block face #4318 hand-built for the attract title, promoted to a
// module and completed to the characters the game actually draws, so the HUD,
// Pauline's call and the game-over card all ride one era face.
//
// Pure data + geometry: `blockWidth` / `drawBlockText` fill rects only, so
// kongcheck can pin the shapes in Node and the draw is crisp through any
// integer upscale (docs/ART.md: original pixel art in the era's style,
// generated in code — never a copy of the original's artwork).

export const ROWS = 7 // bitmap rows per glyph
export const COLS = 5 // bitmap columns per glyph
export const TRACK = 1 // letter tracking, in cells
export const SPACE = 3 // the word space, in cells

// One 5-bit row per bitmap row; bit COLS-1 is the leftmost cell.
export const GLYPHS = {
    A: [0b01110, 0b10001, 0b10001, 0b11111, 0b10001, 0b10001, 0b10001],
    B: [0b11110, 0b10001, 0b10001, 0b11110, 0b10001, 0b10001, 0b11110],
    C: [0b01110, 0b10001, 0b10000, 0b10000, 0b10000, 0b10001, 0b01110],
    D: [0b11110, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b11110],
    E: [0b11111, 0b10000, 0b10000, 0b11110, 0b10000, 0b10000, 0b11111],
    F: [0b11111, 0b10000, 0b10000, 0b11110, 0b10000, 0b10000, 0b10000],
    G: [0b01110, 0b10001, 0b10000, 0b10111, 0b10001, 0b10001, 0b01110],
    H: [0b10001, 0b10001, 0b10001, 0b11111, 0b10001, 0b10001, 0b10001],
    I: [0b11111, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b11111],
    J: [0b11111, 0b00010, 0b00010, 0b00010, 0b00010, 0b10010, 0b01100],
    K: [0b10001, 0b10010, 0b10100, 0b11000, 0b10100, 0b10010, 0b10001],
    L: [0b10000, 0b10000, 0b10000, 0b10000, 0b10000, 0b10000, 0b11111],
    M: [0b10001, 0b11011, 0b10101, 0b10101, 0b10001, 0b10001, 0b10001],
    N: [0b10001, 0b11001, 0b10101, 0b10011, 0b10001, 0b10001, 0b10001],
    O: [0b01110, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01110],
    P: [0b11110, 0b10001, 0b10001, 0b11110, 0b10000, 0b10000, 0b10000],
    R: [0b11110, 0b10001, 0b10001, 0b11110, 0b10100, 0b10010, 0b10001],
    S: [0b01110, 0b10001, 0b10000, 0b01110, 0b00001, 0b10001, 0b01110],
    T: [0b11111, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b00100],
    U: [0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01110],
    V: [0b10001, 0b10001, 0b10001, 0b10001, 0b10001, 0b01010, 0b00100],
    W: [0b10001, 0b10001, 0b10001, 0b10101, 0b10101, 0b10101, 0b01010],
    Y: [0b10001, 0b10001, 0b01010, 0b00100, 0b00100, 0b00100, 0b00100],
    0: [0b01110, 0b10001, 0b10011, 0b10101, 0b11001, 0b10001, 0b01110],
    1: [0b00100, 0b01100, 0b00100, 0b00100, 0b00100, 0b00100, 0b01110],
    2: [0b01110, 0b10001, 0b00001, 0b00110, 0b01000, 0b10000, 0b11111],
    3: [0b11111, 0b00010, 0b00100, 0b00010, 0b00001, 0b10001, 0b01110],
    4: [0b00010, 0b00110, 0b01010, 0b10010, 0b11111, 0b00010, 0b00010],
    5: [0b11111, 0b10000, 0b11110, 0b00001, 0b00001, 0b10001, 0b01110],
    6: [0b00110, 0b01000, 0b10000, 0b11110, 0b10001, 0b10001, 0b01110],
    7: [0b11111, 0b00001, 0b00010, 0b00100, 0b01000, 0b01000, 0b01000],
    8: [0b01110, 0b10001, 0b10001, 0b01110, 0b10001, 0b10001, 0b01110],
    9: [0b01110, 0b10001, 0b10001, 0b01111, 0b00001, 0b00010, 0b01100],
    '!': [0b00100, 0b00100, 0b00100, 0b00100, 0b00100, 0b00000, 0b00100],
    '-': [0b00000, 0b00000, 0b00000, 0b11111, 0b00000, 0b00000, 0b00000],
    '+': [0b00000, 0b00100, 0b00100, 0b11111, 0b00100, 0b00100, 0b00000],
    ' ': null,
}

// Width of `text` in cells (the capsule/measure unit — replaces 0.6em maths).
export function textCells(text) {
    let cells = 0
    for (const ch of text) cells += (ch === ' ' ? SPACE : COLS + TRACK)
    return cells - TRACK
}

// Pixel width of `text` at cell size p.
export const blockWidth = (text, p) => textCells(text) * p

// Draw `text` as block capitals. (x, y) is the anchor of the glyph box:
// align 'left' → x is the left edge, 'center' → the middle, 'right' → the
// right edge; y is always the TOP of the box. `shade` paints a right/bottom
// drop-shadow one cell out (the title's chunk); pass '' for flat text.
// Returns the drawn width in px.
export function drawBlockText(ctx, text, x, y, p, col, shade, align = 'left') {
    const w = blockWidth(text, p)
    let px = Math.round(x - (align === 'center' ? w / 2 : align === 'right' ? w : 0))
    const top = Math.round(y)
    for (const ch of text) {
        const g = GLYPHS[ch]
        if (g) {
            for (let r = 0; r < ROWS; r++) {
                for (let c = 0; c < COLS; c++) {
                    if (!(g[r] & (1 << (COLS - 1 - c)))) continue
                    const cx = px + c * p
                    const cy = top + r * p
                    if (shade) {
                        ctx.fillStyle = shade // drop-shade peeks right…
                        ctx.fillRect(cx + p, cy, p, p)
                        ctx.fillRect(cx, cy + p, p, p)
                    }
                    ctx.fillStyle = col
                    ctx.fillRect(cx, cy, p, p)
                }
            }
        }
        px += (ch === ' ' ? SPACE : COLS + TRACK) * p
    }
    return w
}