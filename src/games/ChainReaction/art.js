// CHAIN REACTION art — the jelly well, drawn in code (docs/ART.md: original
// art only; the cast is invented here, never the original's characters).
// Four colors, each with its own crest silhouette, a two-tone shade ramp, a
// face that blinks and goes "o" when it pops, squash-and-stretch on landing,
// a gravity slide, and a chain callout that scales up over the well.

import { COLS, ROWS, POP_TICKS, SETTLE_TICKS, NUISANCE } from './sim.js'

export const CELL = 16
export const BOARD_W = COLS * CELL   // 96
export const BOARD_H = ROWS * CELL   // 192
export const BOARD_Y = 48
export const P_X = 40, C_X = 184     // the two wells

// color ramp: [light, base, dark] per color index 1..4 — our own mix
export const RAMPS = [
    null,
    ['#ff9a8c', '#e83a4a', '#8e1f2c'], // 1 R — the fin
    ['#a4ffb0', '#34c848', '#177a2e'], // 2 G — the ears
    ['#9adcff', '#2e8ce8', '#174e96'], // 3 B — the drop tip
    ['#ffec9e', '#f8c820', '#a8820e'], // 4 Y — the crown
    ['#efeaf8', '#b0a8cc', '#6e6690'], // 5 STONE — the nuisance: no crest, no gloss
]

export function makeFx() {
    return {
        t: 0,
        // the cabinet night carries jelly bubbles in the well hues, not stars —
        // the frame belongs to this game's own palette (#8997 sameness test)
        stars: Array.from({ length: 34 }, (_, k) => ({
            x: Math.random() * 320, y: Math.random() * 256,
            s: 0.08 + Math.random() * 0.25, a: 0.1 + Math.random() * 0.25,
            r: 0.8 + Math.random() * 1.2, i: k % 4,
        })),
        parts: [],
        callout: null,       // { text, t, col }
        squash: { p: 0, c: 0 },
        popFlash: { p: 0, c: 0 },
        falls: { p: [], c: [] },
        rise: { p: [], c: [] },   // stone sliding up through the floor
        arrows: [],               // send-rail chevrons: chain -> the well that receives
        shake: 0,
        ko: { p: false, c: false },
        blink: 0,
    }
}

// every sim event gets a visible mark (ART.md rule 5)
export function fxEvent(fx, e) {
    if (e.t === 'land') {
        fx.squash[e.side] = LAND_SQUASH
    } else if (e.t === 'pop') {
        fx.popFlash[e.side] = POP_TICKS
        if (e.chain >= 3) fx.shake = Math.max(fx.shake, 4 + e.chain)
        for (const [r, c, col] of e.cells) {
            const x = (e.side === 'p' ? P_X : C_X) + c * CELL + CELL / 2
            const y = BOARD_Y + r * CELL + CELL / 2
            for (let i = 0; i < 6; i++) {
                const a = (i / 6) * Math.PI * 2 + Math.random()
                fx.parts.push({ x, y, vx: Math.cos(a) * (0.8 + Math.random()), vy: Math.sin(a) * (0.8 + Math.random()) - 0.6, ttl: 14 + Math.floor(Math.random() * 10), col, g: 0.07 })
            }
        }
        for (const [r, c] of e.stones || []) {
            const x = (e.side === 'p' ? P_X : C_X) + c * CELL + CELL / 2
            const y = BOARD_Y + r * CELL + CELL / 2
            for (let i = 0; i < 5; i++) {
                const a = (i / 5) * Math.PI * 2 + Math.random()
                fx.parts.push({ x, y, vx: Math.cos(a) * 0.6, vy: Math.sin(a) * 0.6 - 0.3, ttl: 12 + Math.floor(Math.random() * 8), col: NUISANCE, g: 0.09 })
            }
        }
        if (e.chain >= 2) {
            fx.callout = { text: `CHAIN ×${e.chain}!`, t: 64, col: e.chain >= 4 ? '#ffd83c' : '#7ce8ff' }
        }
    } else if (e.t === 'settle') {
        fx.falls[e.side] = e.falls.map((f) => ({ ...f, t: SETTLE_TICKS }))
    } else if (e.t === 'garbage') {
        // the send rail: chevrons march from the sender's well across the center
        // rail to the receiver's, so the rise that follows has a visible cause
        // (#11597: grey blobs used to appear in the far well with no cue)
        fx.arrows.push({ dir: e.to === 'c' ? 1 : -1, t: 0, ttl: 42 })
    } else if (e.t === 'rise') {
        // the well heaves: stone slides up through the floor, and the frame rings
        fx.rise[e.side] = e.cells.map(([r, c]) => ({ r, c, t: SETTLE_TICKS }))
        fx.shake = Math.max(fx.shake, 2 + Math.min(e.count, 6))
    } else if (e.t === 'topout') {
        fx.ko[e.side] = true
        fx.shake = Math.max(fx.shake, 10)
    }
}

