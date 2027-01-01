// art.js — every pixel of PRINCE OF PERSIA EX, generated in code. MODERN bar
// per docs/ART.md (#7243 asks for recent-PoP-grade presentation): a layered
// night court — parallax skyline and arcaded wall, torches that pool trembling
// light, banners that sway, dust in the glow, contact shadows under the
// prince — while the 1989 identity stays readable in five seconds: the palace,
// the flasks, the hour, the white-tuned prince with the crimson sash.
//
// Nothing here feeds the sim; the determinism law is untouched (every wobble
// is tick arithmetic, no Math.random in anything that reaches state()).

import { CFG, chompDown } from './sim.js'
import { ROOM_W, LEVEL_COUNT } from './levels.js'
import { JOINTS, sampleClip } from './anim.js'
import { makeCloth, stepCloth, COLS, ROWS, restWidth } from './cloth.js'

export const VW = 960
export const VH = 540
const T = CFG.TILE
const GRID_Y = VH - 10 * T // the court floor sits at the bottom; sky above
// the sky band: the arcaded wall's cornice sits here, so the night sky, the
// moon and the far city all live above it and read as sky, not as wall
const SKY = 140

// ---- palette ----------------------------------------------------------------

const PAL = {
    skyTop: '#0a0a1e', skyMid: '#141433', skyLow: '#2a2040',
    star: '#cdd3ff',
    moon: '#f4ecd8', moonGlow: 'rgba(244,236,216,0.10)',
    far: '#161629', farEdge: '#20203a',
    // the far city as a silhouette *against* the lit horizon (#9430): darker
    // than the sky at that height, so the domes and minarets read even with
    // their feet behind the court's masonry
    citySil: '#0d0d1e',
    mid: '#232340', midDark: '#1b1b32', arch: '#141428',
    window: '#e8a84a',
    stone: '#3a3a58', stoneDark: '#2c2c46', mortar: '#22223a',
    ledgeTop: '#8d87a8', ledgeWarm: '#a89878',
    torchWarm: '#ffb04a', torchMid: '#ff8a2a', torchCore: '#ffe8a0',
    door: '#120e18', doorGlow: '#ffc86a',
    tunic: '#e9ddc2', tunicShade: '#c9ba9c', tunicDark: '#a89878',
    sash: '#b03040', sashDark: '#7e2030',
    skin: '#d8a878', skinShade: '#b88858',
    hair: '#33241c', cap: '#7a2838',
    boot: '#5a4a3c',
    // the guard (stage 2b): steel over dark cloth — the prince in reverse.
    // Where the prince is white tunic and crimson sash, the guard is iron and
    // night, so the duel reads at a glance: light answers dark.
    armor: '#50506e', armorShade: '#383850', armorDark: '#2a2a40',
    helm: '#62627e', helmDark: '#44445c',
    // #8250: the era's shading language — one cool rim of light (the torch
    // side) that reads the harness as metal at court distance
    helmRim: '#9a9ac2',
    guardCloth: '#3c3450',
    // the vizier (stage 5 slice 1 of #7243): ink over gold — the throne
    // room's own colors worn against the prince's white and crimson. No
    // iron: the harness is a robe, the helm a tall hat, and the only metal
    // is the trim.
    robe: '#241436', robeShade: '#1a0e28', robeDark: '#120a1c',
    trim: '#c8a038', trimDark: '#8a6c20',
    hat: '#1c1030', hatBand: '#c8a038',
    beard: '#b8b4c8',
    bladeGold: '#e8d8a0',
    blade: '#d8e0f0', bladeDark: '#9aa4bc',
    shieldFace: '#5c4c30', shieldRim: '#8a7448',
    hud: '#e8d060', hudDim: '#8a8ab0',
    flask: '#d04050', flaskEmpty: '#3a3040',
    poison: '#5a7cf0',   // the blue flask's liquid (stage 3 slice 1 of #7243)
    flipInk: '#c060e0',  // the upside-down's liquid and HUD label (stage 6 of #8201 — the rebuild's FLASK_INK.u)
    // the shadow of the lair (stage 4 slice 2 of #7243): near-black ink —
    // the prince's own silhouette with the light taken out of it
    shadowInk: '#0a0a14',
}

// deterministic noise for stars + grain (module-load, seeded — never Math.random)
function mulberry32(seed) {
    let a = seed | 0
    return () => {
        a = (a + 0x6d2b79f5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}
const rngStars = mulberry32(20261214)
const STARS = Array.from({ length: 64 }, () => ({
    x: rngStars() * VW, y: rngStars() * (SKY - 24) + 4,
    r: 0.6 + rngStars() * 1.1, ph: rngStars() * 6.28,
}))
const rngGrain = mulberry32(777)
const GRAIN = Array.from({ length: 220 }, () => ({ x: rngGrain(), y: rngGrain(), a: 0.04 + rngGrain() * 0.08 }))

// ---- stone texture (precomputed once; patterns align in world space) --------

let stoneTex = null
function getStoneTex() {
    if (stoneTex || typeof document === 'undefined') return stoneTex
    const cnv = document.createElement('canvas')
    cnv.width = T * 2
    cnv.height = T * 2
    const c = cnv.getContext('2d')
    c.fillStyle = PAL.stone
    c.fillRect(0, 0, T * 2, T * 2)
    // two brick courses per tile, offset half a brick per course
    const bh = T / 2
    const bw = T
    c.strokeStyle = PAL.mortar
    c.lineWidth = 2
    for (let row = 0; row < 4; row++) {
        const y = row * bh
        c.beginPath(); c.moveTo(0, y); c.lineTo(T * 2, y); c.stroke()
        const off = row % 2 ? bw / 2 : 0
        for (let x = -bw; x < T * 2 + bw; x += bw) {
            c.beginPath(); c.moveTo(x + off, y); c.lineTo(x + off, y + bh); c.stroke()
        }
    }
    // grain speckle
    for (const gr of GRAIN) {
        c.fillStyle = `rgba(${gr.a > 0.08 ? '255,244,220' : '10,10,24'},${gr.a})`
        c.fillRect(gr.x * T * 2, gr.y * T * 2, 2, 2)
    }
    stoneTex = cnv
    return stoneTex
}

// ---- helpers ------------------------------------------------------------------

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)

export function fitAttractFont(msg, maxW, size, min) {
    let s = size
    while (s > min && msg.length * s * 0.62 > maxW) s--
    return s
}

// ground y below a point (for contact shadows) — first solid tile top. Spikes
// count (they ARE solid); a trapdoor counts while its plank holds (stage 4
// slice 4 — an open one is the void); the void under the grid returns -1 — a
// bottomless shaft has no floor to cast a shadow on, and drawShadow skips it.
function groundBelow(g, x, y) {
    const c = Math.floor(x / T)
    for (let r = Math.floor(y / T); r < g.H; r++) {
        const v = g.level.solid[r * g.W + c]
        if (v === 1 || v === 2) return r * T
        if (v === 3) {
            const t = (g.traps || []).find((t2) => t2.c === c && t2.r === r)
            if (!t || !t.open) return r * T
        }
    }
    return -1
}

// ---- the world ----------------------------------------------------------------

function drawSky(ctx, g, opts) {
    const grad = ctx.createLinearGradient(0, 0, 0, VH)
    grad.addColorStop(0, PAL.skyTop)
    grad.addColorStop(0.55, PAL.skyMid)
    grad.addColorStop(1, PAL.skyLow)
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, VW, VH)
    // stars — twinkle is tick arithmetic
    const n = opts.lite ? 18 : STARS.length
    for (let i = 0; i < n; i++) {
        const s = STARS[i]
        const tw = 0.55 + 0.45 * Math.sin(g.tick * 0.02 + s.ph)
        ctx.fillStyle = `rgba(205,211,255,${0.65 * tw})`
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill()
    }
    // the moon, well clear of the reserved corners
    const mx = VW * 0.68, my = 64
    const glow = ctx.createRadialGradient(mx, my, 6, mx, my, 90)
    glow.addColorStop(0, PAL.moonGlow)
    glow.addColorStop(1, 'rgba(244,236,216,0)')
    ctx.fillStyle = glow
    ctx.fillRect(mx - 90, my - 90, 180, 180)
    ctx.fillStyle = PAL.moon
    ctx.beginPath(); ctx.arc(mx, my, 26, 0, 6.283); ctx.fill()
    ctx.fillStyle = 'rgba(190,182,160,0.5)'
    ctx.beginPath(); ctx.arc(mx - 8, my - 5, 5, 0, 6.283); ctx.fill()
    ctx.beginPath(); ctx.arc(mx + 7, my + 8, 3.4, 0, 6.283); ctx.fill()
}

function drawFarCity(ctx, g, camX) {
    // parallax skyline: domes and minarets, deterministic from x. The city
    // stands half behind the court's masonry, so it reads as a silhouette
    // against the lit horizon — darker fill, a moonlit rim on every roofline
    // and a few breathing window lights (#9430: the band above the court was
    // the flattest thing on screen; the look page's city now shows)
    const px = -camX * 0.22
    ctx.save()
    ctx.translate(px, 0)
    const base = SKY + 8 // the city stands behind the wall's cornice
    for (let i = 0; i < 26; i++) {
        const x = i * 130 - 60
        const h = 40 + ((i * 73) % 57)
        ctx.fillStyle = PAL.citySil
        ctx.fillRect(x, base - h, 96, h)
        ctx.fillStyle = 'rgba(244,236,216,0.13)'
        ctx.fillRect(x, base - h, 96, 2)
        if (i % 3 === 0) { // dome
            ctx.fillStyle = PAL.citySil
            ctx.beginPath(); ctx.arc(x + 48, base - h, 30, Math.PI, 0); ctx.fill()
            ctx.strokeStyle = 'rgba(244,236,216,0.13)'
            ctx.lineWidth = 2
            ctx.beginPath(); ctx.arc(x + 48, base - h, 29, Math.PI, 0); ctx.stroke()
        }
        if (i % 4 === 1) { // minaret
            ctx.fillStyle = PAL.citySil
            ctx.fillRect(x + 100, base - h - 50, 12, h + 50)
            ctx.beginPath(); ctx.arc(x + 106, base - h - 50, 9, Math.PI, 0); ctx.fill()
            ctx.fillStyle = 'rgba(244,236,216,0.13)'
            ctx.fillRect(x + 100, base - h - 51, 12, 2)
        }
        // window lights: sparse, deterministic, breathing on the court's tick
        for (let k = 0; k < 3; k++) {
            if ((i * 7 + k * 13) % 4 !== 0) continue
            const wx = x + 12 + ((i * 31 + k * 47) % 72)
            const wy = base - h + 10 + ((i * 17 + k * 29) % Math.max(1, h - 18))
            const br = 0.55 + 0.45 * Math.sin(g.tick * 0.015 + i * 1.7 + k * 2.3)
            ctx.fillStyle = `rgba(232,168,74,${0.22 + 0.30 * br})`
            ctx.fillRect(wx, wy, 3, 5)
        }
    }
    ctx.fillStyle = PAL.farEdge
    ctx.fillRect(-60, base - 12, 26 * 130, 4)
    ctx.restore()
}

