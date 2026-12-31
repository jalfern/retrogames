// TALK ME DOWN — all art generated in code (RETRO bar, #1252). NES-era squad
// aesthetic: beveled steel panel, red 7-seg fuse, colored wire arcs, a cream
// typewritten manual with rule numbers in the red margin. 640x360 native.
import { WIRE_COLORS, GLYPHS, RULEBOOK, variantPool, BACK_FACT_STAMPS } from './engine.js'
import { ACCEPTED_HINT, KEY_CALL_HINT, TOUCH_CALL_HINT } from './voice.js'

export const W = 640
export const H = 360
export const PANEL = { x: 8, y: 8, w: 400, h: 336 }
export const RAIL = { x: 416, y: 8, w: 216, h: 336 }
// #1888 phone manual seat: on a touch device the guest IS the rulebook
// reader, so the page takes the bomb panel's 400px bay (the LCD rail keeps
// its exact y-band, the squad plate shrinks to the right strip). One size
// bump: rule type 7 -> 9px native = ~2mm at a 6-inch landscape scale.
export const MANUAL_WIDE = { x: 8, y: 8, w: 400, h: 296 }

export const P = {
    bench: '#17151c', benchHi: '#242031',
    steel: '#4a4f57', steelHi: '#7a808b', steelLo: '#2b2e33', seam: '#1c1e22',
    plate: '#3a3e45', plateHi: '#5c626c',
    fuseRed: '#ff2f2f', fuseDim: '#3d1214', amber: '#ffb62e',
    lcd: '#0e2416', lcdTxt: '#78ff96',
    cream: '#efe6c8', creamLo: '#d8cba4', ink: '#23201a', margin: '#c0392b',
    safe: '#41e05a', lock: '#ff3b30', off: '#2a2d31',
    wire: ['#e8323c', '#3f6ff5', '#f2c93c', '#37c24a', '#e8e8e0', '#232326'],
    wireHi: ['#ff7a80', '#8fb0ff', '#ffe385', '#86ef95', '#ffffff', '#9aa0aa'],
    // #3950: BLACK on a dark plate vanished (#232326 on near-black read as "no
    // wire", and lit #5a5a60 read as another grey wire). A black wire now gets
    // a lighter casing sheath so its silhouette reads, and the lit variant is
    // lifted past every grey in the frame — dark core, bright sheath = BLACK lit.
    wireCase: { 5: '#6b727b' },
    wireCaseHi: { 5: '#aeb4bd' },
    key: '#26282d', keyHi: '#3d4047', keyLo: '#15161a',
    led: '#33161a', ledOn: '#ffd23e',
}

// #5958: etched hardware row — stamped-metal legibility. A dark etch bite
// under a bright ink so the printed cabinet row (serial plate, squad/strikes
// labels, flip hint) reads at a glance on steel and plate, the same language
// as the bevels. RETRO bar: still 1px Press Start 2P, still steel-family hues.
export const ETCH = { ink: '#c9cfd9', shadow: '#20242a' }

const FONT = size => `${size}px "Press Start 2P", monospace`

// ---- 7-seg fuse ------------------------------------------------------------
const SEG = [
    [1, 1, 5, 1], [7, 1, 1, 5], [7, 7, 1, 5], [1, 13, 5, 1],
    [1, 7, 1, 5], [7, 13, 1, 0], [1, 7, 5, 1],
]
const DIG = [
    [1, 1, 1, 1, 1, 1, 0], [0, 1, 1, 0, 0, 0, 0], [1, 1, 0, 1, 1, 0, 1],
    [1, 1, 1, 1, 0, 0, 1], [0, 1, 1, 0, 0, 1, 1], [1, 0, 1, 1, 0, 1, 1],
    [1, 0, 1, 1, 1, 1, 1], [1, 1, 1, 0, 0, 0, 0], [1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 0, 1, 1],
]
export function segDigit(g, x, y, d, color, dim = P.fuseDim) {
    SEG.forEach((s, i) => {
        if (s[3] === 0) return
        g.fillStyle = DIG[d][i] ? color : dim
        g.fillRect(x + s[0], y + s[1], s[2], s[3])
    })
}
export function drawFuse(g, x, y, secs, urgent, tick = 0) {
    const mm = Math.max(0, Math.floor(secs / 60))
    const ss = Math.max(0, secs % 60)
    const col = urgent ? (secs % 2 ? '#ff5b5b' : P.fuseRed) : P.fuseRed
    ;[Math.floor(mm / 10), mm % 10].forEach((d, i) => { if (i > 0 || mm >= 10) segDigit(g, x + i * 10, y, d, col) })
    g.fillStyle = col; g.fillRect(x + 21, y + 12, 2, 2); g.fillRect(x + 21, y + 6, 2, 2)
    ;[Math.floor(ss / 10), ss % 10].forEach((d, i) => segDigit(g, x + 26 + i * 10, y, d, col))
    // #1305: last-10-s urgency — the whole fuse bezel throbs, not just digits.
    // Pulse alpha never reaches 0 so a screenshot at any phase catches it.
    if (urgent) {
        g.strokeStyle = `rgba(255,47,47,${(0.45 + 0.55 * (0.5 + 0.5 * Math.sin(tick / 5))).toFixed(2)})`
        g.lineWidth = 2; g.strokeRect(x - 8, y - 6, 112, 34); g.lineWidth = 1
    }
}

// ---- bench + panel -----------------------------------------------------------
export function drawBench(g) {
    g.fillStyle = P.bench; g.fillRect(0, 0, W, H)
    g.fillStyle = P.benchHi
    for (let i = 0; i < 90; i++) g.fillRect((i * 71 + 13) % W, (i * 47 + 7) % H, 2, 1)
}

function bevel(g, r, hi = P.steelHi, lo = P.steelLo) {
    g.fillStyle = P.steel; g.fillRect(r.x, r.y, r.w, r.h)
    g.fillStyle = hi; g.fillRect(r.x, r.y, r.w, 2); g.fillRect(r.x, r.y, 2, r.h)
    g.fillStyle = lo; g.fillRect(r.x, r.y + r.h - 2, r.w, 2); g.fillRect(r.x + r.w - 2, r.y, 2, r.h)
}

// #5958: stamped-metal etch — a dark bite one pixel down-right under the ink,
// so printed hardware text sits INTO the steel instead of floating on it.
export function stamped(g, text, x, y, ink = ETCH.ink) {
    g.fillStyle = ETCH.shadow; g.fillText(text, x + 1, y + 1)
    g.fillStyle = ink; g.fillText(text, x, y)
}

export function drawPanelShell(g) {
    bevel(g, PANEL)
    g.fillStyle = P.seam; g.fillRect(PANEL.x + 4, PANEL.y + 58, PANEL.w - 8, 1)
    // fuse housing
    g.fillStyle = '#141416'; g.fillRect(PANEL.x + 10, PANEL.y + 8, 108, 26)
    g.fillStyle = P.fuseDim; g.fillRect(PANEL.x + 12, PANEL.y + 10, 104, 22)
    // serial plate — the number itself moved to the BACK (#1802); the front
    // only tells you where it went (the original hides it — shout the joke).
    g.fillStyle = P.plate; g.fillRect(PANEL.x + 128, PANEL.y + 8, 116, 24)
    g.fillStyle = P.plateHi; g.fillRect(PANEL.x + 128, PANEL.y + 8, 116, 2); g.fillRect(PANEL.x + 128, PANEL.y + 8, 2, 24)
    // #10281: one size step up (6 -> 7) so the plate reads at play scale;
    // x nudged 2px left keeps the wider string inside the plate edge.
    g.font = FONT(7)
    stamped(g, 'SERIAL: SEE BACK', PANEL.x + 132, PANEL.y + 23)
    // bolt — #4010: lifted into the hardware row (rel 1..23) so the alarm
    // row (toast band, rel 25..47) passes below it without truncating the hex
    const bx = PANEL.x + 256, by = PANEL.y + 12
    g.fillStyle = '#8a8f98'; g.beginPath()
    for (let i = 0; i < 6; i++) {
        const a = Math.PI / 6 + i * Math.PI / 3
        const px = bx + Math.round(11 * Math.cos(a)), py = by + Math.round(11 * Math.sin(a))
        i ? g.lineTo(px, py) : g.moveTo(px, py)
    }
    g.closePath(); g.fill()
    g.fillStyle = '#5c626c'; g.fillRect(bx - 3, by - 3, 6, 6)
    // LED bar
    for (let i = 0; i < 9; i++) { g.fillStyle = P.off; g.fillRect(PANEL.x + 288 + i * 12, PANEL.y + 14, 8, 8) }
    // strike breakers — #11314: their own sub-row ABOVE the lamp bar (rel 2..12);
    // at rel 13..23 the sockets sat on lamps 5–8 and hid four of the nine LEDs.
    for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(PANEL.x + 380 - i * 14, PANEL.y + 7, 5, 0, 7); g.fillStyle = '#20242a'; g.fill() }
    // labels — #4010: stepped down one row so the alarm row above them (the
    // drawBanner band, rel 25..46) is never a strike cluster. #10281: one size
    // step up (7 -> 8) and the baseline one px down (rel 55) — the 8px caps
    // (rel 47..55) keep the 1px separation from the band and 3px to the seam.
    g.font = FONT(8)
    stamped(g, 'BOMB  SQUAD', PANEL.x + 12, PANEL.y + 55)
    stamped(g, 'STRIKES', PANEL.x + 336, PANEL.y + 55)
}

