// GARDEN GUARD — procedural art. Every sprite, texture and glyph is generated in
// code (no assets), an original autumn-orchard look built from the original's
// mechanics: a checkerboard lawn, a cottage on the left, a top card tray, falling
// currency, chunky cartoon defenders vs goblin raiders. Palette is its own (warm
// dusk + orchard greens), not the source game's.
import {
    W, H, ROWS, COLS, TRAY_H, GLX, GLY, CW, CH, HOUSE_X,
    colX, rowY, PLANTS, ENEMIES,
} from './sim.js'

const C = {
    skyTop: '#ffd9a0', skyMid: '#f7b069', skyLow: '#ef8f52',
    sun: '#fff2c2', sunGlow: '#ffd27a',
    roof: '#9c3b2e', roofDark: '#7a2c22', wall: '#d8b98c', wallDark: '#b8956a',
    door: '#6b4326', doorDark: '#4c2f1a',
    // #9237: sod deepened toward the dusk hour the sky already promises
    grassA: '#5b8a2e', grassB: '#77a844', grassEdge: '#5c8a2f',
    trayWood: '#6b4a2a', trayWoodHi: '#875f38', trayWoodDark: '#4a3219',
    ink: '#2b1d12', cream: '#fff3d6',
    acorn: '#9a6a34', acornDark: '#6f4a22', acornCap: '#c98a4b',
    wood: '#8a5a2c',
}

const rnd = (x, y) => { const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return n - Math.floor(n) }
export function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16)
    const clamp = (v) => Math.max(0, Math.min(255, v))
    const r = clamp((n >> 16) + amt), g = clamp(((n >> 8) & 255) + amt), b = clamp((n & 255) + amt)
    return `rgb(${r},${g},${b})`
}
function rr(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2)
    ctx.beginPath()
    ctx.moveTo(x + rad, y)
    ctx.arcTo(x + w, y, x + w, y + h, rad)
    ctx.arcTo(x + w, y + h, x, y + h, rad)
    ctx.arcTo(x, y + h, x, y, rad)
    ctx.arcTo(x, y, x + w, y, rad)
    ctx.closePath()
}

// ---------------------------------------------------------- background ----
export function drawBackground(ctx, t) {
    const sky = ctx.createLinearGradient(0, 0, 0, GLY)
    sky.addColorStop(0, C.skyTop); sky.addColorStop(0.6, C.skyMid); sky.addColorStop(1, C.skyLow)
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, W, GLY + 8)
    // low autumn sun
    const sx = W - 120, sy = 58
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 60)
    glow.addColorStop(0, C.sun); glow.addColorStop(0.5, 'rgba(255,210,122,0.55)'); glow.addColorStop(1, 'rgba(255,210,122,0)')
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(sx, sy, 60, 0, 7); ctx.fill()
    ctx.fillStyle = C.sun; ctx.beginPath(); ctx.arc(sx, sy, 22, 0, 7); ctx.fill()
    // drifting clouds
    ctx.fillStyle = 'rgba(255,255,255,0.55)'
    for (let i = 0; i < 4; i++) {
        const cx = ((i * 230 + t * 12) % (W + 160)) - 80
        const cy = 30 + (i % 2) * 26
        ctx.beginPath(); ctx.arc(cx, cy, 16, 0, 7); ctx.arc(cx + 20, cy + 4, 20, 0, 7); ctx.arc(cx + 42, cy, 15, 0, 7); ctx.fill()
    }
    // distant orchard treeline
    ctx.fillStyle = '#4f7a34'
    for (let x = -10; x < W; x += 46) {
        const h0 = 22 + rnd(x, 3) * 16
        ctx.beginPath(); ctx.arc(x + (t * 0), GLY + 4, h0, Math.PI, 0); ctx.fill()
        // low-sun shoulder: every crown carries a warm right-hand rim in the
        // sliver of sky the tray leaves visible, so the treeline reads lit from
        // the sun corner even at play scale (#12488)
        ctx.fillStyle = 'rgba(255,186,100,0.38)'
        ctx.beginPath(); ctx.arc(x + 5, GLY + 5, h0 * 0.8, Math.PI * 1.35, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#4f7a34'
    }
}

// ------------------------------------------------------------ cottage ----
// #8048: the house side was a flat tan column with a floating door and a roof
// hidden behind the tray. The wall now carries the cottage: plaster patches,
// timber frame, stone footings, a cased door on a threshold and one lit window.
// Deterministic (rnd) and art-only — no sim state touched.
export function drawCottage(ctx) {
    const w = HOUSE_X + 6
    const top = GLY - 6, bot = GLY + CH * ROWS
    // plaster wall with deterministic tone patches
    ctx.fillStyle = C.wall; ctx.fillRect(0, top, w, bot - top)
    // #11340: patch alphas raised to the visible band — at 0.05-0.12 the
    // weathering vanished at play scale and the side elevation read as one
    // flat tan fill (bar 3). Still subtle: it must stay plaster, not stone.
    for (let i = 0; i < 24; i++) {
        ctx.fillStyle = `rgba(122,92,62,${(0.10 + rnd(i, 91) * 0.09).toFixed(3)})`
        ctx.fillRect(rnd(i, 41) * (w - 16), top + 16 + rnd(i, 67) * (bot - top - 56), 10 + rnd(i, 13) * 18, 6 + rnd(i, 29) * 12)
    }
    // trowel sweeps: shallow horizontal passes the way hand-floated plaster
    // carries them — alternating light/dark 2px bands, hashed placement so the
    // wall grain reads at play scale without reading as stripes
    for (let i = 0; i < 15; i++) {
        const sy = top + 20 + rnd(i, 101) * (bot - top - 60)
        const sx = 4 + rnd(i, 103) * (w - 30)
        const sw = 18 + rnd(i, 107) * 26
        ctx.fillStyle = i % 2 ? 'rgba(255,240,210,0.10)' : 'rgba(96,70,44,0.12)'
        ctx.fillRect(sx, sy, sw, 2)
        ctx.fillRect(sx + 3, sy + 2, sw - 6, 1)
    }
    // weather streaks: rain has run off the plates and the eave for years —
    // thin dark runs under each horizontal member, length hashed
    ctx.fillStyle = 'rgba(70,48,28,0.16)'
    for (const py of [top + 18, top + 222, bot - 30]) {
        for (let i = 0; i < 4; i++) {
            const sx = 6 + rnd(i, py) * (w - 14)
            ctx.fillRect(sx, py, 2, 8 + rnd(py, i) * 26)
        }
    }
    // moss creeping up the wall-footing joint — the one damp line on the wall
    for (let i = 0; i < 8; i++) {
        ctx.fillStyle = `rgba(96,116,44,${(0.16 + rnd(i, 109) * 0.14).toFixed(3)})`
        ctx.fillRect(2 + rnd(i, 113) * (w - 10), bot - 32 - rnd(i, 127) * 4, 4 + rnd(i, 131) * 7, 3)
    }
    // shaded return edge toward the lawn
    ctx.fillStyle = C.wallDark; ctx.fillRect(w - 8, top, 8, bot - top)
    // stone footings: jittered stones over a mortar bed (bar 3 — texture, not fills)
    ctx.fillStyle = '#8f7458'; ctx.fillRect(0, bot - 30, w, 30)
    for (let y = 0; y < 2; y++) {
        for (let x = -6 + y * 7; x < w; x += 15) {
            ctx.fillStyle = rnd(x, y) > 0.5 ? '#a8896a' : '#977a5c'
            rr(ctx, x + 1, bot - 28 + y * 15 + rnd(y, x) * 2, 12 + rnd(x, y) * 5, 12, 3)
            ctx.fill()
        }
    }
    // eave shadow: the roof lives behind the tray, so the wall carries its own top
    ctx.fillStyle = 'rgba(56,34,18,0.5)'; ctx.fillRect(0, top, w, 7)
    // timber frame: corner posts, plates, one brace per open panel
    ctx.fillStyle = '#7a5836'
    ctx.fillRect(2, top, 6, bot - top)
    ctx.fillRect(w - 14, top, 6, bot - top)
    ctx.fillRect(0, top + 12, w, 6)
    ctx.fillRect(0, top + 216, w, 6)
    ctx.fillRect(0, bot - 36, w, 6)
    ctx.strokeStyle = '#7a5836'; ctx.lineWidth = 5
    ctx.beginPath(); ctx.moveTo(8, top + 210); ctx.lineTo(w - 14, top + 22); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(8, top + 228); ctx.lineTo(w - 14, bot - 42); ctx.stroke()
    // lit window: someone home in the orchard (warm glow, cross muntins)
    const wx = 30, wy = top + 64
    const glow = ctx.createRadialGradient(wx + 12, wy + 13, 2, wx + 12, wy + 13, 34)
    glow.addColorStop(0, 'rgba(255,210,122,0.5)'); glow.addColorStop(1, 'rgba(255,210,122,0)')
    ctx.fillStyle = glow; ctx.fillRect(wx - 24, wy - 22, 72, 70)
    ctx.fillStyle = '#5d4227'; rr(ctx, wx - 3, wy - 3, 30, 32, 3); ctx.fill()
    ctx.fillStyle = '#ffd9a0'; ctx.fillRect(wx, wy, 24, 26)
    ctx.fillStyle = '#5d4227'; ctx.fillRect(wx + 11, wy, 2, 26); ctx.fillRect(wx, wy + 12, 24, 2)
    // door: casing, planks, knob and a threshold stone so it stops floating
    const dy = GLY + CH * 2 + 12
    ctx.fillStyle = '#5d4227'; rr(ctx, w - 38, dy - 4, 34, 52, 4); ctx.fill()
    ctx.fillStyle = C.door; rr(ctx, w - 34, dy, 26, 44, 4); ctx.fill()
    ctx.fillStyle = C.doorDark
    for (let i = 0; i < 3; i++) ctx.fillRect(w - 30 + i * 8, dy + 3, 2, 38)
    ctx.fillStyle = C.acornCap; ctx.beginPath(); ctx.arc(w - 13, dy + 24, 2.4, 0, 7); ctx.fill()
    ctx.fillStyle = '#a8896a'; rr(ctx, w - 40, dy + 44, 38, 6, 2); ctx.fill()
    // #11340: a lantern over the door — the dead wall between window and door
    // was the last flat patch on the elevation, and someone home in the orchard
    // already lights one window, so a second warm source at the threshold tells
    // the same dusk story. Fixed position, fixed alphas: byte-identical draws.
    const lx = w - 21, ly = dy - 28
    const lglow = ctx.createRadialGradient(lx, ly + 6, 2, lx, ly + 6, 26)
    lglow.addColorStop(0, 'rgba(255,210,122,0.42)'); lglow.addColorStop(1, 'rgba(255,210,122,0)')
    ctx.fillStyle = lglow; ctx.fillRect(lx - 26, ly - 20, 52, 52)
    ctx.fillStyle = '#5d4227'; ctx.fillRect(lx - 1, ly - 6, 2, 6)   // hanger stem
    ctx.fillStyle = '#5d4227'; rr(ctx, lx - 6, ly, 12, 3, 1); ctx.fill() // cap
    ctx.fillStyle = '#ffd9a0'; ctx.fillRect(lx - 4, ly + 3, 8, 9)   // lit panes
    ctx.fillStyle = '#5d4227'; ctx.fillRect(lx - 1, ly + 3, 2, 9)   // muntin
    ctx.fillStyle = '#fff2c2'; ctx.fillRect(lx - 2, ly + 6, 2, 3)   // flame
    ctx.fillStyle = '#5d4227'; ctx.fillRect(lx - 5, ly + 12, 10, 2) // cage base
    ctx.fillStyle = '#4c2f1a'; ctx.fillRect(lx - 1, ly + 14, 2, dy - 4 - (ly + 14)) // stem to casing
}