function drawMidArcade(ctx, g, camX) {
    // parallax arcaded wall behind the court: arches, some lit from within
    const px = -camX * 0.5
    ctx.save()
    ctx.translate(px, 0)
    const top = SKY
    const wallW = g.W * T * 0.5 + VW + 200
    ctx.fillStyle = PAL.mid
    ctx.fillRect(-80, top, wallW, VH - SKY)
    ctx.fillStyle = PAL.midDark
    ctx.fillRect(-80, top, wallW, 8)
    // the cornice casts its own shadow: the band beneath it sinks into dark, so
    // the wall reads as masonry standing proud of the night, not a flat fill
    const cor = ctx.createLinearGradient(0, top + 8, 0, top + 52)
    cor.addColorStop(0, 'rgba(8,8,20,0.36)')
    cor.addColorStop(1, 'rgba(8,8,20,0)')
    ctx.fillStyle = cor
    ctx.fillRect(-80, top + 8, wallW, 44)
    // the cornice catches the moon on its top edge — the wall reads as masonry
    // standing proud of the night from the first frame (#9430)
    ctx.fillStyle = 'rgba(244,236,216,0.18)'
    ctx.fillRect(-80, top, wallW, 2)
    // a row of small arched windows rides the strip the court actually shows
    // (the tall arches below sit behind the masonry mass): the arcade's
    // breathing life belongs in the visible band, every third one lit
    for (let i = 0; i < Math.ceil((wallW + 160) / 96); i++) {
        const x = -80 + i * 96 + 40
        const wy = top + 12
        ctx.fillStyle = PAL.arch
        ctx.beginPath()
        ctx.moveTo(x, wy + 22); ctx.lineTo(x, wy + 8)
        ctx.arc(x + 7, wy + 8, 7, Math.PI, 0)
        ctx.lineTo(x + 14, wy + 22); ctx.closePath()
        ctx.fill()
        if (i % 3 === 1) {
            const br = 0.55 + 0.45 * Math.sin(g.tick * 0.02 + i * 1.7)
            ctx.fillStyle = `rgba(232,168,74,${0.28 + 0.32 * br})`
            ctx.fillRect(x + 3, wy + 9, 8, 12)
        }
    }
    // masonry courses over the arcade band — bed joints with a lit arris above
    // and staggered head joints. The fine grid belongs to the arch strip only;
    // the great face below the frieze gets its own ashlar further down
    const course = 28
    const head = 56
    let row = 0
    for (let y = top + 8; y < top + 214; y += course, row++) {
        ctx.fillStyle = 'rgba(14,14,30,0.40)'
        ctx.fillRect(-80, y, wallW, 1)
        ctx.fillStyle = 'rgba(150,150,190,0.05)'
        ctx.fillRect(-80, y + 1, wallW, 1)
        const off = (row % 2) * (head / 2)
        ctx.fillStyle = 'rgba(14,14,30,0.30)'
        for (let x = -80 + off; x < -80 + wallW; x += head) ctx.fillRect(x, y + 1, 1, course - 1)
    }
    const aw = 120
    const count = Math.ceil(wallW / aw)
    for (let i = 0; i < count; i++) {
        const x = -80 + i * aw
        // arch opening
        ctx.fillStyle = PAL.arch
        ctx.beginPath()
        ctx.moveTo(x + 22, top + 200)
        ctx.lineTo(x + 22, top + 96)
        ctx.arc(x + 52, top + 96, 30, Math.PI, 0)
        ctx.lineTo(x + 82, top + 200)
        ctx.closePath()
        ctx.fill()
        // the recess: dark deepens toward the crown, a sill line catches the
        // court light at the foot — the arch is a depth in the wall, not a sticker
        const rec = ctx.createLinearGradient(0, top + 66, 0, top + 200)
        rec.addColorStop(0, 'rgba(4,4,12,0.45)')
        rec.addColorStop(1, 'rgba(4,4,12,0)')
        ctx.fillStyle = rec
        ctx.fill()
        ctx.fillStyle = 'rgba(150,150,190,0.10)'
        ctx.fillRect(x + 20, top + 198, 64, 2)
        // a lit window in every third arch, breathing slowly
        if (i % 3 === 1) {
            const lit = 0.5 + 0.5 * Math.sin(g.tick * 0.008 + i * 2.1)
            ctx.fillStyle = `rgba(232,168,74,${0.16 + 0.2 * lit})`
            ctx.beginPath()
            ctx.moveTo(x + 34, top + 190)
            ctx.lineTo(x + 34, top + 110)
            ctx.arc(x + 52, top + 110, 18, Math.PI, 0)
            ctx.lineTo(x + 70, top + 190)
            ctx.closePath()
            ctx.fill()
        }
        // column highlight
        ctx.fillStyle = 'rgba(140,140,180,0.10)'
        ctx.fillRect(x + 88, top + 8, 6, 200)
    }
    // frieze: a tilework band stitching the arcade to the plain wall — ink
    // diamonds with a gold glint every fourth, the court's own vocabulary
    ctx.fillStyle = PAL.midDark
    ctx.fillRect(-80, top + 200, wallW, 12)
    ctx.fillStyle = 'rgba(8,8,20,0.5)'
    ctx.fillRect(-80, top + 212, wallW, 2)
    for (let x = -76, k = 0; x < -80 + wallW; x += 24, k++) {
        ctx.fillStyle = 'rgba(10,10,24,0.55)'
        ctx.beginPath()
        ctx.moveTo(x + 12, top + 202)
        ctx.lineTo(x + 19, top + 206)
        ctx.lineTo(x + 12, top + 210)
        ctx.lineTo(x + 5, top + 206)
        ctx.closePath()
        ctx.fill()
        if (k % 4 === 1) {
            ctx.fillStyle = 'rgba(200,160,56,0.18)'
            ctx.fillRect(x + 10, top + 204, 4, 4)
        }
    }
    // the great face below the frieze: large ashlar, not the arcade's fine grid
    // (#10648). Big courses with a seeded per-block tone so the torch pools and
    // the moon fall on stone, not on a flat navy fill — the out-run lesson of
    // large-scale structure at court scale. Deterministic hash, no Math.random.
    const ashTop = top + 214
    const ashH = 56
    const ashW = 112
    let arow = 0
    for (let y = ashTop; y < VH; y += ashH, arow++) {
        // bed joint: sunk, with the lit arris the moon catches above each course
        ctx.fillStyle = 'rgba(10,10,24,0.50)'
        ctx.fillRect(-80, y, wallW, 2)
        ctx.fillStyle = 'rgba(150,150,190,0.06)'
        ctx.fillRect(-80, y + 2, wallW, 1)
        const off = (arow % 2) * (ashW / 2)
        for (let x = -80 + off; x < -80 + wallW; x += ashW) {
            // seeded tone per block: a few sink darker, a few lift lighter, and
            // the rarest read as repair stones set into the wall
            const hh = ((arow * 73856093) ^ (Math.round(x) * 19349663)) >>> 0
            const t = (hh % 997) / 997
            if (t < 0.30) {
                ctx.fillStyle = `rgba(8,8,20,${(0.05 + 0.06 * t).toFixed(3)})`
                ctx.fillRect(x, y + 3, ashW - 2, ashH - 5)
            } else if (t > 0.72 && t <= 0.94) {
                ctx.fillStyle = `rgba(255,244,220,${(0.015 + 0.02 * (t - 0.72)).toFixed(3)})`
                ctx.fillRect(x, y + 3, ashW - 2, ashH - 5)
            } else if (t > 0.94) {
                ctx.fillStyle = 'rgba(150,150,190,0.05)'
                ctx.fillRect(x, y + 3, ashW - 2, ashH - 5)
                ctx.fillStyle = 'rgba(10,10,24,0.30)'
                ctx.fillRect(x, y + 3, ashW - 2, 1)
            }
            // head joint between blocks
            ctx.fillStyle = 'rgba(10,10,24,0.38)'
            ctx.fillRect(x + ashW - 2, y + 2, 2, ashH - 4)
        }
    }
    // the moon's kiss: the top of the great face catches a wash of the sky's
    // light and sinks back into the wall's own dark by mid-height
    const kiss = ctx.createLinearGradient(0, ashTop, 0, ashTop + 140)
    kiss.addColorStop(0, 'rgba(244,236,216,0.05)')
    kiss.addColorStop(1, 'rgba(244,236,216,0)')
    ctx.fillStyle = kiss
    ctx.fillRect(-80, ashTop, wallW, 140)
    // foot shadow: the wall sinks into the court floor, grounding the plane
    const foot = ctx.createLinearGradient(0, GRID_Y - 30, 0, GRID_Y)
    foot.addColorStop(0, 'rgba(6,6,16,0)')
    foot.addColorStop(1, 'rgba(6,6,16,0.40)')
    ctx.fillStyle = foot
    ctx.fillRect(-80, GRID_Y - 30, wallW, 30)
    ctx.restore()
}

function drawTiles(ctx, g, camX) {
    const tex = getStoneTex()
    const c0 = Math.max(0, Math.floor(camX / T))
    const c1 = Math.min(g.W - 1, Math.ceil((camX + VW) / T))
    ctx.save()
    ctx.translate(-camX, GRID_Y)
    if (tex) {
        const pat = ctx.createPattern(tex, 'repeat')
        ctx.fillStyle = pat || PAL.stone
        for (let r = 0; r < g.H; r++) {
            for (let c = c0; c <= c1; c++) {
                if (g.level.solid[r * g.W + c] !== 1) continue
                ctx.fillRect(c * T, r * T, T, T)
            }
        }
    } else {
        ctx.fillStyle = PAL.stone
        for (let r = 0; r < g.H; r++) {
            for (let c = c0; c <= c1; c++) {
                if (g.level.solid[r * g.W + c] === 1) ctx.fillRect(c * T, r * T, T, T)
            }
        }
    }
    // ledge readability: lit top edge where air meets stone (the 1989 lesson —
    // a floor must read as a floor at a glance)
    for (let r = 0; r < g.H; r++) {
        for (let c = c0; c <= c1; c++) {
            if (g.level.solid[r * g.W + c] !== 1) continue
            const above = r === 0 ? false : g.level.solid[(r - 1) * g.W + c] === 1
            if (!above) {
                ctx.fillStyle = PAL.ledgeTop
                ctx.fillRect(c * T, r * T, T, 3)
                ctx.fillStyle = 'rgba(255,220,160,0.14)'
                ctx.fillRect(c * T, r * T + 3, T, 2)
            }
            // dark face on exposed sides
            const left = c === 0 || g.level.solid[r * g.W + c - 1] === 1
            if (!left) { ctx.fillStyle = 'rgba(8,8,20,0.35)'; ctx.fillRect(c * T, r * T, 3, T) }
            const right = c === g.W - 1 || g.level.solid[r * g.W + c + 1] === 1
            if (!right) { ctx.fillStyle = 'rgba(8,8,20,0.35)'; ctx.fillRect((c + 1) * T - 3, r * T, 3, T) }
        }
    }
    // spike run: solid stone's deadlier cousin — three blades on a dark
    // plinth. The tips touch the tile's top edge on purpose: spikeAt kills on
    // ANY contact with the tile, so the art must not promise a safe rim.
    for (let r = 0; r < g.H; r++) {
        for (let c = c0; c <= c1; c++) {
            if (g.level.solid[r * g.W + c] !== 2) continue
            const x = c * T, y = r * T
            ctx.fillStyle = PAL.stoneDark
            ctx.fillRect(x, y + T * 0.62, T, T * 0.38)
            for (let i = 0; i < 3; i++) {
                const bx = x + i * 16
                ctx.beginPath()
                ctx.moveTo(bx + 1, y + T * 0.62)
                ctx.lineTo(bx + 8, y + 2)
                ctx.lineTo(bx + 15, y + T * 0.62)
                ctx.closePath()
                ctx.fillStyle = '#9a94b8'
                ctx.fill()
                // shaded right flank — the light comes from the left
                ctx.beginPath()
                ctx.moveTo(bx + 8, y + 2)
                ctx.lineTo(bx + 15, y + T * 0.62)
                ctx.lineTo(bx + 8, y + T * 0.62)
                ctx.closePath()
                ctx.fillStyle = '#6f6a90'
                ctx.fill()
            }
        }
    }
    // stage 4 slice 4: the trapdoor field — planks over the shaft. A closed
    // plank is warm wood with the ledge's lit top edge (it IS a floor, and it
    // must read as one at a glance); the prince's weight sets it wobbling —
    // the shake and the heat grow with the warn — and when it gives way the
    // cell becomes the pit mouth, the same dark shaft as any hole in the
    // floor row (the grid keeps its value 3; the trap state draws the gap).
    for (let r = 0; r < g.H; r++) {
        for (let c = c0; c <= c1; c++) {
            if (g.level.solid[r * g.W + c] !== 3) continue
            const t = (g.traps || []).find((t2) => t2.c === c && t2.r === r)
            const x = c * T, y = r * T
            if (t && t.open) {
                const grad = ctx.createLinearGradient(0, y, 0, y + T)
                grad.addColorStop(0, 'rgba(4,4,10,0.55)')
                grad.addColorStop(1, 'rgba(0,0,0,0.95)')
                ctx.fillStyle = grad
                ctx.fillRect(x, y, T, T)
                continue
            }
            const warn = t ? t.warnT / CFG.TRAP_WARN : 0
            const shake = warn > 0 ? Math.sin(g.tick * 2.3 + c) * warn * 2.4 : 0
            ctx.save()
            ctx.translate(shake, 0)
            // the plank — three boards across the cell, warm wood in the cold
            // stone, dark seams between them
            ctx.fillStyle = '#5c4628'
            ctx.fillRect(x + 1, y, T - 2, T)
            for (let i = 0; i < 3; i++) {
                ctx.fillStyle = i % 2 ? '#6a5232' : '#645030'
                ctx.fillRect(x + 1, y + i * (T / 3), T - 2, T / 3 - 1)
            }
            // the lit top edge — the same promise the stone floor makes
            ctx.fillStyle = PAL.ledgeTop
            ctx.fillRect(x + 1, y, T - 2, 3)
            ctx.fillStyle = 'rgba(255,220,160,0.14)'
            ctx.fillRect(x + 1, y + 3, T - 2, 2)
            // grain and nail heads
            ctx.fillStyle = 'rgba(20,12,4,0.35)'
            ctx.fillRect(x + 6, y + T * 0.45, T - 12, 1.5)
            ctx.fillRect(x + 10, y + T * 0.78, T - 20, 1.5)
            ctx.fillStyle = '#2a2018'
            ctx.fillRect(x + 4, y + 6, 2.5, 2.5)
            ctx.fillRect(x + T - 7, y + 6, 2.5, 2.5)
            // the warn's heat — the plank glows from below as it nears the break
            if (warn > 0) {
                ctx.fillStyle = `rgba(255,120,50,${0.28 * warn})`
                ctx.fillRect(x + 1, y, T - 2, T)
            }
            ctx.restore()
        }
    }
    // pit mouths: a hole punched in the floor row is the void itself — a dark
    // shaft fading to black, so the drop reads as bottomless at a glance (the
    // 1989 rebuild's "a drop is really lethal" lesson, drawn).
    const br = g.H - 1
    for (let c = c0; c <= c1; c++) {
        if (g.level.solid[br * g.W + c] !== 0) continue
        const x = c * T, y = br * T
        const grad = ctx.createLinearGradient(0, y, 0, y + T)
        grad.addColorStop(0, 'rgba(4,4,10,0.55)')
        grad.addColorStop(1, 'rgba(0,0,0,0.95)')
        ctx.fillStyle = grad
        ctx.fillRect(x, y, T, T)
    }
    ctx.restore()
}

