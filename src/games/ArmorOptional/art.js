// ARMOR OPTIONAL — art.js · the look: a night rampart at NES scale (256×224),
// our own cast and our own stone. Pixel title: every mark is fillRect ink or a
// pixel disc — no assets, no smoothing, no gradients except the sky band.
// The sim owns the world; this file only paints it. The camera arrives as
// camX and every world-coordinate mark leaves by it (the HUD never does).

import { W, H, CFG, STAGE, yardArena } from './sim.js'

// ---------------------------------------------------------------- the font --
// Our own 3×5 pixel face for the HUD and the popups: five rows of three,
// designed for legibility at scale 1–2. '.' is off, '#' is on.
const GLYPH_SRC = {
    A: '.#./#.#/###/#.#/#.#', B: '##./#.#/##./#.#/##.', C: '.##/#../#../#../.##',
    D: '##./#.#/#.#/#.#/##.', E: '###/#../##./#../###', F: '###/#../##./#../#..',
    G: '.##/#../#.#/#.#/.##', H: '#.#/#.#/###/#.#/#.#', I: '###/.#./.#./.#./###',
    J: '..#/..#/..#/#.#/.#.', K: '#.#/#.#/##./#.#/#.#', L: '#../#../#../#../###',
    M: '#.#/###/###/#.#/#.#', N: '##./#.#/#.#/#.#/#.#', O: '###/#.#/#.#/#.#/###',
    P: '###/#.#/###/#../#..', Q: '###/#.#/#.#/###/..#', R: '###/#.#/##./#.#/#.#',
    S: '.##/#../.#./..#/##.', T: '###/.#./.#./.#./.#.', U: '#.#/#.#/#.#/#.#/###',
    V: '#.#/#.#/#.#/#.#/.#.', W: '#.#/#.#/###/###/#.#', X: '#.#/#.#/.#./#.#/#.#',
    Y: '#.#/#.#/.#./.#./.#.', Z: '###/..#/..#/#../###',
    0: '###/#.#/#.#/#.#/###', 1: '.#/##./.#./.#./###', 2: '###/..#/###/#../###',
    3: '###/..#/.##/..#/###', 4: '#.#/#.#/###/..#/..#', 5: '###/#../###/..#/###',
    6: '###/#../###/#.#/###', 7: '###/..#/..#/..#/..#', 8: '###/#.#/###/#.#/###',
    9: '###/#.#/###/..#/###',
    ' ': '.../.../.../.../...', '.': '.../.../.../.../.#.', ',': '.../.../.../##./#..',
    ':': '.../.#./.../.#./...', '!': '.#./.#./.#./.../.#.', '?': '###/..#/..#/.../.#.',
    "'": '.#./.#./.../.../...', '-': '.../.../###/.../...', '+': '.../.#./###/.#./...',
    '/': '..#/..#/.#./#../#..', '·': '.../.../.#./.../...',
}
const GLYPHS = {}
for (const [ch, src] of Object.entries(GLYPH_SRC)) GLYPHS[ch] = src.split('/')

export function textWidth(str, sc = 1) { return str.length * 4 * sc - sc }

export function drawText(ctx, str, x, y, sc = 1, col = '#f8f8f8') {
    ctx.fillStyle = col
    let cx = Math.round(x)
    for (const ch of str) {
        const g = GLYPHS[ch] || GLYPHS['?']
        for (let r = 0; r < 5; r++) {
            const row = g[r]
            for (let c = 0; c < 3; c++) {
                if (row[c] === '#') ctx.fillRect(cx + c * sc, Math.round(y) + r * sc, sc, sc)
            }
        }
        cx += 4 * sc
    }
}

// A pixel disc (an arc would antialias; this is a pixel title).
function disc(ctx, cx, cy, r, col) {
    ctx.fillStyle = col
    for (let dy = -r; dy <= r; dy++) {
        const w = Math.floor(Math.sqrt(r * r - dy * dy))
        ctx.fillRect(cx - w, cy + dy, w * 2 + 1, 1)
    }
}

const pad6 = (n) => String(Math.max(0, Math.round(n))).padStart(6, '0')

