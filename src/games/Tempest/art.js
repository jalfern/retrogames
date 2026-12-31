// TEMPEST — art.js : everything drawn in glowing vector style, no assets.
// Tube geometry is resolution-free world math: an absolute perimeter position A
// at depth t (0 far, 1 near) projects onto the screen by angle around the
// vanishing point — the camera locks the player at screen-bottom, so the tube
// visually rotates as the ship slides along the rim.

export const W = 1024
export const H = 768
export const CX = 512
export const CY = 330
export const RN = 372 // near ring radius
export const RF = 44  // far ring radius

const TAU = Math.PI * 2

const hexRgb = (hex) => {
    const n = parseInt(hex.slice(1), 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

const hexHsl = (hex) => {
    const [r, g, b] = hexRgb(hex).map((v) => v / 255)
    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    const l = (max + min) / 2
    if (max === min) return [0, 0, Math.round(l * 100)]
    const d = max - min
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    let h
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0)
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    return [Math.round(h * 60), Math.round(s * 100), Math.round(l * 100)]
}

export function makeStars(seed) {
    let a = (seed * 0x9E3779B9) | 0
    const rnd = () => {
        a |= 0; a = (a + 0x6D2B79F5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const stars = []
    while (stars.length < 210) {
        const x = rnd() * W
        const y = rnd() * H
        const d = Math.hypot(x - CX, y - CY)
        if (d < RN - 30 && d > RF + 8) continue
        // size/tint variance: a band of dim far-away twinkles, a few larger
        // bright ones, a sprinkle of warm-tinted stars — the void reads as a
        // starfield, not a static dot grid.
        const roll = rnd()
        const size = roll < 0.12 ? 2.5 : roll < 0.7 ? 1.5 : 1.9
        const b = 0.35 + rnd() * 0.65
        const warm = rnd() < 0.22
        stars.push({ x, y, b, tw: rnd() * 100, size, col: warm ? '#ffe3c2' : '#cfe2ff' })
    }
    return stars
}

export function drawStars(ctx, stars, tick) {
    for (const s of stars) {
        ctx.globalAlpha = s.b * (0.7 + 0.3 * Math.sin((tick + s.tw) * 0.05))
        ctx.fillStyle = s.col
        ctx.fillRect(s.x, s.y, s.size, s.size)
    }
    ctx.globalAlpha = 1
}

const angAt = (g, A) => ((A - g.p) / g.faces) * TAU + Math.PI / 2
const radAt = (t) => RF + (RN - RF) * t

export function posAt(g, A, t) {
    const th = angAt(g, A)
    const r = radAt(t)
    return { x: CX + Math.cos(th) * r, y: CY + Math.sin(th) * r, s: r / RN }
}

const ringPt = (g, A, t) => posAt(g, A, t)

export function drawTube(ctx, g, tick, opts = {}) {
    const n = g.faces
    const step = Math.max(1, Math.round(n / 32))
    const hue = opts.hue || ['#3ae0ff', '#59ffb6', '#ffd053', '#ff7ce6'][Math.max(0, g.level - 1) % 4]
    const a = opts.alpha === undefined ? 1 : opts.alpha

    // colorizer cycle (#6256): the 1981 cabinet never held one static hue per
    // wave — its colorizer rotated hue continuously and spread it along the
    // tube's depth, so rainbow bands march toward the rim. Render-only: the
    // hex-override path (wave cross-fade, tempestcheck's contract) stays
    // byte-identical, and enemy/bullet hues are untouched for readability.
    const cycling = !opts.hue
    const [ah, asat, alit] = cycling ? hexHsl(hue) : [0, 0, 0]
    const cyc = (t) => (ah + tick * 0.6 + t * 165) % 360
    const col = (t) => (cycling ? `hsl(${cyc(t).toFixed(1)}, ${asat}%, ${alit}%)` : hue)
    const [fr, fg, fb] = hexRgb(hue)
    const colA = (t, alpha) => (cycling
        ? `hsla(${cyc(t).toFixed(1)}, ${asat}%, ${alit}%, ${alpha})`
        : `rgba(${fr},${fg},${fb},${alpha})`)
    ctx.lineWidth = 1

    // mouth fog: the tube's whole read is a lit vector tunnel, so the void
    // between the rings gets a faint hue wash that brightens toward the rim —
    // volume without paint, alpha stays in phosphor-glow territory (#5870).
    // #7882: the old 2–7% stops vanished on screen and the tunnel read as a
    // flat mandala; the cabinet's colorizer flooded the mouth, so the wash now
    // ramps 0→16% with an extra mid stop for a softer falloff.
    // #11494: the single-hue wash still left the mouth a black void at play
    // exposure — bright rings floating in dark (#7882's complaint a stop
    // under). The wash now samples the colorizer PER DEPTH BAND (col(t)) so
    // the mouth carries the marching hue instead of one static tint, and
    // ramps 0→21% rim-ward: the colorizer lights the volume between the
    // lines, not just the lines. Alpha stays in phosphor-wash territory —
    // volume, never fill; the hex-override path keeps its static hue.
    {
        const fog = ctx.createRadialGradient(CX, CY, RF, CX, CY, RN)
        for (const [t, fa] of [[0, 0], [0.3, 0.05], [0.55, 0.09], [0.8, 0.14], [1, 0.21]]) {
            fog.addColorStop(t, colA(t, fa * a))
        }
        ctx.fillStyle = fog
        ctx.beginPath(); ctx.arc(CX, CY, RN, 0, Math.PI * 2); ctx.fill()
    }

    // radial edges, faded with depth (#3617): dim at the far end, brighter as
    // they near the rim. Uniform-bright edges flatten the tube into a spider
    // web — the cabinet's whole read is perspective, so the falloff carries it.
    // The near segment carries the same glow language as the rings (#5870):
    // an unlit line on black next to a glowing rim reads as a different stroke.
    const SEG_T = [0, 0.34, 0.68, 1]
    // #7882: the far stop stays <=0.2 (tempestcheck #3617 gate), but the mid
    // band was wiry 1px next to the glowing rim — it now carries weight and a
    // faint glow so the spokes read as one stroke language with the rings.
    // #9987 round 2: rung-7 pass measured the mid band and the t=0.34 hoop a
    // stop under the rim at full res — the web read as bright rings floating in
    // a dark mouth, not one lit tunnel. Mid/near stop up and fatten a notch
    // (far stays gated); the fade still carries the perspective (#3617).
    const SEG_A = [0.18, 0.82, 1]
    for (let i = 0; i < n; i += step) {
        for (let k = 0; k < 3; k++) {
            const p0 = ringPt(g, i, SEG_T[k])
            const p1 = ringPt(g, i, SEG_T[k + 1])
            const c = col((SEG_T[k] + SEG_T[k + 1]) / 2)
            ctx.globalAlpha = SEG_A[k] * a
            ctx.strokeStyle = c
            if (k > 0) { ctx.shadowColor = c; ctx.shadowBlur = k === 2 ? 9 : 5.5 }
            ctx.lineWidth = k === 2 ? 2.2 : k === 1 ? 1.6 : 1
            ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke()
            if (k > 0) { ctx.shadowBlur = 0 }
        }
    }
    ctx.globalAlpha = a

    // depth hoops (#3617): two faint rings between the far ring and the rim —
    // the perspective cue that makes the faces read as a receding tunnel
    for (const [t, ha, lw] of [[0.34, 0.66, 1.3], [0.68, 0.84, 1.45]]) {
        ctx.globalAlpha = ha * a
        ctx.lineWidth = lw
        const c = col(t)
        ctx.save()
        ctx.shadowColor = c
        ctx.shadowBlur = 7
        ctx.strokeStyle = c
        ctx.beginPath()
        for (let i = 0; i <= n; i++) {
            const p = ringPt(g, i, t)
            if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y)
        }
        ctx.stroke()
        ctx.restore()
    }
    ctx.lineWidth = 1
    ctx.globalAlpha = a

    // deep-center glow: the far end breathes with the rim pulse. #8847: the
    // pulse floor keeps the vanishing point lit — at the old trough (0.10) the
    // mouth read as a black hole exactly where the receding read should burn.
    const pulse = 0.72 + 0.28 * Math.sin(tick * 0.06)
    // #12720 round 6 — the burn-out. The look page promises the bands "march
    // down the tube toward you and burn out at the far ring", and the cabinet's
    // colorizer carried that burn at the center; the old two passes topped out
    // at 0.34 alpha of the band hue, so at play exposure the far ring's inside
    // read as a dark disc in a bright ring — a hole, not a fire. The wash now
    // climbs to WHITE-HOT at the vanishing point: lightness carries the heat
    // (phosphor burns brighter, never denser), the bloom reaches the ring so
    // the burn touches its edge, and a glowing pinpoint seeds the flame. All
    // three are fog-wash gradients — volume, never a solid fill — and the
    // hex-override path (wave-clear cross-fade) keeps its static hue.
    const burn = (w, alpha) => (cycling
        ? `hsla(${cyc(0).toFixed(1)}, ${asat}%, ${Math.round(52 + 45 * w)}%, ${alpha})`
        : `rgba(${[fr, fg, fb].map(v => Math.round(v + (255 - v) * w)).join(',')},${alpha})`)
    const grad = ctx.createRadialGradient(CX, CY, 2, CX, CY, RF * 0.98)
    grad.addColorStop(0, burn(0.55, 0.5 * pulse * a))
    grad.addColorStop(0.45, burn(0.25, 0.24 * pulse * a))
    grad.addColorStop(1, burn(0, 0))
    ctx.fillStyle = grad
    ctx.beginPath(); ctx.arc(CX, CY, RF * 0.98, 0, Math.PI * 2); ctx.fill()

    // hot core at the vanishing point — the burn-out the look page promises
    // (#8847): white-hot now, so the far end converges into light, not a hole
    const core = ctx.createRadialGradient(CX, CY, 0, CX, CY, RF * 0.42)
    core.addColorStop(0, burn(1, 0.8 * pulse * a))
    core.addColorStop(0.55, burn(0.7, 0.4 * pulse * a))
    core.addColorStop(1, burn(0.3, 0))
    ctx.fillStyle = core
    ctx.beginPath(); ctx.arc(CX, CY, RF * 0.42, 0, Math.PI * 2); ctx.fill()

    // the pinpoint: a white-hot seed at the exact vanishing point, shadow-glow
    // ed so the burn reads as the tube's light source, not paint on a disc
    ctx.save()
    ctx.shadowColor = burn(0.8, 0.9 * a)
    ctx.shadowBlur = 14 * a
    ctx.fillStyle = burn(1, 0.85 * pulse * a)
    ctx.beginPath(); ctx.arc(CX, CY, 2.6, 0, Math.PI * 2); ctx.fill()
    ctx.restore()

    // far ring, powered — burns with the rim pulse: a wide halo pass under the
    // core pass so the burn-out reads as phosphor, not a hairline circle (#8847)
    ctx.save()
    const cf = col(0)
    ctx.shadowColor = cf
    ctx.shadowBlur = (9 + 3 * Math.sin(tick * 0.06)) * a
    ctx.strokeStyle = colA(0, 0.28 * a)
    ctx.lineWidth = 5
    ctx.beginPath()
    for (let i = 0; i <= n; i++) {
        const p = ringPt(g, i, 0)
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y)
    }
    ctx.stroke()
    ctx.strokeStyle = cf
    ctx.lineWidth = 2.2
    ctx.stroke()
    ctx.restore()

    // ridge chevrons (diamond tubes): bulging mid-depth lines on alternating faces
    // #9987 round 3: these were the tube's last unlit strokes — a 1px flat line
    // at 65% next to the glowing spokes and hoops read as a scratch on glass,
    // and the ridge is the diamond cabinet's signature geometry. Same stroke
    // language as the hoops now: a wide halo pass under a bright core, sampled
    // finer so the bulge curves instead of kinking. Geometry and hue unchanged.
    if (g.ridge) {
        ctx.save()
        const cc = col(0.5)
        ctx.shadowColor = cc
        ctx.shadowBlur = 7
        const chevron = (i) => {
            ctx.beginPath()
            for (let k = 0; k <= 6; k++) {
                const A = i + (k / 6)
                const th = angAt(g, A)
                const r = radAt(0.5) + 26 * Math.sin(Math.PI * (k / 6))
                const x = CX + Math.cos(th) * r
                const y = CY + Math.sin(th) * r
                if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y)
            }
            ctx.stroke()
        }
        ctx.strokeStyle = colA(0.5, 0.2 * a)
        ctx.lineWidth = 4.5
        for (let i = 0; i < n; i += 2) chevron(i)
        ctx.strokeStyle = cc
        ctx.lineWidth = 1.6
        ctx.globalAlpha = 0.85 * a
        for (let i = 0; i < n; i += 2) chevron(i)
        ctx.restore()
        ctx.globalAlpha = a
    }

    // near rim, brightest with glow
    ctx.save()
    const cr = col(1)
    ctx.shadowColor = cr
    ctx.shadowBlur = (10 + 3 * Math.sin(tick * 0.06)) * a
    ctx.strokeStyle = cr
    ctx.lineWidth = 2
    ctx.beginPath()
    for (let i = 0; i <= n; i++) {
        const p = ringPt(g, i, 1)
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y)
    }
    ctx.stroke()
    ctx.restore()
    ctx.globalAlpha = 1
}