function flame(ctx, x, y, s, tick, idx) {
    // layered teardrop flame; flicker is tick arithmetic per torch
    const f1 = Math.sin(tick * 0.21 + idx * 2.4) + Math.sin(tick * 0.047 + idx) * 0.6
    const f2 = Math.sin(tick * 0.33 + idx * 5.1)
    const layers = [
        [PAL.torchWarm, 1.0, f1 * 2.2],
        [PAL.torchMid, 0.66, f2 * 1.6],
        [PAL.torchCore, 0.34, f1 * 0.9],
    ]
    for (const [col, w, dx] of layers) {
        ctx.fillStyle = col
        ctx.beginPath()
        ctx.moveTo(x - 5 * s * w + dx * 0.4, y)
        ctx.quadraticCurveTo(x - 6 * s * w, y - 9 * s, x + dx * 0.7, y - (15 + f2 * 2) * s * w)
        ctx.quadraticCurveTo(x + 6 * s * w, y - 9 * s, x + 5 * s * w + dx * 0.4, y)
        ctx.closePath()
        ctx.fill()
    }
}

// stage 3 slice 1: the flasks in the world — the HUD's own vocabulary at
// walk-up scale. Glass, liquid by type (red teaches, big red rewards, blue
// kills, violet turns the world over — stage 6 of #8201, the rebuild's
// FLASK_INK.u), a pool of light breathing on the stone, the big flask
// sparking. The bob is tick arithmetic (deterministic, like everything else here).
function drawFlasks(ctx, g, camX, opts) {
    ctx.save()
    ctx.translate(-camX, GRID_Y)
    for (let i = 0; i < g.pots.length; i++) {
        const pot = g.pots[i]
        if (pot.taken) continue
        const x = pot.c * T + T / 2
        const floorY = (pot.r + 1) * T
        const big = pot.type === '+'
        const R = big ? 11 : pot.type === 'b' || pot.type === 'u' ? 9 : 8
        const rgb = pot.type === 'b' ? '90,124,240' : pot.type === 'u' ? '192,96,224' : '208,64,80'
        const bob = Math.sin(g.tick * 0.055 + i * 2.1) * 1.6
        const y = floorY - R - 7 + bob
        // the pool of light on the stone — the flask is lit from within
        const glow = ctx.createRadialGradient(x, y, 2, x, y, big ? 46 : 34)
        const breathe = 0.8 + 0.2 * Math.sin(g.tick * 0.05 + i * 1.3)
        glow.addColorStop(0, `rgba(${rgb},${0.26 * breathe})`)
        glow.addColorStop(0.6, `rgba(${rgb},${0.10 * breathe})`)
        glow.addColorStop(1, `rgba(${rgb},0)`)
        ctx.fillStyle = glow
        ctx.fillRect(x - 46, y - 46, 92, 92)
        // its shadow stays on the floor while the flask breathes above it
        ctx.fillStyle = 'rgba(0,0,0,0.28)'
        ctx.beginPath()
        ctx.ellipse(x, floorY - 2.5, R * 0.9, 3, 0, 0, 6.283)
        ctx.fill()
        // neck and lip — the HUD's silhouette, scaled up
        ctx.fillStyle = 'rgba(214,222,240,0.35)'
        ctx.fillRect(x - 2.5, y - R - 8, 5, 8)
        ctx.fillRect(x - 4, y - R - 9.5, 8, 2.5)
        // glass body: a faint shell over the liquid
        ctx.fillStyle = 'rgba(214,222,240,0.10)'
        ctx.strokeStyle = 'rgba(214,222,240,0.50)'
        ctx.lineWidth = 1.6
        ctx.beginPath(); ctx.arc(x, y, R, 0, 6.283); ctx.fill(); ctx.stroke()
        ctx.fillStyle = `rgb(${rgb})`
        ctx.beginPath(); ctx.arc(x, y + 1, R - 2.2, 0, 6.283); ctx.fill()
        // the glint — one bright spot, upper left of the liquid
        ctx.fillStyle = 'rgba(255,255,255,0.55)'
        ctx.beginPath(); ctx.arc(x - R * 0.35, y - R * 0.3, 1.6, 0, 6.283); ctx.fill()
        // the reward sparkles: three deterministic sparks circling the big flask
        if (big && !opts.lite) {
            for (let k = 0; k < 3; k++) {
                const ang = g.tick * 0.04 + k * 2.094
                const sx = x + Math.cos(ang) * (R + 7)
                const sy = y + Math.sin(ang) * (R + 5) - 2
                const al = 0.35 + 0.35 * Math.sin(g.tick * 0.09 + k * 2)
                ctx.strokeStyle = `rgba(255,224,170,${al})`
                ctx.lineWidth = 1.2
                ctx.beginPath()
                ctx.moveTo(sx - 3, sy); ctx.lineTo(sx + 3, sy)
                ctx.moveTo(sx, sy - 3); ctx.lineTo(sx, sy + 3)
                ctx.stroke()
            }
        }
    }
    ctx.restore()
}

function drawMirrors(ctx, g, camX, opts) {
    if (!g.level.mirrors.length) return
    ctx.save()
    ctx.translate(-camX, GRID_Y)
    for (const m of g.level.mirrors) {
        const x = m.c * T + T / 2
        const floorY = (m.r + 1) * T
        const armed = !g.mirrorUsed
        const breathe = 0.8 + 0.2 * Math.sin(g.tick * 0.05 + m.c)
        // the pool of light on the stone — the glass is lit from within;
        // spent glass dims to an ember (the flasks' own vocabulary)
        const poolA = armed ? 0.20 * breathe : 0.06
        const pool = ctx.createRadialGradient(x, floorY - 10, 4, x, floorY - 10, 62)
        pool.addColorStop(0, `rgba(150,180,235,${poolA.toFixed(3)})`)
        pool.addColorStop(0.6, `rgba(150,180,235,${(poolA * 0.4).toFixed(3)})`)
        pool.addColorStop(1, 'rgba(150,180,235,0)')
        ctx.fillStyle = pool
        ctx.fillRect(x - 62, floorY - 72, 124, 92)
        // its shadow stays on the floor while the glass breathes above it
        ctx.fillStyle = 'rgba(0,0,0,0.28)'
        ctx.beginPath()
        ctx.ellipse(x, floorY - 2.5, 25, 3.5, 0, 0, 6.283)
        ctx.fill()
        // the standing mirror: an arched panel in a gold frame
        const w = 44, h = 104
        const top = floorY - h
        const spring = top + w / 2          // where the arch begins
        const glassPath = () => {
            ctx.beginPath()
            ctx.moveTo(x - w / 2 + 4, floorY - 3)
            ctx.lineTo(x - w / 2 + 4, spring)
            ctx.arc(x, spring, w / 2 - 4, Math.PI, 0)
            ctx.lineTo(x + w / 2 - 4, floorY - 3)
            ctx.closePath()
        }
        // the glass first — the frame strokes over its edge
        const sheen = ctx.createLinearGradient(0, top, 0, floorY)
        if (armed) {
            sheen.addColorStop(0, `rgba(196,214,244,${(0.34 + 0.14 * breathe).toFixed(3)})`)
            sheen.addColorStop(0.55, `rgba(140,164,214,${(0.30 + 0.10 * breathe).toFixed(3)})`)
            sheen.addColorStop(1, 'rgba(96,116,168,0.30)')
        } else {
            sheen.addColorStop(0, 'rgba(120,132,160,0.16)')
            sheen.addColorStop(1, 'rgba(70,80,104,0.14)')
        }
        glassPath()
        ctx.fillStyle = sheen
        ctx.fill()
        // the shimmer — one bright band crossing the glass, on tick arithmetic
        if (armed && !opts.lite) {
            ctx.save()
            glassPath()
            ctx.clip()
            const band = ((g.tick * 1.4) % (h + 90)) - 45
            const bx = x - w / 2 - 20
            const by = floorY - band
            ctx.strokeStyle = 'rgba(255,255,255,0.30)'
            ctx.lineWidth = 7
            ctx.beginPath()
            ctx.moveTo(bx, by + 26)
            ctx.lineTo(bx + w + 40, by - 26)
            ctx.stroke()
            ctx.restore()
        }
        // the frame: dark gold outside, bright gold within — arch and legs
        ctx.strokeStyle = 'rgba(96,72,26,0.95)'
        ctx.lineWidth = 5
        ctx.beginPath()
        ctx.moveTo(x - w / 2, floorY)
        ctx.lineTo(x - w / 2, spring)
        ctx.arc(x, spring, w / 2, Math.PI, 0)
        ctx.lineTo(x + w / 2, floorY)
        ctx.stroke()
        ctx.strokeStyle = '#d8b45e'
        ctx.lineWidth = 1.8
        ctx.stroke() // the same path, a brighter rim over the dark one
        // the finial at the crown and the feet at the base
        ctx.fillStyle = '#d8b45e'
        ctx.beginPath()
        ctx.arc(x, top - 3.5, 3.2, 0, 6.283)
        ctx.fill()
        ctx.fillRect(x - w / 2 - 4, floorY - 3, w + 8, 3.5)
        // the far side answers as architecture: a glowing arch, always lit —
        // the glass may be spent, the door it pointed to is stone and light
        const tx = m.to.c * T + T / 2
        const tFloor = (m.to.r + 1) * T
        const aw = 40, ah = 96
        const aTop = tFloor - ah
        const aR = aw / 2
        const pulse = 0.24 + 0.06 * Math.sin(g.tick * 0.04 + m.to.c)
        const glow = ctx.createLinearGradient(0, aTop, 0, tFloor)
        glow.addColorStop(0, `rgba(170,195,240,${(pulse + 0.08).toFixed(3)})`)
        glow.addColorStop(1, `rgba(170,195,240,${(pulse * 0.25).toFixed(3)})`)
        ctx.fillStyle = glow
        ctx.beginPath()
        ctx.moveTo(tx - aR, tFloor)
        ctx.lineTo(tx - aR, aTop + aR)
        ctx.arc(tx, aTop + aR, aR, Math.PI, 0)
        ctx.lineTo(tx + aR, tFloor)
        ctx.closePath()
        ctx.fill()
        ctx.strokeStyle = 'rgba(216,180,94,0.55)'
        ctx.lineWidth = 2.5
        ctx.stroke()
        // the arch's light pools at its feet
        const tPool = ctx.createRadialGradient(tx, tFloor - 6, 3, tx, tFloor - 6, 40)
        tPool.addColorStop(0, `rgba(170,195,240,${(pulse * 0.5).toFixed(3)})`)
        tPool.addColorStop(1, 'rgba(170,195,240,0)')
        ctx.fillStyle = tPool
        ctx.fillRect(tx - 40, tFloor - 46, 80, 52)
    }
    ctx.restore()
}

function drawTorches(ctx, g, camX, opts) {
    ctx.save()
    ctx.translate(-camX, GRID_Y)
    // #8212: the throne room's torches burn in the court's own gold-white,
    // and gutter — slow, dim, embering — when the vizier's fury wakes
    const royal = isThroneCourt(g)
    const fury = royal && throneFury(g)
    const g0 = royal ? '255,214,120' : '255,176,74'
    const g1 = royal ? '255,190,90' : '255,140,50'
    // #13047: the hot core as an rgb triplet for the halo wrap (PAL holds hex)
    const gc = royal ? '255,236,180' : '255,232,160'
    const dim = fury ? 0.55 : 1
    for (let i = 0; i < g.level.torches.length; i++) {
        const t = g.level.torches[i]
        const x = t.c * T + T / 2
        const y = t.r * T + T / 2
        // sconce: bracket + bowl on the back wall
        ctx.fillStyle = '#1c1c30'
        ctx.fillRect(x - 2, y - 2, 4, 16)
        ctx.fillStyle = '#4a3a28'
        ctx.beginPath()
        ctx.moveTo(x - 7, y - 2); ctx.lineTo(x + 7, y - 2); ctx.lineTo(x + 4, y + 5); ctx.lineTo(x - 4, y + 5)
        ctx.closePath(); ctx.fill()
        // light pool first (under the flame, over the stone)
        // #13047: the pool has to own the frame — the old alphas (0.30/0.12)
        // read as a sticker halo on near-black stone at play scale, and the
        // look page's "torch pools the trembling light" never landed. The
        // core now burns hot enough to tint the sconce wall, and a small
        // hot halo wraps the flame so the torch reads as a light source.
        const R = opts.lite ? 90 : 130
        const glow = ctx.createRadialGradient(x, y - 8, 4, x, y - 8, R)
        const breathe = 0.86 + 0.14 * Math.sin(g.tick * (fury ? 0.026 : 0.05) + i * 1.7)
        glow.addColorStop(0, `rgba(${g0},${(0.50 * breathe * dim).toFixed(3)})`)
        glow.addColorStop(0.5, `rgba(${g1},${(0.26 * breathe * dim).toFixed(3)})`)
        glow.addColorStop(1, `rgba(${g1},0)`)
        ctx.fillStyle = glow
        ctx.fillRect(x - R, y - 8 - R, R * 2, R * 2)
        const halo = ctx.createRadialGradient(x, y - 10, 1, x, y - 10, 26)
        halo.addColorStop(0, `rgba(${gc},${(0.42 * breathe * dim).toFixed(3)})`)
        halo.addColorStop(1, `rgba(${gc},0)`)
        ctx.fillStyle = halo
        ctx.fillRect(x - 26, y - 36, 52, 52)
        // #12025: the pool lands. The halo above stops at the flame, so the
        // great face and the floor stayed flat navy at play scale and the
        // court read unlit (ART.md bar 3 — texture, not flat fills; the look
        // page's "torch pools the trembling light"). Two draw-only washes
        // carry the same breathe phase: a wide ambient over the stone, and a
        // pool on the floor line under the torch so the light lands where the
        // prince walks.
        const fy = (g.H - 1) * T
        const R2 = opts.lite ? R * 1.7 : R * 2.4
        const wash = ctx.createRadialGradient(x, y - 8, 6, x, y - 8, R2)
        wash.addColorStop(0, `rgba(${g0},${(0.20 * breathe * dim).toFixed(3)})`)
        wash.addColorStop(0.55, `rgba(${g1},${(0.10 * breathe * dim).toFixed(3)})`)
        wash.addColorStop(1, `rgba(${g1},0)`)
        ctx.fillStyle = wash
        ctx.fillRect(x - R2, y - 8 - R2, R2 * 2, R2 * 2)
        if (!opts.lite && fy - y > T) {
            const pool = ctx.createRadialGradient(x, fy, 2, x, fy, T * 3.2)
            pool.addColorStop(0, `rgba(${g0},${(0.30 * breathe * dim).toFixed(3)})`)
            pool.addColorStop(0.6, `rgba(${g1},${(0.12 * breathe * dim).toFixed(3)})`)
            pool.addColorStop(1, `rgba(${g1},0)`)
            ctx.fillStyle = pool
            ctx.fillRect(x - T * 3.2, fy - T * 3.2, T * 6.4, T * 6.4)
        }
        flame(ctx, x, y - 4, royal ? 1.5 : 1.4, g.tick, i)
        // sparks rise and fade — deterministic; embers under the fury
        if (!opts.lite) {
            const span = fury ? 84 : 60
            const n = fury ? 4 : 3
            for (let s = 0; s < n; s++) {
                const life = ((g.tick * (0.9 + s * 0.23) + i * 37 + s * 53) % span) / span
                const sy = y - 8 - life * (fury ? 56 : 34)
                const sx = x + Math.sin(life * 9 + s * 2 + i) * 5
                const col = fury ? (s % 2 ? '255,122,44' : '212,122,46') : '255,220,140'
                ctx.fillStyle = `rgba(${col},${((1 - life) * (fury ? 0.8 : 0.7)).toFixed(3)})`
                ctx.fillRect(sx, sy, 1.6, 1.6)
            }
        }
    }
    ctx.restore()
}