export function drawLeds(g, n) {
    for (let i = 0; i < 9; i++) {
        const lx = PANEL.x + 288 + i * 12, ly = PANEL.y + 14
        // #8102: lit lamps bloom — an 8px dot on the dark plate never read at
        // play scale; two soft halos in the lamp's own hue make "armed" obvious.
        if (i < n) {
            g.fillStyle = 'rgba(255,210,62,0.10)'; g.beginPath(); g.arc(lx + 4, ly + 4, 9, 0, 7); g.fill()
            g.fillStyle = 'rgba(255,210,62,0.18)'; g.beginPath(); g.arc(lx + 4, ly + 4, 6, 0, 7); g.fill()
        }
        g.fillStyle = i < n ? P.ledOn : P.led
        g.fillRect(lx, ly, 8, 8)
        if (i < n) { g.fillStyle = '#fff2b0'; g.fillRect(lx + 2, ly + 1, 3, 2) }
    }
}

export function drawBoltColor(g, c) {
    const bx = PANEL.x + 256, by = PANEL.y + 12 // #4010: matches drawPanelShell's lifted bolt
    g.fillStyle = P.wire[c]; g.beginPath()
    for (let i = 0; i < 6; i++) {
        const a = Math.PI / 6 + i * Math.PI / 3
        const px = bx + Math.round(8 * Math.cos(a)), py = by + Math.round(8 * Math.sin(a))
        i ? g.lineTo(px, py) : g.moveTo(px, py)
    }
    g.closePath(); g.fill()
    g.fillStyle = '#141416'; g.fillRect(bx - 2, by - 2, 4, 4)
}

export function drawStrikes(g, n) {
    // #11314: the lifted row sits one pixel under the top bevel, so a taken
    // strike's bloom would spill past the panel edge — clip to the steel.
    g.save()
    g.beginPath(); g.rect(PANEL.x, PANEL.y, PANEL.w, PANEL.h); g.clip()
    for (let i = 0; i < 3; i++) {
        const cx = PANEL.x + 380 - i * 14, cy = PANEL.y + 7 // #11314: lifted clear of the lamp bar
        // #8102: a taken strike blooms red so the breaker row reads at a glance
        if (i < n) {
            g.fillStyle = 'rgba(255,59,48,0.12)'; g.beginPath(); g.arc(cx, cy, 9, 0, 7); g.fill()
            g.fillStyle = 'rgba(255,59,48,0.20)'; g.beginPath(); g.arc(cx, cy, 6, 0, 7); g.fill()
        }
        g.beginPath(); g.arc(cx, cy, 5, 0, 7)
        g.fillStyle = i < n ? P.lock : '#20242a'; g.fill()
        if (i < n) { g.fillStyle = '#ffb3ad'; g.fillRect(cx - 2, cy - 2, 2, 2) }
    }
    g.restore()
}

// ---- modules ---------------------------------------------------------------
export function moduleRect(i, count) {
    const top = PANEL.y + 64
    const hh = (PANEL.h - 100 - (count - 1) * 6) / count
    return { x: PANEL.x + 8, y: top + i * (hh + 6), w: PANEL.w - 16, h: hh }
}

function stampPlate(g, r, stamp) {
    g.fillStyle = '#d9d2b8'; g.fillRect(r.x + r.w - 40, r.y + 4, 36, 12)
    g.fillStyle = '#8c8468'; g.fillRect(r.x + r.w - 40, r.y + 4, 36, 1)
    g.font = FONT(8); g.fillStyle = '#201d16'
    g.fillText(stamp, r.x + r.w - 35, r.y + 14)
}

// #1373: `sag` bows the wire sideways at mid-span — loose wire hangs, it does
// not run in ruler-straight parallel lines. Deterministic per wire index, so
// every frame draws the same snake.
// #6826: conductor language — a wire is a cylinder seated in a channel, not a
// flat stroke. Contact shadow sinks it into the bed; a dark right edge + pale
// left sheen give the round shading; a lit wire wears two soft rings that
// breathe on the render clock, so "lit" reads at play scale (the 1px filament
// core alone never did). Look-only: the sim and hash never hear the tick.
function drawWireShape(g, x0, y0, x1, y1, color, lit, pulse, sag = 0, tick = 0) {
    const midY = (y0 + y1) / 2
    const path = (ox, oy) => {
        g.beginPath(); g.moveTo(x0 + ox, y0 + oy)
        g.bezierCurveTo(x0 + sag + ox, midY + oy, x1 + sag + ox, midY + oy, x1 + ox, y1 + oy)
    }
    // #12887: the wire IS the round's signal (the manual says "cut the RED
    // wire"), so at play scale it reads as insulated hardware, not a stroke:
    // contact shadow, fat casing, a 5px core with a real cylinder (dark right
    // edge, pale left sheen, 2px each), and a wider lit halo. Look-only —
    // color + lit are untouched.
    // contact shadow first: everything else sits ON it, so the wire reads as
    // standing proud of the bed instead of pasted on it
    g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 7
    path(3, 2)
    g.stroke()
    // #3950: casing sheath for dark wires — draw the fat pale path first, the
    // dark core on top, so BLACK keeps a visible silhouette on the dark plate.
    const cs = lit ? P.wireCaseHi[color] : P.wireCase[color]
    if (cs && !pulse) {
        g.strokeStyle = cs; g.lineWidth = 8
        path(0, 0)
        g.stroke()
    }
    // lit halo: two rings in the wire's own hue, breathing slow (look-only)
    if (lit && !pulse) {
        const b = 0.5 + 0.5 * Math.sin(tick / 9)
        g.strokeStyle = P.wire[color] + '22'; g.lineWidth = 13
        path(0, 0); g.stroke()
        g.strokeStyle = P.wire[color] + (b > 0.5 ? '40' : '2e'); g.lineWidth = 8
        path(0, 0); g.stroke()
    }
    g.strokeStyle = lit ? P.wireHi[color] : P.wire[color]
    g.lineWidth = 5
    if (pulse) { g.strokeStyle = '#ffffff'; g.lineWidth = 6 }
    path(0, 0)
    g.stroke()
    if (!pulse) {
        // cylinder shading: dark right edge, pale left sheen — 2px so the
        // 5px core reads as a rounded insulated body, not a flat line
        g.lineWidth = 2
        g.strokeStyle = 'rgba(0,0,0,0.5)'; path(2, 0); g.stroke()
        g.strokeStyle = lit ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.4)'
        path(-2, 0); g.stroke()
    }
    g.lineWidth = 2
    if (lit) { // filament glow core
        g.strokeStyle = 'rgba(255,255,220,0.85)'
        path(0, 0)
        g.stroke()
    }
}