// Deterministic position hash — the same integer-ink law as the stars and the
// grain: the same world position hashes to the same pixel on every act, every
// frame, every machine. No Math.random anywhere in this file (#7753 item 1).
const h1 = (n) => {
    let x = (n | 0) + 0x6d2b79f5
    x = Math.imul(x ^ (x >>> 15), x | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
}

// The rampart's shape language (#7753 item 1): eight sections west→east, the
// west maintained and the east crumbling toward the gate. Authored once at
// module load from the position hash, so every section keeps its stone on
// every act — the run gains a geography instead of one flat texture repeated
// from act 1 to act 17+. Wear runs 0 (west) → 1 (east).
const SEC_W = 130
const SEC_N = Math.ceil(CFG.STAGE_W / SEC_W)
const SECTIONS = Array.from({ length: SEC_N }, (_, s) => {
    const wear = s / (SEC_N - 1)
    const r = (k) => h1(s * 7919 + k * 104729 + 17)
    return {
        seam: [12, 10, 14, 12, 10, 16, 12, 8][s] ?? 12,      // face block seams
        capSeam: [16, 12, 20, 16, 24, 12, 16, 20][s] ?? 16,  // walkway slab seams
        phase: Math.floor(r(0) * 2),                         // mortar row stagger
        patch: r(1) < (wear < 0.5 ? 0.55 : 0.25),            // newer stone, west keeps it up
        patchX: 8 + Math.floor(r(2) * 88),
        cracks: wear < 0.35 ? (r(3) < 0.5 ? 1 : 0) : 1 + Math.round(r(3) * (1 + wear * 2)),
        crackX: 10 + Math.floor(r(4) * 96),
        damp: wear >= 0.45 && r(5) < 0.75,
        slit: wear >= 0.3 && r(6) < 0.5,
        slitX: 20 + Math.floor(r(7) * 80),
        buttress: s % 2 === 0,
        buttressX: 30 + Math.floor(r(8) * 60),
        spolia: Math.round(wear * 7 + r(9) * 4),
        chips: Math.round(wear * 5 + r(10) * 3),
    }
})
const secAt = (wx) => SECTIONS[Math.max(0, Math.min(SEC_N - 1, Math.floor(wx / SEC_W)))]

// ------------------------------------------------------------------ camera --
export function camXOf(gs) {
    // slice 5: in the yard the camera frames the FIGHT — the midpoint of
    // knight and colossus, so the boss is always on screen: the seal slam
    // and the rise share one frame, and the volley reads as coming FROM
    // somewhere. Outside the yard the camera is the knight's, as always.
    const focus = gs.phase === 'boss' && gs.keeper ? (gs.k.x + gs.keeper.x) / 2 : gs.k.x
    return Math.max(0, Math.min(Math.round(focus) - (W >> 1), CFG.STAGE_W - W))
}

// ------------------------------------------------------------------- world --
export function paintWorld(ctx, gs, tick, camX) {
    // slice 32: the second arena (#8306 item 1) — the parity law picks the
    // ground as well as the colossus: odd acts the Gate Keeper on the
    // moonlit rampart yard, even acts the husk in the crypt under it. The
    // selector is the sim's authored truth; when the crypt is the ground the
    // night stops at the vault.
    const crypt = yardArena(gs) === 'crypt'
    if (crypt) {
        paintCryptSky(ctx, tick, camX)
    } else {
    // the night sky band
    const sky = ctx.createLinearGradient(0, 0, 0, H)
    sky.addColorStop(0, '#07071e')
    sky.addColorStop(0.55, '#161238')
    sky.addColorStop(1, '#2a1e4e')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, W, H)

    // stars — fixed to the sky (infinitely far), twinkling on the tick clock.
    // Two layers (#7672): the dim far field plus a brighter near field with
    // cross-sparkles, so the upper frame has weather of its own instead of a
    // void — the sameness test reads an empty navy field first.
    for (let i = 0; i < 36; i++) {
        const sx = (i * 67 + 23) % 250 + 3
        const sy = (i * 41 + 11) % 118 + 6
        if (((tick + i * 29) % 90) < 55) {
            ctx.fillStyle = i % 3 ? '#c8d0f0' : '#8890c0'
            ctx.fillRect(sx, sy, i % 5 ? 1 : 2, 1)
        }
    }
    for (let i = 0; i < 30; i++) {
        const sx = (i * 97 + 51) % 252 + 2
        const sy = (i * 53 + 7) % 104 + 4
        const ph = (tick + i * 37) % 120
        if (ph < 84) {
            ctx.fillStyle = ph < 40 ? '#e8ecff' : '#a8b0d8'
            ctx.fillRect(sx, sy, 1, 1)
            if (i % 6 === 0) {
                ctx.fillRect(sx - 1, sy, 1, 1)
                ctx.fillRect(sx + 1, sy, 1, 1)
                ctx.fillRect(sx, sy - 1, 1, 1)
                ctx.fillRect(sx, sy + 1, 1, 1)
            }
        }
    }

    // the moon, with its two craters and a breath of glow — three halo rings
    // under the breath (#7672) so the moon owns the upper frame instead of
    // floating alone in the gradient.
    ctx.globalAlpha = 0.03
    disc(ctx, 196, 30, 27, '#e8e4c8')
    ctx.globalAlpha = 0.05
    disc(ctx, 196, 30, 20, '#e8e4c8')
    ctx.globalAlpha = 0.08
    disc(ctx, 196, 30, 15, '#e8e4c8')
    ctx.globalAlpha = 1
    disc(ctx, 196, 30, 10, '#e8e4c8')
    ctx.fillStyle = '#c8c4a8'
    ctx.fillRect(192, 26, 3, 3)
    ctx.fillRect(198, 33, 2, 2)

    // the far mountains — parallax 0.06, the depth past the indigo band
    // (#7753 item 1): pixel peaks one step darker and bluer than the ridge,
    // with a moon-side rim, so the horizon reads sky → mountains → ridge →
    // castle → rampart in five depths and the skyline changes as the camera
    // travels instead of holding one flat band.
    const mtnX = (wx) => Math.round(wx - camX * 0.06)
    for (let i = 0; i < 48; i++) {
        const mx = mtnX(i * 19 - 24)
        if (mx < -32 || mx > W + 32) continue
        const mh = 12 + Math.round(h1(i * 977 + 13) * 22) + (h1(i * 331 + 71) < 0.35 ? 7 : 0)
        // #10332 — the horizon depths were within 3-11 RGB steps of the sky
        // gradient, so at play scale sky → mountains → ridge → castle collapsed
        // into one void. Every body now sits >= ~14 steps under the sky at its
        // own height and every rim >= ~17 over it: the five depths read again.
        ctx.fillStyle = '#0e0c22'
        ctx.fillRect(mx, 172 - mh, 24, mh)
        ctx.fillStyle = '#2c2854'
        ctx.fillRect(mx, 172 - mh, 24, 1)
        ctx.fillRect(mx + 23, 172 - mh, 1, Math.min(mh, 7))
    }

    // the far ridge — parallax 0.12 (#7672): pixel hills one step darker than
    // the castle, with a 1px moon-side rim. The horizon the empty sky ends at,
    // so the frame reads sky → ridge → castle → rampart in four depths.
    const ridgeX = (wx) => Math.round(wx - camX * 0.12)
    for (let i = 0; i < 72; i++) {
        const h = 8 + ((i * 37) % 7) + (((i * 13) % 11) > 6 ? 5 : 0)
        const rx = ridgeX(i * 16 - 32)
        if (rx < -20 || rx > W + 20) continue
        ctx.fillStyle = '#120f2c'
        ctx.fillRect(rx, 168 - h, 16, h + 4)
        ctx.fillStyle = '#2e2a56'
        ctx.fillRect(rx, 168 - h, 16, 1)
        ctx.fillRect(rx + 15, 168 - h, 1, h)
    }

    // the far castle — parallax 0.25, one lit window per tower. Bodies carry a
    // moon-side rim (#7672) so the midground is lit, not pasted.
    const halfX = (wx) => Math.round(wx - camX * 0.25)
    ctx.fillStyle = '#101028'
    ctx.fillRect(0, 172, W, 18)
    for (let i = 0; i < 6; i++) {
        const tx = halfX(i * 150 + 30)
        if (tx < -80 || tx > W + 40) continue
        // #7753 item 1 — the castle's silhouette jobs: some towers are dead
        // stumps (jagged top, no lit window — a dead tower stays dark), and
        // every base wears a rubble apron of its own fallen motto.
        const broken = h1(i * 613 + 7) < 0.34
        ctx.fillStyle = '#101026'
        if (broken) {
            const cut = 4 + Math.floor(h1(i * 389 + 3) * 8)
            ctx.fillRect(tx, 148 + cut, 26, 42 - cut)
            ctx.fillRect(tx, 148 + cut - 3, 6, 3)
            ctx.fillRect(tx + 18, 148 + cut - 5, 8, 5)
            ctx.fillStyle = '#26264e'
            ctx.fillRect(tx, 148 + cut, 26, 1)
            ctx.fillRect(tx + 25, 148 + cut, 1, 42 - cut)
        } else {
            ctx.fillRect(tx, 148, 26, 42)
            for (let c = 0; c < 4; c++) ctx.fillRect(tx + c * 7, 144, 4, 4)
            ctx.fillRect(tx + 11, 136, 4, 8)
            ctx.fillStyle = '#26264e'
            ctx.fillRect(tx, 148, 26, 1)
            ctx.fillRect(tx + 25, 148, 1, 42)
            ctx.fillRect(tx + 14, 136, 1, 8)
            if (((tick >> 4) + i) % 7 !== 0) {
                ctx.globalAlpha = 0.85
                ctx.fillStyle = '#f8d048'
                ctx.fillRect(tx + 11, 158, 3, 4)
                ctx.globalAlpha = 1
            }
        }
        ctx.fillStyle = '#1a1a3a'
        for (let r2 = 0; r2 < 5; r2++) {
            const rx = tx - 6 + Math.floor(h1(i * 151 + r2 * 41) * 40)
            ctx.fillRect(rx, 189 - (r2 % 2), 2 + (r2 % 2), 2)
        }
    }
    // a collapsed arch span between two towers — silhouette rubble on the
    // horizon, one step darker than the towers it links
    for (let i = 0; i < 5; i++) {
        if (h1(i * 771 + 29) >= 0.3) continue
        const ax = halfX(i * 150 + 96)
        if (ax < -60 || ax > W + 60) continue
        ctx.fillStyle = '#0e0e24'
        ctx.fillRect(ax, 160, 4, 12)
        ctx.fillRect(ax + 32, 164, 4, 8)
        ctx.fillRect(ax + 4, 158, 8, 3)
        ctx.fillRect(ax + 14, 160, 6, 3)
        ctx.fillRect(ax + 22, 163, 8, 3)
    }
    } // the night keeps its sky outside the crypt

    const x0 = camX - 8
    const x1 = camX + W + 8

    if (crypt) {
        paintCryptFace(ctx, x0, x1, camX)
    } else {
    // the wall face below the walkway — staggered blocks, mortar lines, and
    // the rampart's shape language (#7753 item 1): each section's courses
    // carry their own history — seams on their own grid, repair patches of
    // newer stone in the maintained west, cracks, damp streaks, arrow slits,
    // buttress pilasters and rubble spolia in the crumbling east — so the
    // yard changes shape as the march travels.
    ctx.fillStyle = '#3a4252'
    ctx.fillRect(x0 - camX, CFG.GROUND_Y + 2, x1 - x0, H - CFG.GROUND_Y - 2)
    let rowI = 0
    for (let wy = CFG.GROUND_Y + 4; wy < H - 16; wy += 6, rowI++) {
        ctx.fillStyle = '#2a3040'
        ctx.fillRect(x0 - camX, wy, x1 - x0, 1)
        ctx.fillStyle = '#333b4c'
        for (let sx = Math.floor(x0 / SEC_W) * SEC_W; sx < x1; sx += SEC_W) {
            const sec = secAt(sx)
            const off = (rowI + sec.phase) % 2 ? sec.seam >> 1 : 0
            for (let wx = Math.floor(Math.max(sx, x0) / sec.seam) * sec.seam + off; wx < Math.min(sx + SEC_W, x1); wx += sec.seam) {
                ctx.fillRect(wx - camX, wy, 1, 6)
            }
        }
    }

    // the section's history on the face: a structural joint between wall
    // segments, a buttress pilaster, the repair patch, hairline cracks from
    // the cap, damp streaks, an arrow slit, and the spolia of the outer
    // works built into the courses — east-weighted, all deterministic ink.
    for (let sx = Math.floor(x0 / SEC_W) * SEC_W; sx < x1; sx += SEC_W) {
        const sec = secAt(sx)
        const jx = sx - camX
        if (jx > -4 && jx < W + 4) {
            ctx.fillStyle = '#2a3040'
            ctx.fillRect(jx, CFG.GROUND_Y + 2, 1, H - CFG.GROUND_Y - 2)
        }
        if (sx + SEC_W < x0 || sx > x1) continue
        if (sec.buttress) {
            const bx = sx + sec.buttressX - camX
            if (bx > -8 && bx < W + 8) {
                ctx.fillStyle = '#424b5d'
                ctx.fillRect(bx, CFG.GROUND_Y + 2, 5, H - CFG.GROUND_Y - 2)
                ctx.fillStyle = '#4e5769'
                ctx.fillRect(bx, CFG.GROUND_Y + 2, 1, H - CFG.GROUND_Y - 2)
                ctx.fillStyle = '#353d4f'
                ctx.fillRect(bx + 4, CFG.GROUND_Y + 2, 1, H - CFG.GROUND_Y - 2)
            }
        }
        if (sec.patch) {
            const px = sx + sec.patchX - camX
            const pw = 16 + Math.floor(h1(sx * 3 + 1) * 12)
            if (px > -pw && px < W + pw) {
                // masonry repair, not a slab: one step off the face stone,
                // its own seam inside, mortar above and below
                ctx.fillStyle = '#414a5b'
                ctx.fillRect(px, CFG.GROUND_Y + 4, pw, 8)
                ctx.fillStyle = '#4d5668'
                ctx.fillRect(px, CFG.GROUND_Y + 4, pw, 1)
                ctx.fillStyle = '#333b4c'
                ctx.fillRect(px + (pw >> 1), CFG.GROUND_Y + 5, 1, 7)
                ctx.fillStyle = '#2a3040'
                ctx.fillRect(px, CFG.GROUND_Y + 11, pw, 1)
            }
        }
        for (let c = 0; c < sec.cracks; c++) {
            const cx = sx + ((sec.crackX + c * 37) % 112) - camX
            if (cx < -4 || cx > W + 4) continue
            ctx.fillStyle = '#232938'
            let cy = CFG.GROUND_Y + 3
            let j = 0
            for (let d = 0; d < 4 + (c % 3); d++) {
                ctx.fillRect(cx + j, cy, 1, 1)
                cy++
                if (h1(sx * 7 + c * 13 + d) < 0.5) j++
            }
        }
        if (sec.damp) {
            for (let d = 0; d < 3; d++) {
                const dx = sx + Math.floor(h1(sx * 11 + d * 53) * 118) - camX
                if (dx < -2 || dx > W + 2) continue
                ctx.fillStyle = '#313949'
                ctx.fillRect(dx, CFG.GROUND_Y + 3, 1, 6 + Math.floor(h1(sx * 17 + d) * 8))
            }
        }
        if (sec.slit) {
            const lx = sx + sec.slitX - camX
            if (lx > -2 && lx < W + 2) {
                ctx.fillStyle = '#141a26'
                ctx.fillRect(lx, CFG.GROUND_Y + 8, 1, 5)
                ctx.fillStyle = '#4e5769'
                ctx.fillRect(lx - 1, CFG.GROUND_Y + 7, 3, 1)
            }
        }
        for (let i = 0; i < sec.spolia; i++) {
            const rx = sx + Math.floor(h1(sx * 31 + i * 7) * 122) - camX
            const ry = CFG.GROUND_Y + 4 + Math.floor(h1(sx * 19 + i * 23) * 16)
            if (rx < -4 || rx > W + 4) continue
            ctx.fillStyle = ['#4c5164', '#565b6e', '#3f4557'][i % 3]
            ctx.fillRect(rx, ry, 2 + (i % 2), 2)
        }
    }
    } // the rampart keeps its face outside the crypt

    // the walkway cap, per ground segment — slabs with grain, and the cap's
    // own wear (#7753 item 1): slab seams follow the section's grid, and the
    // east end's cap is chipped where the march has worn it — 1 px of worn
    // stone at the top highlight, never a gap in the silhouette.
    // the cap's palette — moon-grey stone on the rampart, sunken earth-stone
    // in the crypt (slice 32): the same slabs, the same wear law, one ground
    const capTop = crypt ? '#8a8270' : '#a8b0c0'
    const capSeamC = crypt ? '#544d3e' : '#687080'
    const capUnder = crypt ? '#3a342a' : '#485060'
    const capGrain = crypt ? '#6e6754' : '#8890a0'
    const capChip = crypt ? '#5f5847' : '#788090'
    for (const g of STAGE.ground) {
        const gx0 = Math.max(g.x0, x0)
        const gx1 = Math.min(g.x1, x1)
        if (gx1 <= gx0) continue
        const sx0 = gx0 - camX
        ctx.fillStyle = capTop
        ctx.fillRect(sx0, CFG.GROUND_Y, gx1 - gx0, 2)
        ctx.fillStyle = capSeamC
        for (let sx = Math.floor(gx0 / SEC_W) * SEC_W; sx < gx1; sx += SEC_W) {
            const seam = secAt(sx).capSeam
            for (let wx = Math.floor(Math.max(sx, gx0) / seam) * seam; wx < Math.min(sx + SEC_W, gx1); wx += seam) {
                ctx.fillRect(wx - camX, CFG.GROUND_Y, 1, 2)
            }
        }
        ctx.fillStyle = capUnder
        ctx.fillRect(sx0, CFG.GROUND_Y + 2, gx1 - gx0, 1)
        ctx.fillStyle = capGrain
        for (let wx = Math.ceil(gx0 / 7) * 7; wx < gx1; wx += 7) {
            if ((wx * 31) % 13 < 2) ctx.fillRect(wx - camX, CFG.GROUND_Y + 1, 1, 1)
        }
        for (let sx = Math.floor(gx0 / SEC_W) * SEC_W; sx < gx1; sx += SEC_W) {
            const sec = secAt(sx)
            for (let c = 0; c < sec.chips; c++) {
                const cx = sx + Math.floor(h1(sx * 13 + c * 29) * 122)
                if (cx < gx0 || cx >= gx1) continue
                ctx.fillStyle = capChip
                ctx.fillRect(cx - camX, CFG.GROUND_Y, 2, 1)
            }
        }
    }
    // the crypt's cap carries its own settle: three authored cracks where the
    // fall cracked the slab — ink in the highlight, never a gap (slice 32)
    if (crypt) {
        for (const cxw of [812, 894, 968]) {
            let ccx = cxw - camX
            let ccy = CFG.GROUND_Y
            if (ccx < -4 || ccx > W + 4) continue
            ctx.fillStyle = '#211c15'
            for (let d = 0; d < 2; d++) {
                ctx.fillRect(ccx, ccy, 1, 1)
                ccx += d % 2 ? 1 : -1
                ccy += 1
            }
        }
    }

    // low mist over the walkway — two drifting dash bands at a breath of
    // alpha (#7672): the ground breathing into the night, and the night
    // reaching down to it. Screen-space drift, 1px ink, no gradients. In the
    // crypt the same bands read as dust in the torch-light (slice 32).
    const drift = (tick >> 2) % 64
    ctx.globalAlpha = 0.06
    ctx.fillStyle = crypt ? '#9a8f78' : '#a8b0d8'
    for (let i = 0; i < 26; i++) {
        const mx = (((i * 41 + 7 - drift) % 268) + 268) % 268 - 6
        ctx.fillRect(mx, CFG.GROUND_Y - 5 - ((i * 17) % 6), 3 + (i % 3), 1)
    }
    ctx.globalAlpha = 0.04
    for (let i = 0; i < 18; i++) {
        const mx = (((i * 59 + 23 - (drift >> 1)) % 268) + 268) % 268 - 6
        ctx.fillRect(mx, CFG.GROUND_Y - 12 - ((i * 23) % 8), 2 + (i % 2), 1)
    }
    ctx.globalAlpha = 1

    // the pits — a dark shaft through the wall, spikes at its bottom
    for (const p of STAGE.pits) {
        const px0 = Math.max(p.x0, x0)
        const px1 = Math.min(p.x1, x1)
        if (px1 <= px0) continue
        const sx0 = px0 - camX
        ctx.fillStyle = '#05050f'
        ctx.fillRect(sx0, CFG.GROUND_Y, px1 - px0, H - CFG.GROUND_Y)
        ctx.fillStyle = '#1a2030'
        ctx.fillRect(sx0, CFG.GROUND_Y, 1, H - CFG.GROUND_Y)
        ctx.fillRect(px1 - camX - 1, CFG.GROUND_Y, 1, H - CFG.GROUND_Y)
        for (let wx = px0 + 2; wx < px1 - 4; wx += 7) {
            const sx = wx - camX
            ctx.fillStyle = '#78808f'
            ctx.fillRect(sx + 2, 198, 2, 2)
            ctx.fillRect(sx + 1, 200, 4, 2)
            ctx.fillRect(sx, 202, 6, 3)
            ctx.fillStyle = '#98a0b0'
            ctx.fillRect(sx + 2, 198, 1, 1)
        }
    }

    // the platforms — stone ledges on brackets
    for (const p of STAGE.platforms) {
        if (p.x + p.w < x0 || p.x > x1) continue
        const sx = p.x - camX
        ctx.fillStyle = '#a8b0c0'
        ctx.fillRect(sx, p.y, p.w, 2)
        ctx.fillStyle = '#687080'
        ctx.fillRect(sx, p.y + 2, p.w, 4)
        ctx.fillStyle = '#2a3040'
        for (let wx = p.x + 8; wx < p.x + p.w; wx += 12) ctx.fillRect(wx - camX, p.y + 2, 1, 4)
        ctx.fillStyle = '#485060'
        ctx.fillRect(sx, p.y + 6, p.w, 1)
        ctx.fillRect(sx + 3, p.y + 7, 3, 4)
        ctx.fillRect(sx + p.w - 6, p.y + 7, 3, 4)
    }

    // the hidden secrets (slice 19): masonry niches rising from their
    // platforms — sealed until the knight's body finds them. They ride BEHIND
    // the cast (the knight and the watches pass in front), and broken, the
    // open alcove stays: the stage's truth made visible.
    for (const s of gs.secrets) {
        if (s.x < x0 - 16 || s.x > x1 + 16) continue
        paintSecret(ctx, s, camX, tick)
    }

    // the gate that ends the act — slice 5: in the yard it is SEALED behind
    // the knight (the portcullis is down), and the yard's far wall closes
    // the arena beyond the colossus. Slice 32: in the crypt the seal reads
    // as what fell — a lintel slab down across the door.
    paintGate(ctx, CFG.EXIT_X - camX, tick, gs.phase === 'boss', crypt)
    paintGate(ctx, CFG.STAGE_W - 8 - camX, tick, true, crypt)

    // the yard's dressing — the keeper's yard remembers every fight it has
    // ended (old bones stuck in the walkway, slice 5); the crypt's corners
    // hold the bones it was given, and the column drum the fall brought down
    // (slice 32 — low profile, the fight reads over it)
    if (crypt) {
        for (const bx of [778, 1014]) {
            const sx = bx - camX
            if (sx < -14 || sx > W + 14) continue
            // the heap: three bones stacked at the wall's foot
            ctx.fillStyle = '#b0a890'
            ctx.fillRect(sx - 4, CFG.GROUND_Y - 3, 7, 2)
            ctx.fillRect(sx + 1, CFG.GROUND_Y - 6, 6, 2)
            ctx.fillStyle = '#e8e0d0'
            ctx.fillRect(sx - 5, CFG.GROUND_Y - 4, 3, 3)
            ctx.fillRect(sx + 6, CFG.GROUND_Y - 7, 3, 3)
            ctx.fillStyle = '#8f8870'
            ctx.fillRect(sx - 1, CFG.GROUND_Y - 1, 5, 1)
        }
        // the fallen column drum — a cylinder on its side, cracked once
        const dx = 936 - camX
        if (dx > -12 && dx < W + 12) {
            ctx.fillStyle = '#4a4335'
            ctx.fillRect(dx - 6, CFG.GROUND_Y - 5, 12, 5)
            ctx.fillStyle = '#5c5546'
            ctx.fillRect(dx - 6, CFG.GROUND_Y - 5, 12, 1)
            ctx.fillStyle = '#37312a'
            ctx.fillRect(dx - 6, CFG.GROUND_Y - 1, 12, 1)
            ctx.fillRect(dx - 1, CFG.GROUND_Y - 5, 1, 5)
            ctx.fillStyle = '#241f18'
            ctx.fillRect(dx + 3, CFG.GROUND_Y - 4, 1, 3)
        }
    } else {
        for (const bx of [792, 856, 1002]) {
            const sx = bx - camX
            if (sx < -12 || sx > W + 12) continue
            ctx.save()
            ctx.translate(sx, CFG.GROUND_Y)
            ctx.rotate((((bx * 7) % 5) - 2) * 0.22)
            ctx.fillStyle = '#b0a890'
            ctx.fillRect(-1, -9, 2, 9)
            ctx.fillStyle = '#e8e0d0'
            ctx.fillRect(-2, -11, 4, 3)
            ctx.restore()
            ctx.fillStyle = '#e8e0d0'
            ctx.fillRect(sx + 4, CFG.GROUND_Y - 2, 6, 2)
            ctx.fillStyle = '#b0a890'
            ctx.fillRect(sx + 3, CFG.GROUND_Y - 3, 2, 1)
            ctx.fillRect(sx + 9, CFG.GROUND_Y - 3, 2, 1)
        }
    }

    // wall torches on the face — every ~200px, flickering on the tick clock
    for (const tx of [96, 232, 432, 656]) {
        const sx = tx - camX
        if (sx < -8 || sx > W + 8) continue
        wallTorch(ctx, sx, 198, tick + tx)
    }

    // the crypt's own lights (slice 32): torches where the rampart had none
    // east of the gate, and the light pools they cast — down here the torch
    // is the only warm light there is, so it says so
    if (crypt) {
        for (const tx of [812, 908, 996]) {
            const sx = tx - camX
            if (sx < -20 || sx > W + 20) continue
            ctx.globalAlpha = 0.05
            disc(ctx, sx, 200, 15, '#f8d048')
            ctx.globalAlpha = 1
            wallTorch(ctx, sx, 198, tick + tx)
        }
        // the knight's own torch pools the walkway warm around him
        if (!gs.k.dead) {
            ctx.globalAlpha = 0.08
            disc(ctx, Math.round(gs.k.x - camX), CFG.GROUND_Y - 4, 26, '#f8d048')
            ctx.globalAlpha = 1
        }
    }

    // the rampart answers the crypt's law (#13224 rung 7): the knight's own
    // torch pools the walkway warm around him up here too — the warm source
    // travels with the hero, breathing on the same tick clock as the wall
    // flames, so the most-lit actor on the wall is the one the player drives
    if (!crypt && !gs.k.dead) {
        const kf = (tick >> 2) % 3
        const kx = Math.round(gs.k.x - camX)
        // the hot core at his feet: the torch is WITH him, so the pool starts
        // warm the way the wall flames' pools do (#9285) — a single low-alpha
        // gold disc over cold stone reads as a grey wash, not as light
        ctx.globalAlpha = 0.1 + (kf === 1 ? 0.03 : 0)
        disc(ctx, kx, CFG.GROUND_Y - 2, 9, '#f08020')
        ctx.globalAlpha = 0.07 + (kf === 2 ? 0.02 : 0)
        disc(ctx, kx, CFG.GROUND_Y - 4, 20, '#f8d048')
        ctx.globalAlpha = 1
    }

    // the warning bells — the stage's item surface (slice 2): struck by the
    // torch, they drop the gift
    for (const b of gs.bells) {
        if (!b.alive) continue
        if (b.x < x0 - 24 || b.x > x1 + 24) continue
        paintBell(ctx, b, camX, tick)
    }

    // the clay pots (polish pass): the walkway's second item surface — the
    // knight's body breaks them; cool clay under the moon, never a warm light
    for (const p of gs.pots) {
        if (!p.alive) continue
        if (p.x < x0 - 16 || p.x > x1 + 16) continue
        paintPot(ctx, p, camX, tick)
    }

    // the dropped gifts — falling or settled, they glow until taken
    for (const ic of gs.icons) paintIcon(ctx, ic, camX, tick)

    // the cast
    for (const s of gs.spikers) {
        if (!s.alive) {
            // scout round 2 (#12051): the corpse waits for the soul — a dark
            // wedge on the stone and one pale helm dot, darker than the night,
            // so the rise reads as an answer and not a repaint. The sky's dead
            // leave no corpse (the wind keeps them): their soulrise still lands.
            if (s.reviveT > 0 && s.kind !== 'shrike' && s.kind !== 'hunter' &&
                s.x > x0 - 16 && s.x < x1 + 16) {
                const cx = Math.round(s.deadX - camX)
                const cy = (s.deadY ?? CFG.GROUND_Y - 6) + 6
                ctx.fillStyle = '#1c2230'
                ctx.fillRect(cx - 5, cy - 3, 10, 3)
                ctx.fillRect(cx - 3, cy - 5, 6, 2)
                // the moon's answer on the dead (#12109): the body stays darker
                // than the night, but its top faces catch the cold source — a
                // 1 px moon-grey rim on the wedge's crown and shoulders (the cap
                // already carries this seam grey as moonlight), and the helm dot
                // lifted to the soul's own pale, the wisp colour the rise arrives
                // in. The promise is then perceptible at play scale AND at phone
                // scale, and the risen sentry still reads as an answer: its living
                // ink (paintLeaper/paintSpiker) is nothing like this wedge.
                ctx.fillStyle = '#687080'
                ctx.fillRect(cx - 3, cy - 5, 6, 1)
                ctx.fillRect(cx - 5, cy - 3, 2, 1)
                ctx.fillRect(cx + 3, cy - 3, 2, 1)
                ctx.fillStyle = '#a8c8e0'
                ctx.fillRect(cx - 1, cy - 5, 2, 2)
            }
            continue
        }
        if (s.x < x0 - 16 || s.x > x1 + 16) continue
        if (s.kind === 'leaper') paintLeaper(ctx, s, camX)
        else if (s.kind === 'shrike') paintShrike(ctx, s, camX)
        else if (s.kind === 'hunter') paintHunter(ctx, s, camX)
        else paintSpiker(ctx, s, camX)
    }
    // the holy light rides BEHIND the knight (slice 2) — and it blinks out in
    // the last second, the classic tell that the gift is about to end
    if (gs.power.invT > 0 && !gs.k.dead && !(gs.power.invT < 60 && (gs.power.invT >> 2) % 2 === 1)) {
        ctx.globalAlpha = 0.16 + 0.06 * Math.sin(tick * 0.25)
        disc(ctx, Math.round(gs.k.x - camX), Math.round(gs.k.y) - 10, 16, '#f8d048')
        ctx.globalAlpha = 1
        for (let i = 0; i < 3; i++) {
            const a = tick * 0.11 + (i * Math.PI * 2) / 3
            ctx.fillStyle = '#f8f8b0'
            ctx.fillRect(Math.round(gs.k.x - camX + Math.cos(a) * 14), Math.round(gs.k.y - 10 + Math.sin(a) * 10), 2, 2)
        }
    }
    // the colossus (slice 5) — it rides BEHIND the knight: the knight fights
    // in front of it, the way every fair fight is staged
    if (gs.phase === 'boss') paintKeeper(ctx, gs, camX, tick)
    paintKnight(ctx, gs.k, tick, camX)
    // the shield bubble rides OVER the knight — a ring that says the next hit
    // is somebody else's
    if (gs.power.shield && !gs.k.dead) {
        ctx.globalAlpha = 0.5 + 0.2 * Math.sin(tick * 0.18)
        ringOutline(ctx, Math.round(gs.k.x - camX), Math.round(gs.k.y) - 10, 15, '#a8d8f8')
        ctx.globalAlpha = 1
    }
    if (gs.torch) paintTorch(ctx, gs.torch, camX)
    // the fan's extra torches (slice 2) — same spin, same flame
    for (const f of gs.fan) paintTorch(ctx, f, camX)
    // the volley (slice 5) — in flight, over everything
    for (const b of gs.bones) paintBone(ctx, b, camX)
}

