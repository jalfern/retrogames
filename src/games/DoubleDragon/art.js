// art.js — DOUBLE DRAGON S1 look, designed from the 1987 Technōs cabinet:
// night suburb, chain-link and hedges, asphalt with grain, chunky pixel
// brawlers. Everything generated in code; no borrowed sprites. The original's
// palette at a glance: sodium-lamp blue-black night, Billy's blue headband and
// white gi, Jimmy's red, Williams' green cap, Amon's brown vest, Abobo's
// slab of charcoal — the 1987 cabinet's own assignment (blue is P1).

import { W, H, DEEP_TOP, DEEP_BOT, ROOF_X0, ROOF_X1, FACADE_Y, ROOF_Z, LADDER_X, rescueReady, ENEMY_DEF, TIP, INTRO, wavesFor, endingPages, ENDING, CFG as SIMCFG } from './sim.js'

// ------------------------------------------------------------- pixel font ---
// 5x7, one string per glyph, '#' = ink. Original to this repo (arcade-cabinet
// proportions, cut for 320x224).
export const FONT = {
    "0": ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
    "1": ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
    "2": ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
    "3": ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
    "4": ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
    "5": ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
    "6": ['.###.', '#...#', '#....', '####.', '#...#', '#...#', '.###.'],
    "7": ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
    "8": ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
    "9": ['.###.', '#...#', '#...#', '.####', '....#', '#...#', '.###.'],
    "A": ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    "B": ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
    "C": ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
    "D": ['####.', '#...#', '#...#', '#...#', '#...#', '#...#', '####.'],
    "E": ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
    "F": ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
    "G": ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.###.'],
    "H": ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    "I": ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
    "J": ['..###', '...#.', '...#.', '...#.', '...#.', '#..#.', '.##..'],
    "K": ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
    "L": ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
    "M": ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
    "N": ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
    "O": ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    "P": ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
    "Q": ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
    "R": ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
    "S": ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
    "T": ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
    "U": ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    "V": ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
    "W": ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
    "X": ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
    "Y": ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
    "Z": ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
    " ": ['.....', '.....', '.....', '.....', '.....', '.....', '.....'],
    "-": ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
    "!": ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
    ".": ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
    "/": ['....#', '...#.', '...#.', '..#..', '.#...', '.#...', '.#...'],
    ":": ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
    '\'': ['..#..', '..#..', '.....', '.....', '.....', '.....', '.....'],
}

export function textWidth(s, scale = 1) {
    return s.length * 6 * scale - scale
}

export function text(ctx, s, x, y, color = '#fff', scale = 1) {
    ctx.fillStyle = color
    let cx = x
    for (const ch of s.toUpperCase()) {
        const g = FONT[ch] || FONT['?'] || FONT[' ']
        for (let row = 0; row < 7; row++) {
            const r = g[row]
            for (let col = 0; col < 5; col++) if (r[col] === '#') ctx.fillRect(cx + col * scale, y + row * scale, scale, scale)
        }
        cx += 6 * scale
    }
}

// drop-shadowed arcade label (double draw, no gradients)
export function label(ctx, s, x, y, color, scale = 1, shadow = '#000') {
    if (shadow) text(ctx, s, x + scale, y + scale, shadow, scale)
    text(ctx, s, x, y, color, scale)
}

// #5705: the drop shadow alone vanishes over the lit windows and the pale
// moon — white-on-yellow "PRESS ANY KEY" was the worst offender. Every
// overlay message (attract cycle, tip strip, banners, seat tags) now rides
// an 8-way dark ring first: the HELP!-box law (#2897) applied to glyphs.
// One treatment for all overlay text, pure pixels, no plate over the
// backdrop. Ink matches GREY_OUT (the seat-flare outline) below.
const OUT_INK = '#0e131c'
export function labelOut(ctx, s, x, y, color, scale = 1) {
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        text(ctx, s, x + dx * scale, y + dy * scale, OUT_INK, scale)
    }
    text(ctx, s, x, y, color, scale)
}

// ---------------------------------------------------------------- backdrop ---
const R = (n) => { // deterministic 0..1 from integer
    const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
    return x - Math.floor(x)
}

let skyCache = null
function sky(ctx) {
    if (skyCache) { ctx.drawImage(skyCache, 0, 0); return }
    const c = document.createElement('canvas')
    c.width = W; c.height = DEEP_TOP + 6
    const g = c.getContext('2d')
    for (let y = 0; y < c.height; y++) {
        const t = y / c.height
        const r = Math.round(12 + t * 26)
        const gg = Math.round(14 + t * 22)
        const b = Math.round(44 + t * 40)
        g.fillStyle = `rgb(${r},${gg},${b})`
        g.fillRect(0, y, W, 1)
    }
    // stars
    for (let i = 0; i < 46; i++) {
        const sx = Math.floor(R(i) * W)
        const sy = Math.floor(R(i + 90) * 70)
        g.fillStyle = R(i + 7) > 0.7 ? '#fff' : '#9fb3e8'
        g.fillRect(sx, sy, 1, 1)
    }
    // moon
    g.fillStyle = '#e8e3c8'
    g.beginPath(); g.arc(258, 34, 11, 0, Math.PI * 2); g.fill()
    g.fillStyle = '#d6d0b0'
    g.fillRect(252, 28, 3, 3); g.fillRect(261, 38, 2, 2); g.fillRect(256, 40, 2, 2)
    // #12268 gap 4: the 2P seat tag's bottom rows ride this limb (tag 254,19
    // over arc 258,34 r11) — flat cream under the tag read as a pasted-on
    // collision. One perceptual step of limb shade in the crater's own tone,
    // hugging the top-right arc: the tag now sits on shaded structure. The
    // tag's column law (#9153) and the y=14 out-seat READY keep their cells —
    // nothing moves but the sky.
    g.strokeStyle = '#d6d0b0'
    g.lineWidth = 2
    g.beginPath(); g.arc(258, 34, 10, -Math.PI * 0.62, -Math.PI * 0.06); g.stroke()
    skyCache = c
    ctx.drawImage(c, 0, 0)
}

// far house silhouettes + lit windows, parallax p (0..1 fraction of camX)
function houses(ctx, camX) {
    const off = (camX * 0.3) % 96
    for (let i = -1; i < 5; i++) {
        const bx = Math.round(i * 96 - off)
        const seed = Math.floor(camX * 0.3 / 96) + i
        const hgt = 34 + Math.floor(R(seed * 3) * 22)
        const top = DEEP_TOP - hgt + 4
        ctx.fillStyle = '#141b33'
        ctx.fillRect(bx, top, 62, hgt)
        // siding boards + a shaded left edge — texture, not a flat block
        ctx.fillStyle = '#10172e'
        ctx.fillRect(bx, top, 3, hgt)
        for (let b = 8; b < 62; b += 10) ctx.fillRect(bx + b, top, 1, hgt)
        // moonlit eave line where the roof meets the wall
        ctx.fillStyle = '#232c4e'
        ctx.fillRect(bx, top, 62, 1)
        // roof
        ctx.fillStyle = '#0d1226'
        ctx.fillRect(bx - 3, top - 4, 68, 5)
        ctx.fillStyle = '#1a2140'
        ctx.fillRect(bx - 3, top - 4, 68, 1)
        // lit windows — deterministic per house; framed, sill, mullion, glow
        for (let wI = 0; wI < 6; wI++) {
            if (R(seed * 7 + wI) > 0.48) {
                const lit = R(seed * 11 + wI) > 0.6
                const wx = bx + 6 + (wI % 3) * 18
                const wy = top + 8 + Math.floor(wI / 3) * 14
                // warm spill on the wall around the pane
                ctx.fillStyle = lit ? 'rgba(255,217,138,0.10)' : 'rgba(184,147,63,0.08)'
                ctx.fillRect(wx - 2, wy - 2, 11, 12)
                // inset frame
                ctx.fillStyle = '#0a0e1d'
                ctx.fillRect(wx - 1, wy - 1, 9, 10)
                // pane
                ctx.fillStyle = lit ? '#ffd98a' : '#b8933f'
                ctx.fillRect(wx, wy, 7, 8)
                // mullion cross
                ctx.fillStyle = lit ? '#c9a55e' : '#8a6c2c'
                ctx.fillRect(wx + 3, wy, 1, 8)
                ctx.fillRect(wx, wy + 3, 7, 1)
                // moonlit sill under the frame
                ctx.fillStyle = '#39415c'
                ctx.fillRect(wx - 1, wy + 9, 9, 1)
            }
        }
    }
}

function pylons(ctx, camX) {
    const off = (camX * 0.55) % 160
    ctx.fillStyle = '#0b0f1e'
    ctx.strokeStyle = '#0b0f1e'
    for (let i = -1; i < 4; i++) {
        const px = Math.round(i * 160 - off)
        ctx.fillRect(px, 66, 3, DEEP_TOP - 62)
        ctx.fillRect(px - 6, 66, 15, 2)
        // wire sag to next pole
        for (let t = 0; t <= 16; t++) {
            const wx = px + t * 10
            const wy = 68 + Math.round(Math.sin((t / 16) * Math.PI) * 6)
            ctx.fillRect(wx, wy, 10, 1)
        }
    }
}

function fenceHedge(ctx, camX) {
    const off = (camX * 0.8) % 40
    // chain-link fence strip
    for (let i = -1; i < 9; i++) {
        const fx = Math.round(i * 40 - off)
        ctx.fillStyle = '#2c3550'
        ctx.fillRect(fx, DEEP_TOP - 26, 2, 26)
        ctx.fillStyle = '#3d4a6b'
        ctx.fillRect(fx, DEEP_TOP - 26, 2, 1) // post cap catches the moon
        ctx.fillStyle = '#232b44'
        ctx.fillRect(fx - 20, DEEP_TOP - 24, 2, 24)
        // chain-link hint: two diagonal ticks in the panel between posts
        ctx.fillStyle = '#232b44'
        for (let t = 0; t < 2; t++) ctx.fillRect(fx + 5 + t * 8, DEEP_TOP - 21 + t * 7, 3, 1)
    }
    ctx.fillStyle = '#1c2338'
    ctx.fillRect(0, DEEP_TOP - 26, W, 2)
    ctx.fillRect(0, DEEP_TOP - 8, W, 2)
    // hedge blobs along the fence foot — leaf dither, not a flat band
    for (let x = 0; x < W; x += 8) {
        const wx = x + camX * 0.8
        const h = 5 + Math.floor(R(Math.floor(wx / 8)) * 7)
        ctx.fillStyle = R(Math.floor(wx / 8)) > 0.5 ? '#1d3a24' : '#16301d'
        ctx.fillRect(x, DEEP_TOP - h, 8, h + 2)
        // lit leaves on the crown, shade at the foot
        ctx.fillStyle = '#2a4d31'
        ctx.fillRect(x + (Math.floor(wx / 8) % 3) * 2 + 1, DEEP_TOP - h, 2, 1)
        ctx.fillStyle = '#0e2413'
        ctx.fillRect(x, DEEP_TOP + 1, 8, 1)
    }
}

// S3 the hideout (issue #2807): the yard look — corrugated rust wall, high
// transoms, pipes, hanging chain-lamps, oily concrete. Same law as everything
// else here: cut in code at native res, designed from the cabinet.
let wallCache = null
function wall(ctx) {
    if (wallCache) { ctx.drawImage(wallCache, 0, 0); return }
    const c = document.createElement('canvas')
    c.width = W; c.height = DEEP_TOP + 2
    const g = c.getContext('2d')
    // #7365 item 2: the ambient floor, raised. The wall used to sit at
    // rgb(15..25, 12..19, 15..21) — near-black above the waist, so the yard's
    // skin only surfaced inside the two lamp pools. The cast law stays (the
    // lamps are still the only key light); this is the floor UNDER it, lifted
    // just enough that corrugation, pipes and valve wheels read in the dark
    // and a caster cocks his blade against a visible wall, not a void.
    for (let y = 0; y < c.height; y++) {
        const t = y / c.height
        g.fillStyle = `rgb(${Math.round(28 + t * 12)},${Math.round(22 + t * 9)},${Math.round(27 + t * 10)})`
        g.fillRect(0, y, W, 1)
    }
    wallCache = c
    ctx.drawImage(c, 0, 0)
}

function corrugation(ctx, camX) {
    const off = Math.round(camX * 0.7)
    for (let x = -8; x < W + 8; x += 6) {
        const wx = x + off
        const ph = ((wx % 6) + 6) % 6
        // #7365 item 2: rib highlights/shadows ride the raised ambient floor —
        // same 6px rhythm, lifted so the sheet reads between the lamp pools.
        if (ph < 1) { ctx.fillStyle = '#463629'; ctx.fillRect(x, 6, 1, DEEP_TOP - 4) }
        else if (ph >= 3 && ph < 4) { ctx.fillStyle = '#1b151a'; ctx.fillRect(x, 6, 1, DEEP_TOP - 4) }
    }
    // sheet joins every 96 world px + rivet rows
    const jx = ((-off % 96) + 96) % 96
    for (let x = jx - 96; x < W + 96; x += 96) {
        ctx.fillStyle = '#1c1512'; ctx.fillRect(x, 6, 2, DEEP_TOP - 4)
        ctx.fillStyle = '#574536'
        for (const ry of [14, 60, 106]) { ctx.fillRect(x - 3, ry, 2, 2); ctx.fillRect(x + 3, ry, 2, 2) }
    }
}

function transoms(ctx, camX, tick) {
    const off = Math.round((camX * 0.7) % 92)
    for (let i = -1; i < 5; i++) {
        const bx = i * 92 - off
        const seed = Math.floor(camX * 0.7 / 92) + i
        // #7365 item 2: frames lifted with the wall; the sodium glass below
        // is unchanged — it was never the unreadable part.
        ctx.fillStyle = '#24222a'
        ctx.fillRect(bx, 12, 34, 20)
        ctx.fillStyle = '#352b1e'
        ctx.fillRect(bx - 2, 10, 38, 3)
        // mullions
        ctx.fillStyle = '#42392a'
        ctx.fillRect(bx + 10, 12, 2, 20); ctx.fillRect(bx + 22, 12, 2, 20)
        if (R(seed * 7) > 0.55) {                    // some glass wears sodium light
            const flick = R(seed * 3) > 0.8 && tick % 90 < 12
            ctx.fillStyle = flick ? '#3d2f16' : '#54401d'
            ctx.fillRect(bx + 2, 14, 7, 16); ctx.fillRect(bx + 13, 14, 8, 16)
            ctx.fillStyle = 'rgba(255,217,138,0.25)'
            ctx.fillRect(bx + 2, 14, 7, 5); ctx.fillRect(bx + 13, 14, 8, 5)
        }
        // grime streaks under the glass
        ctx.fillStyle = 'rgba(8,6,10,0.55)'
        ctx.fillRect(bx + 4 + Math.floor(R(seed) * 8), 32, 2, 8 + Math.floor(R(seed + 5) * 10))
    }
}

function pipes(ctx, camX) {
    const off = Math.round((camX * 0.7) % 118)
    // #7365 item 2: the pipe run and its valve wheels lift with the ambient
    // floor — the yard's hardware reads above the waist now, not only in a pool.
    ctx.fillStyle = '#4e443a'
    ctx.fillRect(0, 44, W, 3)
    ctx.fillStyle = '#352e26'
    ctx.fillRect(0, 47, W, 1)
    for (let i = -1; i < 4; i++) {
        const px = i * 118 - off
        ctx.fillStyle = '#5e5243'
        ctx.fillRect(px, 42, 4, 7)                    // flanges
        ctx.fillStyle = '#554838'
        ctx.fillRect(px + 46, 47, 3, 10)             // short drop
        ctx.fillStyle = '#776349'
        ctx.fillRect(px + 44, 57, 7, 2)
        // valve wheel
        ctx.fillStyle = '#8f4034'
        ctx.fillRect(px + 84, 50, 8, 2)
        ctx.fillRect(px + 87, 47, 2, 8)
    }
}

function graffiti(ctx, camX) {
    const tags = [{ x: 150, s: 'DD' }, { x: 640, s: '87' }, { x: 430, s: 'DD' }]
    for (const t of tags) {
        const sx = t.x - camX
        if (sx > -24 && sx < W + 24) {
            ctx.save()
            ctx.globalAlpha = 0.8
            text(ctx, t.s, sx, 84, '#6b2b22', 1)
            ctx.restore()
        }
    }
}

function hangingLamps(ctx, camX, tick) {
    const off = Math.round((camX * 0.85) % 176)
    for (let i = -1; i < 3; i++) {
        const lx = i * 176 - off + 60
        const seed = Math.floor(camX * 0.85 / 176) + i
        const sway = lampSwayAt(seed, tick)
        // chain
        // #7365 item 2: chain and shade lift with the floor — the lamp itself
        // reads against the wall it hangs from, not only its pool below.
        ctx.fillStyle = '#3e362c'
        for (let s = 0; s < 46; s += 3) ctx.fillRect(lx + Math.round(sway * (s / 46)), s, 1, 2)
        // shade + bulb
        const bx = lx + sway
        ctx.fillStyle = '#564836'
        ctx.fillRect(bx - 7, 46, 14, 4)
        ctx.fillRect(bx - 5, 50, 10, 2)
        ctx.fillStyle = '#ffd98a'
        ctx.fillRect(bx - 2, 52, 4, 3)
    }
}

function yardFloor(ctx, camX) {
    for (let y = DEEP_TOP; y < H; y++) {
        const t = (y - DEEP_TOP) / (H - DEEP_TOP)
        ctx.fillStyle = `rgb(${Math.round(48 + t * 16)},${Math.round(42 + t * 13)},${Math.round(36 + t * 11)})`
        ctx.fillRect(0, y, W, 1)
    }
    // skirt where wall meets floor + hazard stripes
    ctx.fillStyle = '#171310'
    ctx.fillRect(0, DEEP_TOP - 4, W, 4)
    const so = Math.round(camX % 16)
    for (let x = -16; x < W + 16; x += 16) {
        const wx = x + so
        if (((wx % 32) + 32) % 32 < 16) { ctx.fillStyle = '#8a6a1e'; ctx.fillRect(x, DEEP_TOP - 4, 8, 3) }
    }
    // concrete pours
    const jo = Math.round(camX % 64)
    ctx.fillStyle = '#221c18'
    for (let x = -64; x < W + 64; x += 64) ctx.fillRect(x - jo, DEEP_TOP + 2, 1, H - DEEP_TOP - 2)
    ctx.fillRect(0, 174, W, 1)
    // oil + swarf
    for (let i = 0; i < 4; i++) {
        const wx = 150 * i + 70
        const sx = wx - camX
        if (sx > -46 && sx < W + 46) {
            ctx.fillStyle = 'rgba(8,8,12,0.55)'
            ctx.beginPath(); ctx.ellipse(sx, DEEP_BOT - 2 - (i % 2) * 18, 20 + (i % 3) * 6, 4 + (i % 2) * 2, 0, 0, Math.PI * 2); ctx.fill()
        }
    }
    for (let gy = DEEP_TOP + 6; gy < H; gy += 5) {
        for (let gx = 0; gx < W; gx += 5) {
            const wx = Math.floor((gx + camX) / 5)
            if (R(wx * 71 + gy * 13) > 0.9) { ctx.fillStyle = '#39312a'; ctx.fillRect(gx, gy, 2, 1) }
        }
    }
    // #8745: the yard earns the street's wear law (#8671). Crate drags —
    // paired runner scrapes with a lighter hair edge where the stock was
    // hauled — and damp patches pressed into the pours as stepped pixel
    // blots with a dashed rim. Seeded, world-anchored, never a soft ellipse.
    for (let i = 0; i < 3; i++) {
        let wx = 220 * i + 70 + Math.round(R(i * 43 + 6) * 50)
        let wy = DEEP_TOP + 14 + Math.round(R(i * 19 + 8) * 44)
        for (let s = 0; s < 30; s++) {
            const sx = Math.round(wx - camX)
            if (sx > -2 && sx < W + 2 && R(i * 13 + s * 3) > 0.18) {
                ctx.fillStyle = 'rgba(14,11,9,0.42)'
                ctx.fillRect(sx, wy, 2, 1)
                ctx.fillRect(sx, wy + 3, 2, 1)                      // the crate's second runner
                if (R(i * 17 + s) > 0.62) { ctx.fillStyle = 'rgba(110,96,78,0.22)'; ctx.fillRect(sx, wy - 1, 2, 1) }
            }
            wx += 1 + (R(i * 23 + s) > 0.8 ? 1 : 0)
            wy += R(i * 29 + s * 2) > 0.9 ? 1 : (R(i * 37 + s) > 0.96 ? -1 : 0)
        }
    }
    for (let i = 0; i < 3; i++) {                                   // damp patches
        const wx = 300 * i + 130
        const sx = Math.round(wx - camX)
        if (sx < -30 || sx > W + 30) continue
        const py = DEEP_TOP + 12 + Math.round(R(i * 7 + 4) * (DEEP_BOT - DEEP_TOP - 30))
        ctx.fillStyle = 'rgba(22,24,20,0.22)'
        for (let r2 = 0; r2 < 9; r2++) {
            const w2 = 14 - Math.abs(4 - r2) * 3 + Math.round(R(i * 31 + r2) * 3)
            if (w2 > 2) ctx.fillRect(sx - Math.floor(w2 / 2), py + r2, w2, 1)
        }
        // #8767 item 3: the rim traces the stepped silhouette, one step
        // LIGHTER than the body, so at 1x a blot reads as a wet patch with a
        // hard pixel edge — never a smooth dark ellipse. Side pixels hug each
        // row's outside on the dash rhythm; the caps dash across row 0 and
        // row 8's own widths, re-deriving them so the caps line up exactly.
        ctx.fillStyle = 'rgba(102,108,94,0.34)'
        for (let r2 = 0; r2 < 9; r2++) {
            const w2 = 14 - Math.abs(4 - r2) * 3 + Math.round(R(i * 31 + r2) * 3)
            if (w2 <= 2) continue
            const x0 = sx - Math.floor(w2 / 2)
            if (R(i * 41 + r2 * 3) > 0.4) ctx.fillRect(x0 - 1, py + r2, 1, 1)
            if (R(i * 43 + r2 * 5) > 0.4) ctx.fillRect(x0 + w2, py + r2, 1, 1)
        }
        const w0 = 2 + Math.round(R(i * 31) * 3)
        const x00 = sx - Math.floor(w0 / 2)
        for (let d = 0; d < w0; d += 3) {
            if (R(i * 37 + d) > 0.4) ctx.fillRect(x00 + d, py - 1, Math.min(2, w0 - d), 1)
        }
        const w8 = 2 + Math.round(R(i * 31 + 8) * 3)
        const x08 = sx - Math.floor(w8 / 2)
        for (let d = 0; d < w8; d += 3) {
            if (R(i * 47 + d) > 0.4) ctx.fillRect(x08 + d, py + 9, Math.min(2, w8 - d), 1)
        }
    }
}

// #2877 — swarf: the concrete between the pours lives. Bolt heads, swarf
// curls and flat steel chips scatter around the yard's four oil seeps,
// world-anchored so they scroll as one skin with the pours. Spots are built
// once from the deterministic hash — the floor never shimmers frame to frame.
export const SWARF_SPOTS = []
for (let i = 0; i < 4; i++) {
    for (let c = 0; c < 7; c++) {
        SWARF_SPOTS.push({
            wx: 150 * i + 70 + Math.round((R(i * 91 + c * 17) - 0.5) * 52),
            wy: DEEP_TOP + 8 + Math.round(R(i * 53 + c * 29) * (H - DEEP_TOP - 14)),
            kind: R(i * 7 + c * 3) > 0.66 ? 2 : R(i * 11 + c * 5) > 0.5 ? 1 : 0,
        })
    }
}
SWARF_SPOTS.forEach(Object.freeze)
Object.freeze(SWARF_SPOTS)

function swarf(ctx, camX) {
    for (const s of SWARF_SPOTS) {
        const sx = s.wx - camX
        if (sx < -4 || sx > W + 4) continue
        if (s.kind === 2) {                            // bolt head: dark with a glint
            ctx.fillStyle = '#4b5058'; ctx.fillRect(sx, s.wy, 2, 2)
            ctx.fillStyle = '#9aa2ac'; ctx.fillRect(sx, s.wy, 1, 1)
        } else if (s.kind === 1) {                     // swarf curl: three stepped slivers
            ctx.fillStyle = '#6d737c'
            ctx.fillRect(sx, s.wy, 2, 1); ctx.fillRect(sx + 1, s.wy + 1, 2, 1); ctx.fillRect(sx + 2, s.wy + 2, 1, 1)
        } else {                                       // flat steel chip
            ctx.fillStyle = '#828a94'; ctx.fillRect(sx, s.wy, 3, 1)
        }
    }
}

// #2877 — the leaking drum: set-dressing on a beat. A speck gathers at the
// weep stain, falls eight pixels, and the wet spot at the drum's foot pulses
// on the splash. Pure render-side cycle — nothing enters the sim.
export const DRIP_T = 72
export function dripPhase(tick) {
    const ph = ((tick % DRIP_T) + DRIP_T) % DRIP_T
    return { ph, fall: ph < 40 ? Math.round(ph * 0.2) : -1, splash: ph >= 40 && ph < 48 }
}

