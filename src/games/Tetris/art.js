// TETRIS (NES) — runtime art. Blocks, panel chrome and a 3x5 bitmap font,
// all generated in code. Imports nothing browser-hostile except the canvas.

export const NES = [
    null,
    '#f83800', // L  orange-red
    '#0000f8', // J  blue
    '#f8d800', // O  yellow
    '#00b800', // S  green
    '#f80000', // Z  red
    '#00e8f8', // I  cyan
    '#a800cc', // T  purple
    null,
    '#7c7c7c', // 9  B-TYPE rubble (issue #4265) — neutral grey, no piece owns it
]

const TILES = new Map()

function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16)
    const r = Math.min(255, Math.max(0, Math.round(((n >> 16) & 255) * f)))
    const g = Math.min(255, Math.max(0, Math.round(((n >> 8) & 255) * f)))
    const b = Math.min(255, Math.max(0, Math.round((n & 255) * f)))
    return `rgb(${r},${g},${b})`
}

// #5143: multiplicative brightening keeps a hue's saturation where the hue has
// a non-zero second channel, but a zero-channel primary (#f80000, #0000f8)
// cannot brighten multiplicatively — its "highlight" came back identical to
// the base, so red and blue carried half a bevel while the rest of the frame
// read crisply. Those get a tint fallback: every colour now carries the same
// visible chamfer, and the saturated ones keep their punch.
function bevelTone(hex, mul, tint) {
    const n = parseInt(hex.slice(1), 16)
    const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
    const out = ch.map((v) => Math.min(255, Math.round(v * mul)))
    // only fall back when the multiply moved nothing VISIBLE (a zero-channel
    // primary's top channel is already at the clamp: Δ of a few is noise)
    if (out.some((v, i) => Math.abs(v - ch[i]) > 12)) return `rgb(${out[0]},${out[1]},${out[2]})`
    const t = ch.map((v) => Math.round(v + (255 - v) * tint))
    return `rgb(${t[0]},${t[1]},${t[2]})`
}

// One NES block: bevelled tile with the inner square, drawn once per colour
// into an offscreen canvas and blitted per cell. Crisp 1px chamfer — light
// top-left, dark bottom-right — over the base face, with the era's sheen
// square centred. The chamfer also draws the stack grid: a tile's dark edge
// meets the next tile's light edge, one pixel each way.
export function blockTile(id) {
    if (TILES.has(id)) return TILES.get(id)
    const base = NES[id]
    const c = document.createElement('canvas')
    c.width = 8
    c.height = 8
    const g = c.getContext('2d')
    g.fillStyle = base
    g.fillRect(0, 0, 8, 8)
    g.fillStyle = bevelTone(base, 1.55, 0.5)
    g.fillRect(0, 0, 8, 1); g.fillRect(0, 0, 1, 8)
    g.fillStyle = shade(base, 0.5)
    g.fillRect(0, 7, 8, 1); g.fillRect(7, 0, 1, 8)
    g.fillStyle = bevelTone(base, 1.25, 0.25)
    g.fillRect(3, 3, 3, 3)
    TILES.set(id, c)
    return c
}