// Slice 32: the crypt under the rampart (#8306 item 1) — the husk's arena.
// The night stops at the vault: earth and broken stone above, the one rib
// that held, chains that sway a breath on the tick clock (one of them
// broken — the crypt does not hold everything), a thread of moon through
// the collapse's eye, and vault water finding the floor. The earth gradient
// keeps the sky band's one gradient slot; every mark is fillRect ink or a
// pixel disc, hashed — no RNG anywhere, and the landmarks ride the world
// (camX) like the architecture they are.
function paintCryptSky(ctx, tick, camX) {
    const earth = ctx.createLinearGradient(0, 0, 0, H)
    earth.addColorStop(0, '#0a0812')
    earth.addColorStop(0.5, '#131019')
    earth.addColorStop(1, '#1d1721')
    ctx.fillStyle = earth
    ctx.fillRect(0, 0, W, H)

    // the strata — the earth's own courses, broken up, one step at a time
    for (let i = 0; i < 5; i++) {
        const sy = 16 + i * 27
        ctx.fillStyle = i % 2 ? '#100d17' : '#161220'
        for (let sx = 0; sx < W; sx += 3) {
            if (h1(sx * 13 + i * 71) < 0.22) continue
            ctx.fillRect(sx, sy + Math.floor(h1(sx * 7 + i) * 3), 3, 1)
        }
    }

    // the collapsed ceiling — teeth of broken stone along the top, fracture
    // rims, and hanging shards; the earth is overhead everywhere, hashed
    for (let sx = 0; sx < W; sx += 4) {
        const th = 5 + Math.floor(h1(sx * 31 + 5) * 13)
        ctx.fillStyle = '#0e0b14'
        ctx.fillRect(sx, 0, 4, th)
        ctx.fillStyle = '#2e2738'
        ctx.fillRect(sx, th - 1, 4, 1)
        if (h1(sx * 17 + 3) < 0.28) {
            ctx.fillStyle = '#241d2e'
            ctx.fillRect(sx + 1, th, 2, 2 + Math.floor(h1(sx * 11) * 3))
        }
    }

    // the one rib of the vault still whole — a stepped arc of stone blocks
    // over the fight's middle ground (world-fixed: the duel stands under it)
    for (let i = 0; i <= 16; i++) {
        const a = (i / 16) * Math.PI
        const bx = Math.round(864 + Math.cos(a) * 52) - camX
        const by = Math.round(52 - Math.sin(a) * 38)
        if (bx < -6 || bx > W + 6) continue
        ctx.fillStyle = '#4a4234'
        ctx.fillRect(bx - 2, by, 6, 5)
        ctx.fillStyle = '#6b6250'
        ctx.fillRect(bx - 2, by, 6, 1)
    }

    // the chains — world-fixed, swaying more toward the hook; the third one
    // lost a link at two-thirds length
    let ci = 0
    for (const cxw of [782, 878, 962, 1018]) {
        const sway = Math.round(Math.sin(tick * 0.015 + ci * 2.1) * 2)
        const len = 58 + ((ci * 37) % 46)
        const gapAt = ci === 2 ? Math.floor((len * 0.6) / 4) : -1
        const bx = cxw - camX
        if (bx > -6 && bx < W + 6) {
            for (let li = 0; li * 4 < len; li++) {
                if (li === gapAt) continue
                const t = (li * 4) / len
                const lx = bx + Math.round(sway * t * t)
                ctx.fillStyle = li % 3 ? '#4a4438' : '#5f584a'
                ctx.fillRect(lx - 1, 12 + li * 4, 2, 3)
            }
            ctx.fillStyle = '#57503f'
            ctx.fillRect(bx + sway - 1, 12 + len, 3, 2)
        }
        ci++
    }

    // the thread of night — a crack in the vault at the collapse's eye: the
    // moon's cold answer to the torch, with motes drifting down through it
    const crackX = 934 - camX
    if (crackX > -20 && crackX < W + 20) {
        ctx.globalAlpha = 0.09
        disc(ctx, crackX, 22, 12, '#8890c0')
        ctx.globalAlpha = 1
        for (let d = 0; d < 10; d++) {
            ctx.fillStyle = d % 3 ? '#414a78' : '#565f92'
            ctx.fillRect(crackX - Math.floor(d * 0.8), 6 + d * 3, 2, 3)
        }
        for (let m = 0; m < 3; m++) {
            const my = 8 + ((tick * 0.35 + m * 17) % 40)
            ctx.fillStyle = '#8890c0'
            ctx.fillRect(crackX - 2 + ((m * 5) % 7), my, 1, 1)
        }
    }

    // the drips — vault water finding the floor, on the tick clock
    for (let i = 0; i < 2; i++) {
        const dxw = (i ? 990 : 806) - camX
        const p = (tick * 3 + i * 47) % 120
        if (p < 40 && dxw > -2 && dxw < W + 2) {
            ctx.fillStyle = '#5a6488'
            ctx.fillRect(dxw, 16 + Math.floor(p * 4.2), 1, 2)
        }
    }
}

// Slice 32: the crypt's face below the walkway — the rampart's masonry
// sunken: one step warmer and darker, the courses rougher, and the face's
// own history — a rubble foot of fallen stone, mineral damp one step greener
// than the rampart's, and the buried arches of the room this stone once
// held. Same section grid as the face it answers (secAt), so the crypt keeps
// the rampart's shape language under a different sky.
function paintCryptFace(ctx, x0, x1, camX) {
    ctx.fillStyle = '#332d27'
    ctx.fillRect(x0 - camX, CFG.GROUND_Y + 2, x1 - x0, H - CFG.GROUND_Y - 2)
    let rowI = 0
    for (let wy = CFG.GROUND_Y + 4; wy < H - 16; wy += 6, rowI++) {
        ctx.fillStyle = '#252019'
        ctx.fillRect(x0 - camX, wy, x1 - x0, 1)
        ctx.fillStyle = '#2c2620'
        for (let sx = Math.floor(x0 / SEC_W) * SEC_W; sx < x1; sx += SEC_W) {
            const sec = secAt(sx)
            const off = (rowI + sec.phase) % 2 ? sec.seam >> 1 : 0
            for (let wx = Math.floor(Math.max(sx, x0) / sec.seam) * sec.seam + off; wx < Math.min(sx + SEC_W, x1); wx += sec.seam) {
                ctx.fillRect(wx - camX, wy, 1, 6)
            }
        }
    }
    for (let sx = Math.floor(x0 / SEC_W) * SEC_W; sx < x1; sx += SEC_W) {
        // the rubble foot — the rampart above, fallen into the room below
        for (let i = 0; i < 5; i++) {
            const rx = sx + Math.floor(h1(sx * 41 + i * 13) * 120) - camX
            const ry = CFG.GROUND_Y + 3 + Math.floor(h1(sx * 23 + i * 7) * 10)
            if (rx < -4 || rx > W + 4) continue
            ctx.fillStyle = ['#3d362d', '#453e33', '#37312a'][i % 3]
            ctx.fillRect(rx, ry, 2 + (i % 3), 2)
        }
        // the mineral damp — cold streaks, one step greener than the rampart's
        if (h1(sx * 19 + 3) < 0.6) {
            for (let d = 0; d < 3; d++) {
                const dx = sx + Math.floor(h1(sx * 29 + d * 61) * 110) - camX
                if (dx < -2 || dx > W + 2) continue
                ctx.fillStyle = '#2b2c22'
                ctx.fillRect(dx, CFG.GROUND_Y + 3, 1, 7 + Math.floor(h1(sx * 37 + d) * 9))
            }
        }
        // a buried arch — the face remembers the room it once held
        if (h1(sx * 43 + 11) < 0.5) {
            const ax = sx + 30 - camX
            if (ax > -20 && ax < W + 20) {
                ctx.fillStyle = '#1d1913'
                ctx.fillRect(ax, CFG.GROUND_Y + 8, 18, H - CFG.GROUND_Y - 8)
                ctx.fillStyle = '#282219'
                ctx.fillRect(ax - 1, CFG.GROUND_Y + 7, 20, 1)
                ctx.fillRect(ax - 1, CFG.GROUND_Y + 8, 1, 6)
                ctx.fillRect(ax + 18, CFG.GROUND_Y + 8, 1, 6)
            }
        }
    }
}

