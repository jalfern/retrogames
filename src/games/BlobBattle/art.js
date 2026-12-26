// BLOB BATTLE — look, generated at runtime. The cabinet's identity: banded
// enamel orbs with a chunky pixel specular (ART.md: hard bands, not
// airbrush), a midnight-indigo stage with a dithered glow, chrome well walls,
// and a chunky 3x5 house font. Nothing here is borrowed from another title's
// art.js.

const W = 368, H = 240
export const CANVAS = { W, H }

export const PALETTE = {
    bg: '#0c0c22',
    bgGlow: '#1b1440',
    wall: '#8f9bc4',
    wallDark: '#3c4468',
    ink: '#f2f6ff',
    dim: '#7d86ad',
    good: '#4dff9a',
    bad: '#ff4d6d',
    gold: '#ffd23c',
}

// #4965 — exported so the landing ghost can tint itself with the falling
// pair's own colours (the plain-white ghost read as garbage grey).
export const ORB_COLORS = {
    1: { hi: '#ff8ab4', mid: '#ff2d78', lo: '#8f0a3c' },
    2: { hi: '#9df6ff', mid: '#22d3ee', lo: '#0a5f78' },
    3: { hi: '#c4ff9e', mid: '#54d42e', lo: '#1d6410' },
    4: { hi: '#ffe89a', mid: '#ffc32d', lo: '#8a5c06' },
    5: { hi: '#9aa4bd', mid: '#5a6478', lo: '#2c3346' },
}

const cache = new Map()

// ---- pixel shade ladder ------------------------------------------------------
// ART.md bar 1: the 1991 cabinet shades every sphere in hard bands, not
// airbrush. Each orb is built on an N×N art-pixel grid — a 5-tone ladder from
// ORB_COLORS, a Lambert term dithered with a 2×2 Bayer matrix at the band
// edges, a hard dark rim, a chunky specular — then upscaled nearest-neighbour.
const BAYER = [[0, 2], [3, 1]]

function hexRgb(h) {
    return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]
}

function mixHex(a, b, t) {
    const A = hexRgb(a)
    const B = hexRgb(b)
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')
}

// five tones, light → dark, from the orb's three anchor colours
function shadeLadder(p) {
    return [mixHex(p.hi, '#ffffff', 0.45), p.hi, p.mid, mixHex(p.mid, '#000000', 0.3), p.lo]
}

// paint one sphere on the N×N art grid at (ox, oy): hard round silhouette,
// light from the top-left, Bayer dither at the band edges, dark rim, spec
function paintOrb(g, N, ox, oy, ladder, specColor) {
    const R = (N - 1) / 2
    for (let y = 0; y < N; y++) {
        for (let x = 0; x < N; x++) {
            const nx = (x - R) / R
            const ny = (y - R) / R
            const d2 = nx * nx + ny * ny
            if (d2 > 1.02) continue
            const nz = Math.sqrt(Math.max(0, 1 - d2))
            const lam = nx * -0.48 + ny * -0.6 + nz * 0.64
            const dither = BAYER[x & 1][y & 1] / 4 - 0.375
            const t = Math.min(0.999, Math.max(0, lam + dither * 0.22))
            let band = Math.floor(t * ladder.length)
            if (d2 > 0.78) band = ladder.length - 1 // hard dark rim
            g.fillStyle = ladder[band]
            g.fillRect(ox + x, oy + y, 1, 1)
        }
    }
    // chunky specular: 2×2 block (+1 px tail) on the art grid, 1×1 on previews
    const s = N >= 12 ? 2 : 1
    const sx = ox + Math.round(N * 0.3)
    const sy = oy + Math.round(N * 0.26)
    g.fillStyle = specColor
    g.fillRect(sx, sy, s, s)
    if (N >= 12) g.fillRect(sx + s, sy + s, 1, 1)
}

