// SANDSTORM SORTIE — art.js · the Zeref Basin, drawn in code.
// The look is designed from the original (Desert Strike, EA 1992 — the
// Genesis-era top-down desert war): bright sand with grain, a dry wadi, the
// track from the LZ to the mast, olive machinery, a ground shadow that slides
// under the helicopter, rotor-wash dust, tracer fire. Every texture is
// generated; nothing is copied from anyone's artwork (docs/ART.md).
// Browser-only: the Node check never imports this file.

import { CFG, MAP, W, H } from './sim.js'

// ---------------------------------------------------------------- palette --
const P = {
    sand: '#d9b36a', sandLit: '#ecc987', sandShade: '#b98d4f', sandDeep: '#96683a',
    wadi: '#cba45f', wadiLit: '#dcbd7d', pebble: '#8a6a42',
    track: '#c2955a', trackEdge: '#a87f47',
    rock: '#8a6a42', rockDark: '#6e5232', scrub: '#7d8a4c', scrubDark: '#5d6a38',
    concrete: '#a9a795', concreteShade: '#84826f', paint: '#6e6c58',
    drum: '#b03a2a', drumDark: '#7e2a1e', drumBlue: '#3a6ab0',
    hull: '#5f7040', hullDark: '#465430', hullLight: '#78894f', hullRim: '#1c2412',
    canopy: '#26384a', glint: '#9ad0e8',
    steel: '#9a9a8a', steelDark: '#6e6e60',
    beacon: '#f03030', amber: '#f0a020',
    tracer: '#ffe89a', tracerCore: '#fffbe8',
    fire1: '#f8d048', fire2: '#f08020', fire3: '#c83838',
    hudBg: '#101418', hudLine: '#2a3038', text: '#e8d8a8', textDim: '#c8b488',
    fuelHi: '#7ac048', fuelMid: '#e8a838', fuelLo: '#e04838',
    shadow: 'rgba(30,18,4,0.30)',
}

// ------------------------------------------------------------ our 3×5 face --
// A pixel face of our own design for the HUD and the popups: five rows of
// three, legible at scale 1–2. '.' is off, '#' is on.
const GLYPH_SRC = {
    A: '.#./#.#/###/#.#/#.#', B: '##./#.#/##./#.#/##.', C: '.##/#../#../#../.##',
    D: '##./#.#/#.#/#.#/##.', E: '###/#../##./#../###', F: '###/#../##./#../#..',
    G: '.##/#../#.#/#.#/.##', H: '#.#/#.#/###/#.#/#.#', I: '###/.#./.#./.#./###',
    J: '..#/..#/..#/#.#/.#.', K: '#.#/#.#/##./#.#/#.#', L: '#../#../#../#../###',
    M: '#.#/###/###/#.#/#.#', N: '##./#.#/#.#/#.#/#.#', O: '###/#.#/#.#/#.#/###',
    P: '###/#.#/###/#../#..', Q: '###/#.#/##./###/..#', R: '###/#.#/##./#.#/#.#',
    S: '.##/#../.#./..#/##.', T: '###/.#./.#./.#./.#.', U: '#.#/#.#/#.#/#.#/###',
    V: '#.#/#.#/#.#/#.#/.#.', W: '#.#/#.#/###/###/#.#', X: '#.#/#.#/.#./#.#/#.#',
    Y: '#.#/#.#/.#./.#./.#.', Z: '###/..#/.#./#../###',
    0: '###/#.#/#.#/#.#/###', 1: '.#/##./.#./.#./###', 2: '###/..#/###/#../###',
    3: '###/..#/.##/..#/###', 4: '#.#/#.#/###/..#/..#', 5: '###/#../###/..#/###',
    6: '###/#../###/#.#/###', 7: '###/..#/..#/..#/..#', 8: '###/#.#/###/#.#/###',
    9: '###/#.#/###/..#/###',
    ' ': '.../.../.../.../...', '.': '.../.../.../.../.#.', ',': '.../.../.../##./#..',
    ':': '.../.#./.../.#./...', '!': '.#./.#./.#./.../.#.', '?': '###/..#/.#./.../.#.',
    "'": '.#./.#./.../.../...', '-': '.../.../###/.../...', '—': '.../.../###/.../...', '+': '.../.#./###/.#./...',
    '/': '..#/..#/.#./#../#..', '%': '#.#/..#/.#./#../#.#',
}
const GLYPHS = {}
for (const [ch, src] of Object.entries(GLYPH_SRC)) GLYPHS[ch] = src.split('/')

export function textWidth(str, sc = 1) { return str.length * 4 * sc - sc }

export function drawText(ctx, str, x, y, sc = 1, col = '#f8f8f8') {
    ctx.fillStyle = col
    let cx = Math.round(x)
    const cy = Math.round(y)
    for (const ch of str) {
        const g = GLYPHS[ch] || GLYPHS['?']
        for (let row = 0; row < 5; row++) {
            const line = g[row]
            for (let col2 = 0; col2 < 3; col2++) {
                if (line[col2] === '#') ctx.fillRect(cx + col2 * sc, cy + row * sc, sc, sc)
            }
        }
        cx += 4 * sc
    }
}

// text with a hard drop shadow — the cabinet way
function drawTextSh(ctx, str, x, y, sc = 1, col = '#f8f8f8') {
    drawText(ctx, str, x + sc, y + sc, sc, 'rgba(10,8,4,0.8)')
    drawText(ctx, str, x, y, sc, col)
}

