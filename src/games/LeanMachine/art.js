// LEAN MACHINE — the look (#7424, slice 1). RETRO bar (docs/ART.md): a
// 1985-arcade pseudo-3D ribbon road in our own palette — dusk violet sky,
// a banded low sun, magenta rumble, cyan lane light — and a banked rider
// silhouette we drew ourselves. Everything is generated in code; no assets,
// nothing borrowed from the original's sprites.

import { W, H, SEG_LEN, SEGS, LOOP, MAX_SPEED, WIPE_TICKS } from './sim.js'

const CAM_H = 1000 // camera height above the tarmac, world units
const CAM_DEPTH = 0.84 // 1/tan(fov/2), fov 100°
const ROAD_W = 2000 // road HALF-width, world units
const DRAW = 60 // segments drawn ahead
const CAR_HW = 240 // car half-width, world units

// palette — one coherent dusk run: violet darks, magenta heat, cyan light
const SKY_TOP = '#0d0517'
const SKY_LOW = '#2a0f3d'
const GROUND_A = '#241436'
const GROUND_B = '#2b1a42'
const ROAD_A = '#1c1c24'
const ROAD_B = '#232330'
const RUMBLE_A = '#ff3b6b'
const RUMBLE_B = '#e8e2d2'
const LANE = 'rgba(142,246,255,0.55)'
const INK = '#f5f0e6'
const CYAN = '#8ef6ff'
const MAGENTA = '#ff3b6b'
const CAR_COLORS = ['#ffb03a', '#ff3b6b', '#9d7bff']

// render-only lag for the trailing scarf (#11879): chases the lean slowly and
// settles after it ends — never part of the sim state, purely a draw memory
let scarfLag = 0