const LAND_SQUASH = 12

export function tickFx(fx) {
    fx.t++
    if (fx.squash.p > 0) fx.squash.p--
    if (fx.squash.c > 0) fx.squash.c--
    if (fx.popFlash.p > 0) fx.popFlash.p--
    if (fx.popFlash.c > 0) fx.popFlash.c--
    if (fx.shake > 0) fx.shake--
    if (fx.callout) { fx.callout.t--; if (fx.callout.t <= 0) fx.callout = null }
    for (const side of ['p', 'c']) {
        fx.falls[side] = fx.falls[side].filter((f) => --f.t > 0)
        fx.rise[side] = fx.rise[side].filter((f) => --f.t > 0)
    }
    fx.arrows = fx.arrows.filter((a) => ++a.t <= a.ttl)
    fx.parts = fx.parts.filter((q) => q.ttl > 0)
    for (const q of fx.parts) { q.x += q.vx; q.y += q.vy; q.vy += q.g; q.ttl-- }
    for (const st of fx.stars) { st.y -= st.s; if (st.y < 0) { st.y = 256; st.x = Math.random() * 320 } }
    if (fx.t % 240 === 0) fx.blink = 10
    if (fx.blink > 0) fx.blink--
}

// ---- the jelly sprite ------------------------------------------------------
function drawBlob(ctx, x, y, col, opts = {}) {
    const { squash = 0, popping = 0, ko = false, blink = false, slideY = 0 } = opts
    const [, base, dark] = RAMPS[col]
    const s = CELL - 2
    ctx.save()
    ctx.translate(x + CELL / 2, y + CELL / 2 + slideY)
    // squash-and-stretch: flatten on land, swell on pop
    let sx = 1, sy = 1
    if (squash > 0) { const k = squash / LAND_SQUASH; sx = 1 + 0.18 * k; sy = 1 - 0.26 * k }
    if (popping > 0) { const k = 1 - popping / POP_TICKS; sx = 1 + 0.35 * k; sy = 1 + 0.35 * k }
    ctx.scale(sx, sy)
    // body — a rounded jelly bead with a shade ramp
    ctx.fillStyle = dark
    roundBlob(ctx, -s / 2, -s / 2 + 1, s, s, 5)
    ctx.fillStyle = base
    roundBlob(ctx, -s / 2, -s / 2, s, s - 1, 5)
    if (col === NUISANCE) {
        // the stone: matte, cracked, no gloss — it came up from the deep
        ctx.strokeStyle = dark
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(-s / 4, -s / 6); ctx.lineTo(-s / 8, s / 12); ctx.lineTo(-s / 4, s / 4)
        ctx.stroke()
    } else {
        // gloss
        ctx.fillStyle = 'rgba(255,255,255,0.35)'
        ctx.beginPath()
        ctx.ellipse(-s / 5, -s / 3.4, s / 5, s / 8, -0.5, 0, Math.PI * 2)
        ctx.fill()
    }
    // the crest — each color's own silhouette (our cast, not the original's);
    // the stone wears no crest at all
    ctx.fillStyle = base
    if (col === NUISANCE) { /* none */ }
    else if (col === 1) { tri(ctx, 0, -s / 2 - 4, 3.4, 5) }            // R: one fin
    else if (col === 2) { dot(ctx, -3.4, -s / 2 - 1.6, 2.4); dot(ctx, 3.4, -s / 2 - 1.6, 2.4) } // G: two ears
    else if (col === 3) { tri(ctx, 0, -s / 2 - 4.6, 2.6, 5.6); dot(ctx, 0, -s / 2 - 5.6, 1.7) } // B: drop tip
    else { for (let i = -1; i <= 1; i++) tri(ctx, i * 4, -s / 2 - 3, 2.2, 4) } // Y: three-spike crown
    // face
    const ex = 3.2, ey = -0.5
    if (ko) {
        ctx.strokeStyle = '#20142a'; ctx.lineWidth = 1.4
        for (const sgn of [-1, 1]) {
            ctx.beginPath()
            ctx.moveTo(sgn * ex - 1.6, ey - 1.6); ctx.lineTo(sgn * ex + 1.6, ey + 1.6)
            ctx.moveTo(sgn * ex + 1.6, ey - 1.6); ctx.lineTo(sgn * ex - 1.6, ey + 1.6)
            ctx.stroke()
        }
    } else if (popping > 0) {
        ctx.fillStyle = '#fff'
        dot(ctx, -ex, ey, 2.5); dot(ctx, ex, ey, 2.5)
        ctx.fillStyle = '#20142a'
        dot(ctx, -ex, ey, 1.1); dot(ctx, ex, ey, 1.1)
        ctx.beginPath(); ctx.arc(0, 3.4, 2.1, 0, Math.PI * 2); ctx.fill() // the "o"
    } else if (blink) {
        ctx.strokeStyle = '#20142a'; ctx.lineWidth = 1.2
        ctx.beginPath(); ctx.moveTo(-ex - 1.6, ey); ctx.lineTo(-ex + 1.6, ey)
        ctx.moveTo(ex - 1.6, ey); ctx.lineTo(ex + 1.6, ey); ctx.stroke()
    } else if (col === NUISANCE) {
        // the stone: heavy lids and a flat mouth — it has nowhere to go
        ctx.strokeStyle = '#3a3452'; ctx.lineWidth = 1.2
        ctx.beginPath()
        ctx.moveTo(-ex - 1.8, ey - 1); ctx.lineTo(-ex + 1.8, ey - 1)
        ctx.moveTo(ex - 1.8, ey - 1); ctx.lineTo(ex + 1.8, ey - 1)
        ctx.moveTo(-2.2, 3.4); ctx.lineTo(2.2, 3.4)
        ctx.stroke()
        ctx.fillStyle = '#3a3452'
        dot(ctx, -ex, ey + 0.9, 0.9); dot(ctx, ex, ey + 0.9, 0.9)
    } else {
        ctx.fillStyle = '#fff'
        dot(ctx, -ex, ey, 2.2); dot(ctx, ex, ey, 2.2)
        ctx.fillStyle = '#20142a'
        dot(ctx, -ex + 0.5, ey + 0.3, 1); dot(ctx, ex + 0.5, ey + 0.3, 1)
        ctx.strokeStyle = '#20142a'; ctx.lineWidth = 1
        ctx.beginPath(); ctx.arc(0, 2.6, 1.8, 0.25, Math.PI - 0.25); ctx.stroke() // smile
    }
    ctx.restore()
}