// #7365 item 1 — the building site: the block's half-built future. Same
// night as Walnuts, but the light is different: floods on tripods throw cool
// white cones (the street's sodium lamps are dead, the yard's hanging lamps
// are warm — the site is the cold stage). Concrete skeleton, a tower crane,
// chain-link, and poured floor underfoot. All cut in code, world-anchored.
function drawConstructionSite(ctx, camX, tick) {
    sky(ctx)
    // --- the half-built block: concrete skeleton behind the fence ---
    const boff = Math.round((camX * 0.5) % 240)
    for (let i = -1; i < 3; i++) {
        const bx = i * 240 - boff + 30
        if (bx < -110 || bx > W + 10) continue
        ctx.fillStyle = '#232a3a'                       // columns
        ctx.fillRect(bx, 34, 7, DEEP_TOP - 40)
        ctx.fillRect(bx + 66, 34, 7, DEEP_TOP - 40)
        ctx.fillStyle = '#2b3346'                       // floor slabs
        for (let f = 0; f < 3; f++) ctx.fillRect(bx - 5, 34 + f * 28, 92, 5)
        ctx.fillStyle = '#39415a'                       // rebar stubs on the top slab
        for (let r = 0; r < 5; r++) ctx.fillRect(bx + 4 + r * 17, 28, 2, 6)
        // one window already lit — someone lives in the skeleton
        if (R(Math.floor((bx + camX * 0.5) / 240) * 31 + 7) > 0.55) {
            ctx.fillStyle = '#5a6a8a'
            ctx.fillRect(bx + 20, 66, 5, 4)
        }
    }
    // --- tower crane: mast, jib, cable, hook (the hook sways a slow beat) ---
    const coff = Math.round((camX * 0.5) % 520)
    for (let i = 0; i < 2; i++) {
        const cx = i * 520 - coff + 140
        if (cx < -90 || cx > W + 90) continue
        ctx.fillStyle = '#1c2231'                       // mast
        ctx.fillRect(cx - 3, 16, 6, DEEP_TOP - 22)
        ctx.fillStyle = '#2a3145'                       // lattice rungs
        for (let r = 20; r < DEEP_TOP - 6; r += 8) ctx.fillRect(cx - 3, r, 6, 1)
        ctx.fillStyle = '#1c2231'                       // jib east, counter-jib west
        ctx.fillRect(cx - 36, 16, 100, 3)
        ctx.fillStyle = '#39415a'                       // pendant cables
        ctx.fillRect(cx - 30, 19, 1, 6); ctx.fillRect(cx + 58, 19, 1, 8)
        const hw = Math.round(Math.sin(tick / 90) * 2)  // hook on its cable
        ctx.fillStyle = '#4b5058'
        ctx.fillRect(cx + 48 + hw, 27, 1, 30)
        ctx.fillRect(cx + 46 + hw, 57, 5, 3)
    }
    // --- chain-link fence: the site's boundary at the back of the band ---
    ctx.fillStyle = '#20263a'
    ctx.fillRect(0, DEEP_TOP - 26, W, 2)                // top rail
    const foff = Math.round(camX % 32)
    ctx.fillStyle = '#2a3145'
    for (let i = -1; i < 11; i++) ctx.fillRect(i * 32 - foff, DEEP_TOP - 26, 2, 26)
    ctx.fillStyle = 'rgba(96,110,140,0.45)'             // mesh: sparse diamond dots
    for (let gx = 0; gx < W; gx += 6) {
        for (let gy = DEEP_TOP - 24; gy < DEEP_TOP - 2; gy += 6) {
            if (((gx + gy) / 6) % 2 === 0) ctx.fillRect(gx, gy, 1, 1)
        }
    }
    // --- light towers: cool-white floods, the site's key light (it IS on) ---
    const loff = Math.round((camX * 0.85) % 210)
    for (let i = -1; i < 3; i++) {
        const lx = i * 210 - loff + 70
        if (lx < -40 || lx > W + 40) continue
        ctx.fillStyle = '#1b2231'                       // tripod mast
        ctx.fillRect(lx - 1, DEEP_TOP - 48, 3, 48)
        ctx.fillStyle = '#11161f'                       // lamp head
        ctx.fillRect(lx - 6, DEEP_TOP - 54, 13, 6)
        ctx.fillStyle = '#dfe8f2'                       // lit glass
        ctx.fillRect(lx - 5, DEEP_TOP - 53, 11, 4)
        const g = ctx.createRadialGradient(lx, DEEP_TOP + 12, 4, lx, DEEP_TOP + 12, 76)
        g.addColorStop(0, 'rgba(214,228,244,0.13)')
        g.addColorStop(0.7, 'rgba(214,228,244,0.05)')
        g.addColorStop(1, 'rgba(214,228,244,0)')
        ctx.fillStyle = g
        ctx.beginPath(); ctx.arc(lx, DEEP_TOP + 12, 76, 0, Math.PI * 2); ctx.fill()
    }
    // --- floor: poured concrete, expansion joints, gravel speckle ---
    ctx.fillStyle = '#3d3a33'                           // curb strip
    ctx.fillRect(0, DEEP_TOP - 6, W, 6)
    ctx.fillStyle = '#454138'                           // poured slab
    ctx.fillRect(0, DEEP_TOP, W, H - DEEP_TOP)
    ctx.fillStyle = '#37342c'
    ctx.fillRect(0, DEEP_TOP, W, 2)
    const joff = Math.round(camX % 96)
    ctx.fillStyle = '#33302a'                           // expansion joints
    for (let i = -1; i < 5; i++) ctx.fillRect(i * 96 - joff, DEEP_TOP, 2, H - DEEP_TOP)
    for (let gy = DEEP_TOP + 6; gy < H; gy += 5) {      // gravel (world-anchored)
        for (let gx = 0; gx < W; gx += 5) {
            const wx = Math.floor((gx + camX) / 5)
            if (R(wx * 37 + gy * 11) > 0.88) { ctx.fillStyle = '#514c40'; ctx.fillRect(gx, gy, 2, 1) }
        }
    }
    // #8745: the site earns the street's wear law (#8671). Plank drags across
    // the pours, spall chips broken out along the joint bases. Seeded,
    // world-anchored, pixel dashes only — never a soft ellipse.
    // #8767: the trodden dirt lane is rebuilt from a uniform speckle field
    // (which read as noise at 1x) into a coherent band: the barrows roll one
    // path through the pours, so the wear is darkest and densest on the
    // barrow line and feathers out at the edges — a trodden gradient a
    // stranger reads as "path", not noise. Still seeded per world anchor.
    const LANE_Y = DEEP_TOP + 34                        // the barrow line, mid-band
    const LANE_HALF = 12
    const BODY = ['rgba(28,24,18,0.05)', 'rgba(28,24,18,0.09)', 'rgba(28,24,18,0.13)',
        'rgba(28,24,18,0.18)', 'rgba(26,22,16,0.24)']
    const CHATTER = ['rgba(52,46,36,0.14)', 'rgba(46,40,30,0.18)', 'rgba(40,34,26,0.22)',
        'rgba(34,28,20,0.26)', 'rgba(28,23,16,0.32)']
    for (let gy = LANE_Y - LANE_HALF; gy <= LANE_Y + LANE_HALF; gy += 2) {
        const t = 4 - Math.round(Math.abs(gy - LANE_Y) * 4 / LANE_HALF)   // 0 at the feather, 4 on the line
        for (let gx = 0; gx < W; gx += 4) {
            const wx = Math.floor((gx + camX) / 4)
            // trodden body: world-anchored breaks, coverage rising to the line
            if (R(wx * 31 + gy * 7 + 11) <= 0.30 + t * 0.16) {
                ctx.fillStyle = BODY[t]
                ctx.fillRect(gx, gy, 3, 1)
            }
            // wheel chatter: jittered ±1 row, denser and darker toward the line
            const r = R(wx * 23 + gy * 5 + 3)
            if (r >= 0.78 - t * 0.12) {
                const jy = gy + (r > 0.9 ? 1 : r < 0.82 ? -1 : 0)
                ctx.fillStyle = CHATTER[t]
                ctx.fillRect(gx, jy, r > 0.94 ? 3 : 2, 1)
            }
        }
    }
    // the rut core: two wheel tracks on the barrow line — seeded wobble, gaps
    // where the pour healed over the marks. Same grammar as the street's
    // ruts (#5342), world-anchored so they scroll with the camX.
    for (const off of [-3, 3]) {
        let ry = LANE_Y + off
        let prev = -8
        let prevY = ry
        for (let rx = 0; rx < W; rx += 2) {
            const wwx = Math.floor((rx + camX) / 2)
            const gapped = R(wwx * 13 + off * 7 + 5) < 0.22
            ry += R(wwx * 17 + off) > 0.86 ? (R(wwx * 19 + off * 3) > 0.5 ? 1 : -1) : 0
            ry = Math.max(LANE_Y - 6, Math.min(LANE_Y + 6, ry))
            if (gapped) { prev = -8; continue }
            if (prev !== -8 && rx - prev > 1 && Math.abs(ry - prevY) <= 1) {
                ctx.fillStyle = 'rgba(24,20,14,0.3)'
                ctx.fillRect(prev + 1, Math.round((prevY + ry) / 2), rx - prev - 1, 1)
            }
            ctx.fillStyle = 'rgba(22,18,12,0.42)'
            ctx.fillRect(rx, ry, 2, 1)
            prev = rx
            prevY = ry
        }
    }
    for (let i = 0; i < 2; i++) {                       // plank drags
        let wx = 250 * i + 90 + Math.round(R(i * 41 + 7) * 60)
        let wy = DEEP_TOP + 16 + Math.round(R(i * 19 + 2) * 40)
        for (let s = 0; s < 26; s++) {
            const sx = Math.round(wx - camX)
            if (sx > -2 && sx < W + 2 && R(i * 13 + s * 3) > 0.2) {
                ctx.fillStyle = 'rgba(28,24,18,0.4)'
                ctx.fillRect(sx, wy, 2, 1)
                if (R(i * 17 + s) > 0.6) { ctx.fillStyle = 'rgba(122,110,88,0.28)'; ctx.fillRect(sx, wy - 1, 2, 1) }
            }
            wx += 1 + (R(i * 23 + s) > 0.82 ? 1 : 0)
            wy += R(i * 29 + s * 2) > 0.88 ? 1 : 0
        }
    }
    for (let i = -1; i < 5; i++) {                      // spall at the joints
        const jx = i * 96 - joff
        if (jx < -12 || jx > W + 12 || R(i * 43 + 11) < 0.55) continue
        ctx.fillStyle = 'rgba(24,22,18,0.42)'
        for (let c = 0; c < 4; c++) {
            ctx.fillRect(jx + Math.round(R(i * 31 + c) * 8) - 4,
                DEEP_TOP + 14 + Math.round(R(i * 37 + c * 3) * (H - DEEP_TOP - 24)), 2, 2)
        }
    }
}

function drawWarehouse(ctx, camX, tick) {
    wall(ctx)
    corrugation(ctx, camX)
    transoms(ctx, camX, tick)
    pipes(ctx, camX)
    graffiti(ctx, camX)
    hangingLamps(ctx, camX, tick)
    yardFloor(ctx, camX)
    swarf(ctx, camX)
    // warm pools under the lamps, brighter than the street's sodium haze —
    // #2877: the pool rides its lamp. A swinging shade over a frozen pool is
    // wallpaper; light sliding across the concrete is a yard.
    const off = Math.round((camX * 0.85) % 176)
    for (let i = -1; i < 3; i++) {
        const lx = i * 176 - off + 60
        const seed = Math.floor(camX * 0.85 / 176) + i
        const px = lx + lampSwayAt(seed, tick)
        const g = ctx.createRadialGradient(px, DEEP_TOP + 16, 2, px, DEEP_TOP + 16, 60)
        g.addColorStop(0, 'rgba(255,196,110,0.14)')
        g.addColorStop(0.7, 'rgba(255,196,110,0.05)')
        g.addColorStop(1, 'rgba(255,196,110,0)')
        ctx.fillStyle = g
        ctx.beginPath(); ctx.arc(px, DEEP_TOP + 16, 60, 0, Math.PI * 2); ctx.fill()
    }
}