// hanging banners — simulated cloth (#7573): each banner owns a small verlet
// grid (cloth.js), pinned to its rod, pushed by a torch draft whose phase
// drifts per column, so the hem flutters unevenly and folds open and close.
// Quads shade by compression: a closing fold darkens, a stretch lightens.
// Display-only — the sim never reads the cloth — and a run that resets
// (tick backwards) re-hangs it from rest.
const bannerCloths = new Map()

function bannerClothFor(g, i, b) {
    const key = `${g.levelIndex}:${i}`
    const ax = b.c * T + T / 2
    const ay = b.r * T
    let s = bannerCloths.get(key)
    if (!s || g.tick < s.tick) {
        s = { cloth: makeCloth(ax, ay, i * 2.6) }
        bannerCloths.set(key, s)
    }
    // step the cloth to the drawn tick, at most two ticks of catch-up
    for (let t = s.cloth.tick + 1; t <= g.tick && t <= s.cloth.tick + 2; t++) {
        stepCloth(s.cloth, t)
    }
    return s.cloth
}

function drawBanners(ctx, g, camX) {
    ctx.save()
    ctx.translate(-camX, GRID_Y)
    for (let i = 0; i < g.level.banners.length; i++) {
        const b = g.level.banners[i]
        const ax = b.c * T + T / 2
        const ay = b.r * T
        // rod
        ctx.fillStyle = '#4a3a28'
        ctx.fillRect(ax - 16, ay - 3, 32, 4)
        const cloth = bannerClothFor(g, i, b)
        // bands: quads shaded by the draft's third axis (a column swung toward
        // the viewer lightens, away darkens) plus how hard it closes the column
        const fx = (p) => p.x + p.z * 0.3
        for (let r = 0; r + 1 < ROWS; r++) {
            const rest = restWidth(r) / (COLS - 1)
            for (let c = 0; c + 1 < COLS; c++) {
                const p00 = cloth.pts[r * COLS + c]
                const p01 = cloth.pts[r * COLS + c + 1]
                const p10 = cloth.pts[(r + 1) * COLS + c]
                const p11 = cloth.pts[(r + 1) * COLS + c + 1]
                const fold = Math.min(1.2, Math.max(0.6, Math.abs(p01.x - p00.x) / rest))
                const light = Math.min(1, Math.max(-1, p00.z / 4))
                const shade = Math.min(1.08, Math.max(0.5, 0.58 + 0.34 * light + 0.2 * (fold - 1)))
                ctx.fillStyle = `rgba(${Math.round(122 * shade)},${Math.round(34 * shade)},${Math.round(48 * shade)},0.94)`
                ctx.beginPath()
                ctx.moveTo(fx(p00), p00.y)
                ctx.lineTo(fx(p01), p01.y)
                ctx.lineTo(fx(p11), p11.y)
                ctx.lineTo(fx(p10), p10.y)
                ctx.closePath()
                ctx.fill()
            }
        }
        // hem weight: a 7px strip under the last row, following its swing
        ctx.fillStyle = PAL.sashDark
        for (let c = 0; c + 1 < COLS; c++) {
            const p0 = cloth.pts[(ROWS - 1) * COLS + c]
            const p1 = cloth.pts[(ROWS - 1) * COLS + c + 1]
            ctx.beginPath()
            ctx.moveTo(fx(p0), p0.y)
            ctx.lineTo(fx(p1), p1.y)
            ctx.lineTo(fx(p1), p1.y + 7)
            ctx.lineTo(fx(p0), p0.y + 7)
            ctx.closePath()
            ctx.fill()
        }
    }
    ctx.restore()
}

// ---- the throne room's own colors (#8212) ----------------------------------
// The twelfth court wears the vizier's ink over gold — the court's palette
// already lives in the vizier's robe and trim, and here the room itself wears
// it. Wall-plane dressing behind the actors (alcove, pilasters, throne on its
// dais, the door's gold frame) and the floor-plane carpet runner that leads
// the eye from the entry to the last door. Nothing here feeds the sim, and no
// court but the last one draws a line of it. When the fury wakes
// (`jaffarPhase2`), the room holds its breath with him: the gold smoulders to
// his ember, the alcove's glow swells behind the crown, embers rise.

const THRONE_INK = '#241436'
const THRONE_INK_DARK = '#1a0e28'
const THRONE_INK_DEEP = '#120a1c'
const THRONE_GOLD = '#c8a038'
const THRONE_GOLD_DIM = '#8a6c20'
const THRONE_EMBER = '#d47a2e'
const THRONE_JEWEL = '#b03040'

function isThroneCourt(g) {
    return g.levelIndex === LEVEL_COUNT - 1
}

function throneFury(g) {
    for (let i = 0; i < g.guards.length; i++) {
        const gd = g.guards[i]
        if (gd.boss && gd.phase2 && !gd.dead) return true
    }
    return false
}

// the wall plane: alcove, pilasters, throne and dais, the door's frame
export function drawThroneCourt(ctx, g, camX, opts) {
    if (!isThroneCourt(g)) return
    const fury = throneFury(g)
    const trim = fury ? THRONE_EMBER : THRONE_GOLD
    const trimDim = fury ? '#8a4a1e' : THRONE_GOLD_DIM
    const breathe = 0.8 + 0.2 * Math.sin(g.tick * (fury ? 0.03 : 0.05))
    ctx.save()
    ctx.translate(-camX, GRID_Y)
    const floorY = 9 * T
    const ax = 15 * T + T / 2 // the throne's centre, between the torch and the doorway
    const aw = 100
    const aSpring = 270
    // -- the alcove: an arch of ink behind the throne, gold-trimmed twice
    ctx.beginPath()
    ctx.moveTo(ax - aw, floorY)
    ctx.lineTo(ax - aw, aSpring)
    ctx.arc(ax, aSpring, aw, Math.PI, 0)
    ctx.lineTo(ax + aw, floorY)
    ctx.closePath()
    const alc = ctx.createLinearGradient(0, aSpring - aw, 0, floorY)
    alc.addColorStop(0, THRONE_INK_DEEP)
    alc.addColorStop(1, THRONE_INK_DARK)
    ctx.fillStyle = alc
    ctx.fill()
    ctx.strokeStyle = trim
    ctx.globalAlpha = 0.5
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.globalAlpha = 1
    ctx.beginPath()
    ctx.moveTo(ax - aw + 10, floorY - 4)
    ctx.lineTo(ax - aw + 10, aSpring)
    ctx.arc(ax, aSpring, aw - 10, Math.PI, 0)
    ctx.lineTo(ax + aw - 10, floorY - 4)
    ctx.strokeStyle = trimDim
    ctx.globalAlpha = 0.55
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.globalAlpha = 1
    // -- the pilasters flanking it: ink shafts, the court's gold caps
    const pilaster = (px) => {
        ctx.fillStyle = '#1b1b32'
        ctx.fillRect(px - 11, 240, 22, floorY - 240)
        ctx.fillStyle = 'rgba(0,0,0,0.25)'
        ctx.fillRect(px + 4, 240, 7, floorY - 240)
        ctx.fillStyle = trimDim
        ctx.fillRect(px - 17, 224, 34, 16)
        ctx.fillStyle = trim
        ctx.fillRect(px - 17, 224, 34, 4)
        ctx.fillStyle = trimDim
        ctx.fillRect(px - 15, floorY - 14, 30, 14)
        ctx.fillStyle = trim
        ctx.fillRect(px - 15, floorY - 14, 30, 3)
    }
    pilaster(ax - aw - 18)
    pilaster(ax + aw + 18)
    // -- the dais: two stone steps, warm on the tread
    const step = (hw, y0, y1) => {
        ctx.fillStyle = PAL.stone
        ctx.fillRect(ax - hw, y0, hw * 2, y1 - y0)
        ctx.fillStyle = PAL.ledgeWarm
        ctx.fillRect(ax - hw, y0, hw * 2, 3)
        ctx.fillStyle = 'rgba(0,0,0,0.28)'
        ctx.fillRect(ax - hw, y1 - 3, hw * 2, 3)
    }
    step(96, floorY - 24, floorY)
    step(72, floorY - 48, floorY - 24)
    // -- the throne: ink over gold, the crown on its pediment
    const seatY = floorY - 48
    ctx.fillStyle = THRONE_INK
    ctx.fillRect(ax - 34, seatY - 44, 68, 44)
    ctx.beginPath()
    ctx.moveTo(ax - 30, seatY - 40)
    ctx.lineTo(ax - 30, seatY - 96)
    ctx.arc(ax, seatY - 96, 30, Math.PI, 0)
    ctx.lineTo(ax + 30, seatY - 40)
    ctx.closePath()
    ctx.fillStyle = THRONE_INK
    ctx.fill()
    ctx.strokeStyle = trim
    ctx.lineWidth = 2.5
    ctx.stroke()
    ctx.fillStyle = THRONE_INK_DARK
    ctx.fillRect(ax - 40, seatY - 52, 10, 16)
    ctx.fillRect(ax + 30, seatY - 52, 10, 16)
    ctx.fillStyle = trim
    ctx.fillRect(ax - 40, seatY - 52, 10, 3)
    ctx.fillRect(ax + 30, seatY - 52, 10, 3)
    // the crown — gold band, three points, one jewel: the seat the vizier
    // took, and the seat the run ends at
    const crY = seatY - 126
    ctx.fillStyle = trim
    ctx.beginPath()
    ctx.moveTo(ax - 14, crY + 2)
    ctx.lineTo(ax - 14, crY - 6)
    ctx.lineTo(ax - 7, crY - 1)
    ctx.lineTo(ax, crY - 9)
    ctx.lineTo(ax + 7, crY - 1)
    ctx.lineTo(ax + 14, crY - 6)
    ctx.lineTo(ax + 14, crY + 2)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = THRONE_JEWEL
    ctx.beginPath()
    ctx.arc(ax, crY - 3, 2.4, 0, 6.283)
    ctx.fill()
    // -- the last door wears the same gold: a frame around its warm arch
    const e = g.level.exit
    const dx = e.c * T + T / 2
    const dy = e.r * T + 14
    ctx.beginPath()
    ctx.moveTo(dx - 26, e.r * T + T)
    ctx.lineTo(dx - 26, dy)
    ctx.arc(dx, dy, 26, Math.PI, 0)
    ctx.lineTo(dx + 26, e.r * T + T)
    ctx.strokeStyle = trim
    ctx.globalAlpha = 0.65
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.globalAlpha = 1
    // -- the fury: the room holds its breath with the vizier
    if (fury && !opts.lite) {
        const gl = ctx.createRadialGradient(ax, crY, 6, ax, crY, 90)
        gl.addColorStop(0, `rgba(212,122,46,${(0.16 * breathe).toFixed(3)})`)
        gl.addColorStop(1, 'rgba(212,122,46,0)')
        ctx.fillStyle = gl
        ctx.fillRect(ax - 90, crY - 90, 180, 180)
        for (let s = 0; s < 5; s++) {
            const life = ((g.tick * (0.8 + s * 0.17) + s * 41) % 70) / 70
            const ex = ax - 40 + ((s * 53) % 80) + Math.sin(life * 7 + s * 2) * 6
            const ey = floorY - 20 - life * 120
            ctx.fillStyle = s % 2
                ? `rgba(255,122,44,${((1 - life) * 0.5).toFixed(3)})`
                : `rgba(212,122,46,${((1 - life) * 0.5).toFixed(3)})`
            ctx.fillRect(ex, ey, 1.8, 1.8)
        }
    }
    ctx.restore()
}