export function drawNeon(g, r, m, cursorSub, pulseWire, tick) {
    // #1373 fix: the span scales to the module, never spilling into the bay
    // below. #8102: it now fills the bay edge-to-edge instead of floating a
    // 148px band mid-recess — the dead strips above/below made the device read
    // as a dim sketch at play scale. Per-module, so the two-bay (~115px) round
    // still keeps its wiring inside its own bay.
    const top = r.y + 20
    const bot = r.y + r.h - 12
    const n = m.wires.length
    // #10271: milled wire channel — each lane gets a machined bed (dark groove
    // edges, lifted floor, one-pixel lit lip) so the wire sits IN hardware
    // instead of floating on open steel; the bay's middle stops reading as
    // empty paper at play scale. Look-only: the read (color + lit) is untouched.
    // #12887: beds deepened and widened to carry the thicker wire — the groove
    // walls read at play scale, so each lane is a machined channel, not a tint.
    for (let i = 0; i < n; i++) {
        const cxw = r.x + 22 + i * Math.floor((r.w - 56) / Math.max(1, n - 1))
        g.fillStyle = 'rgba(0,0,0,0.55)'
        g.fillRect(cxw - 8, top + 1, 3, bot - top - 2)
        g.fillRect(cxw + 6, top + 1, 3, bot - top - 2)
        g.fillStyle = 'rgba(158,178,205,0.16)'
        g.fillRect(cxw - 5, top + 1, 11, bot - top - 2)
        g.fillStyle = 'rgba(255,255,255,0.09)'
        g.fillRect(cxw - 5, top + 1, 1, bot - top - 2)
        g.fillStyle = 'rgba(0,0,0,0.35)'
        g.fillRect(cxw + 5, top + 1, 1, bot - top - 2)
    }
    // terminal strips top and bottom — #5535: real hardware now: a shadow line
    // off each strip, a bright top edge, and a slotted screw at each end so the
    // strips read as bolted bars, not painted lines.
    g.fillStyle = 'rgba(0,0,0,0.5)'
    g.fillRect(r.x + 6, bot + 2, r.w - 12, 1)
    g.fillRect(r.x + 6, top - 3, r.w - 12, 1)
    g.fillStyle = '#8a8f98'
    g.fillRect(r.x + 6, bot - 2, r.w - 12, 4)
    g.fillRect(r.x + 6, top - 2, r.w - 12, 4)
    g.fillStyle = '#9aa0aa'
    g.fillRect(r.x + 6, top - 2, r.w - 12, 1)
    g.fillRect(r.x + 6, bot - 2, r.w - 12, 1)
    for (const sx of [r.x + 10, r.x + r.w - 10]) {
        for (const sy of [top, bot]) {
            g.fillStyle = '#6b7078'; g.beginPath(); g.arc(sx, sy, 2.5, 0, 7); g.fill()
            g.fillStyle = '#22252a'
            g.fillRect(sx - 2, sy - 0.5, 4, 1)
            g.fillRect(sx - 0.5, sy - 2, 1, 4)
        }
    }
    m.wires.forEach((w, i) => {
        const x = r.x + 22 + i * Math.floor((r.w - 56) / Math.max(1, n - 1))
        const lit = w.lit && !m.solved
        // #1373: strain-relief nubs where the wire leaves each terminal strip
        // (rubber grommets keep the sag honest), plus a per-wire sideways bow.
        // #5535: the grommet grew a ferrule collar — metal cap, highlight row,
        // dark skirt — so each anchor reads at play scale instead of a 7x3
        // smudge; the wire screws into hardware at both ends.
        const sag = ((i * 5 + n) % 7) - 3
        // #12887: the anchor grew with the wire — a 9x5 grommet with a bright
        // crown and dark skirt, and a 7px solder flare, so each end reads as
        // the wire screwed into hardware at play scale.
        g.fillStyle = '#6b7078'
        g.fillRect(x - 4, top + 1, 9, 5)
        g.fillRect(x - 4, bot - 7, 9, 5)
        g.fillStyle = '#9aa0aa'
        g.fillRect(x - 4, top + 1, 9, 1)
        g.fillRect(x - 4, bot - 7, 9, 1)
        g.fillStyle = '#22252a'
        g.fillRect(x - 4, top + 5, 9, 1)
        g.fillRect(x - 4, bot - 3, 9, 1)
        // #10271: solder-pad flare where the wire screws into each strip —
        // the anchor reads as a joint on the bar, not a stroke ending on it.
        g.fillStyle = '#b8bec8'
        g.fillRect(x - 3, top - 1, 7, 2)
        g.fillRect(x - 3, bot - 1, 7, 2)
        g.fillStyle = 'rgba(0,0,0,0.4)'
        g.fillRect(x - 3, top + 1, 7, 1)
        g.fillRect(x - 3, bot + 1, 7, 1)
        if (w.cut) { // severed: two stubs + dangling end
            const midY = (top + bot) / 2
            g.strokeStyle = P.wire[w.color]; g.lineWidth = 5
            g.beginPath(); g.moveTo(x, top + 2); g.quadraticCurveTo(x - 4 + sag, midY - 16, x - 3, midY - 6); g.stroke()
            g.beginPath(); g.moveTo(x + 1, bot - 2); g.quadraticCurveTo(x + 6 + sag, midY + 4, x + 5, midY + 10); g.stroke()
            g.lineWidth = 1
        } else {
            drawWireShape(g, x, top + 2, x + 2, bot - 2, w.color, lit, pulseWire === i && tick % 12 < 6, sag, tick)
        }
        if (cursorSub === i && !m.solved) {
            // #3950: the 9x3 px dash alone was unreadable — players took strikes
            // without knowing which wire was aimed. Corner brackets now wrap the
            // aimed wire's whole span (the wire stays visible between corners),
            // and the seat dash grows. Blink keeps the old two-frame rhythm.
            const blink = tick % 20 < 12
            g.fillStyle = blink ? '#ffe66b' : '#fff'
            g.fillRect(x - 7, bot + 5, 15, 4)
            g.strokeStyle = blink ? 'rgba(255,230,107,0.85)' : 'rgba(255,255,255,0.85)'
            g.lineWidth = 1
            const bt = top + 1, bb = bot - 1
            g.beginPath()
            g.moveTo(x - 5, bt + 10); g.lineTo(x - 5, bt); g.lineTo(x + 7, bt)
            g.moveTo(x + 7, bb - 10); g.lineTo(x + 7, bb); g.lineTo(x - 5, bb)
            g.stroke()
        }
    })
    g.font = FONT(6); g.fillStyle = '#7d838d'; g.fillText('NEON', r.x + 8, r.y + 14)
}

export function drawDialModule(g, r, m, pulse, tick) {
    // knob plate + value + SET key, arranged across the module mid-line
    const cy = r.y + r.h / 2
    g.fillStyle = '#141416'; g.fillRect(r.x + 10, cy - 15, 44, 30)
    g.fillStyle = P.fuseDim; g.fillRect(r.x + 12, cy - 13, 40, 26)
    segDigit(g, r.x + 20, cy - 9, m.dial, P.amber, '#3d2c10')
    const cx = r.x + 90
    g.fillStyle = '#6b7078'; g.beginPath(); g.arc(cx, cy, 16, 0, 7); g.fill()
    g.fillStyle = '#3c4046'; g.beginPath(); g.arc(cx, cy, 12, 0, 7); g.fill()
    const ang = -Math.PI / 2 + (m.dial / 10) * Math.PI * 2
    g.strokeStyle = '#ffe66b'; g.lineWidth = 3
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + 10 * Math.cos(ang), cy + 10 * Math.sin(ang)); g.stroke()
    g.lineWidth = 1
    for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i / 10) * Math.PI * 2
        g.fillStyle = '#9aa0aa'
        g.fillRect(cx + 19 * Math.cos(a) - 1, cy + 19 * Math.sin(a) - 1, 2, 2)
    }
    const sx = r.x + r.w - 66, sy = r.y + r.h / 2 - 8
    const hot = pulse && tick % 12 < 6
    g.fillStyle = hot ? '#7dffb0' : P.key; g.fillRect(sx, sy, 54, 18)
    g.fillStyle = hot ? '#3faf6c' : P.keyHi; g.fillRect(sx, sy, 54, 2); g.fillRect(sx, sy, 2, 18)
    g.fillStyle = P.keyLo; g.fillRect(sx, sy + 16, 54, 2); g.fillRect(sx + 52, sy, 2, 18)
    g.font = FONT(8); g.fillStyle = hot ? '#093' : '#c9cfda'; g.fillText('SET', sx + 16, sy + 12)
    g.font = FONT(6); g.fillStyle = '#7d838d'; g.fillText('DIAL', r.x + 8, r.y + 14)
}

