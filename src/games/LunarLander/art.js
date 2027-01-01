// LUNAR LANDER — art.js : everything drawn in code, in the vector-cabinet style
// the 1979 original wore: white line-work over a black void, amber readouts,
// a gold lander with a cyan cabin window, the orbiter a silver capsule.
// The starfield is seeded (rng.js) so the attract replay haunts the same sky.

import { mulberry32 } from './rng.js'
import { WORLD_W, STEP } from './terrain.js'
import { ORBIT_Y } from './sim.js'

export function makeStars(seed) {
    // screen-band stars (drawStars plots at raw screen coords, not world):
    // y in the visible sky band above the terrain ridge — quiet dim flecks per
    // the look page's declared void (#7902). Seeded (rng.js) so the attract
    // replay haunts the same sky.
    const rnd = mulberry32((seed ^ 0x5EED) >>> 0)
    const stars = []
    // a sparse dusting, not a field (#13129): the look page (#7902) declares
    // "one quiet horizon and one falling speck — the emptiness is the point",
    // so the sky carries dim single-point flecks and nothing else. The old
    // 156-star field with cross glints read as generic space dressing — the
    // same sparkle the night-sky titles wear — inside a frame whose every
    // other mark is one beam stroke. Distribution stays same-sign and seeded
    // so the attract still haunts the same sky.
    for (let i = 0; i < 64; i++) {
        const b = 0.22 + rnd() * 0.5
        stars.push({ x: rnd() * WORLD_W, y: 10 + rnd() * 330, b, tw: rnd() * 6.28 })
    }
    return stars
}

// world -> screen helpers (s = uniform scale, cam = view centre in world units)
export const makeCam = (zoom) => {
    const s = zoom ? 1 : 0.5
    const halfW = 256 / s
    const halfH = 192 / s
    return {
        s,
        clampX: (x) => Math.max(halfW, Math.min(WORLD_W - halfW, x)),
        clampY: (y) => Math.max(halfH, Math.min(430 - halfH + 46, y)),
        px: (x, camX) => (x - camX) * s + 256,
        py: (y, camY) => 192 - (y - camY) * s,
    }
}

export function drawStars(ctx, stars, camX, tick) {
    for (const st of stars) {
        const x = ((st.x - camX * 0.12) % WORLD_W + WORLD_W) % WORLD_W
        if (x < -8 || x > 520) continue
        const b = st.b * (0.72 + 0.28 * Math.sin(tick / 22 + st.tw))
        // quiet flecks only (#13129): one or one-and-a-half screen px, no
        // cross glint — the glint arms were the frame's only sparkle language
        // and the look page's void is the point. The twinkle stays: the sky
        // breathes, it does not glitter.
        const size = st.b > 0.55 ? 1.5 : 1
        ctx.fillStyle = `rgba(233,240,255,${(b * 0.8).toFixed(2)})`
        ctx.fillRect(x, st.y, size, size)
    }
}

