// STOMPTOWN renderer — canvas drawing only (no DOM, no state): every function
// takes the ctx and the live sim state, so stompcheck can import this in Node
// and pin the pure geometry (the coil/disc precedent). The look is the MODERN
// bar (#3094): Jon's prototype rendering — dusk skies, parallax skylines, neon
// roof edges, and three monsters with a glow rim and a shine.
//
// The monster cast is ours (GROG the ape, ZARRA the reptile, FENRIS the
// werewolf); none of it is copied from the 1986 original's sprites.

import { GROUND, W, H, MONSTERS, cityName, buildingsLeft } from './sim.js'

export const PALETTES = [
    { sky: ['#120a24', '#2c1440', '#5c2140', '#c24b3f'], sun: ['#ffd98a', '#ff9a4d', '#ffe099'], sunGlow: ['rgba(255,196,90,0.95)', 'rgba(255,140,80,0.55)', 'rgba(255,90,70,0)'], haze: '#c24b3f', ground: ['#241b2e', '#120d1a'], far: '#221536', mid: '#2c1b40', edge: '#ffb347' },
    { sky: ['#0a0f24', '#141c3a', '#283a5c', '#4d5f8a'], sun: ['#ffe9c9', '#f2a65e', '#fff3d0'], sunGlow: ['rgba(255,233,201,0.9)', 'rgba(242,166,94,0.5)', 'rgba(120,140,200,0)'], haze: '#4d5f8a', ground: ['#141826', '#0a0b14'], far: '#141c30', mid: '#1e2842', edge: '#9fd4ff' },
    { sky: ['#061a12', '#0d2a1f', '#1d4434', '#2e6b4a'], sun: ['#d8f3b0', '#8fd16a', '#eefcd0'], sunGlow: ['rgba(216,243,176,0.9)', 'rgba(143,209,106,0.5)', 'rgba(90,140,80,0)'], haze: '#2e6b4a', ground: ['#121c14', '#0a0f0c'], far: '#10231a', mid: '#173024', edge: '#7dffb0' },
    { sky: ['#160a2a', '#2a1240', '#452055', '#6b2d5c'], sun: ['#f3b0e0', '#e06aa8', '#ffd6ec'], sunGlow: ['rgba(243,176,224,0.9)', 'rgba(224,106,168,0.5)', 'rgba(140,60,110,0)'], haze: '#6b2d5c', ground: ['#1a1226', '#100c18'], far: '#221436', mid: '#2e1a42', edge: '#ff8ad8' },
    { sky: ['#1a1030', '#33204a', '#5a3558', '#8a4a5c'], sun: ['#ffc9a0', '#e87a4e', '#ffe0b8'], sunGlow: ['rgba(255,201,160,0.9)', 'rgba(232,122,78,0.5)', 'rgba(160,80,70,0)'], haze: '#8a4a5c', ground: ['#221a26', '#120e14'], far: '#2a1c30', mid: '#38243a', edge: '#ffcf7a' },
]
export const pal = (cityIndex) => PALETTES[cityIndex % PALETTES.length]

