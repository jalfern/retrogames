// numerals.js — the machine's video type, drawn as blocks (#3536).
//
// The 1972 table had no fonts. Its score was drawn by the video circuit as
// seven-segment digits — bar segments with visible gaps — and that blocky
// face is what people remember. `fillText(..., 'monospace')` never read as
// the machine; these bars do. Pure geometry (digitRects / titleRects) lives
// here so pongcheck §numerals can pin the shapes in Node; the draw helpers
// just fill the same rects.

// Which of the seven bars (a top, b top-right, c bottom-right, d bottom,
// e bottom-left, f top-left, g middle) each digit lights.
export const SEG = {
    0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc',
    5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg',
}

export const digitSegments = (d) => SEG[d] || ''

const SEG_W = 0.52 // digit width as a fraction of height (the machine's proportion)

// Segment bars for one digit in a local box (0,0)-(w,h). Bar thickness is
// h/8, gaps h/16 — the notches between segments are the whole look, so no
// two bars may touch: verticals run strictly between the horizontal bars.
export function digitRects(d, h) {
    const on = digitSegments(d)
    const w = Math.round(h * SEG_W)
    const t = Math.max(2, Math.round(h / 8))
    const g = Math.max(1, Math.round(h / 16))
    const mid = Math.round((h - t) / 2) // middle bar's y
    const half = Math.max(2, mid - t - 2 * g) // vertical bar length, gapped both ends
    const r = []
    if (on.includes('a')) r.push([g, 0, w - 2 * g, t])
    if (on.includes('f')) r.push([0, t + g, t, half])
    if (on.includes('b')) r.push([w - t, t + g, t, half])
    if (on.includes('g')) r.push([g, mid, w - 2 * g, t])
    if (on.includes('e')) r.push([0, mid + t + g, t, half])
    if (on.includes('c')) r.push([w - t, mid + t + g, t, half])
    if (on.includes('d')) r.push([g, h - t, w - 2 * g, t])
    return { w, rects: r }
}

// Width of one score face — the same layout drawBlockScore fills (one or two
// digits plus the inner gap), shared so the band layout computes without
// drawing. Every digit box is h*SEG_W wide, so the face width is arithmetic.
export function scoreWidth(n, h) {
    const s = String(((Math.round(n) % 100) + 100) % 100)
    const w = digitRects(0, h).w
    const gap = Math.round(h * 0.18)
    return s.length * w + gap * (s.length - 1)
}

// The machine's scoreboard band (#7326): the 1972 video circuit drew the
// score as ONE centered pair of seven-segment faces at the top of the tube —
// not two corner footnotes. Returns each face's center x so drawBlockScore's
// own centering places them; the air between the faces is a fixed fraction of
// the digit height, so the pair reads as one scoreboard on any table width.
export function scorePairCx(nL, nR, h, w) {
    const wl = scoreWidth(nL, h)
    const wr = scoreWidth(nR, h)
    const air = Math.round(h * 0.4)
    const total = wl + air + wr
    const x0 = Math.round(w / 2 - total / 2)
    return { left: x0 + Math.round(wl / 2), right: x0 + total - Math.round(wr / 2) }
}

// A score centered at cx, top at y. One digit below ten, two above — the
// field centers like the port's fillText did, so layout never shifts.
// Honest wrap (#3576): a score past 99 cycles 00–99 like the 1972 video
// counter did — never lies by pinning the digits to 99.
export function drawBlockScore(ctx, cx, y, n, h, color) {
    const s = String(((Math.round(n) % 100) + 100) % 100)
    const gap = Math.round(h * 0.18)
    const rects = [...s].map((d) => digitRects(Number(d), h))
    const total = scoreWidth(n, h)
    ctx.fillStyle = color
    let x = Math.round(cx - total / 2)
    for (const r of rects) {
        for (const [rx, ry, rw, rh] of r.rects) ctx.fillRect(x + rx, Math.round(y + ry), rw, rh)
        x += r.w + gap
    }
}