// ---------------------------------------------------------- lawn tiles ----
export function drawLawn(ctx, _g) {
    for (let r = 0; r < ROWS; r++) {
        for (let c = 0; c < COLS; c++) {
            const x = GLX + c * CW, y = GLY + r * CH
            const base = (r + c) % 2 ? C.grassA : C.grassB
            // per-tile tone jitter (±7 levels, deterministic): sods read as individual
            // patches instead of one flat checkerboard (#6771, ART.md bar 3)
            const j = Math.round((rnd(c, r) - 0.5) * 14)
            ctx.fillStyle = shade(base, j)
            ctx.fillRect(x, y, CW, CH)
            // mow stripe: lighter cut band down each tile's centre column, alpha raised
            // so it survives at play scale on ~78px tiles (deterministic)
            ctx.fillStyle = 'rgba(255,255,255,0.09)'
            ctx.fillRect(x + CW * 0.28, y, CW * 0.44, CH)
            // cut-sod bevel: light top edge + dark bottom edge give each tile a lifted,
            // freshly-cut look and break up the flat field between rows
            ctx.fillStyle = 'rgba(255,255,240,0.14)'
            ctx.fillRect(x, y, CW, 2)
            ctx.fillStyle = 'rgba(20,38,10,0.20)'
            ctx.fillRect(x, y + CH - 2, CW, 2)
            // grain: dark specks + light blades, alphas raised and sizes varied so the
            // ground reads at play scale (static per tile, deterministic — attract
            // replays stay byte-identical)
            for (let k = 0; k < 9; k++) {
                const fx = x + 1 + rnd(c * 9 + k, r) * (CW - 4)
                const fy = y + 3 + rnd(c, r * 7 + k) * (CH - 6)
                const big = rnd(c + k, r * 13) > 0.6
                ctx.fillStyle = 'rgba(38,58,20,0.42)'   // dark speck
                ctx.fillRect(fx, fy, big ? 3 : 2, 2)
                ctx.fillStyle = 'rgba(214,238,150,0.5)' // light blade tip
                ctx.fillRect(fx + 1, fy - 2, 1, big ? 4 : 3)
            }
            // tufts: 2-3 bright blade pixels per tile, deterministic placement
            for (let k = 0; k < 3; k++) {
                const tx = x + 4 + rnd(c * 5 + k, r * 3) * (CW - 10)
                const ty = y + 6 + rnd(c, r * 5 + k) * (CH - 12)
                ctx.fillStyle = 'rgba(228,246,170,0.55)'
                ctx.fillRect(tx, ty, 1, 3)
                ctx.fillRect(tx + 2, ty + 1, 1, 2)
            }
            ctx.strokeStyle = 'rgba(40,60,22,0.22)'; ctx.lineWidth = 1
            ctx.strokeRect(x + 0.5, y + 0.5, CW - 1, CH - 1)
        }
    }
    // ---- dusk light story (#9237) ----------------------------------------
    // The sun sits low at the upper right (drawBackground), so the field now
    // tells that story too: a warm rake from the sun side, a cool fill on the
    // far side, and orchard dirt under everything off the sod instead of the
    // page void. All deterministic (hashed lattice, fixed gradient) — drawLawn
    // runs in the attract scene too, so replays stay byte-identical.
    const lawnW = COLS * CW, lawnH = ROWS * CH // 702 x 450 at (76,122)
    const apronX = GLX + lawnW                 // 778 — right margin start
    // orchard-dirt apron: bottom strip (the HUD panel paints over its left
    // half later) + right margin, so the plot reads as sitting in an orchard
    ctx.fillStyle = '#4e3a20'
    ctx.fillRect(0, GLY + lawnH, W, H - GLY - lawnH)
    ctx.fillRect(apronX, GLY, W - apronX, lawnH)
    // dirt tone patches (hashed, like the cottage plaster)
    for (let i = 0; i < 26; i++) {
        const inBottom = rnd(i, 13) > 0.35
        const px = inBottom ? rnd(i, 7) * (W - 26) : apronX + 2 + rnd(i, 7) * 12
        const py = inBottom ? GLY + lawnH + 2 + rnd(i, 29) * 22 : GLY + 6 + rnd(i, 29) * (lawnH - 12)
        ctx.fillStyle = `rgba(${rnd(i, 53) > 0.5 ? '122,92,58' : '58,42,24'},${(0.10 + rnd(i, 71) * 0.12).toFixed(3)})`
        ctx.fillRect(px, py, inBottom ? 12 + rnd(i, 17) * 22 : 8 + rnd(i, 17) * 8, 5 + rnd(i, 23) * 8)
    }
    // leaf litter on the apron — autumn tones, hashed placement, each leaf a
    // tilted ellipse with a stub stem; a few golden ones catch the low sun
    const LEAF_TONES = ['#a8622a', '#8f5a24', '#c07833', '#7a4e20', '#c9963f']
    for (let i = 0; i < 54; i++) {
        const inBottom = rnd(i, 3) > 0.3
        const lx = inBottom ? 7 + rnd(i, 11) * (W - 14) : apronX + 4 + rnd(i, 11) * (W - apronX - 8)
        const ly = inBottom ? GLY + lawnH + 4 + rnd(i, 31) * 20 : GLY + 8 + rnd(i, 31) * (lawnH - 16)
        const rot = (rnd(i, 43) - 0.5) * 1.6
        ctx.save(); ctx.translate(lx, ly); ctx.rotate(rot)
        ctx.fillStyle = LEAF_TONES[Math.floor(rnd(i, 59) * LEAF_TONES.length)]
        ctx.beginPath(); ctx.ellipse(0, 0, 4.4 + rnd(i, 67) * 2.2, 1.9 + rnd(i, 73), 0, 0, 7); ctx.fill()
        ctx.strokeStyle = 'rgba(58,38,18,0.7)'; ctx.lineWidth = 1
        ctx.beginPath(); ctx.moveTo(-3.6, 0); ctx.lineTo(-6, 1.3); ctx.stroke()
        ctx.restore()
    }
    // seam shadows where the dirt meets the sod, so the plot edge reads cut
    ctx.fillStyle = 'rgba(20,14,8,0.35)'
    ctx.fillRect(0, GLY + lawnH, W, 3)
    ctx.fillRect(apronX, GLY, 3, lawnH)
    // the dusk wash over the sod: warm rake from the sun corner (upper right),
    // through neutral, to a cool shadow fill at the far corner (lower left)
    const wash = ctx.createLinearGradient(apronX, GLY, GLX, GLY + lawnH)
    // #12488: the alphas were below the perception threshold at play scale —
    // the field read as neutral noon while the card portraits promised dusk.
    // Raised to where the hour actually registers on the sod.
    wash.addColorStop(0, 'rgba(255,186,100,0.34)')
    wash.addColorStop(0.55, 'rgba(255,186,100,0.04)')
    wash.addColorStop(1, 'rgba(38,48,96,0.34)')
    ctx.fillStyle = wash
    ctx.fillRect(GLX, GLY, lawnW, lawnH)
    // the low sun pools light in its own corner: a radial warm pool over the
    // sun-side third of the sod, so the rake reads as directional light and not
    // as a flat tint (#12488)
    const pool = ctx.createRadialGradient(apronX, GLY, 40, apronX, GLY, 480)
    pool.addColorStop(0, 'rgba(255,196,110,0.26)')
    pool.addColorStop(1, 'rgba(255,196,110,0)')
    ctx.fillStyle = pool
    ctx.fillRect(GLX, GLY, lawnW, lawnH)
    // sun-side rim: the low sun catches the top and right edges of the cut sod
    ctx.fillStyle = 'rgba(255,214,140,0.45)'
    ctx.fillRect(GLX, GLY, lawnW, 2)
    ctx.fillRect(apronX - 2, GLY, 2, lawnH)
    // house-side danger line
    ctx.fillStyle = 'rgba(150,40,30,0.35)'
    ctx.fillRect(HOUSE_X - 4, GLY, 3, CH * ROWS)
}

