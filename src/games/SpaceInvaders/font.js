// SPACE INVADERS bitmap font — the frame's single pixel language (#6549).
// The canvas used to mix crisp hand-placed sprites with smooth browser
// monospace fillText (anti-aliased slab serif at every size); every string
// now stamps from these 5x7 blocks, the same stamp idiom as the sprite rows
// and the era's character-ROM HUD. Glyphs are designed here, not traced from
// any machine's font (docs/ART.md: original art, generated in code).

export const GLYPH_W = 5
export const GLYPH_H = 7
export const GLYPH_ADV = 6 // 5px stem + 1px space

// 7 rows of 5 cells, '#' = lit. Upper-case only; the renderer upper-cases.
export const GLYPHS = {
    A: ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    B: ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
    C: ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
    D: ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
    E: ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
    F: ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
    G: ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
    H: ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
    J: ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
    K: ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
    L: ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
    M: ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
    N: ['#...#', '##..#', '#.#.#', '#.#.#', '#..##', '#...#', '#...#'],
    O: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    P: ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
    Q: ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
    R: ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
    S: ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
    T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
    U: ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    V: ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
    W: ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
    X: ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
    Y: ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
    Z: ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
    0: ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
    1: ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '#####'],
    2: ['.###.', '#...#', '....#', '..##.', '.#...', '#....', '#####'],
    3: ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
    4: ['#..#.', '#..#.', '#..#.', '#####', '...#.', '...#.', '...#.'],
    5: ['#####', '#....', '#....', '####.', '....#', '....#', '####.'],
    6: ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
    7: ['#####', '....#', '...#.', '..#..', '..#..', '..#..', '..#..'],
    8: ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
    9: ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
    ':': ['.....', '..#..', '..#..', '.....', '..#..', '..#..', '.....'],
    ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
}

// Width of `text` in device px at integer scale `scale`.
export const pixelTextWidth = (text, scale) =>
    text.length ? (text.length * GLYPH_ADV - 1) * scale : 0

// Stamp `text` in the pixel language. (x, y) is the anchor the old fillText
// calls used: y is the glyph baseline (caps sit on it), align is left/center/
// right against x. Unknown characters stamp nothing (never a tofu block).
export function drawPixelText(ctx, text, x, y, col, scale = 1, align = 'left') {
    const s = Math.max(1, Math.round(scale))
    const w = pixelTextWidth(text, s)
    const sx = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x)
    const top = Math.round(y) - GLYPH_H * s
    ctx.fillStyle = col
    for (let i = 0; i < text.length; i++) {
        const g = GLYPHS[text[i].toUpperCase()]
        if (!g) continue
        const gx = sx + i * GLYPH_ADV * s
        for (let r = 0; r < GLYPH_H; r++) {
            const row = g[r]
            for (let c = 0; c < GLYPH_W; c++) {
                if (row[c] === '#') ctx.fillRect(gx + c * s, top + r * s, s, s)
            }
        }
    }
}