// Vector stroke glyphs (#7902): the 1979 cabinet drew every glyph — the HUD
// numerals included — with the same beam that drew the terrain. System
// monospace fillText broke the frame's one stroke language; the readouts and
// pad tags ride the beam now. Grid is 3 wide x 4 tall units, y down; each
// glyph is a list of polylines in grid coords. Only the charset the play
// frame needs: digits, the readout letters, × / - +.
const GLYPHS = {
    ' ': [],
    '0': [[[0, 0], [2, 0], [2, 4], [0, 4], [0, 0]]],
    '1': [[[0.6, 1], [1, 0], [1, 4]]],
    '2': [[[0, 0], [2, 0], [2, 2], [0, 2], [0, 4], [2, 4]]],
    '3': [[[0, 0], [2, 0], [2, 4], [0, 4]], [[0.7, 2], [2, 2]]],
    '4': [[[0, 0], [0, 2], [2, 2]], [[2, 0], [2, 4]]],
    '5': [[[2, 0], [0, 0], [0, 2], [2, 2], [2, 4], [0, 4]]],
    '6': [[[2, 0], [0, 0], [0, 4], [2, 4], [2, 2], [0, 2]]],
    '7': [[[0, 0], [2, 0], [2, 4]]],
    '8': [[[0, 0], [2, 0], [2, 4], [0, 4], [0, 0]], [[0, 2], [2, 2]]],
    '9': [[[2, 2], [2, 0], [0, 0], [0, 2], [2, 2]], [[2, 2], [2, 4], [0, 4]]],
    'S': [[[2, 0], [0, 0], [0, 2], [2, 2], [2, 4], [0, 4]]],
    'C': [[[2, 0], [0, 0], [0, 4], [2, 4]]],
    'O': [[[0, 0], [2, 0], [2, 4], [0, 4], [0, 0]]],
    'R': [[[0, 4], [0, 0], [2, 0], [2, 2], [0, 2]], [[0.8, 2], [2, 4]]],
    'E': [[[2, 0], [0, 0], [0, 4], [2, 4]], [[0, 2], [1.6, 2]]],
    'F': [[[2, 0], [0, 0], [0, 4]], [[0, 2], [1.6, 2]]],
    'U': [[[0, 0], [0, 4], [2, 4], [2, 0]]],
    'L': [[[0, 0], [0, 4], [2, 4]]],
    'A': [[[0, 4], [0, 0], [2, 0], [2, 4]], [[0, 2], [2, 2]]],
    'T': [[[0, 0], [2, 0]], [[1, 0], [1, 4]]],
    'V': [[[0, 0], [1, 4], [2, 0]]],
    'H': [[[0, 0], [0, 4]], [[2, 0], [2, 4]], [[0, 2], [2, 2]]],
    'I': [[[0, 0], [2, 0]], [[1, 0], [1, 4]], [[0, 4], [2, 4]]],
    'Z': [[[0, 0], [2, 0], [0, 4], [2, 4]]],
    'M': [[[0, 4], [0, 0], [1, 2], [2, 0], [2, 4]]],
    // #8879 art pass — the beam language completed: the attract title, the
    // cycling rules, the touchdown/crash toasts and the end-of-run stats all
    // rode the same stroke as the HUD now, so the charset grew to cover them.
    'N': [[[0, 4], [0, 0], [2, 4], [2, 0]]],
    'D': [[[0, 0], [0, 4]], [[0, 0], [1.6, 0], [2, 0.8], [2, 3.2], [1.6, 4], [0, 4]]],
    'K': [[[0, 0], [0, 4]], [[2, 0], [0, 2]], [[0, 2], [2, 4]]],
    'Y': [[[0, 0], [1, 2], [2, 0]], [[1, 2], [1, 4]]],
    'W': [[[0, 0], [0.6, 4], [1, 1.8], [1.4, 4], [2, 0]]],
    'P': [[[0, 4], [0, 0], [2, 0], [2, 2], [0, 2]]],
    'B': [[[0, 4], [0, 0], [1.6, 0], [2, 0.8], [2, 1.4], [1.6, 2], [0, 2]], [[1.6, 2], [2, 2.6], [2, 3.2], [1.6, 4], [0, 4]]],
    '·': [[[0.9, 2], [1.1, 2]]],
    '—': [[[-0.3, 2], [2.3, 2]]],
    '×': [[[0.2, 0.6], [1.8, 3.4]], [[1.8, 0.6], [0.2, 3.4]]],
    '/': [[[2, 0], [0, 4]]],
    '-': [[[0.2, 2], [1.8, 2]]],
    '+': [[[1, 0.6], [1, 3.4]], [[0.2, 2], [1.8, 2]]],
}

// Cap-height `size` px; one glyph advance is 4u (3u of beam + 1u of air).
export const glyphWidth = (s, size) => (s.length ? s.length * 4 * (size / 4) - size / 4 : 0)

// Stroke the string as beam work: one path, round caps, optional tube glow.
// x,y is the glyph top-left after `align` ('left' | 'center' | 'right').
export function drawGlyphText(ctx, s, x, y, size, col, glow = 0, align = 'left') {
    const u = size / 4
    const w = glyphWidth(s, size)
    let px = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x
    ctx.save()
    ctx.strokeStyle = col
    ctx.lineWidth = Math.max(1, size / 6)
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    if (glow) { ctx.shadowColor = col; ctx.shadowBlur = glow }
    ctx.beginPath()
    for (const ch of s) {
        const g = GLYPHS[ch]
        if (g) for (const line of g) {
            for (let i = 0; i < line.length; i++) {
                const X = px + line[i][0] * u, Y = y + line[i][1] * u
                if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y)
            }
        }
        px += 4 * u
    }
    ctx.stroke()
    ctx.restore()
}

