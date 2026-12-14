// TOYBOX GP — the paint. 320x200, the kitchen-table palette: warm wood, a
// green tile runner, the clutter that walls the circuit in. Everything drawn
// in code, everything animated (the light sweeps the table, the coffee
// steams, the bolt pulses, the countdown pops). The font is our own 3x5 —
// drawn pixel by pixel, never copied from another cabinet.
import { TRACK, HALF_W, LAP_TIME, COUNT_TICKS, TURBO_RESPAWN, LAPS } from './sim.js'

// ---------------------------------------------------------------- the font
// 3x5 pixel glyphs, rows top to bottom, '1' = ink. Our own set.
const FONT = {
    A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110',
    E: '111100110100111', F: '111100110100100', G: '111100101101111', H: '101101111101101',
    I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
    M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100',
    Q: '010101101111001', R: '110101110101101', S: '011100010001110', T: '111010010010010',
    U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
    Y: '101101010010010', Z: '111001010100111',
    0: '111101101101111', 1: '010110010010111', 2: '111001111100111', 3: '111001011001111',
    4: '101101111001001', 5: '111100111001111', 6: '111100111101111', 7: '111001010010010',
    8: '111101111101111', 9: '111101111001111',
    '!': '010010010000010', '?': '110001010000010', '.': '000000000000010', ',': '000000000010100',
    ':': '000010000010000', '-': '000000111000000', '/': '001001010100100', "'": '010010000000000',
    '>': '100010001010100', ' ': '000000000000000',
}

export function textWidth3(str, scale = 1) {
    return str.length * 4 * scale - scale
}

export function text3(ctx, str, x, y, col, scale = 1) {
    ctx.fillStyle = col
    let cx = x
    for (const ch of String(str).toUpperCase()) {
        const g = FONT[ch]
        if (g) {
            for (let r = 0; r < 5; r++) {
                for (let c = 0; c < 3; c++) {
                    if (g[r * 3 + c] === '1') ctx.fillRect(cx + c * scale, y + r * scale, scale, scale)
                }
            }
        }
        cx += 4 * scale
    }
}

// ---------------------------------------------------------------- the table
// Wood grain and knots, precomputed once from a fixed seed — the table never
// changes, only the light on it does.
const GRAIN = []
const KNOTS = []
{
    let s = 987654321
    const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s / 0x7fffffff }
    for (let i = 0; i < 22; i++) {
        GRAIN.push({ y: 4 + rnd() * 192, ph: rnd() * 6.28, amp: 1 + rnd() * 2.4, a: 0.06 + rnd() * 0.09, light: rnd() > 0.5 })
    }
    KNOTS.push({ x: 250 + rnd() * 40, y: 30 + rnd() * 20, r: 4 + rnd() * 3 })
    KNOTS.push({ x: 30 + rnd() * 30, y: 150 + rnd() * 30, r: 3 + rnd() * 3 })
}