// ------------------------------------------------------------- seeded noise --
function mulberry32(a) {
    return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

// Block value noise over the basin — the dune bands come from it, so the
// terrain is texture, not flat fill (ART.md bar 3). The seed is the map's own:
// the basin is authored, never rolled.
function makeNoise(seed) {
    const rnd = mulberry32(seed)
    const GW = 25, GH = 56
    const g = []
    for (let i = 0; i < GW * GH; i++) g.push(rnd())
    const at = (ix, iy) => g[(((iy % GH) + GH) % GH) * GW + (((ix % GW) + GW) % GW)]
    const smooth = (t) => t * t * (3 - 2 * t)
    return (x, y) => {
        const fx = x / 29, fy = y / 29
        const ix = Math.floor(fx), iy = Math.floor(fy)
        const tx = smooth(fx - ix), ty = smooth(fy - iy)
        const a = at(ix, iy), b = at(ix + 1, iy), c = at(ix, iy + 1), d = at(ix + 1, iy + 1)
        return (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty
    }
}

const hash2 = (x, y) => {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263)
    h = (h ^ (h >>> 13)) >>> 0
    return (h ^ (h >>> 16)) / 4294967296
}

// ------------------------------------------------------------ terrain build --
// The whole 720×1600 basin, pre-rendered once: dune bands with grain, the
// wadi, the track from the LZ past DEPOT F1 to the mast compound, scatter,
// the pad paints. Per frame the camera just blits its window.
let terrainCache = null

export function buildTerrain() {
    if (terrainCache) return terrainCache
    const cv = document.createElement('canvas')
    cv.width = CFG.WORLD_W
    cv.height = CFG.WORLD_H
    const ctx = cv.getContext('2d')
    const noise = makeNoise(0x5a17b0)
    const rnd = mulberry32(0x5a17b1) // the scatter's own seed, beside the noise's

    // Dune field, 4×4 blocks — the Genesis chunk. Structure first: ridges
    // run NE–SW with the light from the NW, so every block knows which face
    // it is (lit crest / shaded slipface) instead of averaging to static.
    // A basin-scale drift lightens and darkens whole districts, and a second
    // shorter ridge set keeps the flats from going sheet-music. The noise's
    // own 29 px cells are rescaled by the coordinate divisors below.
    for (let by = 0; by < CFG.WORLD_H; by += 4) {
        for (let bx = 0; bx < CFG.WORLD_W; bx += 4) {
            const cx = bx + 2, cy = by + 2
            const drift = noise(cx / 4.5, cy / 4.5)        // ~130 px districts
            const warp = (noise(cx / 3, cy / 3) - 0.5) * 64 + (noise(cx / 1.1, cy / 1.1) - 0.5) * 12
            const slope = -Math.sin((cx * 0.78 + cy * 0.62 + warp) / 46 * Math.PI * 2)
            const slope2 = -Math.sin((cx * -0.45 + cy * 0.89 + warp * 0.6) / 23 * Math.PI * 2) * 0.35
            const v = 0.5 + slope * 0.3 + slope2 * 0.12 + (drift - 0.5) * 0.42 + (hash2(bx, by) - 0.5) * 0.08
            let col
            if (v < 0.26) col = P.sandDeep
            else if (v < 0.44) col = P.sandShade
            else if (v < 0.64) col = P.sand
            else col = P.sandLit
            ctx.fillStyle = col
            ctx.fillRect(bx, by, 4, 4)
            // grain: a speckle of deep and lit dots on some blocks
            const h = hash2(bx * 7 + 1, by * 3 + 2)
            if (h < 0.055) { ctx.fillStyle = P.sandDeep; ctx.fillRect(bx + 1, by + 1, 1, 1) }
            else if (h > 0.955) { ctx.fillStyle = P.sandLit; ctx.fillRect(bx + 2, by + 3, 1, 1) }
        }
    }

    // the wadi — a dry riverbed winding north, fords the track below the depot
    const wadi = [[60, 1580], [140, 1300], [118, 1050], [200, 820], [178, 600], [262, 380], [238, 160], [300, 30]]
    const strokePath = (pts, width, col) => {
        ctx.strokeStyle = col
        ctx.lineWidth = width
        ctx.lineJoin = 'round'
        ctx.lineCap = 'round'
        ctx.beginPath()
        ctx.moveTo(pts[0][0], pts[0][1])
        for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1])
        ctx.stroke()
    }
    strokePath(wadi, 34, P.sandDeep)   // the bank's shade
    strokePath(wadi, 26, P.wadi)       // the bed
    strokePath(wadi, 8, P.wadiLit)     // the sand the wind left in the middle
    for (let i = 0; i < 90; i++) {     // pebbles along the bed
        const t = rnd()
        const seg = Math.min(wadi.length - 2, Math.floor(t * (wadi.length - 1)))
        const ft = t * (wadi.length - 1) - seg
        const px = wadi[seg][0] + (wadi[seg + 1][0] - wadi[seg][0]) * ft + (rnd() - 0.5) * 18
        const py = wadi[seg][1] + (wadi[seg + 1][1] - wadi[seg][1]) * ft + (rnd() - 0.5) * 18
        ctx.fillStyle = rnd() < 0.5 ? P.pebble : P.rockDark
        ctx.fillRect(Math.round(px), Math.round(py), rnd() < 0.3 ? 2 : 1, 1)
    }

    // the track: LZ → DEPOT F1 → the mast compound, with a wobble and ties
    const leg = (a, b, out) => {
        const dx = b[0] - a[0], dy = b[1] - a[1]
        const len = Math.hypot(dx, dy)
        const nx = -dy / len, ny = dx / len
        const steps = Math.max(4, Math.round(len / 34))
        for (let i = 0; i <= steps; i++) {
            const t = i / steps
            const wob = Math.sin(t * 9.1 + a[0]) * 7
            out.push([a[0] + dx * t + nx * wob, a[1] + dy * t + ny * wob])
        }
    }
    const track = []
    leg([360, 1596], [MAP.start.x, MAP.start.y], track)
    leg([MAP.start.x, MAP.start.y], [MAP.depot.x, MAP.depot.y], track)
    leg([MAP.depot.x, MAP.depot.y], [MAP.mast.x, MAP.mast.y], track)
    strokePath(track, 12, P.trackEdge)
    strokePath(track, 9, P.track)
    ctx.fillStyle = P.trackEdge // ties
    for (let i = 2; i < track.length - 1; i += 2) {
        ctx.fillRect(Math.round(track[i][0]) - 1, Math.round(track[i][1]) - 1, 2, 2)
    }

    // scatter: rocks and scrub, kept off the three objectives
    const clearOf = (x, y) => {
        const near = (p, r) => Math.hypot(x - p.x, y - p.y) < r
        return !near(MAP.start, 74) && !near(MAP.depot, 86) && !near(MAP.mast, 96)
    }
    for (let i = 0; i < 240; i++) {
        const x = 16 + rnd() * (CFG.WORLD_W - 32)
        const y = 16 + rnd() * (CFG.WORLD_H - 32)
        if (!clearOf(x, y)) continue
        if (rnd() < 0.48) {
            ctx.fillStyle = rnd() < 0.5 ? P.rock : P.rockDark
            const s2 = rnd() < 0.3 ? 3 : 2
            ctx.fillRect(Math.round(x), Math.round(y), s2, s2 - 1 + (rnd() < 0.4 ? 1 : 0))
            ctx.fillStyle = P.sandDeep
            ctx.fillRect(Math.round(x), Math.round(y) + s2, s2, 1) // its shade
        } else {
            ctx.strokeStyle = rnd() < 0.5 ? P.scrub : P.scrubDark
            ctx.lineWidth = 1
            ctx.beginPath()
            for (let b = 0; b < 3; b++) {
                ctx.moveTo(x, y)
                ctx.lineTo(x + (b - 1) * 2.4, y - 3 - rnd() * 2)
            }
            ctx.stroke()
        }
    }

    // the LZ paint at the insertion point — a dashed ring and the letters
    ctx.strokeStyle = P.paint
    ctx.lineWidth = 2
    ctx.setLineDash([5, 4])
    ctx.beginPath()
    ctx.arc(MAP.start.x, MAP.start.y, 26, 0, Math.PI * 2)
    ctx.stroke()
    ctx.setLineDash([])
    drawText(ctx, 'LZ', MAP.start.x - textWidth('LZ', 2) / 2, MAP.start.y - 5, 2, P.paint)

    // DEPOT F1: the pad, the drums, the pump island, the F1 paint
    const dp = MAP.depot
    ctx.fillStyle = P.concreteShade
    ctx.fillRect(dp.x - 34, dp.y - 28, 68, 56)
    ctx.fillStyle = P.concrete
    ctx.fillRect(dp.x - 32, dp.y - 26, 64, 52)
    ctx.strokeStyle = P.concreteShade // expansion joints
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(dp.x - 32, dp.y) ; ctx.lineTo(dp.x + 32, dp.y)
    ctx.moveTo(dp.x, dp.y - 26) ; ctx.lineTo(dp.x, dp.y + 26)
    ctx.stroke()
    drawText(ctx, 'F1', dp.x - 32 + 4, dp.y + 26 - 12, 2, P.paint)
    const drum = (dx, dy, col) => {
        ctx.fillStyle = P.sandDeep
        ctx.fillRect(dp.x + dx + 1, dp.y + dy + 1, 8, 10) // its shade
        ctx.fillStyle = col
        ctx.fillRect(dp.x + dx, dp.y + dy, 8, 10)
        ctx.fillStyle = 'rgba(255,255,255,0.25)'
        ctx.fillRect(dp.x + dx + 1, dp.y + dy + 1, 2, 8) // the sheen
        ctx.fillStyle = P.hudBg
        ctx.fillRect(dp.x + dx, dp.y + dy + 4, 8, 1)     // the band
    }
    drum(-26, -20, P.drum)
    drum(-16, -20, P.drumBlue)
    drum(-26, -8, P.drum)
    ctx.fillStyle = P.steelDark // the pump island
    ctx.fillRect(dp.x + 14, dp.y - 18, 12, 7)
    ctx.fillStyle = P.steel
    ctx.fillRect(dp.x + 15, dp.y - 17, 10, 5)
    ctx.fillStyle = P.amber // the pad light housing (the glow is dynamic)
    ctx.fillRect(dp.x + 26, dp.y + 18, 4, 4)

    // the mast compound's static bones: pad, sandbags, shack, mast base
    const m = MAP.mast
    ctx.fillStyle = P.concreteShade
    ctx.fillRect(m.x - 38, m.y - 34, 76, 68)
    ctx.fillStyle = P.concrete
    ctx.fillRect(m.x - 36, m.y - 32, 72, 64)
    ctx.fillStyle = P.sandShade // the sandbag arc, south side
    for (let i = 0; i < 9; i++) {
        const a = Math.PI * 0.15 + (i / 8) * Math.PI * 0.7
        ctx.beginPath()
        ctx.arc(m.x + Math.cos(a) * 30, m.y + 6 + Math.sin(a) * 22, 3.4, 0, Math.PI * 2)
        ctx.fill()
    }
    ctx.fillStyle = P.steelDark // the shack
    ctx.fillRect(m.x - 30, m.y + 8, 20, 15)
    ctx.fillStyle = P.steel
    ctx.fillRect(m.x - 29, m.y + 9, 18, 13)
    ctx.fillStyle = P.hudBg
    ctx.fillRect(m.x - 24, m.y + 13, 5, 4) // its door
    ctx.fillStyle = P.steelDark // the mast base: a lattice square
    ctx.fillRect(m.x - 7, m.y - 16, 14, 14)
    ctx.strokeStyle = P.steel
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(m.x - 7, m.y - 16) ; ctx.lineTo(m.x + 7, m.y - 2)
    ctx.moveTo(m.x + 7, m.y - 16) ; ctx.lineTo(m.x - 7, m.y - 2)
    ctx.stroke()

    // the wreck that got here first — our flavor, south-east of the compound
    const wx = 566, wy = 430
    ctx.fillStyle = 'rgba(40,26,10,0.35)'
    ctx.beginPath()
    ctx.ellipse(wx, wy, 16, 9, 0.4, 0, Math.PI * 2)
    ctx.fill() // the scorch
    ctx.save()
    ctx.translate(wx, wy)
    ctx.rotate(0.4)
    ctx.fillStyle = P.rockDark
    ctx.fillRect(-9, -4, 18, 8)
    ctx.fillStyle = P.hudBg
    ctx.fillRect(-6, -2, 9, 4)
    ctx.fillRect(5, -3, 3, 6)
    ctx.restore()

    terrainCache = cv
    return cv
}

