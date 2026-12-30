// THE SMILEY WALL — the look. A vector title, so it renders at screen
// resolution with the vector-monitor language: a black void, the maze drawn as
// merged neon edge segments (double-stroke glow — no scanlines, no flat
// fills), and a hand-built stroke font for every glyph on screen. The cast is
// ours: a white runner, green wanderers, red chasers, orange shooters, and the
// bouncing smiley. Everything generated in code, nothing borrowed.

import { CELL, COLS, ROWS, OX, OY, W, H, WALL, EXIT_CELL, cellCenter, robotPos } from './sim.js'

// ---- the stroke font: 4 wide x 6 tall, segments [x1,y1,x2,y2] -------------
const FONT = {
    A: [[0, 6, 2, 0], [2, 0, 4, 6], [1, 3.5, 3, 3.5]],
    B: [[0, 0, 0, 6], [0, 0, 3, 0], [3, 0, 4, 1], [4, 1, 4, 2], [4, 2, 3, 3], [3, 3, 0, 3], [0, 3, 3, 3], [3, 3, 4, 4], [4, 4, 4, 5], [4, 5, 3, 6], [3, 6, 0, 6]],
    C: [[4, 1, 3, 0], [3, 0, 1, 0], [1, 0, 0, 1], [0, 1, 0, 5], [0, 5, 1, 6], [1, 6, 3, 6], [3, 6, 4, 5]],
    D: [[0, 0, 0, 6], [0, 0, 3, 0], [3, 0, 4, 1], [4, 1, 4, 5], [4, 5, 3, 6], [3, 6, 0, 6]],
    E: [[4, 0, 0, 0], [0, 0, 0, 6], [0, 6, 4, 6], [0, 3, 3, 3]],
    F: [[4, 0, 0, 0], [0, 0, 0, 6], [0, 3, 3, 3]],
    G: [[4, 1, 3, 0], [3, 0, 1, 0], [1, 0, 0, 1], [0, 1, 0, 5], [0, 5, 1, 6], [1, 6, 3, 6], [3, 6, 4, 5], [4, 5, 4, 3], [4, 3, 2, 3]],
    H: [[0, 0, 0, 6], [4, 0, 4, 6], [0, 3, 4, 3]],
    I: [[1, 0, 3, 0], [2, 0, 2, 6], [1, 6, 3, 6]],
    J: [[1, 0, 4, 0], [3, 0, 3, 5], [3, 5, 2, 6], [2, 6, 1, 6], [1, 6, 0, 5]],
    K: [[0, 0, 0, 6], [4, 0, 0, 3], [0, 3, 4, 6]],
    L: [[0, 0, 0, 6], [0, 6, 4, 6]],
    M: [[0, 6, 0, 0], [0, 0, 2, 2], [2, 2, 4, 0], [4, 0, 4, 6]],
    N: [[0, 6, 0, 0], [0, 0, 4, 6], [4, 6, 4, 0]],
    O: [[1, 0, 3, 0], [3, 0, 4, 1], [4, 1, 4, 5], [4, 5, 3, 6], [3, 6, 1, 6], [1, 6, 0, 5], [0, 5, 0, 1], [0, 1, 1, 0]],
    P: [[0, 6, 0, 0], [0, 0, 3, 0], [3, 0, 4, 1], [4, 1, 4, 2.5], [4, 2.5, 3, 3.5], [3, 3.5, 0, 3.5]],
    Q: [[1, 0, 3, 0], [3, 0, 4, 1], [4, 1, 4, 5], [4, 5, 3, 6], [3, 6, 1, 6], [1, 6, 0, 5], [0, 5, 0, 1], [0, 1, 1, 0], [2.5, 4.5, 4, 6.5]],
    R: [[0, 6, 0, 0], [0, 0, 3, 0], [3, 0, 4, 1], [4, 1, 4, 2.5], [4, 2.5, 3, 3.5], [3, 3.5, 0, 3.5], [2, 3.5, 4, 6]],
    S: [[4, 1, 3, 0], [3, 0, 1, 0], [1, 0, 0, 1], [0, 1, 0, 2], [0, 2, 1, 3], [1, 3, 3, 3], [3, 3, 4, 4], [4, 4, 4, 5], [4, 5, 3, 6], [3, 6, 1, 6], [1, 6, 0, 5]],
    T: [[0, 0, 4, 0], [2, 0, 2, 6]],
    U: [[0, 0, 0, 5], [0, 5, 1, 6], [1, 6, 3, 6], [3, 6, 4, 5], [4, 5, 4, 0]],
    V: [[0, 0, 2, 6], [2, 6, 4, 0]],
    W: [[0, 0, 1, 6], [1, 6, 2, 3], [2, 3, 3, 6], [3, 6, 4, 0]],
    X: [[0, 0, 4, 6], [4, 0, 0, 6]],
    Y: [[0, 0, 2, 3], [4, 0, 2, 3], [2, 3, 2, 6]],
    Z: [[0, 0, 4, 0], [4, 0, 0, 6], [0, 6, 4, 6]],
    0: [[1, 0, 3, 0], [3, 0, 4, 1], [4, 1, 4, 5], [4, 5, 3, 6], [3, 6, 1, 6], [1, 6, 0, 5], [0, 5, 0, 1], [0, 1, 1, 0], [1, 5, 3, 1]],
    1: [[1, 1, 2, 0], [2, 0, 2, 6], [1, 6, 3, 6]],
    2: [[0, 1, 1, 0], [1, 0, 3, 0], [3, 0, 4, 1], [4, 1, 4, 2], [4, 2, 0, 6], [0, 6, 4, 6]],
    3: [[0, 0, 3, 0], [3, 0, 4, 1], [4, 1, 4, 2], [4, 2, 3, 3], [2, 3, 3, 3], [3, 3, 4, 4], [4, 4, 4, 5], [4, 5, 3, 6], [3, 6, 0, 6]],
    4: [[3, 6, 3, 0], [3, 0, 0, 4], [0, 4, 4, 4]],
    5: [[4, 0, 0, 0], [0, 0, 0, 3], [0, 3, 3, 3], [3, 3, 4, 4], [4, 4, 4, 5], [4, 5, 3, 6], [3, 6, 0, 6]],
    6: [[4, 0, 1, 0], [1, 0, 0, 1], [0, 1, 0, 5], [0, 5, 1, 6], [1, 6, 3, 6], [3, 6, 4, 5], [4, 5, 4, 4], [4, 4, 3, 3], [3, 3, 0, 3]],
    7: [[0, 0, 4, 0], [4, 0, 1, 6]],
    8: [[1, 0, 3, 0], [3, 0, 4, 1], [4, 1, 4, 2], [4, 2, 3, 3], [3, 3, 1, 3], [1, 3, 0, 2], [0, 2, 0, 1], [0, 1, 1, 0], [1, 3, 0, 4], [0, 4, 0, 5], [0, 5, 1, 6], [1, 6, 3, 6], [3, 6, 4, 5], [4, 5, 4, 4], [4, 4, 3, 3]],
    9: [[4, 3, 1, 3], [1, 3, 0, 2], [0, 2, 0, 1], [0, 1, 1, 0], [1, 0, 3, 0], [3, 0, 4, 1], [4, 1, 4, 5], [4, 5, 3, 6], [3, 6, 0, 6]],
    '!': [[2, 0, 2, 4], [2, 5.4, 2, 6]],
    '?': [[0, 1, 1, 0], [1, 0, 3, 0], [3, 0, 4, 1], [4, 1, 4, 2], [4, 2, 2, 3.5], [2, 3.5, 2, 4.4], [2, 5.8, 2, 6]],
    '.': [[2, 5.8, 2, 6]],
    ',': [[2, 5.4, 1.4, 6.8]],
    '-': [[1, 3, 3, 3]],
    "'": [[2, 0, 2, 1.5]],
    ':': [[2, 1.5, 2, 1.9], [2, 4.4, 2, 4.8]],
    '/': [[4, 0, 0, 6]],
    ' ': [],
}

