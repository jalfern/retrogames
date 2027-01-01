// BIG LOOP art — everything drawn in code at 320x224, the RETRO bar (ART.md).
// The look page (README, #7548 rule 1) owns this file: NO poster sun, NO
// floor grid — those belong to LEAN MACHINE's backdrop. BIG LOOP is a
// megastructure: banded skies with high haze, THE RING (the loop's mouth,
// trussed and lit, growing as you ride toward it), the track RIBBON suspended
// over the void with ties rushing at the camera, chunky scaled sprites with
// 2–4 frame animation, and THE LONG drawn as a serpent whose body is
// literally a train of loops. The camera roll of the big loop rotates the
// whole world layer around screen center; the rider and HUD stay fixed, like
// the cabinet's overlay.

import { VIEW_W as W, VIEW_H as H, HORIZON_Y, FOCAL, CAM_HEIGHT, ZONES, SPREAD_TICKS, FIRE_EVERY, BURST_TICKS, BURST_SHAKE_DECAY, bossHead, bossSegment } from './sim.js'

// One palette per ring — slice 1 ships RING ONE; the engine already carries
// the others so zone hops are data, not new code.
export const PALETTES = [
    { // RING ONE — dusk over the rush
        sky: ['#12082e', '#2a0f4e', '#571b6e', '#8e2f66', '#c74b50', '#e8864d'],
        sun: '#ffb347', sunSlit: '#c74b50',
        grid: '#39e6ff', gridGlow: '#0e5f78',
        ground: ['#1b0b33', '#0c0518'],
        accent: '#ffe066',
    },
    { // RING TWO — night run
        sky: ['#020212', '#060627', '#0a0d3d', '#101654', '#16206b', '#1d2a82'],
        sun: '#dfe8ff', sunSlit: '#101654',
        grid: '#54ff9f', gridGlow: '#146b3c',
        ground: ['#04120c', '#020806'],
        accent: '#9dffce',
    },
    { // RING THREE — the fire dawn
        sky: ['#1a0303', '#3d0808', '#6b1010', '#9c2410', '#c85a14', '#f2930f'],
        sun: '#fff3b0', sunSlit: '#9c2410',
        grid: '#ffd166', gridGlow: '#7a4a12',
        ground: ['#210a04', '#0d0402'],
        accent: '#ff9e4d',
    },
]

// --- the ribbon's law (#12363) ------------------------------------------------
// THE RIBBON is the surface DART rides on, so it spans the whole strafe field
// and then some: the rider is drawn in SCREEN space (RIDER_PX per world unit
// over the frame centre) while the ribbon is projected in world space with the
// camera following CAM_X_FOLLOW of the strafe — at a committed strafe the two
// diverge, and a ribbon only as wide as X_LIMIT would leave the bike over the
// void beside the track. bigloopcheck re-derives the half-width the law needs
// from the sim's own constants and pins that the drawn ribbon carries the
// rider at every (x, y) of the field.
export const RIBBON_HW = 14.5    // ribbon half-width, world units
export const CAM_X_FOLLOW = 0.6  // lateral camera follow (camOf + haze parallax)
export const RIDER_PX = { x: 5.2, y: 4.5, base: 36 } // DART's screen-space mapping

// --- projection ------------------------------------------------------------

function proj(wx, wy, depth, cam) {
    const s = FOCAL / Math.max(depth, 0.6)
    return { x: W / 2 + (wx - cam.x) * s, y: HORIZON_Y + (cam.y - wy) * s, s }
}

function camOf(st) {
    const pathY = st.loopT >= 0 ? (1 - Math.cos(st.loopT * Math.PI * 2)) * 9 : 0
    return { x: st.x * CAM_X_FOLLOW, y: pathY + CAM_HEIGHT + (st.y - 3) * 0.3 }
}

// --- sky, sun, ground ------------------------------------------------------

export function drawSky(ctx, pal, st, t) {
    const bands = pal.sky
    // Bands tile the visible sky: the darkest (zenith) at the top edge down to
    // the brightest (horizon) landing on HORIZON_Y — palette data and frame
    // must agree (#7682 gap 1: the old -H offset parked every band above the
    // screen, so captures showed bare canvas with stray haze). The zenith band
    // alone extends far above the top edge so the loop roll never exposes void.
    const bh = HORIZON_Y / bands.length
    for (let i = 0; i < bands.length; i++) {
        ctx.fillStyle = bands[i]
        const top = i === 0 ? -H - 80 : i * bh
        ctx.fillRect(-W, top, W * 3, (i === 0 ? H + 80 : 0) + bh + 1)
    }
    // stars in the night rings
    if (st.zoneIdx > 0) {
        ctx.fillStyle = '#ffffff'
        for (let i = 0; i < 40; i++) {
            const sx = (Math.sin(i * 91.7) * 0.5 + 0.5) * W
            const sy = (Math.sin(i * 53.3) * 0.5 + 0.5) * HORIZON_Y * 0.8
            const tw = Math.sin(t * 0.05 + i) > 0.2 ? 2 : 1
            ctx.globalAlpha = 0.4 + 0.6 * ((i * 37) % 10) / 10
            ctx.fillRect(sx, sy, tw, tw)
        }
        ctx.globalAlpha = 1
    }
    // high haze streaks — the sky's focal point is THE RING ahead (#7548:
    // no poster sun; the slit sun + neon grid is LEAN MACHINE's backdrop)
    ctx.fillStyle = bands[bands.length - 1]
    for (let i = 0; i < 4; i++) {
        const yy = 16 + i * 16 + Math.sin(t * 0.01 + i * 2.1) * 2
        const hw = 80 + ((i * 53) % 70)
        const xx = ((i * 97 + t * 0.05 * (1 + i * 0.35)) % (W + 140)) - 70 - cam0x(st) * 0.6
        ctx.globalAlpha = 0.14 + (i % 2) * 0.05
        ctx.fillRect(xx, yy, hw, 2 + (i % 2))
    }
    ctx.globalAlpha = 1
}

function cam0x(st) { return st.x * CAM_X_FOLLOW }