// ------------------------------------------------------------- the world ----
// Per-frame world ink, in screen space (the camera came off before the call).
// Order: depot glow, the mast, shells, the helicopter on top.

export function paintWorld(ctx, s, tick, cam, terrain) {
    ctx.drawImage(terrain, cam.x, cam.y, W, H, 0, 0, W, H)
    drawDepotGlow(ctx, s, tick, cam)
    drawMast(ctx, s, tick, cam)
    drawObjectives(ctx, s, tick, cam)
    drawSams(ctx, s, tick, cam)
    drawShells(ctx, s, cam)
    drawMissiles(ctx, s, cam)
    drawHeli(ctx, s, tick, cam)
    drawDust(ctx, s, tick, cam)
}

// #11999 gap 4 — the basin breathes: wind-borne sand streaks and a few haze
// blobs drift between the camera and the world. Screen-wrapped off the world
// grid so a pan never snaps a mote; pure atmosphere — no sim state, no input.
const DUST = (() => {
    const rnd = mulberry32(20261228)
    const out = []
    for (let i = 0; i < 30; i++) {
        out.push({
            x: rnd() * (W + 40), y: rnd() * (H + 40),
            spd: 0.5 + rnd() * 1.1, len: 5 + Math.floor(rnd() * 10),
            a: 0.10 + rnd() * 0.10, haze: rnd() < 0.22, r: 1.5 + rnd() * 2,
        })
    }
    return out
})()