// stars are decoration — fixed positions, never part of the sim state
function starField() {
    let a = 0x51ed270b
    const rnd = () => {
        a |= 0; a = (a + 0x6D2B79F5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
    const stars = []
    for (let i = 0; i < 46; i++) {
        stars.push({ x: rnd() * W, y: rnd() * (H / 2 - 40), r: rnd() < 0.8 ? 1 : 2, ph: rnd() * 6.28 })
    }
    return stars
}
const STARS = starField()

// stage names — ours, one per hop (the card announces the stage being ridden)
const STAGE_NAMES = ['THE DUSK RIBBON', 'THE WEAVE THICKENS', 'NIGHT ON THE RIBBON', 'THE LONG DARK']

function text(ctx, msg, x, y, size, col, align = 'center') {
    ctx.font = `bold ${size}px ui-monospace, Menlo, monospace`
    ctx.textAlign = align
    ctx.textBaseline = 'middle'
    ctx.lineWidth = Math.max(2, size / 6)
    ctx.strokeStyle = 'rgba(8,4,16,0.9)'
    ctx.strokeText(msg, x, y)
    ctx.fillStyle = col
    ctx.fillText(msg, x, y)
}

// The jump-crest read (#7486, hills and crests): a near→far scan in the same
// projection as paintWorld's strip — a band whose far edge projects at or
// below the strongest drawn edge so far (maxy), or below its own near edge,
// is behind the hill and stays hidden. maxy moves only on DRAWN bands, so
// the valley beyond a crest stays hidden until the far side climbs back above
// the crest line — the road disappears over the top, exactly like the
// original's crests read. Bands 0-3 on flat ground project below the canvas
// and are "hidden" by the same rule (they were never visible anyway).
export function crestScan(elev, base, frac, camY) {
    const hidden = new Uint8Array(DRAW)
    let maxy = H
    for (let n = 0; n < DRAW; n++) {
        const zN = Math.max(30, n * SEG_LEN - frac)
        const zF = Math.max(30, (n + 1) * SEG_LEN - frac)
        const yN = H / 2 + (CAM_DEPTH / zN) * (camY - elev[(base + n) % SEGS]) * (H / 2)
        const yF = H / 2 + (CAM_DEPTH / zF) * (camY - elev[(base + n + 1) % SEGS]) * (H / 2)
        if (yF >= maxy || yF >= yN) hidden[n] = 1
        else maxy = yF
    }
    return hidden
}

export function paintWorld(ctx, s, tick) {
    // ---- sky ----------------------------------------------------------------
    const sky = ctx.createLinearGradient(0, 0, 0, H / 2)
    sky.addColorStop(0, SKY_TOP)
    sky.addColorStop(1, SKY_LOW)
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, W, H / 2 + 1)
    for (const st of STARS) {
        ctx.globalAlpha = 0.35 + 0.3 * Math.sin(tick * 0.03 + st.ph)
        ctx.fillStyle = INK
        ctx.fillRect(st.x, st.y, st.r, st.r)
    }
    ctx.globalAlpha = 1
    // the banded low sun — our own synth idiom, cut with sky-dark stripes
    const sunY = H / 2 - 30
    const sg = ctx.createLinearGradient(0, sunY - 46, 0, sunY + 46)
    sg.addColorStop(0, '#ffb03a')
    sg.addColorStop(1, '#ff3b6b')
    ctx.save()
    ctx.beginPath()
    ctx.arc(W / 2, sunY, 46, 0, Math.PI * 2)
    ctx.clip()
    ctx.fillStyle = sg
    ctx.fillRect(W / 2 - 46, sunY - 46, 92, 92)
    ctx.fillStyle = SKY_LOW
    for (let i = 0; i < 4; i++) ctx.fillRect(W / 2 - 46, sunY + 4 + i * 11, 92, 3 + i)
    ctx.restore()
    // horizon glow
    const glow = ctx.createLinearGradient(0, H / 2 - 26, 0, H / 2)
    glow.addColorStop(0, 'rgba(255,59,107,0)')
    glow.addColorStop(1, 'rgba(255,59,107,0.4)')
    ctx.fillStyle = glow
    ctx.fillRect(0, H / 2 - 26, W, 26)

    // ---- project the road strip ----------------------------------------------
    const base = Math.floor(s.pos / SEG_LEN) % SEGS
    const frac = s.pos % SEG_LEN
    const camX = s.x * ROAD_W
    // the camera rides the road's height (#7486 hills): camY is the elevation
    // under the camera plus CAM_H — the same projection as crestScan below,
    // the two must agree
    const e0 = s.elev[base]
    const camY = e0 + (s.elev[(base + 1) % SEGS] - e0) * (frac / SEG_LEN) + CAM_H
    const sxN = new Float64Array(DRAW + 1), syN = new Float64Array(DRAW + 1), swN = new Float64Array(DRAW + 1)
    const offN = new Float64Array(DRAW + 1), offF = new Float64Array(DRAW + 1)
    let accX = 0, accDX = -(s.curve[base] * (frac / SEG_LEN))
    for (let n = 0; n <= DRAW; n++) {
        const z = Math.max(30, n * SEG_LEN - frac)
        const scale = CAM_DEPTH / z
        offN[n] = accX
        offF[n] = accX + accDX
        sxN[n] = W / 2 + scale * (accX - camX) * (W / 2)
        syN[n] = H / 2 + scale * (camY - s.elev[(base + n) % SEGS]) * (H / 2)
        swN[n] = scale * ROAD_W * (W / 2)
        accX += accDX
        accDX += s.curve[(base + n) % SEGS]
    }
    // the jump-crest read (#7486): bands the hills hide stay unpainted — and
    // their traffic and gates stay hidden with them
    const hidden = crestScan(s.elev, base, frac, camY)

    // ---- bucket the traffic by segment ----------------------------------------
    const buckets = new Map()
    for (const car of s.cars) {
        const rel = ((car.dist - s.pos) % LOOP + LOOP) % LOOP
        if (rel > LOOP / 2) continue // behind us
        const n = Math.floor((rel + frac) / SEG_LEN)
        if (n < 0 || n >= DRAW) continue
        if (!buckets.has(n)) buckets.set(n, [])
        buckets.get(n).push({ car, rel })
    }
    // the next gate ahead, if it is in view
    let gate = null
    for (const g of [300, 650, 1000]) {
        const rel = ((g * SEG_LEN - s.pos) % LOOP + LOOP) % LOOP
        if (rel < DRAW * SEG_LEN) { gate = { rel, n: Math.floor((rel + frac) / SEG_LEN) }; break }
    }

    // ---- paint far → near ------------------------------------------------------
    for (let n = DRAW - 1; n >= 0; n--) {
        if (hidden[n]) continue // behind the hill — unpainted (#7486)
        const y1 = syN[n], y2 = syN[n + 1]
        const hgt = y1 - y2 + 1
        const parity = Math.floor((base + n) / 3) % 2
        // ground band
        ctx.fillStyle = parity ? GROUND_A : GROUND_B
        ctx.fillRect(0, y2, W, hgt)
        // rumble strips
        ctx.fillStyle = parity ? RUMBLE_A : RUMBLE_B
        ctx.beginPath()
        ctx.moveTo(sxN[n] - swN[n] * 1.16, y1); ctx.lineTo(sxN[n] - swN[n], y1)
        ctx.lineTo(sxN[n + 1] - swN[n + 1], y2); ctx.lineTo(sxN[n + 1] - swN[n + 1] * 1.16, y2)
        ctx.closePath(); ctx.fill()
        ctx.beginPath()
        ctx.moveTo(sxN[n] + swN[n] * 1.16, y1); ctx.lineTo(sxN[n] + swN[n], y1)
        ctx.lineTo(sxN[n + 1] + swN[n + 1], y2); ctx.lineTo(sxN[n + 1] + swN[n + 1] * 1.16, y2)
        ctx.closePath(); ctx.fill()
        // tarmac
        ctx.fillStyle = parity ? ROAD_A : ROAD_B
        ctx.beginPath()
        ctx.moveTo(sxN[n] - swN[n], y1); ctx.lineTo(sxN[n] + swN[n], y1)
        ctx.lineTo(sxN[n + 1] + swN[n + 1], y2); ctx.lineTo(sxN[n + 1] - swN[n + 1], y2)
        ctx.closePath(); ctx.fill()
        // lane light: two dashed cyan lines
        if ((base + n) % 8 < 4) {
            ctx.fillStyle = LANE
            for (const side of [-0.5, 0.5]) {
                ctx.beginPath()
                ctx.moveTo(sxN[n] + swN[n] * side - swN[n] * 0.015, y1)
                ctx.lineTo(sxN[n] + swN[n] * side + swN[n] * 0.015, y1)
                ctx.lineTo(sxN[n + 1] + swN[n + 1] * side + swN[n + 1] * 0.012, y2)
                ctx.lineTo(sxN[n + 1] + swN[n + 1] * side - swN[n + 1] * 0.012, y2)
                ctx.closePath(); ctx.fill()
            }
        }
        // fog into the dusk
        const fog = Math.pow(n / DRAW, 2) * 0.75
        if (fog > 0.02) {
            ctx.fillStyle = `rgba(30,12,50,${fog})`
            ctx.fillRect(0, y2, W, hgt)
        }
        // the gate: pylons + banner across the road
        if (gate && gate.n === n) {
            const z = Math.max(30, gate.rel)
            const scale = CAM_DEPTH / z
            const midX = sxN[n] + (swN[n] / ROAD_W) * ((offF[n] + offN[n]) / 2 - (offN[n] + offF[n]) / 2) // centre of this band
            const cx = W / 2 + scale * (((offN[n] + offF[n]) / 2) - camX) * (W / 2)
            const ph = scale * 1500 * (H / 2) // pylon height
            const pw = Math.max(2, scale * 130 * (W / 2))
            const glowPulse = 0.7 + 0.3 * Math.sin(tick * 0.15)
            ctx.globalAlpha = Math.min(1, glowPulse + 0.3)
            ctx.fillStyle = CYAN
            ctx.fillRect(cx - swN[n] * 1.08 - pw / 2, syN[n] - ph, pw, ph)
            ctx.fillRect(cx + swN[n] * 1.08 - pw / 2, syN[n] - ph, pw, ph)
            ctx.fillStyle = MAGENTA
            ctx.fillRect(cx - swN[n] * 1.12, syN[n] - ph - pw * 1.6, swN[n] * 2.24, pw * 1.6)
            ctx.fillStyle = INK
            for (let cxi = 0; cxi < 6; cxi++) {
                ctx.fillRect(cx - swN[n] + (cxi + 0.25) * (swN[n] * 2) / 6, syN[n] - ph - pw * 1.35, swN[n] * 2 / 12, pw * 0.9)
            }
            ctx.globalAlpha = 1
            void midX
        }
        // traffic on this band
        const list = buckets.get(n)
        if (list) {
            for (const { car, rel } of list) {
                const z = Math.max(30, rel)
                const scale = CAM_DEPTH / z
                const t = (rel + frac) / SEG_LEN - n // 0..1 across the band
                const off = offN[n] + (offF[n] - offN[n]) * t
                const cx = W / 2 + scale * (off + car.x * ROAD_W - camX) * (W / 2)
                // the car rides the hill's height (#7486): its band's own grade
                const hN = s.elev[(base + n) % SEGS]
                const hF = s.elev[(base + n + 1) % SEGS]
                const cy = H / 2 + scale * (camY - (hN + (hF - hN) * t)) * (H / 2)
                const cw = scale * CAR_HW * (W / 2)
                const ch = cw * 0.78
                if (cw < 1.5) continue
                // shadow
                ctx.fillStyle = 'rgba(0,0,0,0.4)'
                ctx.beginPath()
                ctx.ellipse(cx, cy, cw * 1.1, Math.max(1, ch * 0.16), 0, 0, Math.PI * 2)
                ctx.fill()
                // body wedge — our own boxy tourer silhouette
                ctx.fillStyle = CAR_COLORS[car.kind]
                ctx.beginPath()
                ctx.moveTo(cx - cw, cy)
                ctx.lineTo(cx - cw * 0.86, cy - ch * 0.55)
                ctx.lineTo(cx + cw * 0.86, cy - ch * 0.55)
                ctx.lineTo(cx + cw, cy)
                ctx.closePath(); ctx.fill()
                // cabin
                ctx.fillStyle = '#141021'
                ctx.fillRect(cx - cw * 0.62, cy - ch * 0.95, cw * 1.24, ch * 0.42)
                // tail lights — or, riding the wrong way AT us, head lights
                // (#7486: the same boxy tourer, facing the other way)
                if (car.oncoming) {
                    ctx.fillStyle = '#ffe9a8'
                    const hl = Math.max(1.5, cw * 0.22)
                    ctx.fillRect(cx - cw * 0.92, cy - ch * 0.42, hl, hl * 0.6)
                    ctx.fillRect(cx + cw * 0.92 - hl, cy - ch * 0.42, hl, hl * 0.6)
                    if (cw > 8) {
                        ctx.globalAlpha = 0.3
                        ctx.fillStyle = '#ffe9a8'
                        ctx.fillRect(cx - cw * 1.05, cy - ch * 0.5, hl * 1.6, ch * 0.2)
                        ctx.fillRect(cx + cw * 0.65, cy - ch * 0.5, hl * 1.6, ch * 0.2)
                        ctx.globalAlpha = 1
                    }
                } else {
                    ctx.fillStyle = '#ff2233'
                    const tl = Math.max(1.5, cw * 0.22)
                    ctx.fillRect(cx - cw * 0.92, cy - ch * 0.42, tl, tl * 0.6)
                    ctx.fillRect(cx + cw * 0.92 - tl, cy - ch * 0.42, tl, tl * 0.6)
                    if (cw > 8) {
                        ctx.globalAlpha = 0.35
                        ctx.fillStyle = '#ff2233'
                        ctx.fillRect(cx - cw * 1.05, cy - ch * 0.5, tl * 1.6, ch * 0.2)
                        ctx.fillRect(cx + cw * 0.65, cy - ch * 0.5, tl * 1.6, ch * 0.2)
                        ctx.globalAlpha = 1
                    }
                }
            }
        }
    }

    // ---- the rider (seen from behind, banking with the lean) ------------------
    // the compression in the dips (#7486): the grade a few segments ahead —
    // the road dropping away loads the suspension, and the rider compresses
    // with it, more at speed
    const grip = s.speed / MAX_SPEED
    const e3 = s.elev[(base + 3) % SEGS]
    const squat = Math.max(0, Math.min(1, (e0 - e3) / 300)) * (0.4 + 0.6 * grip)
    drawBike(ctx, s, tick, squat)
}

function drawBike(ctx, s, tick, squat = 0) {
    const grip = s.speed / MAX_SPEED
    // the wipeout (#7486 gap 2): tb = 1 is mid-tumble, it eases to 0 over the
    // last WIPE_TICKS/4 ticks — the recovery beat where the bars come back.
    const tb = s.wipe > 0 ? Math.min(1, s.wipe / (WIPE_TICKS / 4)) : 0
    const wob = Math.sin(tick * 0.5) * 0.55 * tb // the tumble wobble
    const bx = W / 2 + s.lean * 16 + Math.sin(tick * 0.34) * 13 * tb // slide
    const by = H - 54 + Math.sin(tick * 0.4) * grip * 1.5 // engine shimmer, juice only
        - Math.abs(Math.sin(tick * 0.62)) * 7 * tb // the hop out of the contact
        + squat * 3 // the dip loads the suspension (#7486)
    const flicker = s.invuln > 0 && (s.tick % 8) < 4
    ctx.save()
    ctx.translate(bx, by)
    ctx.rotate(s.lean * 0.38 * (1 - tb) + wob)
    ctx.scale(1, 1 - squat * 0.06) // compressed in the dip — the body loads down
    if (flicker) ctx.globalAlpha = 0.35
    // wipeout sparks — magenta scrape off the tarmac while the bike is down
    if (tb > 0.25) {
        ctx.lineWidth = 2
        for (let i = 0; i < 6; i++) {
            const a = (tick * 0.21 + i * 1.047) % (Math.PI * 2)
            const r = 20 + ((tick * 3 + i * 17) % 26)
            ctx.strokeStyle = i % 2 ? 'rgba(255,59,107,0.7)' : 'rgba(142,246,255,0.55)'
            ctx.beginPath()
            ctx.moveTo(Math.cos(a) * r, 14 + Math.sin(a) * r * 0.35)
            ctx.lineTo(Math.cos(a) * (r + 9), 14 + Math.sin(a) * (r + 9) * 0.35)
            ctx.stroke()
        }
    }
    // speed streaks
    if (grip > 0.72) {
        ctx.strokeStyle = 'rgba(142,246,255,0.3)'
        ctx.lineWidth = 2
        for (let i = 0; i < 5; i++) {
            const sy = -30 + ((tick * 13 + i * 41) % 60)
            const len = 14 + grip * 20
            const sx = 26 + ((tick * 7 + i * 53) % 40)
            ctx.beginPath(); ctx.moveTo(-sx - len, sy); ctx.lineTo(-sx, sy); ctx.stroke()
            ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(sx + len, sy); ctx.stroke()
        }
    }
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)'
    ctx.beginPath()
    ctx.ellipse(0, 18, 26, 6, 0, 0, Math.PI * 2)
    ctx.fill()
    // rear wheel
    ctx.fillStyle = '#0e0e14'
    ctx.beginPath()
    ctx.ellipse(0, 12, 9, 12, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.strokeStyle = CYAN
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.ellipse(0, 12, 9, 12, 0, Math.PI * 0.15, Math.PI * 0.85)
    ctx.stroke()
    // exhausts
    ctx.fillStyle = '#3a3a4c'
    ctx.fillRect(-16, 6, 6, 10)
    ctx.fillRect(10, 6, 6, 10)
    // handlebars + grips (they swing with the lean)
    const hx = s.lean * 5
    ctx.strokeStyle = '#26263a'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(-17 + hx, -14)
    ctx.lineTo(17 + hx, -14)
    ctx.stroke()
    ctx.fillStyle = CYAN
    ctx.fillRect(-20 + hx, -17, 5, 6)
    ctx.fillRect(15 + hx, -17, 5, 6)
    // rider pose frames (#7486 gap 4, ART.md bar 2): three tuck frames
    // quantized like the original's sprite swaps — upright, half-tuck,
    // full-tuck — plus an asymmetric load frame under hard lean: inside
    // shoulder drops, inside arm loads the grip, inside knee pins out.
    // The legs flank the exhausts so the knee frames actually read.
    const pose = [
        { top: -24, half: 9, helm: -31, elbow: 0, kneeX: 0, kneeY: 7 }, // upright
        { top: -21, half: 8, helm: -28, elbow: 2.5, kneeX: -1.5, kneeY: 6 }, // half-tuck
        { top: -18, half: 7, helm: -25, elbow: -1.5, kneeX: -3, kneeY: 5 }, // full tuck
    ][grip > 0.86 ? 2 : grip > 0.6 ? 1 : 0]
    const load = Math.min(1, Math.max(0, (Math.abs(s.lean) - 0.45) / 0.55)) * (1 - tb)
    const side = s.lean >= 0 ? 1 : -1 // the inside of the lean
    // rider: jacket, leaning further with the bike — mid-wipeout the body is
    // thrown off the seat and the arms flail for the bars that aren't there
    const sh = s.lean * 7 * (1 - tb) + Math.sin(tick * 0.55) * 5 * tb
    const flail = Math.sin(tick * 0.7) * 7 * tb
    // legs (behind the jacket): hip → knee → boot; the knee pads are the
    // landmark the frames turn on
    ctx.strokeStyle = '#181828'
    ctx.lineWidth = 5
    for (const sgn of [-1, 1]) {
        const pin = sgn === side ? load : -load * 0.5
        const kx = sgn * (8 + pose.kneeX) + sgn * pin * 4
        const ky = pose.kneeY + (sgn === side ? load * 2.5 : 0)
        ctx.beginPath()
        ctx.moveTo(sgn * 7, 1)
        ctx.lineTo(kx, ky)
        ctx.lineTo(sgn * 9, 12)
        ctx.stroke()
        ctx.fillStyle = CYAN
        ctx.fillRect(kx - 1, ky - 1, 2, 2) // knee pad
    }
    // jacket — narrower and lower as the tuck deepens, compressed under load
    ctx.fillStyle = '#181828'
    ctx.beginPath()
    ctx.moveTo(-11, 2)
    ctx.lineTo(-pose.half + sh, pose.top - 4 * tb + load * 1.5)
    ctx.lineTo(pose.half + sh, pose.top - 4 * tb + load * 1.5)
    ctx.lineTo(11, 2)
    ctx.closePath(); ctx.fill()
    // rim light (#11879): the tarmac is the same value as the jacket — a thin
    // cyan edge keeps the rider's silhouette off the road it stands on
    ctx.strokeStyle = 'rgba(142,246,255,0.5)'
    ctx.lineWidth = 1
    ctx.stroke()
    // spine stripe
    ctx.strokeStyle = CYAN
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(sh * 0.6, pose.top + 2)
    ctx.lineTo(0, 0)
    ctx.stroke()
    // arms to the bars in two segments — elbow flares with the tuck frame,
    // loads on the inside grip under hard lean (or reaches mid-tumble)
    ctx.strokeStyle = '#181828'
    ctx.lineWidth = 5
    for (const sgn of [-1, 1]) {
        const sx = sgn * 8 + sh
        const sy = pose.top + 4 - 4 * tb + load * 1.5
        const ex = sgn * (12 + pose.elbow + (sgn === side ? -load * 2 : load * 3))
        const hxy = -15 - 16 * tb - sgn * flail
        const ey = (sy + hxy) / 2 + 1 + (sgn === side ? load * 2 : 0)
        ctx.beginPath()
        ctx.moveTo(sx, sy)
        ctx.lineTo(ex, ey)
        ctx.lineTo(sgn * 16 + hx, hxy)
        ctx.stroke()
        ctx.fillStyle = CYAN
        ctx.fillRect(ex - 1, ey - 1, 2, 2) // elbow mark — the load frame's landmark
    }
    // trailing scarf (#11879, ART.md Rule 2's trail clause): magenta heat
    // against the violet dusk. It swings to the outside of the lean, lifts and
    // flutters with speed, hangs when the speed drops, flails mid-wipeout —
    // and scarfLag settles it back after the lean ends.
    scarfLag += (s.lean - scarfLag) * 0.07
    const sax = sh * 0.9, say = pose.top + 3
    const swing = -scarfLag * 3.6
    const lift = 0.6 + grip * 2.4
    let spx = sax, spy = say
    for (let i = 1; i <= 6; i++) {
        const flut = Math.sin(tick * 0.42 + i * 0.85) * (0.6 + grip * 1.8 + tb * 3) * i * 0.3
        const nx = spx + swing + flut
        const ny = spy + (3.4 - lift) + Math.cos(tick * 0.5 + i * 1.1) * grip * 1.3 + grip * 0.5
        ctx.lineCap = 'round'
        ctx.strokeStyle = 'rgba(13,5,23,0.85)'
        ctx.lineWidth = 6.5 - i * 0.8
        ctx.beginPath(); ctx.moveTo(spx, spy); ctx.lineTo(nx, ny); ctx.stroke()
        ctx.strokeStyle = MAGENTA
        ctx.lineWidth = 4.5 - i * 0.6
        ctx.beginPath(); ctx.moveTo(spx, spy); ctx.lineTo(nx, ny); ctx.stroke()
        spx = nx; spy = ny
    }
    ctx.fillStyle = INK
    ctx.fillRect(spx - 1.5, spy - 1.5, 3, 3) // the tail tip
    // helmet — drops with the tuck, tips toward the inside under load
    const hxm = sh * 1.2 + side * load * 2
    const hym = pose.helm - 3 * tb + load * 1.5
    ctx.fillStyle = INK
    ctx.beginPath()
    ctx.arc(hxm, hym, 8, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = MAGENTA
    ctx.fillRect(hxm - 2, hym - 8, 4, 8) // the stripe on the back of the helmet
    ctx.restore()
    ctx.globalAlpha = 1
}

export function paintHud(ctx, s) {
    // corner clearance (#2899): no meaningful ink in the top corners —
    // the clock sits top-centre, the instruments live at the bottom.
    const low = s.timeLeft < 10
    const pulse = low && (s.tick % 30) < 15
    text(ctx, `TIME ${Math.ceil(s.timeLeft)}`, W / 2, 34, 26, pulse ? MAGENTA : INK)
    // speed bar, bottom-left
    const grip = s.speed / MAX_SPEED
    const bx = 24, by = H - 30, bw = 150, bh = 12
    ctx.fillStyle = 'rgba(8,4,16,0.7)'
    ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4)
    const sg = ctx.createLinearGradient(bx, 0, bx + bw, 0)
    sg.addColorStop(0, CYAN)
    sg.addColorStop(1, MAGENTA)
    ctx.fillStyle = sg
    ctx.fillRect(bx, by, bw * grip, bh)
    // notch ticks at the gear-band edges (25/50/75%) — the chime's landmarks
    ctx.lineWidth = 1
    ctx.strokeStyle = 'rgba(245,240,230,0.55)'
    for (const f of [0.25, 0.5, 0.75]) {
        const nx = Math.round(bx + bw * f)
        ctx.beginPath()
        ctx.moveTo(nx + 0.5, by - 3)
        ctx.lineTo(nx + 0.5, by + bh + 3)
        ctx.stroke()
    }
    ctx.strokeStyle = 'rgba(245,240,230,0.5)'
    ctx.lineWidth = 1
    ctx.strokeRect(bx - 2.5, by - 2.5, bw + 5, bh + 5)
    text(ctx, 'SPD', bx, by - 12, 12, INK, 'left')
    text(ctx, String(Math.round(s.speed / 20)).padStart(3, '0'), bx + bw + 12, by + bh / 2, 16, INK, 'left')
    // score + gates + stage, bottom-right
    text(ctx, `STAGE ${s.stage}`, W - 24, H - 42, 12, MAGENTA, 'right')
    text(ctx, String(s.score).padStart(7, '0'), W - 24, H - 26, 18, INK, 'right')
    text(ctx, `GATE ${s.checks}`, W - 24, H - 10, 12, CYAN, 'right')
    // checkpoint flash
    if (s.gateFlash > 0) {
        ctx.globalAlpha = Math.min(1, s.gateFlash / 24)
        text(ctx, `CHECKPOINT  +${12}s`, W / 2, 92, 24, CYAN)
        ctx.globalAlpha = 1
    }
    // the stage card — the hop announces itself
    if (s.stageFlash > 0) {
        ctx.globalAlpha = Math.min(1, s.stageFlash / 30)
        text(ctx, `STAGE ${s.stage}`, W / 2, 122, 30, MAGENTA)
        text(ctx, STAGE_NAMES[s.stage - 1] || 'THE ROAD AHEAD', W / 2, 150, 15, CYAN)
        ctx.globalAlpha = 1
    }
    // the wipeout callout — the tumble announces itself, then the recovery
    if (s.wipe > 0) {
        ctx.globalAlpha = 0.65 + 0.35 * Math.sin(s.tick * 0.5)
        text(ctx, 'WIPEOUT!', W / 2, 64, 24, MAGENTA)
        ctx.globalAlpha = 1
    }
    // off-road warning
    if (Math.abs(s.x) > 1.05 && s.phase === 'play') {
        ctx.globalAlpha = 0.6 + 0.4 * Math.sin(s.tick * 0.3)
        text(ctx, 'OFF ROAD', W / 2, 64, 16, MAGENTA)
        ctx.globalAlpha = 1
    }
}