export function orbSprite(size) {
    const key = 'orb' + size
    if (cache.has(key)) return cache.get(key)
    const out = {}
    const N = size >= 16 ? 16 : size
    for (const id of [1, 2, 3, 4, 5]) {
        const c = document.createElement('canvas')
        c.width = size
        c.height = size
        const g = c.getContext('2d')
        g.imageSmoothingEnabled = false
        const art = document.createElement('canvas')
        art.width = N
        art.height = N
        const ag = art.getContext('2d')
        paintOrb(ag, N, 0, 0, shadeLadder(ORB_COLORS[id]), mixHex(ORB_COLORS[id].hi, '#ffffff', 0.6))
        if (id === 5) {
            // garbage: riveted slab — a flat dark band with two bolts
            ag.fillStyle = 'rgba(0,0,0,0.35)'
            ag.fillRect(2, Math.round(N * 0.62), N - 4, 2)
            ag.fillStyle = 'rgba(255,255,255,0.25)'
            if (N >= 12) {
                ag.fillRect(3, 3, 2, 2)
                ag.fillRect(N - 5, 3, 2, 2)
            } else {
                ag.fillRect(1, 1, 1, 1)
                ag.fillRect(N - 2, 1, 1, 1)
            }
        }
        g.drawImage(art, 0, 0, N, N, 0, 0, size, size)
        out[id] = c
    }
    cache.set(key, out)
    return out
}

// the champion (#863): a gold glossy orb wearing a three-point crown — the
// crowned winner on the win-screen podium. The canvas is taller than the orb so
// the crown clears the head. Cached by size like orbSprite.
export function championOrb(size) {
    const key = 'champ' + size
    if (cache.has(key)) return cache.get(key)
    const c = document.createElement('canvas')
    const h = Math.ceil(size * 1.32)
    c.width = size
    c.height = h
    const g = c.getContext('2d')
    g.imageSmoothingEnabled = false
    const cx = size / 2
    const r = size / 2
    const cy = h - r // orb sits at the bottom, crown above
    // same pixel shade ladder as the orbs, gold-toned
    const N = 16
    const ladder = [mixHex('#fff3c8', '#ffffff', 0.4), '#fff3c8', PALETTE.gold, mixHex(PALETTE.gold, '#000000', 0.3), '#7a4e05']
    const art = document.createElement('canvas')
    art.width = N
    art.height = N
    paintOrb(art.getContext('2d'), N, 0, 0, ladder, '#ffffff')
    g.drawImage(art, 0, 0, N, N, cx - r, cy - r, size, size)
    // crown: a gold band + three stair-stepped points with bright tips, all
    // fillRects so the crown keeps the same pixel language as the orb
    const baseY = Math.round(cy - r + 1)
    const cw = r * 1.5
    const bx = Math.round(cx - cw / 2)
    g.fillStyle = PALETTE.gold
    g.fillRect(bx, baseY - 3, Math.round(cw), 3)
    const ph = Math.max(3, Math.round(size * 0.22))
    const steps = 3
    const stepH = Math.ceil(ph / steps)
    for (const dx of [-cw / 2, 0, cw / 2]) {
        for (let s = 0; s < steps; s++) {
            const ww = Math.max(2, Math.round(r * 0.6 * (1 - s / steps)))
            g.fillRect(Math.round(cx + dx - ww / 2), baseY - 2 - (steps - s) * stepH, ww, stepH)
        }
        g.fillStyle = '#ffffff'
        g.fillRect(Math.round(cx + dx) - 1, baseY - 2 - ph, 2, 2)
        g.fillStyle = PALETTE.gold
    }
    cache.set(key, c)
    return c
}

