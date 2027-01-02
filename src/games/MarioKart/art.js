// SUPER MARIO KART — runtime art. The SNES palette, the Mode 7 ground
// texture, and every sprite are painted in code; no assets.
//
// The ground is built from the track DATA in track.js (a closed centerline):
// the same annuli the sim's surfaceAt() reads (road / kerb / grass / wall)
// are painted as concentric strokes, so what you see is what you drive. The
// palette is NAMED (SNES below) — the #226 art fix lives in it, and
// scripts/kartcheck.mjs asserts the road is grey, not the old tan.
//
// Node-safe on import: nothing here touches `document` until a paint
// function is CALLED, so the check can import SNES / KART and grade the
// contract without a browser.

import { MARIO, TX, TY, ROAD_R, KERB_R, WALL_R } from './track.js'

// Pack a CSS hex color (#rrggbb) into the little-endian uint32 layout of
// ImageData.data: R | G<<8 | B<<16 | A<<24. The sky-band literals used to
// be written as CSS hex straight into the px buffer (#7097), which swapped
// R and B — the "red" roof trim painted blue. Colors for the raw pixel
// buffer go through here, so the CSS hex you write is what gets painted.
export const pack = (hex, alpha = 255) => {
    const n = parseInt(hex.slice(1), 16)
    const r = (n >> 16) & 0xff, g = (n >> 8) & 0xff, b = n & 0xff
    return ((alpha << 24) | (b << 16) | (g << 8) | r) >>> 0
}

// A named SNES-style palette (~16 scene colours + the kart's structural
// greys). Every color the renderer uses is a role, never a literal, so a
// "make the road grey" change is one line and the harness can pin it.
export const SNES = {
    // asphalt
    road:      '#8a8a92',   // the road — GREY (the whole point of #226)
    roadShade: '#66666e',   // worn edges / wear
    // the continuous red/white rumble kerb
    kerbRed:   '#d82800',
    kerbWhite: '#f8f8f8',
    // track features
    dash:      '#f8d800',   // dash panel
    dashEdge:  '#d85800',   // dash arrows
    slick:     '#181820',   // oil slick — the stain the road keeps (#11165 item 6)
    startA:    '#f8f8f8',   // start line
    startB:    '#181818',
    // the ground beyond the barrier
    grass:     '#30a028',
    grassDark: '#289020',
    grassGrain:'#248018',
    // the low barrier ring
    barrier:   '#3a3a46',
    barrierTop:'#c8c8d2',
    // the far ridge band lives in track.js's per-course sky tables now
    // (#11411: the strata mask is shared geometry, the colors are course
    // data — SKY_DAY carries the day browns this palette used to hold).
    // trackside trees
    trunk:     '#784818',
    leaf:      '#186810',
    leafLight: '#208018',
    // the castle's colonnade (#11411 stage 1): stone roles for the pillar
    // sprite BOWSER CASTLE 1 wears — the keep's own masonry, never a
    // borrowed sprite
    stone:     '#685868',
    stoneDark: '#483c48',
    stoneLight:'#887888',
    ember:     '#e06010',
    emberLight:'#f8a030',
    // the kart's own structure
    wheel:     '#141418',
    wheelHub:  '#9a9aa2',
    bumper:    '#2a2a34',   // the rear bumper
    exhaust:   '#20202a',   // exhaust pipes + the steering wheel
    outline:   '#101018',
    skin:      '#f0c090',   // the driver's face and hands
}

// The kart's aspect contract: WIDER than tall. The sprite bank is
// [steering pose][rev frame] — three steering poses (left / straight /
// right) each with a two-frame rev cycle, so "wider than tall" and "it
// animates" are both one number the harness can pin.
export const KART = { w: 76, h: 54, frames: 3 }

const SPR = new Map()
function sprite(key, w, h, draw) {
    if (SPR.has(key)) return SPR.get(key)
    const c = document.createElement('canvas')
    c.width = w; c.height = h
    const g = c.getContext('2d')
    g.imageSmoothingEnabled = false
    draw(g, w, h)
    SPR.set(key, c)
    return c
}

// #12566: the hex-returning twin of shade() — the sky tables pack hex, so
// the cloud ramp (lit crown / body / shaded belly) needs a hex out.
export function shadeHex(hex, k) {
    const n = parseInt(hex.slice(1), 16)
    const r = Math.min(255, Math.round(((n >> 16) & 255) * k))
    const g = Math.min(255, Math.round(((n >> 8) & 255) * k))
    const b = Math.min(255, Math.round((n & 255) * k))
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)
}

function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16)
    const r = Math.min(255, Math.round(((n >> 16) & 255) * k))
    const g = Math.min(255, Math.round(((n >> 8) & 255) * k))
    const b = Math.min(255, Math.round((n & 255) * k))
    return `rgb(${r},${g},${b})`
}

function roundRect(g, x, y, w, h, r) {
    g.beginPath()
    g.moveTo(x + r, y)
    g.arcTo(x + w, y, x + w, y + h, r)
    g.arcTo(x + w, y + h, x, y + h, r)
    g.arcTo(x, y + h, x, y, r)
    g.arcTo(x, y, x + w, y, r)
    g.closePath()
}

// Seeded asphalt grain for the Mode 7 ground (ART.md bar 3 — "ground has
// grain"): a 2x2-block speckle plus a coarser wear-patch layer. Pure and
// node-safe, so kartcheck can pin its density and luminance neutrality
// without a browser: symmetric ±5 speckle and ±3 patches keep the mean at
// zero, so the road still grades as grey asphalt (#226's pin) while the
// surface stops reading as a flat slab.
export function grainShift(px, py) {
    const h = (px * 73 + py * 1597 + ((px * py) & 63)) >>> 0
    const cell = (((px >> 4) * 2654435761) ^ ((py >> 4) * 40503)) >>> 0
    const speck = h % 100
    let k = 0
    if (speck < 17) k = -5
    else if (speck < 34) k = 5
    const c = cell % 100
    let p = 0
    if (c < 14) p = -3
    else if (c >= 86) p = 3
    return k + p
}