// A pixel ring outline (an arc would antialias; this is a pixel title).
function ringOutline(ctx, cx, cy, r, col) {
    ctx.fillStyle = col
    const steps = r * 8
    for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2
        ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1)
    }
}

// The warning bell: a stone bracket rising from its platform, a cross-arm,
// and a bronze bell that never quite stills. A faint glint says "strike me" —
// the route in is a torch throw from the ledge below (or a jump-throw).
// Moonlit bronze (art pass #11609): the look page makes the torch flame the
// ONLY warm light on this rampart, so the bell's bronze is greyed to a cool
// moon-metal — the pot's precedent — and never self-glows. Sway and glint
// untouched; render-only.
function paintBell(ctx, b, camX, tick) {
    const sx = Math.round(b.x - camX)
    const topY = b.y                 // the bell hangs here
    const baseY = b.y + 28           // its platform (authored 28 px below)
    ctx.fillStyle = '#5a6270'
    ctx.fillRect(sx - 1, topY + 2, 2, baseY - topY - 2)
    ctx.fillStyle = '#485060'
    ctx.fillRect(sx - 1, topY + 2, 1, baseY - topY - 2)
    ctx.fillStyle = '#78808f'
    ctx.fillRect(sx - 5, topY + 1, 10, 2)
    // the bell — it sways on a 4-beat clock, the clapper a beat behind.
    // Moonlit bronze, not fire: dark band, cool body, one moon-side
    // highlight column — the pot's cool-metal language (law: torch-only-warm).
    const sway = [0, 1, 0, -1][(tick >> 4) % 4]
    const bx = sx + sway
    ctx.fillStyle = '#565448'
    ctx.fillRect(bx - 4, topY + 4, 8, 1)
    ctx.fillStyle = '#787060'
    ctx.fillRect(bx - 4, topY + 5, 8, 4)
    ctx.fillRect(bx - 3, topY + 9, 6, 1)
    ctx.fillStyle = '#a8a088'
    ctx.fillRect(bx - 3, topY + 5, 2, 4)
    ctx.fillStyle = '#384050'
    ctx.fillRect(bx - 1 + sway, topY + 10, 2, 2)
    // the glint — every 90 ticks a spark says "strike me"
    if ((tick + b.x * 3) % 90 < 16) {
        ctx.fillStyle = '#f8f8b0'
        ctx.fillRect(bx + 2, topY + 6, 2, 2)
    }
}

// The clay pot (polish pass): the walkway's second item surface, broken by
// the knight's body — never by the torch (law 1). Muted moonlit clay: the
// look page makes the torch flame the ONLY warm light on this rampart, so
// the pot stays cool greyed terracotta and never competes with it. The
// glint is the bell's own "break me" language, one step quieter.
function paintPot(ctx, p, camX, tick) {
    const sx = Math.round(p.x - camX)
    const baseY = Math.round(p.y)        // the walkway line — the pot stands on it
    const topY = baseY - CFG.POT_H       // 14 px up: rim, neck, belly, foot
    // the silhouette — rim lip, neck, belly, lower body, foot
    ctx.fillStyle = '#6e5f56'
    ctx.fillRect(sx - 4, topY, 8, 2)
    ctx.fillRect(sx - 2, topY + 2, 4, 2)
    ctx.fillRect(sx - 4, topY + 4, 8, 6)
    ctx.fillRect(sx - 3, topY + 10, 6, 3)
    ctx.fillRect(sx - 2, topY + 13, 4, 1)
    // moonlight from the west: one cool highlight column, one shadow column
    ctx.fillStyle = '#8d7f74'
    ctx.fillRect(sx - 4, topY + 4, 2, 6)
    ctx.fillRect(sx - 3, topY + 10, 1, 3)
    ctx.fillStyle = '#4a4038'
    ctx.fillRect(sx + 3, topY + 4, 1, 6)
    ctx.fillRect(sx + 2, topY + 10, 1, 3)
    // the potter's band — a cool ring across the belly, the one non-clay note
    ctx.fillStyle = '#576070'
    ctx.fillRect(sx - 4, topY + 6, 8, 1)
    // the glint — every 110 ticks a pale spark says "break me"
    if ((tick + p.x * 5) % 110 < 14) {
        ctx.fillStyle = '#c8d0e0'
        ctx.fillRect(sx - 2, topY + 3, 1, 1)
    }
}

// The hidden niche (slice 19): a masonry stele rising from its platform, an
// alcove sealed in mortar until the knight's body finds it. The look page
// keeps the torch the ONLY warm light on this rampart, so the sealed face is
// cool moonlit stone and the glint is the pot's "break me" language one step
// quieter — a longer clock, a dimmer spark. Broken, the alcove stands open:
// ink inside, two cool shard sparks on the sill (the cache is spent — the
// score already paid), rubble at the foot. It never warms, and it never
// refills: the stage keeps its truth.
function paintSecret(ctx, s, camX, tick) {
    const sx = Math.round(s.x - camX)
    const topY = Math.round(s.y)                    // the alcove's sill — the datum the contact law reads
    const plat = STAGE.platforms.find((p) => s.x >= p.x && s.x <= p.x + p.w)
    const baseY = plat ? plat.y : topY + 40        // the platform it rises from
    const panelTop = topY - 16                     // the stele's cap, above the opening
    // the stele — cool masonry: one highlight column, one shadow, mortar seams
    ctx.fillStyle = '#5a6270'
    ctx.fillRect(sx - 9, panelTop, 18, baseY - panelTop)
    ctx.fillStyle = '#78808f'
    ctx.fillRect(sx - 9, panelTop, 2, baseY - panelTop)
    ctx.fillStyle = '#485060'
    ctx.fillRect(sx + 7, panelTop, 2, baseY - panelTop)
    ctx.fillStyle = '#2a3040'
    ctx.fillRect(sx - 9, panelTop, 18, 1)          // the cap's mortar line
    ctx.fillRect(sx - 9, baseY - 1, 18, 1)
    ctx.fillRect(sx - 9, panelTop + 7, 18, 1)      // the courses
    ctx.fillRect(sx - 9, panelTop + 14, 18, 1)
    if (s.alive) {
        // sealed: the alcove reads as a darker mortar panel with its own seam
        // frame — findable only up close, and the hairline crack from the cap
        // is the tell that something sits behind the face
        ctx.fillStyle = '#3a4252'
        ctx.fillRect(sx - 5, topY - 11, 10, 11)
        ctx.fillStyle = '#2a3040'
        ctx.fillRect(sx - 5, topY - 11, 10, 1)     // the lintel seam
        ctx.fillRect(sx - 5, topY - 1, 10, 1)      // the sill seam
        ctx.fillRect(sx - 5, topY - 11, 1, 11)
        ctx.fillRect(sx + 4, topY - 11, 1, 11)
        ctx.fillRect(sx - 2, panelTop + 2, 1, 4)   // the hairline crack
        if ((tick + s.x * 5) % 130 < 10) {
            ctx.fillStyle = '#a8b4c8'
            ctx.fillRect(sx - 1, topY - 7, 1, 1)
        }
    } else {
        // open: ink inside the breach, the sill chipped, two cool shard sparks
        // where the cache sat, rubble at the foot — what fell stays
        ctx.fillStyle = '#1a2030'
        ctx.fillRect(sx - 5, topY - 11, 10, 11)
        ctx.fillStyle = '#0f1420'
        ctx.fillRect(sx - 4, topY - 10, 8, 9)
        ctx.fillStyle = '#2a3040'
        ctx.fillRect(sx - 5, topY - 11, 10, 1)
        ctx.fillStyle = '#576070'
        ctx.fillRect(sx - 6, topY, 12, 2)          // the chipped sill
        ctx.fillStyle = '#8898b8'
        ctx.fillRect(sx - 3, topY - 3, 2, 2)
        ctx.fillRect(sx + 1, topY - 2, 2, 2)
        if ((tick + s.x * 3) % 90 < 12) {
            ctx.fillStyle = '#c8d0e0'
            ctx.fillRect(sx - 3, topY - 3, 1, 1)
        }
        ctx.fillStyle = '#485060'
        ctx.fillRect(sx - 8, baseY - 2, 3, 2)
        ctx.fillRect(sx + 5, baseY - 2, 3, 2)
        ctx.fillStyle = '#3a4252'
        ctx.fillRect(sx + 2, baseY - 1, 2, 1)
    }
}

// The dropped gift: a breathing glow and one of three readable silhouettes —
// the fanned torches (spread), the shield, the holy cross. Once settled it
// hovers a pixel, so a gift is never mistaken for scenery.
function paintIcon(ctx, ic, camX, tick) {
    const sx = Math.round(ic.x - camX)
    const bob = ic.settled ? (tick >> 4) % 2 : 0
    const sy = Math.round(ic.y) - 6 - bob
    const pulse = 0.12 + 0.08 * Math.sin(tick * 0.2 + ic.x)
    if (ic.type === 'spread') {
        ctx.globalAlpha = pulse
        disc(ctx, sx, sy, 8, '#f08020')
        ctx.globalAlpha = 1
        ctx.fillStyle = '#8a5a2a'
        ctx.fillRect(sx - 1, sy + 1, 2, 4)
        ctx.fillStyle = '#f08020'
        ctx.fillRect(sx - 4, sy - 3, 2, 4)
        ctx.fillRect(sx - 1, sy - 5, 2, 5)
        ctx.fillRect(sx + 2, sy - 3, 2, 4)
        ctx.fillStyle = '#f8d040'
        ctx.fillRect(sx - 4, sy - 3, 2, 2)
        ctx.fillRect(sx - 1, sy - 5, 2, 2)
        ctx.fillRect(sx + 2, sy - 3, 2, 2)
    } else if (ic.type === 'shield') {
        ctx.globalAlpha = pulse
        disc(ctx, sx, sy, 8, '#88c0f8')
        ctx.globalAlpha = 1
        ctx.fillStyle = '#f8d048'
        ctx.fillRect(sx - 4, sy - 5, 8, 7)
        ctx.fillRect(sx - 3, sy + 2, 6, 2)
        ctx.fillRect(sx - 2, sy + 4, 4, 1)
        ctx.fillStyle = '#3858a8'
        ctx.fillRect(sx - 3, sy - 4, 6, 5)
        ctx.fillRect(sx - 2, sy + 1, 4, 2)
        ctx.fillStyle = '#e8f0f8'
        ctx.fillRect(sx - 1, sy - 3, 2, 2)
    } else {
        ctx.globalAlpha = pulse
        disc(ctx, sx, sy, 8, '#f8f8b0')
        ctx.globalAlpha = 1
        ctx.fillStyle = '#f8d048'
        ctx.fillRect(sx - 1, sy - 6, 3, 12)
        ctx.fillRect(sx - 4, sy - 3, 9, 3)
        ctx.fillStyle = '#f8f8b0'
        ctx.fillRect(sx - 1, sy - 6, 1, 12)
        ctx.fillRect(sx - 4, sy - 3, 9, 1)
    }
    // #8531 item 2 — the settle glint: a settled gift rests against the wall's
    // own stone (the niche's stele stands right behind it, the platform edge a
    // few px past the glow), so a settled icon earns one specular twinkle every
    // 96 ticks — a pale four-point star over the sprite with the gift's hue at
    // the tips, the arcade's "something is here" shine. Purely paint: no
    // physics, no geometry, the off-march proof (§39.4) never sees it. The
    // per-x phase keeps the three niches from twinkling in unison.
    if (ic.settled) {
        const ph = (tick + Math.round(ic.x * 7)) % 96
        if (ph < 16) {
            const hue = ic.type === 'spread' ? '#f08020' : ic.type === 'shield' ? '#a8d8f8' : '#f8f8b0'
            const a = Math.sin((ph / 16) * Math.PI)
            ctx.globalAlpha = a
            ctx.fillStyle = '#f8f8f0'
            ctx.fillRect(sx, sy - 7, 1, 14)
            ctx.fillRect(sx - 7, sy, 14, 1)
            ctx.fillRect(sx - 1, sy - 1, 2, 2)
            ctx.globalAlpha = a * 0.6
            ctx.fillStyle = hue
            ctx.fillRect(sx - 4, sy - 4, 1, 1)
            ctx.fillRect(sx + 3, sy - 4, 1, 1)
            ctx.fillRect(sx - 4, sy + 3, 1, 1)
            ctx.fillRect(sx + 3, sy + 3, 1, 1)
            ctx.globalAlpha = 1
        }
    }
}

function wallTorch(ctx, x, y, phase) {
    // The warm half of the palette says so wherever the flame burns (#9285):
    // a quantized halo on the flame and a low pool on the stone around it,
    // breathing with the flicker — the rampart finally answers the moon.
    // The crypt's slice-32 pools stack on this; that stacking is the point.
    const f = (phase >> 2) % 3
    ctx.globalAlpha = 0.1 + (f === 1 ? 0.03 : 0)
    disc(ctx, x, y + 1, 6, '#f08020')
    ctx.globalAlpha = 0.05 + (f === 2 ? 0.02 : 0)
    disc(ctx, x, y + 5, 13, '#f8d048')
    ctx.globalAlpha = 1
    ctx.fillStyle = '#404858'
    ctx.fillRect(x - 1, y + 4, 2, 4)
    ctx.fillStyle = '#f08020'
    ctx.fillRect(x - 2, y - 2 + (f === 1 ? 1 : 0), 4, 5)
    ctx.fillStyle = '#f8d040'
    ctx.fillRect(x - 1, y - 1, 2, 3)
    ctx.fillStyle = '#f8f8b0'
    ctx.fillRect(x - 1 + (f === 2 ? 1 : 0), y, 1, 1)
}