// ---- 3x5 house font ---------------------------------------------------------
const FONT = {
    ' ': ['...', '...', '...', '...', '...'],
    A: ['.X.', 'X.X', 'XXX', 'X.X', 'X.X'],
    B: ['XX.', 'X.X', 'XX.', 'X.X', 'XX.'],
    C: ['.XX', 'X..', 'X..', 'X..', '.XX'],
    D: ['XX.', 'X.X', 'X.X', 'X.X', 'XX.'],
    E: ['XXX', 'X..', 'XX.', 'X..', 'XXX'],
    F: ['XXX', 'X..', 'XX.', 'X..', 'X..'],
    G: ['.XX', 'X..', 'X.X', 'X.X', '.XX'],
    H: ['X.X', 'X.X', 'XXX', 'X.X', 'X.X'],
    I: ['XXX', '.X.', '.X.', '.X.', 'XXX'],
    J: ['..X', '..X', '..X', 'X.X', '.X.'],
    K: ['X.X', 'X.X', 'XX.', 'X.X', 'X.X'],
    L: ['X..', 'X..', 'X..', 'X..', 'XXX'],
    M: ['X.X', 'XXX', 'XXX', 'X.X', 'X.X'],
    N: ['X.X', 'XX.', 'X.X', '.XX', 'X.X'],
    O: ['.X.', 'X.X', 'X.X', 'X.X', '.X.'],
    P: ['XX.', 'X.X', 'XX.', 'X..', 'X..'],
    Q: ['.X.', 'X.X', 'X.X', 'XX.', '.XX'],
    R: ['XX.', 'X.X', 'XX.', 'X.X', 'X.X'],
    S: ['.XX', 'X..', '.X.', '..X', 'XX.'],
    T: ['XXX', '.X.', '.X.', '.X.', '.X.'],
    U: ['X.X', 'X.X', 'X.X', 'X.X', 'XXX'],
    V: ['X.X', 'X.X', 'X.X', 'X.X', '.X.'],
    W: ['X.X', 'X.X', 'XXX', 'XXX', 'X.X'],
    X: ['X.X', 'X.X', '.X.', 'X.X', 'X.X'],
    Y: ['X.X', 'X.X', '.X.', '.X.', '.X.'],
    Z: ['XXX', '..X', '.X.', 'X..', 'XXX'],
    0: ['XXX', 'X.X', 'X.X', 'X.X', 'XXX'],
    1: ['.X.', 'XX.', '.X.', '.X.', 'XXX'],
    2: ['XX.', '..X', '.X.', 'X..', 'XXX'],
    3: ['XX.', '..X', '.X.', '..X', 'XX.'],
    4: ['X.X', 'X.X', 'XXX', '..X', '..X'],
    5: ['XXX', 'X..', 'XX.', '..X', 'XX.'],
    6: ['.XX', 'X..', 'XX.', 'X.X', '.X.'],
    7: ['XXX', '..X', '.X.', '.X.', '.X.'],
    8: ['.X.', 'X.X', '.X.', 'X.X', '.X.'],
    9: ['.X.', 'X.X', '.XX', '..X', '.X.'],
    ':': ['...', '.X.', '...', '.X.', '...'],
    '!': ['.X.', '.X.', '.X.', '...', '.X.'],
    '.': ['...', '...', '...', '...', '.X.'],
    '-': ['...', '...', 'XXX', '...', '...'],
    '/': ['..X', '..X', '.X.', 'X..', 'X..'],
    '?': ['XX.', '..X', '.X.', '...', '.X.'],
    '>': ['X..', '.X.', '..X', '.X.', 'X..'],
    '<': ['..X', '.X.', 'X..', '.X.', '..X'],
}

export function textWidth(str, scale = 1) {
    return String(str).length * 4 * scale - scale
}

export function text(ctx, str, x, y, color, scale = 1) {
    ctx.fillStyle = color
    for (let i = 0; i < String(str).length; i++) {
        const g = FONT[String(str)[i]] || FONT['?']
        for (let r = 0; r < 5; r++) {
            for (let c = 0; c < 3; c++) {
                if (g[r][c] === 'X') ctx.fillRect(x + (i * 4 + c) * scale, y + r * scale, scale, scale)
            }
        }
    }
}

// ---- stage ------------------------------------------------------------------
let stageCache = null
let stageCacheKey = ''