const FONT = {
    '0': ['111', '101', '101', '101', '111'], '1': ['010', '110', '010', '010', '111'],
    '2': ['111', '001', '111', '100', '111'], '3': ['111', '001', '111', '001', '111'],
    '4': ['101', '101', '111', '001', '001'], '5': ['111', '100', '111', '001', '111'],
    '6': ['111', '100', '111', '101', '111'], '7': ['111', '001', '010', '010', '010'],
    '8': ['111', '101', '111', '101', '111'], '9': ['111', '101', '111', '001', '111'],
    A: ['010', '101', '111', '101', '101'], B: ['110', '101', '110', '101', '110'],
    C: ['011', '100', '100', '100', '011'], D: ['110', '101', '101', '101', '110'],
    E: ['111', '100', '111', '100', '111'], F: ['111', '100', '111', '100', '100'],
    G: ['011', '100', '101', '101', '011'], H: ['101', '101', '111', '101', '101'],
    I: ['111', '010', '010', '010', '111'], J: ['001', '001', '001', '101', '010'],
    K: ['101', '110', '100', '110', '101'], L: ['100', '100', '100', '100', '111'],
    M: ['101', '111', '111', '101', '101'], N: ['101', '111', '111', '111', '101'],
    O: ['010', '101', '101', '101', '010'], P: ['110', '101', '110', '100', '100'],
    Q: ['010', '101', '101', '110', '011'], R: ['110', '101', '110', '110', '101'],
    S: ['011', '100', '010', '001', '110'], T: ['111', '010', '010', '010', '010'],
    U: ['101', '101', '101', '101', '111'], V: ['101', '101', '101', '101', '010'],
    W: ['101', '101', '111', '111', '101'], X: ['101', '101', '010', '101', '101'],
    Y: ['101', '101', '010', '010', '010'], Z: ['111', '001', '010', '100', '111'],
    '-': ['000', '000', '111', '000', '000'], ':': ['000', '010', '000', '010', '000'],
    '.': ['000', '000', '000', '000', '010'], '/': ['001', '001', '010', '100', '100'],
    '+': ['000', '010', '111', '010', '000'], ' ': ['000', '000', '000', '000', '000'],
}

export function text5(ctx, str, x, y, color = '#fff', scale = 1) {
    ctx.fillStyle = color
    let cx = x
    for (const ch of String(str).toUpperCase()) {
        const glyph = FONT[ch] || FONT[' ']
        for (let r = 0; r < 5; r++) {
            for (let c = 0; c < 3; c++) {
                if (glyph[r][c] === '1') ctx.fillRect(cx + c * scale, y + r * scale, scale, scale)
            }
        }
        cx += 4 * scale
    }
    return cx
}

export function textWidth(str, scale = 1) {
    return String(str).length * 4 * scale - scale
}

// Pixel cursor for the setup screens (#4267): a solid direction arrow, 5px on
// its axis — the same bevel-free block language as the font. dir: the point
// the arrow aims at.
export function cursorArrow(ctx, x, y, dir = 'right', color = '#f8f8f8') {
    ctx.fillStyle = color
    const w = (i) => 3 - Math.abs(2 - i) // [1,2,3,2,1] — half-width per step row
    for (let i = 0; i < 5; i++) {
        if (dir === 'right') ctx.fillRect(x, y + i, w(i), 1)
        else if (dir === 'left') ctx.fillRect(x + 3 - w(i), y + i, w(i), 1)
        else if (dir === 'up') ctx.fillRect(x + i, y, 1, w(i))
        else ctx.fillRect(x + i, y + 3 - w(i), 1, w(i))
    }
}

// #5604: the well stops being a void. A near-black cell lattice — the NES
// grayscale family, one pixel per cell boundary, the frame's own 1px stroke
// language — gives the playfield a surface and the columns a readable drop
// rhythm under the blocks. The well still reads black at a glance; this is
// texture, not a second palette. Drawn after the black fill, before the blits.
export const WELL_GRID = '#101010'

export function wellLattice(ctx, x, y, cell, cols = 10, rows = 20) {
    ctx.fillStyle = WELL_GRID
    for (let c = 1; c < cols; c++) ctx.fillRect(x + c * cell, y, 1, rows * cell)
    for (let r = 1; r < rows; r++) ctx.fillRect(x, y + r * cell, cols * cell, 1)
}

// The marquee column of coloured blocks, like the NES side art.
export function artColumn(ctx, x, y, h, t, s = 8) {
    const seq = [1, 5, 6, 3, 7, 2, 4]
    let yy = y - (t % s)
    let i = Math.floor(t / s)
    while (yy < y + h) {
        const id = (((seq[((i % seq.length) + seq.length) % seq.length]) - 1) % 7) + 1
        ctx.drawImage(blockTile(id), x, yy, s, s)
        ctx.drawImage(blockTile(id), x + s, yy, s, s)
        yy += s
        i++
    }
}