// ----------------------------------------------------------- acorn icon ----
// #8048 gap 4: the purse icon used to read as a plain clay pot — a flat cap
// rect on a flat blob with one dot. It is now a NUT: a domed cap carrying two
// rows of fixed scale arcs and a stem nub, seated over a tapered nut body with
// a light-from-above ramp, an under-shade on the right rim, two fiber-grain
// streaks and an elongated specular. Every mark is fixed-position (no clock,
// no roll), so the icon draws byte-identically at every scale it is used at —
// 12px in a squirrel's paw up to the 34px purse — and the fine texture fades
// gracefully instead of aliasing at the small end.
export function drawAcornIcon(ctx, cx, cy, s) {
    ctx.save(); ctx.translate(cx, cy); ctx.scale(s / 16, s / 16)
    // nut body — tapered, tip-down, light from above-left
    const body = ctx.createLinearGradient(0, -3, 0, 9)
    body.addColorStop(0, shade(C.acorn, 26)); body.addColorStop(1, shade(C.acorn, -30))
    ctx.fillStyle = body
    ctx.beginPath()
    ctx.moveTo(-6.5, -3)
    ctx.bezierCurveTo(-7.6, 3.4, -4.2, 9, 0, 9)
    ctx.bezierCurveTo(4.2, 9, 7.6, 3.4, 6.5, -3)
    ctx.closePath(); ctx.fill()
    // under-shade hugging the right + bottom rim
    ctx.strokeStyle = 'rgba(52,30,12,0.35)'; ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.moveTo(5.6, -1.5); ctx.bezierCurveTo(6.6, 3, 3.6, 8, 0.4, 8.4); ctx.stroke()
    // fiber grain — one light streak, one dark, the nut's own fiber
    ctx.strokeStyle = 'rgba(255,236,200,0.20)'; ctx.lineWidth = 0.9
    ctx.beginPath(); ctx.moveTo(-3.4, -0.5); ctx.quadraticCurveTo(-3.9, 3.8, -2.2, 7.2); ctx.stroke()
    ctx.strokeStyle = 'rgba(60,34,14,0.22)'
    ctx.beginPath(); ctx.moveTo(1.8, -0.5); ctx.quadraticCurveTo(2.6, 3.8, 1.4, 7.4); ctx.stroke()
    // elongated specular, upper-left
    ctx.fillStyle = 'rgba(255,248,224,0.35)'
    ctx.beginPath(); ctx.ellipse(-3.1, 1.6, 1.5, 2.6, 0.35, 0, 7); ctx.fill()
    // cap — a dome seated over the nut's shoulder, not a lid
    ctx.fillStyle = C.acornCap
    ctx.beginPath()
    ctx.moveTo(-8, -1.6)
    ctx.quadraticCurveTo(-8, -8.4, 0, -8.4)
    ctx.quadraticCurveTo(8, -8.4, 8, -1.6)
    ctx.closePath(); ctx.fill()
    // cap right-side shade
    ctx.fillStyle = 'rgba(70,40,16,0.28)'
    ctx.beginPath(); ctx.moveTo(8, -1.6); ctx.quadraticCurveTo(8, -8.4, 0, -8.4); ctx.quadraticCurveTo(4.6, -7.2, 5.4, -1.6); ctx.closePath(); ctx.fill()
    // scale texture — two rows of fixed arcs (the cap's weave)
    ctx.strokeStyle = 'rgba(96,58,26,0.55)'; ctx.lineWidth = 0.9
    for (const [sy, xs] of [[-6.4, [-4.4, 0, 4.4]], [-3.8, [-6.2, -2.1, 2.1, 6.2]]]) {
        for (const sx of xs) { ctx.beginPath(); ctx.arc(sx, sy, 1.7, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke() }
    }
    // cap rim + top light catch on the dome's left
    ctx.fillStyle = shade(C.acornCap, -46); ctx.fillRect(-8, -2.4, 16, 1.5)
    ctx.strokeStyle = 'rgba(255,238,196,0.5)'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.moveTo(-6.4, -3.2); ctx.quadraticCurveTo(-6.2, -6.9, -1.6, -7.6); ctx.stroke()
    // stem nub
    ctx.fillStyle = C.acornDark
    rr(ctx, -1.3, -10.8, 2.6, 3, 1.1); ctx.fill()
    ctx.restore()
}

// ---------------------------------------------------------- card portrait ----
// #2328: the tray cards used to stamp the 30px field icon on a flat tint plate
// ("card art reuses the small defender icons" — README honest gap #2). A card
// is a PORTRAIT PLATE: the critter posed at card scale on orchard ground under
// a dusk sky in its own hue — soil mound, treeline, low sun, drifting cloud —
// inside a beveled, riveted wooden frame that gilds when selected. Everything
// moves on the sim clock (deterministic: attract replays stay byte-identical).
function drawPlateFrame(ctx, x, y, w, h, sel) {
    ctx.lineWidth = 1
    ctx.strokeStyle = sel ? '#ffd24a' : 'rgba(60,38,16,0.75)'
    rr(ctx, x, y, w, h, 5); ctx.stroke()
    ctx.strokeStyle = sel ? 'rgba(255,226,138,0.9)' : 'rgba(255,238,200,0.28)'
    ctx.beginPath(); ctx.moveTo(x + 5, y + 1.5); ctx.lineTo(x + w - 5, y + 1.5); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(x + 1.5, y + 5); ctx.lineTo(x + 1.5, y + h - 5); ctx.stroke()
    ctx.fillStyle = sel ? '#ffd24a' : '#c9a24b'
    for (const [rx, ry] of [[x + 3.5, y + 3.5], [x + w - 3.5, y + 3.5], [x + 3.5, y + h - 3.5], [x + w - 3.5, y + h - 3.5]]) {
        ctx.beginPath(); ctx.arc(rx, ry, 1.4, 0, 7); ctx.fill()
    }
}

export function drawCardPortrait(ctx, id, x, y, w, h, sec, sel) {
    const def = PLANTS[id]
    const sway = Math.sin(sec * 2.1 + def.name.length) * 1.6
    ctx.save()
    rr(ctx, x, y, w, h, 5)
    ctx.clip()
    // dusk sky in the defender's own hue
    const pg = ctx.createLinearGradient(0, y, 0, y + h)
    pg.addColorStop(0, shade(def.color, 34)); pg.addColorStop(1, shade(def.color, -22))
    ctx.fillStyle = pg; ctx.fillRect(x, y, w, h)
    // the orchard's low sun, and a cloud drifting across every card
    ctx.fillStyle = 'rgba(255,242,194,0.85)'; ctx.beginPath(); ctx.arc(x + w - 12, y + 10, 4.5, 0, 7); ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.35)'
    const cx0 = x + ((sec * 3 + def.name.length * 7) % (w + 14)) - 7
    ctx.beginPath(); ctx.arc(cx0, y + 8, 3.4, 0, 7); ctx.arc(cx0 + 5, y + 9, 4, 0, 7); ctx.fill()
    // distant treeline arcs (soft silhouettes, not heavy blobs) + ground line
    // + the soil mound it all stands on
    ctx.fillStyle = 'rgba(43,29,18,0.30)'
    ctx.beginPath(); ctx.arc(x + 9, y + h - 11, 8, Math.PI, 0); ctx.fill()
    ctx.beginPath(); ctx.arc(x + w - 12, y + h - 10, 6.5, Math.PI, 0); ctx.fill()
    ctx.fillStyle = 'rgba(70,45,25,0.55)'; ctx.fillRect(x, y + h - 9, w, 9)
    ctx.fillStyle = 'rgba(94,62,34,0.9)'; ctx.beginPath(); ctx.ellipse(x + w / 2, y + h - 8, 17, 5, 0, 0, 7); ctx.fill()
    drawCardPose(ctx, id, x + w / 2 + sway * 0.35, y + h - 9, sec)
    ctx.restore()
    drawPlateFrame(ctx, x, y, w, h, sel)
}

// posed defender, drawn around its foot point (fx, fy); ~28px tall budget.
// phase/kick are optional secondary-motion inputs (#8048): phase offsets the
// idle sway so two of the same defender don't sway in lockstep, kick (0..1)
// is a shot recoil that lifts the squirrel's tail and lets it settle. Pure
// functions of (sec, phase, kick) — the determinism contract holds.
function drawCardPose(ctx, id, fx, fy, sec, phase = 0, kick = 0) {
    ctx.lineJoin = 'round'
    if (id === 'daisy') {
        // two blooms and a leaf — the gilded daisy at full height
        ctx.strokeStyle = '#2f7d2f'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'
        ctx.beginPath(); ctx.moveTo(fx - 6, fy); ctx.quadraticCurveTo(fx - 8, fy - 12, fx - 6, fy - 19); ctx.stroke()
        ctx.beginPath(); ctx.moveTo(fx + 5, fy); ctx.quadraticCurveTo(fx + 7, fy - 8, fx + 6, fy - 13); ctx.stroke()
        ctx.fillStyle = '#3f9f4f'; ctx.beginPath(); ctx.ellipse(fx + 1, fy - 6, 5, 2.4, 0.6, 0, 7); ctx.fill()
        const bloom = (bx, by, r, spin) => {
            ctx.fillStyle = '#ffdf4f'
            for (let i = 0; i < 10; i++) { const a = spin + (i / 10) * Math.PI * 2; ctx.beginPath(); ctx.ellipse(bx + Math.cos(a) * r, by + Math.sin(a) * r, r * 0.55, r * 0.3, a, 0, 7); ctx.fill() }
            ctx.fillStyle = '#a86a2a'; ctx.beginPath(); ctx.arc(bx, by, r * 0.62, 0, 7); ctx.fill()
        }
        bloom(fx - 6, fy - 20, 7, sec * 0.4)
        bloom(fx + 6, fy - 14, 4, -sec * 0.5)
    } else if (id === 'squirrel') {
        // sitting up, big curled tail, hefting an acorn overhead.
        // #8048 secondary motion: the tail curls with a slow idle sway on its
        // own phase; a shot kicks it up (kick 0..1) and it settles back down.
        const sway = Math.sin(sec * 2.3 + phase) * (1.1 + kick * 2.4)
        const lift = kick * kick * 4.5
        ctx.fillStyle = '#8a5a2c'
        ctx.beginPath(); ctx.moveTo(fx - 5, fy - 2); ctx.quadraticCurveTo(fx - 16 - sway, fy - 6 - lift * 0.5, fx - 12 - sway * 1.5, fy - 18 - lift); ctx.quadraticCurveTo(fx - 8 - sway * 0.7, fy - 12 - lift * 0.4, fx - 5, fy - 8); ctx.closePath(); ctx.fill()
        // lighter inner curl rides the same sway — the tail reads as fur, not board
        ctx.fillStyle = '#a8703a'
        ctx.beginPath(); ctx.moveTo(fx - 5.5, fy - 4); ctx.quadraticCurveTo(fx - 12.5 - sway * 0.8, fy - 7 - lift * 0.4, fx - 10 - sway * 1.2, fy - 15.5 - lift * 0.85); ctx.quadraticCurveTo(fx - 7.5 - sway * 0.5, fy - 11 - lift * 0.3, fx - 5.5, fy - 8.5); ctx.closePath(); ctx.fill()
        ctx.fillStyle = '#b9793f'
        ctx.beginPath(); ctx.ellipse(fx, fy - 7, 6.5, 8, 0, 0, 7); ctx.fill()
        ctx.beginPath(); ctx.arc(fx + 2, fy - 16, 5, 0, 7); ctx.fill()
        ctx.fillStyle = '#d8a878'; ctx.beginPath(); ctx.ellipse(fx + 3.5, fy - 15, 2.6, 3, 0, 0, 7); ctx.fill()
        ctx.fillStyle = '#2b1d12'; ctx.beginPath(); ctx.arc(fx + 3.5, fy - 17.5, 1.2, 0, 7); ctx.fill()
        ctx.beginPath(); ctx.arc(fx + 0.5, fy - 20, 1, 0, 7); ctx.fill()
        ctx.strokeStyle = '#b9793f'; ctx.lineWidth = 2; ctx.lineCap = 'round'
        ctx.beginPath(); ctx.moveTo(fx + 1, fy - 12); ctx.lineTo(fx + 3, fy - 21); ctx.stroke()
        drawAcornIcon(ctx, fx + 4, fy - 24, 12)
        ctx.fillStyle = '#8a5a2c'; ctx.beginPath(); ctx.ellipse(fx + 3, fy - 1, 3, 1.6, 0, 0, 7); ctx.fill()
    } else if (id === 'hedge') {
        // a wall you can see: full block, lobed tufts, berries, gripping roots
        ctx.fillStyle = '#3f9f4f'; rr(ctx, fx - 13, fy - 22, 26, 22, 5); ctx.fill()
        ctx.fillStyle = '#2f7d3f'
        for (let i = 0; i < 7; i++) { const a = rnd(i, 2) * 6.28; ctx.beginPath(); ctx.arc(fx + Math.cos(a) * 8, fy - 11 + Math.sin(a) * 7, 5 + rnd(i, 5) * 2.4, 0, 7); ctx.fill() }
        ctx.fillStyle = '#d8483f'
        for (const [bx, by] of [[-8, -16], [4, -13], [-2, -6], [8, -18]]) { ctx.beginPath(); ctx.arc(fx + bx, fy + by, 1.7, 0, 7); ctx.fill() }
        ctx.strokeStyle = '#6b4326'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'
        ctx.beginPath(); ctx.moveTo(fx - 6, fy - 1); ctx.lineTo(fx - 9, fy + 1.5); ctx.moveTo(fx + 5, fy - 1); ctx.lineTo(fx + 8, fy + 1.5); ctx.stroke()
    } else if (id === 'chili') {
        // a cluster of three, smoke wisps drifting — the bomb is thinking about it
        const pod = (bx, by, s, rot) => {
            ctx.save(); ctx.translate(bx, by); ctx.rotate(rot)
            ctx.fillStyle = '#d92e21'
            ctx.beginPath(); ctx.moveTo(-2 * s, -6 * s); ctx.quadraticCurveTo(-6 * s, 2 * s, 0, 8 * s); ctx.quadraticCurveTo(3 * s, 2 * s, 2 * s, -6 * s); ctx.closePath(); ctx.fill()
            ctx.fillStyle = '#ff6f56'
            ctx.beginPath(); ctx.moveTo(-1.5 * s, -4 * s); ctx.quadraticCurveTo(-4 * s, 1.5 * s, -0.5 * s, 6.5 * s); ctx.quadraticCurveTo(-1 * s, 0, -0.5 * s, -4 * s); ctx.closePath(); ctx.fill()
            ctx.strokeStyle = 'rgba(70,22,12,0.6)'; ctx.lineWidth = 1.1
            ctx.beginPath(); ctx.moveTo(-2 * s, -6 * s); ctx.quadraticCurveTo(-6 * s, 2 * s, 0, 8 * s); ctx.quadraticCurveTo(3 * s, 2 * s, 2 * s, -6 * s); ctx.closePath(); ctx.stroke()
            ctx.strokeStyle = '#2f7d2f'; ctx.lineWidth = 1.4 * s
            ctx.beginPath(); ctx.moveTo(0, -6 * s); ctx.quadraticCurveTo(2 * s, -8.5 * s, 4 * s, -7 * s); ctx.stroke()
            ctx.restore()
        }
        pod(fx - 6, fy - 9, 0.9, 0.18)
        pod(fx + 5, fy - 8, 0.8, -0.22)
        pod(fx, fy - 12, 1.25, 0)
        ctx.strokeStyle = 'rgba(120,110,100,0.5)'; ctx.lineWidth = 1.4; ctx.lineCap = 'round'
        for (let k = 0; k < 2; k++) {
            const py = fy - 24 - k * 5 - ((sec * 4 + k * 2) % 5)
            ctx.beginPath(); ctx.moveTo(fx + 3 + k * 3, py); ctx.quadraticCurveTo(fx + 6 + k * 3, py - 3, fx + 3 + k * 3, py - 6); ctx.stroke()
        }
        ctx.fillStyle = sec % 0.5 < 0.25 ? '#fff6a0' : '#ff8a3a'
        ctx.beginPath(); ctx.arc(fx + 5, fy - 26, 1.8, 0, 7); ctx.fill()
    } else if (id === 'frost') {
        // frosted toadstool with ice crystals at the base and a slow twinkle
        ctx.fillStyle = '#e8e2d2'; rr(ctx, fx - 3, fy - 10, 6, 10, 2.5); ctx.fill()
        ctx.fillStyle = '#bfe9f2'
        ctx.beginPath(); ctx.moveTo(fx - 13, fy - 9); ctx.quadraticCurveTo(fx - 13, fy - 24, fx, fy - 24); ctx.quadraticCurveTo(fx + 13, fy - 24, fx + 13, fy - 9); ctx.closePath(); ctx.fill()
        ctx.fillStyle = '#5fd0e6'
        ctx.beginPath(); ctx.arc(fx - 5, fy - 15, 2.6, 0, 7); ctx.arc(fx + 4, fy - 18, 2, 0, 7); ctx.arc(fx + 7, fy - 12, 1.6, 0, 7); ctx.fill()
        ctx.fillStyle = '#eafbff'
        ctx.beginPath(); ctx.moveTo(fx - 9, fy - 1); ctx.lineTo(fx - 7, fy - 7); ctx.lineTo(fx - 5, fy - 1); ctx.closePath(); ctx.fill()
        ctx.beginPath(); ctx.moveTo(fx + 5, fy - 1); ctx.lineTo(fx + 7, fy - 6); ctx.lineTo(fx + 9, fy - 1); ctx.closePath(); ctx.fill()
        if (Math.sin(sec * 5) > 0.2) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(fx - 8, fy - 22, 1.4, 0, 7); ctx.fill() }
    } else if (id === 'pumpkin') {
        // a pumpkin loaded on the little orchard catapult, band drawn back
        ctx.strokeStyle = '#6b4326'; ctx.lineWidth = 2.6; ctx.lineCap = 'round'
        ctx.beginPath(); ctx.moveTo(fx + 8, fy); ctx.lineTo(fx + 8, fy - 14); ctx.stroke()
        ctx.beginPath(); ctx.moveTo(fx + 8, fy - 14); ctx.lineTo(fx + 13, fy - 20); ctx.stroke()
        ctx.beginPath(); ctx.moveTo(fx + 8, fy - 14); ctx.lineTo(fx + 3, fy - 21); ctx.stroke()
        const pull = 1 + Math.sin(sec * 2.4) * 0.8
        ctx.strokeStyle = '#c9b08a'; ctx.lineWidth = 1.6
        ctx.beginPath(); ctx.moveTo(fx + 13, fy - 20); ctx.lineTo(fx - 2 - pull, fy - 12); ctx.lineTo(fx + 3, fy - 21); ctx.stroke()
        ctx.fillStyle = '#e0822b'; ctx.beginPath(); ctx.ellipse(fx - 3 - pull, fy - 11, 7.5, 6.5, 0, 0, 7); ctx.fill()
        ctx.strokeStyle = '#b9641f'; ctx.lineWidth = 1.2
        ctx.beginPath(); ctx.moveTo(fx - 3 - pull, fy - 17); ctx.lineTo(fx - 3 - pull, fy - 5); ctx.moveTo(fx - 7 - pull, fy - 15); ctx.quadraticCurveTo(fx - 7 - pull, fy - 9, fx - 6 - pull, fy - 6); ctx.stroke()
        ctx.fillStyle = '#2f7d2f'; ctx.fillRect(fx - 4.5 - pull, fy - 20, 3, 4)
    }
}