// the floor plane: the carpet runner, under every actor — the run's last
// stride, from the entry to the door's sill
export function drawThroneCarpet(ctx, g, camX) {
    if (!isThroneCourt(g)) return
    ctx.save()
    ctx.translate(-camX, GRID_Y)
    const floorY = 9 * T
    const x0 = 2 * T
    const x1 = 38 * T
    ctx.fillStyle = PAL.sashDark
    ctx.fillRect(x0, floorY, x1 - x0, 9)
    ctx.fillStyle = 'rgba(200,160,56,0.5)'
    ctx.fillRect(x0, floorY, x1 - x0, 2)
    ctx.fillStyle = 'rgba(0,0,0,0.3)'
    ctx.fillRect(x0, floorY + 7, x1 - x0, 2)
    ctx.fillStyle = 'rgba(200,160,56,0.35)'
    for (let x = x0 + 120; x < x1 - 60; x += 240) ctx.fillRect(x, floorY + 2, 3, 5)
    ctx.restore()
}

// ---- the princess's mouse, the raise button and the chomper (stage 4 slice 3
// of #7243): the court's smallest citizen, the plate that answers the holding,
// and the scheduled blade. All three read at a glance: the mouse runs (gait is
// tick arithmetic), the plate sinks under a holder, the teeth are open on the
// up window and snapped shut on chompDown — with the warn's tremor leading the
// snap by CHOMP_WARN_LEAD, so the schedule is heard before it is seen.

function drawMouse(ctx, g) {
    const m = g.mouse
    if (!m) return
    const x = m.x
    const y = m.y                       // feet: the bottom of the walk-row cell
    const run = !m.onButton
    const ph = g.tick * 0.45            // the gait — tick arithmetic, never random
    ctx.save()
    // the tail — a thin curve trailing the body, lifted while running
    ctx.strokeStyle = '#8a7a68'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.moveTo(x - m.dir * 6, y - 4)
    ctx.quadraticCurveTo(x - m.dir * 11, y - 6 - (run ? 3 : 0), x - m.dir * 13, y - 3 - (run ? 5 : 2))
    ctx.stroke()
    // the legs — two strokes alternating while running, still on the button
    ctx.strokeStyle = '#6a5a4c'
    ctx.lineWidth = 1.6
    const l1 = run ? Math.sin(ph) * 2.4 : 0
    const l2 = run ? Math.sin(ph + Math.PI) * 2.4 : 0
    ctx.beginPath()
    ctx.moveTo(x - 3, y - 3); ctx.lineTo(x - 3 + l1, y)
    ctx.moveTo(x + 3, y - 3); ctx.lineTo(x + 3 + l2, y)
    ctx.stroke()
    // the body — a low rounded blob with a cream belly, the head carried low
    ctx.fillStyle = '#9a8a76'
    ctx.beginPath()
    ctx.ellipse(x, y - 5, 7, 4.4, m.dir > 0 ? -0.12 : 0.12, 0, 6.283)
    ctx.fill()
    ctx.fillStyle = '#c9bba6'
    ctx.beginPath()
    ctx.ellipse(x + m.dir * 1.5, y - 3.6, 4.2, 2.2, 0, 0, 6.283)
    ctx.fill()
    // the head, the ear and the eye — a princess's mouse: small and clean
    ctx.fillStyle = '#9a8a76'
    ctx.beginPath()
    ctx.arc(x + m.dir * 6.4, y - 6.4, 3, 0, 6.283)
    ctx.fill()
    ctx.fillStyle = '#7a6a58'
    ctx.beginPath()
    ctx.arc(x + m.dir * 5.2, y - 9, 1.7, 0, 6.283)
    ctx.fill()
    ctx.fillStyle = '#1a1410'
    ctx.beginPath()
    ctx.arc(x + m.dir * 7.6, y - 6.8, 0.8, 0, 6.283)
    ctx.fill()
    ctx.restore()
}

function drawButton(ctx, g) {
    // stage 4 slice 4: both button kinds draw here — the 'k' pressure plate
    // (warm stone, the slice-3 court) and the 'd' drop-button (iron plate,
    // red eye: the no-escape court's permanent hold). The held read mirrors
    // the sim's law exactly: the mouse counts only for the kind it parked on
    // (holds null-tolerant, as the sim's white-boxed pins are).
    const p = g.p
    for (const k of [g.level.button, g.level.dropButton]) {
        if (!k) continue
        const held = (g.mouse && g.mouse.onButton &&
            (g.mouse.holds == null || g.mouse.holds === k.kind)) ||
            (Math.floor(p.x / T) === k.c && Math.floor((p.y - 1) / T) === k.r && p.state !== 'dying')
        const x = (k.c + 0.5) * T
        const y = (k.r + 1) * T             // the floor line under the cell
        const sink = held ? 2 : 0
        ctx.save()
        // the gate answers the holding — a faint warm breath while it climbs
        if (g.gateOpen > 0) {
            const glow = ctx.createRadialGradient(x, y - 4, 2, x, y - 4, 34)
            glow.addColorStop(0, `rgba(255,200,106,${0.10 * g.gateOpen})`)
            glow.addColorStop(1, 'rgba(255,200,106,0)')
            ctx.fillStyle = glow
            ctx.fillRect(x - 34, y - 38, 68, 68)
        }
        // the socket — a dark ring in the floor the plate lives in
        ctx.fillStyle = PAL.mortar
        ctx.beginPath()
        ctx.ellipse(x, y - 1.5, 16, 5, 0, 0, 6.283)
        ctx.fill()
        if (k.kind === 'd') {
            // the drop-button — iron over the socket, rivets at the rim, and
            // the red eye at its heart: it burns while the hold lives and
            // dies to an ember the instant the hold leaves (the slam takes
            // the gate the same tick, so the eye must not promise a retreat)
            ctx.fillStyle = held ? '#3c3c54' : PAL.armorDark
            ctx.beginPath()
            ctx.ellipse(x, y - 3.5 + sink, 14, 4.4, 0, 0, 6.283)
            ctx.fill()
            ctx.fillStyle = held ? '#50506e' : PAL.armor
            ctx.beginPath()
            ctx.ellipse(x, y - 4.5 + sink, 10.5, 3.2, 0, 0, 6.283)
            ctx.fill()
            ctx.fillStyle = PAL.armorShade
            ctx.fillRect(x - 12.5, y - 5 + sink, 2, 2)
            ctx.fillRect(x + 10.5, y - 5 + sink, 2, 2)
            ctx.fillStyle = held ? 'rgba(255,90,70,0.95)' : 'rgba(224,64,64,0.35)'
            ctx.beginPath()
            ctx.ellipse(x, y - 4.5 + sink, 3.4, 1.7, 0, 0, 6.283)
            ctx.fill()
            if (held) {
                const eg = ctx.createRadialGradient(x, y - 5 + sink, 1, x, y - 5 + sink, 14)
                eg.addColorStop(0, 'rgba(255,80,60,0.30)')
                eg.addColorStop(1, 'rgba(255,80,60,0)')
                ctx.fillStyle = eg
                ctx.fillRect(x - 14, y - 19 + sink, 28, 28)
            }
        } else {
            // the plate — warm stone, sunk while a holder stands on it
            ctx.fillStyle = held ? '#6a6480' : '#8d87a8'
            ctx.beginPath()
            ctx.ellipse(x, y - 3.5 + sink, 13, 4, 0, 0, 6.283)
            ctx.fill()
            ctx.fillStyle = held ? '#575170' : '#a49ec0'
            ctx.beginPath()
            ctx.ellipse(x, y - 4.5 + sink, 9, 2.6, 0, 0, 6.283)
            ctx.fill()
        }
        ctx.restore()
    }
}

function drawChomps(ctx, g) {
    for (const ch of g.chomps) {
        const x = ch.c * T
        const yTop = ch.r * T           // the cell's top — the lintel line
        const yBot = (ch.r + 1) * T     // the floor line
        const ph = (g.tick + ch.phase) % CFG.CHOMP_PERIOD
        const down = chompDown(g, ch)
        const warn = !down && ph >= CFG.CHOMP_WAIT - CFG.CHOMP_WARN_LEAD && ph < CFG.CHOMP_WAIT
        // tooth length by state: open 5, the warn's tremor 12, snapped 24 —
        // snapped teeth interlock (the upper row offset from the lower), so
        // the closed cell reads as one snapped jaw, not two rows of cones
        const len = down ? 24 : warn ? 12 + Math.sin(g.tick * 1.7) * 1.5 : 5
        const shake = warn ? Math.sin(g.tick * 2.3 + ch.c) * 0.8 : 0
        ctx.save()
        ctx.translate(shake, 0)
        // the lintel — the stone frame the upper teeth hang from (decoration;
        // the timing is the law)
        ctx.fillStyle = PAL.stoneDark
        ctx.fillRect(x + 2, yTop - 4, T - 4, 6)
        ctx.fillStyle = PAL.mortar
        ctx.fillRect(x + 2, yTop + 1, T - 4, 1.5)
        // the upper teeth — hang from the lintel, bone-white on the snap
        ctx.fillStyle = down ? '#c9c2d8' : '#8d87a8'
        for (let i = 0; i < 4; i++) {
            const tx = x + 8 + i * 10
            ctx.beginPath()
            ctx.moveTo(tx, yTop + 2)
            ctx.lineTo(tx + 4.5, yTop + 2 + len)
            ctx.lineTo(tx + 9, yTop + 2)
            ctx.closePath()
            ctx.fill()
        }
        // the lower teeth — rise from the floor, offset so they interlock
        ctx.fillStyle = down ? '#b8b0cc' : '#7d7798'
        for (let i = 0; i < 4; i++) {
            const tx = x + 13 + i * 10
            ctx.beginPath()
            ctx.moveTo(tx, yBot)
            ctx.lineTo(tx + 4.5, yBot - len)
            ctx.lineTo(tx + 9, yBot)
            ctx.closePath()
            ctx.fill()
        }
        // the sockets — where the teeth live at rest, so the trap reads even
        // on the open window (two dark notches in the floor)
        if (!down) {
            ctx.fillStyle = PAL.mortar
            ctx.fillRect(x + 6, yBot - 2, 6, 2)
            ctx.fillRect(x + T - 12, yBot - 2, 6, 2)
        }
        ctx.restore()
    }
}

function drawDoor(ctx, g, camX) {
    const e = g.level.exit
    ctx.save()
    ctx.translate(-camX, GRID_Y)
    const x = e.c * T
    const y = e.r * T
    const pulse = 0.8 + 0.2 * Math.sin(g.tick * 0.04)
    // stage 4 slice 3: the button court's door is barred until the gate is up —
    // the glow stays dim and iron bars ride the gate's climb down into the floor.
    // Stage 4 slice 4: the drop-button court keeps the same law (the slam only
    // makes the bar's return instant — the drawing rides gateOpen either way).
    const barred = (!!g.level.button || !!g.level.dropButton) && g.gateOpen < CFG.GATE_OPEN
    const dim = barred ? 0.25 : 1
    // the way out: a warm arch of light in the dark stone
    const glow = ctx.createRadialGradient(x + T / 2, y + T * 0.4, 6, x + T / 2, y + T * 0.4, 90)
    glow.addColorStop(0, `rgba(255,200,106,${0.22 * pulse * dim})`)
    glow.addColorStop(1, 'rgba(255,200,106,0)')
    ctx.fillStyle = glow
    ctx.fillRect(x + T / 2 - 90, y + T * 0.4 - 90, 180, 180)
    ctx.fillStyle = PAL.door
    ctx.beginPath()
    ctx.moveTo(x + 6, y + T)
    ctx.lineTo(x + 6, y + 14)
    ctx.arc(x + T / 2, y + 14, T / 2 - 6, Math.PI, 0)
    ctx.lineTo(x + T - 6, y + T)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = `rgba(255,200,106,${0.5 * pulse * (barred ? 0.3 : 1)})`
    ctx.beginPath()
    ctx.moveTo(x + 12, y + T)
    ctx.lineTo(x + 12, y + 18)
    ctx.arc(x + T / 2, y + 18, T / 2 - 12, Math.PI, 0)
    ctx.lineTo(x + T - 12, y + T)
    ctx.closePath()
    ctx.fill()
    // the bars — they sink into the sill as the gate answers (rise 0..1)
    if (barred) {
        const rise = g.gateOpen / CFG.GATE_OPEN
        const bh = (T - 12) * (1 - rise)
        ctx.fillStyle = PAL.armor
        for (let i = 0; i < 3; i++) {
            ctx.fillRect(x + 13 + i * 11, y + T - bh, 4, bh)
        }
        if (bh > 6) {
            ctx.fillStyle = PAL.armorShade
            ctx.fillRect(x + 11, y + T - bh, T - 22, 2.5)
        }
    }
    ctx.restore()
}

function drawDust(ctx, g, camX, opts) {
    if (opts.lite) return
    ctx.save()
    ctx.translate(-camX, GRID_Y)
    for (let i = 0; i < 26; i++) {
        const speed = 0.14 + (i % 5) * 0.05
        const x = ((i * 137.5 + g.tick * speed) % (g.W * T + 40)) - 20
        const y = 40 + ((i * 61) % 380) + Math.sin(g.tick * 0.012 + i * 1.3) * 9
        const a = 0.05 + 0.05 * Math.sin(g.tick * 0.02 + i * 2.2)
        ctx.fillStyle = `rgba(220,214,190,${a})`
        ctx.fillRect(x, y, 1.8, 1.8)
    }
    ctx.restore()
}

// ---- the prince ----------------------------------------------------------------