function glyphPath(g, gi, cx, cy, s, color) {
    g.fillStyle = color
    if (gi === 0) { // STAR
        g.beginPath()
        for (let i = 0; i < 10; i++) {
            const a = -Math.PI / 2 + i * Math.PI / 5
            const rad = i % 2 ? s * 0.45 : s
            const px = cx + rad * Math.cos(a), py = cy + rad * Math.sin(a)
            i ? g.lineTo(px, py) : g.moveTo(px, py)
        }
        g.closePath(); g.fill()
    } else if (gi === 1) { // DIAMOND
        g.beginPath(); g.moveTo(cx, cy - s); g.lineTo(cx + s * 0.7, cy); g.lineTo(cx, cy + s); g.lineTo(cx - s * 0.7, cy)
        g.closePath(); g.fill()
    } else if (gi === 2) { // CLUB
        g.beginPath(); g.arc(cx, cy - s * 0.4, s * 0.45, 0, 7); g.fill()
        g.beginPath(); g.arc(cx - s * 0.5, cy + s * 0.2, s * 0.45, 0, 7); g.fill()
        g.beginPath(); g.arc(cx + s * 0.5, cy + s * 0.2, s * 0.45, 0, 7); g.fill()
        g.fillRect(cx - 1, cy, 3, s)
    } else if (gi === 3) { // SPADE
        g.beginPath(); g.moveTo(cx, cy - s); g.lineTo(cx + s * 0.8, cy + s * 0.2)
        g.arc(cx, cy + s * 0.15, s * 0.8, 0.1, Math.PI - 0.1, false)
        g.lineTo(cx, cy - s)
        g.closePath(); g.fill()
        g.fillRect(cx - 1, cy + s * 0.2, 3, s * 0.8)
    } else if (gi === 4) { // BOLT
        g.beginPath()
        g.moveTo(cx + 2, cy - s); g.lineTo(cx - s * 0.6, cy + 1); g.lineTo(cx - 1, cy + 1)
        g.lineTo(cx - 2, cy + s); g.lineTo(cx + s * 0.6, cy - 1); g.lineTo(cx + 1, cy - 1)
        g.closePath(); g.fill()
    } else { // MOON
        g.beginPath(); g.arc(cx, cy, s * 0.9, 0, 7); g.fill()
        g.fillStyle = '#0e0f12'
        g.beginPath(); g.arc(cx + s * 0.5, cy - s * 0.25, s * 0.75, 0, 7); g.fill()
    }
}

export function drawGlyphModule(g, r, m, cursorSub, pulseGlyph, seqDone, tick) {
    const kh = Math.min(96, r.h - 28)
    const ky = r.y + (r.h - kh) / 2 + 4
    for (let i = 0; i < 6; i++) {
        const kx = r.x + 10 + i * Math.floor((r.w - 24) / 6), kw = Math.floor((r.w - 24) / 6) - 4
        const wasPressed = !m.solved && (seqDone || []).includes(i)
        const hot = (cursorSub === i && !m.solved && tick % 20 < 12) || wasPressed
        const pulse = pulseGlyph === i && tick % 12 < 6
        g.fillStyle = pulse ? '#1d7a4a' : hot ? '#454a52' : P.key
        g.fillRect(kx, ky, kw, kh)
        g.fillStyle = pulse ? '#7dffb0' : P.keyHi; g.fillRect(kx, ky, kw, 2); g.fillRect(kx, ky, 2, kh)
        g.fillStyle = P.keyLo; g.fillRect(kx, ky + kh - 2, kw, 2); g.fillRect(kx + kw - 2, ky, 2, kh)
        glyphPath(g, i, kx + kw / 2, ky + kh / 2, 7, m.solved ? '#2e5f3c' : wasPressed ? '#7dffb0' : '#cfd5df')
    }
    g.font = FONT(6); g.fillStyle = '#7d838d'; g.fillText('GLYPH', r.x + 8, r.y + 14)
}

// sequence progress dots for GLYPH modules
export function drawSeqDots(g, r, pressed) {
    for (let i = 0; i < 3; i++) {
        g.fillStyle = i < pressed ? P.safe : '#20242a'
        g.fillRect(r.x + r.w - 52 + i * 10, r.y + r.h - 6, 6, 3)
    }
}

export function moduleFrame(g, r, m, selected, cursorFlash, tick) {
    g.fillStyle = '#26292e'; g.fillRect(r.x, r.y, r.w, r.h)
    // #6260: the bay is a machined recess, not a void — vertical shade ramp in
    // the steel family (dark under the top lip, lifting toward the floor) so
    // the module has material before any grain lands. #9108: stops lifted one
    // step brighter — at play scale the old range read as black paper, and the
    // recess needs to read as steel for the wires to sit on material.
    const bay = g.createLinearGradient(0, r.y + 2, 0, r.y + r.h - 2)
    bay.addColorStop(0, '#12161d')
    bay.addColorStop(0.55, '#1a1e27')
    bay.addColorStop(1, '#242a36')
    g.fillStyle = bay; g.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4)
    // #5535: recessed bay — shadow inside the top/left lip, light inside the
    // bottom/right, so the module sits INTO the panel instead of pasted on it.
    // #9108: the lip shadow is a 3-step ramp, not a flat 2px line — at play
    // scale a hard 2px edge read as a drawn border; the ramp is the depth cue
    // that makes the recess read as machined steel.
    for (let d = 0; d < 3; d++) {
        g.fillStyle = `rgba(0,0,0,${(0.45 - d * 0.13).toFixed(2)})`
        g.fillRect(r.x + 2 + d, r.y + 2 + d, r.w - 4 - d * 2, 2)
        g.fillRect(r.x + 2 + d, r.y + 2 + d, 2, r.h - 4 - d * 2)
    }
    for (let d = 0; d < 2; d++) {
        g.fillStyle = `rgba(255,255,255,${(0.07 - d * 0.03).toFixed(2)})`
        g.fillRect(r.x + 2 + d, r.y + r.h - 4 - d, r.w - 4 - d * 2, 2)
        g.fillRect(r.x + r.w - 4 - d, r.y + 2 + d, 2, r.h - 4 - d * 2)
    }
    // #1373: brushed-aluminium grain — horizontal streaks seeded from the
    // stamp so the texture is welded to the module, not a per-frame shimmer.
    // #6260: denser, with seeded per-streak alpha so streaks vary like real
    // brushing instead of a uniform screen-door of hairlines.
    // #9108: grooves alternate light AND dark (real brushing is specular on one
    // side, shadow on the other) and every third streak is 2px wide — at play
    // scale the old single-sided 1px hairlines vanished and the bay read as
    // ruled paper over a void.
    const seed = m.stamp.charCodeAt(0) * 31 + m.stamp.charCodeAt(1)
    for (let i = 0; i < 40; i++) {
        const gy = r.y + 5 + ((seed * (i + 3) * 17) % Math.max(1, r.h - 10))
        const t = ((seed * (i + 7) * 13) % 11) / 11 // seeded 0..1 per streak
        const h = (seed + i) % 3 === 0 ? 2 : 1
        if (i % 3 === 2) g.fillStyle = `rgba(0,0,0,${(0.12 + t * 0.12).toFixed(3)})`
        else g.fillStyle = i % 2
            ? `rgba(255,255,255,${(0.06 + t * 0.1).toFixed(3)})`
            : `rgba(158,178,205,${(0.05 + t * 0.09).toFixed(3)})`
        g.fillRect(r.x + 4, gy, r.w - 8, h)
    }
    // #9108: corner vignette + raking specular sweep — two broad seeded passes
    // so the recess has falloff and a light direction at play scale. Both derive
    // from the stamp seed: stable per module, never a per-frame shimmer.
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2
    const vg = g.createRadialGradient(cx, cy, Math.min(r.w, r.h) * 0.22, cx, cy, Math.max(r.w, r.h) * 0.74)
    vg.addColorStop(0, 'rgba(0,0,0,0)')
    vg.addColorStop(1, 'rgba(0,0,0,0.45)')
    g.fillStyle = vg; g.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4)
    const sweep = 0.28 + ((seed % 45) / 100)
    const sp = g.createLinearGradient(r.x, 0, r.x + r.w, 0)
    sp.addColorStop(Math.max(0, sweep - 0.2), 'rgba(255,255,255,0)')
    sp.addColorStop(Math.min(1, sweep), 'rgba(255,255,255,0.09)')
    sp.addColorStop(Math.min(1, sweep + 0.2), 'rgba(255,255,255,0)')
    g.fillStyle = sp; g.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4)
    // corner screws, bottom edge (top corners carry the label + lamp)
    for (const sx of [r.x + 5, r.x + r.w - 5]) {
        const sy = r.y + r.h - 5
        g.fillStyle = '#6b7078'; g.beginPath(); g.arc(sx, sy, 2.5, 0, 7); g.fill()
        g.fillStyle = '#22252a'
        g.fillRect(sx - 2, sy - 0.5, 4, 1)
        g.fillRect(sx - 0.5, sy - 2, 1, 4)
    }
    if (m.solved) {
        // #1305: a real panel lamp — bezel ring + soft halo, readable at a glance
        // next to the red lock strobe. (Was a flat 6px square.)
        const lx = r.x + 7, ly = r.y + 7
        g.fillStyle = 'rgba(65,224,90,0.10)'; g.beginPath(); g.arc(lx, ly, 10, 0, 7); g.fill()
        g.fillStyle = 'rgba(65,224,90,0.22)'; g.beginPath(); g.arc(lx, ly, 6, 0, 7); g.fill()
        g.fillStyle = '#101a12'; g.beginPath(); g.arc(lx, ly, 4.5, 0, 7); g.fill()
        g.fillStyle = P.safe; g.beginPath(); g.arc(lx, ly, 3, 0, 7); g.fill()
        g.fillStyle = '#d6ffdd'; g.fillRect(lx - 1, ly - 2, 2, 1)
        g.font = FONT(7); g.fillStyle = '#2f7d43'; g.fillText('SAFE', r.x + 14, r.y + 11)
        if (m.flash > 0 && tick % 8 < 4) { g.fillStyle = 'rgba(65,224,90,0.18)'; g.fillRect(r.x, r.y, r.w, r.h) }
    } else if (m.locked > 0 && tick % 16 < 8) {
        g.fillStyle = 'rgba(255,59,48,0.22)'; g.fillRect(r.x, r.y, r.w, r.h)
        g.strokeStyle = P.lock; g.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2)
    }
    if (selected) {
        g.strokeStyle = cursorFlash > 0 && tick % 8 < 4 ? '#fff' : '#ffe66b'
        g.lineWidth = 2; g.strokeRect(r.x - 1, r.y - 1, r.w + 2, r.h + 2); g.lineWidth = 1
    }
    stampPlate(g, r, m.stamp)
}