export function drawPlayer(ctx, g, tick, dead, hue = 0, slide = 0) {
    if (dead) return
    const th = angAt(g, g.p)
    const r = RN - 4
    const x = CX + Math.cos(th) * r
    const y = CY + Math.sin(th) * r
    ctx.save()
    ctx.translate(x, y)
    // nose points DOWN THE TUBE — toward the vanishing point, the way the
    // bullets fly (t: 0.97 -> 0.02); the hull banks into a slide.
    ctx.rotate(th - Math.PI / 2 + slide * 0.2)
    const col = `hsl(${hue}, 90%, 65%)`
    // #9987 round 4: the CLS was the tube's last unlit stroke — a 2 px line at
    // blur 8 while every other burning object (enemies #9992, spokes/hoops
    // #10067, ridge #10092) carries a halo pass, rim glow and a white-hot
    // core, so the dart the player rides read fainter than the rim it sits on.
    // The cabinet's colorizer made the ship the brightest thing on the rim.
    // Same hull geometry, same hue cycle, same engine glows: now it speaks the
    // stroke language — wide halo under a bright core, white-hot re-stroke.
    ctx.lineJoin = 'round'
    // twin engine glows trailing the tail (+y is aft once the nose is inward)
    const flick = 1.1 + 0.5 * Math.sin(tick * 0.55)
    ctx.fillStyle = '#ff8c42'
    ctx.shadowColor = '#ff8c42'
    ctx.shadowBlur = 10
    ctx.beginPath(); ctx.arc(-4.5, 12, flick, 0, TAU); ctx.fill()
    ctx.beginPath(); ctx.arc(4.5, 12, flick, 0, TAU); ctx.fill()
    // classic twin-dart hull, scaled up so it reads at the rim
    ctx.scale(1.45, 1.45)
    const hull = () => {
        ctx.beginPath()
        ctx.moveTo(0, -13)
        ctx.lineTo(6, 2); ctx.lineTo(12, 8); ctx.lineTo(4, 5); ctx.lineTo(0, 9)
        ctx.lineTo(-4, 5); ctx.lineTo(-12, 8); ctx.lineTo(-6, 2)
        ctx.closePath()
    }
    ctx.strokeStyle = col
    ctx.shadowColor = col
    // halo pass — phosphor bloom, not a hairline
    ctx.shadowBlur = 14
    ctx.globalAlpha = 0.35
    ctx.lineWidth = 5
    hull(); ctx.stroke()
    // bright core at rim weight
    ctx.globalAlpha = 1
    ctx.lineWidth = 2.4
    hull(); ctx.stroke()
    // white-hot re-stroke, the enemies' core language
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 1
    hull(); ctx.stroke()
    // cockpit dot burns hue over a white-hot center
    ctx.strokeStyle = col
    ctx.fillStyle = col
    ctx.beginPath(); ctx.arc(0, -2, 2.2, 0, TAU); ctx.fill()
    ctx.fillStyle = '#fff'
    ctx.beginPath(); ctx.arc(0, -2, 1.1, 0, TAU); ctx.fill()
    ctx.restore()
}