// #7526 — the factory floor: the run's third place, lit by its own trade.
// Press silhouettes stand along the back wall, the overhead conveyor still
// runs the night shift, and at the wall's foot a molten channel breathes
// under its grating — the floor's key light is warm and low, nothing like
// the site's cool floods (#7365) or the yard's sodium haze (#2877).
// Original art per docs/ART.md: the cabinet's factory is data, never pixels.
function drawFactoryFloor(ctx, camX, tick) {
    // --- back wall: dark panel steel, seams + rivets ---
    ctx.fillStyle = '#1d2330'
    ctx.fillRect(0, 0, W, DEEP_TOP)
    const woff = Math.round((camX * 0.5) % 64)
    ctx.fillStyle = '#232a3a'
    for (let i = -1; i < 7; i++) ctx.fillRect(i * 64 - woff, 0, 2, DEEP_TOP)
    ctx.fillStyle = '#2a3145'
    for (let i = -1; i < 7; i++) for (let ry = 8; ry < DEEP_TOP - 20; ry += 24) ctx.fillRect(i * 64 - woff + 4, ry, 1, 1)
    // --- clerestory: high windows, cold night beyond, panes that have gone dark ---
    const goff = Math.round((camX * 0.5) % 96)
    for (let i = -1; i < 5; i++) {
        const gx = i * 96 - goff + 12
        if (gx < -60 || gx > W + 4) continue
        ctx.fillStyle = '#141926'
        ctx.fillRect(gx, 14, 56, 18)
        ctx.fillStyle = '#33405c'
        ctx.fillRect(gx + 2, 16, 52, 14)
        ctx.fillStyle = '#1d2330'
        for (let p = 0; p < 4; p++) ctx.fillRect(gx + 2 + p * 13, 16, 2, 14)   // mullions
        if (R(Math.floor((gx + camX * 0.5) / 96) * 17 + 3) > 0.6) {
            ctx.fillStyle = '#0e1220'
            ctx.fillRect(gx + 28, 16, 12, 7)                                    // one pane gone dark
        }
    }
    // --- pipe run across the wall's crown, on brackets ---
    ctx.fillStyle = '#2a3145'
    ctx.fillRect(0, 40, W, 3)
    ctx.fillStyle = '#20263a'
    ctx.fillRect(0, 46, W, 2)
    const poff = Math.round((camX * 0.7) % 120)
    ctx.fillStyle = '#39415a'
    for (let i = -1; i < 4; i++) ctx.fillRect(i * 120 - poff + 30, 38, 3, 12)
    // --- press silhouettes along the back: frame, crown, parked ram, flywheel ---
    const soff = Math.round((camX * 0.7) % 180)
    for (let i = -1; i < 3; i++) {
        const px = i * 180 - soff + 40
        if (px < -70 || px > W + 10) continue
        ctx.fillStyle = '#242b3c'
        ctx.fillRect(px, DEEP_TOP - 66, 8, 66)                 // uprights
        ctx.fillRect(px + 44, DEEP_TOP - 66, 8, 66)
        ctx.fillRect(px - 4, DEEP_TOP - 74, 60, 10)            // crown
        ctx.fillStyle = '#2e3648'
        ctx.fillRect(px + 18, DEEP_TOP - 64, 16, 26)           // ram, parked high
        ctx.fillStyle = '#1a2030'
        ctx.fillRect(px - 8, DEEP_TOP - 8, 68, 8)              // bed
        ctx.fillStyle = '#2a3145'                              // flywheel: stacked-rect disc
        ctx.fillRect(px + 56, DEEP_TOP - 40, 14, 26)
        ctx.fillRect(px + 54, DEEP_TOP - 36, 18, 18)
        ctx.fillStyle = '#39415a'
        ctx.fillRect(px + 60, DEEP_TOP - 30, 6, 6)             // hub
        ctx.fillRect(px + 56, DEEP_TOP - 28, 14, 2)            // spoke
    }
    // --- overhead conveyor: rail on hangers, trolleys still running (tick-driven) ---
    ctx.fillStyle = '#1c2231'
    ctx.fillRect(0, 58, W, 2)
    const hoff = Math.round((camX * 0.85) % 150)
    ctx.fillStyle = '#232a3a'
    for (let i = -1; i < 4; i++) ctx.fillRect(i * 150 - hoff + 20, 52, 2, 6)
    const toff = Math.round((camX * 0.85 + tick * 0.3) % 150)
    for (let i = -1; i < 4; i++) {
        const tx = i * 150 - toff + 60
        if (tx < -20 || tx > W + 4) continue
        ctx.fillStyle = '#11161f'
        ctx.fillRect(tx, 60, 1, 12)                            // drop rod
        ctx.fillStyle = '#3a4256'
        ctx.fillRect(tx - 5, 72, 11, 8)                        // the trolley's load
        ctx.fillStyle = '#4b5058'
        ctx.fillRect(tx - 5, 72, 11, 2)
    }
    // --- the molten channel under its grating: the floor's key light, warm,
    // low and slow-breathing — a pour, not a flicker ---
    const breathe = 0.10 + 0.03 * Math.sin(tick / 47)
    ctx.fillStyle = '#141926'
    ctx.fillRect(0, DEEP_TOP - 14, W, 14)                      // the trench
    ctx.fillStyle = `rgba(232,114,42,${breathe.toFixed(3)})`
    ctx.fillRect(0, DEEP_TOP - 10, W, 9)                       // the melt itself
    ctx.fillStyle = '#ff9a3c'
    for (let gx = 0; gx < W; gx += 3) {
        if (R(gx * 7 + Math.floor(camX / 3)) > 0.72) ctx.fillRect(gx, DEEP_TOP - 8, 2, 2)  // skin breaks
    }
    ctx.fillStyle = '#0e1220'                                  // grating bars over the glow
    for (let gx = 0; gx < W; gx += 6) ctx.fillRect(gx, DEEP_TOP - 14, 3, 14)
    ctx.fillStyle = '#2a3145'
    ctx.fillRect(0, DEEP_TOP - 15, W, 1)                       // grate curb
    const g = ctx.createRadialGradient(W / 2, DEEP_TOP - 4, 6, W / 2, DEEP_TOP - 4, 130)
    g.addColorStop(0, `rgba(255,140,50,${(breathe * 0.9).toFixed(3)})`)
    g.addColorStop(1, 'rgba(255,140,50,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, DEEP_TOP + 30)
    // --- floor: worn plate concrete, plate speckle, a faded amber aisle line,
    // oil stains seeded along the band ---
    ctx.fillStyle = '#3a3d44'
    ctx.fillRect(0, DEEP_TOP, W, H - DEEP_TOP)
    ctx.fillStyle = '#2e3138'
    ctx.fillRect(0, DEEP_TOP, W, 2)
    const joff = Math.round(camX % 110)
    ctx.fillStyle = '#33363c'
    for (let i = -1; i < 5; i++) ctx.fillRect(i * 110 - joff, DEEP_TOP, 2, H - DEEP_TOP)
    for (let gy = DEEP_TOP + 5; gy < H; gy += 5) {
        for (let gx = 0; gx < W; gx += 5) {
            const wx = Math.floor((gx + camX) / 5)
            if (R(wx * 41 + gy * 13) > 0.9) { ctx.fillStyle = '#484c54'; ctx.fillRect(gx, gy, 2, 1) }
        }
    }
    // #8745: the aisle earns its cart wear — the amber line is dashed out
    // where the casters have tracked it deepest (seeded per WORLD anchor, so
    // the worn dashes ride the floor, not the screen), with a polished band
    // under the run. Same wear law as the street (#8671), factory-flavoured.
    const aoff = Math.round(camX % 26)
    const anchor = Math.floor(camX / 26)
    // #8767 item 2: the polished band was a flat 6px stripe that read as
    // nothing against the plate speckle at 1x. Rebuilt in the trodden-lane
    // grammar (#8770): a stepped sheen gradient — darkest on the cart line,
    // feathered at both edges, coverage broken per world anchor — plus a
    // broken specular dash on the core rows where the polish catches the
    // lamp light. Pixel rows only; no soft band, no screen-space scroll.
    const BAND_Y = DEEP_TOP + 43                              // cart line, mid-band
    const BAND_A = [0.08, 0.16, 0.24, 0.24, 0.16, 0.08]       // feather → core → feather
    for (let row = 0; row < 6; row++) {
        const gy = BAND_Y - 2 + row
        const t = row < 3 ? row : 5 - row                     // 0 at feather, 2 on the line
        for (let gx = 0; gx < W; gx += 4) {
            const wx = Math.floor((gx + camX) / 4)
            if (R(wx * 29 + gy * 9 + 17) <= 0.30 + t * 0.28) {
                ctx.fillStyle = `rgba(16,18,24,${BAND_A[row]})`
                ctx.fillRect(gx, gy, 3, 1)
            }
        }
    }
    // specular: broken 2px sheen dashes on the core rows — the polish itself
    for (let gx = 0; gx < W; gx += 6) {
        const wx = Math.floor((gx + camX) / 6)
        if (R(wx * 37 + 23) > 0.5) { ctx.fillStyle = 'rgba(148,158,180,0.10)'; ctx.fillRect(gx, BAND_Y, 2, 1) }
        if (R(wx * 43 + 7) > 0.66) { ctx.fillStyle = 'rgba(148,158,180,0.07)'; ctx.fillRect(gx + 2, BAND_Y - 1, 2, 1) }
    }
    for (let i = -1; i < 14; i++) {
        const wx = (i + anchor) * 26
        const r = R(wx * 7 + 5)
        if (r > 0.42) {
            ctx.fillStyle = 'rgba(184,134,46,0.4)'
            ctx.fillRect(i * 26 - aoff, DEEP_TOP + 38, 16, 2)
        } else if (r > 0.2) {
            ctx.fillStyle = 'rgba(184,134,46,0.18)'                 // caster-worn remnant
            ctx.fillRect(i * 26 - aoff + Math.round(R(wx * 3) * 11), DEEP_TOP + 38, 4 + Math.round(R(wx * 11) * 4), 2)
        }                                                            // else: the line is gone
    }
    for (let i = 0; i < 5; i++) {
        const wx = i * 210 + 90
        const sx = Math.round(wx - camX)
        if (sx < -20 || sx > W + 20) continue
        const ry = DEEP_TOP + 14 + Math.floor(R(i * 53 + 11) * 50)
        ctx.fillStyle = 'rgba(16,18,24,0.5)'
        ctx.fillRect(sx - 8, ry, 16, 3)
        ctx.fillRect(sx - 5, ry + 3, 10, 2)
        ctx.fillRect(sx - 10, ry + 1, 3, 1)
        // #8767 item 2: drip run — the stain weeps a pixel-dashed 2px thread
        // down-slope (the #8745 1px squares vanished at 1x): 2px dashes with
        // seeded gaps and a one-pixel wobble, one alpha step darker near the
        // stain and fading down-slope, so the run reads as weeping, not speckle.
        if (R(i * 53 + 11) > 0.5) {
            let dx = sx - 2 + Math.round(R(i * 67) * 3)
            for (let d = 0; d < 10; d++) {
                if (R(i * 61 + d) > 0.34) {
                    ctx.fillStyle = d < 4 ? 'rgba(16,18,24,0.42)' : d < 7 ? 'rgba(16,18,24,0.32)' : 'rgba(16,18,24,0.22)'
                    ctx.fillRect(dx, ry + 5 + d, 2, 1)
                }
                if (R(i * 71 + d) > 0.8) dx += R(i * 73 + d) > 0.5 ? 1 : -1
                dx = Math.max(sx - 4, Math.min(sx + 2, dx))
            }
        }
    }
}

// #12691: the billboard — stage 1's two-level set piece. The footprint is
// solid street-level (blocked() holds every body outside it below the
// facade's lip); the roof above is the fight's second level, and the wood at
// LADDER_X is the only road between them. Paint law: the building rides
// LAST in the stage-1 background so it covers the sidewalk, grain and street
// hardware inside the footprint the way a real wall does — entities sort
// over it by depth, roof men behind street men, both over the brick.
function billboardBuilding(ctx, camX) {
    const x0 = ROOF_X0 - camX
    const x1 = ROOF_X1 - camX
    if (x1 < -8 || x0 > W + 8) return
    const wallTop = FACADE_Y - ROOF_Z          // the roof's front edge (screen y)
    const roofTop = DEEP_TOP - ROOF_Z          // the roof plane's back edge
    // roof plane — tar and gravel, seeded speckle in the street's own grain
    // language lifted to the roof; the far parapet reads as one dark line.
    ctx.fillStyle = '#262230'
    ctx.fillRect(x0, roofTop, x1 - x0, wallTop - roofTop)
    for (let i = 0; i < 90; i++) {
        const gx = x0 + Math.floor(R(i * 17 + 3) * (x1 - x0))
        const gy = roofTop + 2 + Math.floor(R(i * 29 + 7) * (wallTop - roofTop - 6))
        ctx.fillStyle = R(i * 31) > 0.5 ? '#302c3c' : '#1c1926'
        ctx.fillRect(gx, gy, 2, 1)
    }
    ctx.fillStyle = '#14111c'
    ctx.fillRect(x0, roofTop, x1 - x0, 2)
    // parapet lip at the roof's front edge — moonlit cap over a brick face;
    // the wood hooks over it, its top riding above the cap.
    ctx.fillStyle = '#4a322a'
    ctx.fillRect(x0, wallTop - 4, x1 - x0, 4)
    ctx.fillStyle = '#6a5a50'
    ctx.fillRect(x0, wallTop - 4, x1 - x0, 1)
    // facade — dark brick, seeded per-brick tone (three steps around the
    // base), mortar course every 4 px, courses offset like real brick. The
    // seed rides the WORLD brick (bx + camX), so the tone travels with the
    // wall instead of shimmering as the camera scrolls.
    ctx.fillStyle = '#3a2620'
    ctx.fillRect(x0, wallTop, x1 - x0, FACADE_Y - wallTop)
    for (let row = 0; row * 4 < FACADE_Y - wallTop; row++) {
        const ry = wallTop + row * 4
        const off = row % 2 ? 4 : 0
        for (let bx = x0 - 8 + off; bx < x1; bx += 8) {
            const cx0 = Math.max(x0, bx), cx1 = Math.min(x1, bx + 7)
            if (cx1 <= cx0) continue
            const r = R((bx + camX) * 13 + row * 57)
            ctx.fillStyle = r > 0.72 ? '#452e26' : r < 0.24 ? '#31201b' : '#3a2620'
            ctx.fillRect(cx0, ry, cx1 - cx0, 3)
        }
        ctx.fillStyle = 'rgba(20,12,10,0.55)'
        ctx.fillRect(x0, ry + 3, x1 - x0, 1)
    }
    // corner pilasters — the facade's own edges a shade darker, so the
    // building has corners instead of reading as a cut-out in the skyline.
    ctx.fillStyle = 'rgba(16,10,8,0.5)'
    ctx.fillRect(x0, wallTop, 5, FACADE_Y - wallTop)
    ctx.fillRect(x1 - 5, wallTop, 5, FACADE_Y - wallTop)
    // the sign — WALNUTS in the cabinet's own 5x7 face, amber letters on a
    // dead board. The street's lamps stay dead (#7189), so the sign reads by
    // its shape and one moonlit rail, never by a glow.
    const bw = textWidth('WALNUTS', 2)
    const bx0 = Math.round((x0 + x1) / 2 - bw / 2) - 7
    const by0 = wallTop + 6
    ctx.fillStyle = '#0e0b08'
    ctx.fillRect(bx0 - 2, by0 - 2, bw + 14, 22)
    ctx.fillStyle = '#221a12'
    ctx.fillRect(bx0, by0, bw + 10, 18)
    ctx.fillStyle = '#6a5a50'
    ctx.fillRect(bx0, by0, bw + 10, 1)
    text(ctx, 'WALNUTS', bx0 + 5, by0 + 2, '#e0a83c', 2)
    // the shop front — a dark recess door and a rolled steel shutter, slat
    // by slat: the street's businesses are closed, the way every lamp on it
    // is dead. Both sit below the sign's rail, on the facade's own face.
    ctx.fillStyle = '#120d0a'
    ctx.fillRect(x0 + 96, wallTop + 28, 16, FACADE_Y - wallTop - 28)
    ctx.fillStyle = '#2a1c14'
    ctx.fillRect(x0 + 97, wallTop + 29, 14, 2)
    const shX = Math.round(x0 + (x1 - x0) * 0.62)
    ctx.fillStyle = '#262b3a'
    ctx.fillRect(shX, wallTop + 24, 56, FACADE_Y - wallTop - 24)
    ctx.fillStyle = '#1a1e2a'
    for (let sl = wallTop + 26; sl < FACADE_Y - 2; sl += 4) ctx.fillRect(shX + 1, sl, 54, 1)
    ctx.fillStyle = '#3a4054'
    ctx.fillRect(shX, wallTop + 24, 56, 2)
    // the wood — two rails and rungs at LADDER_X, hooked over the parapet so
    // the climber steps off onto the roof plane; the base stands on the
    // sidewalk at the facade's foot. Rungs first, rails over their ends.
    const lx = LADDER_X - camX
    if (lx > -12 && lx < W + 12) {
        const topY = wallTop - 8
        const botY = FACADE_Y
        ctx.fillStyle = '#5a3e22'
        for (let ry = topY + 6; ry < botY - 2; ry += 5) ctx.fillRect(lx - 4, ry, 8, 2)
        ctx.fillStyle = '#7a5a30'
        ctx.fillRect(lx - 6, topY, 2, botY - topY)
        ctx.fillRect(lx + 4, topY, 2, botY - topY)
        ctx.fillStyle = '#9a7a4a'
        ctx.fillRect(lx - 6, topY, 1, botY - topY)
        ctx.fillRect(lx + 4, topY, 1, botY - topY)
    }
    // the building's own foot — a contact shadow where brick meets asphalt,
    // a hair wider than the footprint so the wall sits ON the street.
    ctx.fillStyle = 'rgba(8,10,16,0.45)'
    ctx.fillRect(x0 - 3, FACADE_Y, x1 - x0 + 6, 3)
}

export function drawBackground(ctx, camX, _tick, stage = 1) {
    if (stage === 2) { drawConstructionSite(ctx, camX, _tick); return }   // #7365 item 1: the site
    if (stage === 3) { drawFactoryFloor(ctx, camX, _tick); return }       // #7526: the factory floor
    if (stage === 4) { drawWarehouse(ctx, camX, _tick); return }          // the hideout yard
    sky(ctx)
    houses(ctx, camX)
    pylons(ctx, camX)
    fenceHedge(ctx, camX)
    // sidewalk + curb
    ctx.fillStyle = '#3a3f52'
    ctx.fillRect(0, DEEP_TOP - 6, W, 6)
    ctx.fillStyle = '#2a2e3f'
    ctx.fillRect(0, DEEP_TOP, W, 2)
    // #7189: dead street lamps — the glow pools below ride on these; the
    // fittings were bare, so the haze floated with no source. Dead fittings,
    // same anchor as the pools: dark steel pole, moonlit rim, lantern head
    // unlit with dust in the glass — no glow, no cast (the cast law stays yard-only).
    for (let i = 0; i < 6; i++) {
        const lwx = i * 190 + 60
        // #12691: the billboard's footprint stands where lamp 3 stands — the
        // wall covers this stretch, and a pool with its lamp inside a wall
        // would float sourceless again (#7189), so the hardware skips it.
        if (lwx > ROOF_X0 - 10 && lwx < ROOF_X1 + 10) continue
        const lx = Math.round(lwx - camX)
        if (lx < -24 || lx > W + 24) continue
        const baseY = DEEP_TOP - 1
        const topY = baseY - 42
        // pole rising off the curb, moonlit left rim
        ctx.fillStyle = '#1b2231'
        ctx.fillRect(lx - 1, topY, 3, baseY - topY)
        ctx.fillStyle = '#2e384c'
        ctx.fillRect(lx - 1, topY, 1, baseY - topY)
        // collar band where the head seated
        ctx.fillStyle = '#11161f'
        ctx.fillRect(lx - 2, topY + 10, 5, 2)
        // dead lantern head — cap, dead glass, faint moonlight on the rim
        ctx.fillStyle = '#11161f'
        ctx.fillRect(lx - 6, topY - 7, 13, 3)
        ctx.fillStyle = '#333d52'
        ctx.fillRect(lx - 6, topY - 7, 13, 1)
        ctx.fillStyle = '#0e131c'
        ctx.fillRect(lx - 5, topY - 4, 11, 4)
        ctx.fillStyle = '#1a2230'
        ctx.fillRect(lx - 3, topY - 3, 7, 2)
    }
    // #7189: wreckage along the curb seam — a litter-dumped edge, not a clean line.
    // Small, low-contrast, world-anchored (same seed law as the tar seams).
    for (let i = 0; i < 5; i++) {
        const wx = 140 * i + 112
        if (wx > ROOF_X0 - 10 && wx < ROOF_X1 + 10) continue   // #12691: inside the billboard's footprint
        const sx = Math.round(wx - camX)
        if (sx < -14 || sx > W + 14) continue
        const ry = DEEP_TOP - 5
        const kind = i % 3
        if (kind === 0) {
            // trash bag squashed against the curb — warm canvas, not foliage
            ctx.fillStyle = '#3d352a'
            ctx.fillRect(sx - 4, ry - 4, 8, 4)
            ctx.fillRect(sx - 2, ry - 6, 4, 2)
            ctx.fillStyle = '#52482f'
            ctx.fillRect(sx - 2, ry - 5, 3, 2)
            ctx.fillStyle = '#2a251d'
            ctx.fillRect(sx - 4, ry - 1, 8, 1)
        } else if (kind === 1) {
            // crushed cans lined up the curb — grey body, copper top rim
            ctx.fillStyle = '#46505e'
            ctx.fillRect(sx - 3, ry - 4, 3, 4)
            ctx.fillStyle = '#5a6572'
            ctx.fillRect(sx + 1, ry - 3, 2, 3)
            ctx.fillStyle = '#6a5638'
            ctx.fillRect(sx - 3, ry - 4, 2, 1)
        } else {
            // a bottle on its side — pale grey-blue glass, not leaves
            ctx.fillStyle = '#33606a'
            ctx.fillRect(sx - 5, ry - 2, 8, 2)
            ctx.fillStyle = '#4a8288'
            ctx.fillRect(sx - 5, ry - 2, 4, 1)
            ctx.fillStyle = '#24434a'
            ctx.fillRect(sx + 2, ry - 2, 1, 1)
        }
    }
    // asphalt band with grain + tar seams
    for (let y = DEEP_TOP + 2; y < H; y++) {
        const t = (y - DEEP_TOP) / (H - DEEP_TOP)
        ctx.fillStyle = `rgb(${Math.round(38 + t * 14)},${Math.round(40 + t * 14)},${Math.round(50 + t * 14)})`
        ctx.fillRect(0, y, W, 1)
    }
    for (let gy = DEEP_TOP + 4; gy < H; gy += 3) {
        for (let gx = 0; gx < W; gx += 4) {
            const wx = Math.floor((gx + camX) / 4)
            if (R(wx * 131 + gy * 17) > 0.78) {
                // #5342: the grain has to survive a 4x cabinet upscale — the old
                // ±10/255 specks vanished into the base ramp at 1280x720
                ctx.fillStyle = R(wx + gy) > 0.5 ? '#3e4358' : '#222633'
                ctx.fillRect(gx, gy, 2, 1)
            }
        }
    }
    // #12268: large-scale tonal structure — grain, seams, ruts and the worn
    // lane all sit within ~±10/255 of the base ramp, so at play scale the band
    // still read as one flat grey sheet (ART.md rule 3: texture, not flat
    // fills). World-anchored coarse cells lift or drop the stock one
    // perceptual step each (#10205's lesson at cell scale): patches of kept
    // and worn asphalt under the moon, never a painted line or a light.
    for (let gy = DEEP_TOP + 2; gy < H; gy += 8) {
        for (let gx = 0; gx < W; gx += 16) {
            const wx = Math.floor((gx + camX) / 16)
            const wy = Math.floor(gy / 8)
            const r = R(wx * 31 + wy * 57)
            if (r > 0.82) ctx.fillStyle = 'rgba(158,170,200,0.09)'
            else if (r < 0.18) ctx.fillStyle = 'rgba(6,8,14,0.12)'
            else continue
            ctx.fillRect(gx, gy, 16, 8)
        }
    }
    // #12268 gap 2: the band is moon-only — #7189 kept the street lamps dead,
    // so nothing gave the asphalt a light direction at play scale. A faint cool
    // sheen aligned to the moon's screen column (the sky cache is fixed: the
    // moon sits at x=258) lays one perceptual step of moonlight (#10205) down
    // the street — screen-anchored, falling off with distance from that column.
    // Cool palette only: no warm pool, no painted line, the lamps stay dead.
    // 2px columns keep the band's pixel language.
    for (let gx = 0; gx < W; gx += 2) {
        const d = Math.abs(gx + 1 - 258)
        if (d > 150) continue
        const a = 0.065 * (1 - d / 150)
        if (a < 0.012) continue
        ctx.fillStyle = `rgba(150,168,205,${a.toFixed(3)})`
        ctx.fillRect(gx, DEEP_TOP + 2, 2, H - DEEP_TOP - 2)
    }
    // world-anchored tar seams — the street's own join lines, wobbly by seed
    for (let i = 0; i < 6; i++) {
        const wx = 130 * i + 40
        const sx = Math.round(wx - camX)
        if (sx < -4 || sx > W + 4) continue
        ctx.fillStyle = 'rgba(24,26,38,0.62)'
        for (let y = DEEP_TOP + 2; y < H; y += 10) {
            const wob = Math.round(R(Math.floor(wx / 10) + Math.floor(y / 10)) * 2) - 1
            ctx.fillRect(sx + wob, y, 1, 10)
        }
    }
    // #5342: the curb's shadow falls INTO the band, so the fence and hedge stand
    // on the street instead of floating over a flat grey sheet
    for (let i = 0; i < 7; i++) {
        ctx.fillStyle = `rgba(10,12,20,${(0.34 - i * 0.045).toFixed(3)})`
        ctx.fillRect(0, DEEP_TOP + 2 + i, W, 1)
    }
    // #5342: worn wheel-ruts — two faded tracks down the band with seeded wobble
    // and gaps, so the grey has a direction and a history at cabinet scale
    for (const ry of [DEEP_TOP + 22, DEEP_TOP + 62]) {
        ctx.fillStyle = 'rgba(16,18,28,0.58)'
        for (let gx = 0; gx < W; gx += 2) {
            const wx = gx + camX
            if (R(Math.floor(wx / 24) + ry * 3) < 0.22) continue
            const wob = Math.round(R(Math.floor(wx / 6) + ry) * 2) - 1
            // #10205: two rows, not one — a 1 px rut vanishes at the cabinet
            // upscale the way the old grain did (#5342), so the track carries
            // direction at play scale; the seeded gaps keep it worn, not lined
            ctx.fillRect(gx, ry + wob, 2, 2)
        }
    }
    // #8671: the crowd's worn lane — traffic and brawls polish the asphalt
    // inside the depth band darker and mottled, so the dodge space reads as a
    // trodden lane and the sheet outside it stays the cleaner stock. Seeded
    // per world anchor, moonlight palette only: wear, never a painted line.
    for (let gy = DEEP_TOP + 4; gy < DEEP_BOT - 2; gy += 2) {
        for (let gx = 0; gx < W; gx += 6) {
            const wx = Math.floor((gx + camX) / 6)
            const r = R(wx * 17 + gy * 7)
            if (r > 0.6) {
                // #10205: one perceptual step lifted — at 0.30/0.18 the mottle
                // sat under the grain noise floor at 1280x720 and the trodden
                // lane never read against the stock sheet outside the band
                ctx.fillStyle = r > 0.85 ? 'rgba(12,14,22,0.38)' : 'rgba(16,18,28,0.24)'
                ctx.fillRect(gx, gy, 4, 2)
            }
        }
    }
    // #8671: manhole discs — the street's own hardware: dark pixel circle,
    // hatch bars, a moonlit rim on the top edge and a grounded shadow under
    // the near lip. World-anchored, seeded per disc.
    for (let i = 0; i < 3; i++) {
        const wx = 260 * i + 170
        const sx = Math.round(wx - camX)
        if (sx < -20 || sx > W + 20) continue
        const my = DEEP_TOP + 34 + Math.round(R(i * 11 + 5) * (DEEP_BOT - DEEP_TOP - 52))
        ctx.fillStyle = 'rgba(8,10,16,0.5)'
        ctx.fillRect(sx - 8, my + 6, 16, 2)
        ctx.fillStyle = 'rgba(20,23,34,0.9)'
        ctx.fillRect(sx - 7, my - 3, 14, 8)
        ctx.fillRect(sx - 8, my - 2, 16, 6)
        ctx.fillRect(sx - 6, my - 5, 12, 2)
        ctx.fillRect(sx - 6, my + 5, 12, 2)
        ctx.fillStyle = 'rgba(52,58,78,0.8)'
        ctx.fillRect(sx - 5, my - 2, 10, 1)
        ctx.fillRect(sx - 5, my + 1, 10, 1)
        ctx.fillRect(sx - 1, my - 4, 1, 8)
        ctx.fillStyle = 'rgba(120,128,156,0.55)'
        ctx.fillRect(sx - 5, my - 5, 10, 1)
        ctx.fillRect(sx - 7, my - 3, 3, 1)
        ctx.fillRect(sx + 4, my - 3, 3, 1)
    }
    // #8671: hairline cracks — seeded jagged walks across the sheet with a
    // branch tick, so the grey has a history at 1x instead of reading as one
    // poured slab. World-anchored: the crack walks with the street.
    for (let i = 0; i < 4; i++) {
        let wx = 210 * i + 60 + Math.round(R(i * 23 + 9) * 80)
        let wy = DEEP_TOP + 8 + Math.round(R(i * 19 + 4) * (H - DEEP_TOP - 24))
        ctx.fillStyle = 'rgba(14,16,26,0.62)'
        for (let s = 0; s < 22; s++) {
            const sx = Math.round(wx - camX)
            if (sx > -2 && sx < W + 2) {
                ctx.fillRect(sx, wy, 1, 1)
                // #10205: a moon-side tick every few steps — the yard's lit-rim
                // language (#7365) on the crack, so the walk reads at 1x instead
                // of dissolving into the grain
                if (s % 7 === 3) {
                    ctx.fillStyle = 'rgba(96,102,126,0.22)'
                    ctx.fillRect(sx, wy - 1, 1, 1)
                    ctx.fillStyle = 'rgba(14,16,26,0.62)'
                }
            }
            wx += R(i * 31 + s) > 0.45 ? 1 : 0
            wy += R(i * 37 + s * 2) > 0.66 ? 1 : (R(i * 41 + s) > 0.82 ? -1 : 0)
            if (s === 9) { wx += 1; wy += 1 }
        }
    }
    // #5342: patch wear — resheeted asphalt drawn as thin faded strips with a
    // speckled top edge, seeded per world anchor; mid-scale structure reads
    // as worn patches, never as soft dark ellipses (a puddle at cabinet scale)
    for (let i = 0; i < 8; i++) {
        const wx = 120 * i + 30
        const sx = wx - camX
        if (sx < -48 || sx > W + 48) continue
        const py = DEEP_TOP + 10 + Math.round(R(i * 7 + 3) * (H - DEEP_TOP - 28))
        const pw = 26 + Math.round(R(i * 13) * 22)
        const x0 = Math.round(sx - pw / 2)
        // primary wear band — #10205: lifted to a tone step (0.34) with an
        // inner darker band, so a patch reads as resheeted asphalt at play
        // scale instead of a whisper under the grain noise floor
        ctx.fillStyle = 'rgba(14,16,26,0.34)'
        ctx.fillRect(x0, py, pw, 3)
        ctx.fillStyle = 'rgba(10,12,20,0.26)'
        ctx.fillRect(x0 + 2, py + 1, pw - 4, 2)
        // worn top edge — a hair of lighter asphalt, unevenly dashed
        ctx.fillStyle = 'rgba(96,102,126,0.30)'
        for (let d = 0; d < pw; d += 4) {
            if (R(i * 31 + d) > 0.35) ctx.fillRect(x0 + d, py - 1, 3, 1)
        }
        // seeded speckle pressing into the band so the edges don't read as a bar
        ctx.fillStyle = 'rgba(14,16,26,0.30)'
        for (let d = 0; d < pw; d += 5) {
            if (R(i * 29 + d) > 0.5) ctx.fillRect(x0 + d, py + 1, 2, 1)
        }
    }
    // #5342: storm grates at the curb — dark slot with slits, one per block
    for (let i = 0; i < 4; i++) {
        const wx = 240 * i + 150
        const sx = Math.round(wx - camX)
        if (sx < -14 || sx > W + 14) continue
        const gy2 = DEEP_TOP + 8
        ctx.fillStyle = 'rgba(8,10,16,0.8)'
        ctx.fillRect(sx, gy2, 11, 4)
        ctx.fillStyle = 'rgba(96,102,126,0.5)'
        for (let s = 0; s < 3; s++) ctx.fillRect(sx + 2 + s * 3, gy2 + 1, 1, 2)
    }
    // a curb seam where the street meets the grass and a shadow gutter at the
    // near edge — texture the band instead of grading it alone
    ctx.fillStyle = 'rgba(70,76,98,0.75)'
    ctx.fillRect(0, DEEP_TOP + 2, W, 1)
    ctx.fillStyle = 'rgba(10,12,20,0.42)'
    ctx.fillRect(0, H - 8, W, 8)
    ctx.fillStyle = 'rgba(86,92,116,0.5)'
    ctx.fillRect(0, H - 9, W, 1)
    // oil stains — two or three short dark dashes with a lighter rim,
    // not one soft ellipse (a stain, not a puddle)
    for (let i = 0; i < 3; i++) {
        const wx = 180 * i + 90
        const sx = wx - camX
        if (sx > -40 && sx < W + 40) {
            ctx.fillStyle = 'rgba(10,12,20,0.42)'
            ctx.fillRect(sx - 12, DEEP_BOT - 6, 24, 2)
            ctx.fillRect(sx - 6, DEEP_BOT - 4, 18, 2)
            ctx.fillStyle = 'rgba(78,84,106,0.14)'
            ctx.fillRect(sx - 12, DEEP_BOT - 7, 24, 1)
        }
    }
    // sodium lamp glow pools (world-anchored)
    for (let i = 0; i < 6; i++) {
        const pwx = i * 190 + 60
        if (pwx > ROOF_X0 - 10 && pwx < ROOF_X1 + 10) continue   // #12691: the pool's lamp is inside the wall
        const lx = pwx - camX
        if (lx > -80 && lx < W + 80) {
            const g = ctx.createRadialGradient(lx, DEEP_TOP + 34, 4, lx, DEEP_TOP + 34, 76)
            g.addColorStop(0, 'rgba(255,190,90,0.16)')
            g.addColorStop(1, 'rgba(255,190,90,0)')
            ctx.fillStyle = g
            ctx.fillRect(lx - 70, DEEP_TOP - 20, 140, 120)
        }
    }
    // #12691: the billboard rides LAST — it covers the sidewalk, grain and
    // curb hardware inside its footprint the way a real wall does.
    billboardBuilding(ctx, camX)
}

// foreground props drawn after entities whose feet are nearer than them
export const PROPS = [
    { x: 210, y: DEEP_BOT + 6, kind: 'bin' },
    { x: 520, y: DEEP_BOT + 8, kind: 'hydrant' },
    { x: 810, y: DEEP_BOT + 6, kind: 'bin' },
]

export function drawProp(ctx, p, camX, tick = 0) {
    const sx = Math.round(p.x - camX)
    if (sx < -30 || sx > W + 30) return
    if (p.kind === 'bin') {
        // #7189: the bin wears a shadow like everything else on the street —
        // drawn lightly, straight down (street cast law: no lean)
        drawShadow(ctx, sx, p.y + 1, 15, 0.30)
        ctx.fillStyle = '#31404e'
        ctx.fillRect(sx - 7, p.y - 16, 14, 16)
        ctx.fillStyle = '#243240'
        ctx.fillRect(sx - 8, p.y - 18, 16, 3)
        ctx.fillStyle = '#1a242f'
        ctx.fillRect(sx - 5, p.y - 12, 10, 2)
    } else if (p.kind === 'drum') {
        // #2877: the yard's drums sit IN the lamp light — a grounded shadow
        // that leans with the cast, and on one of them the weep stain finally
        // weeps: a speck falls on a beat, the wet spot pulses at the foot.
        drawShadow(ctx, sx + castPx(p.x), p.y + 1, 15, 0.32)
        ctx.fillStyle = '#4e3a22'                    // rusted oil drum
        ctx.fillRect(sx - 7, p.y - 18, 14, 18)
        ctx.fillStyle = '#66502e'
        ctx.fillRect(sx - 7, p.y - 18, 4, 18)
        ctx.fillStyle = '#2c2012'
        ctx.fillRect(sx - 8, p.y - 16, 16, 2); ctx.fillRect(sx - 8, p.y - 6, 16, 2)
        ctx.fillStyle = '#755c34'
        ctx.fillRect(sx - 4, p.y - 20, 8, 3)
        ctx.fillStyle = '#1c150c'
        ctx.fillRect(sx + 2, p.y - 12, 3, 4)        // weeping stain
        if (p.leak) {
            const d = dripPhase(tick)
            if (d.fall >= 0) {
                ctx.fillStyle = '#8fa2b0'
                ctx.fillRect(sx + 3, p.y - 8 + d.fall, 1, 2)
            }
            ctx.fillStyle = d.splash ? '#2a2118' : '#191309'
            ctx.fillRect(sx + 2, p.y - 1, d.splash ? 5 : 3, 1)
        }
    } else if (p.kind === 'pallet') {
        drawShadow(ctx, sx + castPx(p.x), p.y + 1, 20, 0.3)
        ctx.fillStyle = '#5a4326'                    // stacked pallets
        ctx.fillRect(sx - 12, p.y - 4, 24, 3)
        ctx.fillRect(sx - 10, p.y - 7, 20, 3)
        ctx.fillStyle = '#3c2c18'
        ctx.fillRect(sx - 12, p.y - 1, 24, 1)
        ctx.fillRect(sx - 4, p.y - 7, 2, 6); ctx.fillRect(sx + 3, p.y - 7, 2, 6)
    } else if (p.kind === 'cone') {
        // #7365 item 1: the site's own marker — traffic cone, base to tip.
        drawShadow(ctx, sx + castPx(p.x), p.y + 1, 8, 0.28)
        ctx.fillStyle = '#a35318'                       // orange body
        ctx.fillRect(sx - 5, p.y - 2, 10, 2)
        ctx.fillRect(sx - 3, p.y - 5, 6, 3)
        ctx.fillRect(sx - 2, p.y - 8, 4, 3)
        ctx.fillRect(sx - 1, p.y - 10, 2, 2)
        ctx.fillStyle = '#e8e4da'                       // reflective band
        ctx.fillRect(sx - 3, p.y - 5, 6, 1)
        ctx.fillStyle = '#7d3d10'                       // shaded base edge
        ctx.fillRect(sx - 5, p.y - 1, 10, 1)
    } else if (p.kind === 'scrap') {
        // #7526: the factory's own dressing — a pile of offcuts, slivers
        // leaning each way with one bright edge apiece
        drawShadow(ctx, sx + castPx(p.x), p.y + 1, 13, 0.3)
        ctx.fillStyle = '#3a4048'
        ctx.fillRect(sx - 10, p.y - 5, 20, 5)
        ctx.fillStyle = '#4b5058'
        ctx.fillRect(sx - 8, p.y - 8, 5, 3)
        ctx.fillRect(sx + 1, p.y - 9, 6, 4)
        ctx.fillStyle = '#6a7078'
        ctx.fillRect(sx - 8, p.y - 8, 5, 1)
        ctx.fillRect(sx + 1, p.y - 9, 6, 1)
        ctx.fillStyle = '#22262b'
        ctx.fillRect(sx - 10, p.y - 1, 20, 1)
    } else {
        // #7189: hydrant grounds itself with the same as the bin
        drawShadow(ctx, sx, p.y + 1, 10, 0.30)
        ctx.fillStyle = '#7a2a2a'
        ctx.fillRect(sx - 3, p.y - 12, 6, 12)
        ctx.fillRect(sx - 5, p.y - 14, 10, 3)
        ctx.fillStyle = '#953636'
        ctx.fillRect(sx - 4, p.y - 9, 8, 2)
    }
}

// S2 weapons-wall sprites (#2807): the barrel that hides the steel, and the
// blade in flight. Same law as everything else here — cut in code, designed
// from the cabinet, drawn at native res.
// S3: crates are the yard's version of the barrel — same solidity, X-braced
// pine, and the same three-hit story written in the wood.
function drawCrate(ctx, x, y, sx, bar) {
    drawShadow(ctx, sx + castPx(bar.x), y + 1, 16, 0.35)
    ctx.fillStyle = '#5f4220'
    ctx.fillRect(x - 9, y - 20, 18, 20)
    ctx.fillStyle = '#77562c'                       // lit boards
    ctx.fillRect(x - 9, y - 19, 18, 3)
    ctx.fillRect(x - 9, y - 11, 18, 3)
    ctx.fillRect(x - 9, y - 3, 18, 3)
    ctx.fillStyle = '#3c2812'                       // X brace + border
    for (let i = 0; i < 18; i++) {
        ctx.fillRect(x - 9 + i, y - 17 + Math.round(i * 14 / 18), 1, 2)
        ctx.fillRect(x - 9 + i, y - 3 - Math.round(i * 14 / 18), 1, 2)
    }
    ctx.fillRect(x - 9, y - 20, 18, 1)
    ctx.fillRect(x - 9, y - 1, 18, 1)
    if (bar.hp <= 2) {
        ctx.fillStyle = '#1c1208'
        ctx.fillRect(x + 2, y - 16, 1, 7); ctx.fillRect(x + 3, y - 10, 1, 3)
    }
    if (bar.hp <= 1) {
        ctx.fillRect(x - 6, y - 14, 1, 8); ctx.fillRect(x - 5, y - 7, 3, 1)
        ctx.fillRect(x - 9, y - 20, 18, 1)         // lid splitting
    }
}

// #7365 item 1 — the site's SOLID steel: a rolled I-beam standing on end and
// an oil drum. Same three-hit story as the barrel/crate, told in buckled
// metal instead of splintered wood.
function drawGirder(ctx, x, y, sx, bar) {
    drawShadow(ctx, sx + castPx(bar.x), y + 1, 14, 0.35)
    ctx.fillStyle = '#4b5058'                       // web (dark centre)
    ctx.fillRect(x - 3, y - 22, 6, 22)
    ctx.fillStyle = '#6a7078'                       // flanges, lit faces
    ctx.fillRect(x - 7, y - 22, 14, 3)
    ctx.fillRect(x - 7, y - 3, 14, 3)
    ctx.fillStyle = '#8a9098'
    ctx.fillRect(x - 7, y - 22, 14, 1)              // top flange catches flood
    ctx.fillRect(x - 5, y - 19, 1, 16)              // web highlight
    ctx.fillStyle = '#33373d'                       // shadow edge + bolt holes
    ctx.fillRect(x + 4, y - 19, 1, 16)
    for (let i = 0; i < 3; i++) ctx.fillRect(x - 1, y - 17 + i * 6, 2, 2)
    if (bar.hp <= 2) {                              // buckled + scorched
        ctx.fillStyle = '#22262b'
        ctx.fillRect(x + 1, y - 16, 1, 8); ctx.fillRect(x + 2, y - 9, 1, 4)
        ctx.fillRect(x - 7, y - 12, 3, 2)
    }
    if (bar.hp <= 1) {
        ctx.fillRect(x - 7, y - 22, 6, 3)           // top flange torn
        ctx.fillRect(x - 6, y - 21, 1, 2)
        ctx.fillRect(x + 3, y - 8, 4, 1)            // web split
    }
}

// #7526 — the factory floor's SOLID: a pedestal press. Same three-hit story
// as the barrel/crate/girder, told in cast iron, a parked ram and one
// hazard stripe the night shift has worn half away.
function drawPress(ctx, x, y, sx, bar) {
    drawShadow(ctx, sx + castPx(bar.x), y + 1, 15, 0.35)
    ctx.fillStyle = '#2b2f36'                       // base plinth
    ctx.fillRect(x - 9, y - 6, 18, 6)
    ctx.fillStyle = '#3a4048'                       // column
    ctx.fillRect(x - 3, y - 24, 6, 18)
    ctx.fillStyle = '#4b5058'
    ctx.fillRect(x - 3, y - 24, 2, 18)              // lit edge
    ctx.fillStyle = '#22262b'
    ctx.fillRect(x + 1, y - 24, 2, 18)              // shadow edge
    ctx.fillStyle = '#33383f'                       // crown / cross-arm
    ctx.fillRect(x - 8, y - 28, 16, 5)
    ctx.fillStyle = '#4b5058'
    ctx.fillRect(x - 8, y - 28, 16, 1)
    ctx.fillStyle = '#1a1d22'                       // ram, parked on the anvil
    ctx.fillRect(x - 2, y - 23, 4, 12)
    ctx.fillStyle = '#555c66'                       // anvil block
    ctx.fillRect(x - 6, y - 11, 12, 5)
    ctx.fillStyle = '#b8862e'                       // hazard stripe, half worn
    ctx.fillRect(x - 9, y - 5, 11, 2)
    ctx.fillStyle = '#1d1a12'
    ctx.fillRect(x - 7, y - 4, 2, 1); ctx.fillRect(x - 3, y - 4, 2, 1)
    ctx.fillStyle = '#33383f'                       // flywheel at the side
    ctx.fillRect(x + 6, y - 20, 8, 12)
    ctx.fillRect(x + 8, y - 22, 4, 16)
    ctx.fillStyle = '#4b5058'
    ctx.fillRect(x + 8, y - 17, 4, 6)
    ctx.fillStyle = '#22262b'
    ctx.fillRect(x + 9, y - 15, 2, 2)               // hub
    if (bar.hp <= 2) {                              // chipped + scorched
        ctx.fillStyle = '#14161a'
        ctx.fillRect(x - 8, y - 26, 4, 2)           // crown chipped
        ctx.fillRect(x + 2, y - 14, 2, 5)           // column scored
        ctx.fillStyle = '#1d1a12'
        ctx.fillRect(x + 2, y - 5, 6, 2)            // stripe flaked away
    }
    if (bar.hp <= 1) {
        ctx.fillStyle = '#14161a'
        ctx.fillRect(x - 8, y - 28, 5, 2)           // crown cracked
        ctx.fillRect(x - 6, y - 26, 1, 3)
        ctx.fillRect(x + 6, y - 22, 5, 2)           // flywheel knocked askew
        ctx.fillRect(x + 12, y - 9, 4, 1)           // a shard on the floor
    }
}

function drawOilDrum(ctx, x, y, sx, bar) {
    drawShadow(ctx, sx + castPx(bar.x), y + 1, 15, 0.35)
    ctx.fillStyle = '#31465a'                       // drum body, blue-steel
    ctx.fillRect(x - 8, y - 20, 16, 20)
    ctx.fillStyle = '#3e5871'                       // lit side
    ctx.fillRect(x - 5, y - 20, 4, 20)
    ctx.fillStyle = '#22303e'                       // rolling shadow
    ctx.fillRect(x + 4, y - 20, 3, 20)
    ctx.fillStyle = '#55708c'                       // rolling hoops
    ctx.fillRect(x - 8, y - 15, 16, 2)
    ctx.fillRect(x - 8, y - 7, 16, 2)
    ctx.fillStyle = '#6c8aa8'                       // lid rim
    ctx.fillRect(x - 8, y - 21, 16, 2)
    ctx.fillStyle = '#b8862e'                       // hazard band, half worn
    ctx.fillRect(x - 8, y - 12, 10, 3)
    ctx.fillStyle = '#1d1a12'
    ctx.fillRect(x - 6, y - 11, 2, 1); ctx.fillRect(x - 2, y - 11, 2, 1)
    if (bar.hp <= 2) {                              // dented + weeping
        ctx.fillStyle = '#141c26'
        ctx.fillRect(x + 1, y - 18, 1, 7); ctx.fillRect(x + 2, y - 12, 1, 3)
        ctx.fillStyle = '#191309'
        ctx.fillRect(x + 5, y - 1, 3, 1)            // puddle at the base
    }
    if (bar.hp <= 1) {
        ctx.fillRect(x - 8, y - 21, 8, 2)           // lid caved in
        ctx.fillRect(x - 7, y - 19, 2, 1)
        ctx.fillRect(x - 8, y - 7, 5, 2)            // hoop split
        ctx.fillRect(x + 3, y - 1, 6, 1)            // wider puddle
    }
}

// S3 foreground for the yard: oil drum and pallet, nearer than the fight band
export const PROPS_YARD = [
    { x: 180, y: DEEP_BOT + 7, kind: 'drum', leak: true },
    { x: 470, y: DEEP_BOT + 9, kind: 'pallet' },
    { x: 780, y: DEEP_BOT + 7, kind: 'drum' },
]

// #7365 item 1 — the site's foreground dressing: cones marking the pour, a
// pallet of offcuts, one drum that has seen better days. Decor only (the
// barrels array holds the SOLID steel); drawn nearer than the fight band.
export const PROPS_SITE = [
    { x: 250, y: DEEP_BOT + 6, kind: 'cone' },
    { x: 268, y: DEEP_BOT + 8, kind: 'cone' },
    { x: 545, y: DEEP_BOT + 9, kind: 'pallet' },
    { x: 640, y: DEEP_BOT + 6, kind: 'cone' },
    { x: 820, y: DEEP_BOT + 7, kind: 'drum', leak: true },
]

// #7526 — the factory floor's foreground dressing: a scrap pile of offcuts,
// a pallet of castings, one drum that has seen better days. Decor only (the
// barrels array holds the SOLID presses); drawn nearer than the fight band.
export const PROPS_FACTORY = [
    { x: 230, y: DEEP_BOT + 7, kind: 'scrap' },
    { x: 560, y: DEEP_BOT + 9, kind: 'pallet' },
    { x: 850, y: DEEP_BOT + 7, kind: 'drum' },
]

// Marian — tied to the yard post all stage 2 (#2807: "Marian's rescue
// ending"). Two rope bands until Billy cuts them; then the cheer.
// #2825 item 2: she lives while she waits — a sway, a hair flick, a blink;
// and the freed cheer hops, waves and throws a heart.
export function drawMarian(ctx, m, camX, tick = 0) {
    const sx = Math.round(m.x - camX)
    if (sx < -30 || sx > W + 30) return
    const hop = m.freed && Math.floor(m.cheer / 8) % 2 === 0 ? -2 : 0
    const sway = m.freed ? 0 : (Math.floor(tick / 24) % 2 ? 1 : 0)   // worried shifting
    const hair = Math.floor(tick / 16) % 2 ? 1 : 0
    const blink = !m.freed && tick % 170 < 4
    const y = Math.round(m.y) + hop
    drawShadow(ctx, sx + castPx(m.x), Math.round(m.y) + 1, 12, 0.3)
    // the post — coil of cut rope at its foot once she's free
    ctx.fillStyle = '#3c2c18'
    ctx.fillRect(sx + 4, Math.round(m.y) - 30, 4, 30)
    ctx.fillStyle = '#281d10'
    ctx.fillRect(sx + 4, Math.round(m.y) - 30, 1, 30)
    ctx.fillStyle = '#4a3620'
    ctx.fillRect(sx + 3, Math.round(m.y) - 1, 6, 1)
    // legs + skirt
    ctx.fillStyle = '#3a5a8c'
    ctx.fillRect(sx - 4, y - 12, 8, 6)
    ctx.fillStyle = '#d8a06a'
    ctx.fillRect(sx - 3, y - 6, 2, 6); ctx.fillRect(sx + 1, y - 6, 2, 6)
    ctx.fillStyle = '#8a3040'
    ctx.fillRect(sx - 4, y - 1, 3, 2); ctx.fillRect(sx + 1, y - 1, 3, 2)
    // torso (sways while tied)
    ctx.fillStyle = '#d0507a'
    ctx.fillRect(sx - 4 + sway, y - 22, 8, 10)
    // arms — bound in front, waving in the cheer
    ctx.fillStyle = '#d8a06a'
    if (!m.freed) {
        ctx.fillRect(sx + 3, y - 19, 3, 2)
        ctx.fillRect(sx - 6, y - 19, 3, 2)
    } else if (Math.floor(m.cheer / 6) % 2) {          // left up, right pumping
        ctx.fillRect(sx - 7, y - 29, 2, 8)
        ctx.fillRect(sx + 4, y - 25, 2, 6)
    } else {                                            // right up, left pumping
        ctx.fillRect(sx + 5, y - 29, 2, 8)
        ctx.fillRect(sx - 6, y - 25, 2, 6)
    }
    // head + hair (flicks at the tips)
    ctx.fillStyle = '#e8b98a'
    ctx.fillRect(sx - 3 + sway, y - 30, 6, 6)
    ctx.fillStyle = '#6a4022'
    ctx.fillRect(sx - 4 + sway, y - 31, 8, 3)
    ctx.fillRect(sx - 4 + sway, y - 28, 2, 8)
    ctx.fillRect(sx + 2 + sway, y - 28, 2, 7 + hair)
    if (!m.freed && !blink) {
        ctx.fillStyle = '#1a1208'
        ctx.fillRect(sx - 1 + sway, y - 28, 1, 1)
    }
    // ropes hold until the cut
    if (!m.freed) {
        ctx.fillStyle = '#cbbf9a'
        ctx.fillRect(sx - 5, y - 17, 13, 2)
        ctx.fillRect(sx - 5, y - 11, 13, 2)
        ctx.fillStyle = '#9c8f6d'
        ctx.fillRect(sx + 4, y - 17, 4, 2)
        if (m.cuts === 1) {                         // one band parted
            ctx.fillStyle = '#332724'
            ctx.fillRect(sx - 1, y - 17, 3, 2)
        }
    } else {
        ctx.fillStyle = '#9c8f6d'                   // cut rope coiled on the boards
        ctx.fillRect(sx - 4, Math.round(m.y) - 3, 8, 2)
        ctx.fillRect(sx - 3, Math.round(m.y) - 5, 6, 2)
        // #2825: the cheer throws a heart — it floats up and fades out
        if (m.cheer < 80 && Math.floor(m.cheer / 3) % 2) {
            const hy = y - 36 - Math.floor(m.cheer / 3)
            ctx.fillStyle = m.cheer < 56 ? '#ff9ec0' : '#e86a92'
            ctx.fillRect(sx - 2, hy, 2, 2); ctx.fillRect(sx + 1, hy, 2, 2)
            ctx.fillRect(sx - 2, hy + 2, 5, 2); ctx.fillRect(sx, hy + 4, 1, 1)
        }
    }
}

// #2891: Marian off the post — the opening movie's victim. Walks, runs with
// arms up when the gang closes, rides Abobo's shoulder-height hold with a
// HELP! bubble, legs kicking the whole way. Same palette as the yard edition.
export function drawIntroMarian(ctx, m, camX, tick = 0) {
    const sx = Math.round(m.x - camX)
    if (sx < -40 || sx > W + 40) return
    const held = m.grabbed
    const y = Math.round(m.y) - (held ? m.lift : 0)
    const stepF = Math.floor(m.anim / 6) % 2
    const kick = Math.floor(tick / 5) % 2
    if (!held) drawShadow(ctx, sx, Math.round(m.y) + 1, 12, 0.3)
    // legs
    ctx.fillStyle = '#d8a06a'
    if (held) {                                       // pedalling at arm's length
        ctx.fillRect(sx - 3, y - 6 + (kick ? 2 : 0), 2, 6)
        ctx.fillRect(sx + 1, y - 6 + (kick ? 0 : 2), 2, 6)
    } else if (m.scared) {                            // #2897: panicked sprint — a wide
        const rf = Math.floor(m.anim / 5) % 3        // 3-frame stride with an airborne beat
        if (rf === 0) {                                   // stretched: front reaching, back trailing
            ctx.fillRect(sx - 7, y - 6, 3, 6)
            ctx.fillRect(sx + 4, y - 7, 3, 7)
        } else if (rf === 1) {                        // flight: both feet off the street
            ctx.fillRect(sx - 5, y - 8, 3, 5)
            ctx.fillRect(sx + 2, y - 8, 3, 5)
        } else {                                      // gather under the landing
            ctx.fillRect(sx - 4, y - 6, 3, 6)
            ctx.fillRect(sx + 1, y - 6, 3, 6)
        }
    } else {                                          // a stroll
        ctx.fillRect(sx - 3 + (stepF ? 1 : -1), y - 6, 2, 6)
        ctx.fillRect(sx + 1 + (stepF ? -1 : 1), y - 6, 2, 6)
    }
    // skirt + torso (the skirt trails a step behind her on the run — #2897)
    ctx.fillStyle = '#3a5a8c'
    ctx.fillRect(sx - 4 + (m.scared && !held ? 1 : 0), y - 12, 8, 6)
    ctx.fillStyle = '#d0507a'
    ctx.fillRect(sx - 4, y - 22, 8, 10)
    // arms — up and waving when the night turns, swinging on the stroll
    ctx.fillStyle = '#d8a06a'
    if (held || m.scared) {
        const flap = Math.floor(tick / 7) % 2
        ctx.fillRect(sx - 7, y - 28 - flap, 2, 8)
        ctx.fillRect(sx + 5, y - 27 - (1 - flap), 2, 8)
    } else {
        ctx.fillRect(sx - 6, y - 20 + (stepF ? 1 : 0), 2, 6)
        ctx.fillRect(sx + 4, y - 20 - (stepF ? 1 : 0), 2, 6)
    }
    // head + hair (tips flick on the run; #2897: panicked, it streams behind her —
    // two frames of trailing strands off the east side as she sprints west)
    ctx.fillStyle = '#e8b98a'
    ctx.fillRect(sx - 3, y - 30, 6, 6)
    ctx.fillStyle = '#6a4022'
    ctx.fillRect(sx - 4, y - 31, 8, 3)
    ctx.fillRect(sx - 4, y - 28, 2, 8)
    ctx.fillRect(sx + 2, y - 28, 2, 7 + (Math.floor(tick / 16) % 2))
    if (m.scared && !m.grabbed) {
        const hs = Math.floor(m.anim / 5) % 2
        ctx.fillRect(sx + 3, y - 30, 4 + hs, 2)
        ctx.fillRect(sx + 3, y - 27, 3 + (1 - hs), 2)
    }
    // HELP! — #2897 item 1: the cabinet's talk boxes survive a phone because
    // they are OUTLINED. Dark ring, roomier padding, and a 2-frame jitter —
    // the coin-op box wobbles as it talks; a static 1px sliver downscales away.
    if (m.bubble > 0 && m.bubble % 10 < 7) {
        const bw = textWidth('HELP!', 1) + 10
        const bx = sx - Math.round(bw / 2) + (Math.floor(m.bubble / 4) % 2 ? 1 : -1)
        const by = y - 47
        ctx.fillStyle = '#241c14'
        ctx.fillRect(bx - 1, by - 1, bw + 2, 13)
        ctx.fillRect(sx - 2, by + 11, 5, 3)
        ctx.fillStyle = '#f4f1e4'
        ctx.fillRect(bx, by, bw, 11)
        ctx.fillRect(sx - 1, by + 11, 3, 2)
        label(ctx, 'HELP!', bx + 5, by + 2, '#7a1e2e', 1)
    }
}

export function drawBarrel(ctx, bar, camX) {
    const sx = Math.round(bar.x - camX)
    if (sx < -30 || sx > W + 30) return
    const jx = bar.shake > 0 ? (bar.shake % 2 ? 1 : -1) : 0
    const x = sx + jx
    const y = Math.round(bar.y)
    if (bar.kind === 'crate') return drawCrate(ctx, x, y, sx, bar)
    if (bar.kind === 'girder') return drawGirder(ctx, x, y, sx, bar)   // #7365: the site's steel
    if (bar.kind === 'press') return drawPress(ctx, x, y, sx, bar)     // #7526: the factory's iron
    if (bar.kind === 'drum') return drawOilDrum(ctx, x, y, sx, bar)
    drawShadow(ctx, sx, y + 1, 15, 0.35)
    ctx.fillStyle = '#7a4a26'
    ctx.fillRect(x - 7, y - 18, 14, 18)
    ctx.fillStyle = '#8f5a2e'                       // lit belly staves
    ctx.fillRect(x - 4, y - 18, 3, 18)
    ctx.fillStyle = '#5f3a1e'                       // seam staves
    ctx.fillRect(x - 1, y - 18, 1, 18); ctx.fillRect(x + 4, y - 18, 1, 18)
    ctx.fillStyle = '#3c2612'                       // iron hoops
    ctx.fillRect(x - 8, y - 16, 16, 2); ctx.fillRect(x - 8, y - 5, 16, 2)
    ctx.fillStyle = '#916134'                       // rim
    ctx.fillRect(x - 7, y - 19, 14, 2)
    if (bar.hp <= 2) {                              // cracks tell the story
        ctx.fillStyle = '#241408'
        ctx.fillRect(x + 1, y - 14, 1, 6); ctx.fillRect(x + 2, y - 9, 1, 3)
    }
    if (bar.hp <= 1) {
        ctx.fillRect(x - 5, y - 12, 1, 7); ctx.fillRect(x - 4, y - 6, 2, 1)
        ctx.fillRect(x - 8, y - 16, 16, 1)         // hoop splitting
    }
}

// #7775: the hurled heavy — the colours of the prop it was, so the eye
// learns "that drum came from over there" mid-flight. Default: the street's
// own barrel (stage-1 props carry no kind).
const HEAVY_COLORS = {
    drum: ['#4e3a22', '#66502e', '#2c2012'],
    crate: ['#5f4220', '#77562c', '#3c2812'],
    press: ['#3a3f47', '#4a4f57', '#23262c'],
    girder: ['#4b5058', '#6a7078', '#8a9098'],
    barrel: ['#7a4a26', '#8f5a2e', '#3c2612'],
    carton: ['#b08d5a', '#c8a878', '#8a6a3c'],   // #7775 gap 3: the table's carton — the crate's light cousin, cardboard tan
}

export function drawProjectile(ctx, pr, camX) {
    const sx = Math.round(pr.x - camX)
    if (sx < -20 || sx > W + 20) return
    // #7775 gap 3: the table's own flight — checked before the heavy block,
    // because a rock is not wood and powder is not steel. Each reads as the
    // thing it is mid-air.
    if (pr.kind === 'rock') {
        drawShadow(ctx, sx, Math.round(pr.y) + 1, 6, 0.28)
        const y = Math.round(pr.y) - 12
        const f = pr.spin % 8
        ctx.fillStyle = '#6e6a62'
        ctx.fillRect(sx - 4, y - 3, 8, 6)
        ctx.fillStyle = '#8a867c'                  // the lit face turns with the tumble
        if (f < 4) ctx.fillRect(sx - 4, y - 3, 5, 3)
        else ctx.fillRect(sx - 1, y - 3, 5, 3)
        ctx.fillStyle = '#4c4a44'
        ctx.fillRect(sx - 4, y + 1, 8, 2)
        return
    }
    if (pr.kind === 'dynamite') {
        drawShadow(ctx, sx, Math.round(pr.y) + 1, 5, 0.2)
        const y = Math.round(pr.y) - 14
        const dir = pr.vx >= 0 ? 1 : -1
        ctx.fillStyle = '#a83226'
        ctx.fillRect(sx - 4, y - 2, 8, 4)
        ctx.fillStyle = '#c8483a'
        ctx.fillRect(sx - 4, y - 2, 8, 2)
        ctx.fillStyle = '#d8c8a0'
        ctx.fillRect(sx + 4 * dir, y - 1, 3 * dir, 1)   // the fuse, trailing
        if (pr.spin % 2 === 0) { ctx.fillStyle = '#ffd890'; ctx.fillRect(sx + 6 * dir, y - 2, 2, 2) }   // the spark winks
        return
    }
    // #7775: the hurled heavy tumbles WHOLE — three faces like the blade's,
    // but with weight: a full block, no lamp-flash, the prop's own colours in
    // the air. A drum is not steel; it reads as the thing it was.
    if (pr.heavy) {
        const [body, lit, dark] = HEAVY_COLORS[pr.kind] || HEAVY_COLORS.barrel
        const f = pr.spin % 16
        // #7775 gap 3: the bounce's hop reads — the block lifts off the lane
        // and the shadow stays home, so the crate's arcs are visible at a
        // glance; a roll slides flat with its shadow under it.
        drawShadow(ctx, sx, Math.round(pr.y) + 1, 7, Math.max(0.08, 0.3 - (pr.z || 0) * 0.012))
        const y = Math.round(pr.y) - 12 - Math.round(pr.z || 0)
        if (f < 6) {                                   // face-on: the whole block
            ctx.fillStyle = body
            ctx.fillRect(sx - 7, y - 7, 14, 14)
            ctx.fillStyle = lit
            ctx.fillRect(sx - 7, y - 7, 14, 3)
            ctx.fillStyle = dark
            ctx.fillRect(sx - 7, y + 4, 14, 3)
        } else if (f < 11) {                           // turned: the dark edge
            ctx.fillStyle = dark
            ctx.fillRect(sx - 4, y - 8, 8, 16)
            ctx.fillStyle = body
            ctx.fillRect(sx - 4, y - 8, 3, 16)
        } else {                                       // edge-on: a plank
            ctx.fillStyle = dark
            ctx.fillRect(sx - 8, y - 3, 16, 6)
            ctx.fillStyle = lit
            ctx.fillRect(sx - 8, y - 3, 16, 2)
        }
        return
    }
    const y = Math.round(pr.y) - 14                // flat throw, blade height
    const dir = pr.vx >= 0 ? 1 : -1
    // #2819 item 1: the cabinet tumbles the blade across three faces — flat,
    // angled, edge-on — with a lamp-flash on every rotation.
    const f = pr.spin % 12
    if (f < 5) {
        ctx.fillStyle = '#cfd6de'
        ctx.fillRect(sx - 4 * dir, y, 8, 2)
        ctx.fillStyle = '#eef2f6'
        ctx.fillRect(sx + 4 * dir, y, 3, 1)        // point catches the lamp
        ctx.fillStyle = '#3a2c1c'
        ctx.fillRect(sx - 7 * dir, y, 3, 2)        // grip
    } else if (f < 8) {
        ctx.fillStyle = '#cfd6de'                   // mid-rotation, angled
        ctx.fillRect(sx + (dir > 0 ? -3 : -4), y - 3, 7, 2)
        ctx.fillRect(sx + (dir > 0 ? 0 : -4), y - 1, 4, 2)
        ctx.fillStyle = '#3a2c1c'
        ctx.fillRect(sx + (dir > 0 ? -5 : 2), y - 4, 3, 2)
    } else {
        ctx.fillStyle = '#9aa4ae'                   // edge-on: narrow and dark
        ctx.fillRect(sx, y - 4, 2, 9)
        ctx.fillStyle = '#3a2c1c'
        ctx.fillRect(sx, y + 4, 2, 3)
    }
    if (f === 0) {                                 // spin flash once per revolution
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(sx + (dir > 0 ? 3 : -5), y - 1, 2, 1)
    }
}

export function drawShadow(ctx, x, y, w = 16, a = 0.35) {
    ctx.fillStyle = `rgba(0,0,0,${a})`
    ctx.beginPath(); ctx.ellipse(Math.round(x), Math.round(y), w / 2, 3, 0, 0, Math.PI * 2); ctx.fill()
}

// ---- #2877: the cast law (S3 yard) -------------------------------------
// The swaying chain-lamps are the yard's only key light: the shade swings,
// the pool follows it across the concrete, and every grounded shadow leans
// AGAINST the lamp above it. On the street (stage 1) the sodium lamps are
// dead fittings — there the cast stays off and shadows stand under the feet.
// This is render state only: juice, never sim, never stateHash (KO-flash law).
let castOn = false, castTick = 0, castCam = 0
export function setLampLight(tick, camX, on) { castOn = !!on; castTick = tick; castCam = camX }
// lamp n's sway, the one formula hangingLamps, the pools and the cast all
// share: seeded phase, ±1.5px, one cycle per 34*2π ticks (≈214).
export const lampSwayAt = (n, tick) => Math.round(Math.sin(tick / 34 + n * 2) * 1.5)
// lamp n hangs at screen x = n*176 + 60 − camX*0.85; a floor point at world x
// sits under lamp n when n = (wx − camX*0.15 − 60) / 176 (nearest), so the
// drift is per-spot: the yard breathes in phases as it scrolls.
export const lampNAt = (wx, camX) => Math.round((wx - camX * 0.15 - 60) / 176)
export const castAt = (wx, tick, camX) => -lampSwayAt(lampNAt(wx, camX), tick)
export const castPx = (wx) => (castOn ? castAt(wx, castTick, castCam) : 0) // exported: ddragoncheck pins the street gate

// ------------------------------------------------------------- the fighters ---
const SKIN = '#d8a06a', SKIN_D = '#b57d46'
// #12268 gap 5: the house hair family (the whip woman's own dark) — one hair
// language for the file, so the brothers' head reads as head-under-band.
const HAIR = '#2a1c14'
// #8511: pose timings only — the prop/bat tables live on the sim's SIMCFG;
// a pose-local read of them once blanked the whole paint mid-carry.
const CFG = { punchOn: 4, kickOn: 6 }
const PAL = {
    // #10154 (scout round 13): the brothers wear the cabinet's own colors —
    // the 1987 arcade has Billy (P1) in blue and Jimmy (P2) in red; the board
    // had them swapped, and every seat ink below follows the band.
    // #12268 gap 5: the face carries the house SKIN, not a second white — the
    // old '#e8e8ec' head was the same family as the white tank, so at 1x the
    // silhouette top was white-on-white and the seat band carried everything.
    billy: { head: SKIN, body: '#dcdce4', trim: '#2f5fd0', legs: '#4d5a7d', shoes: '#5a3a24', band: '#2f5fd0' },
    // Jimmy (S4 red seat): same skin, red everything else — 1987 arcade palette
    jimmy: { head: SKIN, body: '#dcdce4', trim: '#c8302f', legs: '#4d5a7d', shoes: '#5a3a24', band: '#c8302f' },
    williams: { head: '#d8d8dc', body: '#2f8f74', trim: '#1d6b52', legs: '#3a3f52', shoes: '#22262f', band: '#2f8f74', bulk: 1 },
    amon: { head: '#8a5a34', body: '#8a5a34', trim: '#5f3d22', legs: '#2c2f3c', shoes: '#1c1e26', band: null },
    abobo: { head: '#6a4a2c', body: '#2e3138', trim: '#1c1e24', legs: '#17191f', shoes: '#0e0f13', band: null },
    // #11122 BOLO — the family resemblance IS the palette (this file's own
    // law, the green giant's read): the giant's body worn darker and heavier —
    // oxblood trunks over the same charcoal shadow, a deeper burn on the skin.
    // The man who closes the street is the giant's cousin, nobody's rank-and-file.
    bolo: { head: '#5f4026', body: '#402228', trim: '#2a161c', legs: '#20141a', shoes: '#0e0f13', band: null },
    // S3 the duel: Williams the lieutenant — the same green, worn better:
    // deeper shade, tan canvas pants, and the red sweep over the cap.
    duel: { head: '#d8d8dc', body: '#26775d', trim: '#174a38', legs: '#8a7550', shoes: '#22262f', band: '#26775d', sweep: '#b03030' },
    // #7354 the street's champion: the crew's green is for the crowd; the
    // man who closes the street wears crimson with a gold band — one palette
    // the street has never worn, so he reads as nobody's rank-and-file.
    chief: { head: '#c98d5e', body: '#8a2f38', trim: '#5a1c22', legs: '#33384a', shoes: '#20242c', band: '#ffd98a' },
    // #7365 the site's closer: MACK the foreman. Navy work jacket, tan
    // trousers, yellow hard hat — the one palette the site hasn't worn, so
    // the man who can stop the pour reads at a glance.
    foreman: { head: '#c98d5e', body: '#2e3a52', trim: '#1e2738', legs: '#3a3529', shoes: '#20242c', band: '#e8b83a' },
    // #7745 the leader: a dark coat over the gang's colours — red band, pale
    // face under shades-dark brow. Original per docs/ART.md, never the cabinet's.
    willy: { head: '#c98d5e', body: '#23262e', trim: '#14161c', legs: '#2a2d36', shoes: '#14161c', band: '#b03030' },
    // #7526 the factory's closer: VANCE the machinist. Charcoal coveralls,
    // amber brass-band, goggles pushed up on the brow instead of a hat — the
    // one palette the floor's night shift hasn't worn, so the man who signs
    // the work orders reads at a glance.
    vance: { head: '#c98d5e', body: '#3a3f47', trim: '#23262c', legs: '#2b2e35', shoes: '#191b20', band: '#e8912a' },
    // #7775 the roster — original looks per docs/ART.md, never the cabinet's:
    // LINDA the whip woman in wine leather (the crowd's green is for the
    // rank-and-file; the woman who cracks the yard's longest read wears a
    // colour no goon wears), ROPER the heavy in tan canvas under a pushed-
    // back leather cap, MIBOBO the green giant in the gang's colour gone
    // acidic — the family resemblance is the palette, the bandana is the read.
    linda: { head: '#c98d5e', body: '#7a2f44', trim: '#521e2e', legs: '#2c2f3c', shoes: '#1c1e26', band: null },
    roper: { head: '#c98d5e', body: '#8a6a3a', trim: '#5f4626', legs: '#3a3529', shoes: '#20242c', band: null },
    mibobo: { head: '#6a4a2c', body: '#3f7a38', trim: '#26521f', legs: '#1e2e1c', shoes: '#121a10', band: '#5aa04a' },
    // JEFF the rival (#7775) wears the one colour the yard has never worn —
    // a deep violet gi over darker violet, black belt, bare head: a fellow
    // fighter's read, not rank-and-file (the dragons' white stays theirs, the
    // crowd's green stays the crowd's). Original per docs/ART.md.
    jeff: { head: '#c08a58', body: '#4a3568', trim: '#2e2140', legs: '#42305e', shoes: '#1c1e26', band: null },
    // ZACK & JACK the Abobo twins (#7775) wear the giant family's bandana in
    // the two colours no other body on the board wears — burnt orange and
    // deep teal: one build in two coats, and the pair reads as a pair at a
    // glance. Original per docs/ART.md, never the cabinet's.
    zack: { head: '#c98d5e', body: '#b35a2a', trim: '#7a3a1a', legs: '#3a2c20', shoes: '#1c1e26', band: '#e07840' },
    jack: { head: '#c98d5e', body: '#2a6a72', trim: '#1a4a52', legs: '#20303a', shoes: '#1c1e26', band: '#3f9aa5' },
}

// #7179 QA art pass: hex tint helper — a 1px highlight/shadow strip turns the
// flat single-tone garment into a two-tone cloth at cabinet scale.
function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16)
    const r = Math.max(0, Math.min(255, (n >> 16) + amt))
    const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amt))
    const b = Math.max(0, Math.min(255, (n & 0xff) + amt))
    return `rgb(${r},${g},${b})`
}