// ---- the Mode 7 ground: one 2048² texture per course, painted on demand ----
//
// Concentric strokes, WIDEST first. Each stroke is centred on the centerline,
// so a narrower stroke drawn later paints the centre of the last and leaves
// its outer annulus. The order below is therefore the ring order from the
// outer grass in to the road:
//   [WALL_R-6, WALL_R]  barrierTop   (the low wall's light top rail)
//   [KERB_R,   WALL_R-6] barrier     (the low wall's dark body)
//   [ROAD_R,   KERB_R]  kerbWhite + kerbRed dashes  (the rumble strip)
//   [ROAD_R-4, ROAD_R]  roadShade    (worn edges, both sides)
//   [0,        ROAD_R-4] road        (grey asphalt)
//
// #11343: buildGround takes the COURSE. Every color is a role read from
// `pal` — SNES, with the course's palette overrides laid over it (MARIO has
// none; DONUT PLAINS paints brighter greens and a white fence). The road
// stays grey on every course: asphalt is the franchise law (#226), and the
// grain pass below still rides SNES.road's exact #8a8a92.
export function buildGround(trk = MARIO) {
    const c = document.createElement('canvas')
    c.width = TX; c.height = TY
    const x = c.getContext('2d')
    const pal = { ...SNES, ...(trk.palette || {}) }

    // grass base: checker + grain, the infield and everything beyond the wall
    x.fillStyle = pal.grass; x.fillRect(0, 0, TX, TY)
    x.fillStyle = pal.grassDark
    for (let gy = 0; gy < TY; gy += 64) for (let gx = ((gy / 64) % 2) * 64; gx < TX; gx += 128) x.fillRect(gx, gy, 64, 64)
    x.fillStyle = pal.grassGrain
    for (let i = 0; i < TX * TY / 900; i++) x.fillRect((i * 149) % TX, (i * 383) % TY, 2, 3)

    // #11343: DONUT PLAINS' river — a water band the centerline crosses on
    // the west side. Painted after the grass and BEFORE the road strokes:
    // the asphalt paints over the band where it crosses, so the crossings
    // read as bridges and the water only ever shows off-road. Render-only —
    // the sim's surfaceAt never sees it. MARIO has no river, paints nothing.
    if (trk.river) {
        const { y0, y1 } = trk.river
        x.fillStyle = pal.water; x.fillRect(0, y0, TX, y1 - y0)
        x.fillStyle = pal.waterDeep; x.fillRect(0, y0, TX, Math.round((y1 - y0) * 0.45))
        x.fillStyle = pal.shore; x.fillRect(0, y0 - 8, TX, 8); x.fillRect(0, y1, TX, 8)
    }

    const T = trk
    const path = new Path2D()
    path.moveTo(T.pts[0].x, T.pts[0].y)
    for (let i = 1; i < T.N; i++) path.lineTo(T.pts[i].x, T.pts[i].y)
    path.closePath()
    x.lineJoin = 'round'; x.lineCap = 'round'

    // the low barrier (light top rail, then the dark body inside it)
    x.strokeStyle = pal.barrierTop; x.lineWidth = WALL_R * 2; x.stroke(path)
    x.strokeStyle = pal.barrier;    x.lineWidth = WALL_R * 2 - 12; x.stroke(path)
    // the rumble kerb: white base, then red dashes around the same band
    x.strokeStyle = pal.kerbWhite;  x.lineWidth = KERB_R * 2; x.stroke(path)
    x.setLineDash([30, 30])
    x.strokeStyle = pal.kerbRed;    x.lineWidth = KERB_R * 2; x.stroke(path)
    x.setLineDash([])
    // the road: worn grey edges, then the flat grey centre
    x.strokeStyle = pal.roadShade;  x.lineWidth = ROAD_R * 2; x.stroke(path)
    x.strokeStyle = pal.road;       x.lineWidth = ROAD_R * 2 - 8; x.stroke(path)
    // a thin dashed centre line so the grey reads as a road, not a slab
    x.setLineDash([44, 30])
    x.strokeStyle = pal.kerbWhite;  x.lineWidth = 5; x.stroke(path)
    x.setLineDash([])

    // dash panels: data-placed by arc length in track.js, painted here
    for (const b of T.BOOSTS) {
        x.save(); x.translate(b.x, b.y); x.rotate(b.a)
        x.fillStyle = pal.dash; x.fillRect(-54, -ROAD_R + 16, 108, 2 * ROAD_R - 32)
        x.fillStyle = pal.dashEdge
        for (let k = 0; k < 3; k++) {
            const cx = -36 + k * 36
            x.beginPath()
            x.moveTo(cx, -60); x.lineTo(cx + 22, 0); x.lineTo(cx, 60); x.lineTo(cx + 8, 60); x.lineTo(cx + 30, 0); x.lineTo(cx + 8, -60)
            x.closePath(); x.fill()
        }
        x.restore()
    }

    // zippers (#11411 stage 2): the rim's boost strips — narrower and hotter
    // than the dash panels, ember chevrons pointing forward along the wall
    // line (the castle's lava palette, the strip's own glow). Render-only:
    // the sim's zippers() owns the law, the texture only shows it.
    for (const z of T.ZIPPS) {
        x.save(); x.translate(z.x, z.y); x.rotate(z.a)
        x.fillStyle = '#701808'
        x.fillRect(-60, -26, 120, 52)
        x.fillStyle = '#e06010'
        x.fillRect(-58, -22, 116, 44)
        x.fillStyle = '#ffa030'
        for (let k = 0; k < 3; k++) {
            const cx = -40 + k * 36
            x.beginPath()
            x.moveTo(cx, -16); x.lineTo(cx + 20, 0); x.lineTo(cx, 16); x.lineTo(cx + 7, 16); x.lineTo(cx + 27, 0); x.lineTo(cx + 7, -16)
            x.closePath(); x.fill()
        }
        x.restore()
    }

    // ramp (#11411 stage 3): the castle's launch wedge — a stone ramp
    // spanning the road with its bright lip pointing forward along the arc,
    // the face a kart leaves over. Render-only: the sim's rampZones() owns
    // the law (launch, arc, landing), the texture only shows it.
    for (const r of T.RAMPS) {
        x.save(); x.translate(r.x, r.y); x.rotate(r.a)
        const hw = ROAD_R - 10
        const hl = r.half || 70
        x.fillStyle = pal.barrier
        x.beginPath()
        x.moveTo(-hl, -hw); x.lineTo(hl, -hw + 26); x.lineTo(hl, hw - 26); x.lineTo(-hl, hw)
        x.closePath(); x.fill()
        x.fillStyle = pal.barrierTop
        x.beginPath()
        x.moveTo(hl - 18, -hw + 24); x.lineTo(hl, -hw + 26); x.lineTo(hl, hw - 26); x.lineTo(hl - 18, hw - 24)
        x.closePath(); x.fill()
        x.strokeStyle = 'rgba(0, 0, 0, 0.25)'; x.lineWidth = 3
        for (let k = 0; k < 3; k++) {
            const cx = -hl + 26 + k * 30
            x.beginPath(); x.moveTo(cx, -hw + 22 + k * 5); x.lineTo(cx, hw - 22 - k * 5); x.stroke()
        }
        x.restore()
    }

    // oil slicks (#11165 item 6): dark stains the road keeps — a glossy pair
    // of ellipses with a wet sheen, oriented along the track like the dash
    // panels. Render-only: the sim's slicks() owns the law, the texture only
    // shows it (the render-only law keeps the stream honest).
    for (const s of T.SLICKS) {
        x.save(); x.translate(s.x, s.y); x.rotate(s.a)
        x.fillStyle = pal.slick
        x.beginPath(); x.ellipse(0, 0, 44, 28, 0, 0, Math.PI * 2); x.fill()
        x.beginPath(); x.ellipse(14, -7, 24, 16, 0, 0, Math.PI * 2); x.fill()
        x.beginPath(); x.ellipse(-16, 8, 18, 12, 0, 0, Math.PI * 2); x.fill()
        x.strokeStyle = 'rgba(120, 140, 190, 0.30)'; x.lineWidth = 3
        x.beginPath(); x.ellipse(-8, -5, 22, 11, -0.35, Math.PI * 0.85, Math.PI * 1.75); x.stroke()
        x.restore()
    }

    // start line: a checker band across the road at the gate
    const s0 = T.pts[0]
    x.save(); x.translate(s0.x, s0.y); x.rotate(s0.a)
    for (let r = 0; r < 3; r++) for (let col = 0; col < 16; col++) {
        x.fillStyle = (r + col) % 2 ? pal.startA : pal.startB
        x.fillRect(-24 + r * 16, -ROAD_R + col * 24, 16, 24)
    }
    x.restore()

    // the grandstands no longer stand on the grass as flat cards — they live
    // in the parallax background band (buildSky.stand), where the far scenery
    // belongs. The ground texture is road / kerb / barrier / grass only now.
    const img = x.getImageData(0, 0, TX, TY)

    // asphalt grain: ride ONLY the road's named grey, so kerb, dash panels,
    // the start line and the grass keep their own language untouched. Every
    // course's road IS this grey (#226 franchise law — DONUT overrides the
    // greens and the fence, never the asphalt), so one constant serves all.
    const d = img.data
    const R = 138, G = 138, B = 146   // SNES.road #8a8a92
    for (let py = 0; py < TY; py += 2) {
        for (let px = 0; px < TX; px += 2) {
            const s = grainShift(px, py)
            if (s === 0) continue
            for (let oy = 0; oy < 2; oy++) {
                const row = (py + oy) * TX
                for (let ox = 0; ox < 2; ox++) {
                    const i = (row + px + ox) * 4
                    if (Math.abs(d[i] - R) > 2 || Math.abs(d[i + 1] - G) > 2 || Math.abs(d[i + 2] - B) > 2) continue
                    const v = d[i] + s
                    d[i] = v < 0 ? 0 : v > 255 ? 255 : v
                    const v2 = d[i + 1] + s
                    d[i + 1] = v2 < 0 ? 0 : v2 > 255 ? 255 : v2
                    const v3 = d[i + 2] + s
                    d[i + 2] = v3 < 0 ? 0 : v3 > 255 ? 255 : v3
                }
            }
        }
    }
    return img
}