// ---- manual rail -----------------------------------------------------------
export function wrapText(g, str, max) {
    const words = str.split(' ')
    const lines = []
    let cur = ''
    for (const w of words) {
        const cand = cur ? `${cur} ${w}` : w
        if (g.measureText(cand).width > max && cur) { lines.push(cur); cur = w } else cur = cand
    }
    if (cur) lines.push(cur)
    return lines
}

const PAGE_NAME = { N: 'PAGE N — WIRES', D: 'PAGE D — DIALS', G: 'PAGE G — GLYPHS' }
const FOOTER = {
    N: ['COLOR MAP', '0 RED   1 BLUE', '2 YELLOW 3 GREEN', '4 WHITE 5 BLACK'],
    D: ['digits are 0-9', 'serial = the plate', 'on the BACK — flip!'],
    G: ['GLYPH MAP', '0 STAR   1 DIAMOND', '2 CLUB   3 SPADE', '4 BOLT   5 MOON'],
}

// drawManual — the typewritten page seat 2 owns. page: 0 N / 1 D / 2 G,
// line = seat-2 cursor, stamps = live module stamps (highlight what matters).
// #1888: `rect` lets the phone guest seat take the wide bay (MANUAL_WIDE);
// a wide page bumps every type a step (+2px, +2 leading) so the rulebook
// reads on a 6-inch screen. Default RAIL keeps pixel-for-pixel the desktop
// page (existing pixel gates stay pinned).
export function drawManual(g, page, line, stamps, tick, hidden, flag, flipped = 0, rect = RAIL) {
    const wide = rect.w > 300
    const lh = wide ? 12 : 10
    const r = rect
    bevel(g, r, '#5d4a2f', '#2e2415')
    if (hidden) {
        g.fillStyle = '#2b2e33'; g.fillRect(r.x + 6, r.y + 6, r.w - 12, r.h - 12)
        g.font = FONT(7 + (wide ? 2 : 0)); g.fillStyle = '#7d838d'
        g.fillText('THE MANUAL', r.x + 40, r.y + 160)
        g.fillText('IS SOMEONE', r.x + 44, r.y + 176)
        g.fillText("ELSE'S JOB", r.x + 52, r.y + 192)
        g.fillText('B: LOOK ANYWAY', r.x + 28, r.y + 216)
        return
    }
    g.fillStyle = P.cream; g.fillRect(r.x + 6, r.y + 6, r.w - 12, r.h - 12)
    g.fillStyle = P.creamLo; g.fillRect(r.x + 6, r.y + r.h - 18, r.w - 12, 12)
    g.fillStyle = P.margin; g.fillRect(r.x + 24, r.y + 6, 1, r.h - 12)
    // binder rings
    for (let i = 0; i < 3; i++) { g.fillStyle = '#8a8f98'; g.beginPath(); g.arc(r.x + 13, r.y + 40 + i * (wide ? 96 : 110), 4, 0, 7); g.fill(); g.fillStyle = P.cream; g.beginPath(); g.arc(r.x + 13, r.y + 40 + i * (wide ? 96 : 110), 2, 0, 7); g.fill() }
    const key = ['N', 'D', 'G'][page]
    g.font = FONT(8 + (wide ? 2 : 0)); g.fillStyle = P.ink
    g.fillText(PAGE_NAME[key], r.x + 32, r.y + 26)
    g.fillStyle = '#b7ab86'; g.fillRect(r.x + 32, r.y + 32, r.w - 44, 1)
    g.font = FONT(7 + (wide ? 2 : 0))
    const fs = 7 + (wide ? 2 : 0)
    const pool = variantPool(key, 99)
    const blocks = pool.map(v => wrapText(g, RULEBOOK[key].find(r2 => r2.id === key + v).text, r.w - 66))
    // fit pass (#1888): the wide page's footer sits higher (shorter bay) —
    // if the rule block would walk into it, drop one leading step first.
    const footTop = r.y + r.h - (wide ? 78 : 73)
    let lh2 = lh
    if (wide && r.y + 44 + blocks.reduce((a, b) => a + b.length * lh2 + 8, 0) - 8 > footTop - 4) lh2 = fs + 1
    let y = r.y + (wide ? 44 : 46)
    pool.forEach((v, idx) => {
        const rule = RULEBOOK[key].find(r2 => r2.id === key + v)
        const live = stamps.includes(rule.id)
        const lines = blocks[idx]
        if (line === idx) {
            g.fillStyle = '#2f7d43'
            g.fillText('>', r.x + 28, y)
            g.fillStyle = 'rgba(47,125,67,0.12)'
            g.fillRect(r.x + 26, y - 8, r.w - 38, lines.length * lh2 + 3)
        }
        g.fillStyle = live ? P.margin : '#8a8168'
        g.fillText(rule.id, r.x + 34, y)
        g.fillStyle = P.ink
        lines.forEach((ln, li) => g.fillText(ln, r.x + 58, y + li * lh2))
        // #1373: seat 2's flag (A/F) leaves a paperclip on the rule line —
        // the page itself records what the manual player shouted about.
        if (flag && flag === rule.id) {
            const clipX = r.x + r.w - 22
            const clipY = y - 11
            g.strokeStyle = '#9aa0aa'; g.lineWidth = 1
            g.beginPath()
            g.moveTo(clipX + 1, clipY + 11)
            g.lineTo(clipX + 1, clipY + 3)
            g.arc(clipX + 3, clipY + 3, 2, Math.PI, 0)
            g.lineTo(clipX + 5, clipY + 13)
            g.lineTo(clipX + 2.5, clipY + 13)
            g.lineTo(clipX + 2.5, clipY + 6)
            g.stroke()
        }
        y += lines.length * lh2 + 8
    })
    g.font = FONT(6 + (wide ? 2 : 0)); g.fillStyle = '#6b6350'
    FOOTER[key].forEach((ln, i) => g.fillText(ln, r.x + 30, r.y + r.h - (wide ? 78 : 73) + i * (wide ? 10 : 9)))
    // #1802: the flip conversation. When a LIVE rule on this page reads a
    // back-plate fact (serial/batteries), seat 2 gets the word — the manual
    // player is the one who must shout "FLIP IT". Greys out once the bomb
    // is already on its back (gs.flip via simState).
    if (stamps.some(s => BACK_FACT_STAMPS.includes(s) && s[0] === key)) {
        if (flipped) {
            g.fillStyle = '#9a917a'
            g.fillText('BACK IS UP — READ IT ALOUD', r.x + 30, r.y + r.h - (wide ? 46 : 44))
        } else {
            g.fillStyle = tick % 40 < 26 ? '#b0541f' : '#8a8168'
            g.fillText('ASK THEM TO FLIP IT!', r.x + 30, r.y + r.h - (wide ? 46 : 44))
        }
    }
    // #1373: the accepted-call shapes, printed right on the page (#1247) —
    // a manual player who never read a screen knows exactly what to shout.
    g.fillStyle = '#4a4436'
    g.fillText('MIC V — OR X TYPES IT', r.x + 30, r.y + r.h - (wide ? 37 : 35))
    g.fillText('"CUT RED" "DIAL 7" "SET"', r.x + 30, r.y + r.h - (wide ? 28 : 26))
    g.font = FONT(6 + (wide ? 2 : 0)); g.fillStyle = '#8a8168'
    g.fillText('< PAGE >   A: FLAG', r.x + 44, r.y + r.h - 14)
}