function roundBlob(ctx, x, y, w, h, r) {
    ctx.beginPath()
    ctx.moveTo(x + r, y)
    ctx.arcTo(x + w, y, x + w, y + h, r)
    ctx.arcTo(x + w, y + h, x, y + h, r)
    ctx.arcTo(x, y + h, x, y, r)
    ctx.arcTo(x, y, x + w, y, r)
    ctx.closePath()
    ctx.fill()
}
function tri(ctx, x, y, hw, h) {
    ctx.beginPath(); ctx.moveTo(x - hw, y + h); ctx.lineTo(x, y); ctx.lineTo(x + hw, y + h); ctx.closePath(); ctx.fill()
}
function dot(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill() }

// ---- the world ---------------------------------------------------------------
export function paintWorld(ctx, s, fx) {
    ctx.save()
    if (fx.shake > 0) ctx.translate(((fx.shake * 7919) % 5) - 2, ((fx.shake * 104729) % 5) - 2)
    // the cabinet night — a deep indigo gradient with jelly bubbles rising
    // through it in the four well hues (#8997: the frame wears this game's palette)
    const g = ctx.createLinearGradient(0, 0, 0, 256)
    g.addColorStop(0, '#120e26'); g.addColorStop(1, '#1d1436')
    ctx.fillStyle = g
    ctx.fillRect(-6, -6, 332, 268)
    for (const st of fx.stars) {
        ctx.globalAlpha = st.a * 0.55
        ctx.fillStyle = RAMPS[1 + st.i][0]
        ctx.beginPath(); ctx.arc(Math.round(st.x) + 1, Math.round(st.y) + 1, st.r, 0, Math.PI * 2); ctx.fill()
    }
    ctx.globalAlpha = 1

    paintWell(ctx, s, fx, 'p', P_X)
    paintWell(ctx, s, fx, 'c', C_X)

    // the center rail: VS + the chain callout lives over it
    ctx.font = 'bold 10px "Courier New", monospace'
    ctx.textAlign = 'center'
    ctx.fillStyle = '#5a5488'
    ctx.fillText('VS', 160, BOARD_Y + 14)
    ctx.textAlign = 'left'

    // particles
    for (const q of fx.parts) {
        const [, base] = RAMPS[q.col] || RAMPS[1]
        ctx.fillStyle = q.ttl > 6 ? base : '#f4f0ff'
        ctx.fillRect(Math.round(q.x) - 1, Math.round(q.y) - 1, 2, 2)
    }

    // the callout — one message at a time, scaling up over the LOW rail: the
    // board's mid-band is where the attract copy rides (#11597), so the callout
    // lives below it, over the wells' lower half where the pops actually are
    if (fx.callout) {
        const k = fx.callout.t / 64
        const size = Math.round(9 + (1 - k) * 7)
        ctx.font = `bold ${size}px "Courier New", monospace`
        ctx.textAlign = 'center'
        ctx.fillStyle = '#0c0a18'
        ctx.fillText(fx.callout.text, 161, 201)
        ctx.fillStyle = fx.callout.col
        ctx.fillText(fx.callout.text, 160, 200)
        ctx.textAlign = 'left'
    }

    // the send rail — chevrons marching from the sender's well to the receiver's
    for (const a of fx.arrows) {
        const k = a.t / a.ttl
        const xa = a.dir > 0 ? 140 : 180
        const xb = a.dir > 0 ? 180 : 140
        const bx = xa + (xb - xa) * k
        ctx.globalAlpha = a.t < 5 ? a.t / 5 : a.t > a.ttl - 6 ? (a.ttl - a.t) / 6 : 1
        ctx.fillStyle = '#b0a8cc'
        for (let i = 0; i < 3; i++) {
            const cx = bx - a.dir * i * 6
            ctx.beginPath()
            ctx.moveTo(cx - a.dir * 3, 136)
            ctx.lineTo(cx + a.dir * 3, 140)
            ctx.lineTo(cx - a.dir * 3, 144)
            ctx.closePath()
            ctx.fill()
        }
        // launch flash on the sender's inner wall
        if (a.t < 8) {
            ctx.fillStyle = `rgba(207,200,232,${0.5 * (1 - a.t / 8)})`
            ctx.fillRect(a.dir > 0 ? 136 : 182, BOARD_Y + 8, 2, BOARD_H - 16)
        }
        ctx.globalAlpha = 1
    }

    // HUD band — scores under the chrome corners, next pair beside them
    ctx.font = 'bold 9px "Courier New", monospace'
    ctx.fillStyle = '#9a94c8'
    ctx.fillText('YOU', P_X, 24)
    ctx.textAlign = 'right'
    ctx.fillText('CPU', C_X + BOARD_W, 24)
    ctx.textAlign = 'left'
    ctx.font = 'bold 12px "Courier New", monospace'
    ctx.fillStyle = '#f4f0ff'
    ctx.fillText(String(s.p.score).padStart(7, '0'), P_X, 38)
    ctx.textAlign = 'right'
    ctx.fillText(String(s.c.score).padStart(7, '0'), C_X + BOARD_W, 38)
    ctx.textAlign = 'left'
    // slice 3: the hold pocket + the two-ahead queue — the classic's HUD.
    // The queue stacks down the right of each score under a NEXT label; the
    // hold sits in the outer margin under its own HOLD label, and dims once
    // the pair is spent (#11597: unlabeled dots and a lone H meant nothing).
    ctx.font = 'bold 7px "Courier New", monospace'
    ctx.fillStyle = '#6f6a99'
    ctx.textAlign = 'center'
    ctx.fillText('NEXT', P_X + 66.5, 19)
    ctx.fillText('NEXT', C_X + BOARD_W - 69.5, 19)
    ctx.textAlign = 'left'
    if (s.p.next) {
        miniPair(ctx, P_X + 62, 26, s.p.next)
        if (s.p.next2) miniPair(ctx, P_X + 62, 37, s.p.next2)
    }
    if (s.c.next) {
        miniPair(ctx, C_X + BOARD_W - 74, 26, s.c.next)
        if (s.c.next2) miniPair(ctx, C_X + BOARD_W - 74, 37, s.c.next2)
    }
    paintHold(ctx, s.p, 14, 32)
    paintHold(ctx, s.c, 292, 32)

    ctx.restore()
}