function drawTable(ctx, tick) {
    ctx.fillStyle = '#8a5a2b'
    ctx.fillRect(0, 0, 320, 200)
    // grain
    ctx.lineWidth = 1
    for (const g of GRAIN) {
        ctx.strokeStyle = g.light ? `rgba(176,120,66,${g.a})` : `rgba(94,58,26,${g.a})`
        ctx.beginPath()
        for (let x = 0; x <= 320; x += 8) {
            const y = g.y + Math.sin(x * 0.045 + g.ph) * g.amp
            if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
        }
        ctx.stroke()
    }
    // knots
    for (const k of KNOTS) {
        ctx.strokeStyle = 'rgba(80,48,20,0.4)'
        for (let r = k.r; r > 1; r -= 1.6) {
            ctx.beginPath()
            ctx.ellipse(k.x, k.y, r, r * 0.6, 0.3, 0, Math.PI * 2)
            ctx.stroke()
        }
    }
    // the light sweeps the table — one slow diagonal band
    const sx = ((tick * 0.45) % 560) - 120
    const grad = ctx.createLinearGradient(sx, 0, sx + 80, 200)
    grad.addColorStop(0, 'rgba(255,230,170,0)')
    grad.addColorStop(0.5, 'rgba(255,230,170,0.055)')
    grad.addColorStop(1, 'rgba(255,230,170,0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 320, 200)
    // the table falls into shadow at its edges
    const edges = [
        [ctx.createLinearGradient(0, 0, 0, 16), 0, 0, 320, 16],
        [ctx.createLinearGradient(0, 200, 0, 184), 0, 184, 320, 16],
        [ctx.createLinearGradient(0, 0, 16, 0), 0, 0, 16, 200],
        [ctx.createLinearGradient(320, 0, 304, 0), 304, 0, 16, 200],
    ]
    for (const [g, x, y, w, h] of edges) {
        g.addColorStop(0, 'rgba(30,16,4,0.32)')
        g.addColorStop(1, 'rgba(30,16,4,0)')
        ctx.fillStyle = g
        ctx.fillRect(x, y, w, h)
    }
}

// ---------------------------------------------------------------- clutter
// The things that wall the circuit in — drawn just outside the corridor so
// the provable wall reads as household objects, not an invisible fence.
function shadowEllipse(ctx, x, y, rx, ry) {
    ctx.fillStyle = 'rgba(20,10,2,0.25)'
    ctx.beginPath()
    ctx.ellipse(x + 1.5, y + 2, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
}

function drawPencil(ctx) {
    ctx.save()
    ctx.translate(40, 22)
    ctx.rotate(0.3)
    shadowEllipse(ctx, 0, 0, 28, 4)
    ctx.fillStyle = '#e8c020'; ctx.fillRect(-26, -3, 52, 6)          // body
    ctx.fillStyle = '#c89810'; ctx.fillRect(-26, -1, 52, 1)          // facet
    ctx.fillStyle = '#d8b080'                                         // sharpened wood
    ctx.beginPath(); ctx.moveTo(26, -3); ctx.lineTo(34, 0); ctx.lineTo(26, 3); ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#302818'; ctx.fillRect(31, -1, 3, 2)             // graphite
    ctx.fillStyle = '#b0b0b8'; ctx.fillRect(-30, -3, 4, 6)            // ferrule
    ctx.fillStyle = '#e07080'; ctx.fillRect(-34, -3, 4, 6)            // eraser
    ctx.restore()
}

function drawMug(ctx, tick) {
    const x = 290, y = 28
    shadowEllipse(ctx, x, y, 12, 10)
    ctx.fillStyle = '#ece8dc'                                          // handle
    ctx.fillRect(x + 9, y - 2.5, 7, 5)
    ctx.strokeStyle = '#ece8dc'; ctx.lineWidth = 2.5
    ctx.beginPath(); ctx.arc(x + 13, y, 3.4, -1.2, 1.2); ctx.stroke()
    ctx.fillStyle = '#ece8dc'; ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#b8b4a8'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.arc(x, y, 11, 0, Math.PI * 2); ctx.stroke()
    ctx.fillStyle = '#3a2414'; ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = 'rgba(150,110,70,0.5)'; ctx.lineWidth = 1.4      // crema swirl
    ctx.beginPath(); ctx.arc(x - 1, y - 1, 5, 0.6, 2.6); ctx.stroke()
    // steam — two ribbons, always rising
    ctx.strokeStyle = 'rgba(240,236,224,0.22)'
    ctx.lineWidth = 1.4
    for (const j of [0, 1]) {
        ctx.beginPath()
        for (let t = 0; t <= 1.001; t += 0.1) {
            const px = x - 4 + j * 8 + Math.sin(t * 5 + tick * 0.045 + j * 2.4) * 2.6
            const py = y - 12 - t * 14
            if (t === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py)
        }
        ctx.stroke()
    }
}

function drawBooks(ctx) {
    ctx.save()
    ctx.translate(282, 180)
    shadowEllipse(ctx, 0, 2, 24, 8)
    ctx.rotate(-0.05)                                                   // the bottom book
    ctx.fillStyle = '#a83424'; ctx.fillRect(-22, -7, 44, 14)
    ctx.fillStyle = '#e8e0c8'; ctx.fillRect(18, -6, 4, 12)              // pages
    ctx.fillStyle = '#7c2418'; ctx.fillRect(-22, -7, 44, 2)             // spine shade
    ctx.rotate(0.16); ctx.translate(1, -7)                               // the top book
    ctx.fillStyle = '#2850a0'; ctx.fillRect(-18, -6, 36, 12)
    ctx.fillStyle = '#e8e0c8'; ctx.fillRect(14, -5, 4, 10)
    ctx.fillStyle = '#d8d0b8'; ctx.fillRect(-10, -3, 12, 6)              // a label, blank
    ctx.restore()
}

function drawDie(ctx) {
    ctx.save()
    ctx.translate(24, 184)
    ctx.rotate(0.22)
    shadowEllipse(ctx, 0, 1, 8, 8)
    ctx.fillStyle = '#f0ece0'; ctx.strokeStyle = '#c8c4b8'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.roundRect(-7, -7, 14, 14, 2.5); ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#1c1c14'
    for (const [px, py] of [[-3.4, -3.4], [3.4, -3.4], [0, 0], [-3.4, 3.4], [3.4, 3.4]]) {
        ctx.beginPath(); ctx.arc(px, py, 1.25, 0, Math.PI * 2); ctx.fill()
    }
    ctx.restore()
}

// ---------------------------------------------------------------- the track
let patCanvas = null

function trackPattern(ctx) {
    if (!patCanvas) {
        patCanvas = document.createElement('canvas')
        patCanvas.width = 8; patCanvas.height = 8
        const p = patCanvas.getContext('2d')
        p.fillStyle = '#1f6f45'; p.fillRect(0, 0, 8, 8)
        p.fillStyle = '#2e8f58'
        for (let y = 0; y < 8; y++) {
            for (let x = 0; x < 8; x++) {
                if (Math.abs(x - 3.5) + Math.abs(y - 3.5) < 3.6) p.fillRect(x, y, 1, 1)
            }
        }
        p.fillStyle = '#175233'
        p.fillRect(0, 0, 1, 1); p.fillRect(7, 0, 1, 1); p.fillRect(0, 7, 1, 1); p.fillRect(7, 7, 1, 1)
    }
    return ctx.createPattern(patCanvas, 'repeat')
}

function traceTrack(ctx) {
    const pts = TRACK.pts
    ctx.beginPath()
    ctx.moveTo(pts[0].x, pts[0].y)
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y)
    ctx.closePath()
}

function drawTrack(ctx) {
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'
    traceTrack(ctx)                                                     // the binding — the wall you see
    ctx.strokeStyle = '#14301c'
    ctx.lineWidth = HALF_W * 2 + 7
    ctx.stroke()
    traceTrack(ctx)                                                     // the tile runner
    ctx.strokeStyle = trackPattern(ctx)
    ctx.lineWidth = HALF_W * 2
    ctx.stroke()
    // the start/finish: a checker band across the corridor at sample 0
    const p = TRACK.pts[0]
    ctx.save()
    ctx.translate(p.x, p.y)
    ctx.rotate(p.hdg)
    for (let row = 0; row < 2; row++) {
        for (let k = -HALF_W; k < HALF_W; k += 4) {
            ctx.fillStyle = (row + Math.floor((k + HALF_W) / 4)) % 2 ? '#f0ecd8' : '#1c1c14'
            ctx.fillRect(row * 4 - 4, k, 4, 4)
        }
    }
    ctx.restore()
}

function drawSkids(ctx, fx) {
    if (!fx || !fx.skids) return
    for (const s of fx.skids) {
        ctx.fillStyle = `rgba(22,14,6,${(s.ttl / 100) * 0.32})`
        ctx.fillRect(Math.round(s.x) - 1, Math.round(s.y) - 1, 2, 2)
    }
}

// ---------------------------------------------------------------- the bolt
const BOLT = [[1.5, -6], [-2.5, 0.5], [-0.5, 0.5], [-1.5, 6], [3, -1], [0.8, -1]]

function drawTurbo(ctx, t, tick) {
    if (t.alive) {
        const pulse = 1 + 0.16 * Math.sin(tick / 7)
        const bob = Math.sin(tick / 9) * 1.2
        ctx.fillStyle = 'rgba(248,216,0,0.14)'
        ctx.beginPath(); ctx.arc(t.x, t.y + bob, 10 * pulse, 0, Math.PI * 2); ctx.fill()
        ctx.save()
        ctx.translate(t.x, t.y + bob)
        ctx.scale(1.15, 1.15)
        ctx.beginPath()
        ctx.moveTo(BOLT[0][0], BOLT[0][1])
        for (const [bx, by] of BOLT.slice(1)) ctx.lineTo(bx, by)
        ctx.closePath()
        ctx.fillStyle = '#f8d800'; ctx.fill()
        ctx.strokeStyle = '#8c6a00'; ctx.lineWidth = 0.8; ctx.stroke()
        ctx.restore()
        // a sparkle turning on the glow
        const sa = tick * 0.06
        ctx.fillStyle = `rgba(255,248,192,${0.5 + 0.4 * Math.sin(sa * 3)})`
        ctx.fillRect(Math.round(t.x + 8 * Math.cos(sa)) - 1, Math.round(t.y + bob + 8 * Math.sin(sa)) - 1, 2, 2)
    } else {
        // the socket, and the pinned return clock drawn as a closing arc
        ctx.fillStyle = 'rgba(16,42,24,0.85)'
        ctx.beginPath(); ctx.arc(t.x, t.y, 6.5, 0, Math.PI * 2); ctx.fill()
        ctx.strokeStyle = '#0e2416'; ctx.lineWidth = 1
        ctx.beginPath(); ctx.arc(t.x, t.y, 6.5, 0, Math.PI * 2); ctx.stroke()
        const frac = 1 - t.respawn / TURBO_RESPAWN
        ctx.strokeStyle = 'rgba(248,216,0,0.6)'
        ctx.lineWidth = 1.5
        ctx.beginPath(); ctx.arc(t.x, t.y, 8.5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac); ctx.stroke()
        // the bolt flickers back into view just before it returns
        if (t.respawn < 90 && Math.floor(tick / 10) % 2 === 0) {
            ctx.save()
            ctx.translate(t.x, t.y)
            ctx.scale(0.7, 0.7)
            ctx.globalAlpha = 0.4
            ctx.beginPath()
            ctx.moveTo(BOLT[0][0], BOLT[0][1])
            for (const [bx, by] of BOLT.slice(1)) ctx.lineTo(bx, by)
            ctx.closePath()
            ctx.fillStyle = '#f8d800'; ctx.fill()
            ctx.restore()
        }
    }
}

// ---------------------------------------------------------------- the cars
const SCHEMES = [
    { body: '#e03828', dark: '#8c1c10', stripe: '#f0e8d0', helmet: '#f8d020', glass: '#26364e' },
    { body: '#3058e0', dark: '#182c8c', stripe: '#e8ecf8', helmet: '#dcdce4', glass: '#26364e' },
]

function drawCar(ctx, car, scheme, tick) {
    ctx.save()
    ctx.translate(car.x, car.y)
    ctx.rotate(car.hdg)
    // shadow on the tile
    ctx.fillStyle = 'rgba(10,20,10,0.25)'
    ctx.beginPath(); ctx.ellipse(1, 2.4, 7.5, 5, 0, 0, Math.PI * 2); ctx.fill()
    // turbo flame — behind, flickering on the tick
    if (car.turboTicks > 0) {
        const flick = (tick * 13) % 3
        ctx.fillStyle = '#f87820'
        ctx.beginPath(); ctx.moveTo(-6.5, -2.2); ctx.lineTo(-6.5, 2.2); ctx.lineTo(-11 - flick, 0); ctx.closePath(); ctx.fill()
        ctx.fillStyle = '#f8d800'
        ctx.beginPath(); ctx.moveTo(-6.5, -1.1); ctx.lineTo(-6.5, 1.1); ctx.lineTo(-9 - flick, 0); ctx.closePath(); ctx.fill()
    }
    // wheels — fronts steer with the nose
    ctx.fillStyle = '#141414'
    ctx.fillRect(-5.6, -5.3, 4, 2.4)
    ctx.fillRect(-5.6, 2.9, 4, 2.4)
    for (const side of [-1, 1]) {
        ctx.save()
        ctx.translate(3.6, side * 4.1)
        ctx.rotate(car.steer * 0.35)
        ctx.fillRect(-2, -1.2, 4, 2.4)
        ctx.restore()
    }
    // body
    ctx.beginPath(); ctx.roundRect(-6.5, -4, 13, 8, 2.5)
    ctx.fillStyle = scheme.body; ctx.fill()
    ctx.strokeStyle = scheme.dark; ctx.lineWidth = 1; ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(4, -3, 2.5, 6)   // nose shine
    ctx.fillStyle = scheme.glass; ctx.fillRect(0.5, -3, 3, 6)                 // windshield
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(1, -2.6, 0.8, 5.2)
    ctx.fillStyle = scheme.stripe; ctx.fillRect(-5.5, -1.2, 4.5, 2.4)         // roof stripe
    ctx.fillStyle = scheme.helmet                                              // the driver
    ctx.beginPath(); ctx.arc(-2.6, 0, 1.8, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-2.2, -1.2, 0.8, 2.4)    // visor
    // the flash when the cars touch
    if (car.flashT > 0) {
        ctx.fillStyle = `rgba(255,255,255,${(car.flashT / 4) * 0.6})`
        ctx.beginPath(); ctx.roundRect(-6.5, -4, 13, 8, 2.5); ctx.fill()
    }
    ctx.restore()
}

// ---------------------------------------------------------------- countdown
function drawCountdown(ctx, gs) {
    let label = null, el = 0
    if (gs.phase === 'count') {
        label = String(Math.ceil(gs.count / 60))
        el = (60 - (gs.count % 60)) % 60
    } else if (gs.phase === 'race' && gs.tick <= COUNT_TICKS + 40) {
        label = 'GO!'
        el = gs.tick - COUNT_TICKS
    }
    if (!label) return
    const scale = el < 4 ? 8 : el < 8 ? 6 : 5
    const w = textWidth3(label, scale)
    const x = Math.round(160 - w / 2)
    const y = 84
    text3(ctx, label, x + 2, y + 2, 'rgba(0,0,0,0.55)', scale)
    text3(ctx, label, x, y, gs.phase === 'count' ? '#f8d800' : '#48e070', scale)
}

// ---------------------------------------------------------------- the world
export function paintWorld(ctx, gs, tick, fx = {}) {
    drawTable(ctx, tick)
    drawPencil(ctx)
    drawMug(ctx, tick)
    drawBooks(ctx)
    drawDie(ctx)
    drawTrack(ctx)
    drawSkids(ctx, fx)
    drawTurbo(ctx, gs.turbo, tick)
    drawCar(ctx, gs.rival, SCHEMES[1], tick)
    drawCar(ctx, gs.player, SCHEMES[0], tick)
    drawCountdown(ctx, gs)
}

// ---------------------------------------------------------------- the HUD
export function paintHud(ctx, gs) {
    ctx.fillStyle = 'rgba(8,6,3,0.55)'
    ctx.fillRect(0, 0, 320, 15)
    ctx.fillStyle = 'rgba(0,0,0,0.35)'
    ctx.fillRect(0, 15, 320, 1)
    // lap + place
    text3(ctx, `LAP ${Math.min(gs.player.laps + 1, LAPS)}/${LAPS}`, 4, 2, '#f0e8d0', 2)
    text3(ctx, gs.place === 1 ? '1ST' : '2ND', 66, 2, gs.place === 1 ? '#58d8f8' : '#f08050', 2)
    // the lap clock — the law, drawn as a draining bar
    const frac = Math.max(0, gs.clock / LAP_TIME)
    const blink = gs.clock < 180 && Math.floor(gs.tick / 8) % 2 === 0
    ctx.strokeStyle = '#f0e8d0'; ctx.lineWidth = 1
    ctx.strokeRect(95.5, 3.5, 88, 8)
    if (!blink || gs.clock >= 180) {
        ctx.fillStyle = frac > 0.5 ? '#48c868' : frac > 0.25 ? '#e8c020' : '#e03828'
        ctx.fillRect(97, 5, Math.round(85 * frac), 5)
    }
    text3(ctx, String(Math.max(0, Math.ceil(gs.clock / 60))), 188, 2, '#f0e8d0', 2)
    // the turbo window, when it is burning
    if (gs.player.turboTicks > 0) {
        ctx.save()
        ctx.translate(214, 7.5)
        ctx.scale(0.8, 0.8)
        ctx.beginPath()
        ctx.moveTo(BOLT[0][0], BOLT[0][1])
        for (const [bx, by] of BOLT.slice(1)) ctx.lineTo(bx, by)
        ctx.closePath()
        ctx.fillStyle = '#f8d800'; ctx.fill()
        ctx.restore()
        ctx.fillStyle = 'rgba(248,216,0,0.3)'
        ctx.fillRect(222, 5, 26, 5)
        ctx.fillStyle = '#f8d800'
        ctx.fillRect(222, 5, Math.round(26 * gs.player.turboTicks / 90), 5)
    }
    // score, right-aligned
    const sc = String(gs.score).padStart(6, '0')
    text3(ctx, sc, 316 - textWidth3(sc, 2), 2, '#f0e8d0', 2)
}