function drawGround(ctx, pal, st, cam) {
    // ground body below the horizon
    const g = ctx.createLinearGradient(0, HORIZON_Y, 0, H)
    g.addColorStop(0, pal.ground[0]); g.addColorStop(1, pal.ground[1])
    ctx.fillStyle = g
    ctx.fillRect(-W, HORIZON_Y, W * 3, H * 2)
    // horizon glow line — the ring's light spilling on the horizon, not a
    // second neon rule. The old hard full-width line was the frame's longest,
    // sharpest source and out-shouted the namesake ring (look page: the ring's
    // rim and chasing lights are the only neon in the frame; "banded sky with
    // high haze"). Now a radial spill centred on the ribbon's vanishing point
    // (x = W/2 — proj() sends every depth there): tight cyan-white core
    // fading to nothing at the frame edges, under the ribbon's edge lights.
    const spill = ctx.createRadialGradient(W / 2, HORIZON_Y, 0, W / 2, HORIZON_Y, W * 0.52)
    spill.addColorStop(0, pal.grid)
    spill.addColorStop(0.18, pal.gridGlow)
    spill.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.globalAlpha = 0.5
    ctx.fillStyle = spill
    ctx.fillRect(-W, HORIZON_Y - 26, W * 3, 52)
    ctx.globalAlpha = 1

    // THE RIBBON — the rail itself: a track suspended over the void, ties
    // rushing at the camera. No floor grid: this game rides a line, not a
    // plane (#7548 rule 3 — the grid belonged to the shared synthwave look).
    const HW = RIBBON_HW // ribbon half-width, world units — the field, and then some (#12363)
    const dNear = 2.2, dFar = 240
    const nL = proj(-HW, 0, dNear, cam), fL = proj(-HW, 0, dFar, cam)
    const fR = proj(HW, 0, dFar, cam), nR = proj(HW, 0, dNear, cam)
    ctx.beginPath()
    ctx.moveTo(nL.x, nL.y); ctx.lineTo(fL.x, fL.y); ctx.lineTo(fR.x, fR.y); ctx.lineTo(nR.x, nR.y)
    ctx.closePath()
    const rg = ctx.createLinearGradient(0, fL.y, 0, Math.min(nL.y, H + 40))
    rg.addColorStop(0, pal.gridGlow); rg.addColorStop(1, '#040208')
    ctx.globalAlpha = 0.55
    ctx.fillStyle = rg
    ctx.fill()
    ctx.globalAlpha = 1
    // ties rushing past — the rush made visible, one every 4 units of rail
    // (the bed is the whole strafe field wide now, #12363: sparse 6-unit
    // rungs read as bars on a highway, not a causeway)
    const tieGap = 4
    const scroll = st.d % tieGap
    ctx.strokeStyle = pal.accent
    for (let k = 0; k < 63; k++) {
        const depth = k * tieGap - scroll + 1.5
        if (depth < dNear) continue
        const a = proj(-HW * 0.97, 0, depth, cam), b = proj(HW * 0.97, 0, depth, cam)
        if (a.y > H + 4) continue
        ctx.globalAlpha = Math.max(0.1, 0.85 - depth / 240)
        ctx.lineWidth = Math.min(12, Math.max(1, 0.38 * FOCAL / depth))
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke()
    }
    // edge lights — two glowing rails carrying the ring's colour home
    ctx.strokeStyle = pal.grid
    ctx.lineWidth = 1.5
    ctx.globalAlpha = 0.9
    ctx.beginPath(); ctx.moveTo(nL.x, nL.y); ctx.lineTo(fL.x, fL.y); ctx.stroke()
    ctx.beginPath(); ctx.moveTo(nR.x, nR.y); ctx.lineTo(fR.x, fR.y); ctx.stroke()
    ctx.globalAlpha = 1
}

// --- THE BIG LOOP: the ring structure ahead on the rail ----------------------
// The game's namesake and its one thing of real care (#7548 rule 1): a giant
// trussed ring hanging over the ribbon, growing as you ride toward it, with
// running lights chasing its inner rim and cable stays down to the rail.

const RING_R = 8 // world radius of the loop's mouth

// #7599 gap 3 — three rings build THE RING three ways. The look page wants the
// ring to be *the* thing the player remembers seeing; only RING ONE keeps the
// slice-1 truss circle. Shape is pure art: the loop's mouth is backdrop —
// events, physics and the win proof never read a pixel of it. Data, so
// bigloopcheck can pin the three ways apart. (#11982 art pass: the truss
// ring's STROKES were uplifted to the look page's >=2 px law at play scale —
// the shape data, and the three-way pin, are untouched.)
export const RING_SHAPES = [
    { id: 'truss', r: 1.00 },                     // RING ONE — the namesake truss circle
    { id: 'lumen', r: 1.06, rx: 1.22, ry: 0.88 }, // RING TWO — a wide, shallow ellipse of light
    { id: 'iron', r: 1.18, sides: 6 },            // RING THREE — a heavy hexagon of plate
]

function drawRingStructure(ctx, st, pal, cam, t) {
    const loops = ZONES[st.zoneIdx].loops || []
    let dist = Infinity
    for (const [s0] of loops) { const dd = s0 - st.d; if (dd > 0 && dd < dist) dist = dd }
    if (!isFinite(dist) || dist < 5) return
    // Far silhouette (#8896): the look page's first sentence is a ring hanging
    // over the ribbon — but past the old 340 window the loop mouth projects to
    // a couple of px and the signature is absent from the rush frame. Beyond
    // 340, hang a truss ghost on the horizon (radius clamped so it reads) that
    // crossfades into the near pass at 340. #9875 gap 3: the ghost peaked at
    // alpha 0.26 and read as a thin halo — the opening image wants a ring with
    // presence, so the peak rises and the glow stays UNDER the structure (look
    // page: never a gradient blob), and the near path's running lights chase
    // the ghost's inner band on the same phase, so horizon and close ring are
    // one object across the crossfade.
    if (dist > 340) {
        const FAR = 1100
        const w = Math.min(1, (dist - 340) / 160) * Math.min(1, (FAR - dist) / 240)
        if (w <= 0.02) return
        const p = proj(0, RING_R, dist, cam)
        // #10848: the clamp gives the structure room to read — at 9+6w the
        // spokes and lights were sub-pixel and the ghost was a thin halo
        const r = Math.max(RING_R * p.s, 14 + 8 * w)
        // #11982 art pass: 0.44 capped the ghost at a whisper — at play scale
        // the namesake read as a wire halo under the ribbon's own edge lights.
        // The ramp rises so STRUCTURE carries the read (the glow stays under
        // it, look page: never a gradient blob).
        const a = 0.6 * w
        ctx.save()
        // glow first and faint — structure carries the read, never a blob
        const g = ctx.createRadialGradient(p.x, p.y, r * 0.2, p.x, p.y, r * 1.6)
        g.addColorStop(0, pal.gridGlow); g.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.globalAlpha = a * 0.35
        ctx.fillStyle = g
        ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.6, 0, Math.PI * 2); ctx.fill()
        // truss spokes — chunky (>=2 px, the look page's stroke law) at the
        // close ring's own 14-count, so ghost and near truss are one grammar
        ctx.globalAlpha = a * 0.8
        ctx.strokeStyle = pal.gridGlow
        ctx.lineWidth = Math.max(2, r * 0.07)
        for (let i = 0; i < 14; i++) {
            const sa = (i / 14) * Math.PI * 2 + t * 0.004
            ctx.beginPath()
            ctx.moveTo(p.x + Math.cos(sa) * r * 0.86, p.y + Math.sin(sa) * r * 0.86)
            ctx.lineTo(p.x + Math.cos(sa) * r * 1.14, p.y + Math.sin(sa) * r * 1.14)
            ctx.stroke()
        }
        ctx.globalAlpha = a
        ctx.strokeStyle = pal.grid
        ctx.lineWidth = Math.max(2, r * 0.09)
        ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.14, 0, Math.PI * 2); ctx.stroke()
        ctx.strokeStyle = '#eaffff'
        ctx.lineWidth = Math.max(2, r * 0.05)
        ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.86, 0, Math.PI * 2); ctx.stroke()
        // cable stays down to the ribbon (#10848): a halo has no feet — the
        // look page lists stays as structure, and the ghost was the one pass
        // that drew none, so the ring floated unanchored at the horizon
        ctx.globalAlpha = a * 0.9
        ctx.strokeStyle = pal.gridGlow
        ctx.lineWidth = Math.max(2, r * 0.06)
        for (const sx of [-0.9, 0.9]) {
            ctx.beginPath()
            ctx.moveTo(p.x + sx * r * 1.14, p.y + r * 0.55)
            ctx.lineTo(p.x + sx * r * 2.4, HORIZON_Y + 30)
            ctx.stroke()
        }
        // running lights chase the inner band on the near path's own phase
        // (#8896 signature, #9875 gap 3): same count, radius and speed as
        // drawTrussRing, so the ghost and the close ring are one object
        ctx.fillStyle = pal.accent
        for (let i = 0; i < 10; i++) {
            const la = (i / 10) * Math.PI * 2
            // #11982: brightness floor + real dot radius — a 1.5 px dot at
            // alpha 0.2 was the invisible chase the look page promises
            const b = 0.35 + 0.65 * Math.max(0, Math.cos(la - t * 0.07))
            ctx.globalAlpha = a * b
            ctx.beginPath()
            ctx.arc(p.x + Math.cos(la) * r * 0.99, p.y + Math.sin(la) * r * 0.99, Math.max(2, r * 0.09), 0, Math.PI * 2)
            ctx.fill()
        }
        ctx.restore()
        return
    }
    // The sky-filling window IS the point (#9875): the ring holds full strength
    // from the 340 crossfade all the way into the last units before entry —
    // r = 8·FOCAL/dist ≈ 1520/dist px (× shape.r), so by dist ~11 the outer
    // rim overruns the 320×224 frame — then dissolves over the final 4 units
    // so the dist < 5 cull never pops. The loop roll takes over at entry;
    // nothing reads these pixels.
    const fade = Math.min(1, (340 - dist) / 90) * Math.min(1, (dist - 5) / 4)
    const shape = RING_SHAPES[st.zoneIdx % RING_SHAPES.length]
    const p = proj(0, RING_R, dist, cam)
    const r = RING_R * shape.r * p.s
    if (r < 1.5) return
    ctx.save()
    // glow behind the structure — the ring is this world's light source
    const g = ctx.createRadialGradient(p.x, p.y, r * 0.2, p.x, p.y, r * 1.5)
    g.addColorStop(0, pal.gridGlow); g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.globalAlpha = fade * 0.5
    ctx.fillStyle = g
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.5, 0, Math.PI * 2); ctx.fill()
    ctx.globalAlpha = fade
    if (shape.id === 'lumen') drawLumenRing(ctx, p, r, pal, t, fade)
    else if (shape.id === 'iron') drawIronRing(ctx, p, r, pal, t, fade)
    else drawTrussRing(ctx, p, r, pal, t, fade)
    ctx.restore()
}