function paintHold(ctx, side, x, y) {
    ctx.font = 'bold 7px "Courier New", monospace'
    ctx.fillStyle = '#6f6a99'
    ctx.textAlign = 'center'
    ctx.fillText('HOLD', x + 4.5, y - 9)
    ctx.textAlign = 'left'
    if (side.hold) miniPair(ctx, x, y, side.hold)
    if (side.holdUsed && side.hold) {
        // the spent pair sits dim under the glass until the next pair re-arms
        ctx.fillStyle = 'rgba(12, 10, 24, 0.55)'
        ctx.fillRect(x - 5, y - 6, 19, 12)
    }
}

function miniPair(ctx, x, y, cols) {
    for (let i = 0; i < 2; i++) {
        const [light, base] = RAMPS[cols[i]]
        ctx.fillStyle = base
        dot(ctx, x + i * 9, y, 3.4)
        ctx.fillStyle = light
        dot(ctx, x + i * 9 - 1, y - 1, 1.1)
    }
}

function paintWell(ctx, s, fx, side, x0) {
    const board = s[side]
    const ko = fx.ko[side]
    // the frame
    ctx.fillStyle = '#0c0a18'
    ctx.fillRect(x0 - 3, BOARD_Y - 3, BOARD_W + 6, BOARD_H + 6)
    ctx.strokeStyle = ko ? '#4a3a52' : '#4a4478'
    ctx.lineWidth = 2
    ctx.strokeRect(x0 - 2, BOARD_Y - 2, BOARD_W + 4, BOARD_H + 4)
    // the vat's glass body (#11240 gap 1): the interior is a vessel of dim
    // jelly-light — walls in shadow, centre lit, a rim light on the top inner
    // edge and a shadow under the bottom — so the well reads as a container,
    // not a wireframe. Draw-only; the sim never sees it.
    const iv = ctx.createLinearGradient(x0, 0, x0 + BOARD_W, 0)
    iv.addColorStop(0, '#0a0816'); iv.addColorStop(0.14, '#181234')
    iv.addColorStop(0.5, '#1d163c'); iv.addColorStop(0.86, '#181234'); iv.addColorStop(1, '#0a0816')
    ctx.fillStyle = iv
    ctx.fillRect(x0, BOARD_Y, BOARD_W, BOARD_H)
    const rim = ctx.createLinearGradient(0, BOARD_Y, 0, BOARD_Y + 30)
    rim.addColorStop(0, 'rgba(200,205,255,0.10)'); rim.addColorStop(1, 'rgba(200,205,255,0)')
    ctx.fillStyle = rim
    ctx.fillRect(x0, BOARD_Y, BOARD_W, 30)
    // beveled rim: light catches the top and left inner edges, shadow the bottom
    ctx.lineWidth = 1
    ctx.strokeStyle = ko ? 'rgba(120,95,115,0.45)' : 'rgba(205,210,255,0.26)'
    ctx.beginPath(); ctx.moveTo(x0 + 0.5, BOARD_Y + BOARD_H - 0.5); ctx.lineTo(x0 + 0.5, BOARD_Y + 0.5); ctx.lineTo(x0 + BOARD_W - 0.5, BOARD_Y + 0.5); ctx.stroke()
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'
    ctx.beginPath(); ctx.moveTo(x0 + BOARD_W - 0.5, BOARD_Y + 0.5); ctx.lineTo(x0 + BOARD_W - 0.5, BOARD_Y + BOARD_H - 0.5); ctx.lineTo(x0 + 0.5, BOARD_Y + BOARD_H - 0.5); ctx.stroke()
    // the vat's body (#8997): coil-spring feet under the floor plate — the rise
    // law's fiction made physical — glass highlights on the walls, a lit top rim
    // and a rivet at every corner. Draw-only; the sim never sees it.
    ctx.strokeStyle = '#37325e'
    ctx.lineWidth = 1
    for (const sx of [x0 + 14, x0 + BOARD_W - 22]) {
        for (let k = 0; k < 3; k++) {
            const yy = BOARD_Y + BOARD_H + 4 + k * 3
            ctx.beginPath(); ctx.moveTo(sx, yy); ctx.lineTo(sx + 8, yy + 1.5); ctx.stroke()
        }
        ctx.fillStyle = '#37325e'
        ctx.fillRect(sx - 2, BOARD_Y + BOARD_H + 12, 12, 2)
    }
    ctx.strokeStyle = 'rgba(190,200,255,0.10)'
    ctx.beginPath(); ctx.moveTo(x0 - 1.5, BOARD_Y + 4); ctx.lineTo(x0 - 1.5, BOARD_Y + BOARD_H - 4); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(x0 + BOARD_W + 1.5, BOARD_Y + 4); ctx.lineTo(x0 + BOARD_W + 1.5, BOARD_Y + BOARD_H - 4); ctx.stroke()
    ctx.strokeStyle = ko ? '#4a3a52' : '#6f6a99'
    ctx.beginPath(); ctx.moveTo(x0 - 2, BOARD_Y - 2); ctx.lineTo(x0 + BOARD_W + 2, BOARD_Y - 2); ctx.stroke()
    ctx.fillStyle = ko ? '#4a3a52' : '#6f6a99'
    for (const [rx, ry] of [[x0 - 2, BOARD_Y - 2], [x0 + BOARD_W + 2, BOARD_Y - 2], [x0 - 2, BOARD_Y + BOARD_H + 2], [x0 + BOARD_W + 2, BOARD_Y + BOARD_H + 2]]) ctx.fillRect(rx - 1, ry - 1, 3, 3)
    // the grid — etched glass: a dark groove with a faint light catch below it
    ctx.lineWidth = 1
    for (let c = 1; c < COLS; c++) {
        ctx.strokeStyle = 'rgba(8,6,18,0.5)'
        ctx.beginPath(); ctx.moveTo(x0 + c * CELL + 0.5, BOARD_Y); ctx.lineTo(x0 + c * CELL + 0.5, BOARD_Y + BOARD_H); ctx.stroke()
        ctx.strokeStyle = 'rgba(175,175,235,0.10)'
        ctx.beginPath(); ctx.moveTo(x0 + c * CELL + 1.5, BOARD_Y); ctx.lineTo(x0 + c * CELL + 1.5, BOARD_Y + BOARD_H); ctx.stroke()
    }
    for (let r = 1; r < ROWS; r++) {
        ctx.strokeStyle = 'rgba(8,6,18,0.5)'
        ctx.beginPath(); ctx.moveTo(x0, BOARD_Y + r * CELL + 0.5); ctx.lineTo(x0 + BOARD_W, BOARD_Y + r * CELL + 0.5); ctx.stroke()
        ctx.strokeStyle = 'rgba(175,175,235,0.10)'
        ctx.beginPath(); ctx.moveTo(x0, BOARD_Y + r * CELL + 1.5); ctx.lineTo(x0 + BOARD_W, BOARD_Y + r * CELL + 1.5); ctx.stroke()
    }
    // the jelly bed — the vat glows from the floor up, and the floor line itself
    // catches the light so the settled column reads as sitting IN the vessel
    const glow = ctx.createLinearGradient(0, BOARD_Y + BOARD_H - 34, 0, BOARD_Y + BOARD_H)
    glow.addColorStop(0, 'rgba(130,115,235,0)'); glow.addColorStop(1, 'rgba(150,130,255,0.26)')
    ctx.fillStyle = glow
    ctx.fillRect(x0, BOARD_Y + BOARD_H - 34, BOARD_W, 34)
    ctx.fillStyle = ko ? 'rgba(120,90,110,0.45)' : 'rgba(165,145,255,0.4)'
    ctx.fillRect(x0, BOARD_Y + BOARD_H - 2, BOARD_W, 2)

    // settled blobs (+ the gravity slide, + the stone rising through the floor)
    const falls = fx.falls[side]
    const rises = fx.rise[side]
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        const col = board.grid[r][c]
        if (!col) continue
        const popping = board.phase === 'pop' && board.popCells.some(([pr, pc]) => pr === r && pc === c)
        if (popping) continue // drawn in the pop pass (swell + flash)
        const f = falls.find((q) => q.r === r && q.c === c)
        const rf = rises.find((q) => q.r === r && q.c === c)
        const slideY = rf ? CELL * (rf.t / SETTLE_TICKS)
            : f ? (f.from - f.r) * CELL * (f.t / SETTLE_TICKS) : 0
        drawBlob(ctx, x0 + c * CELL + 1, BOARD_Y + r * CELL + 1, col, {
            squash: fx.squash[side] && r >= ROWS - 2 ? fx.squash[side] : 0,
            ko, blink: fx.blink > 0 && !ko, slideY,
        })
    }
    // the falling pair
    if (board.pair && (board.phase === 'fall' || board.phase === 'spawn' || board.phase === 'land')) {
        const pr = board.pair.r, pc = board.pair.c
        const [dr, dc] = [[-1, 0], [0, 1], [1, 0], [0, -1]][board.pair.rot]
        const cells = [[pr, pc, board.pair.cols[0]], [pr + dr, pc + dc, board.pair.cols[1]]]
        for (const [r, c, col] of cells) {
            if (r < 0 || r >= ROWS || c < 0 || c >= COLS) continue
            drawBlob(ctx, x0 + c * CELL + 1, BOARD_Y + r * CELL + 1, col, {
                squash: board.phase === 'land' ? fx.squash[side] : 0,
                ko, blink: fx.blink > 0 && !ko,
            })
        }
    }
    // the pop pass — swell, flash, then the particles take over
    if (board.phase === 'pop') {
        const k = 1 - board.phaseT / POP_TICKS
        ctx.globalAlpha = 0.55 + 0.45 * Math.sin(fx.t * 0.9)
        for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
            if (!board.popCells.some(([pr, pc]) => pr === r && pc === c)) continue
            const col = board.grid[r][c]
            if (col) drawBlob(ctx, x0 + c * CELL + 1, BOARD_Y + r * CELL + 1, col, { popping: board.phaseT })
        }
        ctx.globalAlpha = 1
        if (k > 0.7) { ctx.fillStyle = `rgba(255,255,255,${(k - 0.7) * 0.8})`; ctx.fillRect(x0, BOARD_Y, BOARD_W, BOARD_H) }
    }
    // the KO wash — the mark sits at the well's FOOT: the result panel rides
    // the board's mid-band (#11597), so KO! lives below it, out of its lines
    if (ko) {
        ctx.fillStyle = 'rgba(20,14,32,0.55)'
        ctx.fillRect(x0, BOARD_Y, BOARD_W, BOARD_H)
        ctx.font = 'bold 16px "Courier New", monospace'
        ctx.textAlign = 'center'
        ctx.fillStyle = '#ff5a6e'
        ctx.fillText('KO!', x0 + BOARD_W / 2, BOARD_Y + BOARD_H - 12)
        ctx.textAlign = 'left'
    }
    // the incoming tide — banked stone waiting under the floor, pulsing
    if (board.incoming > 0 && !ko) {
        const pulse = 0.55 + 0.45 * Math.sin(fx.t * 0.15)
        ctx.globalAlpha = pulse
        const [, sbase] = RAMPS[NUISANCE]
        ctx.fillStyle = sbase
        const n = Math.min(board.incoming, 5)
        for (let i = 0; i < n; i++) dot(ctx, x0 + 8 + i * 8, BOARD_Y + BOARD_H + 11, 2.6)
        ctx.font = 'bold 9px "Courier New", monospace'
        ctx.fillStyle = '#cfc8e8'
        ctx.fillText(`×${board.incoming}`, x0 + 12 + n * 8, BOARD_Y + BOARD_H + 14)
        ctx.globalAlpha = 1
    }
}