const ADV = 6 // glyph advance in font units (4 wide + 2 tracking)

export function textWidth(str, scale) {
    return str.length * ADV * scale - 2 * scale
}

function neon(ctx, col, w, path) {
    ctx.save()
    ctx.strokeStyle = col
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    // Phosphor bloom: three additive halo passes so overlapping beams
    // accumulate light like a real vector monitor, then an opaque core on
    // top so the hue stays crisp instead of blowing out to white.
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = 0.05
    ctx.lineWidth = w * 6
    ctx.stroke(path)
    ctx.globalAlpha = 0.12
    ctx.lineWidth = w * 2.8
    ctx.stroke(path)
    ctx.globalAlpha = 0.35
    ctx.lineWidth = w * 1.7
    ctx.stroke(path)
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    ctx.lineWidth = w
    ctx.stroke(path)
    ctx.restore()
}

export function drawText(ctx, str, x, y, scale, col, w = 1.3) {
    const p = new Path2D()
    let cx = x
    for (const ch of str.toUpperCase()) {
        const g = FONT[ch] || FONT['?']
        for (const [x1, y1, x2, y2] of g) {
            p.moveTo(cx + x1 * scale, y + y1 * scale)
            p.lineTo(cx + x2 * scale, y + y2 * scale)
        }
        cx += ADV * scale
    }
    neon(ctx, col, w, p)
}