// 5×7 pixel letters — the machine's whole video type (#8447): the P·O·N·G
// word-mark plus the body face every chrome line is set in, so the frame
// speaks one type instead of mixing the word-mark with browser monospace.
// (Rows of the era's video blocks; original artwork, drawn here, never copied.)
export const TITLE_GLYPHS = {
    P: ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X....', 'X....', 'X....'],
    O: ['.XXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    N: ['X...X', 'XX..X', 'X.X.X', 'X..XX', 'X...X', 'X...X', 'X...X'],
    G: ['.XXX.', 'X...X', 'X....', 'X..XX', 'X...X', 'X...X', '.XXX.'],
    A: ['.XXX.', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    B: ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X...X', 'X...X', 'XXXX.'],
    C: ['.XXX.', 'X...X', 'X....', 'X....', 'X....', 'X...X', '.XXX.'],
    D: ['XXXX.', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'XXXX.'],
    E: ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'XXXXX'],
    F: ['XXXXX', 'X....', 'X....', 'XXXX.', 'X....', 'X....', 'X....'],
    H: ['X...X', 'X...X', 'X...X', 'XXXXX', 'X...X', 'X...X', 'X...X'],
    I: ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', 'XXXXX'],
    J: ['..XXX', '...X.', '...X.', '...X.', '...X.', 'X..X.', '.XX..'],
    K: ['X...X', 'X..X.', 'X.X..', 'XX...', 'X.X..', 'X..X.', 'X...X'],
    L: ['X....', 'X....', 'X....', 'X....', 'X....', 'X....', 'XXXXX'],
    M: ['X...X', 'XX.XX', 'X.X.X', 'X.X.X', 'X...X', 'X...X', 'X...X'],
    Q: ['.XXX.', 'X...X', 'X...X', 'X...X', 'X.X.X', 'X..X.', '.XX.X'],
    R: ['XXXX.', 'X...X', 'X...X', 'XXXX.', 'X.X..', 'X..X.', 'X...X'],
    S: ['.XXXX', 'X....', 'X....', '.XXX.', '....X', '....X', 'XXXX.'],
    T: ['XXXXX', '..X..', '..X..', '..X..', '..X..', '..X..', '..X..'],
    U: ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.XXX.'],
    V: ['X...X', 'X...X', 'X...X', 'X...X', 'X...X', '.X.X.', '..X..'],
    W: ['X...X', 'X...X', 'X...X', 'X.X.X', 'X.X.X', 'XX.XX', 'X...X'],
    X: ['X...X', 'X...X', '.X.X.', '..X..', '.X.X.', 'X...X', 'X...X'],
    Y: ['X...X', 'X...X', '.X.X.', '..X..', '..X..', '..X..', '..X..'],
    Z: ['XXXXX', '....X', '...X.', '..X..', '.X...', 'X....', 'XXXXX'],
    0: ['.XXX.', 'X...X', 'X..XX', 'X.X.X', 'XX..X', 'X...X', '.XXX.'],
    1: ['..X..', '.XX..', '..X..', '..X..', '..X..', '..X..', '.XXX.'],
    2: ['.XXX.', 'X...X', '....X', '...X.', '..X..', '.X...', 'XXXXX'],
    3: ['XXXX.', '....X', '....X', '.XXX.', '....X', '....X', 'XXXX.'],
    4: ['...X.', '..XX.', '.X.X.', 'X..X.', 'XXXXX', '...X.', '...X.'],
    5: ['XXXXX', 'X....', 'XXXX.', '....X', '....X', 'X...X', '.XXX.'],
    6: ['.XXX.', 'X....', 'X....', 'XXXX.', 'X...X', 'X...X', '.XXX.'],
    7: ['XXXXX', '....X', '...X.', '..X..', '..X..', '..X..', '..X..'],
    8: ['.XXX.', 'X...X', 'X...X', '.XXX.', 'X...X', 'X...X', '.XXX.'],
    9: ['.XXX.', 'X...X', 'X...X', '.XXXX', '....X', '....X', '.XXX.'],
    '-': ['.....', '.....', '.....', 'XXXX.', '.....', '.....', '.....'],
    '—': ['.....', '.....', '.....', 'XXXXX', '.....', '.....', '.....'],
    ':': ['.....', '..X..', '..X..', '.....', '..X..', '..X..', '.....'],
    '/': ['....X', '....X', '...X.', '..X..', '.X...', 'X....', 'X....'],
    '<': ['...X.', '..X..', '.X...', 'X....', '.X...', '..X..', '...X.'],
    '>': ['.X...', '..X..', '...X.', '....X', '...X.', '..X..', '.X...'],
    ' ': ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
}

// Lit cells for a word-mark, unit grid; one cell is (h/7)² on screen.
const TITLE_GAP = 1 // fixed one-cell letter gap — never scales with cell size

export function titleRects(text, h) {
    const cell = h / 7
    const cells = []
    let cols = 0
    for (const ch of text) {
        const g = TITLE_GLYPHS[ch] || TITLE_GLYPHS[' ']
        g.forEach((row, ry) => {
            for (let rx = 0; rx < 5; rx++) if (row[rx] === 'X') cells.push([cols + rx, ry])
        })
        cols += 5 + TITLE_GAP
    }
    return { w: (cols - TITLE_GAP) * cell, h: cell * 7, cell, cells }
}

// Largest word-mark height that still fits 92% of a w-wide canvas — at the
// small end (667×375 phone table, 242px wide) a fixed 64px title clipped the
// P and G; the mark must shrink with the cabinet.
export const titleFit = (w, h) => {
    const ratio = titleRects('PONG', 7).w / 7 // ≈ 23/7, height-independent
    return Math.floor(Math.min(h * 0.13, 64, (w * 0.92) / ratio))
}

// Word-mark centered at cx, baseline-ish bottom at y.
export function drawBlockTitle(ctx, cx, y, text, h, color) {
    const t = titleRects(text, h)
    const x0 = Math.round(cx - t.w / 2)
    const y0 = Math.round(y - t.h)
    ctx.fillStyle = color
    for (const [gx, gy] of t.cells) {
        ctx.fillRect(x0 + Math.round(gx * t.cell), y0 + Math.round(gy * t.cell), Math.ceil(t.cell), Math.ceil(t.cell))
    }
}

// ------------------------------------------------------------- body type ----
// The same 5×7 blocks set as body text (#8447): every chrome line — plates,
// selector labels, the quit card — speaks the word-mark's type, so the frame
// has one voice. Width is arithmetic (letter = 5 cells + 1 gap), so plates
// and audits can measure a line without drawing it.

export const blockLineWidth = (text, h) => ((6 * text.length - 1) / 7) * h

// Largest block height that fits `text` in maxW — the body face shrinks with
// the cabinet like titleFit does for the word-mark (a 24-letter info line on
// a 242px phone canvas must not clip the frame edge).
export function blockLineFit(text, h, maxW) {
    const n = 6 * text.length - 1
    const hh = blockLineWidth(text, h) > maxW ? Math.max(5, (maxW * 7) / n) : h
    return { h: hh, w: (n / 7) * hh }
}

// A line of body type centered at cx, TOP at yTop (drawBlockTitle anchors the
// bottom; body lines anchor the top because plates stack under them). Returns
// the fitted metrics so a caller can size a plate before drawing.
export function drawBlockLine(ctx, cx, yTop, text, h, color, maxW = Infinity) {
    const m = blockLineFit(text, h, maxW)
    const t = titleRects(text, m.h)
    const x0 = Math.round(cx - t.w / 2)
    const y0 = Math.round(yTop)
    ctx.fillStyle = color
    for (const [gx, gy] of t.cells) {
        ctx.fillRect(x0 + Math.round(gx * t.cell), y0 + Math.round(gy * t.cell), Math.ceil(t.cell), Math.ceil(t.cell))
    }
    return m
}