function paintGate(ctx, gx, tick, sealed = false, crypt = false) {
    if (gx < -40 || gx > W + 40) return
    // posts — moonlit stone on the rampart, sunken earth-stone in the crypt
    ctx.fillStyle = crypt ? '#5f584a' : '#78808f'
    ctx.fillRect(gx - 14, 150, 8, 40)
    ctx.fillRect(gx + 6, 150, 8, 40)
    ctx.fillStyle = crypt ? '#4a4438' : '#5a6270'
    for (let wy = 156; wy < 190; wy += 8) {
        ctx.fillRect(gx - 14, wy, 8, 1)
        ctx.fillRect(gx + 6, wy, 8, 1)
    }
    // lintel + cap
    ctx.fillStyle = crypt ? '#5f584a' : '#78808f'
    ctx.fillRect(gx - 16, 144, 32, 6)
    ctx.fillStyle = crypt ? '#6e6754' : '#8890a0'
    ctx.fillRect(gx - 18, 142, 36, 2)
    // the doorway
    ctx.fillStyle = crypt ? '#08060c' : '#0a0a18'
    ctx.fillRect(gx - 6, 150, 12, 40)
    // the banner — our crest: a gold chevron on red. The crypt remembers no
    // crest (slice 32): the fallen seal stands where the banner hung.
    if (!crypt) {
        ctx.fillStyle = '#a02830'
        ctx.fillRect(gx - 4, 160, 8, 16)
        ctx.fillStyle = '#f8d048'
        ctx.fillRect(gx - 2, 164, 4, 2)
        ctx.fillRect(gx - 1, 166, 2, 4)
    }
    // the portcullis — raised in peace; slice 5: DOWN when the act is sealed.
    // Slice 32: in the crypt the seal reads as what fell — a lintel slab down
    // across the doorway, rubble at its foot, the fracture across the slab.
    if (sealed && crypt) {
        ctx.fillStyle = '#453e33'
        ctx.fillRect(gx - 8, 152, 16, 38)
        ctx.fillStyle = '#57503f'
        ctx.fillRect(gx - 8, 152, 16, 2)
        ctx.fillStyle = '#37312a'
        ctx.fillRect(gx - 8, 152, 2, 38)
        ctx.fillStyle = '#241f18'
        let fy = 157
        for (let fx = gx - 5; fx < gx + 6; fx += 2) {
            ctx.fillRect(fx, fy, 2, 1)
            fy += 4
        }
        ctx.fillStyle = '#3d362d'
        ctx.fillRect(gx - 13, 186, 6, 4)
        ctx.fillRect(gx + 8, 184, 5, 6)
        ctx.fillStyle = '#4a4335'
        ctx.fillRect(gx - 4, 188, 8, 2)
    } else {
        ctx.fillStyle = '#404858'
        if (sealed) {
            for (let by = 151; by < 190; by += 5) ctx.fillRect(gx - 6, by, 12, 2)
            for (let bx = gx - 5; bx < gx + 6; bx += 3) ctx.fillRect(bx, 150, 1, 40)
        } else {
            ctx.fillRect(gx - 6, 150, 12, 2)
            for (let bx = gx - 5; bx < gx + 6; bx += 3) ctx.fillRect(bx, 152, 1, 5)
        }
    }
    // post torches
    wallTorch(ctx, gx - 18, 156, tick)
    wallTorch(ctx, gx + 16, 156, tick + 37)
}

// The spiker: an iron ball on stubby legs, six spikes, one red eye that
// faces its crawl. Two leg frames + a bob — it never stands still. Ground
// or ledge: it stands where its y says (law 4's watches pace the platforms,
// and the walk cycle keeps pace with the act's quickened march).
function paintSpiker(ctx, s, camX) {
    const sx = Math.round(s.x - camX)
    const sy = (s.y ?? CFG.GROUND_Y - 6) + 6
    const bob = (s.animT >> 3) % 2
    const cy = sy - 6 - bob
    // legs
    ctx.fillStyle = '#283040'
    const l1 = (s.animT >> 2) % 2
    ctx.fillRect(sx - 4, sy - 3 + l1, 2, 3 - l1)
    ctx.fillRect(sx + 2, sy - 3 + (1 - l1), 2, 3 - (1 - l1))
    // the ball
    disc(ctx, sx, cy, 5, '#505868')
    ctx.fillStyle = '#707888'
    ctx.fillRect(sx - 3, cy - 3, 2, 1)
    ctx.fillStyle = '#384050'
    ctx.fillRect(sx - 4, cy + 3, 8, 1)
    // spikes: top, both sides, both shoulders
    ctx.fillStyle = '#909aa8'
    ctx.fillRect(sx - 1, cy - 8, 2, 3)
    ctx.fillRect(sx - 8, cy - 1, 3, 2)
    ctx.fillRect(sx + 5, cy - 1, 3, 2)
    ctx.fillRect(sx - 6, cy - 6, 2, 2)
    ctx.fillRect(sx + 4, cy - 6, 2, 2)
    // the eye
    ctx.fillStyle = '#f04040'
    ctx.fillRect(sx + (s.dir > 0 ? 1 : -3), cy - 2, 2, 2)
}

// The leaper (slice 11): the third kind — a coiled bounder of cold steel.
// Where the needle is a ball that walks, the bound is a spring that waits:
// the coil sinks into the authored band and shivers in its last beats (the
// telegraph — the coil is a live grenade), the bound is an arrowhead riding
// its pure-solution arc with the spring legs trailing, and the landing beat
// is a squash: flat, splayed, eye DIMMED — the torch's window, drawn as the
// vulnerability it is. The shell runs bluer and darker than the needle's
// grey (the cold-steel family); the eye keeps the cast's threat red.
function paintLeaper(ctx, s, camX) {
    const sx = Math.round(s.x - camX)
    const sy = Math.round(s.y)
    const dir = s.dir > 0 ? 1 : -1
    const SHELL = '#3c4c64'   // cold steel — bluer, darker than the needle
    const PLATE = '#5c7088'   // the moon's glint on the top plate
    const SHADE = '#26313f'   // the underside, where the walkway shadows it
    const SPIKE = '#98a8bc'   // cold bright steel
    const SPRING = '#485870'  // the legs: coiled wire
    if (s.st === 'leap') {
        // the arrowhead: nose pitched along the arc, spikes streamed back
        const noseDy = s.vy < 0 ? -1 : 1
        ctx.fillStyle = SHELL
        ctx.fillRect(sx - 4, sy - 1, 9, 3)
        ctx.fillStyle = PLATE
        ctx.fillRect(sx - 2, sy - 2, 6, 1)
        ctx.fillStyle = SHADE
        ctx.fillRect(sx - 3, sy + 2, 7, 1)
        // the nose, pitched with the climb or the dive
        ctx.fillStyle = SPIKE
        ctx.fillRect(sx + (dir > 0 ? 5 : -8), sy + noseDy, 3, 2)
        ctx.fillRect(sx + (dir > 0 ? 8 : -9), sy + noseDy + (dir > 0 ? 0 : 1), 1, 1)
        // the streamed-back spikes (opposite the nose's pitch)
        ctx.fillRect(sx - dir * 6 - (dir > 0 ? 0 : 2), sy - noseDy, 3, 2)
        ctx.fillRect(sx - dir * 8 - (dir > 0 ? 0 : 1), sy - noseDy * 2, 2, 2)
        // the trailing spring — stretched behind, Zigzag taut
        ctx.fillStyle = SPRING
        ctx.fillRect(sx - dir * 2 - (dir > 0 ? 0 : 1), sy + 2, 2, 1)
        ctx.fillRect(sx - dir * 3 - (dir > 0 ? 0 : 1), sy + 3, 2, 1)
        ctx.fillRect(sx - dir * 2 - (dir > 0 ? 0 : 1), sy + 4, 2, 1)
        ctx.fillRect(sx - dir * 4 - (dir > 0 ? 0 : 1), sy + 5, 2, 1)
        ctx.fillRect(sx - dir * 3 - (dir > 0 ? 0 : 1), sy + 6, 2, 1)
        // the eye — the slit stays lit through the arc
        ctx.fillStyle = '#f04040'
        ctx.fillRect(sx + (dir > 0 ? 2 : -4), sy - 1, 2, 3)
        return
    }
    if (s.st === 'recover') {
        // the squash: flat and splayed on the authored end, eye dimmed —
        // the landing beat is the torch's window, and it shows
        const flash = s.stT < 4
        ctx.fillStyle = SHADE
        ctx.fillRect(sx - 7, sy + 5, 14, 1)
        ctx.fillStyle = SHELL
        ctx.fillRect(sx - 7, sy + 3, 14, 2)
        ctx.fillStyle = flash ? '#c8d8e8' : PLATE
        ctx.fillRect(sx - 5, sy + 2, 10, 1)
        // the crushed spikes — stubs, not blades
        ctx.fillStyle = SPIKE
        ctx.fillRect(sx - 5, sy + 1, 2, 1)
        ctx.fillRect(sx - 1, sy, 2, 2)
        ctx.fillRect(sx + 3, sy + 1, 2, 1)
        // the splayed spring legs, braced outward
        ctx.fillStyle = SPRING
        ctx.fillRect(sx - 8, sy + 5, 2, 2)
        ctx.fillRect(sx + 6, sy + 5, 2, 2)
        ctx.fillStyle = '#a03030'
        ctx.fillRect(sx + (dir > 0 ? 4 : -6), sy + 3, 2, 2)
        return
    }
    // the coil: sunk into the band, swept back, shivering as the launch nears
    const wind = s.stT >= CFG.LEAP_CROUCH - 10
    const shX = wind ? (s.stT % 2 ? 1 : -1) : 0
    ctx.fillStyle = SHADE
    ctx.fillRect(sx - 6 + shX, sy + 3, 12, 1)
    ctx.fillStyle = SHELL
    ctx.fillRect(sx - 6 + shX, sy + 1, 12, 2)
    ctx.fillStyle = PLATE
    ctx.fillRect(sx - 4 + shX, sy, 8, 1)
    // the hood, forward over the eye
    ctx.fillRect(sx + (dir > 0 ? 4 : -6) + shX, sy - 1, 2, 1)
    // the swept-back spikes, staggered down the back
    ctx.fillStyle = SPIKE
    ctx.fillRect(sx - dir * 2 - 1 + shX, sy - 2, 2, 2)
    ctx.fillRect(sx - dir * 5 - 1 + shX, sy - 1, 2, 2)
    ctx.fillRect(sx - dir * 7 - 1 + shX, sy, 2, 2)
    // the coiled springs — wire folded under the shell, feet on the walkway
    ctx.fillStyle = SPRING
    ctx.fillRect(sx - 4 + shX, sy + 4, 2, 1)
    ctx.fillRect(sx - 3 + shX, sy + 5, 2, 1)
    ctx.fillRect(sx - 4 + shX, sy + 6, 2, 1)
    ctx.fillRect(sx + 2 + shX, sy + 4, 2, 1)
    ctx.fillRect(sx + 3 + shX, sy + 5, 2, 1)
    ctx.fillRect(sx + 2 + shX, sy + 6, 2, 1)
    // the eye slit — it GLARES in the wind-up beats
    ctx.fillStyle = wind ? '#f88080' : '#f04040'
    ctx.fillRect(sx + (dir > 0 ? 3 : -5) + shX, sy + 1, 2, 3)
}

// The shrike (slice 17): the fourth kind — a bird of prey of dark iron
// wheeling in the crown band. Where the needle walks and the bound leaps,
// the shrike WHEELS: the hooded wedge rides the sim's pure wheel phase, the
// wings beat on the act's clock (animT rides the march — law 4's
// no-ice-skating), and the wake is cloth that obeys — the sash's language
// at bird scale. The shell runs darker than the bound's cold steel (the sky
// is farther from the moon); the moon's glint on the leading edge is the one
// highlight; the eye keeps the cast's threat red — family language; the
// silhouette and the shell carry the species.
function paintShrike(ctx, s, camX) {
    const sx = Math.round(s.x - camX)
    const sy = Math.round(s.y)
    const dir = s.dir > 0 ? 1 : -1
    const SHELL = '#2c3444'  // dark iron — the sky kind is farther from the moon
    const PLATE = '#4c5a70'  // the moon's glint on the leading edge
    const SHADE = '#1c2230'  // the underside against the indigo band
    const WING = '#38445a'   // the wing membrane, between shell and glint
    // the wing beat: two frames — upstroke (tips above, swept back) or
    // downstroke (tips below). The beat rides animT: the act's quickened
    // march quickens the wings too.
    const beat = (s.animT >> 2) % 2
    // the wake: two segments trailing, lagging on a slow sine — cloth that
    // obeys, drawn behind the body
    const w1 = Math.round(Math.sin(s.animT * 0.25) * 1.5)
    ctx.fillStyle = SHADE
    ctx.fillRect(sx - dir * 7 - (dir > 0 ? 1 : 0), sy + 2 + w1, 2, 1)
    ctx.fillRect(sx - dir * 10 - (dir > 0 ? 1 : 0), sy + 3 - w1, 2, 1)
    // the wings — angular ink swept back from the shoulder
    ctx.fillStyle = WING
    if (beat === 0) {
        ctx.fillRect(sx + (dir > 0 ? -5 : 0), sy - 4, 5, 2)
        ctx.fillRect(sx + (dir > 0 ? -9 : 4), sy - 6, 5, 2)
    } else {
        ctx.fillRect(sx + (dir > 0 ? -5 : 0), sy + 2, 5, 2)
        ctx.fillRect(sx + (dir > 0 ? -9 : 4), sy + 4, 5, 2)
    }
    // the hooded wedge: shade underside, shell core, the glint on top
    ctx.fillStyle = SHADE
    ctx.fillRect(sx - 4, sy + 2, 8, 1)
    ctx.fillStyle = SHELL
    ctx.fillRect(sx - 4, sy - 1, 8, 3)
    ctx.fillStyle = PLATE
    ctx.fillRect(sx - 3, sy - 2, 6, 1)
    // the hood's crest, forward over the eye
    ctx.fillStyle = SHELL
    ctx.fillRect(sx + (dir > 0 ? 2 : -4), sy - 3, 2, 2)
    // the beak — a bright tip leading the wheel
    ctx.fillStyle = '#78889c'
    ctx.fillRect(sx + (dir > 0 ? 4 : -6), sy, 2, 1)
    ctx.fillRect(sx + (dir > 0 ? 6 : -7), sy, 1, 1)
    // the eye — the cast's threat red, lit through the wheel
    ctx.fillStyle = '#f04040'
    ctx.fillRect(sx + (dir > 0 ? 1 : -3), sy - 1, 2, 2)
}