// ------------------------------------------------- level-clear ceremony ----
// #2336 gap 4: clearing a level used to unlock quietly. The lineage's dance
// moment was missing — so in the ~3.2s window between `clear` and the next raid
// the orchard gets a warm gold wash, a sparkle rain drifting over the lawn, and,
// when a defender unlocks, that defender's portrait plate (#2328) presented big
// and centre-lawn on a ribbon board — popping in, gilded, breathing on the sim
// clock. All deterministic (rnd(i,k) + sin of g.sec): the attract demo replays
// the ceremony byte-identically.
function sparkle(ctx, x, y, r) {
    ctx.fillStyle = '#fff6c9'
    ctx.beginPath()
    ctx.moveTo(x, y - r); ctx.lineTo(x + r * 0.45, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r * 0.45, y)
    ctx.closePath(); ctx.fill()
}

export function drawClearCeremony(ctx, g) {
    if (!(g.levelClearAt > 0) || g.done) return
    const k = g.sec - g.levelClearAt
    const t = g.sec
    // the gold wash, pulsing out as the ceremony fades toward the next raid
    ctx.globalAlpha = Math.max(0, (0.10 + Math.sin(t * 3) * 0.03) * (1 - k / 3.4))
    ctx.fillStyle = '#ffdf8a'
    ctx.fillRect(0, 0, W, H)
    // sparkle rain — 14 diamonds on their own lanes, twinkling
    for (let i = 0; i < 14; i++) {
        const sx = 90 + rnd(i, 17) * (W - 140)
        const fall = (rnd(i, 31) + k * (0.28 + rnd(i, 53) * 0.22)) % 1
        const sy = 110 + fall * (H - 150)
        const tw = 0.5 + 0.5 * Math.sin(t * 6 + i * 1.7)
        ctx.globalAlpha = 0.35 + tw * 0.5
        sparkle(ctx, sx + Math.sin(t * 2 + i) * 8, sy, 3 + tw * 2.4)
    }
    ctx.globalAlpha = 1
    // new-defender presentation (final level unlocks nothing — wash + sparkles only)
    const nid = Object.keys(PLANTS).find((pid) => PLANTS[pid].unlock === g.level + 1)
    if (!nid) return
    const def = PLANTS[nid]
    const cw = 150, ch = 176
    const cx = Math.round(GLX + (COLS * CW) / 2), cy = 330
    const pop = Math.min(1, k / 0.45)
    const sc = pop < 1 ? 0.35 + 0.65 * pop : 1 + Math.sin(t * 2.6) * 0.02
    ctx.globalAlpha = Math.min(1, pop * 1.8)
    ctx.save()
    ctx.translate(cx, cy); ctx.scale(sc, sc); ctx.translate(-cx, -cy)
    // classic banner: gold ribbon band with V-notched tails + dark folds behind
    // the board, the headline riding the band
    const ry = cy - ch / 2 - 10
    ctx.fillStyle = '#8a5a1c'
    for (const s of [-1, 1]) {
        const ex = cx + s * (cw / 2 + 34)
        ctx.beginPath()
        ctx.moveTo(cx + s * (cw / 2 - 2), ry - 13); ctx.lineTo(ex, ry - 13)
        ctx.lineTo(ex - s * 12, ry); ctx.lineTo(ex, ry + 13)
        ctx.lineTo(cx + s * (cw / 2 - 2), ry + 13)
        ctx.closePath(); ctx.fill()
    }
    ctx.fillStyle = '#5a3410'
    for (const s of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(cx + s * (cw / 2 + 10), ry + 13); ctx.lineTo(cx + s * (cw / 2 + 10), ry + 21)
        ctx.lineTo(cx + s * (cw / 2 + 2), ry + 13)
        ctx.closePath(); ctx.fill()
    }
    ctx.fillStyle = 'rgba(43,29,18,0.88)'
    rr(ctx, cx - cw / 2 - 10, cy - ch / 2 - 26, cw + 20, ch + 42, 12); ctx.fill()
    ctx.strokeStyle = '#e4a52b'; ctx.lineWidth = 2
    rr(ctx, cx - cw / 2 - 10, cy - ch / 2 - 26, cw + 20, ch + 42, 12); ctx.stroke()
    ctx.fillStyle = '#ffd24a'
    rr(ctx, cx - cw / 2 - 10, ry - 13, cw + 20, 26, 5); ctx.fill()
    ctx.strokeStyle = '#8a5a1c'; ctx.lineWidth = 1
    rr(ctx, cx - cw / 2 - 10, ry - 13, cw + 20, 26, 5); ctx.stroke()
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillStyle = '#4c2f1a'; ctx.font = 'bold 15px system-ui, sans-serif'
    ctx.fillText('NEW DEFENDER', cx, ry + 1)
    // the defender's own portrait plate at presentation scale, gilded (sel=true)
    drawCardPortrait(ctx, nid, cx - cw / 2, cy - ch / 2 + 14, cw, 96, t, true)
    // name + cost under the plate
    ctx.fillStyle = C.cream; ctx.font = 'bold 15px system-ui, sans-serif'
    ctx.fillText(def.name.toUpperCase(), cx, cy + ch / 2 - 8)
    drawAcornIcon(ctx, cx - 22, cy + ch / 2 + 4, 16)
    ctx.fillStyle = C.cream; ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'left'
    ctx.fillText(String(def.cost), cx - 10, cy + ch / 2 + 4)
    ctx.restore()
    ctx.globalAlpha = 1
}