// RING ONE — the slice-1 namesake: truss spokes between the rims, a chunky
// outer band, a white-hot inner band, ten running lights chasing the inner
// rim, cable stays down to the ribbon. #11982 art pass: every stroke honors
// the look page's >=2 px law at the scale the rush actually shows (r≈16-20),
// which the slice-1 floors of 1 px broke — the namesake read as a wire halo.
function drawTrussRing(ctx, p, r, pal, t, fade) {
    // truss spokes between the rims
    ctx.strokeStyle = pal.gridGlow
    ctx.lineWidth = Math.max(2, r * 0.045)
    for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2 + t * 0.004
        ctx.beginPath()
        ctx.moveTo(p.x + Math.cos(a) * r * 0.86, p.y + Math.sin(a) * r * 0.86)
        ctx.lineTo(p.x + Math.cos(a) * r * 1.14, p.y + Math.sin(a) * r * 1.14)
        ctx.stroke()
    }
    // rims: chunky outer band, white-hot inner band
    ctx.strokeStyle = pal.grid
    ctx.lineWidth = Math.max(2, r * 0.09)
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 1.14, 0, Math.PI * 2); ctx.stroke()
    ctx.strokeStyle = '#eaffff'
    ctx.lineWidth = Math.max(2, r * 0.055)
    ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.86, 0, Math.PI * 2); ctx.stroke()
    // running lights chase around the inner rim
    ctx.fillStyle = pal.accent
    for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2
        const b = 0.35 + 0.65 * Math.max(0, Math.cos(a - t * 0.07))
        ctx.globalAlpha = fade * b
        ctx.beginPath()
        ctx.arc(p.x + Math.cos(a) * r * 0.99, p.y + Math.sin(a) * r * 0.99, Math.max(2, r * 0.07), 0, Math.PI * 2)
        ctx.fill()
    }
    // cable stays down to the ribbon
    ctx.globalAlpha = fade * 0.7
    ctx.strokeStyle = pal.gridGlow
    ctx.lineWidth = Math.max(2, r * 0.05)
    for (const sx of [-0.9, 0.9]) {
        ctx.beginPath()
        ctx.moveTo(p.x + sx * r * 1.14, p.y + r * 0.55)
        ctx.lineTo(p.x + sx * r * 2.4, HORIZON_Y + 30)
        ctx.stroke()
    }
}

// RING TWO — the night ring builds THE RING out of light, not iron: a wide,
// shallow ellipse strung with sixteen lamp-nodes in the wisp's own colours
// (pale core over a green halo), a slow-turning chord web across the mouth,
// and two light beams instead of cable stays. The nodes ARE the structure;
// the chase running around the string is the ring's motion.
function drawLumenRing(ctx, p, r, pal, t, fade) {
    const rx = r * 1.22, ry = r * 0.88
    const spin = t * 0.003
    const nodeAt = (i) => {
        const a = (i / 16) * Math.PI * 2 + spin
        return { x: p.x + Math.cos(a) * rx, y: p.y + Math.sin(a) * ry, a }
    }
    // the string: a faint ellipse the nodes hang on
    ctx.strokeStyle = pal.gridGlow
    ctx.lineWidth = Math.max(1, r * 0.02)
    ctx.globalAlpha = fade * 0.7
    ctx.beginPath(); ctx.ellipse(p.x, p.y, rx, ry, 0, 0, Math.PI * 2); ctx.stroke()
    // chord web across the mouth — node i to node i+6, a {16/6} star
    ctx.strokeStyle = pal.grid
    ctx.lineWidth = Math.max(1, r * 0.014)
    ctx.globalAlpha = fade * 0.22
    for (let i = 0; i < 16; i++) {
        const a = nodeAt(i), b = nodeAt((i + 6) % 16)
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke()
    }
    // the nodes: pale core over a green halo, brightening as the chase passes
    for (let i = 0; i < 16; i++) {
        const n = nodeAt(i)
        const b = 0.25 + 0.75 * Math.max(0, Math.cos(n.a - t * 0.05))
        ctx.globalAlpha = fade * b * 0.5
        ctx.fillStyle = pal.grid
        ctx.beginPath(); ctx.arc(n.x, n.y, Math.max(1.5, r * 0.11), 0, Math.PI * 2); ctx.fill()
        ctx.globalAlpha = fade * b
        ctx.fillStyle = pal.sun
        ctx.beginPath(); ctx.arc(n.x, n.y, Math.max(1, r * 0.05), 0, Math.PI * 2); ctx.fill()
    }
    // light beams down to the ribbon — the night ring is held by light
    ctx.globalAlpha = fade * 0.4
    ctx.strokeStyle = pal.accent
    ctx.lineWidth = Math.max(1, r * 0.022)
    for (const sx of [-0.5, 0.5]) {
        ctx.beginPath()
        ctx.moveTo(p.x + sx * rx, p.y + ry * 0.84)
        ctx.lineTo(p.x + sx * rx * 2.2, HORIZON_Y + 30)
        ctx.stroke()
    }
}