// Slice 28: the hunter — the fifth kind, the walk-line diver. A long-billed
// iron kite: the shrike is a hooded wedge that owns the jump apex; the hunter
// is a dart that owns the walk line — a longer body, a longer bill, wings
// swept like a kite's tail. The same palette family as the shrike (the sky
// kinds are cousins — shell darker than the bound's cold steel, the moon's
// glint on the leading edge, the cast's threat red for the eye); the
// silhouette and the bill carry the species. The pose rides the state: cruise
// wheels level with the bill leading, the dive stacks beak-down like a stoop
// (the pose IS the telegraph — the dive's peel-off is the only warning the
// walk line gets), the strike flares the wings wide at the touchdown, the
// climb pulls level with the wings raised. The wing beat rides animT — no
// ice-skating (law 4: the legs and wings keep pace with the march).
function paintHunter(ctx, s, camX) {
    const sx = Math.round(s.x - camX)
    const sy = Math.round(s.y)
    const dir = s.dir > 0 ? 1 : -1
    const SHELL = '#2c3444'  // dark iron — the sky kind is farther from the moon
    const PLATE = '#4c5a70'  // the moon's glint on the leading edge
    const SHADE = '#1c2230'  // the underside against the indigo band
    const WING = '#38445a'   // the wing membrane, between shell and glint
    const BEAK = '#78889c'   // the bright bill tip — longer than the shrike's
    const st = s.st
    if (st === 'dive' || st === 'strike') {
        // the stoop: body vertical, beak straight down. The wings sweep back
        // along the stoop (diving) or flare wide (striking — the brake at the
        // walk line). No facing needed: the stoop reads in any direction.
        ctx.fillStyle = WING
        if (st === 'strike') {
            ctx.fillRect(sx - 7, sy - 1, 5, 2)
            ctx.fillRect(sx + 3, sy - 1, 5, 2)
        } else {
            ctx.fillRect(sx - 4, sy + 1, 2, 5)
            ctx.fillRect(sx + 3, sy + 1, 2, 5)
        }
        // the vertical dart: shell core, shade trailing edge, the glint on top
        ctx.fillStyle = SHADE
        ctx.fillRect(sx + 1, sy - 4, 2, 6)
        ctx.fillStyle = SHELL
        ctx.fillRect(sx - 2, sy - 5, 3, 7)
        ctx.fillStyle = PLATE
        ctx.fillRect(sx - 2, sy - 6, 3, 1)
        // the long bill — straight down, the strike's point
        ctx.fillStyle = BEAK
        ctx.fillRect(sx - 1, sy + 3, 2, 3)
        ctx.fillRect(sx - 1, sy + 6, 1, 2)
        // the eye — threat red, lit through the stoop
        ctx.fillStyle = '#f04040'
        ctx.fillRect(sx - 2, sy - 3, 2, 2)
        return
    }
    // the level poses — cruise wheels level, the climb pulls level with the
    // wings raised; both read as the same dart, the bill leading
    const beat = (s.animT >> 2) % 2
    // the kite tail — two long segments trailing, lagging on a slow sine
    const w1 = Math.round(Math.sin(s.animT * 0.25) * 1.5)
    ctx.fillStyle = SHADE
    ctx.fillRect(sx - dir * 8 - (dir > 0 ? 1 : 0), sy + 2 + w1, 3, 1)
    ctx.fillRect(sx - dir * 12 - (dir > 0 ? 1 : 0), sy + 3 - w1, 3, 1)
    // the wings — swept back from the shoulder, raised on the climb
    ctx.fillStyle = WING
    if (st === 'climb') {
        ctx.fillRect(sx + (dir > 0 ? -5 : 0), sy - 6, 5, 2)
        ctx.fillRect(sx + (dir > 0 ? -9 : 4), sy - 8, 5, 2)
    } else if (beat === 0) {
        ctx.fillRect(sx + (dir > 0 ? -5 : 0), sy - 4, 5, 2)
        ctx.fillRect(sx + (dir > 0 ? -9 : 4), sy - 5, 5, 2)
    } else {
        ctx.fillRect(sx + (dir > 0 ? -5 : 0), sy + 2, 5, 2)
        ctx.fillRect(sx + (dir > 0 ? -9 : 4), sy + 3, 5, 2)
    }
    // the dart body — longer than the shrike's wedge: shade underside, shell
    // core, the glint on top
    ctx.fillStyle = SHADE
    ctx.fillRect(sx - 5, sy + 2, 10, 1)
    ctx.fillStyle = SHELL
    ctx.fillRect(sx - 5, sy - 1, 10, 3)
    ctx.fillStyle = PLATE
    ctx.fillRect(sx - 4, sy - 2, 8, 1)
    // the long bill — leading the wheel, longer than the shrike's
    ctx.fillStyle = BEAK
    ctx.fillRect(sx + (dir > 0 ? 5 : -8), sy, 3, 1)
    ctx.fillRect(sx + (dir > 0 ? 8 : -10), sy, 2, 1)
    // the eye — the cast's threat red, lit through the wheel
    ctx.fillStyle = '#f04040'
    ctx.fillRect(sx + (dir > 0 ? 2 : -4), sy - 1, 2, 2)
}

// The torch in flight: a spinning brand with a live flame at its head.
function paintTorch(ctx, t, camX) {
    ctx.save()
    ctx.translate(Math.round(t.x - camX), Math.round(t.y))
    ctx.rotate(t.spin)
    ctx.globalAlpha = 0.16
    disc(ctx, 3, 0, 6, '#f08020')
    ctx.globalAlpha = 1
    ctx.fillStyle = '#8a5a2a'
    ctx.fillRect(-5, -1, 9, 2)
    ctx.fillStyle = '#6a4420'
    ctx.fillRect(-5, 1, 9, 1)
    const f = Math.floor(t.spin * 3) % 2
    ctx.fillStyle = '#f08020'
    ctx.fillRect(4, -3 - f, 4, 6 + f * 2)
    ctx.fillStyle = '#f8d040'
    ctx.fillRect(5, -2, 2, 4)
    ctx.fillStyle = '#f8f8b0'
    ctx.fillRect(5 + f, -1, 1, 2)
    ctx.restore()
}

// The Gate Keeper (slice 5): the colossus that caps every act. Two forms,
// one silhouette — the stone shell (the wall's own family, older and colder)
// and, once it shatters, the ember within (charred stone, cracks of fire).
// Drawn from the feet up, facing the knight; every state is an authored beat
// the sim owns (rise / pace / windup / recover / break / revive / down).
function paintKeeper(ctx, gs, camX, tick) {
    const kp = gs.keeper
    if (!kp) return
    // slice 18: the kind picks the colossus — the husk is its own drawing
    if (kp.kind === 'husk') { paintHusk(ctx, gs, kp, camX); return }
    const sx = Math.round(kp.x - camX)
    const sy = CFG.GROUND_Y
    if (sx < -30 || sx > W + 30) return
    const face = gs.k.x < kp.x ? -1 : 1
    const ember = kp.form === 2
    const stone = ember ? '#403848' : '#687080'
    const stoneL = ember ? '#504858' : '#8890a0'
    const stoneD = ember ? '#302838' : '#485060'
    const ink = ember ? '#201828' : '#2a3040'
    const eye = ember ? '#f8d048' : '#f04040'
    const fire = '#f08020'

    ctx.save()
    // rise: the colossus comes UP through the stone — clipped at the walkway
    if (kp.state === 'rise') {
        const p = Math.min(1, kp.stateT / CFG.RISE_TICKS)
        ctx.beginPath()
        ctx.rect(sx - 24, sy - 48, 48, 48)
        ctx.clip()
        ctx.translate(0, (1 - p) * 48)
    }
    // revive: the ember stands up out of its own shattered shell
    if (kp.state === 'revive') {
        const p = Math.min(1, kp.stateT / CFG.REVIVE_TICKS)
        ctx.translate(0, (1 - p) * 18)
        ctx.globalAlpha = 0.25 + 0.55 * p
        disc(ctx, sx, sy - 22, 20, fire)
        ctx.globalAlpha = 1
    }
    // break: the shell rattles on its last ticks — jitter before the shatter
    if (kp.state === 'break' && kp.stateT % 2 === 0) ctx.translate(1, 0)

    const bob = kp.state === 'pace' ? ((kp.stateT >> 2) % 2) : 0
    const step = kp.state === 'pace' ? ((kp.stateT >> 2) % 2 ? 1 : -1) : 0

    if (kp.state === 'down') {
        // the ember is spent: a low heap on the stone, the glow going out
        ctx.globalAlpha = Math.max(0.15, 1 - kp.stateT / CFG.DOWN_TICKS)
        ctx.fillStyle = stoneD
        ctx.fillRect(sx - 13, sy - 9, 26, 9)
        ctx.fillStyle = stone
        ctx.fillRect(sx - 11, sy - 11, 22, 4)
        ctx.fillStyle = stoneL
        ctx.fillRect(sx - 11, sy - 11, 22, 1)
        // the head, tipped to one side
        ctx.fillStyle = stoneD
        ctx.fillRect(sx + face * 12, sy - 8, 8, 8)
        ctx.fillStyle = ink
        ctx.fillRect(sx + face * 12, sy - 8, 8, 2)
        ctx.fillStyle = ember ? fire : eye
        ctx.fillRect(sx + face * 14, sy - 5, 2, 2)
        // cracks of dying fire
        ctx.fillStyle = fire
        ctx.fillRect(sx - 6, sy - 7, 1, 5)
        ctx.fillRect(sx + 2, sy - 9, 1, 7)
        ctx.globalAlpha = 1
        ctx.restore()
        return
    }

    // ---- legs (sy-14 .. sy) ----
    ctx.fillStyle = stoneD
    ctx.fillRect(sx - 8 + step, sy - 13 + bob, 6, 13 - bob)
    ctx.fillRect(sx + 2 - step, sy - 13 + bob, 6, 13 - bob)
    ctx.fillStyle = ink
    ctx.fillRect(sx - 8 + step, sy - 1, 6, 1)
    ctx.fillRect(sx + 2 - step, sy - 1, 6, 1)

    // ---- torso (sy-31 .. sy-13) — the wall's own masonry ----
    ctx.fillStyle = stone
    ctx.fillRect(sx - 10, sy - 31 + bob, 20, 18)
    ctx.fillStyle = stoneL
    ctx.fillRect(sx - 10, sy - 31 + bob, 20, 2)
    ctx.fillStyle = ink
    ctx.fillRect(sx - 10, sy - 23 + bob, 20, 1)
    ctx.fillRect(sx - 2, sy - 31 + bob, 1, 8)
    ctx.fillRect(sx + 4, sy - 22 + bob, 1, 9)

    // ---- shoulders ----
    ctx.fillStyle = stoneL
    ctx.fillRect(sx - 14, sy - 33 + bob, 8, 6)
    ctx.fillRect(sx + 6, sy - 33 + bob, 8, 6)
    ctx.fillStyle = stoneD
    ctx.fillRect(sx - 14, sy - 28 + bob, 8, 1)
    ctx.fillRect(sx + 6, sy - 28 + bob, 8, 1)

    // ---- head (sy-43 .. sy-33) ----
    ctx.fillStyle = stone
    ctx.fillRect(sx - 5, sy - 43 + bob, 10, 10)
    ctx.fillStyle = stoneL
    ctx.fillRect(sx - 5, sy - 43 + bob, 10, 2)
    ctx.fillStyle = ink
    ctx.fillRect(sx - 5, sy - 39 + bob, 10, 2) // the brow
    // the eyes — two coals facing the knight
    const ex = sx + face * 2
    ctx.fillStyle = eye
    ctx.fillRect(ex - 3, sy - 37 + bob, 2, 2)
    ctx.fillRect(ex + 1, sy - 37 + bob, 2, 2)
    ctx.globalAlpha = 0.18
    disc(ctx, ex, sy - 36 + bob, 5, eye)
    ctx.globalAlpha = 1

    // ---- arms: hanging, raised (windup), or spent (recover) ----
    const windup = kp.state === 'windup'
    const recover = kp.state === 'recover'
    ctx.fillStyle = stone
    if (windup) {
        // the bone arm rises over the shoulder — the volley is coming
        ctx.fillRect(sx + face * 10 - 2, sy - 47 + bob, 4, 14)
        ctx.fillRect(sx - face * 10 - 2, sy - 27 + bob, 4, 12)
        // the bone in its fist
        ctx.fillStyle = '#e8e0d0'
        ctx.fillRect(sx + face * 10 - 3, sy - 50 + bob, 6, 2)
        ctx.fillStyle = '#b0a890'
        ctx.fillRect(sx + face * 10 - 4, sy - 51 + bob, 2, 1)
        ctx.fillRect(sx + face * 10 + 2, sy - 51 + bob, 2, 1)
    } else if (recover) {
        // the arm follows through, toward the knight
        ctx.fillRect(sx + (face > 0 ? 10 : -22), sy - 29 + bob, 12, 4)
        ctx.fillRect(sx - face * 10 - 2, sy - 27 + bob, 4, 12)
    } else {
        ctx.fillRect(sx - 14, sy - 27 + bob, 4, 12)
        ctx.fillRect(sx + 10, sy - 27 + bob, 4, 12)
        ctx.fillStyle = ink
        ctx.fillRect(sx - 14, sy - 16 + bob, 4, 1)
        ctx.fillRect(sx + 10, sy - 16 + bob, 4, 1)
    }

    // ---- the ember's cracks (form 2 — and the shell's last ticks) ----
    if (ember || kp.state === 'break') {
        const heat = kp.state === 'break' ? Math.min(1, kp.stateT / CFG.BREAK_TICKS) : 1
        ctx.globalAlpha = 0.5 + 0.5 * heat
        ctx.fillStyle = fire
        ctx.fillRect(sx - 6, sy - 30 + bob, 1, 6)
        ctx.fillRect(sx - 5, sy - 25 + bob, 1, 3)
        ctx.fillRect(sx + 3, sy - 28 + bob, 1, 7)
        ctx.fillRect(sx + 4, sy - 22 + bob, 1, 4)
        ctx.fillRect(sx - 3, sy - 12, 1, 8)
        ctx.fillRect(sx + 5, sy - 11, 1, 9)
        ctx.fillStyle = '#f8d040'
        ctx.fillRect(sx + 3, sy - 26 + bob, 1, 2)
        ctx.fillRect(sx - 6, sy - 28 + bob, 1, 2)
        ctx.globalAlpha = 1
        if (ember) {
            ctx.globalAlpha = 0.12 + 0.05 * Math.sin(tick * 0.2)
            disc(ctx, sx, sy - 22, 22, fire)
            ctx.globalAlpha = 1
        }
    }
    ctx.restore()
}