// ---- the back panel (#1797) --------------------------------------------------
// The maintenance side of the block: a riveted plate bolted over the module
// bays, a hazard stencil, the battery bank D5/G5 demand aloud, and — since
// #1802 — the SERIAL on its ID plate. The fuse and the strike breakers stay
// drawn by the caller — pressure never hides.
// ---- #1923 THE SLIDE (view-only rail animation) -----------------------------
// The original does not teleport a cell between tray and pocket — it slides it
// along the rail. fx is built and stepped by the RENDERER from diffs of
// (held, tray, sel); it consumes zero engine events and never feeds back, so
// the hash law from #1923's audio pass stands untouched. 14 frames (~230 ms):
// slide along the groove to the open mouth, then swing down to the pocket clip
// with a tilt that seats flat at both ends of the path.
export function makeRailFx() {
    return { key: '', held: 0, tray: [0, 0, 0], sel: 2, handPos: 2, anim: null }
}
export function stepRailFx(fx, held = 0, trayIn = null, selIn = 2, key = '') {
    const tray = Array.isArray(trayIn) && trayIn.length === 3 ? trayIn.map((v) => (v ? 1 : 0)) : null
    if (key !== fx.key) { // new bomb: re-baseline silently, no ghost from the last plate
        fx.key = key; fx.anim = null; fx.handPos = selIn
        if (tray) { fx.tray = tray.slice(); fx.held = held ? 1 : 0 }
        return fx
    }
    if (tray) {
        if (fx.held === 0 && held > 0) {
            const slot = fx.tray.findIndex((v, i) => v === 1 && tray[i] === 0)
            if (slot >= 0) fx.anim = { kind: 'out', slot, t: 0, dur: 14 }
        } else if (fx.held > 0 && held === 0) {
            const slot = fx.tray.findIndex((v, i) => v === 0 && tray[i] === 1)
            if (slot >= 0) fx.anim = { kind: 'in', slot, t: 0, dur: 14 }
        }
        fx.tray = tray
    }
    fx.held = held ? 1 : 0
    fx.sel = selIn >= 0 && selIn <= 2 ? selIn | 0 : fx.sel
    if (fx.anim && ++fx.anim.t > fx.anim.dur) fx.anim = null
    // the hand glides between holders instead of jumping (press-edge law:
    // this only ever runs from the render loop, never the sim)
    const hd = fx.sel - fx.handPos
    fx.handPos = Math.abs(hd) < 0.06 ? fx.sel : fx.handPos + Math.sign(hd) * Math.min(0.34, Math.abs(hd))
    return fx
}
// the flight path for a cell leaving/entering holder `slot` (PANEL-relative).
// s=0 sits flush in the slot; s=1 sits flush in the pocket clip (344,244,32,26).
export function railCellPose(slot, s) {
    const x0 = 118 + slot * 68
    const se = Math.min(1, s / 0.55); const e0 = se * se * (3 - 2 * se)
    const q = Math.max(0, (s - 0.55) / 0.45); const e = q * q * (3 - 2 * q)
    return {
        x: x0 + (290 - x0) * e0 + (344 - 290) * e,
        y: 146 + (244 - 146) * e,
        w: 44 - 12 * e,
        h: 74 - 48 * e,
        tilt: 0.3 * Math.sin(Math.PI * e),
    }
}
function drawGhostCell(g, x, y, w, h, tilt) {
    g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(tilt)
    g.fillStyle = '#c98f1f'; g.fillRect(-w / 2, -h / 2, w, h)
    g.fillStyle = P.amber; g.fillRect(-w / 2 + 3, -h / 2 + 3, w - 6, h - 6)
    g.fillStyle = '#8a6512'
    if (h >= 44) { g.fillRect(-w / 2 + 8, -h / 2 + 22, w - 16, 3); g.fillRect(-w / 2 + 8, -h / 2 + 38, w - 16, 3) }
    else if (h >= 20) g.fillRect(-w / 2 + 5, -1, w - 10, 2)
    g.restore()
}

