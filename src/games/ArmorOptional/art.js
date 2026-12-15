// ARMOR OPTIONAL — art.js · the look: a night rampart at NES scale (256×224),
// our own cast and our own stone. Pixel title: every mark is fillRect ink or a
// pixel disc — no assets, no smoothing, no gradients except the sky band.
// The sim owns the world; this file only paints it. The camera arrives as
// camX and every world-coordinate mark leaves by it (the HUD never does).

import { W, H, CFG, STAGE } from './sim.js'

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
    '/': '..#/..#/.#./#../#..',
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
    // the night sky band
    const sky = ctx.createLinearGradient(0, 0, 0, H)
    sky.addColorStop(0, '#07071e')
    sky.addColorStop(0.55, '#161238')
    sky.addColorStop(1, '#2a1e4e')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, W, H)

    // stars — fixed to the sky (infinitely far), twinkling on the tick clock
    for (let i = 0; i < 36; i++) {
        const sx = (i * 67 + 23) % 250 + 3
        const sy = (i * 41 + 11) % 118 + 6
        if (((tick + i * 29) % 90) < 55) {
            ctx.fillStyle = i % 3 ? '#c8d0f0' : '#8890c0'
            ctx.fillRect(sx, sy, i % 5 ? 1 : 2, 1)
        }
    }

    // the moon, with its two craters and a breath of glow
    ctx.globalAlpha = 0.08
    disc(ctx, 196, 30, 15, '#e8e4c8')
    ctx.globalAlpha = 1
    disc(ctx, 196, 30, 10, '#e8e4c8')
    ctx.fillStyle = '#c8c4a8'
    ctx.fillRect(192, 26, 3, 3)
    ctx.fillRect(198, 33, 2, 2)

    // the far castle — parallax 0.25, one lit window per tower
    const halfX = (wx) => Math.round(wx - camX * 0.25)
    ctx.fillStyle = '#101028'
    ctx.fillRect(0, 172, W, 18)
    for (let i = 0; i < 6; i++) {
        const tx = halfX(i * 150 + 30)
        if (tx < -80 || tx > W + 40) continue
        ctx.fillStyle = '#141432'
        ctx.fillRect(tx, 148, 26, 42)
        for (let c = 0; c < 4; c++) ctx.fillRect(tx + c * 7, 144, 4, 4)
        ctx.fillRect(tx + 11, 136, 4, 8)
        if (((tick >> 4) + i) % 7 !== 0) {
            ctx.globalAlpha = 0.85
            ctx.fillStyle = '#f8d048'
            ctx.fillRect(tx + 11, 158, 3, 4)
            ctx.globalAlpha = 1
        }
    }

    const x0 = camX - 8
    const x1 = camX + W + 8

    // the wall face below the walkway — staggered blocks, mortar lines
    ctx.fillStyle = '#3a4252'
    ctx.fillRect(x0 - camX, CFG.GROUND_Y + 2, x1 - x0, H - CFG.GROUND_Y - 2)
    let rowI = 0
    for (let wy = CFG.GROUND_Y + 4; wy < H - 16; wy += 6, rowI++) {
        ctx.fillStyle = '#2a3040'
        ctx.fillRect(x0 - camX, wy, x1 - x0, 1)
        ctx.fillStyle = '#333b4c'
        for (let wx = Math.floor(x0 / 12) * 12 + (rowI % 2) * 6; wx < x1; wx += 12) {
            ctx.fillRect(wx - camX, wy, 1, 6)
        }
    }

    // the walkway cap, per ground segment — slabs with grain
    for (const g of STAGE.ground) {
        const gx0 = Math.max(g.x0, x0)
        const gx1 = Math.min(g.x1, x1)
        if (gx1 <= gx0) continue
        const sx0 = gx0 - camX
        ctx.fillStyle = '#a8b0c0'
        ctx.fillRect(sx0, CFG.GROUND_Y, gx1 - gx0, 2)
        ctx.fillStyle = '#687080'
        for (let wx = Math.ceil(gx0 / 16) * 16; wx < gx1; wx += 16) ctx.fillRect(wx - camX, CFG.GROUND_Y, 1, 2)
        ctx.fillStyle = '#485060'
        ctx.fillRect(sx0, CFG.GROUND_Y + 2, gx1 - gx0, 1)
        ctx.fillStyle = '#8890a0'
        for (let wx = Math.ceil(gx0 / 7) * 7; wx < gx1; wx += 7) {
            if ((wx * 31) % 13 < 2) ctx.fillRect(wx - camX, CFG.GROUND_Y + 1, 1, 1)
        }
    }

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

    // the gate that ends the act — slice 5: in the yard it is SEALED behind
    // the knight (the portcullis is down), and the yard's far wall closes
    // the arena beyond the colossus
    paintGate(ctx, CFG.EXIT_X - camX, tick, gs.phase === 'boss')
    paintGate(ctx, CFG.STAGE_W - 8 - camX, tick, true)

    // the yard's dressing (slice 5): old bones stuck in the walkway — the
    // keeper's yard remembers every fight it has ended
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

    // wall torches on the face — every ~200px, flickering on the tick clock
    for (const tx of [96, 232, 432, 656]) {
        const sx = tx - camX
        if (sx < -8 || sx > W + 8) continue
        wallTorch(ctx, sx, 198, tick + tx)
    }

    // the warning bells — the stage's item surface (slice 2): struck by the
    // torch, they drop the gift
    for (const b of gs.bells) {
        if (!b.alive) continue
        if (b.x < x0 - 24 || b.x > x1 + 24) continue
        paintBell(ctx, b, camX, tick)
    }

    // the dropped gifts — falling or settled, they glow until taken
    for (const ic of gs.icons) paintIcon(ctx, ic, camX, tick)

    // the cast
    for (const s of gs.spikers) {
        if (!s.alive) continue
        if (s.x < x0 - 16 || s.x > x1 + 16) continue
        paintSpiker(ctx, s, camX)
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
    // the bell — it sways on a 4-beat clock, the clapper a beat behind
    const sway = [0, 1, 0, -1][(tick >> 4) % 4]
    const bx = sx + sway
    ctx.fillStyle = '#8a6428'
    ctx.fillRect(bx - 4, topY + 4, 8, 1)
    ctx.fillStyle = '#c89848'
    ctx.fillRect(bx - 4, topY + 5, 8, 4)
    ctx.fillRect(bx - 3, topY + 9, 6, 1)
    ctx.fillStyle = '#f0c868'
    ctx.fillRect(bx - 3, topY + 5, 2, 4)
    ctx.fillStyle = '#384050'
    ctx.fillRect(bx - 1 + sway, topY + 10, 2, 2)
    // the glint — every 90 ticks a spark says "strike me"
    if ((tick + b.x * 3) % 90 < 16) {
        ctx.fillStyle = '#f8f8b0'
        ctx.fillRect(bx + 2, topY + 6, 2, 2)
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
}

function wallTorch(ctx, x, y, phase) {
    ctx.fillStyle = '#404858'
    ctx.fillRect(x - 1, y + 4, 2, 4)
    const f = (phase >> 2) % 3
    ctx.fillStyle = '#f08020'
    ctx.fillRect(x - 2, y - 2 + (f === 1 ? 1 : 0), 4, 5)
    ctx.fillStyle = '#f8d040'
    ctx.fillRect(x - 1, y - 1, 2, 3)
    ctx.fillStyle = '#f8f8b0'
    ctx.fillRect(x - 1 + (f === 2 ? 1 : 0), y, 1, 1)
}

function paintGate(ctx, gx, tick, sealed = false) {
    if (gx < -40 || gx > W + 40) return
    // posts
    ctx.fillStyle = '#78808f'
    ctx.fillRect(gx - 14, 150, 8, 40)
    ctx.fillRect(gx + 6, 150, 8, 40)
    ctx.fillStyle = '#5a6270'
    for (let wy = 156; wy < 190; wy += 8) {
        ctx.fillRect(gx - 14, wy, 8, 1)
        ctx.fillRect(gx + 6, wy, 8, 1)
    }
    // lintel + cap
    ctx.fillStyle = '#78808f'
    ctx.fillRect(gx - 16, 144, 32, 6)
    ctx.fillStyle = '#8890a0'
    ctx.fillRect(gx - 18, 142, 36, 2)
    // the doorway
    ctx.fillStyle = '#0a0a18'
    ctx.fillRect(gx - 6, 150, 12, 40)
    // the banner — our crest: a gold chevron on red
    ctx.fillStyle = '#a02830'
    ctx.fillRect(gx - 4, 160, 8, 16)
    ctx.fillStyle = '#f8d048'
    ctx.fillRect(gx - 2, 164, 4, 2)
    ctx.fillRect(gx - 1, 166, 2, 4)
    // the portcullis — raised in peace; slice 5: DOWN when the act is sealed
    ctx.fillStyle = '#404858'
    if (sealed) {
        for (let by = 151; by < 190; by += 5) ctx.fillRect(gx - 6, by, 12, 2)
        for (let bx = gx - 5; bx < gx + 6; bx += 3) ctx.fillRect(bx, 150, 1, 40)
    } else {
        ctx.fillRect(gx - 6, 150, 12, 2)
        for (let bx = gx - 5; bx < gx + 6; bx += 3) ctx.fillRect(bx, 152, 1, 5)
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
function knightBody(ctx, k, tick, ox, oy) {
    const armored = k.armor === 1
    const skin = '#e0b088'
    const steel = '#c0c8d8'
    const steelM = '#8890a8'
    const steelD = '#586078'
    const ink = '#182030'
    const tunic = '#c83838'
    const trim = '#e8e0d0'
    const boot = '#684828'
    const pose = k.dead ? 'idle' : k.pose
    const runF = Math.floor(k.animT / 6) % 4
    // the collapse never bobs: the dead stand still until the fall says otherwise
    const bob = k.dead ? 0 : pose === 'run' ? (runF === 1 ? 1 : 0) : pose === 'idle' ? ((tick >> 4) % 2) : 0
    const x = ox
    const y = oy - bob

    // ---- legs (y-7 .. y) ----
    if (pose === 'jump') {
        ctx.fillStyle = armored ? steelM : skin
        ctx.fillRect(x - 4, y - 6, 3, 4)
        ctx.fillRect(x + 1, y - 5, 3, 3)
        ctx.fillStyle = armored ? steelD : boot
        ctx.fillRect(x - 4, y - 3, 3, 2)
        ctx.fillRect(x + 1, y - 3, 3, 2)
    } else if (pose === 'fall') {
        ctx.fillStyle = armored ? steelM : skin
        ctx.fillRect(x - 5, y - 6, 3, 5)
        ctx.fillRect(x + 2, y - 6, 3, 5)
        ctx.fillStyle = armored ? steelD : boot
        ctx.fillRect(x - 5, y - 2, 3, 2)
        ctx.fillRect(x + 2, y - 2, 3, 2)
    } else {
        // run: contact / pass / reach / pass — the legs alternate, the body bobs
        let backX = x - 4
        let frontX = x + 1
        let frontLift = 0
        if (pose === 'run') {
            if (runF === 0) { backX = x - 5; frontX = x + 2 }
            else if (runF === 2) { frontX = x + 3; frontLift = 1 }
        }
        ctx.fillStyle = armored ? steelM : skin
        ctx.fillRect(backX, y - 7, 3, 6)
        ctx.fillRect(frontX, y - 7 + frontLift, 3, 6 - frontLift)
        ctx.fillStyle = armored ? steelD : boot
        ctx.fillRect(backX, y - 2, 3, 2)
        ctx.fillRect(frontX, y - 2, 3, 2)
    }

    // ---- torso (y-14 .. y-7) ----
    if (armored) {
        ctx.fillStyle = steel
        ctx.fillRect(x - 5, y - 14, 10, 5)
        ctx.fillStyle = '#d8e0ec'
        ctx.fillRect(x - 5, y - 14, 10, 1)
        ctx.fillStyle = steelD
        ctx.fillRect(x - 5, y - 9, 10, 2)
        ctx.fillStyle = '#3858a8' // the blue tabard under the belt
        ctx.fillRect(x - 2, y - 9, 4, 4)
    } else if (k.dead) {
        // the undershorts: the signature look the collapse ends in (#7505) —
        // bare chest, white shorts, one red waistband
        ctx.fillStyle = skin
        ctx.fillRect(x - 5, y - 14, 10, 3)
        ctx.fillStyle = '#e8e4dc'
        ctx.fillRect(x - 5, y - 11, 10, 4)
        ctx.fillStyle = tunic
        ctx.fillRect(x - 5, y - 11, 10, 1)
    } else {
        ctx.fillStyle = tunic
        ctx.fillRect(x - 5, y - 14, 10, 6)
        ctx.fillStyle = trim
        ctx.fillRect(x - 5, y - 9, 10, 1)
    }

    // ---- arms ----
    const throwing = pose === 'throw' || k.throwT > 0
    ctx.fillStyle = armored ? steelM : skin
    if (throwing) {
        ctx.fillRect(x - 6, y - 13, 3, 4)          // back arm tucked
        ctx.fillStyle = armored ? steel : skin
        ctx.fillRect(x + 4, y - 13, 5, 2)          // the throw, extended
        ctx.fillRect(x + 8, y - 14, 2, 3)          // the hand
    } else if (pose === 'jump' || pose === 'fall') {
        ctx.fillRect(x - 6, y - 15, 3, 4)
        ctx.fillRect(x + 3, y - 15, 3, 4)
    } else {
        const swing = pose === 'run' && runF % 2 === 0 ? 1 : 0
        ctx.fillRect(x - 6, y - 13 + swing, 3, 4)
        ctx.fillRect(x + 3, y - 13 + (1 - swing), 3, 4)
    }

    // ---- head (y-20 .. y-14) ----
    if (armored) {
        ctx.fillStyle = steel
        ctx.fillRect(x - 4, y - 20, 8, 6)
        ctx.fillStyle = ink
        ctx.fillRect(x + 1, y - 18, 3, 2) // the visor slit, facing forward
        ctx.fillStyle = '#d84048'         // our crest
        ctx.fillRect(x - 2, y - 22, 4, 2)
        ctx.fillRect(x - 1, y - 23, 2, 1)
    } else {
        ctx.fillStyle = '#6a4420'
        ctx.fillRect(x - 4, y - 20, 8, 2) // hair
        ctx.fillStyle = skin
        ctx.fillRect(x - 4, y - 18, 8, 4)
        ctx.fillStyle = ink
        if (k.dead) ctx.fillRect(x + 1, y - 17, 2, 1) // the eye, closed
        else ctx.fillRect(x + 1, y - 17, 1, 1) // the eye
    }
}

export function paintKnight(ctx, k, tick, camX) {
    const sx = Math.round(k.x - camX)
    const sy = Math.round(k.y)
    // the mercy flash: he blinks while the grace burns off
    if (k.grace > 0 && !k.dead && (k.grace >> 2) % 2 === 1) return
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
        knightBody(ctx, k, tick, 0, 0)
        ctx.restore()
        return
    }
    ctx.translate(sx, sy)
    if (k.facing < 0) ctx.scale(-1, 1)
    knightBody(ctx, k, tick, 0, 0)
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

export function paintHud(ctx, gs, top) {
    const score = `SCORE ${pad6(gs.score)}`
    const hi = `HI ${pad6(top)}`
    drawText(ctx, score, (W - textWidth(score, 1)) / 2 + 1, 6, 1, '#0a0a18')
    drawText(ctx, score, (W - textWidth(score, 1)) / 2, 5, 1, '#f8d048')
    drawText(ctx, hi, 226 - textWidth(hi, 1) + 1, 14, 1, '#0a0a18')
    drawText(ctx, hi, 226 - textWidth(hi, 1), 13, 1, '#8890a8')

    // slice 5: the keeper's own readout — the colossus gets its bar, under
    // the score, top center, and only while the fight is live (the
    // corner-clearance law #2899: the HUD never covers the fight)
    if (gs.phase === 'boss' && gs.keeper) {
        const kp = gs.keeper
        const name = kp.form === 1 ? 'THE GATE KEEPER' : 'THE EMBER WITHIN'
        const nw = textWidth(name, 1)
        drawText(ctx, name, (W - nw) / 2 + 1, 15, 1, '#0a0a18')
        drawText(ctx, name, (W - nw) / 2, 14, 1, kp.form === 1 ? '#c8d0f0' : '#f8d048')
        const maxHp = kp.form === 1 ? CFG.KEEPER_HP : CFG.EMBER_HP
        const pw = maxHp * 6 - 2
        for (let i = 0; i < maxHp; i++) {
            ctx.fillStyle = i < kp.hp ? (kp.form === 1 ? '#c0c8d8' : '#f08020') : '#2a2a48'
            ctx.fillRect((W - pw) / 2 + i * 6, 22, 4, 3)
        }
    }

    ctx.fillStyle = '#0a0a18'
    ctx.fillRect(0, H - 16, W, 16)
    ctx.fillStyle = '#2a2a48'
    ctx.fillRect(0, H - 16, W, 1)
    for (let i = 0; i < gs.lives; i++) helmIcon(ctx, 8 + i * 11, H - 11)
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