// BLUE BLUR art — Headwind Hills at 320x224, every pixel generated in code.
// The bar (docs/ART.md): the MD-era look at a glance — saturated sky, two
// parallax hill layers, grain in the dirt, motion everywhere (clouds drift,
// windsocks wave, chevrons scroll, rings spin, thistles hop, Zeph's scarf
// streams). Nothing is copied from any original's assets; the palette and the
// shapes are ours. The shell paints particles/speed lines on top.

import {
    W, H, groundY, thistlePos, LOOP_X, LOOP_R, DRAFTS, TERRAIN, WORLD_W, GOAL_X,
} from './sim.js'

const PAL = {
    skyTop: '#28b8e8', skyMid: '#7adcF0', skyLow: '#c8f4e0',
    sun: '#fff6c0', sunGlow: 'rgba(255,246,192,0.35)',
    cloud: '#ffffff', cloudShade: '#d4eef8',
    farHill: '#2a9858', farHillTop: '#38b068', farHillShade: '#1e7a45',
    midHill: '#38b868', midHillTop: '#54d078', midHillShade: '#289048',
    sock: '#f0a030', sockPole: '#885028',
    grass: '#48d048', grassAlt: '#42ca42', grassEdge: '#88f070', grassMid: '#68e058', blade: '#5cdc54',
    dirt: '#c07838',
    loopBand: '#3888a0', loopEdge: '#185060', loopHi: '#88d8e8', rivet: '#d8f0f8', strut: '#286878',
    draftBase: '#184858', draftTop: '#286878', draftChev: '#48e0f0', draftGlow: 'rgba(168,248,255,0.5)',
    ringGold: '#f8d030', ringShade: '#c89018', ringGlint: '#fff8d0',
    thistle: '#b03878', thistleSpike: '#701848', thistleShade: '#802858',
    fur: '#28a8e0', furShade: '#1870a8', belly: '#f8e8c8',
    scarf: '#f0a030', scarfShade: '#c07818',
    strap: '#384050', lens: '#f8d030',
    boot: '#185868', sole: '#e8e8e8', glove: '#f0f0f0',
    signPost: '#885028', signPlate: '#f8d030', signEdge: '#c07818',
    hudText: '#ffffff', hudShadow: 'rgba(0,0,0,0.55)',
}

// ---------------------------------------------------------------- font ----
// A code-drawn 5x5 pixel face — the HUD and title speak in blocks, like the
// era's own type. Rows are 5-bit masks, MSB left.
const FONT = {
    A: [0x0e, 0x11, 0x1f, 0x11, 0x11], B: [0x1e, 0x11, 0x1e, 0x11, 0x1e],
    C: [0x0f, 0x10, 0x10, 0x10, 0x0f], D: [0x1e, 0x11, 0x11, 0x11, 0x1e],
    E: [0x1f, 0x10, 0x1e, 0x10, 0x1f], F: [0x1f, 0x10, 0x1e, 0x10, 0x10],
    G: [0x0f, 0x10, 0x13, 0x11, 0x0f], H: [0x11, 0x11, 0x1f, 0x11, 0x11],
    I: [0x1f, 0x04, 0x04, 0x04, 0x1f], J: [0x07, 0x02, 0x02, 0x12, 0x0c],
    K: [0x11, 0x12, 0x1c, 0x12, 0x11], L: [0x10, 0x10, 0x10, 0x10, 0x1f],
    M: [0x11, 0x1b, 0x15, 0x11, 0x11], N: [0x11, 0x19, 0x15, 0x13, 0x11],
    O: [0x0e, 0x11, 0x11, 0x11, 0x0e], P: [0x1e, 0x11, 0x1e, 0x10, 0x10],
    Q: [0x0e, 0x11, 0x15, 0x12, 0x0d], R: [0x1e, 0x11, 0x1e, 0x12, 0x11],
    S: [0x0f, 0x10, 0x0e, 0x01, 0x1e], T: [0x1f, 0x04, 0x04, 0x04, 0x04],
    U: [0x11, 0x11, 0x11, 0x11, 0x0e], V: [0x11, 0x11, 0x11, 0x0a, 0x04],
    W: [0x11, 0x11, 0x15, 0x1b, 0x11], X: [0x11, 0x0a, 0x04, 0x0a, 0x11],
    Y: [0x11, 0x0a, 0x04, 0x04, 0x04], Z: [0x1f, 0x02, 0x04, 0x08, 0x1f],
    '0': [0x0e, 0x13, 0x15, 0x19, 0x0e], '1': [0x04, 0x0c, 0x04, 0x04, 0x0e],
    '2': [0x1e, 0x01, 0x0e, 0x10, 0x1f], '3': [0x1e, 0x01, 0x0e, 0x01, 0x1e],
    '4': [0x12, 0x12, 0x1f, 0x02, 0x02], '5': [0x1f, 0x10, 0x1e, 0x01, 0x1e],
    '6': [0x0e, 0x10, 0x1e, 0x11, 0x0e], '7': [0x1f, 0x01, 0x02, 0x04, 0x04],
    '8': [0x0e, 0x11, 0x0e, 0x11, 0x0e], '9': [0x0e, 0x11, 0x0f, 0x01, 0x0e],
    ' ': [0, 0, 0, 0, 0], '×': [0x00, 0x0a, 0x04, 0x0a, 0x00],
    ':': [0x00, 0x04, 0x00, 0x04, 0x00], '!': [0x04, 0x04, 0x04, 0x00, 0x04],
    '?': [0x0e, 0x11, 0x06, 0x00, 0x04], '.': [0x00, 0x00, 0x00, 0x00, 0x04],
    ',': [0x00, 0x00, 0x00, 0x04, 0x08], '-': [0x00, 0x00, 0x0e, 0x00, 0x00],
    "'": [0x04, 0x04, 0x00, 0x00, 0x00], '/': [0x01, 0x02, 0x04, 0x08, 0x10],
    '(': [0x02, 0x04, 0x04, 0x04, 0x02], ')': [0x08, 0x04, 0x04, 0x04, 0x08],
}