// RING THREE — the fire dawn builds heavy: a hexagon of six chunky plate
// segments with riveted seams, I-beam spokes turning slowly inside, a
// pale-gold inner rim, vertex lamps chasing the corners and four stays —
// twice the truss ring's weight across a wider span.
function drawIronRing(ctx, p, r, pal, t, fade) {
    const at = (a, k) => ({ x: p.x + Math.cos(a) * r * k, y: p.y + Math.sin(a) * r * k })
    // I-beam spokes between the rims, turning slowly like the truss ring's
    ctx.strokeStyle = pal.gridGlow
    ctx.lineWidth = Math.max(1, r * 0.028)
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + t * 0.004
        const nx = -Math.sin(a), ny = Math.cos(a) // perpendicular — the flange offset
        for (const o of [-0.035, 0.035]) {
            ctx.beginPath()
            ctx.moveTo(p.x + Math.cos(a) * r * 0.84 + nx * r * o, p.y + Math.sin(a) * r * 0.84 + ny * r * o)
            ctx.lineTo(p.x + Math.cos(a) * r * 1.0 + nx * r * o, p.y + Math.sin(a) * r * 1.0 + ny * r * o)
            ctx.stroke()
        }
    }
    // six plate segments: chunky bands inset from the corners so the seams read
    ctx.strokeStyle = pal.grid
    ctx.lineWidth = Math.max(3, r * 0.16)
    for (let i = 0; i < 6; i++) {
        const a0 = (i / 6) * Math.PI * 2 + 0.10, a1 = ((i + 1) / 6) * Math.PI * 2 - 0.10
        const q0 = at(a0, 1.0), q1 = at(a1, 1.0)
        ctx.beginPath(); ctx.moveTo(q0.x, q0.y); ctx.lineTo(q1.x, q1.y); ctx.stroke()
        // rivets at 30% and 70% along the plate
        ctx.fillStyle = pal.accent
        for (const f of [0.3, 0.7]) {
            ctx.globalAlpha = fade
            ctx.beginPath()
            ctx.arc(q0.x + (q1.x - q0.x) * f, q0.y + (q1.y - q0.y) * f, Math.max(1, r * 0.028), 0, Math.PI * 2)
            ctx.fill()
        }
    }
    // inner rim: the forge's pale-gold core ring
    ctx.strokeStyle = pal.sun
    ctx.lineWidth = Math.max(2, r * 0.05)
    ctx.beginPath()
    for (let i = 0; i <= 6; i++) {
        const v = at((i / 6) * Math.PI * 2, 0.82)
        if (i) ctx.lineTo(v.x, v.y); else ctx.moveTo(v.x, v.y)
    }
    ctx.closePath(); ctx.stroke()
    // vertex lamps chase the corners
    ctx.fillStyle = pal.accent
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2
        const v = at(a, 1.0)
        const b = 0.2 + 0.8 * Math.max(0, Math.cos(a - t * 0.06))
        ctx.globalAlpha = fade * b
        ctx.beginPath(); ctx.arc(v.x, v.y, Math.max(1.5, r * 0.06), 0, Math.PI * 2); ctx.fill()
    }
    // four stays down to the ribbon — heavier than the truss ring's two
    ctx.globalAlpha = fade * 0.6
    ctx.strokeStyle = pal.gridGlow
    ctx.lineWidth = Math.max(1, r * 0.03)
    for (const a of [0, Math.PI / 3, (2 * Math.PI) / 3, Math.PI]) {
        const v = at(a, 1.0)
        ctx.beginPath()
        ctx.moveTo(v.x, v.y)
        ctx.lineTo(p.x + (v.x - p.x) * 2.0, HORIZON_Y + 30)
        ctx.stroke()
    }
}

// --- sprites ----------------------------------------------------------------

function drawSpur(ctx, p, t) {
    // fast homing drone: diamond body, flapping fins, one glowing eye
    const s = p.s * 1.1
    const flap = Math.floor(t / 6) % 2 ? 1 : -1
    ctx.save(); ctx.translate(p.x, p.y)
    ctx.fillStyle = '#ff4d6d'
    ctx.beginPath()
    ctx.moveTo(0, -s * 0.9); ctx.lineTo(s * 0.7, 0); ctx.lineTo(0, s * 0.7); ctx.lineTo(-s * 0.7, 0)
    ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#8e1230'
    ctx.fillRect(-s * 1.15, -s * 0.15 + flap * s * 0.12, s * 0.5, s * 0.3)
    ctx.fillRect(s * 0.65, -s * 0.15 - flap * s * 0.12, s * 0.5, s * 0.3)
    ctx.fillStyle = '#ffe066'
    ctx.beginPath(); ctx.arc(0, -s * 0.1, s * 0.22, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
}

function drawHulk(ctx, p, t, firing) {
    // armored weaver: hex hull, twin pods, turret that glows before a fan
    const s = p.s * 1.5
    ctx.save(); ctx.translate(p.x, p.y)
    ctx.fillStyle = '#7161ef'
    ctx.beginPath()
    for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6
        const px = Math.cos(a) * s * 0.8, py = Math.sin(a) * s * 0.55
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)
    }
    ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#4433aa'
    ctx.fillRect(-s, -s * 0.2, s * 0.35, s * 0.45)
    ctx.fillRect(s * 0.65, -s * 0.2, s * 0.35, s * 0.45)
    // turret: brightens as the fan winds up
    ctx.fillStyle = firing ? '#ffe066' : '#2a1f66'
    ctx.beginPath(); ctx.arc(0, 0, s * 0.3 + (firing ? s * 0.08 : 0), 0, Math.PI * 2); ctx.fill()
    ctx.restore()
}

// --- the zone foes (#7593): each ring past ONE fields its own -----------------

function drawWisp(ctx, p, t, firing) {
    // RING TWO's light: a pale core (#dfe8ff — the night ring's own sun) over
    // a green halo (#54ff9f — its grid), tail streaming downward as it bobs.
    // The core whitens and swells as a shot winds up — the telegraph is the
    // light itself, never a UI marker.
    const s = p.s * 1.15
    ctx.save(); ctx.translate(p.x, p.y)
    // halo
    ctx.globalAlpha = 0.3 + (firing ? 0.2 : 0)
    ctx.fillStyle = '#54ff9f'
    ctx.beginPath(); ctx.arc(0, 0, s * (firing ? 1.9 : 1.6), 0, Math.PI * 2); ctx.fill()
    ctx.globalAlpha = 1
    // tail: three segments streaming down, swaying against the bob
    ctx.strokeStyle = '#54ff9f'
    ctx.lineWidth = Math.max(1.5, s * 0.3)
    ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(0, s * 0.4)
    for (let i = 1; i <= 3; i++) {
        ctx.lineTo(Math.sin(t * 0.15 + i * 1.2) * s * 0.35, s * 0.4 + i * s * 0.55)
    }
    ctx.stroke()
    // core
    ctx.fillStyle = firing ? '#ffffff' : '#dfe8ff'
    ctx.beginPath(); ctx.arc(0, 0, s * (firing ? 0.62 : 0.5), 0, Math.PI * 2); ctx.fill()
    ctx.restore()
}

function drawAnvil(ctx, p, t, firing) {
    // RING THREE's bombardment platform: an anchored iron hull — the pillar's
    // strata language, forged not cut — with a belly furnace (#ffd166, the
    // fire dawn's grid) that brightens as the drop winds up, and two shell
    // ports under it. Heavy and slow, like its shells.
    const s = p.s * 1.7
    ctx.save(); ctx.translate(p.x, p.y)
    // hull: trapezoid, wider at the belly
    ctx.fillStyle = '#3d2317'
    ctx.beginPath()
    ctx.moveTo(-s * 0.7, -s * 0.55); ctx.lineTo(s * 0.7, -s * 0.55)
    ctx.lineTo(s * 1.0, s * 0.35); ctx.lineTo(-s * 1.0, s * 0.35)
    ctx.closePath(); ctx.fill()
    // top plate catches the dawn
    ctx.fillStyle = '#5a3421'
    ctx.fillRect(-s * 0.7, -s * 0.55, s * 1.4, s * 0.18)
    // strata — forged bands, thicker toward the belly
    ctx.strokeStyle = '#210a04'
    ctx.lineWidth = Math.max(1, s * 0.12)
    for (let i = 0; i < 3; i++) {
        const yy = -s * 0.22 + i * s * 0.24
        const hw = s * (0.78 + i * 0.09)
        ctx.beginPath(); ctx.moveTo(-hw, yy); ctx.lineTo(hw, yy); ctx.stroke()
    }
    // furnace: the belly glow, brighter and steadier as the drop winds up
    ctx.globalAlpha = firing ? 1 : 0.5 + Math.sin(t * 0.08) * 0.12
    ctx.fillStyle = firing ? '#fff3b0' : '#ffd166'
    ctx.fillRect(-s * 0.5, s * 0.35, s, s * 0.26)
    ctx.globalAlpha = 1
    // shell ports: two dark mouths under the furnace
    ctx.fillStyle = '#0d0402'
    ctx.fillRect(-s * 0.42, s * 0.61, s * 0.3, s * 0.2)
    ctx.fillRect(s * 0.12, s * 0.61, s * 0.3, s * 0.2)
    ctx.restore()
}