// #1917 THE RAIL: the three holders are a slide-rail tray with a SEEDED cell
// layout. The rail opens at the right; a cell with another cell between it and
// the opening has its pull-tab clipped (dark slate), the open-end cell wears a
// bright amber tab. < > moves the hand; the action line names what A does for
// THIS slot — never lies (plate truth, hash truth, engine truth: one rail).
// #1923 OPEN-END LEGIBILITY: at phone scale the tab pair was the whole story
// and it read as noise. Now three things say "this end opens": the groove's
// wall bars stop short of the mouth, a double chevron points out of the gap,
// and the blocked tabs sit near-black against the holders (the free tab keeps
// its amber). The word and the arrow share one clock — railMouthGlow.
export const RAIL_TAB_FREE = '#8a6512'
export const RAIL_TAB_BLOCKED = '#22262b'
// #1992: decisive deny inks. The rail floor sits at #33373d (lum 54.5) and the
// old shared plateHi copy (#5c626c, lum 97.5) measured 1.79x there — under the
// rec-601 phone-scale floor. Jammed cells flash deny-red, empty holders slate;
// both clear 2.9x so the WORD is readable at phone scale, not just implied.
export const RAIL_DENY_JAM = '#ff8a7e'
export const RAIL_DENY_EMPTY = '#9aa0aa'
export const railMouthGlow = (tick) => tick % 60 < 38
// #1915 idle bob: the seated battery breathes over a 48-tick clock (2px max —
// one integer step per 12 ticks so the plate stays pixel-crisp).
export const RAIL_BOB = [0, 1, 2, 1]
// #1923 THE SLIDE: pass fx (makeRailFx/stepRailFx) and the pulled/seated cell
// flies the rail instead of teleporting; fx=null keeps this byte-identical to
// the pre-slide plate (old callers, pixel gates).
export function drawBack(g, batteries, tick, serial = 'XX0X0', held = 0, trayIn = null, selIn = 2, fx = null, pullPulse = false, flipLead = false) {
    const tray = Array.isArray(trayIn) && trayIn.length === 3
        ? trayIn.map(v => (v ? 1 : 0))
        : [0, 1, 2].map(i => (i < batteries ? 1 : 0)) // pre-rail callers: the classic left-packed plate
    const sel = selIn >= 0 && selIn <= 2 ? selIn | 0 : 2
    let open = -1
    for (let j = 2; j >= 0; j--) if (tray[j]) { open = j; break }
    // #1923 THE SLIDE: while a cell flies home, its holder reads empty — the
    // ghost carries it, so the rail never shows the same cell twice.
    const inFlight = fx && fx.anim && fx.anim.t <= fx.anim.dur ? fx.anim : null
    const mask = inFlight && inFlight.kind === 'in' ? inFlight.slot : -1
    bevel(g, PANEL, '#3f444c', '#1f2226')
    g.fillStyle = '#33373d'; g.fillRect(PANEL.x + 6, PANEL.y + 50, PANEL.w - 12, PANEL.h - 58)
    g.fillStyle = '#42474e'; g.fillRect(PANEL.x + 6, PANEL.y + 50, PANEL.w - 12, 2); g.fillRect(PANEL.x + 6, PANEL.y + 50, 2, PANEL.h - 58)
    // #1802: this is where the SERIAL lives — a dark ID plate riveted to the
    // maintenance side. The original hides it here ("Serial Port!"); reading it
    // aloud is the flip's whole payoff. The bolt/LED bar stay hidden.
    g.fillStyle = '#3a3e45'; g.fillRect(PANEL.x + 124, PANEL.y + 4, 224, 32)
    g.fillStyle = '#20242a'; g.fillRect(PANEL.x + 124, PANEL.y + 4, 224, 1)
    g.fillStyle = '#141416'; g.fillRect(PANEL.x + 132, PANEL.y + 9, 132, 22)
    g.fillStyle = '#8a8f98'; g.fillRect(PANEL.x + 132, PANEL.y + 9, 132, 1); g.fillRect(PANEL.x + 132, PANEL.y + 9, 1, 22)
    g.font = FONT(6); g.fillStyle = '#7d838d'
    g.fillText('SERIAL', PANEL.x + 138, PANEL.y + 17)
    g.font = FONT(10); g.fillStyle = '#d8dce2'
    g.fillText(String(serial).slice(0, 6), PANEL.x + 138, PANEL.y + 28)
    g.font = FONT(6); g.fillStyle = '#5c626c'
    g.fillText('FACT PLATE', PANEL.x + 272, PANEL.y + 24)
    // rivets
    g.fillStyle = '#20242a'
    for (const [rx, ry] of [[16, 60], [PANEL.w - 22, 60], [16, PANEL.h - 18], [PANEL.w - 22, PANEL.h - 18], [124 + 4, 12], [124 + 216, 12]]) {
        g.beginPath(); g.arc(PANEL.x + rx, PANEL.y + ry, 3, 0, 7); g.fill()
    }
    g.font = FONT(8); g.fillStyle = '#8a8f98'
    g.fillText('MAINTENANCE PANEL', PANEL.x + 96, PANEL.y + 82)
    g.font = FONT(6); g.fillStyle = '#6b7078'
    g.fillText('PROPERTY OF BOMB SQUAD - DO NOT LOSE', PANEL.x + 60, PANEL.y + 98)
    for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#b98a1e' : '#2a2d31'; g.fillRect(PANEL.x + 20 + i * 30, PANEL.y + 108, 30, 6) }
    g.font = FONT(7); g.fillStyle = P.amber
    g.fillText('BATTERIES', PANEL.x + 152, PANEL.y + 136)
    g.font = FONT(5); g.fillStyle = '#5c626c'
    g.fillText('< > PICKS THE CELL', PANEL.x + 236, PANEL.y + 136)
    // the rail itself: a groove the cells slide along. #1923 legibility: the
    // wall bars stop short (200 of the 214 groove) so the mouth is drawn open,
    // not just named — and the chevron below points through the gap.
    g.fillStyle = '#141519'; g.fillRect(PANEL.x + 112, PANEL.y + 150, 214, 74)
    g.fillStyle = '#20242a'; g.fillRect(PANEL.x + 112, PANEL.y + 150, 200, 2); g.fillRect(PANEL.x + 112, PANEL.y + 222, 200, 2)
    const mouth = railMouthGlow(tick)
    g.fillStyle = mouth ? '#8a6512' : '#4a4f57'
    g.fillText('OPEN', PANEL.x + 330, PANEL.y + 146)
    // the mouth arrow: a double chevron in the wall gap, pointing out of the
    // rail, pulsing on the same clock as the OPEN word (one law, one story).
    // #1923 PULL IT: a heard pull-call leads the drain on its OWN faster
    // clock — the arrow throbs double-time; the word keeps the shared clock,
    // so the hint can never masquerade as the law.
    // #1915 fresh-flip lead: a phone player who never touches the mic must
    // still learn the back has a verb — for a moment after the tilt the plate
    // beats the same faster hint itself. Unlike the heard call (whose arrow
    // only points at the mouth, always honest), the auto lead is legality-
    // gated below: it can never promise a pull A cannot do this instant.
    const autoLead = flipLead && held === 0 && batteries > 0 && sel === open && tray[sel] === 1
    const pullGlow = (pullPulse || autoLead) && tick % 32 < 20
    g.fillStyle = mouth || pullGlow ? '#ffd23e' : '#4a4f57'
    for (let c = 0; c < 2; c++) for (let k = 0; k < 5; k++)
        g.fillRect(PANEL.x + 328 + c * 6 + (2 - Math.abs(2 - k)), PANEL.y + 178 + k * 3, 3, 3)
    for (let i = 0; i < 3; i++) {
        const bx = PANEL.x + 118 + i * 68, by = PANEL.y + 146
        const occ = tray[i] === 1 && i !== mask
        const pullable = occ && i === open
        if (occ) {
            // the pull-tab tells the rail law: bright amber = free at the open
            // end; near-black = clipped behind a neighbor (it goes first).
            g.fillStyle = pullable ? RAIL_TAB_FREE : RAIL_TAB_BLOCKED; g.fillRect(bx + 14, by, 16, 8)
            g.fillStyle = '#c98f1f'; g.fillRect(bx, by + 6, 44, 74)
            g.fillStyle = P.amber; g.fillRect(bx + 3, by + 9, 38, 68)
            g.fillStyle = '#8a6512'
            g.fillRect(bx + 8, by + 22, 28, 3); g.fillRect(bx + 8, by + 38, 28, 3)
            if (pullable) { g.fillStyle = '#3a2c08'; g.fillText('>', bx + 34, by + 30) }
        } else {
            g.fillStyle = '#1c1e22'; g.fillRect(bx + 14, by, 16, 8)
            g.fillStyle = '#1c1e22'; g.fillRect(bx, by + 6, 44, 74)
            g.fillStyle = '#141519'; g.fillRect(bx + 4, by + 10, 36, 66)
        }
        g.font = FONT(6); g.fillStyle = occ ? '#3a2c08' : '#3d4148'
        g.fillText(String(i + 1), bx + 19, by + 80)
    }
    // the hand: pulsing corner brackets, gliding between holders (#1923 —
    // fx.handPos is a float slot index; fx=null sits it exactly on the pick)
    {
        const pos = fx ? fx.handPos : sel
        const cx = PANEL.x + 118 + pos * 68 - 4, cy = PANEL.y + 146 - 6, cw = 52, ch = 92
        g.fillStyle = tick % 40 < 26 ? '#ffd23e' : '#8a6d14'
        g.fillRect(cx, cy, 10, 2); g.fillRect(cx + cw - 10, cy, 10, 2)
        g.fillRect(cx, cy + ch - 2, 10, 2); g.fillRect(cx + cw - 10, cy + ch - 2, 10, 2)
        g.fillRect(cx, cy, 2, 10); g.fillRect(cx + cw - 2, cy, 2, 10)
        g.fillRect(cx, cy + ch - 10, 2, 10); g.fillRect(cx + cw - 2, cy + ch - 10, 2, 10)
    }
    // #1923 THE SLIDE: the cell in flight — out rides the groove then swings
    // to the pocket; in reverses the path. s runs the pose in both directions.
    if (inFlight) {
        const s = inFlight.kind === 'out' ? inFlight.t / inFlight.dur : 1 - inFlight.t / inFlight.dur
        const p = railCellPose(inFlight.slot, s)
        drawGhostCell(g, PANEL.x + p.x, PANEL.y + p.y, p.w, p.h, p.tilt)
    }
    // #1909 THE DRAIN: the pocket — a battery in hand sits clipped to the
    // plate's corner, and the action line names what A does right now. The
    // empty slots above already show the drain (they are drawn live).
    if (held > 0) {
        const hx = PANEL.x + 344, hy = PANEL.y + PANEL.h - 92
        g.fillStyle = '#20242a'; g.fillRect(hx - 4, hy - 4, 52, 40) // pocket clip
        // #1923 THE SLIDE: mid-flight the ghost carries the cell — the clip
        // stands empty until it arrives, so the plate never shows it twice.
        if (!inFlight || inFlight.kind !== 'out') {
            // #1915 idle bob: a clipped battery breathes 2px so IN HAND reads
            // at phone scale while nothing else moves — the badge says the hand
            // is loaded, the bob shows it. View-only: zero sim reads, the hash
            // law is untouched (view never enters it).
            const bob = RAIL_BOB[Math.floor(tick / 12) % 4]
            g.fillStyle = '#c98f1f'; g.fillRect(hx, hy + bob, 32, 26)
            g.fillStyle = P.amber; g.fillRect(hx + 2, hy + bob + 3, 28, 20)
            g.fillStyle = '#8a6512'; g.fillRect(hx + 5, hy + bob + 9, 22, 2)
            g.fillStyle = '#d8dce2'; g.fillRect(hx + 34, hy + bob - 4, 6, 5); g.fillRect(hx + 34, hy + bob + 25, 6, 5)
        }
        // #1992: the holder readout must read at phone scale — an amber badge
        // under dark ink, one size up. The badge carries "the hand is loaded"
        // even before the 7px word resolves on a small screen.
        g.fillStyle = '#ffd23e'; g.fillRect(hx - 4, hy + 36, 52, 10)
        g.font = FONT(7); g.fillStyle = '#20242a'
        g.fillText('IN HAND', hx - 2, hy + 44)
    }
    // the action line is the selected slot's truth, never the plate's average
    g.font = FONT(6)
    const line = held > 0 ? 'A PUTS IT BACK'
        : batteries <= 0 ? 'PLATE EMPTY'
            : tray[sel] === 0 ? 'EMPTY SLOT'
                : sel === open ? 'A PULLS IT OUT' : 'BLOCKED - IT CLIPS RIGHT'
    g.fillStyle = held > 0 ? '#ffd23e'
        : sel === open && batteries > 0 && tray[sel] === 1 ? '#7dffb0'
            : tray[sel] === 1 ? RAIL_DENY_JAM : RAIL_DENY_EMPTY // #1992: jammed vs empty, both > 2x the floor
    g.fillText(line, PANEL.x + 130, PANEL.y + PANEL.h - 60)
    // #1923 PULL IT: with a pull-call ringing, the action line itself leads
    // on the fast clock when a pull is actually legal right now (open end,
    // cell seated, hands empty) — the shout echoes the truth, never a lie.
    if (pullGlow && held === 0 && batteries > 0 && sel === open && tray[sel] === 1)
        g.fillText('PULL IT -> A', PANEL.x + 228, PANEL.y + PANEL.h - 60)
    g.font = FONT(6); g.fillStyle = tick % 50 < 32 ? '#7dffb0' : '#41544a'
    g.fillText('DOWN TILTS IT BACK', PANEL.x + 122, PANEL.y + PANEL.h - 48)
}