export function textWidth(str, scale = 1) {
    return str.length * 6 * scale - scale
}

export function text5(ctx, str, x, y, col, scale = 1, shadow = null) {
    const s = String(str).toUpperCase()
    const draw = (ox, oy, color) => {
        ctx.fillStyle = color
        let cx = x + ox
        for (const ch of s) {
            const g = FONT[ch] || FONT['?']
            for (let r = 0; r < 5; r++) {
                const row = g[r]
                if (!row) continue
                for (let b = 0; b < 5; b++) {
                    if (row & (1 << (4 - b))) ctx.fillRect(cx + b * scale, y + oy + r * scale, scale, scale)
                }
            }
            cx += 6 * scale
        }
    }
    if (shadow) draw(1, 1, shadow)
    draw(0, 0, col)
}

// ------------------------------------------------------------- terrain ----
let dirtTile = null
let dirtTried = false
let dirtPattern = null
let dirtCtx = null

function makeDirtTile() {
    if (typeof document === 'undefined') return null // headless checks paint flat dirt
    const t = document.createElement('canvas')
    t.width = 64
    t.height = 64
    const c = t.getContext('2d')
    c.fillStyle = PAL.dirt
    c.fillRect(0, 0, 64, 64)
    // seeded speckle — the grain is deterministic, like the sim
    let seed = 0x5eed
    const rnd = () => {
        seed = (seed + 0x6d2b79f5) >>> 0
        let z = seed
        z = Math.imul(z ^ (z >>> 15), z | 1)
        z ^= z + Math.imul(z ^ (z >>> 7), z | 61)
        return ((z ^ (z >>> 14)) >>> 0) / 4294967296
    }
    const tones = ['#a05828', '#d89050', '#985020', '#cc8444']
    for (let i = 0; i < 260; i++) {
        c.fillStyle = tones[(rnd() * tones.length) | 0]
        const sz = rnd() < 0.75 ? 1 : 2
        c.fillRect((rnd() * 64) | 0, (rnd() * 64) | 0, sz, sz)
    }
    for (let i = 0; i < 7; i++) {
        c.fillStyle = '#885028'
        const rx = (rnd() * 60) | 0, ry = (rnd() * 60) | 0
        c.fillRect(rx, ry, 3, 2)
        c.fillStyle = '#a86838'
        c.fillRect(rx, ry, 2, 1)
    }
    // faint strata so the dirt reads in layers, not noise alone
    c.fillStyle = 'rgba(120,60,20,0.25)'
    c.fillRect(0, 18, 64, 2)
    c.fillRect(0, 43, 64, 2)
    return t
}

function terrainPath(ctx, camX) {
    ctx.beginPath()
    ctx.moveTo(-4, H + 4)
    for (const s of TERRAIN) {
        if (s.x1 < camX - 4 || s.x0 > camX + W + 4) continue
        ctx.lineTo(s.x0 - camX, s.y0)
        ctx.lineTo(s.x1 - camX, s.y1)
    }
    ctx.lineTo(W + 4, H + 4)
    ctx.closePath()
}