// Slice 18: THE HUSK — the second colossus, and the only one that is EMPTY.
// The keeper's family (the same masonry bulk, the same threat-red slit) but
// colder, darker and set farther from the moon, because there is nothing
// home: the torso is an open hollow of ink where a man should be, the
// sleeves end in empty cuffs, and the helm slit stays DARK at pace —
// nothing to light — GLARING the cast's threat red only through windup and
// charge, when the suit is moving. The one silhouette in the cast that
// LOWERS ITS HEAD: the charge runs head-down, pauldrons dropped, trailing
// low dust. When it goes down there is no fire to pay — iron on iron, one
// last time. Every pixel is integer ink; the scatter hashes (h1), never
// Math.random (#7753 item 1's law).
function paintHusk(ctx, gs, kp, camX) {
    const sx = Math.round(kp.x - camX)
    const sy = CFG.GROUND_Y
    if (sx < -30 || sx > W + 30) return
    const face = gs.k.x < kp.x ? -1 : 1
    const plate = '#5a6272'   // colder and darker than the keeper's stone
    const plateL = '#7a8294'
    const plateD = '#3a4150'
    const hollow = '#10131c'  // the cavity where a man should be
    const eye = '#f04040'     // the cast's threat red — family language
    const dust = '#8890a8'
    const enraged = kp.hp <= CFG.HUSK_ENRAGE_HP

    ctx.save()
    // rise: the empty suit comes UP through the stone at the east end —
    // clipped at the walkway, the keeper's rise law
    if (kp.state === 'rise') {
        const p = Math.min(1, kp.stateT / CFG.RISE_TICKS)
        ctx.beginPath()
        ctx.rect(sx - 24, sy - 48, 48, 48)
        ctx.clip()
        ctx.translate(0, (1 - p) * 48)
    }
    // windup: the suit tensors on its last ticks — a one-pixel tremor
    // before the release (the keeper's break rattles the same way)
    if (kp.state === 'windup' && kp.stateT % 2 === 0) ctx.translate(1, 0)

    if (kp.state === 'down') {
        // the empty suit collapses: a crumpled heap of plate, the helm
        // tipped to one side, the slit dark at last — one last red pixel
        // going out of it, and the scatter already on the stone
        const fade = Math.max(0, 1 - kp.stateT / CFG.DOWN_TICKS)
        ctx.globalAlpha = Math.max(0.2, fade)
        ctx.fillStyle = plateD
        ctx.fillRect(sx - 14, sy - 7, 28, 7)
        ctx.fillStyle = plate
        ctx.fillRect(sx - 12, sy - 10, 24, 4)
        ctx.fillStyle = plateL
        ctx.fillRect(sx - 12, sy - 10, 24, 1)
        // the hollow, spilled open where the chest was
        ctx.fillStyle = hollow
        ctx.fillRect(sx - 6, sy - 6, 12, 4)
        // scattered shards — deterministic, the integer-ink law
        for (let i = 0; i < 5; i++) {
            ctx.fillStyle = i % 2 ? plate : plateD
            ctx.fillRect(sx - 18 + Math.round(h1(i * 31 + 7) * 36), sy - 3 - Math.round(h1(i * 17 + 3) * 5), 2, 2)
        }
        // the helm, tipped aside
        ctx.fillStyle = plate
        ctx.fillRect(sx + face * 13, sy - 8, 9, 8)
        ctx.fillStyle = plateD
        ctx.fillRect(sx + face * 13, sy - 8, 9, 2)
        ctx.fillStyle = hollow
        ctx.fillRect(sx + face * 13 + 2, sy - 5, 5, 2)
        if (fade > 0.4) {
            ctx.fillStyle = eye
            ctx.globalAlpha = (fade - 0.4) * 1.4
            ctx.fillRect(sx + face * 13 + 3, sy - 5, 2, 1)
        }
        ctx.globalAlpha = 1
        ctx.restore()
        return
    }

    // the settled pose laws: the pauldrons DROP through windup and stay
    // dropped through charge and recover (only the pace raises them again);
    // the head-lowering law — the charge runs head-down, the wall beat
    // hangs lower still, the windup bows first
    const pauldron = kp.state === 'pace' || kp.state === 'rise' ? 0 : 3
    const charge = kp.state === 'charge'
    const recover = kp.state === 'recover'
    const windup = kp.state === 'windup'
    const headDrop = charge ? 3 : recover ? 4 : windup ? 2 : 0
    const lean = charge ? kp.chargeDir * 2 : 0

    const bob = kp.state === 'pace' ? ((kp.stateT >> 3) % 2) : 0 // heavier step than the keeper's
    const step = kp.state === 'pace' ? ((kp.stateT >> 3) % 2 ? 1 : -1) : 0

    // ---- legs (sy-13 .. sy) — the empty greaves, cuffs open at the ankle ----
    ctx.fillStyle = plateD
    ctx.fillRect(sx - 8 + step, sy - 13 + bob, 6, 13 - bob)
    ctx.fillRect(sx + 2 - step, sy - 13 + bob, 6, 13 - bob)
    ctx.fillStyle = hollow
    ctx.fillRect(sx - 8 + step, sy - 1, 6, 1)
    ctx.fillRect(sx + 2 - step, sy - 1, 6, 1)

    // ---- torso (sy-31 .. sy-13): the open cuirass — the hollow where a
    // man should be, framed by the suit's own plates ----
    ctx.fillStyle = plate
    ctx.fillRect(sx - 10 + lean, sy - 31 + bob, 20, 18)
    ctx.fillStyle = plateL
    ctx.fillRect(sx - 10 + lean, sy - 31 + bob, 20, 2)
    ctx.fillStyle = hollow
    ctx.fillRect(sx - 6 + lean, sy - 28 + bob, 12, 13)
    ctx.fillStyle = plateD
    ctx.fillRect(sx - 7 + lean, sy - 28 + bob, 1, 13)
    ctx.fillRect(sx + 6 + lean, sy - 28 + bob, 1, 13)
    ctx.fillRect(sx - 6 + lean, sy - 16 + bob, 12, 1)

    // ---- shoulders: the pauldrons, dropping through windup ----
    const py = sy - 33 + bob + pauldron
    ctx.fillStyle = plateL
    ctx.fillRect(sx - 14 + lean, py, 8, 6)
    ctx.fillRect(sx + 6 + lean, py, 8, 6)
    ctx.fillStyle = plateD
    ctx.fillRect(sx - 14 + lean, py + 5, 8, 1)
    ctx.fillRect(sx + 6 + lean, py + 5, 8, 1)

    // ---- arms: empty sleeves; the cuffs are open (nothing in them) ----
    const ax = charge ? -kp.chargeDir * 2 : lean // pinned back along the body in the charge
    const ay = sy - 27 + bob + (charge ? 1 : pauldron)
    ctx.fillStyle = plate
    ctx.fillRect(sx - 14 + ax, ay, 4, charge ? 11 : 12)
    ctx.fillRect(sx + 10 + ax, ay, 4, charge ? 11 : 12)
    ctx.fillStyle = hollow
    ctx.fillRect(sx - 14 + ax, ay + (charge ? 10 : 11), 4, 1)
    ctx.fillRect(sx + 10 + ax, ay + (charge ? 10 : 11), 4, 1)

    // ---- head (sy-43 .. sy-33): the helm with the slit ----
    const hx = sx + lean + (charge ? kp.chargeDir : 0)
    const hy = sy - 43 + bob + headDrop
    ctx.fillStyle = plate
    ctx.fillRect(hx - 5, hy, 10, 10)
    ctx.fillStyle = plateL
    ctx.fillRect(hx - 5, hy, 10, 2)
    ctx.fillStyle = plateD
    ctx.fillRect(hx - 5, hy + 4, 10, 1) // the brow ridge
    // the slit: DARK at pace and rise — nothing home to light it; GLARING
    // through windup (the ramp brightens into the release), through the
    // charge (full glare), and through the wall beat (cooling back to dark)
    const ex = hx + face * 2
    if (windup || charge || recover) {
        ctx.fillStyle = eye
        ctx.fillRect(ex - 3, hy + 6, 2, 2)
        ctx.fillRect(ex + 1, hy + 6, 2, 2)
        const wu = enraged ? CFG.HUSK_WINDUP_ENRAGED : CFG.HUSK_WINDUP
        const glow = charge ? 0.3
            : windup ? 0.16 + 0.16 * Math.min(1, kp.stateT / wu)
            : 0.1 // the wall beat: cooling
        ctx.globalAlpha = glow
        disc(ctx, ex, hy + 7, charge ? 6 : 5, eye)
        ctx.globalAlpha = 1
    } else {
        ctx.fillStyle = hollow
        ctx.fillRect(ex - 3, hy + 6, 2, 2)
        ctx.fillRect(ex + 1, hy + 6, 2, 2)
    }

    // ---- the charge's dust trail: low, behind the body, deterministic ----
    if (charge) {
        for (let i = 0; i < 4; i++) {
            const a = 0.5 - i * 0.11
            if (a <= 0) continue
            ctx.globalAlpha = a
            ctx.fillStyle = i % 2 ? dust : plate
            ctx.fillRect(sx - kp.chargeDir * (7 + i * 6), sy - 2 - (i % 2) * 3, i > 2 ? 2 : 3, 2)
            ctx.globalAlpha = 1
        }
    }
    ctx.restore()
}

// The volley's bones (slice 5): white, spun, and spent on the knight's body
// or the yard stone — the same ledger as every other hit.
function paintBone(ctx, b, camX) {
    ctx.save()
    ctx.translate(Math.round(b.x - camX), Math.round(b.y))
    ctx.rotate(b.spin)
    ctx.fillStyle = '#e8e0d0'
    ctx.fillRect(-4, -1, 8, 2)
    disc(ctx, -4, -1, 2, '#f8f0e0')
    disc(ctx, -4, 1, 2, '#f8f0e0')
    disc(ctx, 4, -1, 2, '#f8f0e0')
    disc(ctx, 4, 1, 2, '#f8f0e0')
    ctx.fillStyle = '#b0a890'
    ctx.fillRect(-4, 1, 8, 1)
    ctx.restore()
}

// ------------------------------------------------------------------ knight --
// Our knight, drawn from the feet up, facing right; the wrapper mirrors him
// and runs the death spin. The armor IS the health bar, so the sprite says
// it: plates on = steel helm, breastplate, greaves; plates off = bare head,
// red tunic, bare arms — the peel is legible at a glance.
// ---- the knight, drawn (#7572: the PRINCE bar, Jon's fidelity push) -----------
// The rig (anim.js) owns the motion; this block owns the ink. Limbs are ink-
// outlined capsules, the torso a shaped plate or tunic, the helm a domed crest
// with a plume that sways on the tick clock — and the sash is a world-space
// ribbon through the verlet chain: tapered, forked, trailing behind every step
// and settling in a gentle sway band after the last motion (#7548 rule 2).

const INK = '#182030'
const SKIN = '#e0b088'
const STEEL = '#c0c8d8'
const STEEL_L = '#d8e0ec'
const STEEL_M = '#8890a8'
const STEEL_D = '#586078'
const TUNIC = '#c83838'
const TUNIC_L = '#e86868'
const TRIM = '#e8e0d0'
const BOOT = '#684828'
const TABARD = '#3858a8'
const TABARD_L = '#6a8ad0'
const CREST = '#d84048'
const HAIR = '#6a4420'
const SHORTS = '#e8e4dc'

// The sash taper, waist to tip (#13224 rung 7): the band reads at cabinet
// scale — wider root and mid than the first pass, so the trailing ribbon is
// the most-moving thing on the knight, not a few pixels at the waist.
const SASH_W = [3.2, 2.8, 2.4, 2.0, 1.6]
// The moon's answer on the plate (#13224 rung 7): the cold source sets the
// knight, not just the ground — a moon-bright rim one pixel inside the ink
// on the helm's crown and the breastplate's top curve. One constant for every
// skin: moonlight is moonlight, the rival's plates catch it the same.
const MOON_RIM = '#e4eefc'

// The knight's palette is one bundle (#7753 item 6): the base is the authored
// night-rampart look, and a race opponent may carry its own bundle through
// paintKnight's optional skin argument. The solo path passes nothing and
// draws the base bundle — byte-identical, hex for hex.
const BASE_PAL = {
    INK, SKIN, STEEL, STEEL_L, STEEL_M, STEEL_D, TUNIC, TUNIC_L, TRIM,
    BOOT, TABARD, TABARD_L, CREST, HAIR, SHORTS,
}
// THE RIVAL — the automaton's own heraldry: cool machine steel and a blue
// crest. The shell still applies the ghost's translucency; the skin only the
// ink underneath it.
export const RIVAL_SKIN = {
    ...BASE_PAL,
    STEEL: '#a8b8d8', STEEL_L: '#c8d8f0', STEEL_M: '#7080a8', STEEL_D: '#485880',
    TABARD: '#3050a8', TABARD_L: '#5878c8', CREST: '#5898e0',
}
// PLAYER TWO — the second human's heraldry: green plates and crest, so the
// pair reads at a glance even when both knights are armored. Full opacity;
// the nameplate carries the rest.
export const P2_SKIN = {
    ...BASE_PAL,
    TUNIC: '#389848', TUNIC_L: '#68c078', TABARD: '#2a7048', TABARD_L: '#58a878',
    CREST: '#48c060', TRIM: '#e8f0e0',
}

// a limb as two strokes: the ink under-line reads as the outline at cabinet
// scale, the material over-line carries the shading
function limb(ctx, x1, y1, x2, y2, w, col) {
    ctx.lineCap = 'round'
    ctx.strokeStyle = INK
    ctx.lineWidth = w + 1.4
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()
    ctx.strokeStyle = col
    ctx.lineWidth = w
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()
}

// angle from straight-down, length out: the rig's convention, in pixels
function jointAt(ox, oy, ang, len) {
    return [ox + Math.sin(ang) * len, oy + Math.cos(ang) * len]
}