function drawDust(ctx, s, tick, cam) {
    const spanX = W + 40, spanY = H + 40
    for (const d of DUST) {
        const px = ((d.x + tick * d.spd - cam.x) % spanX + spanX) % spanX - 20
        const py = ((d.y - cam.y * 0.25) % spanY + spanY) % spanY - 20
        if (d.haze) {
            ctx.fillStyle = `rgba(236,201,135,${(d.a * 0.6).toFixed(3)})`
            ctx.beginPath()
            ctx.arc(px, py, d.r, 0, Math.PI * 2)
            ctx.fill()
        } else {
            ctx.fillStyle = `rgba(236,201,135,${d.a.toFixed(3)})`
            ctx.fillRect(px, py, d.len, 1)
        }
    }
}

// --------------------------------------------------------- the pickets ----
// A SAM site, our own design: a sandbag ring on a concrete pad, two launcher
// rails fixed on the sky they fear, and a radar dish that never stops
// turning — until it does. A locked site paints its envelope: a dashed red
// ring the ship is not allowed to linger in, plus the tracking diamond.
function drawSams(ctx, s, tick, cam) {
    for (const sm of s.sams) {
        const sx = sm.x - cam.x, sy = sm.y - cam.y
        if (sx < -130 || sx > W + 130 || sy < -130 || sy > H + 130) continue

        // the RWR paint: a locked site's envelope, dashed and breathing
        if (sm.alive && sm.lock > 0) {
            ctx.save()
            ctx.strokeStyle = `rgba(240,48,48,${0.32 + 0.18 * Math.sin(tick * 0.25)})`
            ctx.lineWidth = 1
            ctx.setLineDash([6, 6])
            ctx.beginPath()
            ctx.arc(sx, sy, CFG.SAM_R, 0, Math.PI * 2)
            ctx.stroke()
            ctx.setLineDash([])
            // the tracking diamond, blinking on the site
            if ((tick % 12) < 7) {
                ctx.fillStyle = P.beacon
                ctx.save()
                ctx.translate(sx, sy - 24)
                ctx.rotate(Math.PI / 4)
                ctx.fillRect(-2.5, -2.5, 5, 5)
                ctx.restore()
            }
            ctx.restore()
        }

        if (!sm.alive) {
            // the ruin: a blown pad, a twisted rail, a hot center still
            // breathing — the smoke rides in from the shell's own burst
            ctx.fillStyle = 'rgba(30,18,4,0.22)'
            ctx.beginPath()
            ctx.ellipse(sx + 6, sy - 5, 15, 9, 0, 0, Math.PI * 2)
            ctx.fill()
            ctx.fillStyle = P.rockDark
            ctx.fillRect(sx - 11, sy - 3, 6, 4)
            ctx.fillRect(sx + 4, sy + 2, 7, 3)
            ctx.fillRect(sx - 3, sy + 5, 4, 4)
            ctx.strokeStyle = P.steelDark
            ctx.lineWidth = 2
            ctx.beginPath()
            ctx.moveTo(sx - 5, sy + 1)
            ctx.lineTo(sx + 8, sy - 8)
            ctx.stroke()
            ctx.fillStyle = (tick % 16) < 8 ? P.fire2 : P.fire3
            ctx.fillRect(sx - 1, sy - 2, 3, 2)
            continue
        }

        // the shadow (the sun is south-west: it sits north-east, the law)
        ctx.fillStyle = 'rgba(30,18,4,0.22)'
        ctx.beginPath()
        ctx.ellipse(sx + 7, sy - 6, 15, 9, 0, 0, Math.PI * 2)
        ctx.fill()
        // the pad: concrete, ringed with sandbags
        ctx.fillStyle = P.concreteShade
        ctx.beginPath()
        ctx.arc(sx, sy, 17, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = P.concrete
        ctx.beginPath()
        ctx.arc(sx, sy, 14, 0, Math.PI * 2)
        ctx.fill()
        for (let i = 0; i < 8; i++) {
            const a = (i / 8) * Math.PI * 2 + 0.4
            ctx.fillStyle = i % 2 ? P.sandShade : P.sandDeep
            ctx.beginPath()
            ctx.arc(sx + Math.cos(a) * 15, sy + Math.sin(a) * 15, 3.4, 0, Math.PI * 2)
            ctx.fill()
        }
        // the launcher: a mount and two rails, fixed on the sky
        ctx.fillStyle = P.hullDark
        ctx.fillRect(sx - 5, sy - 3, 10, 7)
        ctx.strokeStyle = P.steelDark
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(sx - 3, sy - 2)
        ctx.lineTo(sx - 8, sy - 13)
        ctx.moveTo(sx + 3, sy - 2)
        ctx.lineTo(sx + 8, sy - 13)
        ctx.stroke()
        // the dish: it never stops turning — edge-on twice a cycle, like the
        // tail rotor; a locked site's beacon rides above it
        ctx.save()
        ctx.translate(sx, sy - 7)
        const w = Math.max(1, Math.abs(Math.cos(tick * 0.11)) * 6)
        ctx.strokeStyle = P.steel
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.ellipse(0, 0, w, 2.5, 0, 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
        if (sm.lock > 0 && (tick % 12) < 6) {
            ctx.fillStyle = P.beacon
            ctx.fillRect(sx - 1, sy - 18, 2, 2)
        }
    }
}

// the missile: a dart with the burn glowing at its tail and three ghosts of
// smoke behind it. After burnout the glow dies — the ship out-flew the motor.
function drawMissiles(ctx, s, cam) {
    for (const m of s.missiles) {
        const sx = m.x - cam.x, sy = m.y - cam.y
        if (sx < -24 || sx > W + 24 || sy < -24 || sy > H + 24) continue
        for (let i = 1; i <= 3; i++) {
            ctx.globalAlpha = 0.28 / i
            ctx.fillStyle = '#cfc8b8'
            ctx.fillRect(sx - m.vx * i * 3 - 1.5, sy - m.vy * i * 3 - 1.5, 3, 3)
        }
        ctx.globalAlpha = 1
        ctx.save()
        ctx.translate(sx, sy)
        ctx.rotate(m.face)
        ctx.fillStyle = m.burn > 0 ? P.fire1 : P.steelDark
        ctx.fillRect(-6, -1, 3, 2)
        ctx.fillStyle = P.steel
        ctx.fillRect(-3, -1.5, 6, 3)
        ctx.fillStyle = P.tracerCore
        ctx.beginPath()
        ctx.moveTo(5, 0)
        ctx.lineTo(2, -1.5)
        ctx.lineTo(2, 1.5)
        ctx.closePath()
        ctx.fill()
        ctx.restore()
    }
}

function drawDepotGlow(ctx, s, tick, cam) {
    const h = s.heli
    const dd = Math.hypot(h.x - MAP.depot.x, h.y - MAP.depot.y)
    if (dd > CFG.DEPOT_R + 6) return
    const sx = MAP.depot.x - cam.x, sy = MAP.depot.y - cam.y
    const pulse = 0.75 + 0.25 * Math.sin(tick * 0.18)
    ctx.strokeStyle = `rgba(240,160,32,${0.55 * pulse})`
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.arc(sx, sy, CFG.DEPOT_R * (0.92 + 0.08 * pulse), 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = `rgba(240,160,32,${0.8 * pulse})` // the pad light, lit
    ctx.fillRect(sx + 26, sy + 18, 4, 4)
}

function drawMast(ctx, s, tick, cam) {
    const m = s.mast
    const sx = m.x - cam.x, sy = m.y - cam.y
    if (sx < -60 || sx > W + 60 || sy < -60 || sy > H + 60) return
    if (!m.alive) {
        // the ruin: shards, a hot center, smoke rides in from the shell
        ctx.fillStyle = P.rockDark
        ctx.fillRect(sx - 8, sy - 12, 5, 4)
        ctx.fillRect(sx + 2, sy - 6, 6, 3)
        ctx.fillRect(sx - 3, sy + 2, 4, 5)
        ctx.fillStyle = P.steelDark
        ctx.fillRect(sx - 1, sy - 16, 2, 10)
        ctx.fillStyle = (tick % 16) < 8 ? P.fire2 : P.fire3
        ctx.fillRect(sx - 2, sy - 4, 4, 3)
        return
    }
    // the tower's shadow, long toward the north-east (the sun is south-west)
    ctx.fillStyle = 'rgba(30,18,4,0.22)'
    ctx.beginPath()
    ctx.moveTo(sx - 4, sy - 10)
    ctx.lineTo(sx + 18, sy - 30)
    ctx.lineTo(sx + 24, sy - 24)
    ctx.lineTo(sx + 4, sy - 4)
    ctx.closePath()
    ctx.fill()
    // the tower itself: it leans with its shadow — a tall thing, read top-down
    const lean = 0.55
    ctx.strokeStyle = P.steelDark
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(sx, sy - 8)
    ctx.lineTo(sx + 14 * lean, sy - 8 - 22)
    ctx.stroke()
    ctx.strokeStyle = P.steel // the lattice braces
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let i = 0; i < 3; i++) {
        const t0 = i / 3, t1 = (i + 1) / 3
        const x0 = sx + 14 * lean * t0, y0 = sy - 8 - 22 * t0
        const x1 = sx + 14 * lean * t1, y1 = sy - 8 - 22 * t1
        ctx.moveTo(x0, y0) ; ctx.lineTo(x1 - 3, y1)
        ctx.moveTo(x0 + 3, y0) ; ctx.lineTo(x1, y1)
    }
    ctx.stroke()
    // the beacon: it blinks, because everything that moves animates
    const bx = sx + 14 * lean, by = sy - 30
    const on = (tick % 40) < 20
    ctx.fillStyle = on ? P.beacon : '#701818'
    ctx.fillRect(bx - 1, by - 2, 3, 3)
    if (on) {
        ctx.fillStyle = 'rgba(240,48,48,0.25)'
        ctx.fillRect(bx - 3, by - 4, 7, 7)
    }
    // the dishes: one turns, slowly, watching the basin
    const dish = (dx, dy, r, spin) => {
        ctx.fillStyle = 'rgba(30,18,4,0.2)'
        ctx.beginPath() ; ctx.arc(dx + 3, dy + 3, r, 0, Math.PI * 2) ; ctx.fill()
        ctx.fillStyle = P.steel
        ctx.beginPath() ; ctx.arc(dx, dy, r, 0, Math.PI * 2) ; ctx.fill()
        ctx.strokeStyle = P.steelDark
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(dx, dy)
        ctx.lineTo(dx + Math.cos(spin) * r, dy + Math.sin(spin) * r)
        ctx.stroke()
        ctx.fillStyle = P.steelDark
        ctx.fillRect(dx - 1, dy - 1, 2, 2)
    }
    dish(sx - 16, sy - 2, 6, tick * 0.012)
    dish(sx + 12, sy + 12, 5, -tick * 0.008 + 2)
    // damage writes itself on the compound: scorch and flame as it fails
    if (m.hp <= 6) {
        ctx.fillStyle = 'rgba(40,26,10,0.4)'
        ctx.fillRect(sx - 6, sy - 10, 7, 5)
        ctx.fillRect(sx + 4, sy + 4, 5, 4)
    }
    if (m.hp <= 3 && (tick % 12) < 6) {
        ctx.fillStyle = P.fire2
        ctx.fillRect(sx - 4, sy - 8, 3, 3)
        ctx.fillRect(sx + 6, sy + 6, 2, 2)
    }
}

// ------------------------------------------------------- the graph (s3) ----
// The objective graph's two ground sites, drawn to the same law as the mast
// and the pickets: the sun is south-west, the shadow sits north-east, and
// damage writes itself on the compound (scorch → flame → ruin). The BUNKER
// is a dugout command post — concrete, sandbagged on the basin side, a comms
// whip that blinks because command posts talk. The DUMP is an ammo depot —
// drums under a sandbag revetment, and when it dies it cooks off: that is
// what ammo dumps do, and the bonus is allowed to be loud.
function drawObjectives(ctx, s, tick, cam) {
    for (const o of s.objectives) {
        const sx = o.x - cam.x, sy = o.y - cam.y
        if (sx < -60 || sx > W + 60 || sy < -60 || sy > H + 60) continue
        if (o.id === 'BUNKER') drawBunker(ctx, o, sx, sy, tick)
        else drawDump(ctx, o, sx, sy, tick)
    }
}

function drawBunker(ctx, o, sx, sy, tick) {
    if (!o.alive) {
        // the ruin: a collapsed slab, bent rebar, a hot center still breathing
        ctx.fillStyle = 'rgba(30,18,4,0.22)'
        ctx.beginPath()
        ctx.ellipse(sx + 7, sy - 5, 17, 10, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = P.concreteShade
        ctx.fillRect(sx - 12, sy - 6, 9, 7)
        ctx.fillRect(sx + 2, sy - 2, 8, 6)
        ctx.fillStyle = P.rockDark
        ctx.fillRect(sx - 4, sy + 3, 6, 4)
        ctx.fillRect(sx + 6, sy - 8, 4, 3)
        ctx.strokeStyle = P.steelDark
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.moveTo(sx - 2, sy - 4)
        ctx.lineTo(sx + 5, sy - 12)
        ctx.moveTo(sx + 3, sy + 2)
        ctx.lineTo(sx + 9, sy - 5)
        ctx.stroke()
        ctx.fillStyle = (tick % 16) < 8 ? P.fire2 : P.fire3
        ctx.fillRect(sx - 1, sy - 2, 3, 2)
        return
    }
    // the shadow (the sun is south-west: it sits north-east, the law)
    ctx.fillStyle = 'rgba(30,18,4,0.22)'
    ctx.beginPath()
    ctx.ellipse(sx + 8, sy - 6, 18, 10, 0, 0, Math.PI * 2)
    ctx.fill()
    // the dugout: a concrete slab, sandbagged on the south face — the side
    // the basin opens, the side the ship comes in on
    ctx.fillStyle = P.concreteShade
    ctx.beginPath()
    ctx.arc(sx, sy, 16, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = P.concrete
    ctx.fillRect(sx - 11, sy - 9, 22, 16)
    ctx.fillStyle = P.paint
    ctx.fillRect(sx - 11, sy - 9, 22, 2)
    for (let i = 0; i < 5; i++) {
        const a = Math.PI * (0.15 + (i / 4) * 0.7)
        ctx.fillStyle = i % 2 ? P.sandShade : P.sandDeep
        ctx.beginPath()
        ctx.arc(sx + Math.cos(a) * 15, sy + Math.sin(a) * 15, 3, 0, Math.PI * 2)
        ctx.fill()
    }
    // the firing slit: dark, facing the basin
    ctx.fillStyle = '#1a1408'
    ctx.fillRect(sx - 6, sy + 4, 12, 3)
    // the comms whip: it blinks, because everything that commands animates
    ctx.strokeStyle = P.steelDark
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(sx + 6, sy - 8)
    ctx.lineTo(sx + 9, sy - 20)
    ctx.stroke()
    const on = (tick % 36) < 18
    ctx.fillStyle = on ? P.beacon : '#701818'
    ctx.fillRect(sx + 8, sy - 22, 2, 2)
    if (on) {
        ctx.fillStyle = 'rgba(240,48,48,0.22)'
        ctx.fillRect(sx + 6, sy - 24, 6, 6)
    }
    // damage writes itself on the compound
    if (o.hp <= 2) {
        ctx.fillStyle = 'rgba(40,26,10,0.4)'
        ctx.fillRect(sx - 8, sy - 6, 6, 4)
        ctx.fillRect(sx + 3, sy - 2, 5, 4)
    }
    if (o.hp <= 1 && (tick % 12) < 6) {
        ctx.fillStyle = P.fire2
        ctx.fillRect(sx - 3, sy - 4, 3, 3)
        ctx.fillRect(sx + 5, sy + 1, 2, 2)
    }
}

function drawDump(ctx, o, sx, sy, tick) {
    if (!o.alive) {
        // cooked off: blackened drums, twisteds, embers still walking
        ctx.fillStyle = 'rgba(30,18,4,0.25)'
        ctx.beginPath()
        ctx.ellipse(sx + 6, sy - 5, 15, 9, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = P.drumDark
        ctx.fillRect(sx - 10, sy - 2, 6, 7)
        ctx.fillStyle = P.rockDark
        ctx.fillRect(sx + 1, sy + 2, 7, 4)
        ctx.fillRect(sx - 3, sy - 7, 5, 4)
        ctx.strokeStyle = P.steelDark
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.moveTo(sx - 6, sy + 4)
        ctx.lineTo(sx + 4, sy - 6)
        ctx.stroke()
        for (let i = 0; i < 3; i++) {
            if ((tick + i * 5) % 14 < 7) {
                ctx.fillStyle = i % 2 ? P.fire2 : P.fire3
                ctx.fillRect(sx - 5 + i * 5, sy - 1 - (i % 2), 2, 2)
            }
        }
        return
    }
    // the shadow (north-east, the law)
    ctx.fillStyle = 'rgba(30,18,4,0.22)'
    ctx.beginPath()
    ctx.ellipse(sx + 6, sy - 5, 15, 9, 0, 0, Math.PI * 2)
    ctx.fill()
    // the revetment: sandbags on the north arc, the open side to the south —
    // where the drums throw when they cook
    for (let i = 0; i < 6; i++) {
        const a = Math.PI * (1.05 + (i / 5) * 0.9)
        ctx.fillStyle = i % 2 ? P.sandShade : P.sandDeep
        ctx.beginPath()
        ctx.arc(sx + Math.cos(a) * 14, sy + Math.sin(a) * 14, 3, 0, Math.PI * 2)
        ctx.fill()
    }
    // the cargo: red drums and a crated stack
    ctx.fillStyle = P.drum
    ctx.fillRect(sx - 9, sy - 6, 7, 9)
    ctx.fillStyle = P.drumDark
    ctx.fillRect(sx - 9, sy - 6, 7, 2)
    ctx.fillStyle = P.drum
    ctx.fillRect(sx - 1, sy - 2, 7, 9)
    ctx.fillStyle = P.drumDark
    ctx.fillRect(sx - 1, sy - 2, 7, 2)
    ctx.fillStyle = P.sandDeep
    ctx.fillRect(sx - 4, sy + 4, 8, 5)
    ctx.strokeStyle = P.rockDark
    ctx.lineWidth = 1
    ctx.strokeRect(sx - 4, sy + 4, 8, 5)
    // damage: one drum scorched, a flame walks it
    if (o.hp <= 1 && (tick % 12) < 6) {
        ctx.fillStyle = 'rgba(40,26,10,0.45)'
        ctx.fillRect(sx - 9, sy - 6, 7, 4)
        ctx.fillStyle = P.fire2
        ctx.fillRect(sx - 6, sy - 8, 3, 3)
    }
}

function drawShells(ctx, s, cam) {
    for (const sh of s.shells) {
        const sx = sh.x - cam.x, sy = sh.y - cam.y
        if (sx < -8 || sx > W + 8 || sy < -8 || sy > H + 8) continue
        ctx.strokeStyle = P.tracer
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(sx, sy)
        ctx.lineTo(sx - sh.vx * 2.2, sy - sh.vy * 2.2)
        ctx.stroke()
        ctx.fillStyle = P.tracerCore
        ctx.fillRect(sx - 1, sy - 1, 2, 2)
    }
}

function drawHeli(ctx, s, tick, cam) {
    const h = s.heli
    const sx = h.x - cam.x, sy = h.y - cam.y
    // the shadow slides under it — the sun is south-west, so the shadow
    // sits north-east of the ship, and it travels with every meter flown
    ctx.save()
    ctx.translate(sx + 9, sy - 12)
    ctx.rotate(h.face + Math.PI / 2)
    ctx.fillStyle = P.shadow
    ctx.beginPath()
    ctx.ellipse(0, 0, 6, 10, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillRect(-1.5, 6, 3, 13) // the boom's shadow
    ctx.restore()

    ctx.save()
    ctx.translate(sx, sy)
    ctx.rotate(h.face + Math.PI / 2) // the ship faces its velocity
    // #11999 gap 2 — a 1px near-black rim under every hull part, drawn first:
    // olive-on-mid-sand melted into the basin, and the ship read as a smudge.
    // The rim gives the silhouette a hard edge in every frame of every phase.
    ctx.fillStyle = P.hullRim
    ctx.fillRect(-11, -1, 5, 8)   // pod rims
    ctx.fillRect(6, -1, 5, 8)
    ctx.fillRect(-10, -2, 20, 5)  // wing rim
    ctx.fillRect(-2.5, 4, 5, 15) // boom rim
    ctx.fillRect(-5, 14, 10, 4)  // fin rim
    ctx.beginPath()
    ctx.ellipse(0, -1, 6.5, 10.5, 0, 0, Math.PI * 2)
    ctx.fill()
    // stub wings + the rocket pods they carry (flavor; the cannon is the voice)
    ctx.fillStyle = P.hullDark
    ctx.fillRect(-9, -1, 18, 3)
    ctx.fillStyle = P.hullLight
    ctx.fillRect(-10, 0, 3, 6)
    ctx.fillRect(7, 0, 3, 6)
    // the tail boom and fin
    ctx.fillStyle = P.hullDark
    ctx.fillRect(-1.5, 4, 3, 14)
    ctx.fillRect(-4, 15, 8, 2)
    // the tail rotor: two frames, because it never stops
    ctx.strokeStyle = 'rgba(220,220,210,0.75)'
    ctx.lineWidth = 1
    ctx.beginPath()
    if ((tick % 4) < 2) { ctx.moveTo(-5, 16) ; ctx.lineTo(5, 16) }
    else { ctx.moveTo(-4, 13) ; ctx.lineTo(4, 19) }
    ctx.stroke()
    // the fuselage: hull, shade belly, canopy with a glint
    ctx.fillStyle = P.hull
    ctx.beginPath()
    ctx.ellipse(0, -1, 5.5, 9.5, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = P.hullDark
    ctx.beginPath()
    ctx.ellipse(1.6, 0, 3.4, 8, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = P.canopy
    ctx.beginPath()
    ctx.ellipse(-1, -5.5, 3.2, 3.6, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = P.glint
    ctx.fillRect(-2.4, -7.4, 2, 1)
    // the main rotor: four blades sweeping + the disc's blur
    const rot = tick * 0.52
    ctx.strokeStyle = 'rgba(210,210,200,0.07)'
    ctx.lineWidth = 15
    ctx.beginPath()
    ctx.arc(0, -1, 8.5, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = P.hullDark
    ctx.lineWidth = 1.6
    ctx.beginPath()
    for (let i = 0; i < 4; i++) {
        const a = rot + (i * Math.PI) / 2
        ctx.moveTo(0, -1)
        ctx.lineTo(Math.cos(a) * 15, -1 + Math.sin(a) * 15)
    }
    ctx.stroke()
    // #11999 gap 2 — the disc gets a crisp edge and each blade a bright trail
    // half a radian behind it: the spinning footprint then reads as "helicopter"
    // at a glance, not as four scratches on the sand.
    ctx.strokeStyle = 'rgba(226,220,198,0.30)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.arc(0, -1, 15, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(236,229,206,0.22)'
    for (let i = 0; i < 4; i++) {
        const a = rot + (i * Math.PI) / 2 - 0.55
        ctx.beginPath()
        ctx.moveTo(Math.cos(a) * 5, -1 + Math.sin(a) * 5)
        ctx.lineTo(Math.cos(a) * 14.5, -1 + Math.sin(a) * 14.5)
        ctx.stroke()
    }
    ctx.fillStyle = P.steelDark
    ctx.fillRect(-1, -2, 2, 2) // the mast head
    ctx.restore()
}

// ------------------------------------------------------------- the HUD ----
// The bottom strip: fuel, the rack, the score; the ticker above it carries
// HORIZON BASE. The top corners stay clear (the corner-clearance law).

export function paintHud(ctx, s, ticker) {
    ctx.fillStyle = P.hudBg
    ctx.fillRect(0, 198, W, H - 198)
    ctx.fillStyle = P.hudLine
    ctx.fillRect(0, 198, W, 1)
    ctx.fillStyle = 'rgba(217,179,106,0.35)'
    ctx.fillRect(0, 199, W, 1)

    // FUEL — the bar that owns the mission
    drawText(ctx, 'FUEL', 6, 203, 1, P.textDim)
    const frac = Math.max(0, Math.min(1, s.fuel / CFG.FUEL_MAX))
    ctx.fillStyle = P.hudLine
    ctx.fillRect(32, 201, 66, 10)
    const low = s.fuel < CFG.FUEL_LOW
    const blink = low && (s.tick % 30) < 15
    ctx.fillStyle = blink ? P.fuelLo : frac > 0.5 ? P.fuelHi : frac > 0.25 ? P.fuelMid : P.fuelLo
    ctx.fillRect(33, 202, Math.round(64 * frac), 8)
    drawText(ctx, String(Math.max(0, Math.round(s.fuel))).padStart(3, ' '), 102, 203, 1, low ? P.fuelLo : P.text)

    // RACK — the pips are the economy, spent ones stay visible as ghosts
    drawText(ctx, 'RACK', 138, 203, 1, P.textDim)
    for (let i = 0; i < CFG.RACK; i++) {
        ctx.fillStyle = i < s.rack ? P.amber : 'rgba(240,160,32,0.18)'
        ctx.fillRect(166 + i * 4, 202, 2, 8)
    }

    // SCORE — right-aligned, six places
    const score = String(s.score).padStart(6, '0')
    drawText(ctx, score, W - 6 - textWidth(score, 1), 203, 1, P.text)
    drawText(ctx, 'SCORE', W - 6 - textWidth(score, 1) - textWidth('SCORE ', 1) - 4, 203, 1, P.textDim)

    // the ticker: HORIZON BASE, one message at a time, or the objective
    if (ticker && ticker.ttl > 0) {
        const alpha = ticker.ttl > 40 ? 1 : ticker.ttl / 40
        ctx.globalAlpha = alpha
        drawTextSh(ctx, ticker.msg, 6, 214, 1, P.amber)
        ctx.globalAlpha = 1
    } else {
        // the graph's standing order (slice 3): BOTH primaries, in whatever
        // order the player owns. The longest line ends at x≈143 — clear of
        // the RWR at 254 and the plate strip at 287.
        const bunk = s.objectives.find((o) => o.id === 'BUNKER')
        const obj = !s.mast.alive && !bunk.alive ? 'BASIN CLEAR — BOTH PRIMARIES DOWN'
            : s.mast.alive && bunk.alive ? 'OBJECTIVE: MAST + BUNKER — BOTH'
            : s.mast.alive ? 'OBJECTIVE: KNOCK THE MAST DOWN' : 'OBJECTIVE: KNOCK THE BUNKER DOWN'
        drawText(ctx, obj, 6, 214, 1, P.textDim)
    }
    // the graph plate (slice 3): live hp of all three ground sites, right of
    // the ticker — M mast, B bunker, D dump. An X burns in fire color: that
    // one is dust. The strip is 27 px wide (287..313); the RWR lamp ends at
    // 276 — this is the only slot that cannot collide.
    const segs = [
        ['M', s.mast],
        ['B', s.objectives.find((o) => o.id === 'BUNKER')],
        ['D', s.objectives.find((o) => o.id === 'DUMP')],
    ]
    let px = W - 6
    for (let i = segs.length - 1; i >= 0; i--) {
        const str = `${segs[i][0]}${segs[i][1].alive ? segs[i][1].hp : 'X'}`
        px -= textWidth(str, 1)
        drawText(ctx, str, px, 214, 1, segs[i][1].alive ? P.textDim : P.fire2)
        px -= 3
    }

    // RWR — the warning receiver, left of the plate: the lamp blinks while
    // any picket has the ship on radar (a lock lit, or a missile in the air).
    // Dark = you are nobody's problem. The longest ticker line ends at x≈245,
    // the plate starts at x≈291 — this is the only slot that cannot collide.
    const rwrOn = s.rwr === true
    drawText(ctx, 'RWR', 254, 214, 1, rwrOn ? P.fire2 : P.textDim)
    ctx.fillStyle = rwrOn && (s.tick % 20) < 12 ? P.beacon : P.hudLine
    ctx.fillRect(269, 213, 7, 7)
}

// the edge arrow — the basin is bigger than the screen, and the objective
// is marked the way base marks it: an amber chevron at the screen's edge.
// The graph (slice 3): base marks the nearest ALIVE primary — the mast or
// the bunker — and the depot only when the tank says so. All primaries down:
// there is nothing left to mark.
export function paintObjectiveArrow(ctx, s, cam) {
    const h = s.heli
    let target = null
    if (s.fuel < 65 && Math.hypot(h.x - MAP.depot.x, h.y - MAP.depot.y) > CFG.DEPOT_R) {
        target = MAP.depot
    } else {
        const cands = []
        if (s.mast.alive) cands.push(MAP.mast)
        for (const o of s.objectives) {
            if (o.kind === 'primary' && o.alive) cands.push(o)
        }
        if (cands.length) {
            target = cands.reduce((best, c) =>
                Math.hypot(c.x - h.x, c.y - h.y) < Math.hypot(best.x - h.x, best.y - h.y) ? c : best)
        }
    }
    if (!target) return
    const tx = target.x - cam.x, ty = target.y - cam.y
    if (tx > 8 && tx < W - 8 && ty > 8 && ty < H - 8) return // on screen: no arrow
    const hx = h.x - cam.x, hy = h.y - cam.y
    const ang = Math.atan2(ty - hy, tx - hx)
    // clamp the arrow to the screen's edge ring, around the ship
    const mx = Math.max(16, Math.min(W - 16, hx + Math.cos(ang) * 120))
    const my = Math.max(16, Math.min(H - 16, hy + Math.sin(ang) * 120))
    ctx.save()
    ctx.translate(mx, my)
    ctx.rotate(ang)
    ctx.fillStyle = 'rgba(240,160,32,0.9)'
    ctx.beginPath()
    ctx.moveTo(6, 0)
    ctx.lineTo(-4, -4)
    ctx.lineTo(-4, 4)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
}