// ---------------------------------------------------------- card tray ----
// #1832: the board contents sit right of x=128 — the site's top-left chrome
// (ARCADE at y 12-38, FEEDBACK at y 44-70, each ~95px wide) owns the corner,
// and a 4:3-ish pane insets the canvas to within a few pixels of that edge.
export function drawTray(ctx, g, hover, shake) {
    // #8048 gap 3 (ART.md bar 3): the tray band was a flat brown fill while the
    // cards it holds carried all the detail. It is now a boarded shelf — three
    // planks with seam bevels, grain streaks, knots and end nails — so the frame
    // matches the portraits inside it. Deterministic (rnd), art-only, sim untouched.
    const PLANKS = [0, 35, 70]
    for (let p = 0; p < PLANKS.length; p++) {
        const top = PLANKS[p], bot = (p + 1 < PLANKS.length ? PLANKS[p + 1] : TRAY_H - 4)
        const j = Math.round((rnd(p, 7) - 0.5) * 10)
        const grd = ctx.createLinearGradient(0, top, 0, bot)
        grd.addColorStop(0, shade(C.trayWoodHi, j))
        grd.addColorStop(1, shade(C.trayWood, j))
        ctx.fillStyle = grd; ctx.fillRect(0, top, W, bot - top)
        // seam bevel: dark gap where the plank meets the one above, light catch below
        if (p > 0) {
            ctx.fillStyle = 'rgba(43,29,18,0.5)'; ctx.fillRect(0, top, W, 2)
            ctx.fillStyle = 'rgba(255,232,190,0.10)'; ctx.fillRect(0, top + 2, W, 1)
        }
        // grain: wavy streaks across the plank, dark/light alternating, deterministic
        for (let k = 0; k < 3; k++) {
            const gy = top + 7 + rnd(p, k) * (bot - top - 14)
            ctx.strokeStyle = (p + k) % 2 === 0 ? 'rgba(58,38,20,0.35)' : 'rgba(255,220,170,0.10)'
            ctx.lineWidth = 1
            ctx.beginPath()
            let gx = rnd(k, p) * 60 - 30
            ctx.moveTo(gx, gy)
            for (let s = 1; s <= 8; s++) {
                gx += (W + 60) / 8
                ctx.lineTo(gx, gy + Math.sin(s * 1.7 + rnd(p, k) * 6) * 1.6)
            }
            ctx.stroke()
        }
        // knot: a ring where a branch used to be (kept clear of the site-chrome
        // corner like every other tray element, #1832)
        const kx = 150 + rnd(p, 21) * (W - 210), ky = top + 10 + rnd(p, 33) * (bot - top - 20)
        ctx.strokeStyle = 'rgba(58,38,20,0.4)'; ctx.lineWidth = 1.5
        ctx.beginPath(); ctx.ellipse(kx, ky, 5, 3, 0, 0, 7); ctx.stroke()
        ctx.fillStyle = 'rgba(43,29,18,0.35)'
        ctx.beginPath(); ctx.ellipse(kx, ky, 2, 1.2, 0, 0, 7); ctx.fill()
        // fastener nails: dark head + light catch, the same language as the
        // cottage plates. The left end of the band sits under the site chrome,
        // so the visible fastener points are x=126 (clear of it, #1832) and the
        // right end.
        for (const nx of [126, W - 10]) {
            ctx.fillStyle = 'rgba(30,20,12,0.8)'; ctx.beginPath(); ctx.arc(nx, top + (bot - top) / 2, 2, 0, 7); ctx.fill()
            ctx.fillStyle = 'rgba(255,232,190,0.25)'; ctx.beginPath(); ctx.arc(nx - 0.7, top + (bot - top) / 2 - 0.7, 0.8, 0, 7); ctx.fill()
        }
    }
    // top light catch + the shelf lip at the bottom
    ctx.fillStyle = 'rgba(255,232,190,0.12)'; ctx.fillRect(0, 0, W, 2)
    ctx.fillStyle = C.trayWoodDark; ctx.fillRect(0, TRAY_H - 4, W, 4)
    // acorn purse (inset so the site's top-left chrome never covers it)
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; rr(ctx, 128, 14, 78, 76, 10); ctx.fill()
    drawAcornIcon(ctx, 167, 40, 34)
    ctx.fillStyle = C.cream; ctx.font = 'bold 24px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText(String(g.acorns), 167, 68)
    // cards — themed portrait plate + name so each defender reads at a glance
    const cardW = 64, cardH = 78, gap = 8
    const startX = 218
    const SHORT = { daisy: 'DAISY', squirrel: 'SQUIRREL', hedge: 'HEDGE', chili: 'CHILI', frost: 'FROST', pumpkin: 'PUMPKIN' }
    for (let i = 0; i < g.unlocked.length; i++) {
        const id = g.unlocked[i]
        const def = PLANTS[id]
        // #1832: a refused plant rattles its card (shell decays shake.k 1 -> 0)
        const shx = (shake && shake.i === i) ? Math.round(Math.sin(g.sec * 46) * 3 * shake.k) : 0
        const x = startX + i * (cardW + gap) + shx, y = 12
        const sel = !g.trowel && g.sel === i
        const cd = g.cd[id] || 0
        const afford = g.acorns >= def.cost
        ctx.fillStyle = sel ? '#fff3cf' : '#efe0bd'
        rr(ctx, x, y, cardW, cardH, 7); ctx.fill()
        ctx.lineWidth = sel ? 3 : 1.5; ctx.strokeStyle = sel ? '#e4a52b' : 'rgba(90,60,30,0.5)'
        rr(ctx, x, y, cardW, cardH, 7); ctx.stroke()
        // portrait plate — a posed vignette in the defender's own colour inside
        // a beveled, riveted frame (#2328); it breathes on the sim clock.
        drawCardPortrait(ctx, id, x + 5, y + 5, cardW - 10, 40, g.sec, sel)
        // name plate
        ctx.fillStyle = C.ink; ctx.font = 'bold 9px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
        ctx.fillText(SHORT[id] || def.name.slice(0, 8).toUpperCase(), x + cardW / 2, y + 52)
        // cost badge
        ctx.fillStyle = afford ? '#3a2a16' : '#b23a2a'
        rr(ctx, x + 6, y + cardH - 20, cardW - 12, 16, 4); ctx.fill()
        drawAcornIcon(ctx, x + 16, y + cardH - 12, 14)
        ctx.fillStyle = afford ? C.cream : '#ffd8d0'; ctx.font = 'bold 12px system-ui, sans-serif'; ctx.textAlign = 'left'
        ctx.fillText(String(def.cost), x + 25, y + cardH - 11)
        // cooldown veil
        if (cd > 0) {
            ctx.fillStyle = 'rgba(20,22,40,0.55)'
            const frac = Math.min(1, cd / def.recharge)
            rr(ctx, x, y, cardW, cardH * frac, 7); ctx.fill()
        } else if (!afford) {
            ctx.fillStyle = 'rgba(20,22,40,0.3)'; rr(ctx, x, y, cardW, cardH, 7); ctx.fill()
        }
        if (hover && hover.kind === 'card' && hover.i === i) {
            ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; rr(ctx, x - 1, y - 1, cardW + 2, cardH + 2, 8); ctx.stroke()
        }
    }
    // trowel card at the end
    const tx = startX + g.unlocked.length * (cardW + gap)
    ctx.fillStyle = g.trowel ? '#fff3cf' : '#efe0bd'; rr(ctx, tx, 12, cardW, cardH, 7); ctx.fill()
    ctx.lineWidth = g.trowel ? 3 : 1.5; ctx.strokeStyle = g.trowel ? '#e4a52b' : 'rgba(90,60,30,0.5)'; rr(ctx, tx, 12, cardW, cardH, 7); ctx.stroke()
    // #2328: the trowel card gets the same framed plate language as the defenders
    ctx.fillStyle = 'rgba(43,29,18,0.35)'; rr(ctx, tx + 5, 17, cardW - 10, 40, 5); ctx.fill()
    ctx.save(); rr(ctx, tx + 5, 17, cardW - 10, 40, 5); ctx.clip()
    drawTrowel(ctx, tx + cardW / 2, 12 + 30)
    ctx.restore()
    drawPlateFrame(ctx, tx + 5, 17, cardW - 10, 40, g.trowel)
    ctx.fillStyle = C.ink; ctx.font = 'bold 10px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
    ctx.fillText('TROWEL', tx + cardW / 2, 12 + cardH - 12)
    if (hover && hover.kind === 'trowel') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; rr(ctx, tx - 1, 11, cardW + 2, cardH + 2, 8); ctx.stroke() }
}

function drawTrowel(ctx, cx, cy) {
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-0.38)
    ctx.fillStyle = '#c9c9d2'; ctx.beginPath(); ctx.moveTo(-6, 4); ctx.lineTo(6, 4); ctx.lineTo(2, 16); ctx.lineTo(-2, 16); ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#8a5a2c'; ctx.fillRect(-2, -14, 4, 18)
    ctx.fillStyle = '#6b4326'; rr(ctx, -4, -18, 8, 6, 2); ctx.fill()
    ctx.restore()
}

// ------------------------------------------------------- plant icons ----
export function drawPlantIcon(ctx, id, cx, cy, s) {
    ctx.save(); ctx.translate(cx, cy)
    const u = s / 16
    ctx.lineJoin = 'round'
    if (id === 'daisy') {
        ctx.strokeStyle = '#2f7d2f'; ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.moveTo(0, 14 * u); ctx.lineTo(0, 2 * u); ctx.stroke()
        ctx.fillStyle = '#ffdf4f'
        for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; ctx.beginPath(); ctx.ellipse(Math.cos(a) * 8 * u, Math.sin(a) * 8 * u, 4 * u, 2.4 * u, a, 0, 7); ctx.fill() }
        ctx.fillStyle = '#a86a2a'; ctx.beginPath(); ctx.arc(0, 0, 4.5 * u, 0, 7); ctx.fill()
    } else if (id === 'squirrel') {
        ctx.fillStyle = '#b9793f'
        ctx.beginPath(); ctx.ellipse(0, 2 * u, 7 * u, 8 * u, 0, 0, 7); ctx.fill()
        ctx.beginPath(); ctx.arc(2 * u, -6 * u, 5 * u, 0, 7); ctx.fill()
        ctx.fillStyle = '#8a5a2c'; ctx.beginPath(); ctx.moveTo(-6 * u, -2 * u); ctx.quadraticCurveTo(-12 * u, -8 * u, -4 * u, -10 * u); ctx.quadraticCurveTo(-2 * u, -4 * u, -6 * u, -2 * u); ctx.fill()
        ctx.fillStyle = '#2b1d12'; ctx.beginPath(); ctx.arc(4 * u, -6 * u, 1.4 * u, 0, 7); ctx.fill()
        ctx.fillStyle = C.acorn; ctx.beginPath(); ctx.arc(7 * u, 2 * u, 2.4 * u, 0, 7); ctx.fill()
    } else if (id === 'hedge') {
        ctx.fillStyle = '#3f9f4f'; rr(ctx, -8 * u, -8 * u, 16 * u, 16 * u, 4 * u); ctx.fill()
        ctx.fillStyle = '#2f7d3f'
        for (let i = 0; i < 5; i++) { const a = rnd(i, 1) * 6.28; ctx.beginPath(); ctx.arc(Math.cos(a) * 5 * u, Math.sin(a) * 5 * u, 3.4 * u, 0, 7); ctx.fill() }
        ctx.fillStyle = '#d8483f'; ctx.beginPath(); ctx.arc(-3 * u, -2 * u, 1.3 * u, 0, 7); ctx.arc(3 * u, 2 * u, 1.3 * u, 0, 7); ctx.fill()
    } else if (id === 'chili') {
        ctx.strokeStyle = '#2f7d2f'; ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.moveTo(0, -12 * u); ctx.quadraticCurveTo(3 * u, -14 * u, 5 * u, -12 * u); ctx.stroke()
        ctx.fillStyle = '#e63b2e'
        ctx.beginPath(); ctx.moveTo(-2 * u, -8 * u); ctx.quadraticCurveTo(-8 * u, 2 * u, -1 * u, 10 * u); ctx.quadraticCurveTo(3 * u, 2 * u, 2 * u, -8 * u); ctx.closePath(); ctx.fill()
        ctx.fillStyle = '#c22a20'; ctx.beginPath(); ctx.moveTo(3 * u, -6 * u); ctx.quadraticCurveTo(8 * u, 2 * u, 4 * u, 9 * u); ctx.quadraticCurveTo(6 * u, 0, 5 * u, -6 * u); ctx.closePath(); ctx.fill()
    } else if (id === 'frost') {
        ctx.fillStyle = '#bfe9f2'; ctx.beginPath(); ctx.moveTo(-8 * u, 8 * u); ctx.quadraticCurveTo(-8 * u, -8 * u, 0, -8 * u); ctx.quadraticCurveTo(8 * u, -8 * u, 8 * u, 8 * u); ctx.closePath(); ctx.fill()
        ctx.fillStyle = '#5fd0e6'; ctx.beginPath(); ctx.arc(-3 * u, 0, 2 * u, 0, 7); ctx.arc(3 * u, -2 * u, 1.6 * u, 0, 7); ctx.fill()
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-6 * u, 8 * u); ctx.lineTo(-4 * u, 12 * u); ctx.lineTo(-2 * u, 8 * u); ctx.closePath(); ctx.fill()
    } else if (id === 'pumpkin') {
        ctx.fillStyle = '#e0822b'; ctx.beginPath(); ctx.ellipse(0, 2 * u, 9 * u, 8 * u, 0, 0, 7); ctx.fill()
        ctx.strokeStyle = '#b9641f'; ctx.lineWidth = 1.4 * u; ctx.beginPath(); ctx.moveTo(0, -6 * u); ctx.lineTo(0, 10 * u); ctx.moveTo(-5 * u, -4 * u); ctx.quadraticCurveTo(-5 * u, 8 * u, -4 * u, 9 * u); ctx.stroke()
        ctx.fillStyle = '#2f7d2f'; ctx.fillRect(-1.5 * u, -11 * u, 3 * u, 5 * u)
    }
    ctx.restore()
}