// #11560 — `dims` ({W, H, cx, cy, rad}) paints a second, portrait-native
// stage; without it the landscape cabinet is byte-identical. The cache key
// carries the dims, else a portrait canvas would be served the landscape
// paint (module-level W/H) — one cache, keyed by what was asked for.
export function stage(lampXs = [], dims = null) {
    const SW = dims ? dims.W : W
    const SH = dims ? dims.H : H
    const key = (dims ? `${SW}x${SH};` : '') + lampXs.join(',')
    if (stageCache && stageCacheKey === key) return stageCache
    const c = document.createElement('canvas')
    c.width = SW
    c.height = SH
    const g = c.getContext('2d')
    const grd = g.createLinearGradient(0, 0, 0, SH)
    grd.addColorStop(0, PALETTE.bgGlow)
    grd.addColorStop(0.6, PALETTE.bg)
    grd.addColorStop(1, '#060614')
    g.fillStyle = grd
    g.fillRect(0, 0, SW, SH)
    // dithered arena spotlight: a checker-dithered pool of violet light
    // ringing the centre spine. The old horizon-only dither at alpha 0.12 was
    // invisible — the centre of the cabinet was flat void. Hard pixels,
    // Bayer-thresholded density falloff, so the glow reads as 1991 cabinet
    // light, not airbrush. #9223 — the spine panel now owns the middle, so the
    // pool tightens (168 -> 150) and brightens (0.20 -> 0.24) to read as light
    // spilling around the slab, not a halo behind it.
    const gx0 = dims ? dims.cx : SW / 2, gy0 = dims ? dims.cy : SH * 0.58, rad = dims ? dims.rad : 150
    for (let py = 0; py < SH; py++) {
        for (let px = 0; px < SW; px++) {
            const d = Math.hypot(px - gx0, py - gy0) / rad
            if (d > 1) continue
            const dens = (1 - d) * 0.85
            if (BAYER[px & 1][py & 1] / 3 >= dens) continue
            g.fillStyle = `rgba(96,72,210,${(0.24 * (1 - d * d)).toFixed(3)})`
            g.fillRect(px, py, 1, 1)
        }
    }
    // cabinet lamp pools (#10253): the #9223 spotlight rings the spine panel,
    // which covers its own glow, so the visible stage margins stayed a flat
    // indigo fill. Two hard-pixel Bayer pools at the well columns read as the
    // cabinet's top lamps spilling over the lips and margins — the same
    // dither language as the arena pool, one stroke language, no new shape.
    for (const lx of lampXs) {
        const ly = dims && dims.lampY != null ? dims.lampY : 14, rx = 56, ry = 42
        const x0 = Math.max(0, lx - rx), x1 = Math.min(SW, lx + rx)
        for (let py = 0; py < SH; py++) {
            for (let px = x0; px < x1; px++) {
                const d = Math.hypot((px - lx) / rx, (py - ly) / ry)
                if (d > 1) continue
                const dens = (1 - d) * 0.9
                if (BAYER[px & 1][py & 1] / 3 >= dens) continue
                g.fillStyle = `rgba(186,170,255,${(0.22 * (1 - d * d)).toFixed(3)})`
                g.fillRect(px, py, 1, 1)
            }
        }
    }
    // dithered horizon glow under the playfield
    for (let y = 0; y < 40; y++) {
        const a = (1 - y / 40) * 0.22
        g.fillStyle = `rgba(120,80,255,${a.toFixed(3)})`
        for (let x = 0; x < SW; x += (y % 2 ? 4 : 2)) g.fillRect(x, SH - 40 + y, y % 2 ? 2 : 1, 1)
    }
    // sparse hard stars
    let s = 0x5eed1e
    for (let i = 0; i < 70; i++) {
        s = (s * 1103515245 + 12345) >>> 0
        const x = s % SW
        s = (s * 1103515245 + 12345) >>> 0
        const y = (s % (SH - 30))
        g.fillStyle = i % 3 ? 'rgba(200,210,255,0.35)' : 'rgba(255,240,180,0.8)'
        g.fillRect(x, y, 1, 1)
    }
    stageCache = c
    stageCacheKey = key
    return c
}

// Well interior: a cached enamel plate drawn behind the orbs. The previous
// flat near-black fill made 12 rows of cells invisible and the orbs read as
// floating pebbles — this plate gives the well a gradient, per-row banding,
// a seam every four rows, a faint cell grid and a top-light lip.
let wellPlateCache = null
let wellPlateKey = ''