// terrain polyline: bright line with a soft glow, pads drawn heavier and
// labelled with their point values — the arcade's landing announcements.
// #3571 — latch feedback: while the feet span a pad (padSpan, descent only),
// that pad answers — the bar thickens to a hot white-amber, the value tag
// brightens and pulses on the cabinet's 8-tick flash. Visual only: no rule,
// no difficulty moves; span lost, cue gone.
export function drawTerrain(ctx, terrain, cam, camX, camY, latchPad = null, tick = 0) {
    const pts = terrain.pts
    ctx.save()
    ctx.lineJoin = 'round'
    ctx.shadowColor = 'rgba(160,220,255,0.6)'
    ctx.shadowBlur = 8
    ctx.strokeStyle = '#e8f2ff'
    ctx.lineWidth = 2.3
    ctx.beginPath()
    let started = false
    for (let i = 0; i < pts.length; i++) {
        const x = i * STEP
        const sx = cam.px(x, camX)
        if (sx < -20 || sx > 532) continue
        const sy = cam.py(pts[i], camY)
        if (!started) { ctx.moveTo(sx, sy); started = true } else ctx.lineTo(sx, sy)
    }
    ctx.stroke()
    ctx.shadowBlur = 0
    // pads: brighter bar + amber value tag hovering above
    ctx.textAlign = 'center'
    for (const p of terrain.pads) {
        const x0 = cam.px(p.i0 * STEP, camX)
        const x1 = cam.px(p.i1 * STEP, camX)
        const y = cam.py(p.y, camY)
        if (x1 < -10 || x0 > 522) continue
        const latched = p === latchPad // #3571 — the span is held
        ctx.strokeStyle = latched ? '#fff0b8' : '#ffd76b'
        ctx.lineWidth = latched ? 3.6 : 2.4
        if (latched) { ctx.shadowColor = 'rgba(255,215,107,0.85)'; ctx.shadowBlur = 7 }
        ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke()
        ctx.shadowBlur = 0
        // #11501 — the tag rides the beam like everything else on the frame,
        // at ANY zoom. It used to gate on cam.s > 0.7, so at the default half
        // view the pads sat unlabelled and the pay scale (100·50·20·50·100)
        // was invisible until you zoomed — the one number the pilot plans the
        // fuel budget around. Pads are ~88px apart on screen at s=0.5 and the
        // tag is ~24px wide, so no crowding; the latch pulse is unchanged.
        const tagCol = latched
            ? ((tick >> 3) & 1 ? '#fff6d8' : '#ffe9a0')
            : 'rgba(255,215,107,0.85)'
        drawGlyphText(ctx, String(p.val), (x0 + x1) / 2, y - 13, 8, tagCol, 0, 'center')
    }
    ctx.restore()
}

