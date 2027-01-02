// TOYBOX GP — the paint. 320x200, two rooms: the kitchen-table palette (warm
// wood, a green tile runner, the clutter that walls the circuit in) and the
// bathroom of slice 2 (#7425 — cool porcelain tile, a bath-mat runner, the
// tub in the infield). Everything drawn in code, everything animated (the
// light sweeps each room, the coffee steams, the tub ripples, the duck bobs,
// the bolt pulses, the countdown pops). The font is our own 3x5 — drawn pixel
// by pixel, never copied from another cabinet.
import { TRACK, HALF_W, LAP_TIME, COUNT_TICKS, TURBO_RESPAWN, LAPS } from './sim.js'

// ---------------------------------------------------------------- the looks
// Per-circuit paint: the binding stroke, the bolt socket, the skid tint, the
// car shadow, the circuit's rim light and contact shadow, keyed by the sim's
// track id. The geometry lives in sim.js; the mood lives here.
const LOOKS = {
    kitchen: { bind: '#14301c', socket: 'rgba(16,42,24,0.85)', socketRing: '#0e2416', skid: '22,14,6', carShadow: 'rgba(10,20,10,0.25)', clutterShadow: 'rgba(20,10,2,0.25)', rim: 'rgba(232,186,120,0.8)', trackShadow: '32,16,4' },
    bathroom: { bind: '#0e2a30', socket: 'rgba(14,36,42,0.85)', socketRing: '#0c2228', skid: '14,20,24', carShadow: 'rgba(10,18,24,0.25)', clutterShadow: 'rgba(16,30,36,0.22)', rim: 'rgba(186,222,230,0.8)', trackShadow: '10,24,30' },
}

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
function shadowEllipse(ctx, x, y, rx, ry, col = 'rgba(20,10,2,0.25)') {
    ctx.fillStyle = col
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

// ---------------------------------------------------------------- the bathroom
// Slice 2 (#7425): the same laws on a tile floor — cool porcelain, a bath-mat
// runner, and the tub in the infield with the duck that never races. The tub
// is scenery (obstacle collisions are a queued gap); the provable wall is
// still the corridor edge.
const COOL = 'rgba(16,30,36,0.22)'

function drawBathFloor(ctx, tick) {
    ctx.fillStyle = '#c9dbe0'
    ctx.fillRect(0, 0, 320, 200)
    // per-tile sheen — deterministic from the tile coords, so the floor never
    // shimmers between frames, only the light on it does
    for (let ty = 0; ty < 10; ty++) {
        for (let tx = 0; tx < 16; tx++) {
            const h = ((tx * 73856093) ^ (ty * 19349663)) >>> 0
            const r = (h % 97) / 97
            if (r > 0.72) { ctx.fillStyle = `rgba(255,255,255,${0.05 + r * 0.05})`; ctx.fillRect(tx * 20 + 1, ty * 20 + 1, 18, 18) }
            else if (r < 0.18) { ctx.fillStyle = `rgba(110,142,152,${0.05 + (0.18 - r) * 0.35})`; ctx.fillRect(tx * 20 + 1, ty * 20 + 1, 18, 18) }
        }
    }
    // grout
    ctx.strokeStyle = 'rgba(122,150,158,0.55)'
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let x = 0; x <= 320; x += 20) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, 200) }
    for (let y = 0; y <= 200; y += 20) { ctx.moveTo(0, y + 0.5); ctx.lineTo(320, y + 0.5) }
    ctx.stroke()
    // the cool light sweep — a bathroom window, not the kitchen lamp
    const sx = ((tick * 0.45) % 560) - 120
    const grad = ctx.createLinearGradient(sx, 0, sx + 80, 200)
    grad.addColorStop(0, 'rgba(220,240,255,0)')
    grad.addColorStop(0.5, 'rgba(220,240,255,0.07)')
    grad.addColorStop(1, 'rgba(220,240,255,0)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, 320, 200)
    // the room falls into cool shadow at its edges
    const edges = [
        [ctx.createLinearGradient(0, 0, 0, 16), 0, 0, 320, 16],
        [ctx.createLinearGradient(0, 200, 0, 184), 0, 184, 320, 16],
        [ctx.createLinearGradient(0, 0, 16, 0), 0, 0, 16, 200],
        [ctx.createLinearGradient(320, 0, 304, 0), 304, 0, 16, 200],
    ]
    for (const [g, x, y, w, h] of edges) {
        g.addColorStop(0, 'rgba(16,28,36,0.32)')
        g.addColorStop(1, 'rgba(16,28,36,0)')
        ctx.fillStyle = g
        ctx.fillRect(x, y, w, h)
    }
}