// -------------------------------------------------------- defender art ----
// #2336 gap 3: the field used to stamp the same 30px icon as the (pre-#2328)
// cards, so defenders read thin at field scale. Field plants now draw the
// #2328 portrait POSE (drawCardPose) at mid-scale, foot anchored on the soil
// mound — the same posed critter the card carries, on the lawn. Per-kind
// dynamics ride the pose: producers breathe, shooters recoil and flash, bombs
// swell with the fuse, the pumpkin's catapult band draws back on the sim
// clock. Presentation-only: the sim never sees any of this.
const FIELD_SCALE = 1.5
export function drawPlant(ctx, p, t) {
    const cx = colX(p.c), cy = rowY(p.r)
    const def = PLANTS[p.type]
    // dusk light (#9237): the sun rakes from the upper right, so every defender
    // throws a long cool shadow toward the lower left, pooled around the mound
    // #12488: lengthened and deepened with the wash — a long shadow only sells
    // the low sun if the eye can actually see it at play scale
    ctx.fillStyle = 'rgba(30,42,74,0.36)'
    ctx.beginPath(); ctx.ellipse(cx - 16, cy + 26, 38, 9.5, -0.32, 0, 7); ctx.fill()
    // soil mound
    ctx.fillStyle = 'rgba(70,45,25,0.35)'; ctx.beginPath(); ctx.ellipse(cx, cy + 22, 26, 9, 0, 0, 7); ctx.fill()
    const sway = Math.sin((t * 2 + p.anim)) * 1.5
    // the posed critter at field scale, feet on the mound
    const pose = (s = FIELD_SCALE, dx = 0, dy = 0, rot = 0, phase = 0, kick = 0) => {
        ctx.save(); ctx.translate(cx + dx, cy + 18 + dy); ctx.rotate(rot); ctx.scale(s, s)
        drawCardPose(ctx, p.type, 0, 0, t, phase, kick)
        ctx.restore()
    }
    if (def.kind === 'bomb') {
        const lit = Math.max(0, 1 - p.fuse / def.fuse)
        pose(FIELD_SCALE + lit * 0.18, sway * 0.2, 0, sway * 0.02)
        // fuse spark — rides the swell, blinks faster than the pose wisp
        ctx.fillStyle = t % 0.1 < 0.05 ? '#fff6a0' : '#ff8a3a'
        ctx.beginPath(); ctx.arc(cx + 9, cy - 28, 2.6 + lit * 2, 0, 7); ctx.fill()
    } else if (def.kind === 'producer') {
        const pulse = 1 + Math.sin(t * 3 + p.anim) * 0.06
        pose(FIELD_SCALE * pulse, sway, 0)
    } else if (def.kind === 'shooter' || def.kind === 'frost') {
        // recoil right after firing: cool resets to def.rate, so (def.rate - p.cool)
        // is time-since-shot; squash + kick the body back off the muzzle.
        const rec = Math.max(0, 1 - (def.rate - p.cool) / 0.14)
        pose(FIELD_SCALE * (1 - rec * 0.14), sway * 0.4 - rec * 3, 0, 0, p.anim, rec)
        if (rec > 0.5) {
            ctx.fillStyle = def.kind === 'frost' ? 'rgba(191,240,255,0.85)' : 'rgba(255,230,168,0.9)'
            ctx.beginPath(); ctx.arc(cx + 16, cy - 8, 3 + rec * 4, 0, 7); ctx.fill()
        }
    } else if (def.kind === 'wall') {
        pose()
        const dmg = 1 - p.hp / p.maxHp
        if (dmg > 0.35) {
            ctx.strokeStyle = 'rgba(60,30,15,0.7)'; ctx.lineWidth = 1.5
            ctx.beginPath(); ctx.moveTo(cx - 6, cy - 12); ctx.lineTo(cx - 2, cy - 2); ctx.lineTo(cx - 7, cy + 6); ctx.stroke()
            if (dmg > 0.7) { ctx.beginPath(); ctx.moveTo(cx + 6, cy - 10); ctx.lineTo(cx + 3, cy); ctx.lineTo(cx + 8, cy + 8); ctx.stroke() }
        }
    } else {
        pose() // lobber — the pose already carries the frame + drawn-back band
    }
    // hp bar (only when hurt)
    if (p.hp < p.maxHp && def.kind !== 'bomb') {
        const w = 34, frac = Math.max(0, p.hp / p.maxHp)
        ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(cx - w / 2, cy - 32, w, 4)
        ctx.fillStyle = frac > 0.5 ? '#7fe07f' : frac > 0.25 ? '#ffd24a' : '#ff6a5a'
        ctx.fillRect(cx - w / 2, cy - 32, w * frac, 4)
    }
}