// the lander: gold descent stage, cyan cabin, two splayed legs, nozzle below.
// Drawn at world scale so it stays vector-sharp at either zoom.
// The shape below is in BODY coords, y-UP like the sim (legs at y −10 = the
// sim's FEET). The canvas is y-down, so: rotate by +rot, then scale y by −s.
// That maps body (bx,by) to exactly the sim's footWorld() point on screen.
// (#287: it used to rotate(−rot)+scale(s,s), which drew the craft upside down.)
export function drawLander(ctx, g, cam, camX, camY, thrusting, tick) {
    const x = cam.px(g.x, camX)
    const y = cam.py(g.y, camY)
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(g.rot)
    ctx.scale(cam.s, -cam.s)
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    // body: gold trapezoid with a tight bloom so it reads at half-zoom.
    // Bloom first, legs last (#6181 art pass): the old order let the halo
    // wash the pale struts out exactly when the craft was small.
    ctx.shadowColor = 'rgba(255,215,107,0.5)'
    ctx.shadowBlur = 4
    const grd = ctx.createLinearGradient(-7, 0, 7, 0)
    grd.addColorStop(0, '#8a6b1e'); grd.addColorStop(0.5, '#e8b64a'); grd.addColorStop(1, '#8a6b1e')
    ctx.fillStyle = grd
    ctx.strokeStyle = '#ffe9a8'
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.moveTo(-7, -1); ctx.lineTo(-4.5, 5); ctx.lineTo(4.5, 5); ctx.lineTo(7, -1); ctx.lineTo(4, -3); ctx.lineTo(-4, -3); ctx.closePath()
    ctx.fill(); ctx.stroke()
    ctx.shadowBlur = 0
    // cabin window with a dark rim so it reads against the gold at half-zoom.
    // #12204 art pass — at the default s=0.5 the 0.9u rim scaled to 0.45px and
    // vanished, leaving a borderless 3x1px sliver: the one color that tells the
    // pilot which way the nose points was gone at play scale. A FILL survives
    // the half-zoom scale where a thin stroke does not, so the window now carries
    // a cyan halo (the facing dot's presence against the gold bloom) and a dark
    // backing shape a touch larger than the window (the border that survives).
    // Visual only: same window, same colors, no rule or size moves.
    ctx.beginPath(); ctx.arc(0, 2.8, 3.4, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(125,227,255,0.30)'
    ctx.fill()
    ctx.fillStyle = '#0e2733'
    ctx.beginPath(); ctx.moveTo(-4.1, 0.9); ctx.lineTo(-2.5, 4.7); ctx.lineTo(2.5, 4.7); ctx.lineTo(4.1, 0.9); ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#7de3ff'
    ctx.beginPath(); ctx.moveTo(-3, 1.5); ctx.lineTo(-1.8, 4); ctx.lineTo(1.8, 4); ctx.lineTo(3, 1.5); ctx.closePath(); ctx.fill()
    // nozzle: a filled bell, not two hairlines — a shape survives at 4px
    ctx.fillStyle = '#5d6678'
    ctx.strokeStyle = '#cdd5e4'
    ctx.lineWidth = 1.1
    ctx.beginPath(); ctx.moveTo(-2.2, -3); ctx.lineTo(-3.6, -6.5); ctx.lineTo(3.6, -6.5); ctx.lineTo(2.2, -3); ctx.closePath(); ctx.fill(); ctx.stroke()
    // legs: dark under-stroke, bright over-stroke — reads over the bloom,
    // the sky and the terrain glow alike
    const legs = () => {
        ctx.beginPath()
        ctx.moveTo(-5, -2); ctx.lineTo(-9.5, -10); ctx.lineTo(-12, -10)
        ctx.moveTo(5, -2); ctx.lineTo(9.5, -10); ctx.lineTo(12, -10)
        ctx.stroke()
    }
    ctx.strokeStyle = '#232a3a'; ctx.lineWidth = 5.0; legs()
    ctx.strokeStyle = '#eef2fb'; ctx.lineWidth = 2.8; legs()
    // main engine flame — a bright teardrop: wide head, tapering to a tip,
    // two-frame flicker. Wide enough to read at half-zoom and above.
    if (thrusting) {
        const f = Math.floor(tick / 3) % 2
        const len = 12 + f * 6 + Math.random() * 4
        const fg = ctx.createLinearGradient(0, -6.5, 0, -6.5 - len)
        fg.addColorStop(0, 'rgba(255,244,196,0.98)')
        fg.addColorStop(0.35, 'rgba(255,196,54,0.9)')
        fg.addColorStop(0.75, 'rgba(255,107,30,0.75)')
        fg.addColorStop(1, 'rgba(255,70,20,0)')
        ctx.fillStyle = fg
        ctx.beginPath()
        ctx.moveTo(-4.6, -6.5)
        ctx.quadraticCurveTo(-3.4, -6.5 - len * 0.55, 0, -6.5 - len)
        ctx.quadraticCurveTo(3.4, -6.5 - len * 0.55, 4.6, -6.5)
        ctx.closePath(); ctx.fill()
        // hot core
        ctx.fillStyle = 'rgba(255,248,202,0.95)'
        ctx.beginPath()
        ctx.moveTo(-1.7, -6.5)
        ctx.quadraticCurveTo(0, -6.5 - len * 0.5, 1.7, -6.5)
        ctx.closePath(); ctx.fill()
        // bloom
        ctx.fillStyle = 'rgba(255,209,92,0.15)'
        ctx.beginPath(); ctx.arc(0, -6.5 - len * 0.4, 6.5, 0, Math.PI * 2); ctx.fill()
    }
    ctx.restore()
}

// the lunar orbiter: a silver capsule with a docking probe that trails,
// crossing the top of the sky.
export function drawOrbiter(ctx, g, cam, camX, camY) {
    const x = cam.px(g.orb.x, camX)
    const y = cam.py(ORBIT_Y, camY)
    if (x < -30 || x > 542) return
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(cam.s, cam.s)
    ctx.rotate(g.orb.vx >= 0 ? 0 : Math.PI)
    ctx.strokeStyle = '#dfe6f5'
    ctx.fillStyle = 'rgba(190,205,230,0.25)'
    ctx.lineWidth = 1.3
    ctx.beginPath(); ctx.moveTo(-8, -3); ctx.lineTo(8, -3); ctx.lineTo(11, 0); ctx.lineTo(8, 3); ctx.lineTo(-8, 3); ctx.lineTo(-10, 0); ctx.closePath()
    ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#7de3ff'
    ctx.beginPath(); ctx.arc(4, 0, 1.8, 0, Math.PI * 2); ctx.fill()
    // docking probe toward the moon
    ctx.strokeStyle = '#ffd76b'
    ctx.beginPath(); ctx.moveTo(0, 3); ctx.lineTo(0, 7.5); ctx.moveTo(-2, 7.5); ctx.lineTo(2, 7.5); ctx.stroke()
    // engine glow behind
    const f = Math.floor(g.tick / 2) % 2
    ctx.fillStyle = `rgba(140,190,255,${0.35 + f * 0.2})`
    ctx.beginPath(); ctx.moveTo(-8, -1.5); ctx.lineTo(-8, 1.5); ctx.lineTo(-13 - f * 2, 0); ctx.closePath(); ctx.fill()
    ctx.restore()
}