function paintTerrain(ctx, s, camX) {
    if (dirtTile === null && !dirtTried) {
        dirtTried = true
        dirtTile = makeDirtTile()
    }
    const ctxp = ctx
    if (dirtTile && dirtCtx !== ctxp) {
        dirtCtx = ctxp
        dirtPattern = ctxp.createPattern(dirtTile, 'repeat')
    }
    // dirt body with the grain, scrolled with the camera
    ctx.save()
    terrainPath(ctx, camX)
    if (dirtPattern && dirtPattern.setTransform) {
        dirtPattern.setTransform(new DOMMatrix().translate(-camX, 0))
        ctx.fillStyle = dirtPattern
    } else {
        ctx.fillStyle = PAL.dirt
    }
    ctx.fill()
    // depth shade toward the bottom of the world
    const g = ctx.createLinearGradient(0, 150, 0, H)
    g.addColorStop(0, 'rgba(30,14,6,0)')
    g.addColorStop(1, 'rgba(30,14,6,0.4)')
    ctx.fillStyle = g
    ctx.fill()
    ctx.restore()
    // grass cap, per column — stepped on slopes, which is the pixel look
    for (let sx = 0; sx < W; sx++) {
        const wx = camX + sx
        const gy = Math.round(groundY(wx))
        const alt = ((wx >> 2) & 1) === 0
        ctx.fillStyle = alt ? PAL.grass : PAL.grassAlt
        ctx.fillRect(sx, gy, 1, 7)
        ctx.fillStyle = PAL.grassEdge
        ctx.fillRect(sx, gy, 1, 1)
        ctx.fillStyle = PAL.grassMid
        ctx.fillRect(sx, gy + 1, 1, 1)
        // sparse blades above the surface, keyed to the world position
        const h = (Math.imul(wx | 0, 2654435761) >>> 0) % 23
        if (h < 2) {
            ctx.fillStyle = PAL.blade
            ctx.fillRect(sx, gy - 2, 1, 2)
        }
    }
}

// ---------------------------------------------------------------- hills ----
// 2x2 checkerboard dither patterns, cached per (base|tone) pair — the MD
// shading vocabulary: tone transitions are dithered, never banded gradients.
// Returns null headless (checks paint flat); the caller skips the band.
const ditherPat = new Map()
function ditherFor(ctx, base, tone) {
    const key = base + '|' + tone
    if (ditherPat.has(key)) return ditherPat.get(key)
    let p = null
    if (typeof document !== 'undefined') {
        const t = document.createElement('canvas')
        t.width = 2
        t.height = 2
        const c = t.getContext('2d')
        c.fillStyle = base
        c.fillRect(0, 0, 2, 2)
        c.fillStyle = tone
        c.fillRect(0, 0, 1, 1)
        c.fillRect(1, 1, 1, 1)
        p = ctx.createPattern(t, 'repeat')
    }
    ditherPat.set(key, p)
    return p
}

function paintHill(ctx, camX, o) {
    const ridgeY = (sx) => o.ridge(camX * o.par + sx)
    ctx.beginPath()
    ctx.moveTo(0, o.baseY)
    for (let sx = 0; sx <= W; sx += 4) ctx.lineTo(sx, ridgeY(sx))
    ctx.lineTo(W, o.baseY)
    ctx.closePath()
    ctx.fillStyle = o.base
    ctx.fill()
    ctx.save()
    ctx.clip()
    // rim light: the top tone dithered down from the ridge, 7px deep
    const top = ditherFor(ctx, o.base, o.top)
    if (top) {
        ctx.strokeStyle = top
        ctx.lineWidth = 7
        ctx.beginPath()
        for (let sx = 0; sx <= W; sx += 4) {
            if (sx === 0) ctx.moveTo(sx, ridgeY(sx))
            else ctx.lineTo(sx, ridgeY(sx))
        }
        ctx.stroke()
    }
    // wind-combed contour streaks — the gale's fingerprint on the slopes
    ctx.strokeStyle = o.shade
    ctx.lineWidth = 1
    ctx.globalAlpha = 0.45
    for (let b = 0; b < 3; b++) {
        ctx.beginPath()
        for (let sx = 0; sx <= W; sx += 4) {
            const y = ridgeY(sx) + 10 + b * 12 + Math.sin((camX * o.par + sx) * 0.05 + b * 2.1) * 2
            if (sx === 0) ctx.moveTo(sx, y)
            else ctx.lineTo(sx, y)
        }
        ctx.stroke()
    }
    ctx.globalAlpha = 1
    // shade dither where this layer meets the next
    const bot = ditherFor(ctx, o.base, o.shade)
    if (bot) {
        ctx.fillStyle = bot
        ctx.fillRect(0, o.baseY - 20, W, 20)
    }
    ctx.restore()
    // crisp ridge line last, over everything
    ctx.beginPath()
    for (let sx = 0; sx <= W; sx += 4) {
        if (sx === 0) ctx.moveTo(sx, ridgeY(sx))
        else ctx.lineTo(sx, ridgeY(sx))
    }
    ctx.strokeStyle = o.rim
    ctx.lineWidth = 1.5
    ctx.stroke()
}