// generic pixel fighter. pose: idle|walk|jump|punch|kick|spin|windup|attack|
// hurt|down|getup|grab|grabbed|dying|throwwind|throw|throwb ; t = anim tick;
// s = scale (abobo 1.3); lean = forward pitch in px (#2819: the barrel-hop read)
function fighter(ctx, sx, sy, face, pose, t, pal, s = 1, lean = 0) {
    const u = (v) => Math.round(v * s)
    const rx = (x, w) => (face === 1 ? x : -x - w)   // extent mirrored about the anchor
    const R = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(sx + u(rx(x, w)), sy + u(y), u(w), u(h)) }
    // #7365 item 3: the shade table — one key light from above-front (the
    // cabinet's street lamp), so every limb carries a lit crown and a lit
    // front edge over a shadowed back edge. Cloth and skin read as volume
    // instead of flat colour chips. The trailing limb of a pair sits a shade
    // under the lead (the caller passes the darker base), so a stride reads
    // as two legs. Paint law: the sim never sees a pixel of this.
    const L = (x, y, w, h, col) => {
        R(x, y, w, h, col)
        R(x, y, w, 1, shade(col, 30))                            // lit crown
        if (w > 1) R(x + w - 1, y + 1, 1, h - 1, shade(col, 22)) // lit front edge
        if (h > 2) R(x, y + 1, 1, h - 1, shade(col, -34))        // shadowed back edge
    }
    // #7365 item 3: the swing's own path told in light — three pixels of arc
    // trailing the fist or foot, on the extension beat only (st = the state
    // clock). Alpha rides fighter's own save/restore, never leaks.
    const arc = (rects, a) => {
        ctx.globalAlpha = a
        for (const [ax, ay, aw, ah] of rects) R(ax, ay, aw, ah, '#eef6ff')
        ctx.globalAlpha = 1
    }
    // extent-mirrored rects keep the facing flip crisp around x=0 — a left-facing
    // body used to drift ~10px right of its feet/shadow (the down/dying sprawl
    // was the only explicit-span fix; the standing poses still used the old
    // position-only mirror and showed a broken silhouette at face === -1)
    const stride = pose === 'walk' || pose === 'flourish'   // #2889 item 3: the strut walks too
    const walk = stride ? Math.floor(t / 6) % 4 : 0
    const breathe = pose === 'idle' ? (Math.floor(t / 24) % 2) : 0
    const legSwing = [[-4, 4], [-2, 2], [4, -4], [2, -2]][walk]
    // #2810 item 1: the cabinet's fighters bounce on the balls of their feet —
    // a small vertical bob on the stride plus a shoulder counter-swing that
    // leans the torso against the leading leg.
    const bobY = stride ? [0, -2, -2, 0][walk] : 0
    const sway = stride ? -Math.sign(legSwing[0]) : 0
    const hx = sway + (pose === 'charge' ? 3 : 0) + lean // lean: shoulders lead the body-check / the hop
    const bulk = s >= 1.3 || !!pal.bulk ? 1 : 0    // #2810 item 8: Abobo's slabs wider; Williams reads heavy too
    // #2897: the tumble settles — after 8 ticks the dead lie in the axis-aligned
    // sprawl below, hard pixel edges intact. A held ~71° rotation only fuzzes AA
    // seams between the limb rects into the asphalt (QA #2897 item 2).
    if (pose === 'dying' && t > 8) pose = 'down'
    ctx.save()
    if (pose === 'down') {
        // #2897: sprawled flat — with EXPLICIT facing spans. R() mirrors a rect's
        // position but not its extent, and the sprawl is the one pose wide enough
        // that the difference tears a street-wide gap between head and torso at
        // face === -1 (QA #2897 item 2: "KO tumble fragments ... limbs slightly
        // detached against the asphalt").
        ctx.translate(sx, sy)
        ctx.scale(face, 1)
        const F = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(u(x), u(y), u(w), u(h)) }
        F(-9, -6, 20, 6, pal.body)
        F(11, -9, 7, 7, pal.head)
        if (pal.band) F(11, -9, 7, 2, pal.band)
        F(-11, -4, 4, 4, pal.legs)
        ctx.restore(); return
    }
    if (pose === 'dying') {
        // #2810 item 2 + #2897: tumble out backwards off the hit — the body pivots
        // over the heels, arms and legs flail — a SHORT settle (8 ticks), then the
        // flat sprawl above holds while the body fades. Held rotations fuzz pixels.
        // scale(face,1) mirrors extents for real: the broken layout read as
        // fragments at face === -1.
        const p = Math.min(1, t / 8)
        const fl = t < 6 ? (Math.floor(t / 2) % 2 ? -3 : 2) : 0
        ctx.translate(sx, sy)
        ctx.rotate(-face * 1.25 * p)
        ctx.scale(face, 1)
        const F = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(u(x), u(y), u(w), u(h)) }
        F(-9, -6 + Math.abs(fl), 20, 6, pal.body)
        F(11, -9 + Math.abs(fl), 7, 7, pal.head)
        if (pal.band) F(11, -9 + Math.abs(fl), 7, 2, pal.band)
        F(-11, -4 - fl, 4, 4, pal.legs)
        F(-6, -11 - fl, 4, 3, SKIN)
        ctx.restore(); return
    }
    if (pose === 'suplexed') {
        // #9355 (#7775 gap 4): the suplexed man — inverted over the holder's
        // crown: head down toward the asphalt, legs up, arms hanging loose.
        // The flip is the layout, never a held rotation (the #2897 note: a
        // rotation only ever fuzzes the limb seams); the caller's draw-only
        // rise rides above sy and the shadow stays planted — the juice law.
        // The body spans local y -35..0 about the head's crown.
        R(-4, -35, 5, 3, shade(pal.shoes, -20)); R(1, -35, 5, 3, pal.shoes)   // shoes, at the top
        L(-3, -32, 4, 12, shade(pal.legs, -26))                               // legs, up
        L(1, -32, 4, 12, pal.legs)
        R(-5, -20, 10 + 2 * bulk, 12, pal.body)                               // torso
        ctx.fillStyle = shade(pal.body, 30)
        ctx.fillRect(sx + u(rx(-5, 10 + 2 * bulk)), sy + u(-20), u(10 + 2 * bulk), 1)
        if (pal.band) R(-5, -15, 10 + 2 * bulk, 2, pal.trim)                  // the band rides the hold
        L(-7, -10, 3, 9, SKIN); L(4, -10, 3, 9, SKIN)                         // arms hang loose
        R(-4, -8, 8 + 2 * bulk, 8, pal.head)                                  // head, down
        ctx.fillStyle = shade(pal.head, 34)
        ctx.fillRect(sx + u(rx(-4, 8 + 2 * bulk)), sy + u(-8), u(8 + 2 * bulk), 1)
        if (pal.band) R(-4, -8, 8, 2, pal.band)                               // the crown's own band
        R(2, -4, 1, 1, '#1a1208')                                             // the eye, toward the ground
        ctx.restore(); return
    }
    if (pose === 'climb') {
        // #12691: the wood's own read — back to the camera, the hands
        // alternating on the rails above the crown, the feet stepping a rung
        // rhythm. The climb is the commitment: no face, no stride, the body
        // is a back and a grip. The shade table still rides every limb.
        const ph = Math.floor(t / 8) % 2                 // the grip/step beat
        const hl = ph ? -33 : -29                        // left hand's rung
        const hr = ph ? -29 : -33                        // right hand's rung
        // legs — one knee up on a rung, one trailing; they swap on the beat
        if (ph) {
            L(-4, -13, 4, 9, shade(pal.legs, -26))       // lead leg, knee up
            R(-5, -5, 5, 2, shade(pal.shoes, -20))       // its foot, on the rung
            L(1, -9, 4, 9, pal.legs)                     // trail leg, reaching
            R(0, -1, 5, 2, pal.shoes)
        } else {
            L(-4, -9, 4, 9, shade(pal.legs, -26))
            R(-5, -1, 5, 2, shade(pal.shoes, -20))
            L(1, -13, 4, 9, pal.legs)
            R(0, -5, 5, 2, pal.shoes)
        }
        // torso — the back, lit crown over the shoulder blades
        R(-5, -22, 10 + 2 * bulk, 12, pal.body)
        ctx.fillStyle = shade(pal.body, 30)
        ctx.fillRect(sx + u(rx(-5, 10 + 2 * bulk)), sy + u(-22), u(10 + 2 * bulk), 1)
        // arms — the alternating grip, hands on the rails' own lines
        L(-7, hl, 3, -18 - hl, SKIN)
        L(4, hr, 3, -18 - hr, SKIN)
        // head — the back of it: hair and the band's rear row, never the face
        R(-4, -30, 8 + 2 * bulk, 8, HAIR)
        ctx.fillStyle = shade(HAIR, -30)
        ctx.fillRect(sx + u(rx(-4, 8 + 2 * bulk)), sy + u(-30), u(8 + 2 * bulk), 1)
        if (pal.band) R(-4, -30, 8 + 2 * bulk, 2, pal.band)
        if (pal === PAL.williams || pal === PAL.duel) R(-5, -31, 10, 3, pal.band)   // the cap's crown from behind
        ctx.restore(); return
    }
    const bob = (pose === 'jump' ? -1 : breathe) + bobY
    // legs — #7365 item 3: the shade table rides every limb, the trailing leg
    // of a pair sits a shade under the lead, and the strike poses brace (punch
    // strides, kick plants) instead of standing on the idle legs.
    if (pose === 'kick') {
        L(-2, -10, 4, 10, shade(pal.legs, -26))                  // planted leg
        R(-3, -1, 5, 2, shade(pal.shoes, -20))
        L(2, -14, 12, 4, pal.legs)                               // kicking leg
        R(13, -15, 4, 3, pal.shoes); R(15, -15, 2, 1, shade(pal.shoes, 40)) // heel + lit toe
    } else if (pose === 'punch' || pose === 'attack' || pose === 'uppercut') {
        L(-6, -10, 4, 10, shade(pal.legs, -26))                  // rear leg drives
        L(2, -10, 4, 10, pal.legs)                               // lead leg braces
        R(-7, -1, 5, 2, shade(pal.shoes, -20)); R(1, -1, 5, 2, pal.shoes)
    } else if (pose === 'suplex' || pose === 'suplexhold' || pose === 'suplexslam') {
        // #9355: the suplex's stance — planted wide, the whole body loading
        // (or spending) the weight overhead; the feet never leave the line.
        L(-6, -10, 4, 10, shade(pal.legs, -26))
        L(3, -10, 4, 10, pal.legs)
        R(-7, -1, 5, 2, shade(pal.shoes, -20)); R(2, -1, 5, 2, pal.shoes)
    } else if (pose === 'jump') {
        L(-4, -12, 4, 7, shade(pal.legs, -20)); L(1, -12, 4, 7, pal.legs)
        R(-5, -6, 5, 3, pal.shoes); R(1, -6, 5, 3, pal.shoes)
    } else if (pose === 'throw' || pose === 'throwb') {
        // #7188 item 4: the delivery commits the feet — the heavy overhand
        // strides wide, the flat flick steps short.
        const sp = pose === 'throwb' ? 1 : 2
        L(-5 - sp, -10, 4, 10, shade(pal.legs, -26))
        L(1 + sp, -10, 4, 10, pal.legs)
        R(-6 - sp, -1, 5, 2, shade(pal.shoes, -20))
        R(sp, -1, 5, 2, pal.shoes)
    } else if (stride) {
        const fx = legSwing[0] >= legSwing[1] ? legSwing[0] : legSwing[1]
        const tx = fx === legSwing[0] ? legSwing[1] : legSwing[0]
        L(tx, -10, 4, 10, shade(pal.legs, -26))                  // trailing leg
        L(fx, -10, 4, 10, pal.legs)                              // lead leg
        R(tx - 1, -1, 5, 2, shade(pal.shoes, -20))
        R(fx - 1, -1, 5, 2, pal.shoes)
    } else {
        L(-3, -10, 4, 10, shade(pal.legs, -26)); L(1, -10, 4, 10, pal.legs)
        R(-4, -1, 5, 2, shade(pal.shoes, -20)); R(1, -1, 5, 2, pal.shoes)
    }
    // torso
    R(-5 + hx, -22 + bob, 10 + 2 * bulk, 12, pal.body)
    const torX = sx + u(rx(-5 + hx, 10 + 2 * bulk))
    const torW = u(10 + 2 * bulk)
    const torY = sy + u(-22 + bob)
    ctx.fillStyle = shade(pal.body, 30)
    ctx.fillRect(torX, torY, torW, 1)
    ctx.fillStyle = shade(pal.body, -46)
    ctx.fillRect(torX, torY + u(12) - 2, torW, 2)
    if (pal.band) R(-5 + hx, -16 + bob, 10 + 2 * bulk, 3, pal.trim)
    // head
    R(-4 + hx - bulk, -30 + bob, 8 + 2 * bulk, 8, pal.head)
    const headX = sx + u(rx(-4 + hx - bulk, 8 + 2 * bulk))
    const headW = u(8 + 2 * bulk)
    const headY = sy + u(-30 + bob)
    ctx.fillStyle = shade(pal.head, 34)
    ctx.fillRect(headX, headY, headW, 1)
    ctx.fillStyle = shade(pal.head, -42)
    ctx.fillRect(headX, headY + u(8) - 2, headW, 2)
    if (pal === PAL.billy || pal === PAL.jimmy) { R(-4 + hx, -30 + bob, 8, 2, pal.band); R(-7 + hx, -29 + bob, 3, 2, pal.band) } // headband + tail (both dragons)
    // #12268 gap 5: hair under the band — a fringe row and the back of the head
    // in the house hair family, so the head reads as a head under the band and
    // the skin face steps off the white tank at 1x. Draw-only paint; the
    // ddragoncheck head witness tracks the face hex, the strut rule is untouched.
    if (pal === PAL.billy || pal === PAL.jimmy) { R(-4 + hx, -28 + bob, 8, 1, HAIR); R(-4 + hx, -27 + bob, 2, 4, HAIR) }
    if (pal === PAL.williams) { R(-5 + hx, -31 + bob, 10, 3, pal.band); R(2 + hx, -30 + bob, 4, 2, '#1d6b52') } // cap + brim
    if (pal === PAL.duel) {
        R(-5 + hx, -31 + bob, 10, 3, pal.band); R(2 + hx, -30 + bob, 5, 2, '#174a38')   // cap + longer brim
        R(-5 + hx, -28 + bob, 10, 2, pal.sweep)                                            // red sweep
    }
    if (pal === PAL.abobo || pal === PAL.bolo) { R(-6 + hx, -31 + bob, 12, 2, '#14161b'); R(-5 + hx, -26 + bob, 10, 2, SKIN_D) }   // dark brow band, shadowed face
    if (pal === PAL.amon) { R(-4 + hx, -26 + bob, 8, 2, SKIN_D) }
    if (pal === PAL.linda) {     // #7775: the whip woman — dark hair cap and
        R(-5 + hx, -32 + bob, 10, 3, '#2a1c14')                       // a ponytail that walks behind her
        R(-4 + hx, -30 + bob, 8, 1, '#2a1c14')
        R(-7 + hx, -29 + bob, 3, 2, '#2a1c14')
        R(-8 + hx, -27 + bob, 2, 4, '#2a1c14')
    }
    if (pal === PAL.mibobo) {    // #7775: the green giant's bandana — the face
        R(-6 + hx, -31 + bob, 12, 3, pal.band)                        // reads under it (abobo's stays shadowed)
        R(-5 + hx, -27 + bob, 10, 1, SKIN_D)
    }
    if (pal === PAL.roper) {     // #7775: the heavy-thrower's leather cap,
        R(-5 + hx, -32 + bob, 10, 2, '#4a3423')                       // pushed back + a workman's brow
        R(-5 + hx, -30 + bob, 10, 1, '#3a2a1c')
        R(-4 + hx, -26 + bob, 8, 2, SKIN_D)
    }
    if (pal === PAL.jeff) {      // #7775: the rival's gi — the crossed collar
        R(-4 + hx, -22 + bob, 2, 4, pal.trim)                         // and the black belt are
        R(1 + hx, -22 + bob, 2, 4, pal.trim)                          // the read; the head stays
        R(-2 + hx, -19 + bob, 3, 2, pal.trim)                         // bare (no band, no cap)
        R(-5 + hx, -13 + bob, 10 + 2 * bulk, 2, '#17151f')
        R(-1 + hx, -13 + bob, 2, 3, '#0e0d14')
    }
    if (pal === PAL.zack || pal === PAL.jack) {   // #7775: the twins' bandana — the
        R(-6 + hx, -31 + bob, 12, 3, pal.band)                       // family's read, each
        R(-5 + hx, -27 + bob, 10, 1, SKIN_D)                         // in its own colour
    }
    if (pal === PAL.foreman) {   // #7365: hard hat (crown, band, front brim) + grey stubble
        R(-5 + hx, -33 + bob, 10, 2, pal.band)
        R(-4 + hx, -31 + bob, 8, 2, pal.band)
        R(2 + hx, -30 + bob, 5, 1, '#b8902a')
        R(-3 + hx, -24 + bob, 6, 2, '#8a8a86')
    }
    if (pal === PAL.vance) {     // #7526: goggles pushed up on the brow (strap, two
        R(-5 + hx, -31 + bob, 10, 1, '#1a1208')                       // amber lenses) + stubble
        R(-4 + hx, -30 + bob, 3, 2, '#2a2118')
        R(1 + hx, -30 + bob, 3, 2, '#2a2118')
        R(-3 + hx, -30 + bob, 2, 1, pal.band)
        R(2 + hx, -30 + bob, 2, 1, pal.band)
        R(-3 + hx, -24 + bob, 6, 2, '#8a8a86')
    }
    R(2 + hx, -27 + bob, 1, 1, '#1a1208') // eye toward the fight
    // arms — #12268 gap 3: the strike and emote poses' chips ride the same
    // shade table as the guard stance (#7365): a lit crown, a lit front edge
    // and a shadowed back edge, so the limbs carry volume at 1x instead of
    // reading as pasted tan blocks. The SKIN_D fists keep their solid tone —
    // the house fist language — and the sim never sees a pixel of this.
    if (pose === 'throwwind') {
        // #7188 item 4: the cock — arm raised high behind the crown, the
        // blade (painted by drawFighter) rides the hand; the lead arm
        // points the lane the steel will fly down.
        L(-6, -27 + bob, 4, 9, SKIN)
        R(-7, -29 + bob, 4, 3, SKIN_D)
        L(3, -19 + bob, 3, 7, SKIN)
    } else if (pose === 'throw') {
        // #7188 item 4: the heavy overhand — arm driven down-forward, the
        // follow-through across the body, the back arm trails the swing.
        L(3, -18 + bob, 12, 3, SKIN)
        R(14, -17 + bob, 3, 4, SKIN_D)
        L(-7, -17 + bob, 3, 6, SKIN)
    } else if (pose === 'throwb') {
        // #7188 item 4: the technician's flick — arm snaps out flat at
        // shoulder height, wrist turned over; the spark rides drawFighter.
        L(3, -21 + bob, 11, 3, SKIN)
        R(13, -22 + bob, 3, 4, SKIN_D)
        L(-6, -19 + bob, 3, 7, SKIN)
    } else if (pose === 'punch') {
        L(3, -20 + bob, 11, 3, SKIN)                 // jab out
        R(13, -21 + bob, 3, 4, SKIN_D)
        L(-6, -19 + bob, 3, 7, SKIN)                 // back arm guard
    } else if (pose === 'uppercut') {
        // #8288: the finisher — the lead arm drives UP past the crown, the
        // fist above the headband; the back arm stays home by the chin. The
        // rise is the whole read: the chain's third blow ends the man on his
        // back, and the pose says the fist went with him.
        L(4, -31 + bob, 3, 12, SKIN)
        R(4, -36 + bob, 3, 4, SKIN_D)
        L(-6, -19 + bob, 3, 7, SKIN)
    } else if (pose === 'windup') {
        L(-8, -21 + bob, 4, 8, SKIN)                 // cocked back
        L(-4, -19 + bob, 3, 6, SKIN)
    } else if (pose === 'attack') {
        L(3, -19 + bob, 13, 4, SKIN)
        R(15, -20 + bob, 4, 5, SKIN_D)
    } else if (pose === 'spin') {
        const f = Math.floor(t / 4) % 4
        if (f === 0 || f === 2) { L(2, -20 + bob, 12, 3, SKIN); L(-14, -20 + bob, 12, 3, SKIN) }
        else if (f === 1) { L(2, -24 + bob, 12, 3, SKIN); L(-6, -12 + bob, 12, 3, SKIN) }
        else { L(-6, -24 + bob, 12, 3, SKIN); L(2, -12 + bob, 12, 3, SKIN) }
    } else if (pose === 'grab' || pose === 'grabbed') {
        L(3, -21 + bob, 8, 3, SKIN)                  // reaching/clutched arms
        R(9, -22 + bob, 3, 4, SKIN_D)
    } else if (pose === 'suplex') {
        // #9355: the lift — both arms drive up overhead, fists meeting where
        // the man's belt is; the whole body loads the weight.
        L(2, -37 + bob, 3, 16, SKIN)
        L(-5, -37 + bob, 3, 16, SKIN)
        R(2, -40 + bob, 3, 3, SKIN_D)
        R(-5, -40 + bob, 3, 3, SKIN_D)
    } else if (pose === 'suplexhold') {
        // #9355: the hang — the arms hold the line overhead while the torso
        // arches back under the weight (the lean carries the arch).
        L(2, -38 + bob, 3, 17, SKIN)
        L(-5, -38 + bob, 3, 17, SKIN)
        R(2, -41 + bob, 3, 3, SKIN_D)
        R(-5, -41 + bob, 3, 3, SKIN_D)
    } else if (pose === 'suplexslam') {
        // #9355: the slam's follow-through — arms swept down and back the
        // way the man flew; the body leans with the release.
        L(-9, -19 + bob, 5, 4, SKIN)
        R(-12, -16 + bob, 4, 3, SKIN_D)
        L(3, -17 + bob, 3, 6, SKIN)
    } else if (pose === 'relief') {
        // #2857: freed from a grip — arms thrown up, fists clear of the crown.
        L(4, -32 + bob, 3, 11, SKIN); L(-7, -31 + bob, 3, 10, SKIN)
        R(4, -34 + bob, 3, 2, SKIN_D); R(-7, -33 + bob, 3, 2, SKIN_D)
    } else if (pose === 'flourish') {
        // #2857: the KO strut, two beats — t counts down from the CFG's
        // flourishTicks. First half: a flick of the wrist off the shoulder;
        // second half: a cocked shoulder check back toward the fallen man.
        if (t > 10) {
            L(3, -20 + bob, 9, 3, SKIN)               // arm flicked out
            R(12, -24 + bob, 3, 5, SKIN_D)            // hand snapped up
            R(15, -26 + bob, 2, 2, '#ffffff')         // the flick's spark
        } else {
            L(2, -18 + bob, 6, 4, SKIN)               // arm cocked across the chest
            L(-6, -19 + bob, 3, 7, SKIN)
        }
    } else if (pose === 'kick') {
        // #7365 item 3: the kick balances — the rear arm swept up and back,
        // the lead arm tucked by the chin; the body reads as one committed
        // strike instead of a guard stance with a leg raised.
        L(-9, -23 + bob, 4, 7, SKIN)
        L(5, -17 + bob, 3, 5, SKIN)
    } else if (pose === 'hurt') {
        L(-7, -20 + bob, 3, 8, SKIN); L(4, -18 + bob, 3, 6, SKIN)
    } else {
        // guard stance — on the walk the arms counter-swing against the legs
        // (#7365 item 3): two pixels of travel opposite the stride, so the
        // walk reads as a body and not a sliding torso.
        const aw = stride ? Math.round(-legSwing[0] / 2) : 0
        L(3 + sway + aw, -20 + bob, 3, 8, SKIN)
        L(-6 - sway - aw, -19 + bob, 3, 7, SKIN)
    }
    // #7365 item 3: the swing's own path told in light — a two-pixel streak
    // trails the fist or foot on the extension beat. The pose IS the beat
    // (punch/kick/attack fire only past CFG's on-set), so no clock rides
    // this; pure juice, the sim never sees a pixel of it.
    if (pose === 'punch') arc([[16, -21 + bob, 2, 2], [18, -20 + bob, 1, 2]], 0.38)
    else if (pose === 'attack') arc([[19, -20 + bob, 2, 3], [21, -19 + bob, 1, 2]], 0.45)
    else if (pose === 'kick') arc([[17, -16 + bob, 2, 2], [19, -15 + bob, 1, 2]], 0.38)
    // #8288: the uppercut's path is VERTICAL — the streak climbs past the fist
    else if (pose === 'uppercut') arc([[7, -38 + bob, 2, 3], [8, -32 + bob, 1, 2]], 0.45)
    ctx.restore()
}