function wellInteriorCanvas(cols, rows, cell) {
    const key = `well:${cols}x${rows}x${cell}`
    if (wellPlateCache && wellPlateKey === key) return wellPlateCache
    const w = cols * cell
    const h = rows * cell
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const g = c.getContext('2d')
    // base: vertical enamel gradient — a cool lit lip at the top, dark foot
    const grd = g.createLinearGradient(0, 0, 0, h)
    grd.addColorStop(0, '#121633')
    grd.addColorStop(0.5, '#0b0e26')
    grd.addColorStop(1, '#04050f')
    g.fillStyle = grd
    g.fillRect(0, 0, w, h)
    // per-row banding: odd rows carry a readable step of light — the whisper
    // at 0.028 was invisible at play distance and the 12 rows read as one void;
    // 0.075 still vanished at play scale (#10253), 0.10 is the step that shows
    for (let r = 1; r < rows; r += 2) {
        g.fillStyle = 'rgba(220,230,255,0.10)'
        g.fillRect(0, r * cell, w, cell)
    }
    // Bayer-dithered enamel tooth (#10253): the plate's gradient read as one
    // flat void at play scale — a hard-pixel grain in the stage's own dither
    // language gives the interior texture without a new stroke or a fill the
    // orbs would fight (3 of 4 Bayer cells, light/dark pairs, alpha under the
    // banding so the row step still wins where they cross)
    for (let py = 0; py < h; py++) {
        for (let px = 0; px < w; px++) {
            const b = BAYER[px & 1][py & 1]
            if (b === 0) continue
            g.fillStyle = b === 3 ? 'rgba(0,0,0,0.12)' : 'rgba(190,205,255,0.05)'
            g.fillRect(px, py, 1, 1)
        }
    }
    // depth seams every four rows — the "every-4-rows" plate ridge, bevelled
    // like the walls: a dark shadow line with a lit line under it
    for (let r = 4; r < rows; r += 4) {
        g.fillStyle = 'rgba(0,0,0,0.42)'
        g.fillRect(0, r * cell - 1, w, 2)
        g.fillStyle = 'rgba(140,160,215,0.16)'
        g.fillRect(0, r * cell + 1, w, 1)
    }
    // cell grid — readable structure without fighting the orbs
    g.strokeStyle = 'rgba(150,165,215,0.16)'
    g.lineWidth = 1
    for (let i = 1; i < cols; i++) {
        g.beginPath()
        g.moveTo(i * cell + 0.5, 0)
        g.lineTo(i * cell + 0.5, h)
        g.stroke()
    }
    for (let r = 1; r < rows; r++) {
        g.beginPath()
        g.moveTo(0, r * cell + 0.5)
        g.lineTo(w, r * cell + 0.5)
        g.stroke()
    }
    // inner shadow: cool light strip at the lip, fading dark just beneath
    g.fillStyle = 'rgba(205,220,255,0.30)'
    g.fillRect(0, 0, w, 2)
    g.fillStyle = 'rgba(0,0,0,0.5)'
    g.fillRect(0, 2, w, 2)
    // deeper side shadows so the well reads as a recessed enamel box, not a
    // screen — 10px at 0.7 vanished at play scale (#10253): 16px at 0.85, and
    // a foot shadow so the recess reads from every side, not just the flanks
    const side = g.createLinearGradient(0, 0, 16, 0)
    side.addColorStop(0, 'rgba(0,0,0,0.85)')
    side.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = side
    g.fillRect(0, 0, 16, h)
    const side2 = g.createLinearGradient(w, 0, w - 16, 0)
    side2.addColorStop(0, 'rgba(0,0,0,0.85)')
    side2.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = side2
    g.fillRect(w - 16, 0, 16, h)
    const foot = g.createLinearGradient(0, h, 0, h - 14)
    foot.addColorStop(0, 'rgba(0,0,0,0.8)')
    foot.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = foot
    g.fillRect(0, h - 14, w, 14)
    // #11166 item 2 — the well-floor vignette: the arena pool's dark twin. At
    // low stacks the floor read as a flat indigo expanse; a hard-pixel Bayer
    // pool at the bottom rows (the stage's own dither language — same /3
    // threshold, same quadratic falloff, dark instead of violet) gives the
    // recess depth without a new stroke. Faint by law: the pool peaks at the
    // bottom edge (centre just below the floor) so the spawn rows stay
    // untouched, and the darkest alpha stays under the foot shadow's own.
    // Orbs ride over the plate, so the bottom rows gain contrast, not noise.
    const vx = w / 2, vy = h + 6, vrx = w * 0.66, vry = 44
    for (let py = Math.max(0, h - vry + 6); py < h; py++) {
        for (let px = 0; px < w; px++) {
            const d = Math.hypot((px - vx) / vrx, (py - vy) / vry)
            if (d > 1) continue
            const dens = (1 - d) * 0.85
            if (BAYER[px & 1][py & 1] / 3 >= dens) continue
            g.fillStyle = `rgba(2,3,12,${(0.4 * (1 - d * d)).toFixed(3)})`
            g.fillRect(px, py, 1, 1)
        }
    }
    wellPlateCache = c
    wellPlateKey = key
    return c
}