export function drawEnemies(ctx, g, tick) {
    const n = g.faces
    const wrapN = (x) => ((x % n) + n) % n
    for (const e of g.enemies) {
        const p = posAt(g, e.A, e.t)
        const sc = Math.max(0.35, p.s)
        const band = p.s < 0.45 ? 0 : p.s < 0.75 ? 1 : 2
        // Vector-monitor law: beam weight is constant, size scales with depth. The
        // glyph scale used to scale the stroke with it, so mid/deep enemies
        // landed 1-1.8 px on screen against the 2.2-3 px tube strokes — the
        // threat layer read fainter than the scenery it rides (#12717).
        // Compensate the width by 1/sc (capped) so every depth burns at rim
        // weight; at the rim k = 1 and the glyph is byte-identical. Hues,
        // glyph shapes and the depth-detail gating are untouched.
        const k = Math.min(2.4, Math.max(1, 1 / sc))
        ctx.save()
        ctx.translate(p.x, p.y)
        ctx.scale(sc, sc)
        // One stroke language with the tube (#6256 family): the glyphs burn at
        // rim weight with rim glow, then a white-hot core re-stroke — the 1981
        // colorizer burned enemy glyphs as bright as the lines they ride.
        // Hues stay untouched (the readability contract keeps them fixed).
        // Sizes ride the segment, not the pixel: a face near the rim is ~146px
        // wide, so a glyph that reads "one bright shape per segment" scales with
        // depth — small in the far mouth, full-face at the rim. Only the drawing
        // scales; hits live in (A, t) face/depth units (sim.js killLat/killTolT).
        if (e.type === 'flip') {
            // hinged to the shared radial edge: the hinge axis runs along the
            // edge line; the flap folds across it face-to-face as it crosses.
            const raw = wrapN(e.A)
            const edge = Math.round(raw) % n
            const side = raw >= Math.round(raw) ? 1 : -1
            const d = raw - Math.round(raw)
            const open = 1 - Math.cos(d * Math.PI) // 0 on the edge, 1 mid-face
            ctx.strokeStyle = '#ff5f5f'
            // #12720 bullet 3 — depth compensation, the #12717 beam-weight move
            // applied to the halo: at t < 0.45 the glyph is a few px wide, so the
            // deep band carries a hotter phosphor bloom (24 vs 16) to burn above
            // the scenery's dim far lines. Stroke counts and hues untouched.
            ctx.shadowColor = '#ff5f5f'; ctx.shadowBlur = band > 0 ? 16 : 24
            ctx.lineWidth = 3 * k
            const h0 = posAt(g, edge, Math.max(0.02, e.t - 0.065))
            const h1 = posAt(g, edge, Math.min(1, e.t + 0.065))
            // #12720 bullet 3 — the fold language begins at depth. The deep band
            // kinks the same single stroke toward the face (75% of the fold apex)
            // so the silhouette reads "hinged flap" at t < 0.45 instead of a dash
            // lying on the edge line; the full fold + white-hot core still arrive
            // at band 1, the midrib at band 2 (stroke counts 1/2/3 unchanged, so
            // the #298 depth-variant gates hold).
            const foldK = band > 0 ? 1 : 0.75
            ctx.beginPath(); ctx.moveTo(h0.x - p.x, h0.y - p.y)
            const ap = posAt(g, edge + side * 0.62 * open * foldK, e.t)
            ctx.lineTo(ap.x - p.x, ap.y - p.y); ctx.lineTo(h1.x - p.x, h1.y - p.y)
            ctx.stroke()
            if (band > 0) {
                ctx.shadowBlur = 0; ctx.strokeStyle = '#ffe2e2'; ctx.lineWidth = 1.4 * k
                ctx.stroke()
                ctx.strokeStyle = '#ff5f5f'; ctx.shadowColor = '#ff5f5f'; ctx.shadowBlur = 16; ctx.lineWidth = 3 * k
                if (band > 1) {
                    const mx = (h0.x + h1.x) / 2 - p.x
                    const my = (h0.y + h1.y) / 2 - p.y
                    ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(ap.x - p.x, ap.y - p.y); ctx.stroke()
                }
            }
        } else if (e.type === 'pulse') {
            const rr = 9 + e.stage * 4.5
            const pulse = 1 + 0.25 * Math.sin(tick * 0.25)
            ctx.strokeStyle = '#c77dff'
            ctx.shadowColor = '#c77dff'; ctx.shadowBlur = 16
            ctx.lineWidth = 3 * k
            ctx.beginPath()
            ctx.moveTo(0, -rr * pulse); ctx.lineTo(rr * pulse, 0); ctx.lineTo(0, rr * pulse); ctx.lineTo(-rr * pulse, 0)
            ctx.closePath(); ctx.stroke()
            if (band > 0) {
                ctx.shadowBlur = 0; ctx.strokeStyle = '#f0dcff'; ctx.lineWidth = 1.4 * k
                ctx.stroke()
                ctx.strokeStyle = '#c77dff'; ctx.shadowColor = '#c77dff'; ctx.shadowBlur = 16; ctx.lineWidth = 3 * k
                ctx.beginPath(); ctx.arc(0, 0, rr * 0.45, 0, Math.PI * 2); ctx.stroke()
                if (band > 1) {
                    const r2 = rr * 1.35 * pulse
                    ctx.beginPath(); ctx.moveTo(0, -r2); ctx.lineTo(0, r2); ctx.moveTo(-r2, 0); ctx.lineTo(r2, 0); ctx.stroke()
                }
            }
        } else {
            ctx.strokeStyle = e.diving ? '#ff6a3d' : '#7dff9a'
            ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 16
            ctx.lineWidth = 3 * k
            if (band > 0) { ctx.beginPath(); ctx.arc(0, 0, 9.5, 0, Math.PI * 2); ctx.stroke() }
            else { ctx.beginPath(); ctx.arc(0, 0, 3, 0, Math.PI * 2); ctx.stroke() }
            if (band > 0) {
                ctx.shadowBlur = 0; ctx.strokeStyle = '#e8fff0'; ctx.lineWidth = 1.4 * k
                ctx.stroke()
                ctx.strokeStyle = e.diving ? '#ff6a3d' : '#7dff9a'
                ctx.shadowColor = ctx.strokeStyle; ctx.shadowBlur = 16; ctx.lineWidth = 3 * k
                ctx.beginPath(); ctx.arc(0, 0, 2.6, 0, Math.PI * 2); ctx.stroke()
                if (band > 1) {
                    const oa = tick * 0.18
                    for (let k = 0; k < 3; k++) {
                        const a = oa + (k / 3) * Math.PI * 2
                        ctx.beginPath(); ctx.arc(Math.cos(a) * 14, Math.sin(a) * 14, 2.2, 0, Math.PI * 2); ctx.stroke()
                    }
                }
            }
        }
        ctx.restore()
    }
}