// skeleton anchors in local space (feet at 0,0; +x = facing)
function skeleton(pose) {
    const hip = { x: 0, y: -24 + pose.hipY }
    const tl = pose.lean
    const chest = { x: hip.x + Math.sin(tl) * 15, y: hip.y - Math.cos(tl) * 15 }
    const neck = { x: chest.x + Math.sin(tl) * 5, y: chest.y - Math.cos(tl) * 5 }
    const ha = tl + pose.head
    const head = { x: neck.x + Math.sin(ha) * 8, y: neck.y - Math.cos(ha) * 8 }
    const limb = (ox, oy, a1, l1, a2, l2) => {
        const j1 = { x: ox + Math.sin(a1) * l1, y: oy + Math.cos(a1) * l1 }
        const j2 = { x: j1.x + Math.sin(a2) * l2, y: j1.y + Math.cos(a2) * l2 }
        return [j1, j2]
    }
    // arms hang from the chest point; elbows bend forward (a1 + el)
    const [elbL, handL] = limb(chest.x, chest.y, pose.shL, 12, pose.shL + pose.elL, 11)
    const [elbR, handR] = limb(chest.x, chest.y, pose.shR, 12, pose.shR + pose.elR, 11)
    // legs hang from the hip; knees bend backward (hip - knee)
    const [knL, footL] = limb(hip.x, hip.y, pose.hipL, 13, pose.hipL - pose.knL, 12)
    const [knR, footR] = limb(hip.x, hip.y, pose.hipR, 13, pose.hipR - pose.knR, 12)
    return { hip, chest, neck, head, elbL, handL, elbR, handR, knL, footL, knR, footR }
}

function limbPath(ctx, a, b, w, col) {
    ctx.strokeStyle = col
    ctx.lineWidth = w
    ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke()
}

function drawPrinceAt(ctx, g, a) {
    const p = g.p
    const pose = a.pose
    const sk = skeleton(pose)
    ctx.save()
    ctx.translate(p.x, p.y)
    ctx.scale(a.facing >= 0 ? 1 : -1, 1)

    const dying = g.status === 'dying' || p.state === 'dying'
    const tunic = dying ? PAL.tunicShade : PAL.tunic
    const tunicSh = PAL.tunicShade

    // far limbs first, in shadow
    limbPath(ctx, sk.chest, sk.elbR, 5, PAL.skinShade)
    limbPath(ctx, sk.elbR, sk.handR, 4.2, PAL.skinShade)
    limbPath(ctx, sk.hip, sk.knR, 6.4, tunicSh)
    limbPath(ctx, sk.knR, sk.footR, 5, PAL.boot)

    // torso: the tunic — thick stroke plus a skirt flare at the hip
    limbPath(ctx, sk.hip, sk.chest, 11, tunic)
    ctx.fillStyle = tunic
    ctx.beginPath()
    ctx.moveTo(sk.hip.x - 6, sk.hip.y - 2)
    ctx.lineTo(sk.hip.x + 6, sk.hip.y - 2)
    ctx.lineTo(sk.hip.x + 8.5, sk.hip.y + 9)
    ctx.lineTo(sk.hip.x - 8.5, sk.hip.y + 9)
    ctx.closePath(); ctx.fill()
    // the crimson sash knot at the waist (the ribbon itself rides the chain)
    ctx.fillStyle = PAL.sash
    ctx.fillRect(sk.hip.x - 7, sk.hip.y - 4, 14, 5)

    // near leg
    limbPath(ctx, sk.hip, sk.knL, 6.8, tunic)
    limbPath(ctx, sk.knL, sk.footL, 5.4, PAL.boot)
    // foot
    ctx.fillStyle = PAL.skin
    ctx.beginPath(); ctx.ellipse(sk.footL.x + 3, sk.footL.y + 1, 5, 2.6, 0, 0, 6.283); ctx.fill()

    // head: face, cap, beard seed (the beard rides its own chain)
    ctx.fillStyle = PAL.skin
    ctx.beginPath(); ctx.arc(sk.head.x, sk.head.y, 6.4, 0, 6.283); ctx.fill()
    ctx.fillStyle = PAL.cap
    ctx.beginPath(); ctx.arc(sk.head.x, sk.head.y - 1.4, 6.4, Math.PI * 1.05, Math.PI * 1.95); ctx.fill()
    ctx.fillRect(sk.head.x - 6.4, sk.head.y - 3.4, 12.8, 2.6)
    // eye — one dark bead, facing forward
    ctx.fillStyle = PAL.hair
    ctx.fillRect(sk.head.x + 3, sk.head.y - 1.6, 1.7, 1.7)

    // near arm over the torso
    limbPath(ctx, sk.chest, sk.elbL, 5.4, PAL.skin)
    limbPath(ctx, sk.elbL, sk.handL, 4.4, PAL.skin)

    ctx.restore()

    // sash + beard: world-space chains, drawn as tapered ribbons
    drawChain(ctx, a.sash, 5.2, 1.6, PAL.sash, PAL.sashDark)
    drawChain(ctx, a.beard, 3.4, 1.1, PAL.hair, PAL.hair)
}

// ---- the guard ------------------------------------------------------------------

// The guard shares the prince's skeleton and wears it inverted: iron over dark
// cloth, a helm where the prince has a cap, a round shield on the far arm and
// the scimitar on the near one — the blade rides the near forearm's angle, so
// the pose tables ARE the sword's trajectory (wind-up holds it high, the slash
// carries it through the hit window). A struck guard flashes: the harness goes
// white-hot for a few ticks, the only light he ever gives.
function drawGuardAt(ctx, gd, ga) {
    const pose = ga.pose
    const sk = skeleton(pose)
    ctx.save()
    ctx.translate(gd.x, gd.y)
    // contact shadow — he never leaves his floor
    ctx.fillStyle = 'rgba(6,6,16,0.32)'
    ctx.beginPath(); ctx.ellipse(0, -1.5, 14.5, 3.8, 0, 0, 6.283); ctx.fill()
    ctx.scale(ga.facing >= 0 ? 1 : -1, 1)

    const flash = gd.hurtT > 16 && !gd.dead
    // stage 5 slice 1: the vizier wears the throne room's own colors — the
    // same skeleton, but no iron, no helm and no shield (ART.md Rule 3: the
    // finale must read apart from the tutorial at a glance)
    if (gd.boss) {
        drawVizierAt(ctx, gd, ga, flash)
        ctx.restore()
        return
    }
    const armor = flash ? '#9a9ec2' : PAL.armor
    const armorSh = flash ? '#7c80a4' : PAL.armorShade
    const cloth = flash ? '#6a6488' : PAL.guardCloth

    // far limbs first, in shadow — the shield arm
    limbPath(ctx, sk.chest, sk.elbR, 5, cloth)
    limbPath(ctx, sk.elbR, sk.handR, 4.2, cloth)
    limbPath(ctx, sk.hip, sk.knR, 6.4, armorSh)
    limbPath(ctx, sk.knR, sk.footR, 5, PAL.armorDark)

    // torso: the harness — heavier stroke than the prince's tunic, plus a
    // breast plate and a belt; the skirt is dark cloth
    limbPath(ctx, sk.hip, sk.chest, 12.5, armor)
    ctx.fillStyle = cloth
    ctx.beginPath()
    ctx.moveTo(sk.hip.x - 6.5, sk.hip.y - 2)
    ctx.lineTo(sk.hip.x + 6.5, sk.hip.y - 2)
    ctx.lineTo(sk.hip.x + 9, sk.hip.y + 9)
    ctx.lineTo(sk.hip.x - 9, sk.hip.y + 9)
    ctx.closePath(); ctx.fill()
    // breast plate: a lit band across the chest
    limbPath(ctx, { x: sk.chest.x - 3, y: sk.chest.y + 1 }, { x: sk.chest.x + 4, y: sk.chest.y + 6 }, 6, flash ? '#c0c4e0' : PAL.helm)
    // #8250: a lit shoulder ridge across the top of the harness, so the
    // shoulders read apart from the torso instead of merging into one grey
    // mass at court distance
    ctx.strokeStyle = flash ? '#c8cce6' : PAL.helmRim
    ctx.lineWidth = 1.4
    ctx.beginPath(); ctx.moveTo(sk.chest.x - 5, sk.chest.y - 3.5); ctx.lineTo(sk.chest.x + 4, sk.chest.y - 2.5); ctx.stroke()
    // belt
    ctx.fillStyle = PAL.armorDark
    ctx.fillRect(sk.hip.x - 7.5, sk.hip.y - 4, 15, 4.5)

    // near leg
    limbPath(ctx, sk.hip, sk.knL, 6.8, armor)
    limbPath(ctx, sk.knL, sk.footL, 5.4, PAL.armorDark)
    ctx.fillStyle = PAL.armorDark
    ctx.beginPath(); ctx.ellipse(sk.footL.x + 3, sk.footL.y + 1, 5.4, 2.7, 0, 0, 6.283); ctx.fill()

    // head: the helm — dome, nasal bar over the face, a short crest ridge
    ctx.fillStyle = PAL.helm
    ctx.beginPath(); ctx.arc(sk.head.x, sk.head.y, 6.6, 0, 6.283); ctx.fill()
    ctx.fillStyle = PAL.helmDark
    ctx.beginPath(); ctx.arc(sk.head.x, sk.head.y - 1.2, 6.6, Math.PI * 1.02, Math.PI * 1.98); ctx.fill()
    ctx.fillRect(sk.head.x - 6.6, sk.head.y - 3.2, 13.2, 2.4)
    // nasal: the bar down the face's front edge
    ctx.fillStyle = PAL.helm
    ctx.fillRect(sk.head.x + 3.4, sk.head.y - 2.6, 2.2, 6.4)
    // eye slit — a dark line under the brow, facing forward
    ctx.fillStyle = '#14141f'
    ctx.fillRect(sk.head.x + 1.2, sk.head.y - 0.6, 4.6, 1.6)
    // crest ridge
    ctx.strokeStyle = PAL.helmDark
    ctx.lineWidth = 2.2
    ctx.beginPath(); ctx.moveTo(sk.head.x - 5, sk.head.y - 5.4); ctx.quadraticCurveTo(sk.head.x, sk.head.y - 9.4, sk.head.x + 5, sk.head.y - 5.4); ctx.stroke()
    // #8250: the helm's back dome catches the torch — one cool rim stroke on
    // the upper-rear arc, inside the dome's edge, so the helm reads as metal
    // and not a grey silhouette from across the court
    ctx.strokeStyle = flash ? '#d8dcf2' : PAL.helmRim
    ctx.lineWidth = 1.6
    ctx.beginPath(); ctx.arc(sk.head.x, sk.head.y, 6.2, Math.PI * 1.06, Math.PI * 1.44); ctx.stroke()

    // near arm over the torso — the sword arm
    limbPath(ctx, sk.chest, sk.elbL, 5.4, cloth)
    limbPath(ctx, sk.elbL, sk.handL, 4.4, cloth)

    // the scimitar: crossguard at the hand, a curved blade carried on the
    // forearm's angle; the wind-up's held beat gets a glint on the tip so the
    // telegraph reads even in the torch shadows
    const a2 = pose.shL + pose.elL
    const dx = Math.sin(a2)
    const dy = Math.cos(a2)
    const px = Math.cos(a2)
    const py = -Math.sin(a2)
    const hx = sk.handL.x
    const hy = sk.handL.y
    ctx.strokeStyle = PAL.bladeDark
    ctx.lineWidth = 2.6
    ctx.beginPath(); ctx.moveTo(hx - px * 4, hy - py * 4); ctx.lineTo(hx + px * 4, hy + py * 4); ctx.stroke()
    ctx.strokeStyle = flash ? '#ffffff' : PAL.blade
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.moveTo(hx + dx * 2, hy + dy * 2)
    ctx.quadraticCurveTo(hx + dx * 13 + px * 2.5, hy + dy * 13 + py * 2.5, hx + dx * 25, hy + dy * 25)
    ctx.stroke()
    // #8250: the held beat's glint pulses on the guard's own fuse — the tip
    // swells and fades every ~9 ticks through the hold, so the telegraph
    // reads as a signal from across the court instead of waiting on a static
    // dot. Tick arithmetic, deterministic, the torch family's own warm.
    if (ga.clip === 'guardWind' && CFG.GUARD_WIND - gd.windT >= 8 && !gd.dead) {
        const gx = hx + dx * 25
        const gy = hy + dy * 25
        const pulse = 0.5 + 0.5 * Math.sin(gd.windT * 0.7)
        ctx.fillStyle = `rgba(255,240,200,${(0.6 + 0.3 * pulse).toFixed(3)})`
        ctx.beginPath(); ctx.arc(gx, gy, 1.5 + 1.1 * pulse, 0, 6.283); ctx.fill()
        ctx.strokeStyle = `rgba(255,240,200,${(0.18 + 0.3 * pulse).toFixed(3)})`
        ctx.lineWidth = 1
        ctx.beginPath(); ctx.arc(gx, gy, 3.6 + 2.4 * pulse, 0, 6.283); ctx.stroke()
    }

    // the round shield rides the far forearm, a half-step outside it
    const sx = sk.handR.x + Math.sin(pose.shR + pose.elR) * 3
    const sy = sk.handR.y + Math.cos(pose.shR + pose.elR) * 3
    ctx.fillStyle = PAL.shieldFace
    ctx.beginPath(); ctx.arc(sx, sy, 7.4, 0, 6.283); ctx.fill()
    ctx.strokeStyle = PAL.shieldRim
    ctx.lineWidth = 1.8
    ctx.beginPath(); ctx.arc(sx, sy, 7.4, 0, 6.283); ctx.stroke()
    ctx.fillStyle = PAL.shieldRim
    ctx.beginPath(); ctx.arc(sx, sy, 2.2, 0, 6.283); ctx.fill()

    ctx.restore()
}