// #2889 item 1: the guardian's promise has to survive the phone. A
// dock-zoomed browser averages a 3×2 dash into grey; a chevron keeps its
// shape — 3 px wide, 5 px tall, apex toward the seat (direction of travel),
// arms swept back. The apex spine is the 3-px vertical that reads at any
// downscale; the deeper trail (10/16/22) keeps marks lit when the outermost
// clips at a screen edge mid-rescue. Shimmer still rides the guard clock,
// so the trail flickers like the sprint it fronts. Pure geometry — pinnable.
export function glintMarks(guard) {
    const m = []
    if (guard <= 0) return m
    for (let i = 0; i < 3; i++) {
        if ((guard + i) % 2) continue
        const d = 10 + i * 6
        const ay = -15 - i * 3
        m.push({ x: d, y: ay - 1, w: 1, h: 3 })              // apex spine
        m.push({ x: d + 1, y: ay - 2, w: 1, h: 1 })          // arms, swept back
        m.push({ x: d + 1, y: ay + 2, w: 1, h: 1 })
        m.push({ x: d + 2, y: ay - 2, w: 1, h: 1 })
        m.push({ x: d + 2, y: ay + 2, w: 1, h: 1 })
    }
    if (guard % 2 === 0) m.push({ x: 6, y: -22, w: 1, h: 1, core: 1 }) // shoulder spark
    return m
}