export function hexA(hex, a) {
    const n = parseInt(hex.slice(1), 16)
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`
}

// Volume-shading helpers for the monster cast (#5064): the MODERN bar asks for
// materials and light, so bodies get a dusk key (radial, upper-back) and a
// street-side ambient occlusion — all mixed from the monster's own three
// colors, original and generated in code. The star out-draws the set (#10172):
// the key's shadow side is lifted off the night band and the AO softened.
export function mixHex(a, b, t) {
    const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16)
    const ch = (sh) => Math.round(((pa >> sh) & 255) * (1 - t) + ((pb >> sh) & 255) * t)
    return `rgb(${ch(16)},${ch(8)},${ch(0)})`
}
function bodyGrad(ctx, cx, cy, rx, ry, m) {
    const g = ctx.createRadialGradient(cx - rx * 0.45, cy - ry * 0.55, rx * 0.15, cx, cy, rx * 1.55)
    g.addColorStop(0, mixHex(m.ac, m.glow, 0.62))
    g.addColorStop(0.45, mixHex(m.ac, m.glow, 0.18))
    g.addColorStop(1, mixHex(m.ac, m.dark, 0.55))
    return g
}
function bodyAO(ctx, cx, cy, rx, ry, m) {
    const g = ctx.createRadialGradient(cx, cy + ry * 0.3, ry * 0.25, cx, cy + ry * 0.5, ry * 1.2)
    g.addColorStop(0, 'rgba(0,0,0,0)')
    g.addColorStop(1, hexA(m.dark, 0.42))
    return g
}

// The sun (fixed at W*0.68 in drawSky) is the field's key light: a warm rim on
// the sun-facing edge of each mass ties the play field into the sky's light
// story, so the star — and its face — read at a glance (#10172). `side` is in
// the monster's LOCAL space: the caller flips the screen side by p.facing.
function sunRim(ctx, cx, cy, rx, ry, side, warm, rot = 0) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = hexA(warm, 0.55)
    ctx.lineWidth = 2.5
    ctx.lineCap = 'round'
    const a0 = side > 0 ? -Math.PI / 2 : Math.PI / 2
    ctx.beginPath(); ctx.ellipse(cx, cy, rx + 0.5, ry + 0.5, rot, a0, a0 + Math.PI); ctx.stroke()
    ctx.restore()
}

// decorative skyline rows (builder takes an rng so this module stays pure)
export function buildSkyline(rng, minH, maxH) {
    const arr = []
    let x = -100
    while (x < W + 200) {
        const w = 70 + rng() * 80
        const h = minH + rng() * (maxH - minH)
        arr.push({ x, w, h })
        x += w + 8 + rng() * 18
    }
    return arr
}

export function makeStars(rng, n = 90) {
    return Array.from({ length: n }, () => ({ x: rng(), y: rng() * 0.55, r: rng() * 1.6 + 0.4, tw: rng() * 6.28 }))
}

export function makeClouds(rng, n = 4) {
    return Array.from({ length: n }, () => ({ x: rng(), y: 0.08 + rng() * 0.38, s: 60 + rng() * 90, sp: 6 + rng() * 9, a: 0.25 + rng() * 0.2 }))
}

// ------------------------------------------------------------------ sky ----
export function drawSky(ctx, cityIndex, t, stars, clouds) {
    const P = pal(cityIndex)
    const g = ctx.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, P.sky[0]); g.addColorStop(0.45, P.sky[1]); g.addColorStop(0.78, P.sky[2]); g.addColorStop(1, P.sky[3])
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H)
    for (const s of stars) {
        const tw = 0.35 + 0.65 * Math.abs(Math.sin(t * 1.3 + s.tw))
        ctx.fillStyle = `rgba(255,240,220,${0.5 * tw})`
        ctx.beginPath(); ctx.arc(s.x * W, s.y * H, s.r, 0, 6.28); ctx.fill()
    }
    const sx = W * 0.68, sy = H * 0.62, sr = 150
    const sg = ctx.createRadialGradient(sx, sy, 10, sx, sy, sr * 2.4)
    sg.addColorStop(0, P.sunGlow[0]); sg.addColorStop(0.35, P.sunGlow[1]); sg.addColorStop(1, P.sunGlow[2])
    ctx.fillStyle = sg; ctx.fillRect(sx - sr * 2.4, sy - sr * 2.4, sr * 4.8, sr * 4.8)
    ctx.fillStyle = P.sun[0]; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, 6.28); ctx.fill()
    ctx.fillStyle = P.sun[1]; ctx.beginPath(); ctx.arc(sx, sy + 18, sr * 0.9, 0, 6.28); ctx.fill()
    ctx.fillStyle = hexA(P.sun[2], 0.9); ctx.beginPath(); ctx.arc(sx, sy, sr * 0.72, 0, 6.28); ctx.fill()
    ctx.save()
    ctx.beginPath(); ctx.arc(sx, sy, sr, 0, 6.28); ctx.clip()
    for (let i = 0; i < 6; i++) {
        const y = sy + sr * 0.08 + i * (sr / 6.5)
        ctx.fillStyle = g
        ctx.fillRect(sx - sr, y, sr * 2, 2 + i * 2.2)
    }
    ctx.restore()
    // Lit clouds (#6891, retinted for #8190; seam-free for #11557): a bank is
    // ONE union path filled with ONE vertical gradient — a sheer sky-violet
    // crown over a sun-cream underside — so overlapping lobes cannot seam into
    // stacked potatoes; a radial aura feathers the silhouette edge and a warm
    // wash clipped to the bank puts the sun's light on the bank's sun side,
    // dimming with distance from the disc so far banks stay haze-shadow.
    const hx = (s) => parseInt(s.slice(1), 16)
    const mix = (a, b, t) => [
        Math.round(((a >> 16) & 255) * (1 - t) + ((b >> 16) & 255) * t),
        Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t),
        Math.round((a & 255) * (1 - t) + (b & 255) * t),
    ]
    const sn = hx(P.sun[1])
    const hn = hx(P.haze)
    // crown: deep sky violet; underside: the sun's orange pulled a third
    // toward the city haze — rose-lit dusk cloud, sheer enough that the sky
    // gradient reads through it (cream read as flat taupe plateaus)
    const crown = mix(hx(P.sky[0]), hx(P.sky[1]), 0.6)
    const mid = mix(hx(P.sky[1]), hn, 0.45)
    const under = mix(sn, hn, 0.3)
    const LOBES = [
        [0, 0, 1, 0.26],
        [-0.55, 0.12, 0.5, 0.18],
        [0.5, 0.14, 0.46, 0.16],
        [-0.95, 0.2, 0.34, 0.12],
        [0.92, 0.2, 0.3, 0.11],
    ]
    // one union path per pass: overlapping lobes inside a single fill cannot
    // seam; the three concentric passes feather the silhouette edge instead
    // of drawing it (each pass is a union, so no lobe lines anywhere)
    const bankPath = (cx, cy, c, grow) => {
        ctx.beginPath()
        for (const [ox, oy, rx, ry] of LOBES) ctx.ellipse(cx + ox * c.s * grow, cy + oy * c.s * grow, rx * c.s * grow, ry * c.s * grow, 0, 0, 6.28)
    }
    const bankGrad = (cy, c, amul) => {
        const lg = ctx.createLinearGradient(0, cy - c.s * 0.34, 0, cy + c.s * 0.36)
        lg.addColorStop(0, `rgba(${crown[0]},${crown[1]},${crown[2]},${c.a * 0.5 * amul})`)
        lg.addColorStop(0.55, `rgba(${mid[0]},${mid[1]},${mid[2]},${c.a * 0.6 * amul})`)
        lg.addColorStop(1, `rgba(${under[0]},${under[1]},${under[2]},${c.a * 0.95 * amul})`)
        return lg
    }
    for (const c of clouds) {
        const cx = ((c.x * W + t * c.sp) % (W + 500)) - 250
        const cy = c.y * H * 0.7
        const lit = Math.max(0.2, Math.min(1, 1 - Math.abs(cx - sx) / (W * 0.85)))
        for (const [grow, amul] of [[1.22, 0.16], [1.1, 0.3], [1, 1]]) {
            bankPath(cx, cy, c, grow)
            ctx.fillStyle = bankGrad(cy, c, amul)
            ctx.fill()
        }
        // clipped interior light: warm wash from the sun disc on the bank's
        // sun side, cool violet shadow on the far side — volume without seams
        ctx.save(); bankPath(cx, cy, c, 1); ctx.clip()
        const wg = ctx.createRadialGradient(sx, sy, sr * 0.4, sx, sy, W * 0.95)
        const wa = 0.12 + 0.3 * lit
        wg.addColorStop(0, `rgba(255,206,140,${wa})`)
        wg.addColorStop(0.5, `rgba(255,166,104,${wa * 0.5})`)
        wg.addColorStop(1, 'rgba(255,150,90,0)')
        ctx.fillStyle = wg
        ctx.fillRect(cx - c.s * 2, cy - c.s * 1.4, c.s * 4, c.s * 2.8)
        const shx = cx + (cx >= sx ? -1 : 1) * c.s * 1.3
        const sg2 = ctx.createRadialGradient(shx, cy, c.s * 0.1, shx, cy, c.s * 1.6)
        sg2.addColorStop(0, `rgba(${crown[0]},${crown[1]},${crown[2]},0.3)`)
        sg2.addColorStop(1, `rgba(${crown[0]},${crown[1]},${crown[2]},0)`)
        ctx.fillStyle = sg2
        ctx.fillRect(cx - c.s * 2, cy - c.s * 1.4, c.s * 4, c.s * 2.8)
        ctx.restore()
    }
    const hz = ctx.createLinearGradient(0, GROUND - 170, 0, GROUND)
    hz.addColorStop(0, hexA(P.haze, 0)); hz.addColorStop(1, hexA(P.haze, 0.55))
    ctx.fillStyle = hz; ctx.fillRect(0, GROUND - 170, W, 170)
}

export function drawSkylineRow(ctx, arr, parallax, color, winCol, camX, t, haze = null, depth = 0) {
    ctx.save()
    ctx.translate(-camX * parallax, 0)
    for (const b of arr) {
        const y = GROUND - b.h
        ctx.fillStyle = color; ctx.fillRect(b.x, y, b.w, b.h)
        // Aerial perspective (ART.md MODERN): each row washes toward the
        // horizon haze by its depth, so the parallax bands stack by value
        // instead of merging into one silhouette mass; the per-tower jitter
        // (deterministic sin-hash, drawGround's discipline — a given city
        // never sparkles) keeps neighbours apart too. Windows draw over the
        // wash, so distant lights stay readable through the haze.
        if (depth > 0 && haze) {
            const wash = Math.min(0.85, Math.max(0, depth + 0.06 * Math.sin(b.x * 0.37 + b.h * 0.23)))
            ctx.fillStyle = hexA(haze, wash)
            ctx.fillRect(b.x, y, b.w, b.h)
        }
        ctx.fillStyle = winCol
        for (let wx = b.x + 12; wx < b.x + b.w - 10; wx += 18) {
            for (let wy = y + 14; wy < GROUND - 20; wy += 26) {
                if (Math.sin(wx * 0.7 + wy * 1.3) > 0.2 && Math.sin(wy * 0.9 + wx * 1.7 + t * 0.4) > -0.4) {
                    ctx.globalAlpha = 0.55
                    ctx.fillRect(wx, wy, 5, 7)
                }
            }
        }
        ctx.globalAlpha = 1
    }
    ctx.restore()
}

// The street is where every stomp happens, so it carries its share of the
// light: bevel-paired paving joints and grain that scroll with the world,
// warm/cool pools spilled by the lit lower windows of each tower (a strong
// pool on the sidewalk plus a fainter spill crossing the curb onto the
// asphalt), a dusk sheen along the curb, and worn lane dashes mid-road that
// move with the camera (ART.md MODERN: real light, not flat fills). All
// deterministic sin-hash — a given city never sparkles.
export function drawGround(ctx, g) {
    const P = pal(g.cityIndex)
    const camX = g.camX
    const SW = 44 // sidewalk depth; curb and lane line live at GROUND + SW
    const base = ctx.createLinearGradient(0, GROUND, 0, H)
    base.addColorStop(0, P.ground[0]); base.addColorStop(1, P.ground[1])
    ctx.fillStyle = base; ctx.fillRect(0, GROUND, W, H - GROUND)
    // the walk band sits one step above the road in value BEFORE any detail
    // lands, so curb / sidewalk / asphalt separate at 1x dusk exposure
    ctx.fillStyle = 'rgba(255,255,255,0.05)'
    ctx.fillRect(0, GROUND, W, SW)
    // sidewalk: paving joints + grain, both wrapped on the world scroll
    ctx.save()
    ctx.beginPath(); ctx.rect(0, GROUND, W, SW); ctx.clip()
    // bevel pair per joint (the masonry rule): a dark cut plus a 1px light
    // catch on its right edge, so the paving reads at dusk exposure
    ctx.lineWidth = 1
    const JOINT = 32
    for (let jx = -(((camX % JOINT) + JOINT) % JOINT); jx < W; jx += JOINT) {
        ctx.strokeStyle = 'rgba(0,0,0,0.38)'
        ctx.beginPath(); ctx.moveTo(jx, GROUND + 2); ctx.lineTo(jx, GROUND + SW); ctx.stroke()
        ctx.strokeStyle = 'rgba(255,255,255,0.14)'
        ctx.beginPath(); ctx.moveTo(jx + 1, GROUND + 2); ctx.lineTo(jx + 1, GROUND + SW); ctx.stroke()
    }
    // one horizontal course joint mid-walk: slabs, not stripes
    ctx.strokeStyle = 'rgba(0,0,0,0.30)'
    ctx.beginPath(); ctx.moveTo(0, GROUND + 22.5); ctx.lineTo(W, GROUND + 22.5); ctx.stroke()
    ctx.strokeStyle = 'rgba(255,255,255,0.08)'
    ctx.beginPath(); ctx.moveTo(0, GROUND + 23.5); ctx.lineTo(W, GROUND + 23.5); ctx.stroke()
    for (let i = 0; i < 80; i++) {
        const sx = ((h01(i * 3.7 + 1.3) * W - camX) % W + W) % W
        const sy = GROUND + 3 + h01(i * 9.1 + 2.7) * (SW - 8)
        ctx.fillStyle = i % 3 ? 'rgba(255,255,255,0.11)' : 'rgba(0,0,0,0.38)'
        ctx.fillRect(sx, sy, 2, 1)
    }
    ctx.restore()
    // asphalt grain below the curb: sparser, and paired light+dark so the
    // road reads as worn pavement instead of a void
    for (let i = 0; i < 90; i++) {
        const sx = ((h01(i * 5.3 + 41.7) * W - camX * 1.0) % W + W) % W
        const sy = GROUND + SW + 5 + h01(i * 7.9 + 53.1) * (H - GROUND - SW - 12)
        ctx.fillStyle = i % 4 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.45)'
        ctx.fillRect(sx, sy, 2, 1)
    }
    // sparse wear streaks: short horizontal scuffs on the same scroll
    for (let i = 0; i < 10; i++) {
        const sx = ((h01(i * 6.1 + 71.3) * W - camX) % W + W) % W
        const sy = GROUND + SW + 8 + h01(i * 8.3 + 83.9) * (H - GROUND - SW - 20)
        const len = 10 + h01(i * 2.9 + 91.1) * 16
        ctx.fillStyle = 'rgba(255,255,255,0.08)'
        ctx.fillRect(sx, sy, len, 1)
    }
    // asphalt tonal shifts: broad soft patches of value so the road reads as
    // worn pavement in patches, not one black fill (slab rule at road scale)
    for (let i = 0; i < 6; i++) {
        const px = ((h01(i * 4.7 + 11.3) * W * 1.4 - camX * 0.9) % (W + 240)) - 120
        const py = GROUND + SW + 14 + h01(i * 6.3 + 17.9) * (H - GROUND - SW - 30)
        const pr = 70 + h01(i * 3.1 + 23.7) * 60
        const patch = ctx.createRadialGradient(px, py, 4, px, py, pr)
        patch.addColorStop(0, i % 2 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.07)')
        patch.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = patch
        ctx.beginPath(); ctx.ellipse(px, py, pr, pr * 0.45, 0, 0, 6.28); ctx.fill()
    }
    // manholes: dark discs with a lit top rim — the road's own hardware
    for (let i = 0; i < 3; i++) {
        const mx = ((h01(i * 8.9 + 31.1) * W * 1.6 - camX) % (W + 200)) - 100
        const my = GROUND + SW + 26 + h01(i * 5.7 + 37.3) * (H - GROUND - SW - 44)
        ctx.fillStyle = 'rgba(0,0,0,0.50)'
        ctx.beginPath(); ctx.ellipse(mx, my, 11, 4, 0, 0, 6.28); ctx.fill()
        ctx.strokeStyle = 'rgba(255,255,255,0.14)'
        ctx.lineWidth = 1
        ctx.beginPath(); ctx.ellipse(mx, my - 1, 11, 4, 0, Math.PI, 6.28); ctx.stroke()
    }
    // window light spilled on the sidewalk — warm panes cast warm, cool cast cool
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (const b of g.buildings) {
        if (!b.alive || b.crumbling) continue
        const x = b.x - camX
        if (x + b.w < -80 || x > W + 80) continue
        let warm = 0, cool = 0
        for (let r = Math.max(0, b.rows - 2); r < b.rows; r++) {
            for (let c = 0; c < b.cols; c++) {
                const win = b.wins[r * b.cols + c]
                if (!win || win.shattered || !win.lit) continue
                if (win.warm) warm++; else cool++
            }
        }
        const n = warm + cool
        if (!n) continue
        const cx = x + b.w / 2
        const rx = Math.max(64, b.w)
        const a = Math.min(0.34, 0.07 * n)
        const col = warm >= cool ? '255,190,100' : '140,200,255'
        // sidewalk pool: the strong half of the spill
        const pool = ctx.createRadialGradient(cx, GROUND + 10, 6, cx, GROUND + 10, rx)
        pool.addColorStop(0, `rgba(${col},${a})`); pool.addColorStop(1, `rgba(${col},0)`)
        ctx.fillStyle = pool
        ctx.beginPath(); ctx.ellipse(cx, GROUND + 12, rx, 24, 0, 0, 6.28); ctx.fill()
        // road spill: the same light crossing the curb onto the asphalt,
        // wider and fainter so the street band keeps the towers' glow
        const spill = ctx.createRadialGradient(cx, GROUND + SW + 8, 6, cx, GROUND + SW + 8, rx * 1.15)
        spill.addColorStop(0, `rgba(${col},${a * 0.5})`); spill.addColorStop(1, `rgba(${col},0)`)
        ctx.fillStyle = spill
        ctx.beginPath(); ctx.ellipse(cx, GROUND + SW + 10, rx * 1.15, 16, 0, 0, 6.28); ctx.fill()
    }
    ctx.restore()
    // street-light pools: the band's own light sources at the same stations
    // the lamps stand at (drawStreetLamps) — a warm pool on the walk and its
    // spill on the road, so the dusk band has light with a findable source
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    for (let lx = -(((camX % LAMP_SPACING) + LAMP_SPACING) % LAMP_SPACING); lx < W + LAMP_SPACING; lx += LAMP_SPACING) {
        const px = lx + 16
        const pool = ctx.createRadialGradient(px, GROUND + SW + 2, 4, px, GROUND + SW + 2, 62)
        pool.addColorStop(0, 'rgba(255,205,120,0.20)')
        pool.addColorStop(0.5, 'rgba(255,180,100,0.10)')
        pool.addColorStop(1, 'rgba(255,160,80,0)')
        ctx.fillStyle = pool
        ctx.beginPath(); ctx.ellipse(px, GROUND + SW + 4, 62, 26, 0, 0, 6.28); ctx.fill()
        const core = ctx.createRadialGradient(px, GROUND + SW, 2, px, GROUND + SW, 20)
        core.addColorStop(0, 'rgba(255,225,160,0.30)')
        core.addColorStop(1, 'rgba(255,200,120,0)')
        ctx.fillStyle = core
        ctx.beginPath(); ctx.ellipse(px, GROUND + SW + 1, 20, 9, 0, 0, 6.28); ctx.fill()
    }
    ctx.restore()
    // dusk sheen fading down from the curb — the sky's last light on the road
    const sheen = ctx.createLinearGradient(0, GROUND + SW, 0, GROUND + SW + 34)
    sheen.addColorStop(0, hexA(P.haze, 0.22)); sheen.addColorStop(1, hexA(P.haze, 0))
    ctx.fillStyle = sheen; ctx.fillRect(0, GROUND + SW, W, 34)
    ctx.strokeStyle = hexA(P.edge, 0.5); ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(0, GROUND + 1); ctx.lineTo(W, GROUND + 1); ctx.stroke()
    // curb: lit top edge at 1x-legible weight, then the road-side face in
    // shadow one line down so walk and road never merge into one black band
    ctx.strokeStyle = 'rgba(255,255,255,0.38)'; ctx.lineWidth = 1.5
    ctx.beginPath(); ctx.moveTo(0, GROUND + SW + 0.5); ctx.lineTo(W, GROUND + SW + 0.5); ctx.stroke()
    ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(0, GROUND + SW + 2.5); ctx.lineTo(W, GROUND + SW + 2.5); ctx.stroke()
    // worn lane dashes mid-road (they used to sit on the curb line at
    // GROUND+44 == GROUND+SW, invisible against it); faded paint at dusk
    ctx.strokeStyle = 'rgba(255,255,255,0.26)'; ctx.lineWidth = 3; ctx.setLineDash([26, 30])
    ctx.lineDashOffset = -(((camX % 56) + 56) % 56)
    ctx.beginPath(); ctx.moveTo(0, GROUND + 70); ctx.lineTo(W, GROUND + 70); ctx.stroke()
    ctx.lineDashOffset = 0
    ctx.setLineDash([])
}

// The street lamps: one post per LAMP_SPACING world px at the curb. index.jsx
// calls drawStreetLamps AFTER drawBuildings so the posts stand in FRONT of the
// facades (curb furniture is nearer than the towers) and BEHIND the cars and
// the monster (the road is nearer still). Dark post, warm head, hot core — the
// light pools in drawGround sit at the same stations, so the eye finds the
// source of every pool on the band. Deterministic: no rng, no per-frame jitter.
export const LAMP_SPACING = 240
export function drawStreetLamps(ctx, g) {
    const camX = g.camX
    const baseY = GROUND + 44 - 2
    const topY = baseY - 84
    ctx.save()
    for (let lx = -(((camX % LAMP_SPACING) + LAMP_SPACING) % LAMP_SPACING); lx < W + LAMP_SPACING; lx += LAMP_SPACING) {
        const x = lx
        // post: dark silhouette with a 1px lit edge on the sky side
        ctx.strokeStyle = 'rgba(8,6,12,0.92)'
        ctx.lineWidth = 3
        ctx.beginPath(); ctx.moveTo(x, baseY); ctx.lineTo(x, topY); ctx.stroke()
        ctx.strokeStyle = 'rgba(255,255,255,0.10)'
        ctx.lineWidth = 1
        ctx.beginPath(); ctx.moveTo(x - 1.5, baseY); ctx.lineTo(x - 1.5, topY); ctx.stroke()
        // arm reaching over the road, then the head
        ctx.strokeStyle = 'rgba(8,6,12,0.92)'
        ctx.lineWidth = 2.5
        ctx.beginPath(); ctx.moveTo(x, topY); ctx.quadraticCurveTo(x + 10, topY - 6, x + 16, topY - 2); ctx.stroke()
        // halo + hot core at the head
        const halo = ctx.createRadialGradient(x + 16, topY - 1, 1, x + 16, topY - 1, 15)
        halo.addColorStop(0, 'rgba(255,214,140,0.55)')
        halo.addColorStop(1, 'rgba(255,190,110,0)')
        ctx.fillStyle = halo
        ctx.beginPath(); ctx.arc(x + 16, topY - 1, 15, 0, 6.28); ctx.fill()
        ctx.fillStyle = '#ffe9b8'
        ctx.beginPath(); ctx.ellipse(x + 16, topY - 1, 3.5, 2.5, 0, 0, 6.28); ctx.fill()
        // base plate at the curb
        ctx.fillStyle = 'rgba(8,6,12,0.92)'
        ctx.fillRect(x - 4, baseY - 3, 8, 5)
    }
    ctx.restore()
}

// ------------------------------------------------------------ buildings ----
// Seeded masonry for the live facades — ART.md §3 (texture, not flat fills),
// the shelf's own 1px stroke language (cf. TenDeep #3893, LodeRunner #4022):
// darker mortar courses with staggered vertical joints and sparse lit stone
// specks, all deterministic (sin-hash, no rng) so a given city never sparkles.
function masonry(ctx, x, y, w, h, seed) {
    const course = 15
    for (let r = 0, ry = y + course; ry < y + h - 2; r++, ry += course) {
        // grooved course: dark shadow line with a lit edge right under it.
        // Dark-on-dark alone (0.32 black on the near-black facade) vanishes at
        // scale 1, so every course also carries a faint light stroke — the
        // bevel pair is what reads as stone at 1:1 (ART.md §3, texture not flat).
        ctx.fillStyle = 'rgba(0,0,0,0.30)'
        ctx.fillRect(x, ry, w, 1)
        ctx.fillStyle = 'rgba(255,255,255,0.09)'
        ctx.fillRect(x, ry + 1, w, 1)
        let jx = x + ((Math.sin(r * 12.9898 + seed * 0.37) * 43758.5453) % 1 + 1) * 14
        while (jx < x + w - 4) {
            ctx.fillStyle = 'rgba(0,0,0,0.26)'
            ctx.fillRect(jx, ry, 1, course)
            ctx.fillStyle = 'rgba(255,255,255,0.06)'
            ctx.fillRect(jx + 1, ry, 1, course)
            const hsh = Math.sin(r * 78.233 + jx * 0.61 + seed * 0.11) * 43758.5453
            jx += 26 + Math.abs(hsh % 1) * 16
            if (hsh % 1 > 0.45) {
                // lit-stone catchlight, lifted from 0.05 (invisible) to read
                ctx.fillStyle = 'rgba(255,255,255,0.12)'
                ctx.fillRect(jx - 13, ry - course + 3, 9, 3)
            }
        }
    }
}

// deterministic 0..1 hash — same sin-hash language as masonry (no rng), so a
// given tower's clutter and weathering never sparkle between frames
const h01 = (n) => { const s = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s) }

// One window, framed and lit — shared by the standing facade and the crush
// floors so a tower reads the same while it falls. ART.md MODERN (texture, not
// flat fills): every pane gets a 1px frame and a sill; lit panes get a soft
// glow halo, mullions and a top highlight; dark panes carry a soft cool
// dusk sheen so unlit glass reads as glass, not a hard shape.
function windowPane(ctx, win, wx, wy, ww, wh, tick) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)'
    ctx.fillRect(wx - 1, wy - 1, ww + 2, wh + 2)
    ctx.fillStyle = 'rgba(255,255,255,0.10)'
    ctx.fillRect(wx - 1.5, wy + wh + 1, ww + 3, 1.5)
    if (win.shattered) {
        ctx.fillStyle = '#04060d'; ctx.fillRect(wx, wy, ww, wh)
        ctx.strokeStyle = 'rgba(210,230,255,0.4)'; ctx.lineWidth = 1
        ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + ww * 0.42, wy + wh * 0.62); ctx.lineTo(wx + ww * 0.18, wy + wh); ctx.stroke()
        ctx.beginPath(); ctx.moveTo(wx + ww, wy + wh * 0.3); ctx.lineTo(wx + ww * 0.55, wy + wh * 0.5); ctx.stroke()
        return
    }
    const flick = Math.sin(tick / 60 * 2.2 + win.ph) > -0.85
    if (win.lit && flick) {
        ctx.fillStyle = win.warm ? 'rgba(255,190,100,0.10)' : 'rgba(140,200,255,0.08)'
        ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6)
        ctx.fillStyle = win.warm ? 'rgba(255,209,102,0.92)' : 'rgba(140,200,255,0.9)'
        ctx.fillRect(wx, wy, ww, wh)
        ctx.fillStyle = 'rgba(24,18,34,0.8)'
        ctx.fillRect(wx + ww * 0.5 - 0.5, wy, 1, wh)
        ctx.fillRect(wx, wy + wh * 0.46, ww, 1)
        ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(wx, wy, ww, 2)
    } else {
        // Dark pane: near-black base with a faint cool dusk sheen across the
        // glass (#6891 gap 4) — a soft linear reflection instead of a hard dark
        // triangle, so unlit windows read as glass. Sheen side varies per pane
        // (deterministic); draw-only, no gameplay effect.
        ctx.fillStyle = 'rgba(10,12,22,0.85)'; ctx.fillRect(wx, wy, ww, wh)
        const fromLeft = h01(win.ph * 5 + 2) < 0.5
        const g = ctx.createLinearGradient(
            fromLeft ? wx : wx + ww, wy,
            fromLeft ? wx + ww * 0.4 : wx + ww * 0.6, wy + wh
        )
        g.addColorStop(0, 'rgba(140,165,235,0.13)')
        g.addColorStop(0.55, 'rgba(120,145,220,0.05)')
        g.addColorStop(1, 'rgba(120,145,220,0)')
        ctx.fillStyle = g; ctx.fillRect(wx, wy, ww, wh)
        // thin sky glint along the top edge of the glass
        ctx.fillStyle = 'rgba(150,170,255,0.08)'; ctx.fillRect(wx, wy, ww, 1)
    }
}

// Street-level entrance — door, awning in the city's neon accent, frame and
// stoop: the tower meets the street as architecture, not a cut-off fill.
function entrance(ctx, x, b, P) {
    const dh = 20, dw = Math.max(12, b.w * 0.14)
    const dx = x + b.w * 0.18 + h01(b.x + 3.7) * Math.max(0, b.w * 0.64 - dw)
    const dy = GROUND - dh
    ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(dx - 3, GROUND - 2, dw + 6, 2)
    ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.fillRect(dx - 1.5, dy - 1.5, dw + 3, dh + 1.5)
    ctx.fillStyle = '#0b0d18'; ctx.fillRect(dx, dy, dw, dh)
    ctx.fillStyle = hexA(P.edge, 0.5)
    ctx.beginPath()
    ctx.moveTo(dx - 4, dy + 2); ctx.lineTo(dx + dw + 4, dy + 2); ctx.lineTo(dx + dw + 1, dy - 5); ctx.lineTo(dx - 1, dy - 5)
    ctx.closePath(); ctx.fill()
    ctx.fillStyle = hexA(P.edge, 0.12); ctx.fillRect(dx - 2, dy + 2, dw + 4, 6)
}

// Rooftop clutter — parapet cap, a water tower on wide roofs, AC boxes. The
// neon strip below the cap stays the roof-edge light; the antenna mast lives
// in drawBuildings. All seeded on the tower's x, so roofs are stable per city.
function roofClutter(ctx, x, y, b, seed) {
    ctx.fillStyle = 'rgba(14,10,22,0.96)'
    ctx.fillRect(x - 3, y - 8, b.w + 6, 5)
    ctx.fillStyle = 'rgba(255,255,255,0.08)'
    ctx.fillRect(x - 3, y - 8, b.w + 6, 1)
    const capY = y - 8
    if (b.w >= 92 && h01(seed + 11.3) > 0.3) {
        const tw = 26, th = 22
        const tx = x + b.w * 0.22 + h01(seed + 5.1) * Math.max(0, b.w - tw - b.w * 0.44)
        ctx.strokeStyle = 'rgba(10,8,16,0.9)'; ctx.lineWidth = 2
        ctx.beginPath()
        ctx.moveTo(tx + 3, capY); ctx.lineTo(tx + 5, capY - 7)
        ctx.moveTo(tx + tw - 3, capY); ctx.lineTo(tx + tw - 5, capY - 7)
        ctx.stroke()
        ctx.fillStyle = '#2a2136'
        ctx.fillRect(tx, capY - 7 - th, tw, th)
        ctx.beginPath(); ctx.ellipse(tx + tw / 2, capY - 7 - th, tw / 2, 4, 0, 0, 6.28); ctx.fill()
        ctx.fillStyle = 'rgba(255,255,255,0.10)'
        ctx.fillRect(tx + tw - 3, capY - 7 - th, 2, th)
        ctx.fillStyle = 'rgba(0,0,0,0.35)'
        ctx.fillRect(tx, capY - 7 - th * 0.45, tw, 2)
        ctx.fillStyle = '#1c1528'
        ctx.beginPath()
        ctx.moveTo(tx - 2, capY - 7 - th - 2); ctx.lineTo(tx + tw + 2, capY - 7 - th - 2); ctx.lineTo(tx + tw / 2, capY - 7 - th - 10)
        ctx.closePath(); ctx.fill()
    }
    if (h01(seed + 23.9) > 0.35) {
        const n = b.w > 110 ? 2 : 1
        for (let i = 0; i < n; i++) {
            const ax = x + b.w * 0.55 + i * 20 + h01(seed + 31 + i) * 8
            if (ax + 14 > x + b.w - 2) continue
            ctx.fillStyle = '#201a2c'
            ctx.fillRect(ax, capY - 8, 14, 8)
            ctx.fillStyle = 'rgba(0,0,0,0.4)'
            ctx.fillRect(ax + 2, capY - 6, 10, 1)
            ctx.fillRect(ax + 2, capY - 3.5, 10, 1)
            ctx.fillStyle = 'rgba(255,255,255,0.10)'
            ctx.fillRect(ax, capY - 8, 14, 1)
        }
    }
}

export function drawBuildings(ctx, gs, jit) {
    const camX = gs.camX
    const P = pal(gs.cityIndex)
    for (const b of gs.buildings) {
        if (!b.alive && !b.crumbling) continue
        const crumbling = !!b.crumbling
        const prog = crumbling ? Math.min(1, b.crumbling) : 0
        if (crumbling) {
            // THE FALL — a sequential top-down crush: the front drops floor by
            // floor and crushed floors land as thin jagged slabs, then the sim
            // flushes the body into rubble + 'landed'.
            const rows = b.rows
            const front = prog * (rows + 1)
            const lean = Math.sin(b.x * 0.013) * 14 * prog
            const shakeX = jit(-1.6, 1.6) * prog
            const x = b.x - camX + lean + shakeX
            if (x + b.w < -40 || x > W + 40) continue
            const hurt = 1 - b.hp / b.maxhp
            const ch = b.h / rows
            const cw = b.w / (b.cols + 1)
            const facade = `rgb(${34 + hurt * 8},${26 + hurt * 6},${44 + hurt * 10})`
            ctx.fillStyle = 'rgba(5,3,10,0.38)'
            ctx.beginPath(); ctx.ellipse(x + b.w / 2, GROUND + 9, b.w * 0.66, 11, 0, 0, 6.28); ctx.fill()
            let baseY = GROUND
            let capY = GROUND
            for (let r = rows - 1; r >= 0; r--) {
                const rp = Math.max(0, Math.min(1, front - r))
                const floorH = ch * (1 - rp * 0.92)
                const fy = baseY - floorH
                const jx = rp > 0 ? jit(-3.5, 3.5) * rp : 0
                const fx = x + jx
                capY = Math.min(capY, fy)
                if (rp >= 0.85) {
                    // fully crushed slab — flatter, warmer, darker
                    ctx.fillStyle = `rgb(${46 - rp * 12},${37 - rp * 9},${40 - rp * 9})`
                    ctx.fillRect(fx, fy, b.w, floorH)
                    ctx.fillStyle = 'rgba(255,190,120,0.85)'
                    ctx.fillRect(fx - 1, fy - 2, b.w + 2, 2.5)
                    ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 1.6
                    ctx.beginPath()
                    ctx.moveTo(fx + b.w * 0.22, fy + 1); ctx.lineTo(fx + b.w * 0.4, fy + floorH - 1)
                    ctx.moveTo(fx + b.w * 0.66, fy + 2); ctx.lineTo(fx + b.w * 0.58, fy + floorH - 2)
                    ctx.stroke()
                } else {
                    ctx.fillStyle = facade
                    ctx.fillRect(fx, fy, b.w, floorH)
                    ctx.fillStyle = 'rgba(255,255,255,0.22)'
                    ctx.fillRect(fx + b.w - 3, fy, 3, floorH)
                    for (let c = 0; c < b.cols; c++) {
                        const win = b.wins[r * b.cols + c]
                        const wx = fx + cw * (c + 1) - cw * 0.28, ww = cw * 0.56
                        const wy = fy + floorH * 0.24
                        const wh = Math.min(floorH * 0.5, ch * 0.5)
                        windowPane(ctx, win, wx, wy, ww, wh, gs.tick)
                    }
                }
                // floor separation line
                ctx.fillStyle = 'rgba(0,0,0,0.42)'
                ctx.fillRect(fx, fy, b.w, 1.5)
                // the crush front — the floor currently falling, brightest lip
                if (rp > 0 && rp < 0.85) {
                    ctx.fillStyle = 'rgba(255,170,96,0.95)'
                    ctx.fillRect(fx - 2, fy - 3, b.w + 4, 3)
                }
                baseY = fy
            }
            // roof edge on the pile top (neon, or red when hurt)
            ctx.fillStyle = hurt > 0.5 ? '#ff5470' : P.edge
            ctx.fillRect(x - 2, capY - 4, b.w + 4, 5)
            continue
        }
        const drawH = b.h
        const x = b.x - camX, y = GROUND - drawH
        if (x + b.w < -40 || x > W + 40) continue
        const hurt = 1 - b.hp / b.maxhp
        const shift = drawH * 0.55
        ctx.fillStyle = 'rgba(5,3,10,0.34)'
        ctx.beginPath()
        ctx.moveTo(x, GROUND); ctx.lineTo(x + b.w, GROUND)
        ctx.lineTo(x + b.w - shift, GROUND + 15); ctx.lineTo(x - shift, GROUND + 15)
        ctx.closePath(); ctx.fill()
        const g = ctx.createLinearGradient(x, y, x + b.w, y)
        g.addColorStop(0, `rgb(${34 + hurt * 8},${26 + hurt * 6},${44 + hurt * 10})`)
        g.addColorStop(1, `rgb(${22 + hurt * 6},${18 + hurt * 4},${30 + hurt * 8})`)
        ctx.fillStyle = g; ctx.fillRect(x, y, b.w, drawH)
        masonry(ctx, x, y, b.w, drawH, b.x)
        // grime streaks — weathered runs below the ledges, seeded per tower
        ctx.fillStyle = 'rgba(0,0,0,0.16)'
        for (let i = 0; i < 4; i++) {
            const gx = x + 4 + h01(b.x + 41 + i * 17) * (b.w - 10)
            const gy = y + h01(b.x + 53 + i * 29) * drawH * 0.55
            ctx.fillRect(gx, gy, 2, 18 + h01(b.x + 67 + i * 7) * 46)
        }
        // ledge bands every fourth floor — horizontal breaks in the facade
        const chF = b.h / (b.rows + 1)
        for (let r = 4; r < b.rows; r += 4) {
            const ly = y + chF * r
            ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(x - 1, ly, b.w + 2, 2)
            ctx.fillStyle = 'rgba(0,0,0,0.30)'; ctx.fillRect(x - 1, ly + 2, b.w + 2, 1)
        }
        entrance(ctx, x, b, P)
        // dusk sky-light falling on the upper facade
        const sg = ctx.createLinearGradient(x, y, x, y + drawH * 0.3)
        sg.addColorStop(0, 'rgba(255,170,110,0.09)')
        sg.addColorStop(1, 'rgba(255,170,110,0)')
        ctx.fillStyle = sg; ctx.fillRect(x, y, b.w, drawH * 0.3)
        ctx.fillStyle = 'rgba(0,0,0,0.22)'
        ctx.fillRect(x, y, 2, drawH)
        ctx.fillStyle = 'rgba(255,190,120,0.10)'
        ctx.fillRect(x + b.w - 5, y, 2, drawH)
        ctx.fillStyle = 'rgba(255,255,255,0.22)'
        ctx.fillRect(x + b.w - 3, y, 3, drawH)
        roofClutter(ctx, x, y, b, b.x)
        ctx.fillStyle = hurt > 0.5 ? '#ff5470' : P.edge
        ctx.fillRect(x - 2, y - 4, b.w + 4, 5)
        if (b.h > 260) {
            ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2
            ctx.beginPath(); ctx.moveTo(x + b.w * 0.5, y - 8); ctx.lineTo(x + b.w * 0.5, y - 34); ctx.stroke()
            ctx.fillStyle = '#ff5470'; ctx.beginPath(); ctx.arc(x + b.w * 0.5, y - 36, 3, 0, 6.28); ctx.fill()
        }
        const cw = b.w / (b.cols + 1), ch = chF
        for (let r = 0; r < b.rows; r++) {
            for (let c = 0; c < b.cols; c++) {
                const wy = y + ch * (r + 1) - ch * 0.26
                if (wy + ch * 0.5 > y + drawH) continue
                const win = b.wins[r * b.cols + c]
                const wx = x + cw * (c + 1) - cw * 0.28, ww = cw * 0.56, wh = ch * 0.5
                windowPane(ctx, win, wx, wy, ww, wh, gs.tick)
            }
        }
        if (hurt > 0.2) {
            ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 2
            ctx.beginPath()
            ctx.moveTo(x + b.w * 0.3, y + 6); ctx.lineTo(x + b.w * 0.45, y + drawH * 0.4); ctx.lineTo(x + b.w * 0.3, y + drawH * 0.72)
            if (hurt > 0.5) { ctx.moveTo(x + b.w * 0.7, y + 4); ctx.lineTo(x + b.w * 0.62, y + drawH * 0.5) }
            ctx.stroke()
        }
    }
}

export function drawRubble(ctx, gs) {
    for (const r of gs.rubbles) {
        const x = r.x - gs.camX
        if (x + r.w < -40 || x > W + 40) continue
        ctx.fillStyle = 'rgba(5,3,10,0.34)'
        ctx.beginPath(); ctx.ellipse(x + r.w / 2, GROUND + 4, r.w * 0.62, 4, 0, 0, 6.28); ctx.fill()
        ctx.fillStyle = '#3c3244'
        ctx.beginPath()
        ctx.moveTo(x, GROUND)
        for (let i = 0; i <= 8; i++) {
            const px = x + (r.w / 8) * i
            const py = GROUND - r.h * (0.4 + 0.6 * Math.abs(Math.sin(i * 2.1 + r.x)))
            ctx.lineTo(px, py)
        }
        ctx.lineTo(x + r.w, GROUND); ctx.closePath(); ctx.fill()
        ctx.fillStyle = '#54455a'
        for (let i = 0; i < 4; i++) ctx.fillRect(x + (r.w / 5) * i + 8, GROUND - r.h * 0.5 - (i % 2) * 10, 16, 12)
    }
}

// ------------------------------------------------------------- entities ----
export function drawCivilian(ctx, c, camX, t) {
    const x = c.x - camX, y = c.y
    if (x < -60 || x > W + 60) return
    if (!c.corpse) {
        ctx.fillStyle = 'rgba(5,3,10,0.38)'
        ctx.beginPath(); ctx.ellipse(x, y + 4, 11, 3, 0, 0, 6.28); ctx.fill()
    }
    ctx.save(); ctx.translate(x, y)
    if (c.corpse) {
        ctx.rotate(1.5)
        ctx.fillStyle = '#caa27a'; ctx.fillRect(-8, -4, 26, 8)
        ctx.fillStyle = '#8a6a4a'; ctx.beginPath(); ctx.arc(20, -4, 5, 0, 6.28); ctx.fill()
        ctx.restore(); return
    }
    const bob = Math.sin(c.wob * 9) * 2
    ctx.strokeStyle = '#3a2a3e'; ctx.lineWidth = 5; ctx.lineCap = 'round'
    const lp = Math.sin(c.wob * 9) * 6
    ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(-6 + lp * 0.3, 0); ctx.moveTo(0, -22); ctx.lineTo(6 - lp * 0.3, 0); ctx.stroke()
    ctx.fillStyle = c.waving ? '#ffd166' : c.color
    ctx.fillRect(-8, -44 + bob, 16, 22)
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(-8, -44 + bob, 16, 5)
    ctx.fillStyle = '#e8b48a'; ctx.beginPath(); ctx.arc(0, -52 + bob, 7, 0, 6.28); ctx.fill()
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; ctx.beginPath(); ctx.arc(-2, -54 + bob, 3, 0, 6.28); ctx.fill()
    if (c.hat) { ctx.fillStyle = '#3a2a3e'; ctx.fillRect(-9, -60 + bob, 18, 5); ctx.fillRect(-6, -66 + bob, 12, 6) }
    ctx.strokeStyle = '#e8b48a'; ctx.lineWidth = 4
    const wave = c.waving ? Math.sin(t * 8 + c.wob) * 10 : Math.sin(c.wob * 9) * 3
    ctx.beginPath(); ctx.moveTo(-6, -40 + bob); ctx.lineTo(-14, -58 + bob - wave); ctx.moveTo(6, -40 + bob); ctx.lineTo(14, -58 + bob + wave); ctx.stroke()
    ctx.restore()
}

export function drawTank(ctx, tr, camX, t) {
    const x = tr.x - camX, y = tr.y
    if (x < -120 || x > W + 120) return
    ctx.fillStyle = 'rgba(5,3,10,0.4)'
    ctx.beginPath(); ctx.ellipse(x, y + 4, 40, 5, 0, 0, 6.28); ctx.fill()
    ctx.save(); ctx.translate(x, y)
    ctx.fillStyle = '#2c3a2a'; ctx.fillRect(-34, -26, 68, 22)
    ctx.fillStyle = '#22301f'; ctx.fillRect(-38, -8, 76, 12)
    ctx.fillStyle = '#37472f'; ctx.fillRect(-22, -40, 44, 16)
    ctx.fillStyle = '#1c2418'; ctx.fillRect(18, -36, 38, 6)
    ctx.fillStyle = '#161c12'; ctx.fillRect(52, -38, 5, 10)
    const beacon = Math.sin(t * 6 + tr.wob) > 0
    ctx.fillStyle = beacon ? '#ff5470' : '#7c2a3a'; ctx.beginPath(); ctx.arc(0, -42, 3.5, 0, 6.28); ctx.fill()
    ctx.fillStyle = '#ff8a5c'; ctx.beginPath(); ctx.arc(-22, -28, 4, 0, 6.28); ctx.fill()
    ctx.fillStyle = '#141b10'; ctx.fillRect(-38, -4, 76, 4)
    for (let i = -36; i <= 36; i += 12) ctx.fillRect(i, -7, 3, 4)
    ctx.restore()
}

export function drawCar(ctx, c, camX, t, marked) {
    const x = c.x - camX, y = c.y
    if (x < -120 || x > W + 120) return
    if (!c.air) {
        ctx.fillStyle = 'rgba(5,3,10,0.38)'
        ctx.beginPath(); ctx.ellipse(x, y + 4, 36, 5, 0, 0, 6.28); ctx.fill()
    }
    ctx.save(); ctx.translate(x, y)
    // the thrown car tumbles end over end (#12407); traffic and the haul
    // overhead carry no rot and stay level
    if (c.rot) ctx.rotate(c.rot)
    ctx.fillStyle = '#23303f'
    ctx.beginPath()
    ctx.moveTo(-32, -6); ctx.lineTo(-28, -22); ctx.lineTo(-6, -24); ctx.lineTo(4, -34); ctx.lineTo(26, -34); ctx.lineTo(32, -18); ctx.lineTo(34, -6); ctx.closePath(); ctx.fill()
    if (marked) {
        // #12411: the in-range tell — a faint brighten on the body outline,
        // the same blue as the grab burst and the ground ring under it
        ctx.strokeStyle = 'rgba(159,212,255,0.6)'
        ctx.lineWidth = 1.5
        ctx.stroke()
    }
    ctx.fillStyle = '#0d1219'
    ctx.beginPath(); ctx.arc(-18, -4, 9, 0, 6.28); ctx.arc(18, -4, 9, 0, 6.28); ctx.fill()
    ctx.fillStyle = '#9fd4ff'; ctx.fillRect(-20, -22, 12, 8); ctx.fillRect(6, -32, 14, 8)
    const dir = (c.vx || 1) >= 0 ? 1 : -1
    ctx.fillStyle = 'rgba(255,230,170,0.12)'
    ctx.beginPath(); ctx.moveTo(dir * 32, -22); ctx.lineTo(dir * 110, -34); ctx.lineTo(dir * 110, -4); ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#ffe9b0'; ctx.fillRect(dir * 30, -24, 4, 5)
    const flash = Math.sin(t * 14) > 0
    ctx.fillStyle = flash ? '#ff4444' : '#4488ff'; ctx.beginPath(); ctx.arc(0, -38, 5, 0, 6.28); ctx.fill()
    ctx.restore()
}

// The in-range tell (#12411): a thin pulsing ground ring under the car HURL
// would take right now — drawn once per frame from the shell's own car pass,
// like the debris trail (#12407), no second particle path. The blue is the
// grab burst's (#9fd4ff): the ring pre-announces exactly what the burst
// confirms. It breathes at 1 Hz so the motion carries it at phone-landscape
// scale, where a static thin line would vanish into the paving.
export function drawGrabRing(ctx, c, camX, t) {
    const x = c.x - camX, y = c.y + 5
    if (x < -120 || x > W + 120) return
    const pu = 0.5 + 0.5 * Math.sin(t * 6.28)
    const rx = 42 + pu * 8            // 42..50 — the car (half-width 34) sits inside
    const ry = rx * 0.22
    ctx.save()
    ctx.strokeStyle = `rgba(159,212,255,${(0.16 + pu * 0.1).toFixed(3)})`
    ctx.lineWidth = 5
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.28); ctx.stroke()
    ctx.strokeStyle = `rgba(159,212,255,${(0.55 + pu * 0.35).toFixed(3)})`
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 6.28); ctx.stroke()
    ctx.restore()
}

export function drawHeli(ctx, h, camX, t) {
    const x = h.x - camX, y = h.y
    if (x < -120 || x > W + 120) return
    ctx.fillStyle = 'rgba(5,3,10,0.3)'
    ctx.beginPath(); ctx.ellipse(x, GROUND, 30, 5, 0, 0, 6.28); ctx.fill()
    ctx.save(); ctx.translate(x, y)
    // the sink reads on the sprite (#6362): nose-down on the dive, nose-up on
    // the climb home, level through the strafe run. Mode-only — the sprite is
    // never flipped, so a vx-sign tilt would lean the wrong way half the time.
    const modeTilt = h.mode === 'dive' ? -0.1 : h.mode === 'climb' ? 0.1 : 0
    const tilt = Math.sin(t * 3 + h.wob) * 0.06 + modeTilt
    ctx.rotate(tilt)
    ctx.fillStyle = 'rgba(255,255,255,0.10)'; ctx.beginPath(); ctx.ellipse(0, -36, 74, 5, 0, 0, 6.28); ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 4; ctx.lineCap = 'round'
    const rw = 60 + Math.sin(t * 40) * 6
    ctx.beginPath(); ctx.moveTo(-rw, -34); ctx.lineTo(rw, -34); ctx.stroke()
    ctx.fillStyle = '#3c3244'; ctx.beginPath(); ctx.ellipse(0, -8, 30, 16, 0, 0, 6.28); ctx.fill()
    ctx.fillStyle = '#4c4256'; ctx.beginPath(); ctx.ellipse(4, -14, 18, 10, 0, 0, 6.28); ctx.fill()
    ctx.strokeStyle = '#3c3244'; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(26, -10); ctx.lineTo(52, -18); ctx.stroke()
    ctx.fillStyle = '#ff8a5c'; ctx.fillRect(-34, -12, 8, 10)
    const beacon = Math.sin(t * 5 + h.wob) > 0
    ctx.fillStyle = beacon ? '#ff5470' : '#5c2130'; ctx.beginPath(); ctx.arc(52, -19, 3.5, 0, 6.28); ctx.fill()
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(-12, -10, 4, 0, 6.28); ctx.fill()
    ctx.restore()
}

export function drawHuman(ctx, xw, y, dir, t) {
    if (xw < -80 || xw > W + 80) return
    ctx.fillStyle = 'rgba(5,3,10,0.38)'
    ctx.beginPath(); ctx.ellipse(xw, y + 4, 12, 3, 0, 0, 6.28); ctx.fill()
    ctx.save(); ctx.translate(xw, y); ctx.scale(dir || 1, 1)
    const bob = Math.sin(t * 10) * 2
    ctx.strokeStyle = '#4a4038'; ctx.lineWidth = 6; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(0, -26); ctx.lineTo(-5 + Math.sin(t * 10) * 4, 0); ctx.moveTo(0, -26); ctx.lineTo(5 - Math.sin(t * 10) * 4, 0); ctx.stroke()
    ctx.fillStyle = '#d8cfc4'; ctx.fillRect(-9, -48 + bob, 18, 24)
    ctx.fillStyle = '#e8c4a0'; ctx.beginPath(); ctx.arc(0, -56 + bob, 8, 0, 6.28); ctx.fill()
    ctx.strokeStyle = '#e8c4a0'; ctx.lineWidth = 4
    ctx.beginPath(); ctx.moveTo(-7, -42 + bob); ctx.lineTo(-16, -62 + bob - Math.sin(t * 8) * 8); ctx.moveTo(7, -42 + bob); ctx.lineTo(16, -62 + bob + Math.sin(t * 8) * 8); ctx.stroke()
    ctx.restore()
}

export function drawBlimp(ctx, b, camX, t, human) {
    const x = b.x - camX, y = b.y + Math.sin(t * 1.4) * 6
    if (x < -260 || x > W + 260) return
    ctx.fillStyle = 'rgba(5,3,10,0.2)'
    ctx.beginPath(); ctx.ellipse(x, GROUND, 80, 7, 0, 0, 6.28); ctx.fill()
    ctx.save(); ctx.translate(x, y)
    ctx.fillStyle = '#5c2140'; ctx.beginPath(); ctx.ellipse(0, 0, 86, 34, 0, 0, 6.28); ctx.fill()
    ctx.fillStyle = '#7c2f4e'; ctx.beginPath(); ctx.ellipse(0, -6, 70, 22, 0, 0, 6.28); ctx.fill()
    ctx.strokeStyle = 'rgba(255,180,90,0.6)'; ctx.lineWidth = 3
    ctx.beginPath(); ctx.ellipse(0, 0, 86, 34, 0, -0.5, 0.5); ctx.stroke()
    ctx.fillStyle = '#5c2140'
    ctx.beginPath(); ctx.moveTo(-80, 0); ctx.lineTo(-112, -18); ctx.lineTo(-112, 18); ctx.closePath(); ctx.fill()
    ctx.beginPath(); ctx.moveTo(70, -22); ctx.lineTo(86, -40); ctx.lineTo(88, -18); ctx.closePath(); ctx.fill()
    const flick = Math.sin(t * 6) > 0 ? 1 : 0.3
    ctx.fillStyle = `rgba(255,209,102,${flick})`; ctx.beginPath(); ctx.arc(0, 26, 6, 0, 6.28); ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(-20, 30); ctx.lineTo(-14, 56); ctx.moveTo(20, 30); ctx.lineTo(14, 56); ctx.stroke()
    ctx.fillStyle = '#2a1b30'; ctx.fillRect(-18, 52, 36, 18)
    ctx.fillStyle = '#ffd166'; ctx.font = '700 9px ui-monospace, monospace'; ctx.textAlign = 'center'
    ctx.fillText('NEWS', 0, 64)
    if (human) {
        ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2
        ctx.beginPath(); ctx.moveTo(0, 56); ctx.lineTo(0, 84); ctx.stroke()
        ctx.save(); ctx.translate(0, 84); ctx.scale(human.dir || 1, 1)
        ctx.strokeStyle = '#4a4038'; ctx.lineWidth = 5; ctx.lineCap = 'round'
        ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(-5, 0); ctx.moveTo(0, -18); ctx.lineTo(5, 0); ctx.stroke()
        ctx.fillStyle = '#d8cfc4'; ctx.fillRect(-7, -36, 14, 18)
        ctx.fillStyle = '#e8c4a0'; ctx.beginPath(); ctx.arc(0, -44, 6, 0, 6.28); ctx.fill()
        ctx.strokeStyle = '#e8c4a0'; ctx.lineWidth = 3
        ctx.beginPath(); ctx.moveTo(-6, -30); ctx.lineTo(-13, -44 - Math.sin(t * 9) * 6); ctx.moveTo(6, -30); ctx.lineTo(13, -44 + Math.sin(t * 9) * 6); ctx.stroke()
        ctx.restore()
    }
    ctx.restore()
}

// ------------------------------------------------------------- monsters ----
// Pose helpers (pure — stompcheck pins the schedule): punch arm windup→snap,
// squash on land, idle sway.
export function punchT(attackT) {
    return attackT > 0 ? 1 - attackT / 16 : 0
}
export function armAngle(punchAim, t0) {
    if (t0 <= 0) return 0.38
    return punchAim === 'up' ? -0.72 : punchAim === 'down' ? 0.72 : 0
}

export function drawMonster(ctx, gs, t) {
    const p = gs.player
    const m = MONSTERS[gs.monster]
    const x = p.x - gs.camX, y = p.y
    const moving = Math.abs(p.vx) > 10
    const idle = p.onGround && !moving && p.attackT <= 0 && !p.climb && !p.reverting
    const lean = Math.max(-0.13, Math.min(0.13, p.vx * 0.00045))
    const punchP = punchT(p.attackT)
    const a0 = armAngle(p.punchAim, punchP)
    const bob = p.onGround ? Math.sin(p.walk * 2) * 3 : 0
    const sway = idle ? Math.sin(t * 2.2) * 2.2 : 0
    ctx.fillStyle = 'rgba(5,3,10,0.4)'
    ctx.beginPath(); ctx.ellipse(x, y + 4, 22, 5, 0, 0, 6.28); ctx.fill()
    // the monster's glow lights the street under it — the star of the show
    // should never stand in a dead patch of asphalt
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    const glowPool = ctx.createRadialGradient(x, y + 6, 4, x, y + 6, 54)
    glowPool.addColorStop(0, hexA(m.glow, 0.20)); glowPool.addColorStop(1, hexA(m.glow, 0))
    ctx.fillStyle = glowPool
    ctx.beginPath(); ctx.ellipse(x, y + 6, 54, 15, 0, 0, 6.28); ctx.fill()
    // backlight halo: sky-light bleeding from behind the silhouette, strongest
    // right at the outline so the star separates from any background — night
    // band, tower facade or haze (#10172)
    const halo = ctx.createRadialGradient(x, y - 64, 26, x, y - 64, 92)
    halo.addColorStop(0, hexA(m.glow, 0.20)); halo.addColorStop(0.55, hexA(m.glow, 0.10))
    halo.addColorStop(1, hexA(m.glow, 0))
    ctx.fillStyle = halo
    ctx.beginPath(); ctx.ellipse(x, y - 64, 96, 100, 0, 0, 6.28); ctx.fill()
    ctx.restore()
    // the sun's screen side, flipped back into local space (the transform
    // scales x by p.facing) — the warm rim follows the fixed sun (#10172)
    const side = (W * 0.68 >= x ? 1 : -1) * p.facing
    const warm = pal(gs.cityIndex).sun[0]
    const hurt = p.hurtT > 0 && Math.floor(t * 20) % 2 === 0
    const land = p.landT > 0 ? p.landT / 8 : 0
    const punchSquash = punchP > 0 ? Math.sin(Math.min(1, punchP) * Math.PI) * 0.12 : 0
    const squashY = 1 - punchSquash - land * 0.18
    const squashX = 1 + punchSquash * 0.7 + land * 0.16
    ctx.save()
    ctx.translate(x, y + bob + (idle ? sway : 0))
    if (hurt) ctx.globalAlpha = 0.4
    if (idle) ctx.rotate(Math.sin(t * 2.2) * 0.035)
    ctx.rotate(lean)
    ctx.scale(p.facing * squashX, squashY)
    ctx.shadowColor = m.glow; ctx.shadowBlur = 22
    const punching = punchP > 0
    const swing = punching ? 0 : Math.sin(p.walk * 2) * 0.16
    const a = a0 + swing
    if (m.body === 'ape') {
        ctx.strokeStyle = m.dark; ctx.lineWidth = 11; ctx.lineCap = 'round'
        const lp = Math.sin(p.walk * 2) * 10
        ctx.beginPath()
        ctx.moveTo(-8, -38); ctx.lineTo(-8 + lp * 0.5, -2)
        ctx.moveTo(10, -38); ctx.lineTo(10 - lp * 0.5, -2)
        ctx.stroke()
        ctx.strokeStyle = mixHex(m.dark, m.ac, 0.35); ctx.lineWidth = 4
        ctx.beginPath()
        ctx.moveTo(-9, -37); ctx.lineTo(-9 + lp * 0.5, -4)
        ctx.moveTo(9, -37); ctx.lineTo(9 - lp * 0.5, -4)
        ctx.stroke()
        ctx.fillStyle = bodyGrad(ctx, 0, -66, 34, 38, m)
        ctx.beginPath(); ctx.ellipse(0, -66, 34, 38, 0, 0, 6.28); ctx.fill()
        ctx.fillStyle = bodyAO(ctx, 0, -66, 34, 38, m)
        ctx.beginPath(); ctx.ellipse(0, -66, 34, 38, 0, 0, 6.28); ctx.fill()
        sunRim(ctx, 0, -66, 34, 38, side, warm)
        ctx.fillStyle = hexA(m.glow, 0.16)
        ctx.beginPath(); ctx.ellipse(-9, -78, 13, 17, -0.3, 0, 6.28); ctx.fill()
        ctx.strokeStyle = hexA(m.glow, 0.8); ctx.lineWidth = 3; ctx.lineCap = 'round'
        ctx.beginPath(); ctx.ellipse(0, -66, 31, 35, 0, Math.PI * 0.55, Math.PI * 1.25); ctx.stroke()
        ctx.strokeStyle = m.dark; ctx.lineWidth = 13
        ctx.beginPath(); ctx.moveTo(-22, -84); ctx.lineTo(-34 - Math.sin(p.walk * 2) * 6, -30); ctx.stroke()
        const reach = punching ? 62 : 26
        const ax = 22 + Math.cos(a) * reach, ay = -84 + Math.sin(a) * reach
        ctx.beginPath(); ctx.moveTo(22, -84); ctx.lineTo(ax, ay); ctx.stroke()
        ctx.strokeStyle = mixHex(m.dark, m.ac, 0.3); ctx.lineWidth = 5
        ctx.beginPath(); ctx.moveTo(21, -85); ctx.lineTo(ax - Math.cos(a) * 2, ay - Math.sin(a) * 2); ctx.stroke()
        const fx = ax + Math.cos(a) * 6, fy = ay + Math.sin(a) * 6
        ctx.fillStyle = mixHex(m.ac, m.glow, 0.25)
        ctx.beginPath(); ctx.arc(fx, fy, 12, 0, 6.28); ctx.fill()
        ctx.fillStyle = bodyAO(ctx, fx, fy, 12, 12, m)
        ctx.beginPath(); ctx.arc(fx, fy, 12, 0, 6.28); ctx.fill()
        ctx.fillStyle = mixHex(m.dark, m.ac, 0.2)
        for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(fx + i * 5, fy - 6, 1.8, 0, 6.28); ctx.fill() }
        ctx.strokeStyle = hexA(m.glow, 0.7); ctx.lineWidth = 2
        ctx.beginPath(); ctx.arc(fx, fy, 10, Math.PI * 1.1, Math.PI * 1.7); ctx.stroke()
        ctx.fillStyle = bodyGrad(ctx, 0, -112, 17, 15, m)
        ctx.beginPath(); ctx.ellipse(0, -112, 17, 15, 0, 0, 6.28); ctx.fill()
        sunRim(ctx, 0, -112, 17, 15, side, warm)
        ctx.fillStyle = m.dark
        ctx.beginPath(); ctx.ellipse(-16, -113, 4, 5, 0, 0, 6.28); ctx.fill()
        ctx.beginPath(); ctx.ellipse(16, -113, 4, 5, 0, 0, 6.28); ctx.fill()
        ctx.fillStyle = mixHex(m.ac, m.dark, 0.4)
        ctx.beginPath(); ctx.ellipse(3, -103, 10, 7, 0, 0, 6.28); ctx.fill()
        ctx.fillStyle = m.dark
        ctx.beginPath(); ctx.arc(1, -105, 1.3, 0, 6.28); ctx.fill()
        ctx.beginPath(); ctx.arc(6, -105, 1.3, 0, 6.28); ctx.fill()
        ctx.strokeStyle = m.dark; ctx.lineWidth = 2
        ctx.beginPath(); ctx.arc(3, -101, 6, 0.25, Math.PI - 0.25); ctx.stroke()
        ctx.fillStyle = m.dark
        ctx.beginPath(); ctx.ellipse(-6, -113, 4.6, 3.6, 0, 0, 6.28); ctx.fill()
        ctx.beginPath(); ctx.ellipse(7, -113, 4.6, 3.6, 0, 0, 6.28); ctx.fill()
        ctx.fillStyle = m.glow
        ctx.beginPath(); ctx.arc(-5, -113, 2.2, 0, 6.28); ctx.fill()
        ctx.beginPath(); ctx.arc(8, -113, 2.2, 0, 6.28); ctx.fill()
        ctx.fillStyle = '#fff'
        ctx.beginPath(); ctx.arc(-4.2, -114, 0.9, 0, 6.28); ctx.fill()
        ctx.beginPath(); ctx.arc(8.8, -114, 0.9, 0, 6.28); ctx.fill()
        ctx.strokeStyle = mixHex(m.dark, m.glow, 0.2); ctx.lineWidth = 2.5; ctx.lineCap = 'round'
        ctx.beginPath(); ctx.moveTo(-11, -118); ctx.lineTo(-2, -117); ctx.moveTo(3, -117); ctx.lineTo(12, -118); ctx.stroke()
    } else if (m.body === 'reptile') {
        ctx.strokeStyle = m.dark; ctx.lineWidth = 12; ctx.lineCap = 'round'
        ctx.beginPath(); ctx.moveTo(-18, -34); ctx.quadraticCurveTo(-52, -28, -78, -44 + Math.sin(p.walk * 3) * 8); ctx.stroke()
        ctx.fillStyle = m.dark
        for (let i = 0; i < 4; i++) { const tx2 = -30 - i * 13, ty = -32 - i * 3; ctx.beginPath(); ctx.moveTo(tx2, ty); ctx.lineTo(tx2 - 5, ty - 12 - Math.sin(i) * 4); ctx.lineTo(tx2 - 11, ty); ctx.closePath(); ctx.fill() }
        ctx.strokeStyle = m.dark; ctx.lineWidth = 11; ctx.lineCap = 'round'
        const lp = Math.sin(p.walk * 2) * 10
        ctx.beginPath(); ctx.moveTo(-8, -34); ctx.lineTo(-8 + lp * 0.5, -2); ctx.moveTo(10, -34); ctx.lineTo(10 - lp * 0.5, -2); ctx.stroke()
        ctx.strokeStyle = mixHex(m.dark, m.ac, 0.35); ctx.lineWidth = 4
        ctx.beginPath(); ctx.moveTo(-9, -33); ctx.lineTo(-9 + lp * 0.5, -4); ctx.moveTo(9, -33); ctx.lineTo(9 - lp * 0.5, -4); ctx.stroke()
        ctx.fillStyle = bodyGrad(ctx, 0, -52, 30, 26, m)
        ctx.beginPath(); ctx.ellipse(0, -52, 30, 26, 0, 0, 6.28); ctx.fill()
        ctx.fillStyle = bodyAO(ctx, 0, -52, 30, 26, m)
        ctx.beginPath(); ctx.ellipse(0, -52, 30, 26, 0, 0, 6.28); ctx.fill()
        sunRim(ctx, 0, -52, 30, 26, side, warm)
        ctx.fillStyle = hexA(m.glow, 0.16)
        ctx.beginPath(); ctx.ellipse(-8, -60, 13, 11, -0.3, 0, 6.28); ctx.fill()
        ctx.strokeStyle = hexA(m.glow, 0.8); ctx.lineWidth = 3; ctx.lineCap = 'round'
        ctx.beginPath(); ctx.ellipse(0, -52, 27, 23, 0, Math.PI * 0.55, Math.PI * 1.25); ctx.stroke()
        ctx.strokeStyle = hexA(m.dark, 0.6); ctx.lineWidth = 3
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(-2, -48 + i * 8, 14, 6, 0, 0.15, Math.PI - 0.15); ctx.stroke() }
        ctx.strokeStyle = m.ac; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(8, -68); ctx.lineTo(26, -102); ctx.stroke()
        ctx.strokeStyle = mixHex(m.ac, m.glow, 0.45); ctx.lineWidth = 6
        ctx.beginPath(); ctx.moveTo(7, -70); ctx.lineTo(24, -102); ctx.stroke()
        ctx.fillStyle = m.dark
        for (let i = 0; i < 3; i++) { const nx = 10 + i * 6, ny = -74 - i * 10; ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(nx - 7, ny - 13); ctx.lineTo(nx - 1, ny + 4); ctx.closePath(); ctx.fill() }
        ctx.fillStyle = bodyGrad(ctx, 30, -108, 15, 11, m)
        ctx.beginPath(); ctx.ellipse(30, -108, 15, 11, 0.3, 0, 6.28); ctx.fill()
        ctx.fillStyle = bodyAO(ctx, 30, -108, 15, 11, m)
        ctx.beginPath(); ctx.ellipse(30, -108, 15, 11, 0.3, 0, 6.28); ctx.fill()
        sunRim(ctx, 30, -108, 15, 11, side, warm, 0.3)
        ctx.fillStyle = mixHex(m.ac, m.dark, 0.25)
        ctx.beginPath(); ctx.ellipse(41, -105, 6, 4.5, 0.3, 0, 6.28); ctx.fill()
        ctx.fillStyle = m.dark
        ctx.beginPath(); ctx.arc(42, -108, 1.2, 0, 6.28); ctx.fill()
        ctx.fillStyle = m.dark; ctx.fillRect(28, -104, 18, 5)
        ctx.fillStyle = '#e8f6f2'
        for (let i = 0; i < 3; i++) { const tx2 = 31 + i * 5; ctx.beginPath(); ctx.moveTo(tx2, -104); ctx.lineTo(tx2 + 3, -104); ctx.lineTo(tx2 + 1.5, -99.5); ctx.closePath(); ctx.fill() }
        ctx.fillStyle = m.glow; ctx.beginPath(); ctx.arc(34, -112, 3.4, 0, 6.28); ctx.fill()
        ctx.fillStyle = '#0b0714'; ctx.beginPath(); ctx.arc(34, -112, 1.6, 0, 6.28); ctx.fill()
        ctx.strokeStyle = mixHex(m.dark, m.glow, 0.25); ctx.lineWidth = 2.5; ctx.lineCap = 'round'
        ctx.beginPath(); ctx.moveTo(29, -116); ctx.lineTo(38, -115); ctx.stroke()
        ctx.fillStyle = m.glow; ctx.beginPath(); ctx.moveTo(22, -118); ctx.lineTo(30, -132); ctx.lineTo(36, -118); ctx.closePath(); ctx.fill()
        const reach = punching ? 56 : 20
        const ax = 12 + Math.cos(a) * reach, ay = -60 + Math.sin(a) * reach
        ctx.strokeStyle = m.dark; ctx.lineWidth = 10
        ctx.beginPath(); ctx.moveTo(12, -60); ctx.lineTo(ax, ay); ctx.stroke()
        ctx.strokeStyle = mixHex(m.dark, m.ac, 0.3); ctx.lineWidth = 4
        ctx.beginPath(); ctx.moveTo(11, -61); ctx.lineTo(ax - Math.cos(a) * 2, ay - Math.sin(a) * 2); ctx.stroke()
        const fx = ax + Math.cos(a) * 5, fy = ay + Math.sin(a) * 5
        ctx.fillStyle = mixHex(m.ac, m.glow, 0.25)
        ctx.beginPath(); ctx.arc(fx, fy, 9, 0, 6.28); ctx.fill()
        ctx.fillStyle = bodyAO(ctx, fx, fy, 9, 9, m)
        ctx.beginPath(); ctx.arc(fx, fy, 9, 0, 6.28); ctx.fill()
        ctx.fillStyle = mixHex(m.dark, m.ac, 0.2)
        for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(fx + i * 4, fy - 4.5, 1.4, 0, 6.28); ctx.fill() }
    } else {
        ctx.strokeStyle = m.dark; ctx.lineWidth = 9; ctx.lineCap = 'round'
        ctx.beginPath(); ctx.moveTo(-14, -30); ctx.lineTo(-26, -6 + Math.sin(p.walk * 2.4) * 5); ctx.moveTo(2, -30); ctx.lineTo(6, -2); ctx.moveTo(12, -32); ctx.lineTo(18, -4); ctx.stroke()
        ctx.strokeStyle = mixHex(m.dark, m.ac, 0.35); ctx.lineWidth = 3.5
        ctx.beginPath(); ctx.moveTo(-15, -29); ctx.lineTo(-26, -8 + Math.sin(p.walk * 2.4) * 5); ctx.moveTo(1, -29); ctx.lineTo(5, -4); ctx.moveTo(11, -31); ctx.lineTo(17, -6); ctx.stroke()
        ctx.fillStyle = bodyGrad(ctx, 0, -62, 24, 30, m)
        ctx.beginPath(); ctx.ellipse(0, -62, 24, 30, -0.25, 0, 6.28); ctx.fill()
        ctx.fillStyle = bodyAO(ctx, 0, -62, 24, 30, m)
        ctx.beginPath(); ctx.ellipse(0, -62, 24, 30, -0.25, 0, 6.28); ctx.fill()
        sunRim(ctx, 0, -62, 24, 30, side, warm, -0.25)
        ctx.fillStyle = hexA(m.glow, 0.16)
        ctx.beginPath(); ctx.ellipse(-7, -72, 9, 15, -0.25, 0, 6.28); ctx.fill()
        ctx.strokeStyle = hexA(m.glow, 0.75); ctx.lineWidth = 3; ctx.lineCap = 'round'
        ctx.beginPath(); ctx.ellipse(0, -62, 21, 27, -0.25, Math.PI * 0.55, Math.PI * 1.2); ctx.stroke()
        ctx.fillStyle = m.dark
        for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-16 + i * 8, -84 - Math.sin(i) * 4); ctx.lineTo(-12 + i * 8, -100 - Math.sin(i * 1.7) * 6); ctx.lineTo(-8 + i * 8, -84); ctx.closePath(); ctx.fill() }
        ctx.fillStyle = hexA(m.dark, 0.9)
        for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(2 + i * 6, -84 - Math.sin(i) * 3); ctx.lineTo(4 + i * 6, -98 - Math.sin(i * 2) * 5); ctx.lineTo(9 + i * 6, -82); ctx.closePath(); ctx.fill() }
        ctx.fillStyle = mixHex(m.ac, m.glow, 0.35)
        for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(14 - i * 5, -70 + i * 9); ctx.lineTo(24 - i * 5, -62 + i * 9); ctx.lineTo(12 - i * 5, -58 + i * 9); ctx.closePath(); ctx.fill() }
        const reach = punching ? 54 : 22
        const ax = 10 + Math.cos(a) * reach, ay = -74 + Math.sin(a) * reach
        ctx.strokeStyle = m.dark; ctx.lineWidth = 9
        ctx.beginPath(); ctx.moveTo(10, -74); ctx.lineTo(ax, ay); ctx.stroke()
        ctx.strokeStyle = mixHex(m.dark, m.ac, 0.3); ctx.lineWidth = 3.5
        ctx.beginPath(); ctx.moveTo(9, -75); ctx.lineTo(ax - Math.cos(a) * 2, ay - Math.sin(a) * 2); ctx.stroke()
        const fx = ax + Math.cos(a) * 5, fy = ay + Math.sin(a) * 5
        ctx.fillStyle = mixHex(m.ac, m.glow, 0.25)
        ctx.beginPath(); ctx.arc(fx, fy, 9, 0, 6.28); ctx.fill()
        ctx.fillStyle = bodyAO(ctx, fx, fy, 9, 9, m)
        ctx.beginPath(); ctx.arc(fx, fy, 9, 0, 6.28); ctx.fill()
        ctx.fillStyle = mixHex(m.dark, m.ac, 0.2)
        for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(fx + i * 4, fy - 4.5, 1.4, 0, 6.28); ctx.fill() }
        ctx.fillStyle = bodyGrad(ctx, 18, -100, 13, 12, m)
        ctx.beginPath(); ctx.ellipse(18, -100, 13, 12, 0.2, 0, 6.28); ctx.fill()
        ctx.fillStyle = bodyAO(ctx, 18, -100, 13, 12, m)
        ctx.beginPath(); ctx.ellipse(18, -100, 13, 12, 0.2, 0, 6.28); ctx.fill()
        sunRim(ctx, 18, -100, 13, 12, side, warm, 0.2)
        ctx.fillStyle = m.ac
        ctx.beginPath(); ctx.moveTo(10, -110); ctx.lineTo(12, -126); ctx.lineTo(19, -112); ctx.closePath(); ctx.fill()
        ctx.beginPath(); ctx.moveTo(22, -112); ctx.lineTo(28, -126); ctx.lineTo(31, -110); ctx.closePath(); ctx.fill()
        ctx.fillStyle = mixHex(m.dark, m.ac, 0.25)
        ctx.beginPath(); ctx.moveTo(12.5, -112); ctx.lineTo(13.5, -122); ctx.lineTo(17.5, -113); ctx.closePath(); ctx.fill()
        ctx.beginPath(); ctx.moveTo(24, -113); ctx.lineTo(27.5, -122); ctx.lineTo(29, -112); ctx.closePath(); ctx.fill()
        ctx.fillStyle = mixHex(m.ac, m.dark, 0.25)
        ctx.beginPath(); ctx.moveTo(26, -102); ctx.lineTo(38, -97); ctx.lineTo(36, -90); ctx.lineTo(24, -92); ctx.closePath(); ctx.fill()
        ctx.fillStyle = m.dark
        ctx.beginPath(); ctx.arc(36.5, -96, 1.7, 0, 6.28); ctx.fill()
        ctx.strokeStyle = m.dark; ctx.lineWidth = 1.6
        ctx.beginPath(); ctx.moveTo(28, -92.5); ctx.lineTo(36, -91.5); ctx.stroke()
        ctx.fillStyle = m.glow; ctx.beginPath(); ctx.arc(23, -103, 3, 0, 6.28); ctx.fill()
        ctx.fillStyle = '#0b0714'; ctx.beginPath(); ctx.arc(23, -103, 1.5, 0, 6.28); ctx.fill()
        ctx.strokeStyle = mixHex(m.dark, m.glow, 0.25); ctx.lineWidth = 2.2; ctx.lineCap = 'round'
        ctx.beginPath(); ctx.moveTo(18, -108); ctx.lineTo(27, -106); ctx.stroke()
    }
    if (p.eatT > 0) {
        const prog = Math.sin(Math.min(1, (24 - p.eatT) / 24) * Math.PI)
        const mo = 4 + 12 * prog
        const mouth = m.body === 'ape' ? { x: 8, y: -104 } : m.body === 'reptile' ? { x: 42, y: -98 } : { x: 30, y: -92 }
        ctx.fillStyle = '#1a0a14'
        ctx.beginPath(); ctx.ellipse(mouth.x, mouth.y, mo * 1.1, mo * 0.62, 0, 0, 6.28); ctx.fill()
        ctx.fillStyle = '#fff'
        for (let i = 0; i < 5; i++) {
            const tx2 = mouth.x - mo * 0.55 + i * (mo * 1.1 / 4)
            ctx.beginPath(); ctx.moveTo(tx2, mouth.y - mo * 0.42); ctx.lineTo(tx2 + mo * 0.11, mouth.y - mo * 0.06); ctx.lineTo(tx2 + mo * 0.22, mouth.y - mo * 0.42); ctx.closePath(); ctx.fill()
        }
        ctx.fillStyle = `rgba(255,209,102,${0.55 + prog * 0.3})`
        ctx.beginPath(); ctx.arc(mouth.x, mouth.y + mo * 0.18, mo * 0.34, 0, 6.28); ctx.fill()
    }
    if (p.climb) { ctx.fillStyle = m.glow; ctx.beginPath(); ctx.arc(-p.climbSide * 6, -70, 4 + Math.sin(t * 14) * 2, 0, 6.28); ctx.fill() }
    ctx.restore()
    ctx.shadowBlur = 0
    if (p.attackT > 0) {
        const aim = p.punchAim
        const hx = x + p.facing * 74
        const hy = y - 60 + (aim === 'up' ? -50 : aim === 'down' ? 52 : 0)
        const al = Math.max(0, p.attackT / 16)
        ctx.save()
        ctx.globalAlpha = al * 0.9
        ctx.strokeStyle = '#ffd166'; ctx.lineCap = 'round'
        ctx.shadowColor = '#ffb347'; ctx.shadowBlur = 16
        ctx.lineWidth = 7 * al + 2
        ctx.beginPath(); ctx.moveTo(x + p.facing * 30, y - 68); ctx.lineTo(hx, hy); ctx.stroke()
        ctx.lineWidth = 2.5 * al + 1
        ctx.strokeStyle = '#fff3d6'
        ctx.beginPath(); ctx.moveTo(x + p.facing * 30, y - 68); ctx.lineTo(hx, hy); ctx.stroke()
        ctx.restore()
    }
}

export function drawBullets(ctx, gs) {
    for (const b of gs.bullets) {
        const x = b.x - gs.camX
        ctx.strokeStyle = b.col; ctx.lineWidth = 4; ctx.lineCap = 'round'
        ctx.shadowColor = b.col; ctx.shadowBlur = 10
        ctx.beginPath(); ctx.moveTo(x - b.vx * 1.8, b.y - b.vy * 1.8); ctx.lineTo(x, b.y); ctx.stroke()
        ctx.shadowBlur = 0
    }
}

// ----------------------------------------------------------------- HUD ----
// Corner clearance law (#2899): ARCADE chip sits viewport top-left, PAUSE
// top-right — meaningful ink stays inside x∈[84, W−140], below row 16 is fine.
export function drawHud(ctx, gs) {
    const m = MONSTERS[gs.monster]
    // Plate backing is near-opaque with a hairline edge (#6891 gap 3): the old
    // 0.55-alpha fill let the revert blimp and clouds bleed through and wash
    // the readouts. Plate geometry and all text are unchanged.
    const plate = (x, y, w, h) => {
        ctx.fillStyle = 'rgba(10,7,20,0.95)'
        ctx.fillRect(x, y, w, h)
        ctx.strokeStyle = 'rgba(255,209,102,0.2)'
        ctx.lineWidth = 1
        ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1)
    }
    ctx.textAlign = 'left'
    plate(84, 14, 210, 46)
    ctx.fillStyle = m.ac
    ctx.font = '900 15px ui-monospace, monospace'
    ctx.fillText(m.name, 96, 32)
    ctx.fillStyle = 'rgba(255,255,255,0.12)'
    ctx.fillRect(96, 40, 186, 10)
    const w = Math.max(0, gs.player.hp / 100) * 186
    const g = ctx.createLinearGradient(96, 0, 282, 0)
    g.addColorStop(0, '#ff5470'); g.addColorStop(1, '#ffb347')
    ctx.fillStyle = g
    ctx.fillRect(96, 40, w, 10)
    // lives: tiny monster heads
    for (let i = 0; i < gs.lives; i++) { ctx.fillStyle = i === 0 ? m.ac : hexA(m.ac, 0.7); ctx.beginPath(); ctx.arc(99 + i * 14, 56, 4, 0, 6.28); ctx.fill() }

    ctx.textAlign = 'center'
    plate(W / 2 - 130, 14, 260, 46)
    ctx.fillStyle = 'rgba(255,255,255,0.5)'
    ctx.font = '700 9px ui-monospace, monospace'
    ctx.fillText(cityName(gs.cityIndex), W / 2, 28)
    ctx.fillStyle = '#fff'
    ctx.font = '900 18px ui-monospace, monospace'
    ctx.fillText(`DAY ${gs.day}`, W / 2, 48)
    ctx.fillStyle = 'rgba(255,255,255,0.55)'
    ctx.font = '700 9px ui-monospace, monospace'
    const left = buildingsLeft(gs)
    ctx.fillText(`${left} BUILDING${left === 1 ? '' : 'S'} LEFT`, W / 2, 60)

    ctx.textAlign = 'right'
    plate(W - 320, 14, 180, 46)
    ctx.fillStyle = 'rgba(255,255,255,0.5)'
    ctx.font = '700 9px ui-monospace, monospace'
    ctx.fillText('SCORE', W - 156, 28)
    ctx.fillStyle = '#fff'
    ctx.font = '900 18px ui-monospace, monospace'
    ctx.fillText(String(gs.score).toLocaleString(), W - 156, 48)
    if (gs.combo > 1) {
        ctx.fillStyle = '#ffd166'
        ctx.font = '900 11px ui-monospace, monospace'
        ctx.fillText(`COMBO ×${gs.combo.toFixed(1)}`, W - 156, 60)
    }
    ctx.textAlign = 'left'
}