function drawKnightBody(ctx, k, tick, pal = BASE_PAL) {
    const p = k.anim.pose
    const armored = k.armor === 1
    const dead = k.dead
    const unders = dead && !k.deadArmor // the #7505 beat: the collapse ends in the plain
    const limbCol = armored ? pal.STEEL_M : pal.SKIN
    const bootCol = armored ? pal.STEEL_D : pal.BOOT

    const hipX = p.lean * 1.2
    const hipY = -8 - p.hipY
    const neckX = hipX + Math.sin(p.lean) * 7
    const neckY = hipY - Math.cos(p.lean) * 7
    const headX = neckX + Math.sin(p.lean + p.head) * 3.4
    const headY = neckY - Math.cos(p.lean + p.head) * 3.4

    const drawLeg = (hipA, knA) => {
        const [kx, ky] = jointAt(hipX, hipY, hipA, 4.4)
        const [fx, fy] = jointAt(kx, ky, hipA + knA, 4.2)
        limb(ctx, hipX, hipY, kx, ky, 3.4, limbCol)
        limb(ctx, kx, ky, fx, fy, 2.8, limbCol)
        ctx.fillStyle = bootCol
        ctx.strokeStyle = INK
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.roundRect(fx - 1.7, fy - 1.3, 3.8, 2.6, 1.1)
        ctx.fill()
        ctx.stroke()
    }
    const drawArm = (sox, shA, elA) => {
        const sx = neckX + sox
        const sy = neckY + 1.0
        const [ex, ey] = jointAt(sx, sy, shA, 3.4)
        const [hx, hy] = jointAt(ex, ey, shA + elA, 3.2)
        limb(ctx, sx, sy, ex, ey, 2.8, limbCol)
        limb(ctx, ex, ey, hx, hy, 2.3, limbCol)
        ctx.fillStyle = limbCol
        ctx.strokeStyle = INK
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.arc(hx, hy, 1.3, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
    }

    // back leg and back arm first: the torso covers their roots
    drawLeg(p.hipB, p.knB)
    drawArm(-0.9, p.shB, p.elB)

    // ---- the torso: a shaped plate or tunic, ink-outlined ----
    ctx.save()
    ctx.translate(hipX, hipY)
    ctx.rotate(p.lean)
    ctx.beginPath()
    ctx.moveTo(-3.1, 0.7)
    ctx.quadraticCurveTo(-4.0, -3.5, -2.9, -6.6)
    ctx.quadraticCurveTo(0, -8.2, 2.9, -6.6)
    ctx.quadraticCurveTo(4.0, -3.5, 3.1, 0.7)
    ctx.quadraticCurveTo(0, 1.8, -3.1, 0.7)
    ctx.closePath()
    if (armored) {
        ctx.fillStyle = pal.STEEL
        ctx.fill()
        ctx.strokeStyle = INK
        ctx.lineWidth = 1.1
        ctx.stroke()
        ctx.fillStyle = pal.STEEL_L // the lit edge of the breastplate
        ctx.beginPath()
        ctx.ellipse(-0.7, -5.2, 2.1, 1.0, -0.25, 0, Math.PI * 2)
        ctx.fill()
        // the moon's rim on the plate (#13224 rung 7): a moon-bright band one
        // pixel inside the top curve of the breastplate — the cold source sets
        // the hero's silhouette, so pale steel stops being one value family
        // with the moon-grey stone behind him
        ctx.strokeStyle = MOON_RIM
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(-2.6, -6.3)
        ctx.quadraticCurveTo(0, -7.7, 2.6, -6.3)
        ctx.stroke()
        ctx.fillStyle = pal.STEEL_D
        ctx.fillRect(-3.0, -1.7, 6.0, 1.4) // the belt
        ctx.fillStyle = pal.TABARD
        ctx.fillRect(-1.6, -1.7, 3.2, 2.7) // the blue tabard under it
    } else if (unders) {
        ctx.fillStyle = pal.SKIN
        ctx.fill()
        ctx.strokeStyle = INK
        ctx.lineWidth = 1.1
        ctx.stroke()
        ctx.fillStyle = pal.SHORTS
        ctx.fillRect(-3.0, -1.9, 6.0, 3.5)
        ctx.fillStyle = pal.TUNIC
        ctx.fillRect(-3.0, -1.9, 6.0, 1.0)
    } else {
        ctx.fillStyle = pal.TUNIC
        ctx.fill()
        ctx.strokeStyle = INK
        ctx.lineWidth = 1.1
        ctx.stroke()
        ctx.fillStyle = pal.TUNIC_L // the lit fold of the tunic
        ctx.fillRect(-2.2, -6.0, 1.3, 4.2)
        ctx.fillStyle = pal.TRIM
        ctx.fillRect(-3.0, -1.9, 6.0, 1.0)
    }
    ctx.restore()

    // front leg and front arm over the torso
    drawLeg(p.hipF, p.knF)
    drawArm(0.9, p.shF, p.elF)

    // ---- the head ----
    if (armored) {
        ctx.fillStyle = pal.STEEL
        ctx.strokeStyle = INK
        ctx.lineWidth = 1.1
        ctx.beginPath()
        ctx.arc(headX, headY - 0.6, 3.9, Math.PI, 0)
        ctx.lineTo(headX + 3.4, headY + 2.7)
        ctx.quadraticCurveTo(headX, headY + 3.9, headX - 3.4, headY + 2.7)
        ctx.closePath()
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = INK
        ctx.fillRect(headX + 0.7, headY - 1.5, 2.8, 1.5) // the visor slit, facing forward
        ctx.fillStyle = pal.STEEL_L
        ctx.beginPath()
        ctx.ellipse(headX - 1.2, headY - 2.2, 1.6, 0.9, -0.3, 0, Math.PI * 2)
        ctx.fill()
        // the moon's rim rides the dome's crown (#13224 rung 7): one pixel
        // inside the ink, the helm's top arc answers the cold source — the
        // hero's highest point is the brightest edge in the frame
        ctx.strokeStyle = MOON_RIM
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.arc(headX, headY - 0.6, 3.1, Math.PI * 1.1, -Math.PI * 0.1)
        ctx.stroke()
        // the crest: a plume on the tick clock — secondary motion at the helm
        const sway = Math.sin(tick / 9) * 0.22
        ctx.lineCap = 'round'
        ctx.strokeStyle = pal.CREST
        ctx.lineWidth = 2.2
        ctx.beginPath()
        ctx.moveTo(headX - 0.4, headY - 3.8)
        ctx.quadraticCurveTo(headX - 2.2 + sway * 3, headY - 6.6, headX - 3.8 + sway * 5, headY - 5.4)
        ctx.stroke()
        ctx.strokeStyle = '#f08890'
        ctx.lineWidth = 1.0
        ctx.beginPath()
        ctx.moveTo(headX - 0.9, headY - 4.2)
        ctx.quadraticCurveTo(headX - 2.2 + sway * 3, headY - 6.3, headX - 3.4 + sway * 5, headY - 5.6)
        ctx.stroke()
    } else {
        ctx.fillStyle = pal.SKIN
        ctx.strokeStyle = INK
        ctx.lineWidth = 1.1
        ctx.beginPath()
        ctx.arc(headX, headY, 3.4, 0, Math.PI * 2)
        ctx.fill()
        ctx.stroke()
        ctx.fillStyle = pal.HAIR
        ctx.beginPath()
        ctx.arc(headX, headY - 0.5, 3.4, Math.PI * 1.05, Math.PI * 1.95)
        ctx.fill()
        ctx.fillStyle = INK
        if (dead || k.pose === 'hurt') ctx.fillRect(headX + 0.8, headY - 0.4, 1.8, 0.8) // the eye, closed
        else ctx.fillRect(headX + 1.2, headY - 0.8, 1.0, 1.0)
    }
}

// The sash: a world-space ribbon through the chain — ink under, colour over,
// a lit core — and the heraldic fork at the tip (the reference's sash is plain;
// ours splits, and it carries the rampart palette: tabard blue plated, tunic
// red stripped). Drawn before the body so its root hides under the torso.
function drawSash(ctx, k, camX, pal = BASE_PAL) {
    const nodes = k.anim.sash.nodes
    const armored = k.armor === 1 || (k.dead && k.deadArmor)
    const base = armored ? pal.TABARD : pal.TUNIC
    const sheen = armored ? pal.TABARD_L : pal.TUNIC_L
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    for (let pass = 0; pass < 3; pass++) {
        for (let i = 0; i < nodes.length - 1; i++) {
            const p0 = nodes[i]
            const p1 = nodes[i + 1]
            const w = SASH_W[i]
            ctx.strokeStyle = pass === 0 ? INK : pass === 1 ? base : sheen
            ctx.lineWidth = pass === 0 ? w + 1.3 : pass === 1 ? w : w * 0.5
            ctx.beginPath()
            ctx.moveTo(p0.x - camX, p0.y)
            ctx.lineTo(p1.x - camX, p1.y)
            ctx.stroke()
        }
    }
    const t = nodes[nodes.length - 1]
    const q = nodes[nodes.length - 2]
    const dx = t.x - q.x
    const dy = t.y - q.y
    const d = Math.hypot(dx, dy) || 0.0001
    const ux = dx / d
    const uy = dy / d
    for (const s of [-1, 1]) {
        const px = -uy * s
        const py = ux * s
        // the fork reads at cabinet scale (#13224 rung 7): longer tines, a
        // heavier ink under-stroke — the heraldic split is the sash's signature
        ctx.strokeStyle = INK
        ctx.lineWidth = 2.5
        ctx.beginPath()
        ctx.moveTo(t.x - camX, t.y)
        ctx.lineTo(t.x - camX + ux * 2.4 + px * 1.7, t.y + uy * 2.9 + py * 2.0)
        ctx.stroke()
        ctx.strokeStyle = base
        ctx.lineWidth = 1.2
        ctx.beginPath()
        ctx.moveTo(t.x - camX, t.y)
        ctx.lineTo(t.x - camX + ux * 2.4 + px * 1.7, t.y + uy * 2.9 + py * 2.0)
        ctx.stroke()
    }
}

export function paintKnight(ctx, k, tick, camX, skin) {
    // the optional skin (#7753 item 6): a race opponent's heraldry bundle.
    // Nothing passed = the base bundle — the solo path draws exactly what it
    // always drew.
    const pal = skin || BASE_PAL
    const sx = Math.round(k.x - camX)
    const sy = Math.round(k.y)
    // the mercy flash: he blinks while the grace burns off
    if (k.grace > 0 && !k.dead && (k.grace >> 2) % 2 === 1) return
    drawSash(ctx, k, camX, pal)
    ctx.save()
    if (k.dead) {
        // THE signature collapse (#7505): a rigid hitstop tremor, the stagger
        // backward (easing into the drop), the plates leaving at the sim's
        // STRIP mark, the beat in the undershorts — then the fade. All of it
        // inside DEATH_TICKS: the curtain never moves.
        const t = k.deadT
        let rot = 0
        let jx = 0
        if (t < CFG.DEATH_HITSTOP) {
            jx = t & 1 ? 1 : -1 // the rigid tremor: the impact holds
        } else if (t < CFG.DEATH_LAND) {
            const p = (t - CFG.DEATH_HITSTOP) / (CFG.DEATH_LAND - CFG.DEATH_HITSTOP)
            rot = -k.facing * (Math.PI / 2) * p * p // backward, easing into the drop
        } else {
            rot = -k.facing * (Math.PI / 2) // down: the beat, the peel, the fade
        }
        ctx.save()
        ctx.translate(sx + jx, sy)
        ctx.rotate(rot)
        if (t >= CFG.DEATH_FADE) {
            ctx.globalAlpha = Math.max(0, 1 - (t - CFG.DEATH_FADE) / (CFG.DEATH_TICKS - CFG.DEATH_FADE))
        }
        drawKnightBody(ctx, k, tick, pal)
        ctx.restore()
        return
    }
    ctx.translate(sx, sy)
    if (k.facing < 0) ctx.scale(-1, 1)
    drawKnightBody(ctx, k, tick, pal)
    ctx.restore()
}

// -------------------------------------------------------------------- HUD --
// The corner-clearance law (#2899): no meaningful ink at x<78 or (x>=W-26 and
// rows<=13). SCORE rides the top center, HI tucks under it ending at 226, and
// the lives + act readout lives on the bottom strip, where nothing is pinned.
function helmIcon(ctx, x, y) {
    ctx.fillStyle = '#c0c8d8'
    ctx.fillRect(x, y, 6, 5)
    ctx.fillStyle = '#182030'
    ctx.fillRect(x + 3, y + 1, 2, 2)
    ctx.fillStyle = '#d84048'
    ctx.fillRect(x + 2, y - 2, 2, 2)
}

// The plates readout (#8552): the armor IS the health bar (law 1), so the
// bottom strip gets the one thing the 16 px sprite cannot carry at a glance —
// a breastplate pip beside the helms. Full steel while the plates are on; the
// moment they leave, the frame empties and blinks the suit's red, because the
// hit after the plates is the drop. Display-side ink only: the sim never sees
// it, the seed stream never touches it.
function plateIcon(ctx, x, y, gs) {
    if (gs.k.armor === 1) {
        ctx.fillStyle = '#c0c8d8'
        ctx.fillRect(x, y, 5, 1)         // the gorget, shoulders squared
        ctx.fillRect(x, y + 1, 5, 3)     // the breastplate
        ctx.fillRect(x + 1, y + 4, 3, 1) // the taper to the fauld
        ctx.fillStyle = '#5c7088'
        ctx.fillRect(x + 2, y + 1, 1, 3) // the center seam in the moon's shade
        ctx.fillStyle = '#e8ecf4'
        ctx.fillRect(x + 1, y + 1, 1, 1) // the lit edge
    } else {
        // undershorts: the frame stays, the plate is gone — and it blinks the
        // suit's own red so the danger reads without squinting at the knight
        const blink = (gs.tick >> 4) % 2 === 0
        ctx.fillStyle = blink ? '#d84048' : '#3a4150'
        ctx.fillRect(x, y, 5, 1)
        ctx.fillRect(x, y + 4, 5, 1)
        ctx.fillRect(x, y, 1, 5)
        ctx.fillRect(x + 4, y, 1, 5)
    }
}

export function paintHud(ctx, gs, top) {
    const score = `SCORE ${pad6(gs.score)}`
    const hi = `HI ${pad6(top)}`
    drawText(ctx, score, (W - textWidth(score, 1)) / 2 + 1, 6, 1, '#0a0a18')
    drawText(ctx, score, (W - textWidth(score, 1)) / 2, 5, 1, '#f8d048')
    drawText(ctx, hi, 226 - textWidth(hi, 1) + 1, 14, 1, '#0a0a18')
    drawText(ctx, hi, 226 - textWidth(hi, 1), 13, 1, '#8890a8')

    // slice 5: the keeper's own readout — the colossus gets its bar, under
    // the score, top center, and only while the fight is live (the
    // corner-clearance law #2899: the HUD never covers the fight).
    // Slice 18: the husk joins the readout — one form, six bites, and the
    // bar carries the suit's own red (the empty family's threat color).
    if (gs.phase === 'boss' && gs.keeper) {
        const kp = gs.keeper
        const husk = kp.kind === 'husk'
        const name = husk ? 'THE HUSK' : kp.form === 1 ? 'THE GATE KEEPER' : 'THE EMBER WITHIN'
        const nw = textWidth(name, 1)
        drawText(ctx, name, (W - nw) / 2 + 1, 15, 1, '#0a0a18')
        drawText(ctx, name, (W - nw) / 2, 14, 1, husk ? '#f04040' : kp.form === 1 ? '#c8d0f0' : '#f8d048')
        const maxHp = husk ? CFG.HUSK_HP : kp.form === 1 ? CFG.KEEPER_HP : CFG.EMBER_HP
        const pw = maxHp * 6 - 2
        for (let i = 0; i < maxHp; i++) {
            ctx.fillStyle = i < kp.hp ? (husk ? '#e04848' : kp.form === 1 ? '#c0c8d8' : '#f08020') : '#2a2a48'
            ctx.fillRect((W - pw) / 2 + i * 6, 22, 4, 3)
        }
    }

    ctx.fillStyle = '#0a0a18'
    ctx.fillRect(0, H - 16, W, 16)
    ctx.fillStyle = '#2a2a48'
    ctx.fillRect(0, H - 16, W, 1)
    for (let i = 0; i < gs.lives; i++) helmIcon(ctx, 8 + i * 11, H - 11)
    // the plates readout rides the helms (#8552): law 1's health bar, at a
    // glance, on the strip where nothing else is pinned
    if (!gs.k.dead) plateIcon(ctx, 8 + gs.lives * 11 + 2, H - 11, gs)
    // the gifts on the strip (slice 2): fan / shield / cross, and the holy
    // light's burn-down bar — what the knight is wearing, at a glance
    let gx = 8 + gs.lives * 11 + 8
    if (gs.power.spread) {
        ctx.fillStyle = '#f08020'
        ctx.fillRect(gx, H - 8, 1, 3)
        ctx.fillRect(gx + 2, H - 10, 1, 5)
        ctx.fillRect(gx + 4, H - 8, 1, 3)
        ctx.fillStyle = '#f8d040'
        ctx.fillRect(gx, H - 8, 1, 1)
        ctx.fillRect(gx + 2, H - 10, 1, 1)
        ctx.fillRect(gx + 4, H - 8, 1, 1)
        gx += 8
    }
    if (gs.power.shield) {
        ctx.fillStyle = '#f8d048'
        ctx.fillRect(gx, H - 11, 5, 4)
        ctx.fillRect(gx + 1, H - 7, 3, 1)
        ctx.fillStyle = '#3858a8'
        ctx.fillRect(gx + 1, H - 10, 3, 3)
        gx += 8
    }
    if (gs.power.invT > 0) {
        ctx.fillStyle = '#f8d048'
        ctx.fillRect(gx + 1, H - 12, 2, 7)
        ctx.fillRect(gx - 1, H - 10, 6, 2)
        ctx.fillStyle = '#2a2a48'
        ctx.fillRect(gx - 1, H - 4, 7, 1)
        ctx.fillStyle = '#f8f8b0'
        ctx.fillRect(gx - 1, H - 4, Math.max(1, Math.round((7 * gs.power.invT) / 360)), 1)
    }
    const act = `ACT ${gs.loop + 1}`
    drawText(ctx, act, W - 8 - textWidth(act, 1), H - 12, 1, '#c8d0f0')
}