export function wellFrame(ctx, x, y, cols, rows, cell) {
    // chrome wall backdrop, then the interior plate, then the chrome lip
    ctx.fillStyle = 'rgba(4,4,16,0.9)'
    ctx.fillRect(x - 3, y - 3, cols * cell + 6, rows * cell + 6)
    const plate = wellInteriorCanvas(cols, rows, cell)
    ctx.drawImage(plate, x, y)
    chromeSlab(ctx, x, y, cols * cell, rows * cell)
}

// #9223 — the riveted chrome slab language, shared by the well frames and the
// centre spine panel so the cabinet face reads as one material. (x, y, w, h)
// is the INTERIOR rect; the chrome grows T+1 px outward on every side.
// Chrome well walls: the old 2px + 1.5px strokeRects landed on half pixels
// and read as a soft wireframe on a pixel cabinet. Four integer rects make
// a real 4px band — dark outline outside, light bevel on the top/left where
// the stage light falls, dark bevel on the bottom/right — then rivets in the
// riveted-slab language the garbage carries.
function chromeSlab(ctx, x, y, w, h) {
    const T = 4
    ctx.fillStyle = '#161c38' // outline
    ctx.fillRect(x - T - 1, y - T - 1, w + 2 * T + 2, h + 2 * T + 2)
    ctx.fillStyle = '#4a5478' // band base
    ctx.fillRect(x - T, y - T, w + 2 * T, T)
    ctx.fillRect(x - T, y + h, w + 2 * T, T)
    ctx.fillRect(x - T, y, T, h)
    ctx.fillRect(x + w, y, T, h)
    ctx.fillStyle = PALETTE.wall // light bevel, top + left
    ctx.fillRect(x - T, y - T, w + 2 * T, 1)
    ctx.fillRect(x - T, y - T, 1, h + 2 * T)
    ctx.fillStyle = '#20263f' // dark bevel, bottom + right
    ctx.fillRect(x - T, y + h + T - 1, w + 2 * T, 1)
    ctx.fillRect(x + w + T - 1, y - T, 1, h + 2 * T)
    ctx.fillStyle = '#10142a' // inner shadow line against the plate
    ctx.fillRect(x - 1, y - 1, w + 2, 1)
    ctx.fillRect(x - 1, y + h, w + 2, 1)
    ctx.fillRect(x - 1, y - 1, 1, h + 2)
    ctx.fillRect(x + w, y - 1, 1, h + 2)
    // rivets: 2x2 dark studs with a 1px highlight, every 12 art px along the
    // band centreline; corners get a 4x4 plate with a bright stud
    const stud = (rx, ry) => {
        ctx.fillStyle = '#2c3346'
        ctx.fillRect(rx, ry, 2, 2)
        ctx.fillStyle = PALETTE.wall
        ctx.fillRect(rx, ry, 1, 1)
    }
    for (let rx = x - T + 2; rx <= x + w + T - 4; rx += 12) {
        stud(rx, y - T + 1)
        stud(rx, y + h + T - 3)
    }
    for (let ry = y - T + 2; ry <= y + h + T - 4; ry += 12) {
        stud(x - T + 1, ry)
        stud(x + w + T - 3, ry)
    }
    ctx.fillStyle = '#2c3346'
    ctx.fillRect(x - T, y - T, 4, 4)
    ctx.fillRect(x + w + T - 4, y - T, 4, 4)
    ctx.fillRect(x - T, y + h + T - 4, 4, 4)
    ctx.fillRect(x + w + T - 4, y + h + T - 4, 4, 4)
    ctx.fillStyle = PALETTE.wall
    ctx.fillRect(x - T, y - T, 2, 2)
    ctx.fillRect(x + w + T - 4, y - T, 2, 2)
    ctx.fillRect(x - T, y + h + T - 4, 2, 2)
    ctx.fillRect(x + w + T - 4, y + h + T - 4, 2, 2)
}