// #2889 item 3: one step back under the KO strut. Ramps out over the first
// fifth of the flourish, HOLDS through the flick and the shoulder check (the
// man delivers the check from the spot he swaggered to), and eases home in the
// last three ticks — zero snap at either end, whether the pose finishes on its
// clock or a swing cuts it. Returns px of backward drift (0..5).
export function flourishDrift(f, ticks = SIMCFG.flourishTicks) {
    if (f <= 0 || f >= ticks) return 0
    const pr = 1 - f / ticks
    // #2942 item 4: the tail eased with a 0.15 fraction still left 2 px lit at
    // the last tick — a phone's brightness makes a 2 px exit read as a slip.
    // The tail mirrors the ramp (0.2), so the exit step is ≤1 px.
    const ph = pr < 0.2 ? pr / 0.2 : pr > 0.8 ? (1 - pr) / 0.2 : 1
    return Math.max(0, Math.min(5, Math.round(5 * ph)))
}

// #2942 item 4: the drift rides the flourish CLOCK, not the flourish POSE.
// The #2889 strut promised "no snap whether the pose finishes or a swing cuts
// it" — but the paint was gated on the pose, so a seat that swung mid-strut
// snapped 5 px home against the planted shadow in one frame. The step-back is
// residual: it keeps easing home on the remaining clock through whatever pose
// cuts it (≤2 px/tick by the curve, ≤1 px at the exits). Paint-only — the x
// truth never moves, the shadow stays planted, and the clamp keeps the whole
// body on canvas at the screen edges.
export function strutDrift(b, sx) {
    if (b.flourish <= 0 || b.state === 'grabbed' || b.state === 'dying') return 0
    let d = -b.face * flourishDrift(b.flourish, SIMCFG.flourishTicks)
    if (sx + d < -34) d = -34 - sx
    else if (sx + d > W + 34) d = W + 34 - sx
    return d
}

// #2889 item 4: weight at the moment of impact — a knocked-down man flattens
// into the asphalt and settles back over an 8-tick beat (the #2897 rule: an
// impact flash must survive a software-rendered frame, and 8 ticks is the
// proven width). The flatten is strongest at the landing and eases out —
// classic squash-and-stretch. Down still pins; the sim never moves (render
// law: the squash is paint).
export function koSquash(state, stateT) {
    // #11260: stateT < 0 is the fall stagger — the body has not hit the
    // ground yet (the art draws him reeling), so there is no landing to
    // squash; the flatten starts when stateT reaches 0.
    if (state !== 'down' || stateT < 0 || stateT > 7) return null
    const k = 1 - stateT / 8                    // 1 at impact, 0 at the settle
    return { w: 1 + 0.18 * k, h: 1 - 0.3 * k }
}

// #2889 item 2: the freed seat's relief reads in the corner too — the blue
// 2P tag blinks white on the same clock the pose rides (relief counts 9..1,
// lit on the odd ticks), so the grip-break is told twice.
export function reliefBlink(relief) {
    return relief > 0 && relief % 2 === 1
}

// #7188 item 4: the seat-specific throw — the delivery reads seat-first, the
// same personality law the guardian sprint and the KO strut ride. Three beats
// on the sim's throw clock (startup 4, total 14): the COCK beats back with the
// blade raised over the crown, then the release splits by seat — the blue dragon
// overhands it heavy (deep pitch, wide lunge), the red technician flicks it
// flat (wrist snap, white spark at the release, #2857's flick language). Pure
// geometry — pinnable; the hash never moves (paint law).
export function throwBeat(state, stateT, tag) {
    if (state !== 'throw') return null
    if (stateT < SIMCFG.throwK.startup) return 'throwwind'
    return tag === 'jimmy' ? 'throwb' : 'throw'
}

export function drawBilly(ctx, b, camX, props) { drawFighter(ctx, b, camX, PAL.billy, props) }
export function drawJimmy(ctx, b, camX, props) { drawFighter(ctx, b, camX, PAL.jimmy, props) }

// #10673: the grab-escape lesson. Nothing on screen taught that the way out of
// a grip is mashing KICK — the TIP strip teaches PUNCH, and punch-mashing while
// grabbed fails silently until the knee lands (sim: grabTimeout 52, presses on
// B only). So the street says it: while a seat is grabbed, one word hovers over
// the thrashing body. "MASH KICK!" reads on both surfaces — the keyboard's
// X KICK row and the touch chip labeled KICK. No blink: the grip resolves in
// under a second, so the lesson must land on sight. Per-seat, not a banner —
// in co-op both dragons can be grabbed at once and the label must say WHICH.
export function drawGrabPrompt(ctx, p, camX) {
    if (!p || p.state !== 'grabbed') return
    const sx = Math.round(p.x - camX)
    if (sx < -40 || sx > W + 40) return
    const s = 'MASH KICK!'
    // #10694: the grab lesson wears the street's own ink. Bare white glyphs
    // were the weakest-contrast word on the screen, and #2897's phone law
    // says a static 1px sliver downscales away — so the lesson gets the
    // HELP! talk-box treatment: dark ring, cream paper, dark-red ink, the
    // box's 2-frame wobble (off the seat's own state clock), tail pointing
    // at the thrashing body. y-47 keeps the box clear of the holder's wound
    // bank (enemy HP sits at sy-31, #9091). Clamped inside the street: the
    // camera rests at 0 near the spawn end, so a seat grabbed at the left
    // edge (the wave-0 thug walks into an idle Billy at his spawn) would
    // otherwise center the lesson off-screen — "ASH KICK!" — and the one
    // word that teaches the escape halves.
    const tw = textWidth(s, 1)
    const bw = tw + 10
    const j = (Math.floor((p.stateT || 0) / 4) % 2 ? 1 : -1)
    const bx = Math.max(2, Math.min(sx - Math.round(bw / 2) + j, W - bw - 2))
    const by = Math.round(p.y) - 47
    const tx = Math.max(bx + 2, Math.min(sx - 2, bx + bw - 7))
    ctx.fillStyle = '#241c14'
    ctx.fillRect(bx - 1, by - 1, bw + 2, 13)
    ctx.fillRect(tx, by + 11, 5, 3)
    ctx.fillStyle = '#f4f1e4'
    ctx.fillRect(bx, by, bw, 11)
    ctx.fillRect(tx + 1, by + 11, 3, 2)
    label(ctx, s, bx + 5, by + 2, '#7a1e2e', 1)
}

function drawFighter(ctx, b, camX, pal, props) {
    const sx = Math.round(b.x - camX)
    const sy = Math.round(b.y)
    if (sx < -40 || sx > W + 40) return
    const inv = b.inv > 0 && b.state !== 'dying'
    if (inv && Math.floor(b.inv / 4) % 2 === 0) return
    // #2819 item 6: clearing waist-high wood must READ as clearing wood —
    // over a barrel/crate the body pitches forward and the shadow squashes
    // flat between the slats, not the generic jump-height fade.
    const hop = b.z > 8 && Array.isArray(props)
        && props.some((q) => Math.abs(q.x - b.x) <= 14 && Math.abs(q.y - b.y) <= 12)
    let pose = 'idle'
    if (b.state === 'walk') pose = 'walk'
    else if (b.state === 'climb') pose = 'climb'   // #12691: the wood carries the body
    else if (b.state === 'jump') pose = 'jump'
    else if (b.state === 'punch') pose = b.stateT >= CFG.punchOn ? 'punch' : 'windup'
    else if (b.state === 'kick') pose = b.stateT >= CFG.kickOn ? 'kick' : 'windup'
    else if (b.state === 'spin') pose = 'spin'
    else if (b.state === 'throw') pose = throwBeat(b.state, b.stateT, b.tag)   // #7188 item 4: the seat-specific delivery
    else if (b.state === 'whip') pose = b.stateT >= 8 ? 'attack' : 'windup'
    else if (b.state === 'bat') pose = b.stateT >= SIMCFG.bat.startup ? 'attack' : 'windup'   // #7775 gap 3: the table's swing
    else if (b.state === 'grabbed') pose = 'grabbed'
    // #8288: the close play's own beats — the grip braces with the man in it,
    // the knee drives on the blow's tick, the shoulder winds then releases,
    // the uppercut rises, the elbow sweeps (the attack's own arc).
    else if (b.state === 'grab') pose = 'grab'
    else if (b.state === 'knee') pose = b.stateT >= 2 ? 'punch' : 'grab'
    else if (b.state === 'shoulder') pose = b.stateT < SIMCFG.closePlay.shoulderWind ? 'windup' : 'throwb'
    // #9355 (#7775 gap 4): the suplex's three beats — the lift (arms drive
    // overhead), the hang (the hold, the torso arched under it), and the
    // slam's follow-through (arms swept down-back the way the man flew).
    else if (b.state === 'suplex') pose = b.stateT < SIMCFG.closePlay.suplex.lift ? 'suplex'
        : b.stateT < SIMCFG.closePlay.suplex.lift + SIMCFG.closePlay.suplex.arch ? 'suplexhold' : 'suplexslam'
    else if (b.state === 'uppercut') pose = 'uppercut'
    else if (b.state === 'elbow') pose = 'attack'
    // #8314: the tail rides the existing beats — the spin kick IS the spin
    // (the heel's own pose, in the air), the butt is the committed punch.
    else if (b.state === 'spinkick') pose = 'spin'
    else if (b.state === 'headbutt') pose = 'punch'
    // #11139 item 1: the rag-doll — the flight rides the sprawl (the z-lift
    // carries the body over the floor) and the tumble IS the sprawl itself.
    else if (b.state === 'tossed' || b.state === 'tumble') pose = 'down'
    else if (b.state === 'down') pose = 'down'   // #2891: the movie leaves them sprawled
    else if (b.state === 'dying') pose = 'dying'
    // #7775 gap 3: the load's own beats — the grab braces, the heave commits
    // overhead, the shove goes low; the carry itself rides the neutral states
    // (idle when still, walk when the lane moves under it).
    else if (b.state === 'hoist') pose = 'windup'
    else if (b.state === 'heave') pose = b.stateT < SIMCFG.propThrow.startup ? 'windup' : 'attack'
    else if (b.state === 'kickprop') pose = b.stateT < SIMCFG.propKick.startup ? 'windup' : 'kick'
    // #2857 seat tells over the neutral states — relief after a freed grip,
    // the KO flourish over an idle or a walk. Juice rides the pose, nothing else.
    if (b.relief > 0 && pose === 'idle') pose = 'relief'
    else if (b.flourish > 0 && (pose === 'idle' || pose === 'walk')) pose = 'flourish'
    // attack poses lean into the strike — windup braces back, punch/attack
    // pitch shoulders forward — the read is the body loading the shot
    const poseLean = { punch: 2, attack: 3, kick: 1, spin: 2, windup: -2, grabbed: 1, hurt: -2, throwwind: -2, throw: 3, throwb: 2, grab: 1, uppercut: -1,
        // #9355: the suplex's own line — the lift loads forward, the hang
        // arches back under the weight, the slam leans with the release.
        suplex: 1, suplexhold: -3, suplexslam: -2 }
    // #2889 item 3 / #2942 item 4: the arcade strut WALKED — the pose rode a
    // step-back. The drift is render-only (x truth untouched, juice law) and
    // rides the flourish CLOCK (strutDrift), so a swing that clips the strut
    // eases the step home instead of snapping it against the planted shadow.
    const drift = strutDrift(b, sx)
    const bx = sx + drift
    if (b.state === 'climb') {
        // #12691: the wood's own shadow law — planted at the foot while the
        // body rides the rungs; the jump-fade and the hop's flat squash never
        // claim a man on the climb.
        drawShadow(ctx, sx + castPx(b.x), sy + 1, 14, Math.max(0.15, 0.35 - b.z * 0.02))
    } else if (hop) drawShadow(ctx, sx + castPx(b.x), sy + 1, 10, 0.22)
    else if ((b.lvl || 0) === 1) {
        // #12691: on the roof the floor is the tar — the shadow rides the
        // feet's own height above it, not the wall it would have stained.
        drawShadow(ctx, sx + castPx(b.x), sy - ROOF_Z + 1, 14, Math.max(0.12, 0.35 - Math.max(0, b.z - ROOF_Z) * 0.02))
    } else drawShadow(ctx, sx + castPx(b.x), sy + 1, 14, 0.35 - b.z * 0.02)
    const lift = Math.round(b.z)
    const lean = hop ? 1 : pose === 'flourish' ? (b.flourish <= 10 ? 1 : 0) : (poseLean[pose] ?? 0)
    if (b.state === 'dying') {
        if (b.stateT > 26) return
        if (b.stateT > 16) ctx.globalAlpha = 1 - (b.stateT - 16) / 10
    }
    fighter(ctx, bx, sy - lift, b.face, pose,
        pose === 'dying' ? b.stateT : pose === 'flourish' ? b.flourish : b.anim, pal, 1,   // #2897: dying rides the death clock (tumble + settle)
        lean)
    // #7775 gap 3: the load rides — the same read Roper's hoist wears: the
    // prop's own colours over the crown, rising with the grab's lift, swaying
    // on the carry's walk. The shove draws its load low at the feet; the
    // release spends it (the sim empties the hand on the startup tick).
    if (b.hoist) {
        const [body, lit, dark] = HEAVY_COLORS[b.hoist.kind] || HEAVY_COLORS.barrel
        if (b.state === 'kickprop') {
            const lx = bx + 6 * b.face, ly = sy - lift - 12
            ctx.fillStyle = dark
            ctx.fillRect(lx - 6, ly, 12, 10)
            ctx.fillStyle = body
            ctx.fillRect(lx - 6, ly, 12, 7)
            ctx.fillStyle = lit
            ctx.fillRect(lx - 6, ly, 12, 2)
        } else {
            const sway = (b.state === 'walk' || b.state === 'carry') && b.anim % 4 < 2 ? 0 : 1
            const rise = b.state === 'hoist' ? Math.min(1, b.stateT / SIMCFG.propHoist.lift)
                : b.state === 'heave' && b.stateT < SIMCFG.propThrow.startup ? b.stateT / SIMCFG.propThrow.startup : 1
            const hy = sy - lift - Math.round(18 + 18 * rise)
            ctx.fillStyle = dark
            ctx.fillRect(bx - 6 + sway, hy, 12, 10)
            ctx.fillStyle = body
            ctx.fillRect(bx - 6 + sway, hy, 12, 7)
            ctx.fillStyle = lit
            ctx.fillRect(bx - 6 + sway, hy, 12, 2)
        }
    }
    // #2857 guardian telegraph, #2889 item 1: chevrons off the trailing
    // shoulder while this dragon sprints the holder of his brother — seat-
    // tinted by the band (red answers red, blue answers blue), shimmering on
    // the guard clock. The old 3×2 dashes were exactly the shape a dock-zoomed
    // phone averages away; the chevron's 3-px vertical spine survives, and the
    // deeper trail keeps marks lit when the outermost clips at a screen edge.
    if (b.guard > 0 && b.state !== 'grabbed' && b.state !== 'dying') {
        ctx.globalAlpha = b.guard > 5 ? 0.8 : b.guard > 2 ? 0.55 : 0.3
        for (const q of glintMarks(b.guard)) {
            ctx.fillStyle = q.core ? '#ffffff' : pal.band || pal.trim
            ctx.fillRect(bx - b.face * q.x, sy - lift + q.y, q.w, q.h)
        }
        ctx.globalAlpha = 1
    }
    if (b.weapon === 'stick') {
        ctx.fillStyle = '#8a6a3c'
        const stickAt = pose === 'punch' || pose === 'attack' ? 16 : pose === 'spin' ? 12 : 7
        ctx.fillRect(bx + (pose === 'windup' ? -12 : stickAt * b.face), sy - lift - 21, 9 * b.face, 2)
    } else if (b.weapon === 'knife') {
        ctx.fillStyle = '#cfd6de'                   // blade kept low at the hip
        ctx.fillRect(bx + 4 * b.face, sy - lift - 16, 6 * b.face, 2)
        ctx.fillStyle = '#3a2c1c'
        ctx.fillRect(bx + 2 * b.face, sy - lift - 16, 2 * b.face, 2)
    } else if (b.weapon === 'whip') {
        ctx.fillStyle = '#5a3a20'                   // coil at the belt
        ctx.fillRect(bx - 4, sy - lift - 13, 8, 2)
        ctx.fillRect(bx - 4, sy - lift - 11, 2, 2)
    // #7775 gap 3: the table's own colors at the hip — the bat's wood, the
    // powder's red stick, the stone's gray, the carton's tan. Each reads as
    // the thing it is before the first swing.
    } else if (b.weapon === 'bat') {
        ctx.fillStyle = pose === 'windup' ? '#8f5a2e' : '#7a4a26'
        const by = pose === 'windup' ? sy - lift - 28 : sy - lift - 18
        ctx.fillRect(bx + (pose === 'windup' ? -11 : 6) * b.face, by, 9 * b.face, 3)
        ctx.fillStyle = '#3c2612'
        ctx.fillRect(bx + (pose === 'windup' ? -13 : 4) * b.face, by, 2 * b.face, 3)   // the grip, toward the hand
    } else if (b.weapon === 'dynamite') {
        ctx.fillStyle = '#a83226'
        ctx.fillRect(bx + 4 * b.face, sy - lift - 17, 3 * b.face, 7)
        ctx.fillStyle = '#d8c8a0'
        ctx.fillRect(bx + 5 * b.face, sy - lift - 20, 1, 3)   // the fuse, standing
    } else if (b.weapon === 'rock') {
        ctx.fillStyle = '#6e6a62'
        ctx.fillRect(bx + 4 * b.face, sy - lift - 17, 5, 4)
        ctx.fillStyle = '#8a867c'
        ctx.fillRect(bx + 4 * b.face, sy - lift - 17, 3, 2)
    } else if (b.weapon === 'carton') {
        ctx.fillStyle = '#b08d5a'
        ctx.fillRect(bx + 2 * b.face, sy - lift - 19, 8, 7)
        ctx.fillStyle = '#8a6a3c'
        ctx.fillRect(bx + 2 * b.face, sy - lift - 19, 8, 2)
    }
    // #7188 item 4: the throw's own steel and spark — the sim already emptied
    // the hand at the cock, so the paint carries the blade up to the release
    // tick and burns the red seat's wrist-snap white (#2857's flick
    // language). Juice law: paint only, the sim never moves.
    if (b.state === 'throw') {
        const beat = throwBeat(b.state, b.stateT, b.tag)
        if (beat === 'throwwind') {
            // #7775 gap 3: the cock carries the table's own item — the sim
            // emptied the hand at the beat, so the paint raises what left it.
            if (b.throwKind === 'dynamite') {
                ctx.fillStyle = '#a83226'
                ctx.fillRect(bx - 12 * b.face, sy - lift - 31, 3 * b.face, 8)
                ctx.fillStyle = '#d8c8a0'
                ctx.fillRect(bx - 11 * b.face, sy - lift - 34, 1, 3)   // the fuse, standing
            } else if (b.throwKind === 'rock') {
                ctx.fillStyle = '#6e6a62'
                ctx.fillRect(bx - 12 * b.face, sy - lift - 31, 6, 5)
                ctx.fillStyle = '#8a867c'
                ctx.fillRect(bx - 12 * b.face, sy - lift - 31, 4, 2)
            } else if (b.throwKind === 'carton') {
                ctx.fillStyle = '#b08d5a'
                ctx.fillRect(bx - 13 * b.face, sy - lift - 33, 9, 8)
                ctx.fillStyle = '#8a6a3c'
                ctx.fillRect(bx - 13 * b.face, sy - lift - 33, 9, 2)
            } else {
                ctx.fillStyle = '#cfd6de'                       // blade raised behind the crown
                ctx.fillRect(bx - 12 * b.face, sy - lift - 30, 7 * b.face, 2)
                ctx.fillStyle = '#eef2f6'
                ctx.fillRect(bx - 12 * b.face, sy - lift - 30, 1, 2)   // the point catches the lamp
                ctx.fillStyle = '#3a2c1c'
                ctx.fillRect(bx - 5 * b.face, sy - lift - 30, 2 * b.face, 2)  // the handle, toward the cocked hand
            }
        } else if (beat === 'throwb' && b.stateT <= 6) {
            ctx.fillStyle = '#ffffff'                       // the flick's spark, two beats
            ctx.fillRect(bx + 16 * b.face, sy - lift - 22, 2, 2)
        }
    }
    if (b.state === 'whip' && b.stateT >= 8 && b.stateT <= 16) {
        // the lash: a cracking line out to full reach, pixel-stepped
        const lit = b.lash > 0   // #2819 item 2: the bite tick burns brighter
        ctx.fillStyle = lit ? '#7c4c20' : '#4a2f18'
        const t = (b.stateT - 8) / 8
        let lx = bx, ly = sy - lift - 20
        for (let i = 0; i <= 12; i++) {
            const f = i / 12
            lx = bx + b.face * Math.round(6 + f * 28 * (0.6 + t * 0.4))
            ly = sy - lift - 20 + Math.round(Math.sin(f * Math.PI * (1.5 - t)) * 6 * f)
            ctx.fillRect(lx, ly, 2, 1)
        }
        if (lit) {                              // white crack at the tip
            ctx.fillStyle = '#ffffff'
            ctx.fillRect(lx - 1, ly - 1, 3, 2)
        }
    }
    if (b.state === 'bat' && b.stateT >= SIMCFG.bat.startup - 2 && b.stateT <= SIMCFG.bat.startup + SIMCFG.bat.active + 2) {
        // #7775 gap 3: the swing — the bat rides its own arc: cocked high over
        // the crown on the windup, sweeping forward and down through the
        // active window. A rigid bar, not the whip's cracking line — the read
        // is the swing's own span, wood-brown with the lit edge leading.
        const t = Math.max(0, Math.min(1, (b.stateT - (SIMCFG.bat.startup - 2)) / (SIMCFG.bat.active + 4)))
        const ang = -1.9 + t * 2.4   // cocked high behind -> follow low forward
        const len = SIMCFG.bat.reach * 0.85
        const px = bx, py = sy - lift - 22
        ctx.fillStyle = '#7a4a26'
        for (let i = 2; i <= 9; i++) {
            const f = i / 9
            ctx.fillRect(px + b.face * Math.round(Math.cos(ang) * len * f), py + Math.round(Math.sin(ang) * len * f), 3, 3)
        }
        ctx.fillStyle = '#e8c87a'
        ctx.fillRect(px + b.face * Math.round(Math.cos(ang) * len), py + Math.round(Math.sin(ang) * len) - 1, 3, 3)
    }
    ctx.globalAlpha = 1
}

// #12083: the committed read states — the windows in which a man owns the
// instant before he spends it. The whip's raised loop (#2944) and Willy's
// cocked gun (#7745) are these states' own cues; the rest read pose-only,
// which a phone screen erases. The bang marks them all (see drawEnemy).
const TELEGRAPHS = ['windup', 'chargewind', 'aim', 'tosswind']