// the face-up nudge: where the tilt lives, printed while there is nothing to
// shout about. Pulses bright when a FLIP call reached the mic (#1247 law —
// heard words make things visible, they never act).
export function drawFlipHint(g, pulse, tick) {
    g.font = FONT(8) // #10281: rides the stepped label row, one size step up
    stamped(g, '^ UP FLIPS IT', PANEL.x + 96, PANEL.y + 55, pulse && tick % 16 < 10 ? '#ffd23e' : ETCH.ink)
}

// ---- chrome bits -----------------------------------------------------------
// #1415: the defuser's LCD rail carries the accepted call shapes etched under
// the glass — the manual page got them at #1373, seat 1 had nothing. Text is
// the shared ACCEPTED_HINT const (grammar/page/footer can never drift). The
// frame grows downward (flush with the panel bottom) so the glass and the
// order-text pixels keep their exact coordinates — existing pixel gates stay
// pinned. The footer glows LCD-green while the mic listens, dim steel while
// it is off: the hint doubles as a quiet mic-state echo.
export function drawOrderRail(g, order, flag, flicker = 0, micOn = false, touch = false) {
    const y = PANEL.y + PANEL.h - 32
    g.fillStyle = '#0a0d0b'; g.fillRect(PANEL.x + 8, y, PANEL.w - 16, 32)
    g.fillStyle = P.lcd; g.fillRect(PANEL.x + 10, y + 2, PANEL.w - 20, 18)
    // #1305: an arriving order lands with a 2-frame LCD flicker (the glass
    // stutters before the text settles), synced to the partner blip.
    if (flicker > 0) {
        if (flicker % 2 === 0) { g.fillStyle = 'rgba(120,255,150,0.18)'; g.fillRect(PANEL.x + 10, y + 2, PANEL.w - 20, 18) }
        g.fillStyle = 'rgba(120,255,150,0.5)'
        g.fillRect(PANEL.x + 10, y + 4 + ((flicker * 7) % 14), PANEL.w - 20, 2)
    }
    g.font = FONT(7); g.fillStyle = P.lcdTxt
    const msg = order ? `PARTNER: ${order}` : (flag ? `READ RULE ${flag}` : 'PARTNER HOLDING THE MANUAL...')
    if (!(flicker > 2 && flicker % 2 === 0)) g.fillText(msg.slice(0, 42), PANEL.x + 14, y + 14)
    g.font = FONT(6); g.fillStyle = micOn ? '#5fd680' : '#6f747d'
    // #1894: the footer says two true things — while the mic listens it glows
    // with the accepted shapes (one source, ACCEPTED_HINT); while it is off
    // it coaches the keyboard channel instead. Both consts live in voice.js.
    // #1900: on a touch surface there is no X key — the coach names the pill,
    // the phone's only mouth, instead of a key that does not exist there.
    g.fillText(micOn ? ACCEPTED_HINT : (touch ? TOUCH_CALL_HINT : KEY_CALL_HINT), PANEL.x + 12, y + 29)
}

// #1894 CALL-BY-KEY: the composition rides the LCD glass itself — same
// coords the order text owns (this is the seat's mouth), amber like a hotline
// so it can never be mistaken for a printed PARTNER order. The caret blinks
// on the sim's own clock; a line full to CALL_LINE_MAX stops growing and the
// last chars stay visible (the shout is what was typed, not what fits).
export function drawCallLine(g, buf, tick) {
    const y = PANEL.y + PANEL.h - 32
    g.fillStyle = '#120e06'; g.fillRect(PANEL.x + 10, y + 2, PANEL.w - 20, 18)
    g.font = FONT(7); g.fillStyle = '#ffcf5e'
    const caret = tick % 40 < 24 ? '_' : ' '
    g.fillText(`CALL> ${buf}${caret}`.slice(0, 42), PANEL.x + 14, y + 14)
}

// #4010: the STRIKE/hint toast rides its own alarm row between the hardware
// strip and the label row, centered over the PANEL (not the canvas — the old
// screen-center spilled 62px onto the manual page). It must never cover the
// cluster it names: breaker lamps (rel y2..12, #11314) and the STRIKES label row,
// which stepped down with it (rel y49..54). bannerRect is pure geometry so
// bombcheck can prove the bands stay clear for every toast text.
export function bannerRect(text) {
    const w = Math.min(300, 120 + text.length * 7)
    return { x: PANEL.x + (PANEL.w - w) / 2, y: PANEL.y + 27, w, h: 18 }
}
export function drawBanner(g, text, ok, tick) {
    const { x, y, w } = bannerRect(text)
    g.fillStyle = '#0a0d0b'; g.fillRect(x - 2, y - 2, w + 4, 22)
    g.fillStyle = ok ? '#123a1f' : '#3a1414'
    g.fillRect(x, y, w, 18)
    g.font = FONT(8); g.fillStyle = ok ? '#7dffb0' : '#ff9d94'
    g.fillText(text.slice(0, 34), x + 8, y + 12)
    void tick
}

export function drawFlag(g, r, stamp, tick) {
    if (tick % 24 < 14) {
        g.font = FONT(7); g.fillStyle = '#ffd23e'
        g.fillText(`READ ${stamp}`, r.x + 44, r.y + 12)
    }
}

// ---- over screens ----------------------------------------------------------
export function drawBoom(g, tick) {
    const p = Math.min(1, tick / 40)
    g.fillStyle = `rgba(255,120,40,${0.5 * (1 - p)})`; g.fillRect(0, 0, W, H)
    // #12100 gap 1: the stillest moment in the game moves. The nine columns
    // RISE into place over ~14 ticks (ease-out), then shear apart per tick,
    // and two debris chips arc off each crown and fall — deterministic per
    // (i, tick), same palette, same rect language, no state of its own.
    const rise = 1 - Math.pow(1 - Math.min(1, tick / 14), 3)
    const shear = Math.max(0, tick - 14) * 0.6
    g.fillStyle = '#0c0a10'
    for (let i = 0; i < 9; i++) {
        const h = (60 + ((i * 37) % 40)) * (0.35 + 0.65 * rise)
        const x = i * 74 + 6 + (i % 2 ? shear : -shear)
        g.fillRect(x, H - h, 54, h)
        const vx = ((i * 53) % 17) - 8
        const vy = 3 + ((i * 29) % 5)
        const cx = x + 25 + vx * tick * 0.5
        const cy = H - h - 6 - vy * tick + 0.11 * tick * tick
        if (tick > 2 && cy > 4 && cy < H) {
            g.fillStyle = i % 3 ? 'rgba(255,120,40,0.9)' : 'rgba(255,90,30,0.9)'
            g.fillRect(cx, cy, 4, 4)
            g.fillStyle = '#0c0a10'
        }
    }
    g.fillStyle = `rgba(255,90,30,${0.7 * (1 - p)})`
    g.beginPath(); g.arc(W / 2, H / 2 - 20, 60 + tick, 0, 7); g.fill()
}

export function drawWinStamp(g, tick) {
    g.save()
    g.translate(W / 2, H / 2 + 10)
    g.rotate(-0.08)
    const s = Math.min(1, tick / 20)
    g.scale(s, s)
    g.strokeStyle = '#ffd23e'; g.lineWidth = 4
    g.strokeRect(-130, -34, 260, 68)
    g.font = FONT(16); g.fillStyle = '#ffd23e'
    g.fillText('SQUAD CHIEF', -104, 8)
    g.restore()
}