// #9223 — the centre spine panel. The 118px column between the well frames
// was bare stage dither: VS, pips, ROUND/tier text and the NEXT previews
// floated on it with no surface. This slab fills the void flush with both
// frames — its chrome outline lands exactly where the wells' own outlines
// end (cols 125/242, rows 21/222) — so the three dark interiors read as one
// riveted cabinet face: well | spine | well. The enamel matches the well
// plates (same gradient, top-light lip, side shadows) but carries no cell
// grid or row banding: the panel holds HUD, not playfield.
let panelPlateCache = null

function panelInteriorCanvas(w, h) {
    if (panelPlateCache) return panelPlateCache
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const g = c.getContext('2d')
    // base: the wells' enamel language — a cool lit lip at the top, dark foot
    const grd = g.createLinearGradient(0, 0, 0, h)
    grd.addColorStop(0, '#121633')
    grd.addColorStop(0.5, '#0b0e26')
    grd.addColorStop(1, '#04050f')
    g.fillStyle = grd
    g.fillRect(0, 0, w, h)
    // inner shadow: cool light strip at the lip, fading dark just beneath
    g.fillStyle = 'rgba(205,220,255,0.16)'
    g.fillRect(0, 0, w, 2)
    g.fillStyle = 'rgba(0,0,0,0.45)'
    g.fillRect(0, 2, w, 2)
    // soft side shadows so the slab reads as a box, not a screen
    const side = g.createLinearGradient(0, 0, 6, 0)
    side.addColorStop(0, 'rgba(0,0,0,0.55)')
    side.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = side
    g.fillRect(0, 0, 6, h)
    const side2 = g.createLinearGradient(w, 0, w - 6, 0)
    side2.addColorStop(0, 'rgba(0,0,0,0.55)')
    side2.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = side2
    g.fillRect(w - 6, 0, 6, h)
    panelPlateCache = c
    return c
}

// (x, y, w, h) is the panel INTERIOR; the shared chrome slab grows outward to
// fill the void column exactly. Callers derive it from the well layout so the
// seam never drifts: interior = void inset by the slab's 5px chrome reach.
export function centerPanel(ctx, x, y, w, h) {
    ctx.drawImage(panelInteriorCanvas(w, h), x, y)
    chromeSlab(ctx, x, y, w, h)
}

// #11154 — the ownership plate. Each well's label+score used to ride the bare
// stage dither under the well rail in the dimmest chrome on the frame, half a
// line from the shell footer: the stakes were the least legible text in play.
// This slab lifts them onto their own lit surface in the cabinet's enamel
// language — dark outline, cool lit lip, a 1px seat-hue accent in the orb
// palette family, dark foot bevel, corner studs off the chromeSlab rivets —
// seated flush under the well's bottom chrome, clear of the centred footer.
// (x, y, w, h) is the plate INTERIOR; the outline grows 1px outward.
export function seatPlate(ctx, x, y, w, h, hue) {
    ctx.fillStyle = '#161c38' // outline
    ctx.fillRect(x - 1, y - 1, w + 2, h + 2)
    const grd = ctx.createLinearGradient(0, y, 0, y + h)
    grd.addColorStop(0, '#121633')
    grd.addColorStop(1, '#04050f')
    ctx.fillStyle = grd
    ctx.fillRect(x, y, w, h)
    ctx.fillStyle = 'rgba(205,220,255,0.16)' // cool lit lip, the panel's own
    ctx.fillRect(x, y, w, 1)
    ctx.fillStyle = hue // seat accent: the orb family the well plays in
    ctx.fillRect(x, y + 1, w, 1)
    ctx.fillStyle = '#20263f' // dark foot bevel
    ctx.fillRect(x, y + h - 1, w, 1)
    const stud = (rx) => {
        ctx.fillStyle = '#2c3346'
        ctx.fillRect(rx, y + 2, 2, 2)
        ctx.fillStyle = PALETTE.wall
        ctx.fillRect(rx, y + 2, 1, 1)
    }
    stud(x + 1)
    stud(x + w - 3)
}