// stage 5 slice 1 of #7243: the vizier — the guard's skeleton in the throne
// room's own colors. Ink robe where the guard wears iron, the tall hat where
// the helm sits, the grey beard under the face, gold trim as his only metal,
// and no round shield: the far arm is an empty sleeve — he fights one-handed,
// and the silhouette reads apart from any post guard at a glance (ART.md
// Rule 3's sameness test: the finale is not the tutorial). The caller owns
// the save/translate/scale and the restore; this draws the body only.
function drawVizierAt(ctx, gd, ga, flash) {
    const pose = ga.pose
    const sk = skeleton(pose)

    // #8189: the fury — at three hearts the vizier burns. The beat glows: an
    // ember halo behind him that swells as the stance settles, the eye lit
    // like a coal. After the beat the mark stays — the gold trim smoulders
    // ember — so the phase the prince is fighting reads on the body, not only
    // in the fuse. Code, original, the torch family's own heat; nothing
    // borrowed.
    const fury = !!gd.phase2 && !gd.dead
    const inBeat = fury && gd.state === 'rage'
    if (fury) {
        const swell = inBeat ? 1 - gd.rageT / CFG.RAGE_BEAT : 1
        const r = 24 + (inBeat ? 8 * swell : 0)
        const grad = ctx.createRadialGradient(0, -22, 3, 0, -22, r)
        grad.addColorStop(0, inBeat ? `rgba(255,122,44,${(0.2 + 0.14 * swell).toFixed(3)})` : 'rgba(224,104,42,0.1)')
        grad.addColorStop(1, 'rgba(224,104,42,0)')
        ctx.fillStyle = grad
        ctx.beginPath(); ctx.arc(0, -22, r, 0, 6.283); ctx.fill()
    }

    const robe = flash ? '#4a3468' : PAL.robe
    const robeSh = flash ? '#38264e' : PAL.robeShade
    const trim = flash ? '#e8d070' : fury ? '#d47a2e' : PAL.trim

    // far limbs first, in shadow — the empty sleeve, no shield on it
    limbPath(ctx, sk.chest, sk.elbR, 5, robeSh)
    limbPath(ctx, sk.elbR, sk.handR, 4.2, robeSh)
    // the robe covers the legs — ink to the boot, no iron
    limbPath(ctx, sk.hip, sk.knR, 6.4, robeSh)
    limbPath(ctx, sk.knR, sk.footR, 5, PAL.robeDark)

    // torso: the robe — a wider stroke than the guard's harness, no breast
    // plate; the gold trim is the lit band across the chest
    limbPath(ctx, sk.hip, sk.chest, 13, robe)
    // the robe skirt: longer than the guard's — it falls past the knee
    ctx.fillStyle = robe
    ctx.beginPath()
    ctx.moveTo(sk.hip.x - 7, sk.hip.y - 2)
    ctx.lineTo(sk.hip.x + 7, sk.hip.y - 2)
    ctx.lineTo(sk.hip.x + 10.5, sk.hip.y + 13)
    ctx.lineTo(sk.hip.x - 10.5, sk.hip.y + 13)
    ctx.closePath(); ctx.fill()
    // trim band + the belt's gold clasp
    limbPath(ctx, { x: sk.chest.x - 3, y: sk.chest.y + 1 }, { x: sk.chest.x + 4, y: sk.chest.y + 6 }, 5, trim)
    ctx.fillStyle = PAL.trimDark
    ctx.fillRect(sk.hip.x - 8, sk.hip.y - 4, 16, 4.5)
    ctx.fillStyle = trim
    ctx.fillRect(sk.hip.x - 2, sk.hip.y - 4.5, 4, 5.5)

    // near leg — robe over it, the boot barely showing
    limbPath(ctx, sk.hip, sk.knL, 6.8, robe)
    limbPath(ctx, sk.knL, sk.footL, 5.4, PAL.robeDark)
    ctx.fillStyle = PAL.robeDark
    ctx.beginPath(); ctx.ellipse(sk.footL.x + 3, sk.footL.y + 1, 5.4, 2.7, 0, 0, 6.283); ctx.fill()

    // head: the face — skin, the grey beard over the jaw, one dark eye
    ctx.fillStyle = flash ? '#e8c8a8' : PAL.skin
    ctx.beginPath(); ctx.arc(sk.head.x, sk.head.y, 6.2, 0, 6.283); ctx.fill()
    ctx.fillStyle = flash ? '#d8d4e8' : PAL.beard
    ctx.beginPath()
    ctx.moveTo(sk.head.x - 5.6, sk.head.y + 0.5)
    ctx.quadraticCurveTo(sk.head.x, sk.head.y + 9.5, sk.head.x + 5.6, sk.head.y + 0.5)
    ctx.lineTo(sk.head.x + 4.6, sk.head.y - 1.5)
    ctx.quadraticCurveTo(sk.head.x, sk.head.y + 3.5, sk.head.x - 4.6, sk.head.y - 1.5)
    ctx.closePath(); ctx.fill()
    // #8189: the eye catches fire with the fury — ember orange, not the calm dark
    ctx.fillStyle = !flash && fury ? '#ff7a2c' : '#14141f'
    ctx.fillRect(sk.head.x + 1.2, sk.head.y - 1.6, 4.2, 1.6)
    // the tall hat: a tapered cylinder with the gold band at the brow
    ctx.fillStyle = flash ? '#3a2458' : PAL.hat
    ctx.beginPath()
    ctx.moveTo(sk.head.x - 5.4, sk.head.y - 3.4)
    ctx.lineTo(sk.head.x - 4.2, sk.head.y - 15.5)
    ctx.lineTo(sk.head.x + 4.2, sk.head.y - 15.5)
    ctx.lineTo(sk.head.x + 5.4, sk.head.y - 3.4)
    ctx.closePath(); ctx.fill()
    ctx.fillStyle = !flash && fury ? '#d47a2e' : PAL.hatBand
    ctx.fillRect(sk.head.x - 5.6, sk.head.y - 5.2, 11.2, 2.2)

    // near arm over the torso — the sword arm, in the sleeve
    limbPath(ctx, sk.chest, sk.elbL, 5.4, robe)
    limbPath(ctx, sk.elbL, sk.handL, 4.4, robe)

    // the scimitar: the same trajectory the pose tables carry, but the blade
    // is gold-tempered and the crossguard gold — his metal, not the iron
    const a2 = pose.shL + pose.elL
    const dx = Math.sin(a2)
    const dy = Math.cos(a2)
    const px = Math.cos(a2)
    const py = -Math.sin(a2)
    const hx = sk.handL.x
    const hy = sk.handL.y
    ctx.strokeStyle = PAL.trimDark
    ctx.lineWidth = 2.6
    ctx.beginPath(); ctx.moveTo(hx - px * 4, hy - py * 4); ctx.lineTo(hx + px * 4, hy + py * 4); ctx.stroke()
    ctx.strokeStyle = flash ? '#ffffff' : PAL.bladeGold
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.moveTo(hx + dx * 2, hy + dy * 2)
    ctx.quadraticCurveTo(hx + dx * 13 + px * 2.5, hy + dy * 13 + py * 2.5, hx + dx * 25, hy + dy * 25)
    ctx.stroke()
    if (ga.clip === 'guardWind' && gd.windMax - gd.windT >= 8 && !gd.dead) {
        // the held beat: the tip catches the torch light
        const gx = hx + dx * 25
        const gy = hy + dy * 25
        ctx.fillStyle = 'rgba(255,240,200,0.85)'
        ctx.beginPath(); ctx.arc(gx, gy, 1.8, 0, 6.283); ctx.fill()
        ctx.strokeStyle = 'rgba(255,240,200,0.35)'
        ctx.lineWidth = 1
        ctx.beginPath(); ctx.arc(gx, gy, 4.4, 0, 6.283); ctx.stroke()
    }
}

// ---- stage 4 slice 2 of #7243: the shadow of the lair -------------------------
// A black silhouette wearing the prince's own gait: the skeleton rides the
// prince's clips on the shadow's state, drawn in near-black with a wisp
// trail behind it — the living shadow of the recent PoPs, original in code
// (docs/ART.md: our own art, generated — never the original's). The wisp
// ghosts ride the gait's own phase, so a standing shadow barely smokes and
// a running one streams. The merge death folds it away: the figure thins
// over its dieT while the wisps rise.
function shadowClip(s) {
    if (!s.onGround) return s.vy < 0 ? 'jumpRise' : 'fall'
    const sp = Math.abs(s.vx)
    if (sp > 2.2) return 'run'
    if (sp > 0.3) return 'walk'
    return 'idle'
}

function shadowFigure(ctx, sk, col) {
    // the prince's own limb order, one ink: far limbs, near limbs, torso and
    // skirt flare, neck, head
    limbPath(ctx, sk.chest, sk.elbR, 5, col)
    limbPath(ctx, sk.elbR, sk.handR, 4.2, col)
    limbPath(ctx, sk.hip, sk.knR, 6.4, col)
    limbPath(ctx, sk.knR, sk.footR, 5, col)
    limbPath(ctx, sk.hip, sk.chest, 11, col)
    ctx.fillStyle = col
    ctx.beginPath()
    ctx.moveTo(sk.hip.x - 6, sk.hip.y - 2)
    ctx.lineTo(sk.hip.x + 6, sk.hip.y - 2)
    ctx.lineTo(sk.hip.x + 8.5, sk.hip.y + 9)
    ctx.lineTo(sk.hip.x - 8.5, sk.hip.y + 9)
    ctx.closePath(); ctx.fill()
    limbPath(ctx, sk.chest, sk.neck, 7, col)
    ctx.beginPath()
    ctx.arc(sk.head.x, sk.head.y, 6.5, 0, 6.283)
    ctx.fill()
}

function drawShadowFigure(ctx, g) {
    const s = g.shadow
    if (!s) return
    const fade = s.dead ? Math.max(0, 1 - s.dieT / 24) : 1
    if (fade <= 0) return
    const pose = sampleClip(s.dead ? 'idle' : shadowClip(s), s.animT)
    const sk = skeleton(pose)
    ctx.save()
    ctx.translate(s.x, s.y)
    ctx.scale(s.facing >= 0 ? 1 : -1, 1)
    for (let i = 3; i >= 1; i--) {
        ctx.save()
        ctx.translate(-i * (4 + Math.abs(s.vx)) - Math.sin(s.animT * 0.13 + i * 2.1) * 2, -i * 1.5 - (1 - fade) * i * 6)
        ctx.globalAlpha = 0.045 * (4 - i) * fade
        shadowFigure(ctx, sk, PAL.shadowInk)
        ctx.restore()
    }
    ctx.globalAlpha = 0.92 * fade
    shadowFigure(ctx, sk, PAL.shadowInk)
    ctx.restore()
}

function drawChain(ctx, chain, w0, w1, col, colDark) {
    const n = chain.nodes.length
    ctx.strokeStyle = col
    ctx.lineCap = 'round'
    for (let i = 1; i < n; i++) {
        const a = chain.nodes[i - 1]
        const b = chain.nodes[i]
        ctx.strokeStyle = i % 2 ? col : colDark
        ctx.lineWidth = w0 + (w1 - w0) * (i / (n - 1))
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke()
    }
}

function drawShadow(ctx, g) {
    const p = g.p
    const gy = groundBelow(g, p.x, p.y - 2)
    if (gy < 0) return // over the void — nothing below to catch the shadow
    const h = clamp((gy - p.y) / 170, 0, 1)
    const w = 16 - h * 7
    const alpha = 0.34 * (1 - h * 0.75)
    ctx.save()
    ctx.fillStyle = `rgba(6,6,16,${alpha})`
    ctx.beginPath()
    ctx.ellipse(p.x, gy - 1.5, w, 4.2 - h * 1.6, 0, 0, 6.283)
    ctx.fill()
    ctx.restore()
}

// ---- HUD ------------------------------------------------------------------------

function drawHUD(ctx, g) {
    // the hour, top centre — the corner clearance law stays untouched
    ctx.save()
    ctx.textAlign = 'center'
    const cx = VW / 2
    // hourglass icon
    const hx = cx - 52
    const hy = 20
    const low = g.clock < 600 // last ten minutes burn brighter
    ctx.strokeStyle = low ? '#e06040' : PAL.hud
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(hx - 6, hy - 7); ctx.lineTo(hx + 6, hy - 7)
    ctx.lineTo(hx - 6, hy + 7); ctx.lineTo(hx + 6, hy + 7)
    ctx.closePath(); ctx.stroke()
    const sand = clamp(g.clock / (60 * 60 * 60), 0, 1)
    ctx.fillStyle = low ? '#e06040' : PAL.hud
    ctx.beginPath()
    ctx.moveTo(hx - 5 * sand, hy + 6); ctx.lineTo(hx + 5 * sand, hy + 6); ctx.lineTo(hx, hy + 1); ctx.closePath(); ctx.fill()
    ctx.font = 'bold 17px monospace'
    ctx.fillStyle = low ? '#e07050' : PAL.hud
    ctx.fillText(clockLabel(g), cx + 8, hy + 6)
    ctx.font = '9px monospace'
    ctx.fillStyle = PAL.hudDim
    ctx.fillText(g.level.name, cx, hy + 22)

    // health as flasks, bottom left — the 1989 vocabulary
    for (let i = 0; i < g.p.maxHP; i++) {
        const fx = 20 + i * 20
        const fy = VH - 20
        ctx.strokeStyle = PAL.hudDim
        ctx.lineWidth = 1.4
        ctx.beginPath(); ctx.arc(fx, fy, 6.4, 0, 6.283); ctx.stroke()
        ctx.fillRect(fx - 2, fy - 11, 4, 5)
        if (i < g.p.hp) {
            ctx.fillStyle = PAL.flask
            ctx.beginPath(); ctx.arc(fx, fy, 4.8, 0, 6.283); ctx.fill()
        }
    }

    // stage 6 of #8201: the upside-down's label — the rebuild's corner (bottom
    // right, its #c060e0), upright while the world turns over it
    if (g.p.flip > 0) {
        ctx.font = 'bold 13px monospace'
        ctx.fillStyle = PAL.flipInk
        ctx.textAlign = 'right'
        ctx.fillText('UPSIDE-DOWN', VW - 14, VH - 18)
    }
    ctx.restore()
}