function drawTub(ctx, tick) {
    const x = 160, y = 127, w = 100, h = 34
    // shadow on the tile
    ctx.fillStyle = COOL
    ctx.beginPath(); ctx.ellipse(x + 2, y + h / 2 + 3, w / 2 + 2, h / 2 + 1, 0, 0, Math.PI * 2); ctx.fill()
    // the porcelain body
    ctx.fillStyle = '#f2efe6'
    ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 12); ctx.fill()
    ctx.strokeStyle = '#c8c4b4'; ctx.lineWidth = 1.5
    ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, 12); ctx.stroke()
    ctx.strokeStyle = 'rgba(160,156,140,0.5)'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.roundRect(x - w / 2 + 3, y - h / 2 + 3, w - 6, h - 6, 9); ctx.stroke()
    // the water, clipped to the basin
    ctx.save()
    ctx.beginPath(); ctx.roundRect(x - w / 2 + 5, y - h / 2 + 5, w - 10, h - 10, 8); ctx.clip()
    ctx.fillStyle = '#7ec4d4'
    ctx.fillRect(x - w / 2, y - h / 2, w, h)
    // ripple rings, expanding and fading
    for (let j = 0; j < 3; j++) {
        const ph = ((tick * 0.012) + j / 3) % 1
        ctx.strokeStyle = `rgba(200,236,244,${0.5 * (1 - ph)})`
        ctx.lineWidth = 1
        ctx.beginPath(); ctx.ellipse(x - 18, y + 2, 4 + ph * 22, 2 + ph * 9, 0, 0, Math.PI * 2); ctx.stroke()
    }
    // surface shimmer
    ctx.fillStyle = 'rgba(220,244,250,0.35)'
    for (let j = 0; j < 4; j++) {
        const px = x - 34 + j * 20 + Math.sin(tick * 0.03 + j * 2.1) * 3
        ctx.fillRect(px, y - 6 + (j % 2) * 10, 5, 1)
    }
    // bubbles along the far edge
    ctx.fillStyle = 'rgba(240,250,252,0.7)'
    for (let j = 0; j < 6; j++) {
        const bx = x - 38 + j * 15 + Math.sin(tick * 0.02 + j) * 1.5
        const by = y - h / 2 + 8 + Math.cos(tick * 0.025 + j * 1.7) * 1.2
        ctx.beginPath(); ctx.arc(bx, by, 1.4 + (j % 3) * 0.5, 0, Math.PI * 2); ctx.fill()
    }
    // the duck — bobs on the water, ripples its own wake
    const bob = Math.sin(tick * 0.05) * 1.4
    const dx = x + 22, dy = y - 2 + bob
    ctx.strokeStyle = 'rgba(200,236,244,0.4)'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.ellipse(dx, dy + 3.4, 7 + Math.sin(tick * 0.05) * 1.2, 2.4, 0, 0, Math.PI * 2); ctx.stroke()
    ctx.fillStyle = '#f8d020'
    ctx.beginPath(); ctx.ellipse(dx, dy, 5.5, 4, 0, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.arc(dx + 3.4, dy - 3.6, 3, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = 'rgba(216,176,16,0.9)'
    ctx.beginPath(); ctx.ellipse(dx - 1.4, dy - 0.6, 2.6, 1.8, -0.4, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#f87820'
    ctx.beginPath(); ctx.moveTo(dx + 6, dy - 4.4); ctx.lineTo(dx + 9.4, dy - 3.4); ctx.lineTo(dx + 6, dy - 2.6); ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#1c1c14'
    ctx.fillRect(dx + 3.6, dy - 4.6, 1, 1)
    ctx.restore()
    // the faucet — chrome at the head end, with a drip on the tick
    ctx.fillStyle = '#c4ccd4'
    ctx.fillRect(x + w / 2 - 12, y - h / 2 - 5, 4, 7)
    ctx.fillRect(x + w / 2 - 16, y - h / 2 - 7, 8, 3)
    ctx.fillStyle = '#e4ecf2'
    ctx.fillRect(x + w / 2 - 16, y - h / 2 - 7, 8, 1)
    if (tick % 90 < 30) {
        const dt = (tick % 90) / 30
        ctx.fillStyle = 'rgba(160,220,236,0.8)'
        ctx.fillRect(x + w / 2 - 13, y - h / 2 - 4 + dt * 8, 1.5, 2.5)
    }
}

function drawToothbrushes(ctx) {
    ctx.save()
    ctx.translate(40, 26)
    shadowEllipse(ctx, 0, 7, 7, 3, COOL)
    // two brushes leaning in the cup
    ctx.strokeStyle = '#e03828'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(-2, 4); ctx.lineTo(-5, -10); ctx.stroke()
    ctx.fillStyle = '#f0e8d0'; ctx.fillRect(-7, -14, 4, 5)
    ctx.strokeStyle = '#3058e0'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(2, 4); ctx.lineTo(4, -10); ctx.stroke()
    ctx.fillStyle = '#f0e8d0'; ctx.fillRect(2.5, -14, 4, 5)
    // the cup
    ctx.fillStyle = '#e8e4d8'
    ctx.beginPath(); ctx.roundRect(-6, -2, 12, 10, 2); ctx.fill()
    ctx.strokeStyle = '#b8b4a4'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.roundRect(-6, -2, 12, 10, 2); ctx.stroke()
    ctx.fillStyle = 'rgba(120,150,160,0.35)'; ctx.fillRect(-6, -2, 12, 2)
    ctx.restore()
}

function drawSoap(ctx) {
    ctx.save()
    ctx.translate(152, 24)
    shadowEllipse(ctx, 0, 4, 13, 6, COOL)
    // the dish
    ctx.fillStyle = '#ece8dc'
    ctx.beginPath(); ctx.ellipse(0, 2, 13, 6, 0, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#c4c0b0'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.ellipse(0, 2, 13, 6, 0, 0, Math.PI * 2); ctx.stroke()
    // the bar, still round from use
    ctx.fillStyle = '#a8d8b0'
    ctx.beginPath(); ctx.ellipse(0, 0, 8, 4.4, 0.1, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.4)'
    ctx.beginPath(); ctx.ellipse(-2, -1.2, 3.4, 1.6, 0.1, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
}

function drawTowel(ctx) {
    ctx.save()
    ctx.translate(272, 28)
    ctx.rotate(-0.06)
    shadowEllipse(ctx, 0, 7, 16, 5, COOL)
    // folded towel — stripes and the fold's shadow
    ctx.fillStyle = '#f0e8d0'
    ctx.beginPath(); ctx.roundRect(-16, -8, 32, 16, 3); ctx.fill()
    ctx.fillStyle = '#e07080'
    ctx.fillRect(-16, -5, 32, 3); ctx.fillRect(-16, 1, 32, 3)
    ctx.fillStyle = 'rgba(160,150,120,0.35)'; ctx.fillRect(-16, -8, 32, 2)
    ctx.strokeStyle = '#c8c0a8'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.roundRect(-16, -8, 32, 16, 3); ctx.stroke()
    ctx.restore()
}

function drawDrain(ctx) {
    ctx.save()
    ctx.translate(26, 180)
    // the drain set into the tile, with a wet glint
    ctx.fillStyle = '#8fa8b0'
    ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#5c747c'
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#8fa8b0'; ctx.lineWidth = 1.2
    for (const a of [0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4]) {
        ctx.beginPath(); ctx.moveTo(-5 * Math.cos(a), -5 * Math.sin(a)); ctx.lineTo(5 * Math.cos(a), 5 * Math.sin(a)); ctx.stroke()
    }
    ctx.strokeStyle = 'rgba(220,236,240,0.5)'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.arc(0, 0, 8, -2.4, -0.8); ctx.stroke()
    ctx.restore()
}

// ---------------------------------------------------------------- the track
let patKitchen = null
let patBath = null

function kitchenPattern() {
    const c = document.createElement('canvas')
    c.width = 8; c.height = 8
    const p = c.getContext('2d')
    p.fillStyle = '#1f6f45'; p.fillRect(0, 0, 8, 8)
    p.fillStyle = '#2e8f58'
    for (let y = 0; y < 8; y++) {
        for (let x = 0; x < 8; x++) {
            if (Math.abs(x - 3.5) + Math.abs(y - 3.5) < 3.6) p.fillRect(x, y, 1, 1)
        }
    }
    p.fillStyle = '#175233'
    p.fillRect(0, 0, 1, 1); p.fillRect(7, 0, 1, 1); p.fillRect(0, 7, 1, 1); p.fillRect(7, 7, 1, 1)
    return c
}

function bathPattern() {
    // the bath mat: woven teal stripes, worn at the corners
    const c = document.createElement('canvas')
    c.width = 8; c.height = 8
    const p = c.getContext('2d')
    p.fillStyle = '#1a6470'; p.fillRect(0, 0, 8, 8)
    p.fillStyle = '#2e93a2'
    p.fillRect(0, 1, 8, 2); p.fillRect(0, 5, 8, 2)
    p.fillStyle = 'rgba(255,255,255,0.09)'
    p.fillRect(0, 3, 8, 1)
    p.fillStyle = '#124a54'
    p.fillRect(0, 0, 1, 1); p.fillRect(7, 0, 1, 1); p.fillRect(0, 7, 1, 1); p.fillRect(7, 7, 1, 1)
    return c
}

function trackPattern(ctx, trackId) {
    if (trackId === 'bathroom') {
        if (!patBath) patBath = bathPattern()
        return ctx.createPattern(patBath, 'repeat')
    }
    if (!patKitchen) patKitchen = kitchenPattern()
    return ctx.createPattern(patKitchen, 'repeat')
}

function traceTrack(ctx, track) {
    const pts = track.pts
    ctx.beginPath()
    ctx.moveTo(pts[0].x, pts[0].y)
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y)
    ctx.closePath()
}

function drawTrack(ctx, track, look) {
    ctx.lineJoin = 'round'; ctx.lineCap = 'round'
    // The runner is a physical strip lying on the table — it casts (#11633
    // gap #2). Two offset strokes, wide-and-faint then tight-and-darker, give
    // the contact shadow a soft falloff toward the lower right, matching the
    // upper-left key light every piece of clutter already uses.
    ctx.save()
    ctx.translate(3, 4)
    traceTrack(ctx, track)
    ctx.strokeStyle = `rgba(${look.trackShadow},0.13)`
    ctx.lineWidth = HALF_W * 2 + 13
    ctx.stroke()
    ctx.translate(-1, -1)
    traceTrack(ctx, track)
    ctx.strokeStyle = `rgba(${look.trackShadow},0.2)`
    ctx.lineWidth = HALF_W * 2 + 9
    ctx.stroke()
    ctx.restore()
    // Rim light: a bright stroke nudged up-left toward the key light, almost
    // swallowed by the binding drawn over it — what peeks out is a thin lit
    // bevel on the edge facing the light and nothing on the shaded side, so
    // the dark edge keeps its line against the dark wood / mat (#11633 gap
    // #2: contrast from the edge light, not a uniform halo).
    ctx.save()
    ctx.translate(-1, -1)
    traceTrack(ctx, track)
    ctx.strokeStyle = look.rim
    ctx.lineWidth = HALF_W * 2 + 8.5
    ctx.stroke()
    ctx.restore()
    traceTrack(ctx, track)                                                    // the binding — the wall you see
    ctx.strokeStyle = look.bind
    ctx.lineWidth = HALF_W * 2 + 7
    ctx.stroke()
    traceTrack(ctx, track)                                                    // the runner
    ctx.strokeStyle = trackPattern(ctx, track.id)
    ctx.lineWidth = HALF_W * 2
    ctx.stroke()
    // the start/finish: a checker band across the corridor at sample 0
    const p = track.pts[0]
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

function drawSkids(ctx, fx, look) {
    if (!fx || !fx.skids) return
    for (const s of fx.skids) {
        ctx.fillStyle = `rgba(${look.skid},${(s.ttl / 100) * 0.32})`
        ctx.fillRect(Math.round(s.x) - 1, Math.round(s.y) - 1, 2, 2)
    }
}

// ---------------------------------------------------------------- the bolt
const BOLT = [[1.5, -6], [-2.5, 0.5], [-0.5, 0.5], [-1.5, 6], [3, -1], [0.8, -1]]

function drawTurbo(ctx, t, tick, look) {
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
        ctx.fillStyle = look.socket
        ctx.beginPath(); ctx.arc(t.x, t.y, 6.5, 0, Math.PI * 2); ctx.fill()
        ctx.strokeStyle = look.socketRing; ctx.lineWidth = 1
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
    { body: '#e03828', dark: '#8c1c10', light: '#f86848', shade: '#a82818', stripe: '#f0e8d0', helmet: '#f8d020', glass: '#26364e' },
    { body: '#3058e0', dark: '#182c8c', light: '#5c80f4', shade: '#2440b4', stripe: '#e8ecf8', helmet: '#dcdce4', glass: '#26364e' },
]

function drawCar(ctx, car, scheme, tick, look) {
    ctx.save()
    ctx.translate(car.x, car.y)
    ctx.rotate(car.hdg)
    // shadow on the floor — tight core under the body, light from above like the clutter
    ctx.fillStyle = look.carShadow
    ctx.beginPath(); ctx.ellipse(0.8, 2.2, 7.2, 4.8, 0, 0, Math.PI * 2); ctx.fill()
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
    // body — toy plastic: light nose deck, dark tail deck, outline crisp on top
    ctx.beginPath(); ctx.roundRect(-6.5, -4, 13, 8, 2.5)
    ctx.fillStyle = scheme.body; ctx.fill()
    ctx.fillStyle = scheme.shade; ctx.fillRect(-6.5, -3.4, 3.2, 6.8)   // tail deck
    ctx.fillStyle = scheme.light; ctx.fillRect(2.6, -3.4, 3.9, 6.8)    // nose deck
    ctx.strokeStyle = scheme.dark; ctx.lineWidth = 1; ctx.stroke()
    // the gloss dot on the nose deck — the toy-plastic shine
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(4.4, -2.2, 1.2, 1.6)
    // lamps: a warm pair on the nose, an ember pair on the tail — white in reverse
    ctx.fillStyle = '#fff8c8'
    ctx.fillRect(5.5, -3.2, 1.3, 1.3); ctx.fillRect(5.5, 1.9, 1.3, 1.3)
    ctx.fillStyle = car.reverseT > 0 ? '#fff8c8' : '#ff5030'
    ctx.fillRect(-6.7, -3.2, 1.2, 1.2); ctx.fillRect(-6.7, 2.0, 1.2, 1.2)
    // the cabin — rolls to the outside of the turn with the steer
    ctx.save()
    ctx.translate(0, -car.steer * 0.7)
    ctx.fillStyle = scheme.glass; ctx.fillRect(-0.8, -3, 3.6, 6)                 // windshield band
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.fillRect(-0.3, -2.6, 0.9, 5.2)
    ctx.fillStyle = scheme.stripe; ctx.fillRect(-5.5, -1.2, 4.5, 2.4)            // roof stripe
    ctx.fillStyle = scheme.helmet                                                // the driver
    ctx.beginPath(); ctx.arc(-2.6, 0, 1.8, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(-2.2, -1.2, 0.8, 2.4)       // visor
    ctx.restore()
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
    const track = gs.track || TRACK
    const look = LOOKS[track.id] || LOOKS.kitchen
    if (track.id === 'bathroom') {
        drawBathFloor(ctx, tick)
        drawTub(ctx, tick)
        drawToothbrushes(ctx)
        drawSoap(ctx)
        drawTowel(ctx)
        drawDrain(ctx)
    } else {
        drawTable(ctx, tick)
        drawPencil(ctx)
        drawMug(ctx, tick)
        drawBooks(ctx)
        drawDie(ctx)
    }
    drawTrack(ctx, track, look)
    drawSkids(ctx, fx, look)
    drawTurbo(ctx, gs.turbo, tick, look)
    drawCar(ctx, gs.rival, SCHEMES[1], tick, look)
    drawCar(ctx, gs.player, SCHEMES[0], tick, look)
    drawCountdown(ctx, gs)
}

// ---------------------------------------------------------------- the HUD
// No band: the look page promises the diorama fills the frame ("with no HUD
// band"). The HUD rides the table like printed markings under the room's own
// light law — a lit upper-left edge, a soft shadow cast lower-right, and an
// ink body dark enough to read on both the warm oak and the pale porcelain.
const HUD_INK = '#201409'
const HUD_HALO = 'rgba(24,14,4,0.62)'
function hudText(ctx, str, x, y, col, scale = 2) {
    text3(ctx, str, x + 1, y, HUD_HALO, scale)
    text3(ctx, str, x - 1, y, HUD_HALO, scale)
    text3(ctx, str, x, y + 1, HUD_HALO, scale)
    text3(ctx, str, x, y - 1, HUD_HALO, scale)
    text3(ctx, str, x, y, col, scale)
}
export function paintHud(ctx, gs) {
    // lap + place
    hudText(ctx, `LAP ${Math.min(gs.player.laps + 1, LAPS)}/${LAPS}`, 4, 2, '#f0e8d0')
    hudText(ctx, gs.place === 1 ? '1ST' : '2ND', 66, 2, gs.place === 1 ? '#58d8f8' : '#f08050')
    // the lap clock — the law, drawn as a draining bar on a small ink plate
    const frac = Math.max(0, gs.clock / LAP_TIME)
    const blink = gs.clock < 180 && Math.floor(gs.tick / 8) % 2 === 0
    ctx.fillStyle = 'rgba(32,20,9,0.4)'
    ctx.fillRect(95, 3, 89, 9)
    ctx.strokeStyle = HUD_INK; ctx.lineWidth = 1
    ctx.strokeRect(95.5, 3.5, 88, 8)
    if (!blink || gs.clock >= 180) {
        ctx.fillStyle = frac > 0.5 ? '#48c868' : frac > 0.25 ? '#e8c020' : '#e03828'
        ctx.fillRect(97, 5, Math.round(85 * frac), 5)
    }
    hudText(ctx, String(Math.max(0, Math.ceil(gs.clock / 60))), 188, 2, '#f0e8d0')
    // the turbo window, when it is burning
    if (gs.player.turboTicks > 0) {
        ctx.save()
        ctx.translate(214, 7.5)
        ctx.scale(0.8, 0.8)
        ctx.beginPath()
        ctx.moveTo(BOLT[0][0], BOLT[0][1])
        for (const [bx, by] of BOLT.slice(1)) ctx.lineTo(bx, by)
        ctx.closePath()
        ctx.strokeStyle = HUD_INK; ctx.lineWidth = 1.5
        ctx.stroke()
        ctx.fillStyle = '#f8d800'; ctx.fill()
        ctx.restore()
        ctx.fillStyle = 'rgba(32,20,9,0.5)'
        ctx.fillRect(222, 5, 26, 5)
        ctx.fillStyle = '#f8d800'
        ctx.fillRect(222, 5, Math.round(26 * gs.player.turboTicks / 90), 5)
    }
    // score, right-aligned
    const sc = String(gs.score).padStart(6, '0')
    hudText(ctx, sc, 316 - textWidth3(sc, 2), 2, '#f0e8d0')
}