// ---------------------------------------------------------------- sky -----
function paintSky(ctx, camX, tick) {
    const g = ctx.createLinearGradient(0, 0, 0, 170)
    g.addColorStop(0, PAL.skyTop)
    g.addColorStop(0.62, PAL.skyMid)
    g.addColorStop(1, PAL.skyLow)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    // sun with a soft halo — kept clear of the HUD corners
    ctx.fillStyle = PAL.sunGlow
    ctx.beginPath()
    ctx.arc(252, 40, 22, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = PAL.sun
    ctx.beginPath()
    ctx.arc(252, 40, 13, 0, Math.PI * 2)
    ctx.fill()
    // drifting cloud banks (parallax 0.2 + their own slow drift)
    for (let i = 0; i < 5; i++) {
        const cx = ((i * 137 + 40 - camX * 0.2 - tick * 0.06) % (W + 120) + W + 120) % (W + 120) - 60
        const cy = 26 + (i % 3) * 22
        ctx.fillStyle = PAL.cloud
        ctx.beginPath()
        ctx.arc(cx, cy, 11, 0, Math.PI * 2)
        ctx.arc(cx + 12, cy - 4, 9, 0, Math.PI * 2)
        ctx.arc(cx + 24, cy, 10, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = PAL.cloudShade
        ctx.fillRect(cx - 8, cy + 6, 38, 3)
    }
    // far + mid hills — same silhouettes, but now shaded in the MD language:
    // a dithered rim-light band under the ridge, wind-combed contour streaks
    // combed down the slopes, and a dithered shade band where the layers meet.
    paintHill(ctx, camX, {
        par: 0.3, baseY: 170,
        ridge: (wx) => 158 - (34 + 16 * Math.sin(wx * 0.021) + 9 * Math.sin(wx * 0.047 + 2)),
        base: PAL.farHill, top: PAL.farHillTop, shade: PAL.farHillShade, rim: PAL.farHillTop,
    })
    // mid hills with windsocks — the hills that own the wind
    paintHill(ctx, camX, {
        par: 0.55, baseY: 190,
        ridge: (wx) => 176 - (44 + 22 * Math.sin(wx * 0.014 + 1) + 12 * Math.sin(wx * 0.036)),
        base: PAL.midHill, top: PAL.midHillTop, shade: PAL.midHillShade, rim: PAL.midHillTop,
    })
    // windsocks planted on the mid ridge, waving with the gale
    for (let k = 0; k < 6; k++) {
        const wx = k * 470 + 180
        const sx = wx - camX * 0.55
        if (sx < -20 || sx > W + 20) continue
        const ridgeY = 176 - (44 + 22 * Math.sin(wx * 0.014 + 1) + 12 * Math.sin(wx * 0.036))
        ctx.strokeStyle = PAL.sockPole
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.moveTo(sx, ridgeY + 2)
        ctx.lineTo(sx, ridgeY - 14)
        ctx.stroke()
        const wave = Math.sin(tick * 0.09 + k * 1.7) * 2.5
        ctx.fillStyle = PAL.sock
        ctx.beginPath()
        ctx.moveTo(sx, ridgeY - 14)
        ctx.lineTo(sx + 8, ridgeY - 12 + wave * 0.5)
        ctx.lineTo(sx + 7, ridgeY - 9 + wave)
        ctx.lineTo(sx, ridgeY - 10)
        ctx.closePath()
        ctx.fill()
    }
}

// ----------------------------------------------------------- furniture ---
function paintDrafts(ctx, s, camX, tick) {
    for (let i = 0; i < DRAFTS.length; i++) {
        const d = DRAFTS[i]
        if (d.x1 < camX - 8 || d.x0 > camX + W + 8) continue
        const active = s.draftFx[i] > 0
        for (let sx = Math.max(0, d.x0 - camX | 0); sx < Math.min(W, d.x1 - camX + 1); sx++) {
            const gy = Math.round(groundY(camX + sx))
            ctx.fillStyle = PAL.draftBase
            ctx.fillRect(sx, gy + 1, 1, 5)
            ctx.fillStyle = PAL.draftTop
            ctx.fillRect(sx, gy + 1, 1, 1)
        }
        // scrolling chevrons — the strip itself points the way
        const phase = (tick * 1.4) % 16
        for (let cx = d.x0 + phase - 16; cx < d.x1; cx += 16) {
            const sx = cx - camX
            if (sx < -6 || sx > W + 6) continue
            const gy = Math.round(groundY(Math.max(d.x0, Math.min(d.x1, cx))))
            ctx.fillStyle = PAL.draftChev
            ctx.fillRect(sx, gy + 2, 2, 1)
            ctx.fillRect(sx + 2, gy + 3, 2, 1)
            ctx.fillRect(sx, gy + 4, 2, 1)
        }
        if (active) {
            ctx.fillStyle = PAL.draftGlow
            for (let sx = Math.max(0, d.x0 - camX | 0); sx < Math.min(W, d.x1 - camX + 1); sx++) {
                const gy = Math.round(groundY(camX + sx))
                ctx.fillRect(sx, gy - 3, 1, 4)
            }
        }
    }
}

function paintLoop(ctx, s, camX, tick) {
    const lx = LOOP_X - camX
    if (lx < -LOOP_R - 60 || lx > W + LOOP_R + 60) return
    const baseY = groundY(LOOP_X)
    const cy = baseY - LOOP_R
    // A-frame struts and base plate behind the ring
    ctx.strokeStyle = PAL.strut
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(lx - 36, baseY)
    ctx.lineTo(lx - 10, cy + 18)
    ctx.moveTo(lx + 36, baseY)
    ctx.lineTo(lx + 10, cy + 18)
    ctx.moveTo(lx - 26, baseY - 16)
    ctx.lineTo(lx + 26, baseY - 16)
    ctx.stroke()
    ctx.fillStyle = PAL.loopEdge
    ctx.fillRect(lx - 40, baseY - 2, 80, 4)
    // the ring: band, edges, highlight arc, rivets
    ctx.strokeStyle = PAL.loopBand
    ctx.lineWidth = 8
    ctx.beginPath()
    ctx.arc(lx, cy, LOOP_R, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = PAL.loopEdge
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.arc(lx, cy, LOOP_R + 4, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(lx, cy, LOOP_R - 4, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = PAL.loopHi
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.arc(lx, cy, LOOP_R, -2.5, -0.8)
    ctx.stroke()
    ctx.fillStyle = PAL.rivet
    for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2
        ctx.fillRect(lx + Math.cos(a) * LOOP_R - 1, cy + Math.sin(a) * LOOP_R - 1, 2, 2)
    }
    // entry chevrons on the apron, pointing into the loop
    const blink = (tick >> 4) % 2 === 0
    if (blink) {
        ctx.fillStyle = PAL.draftChev
        for (let k = 0; k < 3; k++) {
            const sx = lx - 30 - k * 12
            const gy = Math.round(groundY(LOOP_X - 30 - k * 12))
            ctx.fillRect(sx, gy + 2, 2, 1)
            ctx.fillRect(sx + 2, gy + 3, 2, 1)
            ctx.fillRect(sx, gy + 4, 2, 1)
        }
    }
}

function paintGoal(ctx, s, camX, tick) {
    const gx = GOAL_X - camX
    if (gx < -40 || gx > W + 40) return
    const gy = Math.round(groundY(GOAL_X))
    ctx.fillStyle = PAL.signPost
    ctx.fillRect(gx - 1, gy - 26, 3, 26)
    // the plate spins while the act books
    const spin = s.phase === 'clear' || s.phase === 'won'
        ? Math.abs(Math.cos(tick * 0.15))
        : 1
    ctx.save()
    ctx.translate(gx, gy - 32)
    ctx.scale(Math.max(0.15, spin), 1)
    ctx.fillStyle = PAL.signEdge
    ctx.fillRect(-16, -8, 32, 16)
    ctx.fillStyle = PAL.signPlate
    ctx.fillRect(-15, -7, 30, 14)
    text5(ctx, 'GOAL', -11, -3, PAL.signEdge, 1)
    ctx.restore()
    // wind vane on top
    ctx.fillStyle = PAL.rivet
    const vane = Math.sin(tick * 0.06) * 3
    ctx.beginPath()
    ctx.moveTo(gx, gy - 40)
    ctx.lineTo(gx + 7, gy - 38 + vane * 0.4)
    ctx.lineTo(gx, gy - 36)
    ctx.closePath()
    ctx.fill()
}

// --------------------------------------------------------------- actors ---
function paintRingShape(ctx, x, y, frame, alpha = 1) {
    const scaleX = [1, 0.66, 0.25, 0.66][frame % 4]
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.translate(x, y)
    ctx.scale(scaleX, 1)
    ctx.strokeStyle = PAL.ringShade
    ctx.lineWidth = 3.4
    ctx.beginPath()
    ctx.arc(0, 0.6, 6, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = PAL.ringGold
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(0, 0, 6, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
    if (scaleX > 0.5) {
        ctx.fillStyle = PAL.ringGlint
        ctx.fillRect(x - 4, y - 5, 2, 2)
    }
}

function paintRings(ctx, s, camX, tick) {
    for (const r of s.ringList) {
        if (r.taken) continue
        const sx = r.x - camX
        if (sx < -12 || sx > W + 12) continue
        const bob = Math.sin(tick / 9 + r.x * 0.05) * 1.5
        const gy = Math.round(groundY(r.x))
        ctx.fillStyle = 'rgba(0,0,0,0.15)'
        ctx.beginPath()
        ctx.ellipse(sx, gy + 2, 5, 1.6, 0, 0, Math.PI * 2)
        ctx.fill()
        paintRingShape(ctx, sx, r.y + bob, (tick / 6 + r.x * 0.1) | 0)
    }
    for (const sr of s.scatter) {
        const sx = sr.x - camX
        if (sx < -12 || sx > W + 12) continue
        const alpha = sr.ttl < 60 ? sr.ttl / 60 : 1
        paintRingShape(ctx, sx, sr.y, (tick / 3 + sr.spin * 3) | 0, alpha)
    }
}

function paintThistles(ctx, s, camX, tick) {
    for (const t of s.thistles) {
        if (!t.alive) continue
        const tp = thistlePos(t, tick)
        const sx = tp.x - camX
        if (sx < -20 || sx > W + 20) continue
        const gy = Math.round(groundY(tp.x))
        const hopFrac = Math.min(1, (gy - tp.y) / 26)
        // shadow tightens as the bur rises
        ctx.fillStyle = `rgba(0,0,0,${0.22 - hopFrac * 0.12})`
        ctx.beginPath()
        ctx.ellipse(sx, gy + 2, 7 - hopFrac * 2.5, 2, 0, 0, Math.PI * 2)
        ctx.fill()
        const y = tp.y - 8
        const squash = hopFrac < 0.15 ? 0.82 : 1
        ctx.save()
        ctx.translate(sx, y)
        ctx.scale(1, squash)
        // spikes radiate, slow spin
        ctx.strokeStyle = PAL.thistleSpike
        ctx.lineWidth = 2.4
        const spin = tick * 0.02 + t.hop
        for (let k = 0; k < 8; k++) {
            const a = spin + (k / 8) * Math.PI * 2
            ctx.beginPath()
            ctx.moveTo(Math.cos(a) * 5, Math.sin(a) * 5)
            ctx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11)
            ctx.stroke()
        }
        // body + shade
        ctx.fillStyle = PAL.thistle
        ctx.beginPath()
        ctx.arc(0, 0, 7.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = PAL.thistleShade
        ctx.beginPath()
        ctx.arc(1.5, 2, 6, 0.4, Math.PI - 0.4)
        ctx.fill()
        // eyes track the runner — readable menace
        const look = Math.sign(s.player.x - tp.x) * 1.2
        ctx.fillStyle = '#f8f8f8'
        ctx.beginPath()
        ctx.ellipse(-2.6, -1.5, 2, 2.4, 0, 0, Math.PI * 2)
        ctx.ellipse(2.6, -1.5, 2, 2.4, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = '#200818'
        ctx.fillRect(-3 + look, -2.2, 1.6, 1.8)
        ctx.fillRect(2 + look, -2.2, 1.6, 1.8)
        ctx.restore()
    }
}

// Zeph — a blue wind-courier hare: goggles on the forehead, an ochre scarf
// that streams with speed, ears swept back by the run. Poses: idle, a 4-frame
// run cycle, the spin ball (airborne), ghosts at speed, the hit flicker.
function zephBall(ctx, x, y, ang, alpha) {
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.translate(x, y - 11)
    ctx.fillStyle = PAL.fur
    ctx.beginPath()
    ctx.arc(0, 0, 10, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = PAL.furShade
    ctx.lineWidth = 3
    for (let k = 0; k < 3; k++) {
        const a = ang + (k / 3) * Math.PI * 2
        ctx.beginPath()
        ctx.moveTo(Math.cos(a) * 3, Math.sin(a) * 3)
        ctx.lineTo(Math.cos(a) * 9, Math.sin(a) * 9)
        ctx.stroke()
    }
    // the scarf wraps the ball; an ear nub breaks the silhouette
    ctx.strokeStyle = PAL.scarf
    ctx.lineWidth = 2.5
    ctx.beginPath()
    ctx.arc(0, 0, 10, ang + 0.6, ang + 2.2)
    ctx.stroke()
    ctx.fillStyle = PAL.furShade
    ctx.beginPath()
    ctx.arc(Math.cos(ang + 3.6) * 8, Math.sin(ang + 3.6) * 8, 2.4, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.arc(0, 0, 8, -2.4, -1.5)
    ctx.stroke()
    ctx.restore()
}

function zephRunner(ctx, x, y, p, tick, alpha) {
    const f = p.facing
    const spd = Math.abs(p.vx)
    const frame = (p.runPhase | 0) % 4
    const moving = spd > 0.5
    const bob = moving ? (frame === 1 || frame === 3 ? -1 : 0) : Math.sin(tick / 26) > 0.6 ? -1 : 0
    ctx.save()
    ctx.globalAlpha = alpha
    // shadow
    const gy = Math.round(groundY(p.x))
    ctx.fillStyle = 'rgba(0,0,0,0.18)'
    ctx.beginPath()
    ctx.ellipse(x, gy + 2, 7, 2, 0, 0, Math.PI * 2)
    ctx.fill()
    const lean = moving ? Math.min(3, spd * 0.35) : 0
    const hy = y - 25 + bob // head center
    // scarf — a stroked curve streaming behind, amplitude with speed; at a
    // standstill it hangs off the shoulders instead of flying straight
    const droop = Math.max(0, 1 - spd / 3)
    ctx.strokeStyle = PAL.scarfShade
    ctx.lineWidth = 4.5
    ctx.beginPath()
    ctx.moveTo(x - f * 2, y - 20 + bob)
    for (let i = 1; i <= 4; i++) {
        const sx = x - f * (2 + i * 4.6) - f * lean * 0.4
        const sy = y - 20 + bob + Math.sin(tick * 0.28 + i * 0.9) * (0.7 + spd * 0.2) * (0.4 + i * 0.3) - i * spd * 0.14 + droop * i * i * 0.55
        ctx.lineTo(sx, sy)
    }
    ctx.stroke()
    ctx.strokeStyle = PAL.scarf
    ctx.lineWidth = 3
    ctx.stroke()
    // legs — two chunky limbs on a 4-frame cycle
    const legPairs = [
        [[6, 0], [-6, -1]],
        [[1.5, 0], [-2.5, 0]],
        [[-6, 0], [6, -1]],
        [[-2.5, 0], [1.5, 0]],
    ][frame]
    ctx.strokeStyle = PAL.furShade
    ctx.lineWidth = 3.4
    for (const [dx, dy] of legPairs) {
        ctx.beginPath()
        ctx.moveTo(x, y - 13 + bob)
        ctx.lineTo(x + f * dx, y + dy - 1)
        ctx.stroke()
        // boot
        ctx.fillStyle = PAL.boot
        ctx.fillRect(x + f * dx - 3, y + dy - 4, 6, 3)
        ctx.fillStyle = PAL.sole
        ctx.fillRect(x + f * dx - 3, y + dy - 1, 6, 1)
    }
    // tail
    ctx.fillStyle = PAL.belly
    ctx.beginPath()
    ctx.arc(x - f * 7, y - 13 + bob + Math.sin(tick / 7) * 0.8, 2.6, 0, Math.PI * 2)
    ctx.fill()
    // body + belly
    ctx.fillStyle = PAL.fur
    ctx.beginPath()
    ctx.ellipse(x + f * lean * 0.5, y - 17 + bob, 6.5, 8, f * lean * 0.06, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = PAL.belly
    ctx.beginPath()
    ctx.ellipse(x + f * (2 + lean * 0.5), y - 15 + bob, 3.6, 5, 0, 0, Math.PI * 2)
    ctx.fill()
    // arms swing against the legs
    ctx.strokeStyle = PAL.fur
    ctx.lineWidth = 2.6
    const armDx = moving ? (frame === 0 ? -5 : frame === 2 ? 5 : frame === 1 ? -3 : 3) : -1
    ctx.beginPath()
    ctx.moveTo(x + f * lean * 0.5, y - 19 + bob)
    ctx.lineTo(x + f * armDx, y - 14 + bob)
    ctx.stroke()
    ctx.fillStyle = PAL.glove
    ctx.beginPath()
    ctx.arc(x + f * armDx, y - 13 + bob, 2, 0, Math.PI * 2)
    ctx.fill()
    // head
    ctx.fillStyle = PAL.fur
    ctx.beginPath()
    ctx.arc(x + f * (2.5 + lean), hy, 6.5, 0, Math.PI * 2)
    ctx.fill()
    // ears swept back — longer and flatter with speed
    const earLen = 7 + spd * 0.9
    const earLift = 5 - Math.min(4, spd * 0.5)
    ctx.fillStyle = PAL.fur
    for (const off of [-1.5, 1.5]) {
        ctx.beginPath()
        ctx.moveTo(x + f * (1 + lean) + off, hy - 4)
        ctx.lineTo(x - f * earLen + off * 2, hy - 4 - earLift + Math.sin(tick * 0.2 + off) * 1.2)
        ctx.lineTo(x - f * (earLen - 2) + off * 2, hy - 1 - earLift * 0.5)
        ctx.closePath()
        ctx.fill()
    }
    ctx.fillStyle = PAL.belly
    ctx.beginPath()
    ctx.moveTo(x + f * (1.5 + lean), hy - 4)
    ctx.lineTo(x - f * (earLen - 2.5), hy - 3.6 - earLift * 0.8)
    ctx.lineTo(x - f * (earLen - 3.5), hy - 1.6 - earLift * 0.4)
    ctx.closePath()
    ctx.fill()
    // muzzle + nose
    ctx.fillStyle = PAL.belly
    ctx.beginPath()
    ctx.ellipse(x + f * (6 + lean), hy + 2, 3.4, 2.6, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#203040'
    ctx.fillRect(x + f * (8.4 + lean), hy + 1, 1.6, 1.6)
    // eye — a blink now and then
    const blink = (tick % 150) < 6 && !moving
    ctx.fillStyle = '#f8f8f8'
    ctx.beginPath()
    ctx.ellipse(x + f * (4.5 + lean), hy - 1.5, 2.2, blink ? 0.5 : 2.6, 0, 0, Math.PI * 2)
    ctx.fill()
    if (!blink) {
        ctx.fillStyle = '#183048'
        ctx.fillRect(x + f * (5 + lean), hy - 2.4, 1.6, 2)
    }
    // goggles pushed up on the forehead
    ctx.fillStyle = PAL.strap
    ctx.fillRect(x + f * (lean - 3), hy - 6.5, f > 0 ? 8 : 8, 2)
    ctx.fillStyle = PAL.lens
    ctx.beginPath()
    ctx.arc(x + f * (1 + lean), hy - 5.5, 2.1, 0, Math.PI * 2)
    ctx.arc(x + f * (5 + lean), hy - 5.5, 2.1, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = PAL.ringGlint
    ctx.fillRect(x + f * (0.4 + lean), hy - 6.4, 1, 1)
    ctx.restore()
}

function paintZeph(ctx, s, camX, tick) {
    const p = s.player
    const sx = p.x - camX
    // the hit flicker — Zeph blinks out of phase while invulnerable
    if (p.invuln > 0 && (tick >> 2) % 2 === 0 && s.phase === 'run') return
    if (s.phase === 'dead') {
        zephBall(ctx, sx, p.y, tick * 0.3, 1)
        return
    }
    if (!p.grounded || p.looping) {
        // ghosts at speed, then the spin ball
        if (Math.abs(p.vx) > 8) {
            zephBall(ctx, sx - p.facing * 8, p.y, tick * 0.35 - 0.5, 0.22)
            zephBall(ctx, sx - p.facing * 15, p.y, tick * 0.35 - 1, 0.1)
        }
        zephBall(ctx, sx, p.y, (p.runPhase * 2 + tick * 0.25) % (Math.PI * 2), 1)
        return
    }
    if (Math.abs(p.vx) > 8) {
        zephRunner(ctx, sx - p.facing * 7, p.y, p, tick, 0.22)
        zephRunner(ctx, sx - p.facing * 13, p.y, p, tick, 0.1)
    }
    zephRunner(ctx, sx, p.y, p, tick, 1)
}

// ---------------------------------------------------------------- frame ---
export function paintWorld(ctx, s, camX, tick) {
    paintSky(ctx, camX, tick)
    paintTerrain(ctx, s, camX)
    paintDrafts(ctx, s, camX, tick)
    paintLoop(ctx, s, camX, tick)
    paintGoal(ctx, s, camX, tick)
    paintRings(ctx, s, camX, tick)
    paintThistles(ctx, s, camX, tick)
    // speed lines behind a fast Zeph
    const spd = Math.abs(s.player.vx)
    if (spd > 7 && s.phase === 'run') {
        ctx.fillStyle = 'rgba(255,255,255,0.4)'
        const px = s.player.x - camX
        for (let i = 0; i < 6; i++) {
            const ly = 46 + ((tick * 13 + i * 41) % 130)
            const len = 10 + spd * 2 + (i % 3) * 6
            const lx = px - s.player.facing * (14 + (i % 3) * 9) - (s.player.facing > 0 ? len : 0)
            ctx.fillRect(lx, ly, len, 1)
        }
    }
    paintZeph(ctx, s, camX, tick)
}

export function paintHud(ctx, s) {
    // corner-clear: rings start at x=84, the score ends at x=290 (GAME-SHELL #2899)
    // ring icon + count
    ctx.strokeStyle = PAL.ringGold
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(89, 10, 4, 0, Math.PI * 2)
    ctx.stroke()
    text5(ctx, `×${String(s.rings).padStart(2, '0')}`, 97, 7, PAL.hudText, 1, PAL.hudShadow)
    // lives — small Zeph heads
    for (let i = 0; i < s.lives; i++) {
        const lx = 140 + i * 9
        ctx.fillStyle = PAL.fur
        ctx.beginPath()
        ctx.arc(lx, 10, 3, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = PAL.furShade
        ctx.fillRect(lx - 3, 6, 2, 3)
        ctx.fillRect(lx + 1, 6, 2, 3)
    }
    // score, right-aligned clear of the corner reserve
    const str = `SCORE ${String(s.score).padStart(6, '0')}`
    text5(ctx, str, 290 - textWidth(str, 1), 7, PAL.hudText, 1, PAL.hudShadow)
}