// ---- the maze: merged neon edges, cached per wall version -----------------
let edgeCache = { v: -1, path: null }

function mazePath(s) {
    if (edgeCache.v === s.wallVersion && edgeCache.path) return edgeCache.path
    const p = new Path2D()
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            if (s.grid[r * COLS + c] !== WALL) continue
            const x = OX + c * CELL, y = OY + r * CELL
            // an edge is drawn where a wall meets floor — or the outer frame
            if (c === 0 || s.grid[r * COLS + c - 1] !== WALL) { p.moveTo(x, y); p.lineTo(x, y + CELL) }
            if (c === COLS - 1 || s.grid[r * COLS + c + 1] !== WALL) { p.moveTo(x + CELL, y); p.lineTo(x + CELL, y + CELL) }
            if (r === 0 || s.grid[(r - 1) * COLS + c] !== WALL) { p.moveTo(x, y); p.lineTo(x + CELL, y) }
            if (r === ROWS - 1 || s.grid[(r + 1) * COLS + c] !== WALL) { p.moveTo(x, y + CELL); p.lineTo(x + CELL, y + CELL) }
        }
    }
    edgeCache = { v: s.wallVersion, path: p }
    return p
}

// ---- the cast ---------------------------------------------------------------
function drawRunner(ctx, x, y, dir, frame, moving, firing, col = '#e8f8ff', scale = 1) {
    const p = new Path2D()
    const lean = dir[0] * 1.2
    // head
    p.moveTo(x + lean - 3 * scale, y - 8 * scale)
    p.arc(x + lean, y - 8 * scale, 3 * scale, 0, Math.PI * 2)
    // body
    p.moveTo(x + lean, y - 5 * scale); p.lineTo(x, y + 1 * scale)
    // arms
    if (firing) {
        p.moveTo(x, y - 4 * scale); p.lineTo(x + dir[0] * 8 * scale, y - 4 * scale + dir[1] * 8 * scale)
        p.moveTo(x, y - 3 * scale); p.lineTo(x - dir[0] * 4 * scale, y - 1 * scale)
    } else {
        p.moveTo(x, y - 4 * scale); p.lineTo(x - 4 * scale, y - 1 * scale)
        p.moveTo(x, y - 4 * scale); p.lineTo(x + 4 * scale, y - 1 * scale)
    }
    // legs — two-frame scissor, or a stand
    if (moving) {
        if (frame % 2 === 0) {
            p.moveTo(x, y + 1 * scale); p.lineTo(x - 4 * scale, y + 7 * scale)
            p.moveTo(x, y + 1 * scale); p.lineTo(x + 3 * scale, y + 7 * scale)
        } else {
            p.moveTo(x, y + 1 * scale); p.lineTo(x - 2 * scale, y + 7 * scale)
            p.moveTo(x, y + 1 * scale); p.lineTo(x + 2 * scale, y + 7 * scale)
        }
    } else {
        p.moveTo(x, y + 1 * scale); p.lineTo(x - 3 * scale, y + 7 * scale)
        p.moveTo(x, y + 1 * scale); p.lineTo(x + 3 * scale, y + 7 * scale)
    }
    neon(ctx, col, 1.4 * scale, p)
}