// ----------------------------------------------------------- goblins ----
// #2336 gap 5 — per-type POSTURE. Five raiders must read apart at a 5-second
// glance, not one round blob at five sizes. Each type gets its own body
// proportions (rx/ry), head set (hx/hy), leg stride + gait rate and ear size;
// the ears/eyes/teeth now hang off the head, so the pose carries the face.
// rx/ry stays distinct at 2dp per type (the gardencheck silhouette gate pins it).
const POSE = {
    grunt:    { rx: 0.74, ry: 0.88, hx: -0.35, hy: -0.58, stride: 5,   legRate: 1,   ear: 1.0 },
    sprinter: { rx: 0.98, ry: 0.60, hx: -0.42, hy: -0.50, stride: 8,   legRate: 2,   ear: 0.75 },
    pup:      { rx: 0.82, ry: 0.74, hx: -0.30, hy: -0.52, stride: 3.6, legRate: 1.7, ear: 1.35 },
    brute:    { rx: 0.94, ry: 0.76, hx: -0.30, hy: -0.44, stride: 7,   legRate: 1,   ear: 0.9 },
    warlord:  { rx: 0.68, ry: 0.95, hx: -0.35, hy: -0.66, stride: 6,   legRate: 1,   ear: 1.05 },
    // #4045: the runt scuttles — lower and quicker than the Sprinter, ears the
    // biggest flare on the shelf (an Imp is all ears and nerve).
    imp:      { rx: 0.90, ry: 0.58, hx: -0.38, hy: -0.44, stride: 5.5, legRate: 2.2, ear: 1.5 },
}
export function drawEnemy(ctx, e, t) {
    const def = ENEMIES[e.id]
    const cy = rowY(e.r)
    const type = e.id
    const p = POSE[type]
    const sprint = type === 'sprinter'
    const heavy = type === 'brute' || type === 'warlord'
    const ph = e.anim
    // gait: Sprinter = quick low bob, Pup = fast little skitter, Brute = slow heavy dip, Grunt = the classic roll
    let bob
    if (heavy) bob = e.eat ? Math.sin(t * 11) * 2.4 : Math.sin(ph) * 3.2
    else if (sprint) bob = e.eat ? Math.sin(t * 18) * 2 : Math.sin(ph * 2) * 1.4
    else if (type === 'pup') bob = e.eat ? Math.sin(t * 16) * 1.6 : Math.sin(ph * 1.7) * 1.8
    else if (type === 'imp') bob = e.eat ? Math.sin(t * 20) * 1.3 : Math.sin(ph * 2.3) * 1.5 // a quick little skitter
    else bob = e.eat ? Math.sin(t * 16) * 2 : Math.sin(ph) * 2.2
    // Sprinter pitches deep into the run; the Warlord stands tall; eaters lunge
    let lean = e.eat ? 0.12 : (sprint ? -0.18 : type === 'warlord' ? 0 : type === 'imp' ? -0.15 : heavy ? 0.05 : 0)
    // #4045: a thrown Imp belongs to the arc — it tumbles forward over the lawn
    // while its shadow shrinks on the ground beneath, so the height reads at a
    // glance (the flight itself is the sim's; this is only what it looks like).
    const flying = e.fly > 0
    const flyP = flying ? 1 - Math.max(0, e.fly) / e.flyDur : 0
    const lift = flying ? -Math.sin(flyP * Math.PI) * 38 : 0
    ctx.save(); ctx.translate(e.x, cy + bob)
    const slowed = e.slowT > 0
    const flash = type === 'warlord' ? '#3f6b22' : def.color
    // shadow — the flyP taper sells the airtime; #9237 cools it off pure black
    // and drags it to the lower left so the whole field shares one light
    // direction (the sun rakes from the upper right)
    ctx.fillStyle = 'rgba(26,34,66,0.30)'
    ctx.beginPath(); ctx.ellipse(-def.r * 0.34, def.r * 0.72, def.r * 0.95 * (1 - flyP * 0.45), 5.5 * (1 - flyP * 0.4), -0.22, 0, 7); ctx.fill()
    ctx.rotate(lean + (flying ? ph * 1.3 : 0))
    if (flying) ctx.translate(0, lift)
    // brute ground-shake dust at each footfall (the dip of the bob)
    if (heavy && !e.eat && Math.sin(ph) < -0.72) {
        ctx.fillStyle = 'rgba(120,90,55,0.32)'
        for (let k = 0; k < 3; k++) { const dx = (k - 1) * 5 + rnd(e.r, k) * 3; ctx.beginPath(); ctx.arc(dx, def.r * 0.72, 2.6 - k * 0.6, 0, 7); ctx.fill() }
    }
    // legs — per-gait cycle (stride and rate come from the pose table)
    const stride = p.stride
    const legPhase = ph * p.legRate
    const step = Math.sin(legPhase)
    const step2 = Math.sin(legPhase + Math.PI * 0.6)
    ctx.strokeStyle = '#3a5a20'; ctx.lineWidth = def.r * (heavy ? 0.32 : 0.26); ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(-2, def.r * 0.2); ctx.lineTo(-2 + step * stride, def.r * 0.72)
    ctx.moveTo(2, def.r * 0.2); ctx.lineTo(2 - step2 * stride, def.r * 0.72)
    ctx.stroke()
    // tail — Grunt/Pup carry a wagging one behind the body (a stub on the Grunt)
    if (type === 'pup' || type === 'grunt') {
        const wag = Math.sin(ph * 1.5) * (type === 'pup' ? 1 : 0.55)
        ctx.strokeStyle = def.color; ctx.lineWidth = def.r * (type === 'pup' ? 0.26 : 0.2); ctx.lineCap = 'round'
        ctx.beginPath(); ctx.moveTo(def.r * 0.55, -def.r * 0.1)
        ctx.quadraticCurveTo(def.r * 1.0, -def.r * 0.2 + wag * def.r * 0.35, def.r * 1.15, -def.r * 0.5 + wag * def.r * 0.5)
        ctx.stroke()
    }
    // body — the pose silhouette, with a shading ramp (#5560): the flat fill
    // read as a smudge on the saturated checker, so every raider now carries a
    // dark rim and an under-body shade over the existing top light. Same
    // silhouette, same size, same gaits — only tones were added.
    const rim = shade(flash, -0.45)
    const under = shade(flash, -0.22)
    ctx.fillStyle = flash
    ctx.beginPath(); ctx.ellipse(0, 0, def.r * p.rx, def.r * p.ry, 0, 0, 7); ctx.fill()
    ctx.fillStyle = under
    ctx.beginPath(); ctx.ellipse(0, def.r * p.ry * 0.34, def.r * p.rx * 0.8, def.r * p.ry * 0.55, 0, 0, 7); ctx.fill()
    ctx.strokeStyle = rim; ctx.lineWidth = 2
    ctx.beginPath(); ctx.ellipse(0, 0, def.r * p.rx, def.r * p.ry, 0, 0, 7); ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.ellipse(-def.r * 0.25, -def.r * 0.2, def.r * 0.34, def.r * 0.36, 0, 0, 7); ctx.fill()
    // head (+ eyes, teeth, ears) hangs off the pose's head-set
    const hr = def.r * 0.5
    const ex = def.r * p.hx, ey = def.r * p.hy
    ctx.fillStyle = flash
    ctx.beginPath(); ctx.arc(ex, ey, hr, 0, 7); ctx.fill()
    // ears — one to three times the Grunt's sweep (the Pup's stand up huge)
    ctx.beginPath()
    ctx.moveTo(ex - hr * 0.7, ey - hr * 0.4)
    ctx.lineTo(ex - hr * 1.6 * p.ear, ey - hr * 0.9 * p.ear)
    ctx.lineTo(ex - hr * 0.4, ey + hr * 0.3)
    ctx.closePath(); ctx.fill()
    // jaw shade + head rim complete the ramp (#5560) — the head keeps its own
    // silhouette so the eyes and teeth still sit on the light side.
    ctx.fillStyle = under
    ctx.beginPath(); ctx.arc(ex, ey + hr * 0.28, hr * 0.74, 0.1 * Math.PI, 0.9 * Math.PI); ctx.fill()
    ctx.strokeStyle = rim; ctx.lineWidth = 2
    ctx.beginPath(); ctx.arc(ex, ey, hr, 0, 7); ctx.stroke()
    // eyes (menacing, facing left toward the cottage). #6316: the old pinprick
    // was a cousin of the body hue — #ffe14a on a #c9d94a Sprinter or a #b9d46a
    // Imp vanished, so the two palest raiders carried no gaze at play scale.
    // Now a dark brow ridge over a warm-white sclera and a near-black pupil,
    // with the grin set in a dark mouth line: one stroke language, era-legible
    // on every body tone in the ENEMIES table. Render-only — silhouette,
    // gaits and sim untouched.
    ctx.strokeStyle = rim; ctx.lineWidth = Math.max(1.5, hr * 0.18); ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(ex - hr * 0.74, ey - hr * 0.44); ctx.lineTo(ex - hr * 0.10, ey - hr * 0.30); ctx.stroke()
    ctx.fillStyle = '#f6f2e6'; ctx.beginPath(); ctx.ellipse(ex - hr * 0.38, ey - hr * 0.06, hr * 0.26, hr * 0.22, 0, 0, 7); ctx.fill()
    ctx.fillStyle = '#1a1208'; ctx.beginPath(); ctx.arc(ex - hr * 0.50, ey - hr * 0.04, hr * 0.12, 0, 7); ctx.fill()
    // teeth, in a dark mouth line so the grin sits on a face instead of floating
    ctx.fillStyle = 'rgba(26,18,8,0.55)'
    ctx.beginPath(); ctx.ellipse(ex - hr * 0.44, ey + hr * 0.44, hr * 0.36, hr * 0.17, 0, 0, 7); ctx.fill()
    ctx.fillStyle = '#fff'
    ctx.beginPath(); ctx.moveTo(ex - hr * 0.7, ey + hr * 0.36); ctx.lineTo(ex - hr * 0.46, ey + hr * 0.68); ctx.lineTo(ex - hr * 0.22, ey + hr * 0.36); ctx.closePath(); ctx.fill()
    // per-type gear
    if (e.id === 'brute') {
        ctx.fillStyle = '#7d7d86'; ctx.beginPath(); ctx.arc(ex, ey - hr * 0.1, hr * 1.05, Math.PI, 0); ctx.fill() // helmet rides the hunched head
        ctx.strokeStyle = '#55555f'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-def.r * 1.1, -def.r * 0.2); ctx.lineTo(-def.r * 1.5, def.r * 0.3); ctx.stroke() // club
    } else if (e.id === 'warlord') {
        ctx.fillStyle = '#6a6a72'; ctx.beginPath(); ctx.arc(ex, ey - hr * 0.1, hr * 1.1, Math.PI, 0); ctx.fill()
        ctx.fillStyle = '#d9d2c4' // horns off the tall head
        ctx.beginPath(); ctx.moveTo(ex - hr * 1.1, ey - hr * 0.6); ctx.lineTo(ex - hr * 2.0, ey - hr * 1.4); ctx.lineTo(ex - hr * 0.8, ey - hr * 0.9); ctx.closePath(); ctx.fill()
        ctx.beginPath(); ctx.moveTo(ex + hr * 0.7, ey - hr * 0.8); ctx.lineTo(ex + hr * 1.3, ey - hr * 1.5); ctx.lineTo(ex + hr * 1.1, ey - hr * 0.6); ctx.closePath(); ctx.fill()
        ctx.fillStyle = '#5a3a1c'; rr(ctx, -def.r * 1.5, -def.r * 0.4, def.r * 0.5, def.r * 1.0, 4); ctx.fill() // shield
        // #4045: the club — the giant's actual signature. It rides raised over
        // the shoulder while it stalks; the frame it lands on is the smash.
        ctx.strokeStyle = '#6b4a24'; ctx.lineCap = 'round'; ctx.lineWidth = def.r * 0.26
        const sw = e.swT > 0
        ctx.beginPath()
        ctx.moveTo(def.r * 0.75, -def.r * 0.15)
        ctx.lineTo(def.r * (sw ? 1.55 : 1.45), def.r * (sw ? 0.72 : -1.0))
        ctx.stroke()
        ctx.fillStyle = sw ? '#8a5c2a' : '#7c5228'
        ctx.beginPath(); ctx.arc(def.r * (sw ? 1.58 : 1.48), def.r * (sw ? 0.78 : -1.06), def.r * 0.24, 0, 7); ctx.fill()
        // #4045: the rider — until the half-health throw, the Imp clings to its
        // back, ears and all. The silhouette says "this one has spare parts".
        if (!e.threw) {
            ctx.fillStyle = ENEMIES.imp.color
            ctx.beginPath(); ctx.ellipse(def.r * 0.82, -def.r * 0.5, def.r * 0.22, def.r * 0.3, 0.3, 0, 7); ctx.fill() // body
            ctx.beginPath(); ctx.arc(def.r * 0.72, -def.r * 0.92, def.r * 0.26, 0, 7); ctx.fill() // head
            ctx.beginPath(); ctx.moveTo(def.r * 0.58, -def.r * 1.05); ctx.lineTo(def.r * 0.44, -def.r * 1.4); ctx.lineTo(def.r * 0.7, -def.r * 1.14); ctx.closePath(); ctx.fill() // ear
            ctx.fillStyle = '#ffe14a'; ctx.beginPath(); ctx.arc(def.r * 0.62, -def.r * 0.95, def.r * 0.07, 0, 7); ctx.fill() // pinprick eye
        }
    } else if (e.id === 'sprinter') {
        ctx.fillStyle = '#e6f08a'; ctx.beginPath(); ctx.moveTo(def.r * 0.6, 0); ctx.lineTo(def.r * 1.1, -def.r * 0.3); ctx.lineTo(def.r * 1.0, def.r * 0.3); ctx.closePath(); ctx.fill() // motion tuft
        // #5813: the scarf is cloth, not a stick. The old 3px stroke left the jaw
        // and cut straight across the body at head height — at a glance it read as
        // skewering the goblin. Now: a wrapped neck band plus a tapered tail that
        // streams UP and behind over the back, clear of the body mass. Silhouette
        // and POSE untouched; only the gear changed.
        const flut = Math.sin(ph * 2) * def.r * 0.18
        const nx = ex + hr * 0.45, ny = ey + hr * 0.55 // neck: under the jaw, front of the chest
        ctx.fillStyle = '#7c3330' // wrap band, shadowed side down
        ctx.beginPath(); ctx.ellipse(nx, ny + hr * 0.08, hr * 0.5, hr * 0.3, -0.4, 0, 7); ctx.fill()
        ctx.fillStyle = '#a04440' // tail: wide at the neck, tapering to a point behind
        ctx.beginPath()
        ctx.moveTo(nx - hr * 0.15, ny - hr * 0.3)
        ctx.quadraticCurveTo(def.r * 0.45, ey - hr * 1.15 + flut, def.r * 1.28, ey - hr * 0.3 + flut * 1.6)
        ctx.quadraticCurveTo(def.r * 0.5, ey - hr * 0.5 + flut, nx + hr * 0.25, ny + hr * 0.15)
        ctx.closePath(); ctx.fill()
        ctx.fillStyle = '#bf5a52' // highlight along the top fold
        ctx.beginPath()
        ctx.moveTo(nx, ny - hr * 0.25)
        ctx.quadraticCurveTo(def.r * 0.45, ey - hr * 0.98 + flut, def.r * 1.12, ey - hr * 0.36 + flut * 1.5)
        ctx.quadraticCurveTo(def.r * 0.5, ey - hr * 0.72 + flut, nx + hr * 0.18, ny - hr * 0.02)
        ctx.closePath(); ctx.fill()
    } else if (e.id === 'pup') {
        ctx.fillStyle = flash; ctx.beginPath(); ctx.ellipse(def.r * 0.2, def.r * 0.1, def.r * 0.5, def.r * 0.35, 0, 0, 7); ctx.fill()
    }
    if (slowed) {
        ctx.fillStyle = 'rgba(120,210,240,0.4)'; ctx.beginPath(); ctx.ellipse(0, 0, def.r * 0.85, def.r * 0.9, 0, 0, 7); ctx.fill()
        ctx.fillStyle = '#eafbff'
        for (let i = 0; i < 4; i++) { const a = t * 2 + i; ctx.beginPath(); ctx.arc(Math.cos(a) * def.r * 0.5, Math.sin(a) * def.r * 0.6, 1.6, 0, 7); ctx.fill() }
    }
    ctx.restore()
    // hp bar
    if (e.hp < e.maxHp) {
        const w = def.r * 1.5, frac = Math.max(0, e.hp / e.maxHp)
        ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.fillRect(e.x - w / 2, cy - def.r - 12, w, 4)
        ctx.fillStyle = frac > 0.5 ? '#7fe07f' : frac > 0.25 ? '#ffd24a' : '#ff6a5a'
        ctx.fillRect(e.x - w / 2, cy - def.r - 12, w * frac, 4)
    }
}