export function drawEnemy(ctx, e, camX) {
    const sx = Math.round(e.x - camX)
    if (sx < -50 || sx > W + 50) return
    const sy = Math.round(e.y)
    const def = { williams: 1, amon: 1.12, abobo: 1.38, bolo: 1.42, duel: 1.18, chief: 1.22, foreman: 1.15, vance: 1.17, willy: 1.2,
        // #7775 the roster: the whip woman a shade above the grunt, the
        // heavy a cut under the giant, the green giant between his two selves
        linda: 1.02, roper: 1.3, mibobo: 1.34,
        // #7775 the twins: the giant family's build, one scale between the
        // green giant and the fat man — identical bodies, two coats
        zack: 1.36, jack: 1.36,
        // #7775 the rival: an athlete's build — a shade over the whip woman
        jeff: 1.06 }[e.kind]
    let pose = 'walk'
    if (e.state === 'climb') pose = 'climb'   // #12691: the wood carries the man
    else if (e.state === 'idle') pose = 'idle'
    else if (e.state === 'windup') pose = 'windup'
    else if (e.state === 'aim') pose = 'windup'
    else if (e.state === 'cast') pose = 'attack'
    else if (e.state === 'burst') pose = 'attack'
    else if (e.state === 'attack') pose = 'attack'
    else if (e.state === 'stagger') pose = 'hurt'
    // #11260: the fall stagger — a body ranked behind the first in a swept
    // row hangs reeling (negative stateT) until its tick comes, then lands.
    else if (e.state === 'down' && e.stateT < 0) pose = 'hurt'
    else if (e.state === 'down') pose = 'down'
    else if (e.state === 'dying') pose = 'dying'
    else if (e.state === 'getup') pose = 'getup'
    else if (e.state === 'grab') pose = 'grab'
    // #11139 item 1: the giant-family toss — the telegraph braces like any
    // windup (arms up, the window to step out), the release follows through
    // like any attack (the man already gone by the second beat).
    else if (e.state === 'tosswind') pose = 'windup'
    else if (e.state === 'toss') pose = 'attack'
    // #8288: the held man struggles in the grip; the flung body flies flat
    // #9355: the suplexed man rides inverted over the holder's crown — the
    // render clock is the lift's own; the rise is draw-only (juice law).
    else if (e.state === 'held') pose = e.suplex != null ? 'suplexed' : 'grabbed'
    else if (e.state === 'flung') pose = 'down'
    else if (e.state === 'chargewind') pose = 'windup'
    else if (e.state === 'charge') pose = 'charge'
    if ((e.state === 'getup') && Math.floor(e.inv / 3) % 2 === 0) return
    // #2857 cadence readability: the red seat's jabs rock a man wider than
    // the blue's do — a 3 px wobble vs 2, read at a glance over the yard.
    // The shadow stays planted; only the body sways.
    // #8288: the held man fights the grip with a slow 1px sway — the hold's
    // own struggle, quieter than the hurt wobble because the hold is winning.
    let jx = 0
    if (pose === 'hurt' && e.wob > 0) jx = ((Math.floor(e.anim / 2) % 2) ? 1 : -1) * (e.wob > 5 ? 3 : 2)
    else if (pose === 'grabbed') jx = (Math.floor(e.anim / 4) % 2) ? 1 : -1
    // #9355: the suplexed man's rise — draw-only, riding the render clock
    // (the lift beat raises him from chest height to over the crown; the
    // hang holds him there). The sim's lock keeps his x/y truth at the
    // holder's lane; the juice law says the pixel may lie, the state may not.
    // #12691: the climb's own height rides the body — the man's floor is the
    // wood or the tar, and every body-attached mark below hangs off esy.
    let esy = sy - Math.round(e.z || 0)
    if (pose === 'suplexed') {
        const S = SIMCFG.closePlay.suplex
        esy -= 13 + Math.round(20 * Math.min((e.suplex || 0) / S.lift, 1))
    }
    // #12691: the man's own floor — on the wood the shadow stays planted at
    // the foot, on the roof it rides the tar; the street keeps its law.
    const eShY = e.onLadder ? sy + 1 : (e.lvl || 0) === 1 ? sy - ROOF_Z + 1 : sy + 1
    drawShadow(ctx, sx + castPx(e.x), eShY, 14 * def, 0.35)
    if (e.state === 'dying') {
        if (e.stateT > 30) return
        ctx.globalAlpha = 1 - e.stateT / 30
    }
    // #2897: the dying pose runs on the death clock, not the walk anim — the
    // tumble + settle needs a fresh 0 to animate; anim is already past 8.
    // #2889 item 4: a knockdown lands FLAT — two ticks of squash about the
    // feet (wider, lower) before the sprawl settles. Paint only; the pin law
    // and the man's position are untouched.
    const sq = koSquash(e.state, e.stateT)
    if (sq) { ctx.save(); ctx.translate(sx, esy); ctx.scale(sq.w, sq.h); ctx.translate(-sx, -esy) }
    const lean = ({ windup: -2, attack: 3, spin: 2, grab: 1, hurt: -2, charge: 0, grabbed: 1 })[pose] ?? 0
    fighter(ctx, sx + jx, esy, e.face, pose === 'getup' ? 'jump' : pose, pose === 'dying' ? e.stateT : e.anim, PAL[e.kind], def, lean)
    if (sq) ctx.restore()
    // #7775: the hoist — Roper's aim is the prop over the crown, rising with
    // the cock and swaying on the beat. The read IS the weight: the yard's
    // prop keeps its own colours over his head until the hurl spends it.
    if (e.kind === 'roper' && e.state === 'aim' && e.hoistTarget) {
        const [body, lit, dark] = HEAVY_COLORS[e.hoistTarget.kind] || HEAVY_COLORS.barrel
        const sway = e.stateT % 4 < 2 ? 0 : 1
        const hy = sy - Math.round((36 + Math.min(6, e.stateT >> 2)) * def)
        ctx.fillStyle = dark
        ctx.fillRect(sx - 6 + sway, hy, 12, 10)
        ctx.fillStyle = body
        ctx.fillRect(sx - 6 + sway, hy, 12, 7)
        ctx.fillStyle = lit
        ctx.fillRect(sx - 6 + sway, hy, 12, 2)
    }
    // #7775: the fury — one twin falls, the other answers: two ember beats
    // pulse over the survivor's bandana (the anim clock is the pulse), gone
    // when the clock cools. The read IS the grief: the pair's answer has a face.
    if (e.fury > 0 && e.state !== 'dying') {
        const f = Math.floor(e.anim / 5) % 2
        ctx.fillStyle = '#ff6a3c'
        ctx.fillRect(sx - 4 + f, sy - Math.round(38 * def), 2, 3)
        ctx.fillRect(sx + 2 - f, sy - Math.round(40 * def), 2, 3)
    }
    // #2874: hits SHOW — every landed blow lights the man white for a flash,
    // and a wounded goon wears a thin bank over his head, so a newcomer sees
    // the hits counting long before the KO popup pays.
    if (e.flash > 0 && e.state !== 'dying' && pose !== 'suplexed') {
        ctx.globalAlpha = 0.22 + e.flash * 0.05
        ctx.fillStyle = '#ffffff'
        if (pose === 'down') {
            // #8767 item 4: the wash follows the sprawl — the fighter's flat
            // body spans x -11..18, y -9..0 (mirrored by face); a standing-
            // height box over it read as a lit crate, not a hit on a man.
            const fw = Math.round(29 * def)
            const fh = Math.round(9 * def)
            ctx.fillRect(e.face >= 0 ? sx - Math.round(11 * def) : sx - Math.round(18 * def), esy - fh, fw, fh)
        } else {
            ctx.fillRect(sx - 7 * def, esy - 28 * def, 14 * def, 28 * def)
        }
        ctx.globalAlpha = 1
    }
    // #8767 item 4: the downed beat is never scenery — the 44-tick street
    // clock is the man's own and the read has to show it: a daze pixel lifts
    // off the sprawl and fades, one beat per 12 ticks, starting once the
    // hit-flash has spent itself (stateT 0..5 stay clean). Paint only, keyed
    // to stateT: deterministic, world-anchored, and the pin law / stomp /
    // the man's position are untouched.
    if (e.state === 'down') {
        // the sprawl's head sits at x 11..18 mirrored by face, crown at y -9
        const hx = sx + (e.face >= 0 ? Math.round(14 * def) : -Math.round(17 * def))
        const cyc = (e.stateT + 6) % 12
        if (cyc < 6) {
            const hy = esy - Math.round(13 * def) - cyc   // #12691: off the sprawl's own crown, whatever floor it lies on
            ctx.fillStyle = '#f4f4ec'
            ctx.fillRect(hx, hy, 2, 2)
            if (cyc > 1) {
                ctx.globalAlpha = 0.55
                ctx.fillRect(hx + 1, hy + 3, 1, 1)   // the spark trails above, never over the face
                ctx.globalAlpha = 1
            }
        }
    }
    if (e.state !== 'dying' && pose !== 'down' && e.hp > 0 && e.hp < ENEMY_DEF[e.kind].hp) {
        // #9091 round 2 scout leg: the bank used to float a pixel clear of the
        // crown in flat gold — and in every game a player has played a detached
        // bar over a head is a pickup pip, not a wound (two yellow slivers in
        // the scout's street shot read as loot, not as men counting hits). The
        // bank now sits ON the man: a dark seat row grounding it to the crown,
        // and the fill ramps with the wound — gold while he still stands tall,
        // orange at half, red at the last unit — so the bar reads as his own
        // condition cooling and the colour, not the float, carries the count.
        const bw = Math.round(16 * def)
        const bx0 = sx - Math.round(bw / 2)
        const by = esy - Math.round(31 * def)
        const frac = e.hp / ENEMY_DEF[e.kind].hp
        ctx.fillStyle = '#2a1414'
        ctx.fillRect(bx0 - 1, by - 1, bw + 2, 4)
        ctx.fillStyle = frac > 0.6 ? '#ffd93c' : frac > 0.3 ? '#ff9a3c' : '#ff5a52'
        ctx.fillRect(bx0, by, Math.max(2, Math.round(bw * frac)), 2)
    }
    if (e.hasStick) {
        ctx.fillStyle = '#8a6a3c'
        ctx.fillRect(sx + (pose === 'attack' ? 16 : pose === 'windup' ? -12 : 8) * e.face, sy - 22 * def, 10 * e.face, 2)
    }
    // #12691: the bat Williams' own wood at the hip — the same read the
    // seat's bat wears, at the man's own scale; it rides the climb's lift.
    if (e.hasBat) {
        ctx.fillStyle = pose === 'windup' ? '#8f5a2e' : '#7a4a26'
        const bby = esy - Math.round((pose === 'windup' ? 28 : 18) * def)
        const bh = Math.round(3 * def)
        ctx.fillRect(sx + Math.round((pose === 'windup' ? -11 : 6) * def) * e.face, bby, Math.round(9 * def) * e.face, bh)
        ctx.fillStyle = '#3c2612'
        ctx.fillRect(sx + Math.round((pose === 'windup' ? -13 : 4) * def) * e.face, bby, Math.round(2 * def) * e.face, bh)
    }
    // #2944: the whip is leather at the hip, a loop above the head in the
    // windup (the read), and a flat line at the arcade's reach the instant
    // it cracks — wood-brown like the pickup's label tint, so the eye learns
    // "that man owns that line" inside one exchange.
    if (e.hasWhip) {
        if (e.atkKind === 'whip' && pose === 'windup') {
            ctx.fillStyle = '#6b4a2a'
            ctx.fillRect(sx + 3 * e.face, sy - 34 * def, 2 * e.face, 8)          // raised arm
            ctx.fillRect(sx + 3 * e.face, sy - 36 * def, 8 * e.face, 2)          // loop top
            ctx.fillRect(sx + 11 * e.face, sy - 36 * def, 2, 4)                   // loop fall
        } else if (e.atkKind === 'whip' && pose === 'attack') {
            ctx.fillStyle = '#5c3f24'
            ctx.fillRect(sx + 6 * e.face, sy - 22 * def, 22 * e.face, 1)         // the snap, arm out
            ctx.fillRect(sx + 28 * e.face, sy - 21 * def, 4 * e.face, 1)
        } else {
            ctx.fillStyle = '#6b4a2a'
            ctx.fillRect(sx + 6 * e.face, sy - 16 * def, 6 * e.face, 2)          // coil at the hip
            ctx.fillRect(sx + 8 * e.face, sy - 18 * def, 4, 2)
        }
        if (e.lash > 0) {   // the crack lands white at full reach (bite tell)
            ctx.fillStyle = '#f2ede4'
            ctx.fillRect(sx + 6 * e.face, sy - 22 * def, 28 * e.face, 1)
        }
    }
    if (e.hasKnife) {
        // S3 steel in a goon's hand: held low at the hip, cocked back in the
        // aim, arm out the instant it flies
        ctx.fillStyle = '#cfd6de'
        const kx = pose === 'windup' ? -11 : pose === 'attack' ? 13 : 7
        ctx.fillRect(sx + kx * e.face, sy - 18 * def, 7 * e.face, 2)
        ctx.fillStyle = '#3a2c1c'
        ctx.fillRect(sx + (kx - 3) * e.face, sy - 18 * def, 3 * e.face, 2)
    }
    // #7745: the leader's gun. Steel-dark at the hip while he walks, squared
    // on the lane in the cock, arm out for the volley — and the muzzle is a
    // white star for four ticks per round, the only light the magazine makes.
    if (e.kind === 'willy' && e.state !== 'dying') {
        const gx = pose === 'windup' ? 4 : pose === 'attack' ? 12 : 6
        const gy = sy - (pose === 'windup' || pose === 'attack' ? 21 : 16) * def
        ctx.fillStyle = '#23262e'
        ctx.fillRect(sx + gx * e.face, gy, 11 * e.face, 2)          // barrel
        ctx.fillRect(sx + (gx - 2) * e.face, gy + 2 * e.face, 3 * e.face, 3)  // grip
        ctx.fillStyle = '#4a4e58'
        ctx.fillRect(sx + gx * e.face, gy - 1, 4 * e.face, 1)       // receiver
        if (e.muzzle > 0 && pose === 'attack') {
            ctx.fillStyle = '#f2ede4'
            ctx.fillRect(sx + (gx + 11) * e.face, gy - 1, 4 * e.face, 4)
            ctx.fillStyle = '#ffd93c'
            ctx.fillRect(sx + (gx + 12) * e.face, gy, 2 * e.face, 2)
        }
    }
    // #12083: the telegraph bang — a phone screen erases a cocked arm, and
    // the whip's loop (#2944) and Willy's cock (#7745) proved the game
    // already carries readable-cue devices. The bang is the same lineage as
    // the HELP! box (#2897) and the daze pixel (#8767): a legibility device
    // keyed to the man's own state, in the game's pixel font, dark-ringed so
    // it survives the night (labelOut's law). Grounded to the crown like the
    // wound bank and stacking above it once a bank shows — a detached mark
    // over a head reads as loot (#9091), a grounded one reads as the man
    // himself. The whip's windup keeps its loop alone: the loop IS the read,
    // and a second cue over it would be noise. Paint only — every sim timing
    // and the hash are untouched.
    if (TELEGRAPHS.includes(e.state) && !(e.atkKind === 'whip' && e.state === 'windup')) {
        const base = e.hp < ENEMY_DEF[e.kind].hp ? Math.round(34 * def) : Math.round(28 * def)
        labelOut(ctx, '!', sx - 2, sy - base - 7, '#f4f4ec', 1)
    }
    ctx.globalAlpha = 1
}

export function drawPickup(ctx, p, camX) {
    const sx = Math.round(p.x - camX)
    if (sx < -20 || sx > W + 20) return
    // #2819 item 3: steel spat from wood lands clattering — two decaying hops
    const cl = p.clatter || 0
    const hopY = cl > 0 ? -Math.round(Math.abs(Math.sin((14 - cl) * 0.9)) * cl * 0.28) : 0
    const stuck = (p.stick || 0) > 0
    const bobY = (stuck ? 0 : Math.round(Math.sin(p.bob / 9) * 2)) + hopY
    const y = Math.round(p.y) + bobY
    drawShadow(ctx, sx, Math.round(p.y) + 1, 12, 0.3)
    if (p.kind === 'chicken') {
        // #9168 item 1: the breath between fights — a roast bird, original
        // pixel ink per docs/ART.md (never the cabinet's sprite): roast-gold
        // body over a sear-brown base, the breast risen, two sear stripes,
        // the bone grinning out at the flight side. The bob above is the
        // steel loop's own — the bird breathes like everything else here.
        ctx.fillStyle = '#b06a28'
        ctx.fillRect(sx - 6, y - 7, 12, 7)      // the body, sear-brown
        ctx.fillRect(sx - 4, y - 9, 8, 2)       // the breast rises
        ctx.fillStyle = '#e8a33c'
        ctx.fillRect(sx - 4, y - 8, 6, 3)       // roast-gold sheen
        ctx.fillRect(sx - 2, y - 9, 3, 1)
        ctx.fillStyle = '#7a4418'
        ctx.fillRect(sx - 5, y - 4, 10, 1)      // the sear line under
        ctx.fillRect(sx + 1, y - 7, 1, 3)       // a stripe down the breast
        ctx.fillStyle = '#e8ecf2'
        ctx.fillRect(sx + 6, y - 8, 3, 2)       // the bone out
        ctx.fillRect(sx + 8, y - 9, 1, 1)
        ctx.fillRect(sx + 8, y - 7, 1, 1)
        return
    }
    if (stuck && p.kind === 'knife') {
        // #2819 item 1: the blade stands proud of the asphalt and quivers
        const jit = p.stick > 15 ? p.stick % 2 : 0
        ctx.fillStyle = '#cfd6de'
        ctx.fillRect(sx - 1 + jit, y - 8, 2, 8)
        ctx.fillStyle = '#3a2c1c'
        ctx.fillRect(sx - 1 + jit, y - 11, 2, 3)
        ctx.fillStyle = '#eef2f6'
        ctx.fillRect(sx + jit, y - 7, 1, 3)
        return
    }
    if (p.kind === 'knife') {
        ctx.fillStyle = '#cfd6de'
        ctx.fillRect(sx - 5, y - 8, 9, 2)
        ctx.fillStyle = '#eef2f6'
        ctx.fillRect(sx + 4, y - 8, 2, 1)
        ctx.fillStyle = '#3a2c1c'
        ctx.fillRect(sx - 7, y - 8, 2, 2)
        // #2819 item 4: steel winks on a 24-frame clock so a knife reads as
        // steel at a glance, distinct from the stick's steady gold glint
        if (Math.floor(p.bob / 12) % 2 === 0) { ctx.fillStyle = '#ffffff'; ctx.fillRect(sx + 4, y - 9, 1, 1) }
    } else if (p.kind === 'whip') {
        ctx.fillStyle = '#5a3a20'
        ctx.fillRect(sx - 5, y - 9, 10, 2)         // coiled lash
        ctx.fillRect(sx - 5, y - 7, 2, 3)
        ctx.fillRect(sx + 3, y - 7, 2, 3)
        ctx.fillStyle = '#8a6a3c'
        ctx.fillRect(sx - 1, y - 10, 3, 2)         // handle
    // #7775 gap 3: the table's own pickups — each reads as the thing it is
    // at a glance: the bat's wood, the powder's red stick and standing fuse,
    // the carton's tan flaps, the stone's gray. Original look per docs/ART.md.
    } else if (p.kind === 'bat') {
        ctx.fillStyle = '#7a4a26'
        ctx.fillRect(sx - 7, y - 4, 12, 3)         // the barrel of the bat, low
        ctx.fillRect(sx + 3, y - 6, 4, 3)
        ctx.fillStyle = '#8f5a2e'
        ctx.fillRect(sx + 3, y - 6, 4, 1)          // the lit edge
        ctx.fillStyle = '#3c2612'
        ctx.fillRect(sx - 8, y - 3, 2, 2)          // the grip
    } else if (p.kind === 'dynamite') {
        ctx.fillStyle = '#a83226'
        ctx.fillRect(sx - 2, y - 10, 4, 9)         // the red stick, standing
        ctx.fillStyle = '#c8483a'
        ctx.fillRect(sx - 2, y - 10, 2, 9)
        ctx.fillStyle = '#d8c8a0'
        ctx.fillRect(sx, y - 13, 1, 3)             // the fuse, standing
        if (Math.floor(p.bob / 8) % 2 === 0) { ctx.fillStyle = '#ffd890'; ctx.fillRect(sx, y - 14, 1, 1) }   // the spark winks
    } else if (p.kind === 'carton') {
        ctx.fillStyle = '#b08d5a'
        ctx.fillRect(sx - 6, y - 9, 12, 8)         // the tan box
        ctx.fillStyle = '#8a6a3c'
        ctx.fillRect(sx - 6, y - 9, 12, 2)         // the far flap's shade
        ctx.fillStyle = '#c8a878'
        ctx.fillRect(sx - 1, y - 9, 2, 8)          // the seam down the face
    } else if (p.kind === 'rock') {
        ctx.fillStyle = '#6e6a62'
        ctx.fillRect(sx - 5, y - 6, 10, 5)         // the stone, squat
        ctx.fillRect(sx - 3, y - 8, 6, 2)
        ctx.fillStyle = '#8a867c'
        ctx.fillRect(sx - 3, y - 8, 4, 2)          // the lit face
        ctx.fillStyle = '#4c4a44'
        ctx.fillRect(sx + 2, y - 4, 3, 3)          // the shade side
    } else {
        ctx.fillStyle = '#b58a4a'
        ctx.fillRect(sx - 6, y - 10, 12, 2)
        ctx.fillStyle = '#e8c87a'
        ctx.fillRect(sx - 6, y - 10, 4, 2)
    }
}

// ------------------------------------------------------------------- HUD ---
// #7755: the stage pill per chapter — one table, one color each, so the HUD
// read and the pin read the same source. The old inline map stopped at stage 3
// and the hideout fell through to '1-1'; every stage now names itself (the
// fallback keeps an unknown chapter from drawing nothing).
export const STAGE_TAG = {
    1: { tag: '1-1', color: '#8fd0ff' },
    2: { tag: '2-1', color: '#cfe0f0' },
    3: { tag: '3-1', color: '#ff9a7a' },
    4: { tag: '4-1', color: '#ffd98a' },
}
export const stageTag = (stage) => STAGE_TAG[stage] || STAGE_TAG[1]

// #8513: the hand law lives in one place — every holdable weapon names itself
// and wears its own ink (#2819 item 5: steel white, leather brown, wood gold;
// the club is wood, the stone grey, the powder fuse-red, the carton cardboard).
// makeTable gives each chapter one signature weapon and rollWeaponDrop the
// street trio; ddragoncheck derives the kind list from the sim and demands a
// label + ink for every one, so the STICK fallback stays a safety net only.
export const WEAPON_LABEL = {
    stick: 'STICK', knife: 'KNIFE', whip: 'WHIP',
    bat: 'BAT', rock: 'ROCK', dynamite: 'DYNAMITE', carton: 'CARTON',
}
export const WEAPON_INK = {
    stick: '#e8c87a', knife: '#e8ecf2', whip: '#b07840',
    bat: '#e8c87a', rock: '#b8bcc4', dynamite: '#e05548', carton: '#c8a068',
}
// #9168 item 1: the breath between fights wears the same law (#8513/#9091) —
// the food names itself and inks its own, so the HUD reads the meal the way it
// reads the hand. One bird on the shelf; the table keeps its shape.
export const FOOD_LABEL = { chicken: 'CHICKEN' }
export const FOOD_INK = { chicken: '#e8a33c' }

// #12682 round 45: the cabinet's go-cue — the arcade's flashing hand. When
// the street's wave falls and the next one waits ahead, the 1987 cabinet
// flashes a pointing hand at the right edge until the player walks on
// (TheAlmightyGuru "Go cue": "Double Dragon flashes a pointing thumb …
// placed on the edge of the screen toward where the player is expected to
// travel … displayed flashing"; StrategyWiki: "you will be prevented from
// moving on until you see a thumbs-up, which appears when every enemy is
// knocked out"). This street had no such word: the wave-gap window — the one
// #9168's food drop lives in — asked the player to guess "walk right" while
// the #8994 clock ran, and a first-timer could stand in the quiet and lose a
// life to not knowing. The window is the sim's own: mode play, a wave DOWN
// (waveIdx past the first — the cue answers a cleared street, never the
// stage's opening walk), the next wave still ahead in the table. The blink
// is the arcade's: a quarter-second on, a quarter-second off, until the road
// opens. The hand sits at the right edge at fighter height, the glove's dark
// backing keeping it legible over any wall of the street.
export function drawGoCue(ctx, gs) {
    if (gs.mode !== 'play' || gs.waveActive) return
    if (gs.waveIdx < 1 || gs.waveIdx >= wavesFor(gs).length) return
    if (Math.floor(gs.tick / 15) % 2 === 1) return   // the arcade blinks it
    const x0 = W - 17
    const y0 = 138
    // the glove's dark backing — one pixel past the glove on every side
    ctx.fillStyle = '#241c14'
    ctx.fillRect(x0 - 1, y0 + 2, 10, 9)    // fist backing
    ctx.fillRect(x0 + 7, y0 + 3, 9, 5)     // finger backing
    ctx.fillRect(x0 + 1, y0 + 1, 5, 2)     // thumb backing
    // the glove itself: fist, index finger pointing right, thumb up
    ctx.fillStyle = '#f4f1e4'
    ctx.fillRect(x0, y0 + 3, 8, 7)
    ctx.fillRect(x0 + 8, y0 + 4, 7, 3)
    ctx.fillRect(x0 + 2, y0 + 2, 3, 1)
    // knuckle seams — the glove's own lines, so it reads as a hand at a glance
    ctx.fillStyle = '#b9b4a2'
    ctx.fillRect(x0 + 3, y0 + 4, 1, 5)
    ctx.fillRect(x0 + 5, y0 + 4, 1, 5)
}

