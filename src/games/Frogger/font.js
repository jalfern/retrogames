// FROGGER pixel glyph font — the board's one type language (#6564 art pass).
//
// The frame is rect-only pixel sprites; every string used to be smooth
// antialiased `bold Npx monospace` fillText, a second language the pixel bar
// forbids (same gap closed on supermario-classic #6464, minesweeper #6551).
// This module draws every canvas string as integer rects from original
// 5x7 bitmaps — hand-drawn here, never traced from the cabinet's charset.
//
// Metric: 5 px glyph + 1 px gap = 6 px per char, 7 px tall, integer scale.
// `drawPixelText` keeps fillText's baseline semantics so the call sites keep
// their y coordinates: the bottom glyph row lands on y.

const G = {
    A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
    B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
    C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
    D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
    E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
    F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
    G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
    H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
    I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
    J: ['11111', '00010', '00010', '00010', '00010', '10010', '01100'],
    K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
    L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
    M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
    N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
    O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
    P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
    Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
    R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
    S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
    T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
    U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
    V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
    W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
    X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
    Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
    Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
    '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
    '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
    '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
    '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
    '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
    '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
    '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
    '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
    ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
    '\'': ['00100', '00100', '01000', '00000', '00000', '00000', '00000'],
    '-': ['00000', '00000', '00000', '01110', '00000', '00000', '00000'],
    '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
    '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
}

// Pre-parse to row bitmasks so a frame costs rects, not string scans.
const ROWS = {}
for (const ch of Object.keys(G)) ROWS[ch] = G[ch].map(r => parseInt(r, 2))

export const GLYPH_W = 5
export const GLYPH_H = 7
export const CHAR_W = 6 // glyph + gap

// True drawn width of a string — the attract rule-6 audit measures with this
// (estWidth), so the plate and the clip test see the real pixel extent.
export const pixelTextWidth = (text, scale) => (text.length * CHAR_W - 1) * scale

// Largest integer scale whose string fits `w * 0.92`, capped at maxScale.
export const fitScale = (text, w, maxScale) =>
    Math.max(1, Math.min(maxScale, Math.floor((w * 0.92) / (CHAR_W * text.length))))

// fillText-compatible baseline drawing: y is the baseline, the bottom glyph
// row lands on y. align 'center' centers on x, 'left' starts the first column.
export const drawPixelText = (ctx, text, x, y, scale, color, align = 'left') => {
    const str = String(text).toUpperCase()
    let px = align === 'center' ? Math.round(x - pixelTextWidth(str, scale) / 2) : Math.round(x)
    const top = Math.round(y - GLYPH_H * scale + scale)
    ctx.fillStyle = color
    for (const ch of str) {
        const rows = ROWS[ch] || ROWS[' ']
        for (let r = 0; r < GLYPH_H; r++) {
            const bits = rows[r]
            if (!bits) continue
            for (let c = 0; c < GLYPH_W; c++) {
                if (bits & (1 << (GLYPH_W - 1 - c)))
                    ctx.fillRect(px + c * scale, top + r * scale, scale, scale)
            }
        }
        px += CHAR_W * scale
    }
}