function drawPillar(ctx, pBot, pTop, s) {
    // rock column with strata — textured, not a flat fill
    const wBot = s * 1.6, wTop = s * 1.1
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(pBot.x - wBot, pBot.y); ctx.lineTo(pTop.x - wTop, pTop.y)
    ctx.lineTo(pTop.x + wTop, pTop.y); ctx.lineTo(pBot.x + wBot, pBot.y)
    ctx.closePath()
    const g = ctx.createLinearGradient(pBot.x - wBot, 0, pBot.x + wBot, 0)
    g.addColorStop(0, '#3a2c5e'); g.addColorStop(0.5, '#6b5a9e'); g.addColorStop(1, '#2a1f44')
    ctx.fillStyle = g; ctx.fill()
    ctx.clip()
    ctx.strokeStyle = '#241a3e'; ctx.lineWidth = 1
    for (let i = 0; i < 5; i++) {
        const yy = pTop.y + (pBot.y - pTop.y) * (i / 5) + Math.sin(i * 3.7) * 2
        ctx.beginPath(); ctx.moveTo(pTop.x - wTop * 1.4, yy); ctx.lineTo(pTop.x + wTop * 1.4, yy + 2); ctx.stroke()
    }
    ctx.restore()
}

// --- the kill burst (#12351) --------------------------------------------------
// Every foe that dies throws its fragments in its own palette: a white flash
// core on the kill tick (the job drawSpur's dead `flash` parameter always
// promised — now one shared path for all five kinds), then shards hurled
// outward that drift toward the camera and fade; the heavy kinds fall. Pure
// art-state: the sim owns st.kills, the stateHash never sees it.

const BURST_FLASH_TICKS = 5

const BURST_SHAPES = {
    spur:   { color: '#ff4d6d', n: 6, shape: 'diamond' }, // the drone's own red
    hulk:   { color: '#7161ef', n: 6, shape: 'hex' },     // the weaver's hull
    wisp:   { color: '#54ff9f', n: 5, shape: 'dot' },     // Ring Two's halo light
    anvil:  { color: '#5a3421', n: 5, shape: 'chunk' },   // forged iron plate
    pillar: { color: '#6b5a9e', n: 5, shape: 'chip' },    // the column's strata
}

export function drawKillBursts(ctx, st, cam) {
    for (const k of st.kills) {
        const def = BURST_SHAPES[k.kind]
        if (!def) continue
        const u = k.age / BURST_TICKS
        // the flash core: the kill tick's white pop — gone in five ticks
        if (k.age < BURST_FLASH_TICKS) {
            const p = proj(k.x, k.y, Math.max(2.5, k.z), cam)
            const fu = k.age / BURST_FLASH_TICKS
            ctx.save()
            ctx.globalAlpha = (1 - fu) * 0.9
            ctx.fillStyle = '#fff'
            ctx.beginPath()
            ctx.arc(p.x, p.y, Math.max(0.5, p.s * (0.3 + fu * 0.5)), 0, Math.PI * 2)
            ctx.fill()
            ctx.restore()
        }
        // the shards: hurled outward, heavy kinds falling, all fading out
        ctx.save()
        ctx.globalAlpha = Math.max(0, 1 - u * u)
        ctx.fillStyle = def.color
        for (let i = 0; i < def.n; i++) {
            const ang = i * 2.399963 + k.x * 0.7 + k.z * 0.31
            const spd = 5.5 + (i % 3) * 2.2
            const dist = spd * u * 1.5
            const heavy = k.kind === 'anvil' || k.kind === 'pillar'
            const fx = k.x + Math.cos(ang) * dist
            const fy = k.y + Math.sin(ang) * dist * 0.55 + (heavy ? u * u * 6 : 0)
            const fz = Math.max(2.5, k.z - u * 5) // drift toward the camera
            const p = proj(fx, fy, fz, cam)
            if (p.x < -20 || p.x > W + 20) continue
            const s = Math.max(0.5, p.s * 0.2 * (1 - u * 0.55))
            ctx.beginPath()
            if (def.shape === 'diamond') {
                ctx.moveTo(p.x, p.y - s); ctx.lineTo(p.x + s * 0.7, p.y)
                ctx.lineTo(p.x, p.y + s); ctx.lineTo(p.x - s * 0.7, p.y)
            } else if (def.shape === 'hex') {
                for (let v = 0; v < 6; v++) {
                    const a = v * Math.PI / 3
                    const vx = p.x + Math.cos(a) * s, vy = p.y + Math.sin(a) * s
                    v ? ctx.lineTo(vx, vy) : ctx.moveTo(vx, vy)
                }
            } else if (def.shape === 'dot') {
                ctx.arc(p.x, p.y, s * 0.8, 0, Math.PI * 2)
            } else if (def.shape === 'chunk') {
                ctx.rect(p.x - s, p.y - s * 0.6, s * 2, s * 1.2)
            } else {
                ctx.moveTo(p.x - s, p.y + s * 0.5); ctx.lineTo(p.x, p.y - s)
                ctx.lineTo(p.x + s, p.y + s * 0.6)
            }
            ctx.closePath()
            ctx.fill()
        }
        ctx.restore()
    }
}

// The cabinet shake on kill (#12351): subtle by law — the strongest fresh
// burst drifts the world layer ~2 px, and the shake is exactly zero twelve
// ticks after the last kill. The rail never leaves the frame.
export function killShake(st) {
    let amp = 0
    for (const k of st.kills) amp += Math.max(0, 1 - k.age / BURST_SHAKE_DECAY)
    return Math.min(2.2, amp * 0.9)
}

function drawRing(ctx, p, t) {
    // SKYRING: a metal torus with a rotating shine
    const s = p.s * 1.7
    ctx.save(); ctx.translate(p.x, p.y)
    ctx.lineWidth = Math.max(1.5, s * 0.22)
    ctx.strokeStyle = '#39e6ff'
    ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.9, 0, 0, Math.PI * 2); ctx.stroke()
    ctx.strokeStyle = '#eaffff'
    ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.9, 0, t * 0.06, t * 0.06 + 1.1); ctx.stroke()
    ctx.restore()
}