export function drawHud(ctx, gs, playing = true, p2wake = false) {
    ctx.fillStyle = 'rgba(4,6,14,0.72)'
    ctx.fillRect(0, 0, W, 17)
    // the app chrome wears the top-left corner (ARCADE badge + FEEDBACK); the
    // cabinet reads one line below it, and lives sit clear of the sound chip
    // #2833: second wind at a glance — a seat that came back from drained
    // blinks its tag and bands white for a beat and a half (the banner's
    // length), so the fresh life reads without hunting the bank.
    const wind = (p) => p && gs.tick - p.backAt < 90 && gs.tick % 12 < 6
    label(ctx, '1UP', 78, 6, wind(gs.billy) ? '#ffffff' : '#5a8ae8', 1)
    label(ctx, String(gs.score).padStart(6, '0'), 102, 6, '#fff', 1)
    // gap law: the HI cell keeps ~10px clear of the 2P tag (#4837 QA art pass) —
    // the old 150/166 placement butted the two cells together and read as one string
    label(ctx, 'HI', 142, 6, '#ffd98a', 1)
    label(ctx, String(Math.max(gs.hi, gs.score)).padStart(6, '0'), 157, 6, '#fff', 1)
    // #2899 right-corner clearance law: the app chrome pins PAUSE at the
    // viewport's top-right, and at mid-size windows (1280x800 and narrower)
    // the letterboxed canvas is flush with that corner — the button covers the
    // canvas's rightmost ~26 px of its top 13 rows. So HUD ink keeps out of
    // that box: the headband banks ride 10px pitch columns ending at x=292,
    // capped at four bands each. Mirrors the left flank's x=78 law (#2895).
    for (let i = 0; i < Math.min(gs.billy.lives, 4); i++) {
        ctx.fillStyle = wind(gs.billy) ? '#ffffff' : '#2f5fd0'
        ctx.fillRect(214 + i * 10, 8, 8, 3)
        ctx.fillStyle = '#e8e8ec'
        ctx.fillRect(214 + i * 10 + 2, 5, 4, 3)
    }
    // co-op (S4): 2P sits right of 1UP; red headbands, red label — the seat's
    // own band ink (1987 arcade: Jimmy wears red). Out seat: dimmed slot + the ready
    // blink when its bank still holds lives — the arcade's seat invitation.
    if (gs.jimmy) {
        // #9153 (scout round 3): the tag rides the seat's OWN column. It used
        // to print at (202, 6) — the gap between the HI score and the band
        // columns — which put the only seat label immediately LEFT of the 1UP
        // head bank, so a glance at the top row read `2P ■■■` as the second
        // seat's lives while its own bank rode 40px right unlabelled. The tag
        // now sits at (254, 19): row two's free slot, directly under the bank
        // it labels, the seat's own 10px-pitch column. Row one keeps its
        // clearance laws (#4837's HI gap, #2899's corner cap) with the tag
        // gone from the row entirely.
        // #2889 item 2: it also blinks white on the relief clock — the freed
        // grip flashes in the seat's column while Jimmy holds his arms up.
        // #5705: the new cell's bottom rows touch the street's pale moon
        // (arc 258,34 r11), so the tag rides the dark ring like every other
        // overlay message — a plain drop shadow vanished over the moon.
        labelOut(ctx, '2P', 254, 19, wind(gs.jimmy) || reliefBlink(gs.jimmy.relief) ? '#ffffff' : '#ff5a52', 1)
        // #2863 discoverability: the cabinet greets a waking slot 2 the way
        // the arcade greeted a second player — while a friend's pad or linked
        // phone is alive and the seat still belongs to the CPU, the tag blinks
        // READY beside itself on row two (the arcade's seat invitation, for
        // the pad that just woke). #9153: beside, not above — the out-seat's
        // own READY keeps the column above (254, 14) behind its exclusive
        // state, so the greet ink and the out invitation never share a cell.
        if (!gs.jimmy.out && !gs.jimmy.human && p2wake && gs.tick % 40 < 24) labelOut(ctx, 'READY', 270, 19, '#ff5a52', 1)
        if (gs.jimmy.out) {
            // #2899: the empty-seat slot rides column 0; the READY blink
            // drops a row below the strip's band line (y=14), clear of the
            // chrome corner box and of the X-chain tag (x>=305, y=19).
            ctx.fillStyle = '#3a3f52'
            ctx.fillRect(254, 8, 8, 3)
            ctx.fillRect(256, 5, 4, 3)
            if (gs.jimmy.lives > 0 && gs.tick % 40 < 24) label(ctx, 'READY', 254, 14, '#c8302f', 1)
        }
        for (let i = 0; i < Math.min(gs.jimmy.lives, 4); i++) {
            ctx.fillStyle = gs.jimmy.out ? '#3a3f52' : wind(gs.jimmy) ? '#ffffff' : '#c8302f'
            ctx.fillRect(254 + i * 10, 8, 8, 3)
            ctx.fillStyle = gs.jimmy.out ? '#5a5f72' : '#e8e8ec'
            ctx.fillRect(254 + i * 10 + 2, 5, 4, 3)
        }
    }
    // #2810 item 6: wave ticks where the cabinet shows the stage number — the
    // current wave blinks before it starts, fills gold once it is live/cleared.
    // #7354: the street carries four waves now (the champion closes it); the
    // tick row shifts left a pitch so the fourth never touches the stage tag.
    // #7775: the yard runs seven waves — the row keeps shifting with the count
    // so the LAST tick still ends at x 118, six pixels clear of the tag: the
    // pill zone carries nothing else, and the hideout's tag is never stamped
    // over by a tick (the harm probe's ink count is the law's witness).
    const nw = wavesFor(gs).length
    const tx0 = Math.min(nw > 3 ? 96 : 102, 114 - 6 * (nw - 1))
    for (let i = 0; i < nw; i++) {
        const live = i < gs.waveIdx || (i === gs.waveIdx && gs.waveActive)
        ctx.fillStyle = live ? '#ffd98a' : (i === gs.waveIdx && gs.tick % 30 < 18 ? '#8a7333' : '#3a3f52')
        ctx.fillRect(tx0 + i * 6, 19, 4, 3)
    }
    // the cabinet numbers its chapters — Walnuts Street, the building site
    // (#7365), the factory (#7526), the hideout (#7755: the pill used to fall
    // through to '1-1' past stage 3)
    const st = stageTag(gs.stage)
    label(ctx, st.tag, 124, 19, st.color, 1)
    // #9299: the loop tell — the pill's own sub-line. The lap counts under the
    // chapter tag once the street has looped (#8399's speed-up used to arrive
    // unannounced — gs.loop was sim truth the screen never showed). It rides
    // row 27, right-aligned inside the pill zone (#8994's wall: the tag ends
    // x=141) — clear of the tag's own rows (19..25), the score popup's centre
    // column (x>=145 at W=320), the lives flash (x<=79) and the boss bar
    // (row 34) by geometry, and only ever once a lap has actually run.
    if (gs.loop > 0) {
        const lt = 'LOOP ' + (gs.loop + 1)
        label(ctx, lt, 142 - textWidth(lt, 1), 27, '#ffd98a', 1)
    }
    // #8994: the cabinet's clock — the counter the manual's screen map
    // carries, riding row two between the stage pill (ends x=141) and the
    // chain tag (x>=305), clear of the READY blinks (y=14, x>=202). Under
    // ten seconds the ink goes red and blinks off on the wave ticks' own
    // beat — the read that says "move". Outside the play path the sim
    // freezes the clock (its own law), so the cell simply holds its number
    // under a banner.
    const secs = Math.ceil(Math.max(0, gs.timeLeft ?? SIMCFG.timeLimit) / 60)
    const tickOff = secs <= 10 && gs.tick % 30 >= 18
    const tInk = secs <= 10 ? (tickOff ? '#8a7333' : '#ff5a52') : '#ffd98a'
    label(ctx, 'TIME', 152, 19, tInk, 1)
    label(ctx, String(secs).padStart(2, '0'), 179, 19, secs <= 10 ? (tickOff ? '#8a7333' : '#ff5a52') : '#fff', 1)
    // #7354 the boss tell: while a boss lives, a segmented bar counts his
    // points down on the HUD's third row (the score popup owns row two, the
    // left flank owns the life flash). The lieutenant's ten hit-points used to
    // be invisible — the fight's length was a guess; now it is a read. Juice
    // only in feel, truth only in substance: it reads gs.enemies, never gs.r.
    if (playing) {
        const boss = gs.enemies.find((e) => (e.kind === 'duel' || e.kind === 'foreman' || e.kind === 'vance' || e.kind === 'willy' || e.kind === 'bolo') && e.state !== 'dying')
        if (boss) {
            const maxHp = ENEMY_DEF[boss.kind].hp
            label(ctx, 'BOSS', 108, 34, '#ff9a7a', 1)
            for (let i = 0; i < maxHp; i++) {
                ctx.fillStyle = i < boss.hp ? '#ff5a52' : '#3a3f52'
                ctx.fillRect(136 + i * 4, 34, 3, 3)
            }
        }
    }
    // #2874: show the cost — a lost life blinks its seat tag and bank at the
    // HUD's left flank (the score popup owns the centre, so the two never
    // crowd each other). A newcomer reads WHICH seat fell and how many left.
    if (gs.livesFx && gs.livesFx.t % 8 < 6) {
        const p = gs.livesFx.tag === 'billy' ? gs.billy : gs.jimmy
        if (p) label(ctx, `${gs.livesFx.tag === 'billy' ? '1UP' : '2P'} LIVES X${Math.max(p.lives, 0)}`, 8, 26,
            gs.livesFx.tag === 'billy' ? '#5a8ae8' : '#ff5a52', 1)
    }
    // #2874: the arcade marquee's promise, kept — for the first seconds of a
    // fresh street the cabinet names its keys; then it gets out of the way.
    if (playing && gs.tipT > 0 && gs.mode === 'play' && !gs.intro && (gs.tipT > 60 || gs.tipT % 8 < 6)) {
        labelOut(ctx, gs.tipText || TIP, Math.round((W - textWidth(gs.tipText || TIP, 1)) / 2), 48, '#8fd0ff', 1)
    }
    // score delta floats under the HUD on each KO/pickup, arcade-style
    if (gs.scoreFlash && gs.scoreFlash.t % 8 < 6) {
        const s = '+' + gs.scoreFlash.v
        const px = Math.round((W - textWidth(s, 1)) / 2)
        label(ctx, s, px, 26, '#ffd93c', 1)
        // #2882: the chain rides the popup — the cabinet tags a hot take ×N
        if (gs.scoreFlash.m > 1) label(ctx, 'X' + gs.scoreFlash.m, px + textWidth(s, 1) + 5, 26, '#ff7a3c', 1)
    }
    // #2882: while the chain is hot the HUD wears its multiplier — a blinking
    // X2/X3/X4 on the right, so the streak reads at a glance between popups
    if (gs.chain >= 2 && gs.chainT > 0 && gs.tick % 20 < 14) {
        const t = 'X' + gs.chain
        label(ctx, t, W - textWidth(t, 1) - 4, 19, '#ff7a3c', 1)
    }
    // #8969 scout: the cabinet's strength graph rides the BOTTOM of the screen
    // (the Taito manual's own placement) — five units of health per seat in
    // the seat's headband ink, dark cells for what the meter has lost. A
    // thug's punch used to end the run here; now it takes a slice, as the
    // arcade's meter did, and only an empty one costs the bank.
    ctx.fillStyle = 'rgba(4,6,14,0.72)'
    ctx.fillRect(0, H - 9, W, 9)
    const gaugeCells = (p, x0, ink) => {
        for (let i = 0; i < SIMCFG.gaugeUnits; i++) {
            ctx.fillStyle = i < p.hp ? ink : '#262b3d'
            ctx.fillRect(x0 + i * 10, H - 6, 8, 4)
        }
    }
    gaugeCells(gs.billy, 6, wind(gs.billy) ? '#ffffff' : '#2f5fd0')
    if (gs.jimmy) gaugeCells(gs.jimmy, W - 6 - SIMCFG.gaugeUnits * 10, wind(gs.jimmy) ? '#ffffff' : '#c8302f')
    // #8513: the hand law — the table lives above; STICK is a safety net, not a label.
    // #9091: the hand rides with the heart — the name used to be stamped at (78, 11),
    // two rows under the 1UP tag, and the seven-row glyphs interleaved: a rock painted
    // "ROCK" through the red "1UP" and DYNAMITE reached the score column (x 124). No
    // seven-row glyph fits between the score row's bleed (row 12) and the tick row
    // (row 19), so the label leaves the top area entirely: it rides the gauge band's
    // own 10px pitch column (x=66) right of the strength graph — the Taito manual's
    // vitals band (#8969), the read the eye already visits on every hit — and is drawn
    // after the band so the dark strip never dims the name. Clear of every top law
    // (#2895/#2899/#4837/#7775/#2874/#2882/#2889) by geometry, co-op included: Jimmy's
    // gauge rides the right edge (x>=264) and the label ends at x=113 at the latest.
    // #9168 item 1: the eat beat — the bird's name takes the hand's column for
    // the blink (#9091's law: same column, same rows, painted after the band),
    // and the hand's name rides back when the beat lapses. One name at a time:
    // the meal answers for the moment it matters.
    if (gs.eatFlash && gs.eatFlash.t % 8 < 6) label(ctx, FOOD_LABEL.chicken, 66, H - 8, FOOD_INK.chicken, 1)
    else if (gs.billy.weapon) label(ctx, WEAPON_LABEL[gs.billy.weapon] || 'STICK', 66, H - 8, WEAPON_INK[gs.billy.weapon] || '#e8c87a', 1)
}

// #9299: the ending sequence's cards — the arcade closed the run with a card
// between the cheer and the loop: the message the two players remember, then
// the closing card. The twist is the two HUMAN seats' (the sim's endingPages
// decides who reads it — a CPU seat never reads it, the message is for the
// players); the closing card names the run's end for everyone and the street
// the pill now counts. Rows ride the banner's own idiom (title ~76-84, lines
// 108-132); every line fits the 320px street with room to centre.
export const ENDING_INK = {
    twist: [
        { s: 'FOR MARIAN', c: '#ff9ec0', scale: 2, y: 84 },
        { s: 'THE BROTHERS TURN ON EACH OTHER', c: '#fff', scale: 1, y: 116 },
        { s: 'THE WINNER TAKES HER', c: '#ffd98a', scale: 1, y: 132 },
    ],
    closing: [
        { s: 'THE END', c: '#ffd98a', scale: 2, y: 84 },
        { s: 'BUT WALNUTS STREET RUNS ON', c: '#fff', scale: 1, y: 116 },
    ],
}

// #11139 item 2: the 2P ending's drawn scene — the twist card's message,
// staged. The brothers step in over Marian, trade one punch each her way,
// hop their tempers out and settle still squabbling: the arcade's own comedy,
// drawn with the game's own fighters. Synthetic states only — the ending is
// draw-only (#9299's law), nothing here touches the field. The page's clock
// is the banner's own countdown: the sim resets it per page, so the beats
// below run 0..ENDING.duel-1 whatever lap or seat brought them here.
function drawDuelScene(ctx, gs) {
    const t = ENDING.duel - Math.max(0, gs.banner)
    const GY = 150                                    // the tableau's ground line
    const lerp = (a, b, k) => a + (b - a) * Math.min(1, Math.max(0, k))
    // beats: step-in 0..59, face-off 60..89, lunge 90..104, spar 105..134,
    // hop 135..194, settle 195..239.
    let bx = 56, jx = 264, bst = 'walk', jst = 'walk', bstT = t, jstT = t, bz = 0, jz = 0
    if (t < 60) {                                    // step in over her
        bx = lerp(56, 118, t / 60); jx = lerp(264, 202, t / 60)
    } else if (t < 90) {                            // face-off — the breath before
        bx = 118; jx = 202; bst = 'idle'; jst = 'idle'
    } else if (t < 105) {                           // the lunge into range
        const k = (t - 90) / 15
        bx = lerp(118, 136, k); jx = lerp(202, 184, k)
    } else if (t < 135) {                           // one punch each, her between
        bx = 136; jx = 184; bst = 'punch'; jst = 'punch'; bstT = t - 105; jstT = t - 105
    } else if (t < 195) {                           // the tempers hop out
        bx = 136; jx = 184; bst = 'jump'; jst = 'jump'
        const hz = Math.abs(Math.sin((t - 135) * Math.PI / 30)) * 9
        bz = hz; jz = hz
    } else {                                        // settle — still squabbling
        const k = (t - 195) / 15
        bx = lerp(136, 124, k); jx = lerp(184, 196, k); bst = 'idle'; jst = 'idle'
    }
    // the synthetic seats: every field drawFighter reads, guarded to silence.
    // face 1 is the keyboard's read — Billy answers right, Jimmy answers left.
    const mk = (x, face, state, stateT, z) => ({
        id: -1, x, y: GY, z, face, state, stateT, anim: t,
        inv: 0, flourish: 0, guard: 0, relief: 0, weapon: null,
        lash: 0, tag: 0, throwKind: null, hoist: null,
    })
    drawFighter(ctx, mk(bx, 1, bst, bstT, bz), 0, PAL.billy)
    drawFighter(ctx, mk(jx, -1, jst, jstT, jz), 0, PAL.jimmy)
    // Marian, freed and cheering between them — the prize they squabble over.
    drawMarian(ctx, { x: 160, y: GY, freed: true, cheer: t }, 0, t)
}

// wave / banner one-message-at-a-time overlays (never over the HUD)
export function drawBanner(ctx, gs) {
    if (gs.intro) {
        // #2897 item 3: the caption punches in — a white beat over the whole
        // street so the phone ear that missed the sting still feels the crime.
        // Eight fast-decaying frames, the first three >=0.45 alpha: snappy at
        // 60fps, and wide enough that a software-rendered CI frame (catch-up
        // batching, measured ~4-tick paint hitches) cannot step over the bright
        // half of it.
        if (gs.intro.flashT > 0) {
            ctx.globalAlpha = 0.72 * Math.pow(0.8, INTRO.flash - gs.intro.flashT)
            ctx.fillStyle = '#ffffff'
            ctx.fillRect(0, 0, W, H)
            ctx.globalAlpha = 1
        }
        // #2891: the movie names its own crime — one caption, clear of the HUD
        if (gs.intro.takenT > 0 && (gs.intro.takenT > 18 || gs.intro.takenT % 6 < 4)) {
            const s = 'MARIAN TAKEN!'
            labelOut(ctx, s, Math.round((W - textWidth(s, 2)) / 2), 84, '#ff9ec0', 2)
        }
        return
    }
    if (gs.mode === 'clear') {
        if (gs.ending) {
            // #9299: the ending sequence — the card between the cheer and the
            // loop. The veil keeps the HUD band and the gauge band readable
            // (the banner's own law: never over the HUD); the pages come from
            // the sim's table and the ink lives here (#7755's law: one source
            // for the read and the pin). Past the grace beat the card names
            // its own skip — the movie taught that a hand lifts the curtain,
            // the card teaches the same.
            ctx.fillStyle = 'rgba(4,6,14,0.86)'
            ctx.fillRect(0, 17, W, H - 26)
            const pages = endingPages(gs)
            const pageName = pages[gs.ending.page] || 'closing'
            if (pageName === 'duel') {
                // #11139 item 2: the 2P scene — the twist message staged, not
                // told. No ink on this page: the brothers and Marian are the
                // message. The scene rides the banner's own countdown, so its
                // beats run 0..ENDING.duel-1 whatever lap or seat got here.
                drawDuelScene(ctx, gs)
            } else {
                const page = ENDING_INK[pageName] || ENDING_INK.closing
                for (const ln of page) {
                    labelOut(ctx, ln.s, Math.round((W - textWidth(ln.s, ln.scale)) / 2), ln.y, ln.c, ln.scale)
                }
            }
            if (gs.ending.t > ENDING.grace) {
                const hint = 'ANY KEY OR TAP SKIPS'
                labelOut(ctx, hint, Math.round((W - textWidth(hint, 1)) / 2), 200, '#8a7333', 1)
            }
        } else if (gs.bannerKind === 'rescue') {
            labelOut(ctx, 'MARIAN SAVED!', 84, 76, '#ff9ec0', 2)
            labelOut(ctx, 'THANKS, BILLY!', 108, 108, '#fff', 1)
            labelOut(ctx, 'BONUS 1000', 118, 124, '#ffd98a', 1)
        } else {
            labelOut(ctx, 'STAGE CLEAR!', 96, 78, '#ffd98a', 2)
            labelOut(ctx, 'BONUS 500', 118, 106, '#fff', 1)
            // #7365: the road says where it goes next — site after street,
            // factory after site, hideout after factory (#7526). #13160: the
            // line rides BELOW the street's own signage — the WALNUTS board
            // owns y=118-140 (letters at 122, scale 2), so a caption at 122
            // interleaved with it and neither face read clean on the clear.
            const to = gs.stage === 3 ? 'TO THE HIDEOUT' : gs.stage === 2 ? 'TO THE FACTORY FLOOR' : 'TO THE BUILDING SITE'
            labelOut(ctx, to, Math.round((W - textWidth(to, 1)) / 2), 146, '#ff9a7a', 1)
        }
    } else if (gs.mode === 'gameover') {
        labelOut(ctx, 'GAME OVER', 104, 92, '#ff5a52', 2)
    } else if (gs.mode === 'play' && gs.duelIntro > 0) {
        // #2825 item 4: the boss wave announces itself before the exchange —
        // and #7354 puts that announcement on EVERY stage now: the
        // lieutenant in the yard, the champion on the street, the foreman
        // (#7365) on the site, the machinist (#7526) on the factory floor.
        const foreman = gs.enemies.some((e) => e.kind === 'foreman')
        const vance = gs.enemies.some((e) => e.kind === 'vance')
        const willy = gs.enemies.some((e) => e.kind === 'willy')
        const bolo = gs.enemies.some((e) => e.kind === 'bolo')
        labelOut(ctx, vance ? 'VANCE' : foreman ? 'MACK' : willy ? 'WILLY' : bolo ? 'BOLO' : 'WILLIAMS', 112 + (gs.duelIntro % 8 < 4 ? 0 : 1), 78, '#ff5a52', 2)
        labelOut(ctx, vance ? 'THE MACHINIST' : foreman ? 'THE FOREMAN' : willy ? 'THE MACHINE GUN' : bolo ? 'THE STRONGMAN' : 'THE LIEUTENANT', vance ? 90 : foreman ? 92 : willy ? 82 : bolo ? 90 : 96, 108, '#fff', 1)
    } else if (gs.mode === 'play' && gs.bannerKind === 'stage2' && gs.banner > 0 && (gs.banner > 20 || gs.banner % 6 < 4)) {
        // #7365: each stage names itself on the way in — the site announces
        // its cold light, the floor its molten glow, the yard its ropes.
        labelOut(ctx, 'STAGE 2', 116, 78, '#cfe0f0', 2)
        labelOut(ctx, 'THE BUILDING SITE', 96, 108, '#fff', 1)
    } else if (gs.mode === 'play' && gs.bannerKind === 'stage3' && gs.banner > 0 && (gs.banner > 20 || gs.banner % 6 < 4)) {
        labelOut(ctx, 'STAGE 3', 116, 78, '#ff9a3c', 2)
        labelOut(ctx, 'THE FACTORY FLOOR', 96, 108, '#fff', 1)
    } else if (gs.mode === 'play' && gs.bannerKind === 'stage4' && gs.banner > 0 && (gs.banner > 20 || gs.banner % 6 < 4)) {
        labelOut(ctx, 'STAGE 4', 116, 78, '#ff9a7a', 2)
        labelOut(ctx, 'THE HIDEOUT', 102, 108, '#fff', 1)
    } else if (gs.mode === 'play' && gs.bannerKind === 'stage4' && rescueReady(gs) && gs.tick % 40 < 28) {
        labelOut(ctx, 'CUT HER LOOSE!', 96, 84, '#ff9ec0', 1)
    }
}

// #7364 the cabinet's second chance, over the frozen street: the countdown the
// arcade ran while a credit sat unspent. The digits do not blink (a count is
// read, not felt); the hint does, on the attract screen's own cadence.
export function drawContinue(ctx, secs, tick) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.72)'
    ctx.fillRect(0, 0, W, H)
    const title = 'CONTINUE'
    labelOut(ctx, title, Math.round((W - textWidth(title, 2)) / 2), 66, '#ffd98a', 2)
    const n = String(Math.max(0, Math.min(9, secs)))
    labelOut(ctx, n, Math.round((W - textWidth(n, 4)) / 2), 96, '#ff5a52', 4)
    const hint = 'PRESS ANY KEY'
    labelOut(ctx, hint, Math.round((W - textWidth(hint, 1)) / 2), 158, Math.floor(tick / 24) % 2 ? '#fff' : '#9fb3e8', 1)
}

// #10324 round-18: the cabinet's ranking beat — the arcade's high-score table
// with initials entry, between the fall and the CONTINUE ask. Eight rows, the
// run's score blinking in at its rank with the live initials under a gold
// cursor; the hint strip names both entry idioms (type, or cycle on the pad).
// Pure overlay: the frozen street stays behind the veil, like CONTINUE's.
export function drawScores(ctx, table, entry, secs, tick) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.72)'
    ctx.fillRect(0, 0, W, H)
    const title = 'HIGH SCORES'
    labelOut(ctx, title, Math.round((W - textWidth(title, 2)) / 2), 26, '#ffd98a', 2)
    labelOut(ctx, String(Math.max(0, Math.min(9, secs))), 300, 30, '#9fb3e8', 1)
    // the display list: the table with the pending row spliced in at its rank
    const rows = [...table.slice(0, entry.rank), { i: entry.chars.join(''), s: entry.score, mine: true }, ...table.slice(entry.rank)].slice(0, 8)
    for (let i = 0; i < rows.length; i++) {
        const r = rows[i]
        const y = 52 + i * 15
        const beat = Math.floor(tick / 14) % 2
        const ink = r.mine ? (beat ? '#ffd98a' : '#ffffff') : '#d9dde2'
        labelOut(ctx, String(i + 1), 92, y, ink, 1)
        labelOut(ctx, r.i, 112, y, ink, 1)
        const s = String(r.s)
        labelOut(ctx, s, 216 - textWidth(s, 1), y, ink, 1)
        // the cursor rides the slot being typed — gold on the row's own beat
        if (r.mine) {
            ctx.fillStyle = beat ? '#ffd98a' : '#9fb3e8'
            ctx.fillRect(112 + entry.slot * 6, y + 9, 5, 1)
        }
    }
    const hint = 'UP-DN CYCLE - A-Z TYPE - SPACE OK'
    labelOut(ctx, hint, Math.round((W - textWidth(hint, 1)) / 2), 190, Math.floor(tick / 24) % 2 ? '#fff' : '#9fb3e8', 1)
}

// #2863 join juice — the arcade shouted a new player into the game; so does
// the cabinet. A blue flare pops ON the taking seat (bright cross, then four
// bracket corners springing outward) under a blinking PLAYER 2. Pure juice:
// the timer lives in the shell, never in gs, so stateHash never sees it.
export const JOIN_T = 48
export function drawJoinFx(ctx, t, sx, sy, back = false) {
    if (t <= 0) return
    if (t > JOIN_T - 18) {
        // core flash on the seat — one bright beat, fast decay
        ctx.globalAlpha = Math.min(1, (t - (JOIN_T - 18)) / 12)
        ctx.fillStyle = '#eef6ff'
        ctx.fillRect(sx - 1, sy - 29, 2, 28)
        ctx.fillRect(sx - 9, sy - 15, 18, 2)
        ctx.globalAlpha = 1
    } else if (t > 8) {
        // brackets spring off the seat and fade — the flare reads as expanding
        const p = (JOIN_T - 18 - t) / (JOIN_T - 18 - 8)
        const rx = 10 + Math.round(p * 12)
        const ry = 15 + Math.round(p * 12)
        ctx.globalAlpha = 0.8 * (1 - p) + 0.15
        ctx.fillStyle = '#8fd0ff'
        for (const [mx, my] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            ctx.fillRect(sx + mx * rx - (mx < 0 ? 0 : 1), sy - 15 + my * ry - (my < 0 ? 0 : 1), 4, 1)
            ctx.fillRect(sx + mx * rx - (mx < 0 ? 0 : 1), sy - 15 + my * ry - (my < 0 ? 0 : 1), 1, 4)
        }
        ctx.globalAlpha = 1
    }
    if (t > 6 && (t > 24 || t % 6 < 4)) {
        // #3007 item 4: a returning driver is not a new player — the seat was
        // theirs seconds ago. A first seating shouts PLAYER 2; a re-seat after
        // the idle hand-back answers P2 BACK, in the brighter flare red.
        const s = back ? 'P2 BACK' : 'PLAYER 2'
        labelOut(ctx, s, Math.round((W - textWidth(s, 2)) / 2), 78, back ? '#ff8a82' : '#ff5a52', 2)
    }
}

// #3005 handback flare (Jon's #2908/#2930) — the walked-away friend's seat
// going quiet: the same brackets that spring open for an arrival CLOSE onto
// the seat, grey for "the computer has it now", one message on the banner
// row. The READY blink under the 2P tag (drawHud) keeps inviting the friend
// back for as long as the CPU holds the seat — the flare names the moment,
// the tag names the state. Shell state (mirror of joinFx), never gs.
// #3007 item 1 (phone legibility): the original 1-px arms at alpha 0.15–0.85
// fused into the sodium-lamp night — measured Δmax 85 native, and most arm
// pixels under the ±12 asphalt-grain noise floor. The marks are 2-px now
// (the extent that survives 0.5x binning, #2889's chevron law), the ink is
// brighter cool grey, every arm rides a dark outline plate (the HELP!-box
// law, #2897), and the alpha floor rose 0.15 → 0.35 so the closing tail
// still reads on a phone.
export const CPU_T = 60
export const GREY_INK = '#c8d2dc'
export const GREY_OUT = '#0e131c'
// Pure geometry for the node pin (the glintMarks precedent): the beat, the
// eight closing arms in seat-relative coords, and the alpha they carry.
export function handbackMarks(t) {
    if (t <= 0) return null
    if (t > CPU_T - 14) return { beat: Math.min(1, (t - (CPU_T - 14)) / 10) * 0.85, arms: [], alpha: 0 }
    if (t > 10) {
        const p = (CPU_T - 14 - t) / (CPU_T - 14 - 10)
        const rx = 22 - Math.round(p * 12)
        const ry = 27 - Math.round(p * 12)
        const alpha = 0.5 * (1 - p) + 0.35
        const arms = []
        for (const [mx, my] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
            const X = mx * rx, Y = -15 + my * ry
            arms.push(
                { out: [mx < 0 ? X - 1 : X - 5, my < 0 ? Y - 1 : Y - 2, 7, 4], ink: [mx < 0 ? X : X - 4, my < 0 ? Y : Y - 1, 5, 2] },
                { out: [mx < 0 ? X - 1 : X - 2, my < 0 ? Y - 1 : Y - 5, 4, 7], ink: [mx < 0 ? X : X - 1, my < 0 ? Y : Y - 4, 2, 5] },
            )
        }
        return { beat: 0, arms, alpha }
    }
    return { beat: 0, arms: [], alpha: 0 }
}
export function drawSeatCpu(ctx, t, sx, sy) {
    const m = handbackMarks(t)
    if (!m) return
    if (m.beat > 0) {
        // grey beat on the seat — the soft inverse of the join flash
        ctx.globalAlpha = m.beat
        ctx.fillStyle = GREY_OUT
        ctx.fillRect(sx - 2, sy - 27, 4, 26)
        ctx.fillStyle = GREY_INK
        ctx.fillRect(sx - 1, sy - 26, 2, 24)
        ctx.globalAlpha = 1
    }
    if (m.alpha > 0) {
        // brackets close in — the computer settling into the seat
        ctx.globalAlpha = m.alpha * 0.9
        ctx.fillStyle = GREY_OUT
        for (const a of m.arms) ctx.fillRect(sx + a.out[0], sy + a.out[1], a.out[2], a.out[3])
        ctx.globalAlpha = m.alpha
        ctx.fillStyle = GREY_INK
        for (const a of m.arms) ctx.fillRect(sx + a.ink[0], sy + a.ink[1], a.ink[2], a.ink[3])
        ctx.globalAlpha = 1
    }
    if (t > 12 && (t > 30 || t % 6 < 4)) {
        const s = 'CPU'
        labelOut(ctx, s, Math.round((W - textWidth(s, 2)) / 2), 78, GREY_INK, 2)
    }
}

// attract headline cycle — one message at a time (ART.md rule 6): a cycling
// headline plus the blinking coin-op invite, and never a third wall of text
// over the cast. The key strip rides the cycle itself (one slot at a time)
// rather than standing over the street permanently.
export function drawAttract(ctx, phase, tick) {
    const msgs = [
        ['DOUBLE DRAGON', '#c8302f', 2],
        ['BLUE DRAGON: BILLY LEE', '#2f5fd0', 1],
        ['RED DRAGON: JIMMY LEE', '#c8302f', 1],
        ['2 AGAINST THE WALL', '#fff', 1],
        ['WALNUTS STREET', '#ffd98a', 1],
        ['THE HIDEOUT', '#ff9a7a', 1],
        ['KNIFE  WHIP  BARRELS', '#e8c87a', 1],
        ['RESCUE MARIAN', '#ff9ec0', 1],
        ['PUNCH  KICK  JUMP', '#8fd0ff', 1],
        [TIP, '#8fd0ff', 1],
    ]
    const [s, col, sc] = msgs[phase % msgs.length]
    const w = textWidth(s, sc)
    const y = phase === 0 ? 54 : 78
    if (tick % 40 < 30) labelOut(ctx, s, Math.round((W - w) / 2), y, col, sc)
    // shell branding sits low-center; the coin-op invite stays in the headline
    // band, clear of the cast and never over the upper HUD.
    labelOut(ctx, 'PRESS ANY KEY', Math.round((W - textWidth('PRESS ANY KEY', 1)) / 2), 96, Math.floor(tick / 24) % 2 ? '#fff' : '#9fb3e8', 1)
}