// -------------------------------------------------------- projectiles ----
export function drawProj(ctx, pr) {
    if (pr.kind === 'frost') {
        ctx.fillStyle = '#bff0ff'; ctx.beginPath(); ctx.arc(pr.x, pr.y, 5, 0, 7); ctx.fill()
        ctx.fillStyle = '#5fd0e6'; ctx.beginPath(); ctx.arc(pr.x, pr.y, 2.6, 0, 7); ctx.fill()
        ctx.strokeStyle = 'rgba(180,240,255,0.5)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(pr.x - 8, pr.y); ctx.lineTo(pr.x - 14, pr.y); ctx.stroke()
    } else if (pr.kind === 'lob') {
        drawAcornIcon(ctx, pr.x, pr.y, 18)
        ctx.fillStyle = '#e0822b'; ctx.beginPath(); ctx.arc(pr.x, pr.y, 6, 0, 7); ctx.fill()
    } else {
        drawAcornIcon(ctx, pr.x, pr.y, 15)
    }
}

// -------------------------------------------------------- acorn drops ----
export function drawAcornDrop(ctx, d, t) {
    const pulse = 1 + Math.sin(t * 4 + d.x) * 0.08
    ctx.save(); ctx.translate(d.x, d.y); ctx.scale(pulse, pulse)
    drawAcornIcon(ctx, 0, 0, 22)
    ctx.restore()
}

// ---------------------------------------------------------- mowers ----
// #1832: the lane saver used to be a 9px lantern dot that read as a porch lamp.
// Now it is a real scarecrow (pole + cross-arms + burlap head + scarf): gold
// glow while armed, grey and head-tilted once it has swept. ~44px tall, so a
// newcomer can count five of them and tell the spent ones.
// #8048 secondary motion: the scarf keeps moving after the body does — a cloth
// tail hangs and breathes in the breeze while parked (sway on `sec`), and
// streams out behind with a fast flutter while the sweeper runs (`stream` 0..1;
// the sweep travels right, so the tail trails left). Spent cloth hangs limp.
function scarecrowAt(ctx, x, gy, armed, tilt = 0, sec = 0, stream = 0) {
    // dusk shadow at the pole foot, dragged lower-left like everything else on
    // the field (#9237); drawn before the tilt so a spent scarecrow's shadow
    // stays flat on the ground
    ctx.fillStyle = 'rgba(26,34,66,0.22)'
    ctx.beginPath(); ctx.ellipse(x - 6, gy + 2.5, 15, 4.2, -0.22, 0, 7); ctx.fill()
    ctx.save()
    ctx.translate(x, gy); ctx.rotate(tilt)
    if (armed) { ctx.fillStyle = 'rgba(255,210,74,0.30)'; ctx.beginPath(); ctx.arc(0, -26, 17, 0, 7); ctx.fill() }
    const wood = armed ? '#8a5a2c' : '#5a5a56'
    const burlap = armed ? '#d8b98c' : '#9a9a90'
    // pole + cross-arms
    ctx.fillStyle = wood; ctx.fillRect(-1.5, -40, 3, 40)
    ctx.fillRect(-13, -31, 26, 3)
    // scarf: the neck wrap, then the cloth tail
    const cloth = armed ? '#c23b2e' : '#6a6a66'
    const clothShade = armed ? '#9c2b21' : '#55554f'
    ctx.fillStyle = cloth; ctx.fillRect(-5, -26, 10, 4)
    if (stream > 0) {
        // running: the tail streams back against the travel and flutters fast
        const w1 = Math.sin(sec * 15 + x * 0.21) * 2.4 * stream
        const w2 = Math.sin(sec * 15 + 1.9 + x * 0.21) * 3.2 * stream
        ctx.fillStyle = cloth
        ctx.beginPath(); ctx.moveTo(-4, -25.5)
        ctx.quadraticCurveTo(-10 - stream * 3, -25.5 + w1, -17 - stream * 6, -24.5 + w2)
        ctx.lineTo(-16 - stream * 6, -21.5 + w2)
        ctx.quadraticCurveTo(-9 - stream * 3, -22 + w1, -4, -22)
        ctx.closePath(); ctx.fill()
        ctx.fillStyle = clothShade
        ctx.beginPath(); ctx.moveTo(-4, -23.5)
        ctx.quadraticCurveTo(-9 - stream * 3, -23.2 + w1 * 0.8, -14.5 - stream * 5, -22.6 + w2 * 0.8)
        ctx.lineTo(-14.5 - stream * 5, -21.5 + w2 * 0.8)
        ctx.quadraticCurveTo(-9 - stream * 3, -22 + w1 * 0.8, -4, -22.2)
        ctx.closePath(); ctx.fill()
    } else {
        // parked: a tapered tail hangs from the wrap and sways on the breeze;
        // once spent (armed false) the cloth hangs limp and still
        const sway = armed ? Math.sin(sec * 1.9 + x * 0.13) * 1.7 : 0
        ctx.fillStyle = cloth
        ctx.beginPath(); ctx.moveTo(-3.5, -22.5)
        ctx.quadraticCurveTo(-4.5 + sway * 0.5, -17, -3 + sway, -11.5)
        ctx.lineTo(1.5 + sway, -12)
        ctx.quadraticCurveTo(2 + sway * 0.5, -17, 1.5, -22.5)
        ctx.closePath(); ctx.fill()
        ctx.fillStyle = clothShade
        ctx.beginPath(); ctx.moveTo(-0.5, -22.5)
        ctx.quadraticCurveTo(0 + sway * 0.6, -17, 0.5 + sway * 0.8, -12.5)
        ctx.lineTo(1.5 + sway, -12)
        ctx.quadraticCurveTo(2 + sway * 0.5, -17, 1.5, -22.5)
        ctx.closePath(); ctx.fill()
    }
    // burlap head
    ctx.fillStyle = burlap; ctx.beginPath(); ctx.arc(0, -33, 7, 0, 7); ctx.fill()
    // straw fringe
    ctx.fillStyle = armed ? '#c9a24b' : '#7a7a72'
    for (let k = -2; k <= 2; k++) ctx.fillRect(k * 3 - 1, -27, 2, 4)
    // eyes
    ctx.fillStyle = armed ? '#2b1d12' : '#4a4a46'
    ctx.beginPath(); ctx.arc(-2.6, -34, 1.1, 0, 7); ctx.arc(2.6, -34, 1.1, 0, 7); ctx.fill()
    ctx.restore()
}

export function drawMower(ctx, r, prog, armed, sec = 0) {
    const gy = rowY(r) + 20
    if (prog > 0) {
        const mx = prog
        // motion blur bar
        ctx.fillStyle = 'rgba(255,240,200,0.25)'; ctx.fillRect(HOUSE_X - 4, gy - 8, mx - (HOUSE_X - 4), 14)
        scarecrowAt(ctx, mx, gy, true, 0, sec, 1)
    }
    // parked scarecrow on the cottage line: gold while armed, grey when spent
    scarecrowAt(ctx, HOUSE_X - 8, gy, armed !== false, armed === false ? -0.1 : 0, sec, 0)
}

// ------------------------------------------------------------ cursor ----
// #1832: `ghost` (default true for the attract-era call shape) — the translucent
// defender read as a planted one that goblins walked straight through, so the
// shell only passes true once the player has actually used the keyboard cursor.
export function drawCursor(ctx, g, ghost = true) {
    if (g.done) return
    const x = GLX + g.cursor.c * CW, y = GLY + g.cursor.r * CH
    const blink = Math.floor(g.tick / 12) % 2 === 0
    ctx.strokeStyle = g.trowel ? (blink ? '#ffd24a' : '#fff') : (blink ? '#fff3cf' : '#7fd0ff')
    ctx.lineWidth = 3
    rr(ctx, x + 2, y + 2, CW - 4, CH - 4, 8); ctx.stroke()
    ctx.lineWidth = 1
    // ghost of the selected defender
    if (ghost && !g.trowel && g.unlocked[g.sel]) {
        ctx.globalAlpha = 0.5
        drawPlantIcon(ctx, g.unlocked[g.sel], x + CW / 2, y + CH / 2, 30)
        ctx.globalAlpha = 1
    }
}

// -------------------------------------------------------------- HUD ----
// #1832: the whole HUD lives in the 28px strip BELOW the lawn (y 572..600).
// The old panel (y 548..582) painted over row 5's grass — plants and goblins
// in the left columns sat under the LEVEL text and the wave bar.
export function drawHud(ctx, g, bigUp) {
    const y0 = GLY + ROWS * CH // 572 — the lawn's bottom edge
    const bx = 10, by = y0 + 2, bw = 372, bh = H - y0 - 4 // 24px panel, off the grass
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = 'rgba(40,24,12,0.6)'; rr(ctx, bx, by, bw, bh, 6); ctx.fill()
    // level label
    ctx.fillStyle = C.cream; ctx.font = 'bold 13px system-ui, sans-serif'
    ctx.fillText(`LEVEL ${g.level}`, bx + 10, by + 16)
    // wave progress bar
    const pxx = bx + 92, pby = by + 7, pbw = 170, pbh = 10
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; rr(ctx, pxx, pby, pbw, pbh, 5); ctx.fill()
    const frac = Math.min(1, (g.spawned) / Math.max(1, g.totalSpawns))
    ctx.fillStyle = bigUp ? '#e23b2e' : '#7cb042'; rr(ctx, pxx, pby, Math.max(pbh, pbw * frac), pbh, 5); ctx.fill()
    // wave markers — minors get a tick; the big wave gets a pennant (#4052):
    // a flag on a pole that flaps through the warn lead-in, warning painted
    // where the horde will crest. g.sec drives the flap; state drives the rest.
    let acc = 0
    for (const w of g.waves) {
        acc += w.entries.length
        const fx = pxx + pbw * (acc / Math.max(1, g.totalSpawns))
        if (!w.big) { ctx.fillStyle = '#4a7228'; ctx.fillRect(fx - 1, pby - 3, 2, 6); continue }
        const lead = w.warned && !w.started
        const flap = lead ? 0.55 + 0.45 * Math.sin((g.sec || 0) * 9) : 1
        ctx.strokeStyle = '#3a2410'; ctx.lineWidth = 1.5
        ctx.beginPath(); ctx.moveTo(fx, pby + pbh); ctx.lineTo(fx, pby - 9); ctx.stroke()
        ctx.fillStyle = `rgba(226,59,46,${(lead ? 0.45 + 0.55 * flap : 1).toFixed(3)})`
        ctx.beginPath(); ctx.moveTo(fx, pby - 9); ctx.lineTo(fx + 7 + flap * 2, pby - 6.5); ctx.lineTo(fx, pby - 4); ctx.closePath(); ctx.fill()
    }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(pxx + pbw * frac, pby + pbh / 2, 4, 0, 7); ctx.fill()
    ctx.strokeStyle = bigUp ? '#e23b2e' : 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1.5; ctx.stroke()
    // scarecrow-mower pips: one per lane — gold while armed, grey once spent (#1832)
    for (let r = 0; r < ROWS; r++) {
        const px = pxx + pbw + 18 + r * 16
        const armed = g.mowers[r]
        ctx.strokeStyle = armed ? '#ffd24a' : '#6a6a64'; ctx.lineWidth = 1.5
        ctx.beginPath(); ctx.moveTo(px, pby + 2); ctx.lineTo(px, pby + 10); ctx.stroke()
        ctx.beginPath(); ctx.moveTo(px - 3.5, pby + 4.5); ctx.lineTo(px + 3.5, pby + 4.5); ctx.stroke()
        ctx.fillStyle = armed ? '#ffd24a' : '#8a8a84'
        ctx.beginPath(); ctx.arc(px, pby + 1.5, 2.6, 0, 7); ctx.fill()
    }
}