function drawOrb(ctx, p, t) {
    // SPREAD ORB: a pulsing gold star — three dots fanning out, the gift it carries
    const s = p.s * 1.5
    const pulse = 0.75 + Math.sin(t * 0.12) * 0.25
    ctx.save(); ctx.translate(p.x, p.y)
    ctx.globalAlpha = 0.35 * pulse
    ctx.fillStyle = '#ffe066'
    ctx.beginPath(); ctx.arc(0, 0, s * 1.8, 0, Math.PI * 2); ctx.fill()
    ctx.globalAlpha = 1
    ctx.fillStyle = '#ffe066'
    ctx.beginPath(); ctx.arc(0, 0, s * 0.8, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#fffbe6'
    ctx.beginPath(); ctx.arc(0, 0, s * 0.35, 0, Math.PI * 2); ctx.fill()
    // the three-shot fan: centre + two wings, rotating slowly
    const a = t * 0.03
    ctx.fillStyle = '#ffe066'
    for (const off of [-0.9, 0, 0.9]) {
        const dx = Math.sin(a + off) * s * 1.3
        const dy = -Math.cos(a + off) * s * 1.3
        ctx.beginPath(); ctx.arc(dx, dy, s * 0.28, 0, Math.PI * 2); ctx.fill()
    }
    ctx.restore()
}

function drawBullet(ctx, p, enemy) {
    // #9875 gap #2: p.s = FOCAL/z is unbounded as a shot closes on the camera;
    // the old uncapped glow (s·1.9, #ff4d6d) blew maroon arcs into the screen
    // corners. Cap the sprite so near shots read as streaks, not searchlights —
    // mid-range bullets (z > ~24) are untouched.
    const s = Math.min(7, Math.max(1.2, p.s * (enemy ? 0.9 : 0.7)))
    ctx.save(); ctx.translate(p.x, p.y)
    ctx.fillStyle = enemy ? '#ff9e4d' : '#eaffff'
    ctx.beginPath(); ctx.arc(0, 0, s, 0, Math.PI * 2); ctx.fill()
    ctx.globalAlpha = 0.5
    ctx.fillStyle = enemy ? '#ff4d6d' : '#39e6ff'
    ctx.beginPath(); ctx.arc(0, 0, s * 1.9, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
}

// --- THE LONG: the ring-serpent boss ----------------------------------------

function drawBoss(ctx, st, cam, t) {
    const B = st.boss
    if (!B) return
    const enraged = B.hp < B.max * 0.4
    // body first (tail → head) so the head sits on top: each segment is a loop
    for (let i = 16; i >= 1; i--) {
        const seg = bossSegment(st, i)
        if (!seg) continue
        const p = proj(seg.x, seg.y, seg.z, cam)
        const s = Math.max(2, p.s * (1.5 - i * 0.07))
        ctx.save(); ctx.translate(p.x, p.y)
        ctx.rotate(Math.sin(t * 0.05 + i * 0.6) * 0.5)
        ctx.lineWidth = Math.max(1.5, s * 0.3)
        ctx.strokeStyle = i % 2 ? (enraged ? '#ff4d6d' : '#b84dff') : (enraged ? '#ffe066' : '#39e6ff')
        ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.75, 0, 0, Math.PI * 2); ctx.stroke()
        ctx.restore()
    }
    // the head: a serpent facing the camera — jaw, eyes, horns
    const h = bossHead(st)
    const p = proj(h.x, h.y, h.z, cam)
    // #9875 gap #2: the head is what the player aims at, so its silhouette is
    // sized to the hit window (±3.4 × ±3 world units, sim.js): 0.85·3.4 ≈ the
    // box's half-width, horns+chin ≈ its height. At 2.2 it was half the box and
    // read as a blob on the horizon at boss distance.
    const s = p.s * 3.4
    const jaw = Math.sin(t * 0.08) > 0.4 ? 1 : 0
    ctx.save(); ctx.translate(p.x, p.y)
    ctx.fillStyle = enraged ? '#c2255c' : '#7048e8'
    ctx.beginPath()
    ctx.moveTo(0, -s * 0.9); ctx.lineTo(s * 0.85, -s * 0.2); ctx.lineTo(s * 0.6, s * 0.55)
    ctx.lineTo(-s * 0.6, s * 0.55); ctx.lineTo(-s * 0.85, -s * 0.2)
    ctx.closePath(); ctx.fill()
    // rim (#9875): the head must read against the bright horizon band, not melt
    // into it — a dark void-purple edge, same family as the ground palette
    ctx.lineWidth = Math.max(1, s * 0.08)
    ctx.strokeStyle = '#1a1030'
    ctx.stroke()
    // horns
    ctx.fillStyle = '#ffe066'
    ctx.beginPath(); ctx.moveTo(-s * 0.5, -s * 0.55); ctx.lineTo(-s * 0.95, -s * 1.25); ctx.lineTo(-s * 0.25, -s * 0.75); ctx.closePath(); ctx.fill()
    ctx.beginPath(); ctx.moveTo(s * 0.5, -s * 0.55); ctx.lineTo(s * 0.95, -s * 1.25); ctx.lineTo(s * 0.25, -s * 0.75); ctx.closePath(); ctx.fill()
    // eyes — they burn when enraged
    ctx.fillStyle = enraged ? '#ff2d2d' : '#ffe066'
    ctx.beginPath(); ctx.arc(-s * 0.32, -s * 0.15, s * 0.16, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.arc(s * 0.32, -s * 0.15, s * 0.16, 0, Math.PI * 2); ctx.fill()
    // jaw
    ctx.fillStyle = '#2a1f44'
    ctx.fillRect(-s * 0.45, s * (0.2 + jaw * 0.12), s * 0.9, s * (0.22 + jaw * 0.18))
    ctx.fillStyle = '#eaffff'
    for (let i = 0; i < 4; i++) {
        ctx.fillRect(-s * 0.4 + i * s * 0.24, s * (0.2 + jaw * 0.12), s * 0.12, s * 0.12)
    }
    ctx.restore()
    // the enrage moment (#7711): a hot halo bursts from the head for the
    // flash window — the frame's answer to the roar, layered on the
    // persistent recolor above. Two stepped rings, serpent-red and horn-gold,
    // expanding and fading across the 18 ticks.
    if (st.enrageFlash > 0) {
        const k = st.enrageFlash / 18
        ctx.save(); ctx.translate(p.x, p.y)
        ctx.globalAlpha = Math.min(1, k * 1.4)
        ctx.lineWidth = 2
        ctx.strokeStyle = '#ff2d2d'
        ctx.beginPath(); ctx.arc(0, 0, s * (1.3 + (1 - k) * 2.4), 0, Math.PI * 2); ctx.stroke()
        ctx.strokeStyle = '#ffe066'
        ctx.beginPath(); ctx.arc(0, 0, s * (0.9 + (1 - k) * 2.4), 0, Math.PI * 2); ctx.stroke()
        ctx.restore()
    }
    // health bar
    const bw = 120
    ctx.fillStyle = '#00000088'; ctx.fillRect(W / 2 - bw / 2 - 1, 13, bw + 2, 6)
    ctx.fillStyle = enraged ? '#ff2d2d' : '#39e6ff'
    ctx.fillRect(W / 2 - bw / 2, 14, bw * Math.max(0, B.hp / B.max), 4)
    ctx.fillStyle = '#eaffff'; ctx.font = 'bold 7px monospace'; ctx.textAlign = 'center'
    ctx.fillText(ZONES[st.zoneIdx].boss, W / 2, 11)
}

// --- the rider: DART on the hover-cycle --------------------------------------

// The cycle's parts, shared by the live rider and the empty cycle after a
// kill (#7564 pose set). The scarf is drawn BETWEEN the two: over the wash,
// under the hull — the tail reads.
function drawWash(ctx, t, flare) {
    ctx.globalAlpha = 0.6
    const fl = 3 + Math.sin(t * 0.9) * 1.5 + flare
    ctx.fillStyle = '#39e6ff'
    ctx.beginPath(); ctx.moveTo(-4, 8); ctx.lineTo(0, 8 + fl * 2); ctx.lineTo(4, 8); ctx.closePath(); ctx.fill()
    ctx.globalAlpha = 1
}

function drawHull(ctx, fin) {
    // hover-cycle: wedge hull
    ctx.fillStyle = '#d0d7ff'
    ctx.beginPath()
    ctx.moveTo(0, -10); ctx.lineTo(7, 4); ctx.lineTo(4, 8); ctx.lineTo(-4, 8); ctx.lineTo(-7, 4)
    ctx.closePath(); ctx.fill()
    // swept fins step through the bank tiers — poses, not a slide
    ctx.fillStyle = '#5f6bd8'
    ctx.beginPath(); ctx.moveTo(-7, 3); ctx.lineTo(-11 - fin * 2.5, 1.5 + fin * 3); ctx.lineTo(-6, 6); ctx.closePath(); ctx.fill()
    ctx.beginPath(); ctx.moveTo(7, 3); ctx.lineTo(11 + fin * 2.5, 1.5 - fin * 3); ctx.lineTo(6, 6); ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#ff4d6d'
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(2.5, -4); ctx.lineTo(-2.5, -4); ctx.closePath(); ctx.fill()
}

function drawRider(ctx, st, t, bank) {
    const dead = st.phase === 'dead'
    const flashing = st.flash > 0
    // The hurt flinch draws SOLID for the length of the flash; the blink is
    // the invuln after it — so the hit reads as one frame and the i-frames
    // read as the classic blink. The death tumble never blinks.
    if (!dead && !flashing && st.invuln > 0 && Math.floor(t / 4) % 2) return
    const rx = W / 2 + st.x * RIDER_PX.x
    const ry = H - RIDER_PX.base - (st.y - 3) * RIDER_PX.y

    // THE POSE SET (#7564): discrete frames keyed to the sim's real states,
    // stepped not slid — the PRINCE bar (#7548 rule 2). This game has no
    // run, stop or turn; the honest map is: cruise, bank (half/deep), fire
    // (recoil + muzzle flash), hurt flinch, loop-dive tuck, death tumble.
    // Analytic — a pure function of (t, bank, st), so the sim stays provable
    // and the art stays ours.
    const ab = Math.abs(bank), dir = bank === 0 ? 0 : Math.sign(bank)
    const pose = ab > 0.55 ? 1 : ab > 0.22 ? 0.55 : 0

    if (dead) {
        // DART is thrown from the cycle: the cycle keeps flying — empty,
        // shivering — while DART tumbles away down-left, spinning, limbs
        // splayed, scarf streaming against the fall. deadT counts 90 → 0.
        const p = (90 - st.deadT) / 90
        ctx.save(); ctx.translate(rx, ry + Math.sin(t * 0.8) * 1.5)
        ctx.rotate(Math.sin(t * 0.5) * 0.12)
        drawWash(ctx, t, 0); drawHull(ctx, 0)
        ctx.restore()
        ctx.save()
        ctx.translate(rx - p * 26, ry + p * 30)
        ctx.rotate(p * 5)
        // scarf first, streaming away from the spin
        ctx.strokeStyle = '#ff4d6d'; ctx.lineWidth = 2.4; ctx.lineCap = 'round'
        ctx.beginPath(); ctx.moveTo(0, 3)
        for (let i = 1; i <= 4; i++) ctx.lineTo(-i * 3.2, 3 + i * 2.6 + Math.sin(t * 0.3 + i) * 1.6)
        ctx.stroke()
        // limbs splayed
        ctx.strokeStyle = '#22b8cf'; ctx.lineWidth = 2
        for (const a of [0.7, 2.3, 3.8, 5.4]) {
            ctx.beginPath(); ctx.moveTo(0, -2)
            ctx.lineTo(Math.cos(a) * 5.5, -2 + Math.sin(a) * 5.5); ctx.stroke()
        }
        ctx.fillStyle = '#22b8cf'; ctx.fillRect(-2.5, -4.5, 5, 5)
        ctx.fillStyle = '#ffe066'
        ctx.beginPath(); ctx.arc(0, -7, 2.6, 0, Math.PI * 2); ctx.fill()
        ctx.restore()
        return
    }

    const firing = st.fireCd >= FIRE_EVERY - 2 // the 3 ticks right after a shot
    const tuck = st.loopT >= 0                 // diving through a loop
    const crouch = flashing ? 2 : tuck ? 2.5 : 0 // flinch compresses; tuck lower
    const kick = firing ? 1 : 0                // recoil settles the body into the seat
    const shake = st.invuln > 0 && !flashing ? Math.sin(t * 1.7) * 0.8 : 0

    ctx.save()
    ctx.translate(rx + shake + (flashing ? Math.sin(t * 2.2) * 1.2 : 0), ry)
    ctx.rotate(bank * 0.35 + (flashing ? Math.sin(t * 2.2) * 0.06 : 0))
    drawWash(ctx, t, firing ? 2 : 0)
    // scarf: five segments trailing into the jet wash and past the hull —
    // sway widest mid-bank, settle to a flutter when the bank ends, flare on
    // the hurt flinch, stream straight and long through the loop dive.
    const amp = (0.6 + ab * 1.6 + (flashing ? 1.2 : 0)) * (tuck ? 0.45 : 1)
    ctx.strokeStyle = '#ff4d6d'
    ctx.lineWidth = 2.4
    ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(0, -4)
    for (let i = 1; i <= 5; i++) {
        const f = i / 5
        const sway = Math.sin(t * 0.22 + i * 0.9) * f * amp
        ctx.lineTo(-bank * 4.5 * f + sway, -4 + f * (17 + (flashing ? 4 : 0) + (tuck ? 3 : 0)) + Math.cos(t * 0.3 + i) * f * 1.4)
    }
    ctx.stroke()
    // fins fold against the hull in the tuck
    drawHull(ctx, pose * dir * (tuck ? 0.3 : 1))
    // muzzle flash: white-hot for the first two ticks of the shot, amber for
    // the third — a two-frame flash; the base widens while the spread orb
    // is burning.
    if (firing) {
        const hot = st.fireCd >= FIRE_EVERY - 1
        ctx.fillStyle = hot ? '#eaffff' : '#ffe066'
        const m = hot ? 6 : 4, w = st.spread > 0 ? 4 : 2.5
        ctx.beginPath(); ctx.moveTo(-w, -10); ctx.lineTo(0, -10 - m * 2); ctx.lineTo(w, -10); ctx.closePath(); ctx.fill()
    }
    // rider: torso + arms + helmet. The ARMS carry the pose — cruise grips
    // straight, bank reaches with the inner arm while the outer folds, fire
    // braces with elbows out, the flinch throws them up, the tuck folds them
    // along the body.
    const ty = -6 + crouch * 0.8 + kick * 0.6
    ctx.fillStyle = '#22b8cf'
    ctx.fillRect(-2.5, ty, 5, 6 - crouch * 0.5)
    ctx.strokeStyle = '#22b8cf'
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
    for (const s of [-1, 1]) {
        const sx = s * 2.5, sy = ty + 1.5
        let hx, hy, ex = 0, ey = 0, elbow = false
        if (flashing) { hx = s * 5.5; hy = ty - 3 }                    // thrown up
        else if (firing) { hx = s * 4; hy = sy + 2.5; ex = s * 5.5; ey = sy; elbow = true } // braced
        else if (tuck) { hx = s * 3.5; hy = sy + 3 }                   // folded along the body
        else if (pose > 0) {
            // bank: the inner arm (on the lean side) reaches for the grip,
            // the outer arm folds across the chest
            const inner = s === (dir || 1)
            if (inner) { hx = s * (5 + pose * 1.5); hy = sy + 1 - pose }
            else { hx = s * 3.5; hy = sy + 2 }
        } else { hx = s * 5; hy = sy + 1.5 }                           // cruise: straight grips
        ctx.beginPath(); ctx.moveTo(sx, sy)
        if (elbow) ctx.lineTo(ex, ey)
        ctx.lineTo(hx, hy)
        ctx.stroke()
    }
    // helmet: leans with the bank tier, snaps back against it on the flinch,
    // sinks toward the hull in the tuck
    ctx.fillStyle = '#ffe066'
    ctx.beginPath()
    ctx.arc(dir * pose * 2 + (flashing ? -dir * 1.2 : 0), ty - 2 + (flashing ? 0.8 : 0) + (tuck ? 1.2 : 0), 2.6, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
}

// --- speed lines & flash ------------------------------------------------------

function drawSpeedLines(ctx, st, t) {
    if (st.loopT < 0 && st.flash <= 0) return
    ctx.save()
    ctx.strokeStyle = '#eaffff'; ctx.globalAlpha = 0.25
    for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + t * 0.02
        const r1 = 60 + ((t * 3 + i * 37) % 50)
        ctx.beginPath()
        ctx.moveTo(W / 2 + Math.cos(a) * r1, H / 2 + Math.sin(a) * r1)
        ctx.lineTo(W / 2 + Math.cos(a) * (r1 + 24), H / 2 + Math.sin(a) * (r1 + 24))
        ctx.stroke()
    }
    ctx.restore()
}

// --- the whole world -----------------------------------------------------------

export function drawWorld(ctx, st, t, bank) {
    const pal = PALETTES[st.zoneIdx % PALETTES.length]
    const cam = camOf(st)

    ctx.save()
    // the loop roll spins the ENTIRE world around screen center
    if (st.roll) {
        ctx.translate(W / 2, H / 2)
        ctx.rotate(st.roll)
        ctx.translate(-W / 2, -H / 2)
    }
    // the kill shake rattles the world layer — rider and HUD ride above it
    const shake = killShake(st)
    if (shake > 0) ctx.translate(Math.sin(t * 2.9) * shake, Math.cos(t * 3.7) * shake * 0.6)
    drawSky(ctx, pal, st, t)
    drawGround(ctx, pal, st, cam)
    drawRingStructure(ctx, st, pal, cam, t)

    // entities, far to near
    const visible = []
    for (const e of st.enemies) {
        const rel = e.d - st.d
        if (rel < 1 || rel > 130 || e.dead || ((e.kind === 'ring' || e.kind === 'orb') && e.taken)) continue
        visible.push({ e, rel })
    }
    visible.sort((a, b) => b.rel - a.rel)
    for (const { e, rel } of visible) {
        const p = proj(e.x, e.y, rel, cam)
        if (p.x < -60 || p.x > W + 60) continue
        if (e.kind === 'spur') drawSpur(ctx, p, t + e.phase * 10)
        else if (e.kind === 'hulk') drawHulk(ctx, p, t, e.fire < 14)
        else if (e.kind === 'wisp') drawWisp(ctx, p, t + e.phase * 10, e.fire < 14)
        else if (e.kind === 'anvil') drawAnvil(ctx, p, t, e.fire < 14)
        else if (e.kind === 'pillar') {
            const pb = proj(e.x, 0, rel, cam), pt = proj(e.x, 6.5, rel, cam)
            drawPillar(ctx, pb, pt, p.s)
        } else if (e.kind === 'ring') drawRing(ctx, p, t)
        else if (e.kind === 'orb') drawOrb(ctx, p, t + e.phase * 10)
    }

    for (const b of st.bullets) {
        const rel = b.d - st.d
        if (rel < 0.5) continue
        drawBullet(ctx, proj(b.x, b.y, rel, cam), false)
    }
    for (const eb of st.ebullets) {
        const rel = eb.d - st.d
        if (rel < 0.5 || rel > 150) continue
        drawBullet(ctx, proj(eb.x, eb.y, rel, cam), true)
    }

    drawKillBursts(ctx, st, cam)
    if (st.phase === 'boss') drawBoss(ctx, st, cam, t)
    drawSpeedLines(ctx, st, t)
    ctx.restore()

    // rider + HUD ride above the roll — the cabinet's fixed overlay
    if (st.phase !== 'title' && st.phase !== 'gameover' && st.phase !== 'won') {
        drawRider(ctx, st, t, bank)
    }
    if (st.flash > 0) {
        ctx.fillStyle = `rgba(255,255,255,${st.flash / 12})`
        ctx.fillRect(0, 0, W, H)
    }
    drawHud(ctx, st, pal)
}

function drawHud(ctx, st, pal) {
    ctx.textAlign = 'left'
    ctx.font = 'bold 9px monospace'
    ctx.fillStyle = '#00000099'; ctx.fillRect(0, 0, W, 12)
    ctx.fillStyle = pal.accent
    ctx.fillText(String(st.score).padStart(6, '0'), 4, 9)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#eaffff'
    ctx.fillText(ZONES[st.zoneIdx].name, W / 2, 9)
    // spread timer: a burning gold bar under the score while the orb lasts
    if (st.spread > 0) {
        const w = Math.round(40 * st.spread / SPREAD_TICKS)
        ctx.fillStyle = '#00000099'; ctx.fillRect(4, 13, 40, 3)
        ctx.fillStyle = '#ffe066'; ctx.fillRect(4, 13, w, 3)
    }
    // lives as little cycles — a CENTERED row under the band, not the right
    // edge: on short/square viewports the shell's PAUSE/PADS pills park on the
    // canvas's top-right corner and used to clip the glyphs (#7723; the Zelda
    // #4524 precedent — the pill corners stay inert, content rides the
    // pill-clear center column).
    const nlives = st.lives - (st.phase === 'dead' ? 0 : 0)
    const lw = nlives * 12 - 4
    const lx0 = Math.round(W / 2 - lw / 2)
    ctx.fillStyle = '#00000066'; ctx.fillRect(lx0 - 5, 14, lw + 10, 11)
    for (let i = 0; i < nlives; i++) {
        const lx = lx0 + 4 + i * 12
        ctx.fillStyle = '#d0d7ff'
        ctx.beginPath(); ctx.moveTo(lx, 16); ctx.lineTo(lx + 4, 21); ctx.lineTo(lx, 23); ctx.lineTo(lx - 4, 21); ctx.closePath(); ctx.fill()
    }
    if (st.msgT > 0 && st.msg) {
        ctx.textAlign = 'center'
        ctx.font = 'bold 12px monospace'
        ctx.fillStyle = '#00000099'
        ctx.fillRect(W / 2 - 80, H / 2 - 40, 160, 18)
        ctx.fillStyle = pal.accent
        ctx.fillText(st.msg, W / 2, H / 2 - 27)
    }
}

// The continue window (#7670): the arcade books your fall — the frame holds
// open and asks, once more, whether the ride goes on. Countdown in seconds,
// the ask in the ring's own cyan, over a dim so the frozen rail reads behind.
export function drawContinue(ctx, st) {
    ctx.textAlign = 'center'
    ctx.fillStyle = 'rgba(0,0,0,0.55)'
    ctx.fillRect(0, 0, W, H)
    ctx.font = 'bold 20px monospace'
    ctx.fillStyle = '#eaffff'
    ctx.fillText('CONTINUE?', W / 2, H / 2 - 18)
    ctx.font = 'bold 12px monospace'
    ctx.fillStyle = '#ffe066'
    ctx.fillText(String(Math.max(1, Math.ceil(st.contT / 60))), W / 2, H / 2)
    ctx.font = 'bold 8px monospace'
    ctx.fillStyle = 'rgba(57,230,255,0.9)'
    ctx.fillText('PRESS FIRE · TAP TO RIDE ON', W / 2, H / 2 + 16)
}

// Title screen paint: the logo, the bike at rest, the rush behind.
export function drawTitle(ctx, st, t) {
    ctx.textAlign = 'center'
    ctx.font = 'bold 26px monospace'
    const glow = Math.sin(t * 0.06) * 0.3 + 0.7
    ctx.fillStyle = `rgba(57,230,255,${glow})`
    ctx.fillText('BIG', W / 2 - 34, 74)
    ctx.fillStyle = `rgba(255,224,102,${glow})`
    ctx.fillText('LOOP', W / 2 + 40, 74)
    ctx.font = 'bold 8px monospace'
    ctx.fillStyle = '#eaffff'
    ctx.fillText('THE RUSH — RING ONE', W / 2, 90)
}