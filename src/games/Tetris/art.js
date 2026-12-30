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
    // #12066 gap 2: the copy already promised exclamation marks ('TOP 3!', the
    // 'TETRIS!' / '25 LINES!' toasts) and the font silently blanked them.
    '!': ['010', '010', '010', '000', '010'],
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
// #9487 art pass: the step was #101010 (delta 16 from black) — a whisper at
// 3x and invisible at phone canvas scale, so the drop rhythm never reached
// the player's eye. One step up (#1c1c1c, delta 28) reads on any panel while
// the field still integrates to black at a glance.
export const WELL_GRID = '#1c1c1c'

export function wellLattice(ctx, x, y, cell, cols = 10, rows = 20) {
    ctx.fillStyle = WELL_GRID
    for (let c = 1; c < cols; c++) ctx.fillRect(x + c * cell, y, 1, rows * cell)
    for (let r = 1; r < rows; r++) ctx.fillRect(x, y + r * cell, cols * cell, 1)
}

// #6628: the marquee column is the cart's piece illustration. Each segment is
// a SINGLE piece — the 7 NES shapes in a fixed cycle, drawn from the same 8px
// beveled block tile and era palette — marching up the column at the same
// 1px/tick scroll as the old stripe. #8502: each piece now marches in its own
// slot — its own row height plus one uniform row of air — so the column is a
// continuous even cadence; the old fixed 4-row slot left the 3-row shapes an
// 8px dead band and O 16px, so the margins read as scattered slabs. The column
// is still 2-blocks wide and drawn the same way; no call site changes, the
// playing well is untouched — the pieces are art in the side margins.
const MARQUEE_PIECES = [
    { id: 1, cells: [[0, 0], [1, 0], [2, 0], [2, 1]] },   // L — 3 rows
    { id: 5, cells: [[0, 1], [1, 0], [1, 1], [2, 0]] },   // Z — 3 rows
    { id: 6, cells: [[0, 0], [1, 0], [2, 0], [3, 0]] },   // I — 4 rows
    { id: 3, cells: [[0, 0], [0, 1], [1, 0], [1, 1]] },   // O — 2 rows
    { id: 7, cells: [[0, 0], [1, 0], [2, 0], [1, 1]] },   // T — 3 rows (bar + short arm)
    { id: 2, cells: [[0, 1], [1, 1], [2, 0], [2, 1]] },   // J — 3 rows
    { id: 4, cells: [[0, 0], [1, 0], [1, 1], [2, 1]] },   // S — 3 rows
]

// #10619 art pass: the frame's void gets one environment step. The contact-
// sheet comparison showed this frame as the flattest rectangle on the shelf —
// uniform #000 edge to edge with texture only inside the well. A pre-baked
// phosphor falloff centred on the well gives the margins a barely-there light
// and the corners settle to true black: the same law as the well lattice
// (#5604) — texture, not a second palette. The well interior is painted over
// this (black fill + lattice), so the field still reads black at a glance and
// the lattice's contrast is untouched. Baked once, blitted per frame.
let AMBIENCE = null
export function frameAmbience(ctx, w, h, cx, cy) {
    if (!AMBIENCE) {
        AMBIENCE = document.createElement('canvas')
        AMBIENCE.width = w
        AMBIENCE.height = h
        const g = AMBIENCE.getContext('2d')
        const grad = g.createRadialGradient(cx, cy, 24, cx, cy, 168)
        grad.addColorStop(0, 'rgba(22,22,22,1)')
        grad.addColorStop(0.5, 'rgba(13,13,13,0.6)')
        grad.addColorStop(1, 'rgba(0,0,0,0)')
        g.fillStyle = grad
        g.fillRect(0, 0, w, h)
    }
    ctx.drawImage(AMBIENCE, 0, 0)
}

export function artColumn(ctx, x, y, h, t, s = 8) {
    const n = MARQUEE_PIECES.length
    // #8502: precompute each piece's slot — its own row height plus one
    // uniform row of air — and the cumulative offset of every slot within one
    // tiling cycle. The old fixed 4-row slot gave the 3-row shapes an 8px dead
    // band and O 16px; now the air is even. The row counts still sum to the
    // old 28, so the cycle height (and the 1px/tick march) is unchanged.
    const cum = []
    const slot = []
    let cycleH = 0
    for (const piece of MARQUEE_PIECES) {
        let rows = 0
        for (const [dr] of piece.cells) rows = Math.max(rows, dr + 1)
        cum.push(cycleH)
        slot.push((rows + 1) * s)
        cycleH += (rows + 1) * s
    }
    // The column marches up 1px/tick; tile the cycle across the window [y, y+h).
    // #12066 gap 4: the window edges are the canvas edges, and a piece tiled
    // across them used to be sliced mid-block by the clip — the march read as
    // pieces popping in and out of existence at the frame edge. Each cell now
    // dissolves over EDGE_FADE px (two block rows) into the void at either end,
    // so the column's language stays whole: it fades where the frame ends
    // instead of being cut. Draw-only — the sim, the march rate and the tile
    // geometry are untouched.
    const EDGE_FADE = 2 * s
    const off = t % cycleH
    const rMax = Math.ceil(h / cycleH) + 1
    for (let r = -1; r <= rMax; r++) {
        for (let j = 0; j < n; j++) {
            const yy = y + cum[j] + r * cycleH - off
            if (yy >= y + h || yy + slot[j] <= y) continue
            const piece = MARQUEE_PIECES[j]
            for (const [dr, dc] of piece.cells) {
                const cy = yy + dr * s
                const a = Math.min(1, (cy - y) / EDGE_FADE, (y + h - cy - s) / EDGE_FADE)
                if (a <= 0) continue
                ctx.globalAlpha = a
                ctx.drawImage(blockTile(piece.id), x + dc * s, cy, s, s)
            }
            ctx.globalAlpha = 1
        }
    }
}
