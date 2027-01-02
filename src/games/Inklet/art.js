// art.js — INKLET's paper-and-ink look, every pixel generated in code.
//
// The look page (README, ART.md Rule 1) is the contract: warm cream paper,
// ink navy for the hero and every stroke, vermilion for hazards and the well,
// daylight on a desk with one soft vignette. Hand-drawn means WOBBLE: every
// line is a seeded, deterministic perturbation of the true geometry — the
// physics runs on the true capsules, the ink drawn over them is the sketch.
// No Math.random at draw time: a stroke drawn once must look identical on
// every frame, or the paper would shimmer.

export const PALETTE = {
    paper: '#f6efdc',
    paperDeep: '#eadfc2',
    ink: '#26315e',
    inkSoft: '#41508a',
    inkFaint: '#8b93b8',
    vermilion: '#d64524',
    vermilionDeep: '#a83318',
    graphite: '#8a8272',
}

export const HAND = '"Segoe Print", "Bradley Hand", "Comic Sans MS", "Chalkboard SE", cursive'

// deterministic per-stroke PRNG (mulberry32 over a string/number seed)
export function seedRng(seed) {
    let h = 2166136261
    const s = typeof seed === 'string' ? seed : String(seed)
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) }
    let a = h >>> 0
    return () => {
        a |= 0; a = (a + 0x6d2b79f5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

const ptsSeed = (pts) => pts.map((p) => `${p[0] | 0},${p[1] | 0}`).join(';')

// resample a polyline to ~every `step` px
function resample(pts, step = 9) {
    const out = [pts[0]]
    let carry = 0
    for (let i = 1; i < pts.length; i++) {
        const [x1, y1] = pts[i - 1], [x2, y2] = pts[i]
        const dx = x2 - x1, dy = y2 - y1
        const len = Math.hypot(dx, dy)
        if (len < 1e-6) continue
        let d = step - carry
        while (d <= len) {
            out.push([x1 + (dx * d) / len, y1 + (dy * d) / len])
            d += step
        }
        carry = (carry + len) % step
    }
    out.push(pts[pts.length - 1])
    return out
}

// The hand-drawn line: perpendicular wobble around the true polyline, drawn
// as one quadratic curve through midpoints. amp is in px; the physics never
// sees any of it — this is the sketch over the machine.
export function wobblyPath(ctx, pts, seed, amp = 1.5, deform = null) {
    if (pts.length < 2) return
    const rng = seedRng(ptsSeed(pts) + '#' + seed)
    const rs = resample(pts, 9)
    // arc-length parameter for the deform: t in 0..1 along the resampled path
    const cum = [0]
    for (let i = 1; i < rs.length; i++) cum.push(cum[i - 1] + Math.hypot(rs[i][0] - rs[i - 1][0], rs[i][1] - rs[i - 1][1]))
    const total = cum[cum.length - 1] || 1
    const wob = rs.map((p, i) => {
        if (i === 0 || i === rs.length - 1) return p // anchors stay true
        const a = rs[Math.max(0, i - 1)], b = rs[Math.min(rs.length - 1, i + 1)]
        const dx = b[0] - a[0], dy = b[1] - a[1]
        const l = Math.hypot(dx, dy) || 1
        const o = (rng() * 2 - 1) * amp
        let x = p[0] + (-dy / l) * o, y = p[1] + (dx / l) * o
        // the ring deform (#9757 #2) rides INTERIOR samples only: anchors
        // pinned, true points untouched, and the rng stream never changes —
        // so the wobble seed can't flicker frame to frame
        if (deform) {
            const d = deform(cum[i] / total)
            if (d) { x += d[0]; y += d[1] }
        }
        return [x, y]
    })
    ctx.beginPath()
    ctx.moveTo(wob[0][0], wob[0][1])
    for (let i = 1; i < wob.length - 1; i++) {
        const mx = (wob[i][0] + wob[i + 1][0]) / 2
        const my = (wob[i][1] + wob[i + 1][1]) / 2
        ctx.quadraticCurveTo(wob[i][0], wob[i][1], mx, my)
    }
    ctx.lineTo(wob[wob.length - 1][0], wob[wob.length - 1][1])
}

// one ink stroke: the wobble twice — a wide soft pass (the bleed) and the
// true navy line on top. Live strokes (still in the finger) get `live` alpha.
export function drawStroke(ctx, pts, seed, { live = false, alpha = 1 } = {}) {
    if (pts.length < 2) return
    ctx.save()
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    ctx.globalAlpha = alpha * (live ? 0.55 : 1)
    ctx.strokeStyle = PALETTE.inkSoft
    ctx.lineWidth = 9.5
    wobblyPath(ctx, pts, seed, 1.4)
    ctx.stroke()
    ctx.globalAlpha = alpha
    ctx.strokeStyle = PALETTE.ink
    ctx.lineWidth = 6.5
    wobblyPath(ctx, pts, seed + 7, 1.1)
    ctx.stroke()
    ctx.restore()
}

// ------------------------------------------------------------- the paper ----
export function makePaper(w, h) {
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    const g = c.getContext('2d')
    g.fillStyle = PALETTE.paper
    g.fillRect(0, 0, w, h)
    const rng = seedRng('inklet-paper-v1')
    // fibers: short hairs, graphite and sepia — the tooth of the sheet (#9779:
    // at 0.02 alpha and 0.7 px they were sub-perceptual, the page read flat)
    for (let i = 0; i < 2400; i++) {
        const x = rng() * w, y = rng() * h
        const a = rng() * Math.PI, l = 2 + rng() * 7
        const sepia = rng() < 0.45
        g.strokeStyle = sepia
            ? `rgba(164,140,100,${0.08 + rng() * 0.09})`
            : `rgba(128,122,108,${0.07 + rng() * 0.08})`
        g.lineWidth = 0.8
        g.beginPath()
        g.moveTo(x, y)
        g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l)
        g.stroke()
    }
    // speckle: paper tooth — dark and light flecks so the sheet catches the
    // lamp light instead of reading as a flat cream fill; same cream/sepia
    // family, no new hue, no grid (the look page's MINESWEEPER prohibition)
    for (let i = 0; i < 3600; i++) {
        const x = rng() * w, y = rng() * h
        const r = 0.5 + rng() * 0.9
        const dark = rng() < 0.6
        g.fillStyle = dark
            ? `rgba(150,132,100,${0.08 + rng() * 0.10})`
            : `rgba(255,252,240,${0.09 + rng() * 0.11})`
        g.beginPath()
        g.arc(x, y, r, 0, Math.PI * 2)
        g.fill()
    }
    // mottle: slow light-and-shade unevenness, the way a real sheet dips and
    // lifts under raking light — what makes the tooth read at a glance, not
    // just up close (#9779). Soft radial dips, never edges or bands.
    for (let i = 0; i < 26; i++) {
        const bx = rng() * w, by = rng() * h, br = 50 + rng() * 130
        const lift = rng() < 0.5
        const rg = g.createRadialGradient(bx, by, br * 0.15, bx, by, br)
        rg.addColorStop(0, lift ? 'rgba(255,250,235,0.09)' : 'rgba(170,150,110,0.075)')
        rg.addColorStop(1, 'rgba(170,150,110,0)')
        g.fillStyle = rg
        g.beginPath()
        g.arc(bx, by, br, 0, Math.PI * 2)
        g.fill()
    }
    // two old blots, half a shade deeper than paper
    for (const [bx, by, br] of [[w * 0.22, h * 0.78, 46], [w * 0.83, h * 0.2, 34]]) {
        const rg = g.createRadialGradient(bx, by, br * 0.2, bx, by, br)
        rg.addColorStop(0, 'rgba(190,172,130,0.10)')
        rg.addColorStop(1, 'rgba(190,172,130,0)')
        g.fillStyle = rg
        g.beginPath(); g.arc(bx, by, br, 0, Math.PI * 2); g.fill()
    }
    // daylight on a desk: warm light from the top-left, one soft vignette
    const lg = g.createLinearGradient(0, 0, w, h)
    lg.addColorStop(0, 'rgba(255,250,230,0.5)')
    lg.addColorStop(0.55, 'rgba(255,250,230,0)')
    lg.addColorStop(1, 'rgba(120,100,60,0.10)')
    g.fillStyle = lg
    g.fillRect(0, 0, w, h)
    const vg = g.createRadialGradient(w * 0.42, h * 0.38, h * 0.35, w * 0.5, h * 0.5, Math.max(w, h) * 0.75)
    vg.addColorStop(0, 'rgba(90,70,40,0)')
    vg.addColorStop(1, 'rgba(90,70,40,0.16)')
    g.fillStyle = vg
    g.fillRect(0, 0, w, h)
    return c
}

// ------------------------------------------------------- world geometry ----
export function drawSeg(ctx, s, ring = null, age = 0) {
    const pts = [[s.x1, s.y1], [s.x2, s.y2]]
    ctx.save()
    ctx.lineCap = 'round'
    if (s.kind === 'spike') {
        // vermilion teeth along the bed, pointing up
        const dx = s.x2 - s.x1, dy = s.y2 - s.y1
        const len = Math.hypot(dx, dy)
        const n = Math.max(3, Math.round(len / 16))
        ctx.strokeStyle = PALETTE.vermilion
        ctx.fillStyle = 'rgba(214,69,36,0.16)'
        ctx.lineWidth = 2.4
        ctx.lineJoin = 'round'
        ctx.beginPath()
        ctx.moveTo(s.x1, s.y1 + 3)
        for (let i = 0; i <= n; i++) {
            const t = i / n
            const x = s.x1 + dx * t, y = s.y1 + dy * t
            ctx.lineTo(x - (dx / len) * 7, y + 3)
            ctx.lineTo(x + (dy / len) * 2, y - 12 - (i % 2) * 3)
            ctx.lineTo(x + (dx / len) * 7, y + 3)
        }
        ctx.stroke()
        ctx.fill()
    } else if (s.kind === 'bounce') {
        // rubber band: two taut strands with an anchor pin at each end — the
        // only springy thing on the page (MAT.bounce e=0.85, #9747). Two-color
        // language: ink navy strands, a faint tension sheen, paper showing
        // between them. The wobble keeps the anchors true, so the pins sit
        // exactly on the segment ends.
        const dx = s.x2 - s.x1, dy = s.y2 - s.y1
        const len = Math.hypot(dx, dy) || 1
        const nx = -dy / len, ny = dx / len // band normal
        // the ring (#9757 #2): a struck band deforms like a fixed-ends string
        // — two modes with sin(nπt) shape, each starting at zero displacement
        // (an impulse), decaying τ = 0.32/n s, dead after 0.9 s. The deform
        // is an offset on interior samples only, so the anchor pins never
        // move and the two-colour language holds: ink strands, paper between.
        let deform = null
        if (ring && age >= 0 && age < 0.9) {
            const W = 2 * Math.PI * 5.5 // fundamental: 5.5 Hz
            const modes = [
                [1, ring.amp * Math.sin(Math.PI * ring.u), 0.32],
                [2, ring.amp * Math.sin(2 * Math.PI * ring.u) / 2, 0.16],
            ]
            deform = (t) => {
                let ox = 0, oy = 0
                for (const [n, a, tau] of modes) {
                    const g = a * Math.sin(n * Math.PI * t) * Math.sin(n * W * age) * Math.exp(-age / tau)
                    ox += ring.dx * g; oy += ring.dy * g
                }
                return [ox, oy]
            }
        }
        ctx.strokeStyle = PALETTE.ink
        ctx.lineWidth = 2.4
        for (const off of [-1.7, 1.7]) {
            wobblyPath(ctx, [
                [s.x1 + nx * off, s.y1 + ny * off],
                [s.x2 + nx * off, s.y2 + ny * off],
            ], `band${s.x1}${s.y1}${off}`, 1.1, deform)
            ctx.stroke()
        }
        // tension sheen — a faint highlight riding the upper strand, ringing
        // with the strands so the band moves as one piece
        ctx.strokeStyle = PALETTE.inkFaint
        ctx.lineWidth = 1
        wobblyPath(ctx, [
            [s.x1 - nx * 2.8, s.y1 - ny * 2.8],
            [s.x2 - nx * 2.8, s.y2 - ny * 2.8],
        ], `bandhi${s.x1}${s.y1}`, 0.7, deform)
        ctx.stroke()
        // anchor pins: an ink dot with a cross tick through it at each end
        ctx.fillStyle = PALETTE.ink
        ctx.strokeStyle = PALETTE.ink
        ctx.lineWidth = 2.2
        for (const [px, py] of [[s.x1, s.y1], [s.x2, s.y2]]) {
            ctx.beginPath()
            ctx.moveTo(px - nx * 7.5, py - ny * 7.5)
            ctx.lineTo(px + nx * 7.5, py + ny * 7.5)
            ctx.stroke()
            ctx.beginPath()
            ctx.arc(px, py, 3.2, 0, Math.PI * 2)
            ctx.fill()
        }
    } else {
        // ground: a heavy ink line with hatching beneath — the paper is the floor
        ctx.strokeStyle = PALETTE.ink
        ctx.lineWidth = 10
        wobblyPath(ctx, pts, 'seg' + s.x1 + s.y1, 1.8)
        ctx.stroke()
        ctx.strokeStyle = 'rgba(38,49,94,0.35)'
        ctx.lineWidth = 1.6
        const dx = s.x2 - s.x1, dy = s.y2 - s.y1
        const len = Math.hypot(dx, dy) || 1
        const nx = -dy / len, ny = dx / len
        const rng = seedRng(`hatch${s.x1}${s.y1}${s.x2}${s.y2}`)
        for (let d = 8; d < len; d += 13) {
            const x = s.x1 + (dx * d) / len, y = s.y1 + (dy * d) / len
            const l = 7 + rng() * 6
            ctx.beginPath()
            ctx.moveTo(x - nx * 6, y - ny * 6)
            ctx.lineTo(x - nx * (6 + l) + (dx / len) * 4, y - ny * (6 + l) + (dy / len) * 4)
            ctx.stroke()
        }
    }
    ctx.restore()
}

export function drawWind(ctx, zone, tick) {
    ctx.save()
    ctx.strokeStyle = 'rgba(65,80,138,0.20)'
    ctx.lineWidth = 2
    ctx.setLineDash([10, 16])
    const off = (tick * 3) % 26
    for (let x = zone.x + 14; x < zone.x + zone.w; x += 26) {
        ctx.lineDashOffset = -off - (x % 26)
        ctx.beginPath()
        ctx.moveTo(x, zone.y + zone.h)
        ctx.lineTo(x, zone.y)
        ctx.stroke()
    }
    ctx.setLineDash([])
    ctx.restore()
}

export function drawWell(ctx, well, tick) {
    const pulse = 1 + Math.sin(tick * 0.06) * 0.05
    ctx.save()
    ctx.translate(well.x, well.y)
    const R = well.r
    // the mouth: a hole the pen dug — a deep core under concentric hand-drawn
    // rings sinking inward. Hue stays in the vermilion family the look page
    // assigns to the well; the depth reads from ring spacing and a maroon
    // throat, never from a brown wash (one radial smudge read as a stain).
    const rg = ctx.createRadialGradient(0, 0, R * 0.08, 0, 0, R)
    rg.addColorStop(0, 'rgba(96,22,10,0.78)')
    rg.addColorStop(0.42, 'rgba(168,51,24,0.34)')
    rg.addColorStop(0.78, 'rgba(214,69,36,0.14)')
    rg.addColorStop(1, 'rgba(214,69,36,0)')
    ctx.fillStyle = rg
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill()
    // three sinking rings: rim, mid, throat — each a wobbly circle, tighter
    // and deeper as it goes in
    const rings = [
        [0.72, PALETTE.vermilion, 3.4, 1.2, 1],
        [0.5, PALETTE.vermilionDeep, 2.4, 1.0, 0.9],
        [0.3, PALETTE.vermilionDeep, 1.8, 0.8, 0.75],
    ]
    for (const [f, col, lw, amp, al] of rings) {
        ctx.globalAlpha = al
        ctx.strokeStyle = col
        ctx.lineWidth = lw
        const ring = []
        for (let i = 0; i <= 20; i++) {
            const a = (i / 20) * Math.PI * 2
            ring.push([Math.cos(a) * R * f * pulse, Math.sin(a) * R * f * pulse])
        }
        wobblyPath(ctx, ring, `well${f}`, amp)
        ctx.stroke()
    }
    ctx.globalAlpha = 1
    // lamp light on the near inner rim — daylight from top-left like the
    // paper's own gradient, so the throat reads as depth, not a flat disc
    ctx.strokeStyle = 'rgba(246,239,220,0.55)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(0, 0, R * 0.62 * pulse, 0.15 * Math.PI, 0.62 * Math.PI)
    ctx.stroke()
    // one ripple draining inward
    const rr = ((tick % 90) / 90)
    ctx.globalAlpha = 0.5 * (1 - rr)
    ctx.strokeStyle = PALETTE.vermilion
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(0, 0, R * (0.85 - rr * 0.55), 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
}

// ------------------------------------------------------------- the hero ----
// Squash-and-stretch along velocity, spin marks while rolling, a wet gloss.
// `pose` = { squash: 0..1 landing squash, pinned: bool, tick }
export function drawDroplet(ctx, sim, pose) {
    const speed = Math.hypot(sim.vx, sim.vy)
    const stretch = Math.min(0.42, speed / 1800)
    const dir = speed > 30 ? Math.atan2(sim.vy, sim.vx) : 0
    const sq = pose.squash || 0
    ctx.save()
    ctx.translate(sim.x, sim.y)
    if (speed > 30) ctx.rotate(dir)
    const rx = sim.r * (1 + stretch - sq * 0.35)
    const ry = sim.r * (1 - stretch * 0.8 + sq * 0.4)
    // body
    ctx.fillStyle = PALETTE.ink
    ctx.beginPath()
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
    // rim: a shade deeper where the ink pools
    ctx.strokeStyle = 'rgba(16,22,48,0.55)'
    ctx.lineWidth = 2
    ctx.stroke()
    // gloss: the desk lamp's reflection, fixed in world space (un-rotate)
    ctx.rotate(-dir)
    ctx.fillStyle = 'rgba(246,239,220,0.85)'
    ctx.beginPath()
    ctx.ellipse(-sim.r * 0.32, -sim.r * 0.36, sim.r * 0.22, sim.r * 0.15, -0.5, 0, Math.PI * 2)
    ctx.fill()
    // spin dot: shows the roll even at low speed
    if (speed > 20 || Math.abs(sim.spin) > 1) {
        const a = sim.angle
        ctx.fillStyle = 'rgba(246,239,220,0.4)'
        ctx.beginPath()
        ctx.arc(Math.cos(a) * rx * 0.5, Math.sin(a) * ry * 0.5, 2.2, 0, Math.PI * 2)
        ctx.fill()
    }
    ctx.restore()
    // the paper clip that holds it until released
    if (pose.pinned) {
        ctx.save()
        ctx.strokeStyle = PALETTE.graphite
        ctx.lineWidth = 2.2
        ctx.lineCap = 'round'
        const px = sim.x, py = sim.y - sim.r - 6
        ctx.beginPath()
        ctx.moveTo(px - 5, py + 8); ctx.lineTo(px - 5, py - 4)
        ctx.arc(px - 1.5, py - 4, 3.5, Math.PI, 0)
        ctx.lineTo(px + 2, py + 6)
        ctx.arc(px - 1, py + 6, 3, 0, Math.PI)
        ctx.lineTo(px - 4, py - 2)
        ctx.stroke()
        ctx.restore()
    }
}

// the trail: fresh gloss right behind the droplet, then paper stains that fade.
// Two passes per stain: a wet core that dries (alpha falls with the square of
// age), and a bleed halo that wicks outward into the paper grain as it ages —
// the stain spreads and lightens, the way ink settles on a desk blotter.
export function drawTrail(ctx, trail) {
    ctx.save()
    // pass 1 — dry washes first: the warm paper-stain halos that wick wider
    // as they age. Under the gloss, never over it — navy under sepia sums to
    // grey-brown crumbs, which is how the trail read before this pass order
    // (QA #13506). Round blots, never flat dashes (flat + rotated = smear).
    for (const t of trail) {
        const fade = t.life / 130            // 1 fresh → 0 gone
        const age = 1 - fade
        // per-blot shape jitter from the seed data, so stains vary in size
        const j = 0.7 + (t.rot % 1) * 0.7
        const spread = 1 + age * 0.9
        ctx.fillStyle = `rgba(139,113,78,${0.06 + 0.1 * fade})`
        ctx.beginPath()
        ctx.ellipse(t.x, t.y, t.r * spread * j, t.r * spread * j * 0.85, t.rot, 0, Math.PI * 2)
        ctx.fill()
    }
    // pass 2 — wet gloss on top: one capsule through consecutive fresh blots,
    // so the line right behind the droplet reads as a wet line settling on
    // the paper, not a row of disconnected dots (the cadence alone leaves
    // gaps at rolling speed)
    ctx.lineCap = 'round'
    for (let i = 1; i < trail.length; i++) {
        const a = trail[i - 1], b = trail[i]
        const gap = Math.hypot(b.x - a.x, b.y - a.y)
        // stale jump (trail cap splice, pause, respawn): never smear across
        // the paper between blots that are not neighbours in time. 6*r, not
        // 4*r: at rolling speed a 4-tick cadence spaces blots past 4*r and
        // the trace dropped out mid-run, leaving dry crumbs (QA #13506)
        if (gap > 6 * b.r) continue
        const fade = Math.min(a.life, b.life) / 130
        if (fade <= 0.08) continue
        // cubic, not quartic: the gloss is a fresh thing — by mid-age the
        // trace must be gone or navy summing over the sepia wash reads grey
        // smoke — but quartic erased it before the eye caught a wet line at
        // rolling speed; cubic keeps ~1s of gloss behind the droplet
        ctx.strokeStyle = `rgba(38,49,94,${0.7 * fade * fade * fade})`
        ctx.lineWidth = Math.min(a.r, b.r) * (0.9 + fade * 0.8)
        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
        ctx.stroke()
    }
    // wet core: near-solid ink round blot right behind the droplet (alpha
    // must stay high or navy over cream reads grey), dries into the wash;
    // cubic like the trace so the gloss dries together, not core-first
    for (const t of trail) {
        const fade = t.life / 130
        const j = 0.7 + (t.rot % 1) * 0.7
        ctx.fillStyle = `rgba(38,49,94,${0.02 + 0.68 * fade * fade * fade})`
        const cr = t.r * (0.5 + 0.55 * fade) * j
        ctx.beginPath()
        ctx.ellipse(t.x, t.y, cr, cr * 0.85, t.rot, 0, Math.PI * 2)
        ctx.fill()
    }
    ctx.restore()
}

// splatter: ink + vermilion shards for a death, ink droplets for a win
export function splatter(x, y, cols, n, speed) {
    const rng = seedRng(`splat${x | 0}${y | 0}${n}`)
    const out = []
    for (let i = 0; i < n; i++) {
        const a = rng() * Math.PI * 2
        const v = speed * (0.35 + rng())
        out.push({
            x, y,
            vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.35,
            life: 30 + rng() * 30,
            col: cols[(rng() * cols.length) | 0],
            r: 1.5 + rng() * 3.5,
        })
    }
    return out
}