// ---- sky: a fixed parallax mask, sampled against the camera heading ----
export function buildSky() {
    const mtn = new Float32Array(512)
    for (let i = 0; i < 512; i++) {
        const t = (i / 512) * Math.PI * 2
        mtn[i] = 26 + 14 * Math.abs(Math.sin(t * 3 + 1)) + 10 * Math.abs(Math.sin(t * 7 + 2)) + 6 * Math.abs(Math.sin(t * 13))
    }
    // #12566: the clouds were a binary sine-interference mask in ONE flat
    // tone — torn-paper cutouts with no volume (ART.md bar 3: "skies have
    // gradients"). Now six puffy banks of round lobes (deterministic LCG,
    // wrap-aware so the 256 seam stays invisible) carry a 3-level shade
    // mask: 1 = lit crown, 2 = body, 3 = shaded belly, so every bank reads
    // as a volume under the noon sun instead of a white sticker. Render-
    // only: the sim never sees the sky, the pinned stream is untouched.
    const cloud = new Uint8Array(60 * 256)
    let cseed = 20261229
    const crnd = () => ((cseed = (Math.imul(cseed, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff)
    const BANKS = [[30, 4], [120, 3], [210, 4]]
    for (const [bcx, n] of BANKS) {
        for (let l = 0; l < n; l++) {
            const lx = bcx + (l - (n - 1) / 2) * 12 + crnd() * 5 - 2.5
            const ly = 18 + crnd() * 10 - (l % 2) * 6
            const rx = 8 + crnd() * 6
            const ry = 5 + crnd() * 4
            for (let y = 0; y < 60; y++) for (let xx = 0; xx < 256; xx++) {
                let dx = xx - lx
                if (dx > 128) dx -= 256; else if (dx < -128) dx += 256
                const dy = y - ly
                if ((dx * dx) / (rx * rx) + (dy * dy) / (ry * ry) > 1) continue
                cloud[y * 256 + xx] = 2
            }
        }
    }
    // crown and belly: per column, the top 3 px of every covered run take
    // the lit tone and the bottom 3 the shade — the SNES volume idiom.
    for (let xx = 0; xx < 256; xx++) {
        let run = -1
        for (let y = 0; y <= 60; y++) {
            const on = y < 60 && cloud[y * 256 + xx] > 0
            if (on && run < 0) run = y
            if (!on && run >= 0) {
                for (let k = run; k < y; k++) {
                    if (k < run + 3) cloud[k * 256 + xx] = 1
                    else if (k >= y - 3) cloud[k * 256 + xx] = 3
                }
                run = -1
            }
        }
    }
    // the grandstand skyline: a few far stands rising from the horizon line,
    // parallax with the camera heading (sampled in index.jsx against the same
    // aN as the hills). Kept SHORTER than the mtn band (hills reach ~56px,
    // stands reach ~20px) so the hills read behind them — the SNES look where
    // the far scenery is a background band, not cards on the grass.
    const stand = new Float32Array(512)
    const block = (c0, c1, h) => {
        for (let i = c0; i < c1; i++) {
            const f = (i - c0) / (c1 - c0)
            const ramp = Math.max(0, Math.min(1, Math.min(f, 1 - f) * 8))
            stand[i] = Math.max(stand[i], h * ramp)
        }
    }
    block(8, 96, 21)      // home stand, tallest and widest
    block(182, 250, 15)   // the far corner
    block(356, 434, 18)   // the back straight
    return { mtn, cloud, stand }
}

// ---- the kart: a rear view of a proper car and a proper driver. The
// chassis has a nose (front fender), a rear bumper and twin exhaust; the
// driver is a figure — coloured suit, arms on a steering wheel, a cap over a
// face — not a helmet ball. Three steering poses (the nose and the driver's
// hands work the wheel) cross a two-frame rev cycle (the body hops, the
// wheels sink, the exhaust pops). col = chassis, helmet = the cap, suit =
// the driver's overalls. ----
function kartSprite(col, helmet, suit) {
    const dark = SNES.outline
    const skin = SNES.skin
    const mk = (steer, rev) => {
        const so = steer * 3        // nose + the driver's hands shift with the steer
        const bob = rev ? -1 : 0    // the body hops on the rev frame
        const sink = rev ? 1 : 0    // the wheels sink a touch
        return sprite(`mkart-${col}-${helmet}-${suit}-${steer}-${rev}`, KART.w, KART.h, (g) => {
            // the contact shadow: a fake-blob ellipse under the whole kart so
            // the pack sits ON the road instead of floating over it (the
            // SNES-era grounding idiom). Drawn first and never bobbed with the
            // rev hop — the shadow stays on the ground while the body hops;
            // wheels, body and bumper cover the middle so only the grounded
            // smear under the chassis shows.
            g.fillStyle = 'rgba(16,16,24,0.34)'
            g.beginPath(); g.ellipse(38, 49, 27, 4.6, 0, 0, Math.PI * 2); g.fill()
            // the front (far) wheels peek over the top, shifted with the steer
            const fwy = 25 + bob
            for (const fx of [28 + so * 0.5, 48 - so * 0.5]) {
                g.fillStyle = SNES.wheel
                g.beginPath(); g.arc(fx, fwy, 5, 0, Math.PI * 2); g.fill()
                g.fillStyle = SNES.wheelHub; g.beginPath(); g.arc(fx, fwy, 2, 0, Math.PI * 2); g.fill()
            }
            // the nose / front fender: the far end of the kart, lighter, at the
            // top — shifted with the steer so a turn reads
            g.fillStyle = shade(col, 1.22)
            roundRect(g, 28 + so * 0.5, 22 + bob, 20, 9, 3); g.fill()
            g.strokeStyle = dark; g.lineWidth = 1.5; roundRect(g, 28 + so * 0.5, 22 + bob, 20, 9, 3); g.stroke()
            // the rear (near) wheels: big, dark, at the sides, with a hub
            const wy = 43 + sink
            for (const wx of [15, 61]) {
                g.fillStyle = SNES.wheel
                g.beginPath(); g.arc(wx, wy, 11, 0, Math.PI * 2); g.fill()
                g.strokeStyle = dark; g.lineWidth = 2; g.beginPath(); g.arc(wx, wy, 11, 0, Math.PI * 2); g.stroke()
                g.fillStyle = SNES.wheelHub; g.beginPath(); g.arc(wx, wy, 4.5, 0, Math.PI * 2); g.fill()
            }
            // the wide body in the kart colour, dark-outlined
            g.fillStyle = col
            roundRect(g, 18, 26 + bob, 40, 19, 5); g.fill()
            g.strokeStyle = dark; g.lineWidth = 2; roundRect(g, 18, 26 + bob, 40, 19, 5); g.stroke()
            // the worn engine fairing along the rear
            g.fillStyle = shade(col, 0.6); g.fillRect(22, 40 + bob, 32, 5)
            // the rear bumper, then the twin exhaust pipes
            g.fillStyle = SNES.bumper; roundRect(g, 22, 44 + bob, 32, 5, 2); g.fill()
            g.fillStyle = shade(SNES.bumper, 1.6); g.fillRect(24, 44 + bob, 28, 1.5)
            for (const ex of [30, 46]) {
                g.fillStyle = SNES.exhaust; g.beginPath(); g.arc(ex, 48 + bob, 2.2, 0, Math.PI * 2); g.fill()
            }
            if (rev) {  // the rev frame pops a little exhaust
                g.fillStyle = '#f8d800'; g.fillRect(29, 50 + bob, 2, 3); g.fillRect(45, 50 + bob, 2, 3)
            }
            // the driver's torso in the coloured suit
            g.fillStyle = suit
            roundRect(g, 30, 17 + bob, 16, 14, 4); g.fill()
            g.strokeStyle = dark; g.lineWidth = 1.5; roundRect(g, 30, 17 + bob, 16, 14, 4); g.stroke()
            // the steering wheel, in front of the driver, works with the steer
            g.strokeStyle = SNES.exhaust; g.lineWidth = 2
            g.beginPath(); g.arc(38 + so * 0.5, 27 + bob, 4, 0, Math.PI * 2); g.stroke()
            g.fillStyle = SNES.exhaust; g.beginPath(); g.arc(38 + so * 0.5, 27 + bob, 1.3, 0, Math.PI * 2); g.fill()
            // the arms: from each shoulder to a hand on the rim — both shift
            const handL = 32 + so, handR = 44 + so, handY = 27 + bob
            g.strokeStyle = suit; g.lineWidth = 3
            g.beginPath(); g.moveTo(33, 20 + bob); g.lineTo(handL, handY); g.stroke()
            g.beginPath(); g.moveTo(43, 20 + bob); g.lineTo(handR, handY); g.stroke()
            g.fillStyle = skin
            g.beginPath(); g.arc(handL, handY, 1.8, 0, Math.PI * 2); g.fill()
            g.beginPath(); g.arc(handR, handY, 1.8, 0, Math.PI * 2); g.fill()
            // the head: a face (skin) under a coloured cap
            g.fillStyle = skin
            g.beginPath(); g.arc(38, 12 + bob, 7, 0, Math.PI * 2); g.fill()
            g.fillStyle = helmet
            g.beginPath(); g.arc(38, 10 + bob, 7, Math.PI, 0); g.closePath(); g.fill()
            g.fillStyle = shade(helmet, 0.8); g.fillRect(31, 10 + bob, 14, 2.5)  // the brim band
            g.fillStyle = shade(helmet, 1.5); g.fillRect(36, 4 + bob, 5, 2)      // the cap top
            g.fillStyle = shade(helmet, 0.7); g.beginPath(); g.arc(38, 5 + bob, 1.3, 0, Math.PI * 2); g.fill()
            g.strokeStyle = dark; g.lineWidth = 2; g.beginPath(); g.arc(38, 11 + bob, 7, 0, Math.PI * 2); g.stroke()
        })
    }
    return [
        [mk(-1, 0), mk(-1, 1)],   // steering left
        [mk(0, 0), mk(0, 1)],     // straight
        [mk(1, 0), mk(1, 1)],     // steering right
    ]
}

// ---- the full sprite bank ----
// the driver's seat (#11384): one palette per roster driver — chassis, cap
// and suit — so the sprite bank and the select screen's card faces paint
// the SAME colours the kart wears on the road. Ours are palette reads,
// never model sheets: LUIGI the deep green (the Bros share the blue
// overalls, the cap tells him from Yoshi), DK JR. the brown, KOOPA the
// blue shell with the yellow head and green suit, TOAD the white kart
// under the red-spotted cap.
export const DRIVER_COLORS = {
    mario:  { col: '#e02020', helmet: '#e02020', suit: '#2858e0' },
    daisy:  { col: '#f8b800', helmet: '#f878b8', suit: '#f8f8f8' },
    yoshi:  { col: '#20b020', helmet: '#e05028', suit: '#f8e8c8' },
    peach:  { col: '#f878b8', helmet: '#f8d8f8', suit: '#f8d8f8' },
    bowser: { col: '#58a818', helmet: '#d89000', suit: '#702808' },
    luigi:  { col: '#009830', helmet: '#009830', suit: '#2858e0' },
    dkjr:   { col: '#a05818', helmet: '#d89000', suit: '#583018' },
    koopa:  { col: '#3878e0', helmet: '#f8d800', suit: '#20a020' },
    toad:   { col: '#f8f8f8', helmet: '#e02020', suit: '#f8f8f8' },
}

export function buildSprites() {
    return {
        ...Object.fromEntries(Object.entries(DRIVER_COLORS)
            .map(([name, c]) => [name, kartSprite(c.col, c.helmet, c.suit)])),
        banana: sprite('banana', 26, 20, (x) => {
            x.fillStyle = '#f8d800'
            x.beginPath(); x.ellipse(13, 12, 11, 6, -0.4, 0, 7); x.fill()
            x.fillStyle = '#a87800'; x.fillRect(3, 12, 5, 4); x.fillRect(18, 6, 5, 4)
        }),
        // the character weapons (#13434 gap 2): BOWSER's curling fireball,
        // YOSHI's egg, and the poison mushroom PEACH/TOAD lay. Original
        // shapes in the house language — flat fills, the palette bounded at
        // its named roles; no cart's sprite was traced or copied (ART.md
        // law). The fireball's tail curl reads its arc; the egg's spots and
        // shaded base read the hop chrome at size.
        fireball: sprite('fireball', 18, 18, (x) => {
            x.fillStyle = '#f85800'
            x.beginPath(); x.arc(10, 9, 7, 0, 7); x.fill()
            x.fillStyle = '#f8d800'
            x.beginPath(); x.arc(10, 9, 3.5, 0, 7); x.fill()
            x.fillStyle = '#f85800'
            x.beginPath(); x.moveTo(4, 13); x.quadraticCurveTo(-1, 9, 4, 3); x.quadraticCurveTo(5, 8, 7, 11); x.fill()
        }),
        egg: sprite('egg', 20, 24, (x) => {
            x.fillStyle = '#f8f8f8'
            x.beginPath(); x.ellipse(10, 13, 8, 10, 0, 0, 7); x.fill()
            x.fillStyle = '#c8c8d8'
            x.beginPath(); x.ellipse(10, 17, 6, 4.5, 0, 0, 7); x.fill()
            x.fillStyle = '#a87800'
            x.fillRect(6, 6, 3, 3); x.fillRect(12, 9, 2, 2); x.fillRect(8, 12, 2, 2)
        }),
        poison: sprite('poison', 22, 20, (x) => {
            x.fillStyle = '#f8f8f8'
            x.fillRect(8, 10, 6, 9)
            x.fillStyle = '#a020c8'
            x.beginPath(); x.ellipse(11, 9, 10, 7, 0, Math.PI, Math.PI * 2); x.fill()
            x.fillStyle = '#f8f8f8'
            x.fillRect(4, 5, 3, 3); x.fillRect(14, 4, 3, 3); x.fillRect(9, 2, 3, 3)
        }),
        // the ghost's own portrait (#13434 gap 2): the HUD slot icon for the
        // boo — a wisp with the hem scallops, dark eyes and the tongue out.
        boo: sprite('boo', 24, 24, (x) => {
            x.fillStyle = '#f8f8f8'
            x.beginPath(); x.arc(12, 10, 8, 0, 7); x.fill()
            x.fillRect(4, 10, 16, 9)
            x.beginPath(); x.arc(7, 19, 3, 0, Math.PI); x.arc(12, 19, 3, 0, Math.PI); x.arc(17, 19, 3, 0, Math.PI); x.fill()
            x.fillStyle = '#101018'
            x.fillRect(8, 7, 3, 5); x.fillRect(14, 7, 3, 5)
            x.fillStyle = '#f85858'
            x.fillRect(9, 14, 6, 3)
        }),
        // the gopher (#11411): an original burrower in the bank's language —
        // the banana/shell family's literals (the palette stays bounded at
        // its named roles), round eared head, buck teeth and forepaws up,
        // ready to grab. The shapes are ours; no cart's sprite was traced
        // or copied (ART.md law).
        gopher: sprite('gopher', 26, 22, (x) => {
            x.fillStyle = '#a06028'
            x.beginPath(); x.ellipse(13, 13, 9, 8, 0, 0, 7); x.fill()          // body
            x.beginPath(); x.ellipse(13, 7, 7, 5.5, 0, 0, 7); x.fill()         // head
            x.beginPath(); x.ellipse(7, 3.5, 2.5, 3, -0.4, 0, 7); x.fill()     // ears
            x.beginPath(); x.ellipse(19, 3.5, 2.5, 3, 0.4, 0, 7); x.fill()
            x.fillStyle = '#e0b878'
            x.beginPath(); x.ellipse(13, 15, 5, 5, 0, 0, 7); x.fill()
            x.fillStyle = '#181818'
            x.fillRect(10, 5, 2, 2); x.fillRect(15, 5, 2, 2)                   // eyes
            x.fillStyle = '#f8f8f0'
            x.fillRect(11, 9, 2, 3); x.fillRect(14, 9, 2, 3)                   // buck teeth
            x.fillStyle = '#a06028'
            x.fillRect(3, 12, 3, 3); x.fillRect(20, 12, 3, 3)                  // forepaws
        }),
        // the Thwomp (#11411 stage 2): the keep's hammering stone — an
        // original block in the bank's language: chipped slate in the
        // castle's own stone roles, a heavy brow ridge, two ember eyes and a
        // grim mouth. The shapes are ours; no cart's sprite was traced or
        // copied (ART.md law).
        thwomp: sprite('thwomp', 64, 64, (x) => {
            x.fillStyle = '#584c58'
            x.fillRect(4, 8, 56, 52)                        // the block
            x.fillStyle = '#786878'
            x.fillRect(4, 8, 56, 8)                         // the lit top face
            x.fillStyle = '#403844'
            x.fillRect(4, 52, 56, 8)                        // the shaded base
            x.fillStyle = '#2c2630'
            x.fillRect(4, 8, 8, 8); x.fillRect(52, 8, 8, 8) // the chipped corners
            x.fillRect(4, 52, 8, 8); x.fillRect(52, 52, 8, 8)
            x.fillRect(10, 22, 44, 8)                       // the brow ridge
            x.fillStyle = '#e06010'
            x.fillRect(14, 30, 10, 8); x.fillRect(40, 30, 10, 8)   // the ember eyes
            x.fillStyle = '#ffa030'
            x.fillRect(16, 32, 4, 4); x.fillRect(42, 32, 4, 4)     // their cores
            x.fillStyle = '#2c2630'
            x.fillRect(18, 46, 28, 6)                       // the grim mouth
            x.fillStyle = '#786878'
            for (let t = 0; t < 4; t++) x.fillRect(20 + t * 7, 46, 3, 3)  // the teeth glint
        }),
        shell: sprite('shell', 30, 26, (x) => {
            x.fillStyle = '#20c020'; x.beginPath(); x.ellipse(15, 13, 13, 10, 0, 0, 7); x.fill()
            x.fillStyle = '#a8f8a8'; x.beginPath(); x.ellipse(15, 10, 8, 5, 0, 0, 7); x.fill()
            x.fillStyle = '#186000'; x.fillRect(2, 18, 26, 4)
        }),
        // the red shell (#11170): the green shell's geometry in the cabinet's
        // red — the SNES family's #e02020 (the same red as Mario's cap and
        // the mushroom), a warm highlight, and the cream belly band where the
        // green one wears its dark rim. Family, not a new object.
        redshell: sprite('redshell', 30, 26, (x) => {
            x.fillStyle = '#e02020'; x.beginPath(); x.ellipse(15, 13, 13, 10, 0, 0, 7); x.fill()
            x.fillStyle = '#f8a8a8'; x.beginPath(); x.ellipse(15, 10, 8, 5, 0, 0, 7); x.fill()
            x.fillStyle = '#f8e8c8'; x.fillRect(2, 18, 26, 4)
        }),
        // the starman (#11179): the cabinet's invincibility gift as a sprite
        // in the bank's language — the named SNES gold (the dash-panel role,
        // never a literal), a sun-lit crown on the top lobe and the outline
        // rim every sibling wears. Five points, one object, no new palette.
        star: sprite('star', 30, 26, (x) => {
            const pt = (cx, cy, ro, ri) => {
                x.beginPath()
                for (let i = 0; i < 10; i++) {
                    const r = i % 2 ? ri : ro
                    const a = -Math.PI / 2 + (i * Math.PI) / 5
                    const px = cx + Math.cos(a) * r; const py = cy + Math.sin(a) * r
                    if (i) x.lineTo(px, py); else x.moveTo(px, py)
                }
                x.closePath()
            }
            // outline pass first: the rim law of the tree — 2px fat in the dark
            x.fillStyle = SNES.outline
            pt(15, 13, 13.5, 6.5)
            x.fill()
            // body: the SNES gold
            x.fillStyle = SNES.dash
            pt(15, 13, 12, 5.5)
            x.fill()
            // the sun-lit crown: a lighter core pulled toward the top point
            x.fillStyle = shade(SNES.dash, 1.35)
            pt(15, 11, 6, 3)
            x.fill()
        }),
        // the lightning (#11165 item 1): the pack's verdict as a sprite — the
        // cabinet's zigzag in the bank's language. The body wears the named
        // white (the start-line role, never a literal) so it never reads as
        // the star's gold, with a gold core sliver for the charge; the outline
        // rim every sibling wears closes the silhouette. Family, not a
        // new object.
        lightning: sprite('lightning', 30, 26, (x) => {
            const pts = [[12, 2], [21, 2], [15, 11], [20, 11], [9, 24], [13, 13], [7, 13]]
            const path = (k) => {
                x.beginPath()
                for (let i = 0; i < pts.length; i++) {
                    const px = 14 + (pts[i][0] - 14) * k; const py = 13 + (pts[i][1] - 13) * k
                    if (i) x.lineTo(px, py); else x.moveTo(px, py)
                }
                x.closePath()
            }
            // outline pass first: the rim law — 3px fat in the dark (centered
            // on the path, so the body fill keeps the outer half), and the
            // round join keeps the zigzag's points from spiking
            x.strokeStyle = SNES.outline; x.lineWidth = 3; x.lineJoin = 'round'
            path(1)
            x.stroke()
            // body: the named white, so the bolt never reads as the star
            x.fillStyle = SNES.startA
            path(1)
            x.fill()
            // the charge: a gold core sliver, the dash's own named gold
            x.fillStyle = SNES.dash
            path(0.5)
            x.fill()
        }),
        // the feather (#11165 item 1): the back of the grid's way up as a
        // sprite in the bank's language — the named white plume (startA, the
        // same white the bolt wears), a barrier-grey quill and undercoat,
        // the outline rim every sibling wears. One wing, one object, no new
        // palette.
        feather: sprite('feather', 30, 26, (x) => {
            const plume = (k) => {
                x.beginPath()
                x.moveTo(15 - 7 * k, 13 + 9 * k)
                x.quadraticCurveTo(15 - 10 * k, 13 - 3 * k, 15 + 9 * k, 13 - 9 * k)
                x.quadraticCurveTo(15 + 7 * k, 13 + 3 * k, 15 - 7 * k, 13 + 9 * k)
                x.closePath()
            }
            // outline pass first: the rim law of the tree — 3px fat in the
            // dark, the round join keeps the plume's tip from spiking
            x.strokeStyle = SNES.outline; x.lineWidth = 3; x.lineJoin = 'round'
            plume(1)
            x.stroke()
            // body: the named white
            x.fillStyle = SNES.startA
            plume(1)
            x.fill()
            // the quill: base to tip, and the undercoat sliver along the
            // lower edge — the barrier's own grey, the plume's shadow side
            x.strokeStyle = SNES.barrierTop; x.lineWidth = 2
            x.beginPath(); x.moveTo(9, 21); x.quadraticCurveTo(17, 13, 23, 5); x.stroke()
            x.fillStyle = SNES.barrierTop
            x.beginPath()
            x.moveTo(9, 21); x.quadraticCurveTo(12, 15, 17, 12); x.quadraticCurveTo(13, 18, 9, 21)
            x.closePath(); x.fill()
        }),
        box: sprite('box', 40, 40, (x) => {
            x.fillStyle = '#f8b800'; x.fillRect(2, 2, 36, 36)
            x.fillStyle = '#d87800'; x.fillRect(2, 2, 36, 4); x.fillRect(2, 34, 36, 4); x.fillRect(2, 2, 4, 36); x.fillRect(34, 2, 4, 36)
            x.fillStyle = '#f8f8f8'; x.font = 'bold 26px monospace'; x.fillText('?', 12, 30)
        }),
        // The coin (#13249): the cart's course gold — a disc in the outline
        // family (rim like every sibling), the lit crown up-left, the shaded
        // stamp and belly down-right. Item-family literals, the box's own idiom.
        coin: sprite('coin', 20, 20, (x) => {
            x.fillStyle = '#f8b800'; x.beginPath(); x.arc(10, 10, 8, 0, Math.PI * 2); x.fill()
            x.fillStyle = '#f8d878'; x.beginPath(); x.arc(7.5, 7.5, 3.5, 0, Math.PI * 2); x.fill()
            x.fillStyle = '#a85800'; x.fillRect(9, 6, 2, 8); x.fillRect(6, 13, 8, 2)
            x.strokeStyle = SNES.outline; x.lineWidth = 2; x.beginPath(); x.arc(10, 10, 8, 0, Math.PI * 2); x.stroke()
        }),
        mushroom: sprite('mushroom', 30, 26, (x) => {
            x.fillStyle = '#e02020'; x.beginPath(); x.ellipse(15, 12, 13, 10, 0, Math.PI, 0); x.fill()
            x.fillStyle = '#f8e8c8'; x.fillRect(8, 12, 14, 12)
            x.fillStyle = '#f8f8f8'; x.beginPath(); x.arc(8, 7, 3, 0, 7); x.arc(21, 6, 4, 0, 7); x.fill()
        }),
        // The tree wears the same language as the kart (#6879): an outline
        // rim, per-lobe cel shading, leaf speckle for grain and bark grain on
        // the trunk — no flat fills. #12568 gave the crown its SNES read: the
        // old bank of near-equal lobes fused into one paste-on blob at road
        // scale, so the canopy is now distinct clusters (back mass, side
        // clusters, top crown) and every lobe carries a lit side up-left and
        // a shaded mass down-right at contrast the eye can catch at 60px;
        // the trunk wears a lit left edge against a shaded right edge.
        // Same 70x96 canvas and SNES palette family, so scenery placement
        // and the harness contract do not move.
        tree: sprite('tree', 70, 96, (x) => {
            // trunk: lit left edge, shaded right edge (light from up-left),
            // two bark strokes, then a dark rim so it joins the outline family
            x.fillStyle = SNES.trunk; x.fillRect(31, 58, 8, 36)
            x.fillStyle = shade(SNES.trunk, 1.4); x.fillRect(31, 58, 2, 36)
            x.fillStyle = shade(SNES.trunk, 0.6); x.fillRect(37, 58, 2, 36)
            x.fillStyle = shade(SNES.trunk, 0.7); x.fillRect(34, 64, 1, 6); x.fillRect(35, 78, 1, 5)
            x.strokeStyle = SNES.outline; x.lineWidth = 2; x.strokeRect(31, 58, 8, 36)
            // canopy clusters: [cx, cy, r, shade] — back mass first, crown
            // last, so the front clusters' rims cut cel seams over the back
            const lobes = [
                [35, 40, 20, 0.85],  // back mass
                [21, 33, 12, 1],     // left cluster
                [49, 34, 11, 0.95],  // right cluster
                [35, 22, 13, 1.2],   // top crown
                [27, 46, 11, 0.9],   // mid-left skirt
                [44, 47, 10, 0.85],  // mid-right skirt
            ]
            // outline pass: every cluster 2px fat in the outline colour — the
            // union silhouette plus a rim on each front cluster
            x.fillStyle = SNES.outline
            for (const [cx, cy, r] of lobes) { x.beginPath(); x.arc(cx, cy, r + 2, 0, 7); x.fill() }
            // fill pass per cluster: shaded mass offset down-right (the
            // shadow side), body, a lit-side crescent up-left inside the
            // lobe (offset + radius stay under r, so nothing floats), then
            // the sun dot on the lit side
            for (const [cx, cy, r, k] of lobes) {
                x.fillStyle = shade(SNES.leaf, k * 0.55)
                x.beginPath(); x.arc(cx + 2.5, cy + 3, r, 0, 7); x.fill()
                x.fillStyle = shade(SNES.leaf, k)
                x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill()
                x.fillStyle = shade(SNES.leaf, k * 1.4)
                x.beginPath(); x.arc(cx - r * 0.32, cy - r * 0.38, r * 0.6, 0, 7); x.fill()
                x.fillStyle = shade(SNES.leafLight, k * 1.35)
                x.beginPath(); x.arc(cx - r * 0.42, cy - r * 0.5, r * 0.24, 0, 7); x.fill()
            }
            // leaf speckle: deterministic dark + light pixels inside each
            // cluster (bar 3 grain) — offsets stay inside the lobe radius, so
            // nothing floats outside the silhouette
            for (let li = 0; li < lobes.length; li++) {
                const [cx, cy, r] = lobes[li]
                for (let k = 0; k < 5; k++) {
                    const a = li * 2.1 + k * 1.05
                    const rr = r * (0.3 + ((k * 37 + li * 13) % 50) / 100)
                    x.fillStyle = k % 2 ? shade(SNES.leaf, 0.5) : shade(SNES.leafLight, 1.5)
                    x.fillRect(Math.round(cx + Math.cos(a) * rr) - 1, Math.round(cy + Math.sin(a) * rr) - 1, 2, 2)
                }
            }
        }),
        // The castle pillar (#11411 stage 1): BOWSER CASTLE 1's colonnade —
        // the same language as the tree (outline rim, per-block cel shading,
        // deterministic masonry speckle) but stone, not leaf: a plinth, a
        // fluted shaft, a capital, and a fire bowl burning on top. Same
        // 70x96 canvas, so scenery placement and the harness contract do not
        // move. Original code-drawn masonry — never a borrowed sprite.
        pillar: sprite('pillar', 70, 96, (x) => {
            // plinth: the widest block, dark underside, sun-lit top edge
            x.fillStyle = SNES.outline; x.fillRect(18, 74, 34, 22)
            x.fillStyle = shade(SNES.stone, 0.7)
            x.fillRect(20, 76, 30, 18)
            x.fillStyle = SNES.stone; x.fillRect(20, 76, 30, 6)
            x.fillStyle = SNES.stoneLight; x.fillRect(20, 76, 30, 2)
            // shaft: fluted column — dark groove, body, light edge
            x.fillStyle = SNES.outline; x.fillRect(25, 28, 20, 50)
            x.fillStyle = shade(SNES.stone, 0.78); x.fillRect(27, 30, 16, 46)
            x.fillStyle = SNES.stoneDark; x.fillRect(30, 30, 3, 46); x.fillRect(37, 30, 3, 46)
            x.fillStyle = SNES.stoneLight; x.fillRect(27, 30, 2, 46)
            // capital: the block the fire bowl rides on
            x.fillStyle = SNES.outline; x.fillRect(21, 18, 28, 12)
            x.fillStyle = SNES.stone; x.fillRect(23, 20, 24, 8)
            x.fillStyle = SNES.stoneLight; x.fillRect(23, 20, 24, 2)
            // the fire bowl: a dark stone cup, embers within, two flame
            // tongues (deterministic offsets — no dice, same law as the
            // tree's leaf speckle)
            x.fillStyle = SNES.outline; x.fillRect(25, 8, 20, 12)
            x.fillStyle = SNES.stoneDark; x.fillRect(27, 10, 16, 8)
            x.fillStyle = SNES.ember; x.fillRect(28, 8, 14, 4)
            x.fillStyle = SNES.emberLight
            x.fillRect(30, 4, 3, 5); x.fillRect(37, 2, 3, 7); x.fillRect(33, 6, 2, 3)
            x.fillStyle = SNES.ember; x.fillRect(31, 1, 2, 4); x.fillRect(38, 0, 2, 3)
            // masonry speckle: deterministic dark + light pixels across the
            // plinth and shaft (bar 3 grain), offsets inside the blocks
            for (let k = 0; k < 10; k++) {
                const px = 21 + ((k * 29) % 28); const py = 77 + ((k * 17) % 15)
                x.fillStyle = k % 2 ? shade(SNES.stone, 0.6) : SNES.stoneLight
                x.fillRect(px, py, 2, 2)
            }
            for (let k = 0; k < 6; k++) {
                const px = 28 + ((k * 23) % 13); const py = 33 + ((k * 31) % 40)
                x.fillStyle = k % 2 ? SNES.stoneDark : SNES.stoneLight
                x.fillRect(px, py, 2, 2)
            }
        }),
        gantry: sprite('gantry', 120, 120, (x) => {
            x.fillStyle = '#e8e8e8'; x.fillRect(6, 10, 12, 110); x.fillRect(102, 10, 12, 110)
            x.fillStyle = SNES.kerbRed; x.fillRect(0, 0, 120, 26)
            x.fillStyle = '#f8f8f8'; x.font = 'bold 11px monospace'; x.fillText('MARIO CIRCUIT', 12, 17)
        }),
    }
}