function clockLabel(g) {
    const s = Math.max(0, g.clock)
    const m = Math.floor(s / 3600)
    const sec = Math.floor((s % 3600) / 60)
    return `${m}:${String(sec).padStart(2, '0')}`
}

// ---- the room flip (stage 3 slice 2 of #7243) -----------------------------------

// The slab slam: two stone slabs close from the screen edges over 6 ticks,
// sit at full cover while art.js cuts the camera to the new room, then re-open
// over 6 more (slam.t runs 0..12; index.jsx nulls it past 12). The dust is a
// pure function of the tick — no randomness, the determinism law intact — and
// ?lite=1 trims it (CI Chrome is software-rendered).
function drawSlam(ctx, slam, lite) {
    const t = slam.t
    const c = t < 6 ? t / 6 : (12 - t) / 6
    const w = Math.round(c * VW / 2)
    if (w <= 0) return
    for (const side of [0, 1]) {
        const x = side === 0 ? 0 : VW - w
        const inner = side === 0 ? x + w : x
        ctx.fillStyle = PAL.stoneDark
        ctx.fillRect(x, 0, w, VH)
        // mortar seams — three courses, so the slab reads as masonry, not a card
        ctx.fillStyle = PAL.mortar
        for (let i = 1; i <= 3; i++) ctx.fillRect(x, Math.round((VH * i) / 4), w, 2)
        // the lit inner edge: stone catching the torchlight as it closes
        ctx.fillStyle = PAL.ledgeTop
        ctx.fillRect(side === 0 ? inner - 3 : inner, 0, 3, VH)
        ctx.fillStyle = 'rgba(255,176,74,0.25)'
        ctx.fillRect(side === 0 ? inner - 6 : inner + 3, 0, 3, VH)
    }
    if (lite) return
    // dust shaken loose at the inner edges — tick arithmetic only
    ctx.fillStyle = 'rgba(205,195,165,0.35)'
    for (let i = 0; i < 9; i++) {
        const px = w - 5 - ((i * 37 + t * 23) % 26)
        const py = (i * 149 + t * 31) % VH
        const r = 1.5 + ((i * 13 + t) % 3)
        ctx.beginPath(); ctx.arc(px, py, r, 0, 6.283); ctx.fill()
        ctx.beginPath(); ctx.arc(VW - px, py, r, 0, 6.283); ctx.fill()
    }
}

// ---- the scene --------------------------------------------------------------------

// ---- #8396 — the pool's look ---------------------------------------------------------
// Water is never stone: a translucent body over the water cells (drawn OVER
// the actors, so a swimmer reads through it), a living surface line — the
// ripple is tick arithmetic, deterministic like the banners' wind — the
// swimmer's waterline ring and wake on the stroke (#13211), the prince's
// reflection riding the surface while he is airborne over the pool (the
// surface answering the leap), and the splash's droplets on the catch.
function waterSurface(g, c) {
    // the topmost water row of column c, or -1
    for (let r = 0; r < g.H; r++) {
        if (g.level.solid[r * g.W + c] === 4) return r
    }
    return -1
}

function drawWater(ctx, g, camX, a, opts) {
    const c0 = Math.max(0, Math.floor(camX / T))
    const c1 = Math.min(g.W - 1, Math.ceil((camX + VW) / T))
    const tick = g.tick
    // the body: translucent water over every water cell
    for (let r = 0; r < g.H; r++) {
        for (let c = c0; c <= c1; c++) {
            if (g.level.solid[r * g.W + c] !== 4) continue
            const x = c * T, y = r * T
            ctx.fillStyle = 'rgba(38,84,140,0.42)'
            ctx.fillRect(x, y, T, T)
            // the surface cell catches the light; depth reads darker below
            const above = r === 0 ? false : g.level.solid[(r - 1) * g.W + c] === 4
            if (!above) {
                ctx.fillStyle = 'rgba(120,190,230,0.18)'
                ctx.fillRect(x, y, T, 6)
            }
        }
    }
    // the surface: a living line on the topmost water row — two sine terms
    // and a sliding shimmer dash, all tick arithmetic (no randomness here)
    for (let c = c0; c <= c1; c++) {
        const r = waterSurface(g, c)
        if (r < 0) continue
        const x = c * T
        const y = r * T
        const wob = Math.sin(tick * 0.11 + c * 1.9) * 1.4 + Math.sin(tick * 0.043 + c * 0.7) * 0.9
        ctx.fillStyle = 'rgba(150,215,255,0.75)'
        ctx.fillRect(x, y + wob, T, 2)
        const sh = (tick * 2 + c * 37) % 96
        if (sh < 26) {
            ctx.fillStyle = 'rgba(230,250,255,0.5)'
            ctx.fillRect(x + sh - 8, y + wob, 10, 2)
        }
    }
    // the reflection: the prince's mirrored self rides the surface while he
    // is airborne over the pool — clipped to the water body, sheared by a
    // slow shimmer. Submerged (wading), the body tint carries the look and
    // the surface stays quiet — physics honest, juice where it reads.
    const p = g.p
    const pc = Math.floor(p.x / T)
    const sr = waterSurface(g, pc)
    if (sr >= 0 && (p.state === 'jump' || p.state === 'fall') && p.y <= sr * T + 2) {
        const surfY = sr * T
        ctx.save()
        const cL = Math.max(0, pc - 1), cR = Math.min(g.W - 1, pc + 1)
        ctx.beginPath()
        ctx.rect(cL * T, surfY, (cR - cL + 1) * T, T)
        ctx.clip()
        ctx.globalAlpha = 0.2
        const shear = Math.sin(tick * 0.09) * 0.08
        ctx.translate(0, 2 * surfY)
        ctx.transform(1, 0, shear, 1, 0, 0)
        ctx.scale(1, -1)
        drawPrinceAt(ctx, g, a)
        ctx.restore()
    }
    // the swimmer's own waterline (#13211): a pulsing ring around the body
    // at the surface and two wake dashes trailing the stroke — tick
    // arithmetic only (the banners' wind law), deterministic like the rest
    // of the pool. The float carries the head above the line; the tinted
    // body over the actors does the rest of the reading.
    const swimmer = g.p
    if (swimmer.state === 'swim') {
        const swc = Math.max(0, Math.min(g.W - 1, Math.floor(swimmer.x / T)))
        const swr = waterSurface(g, swc)
        if (swr >= 0) {
            const swY = swr * T
            const pulse = 11 + Math.sin(tick * 0.18) * 2.5
            ctx.strokeStyle = 'rgba(200,235,255,0.5)'
            ctx.lineWidth = 1.6
            ctx.beginPath()
            ctx.ellipse(swimmer.x, swY + 2, pulse, 3.2, 0, 0, Math.PI * 2)
            ctx.stroke()
            const back = -swimmer.facing
            for (let i = 0; i < 2; i++) {
                const wx = swimmer.x + back * (17 + i * 12) + Math.sin(tick * 0.11 + i * 2.1) * 2
                const wy = swY + 3 + Math.sin(tick * 0.14 + i) * 1.2
                ctx.fillStyle = 'rgba(220,245,255,0.4)'
                ctx.fillRect(wx - 4, wy, 8, 1.6)
            }
        }
    }
    // the splash: a widening ring on the surface and eight deterministic
    // droplet arcs, fading over 24 ticks (the slam timer's shape)
    const sp = opts.splash
    if (sp) {
        const sc = Math.max(0, Math.min(g.W - 1, Math.floor(sp.x / T)))
        const sr2 = waterSurface(g, sc)
        const surfY = (sr2 >= 0 ? sr2 : g.H - 1) * T
        const t = sp.t
        const alpha = Math.max(0, 1 - t / 24)
        ctx.strokeStyle = `rgba(190,230,255,${(alpha * 0.7).toFixed(3)})`
        ctx.lineWidth = 2
        ctx.beginPath()
        ctx.ellipse(sp.x, surfY + 2, 6 + t * 2.2, 2 + t * 0.5, 0, 0, Math.PI * 2)
        ctx.stroke()
        for (let i = 0; i < 8; i++) {
            const ang = -Math.PI / 2 + (i - 3.5) * 0.32
            const v = 5.5 + (i % 3) * 1.7 + (sp.fall || 0) * 0.6
            const dx = Math.cos(ang) * v * t
            const dy = Math.sin(ang) * v * t + 0.42 * t * t
            const py = surfY + dy
            if (py > surfY + 6) continue // already back under the surface
            ctx.fillStyle = `rgba(210,240,255,${(alpha * 0.9).toFixed(3)})`
            ctx.fillRect(sp.x + dx - 1.5, py - 1.5, 3, 3)
        }
    }
}

export function drawScene(ctx, g, a, opts = {}) {
    // stage 3 slice 2: the camera locks to the prince's room — a room is
    // exactly one viewport wide (ROOM_W * T === VW), so camX is the room's
    // own origin. While a slam is in flight the camera holds the OLD room
    // until tick 6 and cuts to the new one there, under the slabs' full
    // cover; between flips it tracks g.room directly.
    const slam = opts.slam || null
    const room = slam ? (slam.t < 6 ? slam.from : slam.to) : g.room
    const camX = clamp(room * ROOM_W * T, 0, Math.max(0, g.W * T - VW))
    ctx.save()
    drawSky(ctx, g, opts)
    // stage 6 of #8201: the upside-down flask — the whole world turns over
    // around the screen centre (the rebuild's 180° turn, its sim only keeping
    // the count). The sky stays upright — the rebuild's gradient law — and the
    // turn is lifted before the HUD, so the hour and the hearts never turn.
    ctx.save()
    if (g.p.flip > 0) {
        ctx.translate(VW / 2, VH / 2)
        ctx.rotate(Math.PI)
        ctx.translate(-VW / 2, -VH / 2)
    }
    drawFarCity(ctx, g, camX)
    drawMidArcade(ctx, g, camX)
    drawTiles(ctx, g, camX)
    drawDoor(ctx, g, camX)
    // #8212: the throne room's own colors — wall dressing behind the torch
    // light, so the pools fall over the gold and the ink
    drawThroneCourt(ctx, g, camX, opts)
    drawTorches(ctx, g, camX, opts)
    drawBanners(ctx, g, camX)
    drawFlasks(ctx, g, camX, opts)
    drawMirrors(ctx, g, camX, opts)
    drawDust(ctx, g, camX, opts)
    // #8212: the carpet runner rides the floor plane, under every actor
    drawThroneCarpet(ctx, g, camX)
    // world-space actors ride the camera with the tiles: the third court is
    // wider than the viewport, so prince, guards and shadows scroll (the first
    // two courts never scroll — camX is 0 there — but the transform is uniform,
    // and the grid's own origin is GRID_Y, the same offset the tiles take)
    ctx.save()
    ctx.translate(-camX, GRID_Y)
    drawShadow(ctx, g)
    // the lair's shadow rides under the actors: it is the prince's own
    // silhouette, so it belongs beneath him in the order of the world
    drawShadowFigure(ctx, g)
    // stage 4 slice 3: the button plate is floor furniture (under the actors);
    // the mouse is the court's smallest citizen; the chomper's jaws ride over
    // everything — when they snap, they snap over the prince too
    drawButton(ctx, g)
    drawMouse(ctx, g)
    if (opts.guardAnims) {
        // one anim controller per guard; a frame can race a court swap (the
        // controller array is rebuilt in update, draw may run first) — skip
        // until it is in step rather than draw an undefined pose
        for (let i = 0; i < g.guards.length; i++) {
            if (opts.guardAnims[i]) drawGuardAt(ctx, g.guards[i], opts.guardAnims[i])
        }
    }
    drawPrinceAt(ctx, g, a)
    drawChomps(ctx, g)
    // #8396: the pool rides over the actors — a wading prince reads through
    // the water, the surface answers the leap, the splash marks the catch
    drawWater(ctx, g, camX, a, opts)
    ctx.restore()
    // the room flip's stone slabs (stage 3 slice 2): screen-space, they close
    // from the edges over 6 ticks, the camera cuts under full cover, and they
    // re-open — the 1989 rebuild's room turn, in one slam
    if (slam) drawSlam(ctx, slam, opts.lite)
    // vignette — the court's darkness closes in at the edges
    if (!opts.lite) {
        const vg = ctx.createRadialGradient(VW / 2, VH / 2, VH * 0.52, VW / 2, VH / 2, VH * 1.06)
        vg.addColorStop(0, 'rgba(4,4,12,0)')
        vg.addColorStop(1, 'rgba(4,4,12,0.42)')
        ctx.fillStyle = vg
        ctx.fillRect(0, 0, VW, VH)
    }
    ctx.restore() // lift the upside-down's turn — the HUD below stays upright
    drawHUD(ctx, g)
    ctx.restore()
}

export { JOINTS }