const ROBOT_COL = { walker: '#48f070', chaser: '#f85060', shooter: '#f8b040' }

function drawRobot(ctx, x, y, type, tick) {
    const col = ROBOT_COL[type]
    const frame = Math.floor(tick / 7) % 2
    const p = new Path2D()
    if (type === 'walker') {
        // round head, boxy body, easy zig-zag legs
        p.moveTo(x + 3.5, y - 8); p.arc(x, y - 8, 3.5, 0, Math.PI * 2)
        p.moveTo(x - 4, y - 4); p.lineTo(x + 4, y - 4)
        p.moveTo(x - 4, y - 4); p.lineTo(x - 4, y + 1); p.lineTo(x + 4, y + 1); p.lineTo(x + 4, y - 4)
        if (frame === 0) {
            p.moveTo(x - 2, y + 1); p.lineTo(x - 5, y + 7)
            p.moveTo(x + 2, y + 1); p.lineTo(x + 1, y + 7)
        } else {
            p.moveTo(x - 2, y + 1); p.lineTo(x - 1, y + 7)
            p.moveTo(x + 2, y + 1); p.lineTo(x + 5, y + 7)
        }
    } else if (type === 'chaser') {
        // angular head leaning forward, one hot eye, fast legs
        p.moveTo(x - 4, y - 8); p.lineTo(x, y - 12); p.lineTo(x + 4, y - 8); p.lineTo(x, y - 5); p.closePath()
        p.moveTo(x, y - 5); p.lineTo(x + 1, y + 1)
        p.moveTo(x, y - 3); p.lineTo(x - 5, y - 6)
        p.moveTo(x + 1, y - 3); p.lineTo(x + 6, y - 5)
        if (frame === 0) {
            p.moveTo(x + 1, y + 1); p.lineTo(x - 4, y + 7)
            p.moveTo(x + 1, y + 1); p.lineTo(x + 5, y + 6)
        } else {
            p.moveTo(x + 1, y + 1); p.lineTo(x - 1, y + 7)
            p.moveTo(x + 1, y + 1); p.lineTo(x + 3, y + 7)
        }
    } else {
        // shooter: head, body, both arms braced forward around the bolt gun
        p.moveTo(x + 3.5, y - 8); p.arc(x, y - 8, 3.5, 0, Math.PI * 2)
        p.moveTo(x, y - 4.5); p.lineTo(x, y + 1)
        p.moveTo(x, y - 3); p.lineTo(x + 7, y - 4)
        p.moveTo(x, y - 2); p.lineTo(x + 7, y - 2)
        p.moveTo(x, y - 3); p.lineTo(x - 4, y - 1)
        if (frame === 0) {
            p.moveTo(x, y + 1); p.lineTo(x - 3, y + 7)
            p.moveTo(x, y + 1); p.lineTo(x + 3, y + 7)
        } else {
            p.moveTo(x, y + 1); p.lineTo(x - 5, y + 6)
            p.moveTo(x, y + 1); p.lineTo(x + 1, y + 7)
        }
    }
    neon(ctx, col, 1.4, p)
    if (type === 'chaser') {
        // the angry eye
        ctx.fillStyle = '#ffd0d0'
        ctx.fillRect(x - 1, y - 10, 2, 2)
    }
}