export function drawBullets(ctx, g) {
    for (const b of g.bullets) {
        // #12720 round 6 — the tracer read. At play exposure (1280x720 @1x) the
        // old 0.1-deep streak was a white dash: the tail alphas (0.55/0.28) and
        // the 2.2 head fell under the ring glow, so the fired lane showed
        // nothing. The streak now runs 0.22 deep with lifted tail alphas and a
        // thin wide-blur bloom pass under the whole streak — a burn down the
        // tube, the same light language as the rim. The bloom carries the read
        // with shadowBlur, never stroke width: the ART gate (#298) keeps normal
        // darts thin strokes (<3px) so super's double-wide rake stays singular.
        // Super's rake grows to 0.36 so it still out-runs the normal streak.
        const len = b.super ? 0.36 : 0.22
        ctx.save()
        ctx.strokeStyle = b.super ? '#fff2a0' : '#a0eaff'
        ctx.shadowColor = ctx.strokeStyle
        ctx.shadowBlur = b.super ? 14 : 12
        const pts = []
        for (let k = 0; k < 4; k++) pts.push(posAt(g, b.A, Math.min(1, b.t + len * (k / 3))))
        ctx.lineWidth = b.super ? 3 : 2.2
        ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[1].x, pts[1].y); ctx.stroke()
        if (!b.super) {
            // bloom pass: the streak's own glow along its full length, so the
            // trail separates from the spoke it rides even at mid-tube scale
            ctx.shadowBlur = 16
            ctx.globalAlpha = 0.35
            ctx.lineWidth = 2.6
            ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[3].x, pts[3].y); ctx.stroke()
            ctx.shadowBlur = 12
        }
        ctx.globalAlpha = 0.72
        ctx.beginPath(); ctx.moveTo(pts[1].x, pts[1].y); ctx.lineTo(pts[2].x, pts[2].y); ctx.stroke()
        ctx.globalAlpha = 0.45
        ctx.beginPath(); ctx.moveTo(pts[2].x, pts[2].y); ctx.lineTo(pts[3].x, pts[3].y); ctx.stroke()
        if (b.super) {
            ctx.globalAlpha = 0.4
            ctx.lineWidth = 5
            ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[1].x, pts[1].y); ctx.stroke()
        }
        // white-hot head core: the dart burns like the rim it was fired from
        ctx.globalAlpha = 0.9
        ctx.shadowBlur = 0; ctx.strokeStyle = '#ffffff'
        ctx.lineWidth = b.super ? 1.6 : 1.1
        ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y); ctx.lineTo(pts[1].x, pts[1].y); ctx.stroke()
        ctx.globalAlpha = 1
        ctx.restore()
    }
}

// super-bullet edge zap: the whole edge line flashes and decays on launch (~12 ticks)
export function drawZaps(ctx, g, zaps) {
    for (const z of zaps) {
        const k = z.life / 12
        ctx.save()
        ctx.strokeStyle = `rgba(255,242,160,${k})`
        ctx.shadowColor = '#fff2a0'
        ctx.shadowBlur = 14 * k
        ctx.lineWidth = 1.5 + 2.5 * k
        const p0 = posAt(g, z.A, 0.02)
        const p1 = posAt(g, z.A, 1)
        ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke()
        ctx.restore()
    }
}

// arrival alarm: the rim segment where the imminent enemy will land, hot red
export function drawRimWarn(ctx, g, A, tick) {
    if (A < 0) return
    ctx.save()
    ctx.strokeStyle = '#ff4040'
    ctx.shadowColor = '#ff4040'
    ctx.shadowBlur = 12
    ctx.lineWidth = 3.5
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(tick * 0.5)
    ctx.beginPath()
    for (let k = 0; k <= 8; k++) {
        const p = posAt(g, A + (k / 8 - 0.5) * 0.6, 1)
        if (k === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y)
    }
    ctx.stroke()
    ctx.restore()
    ctx.globalAlpha = 1
}