function drawGrin(ctx, x, y, tick) {
    const pulse = 1 + Math.sin(tick * 0.12) * 0.06
    const r = 11 * pulse
    const p = new Path2D()
    p.moveTo(x + r, y); p.arc(x, y, r, 0, Math.PI * 2)
    // the smile
    p.moveTo(x + 7, y + 1); p.arc(x, y + 1, 7, Math.PI * 0.15, Math.PI * 0.85)
    // white-hot so it reads against both the black corridors and the yellow walls
    neon(ctx, '#f4f4f4', 1.8, p)
    // the eyes — two dashes, always looking at you
    const e = new Path2D()
    e.moveTo(x - 4, y - 5); e.lineTo(x - 4, y - 2)
    e.moveTo(x + 4, y - 5); e.lineTo(x + 4, y - 2)
    neon(ctx, '#ffffff', 2, e)
}

function drawGate(ctx, x, y, tick) {
    const pulse = 0.6 + 0.4 * Math.sin(tick * 0.1)
    const p = new Path2D()
    // two posts
    p.moveTo(x - 8, y - 10); p.lineTo(x - 8, y + 10)
    p.moveTo(x + 8, y - 10); p.lineTo(x + 8, y + 10)
    neon(ctx, '#40f878', 1.6, p)
    // the travelling light between them
    const t = (tick % 40) / 40
    const q = new Path2D()
    q.moveTo(x - 8, y - 10 + t * 20); q.lineTo(x + 8, y - 10 + t * 20)
    ctx.save()
    ctx.globalAlpha = pulse
    neon(ctx, '#a0ffc8', 1.2, q)
    ctx.restore()
}

// ---- world + HUD -------------------------------------------------------------
export function paintWorld(ctx, s, tick) {
    // the platform's palette: Berzerk's maze read as bright yellow on black —
    // that is the five-second recogniser (ART.md rule 1), not a style choice
    neon(ctx, '#f8e038', 1.6, mazePath(s))
    const gate = cellCenter(EXIT_CELL[0], EXIT_CELL[1])
    drawGate(ctx, gate.x, gate.y, tick)
    for (const rb of s.robots) {
        const rp = robotPos(rb)
        drawRobot(ctx, rp.x, rp.y, rb.type, tick + rb.fireCd)
    }
    if (s.grin) drawGrin(ctx, s.grin.x, s.grin.y, tick)
    // bolts
    if (s.bullet) {
        const b = s.bullet
        const q = new Path2D()
        q.moveTo(b.x - b.vx * 1.4, b.y - b.vy * 1.4); q.lineTo(b.x, b.y)
        neon(ctx, '#fff8c0', 2, q)
    }
    for (const b of s.ebullets) {
        const q = new Path2D()
        q.moveTo(b.x - b.vx * 1.2, b.y - b.vy * 1.2); q.lineTo(b.x, b.y)
        neon(ctx, '#f87040', 1.8, q)
    }
    // you — blink through the spawn grace
    const grace = s.spawnGrace > 0 && Math.floor(tick / 4) % 2 === 0
    if (s.phase !== 'dying' && !grace) {
        drawRunner(ctx, s.player.x, s.player.y, s.player.dir, s.player.anim, s.player.moving, s.player.fireAnim > 0)
    }
}

const pad6 = (n) => String(Math.max(0, Math.round(n))).padStart(6, '0')

export function paintHud(ctx, s, top) {
    drawText(ctx, `SCORE ${pad6(s.score)}`, 138, 16, 2, '#9fe8f8')
    drawText(ctx, `HIGH ${pad6(top)}`, 372, 16, 2, '#5f98a8')
    drawText(ctx, `MAZE ${s.level}`, OX + COLS * CELL - textWidth(`MAZE ${s.level}`, 2), H - 30, 2, '#5f98a8')
    // lives, as little runners at the bottom left — the original's read
    for (let i = 0; i < s.lives; i++) {
        drawRunner(ctx, OX + 10 + i * 20, H - 18, [1, 0], 0, false, false, '#9fe8f8', 0.8)
    }
}