// CONTRA — art. Every pixel generated in code, RETRO bar (docs/ART.md):
// the arcade jungle of Konami 1987 — a deep green gradient sky, layered
// canopy-silhouette bands, the grass-lipped jungle floor, and the giant
// leaf fronds that framed stage 1's corners. Palette from the original's mood:
// viridian darks, olive soldier uniforms, the hero's white tank + blue pants
// + red bandana, hazard-orange capsules.

import { CFG, LOOP_FX, LOOP_SKY_HOT, SOMERSAULT_TICKS, HALL_RANKS, HULL_RIBS, BRIDGE, JL_SHELVES, hangarBayRead, battEyeState } from './sim.js'

const C = {
    skyTop: '#04140b', skyMid: '#0b3018', skyLow: '#17512a',
    // #11855 art pass: the crown wall's value stack was one mass — the three
    // foliage tones sat 4-5 per channel apart (under a perceptual step), so
    // far / mid / near read as a single near-black field at play scale. One
    // step darker per band: G 25 / 43 against canopy's 63, ~19 apart, all
    // still under the sky horizon (G 81) so the silhouettes survive.
    mtnFar: '#07190f', mtnNear: '#0c2b18',
    canopy: '#123f22', canopyLit: '#1c5c30', canopyDeep: '#0b2c17',
    // #5350 art pass: dapple tone for leaf speckle — one step above canopyLit
    // so speckle reads as light on foliage without leaving the viridian family.
    dapLit: '#1f6234',
    grass: '#2f9e44', grassLit: '#57c96a', dirt: '#3e2a18', dirtDark: '#241708', dirtLit: '#5a4026',
    trunk: '#33230f', trunkLit: '#4d3618', trunkDark: '#1f1508',
    leaf: '#1e6e33', leafLit: '#2f9e44', leafDark: '#123f22',
    skin: '#e8b88f', skinDark: '#b07850',
    band: '#e23b2e', tank: '#ece7d8', pants: '#2b4fc4', boots: '#20242c',
    hair: '#241a10',
    uni: '#6b7a3a', uniDark: '#485226', beret: '#a3283c', gunMetal: '#3c4650',
    sand: '#b49a6a', sandDark: '#7d6a45', turret: '#4a5a30',
    water: '#1d4f7a', waterLit: '#2a6ea0', waterDeep: '#123450', foam: '#dcedf5',
    barrel: '#8a5a2b', barrelDark: '#5c3a17', barrelBand: '#d8c07a',
    capsule: '#ff8c1a', capsuleLit: '#ffd23c', capsuleWin: '#fff6e0',
    ink: '#f4f2e6', gold: '#ffd23c',
    // #3057 score popups: the payout digits — gold on a warm near-black, the
    // cabinet two-tone read (same gold the HUD scores and the gold FX use).
    // #13088 the tier: the rank-and-file pays in a stepped-down gold of the
    // same hue (the cabinet's own dim-gold idiom), so a cluster of small
    // stamps sits UNDER the payout moments instead of shouting with them.
    popGold: '#ffd23c', popShadow: '#241804', popDim: '#c99b2f',
    // S3 — the weapon wheel + the new roster
    letterM: '#2b6fd4', letterF: '#e23b2e', letterL: '#8a3ad4', letterS: '#ff8c1a',
    // #3060 the barrier reads cyan — a coolant glow no other object in the
    // jungle wears (the seat blues sit ~40° down the wheel, the gunship grays
    // are desaturated; the ring must not read as anyone else's colour).
    letterB: '#e6ffff', shield: '#2fd8e8', shieldLit: '#9ff5ff', shieldDeep: '#12707e',
    laser: '#ff4ad4', laserCore: '#ffd6f6', flame: '#ff6a2a', flameHot: '#ffe27a',
    nest: '#2b1c0c', nestLit: '#41290f', scope: '#8ad4ff', vest: '#2e3122',
    // S2 — the waterfall canyon & the gate
    rockHi: '#5d6672', rock: '#414a58', rockLo: '#2a303c', rockDeep: '#171c26',
    moss: '#3f7a3a', mossLit: '#5fae52',
    waterTop: '#1c4a6e', waterMid: '#123a5c', waterLo: '#0a2440', foam2: '#7fb8d4',
    fall: '#2a6a8f', fallLit: '#bfe4ef', fallLo: '#14405e',
    steel: '#78838f', steelLit: '#a8b2bc', steelLo: '#4a5460', rust: '#8a5a3a',
    coreRed: '#ff3b30', coreDark: '#701812', shutter: '#5a616c', shutterLit: '#8a929e',
}

// The capsule's letter, 5x5 pixel glyphs — S M F L as the cabinet stamps them
// (salvaged from #2789: crisp bitmap stamps replace antialiased fillText on the
// pixel grid, per docs/ART.md). Row bits: bit4 = leftmost pixel.
const GLYPH = {
    S: [0b11111, 0b10000, 0b11111, 0b00001, 0b11111],
    M: [0b10001, 0b11011, 0b10101, 0b10001, 0b10001],
    F: [0b11111, 0b10000, 0b11110, 0b10000, 0b10000],
    L: [0b10000, 0b10000, 0b10000, 0b10000, 0b11111],
    // #3060 the wheel's fifth letter — the cabinet stamps B closed-left, two
    // bowls of the same 5x5 idiom as its neighbours.
    B: [0b11110, 0b10001, 0b11110, 0b10001, 0b11110],
}
const LETTER_OF = { machine: 'M', fire: 'F', laser: 'L', spread: 'S', barrier: 'B' }
const INK_OF = { machine: 'letterM', fire: 'letterF', laser: 'letterL', spread: 'letterS', barrier: 'letterB' }

// #3057 SCORE POPUPS — the payout read where it was earned. 5x5 bitmap digits
// (same stamp idiom as GLYPH above: crisp pixel digits, no text APIs on the
// world grid). `+n` rises off the spot, blinks out at the tail of its life.
export const POP_T = 48
const NUM = {
    '+': [0b00000, 0b00100, 0b01110, 0b00100, 0b00000],
    '0': [0b11111, 0b10001, 0b10001, 0b10001, 0b11111],
    '1': [0b00100, 0b01100, 0b00100, 0b00100, 0b01110],
    '2': [0b11111, 0b00001, 0b11111, 0b10000, 0b11111],
    '3': [0b11111, 0b00001, 0b11111, 0b00001, 0b11111],
    '4': [0b10001, 0b10001, 0b11111, 0b00001, 0b00001],
    '5': [0b11111, 0b10000, 0b11111, 0b00001, 0b11111],
    '6': [0b11111, 0b10000, 0b11111, 0b10001, 0b11111],
    '7': [0b11111, 0b00001, 0b00010, 0b00100, 0b00100],
    '8': [0b11111, 0b10001, 0b11111, 0b10001, 0b11111],
    '9': [0b11111, 0b10001, 0b11111, 0b00001, 0b11111],
}
// #13088 the payout table's loud line: barrel/carrier chains pay +500, the
// letter +1000, the gate core +5000 — those keep the full-gold shout. The
// rank-and-file (soldier +100, sniper +150, turret/cannon +300) wear the
// stepped-down popDim: same 5x5 idiom, same shadow legibility, same life —
// only the tonal weight separates, so a cluster of small stamps sits UNDER
// the payout moments instead of shouting with them.
const POP_LOUD = 500

// Drawn INSIDE the world transform (the caller's camera translate stands): the
// digits ride the board where the point fell. One dark shadow pass, one gold
// pass (the stepped-down popDim under the loud line, #13088) — the cabinet's
// two-tone read at 384x224. Returns false when the life is spent (the caller
// retires it).
export function drawScorePop (ctx, x, y, v, t) {
    if (t >= POP_T) return false
    // blink out: the last eight ticks flicker, the board's own exit idiom
    if (t >= POP_T - 8 && Math.floor(t / 2) % 2 === 0) return true
    const s = String(v)
    const w = (s.length + 1) * 6 - 1
    const bx = Math.round(x - w / 2)
    const by = Math.round(y - (t * 12) / POP_T)
    const passes = [[bx + 1, by + 1, C.popShadow], [bx, by, v >= POP_LOUD ? C.popGold : C.popDim]]
    for (const [px, py, col] of passes) {
        ctx.fillStyle = col
        let cx = px
        for (const ch of '+' + s) {
            const rows = NUM[ch]
            if (rows) {
                for (let r = 0; r < 5; r++) {
                    for (let bit = 0; bit < 5; bit++) {
                        if (rows[r] & (1 << (4 - bit))) ctx.fillRect(cx + bit, py + r, 1, 1)
                    }
                }
            }
            cx += 6
        }
    }
    return true
}

// #3061 TOP SOLDIERS — the cabinet's rank table, era Konami attract lineage
// (Gradius and Life Force kept gold ranks on the title). Screen chrome, so it
// uses the HUD's Courier idiom, not the world's 5x5 digits: a dark plate with
// a gold border (#2902 plate law — gold copy needs the plate to survive phone
// scale over the bright demo), ranks in pale green, scores in the same gold
// the HUD pays with, and the LOOP badge only where a pass was actually rode
// (loop 1 is the stage, not a badge — the #2894 marking law).
// #3066: and every rank carries its INITIALS — the GK lineage signs its board.
// Signed rows shine gold like the score they earned; unsigned rows (a legacy
// store predating the ceremony) hold `???` in pale green and are never
// repaired — the board is read, not edited.
export function drawHall (ctx, hall, x, y) {
    ctx.save()
    const rows = Math.min(3, hall.length)
    // #3070: the empty plate carries a second line at y+12 with an 8px
    // font (y+12..y+20) — it needs the plate to reach it. Non-empty plates
    // keep 14 + rows*10 as-is.
    const ph = rows ? 14 + rows * 10 : 22
    ctx.fillStyle = 'rgba(6,10,4,0.82)'
    ctx.fillRect(x, y, 100, ph)
    ctx.strokeStyle = '#ffd23c'
    ctx.lineWidth = 1
    ctx.strokeRect(x + 0.5, y + 0.5, 99, ph - 1)
    ctx.textBaseline = 'top'
    ctx.font = 'bold 8px "Courier New", monospace'
    ctx.fillStyle = '#ffd23c'
    ctx.fillText('TOP SOLDIERS', x + 5, y + 3)
    if (!rows) {
        ctx.fillStyle = '#7d8f6a'
        ctx.fillText('NO RAIDS YET', x + 5, y + 12)
        ctx.restore()
        return
    }
    for (let i = 0; i < rows; i++) {
        const e = hall[i]
        const ry = y + 13 + i * 10
        ctx.fillStyle = '#cdeea8'
        ctx.fillText(HALL_RANKS[i], x + 4, ry)
        ctx.fillStyle = e.who ? '#ffd23c' : '#7d8f6a'
        ctx.fillText(e.who || '???', x + 21, ry)
        ctx.fillStyle = '#ffd23c'
        ctx.fillText(String(e.score).padStart(6, '0'), x + 39, ry)
        if (e.loop > 1) {
            ctx.fillStyle = '#ffffff'
            ctx.fillText(`L${e.loop}`, x + 72, ry)
        }
    }
    ctx.restore()
}

// #3066 NAME YOUR RANK — the cabinet's ask, centred on the over screen where
// the purse just closed. The plate idiom of #3045's CONTINUE call (dark plate,
// gold copy, heat in the last second), the initials big on the Courier idiom
// the board itself uses, the standing slot boxed in white (blinking, like the
// digit it replaces), and the machine's own count beside the title. Nothing
// here reads back: `who` lives in the store, the count ticks on world ticks.
export function drawNameAsk (ctx, st, digit, tick) {
    const hot = digit <= 2
    const flip = Math.floor(tick / 6) % 2 === 0
    ctx.save()
    ctx.textBaseline = 'top'
    ctx.font = 'bold 12px "Courier New", monospace'
    const title = 'NAME YOUR RANK!'
    const tw = ctx.measureText(title).width + 20
    ctx.fillStyle = 'rgba(6,10,4,0.88)'
    ctx.fillRect(192 - tw / 2, 132, tw, 58)
    ctx.strokeStyle = '#ffd23c'
    ctx.lineWidth = 1
    ctx.strokeRect(192 - tw / 2 + 0.5, 132.5, tw - 1, 57)
    ctx.fillStyle = hot && flip ? '#ff6a4d' : '#ffd23c'
    ctx.fillText(title, 192 - ctx.measureText(title).width / 2, 137)
    ctx.font = 'bold 10px "Courier New", monospace'
    ctx.fillStyle = '#ffd23c'
    ctx.fillText(`${digit}`, 192 + tw / 2 - 14, 137)
    // the three slots — letters gold, cursor box white, blinks hot late
    ctx.font = 'bold 14px "Courier New", monospace'
    const sw = 18
    const x0 = 192 - (sw * 3) / 2
    for (let i = 0; i < st.slots.length; i++) {
        const sx = x0 + i * sw
        if (i === st.cur) {
            ctx.strokeStyle = hot && !flip ? '#ff6a4d' : '#ffffff'
            ctx.strokeRect(sx - 1.5, 152.5, sw - 1, 17)
        }
        ctx.fillStyle = '#ffd23c'
        ctx.fillText(st.slots[i], sx + (sw - ctx.measureText(st.slots[i]).width) / 2 - 0.5, 154)
    }
    ctx.font = 'bold 8px "Courier New", monospace'
    ctx.fillStyle = '#cdeea8'
    const hint = 'ARROWS SET · B NEXT · A SIGN'
    ctx.fillText(hint, 192 - ctx.measureText(hint).width / 2, 175)
    ctx.restore()
}

// #2902 LOOP HEAT — palette-only escalation cues, pure functions of the pass
// number (zero rng, zero sim state): the cabinet's board tinted the world as
// the loop ran hot, and the sim can't lie about it because the art reads
// gs.loop directly. Sky reddens one notch at LOOP_SKY_HOT, holds from +1;
// muzzle flashes turn red-hot from loop 2. Loop 1 returns the exact base
// colors (the pre-loop pins stand byte-for-byte).
export const SKY_BASE = ['#04140b', '#0b3018', '#17512a']
export const MUZZLE_BASE = ['#fff6c8', '#ffb347']
const SKY_EMBER = ['#1c0806', '#48140c', '#6e2414']
const MUZZLE_HOT = ['#ff9a3c', '#e23b2e']
const mixHex = (a, b, t) => {
    if (t <= 0) return a
    const pa = parseInt(a.slice(1), 16); const pb = parseInt(b.slice(1), 16)
    const ch = (s) => { const va = (pa >> s) & 255; const vb = (pb >> s) & 255; return Math.round(va + (vb - va) * t) }
    return `#${((ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).padStart(6, '0')}`
}
const skyNotch = (n) => Math.max(0, Math.min(2, Math.floor(n) - LOOP_SKY_HOT + 1))
const muzzleNotch = (n) => Math.max(0, Math.min(2, Math.floor(n) - 1))
export function heatSky (loop) {
    const t = skyNotch(loop) * 0.30
    return SKY_BASE.map((c, i) => mixHex(c, SKY_EMBER[i], t))
}
export function heatMuzzle (loop) {
    const t = muzzleNotch(loop) * 0.35
    return MUZZLE_BASE.map((c, i) => mixHex(c, MUZZLE_HOT[i], t))
}

// #5717 art pass: the sky was a smooth three-stop ramp — beside the busy
// parallax jungle below it, the top two thirds of the frame read as an empty
// void (ART bar 3: skies have texture, not flat fills). Era treatment: the
// ramp is quantised into five flat tonal steps, each step crossed by a
// four-row checker dither (the #5587 mario idiom, in this title's own
// greens), and a sparse hashed star / high-wisp field drifts over it at
// 0.08 parallax. Every tone derives from heatSky(loop), so the loop
// reddening stays coherent. The dithered layer is screen-static: cached per
// tone triple, rebuilt only when the loop changes the sky. Browser-only —
// the Node-side imports of this module never touch it.
const SKY_EDGES = [40, 80, 120, 160]
let skyTex = null
let skyTexKey = ''
const skyTexture = (skyT, skyM, skyL) => {
    const key = skyT + skyM + skyL
    if (skyTexKey === key && skyTex) return skyTex
    if (typeof document === 'undefined') return null
    const cv = document.createElement('canvas')
    cv.width = 384; cv.height = 196
    const c = cv.getContext('2d')
    const bands = [skyT, mixHex(skyT, skyM, 0.5), skyM, mixHex(skyM, skyL, 0.5), skyL]
    // contiguous flat bands, then the dither overlay crossing each step
    let top = 0
    for (let b = 0; b <= SKY_EDGES.length; b++) {
        const bot = b < SKY_EDGES.length ? SKY_EDGES[b] : 196
        c.fillStyle = bands[b]
        c.fillRect(0, top, 384, bot - top)
        top = bot
    }
    SKY_EDGES.forEach((y, i) => {
        const a = bands[i], b = bands[i + 1]
        // 25% fade into the step, full checker on it, 25% fade back: the
        // boundary reads as a tonal change, not a drawn line
        const rows = [[y - 1, b, 0.25], [y, b, 0.5], [y + 1, a, 0.25]]
        for (const [ry, tone, dens] of rows) {
            for (let x = 0; x < 384; x++) {
                const h = ((((x + ry * 97) * 2654435761) >>> 0) % 100) / 100
                if (h >= dens) continue
                c.fillStyle = tone
                c.fillRect(x, ry, 1, 1)
            }
        }
    })
    skyTex = cv; skyTexKey = key
    return skyTex
}

// ---------------------------------------------------------------- #13436 ---
// The stage-1 WALL. Scout round 5 (squad contra, slot c) played the run and
// held it against clip jungle-run-8way-fire: the cabinet's jungle backdrop is
// a wall — vertical bamboo culms in several tones stack from the top of the
// frame down to the shelf line, and a rock face carries the fight line so the
// shelves seat IN a mass instead of hanging as bars in void. Our middle frame
// was tonal bands over a sky gradient (the #9839 note's own confession), so
// the run read as floating bars and the backdrop as flat fills (docs/ART.md
// Rule 3). Two cached tiles fix it, art-only and deterministic:
// `culmTexture` is the culm course — hashed tops on a 5px pitch in three
// tones of the viridian family, a deep bamboo joint every 9px, the lit left
// face on every third culm (the moon law), leaf clusters at the tops — drawn
// at 0.35 parallax between the mid crowns and the wall. `wallTexture` is the
// rock face course (gorge rock family leaned into the jungle's viridian:
// panel seams, cracked plates, speckle, moss at the top course) drawn at 1.0
// from y=150 to the sand, with a shadow band under each of the sim's own
// JL_SHELVES so every shelf reads seated on the face. Zero gs.r,
// stateHash untouched — the sim never sees a pixel. Cached like skyTexture:
// browser-only, built once.
const CULM_W = 480
const CULM_H = 126   // the far band's fill (from y 124) closes the course
let culmTex = null
const culmTexture = () => {
    if (culmTex) return culmTex
    if (typeof document === 'undefined') return null
    const cv = document.createElement('canvas')
    cv.width = CULM_W; cv.height = CULM_H
    const c = cv.getContext('2d')
    const deep = mixHex(C.canopy, C.canopyDeep, 0.55)
    const mid = mixHex(C.canopy, C.canopyLit, 0.30)
    const lit = C.dapLit
    for (let i = 0; i < CULM_W / 5; i++) {
        const h1v = (((i * 7919 + 13) >>> 0) % 997) / 997
        const h2v = (((i * 104729 + 71) >>> 0) % 997) / 997
        const h3v = (((i * 40503 + 29) >>> 0) % 997) / 997
        if (h3v < 0.08) continue   // a gap in the wall now and then
        const x = i * 5
        const top = 56 + Math.floor(h1v * 44)
        const tone = h2v < 0.36 ? deep : (h2v < 0.8 ? mid : mixHex(mid, lit, 0.5))
        c.fillStyle = tone
        c.fillRect(x, top, 2, CULM_H - top)
        // the bamboo joint: a deep dash across the culm every 9px
        c.fillStyle = deep
        for (let ny = top + 5; ny < CULM_H - 2; ny += 9) c.fillRect(x, ny + (i % 4), 2, 1)
        // light from the top-left: the lit left face on every third culm
        if (i % 3 === 0) {
            c.fillStyle = lit
            c.fillRect(x, top, 1, CULM_H - top)
        }
        // leaf cluster at the top — two hashed dashes fanning off the culm
        c.fillStyle = h2v < 0.5 ? mid : lit
        c.fillRect(x - 2, top + 2, 2, 1)
        c.fillRect(x + 2, top + 4, 2, 1)
    }
    culmTex = cv
    return culmTex
}
const WALL_W = 480
const WALL_TOP = 150
let wallTex = null
const wallTexture = () => {
    if (wallTex) return wallTex
    if (typeof document === 'undefined') return null
    const cv = document.createElement('canvas')
    cv.width = WALL_W; cv.height = 196 - WALL_TOP
    const c = cv.getContext('2d')
    // the face recedes: the gorge rock family leaned into the jungle's viridian
    const face = mixHex(C.rock, C.canopyDeep, 0.55)
    const faceHi = mixHex(face, C.rockHi, 0.25)
    const faceLo = mixHex(face, C.rockDeep, 0.28)
    const crack = mixHex(C.rockDeep, '#03100a', 0.3)
    c.fillStyle = face
    c.fillRect(0, 0, WALL_W, cv.height)
    // masonry: every 26x14 plate takes one of three tones off the hash, so the
    // face reads as laid rock, not a painted sheet (the flat-fill critique)
    for (let py = 0; py < cv.height; py += 14) {
        for (let px = 0; px < WALL_W; px += 26) {
            const hp = (((px * 7919 + py * 104729) >>> 0) % 997) / 997
            c.fillStyle = hp < 0.3 ? faceHi : (hp < 0.72 ? face : faceLo)
            c.fillRect(px, py, 26, 14)
        }
    }
    // panel seams: verticals every 26px, courses every 14px
    c.fillStyle = faceLo
    for (let x = 0; x < WALL_W; x += 26) c.fillRect(x, 0, 1, cv.height)
    for (let y = 6; y < cv.height; y += 14) c.fillRect(0, y, WALL_W, 1)
    // cracked plates and speckle, hashed
    for (let k = 0; k < 140; k++) {
        const h1v = (((k * 67867 + 5) >>> 0) % 997) / 997
        const h2v = (((k * 130071 + 9) >>> 0) % 997) / 997
        const x = Math.floor(h1v * WALL_W)
        const y = 2 + Math.floor(h2v * (cv.height - 4))
        if (k % 3 === 0) { c.fillStyle = crack; c.fillRect(x, y, 2, 1) }
        else { c.fillStyle = faceHi; c.fillRect(x, y, 1, 1) }
    }
    // moss at the top course — the face grows what the shelves wear
    c.fillStyle = C.moss
    for (let x = 3; x < WALL_W; x += 7) {
        if (h1(x * 3.7) > 0.55) c.fillRect(x, 0, 3, 2)
    }
    c.fillStyle = C.mossLit
    for (let x = 5; x < WALL_W; x += 13) {
        if (h1(x * 7.3) > 0.66) c.fillRect(x, 1, 2, 1)
    }
    wallTex = cv
    return wallTex
}

export function drawBackground (ctx, cam, tick, loop = 1) {
    // sky + far parallax live in screen space (caller draws before the camera
    // translate); returns nothing, just paints the window.
    const [skyT, skyM, skyL] = heatSky(loop)   // #2902: the sky reddens with the pass
    const tex = skyTexture(skyT, skyM, skyL)   // #5717: dithered tonal steps
    if (tex) ctx.drawImage(tex, 0, 0)
    else {
        const g = ctx.createLinearGradient(0, 0, 0, 196)
        g.addColorStop(0, skyT); g.addColorStop(0.55, skyM); g.addColorStop(1, skyL)
        ctx.fillStyle = g
        ctx.fillRect(0, 0, 384, 196)
    }
    // #5717 sparse night field: hashed stars + high wisps at 0.08 parallax
    // (slower than every canopy band), twinkling on the tick. Deterministic.
    const starHi = mixHex(skyL, '#cdeea8', 0.34)
    const starLo = mixHex(skyM, '#cdeea8', 0.20)
    const wispC = mixHex(skyM, '#cdeea8', 0.14)
    for (let i = 0; i < 26; i++) {
        const h1 = (((i * 7919) >>> 0) % 997) / 997
        const h2 = (((i * 104729) >>> 0) % 997) / 997
        let sx = (i * 61 + Math.floor(h1 * 29) - Math.floor(cam * 0.08)) % 384
        if (sx < 0) sx += 384
        const kind = (i * 37) % 12
        if (kind < 7) {
            ctx.fillStyle = (Math.floor(tick / 26) + i) % 4 === 0 ? starHi : starLo
            ctx.fillRect(sx, 4 + Math.floor(h2 * 58), 1, 1)
        } else if (kind < 9) {
            ctx.fillStyle = starLo
            ctx.fillRect(sx, 4 + Math.floor(h2 * 58), 2, 1)
        } else {
            const wy = 34 + Math.floor(h2 * 84)
            ctx.fillStyle = wispC
            ctx.fillRect(sx, wy, 3 + (i % 3), 1)
            ctx.fillStyle = starLo
            ctx.fillRect(sx + 1, wy + 1, 2, 1)
        }
    }
    // #7610 art pass (gap 3): the look page promises "one moon from the
    // top-left" but nothing drew it — rims and dapple carried the light with
    // no source in frame. A pale full moon, fixed in screen space (a
    // celestial body does not slide with the camera), one halo ring in the
    // sky tone and two maria dashes: the eye finally has where the light
    // comes from, and every lit rim below answers to it.
    const moonX = 108, moonY = 24
    ctx.fillStyle = mixHex(skyM, '#f2ffd8', 0.16)
    ctx.beginPath(); ctx.arc(moonX, moonY, 7, 0, 7); ctx.fill()
    const moonC = mixHex(skyL, '#f6ffe2', 0.62)
    ctx.fillStyle = moonC
    ctx.beginPath(); ctx.arc(moonX, moonY, 5, 0, 7); ctx.fill()
    ctx.fillStyle = mixHex(moonC, skyM, 0.30)
    ctx.fillRect(moonX - 2, moonY - 1, 2, 1)
    ctx.fillRect(moonX + 1, moonY + 2, 2, 1)
    // #13436: the culm course stands BEHIND the crown bands, filling the empty
    // upper-middle (y 56-124) the sky gradient owned — the cabinet's bamboo
    // wall reads through the one-in-eight gaps and above the far crown line,
    // at 0.35 parallax. The rock face course (#13436, below) owns 150-196.
    const ct = culmTexture()
    if (ct) {
        const co = -((cam * 0.35) % CULM_W)
        ctx.drawImage(ct, co, 0)
        ctx.drawImage(ct, co + CULM_W, 0)
    }
    // #5350 art pass: the midground was flat fills — a plain triangle pair and
    // one canopy rect. The original's stage-1 backdrop is a wall of jungle at
    // several depths, so: two parallax bands of crown silhouettes (a lit arc
    // with the dark arc offset +2,+2 over it leaves a top-left rim — the pixel
    // idiom for light catching foliage) plus hash dapple speckle on the rims
    // and the near canopy. Same speeds, same palette, deterministic hashes.
    // #7596 art pass: the crown wall was identical semicircles at near-uniform
    // radius in three greens a few percent apart — one flat wallpaper mass (the
    // sameness critique's top gap). Now every crown draws one of four
    // silhouettes off the hashes (round, fan palm, spiky, columnar), the far
    // band is hazed toward the sky's horizon tone so the bands separate by
    // VALUE, a hashed one-in-seven leaves sky gaps instead of a continuous arc
    // line, and the lit rims carry leaf notches so the wall reads as foliage at
    // native scale. Same parallax speeds, same palette family, deterministic.
    const band = (speed, base, rMin, rVar, step, sil, lit, haz, tex) => {
        const off = cam * speed
        // #6100 art pass: a deeper tone for the shade side of the crown wall —
        // without it the bands read as flat fills with a rim, not foliage.
        const deep = mixHex(sil, '#03100a', 0.5)
        // #7596: atmospheric perspective — the far band's greens lean toward
        // the horizon tone, the near band stays deep. #9839 art pass: the lean
        // was 0.38/0.30 and ate the band — the far crowns hazed to ~4% contrast
        // against the sky read as ghost blobs and their trunks as bare poles, so
        // the "wall of layered canopy" collapsed to flat tonal steps in play
        // view. The lean now separates the bands by VALUE (far still visibly
        // hazier than near) without erasing the foliage: 0.18/0.16.
        const silC = haz ? mixHex(sil, haz, 0.18) : sil
        const litC = haz ? mixHex(lit, haz, 0.16) : lit
        ctx.fillStyle = silC
        ctx.fillRect(0, base - 2, 384, 198 - base)
        // #12099 r3 art pass (gap 1): the fill course under a band's crown line
        // was a flat painted rect — the middle of the frame read as a dark void
        // between the far haze and the canopy. When `tex`, a hashed leaf-bite
        // stipple (the #12099 r2 notch idiom, 2x2 deep bites + one-in-five a
        // lit dash) scrolls with the band across [base+1, 174), so the shade
        // under the crowns reads as foliage depth instead of paint.
        if (tex) {
            const bite = mixHex(silC, '#03100a', 0.42)
            const dash = mixHex(silC, '#9fd48a', 0.10)
            for (let t = 0; t < 52; t++) {
                const g1 = (((t * 67867 + base * 131) >>> 0) % 997) / 997
                const g2 = (((t * 130071 + base * 197) >>> 0) % 997) / 997
                let tx = (Math.floor(g1 * 384) - Math.floor(off)) % 384
                if (tx < 0) tx += 384
                const ty = base + 1 + Math.floor(g2 * (174 - base))
                ctx.fillStyle = bite
                ctx.fillRect(tx, ty, 2, 2)
                if (t % 5 === 0) {
                    ctx.fillStyle = dash
                    ctx.fillRect(tx + 2, ty, 3, 1)
                }
            }
        }
        for (let i = Math.floor(off / step) - 1; i * step - off < 410; i++) {
            const h1 = (((i * 7919) >>> 0) % 997) / 997
            const h2 = (((i * 104729) >>> 0) % 997) / 997
            const h3 = (((i * 40503) >>> 0) % 997) / 997
            const h4 = (((i * 668265263) >>> 0) % 997) / 997
            // #7596: sky gaps — a crown in seven stands aside so the band
            // behind and the sky show through the wall.
            if (h3 < 0.14) continue
            const r = rMin + Math.floor(h1 * rVar)
            const x = i * step - off + Math.floor(h2 * 8)
            const y = base - 2 - r + Math.floor(h2 * 6)
            const kind = Math.floor(h4 * 4)
            if (kind === 1) {
                // fan palm: five fronds radiating from the crown base, the two
                // facing the light in the lit tone
                const ax = x, ay = base - 2
                for (let k = -2; k <= 2; k++) {
                    const an = -Math.PI / 2 + k * 0.38 + h2 * 0.3
                    const ex = ax + Math.cos(an) * r * 1.5
                    const ey = ay + Math.sin(an) * r * 1.5
                    ctx.fillStyle = (k <= -1 || k === 0) ? litC : silC
                    ctx.beginPath()
                    ctx.moveTo(ax, ay)
                    ctx.lineTo(ex - Math.sin(an) * 2, ey + Math.cos(an) * 2)
                    ctx.lineTo(ex + Math.sin(an) * 2, ey - Math.cos(an) * 2)
                    ctx.closePath(); ctx.fill()
                }
            } else if (kind === 2) {
                // spiky crown: three lobes at hashed offsets, lit top lobe only
                ctx.fillStyle = litC
                ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill()
                ctx.fillStyle = silC
                ctx.beginPath(); ctx.arc(x + 2, y + 2, r, 0, 7); ctx.fill()
                ctx.beginPath(); ctx.arc(x - Math.floor(r * 0.6), y + Math.floor(r * 0.4), Math.floor(r * 0.55), 0, 7); ctx.fill()
                ctx.beginPath(); ctx.arc(x + Math.floor(r * 0.6), y + Math.floor(r * 0.4), Math.floor(r * 0.55), 0, 7); ctx.fill()
            } else if (kind === 3) {
                // columnar crown: a bushy upright column with a cap and a lit
                // left edge — vertical structure against the round crowns
                const cw = Math.max(3, Math.floor(r * 0.7))
                const ch = Math.floor(r * 1.5)
                ctx.fillStyle = litC
                ctx.fillRect(x - Math.floor(cw / 2), base - 2 - ch, cw, ch)
                ctx.beginPath(); ctx.arc(x, base - 2 - ch, Math.floor(cw / 2), Math.PI, 0); ctx.fill()
                ctx.fillStyle = silC
                ctx.fillRect(x - Math.floor(cw / 2) + cw - 2, base - 2 - ch, 2, ch)
                ctx.fillStyle = deep
                ctx.fillRect(x - Math.floor(cw / 2), base - 2 - ch + Math.floor(ch * 0.4), cw, 1)
            } else {
                // round crown: the #5350 idiom — lit arc with the dark arc
                // offset +2,+2 over it leaves a top-left rim
                ctx.fillStyle = litC
                ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill()
                ctx.fillStyle = silC
                ctx.beginPath(); ctx.arc(x + 2, y + 2, r, 0, 7); ctx.fill()
            }
            // #7596: leaf notches on the lit rim — 2px bites in the deep tone (#12099 r2: 1px sampled away at phone scale),
            // hash-placed on the drawn silhouette (round/spiky rim, columnar
            // left edge); the fan palm's frond edges are already thin
            if (kind !== 1) {
                for (let n = 0; n < 2; n++) {
                    const hn = (((i * 31337 + n * 7717) >>> 0) % 997) / 997
                    ctx.fillStyle = deep
                    if (kind === 3) {
                        const cw2 = Math.max(3, Math.floor(r * 0.7))
                        ctx.fillRect(x - Math.floor(cw2 / 2), base - 2 - Math.floor(r * 1.5) + Math.floor(hn * r * 1.5), 2, 2)
                    } else {
                        ctx.fillRect(x - r + Math.floor(hn * r * 1.6), y - r + Math.floor(hn * r * 0.9), 2, 2)
                    }
                }
            }
            // #7610 gap 3: dapple reads as moonlight only on one axis — the
            // lit dash rides the top-left rim and its shade twin lands on the
            // bottom-right rim, so every dappled crown shows its light side.
            // #12099 round 2: the foliage marks were 1px bites and 2x1 dashes —
            // at phone scale (canvas nearest-upscaled ~1.4x) they sampled away and
            // the crown wall read as smooth arch blobs. The bites are now 2x2 and
            // the lit rim dash 3x1 at one-in-three, so the wall keeps its foliage
            // texture at 390x844 / 844x390 as well as at desktop play scale.
            if (kind !== 1 && kind !== 3 && ((i * 48271) >>> 0) % 3 === 0) {
                ctx.fillStyle = C.dapLit
                ctx.fillRect(x - Math.floor(r * 0.8), y - Math.floor(r * 0.4), 3, 1)
                ctx.fillRect(x - Math.floor(r * 0.4), y - Math.floor(r * 0.8), 3, 1)
                ctx.fillStyle = deep
                ctx.fillRect(x + Math.floor(r * 0.4), y + Math.floor(r * 0.6), 2, 1)
            }
            // #6100: depth inside the crown wall — a hashed trunk-and-stub-branch
            // silhouette in the deep tone (round crowns and palms only; the
            // columnar crown is its own trunk), plus shade dappling opposite the
            // lit rim, so the band reads as jungle with gaps not a flat mass.
            if (kind !== 3 && ((i * 15485863) >>> 0) % 3 === 0) {
                ctx.fillStyle = deep
                const bh = r + 3 + Math.floor(h1 * 7)
                const bx2 = x + (h2 > 0.5 ? 2 : -3)
                ctx.fillRect(bx2, base - 2 - bh, 2, bh)
                ctx.fillRect(bx2 + (h2 > 0.5 ? -2 : 2), base - 2 - bh + 3, 2, 1)
            }
            if ((kind === 0 || kind === 2) && ((i * 69069) >>> 0) % 3 === 0) {
                ctx.fillStyle = deep
                ctx.fillRect(x + Math.floor(r * 0.5), y + Math.floor(r * 0.5), 2, 1)
            }
        }
    }
    // #9839 art pass: the far crowns ran r 10-22 hazed to ghosts — a 10px
    // silhouette at 4% contrast is not a crown. The band now starts at 13 with
    // a 15px variance so its crowns read as foliage at native scale; the near
    // band (base 168, unhazed) keeps the depth order.
    // 2026-12-24 art pass (#10742 rung 7, gap #1): the wall sat in the bottom
    // fifth — far base 150 / mid 168 left native y 80-150, the middle of the
    // frame, an empty sky gradient, and the far mass hazed toward the horizon
    // tone landed within a few percent of the sky behind it, so the whole
    // mid-frame read as one flat green field. The bands now own the middle of
    // the frame (far base 126, mid 150) with bigger, denser crowns, and the
    // far haze leans to a tone DARKER than the horizon instead of toward it:
    // the far mass silhouettes against the sky and the value stack
    // sky → far mass → mid mass → canopy separates by value at a glance.
    // Same parallax speeds, same palette family, same four silhouettes, same
    // hashes: deterministic, art-only.
    // #11855: the far haze target deepens with the revalue — the far mass
    // leans darker than before, widening the far→mid step to a perceptible one.
    band(0.22, 126, 16, 18, 24, C.mtnFar, C.mtnNear, '#04120a')
    // #12099 r3: the mid crowns run bigger and denser (step 20 -> 16, r 13-27)
    // so the row closes into a scalloped foliage line instead of loose blobs
    // over flat fill, and `tex` stipples the shade course beneath it.
    band(0.45, 150, 13, 14, 16, C.mtnNear, C.canopy, 0, 1)
    // canopy band with lit bumps; a few fireflies twinkle (cosmetic)
    ctx.fillStyle = C.canopy
    ctx.fillRect(0, 176, 384, 20)
    ctx.fillStyle = C.canopyLit
    const m3 = -(cam * 0.7) % 48
    for (let bx = m3 - 48; bx < 384 + 48; bx += 48) {
        ctx.beginPath(); ctx.arc(bx + 12, 178, 10, Math.PI, 0); ctx.fill()
        ctx.beginPath(); ctx.arc(bx + 32, 180, 7, Math.PI, 0); ctx.fill()
        // #7610 gap 3: one moon, one shadow — the right flank of each bump
        // falls back to the canopy mid-tone and its cast dash lands down-right
        // in the deep tone, so the bumps read as lit from the top-left.
        ctx.fillStyle = C.canopy
        ctx.fillRect(bx + 15, 169, 7, 9)
        ctx.fillRect(bx + 35, 174, 4, 6)
        ctx.fillStyle = C.canopyDeep
        ctx.fillRect(bx + 17, 180, 4, 1)
        ctx.fillRect(bx + 37, 182, 3, 1)
    }
    // #6100: stems standing in the near canopy — dark columns with a lit left
    // edge and one stub branch, so the bottom band reads as trunks in foliage
    // instead of a solid wall. Same 0.7 parallax as the canopy it stands in.
    const m4 = -(cam * 0.7) % 96
    for (let tx = m4 - 96; tx < 384 + 96; tx += 96) {
        const h = ((((tx + 4091) * 7919) >>> 5) % 4)
        const th = 14 + h * 3
        ctx.fillStyle = C.canopyDeep
        ctx.fillRect(tx + 20, 196 - th, 3, th)
        ctx.fillStyle = C.canopyLit
        ctx.fillRect(tx + 20, 196 - th, 1, th)
        ctx.fillRect(tx + 23, 199 - th, 4, 1)
    }
    // #7610 gap 3: the canopy dapple was hash scatter — 1px dots with no
    // direction, reading as sensor noise. Moonlight through the canopy falls
    // on one axis (top-left source): each patch is now a two-step streak
    // lying along it, fading into its shade dash down-right, so the band
    // reads as light through leaf gaps.
    for (let i = Math.floor((cam * 0.7) / 6) - 1; i * 6 - cam * 0.7 < 390; i++) {
        if (((i * 31337) >>> 0) % 5 !== 0) continue
        const dx = i * 6 - cam * 0.7
        const dy = 179 + (((i * 7919) >>> 0) % 11)
        ctx.fillStyle = C.dapLit
        ctx.fillRect(dx, dy, 2, 1)
        ctx.fillRect(dx + 2, dy + 1, 2, 1)
        ctx.fillStyle = C.canopyDeep
        ctx.fillRect(dx + 4, dy + 2, 2, 1)
    }
    for (let i = 0; i < 5; i++) {
        const fx = ((i * 97 + Math.floor(tick / 3) * 3) % 420) - 18
        const fy = 60 + ((i * 53) % 90) + Math.sin((tick + i * 40) / 22) * 6
        ctx.fillStyle = (Math.floor(tick / 20) + i) % 3 === 0 ? '#cdeea8' : '#6d8f4e'
        ctx.fillRect(fx, fy, 1, 1)
    }
    // #13436: the rock face course at 1.0 parallax — world-aligned (screen x =
    // world x - cam), from y 150 to the sand, behind the fight line, so the
    // shelves seat IN a mass instead of hanging as bars in void. A shadow band
    // under each of the sim's own JL_SHELVES reads the ledge protruding from
    // the face it sits on. Art-only: zero gs.r, the hash never sees a pixel.
    const wt = wallTexture()
    if (wt) {
        const wo = -((cam % WALL_W) + WALL_W) % WALL_W
        for (let x = wo; x < 384; x += WALL_W) ctx.drawImage(wt, x, WALL_TOP)
        // the seated read: a shadow band under each ledge's underside (the
        // cabinet's protruding shelves cast exactly that), the face continuing
        // below it — no column, the ledge protrudes from the mass it sits on
        ctx.fillStyle = mixHex(C.rockDeep, '#03100a', 0.3)
        for (const sh of JL_SHELVES) {
            const sx = sh.x - cam
            if (sx + sh.w < -4 || sx > 388) continue
            ctx.fillRect(sx + 1, sh.y + 6, sh.w - 2, 3)
        }
    }
}

// foreground framing: the giant corner fronds that made Contra's stage 1 read
// as jungle from the first frame. Screen space, drawn last (after entities).
export function drawFringe (ctx, cam) {
    const sway = Math.sin(cam / 57) * 2
    const frond = (x, y, s, flip) => {
        ctx.save(); ctx.translate(x, y); ctx.scale(flip ? -s : s, s)
        ctx.fillStyle = C.leafDark
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(28, 6, 52, 34); ctx.quadraticCurveTo(26, 24, 0, 14); ctx.closePath(); ctx.fill()
        ctx.fillStyle = C.leaf
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(24, 2, 44, 26); ctx.quadraticCurveTo(22, 18, 0, 10); ctx.closePath(); ctx.fill()
        ctx.fillStyle = C.leafLit
        // #7610 gap 3: the lit corner followed the sprite mirror, so the
        // right-hand fronds caught light from the top-right — a second moon.
        // The lit dash now sits on the screen-left top edge either way.
        ctx.fillRect(flip ? 18 : 0, flip ? 1 : 0, 10, 3)
        ctx.restore()
    }
    frond(-4, 6 + sway, 1.5, false)
    frond(388, 10 - sway, 1.5, true)
    frond(-6, 40 - sway, 1.1, false)
    frond(390, 44 + sway, 1.1, true)
}

// jungle floor + trunk pillars, world space (camera translate applied).
// The world floor is a shoreline (the commission's "water at the bottom
// edge"): walkable sand at 196, a foaming lip, then the sea to the screen
// bottom. tick animates the ripple crests and the foam; deterministic — the
// art reads the sim tick, never Math.random.
export function drawGround (ctx, cam, tick) {
    const x0 = cam - 8, x1 = cam + 392
    // sand beach the hero walks on
    ctx.fillStyle = C.sand
    ctx.fillRect(x0, 196, x1 - x0, 12)
    // #6100: wet-sand step where the sea laps — a darker band under the foam
    // lip so the sand/sea boundary reads as waterline, not a hard cut.
    ctx.fillStyle = C.sandDark
    ctx.fillRect(x0, 203, x1 - x0, 5)
    ctx.fillStyle = C.grass
    ctx.fillRect(x0, 194, x1 - x0, 3)
    // #6100: grass line as clustered three-blade tufts (two-tone), hash-placed
    // so the row never aliases into an even line of lone specks like the old
    // 1px dashes did.
    for (let gx = Math.floor(x0 / 8) * 8; gx < x1; gx += 8) {
        const h = ((gx * 7919) >>> 5) % 4
        if (h === 0) {
            ctx.fillStyle = C.grass
            ctx.fillRect(gx, 190, 1, 4); ctx.fillRect(gx + 2, 191, 1, 3); ctx.fillRect(gx + 4, 192, 1, 2)
            ctx.fillStyle = C.grassLit
            ctx.fillRect(gx, 189, 1, 2); ctx.fillRect(gx + 2, 190, 1, 2)
        } else if (h === 1) {
            ctx.fillStyle = C.grassLit
            ctx.fillRect(gx + 1, 191, 1, 3)
        }
    }
    // pebbles and shell flecks scattered through the dry sand
    ctx.fillStyle = C.sandDark
    for (let gx = Math.floor(x0 / 10) * 10; gx < x1; gx += 10) {
        const h = ((gx * 104729) >>> 7) % 6
        if (h < 2) ctx.fillRect(gx + h * 3, 198 + ((gx >> 4) % 4), 2, 1)
    }
    ctx.fillStyle = C.sandDark
    for (let gx = Math.floor(x0 / 12) * 12; gx < x1; gx += 12) {
        if (((gx * 48271) >>> 4) % 2 === 0) ctx.fillRect(gx + ((gx >> 5) % 7), 199 + ((gx >> 3) % 3) * 3, 3, 2)
    }
    // the sea (#7610 gap 2): three depth bands — a shallow lit shelf under the
    // lip, mid water, a deep dark band at the screen bottom — so the surface
    // carries a value gradient instead of one flat blue stripe. Crests are
    // broken arcs (a raised pixel at each end) drifting at per-band speeds:
    // the near band moves fastest, the deep band crawls. Deterministic — hash
    // of gx plus the tick, never Math.random.
    ctx.fillStyle = C.water
    ctx.fillRect(x0, 208, x1 - x0, 16)
    ctx.fillStyle = C.waterDeep
    ctx.fillRect(x0, 219, x1 - x0, 5)
    // shallow shelf: broken light dashes just under the lip
    ctx.fillStyle = C.waterLit
    for (let gx = Math.floor(x0 / 9) * 9; gx < x1; gx += 9) {
        if (((gx * 1597334677) >>> 5) % 4 !== 0) ctx.fillRect(gx - ((tick >> 2) % 9), 209 + ((gx >> 3) % 2), 4, 1)
    }
    // mid-band crests: arcs drifting left, one every 12px with hashed gaps
    ctx.fillStyle = C.waterLit
    for (let gx = Math.floor(x0 / 12) * 12; gx < x1; gx += 12) {
        if (((gx * 40503) >>> 6) % 5 === 0) continue
        const cx = gx - ((tick >> 1) % 12)
        const cy = 212 + ((gx >> 4) % 3)
        ctx.fillRect(cx, cy, 5, 1)
        ctx.fillRect(cx, cy - 1, 1, 1)
        ctx.fillRect(cx + 4, cy - 1, 1, 1)
    }
    // troughs: dark dashes riding under the crests at the same drift
    ctx.fillStyle = C.waterDeep
    for (let gx = Math.floor(x0 / 16) * 16; gx < x1; gx += 16) {
        ctx.fillRect(gx - ((tick >> 1) % 16), 215 + ((gx >> 3) % 2), 6, 1)
    }
    // deep band: slow crawls at half the mid-band speed
    ctx.fillStyle = C.water
    for (let gx = Math.floor(x0 / 20) * 20; gx < x1; gx += 20) {
        ctx.fillRect(gx - ((tick >> 3) % 20), 221 + ((gx >> 4) % 2), 7, 1)
    }
    // foam lip: a traveling wash, not a uniform pulse — the row's y follows a
    // wave that moves along the shore, dash lengths hash-varied, and every
    // few clusters a spray fleck detaches into the water below.
    ctx.fillStyle = C.foam
    for (let gx = Math.floor(x0 / 6) * 6; gx < x1; gx += 6) {
        const h = ((gx * 2654435761) >>> 6) % 5
        if (h === 4) continue
        const w = Math.round(Math.sin((gx >> 2) / 2.5 - tick / 8))
        ctx.fillRect(gx, 206 + w, 2 + (h % 3), 2)
        if (h === 0) ctx.fillRect(gx + 2, 209 + w, 2, 1)
    }
    // swash: a thin film of water left climbing the wet sand, same wave phase
    ctx.fillStyle = C.waterLit
    for (let gx = Math.floor(x0 / 10) * 10; gx < x1; gx += 10) {
        if (((gx * 69069) >>> 7) % 4 !== 0) continue
        const w = Math.round(Math.sin((gx >> 2) / 2.5 - tick / 8))
        ctx.fillRect(gx + 1, 203 + w, 3, 1)
    }
    // trunk pillars every ~180 world px, behind entities
    for (let tx = Math.floor(x0 / 180) * 180; tx < x1; tx += 180) {
        const s = (tx * 7919) >>> 1
        if (s % 2) continue
        // #12992: no trunk grows out of the span — a pillar whose bark band
        // (tx+60 .. tx+74) overlaps the gorge plus the anchor-plate margin is
        // skipped; the canopy bands behind still fill the space.
        if (tx + 74 > BRIDGE.x0 - 10 && tx + 60 < BRIDGE.x1 + 10) continue
        // #7610 art pass: the pillar was a flat plank — one lit edge and a few
        // sparse dashes under two shelf-flat crown blobs. Now it is bark: a
        // lit left face, a dark right edge, three grain streaks with hashed
        // breaks, two knots, and stepped buttress roots flaring into the sand.
        ctx.fillStyle = C.trunk
        ctx.fillRect(tx + 60, 60, 14, 136)
        ctx.fillStyle = C.trunkLit
        ctx.fillRect(tx + 60, 60, 3, 136)
        ctx.fillStyle = C.trunkDark
        ctx.fillRect(tx + 72, 60, 2, 136)
        // grain streaks: 1px dark runs with hashed gaps down the inner faces,
        // so the column reads as bark at native scale, not a plank
        ctx.fillStyle = C.trunkDark
        for (let g = 0; g < 3; g++) {
            const bx = tx + 64 + g * 3
            for (let by = 64; by < 190; by += 4) {
                const h = (((by + tx + g * 37) * 48271) >>> 6) % 4
                if (h !== 0) ctx.fillRect(bx, by, 1, 3)
            }
        }
        // knots: a dark stub with a lit top rim, hashed down the column
        for (let k = 0; k < 2; k++) {
            const ky = 78 + ((((tx >> 3) + k * 53) * 7919) >>> 4) % 88
            const kx = tx + 63 + (((tx >> 2) + k * 29) >>> 3) % 6
            ctx.fillStyle = C.trunkDark
            ctx.fillRect(kx, ky, 3, 4)
            ctx.fillStyle = C.trunkLit
            ctx.fillRect(kx, ky, 3, 1)
        }
        // buttress roots: stepped wedges flaring left and right into the sand,
        // lit on their left faces so the flare catches the same moonlight as
        // the column edge — the pillar stands ON the beach, not over it
        ctx.fillStyle = C.trunk
        ctx.fillRect(tx + 54, 186, 26, 6)
        ctx.fillRect(tx + 50, 190, 8, 4)
        ctx.fillRect(tx + 46, 193, 6, 3)
        ctx.fillRect(tx + 76, 190, 8, 4)
        ctx.fillRect(tx + 82, 193, 6, 3)
        ctx.fillStyle = C.trunkLit
        ctx.fillRect(tx + 54, 186, 3, 6)
        ctx.fillRect(tx + 50, 190, 2, 4)
        ctx.fillRect(tx + 46, 193, 2, 3)
        ctx.fillStyle = C.sandDark
        ctx.fillRect(tx + 44, 196, 46, 2)
        // #7610 gap 3: cast shadow — the moon is top-left, so the pillar's
        // shadow lies to its right on the sand, tapering in steps.
        ctx.fillRect(tx + 90, 196, 7, 2)
        ctx.fillRect(tx + 99, 197, 5, 1)
        ctx.fillRect(tx + 106, 197, 4, 1)
        // crown: a scalloped foliage cluster on a trunk stub — the #7596
        // crown-wall idiom at pillar scale, and this pass it is one for real:
        // overlapping dome lobes in two depth rows (the near-canopy bump
        // shape), each lit dome answered by its body dome offset +2,+2 so the
        // moon catches the top-left rim, deep-tone leaf notches biting the
        // front rim and dapple on the lit side. Hashed ±1px lobe sizes so no
        // two pillars scallop alike. (The old crowns were two plain rects —
        // shelves, not foliage; the scallop comment was ahead of the code.)
        ctx.fillStyle = C.trunk
        ctx.fillRect(tx + 62, 50, 10, 12)
        const jr = (n) => (s >> n) & 1
        // back row first so the front row occludes it — depth inside the cluster
        const back = [[54, 46, 6], [67, 45, 7], [79, 46, 6]]
        const front = [[48, 52, 7], [61, 52, 9], [74, 52, 9], [86, 52, 7]]
        for (const [lx, ly, lr0] of back) {
            const lr = lr0 + jr(3)
            ctx.fillStyle = C.canopyLit
            ctx.beginPath(); ctx.arc(tx + lx, ly, lr, Math.PI, 0); ctx.fill()
            ctx.fillStyle = C.canopy
            ctx.beginPath(); ctx.arc(tx + lx + 2, ly + 2, lr, Math.PI, 0); ctx.fill()
        }
        for (const [lx, ly, lr0] of front) {
            const lr = lr0 + jr(5)
            ctx.fillStyle = C.canopyLit
            ctx.beginPath(); ctx.arc(tx + lx, ly, lr, Math.PI, 0); ctx.fill()
            ctx.fillStyle = C.canopy
            ctx.beginPath(); ctx.arc(tx + lx + 2, ly + 2, lr, Math.PI, 0); ctx.fill()
        }
        // leaf notches: 1px deep bites up from the front rim, hash-placed
        ctx.fillStyle = C.canopyDeep
        for (let nx = 44; nx < 92; nx += 4) {
            if ((((nx + tx) * 48271) >>> 6) % 4 === 0) ctx.fillRect(tx + nx, 50, 1, 2)
        }
        // dapple on the lit top-left rim of the two big front lobes
        ctx.fillStyle = C.dapLit
        ctx.fillRect(tx + 55, 46, 2, 1)
        ctx.fillRect(tx + 68, 46, 2, 1)
        // hanging vines from the crown rim, leaning a pixel on the tick; the
        // leaf notches alternate sides so the strand reads as a vine, not a line
        ctx.fillStyle = C.leafDark
        const sway = [0, 1, 0, -1][(((tick >> 4) + (tx >> 7)) % 4 + 4) % 4]
        for (let v = 0; v < 3; v++) {
            const vx = tx + [50, 68, 84][v] + (((tx >> 1) + v * 41) >>> 3) % 5
            const vy = 52 + (v % 2)
            const vl = 12 + ((((tx >> 2) + v * 67) * 7919) >>> 5) % 18
            for (let vv = 0; vv < vl; vv++) {
                const lean = vv > vl - 4 ? sway : 0
                ctx.fillRect(vx + lean, vy + vv, 1, 1)
                if (vv % 5 === 2) {
                    ctx.fillStyle = C.leaf
                    ctx.fillRect(vx + lean + (vv % 10 === 2 ? -2 : 1), vy + vv, 2, 1)
                    ctx.fillStyle = C.leafDark
                }
            }
        }
    }
}

// #12992 THE BRIDGE — the cabinet's crossing section. The gorge is cut over
// drawGround's beach bands: a dark chasm between two rock banks with the
// river at its bottom — the water that drowns a falling seat (sim law). Four
// steel sections span it; once the fuse is lit, the section due next flashes
// its red lamp through its 30-tick telegraph, and a blown section leaves a
// hole — chasm showing through, torn stubs at the break edges. Everything
// here is tick arithmetic off gs.bridge (the same law the sim side runs):
// zero randomness, zero gs.r, and the lamp never lies about the chain.
export function drawBridge (ctx, cam, tick, gs) {
    const x0 = BRIDGE.x0, x1 = BRIDGE.x1, n = BRIDGE.n, w = BRIDGE.w
    if (x1 < cam - 8 || x0 > cam + 392) return   // offscreen: the beach stays whole
    const br = gs.bridge
    const BOT = 224                               // the canvas bottom (H)
    // --- the gorge cut, over the sand/sea/grass bands
    // The fill starts a pixel above the grass-tuft band (tufts reach y 189),
    // so tufts that would hang over the span are painted out and the grass
    // line ends clean at the bank edges.
    ctx.fillStyle = C.rockDeep
    ctx.fillRect(x0, 188, x1 - x0, BOT - 188)
    // mid-chasm step: a lighter band between the walls and the river so the
    // interior is not one void
    ctx.fillStyle = C.rockLo
    ctx.fillRect(x0 + 4, 200, x1 - x0 - 8, 14)
    // strata on the inner walls — hashed 1px runs, the rock reads geology
    ctx.fillStyle = C.rock
    for (let sy = 192; sy < 212; sy += 5) {
        const seg = ((sy * 7919) >>> 4) % 3
        ctx.fillRect(x0 + 1, sy, 2 + seg, 1)
        ctx.fillRect(x1 - 3 - seg, sy + 2, 2 + seg, 1)
    }
    // the bank walls: vertical faces with hashed-jagged inner edges (the
    // left face is the shaded side — light comes from the left, the trunk
    // law — the right face carries the lit rock)
    for (let sy = 188; sy < BOT; sy++) {
        const j1 = ((sy * 7919) >>> 5) % 2
        const j2 = ((sy * 104729) >>> 6) % 2
        ctx.fillStyle = C.rockLo
        ctx.fillRect(x0, sy, 3 + j1, 1)
        ctx.fillStyle = C.rock
        ctx.fillRect(x1 - 3 - j2, sy, 3 + j2, 1)
    }
    // lit rims where the walls meet the sky line
    ctx.fillStyle = C.rockHi
    ctx.fillRect(x0, 188, 4, 1)
    ctx.fillRect(x1 - 4, 188, 4, 1)
    // the river at the bottom — the drown water: deep band, slow glints,
    // a foam2 sparkle line at its surface
    ctx.fillStyle = C.waterDeep
    ctx.fillRect(x0 + 4, 214, x1 - x0 - 8, BOT - 214)
    ctx.fillStyle = C.water
    for (let gx = x0 + 6; gx < x1 - 10; gx += 10) {
        ctx.fillRect(gx - ((tick >> 2) % 10), 216 + ((gx >> 3) % 3), 5, 1)
    }
    ctx.fillStyle = C.foam2
    for (let gx = x0 + 8; gx < x1 - 8; gx += 16) {
        if (((gx * 2654435761) >>> 6) % 4 === 0) ctx.fillRect(gx - ((tick >> 2) % 16), 214, 3, 1)
    }
    // anchor plates: steel thresholds flush with the deck, one per bank
    ctx.fillStyle = C.steelLo
    ctx.fillRect(x0 - 5, 196, 5, 4)
    ctx.fillRect(x1, 196, 5, 4)
    ctx.fillStyle = C.steelLit
    ctx.fillRect(x0 - 5, 196, 5, 1)
    ctx.fillRect(x1, 196, 5, 1)
    ctx.fillStyle = C.rust
    ctx.fillRect(x0 - 4, 198, 1, 1)
    ctx.fillRect(x1 + 3, 198, 1, 1)
    // --- the span: four sections, near to far
    for (let i = 0; i < n; i++) {
        const sx = x0 + i * w
        if (br.dead[i]) continue                   // the hole: chasm shows through
        // deck: lit top line, steel body, dark under-edge
        ctx.fillStyle = C.steelLit
        ctx.fillRect(sx, 196, w, 1)
        ctx.fillStyle = C.steel
        ctx.fillRect(sx, 197, w, 4)
        ctx.fillStyle = C.steelLo
        ctx.fillRect(sx, 201, w, 1)
        // plank seams every 6px, rust flecks hashed in (zero rng)
        ctx.fillStyle = C.steelLo
        for (let px = sx + 5; px < sx + w - 1; px += 6) ctx.fillRect(px, 197, 1, 4)
        ctx.fillStyle = C.rust
        for (let px = sx + 3; px < sx + w - 2; px += 9) {
            if (((px * 48271) >>> 4) % 3 === 0) ctx.fillRect(px, 198 + ((px >> 3) % 2), 2, 1)
        }
        // section boundary: bolt line through deck and truss
        ctx.fillStyle = C.steelLo
        ctx.fillRect(sx, 196, 1, 6)
        ctx.fillRect(sx, 202, 1, 8)
        // truss under the deck: two rails and an X brace per section
        ctx.fillStyle = C.steelLo
        ctx.fillRect(sx, 203, w, 1)
        ctx.fillRect(sx, 209, w, 1)
        for (let d = 0; d < w; d++) {
            const k = Math.floor(d / 6)
            ctx.fillRect(sx + d, 203 + k, 1, 1)
            ctx.fillRect(sx + d, 209 - k, 1, 1)
        }
        // the telegraph lamp: this section is due next — it flashes red
        // (8-on/8-off), and goes solid for the last 10 ticks before the blast
        if (br.t0 >= 0) {
            const blowT = br.t0 + CFG.bridgeFuse + i * CFG.bridgeCadence
            if (tick >= blowT - CFG.bridgeTele) {
                const teleStart = blowT - CFG.bridgeTele
                const on = blowT - tick <= 10 || ((tick - teleStart) % 16) < 8
                const cx = sx + (w >> 1)
                ctx.fillStyle = C.coreDark
                ctx.fillRect(cx - 2, 191, 5, 5)
                if (on) {
                    ctx.fillStyle = C.coreRed
                    ctx.fillRect(cx - 1, 192, 3, 3)
                    ctx.fillStyle = C.flameHot
                    ctx.fillRect(cx - 1, 192, 1, 1)
                }
            }
        }
    }
    // --- torn stubs at the break edges: a dead section leaves jagged plate
    // stubs on each living neighbor, and one bent rebar hanging over the void
    for (let i = 0; i < n; i++) {
        if (!br.dead[i]) continue
        const sx = x0 + i * w
        if (i > 0 && !br.dead[i - 1]) {
            ctx.fillStyle = C.steel
            ctx.fillRect(sx - 4, 196, 2, 1)
            ctx.fillStyle = C.steelLo
            ctx.fillRect(sx - 3, 197, 3, 2)
            ctx.fillRect(sx - 2, 200, 2, 1)
            ctx.fillRect(sx - 1, 202, 1, 4)
        }
        if (i < n - 1 && !br.dead[i + 1]) {
            const ex = sx + w
            ctx.fillStyle = C.steel
            ctx.fillRect(ex + 2, 196, 2, 1)
            ctx.fillStyle = C.steelLo
            ctx.fillRect(ex, 197, 3, 2)
            ctx.fillRect(ex, 200, 2, 1)
            ctx.fillRect(ex + 1, 202, 1, 5)
        }
    }
}

export function drawPlatform (ctx, pl) {
    // #7610 art pass: the walkway was a flat slab — grass lip over two dirt
    // bands over two bare ropes. Now the deck is planked (lit top line, dark
    // seams, grain flecks, dark under-edge), the struts get foot plates and a
    // mid brace, and a vine creeps off each underside corner.
    ctx.fillStyle = C.dirtDark
    ctx.fillRect(pl.x, pl.y + 2, pl.w, 8)
    ctx.fillStyle = C.dirt
    ctx.fillRect(pl.x, pl.y + 1, pl.w, 4)
    ctx.fillStyle = C.dirtLit
    ctx.fillRect(pl.x, pl.y + 1, pl.w, 1)
    ctx.fillStyle = C.dirtDark
    for (let sx = pl.x + 6; sx < pl.x + pl.w - 2; sx += 10) ctx.fillRect(sx, pl.y + 2, 1, 7)
    for (let sx = pl.x + 3; sx < pl.x + pl.w - 3; sx += 7) {
        if (((sx * 31) >>> 3) % 3 === 0) ctx.fillRect(sx, pl.y + 5 + ((sx >> 2) % 3), 2, 1)
    }
    ctx.fillStyle = C.trunkDark
    ctx.fillRect(pl.x, pl.y + 10, pl.w, 1)
    ctx.fillStyle = C.grass
    ctx.fillRect(pl.x, pl.y - 1, pl.w, 3)
    ctx.fillStyle = C.grassLit
    for (let gx = pl.x + 2; gx < pl.x + pl.w - 2; gx += 7) {
        if (((gx * 31) >>> 2) % 2 === 0) ctx.fillRect(gx, pl.y - 2, 2, 1)
    }
    // rope struts anchoring the walkway: grain dash, foot plate, mid brace
    ctx.fillStyle = '#5a4a2e'
    ctx.fillRect(pl.x + 4, pl.y + 9, 2, 196 - pl.y - 8)
    ctx.fillRect(pl.x + pl.w - 6, pl.y + 9, 2, 196 - pl.y - 8)
    ctx.fillStyle = C.dirtDark
    ctx.fillRect(pl.x + 3, 194, 4, 2)
    ctx.fillRect(pl.x + pl.w - 7, 194, 4, 2)
    if (pl.w >= 40) {
        ctx.fillStyle = '#5a4a2e'
        ctx.fillRect(pl.x + 6, pl.y + 14, pl.w - 12, 1)
    }
    // vines creeping off the underside corners
    ctx.fillStyle = C.leafDark
    for (let v = 0; v < 2; v++) {
        const vx = v ? pl.x + pl.w - 4 : pl.x + 3
        const vl = 8 + (((pl.x >> 1) + v * 31) >>> 3) % 10
        for (let vv = 0; vv < vl; vv++) {
            ctx.fillRect(vx, pl.y + 11 + vv, 1, 1)
            if (vv % 4 === 2) {
                ctx.fillStyle = C.leaf
                ctx.fillRect(vx + (v ? -2 : 1), pl.y + 11 + vv, 2, 1)
                ctx.fillStyle = C.leafDark
            }
        }
    }
}

// --- hero: white tank, blue pants, red bandana; run/jump frames, 8-way arm.
// S4 blue seat: the same body, arcade P2 palette (blue bandana, cold tank,
// navy pants) — the palette swap IS the original's co-op language. ---
export function drawPlayer (ctx, p, tick, blue = false, solid = false, rappel = false) {
    // #2837: `solid` suppresses the respawn flicker for the arrival rappel —
    // a soldier on the rope must be seen coming, not blinking in and out.
    if (!solid && p.inv > 0 && Math.floor(tick / 4) % 2 === 0) return // respawn flicker
    const band = blue ? '#2b6fd4' : C.band
    const tank = blue ? '#a8cfe0' : C.tank
    const pants = blue ? '#16265c' : C.pants
    // #6681 sprite-fidelity kit: the cabinet's heroes are not flat fills — a
    // hard dark outline lifts the sprite off the night jungle, a moonlit top
    // edge and a shaded belly/limb tone give the body its two-tone read
    // (ART bar: texture, not flat fills). Same palette family, one step down.
    const tankLo = blue ? '#7fa4b8' : '#c2bca8'
    const bandLo = blue ? '#1d4f9e' : '#a8271d'
    ctx.save(); ctx.translate(Math.round(p.x), Math.round(p.y))
    const f = p.onGround ? Math.floor(p.walk / 4) % 4 : 9
    // #3035 THE SOMERSAULT (ART bar 2 — falls animate): the cabinet turns the
    // hero a full revolution through a jump. Legs, torso, head and bandana all
    // ride the turn, pivoting at the body centre, flipped by facing; the tuck
    // pose IS the somersault shape. The GUN ARM is deliberately outside the
    // rotation — the drawn sprite must keep matching the live 8-way aim (the
    // harness reads the arm as the aim state, and mid-jump aimed fire is
    // Contra's signature). Vine riders and the rappel never tumble: the caller
    // passes the pose flag and seatStep zeroes the clock on a catch.
    const som = !p.onGround && !rappel && p.rollT > 0
    const somA = som ? Math.min(1, p.rollT / SOMERSAULT_TICKS) * Math.PI * 2 * (p.face < 0 ? -1 : 1) : 0
    // #3038 THE DUCK — the cabinet's ground profiles, drawn at the same heights
    // the hit box lives at: kneel tops out at 17px over the deck, prone at 8.
    // Aim is pinned level by the sim while low, so the arm rides the profile
    // line and the gun marks sit exactly where fire() spawns the round (11/6).
    if (p.posture > 0 && p.onGround && !rappel) {
        ctx.save(); ctx.scale(p.face, 1)
        const mark = (wx, wy) => {
            if (p.weapon === 'spread') { ctx.fillStyle = C.gunMetal; ctx.fillRect(wx - 2, wy - 2, 4, 4) }
            else if (p.weapon === 'machine') { ctx.fillStyle = '#5a6672'; ctx.fillRect(wx - 2, wy - 2, 6, 3) }
            else if (p.weapon === 'fire') { ctx.fillStyle = C.flame; ctx.fillRect(wx - 2, wy - 2, 4, 4); ctx.fillStyle = C.flameHot; ctx.fillRect(wx - 1, wy - 1, 2, 2) }
            else if (p.weapon === 'laser') { ctx.fillStyle = C.laser; ctx.fillRect(wx - 1, wy - 1, 3, 3) }
        }
        if (p.posture === 1) {
            // KNEEL — trailing knee and boot on the deck, forward foot planted,
            // the whole body sunk into a 17px profile.
            ctx.fillStyle = pants
            ctx.fillRect(-8, -4, 6, 4); ctx.fillRect(1, -8, 4, 8)
            ctx.fillStyle = C.boots
            ctx.fillRect(-11, -3, 3, 3); ctx.fillRect(1, -2, 5, 2)
            ctx.fillStyle = tank
            ctx.fillRect(-4, -10, 8, 7)
            ctx.fillStyle = tankLo
            ctx.fillRect(-4, -6, 8, 3)   // shaded belly, body sunk low
            ctx.fillStyle = C.skin
            ctx.fillRect(-4, -12, 8, 2)   // shoulders, lowered with the body
            ctx.fillRect(-2, -16, 6, 5)   // head
            ctx.fillStyle = C.hair
            ctx.fillRect(0, -17, 4, 2)
            ctx.fillStyle = band
            ctx.fillRect(-3, -17, 8, 3)
            ctx.fillRect(-7, -16 + Math.floor(Math.sin(tick / 5) * 1.5), 4, 2) // tails
            ctx.strokeStyle = C.skin; ctx.lineWidth = 2.4
            ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(5, -11); ctx.stroke()
            ctx.strokeStyle = '#20242c'; ctx.lineWidth = 2
            ctx.beginPath(); ctx.moveTo(4, -11); ctx.lineTo(10, -11); ctx.stroke()
            mark(10, -11)
        } else {
            // PRONE — flat along the road: boots back, head forward, rifle out
            // front at deck+6. The eye reads a body that fits under the fire.
            ctx.fillStyle = pants
            ctx.fillRect(-13, -5, 8, 5)
            ctx.fillStyle = C.boots
            ctx.fillRect(-16, -4, 4, 4)
            ctx.fillStyle = tank
            ctx.fillRect(-6, -6, 10, 6)
            ctx.fillStyle = tankLo
            ctx.fillRect(-6, -3, 10, 3)  // shaded flank, flat on the road
            ctx.fillStyle = C.skin
            ctx.fillRect(2, -7, 3, 3)    // shoulder
            ctx.fillRect(5, -7, 6, 4)    // head, cheek on the deck
            ctx.fillStyle = band
            ctx.fillRect(4, -8, 8, 2)
            ctx.fillRect(-1, -7 + Math.floor(Math.sin(tick / 5) * 1.5), 4, 2) // tails streaming back
            ctx.strokeStyle = C.skin; ctx.lineWidth = 2.4
            ctx.beginPath(); ctx.moveTo(3, -6); ctx.lineTo(10, -6); ctx.stroke()
            ctx.strokeStyle = '#20242c'; ctx.lineWidth = 2
            ctx.beginPath(); ctx.moveTo(9, -6); ctx.lineTo(15, -6); ctx.stroke()
            mark(15, -6)
        }
        ctx.restore()
        ctx.restore()
        return
    }
    // legs
    ctx.save()
    if (som) { ctx.translate(0, -15); ctx.rotate(somA); ctx.translate(0, 15) }
    ctx.fillStyle = pants
    if (rappel) {
        // #2842 the cling-rappel pose: legs braced long with the toes pointed,
        // not the generic jump tuck — the eye reads hanging vs leaping.
        ctx.fillRect(-5, -12, 4, 9); ctx.fillRect(1, -12, 4, 10)
        ctx.fillStyle = C.boots
        ctx.fillRect(-5, -3, 4, 3); ctx.fillRect(1, -2, 4, 3)
    } else if (!p.onGround) {
        ctx.fillRect(-5, -12, 4, 7); ctx.fillRect(1, -14, 4, 8) // tuck
        ctx.fillStyle = C.boots
        ctx.fillRect(-5, -5, 4, 3); ctx.fillRect(2, -6, 4, 3)
    } else if (f === 9) { ctx.fillRect(-5, -12, 4, 9); ctx.fillRect(1, -12, 4, 9); ctx.fillStyle = C.boots; ctx.fillRect(-5, -3, 4, 3); ctx.fillRect(1, -3, 4, 3) }
    else {
        const spread = [0, 2, 5, 2][f]
        ctx.fillRect(-4 - spread / 2, -12, 4, 9 - (f === 2 ? 2 : 0))
        ctx.fillRect(0 + spread / 2, -12, 4, 9)
        ctx.fillStyle = C.boots
        ctx.fillRect(-4 - spread / 2, -3, 4, 3)
        ctx.fillRect(0 + spread / 2, -3, 4, 3)
    }
    // torso — #6681 outlined, two-tone: hard dark edge against the night,
    // moonlit shoulder line, shaded belly; the tank stops being a flat slab
    ctx.fillStyle = '#10140c'
    ctx.fillRect(-5, -23, 10, 12)
    ctx.fillStyle = tank
    ctx.fillRect(-4, -22, 8, 10)
    ctx.fillStyle = tankLo
    ctx.fillRect(-4, -16, 8, 4)
    ctx.fillStyle = C.skin
    ctx.fillRect(-4, -24, 8, 3) // shoulders / arms base skin
    ctx.fillStyle = C.skinDark
    ctx.fillRect(-4, -22, 8, 1) // shadow line under the shoulders
    ctx.fillStyle = '#14181f'
    ctx.fillRect(-4, -13, 8, 1) // belt at the waist
    // head + bandana, facing
    ctx.fillStyle = '#10140c'
    ctx.fillRect(-4 + p.face, -32, 8, 8) // head outline
    ctx.fillStyle = C.skin
    ctx.fillRect(-3 + p.face, -31, 6, 7)
    ctx.fillStyle = C.skinDark
    ctx.fillRect(-3 + p.face, -25, 6, 1) // jaw shadow
    ctx.fillStyle = '#20242c'
    ctx.fillRect(-3 + p.face + (p.face > 0 ? 4 : 1), -29, 1, 2) // eye, facing side
    ctx.fillStyle = C.hair
    ctx.fillRect(-3 + p.face * 2, -32, 4, 2)
    ctx.fillStyle = band
    ctx.fillRect(-4, -32, 8, 3)
    ctx.fillStyle = bandLo
    ctx.fillRect(-4, -30, 8, 1) // shaded underside of the band
    // bandana tails stream behind, snapping in the wind
    ctx.fillRect(-p.face * 4 - (p.face > 0 ? 3 : -1), -31 + Math.floor(Math.sin(tick / 5) * 1.5), 4, 2)
    ctx.restore()   // #3035 end of the somersault frame — everything from here
                   // (the gun arm) draws unrotated, at the live aim.
    // gun arm along the 8-way aim — #2842: on the rope both hands grip the
    // line instead (it runs at p.x, straight overhead) and the rifle slings.
    if (rappel) {
        ctx.strokeStyle = '#20242c'; ctx.lineWidth = 2
        ctx.beginPath(); ctx.moveTo(-4, -13); ctx.lineTo(4, -23); ctx.stroke()
        ctx.strokeStyle = C.skin; ctx.lineWidth = 2.4
        ctx.beginPath(); ctx.moveTo(-2, -21); ctx.lineTo(0, -33); ctx.stroke()
        ctx.beginPath(); ctx.moveTo(2, -21); ctx.lineTo(1, -33); ctx.stroke()
        ctx.restore()
        return
    }
    const ax = p.ax, ay = p.ay
    const sx = 2 * ax, sy = -18 + 5 * ay
    ctx.strokeStyle = C.skin
    ctx.lineWidth = 2.4
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(sx * 2.6, sy + ay * 6); ctx.stroke()
    ctx.strokeStyle = '#20242c'
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(sx * 2.2, sy + ay * 5); ctx.lineTo(sx * 3.4, sy + ay * 8); ctx.stroke()
    if (p.weapon === 'spread') {
        ctx.fillStyle = C.gunMetal
        ctx.fillRect(sx * 3.4 - 2, sy + ay * 8 - 2, 4, 4)
    } else if (p.weapon === 'machine') {
        ctx.fillStyle = '#5a6672'
        ctx.fillRect(sx * 3.2 - 2, sy + ay * 8 - 2, 6, 3) // boxy MG receiver
    } else if (p.weapon === 'fire') {
        ctx.fillStyle = C.flame
        ctx.fillRect(sx * 3.4 - 2, sy + ay * 8 - 2, 4, 4)
        ctx.fillStyle = C.flameHot
        ctx.fillRect(sx * 3.4 - 1, sy + ay * 8 - 1, 2, 2)
    } else if (p.weapon === 'laser') {
        ctx.fillStyle = C.laser
        ctx.fillRect(sx * 3.4 - 1, sy + ay * 8 - 1, 3, 3)
    }
    ctx.restore()
}

// --- enemy soldier: olive uniform, red beret; three-frame run at speed, a
// held-rifle idle, muzzle flash + recoil on the shot (s.flash rides the sim) ---
// #2837 the arrival rappel: the rope the fresh blue soldier drops in on —
// drawn behind him from the top of the camera to his hands, with a knot.
// Pure paint: the descent itself is sim truth (p2.enterT).
export function drawRappel (ctx, x, topY, y) {
    ctx.fillStyle = '#2c3a2c'
    ctx.fillRect(Math.round(x) - 1, Math.round(topY), 2, Math.max(0, Math.round(y - 24 - topY)))
    ctx.fillStyle = '#48583f'
    ctx.fillRect(Math.round(x) - 2, Math.round(y - 26), 4, 3)
}

// #2842 the 2UP tag is the seat's arrival tell, not a constant. 'arrive'
// blinks until the soles touch (HUD tied to the body); 'warn' blinks the
// last TAG_WARN ticks of drop-out patience — the wingman is about to take the
// seat back. Pure function of sim truth, so contracheck can pin the tell.
export const TAG_WARN = 120 // 2 s at patience's tail
export function seatTagState (gs) {
    const q = gs.p2
    if (!q || q.out) return 'off'
    if (q.enterT > 0) return 'arrive'
    if (q.padClaim && q.human && q.idle > CFG.seatIdle - TAG_WARN) return 'warn'
    return 'lit'
}

// #2842 the ceremony chopper — the wingman's ride out. A dark silhouette that
// hovers over the rappel while the fresh soldier descends, then pulls off to
// the right fading: the vanishing wingman finally has an exit (the original's
// 2P helicopter). Pure paint — index.jsx owns the lifecycle, the sim never
// sees it (zero gs.r, deterministic bob from tick).
export function drawHeli (ctx, x, y, tick, fade = 1) {
    ctx.save(); ctx.translate(Math.round(Math.max(26, x)), Math.round(y))
    if (fade < 1) ctx.globalAlpha = Math.max(0.12, fade)
    // hull, tail boom + fin with the red light. The night canopy is nearly
    // black, so the silhouette rides a shade above the sky's darkest stop and
    // carries a moonlit top line — the cabinet's chopper reads, so ours must.
    ctx.fillStyle = '#2c3a1e'
    ctx.fillRect(-4, -5, 22, 9)
    ctx.fillRect(16, -3, 12, 3)
    ctx.fillRect(25, -8, 3, 5)
    ctx.fillStyle = '#e23b2e'
    ctx.fillRect(26, -7, 2, 2)
    ctx.fillStyle = '#47582d'
    ctx.fillRect(-4, -5, 22, 2) // moonlit top
    ctx.fillStyle = '#10170b'
    ctx.fillRect(-4, 2, 22, 2) // belly shadow — the rope drops from here
    ctx.fillStyle = '#8ad4ff'
    ctx.fillRect(-2, -3, 4, 3) // cockpit glass, catching the sky
    ctx.fillStyle = '#dcedf5'
    ctx.fillRect(-2, -3, 2, 1)
    // skids
    ctx.fillStyle = '#141a10'
    ctx.fillRect(-2, 4, 18, 1); ctx.fillRect(0, 3, 1, 1); ctx.fillRect(12, 3, 1, 1)
    // rotor: mast + a wide bright blur disc that chops (the courier's chop,
    // one span wider and brighter — the ceremony bird must out-read it)
    ctx.fillStyle = '#141a10'
    ctx.fillRect(-1, -9, 2, 4)
    const chop = [30, 22, 30, 16][Math.floor(tick / 3) % 4]
    ctx.fillStyle = 'rgba(168,178,168,0.72)'
    ctx.fillRect(-chop, -11, chop * 2, 2)
    ctx.restore()
}

export function drawSoldier (ctx, s, _tick, loop = 1) {
    const mz = heatMuzzle(loop)   // #2902: the reports run hotter as the loop heats
    ctx.save(); ctx.translate(Math.round(s.x), Math.round(s.y))
    // #3067 frogman poses ride the same transform-before-draw idiom as the
    // rap tumble: the bough squat, the coil squash (telegraph), the spread
    // drop, the deck recover — one shared body, four phases, zero new art kit.
    if (s.leap) {
        if (s.drop === 0) { ctx.scale(1, 0.82) }
        else if (s.drop === 1) { ctx.scale(1, 0.62) }
        else if (s.drop === 2) { ctx.translate(0, -14); ctx.rotate((s.walkDir >= 0 ? 1 : -1) * 0.42); ctx.translate(0, 14) }
        else if (s.jlLand > 0) { ctx.scale(1, 0.74) }
    }
    const dir = Math.sign(s.walkDir || -1)
    // #3064 the cut man tumbles as he falls — presentation off the walk clock
    // (the #3035 rollT class), exactly one spin per arc second, direction his.
    if (s.rap === 3) { ctx.translate(0, -14); ctx.rotate(Math.min(Math.PI * 2, s.walk * 0.11) * (dir >= 0 ? 1 : -1)); ctx.translate(0, 14) }
    // #12995 the runner's leap rides the same transform-before-draw idiom as
    // the bough drop: the coil squash with the glint-blink telegraph, then the
    // committed arc leaning his way — zero new art kit, one shared body.
    if (s.lc === 1) {
        ctx.scale(1, 0.68)
        if (s.lcT % 4 < 2) { ctx.fillStyle = '#ffffff'; ctx.fillRect(-1 + dir, -31, 2, 2) }
    } else if (s.lc === 2) {
        ctx.translate(0, -14)
        ctx.rotate((s.lvxa >= 0 ? 1 : -1) * 0.5)
        ctx.translate(0, 14)
    }
    const moving = !s.hold
    const f = moving ? Math.floor(s.walk / 5) % 3 : 0
    ctx.fillStyle = C.uniDark
    ctx.fillRect(-4, -11, 3, 8); ctx.fillRect(1, -11, 3, 8)
    if (moving && f === 0) { ctx.fillRect(-6, -11, 3, 9); ctx.fillRect(3, -12, 3, 8) }      // long stride
    else if (moving && f === 1) { ctx.fillRect(-3, -11, 3, 9); ctx.fillRect(0, -11, 3, 9) }  // passing
    else if (moving) { ctx.fillRect(-5, -12, 3, 8); ctx.fillRect(2, -10, 3, 8) }             // push-off
    ctx.fillStyle = '#303020'
    ctx.fillRect(-5, -2, 3, 2); ctx.fillRect(2, -2, 3, 2)
    ctx.fillStyle = '#4a4a2e'
    ctx.fillRect(-5, -2, 3, 1); ctx.fillRect(2, -2, 3, 1) // boot top edges
    // #6681 sprite fidelity: hard outline + two-tone uniform — the soldier
    // reads as a body at night, not a color chip (ART bar: texture, not fills)
    ctx.fillStyle = '#10140c'
    ctx.fillRect(-6, -21, 12, 11)
    ctx.fillStyle = C.uni
    ctx.fillRect(-5, -20, 10, 9)
    ctx.fillStyle = '#8a9a52'
    ctx.fillRect(-5, -20, 10, 2)  // moonlit shoulders
    ctx.fillStyle = C.uniDark
    ctx.fillRect(-5, -14, 10, 3)  // shaded belly
    // S3 grenadier: dark vest + shell bandolier, and the lob wind-up arm
    if (s.nade) {
        ctx.fillStyle = C.vest
        ctx.fillRect(-5, -18, 10, 3)
        ctx.fillStyle = '#8a7040'
        for (let i = 0; i < 3; i++) ctx.fillRect(-4 + i * 3, -17, 2, 2)
        if (s.throwT > 0 && s.throwT <= 20) {
            ctx.fillStyle = C.skin
            ctx.fillRect(dir > 0 ? 3 : -6, -24, 3, 6) // arm cocked back over the head
            ctx.fillStyle = '#232a20'
            ctx.fillRect(dir > 0 ? 4 : -6, -27, 3, 3) // bomb in hand
        }
    }
    ctx.fillStyle = '#10140c'
    ctx.fillRect(-4, -27, 8, 7)  // head outline
    ctx.fillStyle = C.skin
    ctx.fillRect(-3, -26, 6, 6)
    ctx.fillStyle = C.skinDark
    ctx.fillRect(-3, -21, 6, 1)  // jaw shadow
    ctx.fillStyle = '#20242c'
    ctx.fillRect(dir > 0 ? 1 : -2, -24, 1, 2) // eye, facing side
    ctx.fillStyle = C.beret
    ctx.fillRect(-4 + dir, -28, 8, 3)
    ctx.fillStyle = '#6e1c2a'
    ctx.fillRect(-4 + dir, -26, 8, 1) // beret shaded underside
    ctx.fillStyle = '#c4485c'
    ctx.fillRect(-3 + dir, -28, 2, 1) // top highlight
    // #3067 frogman identity kit: harness X across the chest (the drop rig),
    // the bough he waits on, and a white coil-glint that blinks the launch
    // warning — every threat on this shelf announces itself first.
    if (s.leap) {
        ctx.fillStyle = '#7a6338'
        for (let i = 0; i < 4; i++) { ctx.fillRect(-4 + i * 2, -19 + i * 2, 2, 2); ctx.fillRect(2 - i * 2, -19 + i * 2, 2, 2) }
        if (s.drop === 0) { ctx.fillStyle = '#3a2f18'; ctx.fillRect(-10, -2, 20, 2) }
        if (s.drop === 1 && s.jlCd % 4 < 2) { ctx.fillStyle = '#ffffff'; ctx.fillRect(-1 + dir, -31, 2, 2) }
    }
    // #3064 on the wire: one arm up to the harness yoke (drawRappel ends at
    // the same mark); the ride is one-armed, the rifle arm keeps working.
    if (s.rap && s.rap !== 3) { ctx.fillStyle = C.skin; ctx.fillRect(dir > 0 ? 2 : -5, -28, 3, 10) }
    const recoil = s.flash > 0 ? -dir : 0
    ctx.fillStyle = C.gunMetal
    ctx.fillRect((dir > 0 ? 2 : -10) + recoil, -16, 8, 2)
    ctx.fillStyle = '#2a323c'
    ctx.fillRect((dir > 0 ? 2 : -10) + recoil, -15, 8, 1) // rifle shadowed underside
    if (s.flash > 0) { // muzzle flash: two-frame star at the barrel tip
        const mx = (dir > 0 ? 11 : -11) + recoil
        ctx.fillStyle = s.flash > 2 ? mz[0] : mz[1]
        ctx.fillRect(mx - 2, -18, 4, 4)
        ctx.fillRect(mx - (dir > 0 ? 0 : 4), -17, 3, 2)
    }
    ctx.restore()
}

export function drawTurret (ctx, t) {
    ctx.save(); ctx.translate(Math.round(t.x), Math.round(t.y))
    // sandbag base
    ctx.fillStyle = C.sand
    ctx.fillRect(-11, -12, 22, 12)
    ctx.fillStyle = C.sandDark
    for (let r = 0; r < 3; r++) for (let cix = 0; cix < 3; cix++) ctx.fillRect(-10 + cix * 7, -11 + r * 4, 6, 3)
    // housing
    ctx.fillStyle = C.turret
    ctx.fillRect(-7, -22, 14, 10)
    ctx.fillStyle = t.hp === 1 ? '#7d3a2a' : '#5e7038'
    ctx.fillRect(-7, -22, 14, 3)
    // barrel toward its aim
    ctx.strokeStyle = C.gunMetal
    ctx.lineWidth = 3
    ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(Math.cos(t.aim) * 14, -18 + Math.sin(t.aim) * 14); ctx.stroke()
    ctx.restore()
}

// #13122 the wall socket: the jungle's wheel-sensor emplacement — a dark
// housing plate bolted to the walkway's strut head, a spoked wheel outboard
// facing the runner, the spin clock off the tick and the site's own phase.
// The telegraph IS the state law: red glow while the fire window burns, the
// kill's red-to-green run before the burst, a charred stub on the wall after.
export function drawSocket (ctx, s, tick) {
    const x = Math.round(s.x), y = Math.round(s.y)
    ctx.save(); ctx.translate(x, y)
    // housing plate on the strut head
    ctx.fillStyle = '#232830'
    ctx.fillRect(-4, -8, 8, 16)
    ctx.fillStyle = '#39404c'
    ctx.fillRect(-4, -8, 8, 2)
    if (s.dead) {
        ctx.fillStyle = '#14161a'
        ctx.fillRect(-3, -7, 6, 14)
        ctx.fillStyle = '#2b2f36'
        ctx.fillRect(s.dir * 5 - 1, -1, 3, 1)
        ctx.fillRect(s.dir * 5, 2, 1, 3)
        ctx.restore()
        return
    }
    const wx = s.dir * 7
    const a = tick * 0.05 + (x % 13) * 0.48
    const glow = s.die > 0 ? (s.die > 8 ? '#e04b3a' : '#59d98c')
        : (s.armed && s.t <= CFG.sockTele ? '#e04b3a' : null)
    // rim
    ctx.fillStyle = glow || '#6d7683'
    for (let i = 0; i < 12; i++) {
        const ang = (i / 12) * Math.PI * 2
        ctx.fillRect(Math.round(wx + Math.cos(ang) * 6) - 1, Math.round(Math.sin(ang) * 6) - 1, 2, 2)
    }
    // four spokes, turning
    ctx.fillStyle = glow ? '#ffd9cf' : '#aeb6c2'
    for (let k = 0; k < 4; k++) {
        const ang = a + (k * Math.PI) / 2
        for (let r = 2; r <= 5; r++) ctx.fillRect(Math.round(wx + Math.cos(ang) * r), Math.round(Math.sin(ang) * r), 1, 1)
    }
    // hub
    ctx.fillStyle = glow || '#39404c'
    ctx.fillRect(wx - 1, -1, 3, 3)
    ctx.restore()
}

// S3.5 arms depot: a concrete emplacement — seam-slab body, hazard-toothed
// cap, aimed slit gun, supply hatch (it breathes open before a spill), and a
// crack pattern that deepens to ember glow as the ten hp burn down.
export function drawDepot (ctx, d, tick) {
    ctx.save(); ctx.translate(Math.round(d.x), Math.round(d.y))
    ctx.fillStyle = '#525c66'
    ctx.fillRect(-18, -44, 36, 44)
    ctx.fillStyle = '#3a4148'
    ctx.fillRect(-14, -40, 28, 40)
    for (let r = 0; r < 5; r++) ctx.fillRect(-14, -38 + r * 8, 28, 1)
    ctx.fillStyle = '#242a30'
    ctx.fillRect(-20, -48, 40, 5)
    ctx.fillStyle = '#c22f28'
    for (let i = 0; i < 5; i++) ctx.fillRect(-18 + i * 8, -48, 4, 3)
    ctx.fillStyle = '#131a22'
    ctx.fillRect(-10, -30, 20, 5)
    ctx.strokeStyle = '#78838f'
    ctx.lineWidth = 3
    ctx.beginPath(); ctx.moveTo(0, -28); ctx.lineTo(Math.cos(d.aim) * 15, -28 + Math.sin(d.aim) * 15); ctx.stroke()
    ctx.fillStyle = '#242a30'
    ctx.fillRect(4, -16, 12, 14)
    if (d.spawnT < 50) { ctx.fillStyle = '#131a22'; ctx.fillRect(5, -15, 10, 12) }
    ctx.fillStyle = '#d8c07a'
    ctx.fillRect(6, -9, 3, 3); ctx.fillRect(11, -9, 3, 3)
    const dmg = 10 - d.hp
    const CRACKS = [[-12, -34], [8, -22], [-6, -12], [14, -36], [-2, -36], [10, -8], [-14, -20], [2, -18], [-8, -26], [4, -30]]
    ctx.fillStyle = '#181d22'
    for (let i = 0; i < dmg; i++) { const [cx, cy] = CRACKS[i]; ctx.fillRect(cx, cy, 2, 4); ctx.fillRect(cx + 1, cy + 3, 2, 2) }
    if (dmg >= 7 && Math.floor(tick / 6) % 2 === 0) { ctx.fillStyle = '#ff7a3c'; ctx.fillRect(-10, -30, 20, 2) }
    ctx.restore()
}

export function drawBarrel (ctx, br, hint, tick) {
    ctx.save(); ctx.translate(Math.round(br.x), Math.round(br.y))
    ctx.fillStyle = C.barrel
    ctx.fillRect(-7, -20, 14, 20)
    ctx.fillStyle = C.barrelDark
    ctx.fillRect(-7, -20, 14, 2); ctx.fillRect(-7, -2, 14, 2)
    ctx.fillStyle = C.barrelBand
    ctx.fillRect(-7, -13, 14, 2)
    ctx.fillStyle = '#e23b2e'
    ctx.fillRect(-2, -11, 4, 6)
    // #6444 item 5 — the step-in fuse telegraph: while a seat is a few steps
    // from a live barrel the body reads as LOADED — a rim flicker runs the top
    // edge and a glint pulses over the TNT mark, both on a slow world-tick
    // blink. Presentation only: the rule (a boot inside 10px lights it) never
    // moves, and the hint teaches the read before the bite. No rng on the
    // pixel grid — the tick is the whole clock.
    if (hint > 0) {
        const t = tick || 0
        if (t % 14 < 7) {
            ctx.fillStyle = '#ffd9a0'
            ctx.fillRect(-7, -22, 14, 1)
        }
        if (t % 28 < 14) {
            ctx.fillStyle = '#ffe9b0'
            ctx.fillRect(-1, -17, 2, 2)
        }
    }
    ctx.restore()
}

// #2847 pod carrier — Konami's power-up courier: a chunky dark-olive gunship
// running low across the jungle, pod slung on twin cables under the belly.
// The rotor is a chopping disc (the blade line sweeps 4 phases), the cockpit
// glass catches the sky, and a wounded airframe (hp 1) trails deterministic
// embers. Art reads the tick — no rng on the pixel grid.
export function drawCarrier (ctx, cr, tick) {
    ctx.save(); ctx.translate(Math.round(cr.x), Math.round(cr.y))
    // cargo cables + the pod it ferries (the prize visible before the fight)
    ctx.fillStyle = '#20242c'
    ctx.fillRect(-6, 7, 1, 6); ctx.fillRect(5, 7, 1, 6)
    drawCapsule(ctx, { x: 0, y: 15 }, tick)
    // tail boom + fin
    ctx.fillStyle = '#4a5430'
    ctx.fillRect(10, -4, 14, 5)
    ctx.fillStyle = '#38401f'
    ctx.fillRect(21, -10, 3, 7)
    ctx.fillStyle = '#e23b2e'
    ctx.fillRect(22, -9, 2, 2)
    // airframe: hull, lit belly line, engine nacelle
    ctx.fillStyle = '#55623a'
    ctx.fillRect(-14, -7, 26, 12)
    ctx.fillStyle = '#6d7c48'
    ctx.fillRect(-14, -7, 26, 3)
    ctx.fillStyle = '#38401f'
    ctx.fillRect(-14, 3, 26, 2)
    ctx.fillStyle = '#3c4650'
    ctx.fillRect(-18, -2, 6, 7)
    // cockpit glass, catching the canopy green
    ctx.fillStyle = '#8ad4ff'
    ctx.fillRect(-12, -5, 5, 4)
    ctx.fillStyle = '#dcedf5'
    ctx.fillRect(-12, -5, 2, 2)
    // landing skids
    ctx.fillStyle = '#20242c'
    ctx.fillRect(-12, 5, 22, 1)
    ctx.fillRect(-10, 3, 1, 3); ctx.fillRect(6, 3, 1, 3)
    // rotor: mast + a blurred disc (the cabinet's wide chop, #2852) — a
    // translucent sweep under two counter-phase blade lines, so it never
    // reads as a lone antenna at a glance. Art reads the tick; no rng.
    ctx.fillStyle = '#20242c'
    ctx.fillRect(-1, -11, 2, 4)
    ctx.globalAlpha = 0.25
    ctx.fillStyle = '#c8d0bc'
    ctx.fillRect(-19, -12, 38, 2)
    ctx.globalAlpha = 1
    const ph = Math.floor(tick / 3) % 4
    const wA = [20, 14, 20, 10][ph]
    const wB = [10, 20, 10, 20][ph]
    ctx.fillStyle = '#aab4a0'
    ctx.fillRect(-wA, -12, wA * 2, 1)
    ctx.fillStyle = '#87917e'
    ctx.fillRect(-wB, -11, wB * 2, 1)
    ctx.fillStyle = '#5a6450'
    ctx.fillRect(-1, -13, 2, 2)
    // wounded: embers streaming from the nacelle (deterministic — tick-phased)
    if (cr.hp <= 1) {
        for (let i = 0; i < 4; i++) {
            const e = (Math.floor(tick / 2) + i * 5) % 16
            ctx.fillStyle = e % 2 ? '#ff8c1a' : '#7d848c'
            ctx.fillRect(7 + e, 2 + ((i + Math.floor(tick / 4)) % 3), 2, 2)
        }
    }
    ctx.restore()
}

// #2917 the gate's gunship — the ORIGINAL's second air layer, the armed hull
// that sorties from the hangar mouth. Konami's attack-plane language at arena
// scale: an armour-slab fuselage (nose left, it patrols leftward), a low
// canopy over the nose, a belly gun pod, canted tail fin with a cycling
// beacon, and twin nacelles spitting exhaust to the wake. Damage is legible
// at phone scale: scorch at two rounds gone, flame-and-smoke at one.
// Like the courier, every flicker is tick-phased — zero rng in the art.
export function drawGunship (ctx, sh, tick) {
    ctx.save(); ctx.translate(Math.round(sh.x), Math.round(sh.y))
    // canted wing, swept up-right behind the hull (the attack plane's stance)
    ctx.fillStyle = '#39424e'
    ctx.fillRect(-6, -12, 24, 4)
    ctx.fillStyle = '#2b313c'
    ctx.fillRect(14, -14, 4, 3)
    // tail fin + cycling beacon (the arcade's armed-hull tell)
    ctx.fillStyle = '#454e5c'
    ctx.fillRect(13, -11, 3, 7)
    ctx.fillStyle = Math.floor(tick / 8) % 2 ? '#ff3b30' : '#4a201c'
    ctx.fillRect(13, -13, 3, 2)
    // armoured fuselage: slab, lit spine, deep keel, dropped nose block
    ctx.fillStyle = '#454e5c'
    ctx.fillRect(-15, -6, 30, 12)
    ctx.fillStyle = '#5d6672'
    ctx.fillRect(-15, -6, 30, 3)
    ctx.fillStyle = '#2b313c'
    ctx.fillRect(-15, 4, 30, 2)
    ctx.fillStyle = '#39424e'
    ctx.fillRect(-18, -3, 4, 8)
    ctx.fillStyle = '#20242c'
    ctx.fillRect(-18, 1, 4, 4) // nose cap
    // armour plating seams + rivets (texture, not a flat fill — ART.md bar 3)
    ctx.fillStyle = '#20242c'
    ctx.fillRect(-4, -6, 1, 12); ctx.fillRect(7, -6, 1, 10)
    ctx.fillStyle = '#78838f'
    for (const [rvx, rvy] of [[-12, -4], [-1, -4], [4, -4], [10, -4], [-8, 6], [2, 6]]) ctx.fillRect(rvx, rvy, 1, 1)
    // canopy glass at the nose, catching the sky
    ctx.fillStyle = '#8ad4ff'
    ctx.fillRect(-12, -5, 5, 4)
    ctx.fillStyle = '#dcedf5'
    ctx.fillRect(-12, -5, 2, 2)
    // belly gun pod — the strafe battery, muzzle just under the nose
    ctx.fillStyle = '#3c4650'
    ctx.fillRect(-13, 5, 8, 3)
    ctx.fillStyle = '#20242c'
    ctx.fillRect(-15, 6, 2, 2)
    // twin nacelles at the wake, exhaust flicker (deterministic, tick-phased)
    ctx.fillStyle = '#39424e'
    ctx.fillRect(11, -4, 8, 5); ctx.fillRect(11, 2, 8, 5)
    const ex = Math.floor(tick / 2) % 3
    ctx.fillStyle = ex === 0 ? '#7fb2ff' : '#4a7fd4'
    ctx.fillRect(19, -3, 2 + ex, 3); ctx.fillRect(19, 3, 2 + ((ex + 1) % 3), 3)
    // wounded stages: scorch at two rounds gone, flame + smoke trailing at one
    if (sh.hp <= 2) {
        ctx.fillStyle = '#171c26'
        ctx.fillRect(-10, -2, 4, 3); ctx.fillRect(2, 0, 3, 2)
        ctx.fillStyle = '#8a5a3a'
        ctx.fillRect(-10, -3, 3, 1)
    }
    if (sh.hp <= 1) {
        for (let i = 0; i < 4; i++) {
            const e = (Math.floor(tick / 2) + i * 5) % 16
            ctx.fillStyle = e % 2 ? '#ff8c1a' : '#7d848c'
            ctx.fillRect(10 + e, 4 + ((i + Math.floor(tick / 4)) % 3), 2, 2)
        }
        for (let i = 0; i < 3; i++) {
            const s = (Math.floor(tick / 3) + i * 7) % 21
            ctx.fillStyle = s < 10 ? '#6a707a' : '#454c58'
            ctx.fillRect(-2 + Math.floor(Math.sin((s + sh.x) / 5) * 2), -14 - s, 2, 2)
        }
    }
    // hit flash — the whole hull whitens for its 4 ticks (the guns' law)
    if (sh.flash > 0) {
        ctx.globalAlpha = 0.65
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(-18, -12, 38, 20)
        ctx.globalAlpha = 1
    }
    ctx.restore()
}

// #13123 THE GORGE POD — the cabinet's winged sensor drone over the climb
// (clip `waterfall-gorge-climb`: red winged pods over every shelf gap). Konami's
// air-sensor language at gorge scale: a red armour pod (lit spine, deep keel),
// a slate sensor eye under the nose, and two wings that flap on a tick phase —
// the bound pattern's own motion. The TELEGRAPH is the pod's whole vocabulary
// before a round: the eye and spine blink hot (the shelf's warning family, the
// hangar's glow law) for the glow window, so every round announces itself.
// Damage reads at phone scale: scorch at one round gone. Every flicker is
// tick-phased — zero rng in the art, like the courier and the hull.
export function drawDrone (ctx, dr, tick) {
    ctx.save(); ctx.translate(Math.round(dr.x), Math.round(dr.y))
    const flap = Math.sin(tick * 0.5 + dr.n) > 0 ? 1 : -1   // wing beat, tick phase
    // wings: slate slabs, leading edge riding the beat above/below the hull
    ctx.fillStyle = '#39424e'
    ctx.fillRect(-11, -3 - flap * 3, 7, 3)
    ctx.fillRect(4, -3 + flap * 3, 7, 3)
    ctx.fillStyle = '#2b313c'
    ctx.fillRect(-11, -1 - flap * 3, 7, 1)
    ctx.fillRect(4, -1 + flap * 3, 7, 1)
    // pod hull: red armour slab, lit spine, deep keel, nose block toward the
    // flight direction (the pod flies vx-signed; the nose leads)
    const lead = dr.vx >= 0 ? 1 : -1
    ctx.fillStyle = '#a03428'
    ctx.fillRect(-8, -4, 16, 8)
    ctx.fillStyle = '#c65440'
    ctx.fillRect(-8, -4, 16, 2)
    ctx.fillStyle = '#5e1f18'
    ctx.fillRect(-8, 3, 16, 2)
    ctx.fillStyle = '#7d2a20'
    ctx.fillRect(lead > 0 ? 8 : -11, -2, 3, 5)
    // plating seam + rivets (texture, not a flat fill — ART.md bar 3)
    ctx.fillStyle = '#5e1f18'
    ctx.fillRect(-2, -4, 1, 8)
    ctx.fillStyle = '#e08a70'
    ctx.fillRect(-6, -3, 1, 1); ctx.fillRect(2, -3, 1, 1)
    // sensor eye under the nose — dark socket, bright pupil; the TELEGRAPH
    // blinks the socket hot for the whole glow window (dr.tele), the round
    // never born on screen (the hangar's glow law, in the pod's own register)
    ctx.fillStyle = '#20242c'
    ctx.fillRect(lead > 0 ? 3 : -6, 0, 4, 4)
    const hot = dr.tele > 0 && Math.floor(tick / 3) % 2 === 0
    ctx.fillStyle = hot ? '#ffe9d2' : '#ff3b30'
    ctx.fillRect(lead > 0 ? 4 : -5, 1, 2, 2)
    if (hot) {
        ctx.fillStyle = '#ff8c1a'
        ctx.fillRect(lead > 0 ? 2 : -7, 0, 6, 1)
        ctx.fillRect(lead > 0 ? 2 : -7, 4, 6, 1)
    }
    // wounded stage (one round gone): the hull's damage grammar at pod scale —
    // charred craters where the rounds landed, not a panel: the lit spine goes
    // dark over the forward hole so the SILHOUETTE carries the tell at phone
    // scale, charred rims (#2a0d08) edge the holes, embers tick at the crater
    // lips and one smoke wisp rises off the hull (the hull's wounded law, the
    // exhaust flicker's grammar). Every flicker tick-phased — zero rng.
    if (dr.hp <= 1) {
        // forward crater: the hole breaks the spine band, the belly follows
        ctx.fillStyle = '#171c26'
        ctx.fillRect(-6, -4, 4, 3)
        ctx.fillRect(-5, -1, 3, 2)
        ctx.fillStyle = '#5e1f18'   // the lit spine, darkened over the hole
        ctx.fillRect(-6, -4, 4, 1)
        // charred rims: the burn edge of the hole, forward and belly
        ctx.fillStyle = '#2a0d08'
        ctx.fillRect(-7, -4, 1, 5); ctx.fillRect(-2, -3, 1, 3)
        ctx.fillRect(-6, 1, 4, 1)
        // aft tell: a spine scar where the second round scored — the lit spine
        // darkened aft plus one char pixel. No dark mass beside the sensor eye:
        // the eye stays the pod's whole vocabulary, the telegraph's home.
        ctx.fillStyle = '#5e1f18'
        ctx.fillRect(1, -4, 3, 1)
        ctx.fillStyle = '#2a0d08'
        ctx.fillRect(2, -3, 1, 1)
        // embers at the crater lips, tick-phased (the hull's exhaust grammar) —
        // inside the hole's mouth and at the scar, never on the wing slabs
        const e = Math.floor(tick / 2) % 4
        ctx.fillStyle = e < 2 ? '#ff8c1a' : '#ffd23a'
        ctx.fillRect(-5 + (e % 3), -3, 1, 1)
        ctx.fillStyle = e % 2 ? '#ff8c1a' : '#7d848c'
        ctx.fillRect(1 + (e % 2), -3, 1, 1)
        // one smoke wisp off the forward crater, rising on the tick phase
        const s = (Math.floor(tick / 3) + 4) % 9
        ctx.fillStyle = s < 5 ? '#6a707a' : '#454c58'
        ctx.fillRect(-2 + (s % 2), -6 - s, 1, 1)
    }
    // hit flash — the pod whitens for its 4 ticks (the guns' law)
    if (dr.flash > 0) {
        ctx.globalAlpha = 0.65
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(-11, -6, 22, 12)
        ctx.globalAlpha = 1
    }
    ctx.restore()
}

// #13146 kill juice: the pod's death spin. The sensor pod tumbles out of the
// sky in the courier/hull grammar — tick-phased frames, zero rng, the tumble
// stepping a quarter-turn every four ticks (#3064's one-spin law, at kill
// scale): the armour slab rotates through its frames with the scorch the
// rounds already landed, the wings shed at fixed bearings, debris flickers
// off a fixed set, the sensor eye goes dark (the telegraph is spent), and a
// spark flickers the last ticks before the ghost is gone (tick 14).
export function drawPodDeath (ctx, x, y, t) {
    if (t >= 14) return false
    const frame = Math.floor(t / 4) % 4
    const ang = frame * (Math.PI / 2) + Math.PI / 8
    ctx.save()
    ctx.translate(Math.round(x), Math.round(y))
    ctx.globalAlpha = t < 10 ? 1 : 1 - (t - 10) / 4
    // the spinning slab — the pod's own armour, mid-tumble
    ctx.save(); ctx.rotate(ang)
    ctx.fillStyle = '#a03428'
    ctx.fillRect(-8, -4, 16, 8)
    ctx.fillStyle = '#c65440'
    ctx.fillRect(-8, -4, 16, 2)
    ctx.fillStyle = '#5e1f18'
    ctx.fillRect(-8, 3, 16, 2)
    ctx.fillStyle = '#171c26'
    ctx.fillRect(-5, -1, 3, 2); ctx.fillRect(1, 1, 2, 2)
    ctx.fillStyle = '#20242c'
    ctx.fillRect(3, 0, 4, 4)
    ctx.restore()
    // wings shedding — two slabs at fixed bearings, flickering on tick phase
    ctx.fillStyle = '#39424e'
    if (frame % 2 === 0) {
        ctx.fillRect(-13 - t, -7, 6, 3)
        ctx.fillRect(8 + t, 5, 6, 3)
    } else {
        ctx.fillRect(-10 - t, 6, 6, 3)
        ctx.fillRect(6 + t, -8, 6, 3)
    }
    // debris flicker — fixed bearings, tick-phased visibility, zero rng
    const deb = [[-9, -6], [10, -4], [3, 8], [-5, 7]]
    ctx.fillStyle = '#8a5a3a'
    for (let i = 0; i < deb.length; i++) {
        if ((t + i) % 3 === 0) continue
        ctx.fillRect(deb[i][0] * (1 + t * 0.15), deb[i][1] * (1 + t * 0.15), 2, 2)
    }
    // the last ticks: a spark flicker where the eye was
    if (t >= 11 && Math.floor(t / 2) % 2 === 0) {
        ctx.fillStyle = '#ff8c1a'
        ctx.fillRect(-1, -1, 3, 2)
    }
    ctx.restore()
    return true
}

export function drawCapsule (ctx, c, tick) {
    const recoil = c.recoil || 0   // #2852: jettison snap (freshly-cut pod only)
    const puff = c.puff || 0       // #2852: sand kick on touchdown
    const lift = recoil >= 4 ? -2 : recoil > 0 ? -1 : 0
    ctx.save(); ctx.translate(Math.round(c.x), Math.round(c.y) + lift)
    if (recoil > 0) {
        // the hooks: two cable stubs off the top, tips flicking open as they part
        ctx.fillStyle = '#20242c'
        ctx.fillRect(-6, -9, 1, 3); ctx.fillRect(5, -9, 1, 3)
        if (recoil <= 3) { ctx.fillStyle = '#5a6450'; ctx.fillRect(-8, -11, 1, 3); ctx.fillRect(7, -11, 1, 3) }
    }
    const pulse = Math.floor(tick / 8) % 2
    const kind = c.kind || 'spread'
    const isB = kind === 'barrier'   // #3060 the fifth letter wears coolant cyan, not the wheel's gold-orange
    ctx.fillStyle = isB ? (pulse ? C.shieldLit : C.shield) : (pulse ? C.capsuleLit : C.capsule)
    ctx.fillRect(-8, -6, 16, 12)
    ctx.fillStyle = isB ? '#07333d' : C.capsuleWin
    ctx.fillRect(-5, -3, 10, 6)
    // the letter wheel: every capsule carries its letter (S/M/F/L/B) — stamped
    // as a crisp 5x5 bitmap (#2789 salvage), no antialiased font on the pixel
    // grid; #3060 added the fifth stamp, the cyan B of the barrier
    ctx.fillStyle = C[INK_OF[kind] || INK_OF.spread]
    const rows = GLYPH[LETTER_OF[kind] || LETTER_OF.spread]
    for (let r = 0; r < 5; r++) { for (let bit = 0; bit < 5; bit++) if (rows[r] & (1 << (4 - bit))) ctx.fillRect(-2 + bit, -2 + r, 1, 1) }
    // sparkle trail
    ctx.fillStyle = isB ? (pulse ? '#d8feff' : '#4ee8f4') : (pulse ? '#fff2b0' : '#ffb347')
    ctx.fillRect(10, -1, 3, 2); ctx.fillRect(15, -2 + (tick % 3), 2, 1)
    if (puff > 0) {
        // #2852 touchdown: three sand specks kicked out, deterministic arcing
        const k = 12 - puff
        ctx.fillStyle = k % 2 ? '#c2a06a' : '#8f7750'
        ctx.fillRect(-9 - k, 3 + (k % 3), 2, 2)
        ctx.fillRect(8 + k, 4 - (k % 2), 2, 1)
        ctx.fillRect(-2 - Math.floor(k / 2), 5, 1, 1)
    }
    ctx.restore()
}

// #3060 THE BARRIER RING — drawn at the shielded seat. Three energy beads orbit
// the body centre (the duck lowers the centre with the profile, the same line
// the hit box lives at), riding a full faint ring of pixel dashes whose gaps
// rotate on the world clock. Presentation outside the referee, the #3035 rollT
// precedent: the ring paints from gs.tick and reads nothing back — the sim
// truth it advertises (the barr clock) is hashed where it lives. In the last
// warning second the ring turns red-hot and blinks (the shelf's warning family).
export function drawBarrier (ctx, x, y, posture, tick, warn) {
    const cx = Math.round(x)
    const cy = Math.round(y - (CFG.duckCenter[posture | 0] || 14))
    const hot = !!warn
    const blink = hot && Math.floor(tick / 4) % 2 === 0
    if (blink) return
    const base = hot ? '#ff6a4a' : C.shield
    const lit = hot ? '#ffd0b0' : C.shieldLit
    // the faint ring: eight dashes on radius 15, the lit pair rotating 1/12 turn
    // a tick (a 96-tick revolution — the vine period's family, pure clock math)
    const phase = (tick % 96) * (Math.PI * 2 / 96)
    ctx.fillStyle = hot ? '#8f2a1c' : C.shieldDeep
    for (let i = 0; i < 8; i++) {
        const a = phase + i * (Math.PI / 4)
        ctx.fillRect(Math.round(cx + Math.cos(a) * 15) - 1, Math.round(cy + Math.sin(a) * 15 * 0.82) - 1, 2, 2)
    }
    // the beads: three bright knobs, counter-phase, a hot pixel core
    for (let i = 0; i < 3; i++) {
        const a = -phase * 1.5 + i * (Math.PI * 2 / 3)
        const bx = Math.round(cx + Math.cos(a) * 16)
        const by = Math.round(cy + Math.sin(a) * 16 * 0.82)
        ctx.fillStyle = base
        ctx.fillRect(bx - 1, by - 1, 3, 3)
        ctx.fillStyle = lit
        ctx.fillRect(bx, by, 1, 1)
    }
}

export function drawBullet (ctx, b, enemy) {
    const x = Math.round(b.x), y = Math.round(b.y)
    if (!enemy && b.k === 'f') {
        // firebar: a flame ball, hottest at the core, flickering as it tumbles
        const fl = Math.floor((b.ph || 0) * 4) % 2
        ctx.fillStyle = C.flame
        ctx.beginPath(); ctx.arc(x, y, 3 + fl, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = C.flameHot
        ctx.beginPath(); ctx.arc(x, y, 1 + fl, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#ff9a4a'
        ctx.fillRect(x - 4 - fl, y - 1, 2, 2)
        return
    }
    if (!enemy && b.k === 'l') {
        // laser: a long thin coherent streak along its travel
        const m = Math.hypot(b.vx, b.vy) || 1
        const ux = b.vx / m, uy = b.vy / m
        ctx.strokeStyle = C.laser
        ctx.lineWidth = 2
        ctx.beginPath(); ctx.moveTo(x - ux * 10, y - uy * 10); ctx.lineTo(x, y); ctx.stroke()
        ctx.strokeStyle = C.laserCore
        ctx.lineWidth = 1
        ctx.beginPath(); ctx.moveTo(x - ux * 7, y - uy * 7); ctx.lineTo(x, y); ctx.stroke()
        return
    }
    if (!enemy && b.k === 'm') {
        // machine gun: hotter, fatter tracers than the rifle's
        ctx.fillStyle = '#ffd23c'
        ctx.fillRect(x - 3, y - 1, 5, 2)
        ctx.fillStyle = '#fff6c8'
        ctx.fillRect(x + 1, y - 1, 2, 2)
        return
    }
    if (enemy && b.gs) {
        // #2917 the gunship's strafe round: a fat drop with a short fin-wake
        // along its incoming line — heavier than the muzzle battery's rounds,
        // and instantly readable as "something fell off the sky".
        ctx.fillStyle = '#7d848c'
        ctx.fillRect(x - Math.round(b.vx), y - Math.round(b.vy), 2, 2)
        ctx.fillStyle = '#ff5a3c'
        ctx.fillRect(x - 2, y - 2, 4, 4)
        ctx.fillStyle = '#ffd0a0'
        ctx.fillRect(x - 1, y - 1, 2, 2)
        return
    }
    ctx.fillStyle = enemy ? '#ff5a3c' : '#ffe27a'
    ctx.fillRect(x - 2, y - 1, enemy ? 3 : 4, 2)
}

// S3 grenade: a dark iron bomb spinning on its arc (rides the eb stream)
export function drawGrenade (ctx, b) {
    const x = Math.round(b.x), y = Math.round(b.y)
    ctx.fillStyle = '#232a20'
    ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#3f4a38'
    ctx.fillRect(x - 1, y - 4, 2, 2)
    ctx.fillStyle = '#ffb347'
    ctx.fillRect(x + 1, y - 4, 1, 1) // fuse spark
}

// S3 tree-line sniper: a nest in the canopy, a prone body, a long rifle, and
// the scope glint that flashes while the shot charges (t < 40 = telegraph).
// #2905: between volleys the shooter WALKS the branch to the next perch —
// two-frame shuffle bob, rifle shouldered, scuff specks trailing. A moving
// nest is never an aiming nest: the glint cannot light while relocT > 0.
export function drawSniper (ctx, sn, tick, loop = 1) {
    const mz = heatMuzzle(loop)   // #2902: hot loops, hot rounds
    const shuf = sn.relocT > 0
    const sdx = shuf ? (sn.dir || 0) : 0
    const bob = shuf ? Math.floor(tick / 6) % 2 : 0
    ctx.save(); ctx.translate(Math.round(sn.x), Math.round(sn.y))
    // branch + nest
    ctx.fillStyle = C.nest
    ctx.fillRect(-14, -2, 28, 6)
    ctx.fillStyle = C.nestLit
    ctx.fillRect(-14, -2, 28, 2)
    ctx.fillStyle = C.leafDark
    ctx.fillRect(-17, -14, 6, 12); ctx.fillRect(11, -12, 6, 10)
    ctx.fillStyle = C.leaf
    ctx.fillRect(-17, -16, 5, 4); ctx.fillRect(12, -14, 5, 3)
    // scuff specks: the tell that the nest is walking, trailing the body
    if (shuf && Math.floor(tick / 3) % 2 === 0) {
        ctx.fillStyle = C.nestLit
        ctx.fillRect(-sdx * 11, 1, 2, 1); ctx.fillRect(-sdx * 15 - 1, 0, 1, 1)
    }
    // crouched body (shuffling: shifted into travel, bobbing two frames)
    ctx.fillStyle = C.uniDark
    ctx.fillRect(-5 + sdx, -9 + bob, 4, 7); ctx.fillRect(1 + sdx, -8 + bob, 4, 6)
    ctx.fillStyle = C.uni
    ctx.fillRect(-5 + sdx, -17 + bob, 10, 8)
    ctx.fillStyle = C.skin
    ctx.fillRect(-2 + sdx, -22 + bob, 5, 5)
    ctx.fillStyle = C.vest
    ctx.fillRect(-5 + sdx, -15 + bob, 10, 3)
    // long rifle along the aim — shouldered at a steep carry while walking
    const a = shuf ? -1.05 * (sdx >= 0 ? 1 : -1) : sn.aim
    ctx.strokeStyle = C.gunMetal
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(0 + sdx, -14 + bob); ctx.lineTo(Math.cos(a) * 16 + sdx, -14 + Math.sin(a) * 16 + bob); ctx.stroke()
    // scope glint: the telegraph — blinks while the round charges (a walking
    // nest never lights it: the crossfire only re-arms once it has settled)
    if (!shuf && sn.t < 40 && Math.floor(tick / 4) % 2 === 0) {
        ctx.fillStyle = C.scope
        ctx.fillRect(Math.cos(a) * 8 - 1, -16 + Math.sin(a) * 8, 3, 3)
    }
    if (sn.flash > 0) {
        ctx.fillStyle = sn.flash > 4 ? mz[0] : mz[1]
        ctx.fillRect(Math.cos(a) * 16 - 2, -14 + Math.sin(a) * 16 - 2, 4, 4)
    }
    ctx.restore()
}

// the hero's death tumble (ART.md bar 2/5: dies animate, 2-4 frames). The
// sim's freeze law is untouched — this is the body the shell draws during the
// respawn freeze: the original spins the hero away from the hit. blue = S4
// seat 2's palette (the arcade swaps the whole body, seat-for-seat).
export function drawDeathTumble (ctx, x, y, frame, blue = false) {
    ctx.save()
    ctx.translate(Math.round(x), Math.round(y) - 14)
    ctx.rotate((frame * Math.PI) / 2 + 0.3)
    ctx.fillStyle = blue ? '#a8cfe0' : C.tank
    ctx.fillRect(-4, -8, 8, 10)
    ctx.fillStyle = blue ? '#16265c' : C.pants
    ctx.fillRect(-4, 2, 8, 6)
    ctx.fillStyle = C.skin
    ctx.fillRect(-3, -13, 6, 5)
    ctx.fillStyle = blue ? '#2b6fd4' : C.band
    ctx.fillRect(-3, -14, 6, 3)
    ctx.fillStyle = C.boots
    ctx.fillRect(-5, 7, 4, 3); ctx.fillRect(1, 7, 4, 3)
    ctx.restore()
}

// Expanding fireball (ART.md bar 5: juice on every impact). kind sizes it:
// 'tnt' = full demolition multi-ring; 'kill' = a crisp snap for one soldier;
// 'death' = the hero's red burst. t counts up in shell-cosmetic ticks.
// Every stage draws hard-edged 1px-int pixel rects (no arcs, no alpha fade):
// the burst is a dithered square, not a soft spotlight — the eye reads a
// pixel-burst silhouette the same way the machine does.
export function drawFireball (ctx, f) {
    const life = f.kind === 'kill' ? 16 : 26
    if (f.t >= life) return false
    const p = f.t / life
    // int-stepped so the silhouette lands in discrete pixel sizes
    const step = Math.min(4, Math.floor(p * 5))
    ctx.save()
    ctx.translate(Math.round(f.x), Math.round(f.y))
    // hard-edged pixel-cloud: each row is a hard rect whose width steps
    // toward the middle rows — a pyramid silhouette, not a smooth disc.
    const burst = (r, col) => {
        if (r <= 0) return
        ctx.fillStyle = col
        for (let y = -r; y < r; y++) {
            const dy = Math.abs(y) / r
            const rowW = Math.max(1, Math.floor(r * 2 * (1 - dy)))
            ctx.fillRect(-Math.floor(rowW / 2), y, rowW, 1)
        }
    }
    if (f.kind === 'kill') {
        burst(2 + 9 * p, '#ff6a2a')
        burst(1 + 5 * p, p < 0.5 ? '#fff6c8' : '#ffd23c')
    } else {
        burst(4 + 24 * p, '#d0342c')          // outer fire ring
        burst(3 + 17 * p, '#ff6a2a')         // middle ring
        if (step < 2) burst(2 + 9 * p, '#ffffff') // first beat: white flash
        else burst(2 + 9 * p, '#ffd23c')
        // ember flecks riding the shockwave: hard 2x2 rects, square orbit
        ctx.fillStyle = '#ffb347'
        for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2 + 0.5
            const r = 8 + 26 * p
            ctx.fillRect(Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r), 2, 2)
        }
    }
    ctx.restore()
    return true
}

// #2902 THE LOOP BANNER — the cabinet-era interstitial for "the stage comes
// back hotter": wipe bars slam in from both edges, LOOP n lands oversized and
// settles, the tempo line reads under it, then the bars sweep off and the
// world resumes. Pure paint on the shell's banner clock (t counts sim beats
// while the world is held) — zero sim state.
export function drawLoopBanner (ctx, n, t, k) {
    const IN = 14
    const OUT0 = LOOP_FX - 16
    const edge = t < IN
        ? Math.round((t / IN) * 192)
        : t < OUT0 ? 192 : Math.max(0, Math.round(((LOOP_FX - t) / 16) * 192))
    ctx.fillStyle = 'rgba(8,10,6,0.94)'
    ctx.fillRect(0, 80, edge, 64)
    ctx.fillRect(384 - edge, 80, edge, 64)
    ctx.fillStyle = C.gold
    ctx.fillRect(0, 80, edge, 1); ctx.fillRect(384 - edge, 80, edge, 1)
    ctx.fillRect(0, 143, edge, 1); ctx.fillRect(384 - edge, 143, edge, 1)
    ctx.fillStyle = C.band
    ctx.fillRect(0, 82, edge, 1); ctx.fillRect(384 - edge, 82, edge, 1)
    ctx.fillRect(0, 141, edge, 1); ctx.fillRect(384 - edge, 141, edge, 1)
    if (t < 8 || t >= OUT0) return
    const age = t - 8
    ctx.textBaseline = 'alphabetic'
    const label = `LOOP ${n}`
    // the slam: oversized on arrival, three beats to settle
    const size = age < 3 ? 38 : age < 6 ? 30 : 24
    ctx.font = `bold ${size}px "Courier New", monospace`
    const w = ctx.measureText(label).width
    const cx = 192 - w / 2
    const blink = age >= 12 && Math.floor(age / 8) % 4 === 3   // a beat of dark in the hold
    if (!blink) {
        ctx.fillStyle = '#7a1c14'
        ctx.fillText(label, cx + 2, 118)
        ctx.fillStyle = C.gold
        ctx.fillText(label, cx, 116)
    }
    if (age >= 10) {
        ctx.font = 'bold 8px "Courier New", monospace'
        const sub = `STAGE 1 STRIKES BACK — TEMPO x${k.toFixed(2)}`
        ctx.fillStyle = '#cdeea8'
        ctx.fillText(sub, 192 - ctx.measureText(sub).width / 2, 132)
    }
}

// the base gate at the end of the jungle — S2's door, bolted shut.
export function drawGate (ctx) {
    ctx.fillStyle = '#5a5f66'
    ctx.fillRect(2010, 60, 38, 136)
    ctx.fillStyle = '#3c4148'
    ctx.fillRect(2016, 76, 26, 120)
    ctx.fillStyle = '#8a9099'
    for (let ry = 0; ry < 6; ry++) ctx.fillRect(2012, 66 + ry * 22, 34, 3)
    ctx.fillStyle = C.gold
    ctx.fillRect(2026, 120, 6, 6)
    ctx.fillStyle = '#20242c'
    ctx.fillRect(2027, 121, 4, 4)
}

// #12015 scout round 1: the eliminated seat was silent — a spent pool turned
// the human's soldier into a memory while the CPU wingman played the run on
// (the cabinet's own law ends the run only when BOTH seats are down, so the
// run CAN continue without the human). This is the notice's truth: a pure
// read of the seat states, painted by drawHud (the OUT chip) and the shell
// (the one-shot banner). Presentation outside the referee: zero gs.r,
// nothing enters stateHash (#1142).
export function outNotice (gs) {
    if (!gs.p.out) return null
    return {
        tag: 'OUT',
        banner: gs.p2.human && !gs.p2.out
            ? 'SEAT 1 OUT — P2 CARRIES THE RUN'
            : 'YOUR SEAT IS OUT — THE WINGMAN CARRIES THE RUN',
    }
}

export function drawHud (ctx, gs, hiscore, fx = null, live = false) {
    ctx.textBaseline = 'top'
    ctx.font = 'bold 8px "Courier New", monospace'
    ctx.fillStyle = C.ink
    ctx.fillText('1UP', 8, 4)
    ctx.fillStyle = C.gold
    ctx.fillText(String(gs.score).padStart(6, '0'), 8, 12)
    ctx.fillStyle = C.ink
    ctx.fillText('HI', 84, 4)
    ctx.fillStyle = C.gold
    ctx.fillText(String(Math.max(hiscore, gs.score)).padStart(6, '0'), 84, 12)
    ctx.fillStyle = C.ink
    ctx.fillText('CONTRA', 176, 4)
    // #2971 LIVE: while a consented take banks, the HUD says so — a small
    // hot-red dot + LIVE plate under the title. Gated on isRecording() (the
    // bank's own truth): declined runs never show it (#2964 law).
    if (live) {
        ctx.fillStyle = 'rgba(26,8,8,0.92)'
        ctx.fillRect(150, 22, 44, 12)
        ctx.strokeStyle = '#ff5a4f'
        ctx.lineWidth = 1
        ctx.strokeRect(150.5, 22.5, 43, 11)
        ctx.fillStyle = '#ff5a4f'
        ctx.beginPath(); ctx.arc(157, 28, 2.5, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#ffb3ab'
        ctx.font = 'bold 8px "Courier New", monospace'
        ctx.fillText('LIVE', 164, 24)
    }
    // #2814 SHARED POOL: the cabinet shows ONE lives counter for the whole
    // team — these heads are every life both seats have left.
    // #2902: while the loop banner runs the row flashes gold — the +1 bank
    // courtesy landing is something you SEE, not a number that quietly ticks.
    const flash = fx ? Math.floor(fx.t / 5) % 2 === 0 : false
    // #3037: a Konami pool outgrows the row — 30 heads run off the 384px
    // grid past x=310, so beyond the row's honest capacity the pool reads as
    // a gold number. 7 heads or fewer (every pool a pre-Konami run can hold)
    // keeps the icon row byte-for-byte.
    if (gs.lives <= 7) {
        for (let i = 0; i < gs.lives; i++) {
            ctx.fillStyle = flash ? C.gold : C.band
            ctx.fillRect(150 + i * 10, 12, 6, 2)
            ctx.fillStyle = flash ? '#fff6c8' : C.skin
            ctx.fillRect(150 + i * 10, 14, 6, 4)
        }
    } else {
        ctx.fillStyle = flash ? '#fff6c8' : C.gold
        ctx.font = 'bold 10px "Courier New", monospace'
        ctx.fillText(`x${gs.lives}`, 150, 11)
        ctx.font = 'bold 8px "Courier New", monospace'
    }
    // #12015: a spent pool leaves the heads row empty exactly when the seat
    // that owned it is gone — the OUT chip takes the slot, hot-red in the
    // LIVE-plate idiom, so the blank row reads as a fact and not a glitch.
    if (outNotice(gs)) {
        ctx.fillStyle = 'rgba(26,8,8,0.92)'
        ctx.fillRect(150, 11, 30, 10)
        ctx.strokeStyle = '#ff5a4f'
        ctx.lineWidth = 1
        ctx.strokeRect(150.5, 11.5, 29, 9)
        ctx.fillStyle = '#ff5a4f'
        ctx.fillText('OUT', 154, 12)
    }
    const wnames = { rifle: 'RIFLE', spread: 'SPREAD', machine: 'MGUN', fire: 'FIRE', laser: 'LASER' }
    const wcols = { rifle: C.ink, spread: C.capsuleLit, machine: '#7fb2ff', fire: '#ff6a2a', laser: '#ff4ad4' }
    ctx.fillStyle = wcols[gs.p.weapon] || C.ink
    ctx.fillText(wnames[gs.p.weapon] || 'RIFLE', 314, 4)
    // #3060 a held barrier reads beside the wheel — a cyan mini-shield per seat,
    // gold-blinking its last warning second (the heads-row flash family).
    const SHLD = [0b11111, 0b11111, 0b11111, 0b01110, 0b00100]
    const shp = (px, py, barr) => {
        const col = barr <= CFG.barrWarn && Math.floor(gs.tick / 4) % 2 === 0 ? C.gold : C.shieldLit
        ctx.fillStyle = col
        for (let r = 0; r < 5; r++) { for (let bit = 0; bit < 5; bit++) if (SHLD[r] & (1 << (4 - bit))) ctx.fillRect(px + bit, py + r, 1, 1) }
    }
    if (gs.p.barr > 0) shp(306, 0, gs.p.barr)
    // #2894 arcade loop: the escalation reads at a glance — loop 1 stays silent
    // (it IS the stage); from loop 2 the HUD marks the pass in gold, under the
    // 2UP tag (the 314/12 slot belongs to seat 2's wheel). #2902: the tag sits
    // on a dark plate with a gold border — at phone scale on the native 384x224
    // grid, 8px gold on the bright jungle sky washed out; the plate carries it.
    if (gs.loop > 1) {
        const label = `LOOP ${gs.loop}`
        const w = Math.round(ctx.measureText(label).width) + 8
        ctx.fillStyle = '#150d05'
        ctx.fillRect(228, 10, w, 12)
        ctx.strokeStyle = C.gold
        ctx.lineWidth = 1
        ctx.strokeRect(228.5, 10.5, w - 1, 11)
        ctx.fillStyle = C.gold
        ctx.fillText(label, 232, 12)
    }
    // S4 co-op: seat 2 reads blue — his tag and his wheel. #2814: NO bank of
    // his own anymore — the single head-row is the SHARED pool, the cabinet's
    // one-pool law (#2814). A seat that's down leaves the HUD entirely.
    if (gs.p2 && !gs.p2.out) {
        // #2842: the tag speaks — steady while seated, blink-in all the way
        // down the rope (synced with the arrival), gold fast-blink for the
        // last two seconds of drop-out patience.
        const tag = seatTagState(gs)
        const on = tag === 'warn' ? Math.floor(gs.tick / 4) % 2 === 0
            : tag === 'arrive' ? Math.floor(gs.tick / 6) % 2 === 0
            : true
        if (on) {
            ctx.fillStyle = tag === 'warn' ? C.gold : '#7fb2ff'
            ctx.fillText('2UP', 232, 4)
        }
        ctx.fillStyle = wcols[gs.p2.weapon] || C.ink
        ctx.fillText(wnames[gs.p2.weapon] || 'RIFLE', 314, 12)
        if (gs.p2.barr > 0) shp(306, 8, gs.p2.barr)   // #3060 his shield, his pip
    }
}

// ================================================================ S2 ════════
// The waterfall canyon. Konami's vertical section: a slate gorge, the torrent
// thundering down the face, moss-lipped rock shelves zigzagging to the top,
// and the white foam line chasing you at the bottom of the screen.

const h1 = (n) => { let x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x) }

// Canyon backdrop — screen space (caller draws before the camera translate).
export function drawCanyon (ctx, camY, tick) {
    const g = ctx.createLinearGradient(0, 0, 0, 224)
    g.addColorStop(0, '#0d1622'); g.addColorStop(0.6, '#122232'); g.addColorStop(1, '#0a141f')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 384, 224)
    // far wall mist bands, slow parallax
    ctx.fillStyle = 'rgba(70,110,140,0.14)'
    for (let i = 0; i < 4; i++) {
        const my = ((i * 61 - camY * 0.25 + tick * 0.12) % 250 + 250) % 250 - 14
        ctx.fillRect(0, my, 384, 6 + (i % 3) * 3)
    }
    // jagged rock edges both sides (stable in world space via camY)
    const edge = (side) => {
        ctx.fillStyle = side < 0 ? C.rockLo : C.rock
        const step = 16
        for (let sy = -(camY % step); sy < 224 + step; sy += step) {
            const wy = Math.round(camY + sy)
            const j = Math.floor(h1(side * 31 + Math.floor(wy / step) * 7) * 9)
            const xw = 10 + j
            if (side < 0) ctx.fillRect(0, sy, xw, step + 1)
            else ctx.fillRect(384 - xw, sy, xw, step + 1)
        }
        ctx.fillStyle = C.rockDeep
        for (let sy = -(camY % (step * 2)); sy < 224 + step * 2; sy += step * 2) {
            const wy = Math.round(camY + sy)
            if (side < 0) ctx.fillRect(0, sy, 4 + Math.floor(h1(wy * 1.7) * 4), step * 2)
            else ctx.fillRect(384 - 4 - Math.floor(h1(wy * 2.3) * 4), sy, 8, step * 2)
        }
    }
    edge(-1); edge(1)
    // the cascade: broad blue face down the middle-back, streaks running down
    ctx.fillStyle = 'rgba(30,74,110,0.55)'
    ctx.fillRect(150, 0, 84, 224)
    ctx.fillStyle = 'rgba(18,58,92,0.5)'
    ctx.fillRect(138, 0, 10, 224); ctx.fillRect(236, 0, 10, 224)
    for (let i = 0; i < 16; i++) {
        const sx = 152 + h1(i * 11.3) * 80
        const len = 18 + h1(i * 5.1) * 26
        const sy = ((tick * (3 + h1(i) * 2) + h1(i * 3.7) * 240) % (224 + len)) - len
        ctx.fillStyle = i % 3 === 0 ? 'rgba(191,228,239,0.5)' : 'rgba(120,180,210,0.35)'
        ctx.fillRect(Math.round(sx), Math.round(sy), 2, len)
    }
    // spray motes near the bottom
    for (let i = 0; i < 10; i++) {
        const mx = ((i * 47 + tick * (1 + h1(i * 9) * 2)) % 420) - 18
        const my = 170 + h1(i * 7.7) * 40
        ctx.fillStyle = (Math.floor(tick / 9) + i) % 2 === 0 ? 'rgba(207,232,242,0.7)' : 'rgba(127,184,212,0.4)'
        ctx.fillRect(Math.round(mx), Math.round(my), 1, 1)
    }
}

// #2885 hanging vine — braided strand from an overhang knob to a leaf-knot
// tip, swaying on the sim's swing angle (θ rides gs.tick through vineTheta,
// so the pixel sway and the sim grab box agree to the pixel). A rider hangs
// from the tip: the stub continues down to their hand.
// #13065 scout r2: the strand was 2px dots on a ~3px pitch in dark greens —
// on the slate gorge wall the one object the falls' grab verb depends on read
// as a faint dotted trace, the least legible thing on screen. The braid is
// now continuous (1px steps, two-tone checker for the weave, a lit rim on the
// top-left face per the look law's light) and the tip carries a glint while a
// seat is inside the sim's own grab box — the affordance the dotted line never
// gave. Draw-only: the sim, the grab box and the hash never see a pixel.
export function drawVine (ctx, v, theta, riderY = null, glint = false) {
    const knot = '#2c4a22'
    const sA = '#4a7a36'; const sB = '#66a349'; const sLit = '#8cc463'
    // overhang knob the vine roots in
    ctx.fillStyle = C.rockLo; ctx.fillRect(v.x - 5, v.y - 4, 10, 6)
    ctx.fillStyle = C.rock; ctx.fillRect(v.x - 4, v.y - 5, 8, 3)
    ctx.fillStyle = C.moss; ctx.fillRect(v.x - 5, v.y - 6, 6, 2)
    const N = 8
    let px = v.x, py = v.y
    for (let k = 1; k <= N; k++) {
        const u = k / N
        const th = theta * u * u           // whip: the tail swings widest
        const nx = v.x + Math.sin(th) * v.len * u
        const ny = v.y + Math.cos(th) * v.len * u
        // continuous braid: 1px steps, the checker IS the weave
        const steps = Math.max(1, Math.round(Math.hypot(nx - px, ny - py)))
        for (let s = 1; s <= steps; s++) {
            const bx = Math.round(px + ((nx - px) * s) / steps)
            const by = Math.round(py + ((ny - py) * s) / steps)
            ctx.fillStyle = ((k + s) % 2) ? sA : sB
            ctx.fillRect(bx, by, 2, 2)
            if (s % 4 === 0) { ctx.fillStyle = sLit; ctx.fillRect(bx - 1, by - 1, 1, 1) }   // lit rim, top-left
        }
        if (k === 3 || k === 5 || k === 7) {   // leaf pairs mid-strand
            ctx.fillStyle = sLit
            ctx.fillRect(Math.round(nx) - 3, Math.round(ny) - 1, 2, 2)
            ctx.fillRect(Math.round(nx) + 2, Math.round(ny) + 1, 2, 2)
            ctx.fillStyle = sA
            ctx.fillRect(Math.round(nx) - 2, Math.round(ny), 1, 1)
        }
        px = nx; py = ny
    }
    // leaf-knot tip — and the glint: a bright cross + halo while a seat stands
    // inside CFG.vineGrabHW/VH of it (the index reads the sim's own box; the
    // sim never sees this). The verb's affordance, on the object itself.
    const tx = Math.round(px), ty = Math.round(py)
    ctx.fillStyle = knot; ctx.fillRect(tx - 2, ty - 2, 4, 4)
    ctx.fillStyle = sLit
    ctx.fillRect(tx - 4, ty - 1, 2, 2)
    ctx.fillRect(tx + 3, ty, 2, 2)
    if (glint) {
        ctx.fillStyle = '#d8f0b8'
        ctx.fillRect(tx - 1, ty - 4, 2, 2)   // cross sparkle over the knot
        ctx.fillRect(tx - 1, ty + 3, 2, 2)
        ctx.fillRect(tx - 5, ty - 1, 2, 2)
        ctx.fillRect(tx + 4, ty - 1, 2, 2)
        ctx.fillStyle = sLit
        ctx.fillRect(tx - 3, ty - 3, 1, 1)   // halo pixels on the diagonals
        ctx.fillRect(tx + 3, ty - 3, 1, 1)
        ctx.fillRect(tx - 3, ty + 3, 1, 1)
        ctx.fillRect(tx + 3, ty + 3, 1, 1)
    }
    // rider stub: the vine tail runs to the hanging hand
    if (riderY != null) {
        ctx.fillStyle = sA
        for (let yy = Math.round(py) + 2; yy < Math.round(riderY); yy += 1) ctx.fillRect(Math.round(px), yy, 2, 2)
    }
}

// A rock shelf — one-way like the jungle walkways, but cut from the gorge wall.
export function drawLedge (ctx, l) {
    ctx.fillStyle = C.rockLo
    ctx.fillRect(l.x, l.y + 2, l.w, 9)
    ctx.fillStyle = C.rock
    ctx.fillRect(l.x, l.y, l.w, 5)
    ctx.fillStyle = C.rockHi
    ctx.fillRect(l.x + 2, l.y - 1, l.w - 4, 2)
    // moss lips, drips off the front edge
    ctx.fillStyle = C.moss
    for (let gx = l.x + 3; gx < l.x + l.w - 3; gx += 6) {
        if (h1(gx * 3.1) > 0.5) ctx.fillRect(gx, l.y - 2, 3, 2)
    }
    ctx.fillStyle = C.mossLit
    for (let gx = l.x + 5; gx < l.x + l.w - 4; gx += 11) {
        if (h1(gx * 7.9) > 0.62) ctx.fillRect(gx, l.y - 3, 2, 1)
    }
    ctx.fillStyle = 'rgba(127,184,212,0.5)'
    for (let gx = l.x + 8; gx < l.x + l.w - 6; gx += 23) {
        if (h1(gx * 1.7) > 0.5) ctx.fillRect(gx, l.y + 10, 1, 3)
    }
}

// #13437 the gorge's suspension bridge — rope-and-plank across a shelf notch,
// the cabinet's set piece in our own look language: a plank deck in the barrel
// family's wood idiom (lit top line, seams every 5px, dark under-edge), struts
// carrying a sagging hand line, a main suspension rope arcing anchor-to-anchor
// with rope hangers down to the deck, rock knobs the rope ties into at both
// ends, and the gorge's spray motes under the deck. Tick-driven spray is
// draw-only: the sim, the platform law and the hash never see a pixel.
export function drawFallsSpan (ctx, s, tick) {
    const { x0, x1, y } = s
    const w = x1 - x0
    // rock anchors: knobs at both ends the suspension rope ties into
    ctx.fillStyle = C.rockLo
    ctx.fillRect(x0 - 4, y - 2, 6, 9)
    ctx.fillRect(x1 - 2, y - 2, 6, 9)
    ctx.fillStyle = C.rock
    ctx.fillRect(x0 - 3, y - 3, 4, 5)
    ctx.fillRect(x1 - 1, y - 3, 4, 5)
    ctx.fillStyle = C.moss
    ctx.fillRect(x0 - 4, y - 4, 3, 2)
    ctx.fillRect(x1 + 1, y - 4, 3, 2)
    // the deck: lit top line, plank body, dark under-edge
    ctx.fillStyle = C.barrelBand
    ctx.fillRect(x0, y, w, 1)
    ctx.fillStyle = C.barrel
    ctx.fillRect(x0, y + 1, w, 4)
    ctx.fillStyle = C.barrelDark
    ctx.fillRect(x0, y + 5, w, 1)
    // plank seams every 5px, grain flecks hashed in (zero rng)
    ctx.fillStyle = C.barrelDark
    for (let px = x0 + 4; px < x1 - 1; px += 5) ctx.fillRect(px, y + 1, 1, 4)
    ctx.fillStyle = C.barrelBand
    for (let px = x0 + 2; px < x1 - 2; px += 9) {
        if (h1(px * 3.7) > 0.6) ctx.fillRect(px, y + 2 + ((px >> 3) % 2), 2, 1)
    }
    // struts up from the deck, carrying the sagging hand line
    ctx.fillStyle = C.trunkDark
    for (let px = x0 + 3; px < x1; px += 10) ctx.fillRect(px, y - 8, 2, 8)
    ctx.fillStyle = C.sand
    for (let px = x0 + 3; px < x1 - 1; px += 2) {
        const sag = Math.round(2 * Math.sin(Math.PI * (px - x0) / w))
        ctx.fillRect(px, y - 8 + sag, 2, 1)
    }
    // the main suspension rope: one sag from anchor to anchor, and a rope
    // hanger from it down to every strut head
    ctx.fillStyle = C.barrelDark
    const ropeY = (px) => y - 12 + Math.round(5 * Math.sin(Math.PI * (px - x0) / w))
    for (let px = x0; px <= x1; px += 2) ctx.fillRect(px, ropeY(px), 2, 1)
    for (let px = x0 + 3; px < x1; px += 10) {
        const ry = ropeY(px + 1)
        for (let yy = ry + 1; yy < y - 8; yy += 1) ctx.fillRect(px, yy, 1, 1)
    }
    // spray motes under the deck — the gorge's own breath, on the world clock
    ctx.fillStyle = 'rgba(207,232,242,0.45)'
    for (let i = 0; i < 6; i++) {
        const mx = x0 + ((i * 37 + Math.round(tick * 0.6)) % w)
        const my = y + 8 + ((i * 13 + tick) % 12)
        ctx.fillRect(Math.round(mx), Math.round(my), 1, 1)
    }
}

// The torrent at the bottom of the screen — screen space, drawn last.
export function drawWater (ctx, tick) {
    const top = 208
    const g = ctx.createLinearGradient(0, top, 0, 224)
    g.addColorStop(0, C.foam2); g.addColorStop(0.25, C.waterTop); g.addColorStop(1, C.waterLo)
    ctx.fillStyle = g
    ctx.fillRect(0, top, 384, 16)
    // wave crests
    ctx.fillStyle = C.foam
    for (let x = 0; x < 384; x += 8) {
        const bob = Math.sin(tick / 6 + x / 9) * 1.6
        ctx.fillRect(x, Math.round(top + bob), 5, 2)
    }
    ctx.fillStyle = 'rgba(207,232,242,0.45)'
    for (let x = 2; x < 384; x += 13) {
        const bob = Math.sin(tick / 5 + x / 7 + 2) * 1.2
        ctx.fillRect(x + ((tick % 13) - 6), Math.round(top + 4 + bob), 3, 1)
    }
}

// #12996 THE HANGAR BAY — the place behind the door. The cabinet's hangar is
// the fortress's air-armory: the bay that houses the roster #2917 sends into
// the sky. Drawn inside the mouth and UNDER the shutter, so the door's own
// grind uncovers it bottom-up — cradles and parked hulls first, the glow
// after: the first things the player sees of the bay are the hulls it exists
// to feed. Every tone is dark steel that reads against both the unlit bay and
// the lit throat; the lit rims face top-left (the moon law). The read is pure
// (hangarBayRead): zero gs.r, zero new state, presentation outside the
// referee (#3035 idiom) — the bay can neither lie to the player nor drift
// from the sim, and the bastion's sealed mouth never calls it at all (#12994:
// the battery IS its air layer — the family's distinction stays readable).
function drawHangarBay (ctx, hx, bay) {
    const L = hx - 15
    const dark = bay.dark                    // the cascade: the armory's lights are out
    const heat = bay.heat >= 1 && !dark      // the glow notched down toward the core
    // back wall band with its top-lit rim (the moon law) — the bay's depth
    ctx.fillStyle = dark ? '#0a0e14' : '#10161f'
    ctx.fillRect(L + 1, 18, 28, 3)
    if (!dark) {
        ctx.fillStyle = '#1d2733'
        ctx.fillRect(L + 2, 18, 26, 1)       // lit rim on the band
    }
    // ordnance rack on the left wall — the rail and its three rounds
    ctx.fillStyle = dark ? '#131a24' : '#243040'
    ctx.fillRect(L + 2, 19, 1, 8)
    ctx.fillStyle = dark ? '#1a2230' : '#3a4656'
    for (let i = 0; i < 3; i++) ctx.fillRect(L + 3, 20 + i * 3, 2, 2)
    // fuel line from the ceiling rail down past the far cradle
    ctx.fillStyle = dark ? '#161e29' : '#2b3644'
    ctx.fillRect(L + 27, 18, 1, 9)
    if (heat) { ctx.fillStyle = '#5a2a10'; ctx.fillRect(L + 27, 22, 1, 2) } // heat shimmer on the line
    // cradle rails — the floor the roster rests on, saddles included. They sit
    // ABOVE the throat's ember line so the glow stays the bay's floor light.
    ctx.fillStyle = dark ? '#141b26' : '#2b3644'
    ctx.fillRect(L + 2, 27, 26, 1)
    ctx.fillStyle = dark ? '#10161f' : '#1d2733'
    ctx.fillRect(L + 2, 28, 26, 1)
    ctx.fillStyle = dark ? '#182030' : '#39424e'
    for (const sx of [5, 11, 19, 25]) ctx.fillRect(L + sx, 26, 1, 2)
    // the parked roster — hull noses on the cradles, nose left (the airframe's
    // stance), engines cold. One full nose and one at the bay's far side: the
    // armory is deep, and the schedule keeps sending more.
    parkedNose(ctx, L + 6, 21, dark, heat)
    parkedNose(ctx, L + 18, 21, dark, heat)
}

// one parked hull's nose at rest — the #2917 airframe's front third: nose cap,
// armour slab with its lit spine, deep keel, cold canopy glass, belly gun pod.
// At rest the glass catches no sky and the nacelles' exhaust is cold — the
// flight idiom's flicker belongs to the sortie, not the cradle.
function parkedNose (ctx, x, y, dark, heat) {
    ctx.fillStyle = dark ? '#1a2230' : '#39424e'
    ctx.fillRect(x, y + 2, 9, 4)             // fuselage slab
    ctx.fillStyle = dark ? '#232d3d' : '#454e5c'
    ctx.fillRect(x, y + 2, 9, 1)             // lit spine (top edge — the moon law)
    ctx.fillStyle = dark ? '#10161f' : '#2b313c'
    ctx.fillRect(x, y + 5, 9, 1)             // deep keel
    ctx.fillStyle = dark ? '#141b26' : '#20242c'
    ctx.fillRect(x - 1, y + 3, 1, 3)         // nose cap
    ctx.fillStyle = dark ? '#16232e' : (heat ? '#3a5a70' : '#2a4a5e')
    ctx.fillRect(x + 1, y + 3, 3, 2)         // canopy glass — cold at rest
    ctx.fillStyle = dark ? '#141b26' : '#3c4650'
    ctx.fillRect(x + 2, y + 6, 3, 1)         // belly gun pod, at rest on the saddle
}

// The fortress gate: the wall right of the arena, cannon emplacements, the
// spawn door, and the core — armored while its shutter rides, a red furnace
// when it opens (stage 1's real finish).
export function drawGateStructure (ctx, boss, tick) {
    const open = (boss.coreT % CFG.coreCycle) < CFG.coreOpen
    // wall blocks the whole right reach
    ctx.fillStyle = C.steelLo
    ctx.fillRect(168, 16, 216, 134)
    ctx.fillStyle = C.steel
    for (let ry = 0; ry < 7; ry++) {
        for (let rx = 0; rx < 9; rx++) {
            const off = (ry % 2) * 12
            ctx.fillRect(170 + rx * 24 + off, 18 + ry * 19, 22, 17)
        }
    }
    ctx.fillStyle = C.steelLit
    ctx.fillRect(168, 16, 216, 2)
    ctx.fillStyle = C.rust
    for (let i = 0; i < 8; i++) {
        const rx = 174 + Math.floor(h1(i * 13.7) * 200)
        const ry = 22 + Math.floor(h1(i * 9.1) * 118)
        ctx.fillRect(rx, ry, 2 + Math.floor(h1(i * 3.3) * 3), 1)
    }
    // bolts along the wall face
    ctx.fillStyle = C.steelLit
    for (let by = 24; by < 148; by += 22) { ctx.fillRect(172, by, 2, 2); ctx.fillRect(378, by, 2, 2) }
    // cannon emplacements — #2880: a caved housing reads ruined. Live slab
    // keeps the armour law look (and cracks over half its HP, so the dents
    // are visible before the cave); a wreck is a blackened slab with a
    // collapsed muzzle, ember flicker in the hole and a rising smoke wisp.
    for (const g of boss.guns) {
        ctx.fillStyle = C.rockLo
        ctx.fillRect(g.x - 11, g.y - 9, 22, 18)
        if (!g.dead && g.hp <= CFG.gunHp / 2) {
            ctx.fillStyle = C.rockDeep // spalled concrete toward the muzzle
            ctx.fillRect(g.x - 9, g.y - 7, 4 + (g.hp & 1), 3)
            ctx.fillRect(g.x + 3, g.y + 2, 5, 3)
            ctx.fillRect(g.x - 2, g.y - 8, 2, 2)
        }
        ctx.fillStyle = '#141820'
        ctx.fillRect(g.x - 7, g.y - 5, 14, 10)
        if (g.dead) {
            ctx.fillStyle = C.rust // soot ring around the blown muzzle
            ctx.fillRect(g.x - 8, g.y - 6, 16, 2)
            ctx.fillRect(g.x - 8, g.y + 4, 16, 2)
            ctx.fillStyle = C.rockDeep // collapsed barrel stub in the opening
            ctx.fillRect(g.x - 4, g.y - 3, 6, 6)
            if (Math.floor(tick / 7 + g.x) % 3 === 0) { // dying ember in the hole
                ctx.fillStyle = '#b34a1e'
                ctx.fillRect(g.x - 2, g.y - 1, 3, 2)
            }
            const sp = tick % 48 // one thin smoke wisp, anchored, rising
            for (let i = 0; i < 3; i++) {
                const a = (sp + i * 16) % 48
                if (a > 40) continue
                ctx.fillStyle = a < 16 ? '#6a707a' : '#454c58'
                ctx.fillRect(g.x - 2 + Math.floor(Math.sin((a + g.x) / 6) * 2), g.y - 10 - a, 2, 2)
            }
        } else {
            ctx.fillStyle = recharging(g, tick) ? '#ff8c1a' : '#3c4650'
            ctx.fillRect(g.x - 2, g.y - 2, 5, 4)
        }
    }
    // spawn doors: the arch in the gate wall, and a rock postern in the left cliff
    const d = boss.doors[0]
    ctx.fillStyle = '#10141c'
    ctx.fillRect(d.x - 14, d.y - 34, 28, 34)
    ctx.fillStyle = C.steelLo
    ctx.fillRect(d.x - 16, d.y - 36, 32, 3)
    ctx.fillStyle = open ? '#e23b2e' : '#5a201c'
    ctx.fillRect(d.x - 14, d.y - 34, 28, 2)
    const d2 = boss.doors[1]
    ctx.fillStyle = '#0c1118'
    ctx.fillRect(d2.x - 4, d2.y - 30, 22, 30)
    ctx.fillStyle = C.rockLo
    ctx.fillRect(d2.x - 6, d2.y - 32, 26, 3)
    ctx.fillStyle = C.rockHi
    ctx.fillRect(d2.x - 6, d2.y - 32, 8, 2)
    // #2917 THE HANGAR MOUTH — the sortie's telegraph. The attack is always
    // announced by the door: the ribbed shutter grinds up into the lintel
    // (rise/fall eased by the open-count, integer steps keep the pixel grid),
    // a hazard-chevron lintel over the bay, a red beacon cycling while the
    // hydraulic runs, and the bay floor glows when the throat is open.
    {
        const hx = CFG.gsHangarX
        // #12996 the place's law — one pure read of referee truth (the door's
        // grind, the core's heat, the cascade's dark, the family's sealed law).
        const bay = hangarBayRead(boss)
        const f = bay.reveal
        // bay interior; the lit throat line rides the rising door
        ctx.fillStyle = '#0c1118'
        ctx.fillRect(hx - 15, 16, 30, 18)
        if (f > 0.05 && !bay.dark) {
            const rh = Math.round(15 * f)
            // the heat law: as the core weakens the throat's glow notches down
            // toward the core — the escalation reads off the bay (#12994's idiom)
            ctx.fillStyle = bay.heat >= 1 ? '#241206' : '#2b1c0c'
            ctx.fillRect(hx - 13, 16, 26, rh)
            ctx.fillStyle = bay.heat >= 1 ? '#8a3a12' : '#b3541e'
            ctx.fillRect(hx - 13, 16 + rh - 2, 26, 2)
            ctx.fillStyle = '#5a616c'
            ctx.fillRect(hx - 13, 17, 26, 1) // ceiling rail the door rides on
        } else if (f > 0.05) {
            // the cascade: the throat goes dark with the blown mouth — the
            // armory's lights are out when the heart is (#2917: the sky empties)
            ctx.fillStyle = '#0a0e14'
            ctx.fillRect(hx - 13, 16, 26, Math.round(15 * f))
            ctx.fillStyle = '#5a616c'
            ctx.fillRect(hx - 13, 17, 26, 1)
        }
        // #12996 the armory inside the bay — drawn OVER the throat's glow (the
        // hulls and cradles stand in front of the bay's own light) and UNDER
        // the shutter, so the door's grind uncovers the roster bottom-up:
        // cradles and parked hulls first, the glow after (see drawHangarBay).
        drawHangarBay(ctx, hx, bay)
        // the shutter itself — steel ribs, gritty bottom edge
        const dh = 16 - Math.round(15 * f)
        if (dh > 0) {
            ctx.fillStyle = C.steelLo
            ctx.fillRect(hx - 14, 17, 28, dh)
            ctx.fillStyle = C.steel
            for (let sy = 18; sy < 17 + dh; sy += 4) ctx.fillRect(hx - 14, sy, 28, 2)
            ctx.fillStyle = C.rust
            ctx.fillRect(hx - 14, 17 + dh - 1, 28, 1)
        }
        // hazard chevrons on the steel lintel
        ctx.fillStyle = C.steelLit
        ctx.fillRect(hx - 16, 13, 32, 3)
        ctx.fillStyle = C.gold
        for (let cx = 0; cx < 8; cx++) if (cx % 2 === 0) ctx.fillRect(hx - 15 + cx * 4, 14, 2, 2)
        // warning beacon while a sortie is grinding or due — the read's own
        // live law, verbatim (#2917's tell, unchanged)
        ctx.fillStyle = bay.live && Math.floor(tick / 4) % 2 === 0 ? '#ff3b30' : '#4a201c'
        ctx.fillRect(hx - 1, 9, 3, 3)
    }
    // the core housing
    ctx.fillStyle = C.rockLo
    ctx.fillRect(176, 74, 48, 44)
    ctx.fillStyle = C.steelLo
    ctx.fillRect(180, 78, 40, 36)
    if (open) {
        const pulse = Math.floor(tick / 6) % 2
        ctx.fillStyle = pulse ? C.coreRed : '#ff6a4a'
        ctx.fillRect(186, 84, 28, 24)
        ctx.fillStyle = '#ffd0a0'
        ctx.fillRect(192 + Math.floor(h1(tick % 7) * 8), 90 + Math.floor(h1(tick % 5) * 8), 4, 4)
        ctx.fillStyle = C.coreDark
        ctx.fillRect(186, 84, 28, 2); ctx.fillRect(186, 106, 28, 2)
    } else {
        ctx.fillStyle = C.shutter
        ctx.fillRect(184, 82, 32, 28)
        ctx.fillStyle = C.shutterLit
        for (let sy = 84; sy < 110; sy += 4) ctx.fillRect(184, sy, 32, 2)
        ctx.fillStyle = '#20242c'
        ctx.fillRect(198, 82, 4, 28)
    }
    // damage cracks as the core weakens
    if (boss.core <= CFG.coreHp - 3) {
        ctx.fillStyle = '#20242c'
        ctx.fillRect(178, 80, 1, 30); ctx.fillRect(222, 76, 1, 26)
    }
    if (boss.core <= CFG.coreHp / 2) {
        ctx.fillStyle = '#ff8c1a'
        for (let i = 0; i < 3; i++) ctx.fillRect(178 + Math.floor(h1(i * 17.3 + (tick >> 4)) * 40), 76 + Math.floor(h1(i * 7.9) * 30), 2, 2)
    }
}

function recharging (g, tick) { return g.t < 24 && Math.floor(tick / 3) % 2 === 0 }

// #12994 THE BASTION — the gun family's second member: the wall face itself as
// a battery. Same fortress, same palette, same shuttered core (the family
// shares its weak point) — but the body reads differently: three staggered
// barrel mounts instead of two cannon housings, each MOUTH-GLOWING for its
// whole telegraph window before a round leaves (the #2917 law made visible:
// nothing is ever born on screen — the glow IS the tell), hazard chevrons on
// the mounts once the phase law opens (gold at phase 2, red at phase 3 — the
// escalation is readable off the wall), and the hangar mouth SEALED SHUT: the
// battery is this boss's air layer, so the bay never grinds and the beacon
// stays dark. The caved-mount idiom is the gate's (#2880): soot ring,
// collapsed stub, dying ember, rising smoke.
// #13438 the bastion's module grid: two staggered courses of boxed seats
// across the shaft face — the face's own brickwork language — seating the
// three pinned mounts and leaving the open seats unlit. Art-only: the seats
// are draw-side; the mounts' law (positions, countdowns, telegraph) never
// sees them, so gs.r and stateHash are untouched and the 12-seed sweep
// cannot know they exist. The open seats stay dark on purpose: a seat with
// no mount has no state to report, and a lit eye there would be a false
// target — the ladder reads the mounts only (#13156's law, fairness kept).
const BATT_SEATS = [
    { x: 184, y: 24 }, { x: 296, y: 24 }, { x: 328, y: 24 }, { x: 360, y: 24 },
    { x: 252, y: 44 }, { x: 284, y: 44 }, { x: 316, y: 44 }, { x: 348, y: 44 },
    { x: 248, y: 88 }, { x: 280, y: 88 }, { x: 352, y: 88 },
]

export function drawBastionStructure (ctx, boss, tick) {
    const open = (boss.coreT % boss.cycle) < boss.openWin
    // wall blocks the whole right reach — the same fortress the gate wears
    ctx.fillStyle = C.steelLo
    ctx.fillRect(168, 16, 216, 134)
    ctx.fillStyle = C.steel
    for (let ry = 0; ry < 7; ry++) {
        for (let rx = 0; rx < 9; rx++) {
            const off = (ry % 2) * 12
            ctx.fillRect(170 + rx * 24 + off, 18 + ry * 19, 22, 17)
        }
    }
    ctx.fillStyle = C.steelLit
    ctx.fillRect(168, 16, 216, 2)
    ctx.fillStyle = C.rust
    for (let i = 0; i < 8; i++) {
        const rx = 174 + Math.floor(h1(i * 13.7) * 200)
        const ry = 22 + Math.floor(h1(i * 9.1) * 118)
        ctx.fillRect(rx, ry, 2 + Math.floor(h1(i * 3.3) * 3), 1)
    }
    // bolts along the wall face
    ctx.fillStyle = C.steelLit
    for (let by = 24; by < 148; by += 22) { ctx.fillRect(172, by, 2, 2); ctx.fillRect(378, by, 2, 2) }
    // #13438 the open seats — boxed housings with an UNLIT socket: the grid
    // reads as a battery of states between volleys, and the dark sockets say
    // "no mount here" without ever competing with a live eye.
    for (const s of BATT_SEATS) {
        ctx.fillStyle = C.steelLo
        ctx.fillRect(s.x - 14, s.y - 8, 28, 18)
        ctx.fillStyle = C.steel
        ctx.fillRect(s.x - 14, s.y - 8, 28, 1)
        ctx.fillStyle = C.rockDeep
        ctx.fillRect(s.x - 11, s.y - 5, 22, 12)
        ctx.fillStyle = '#0a0e14'
        ctx.fillRect(s.x + 1, s.y - 3, 7, 6)
        ctx.fillStyle = C.steelLo
        ctx.fillRect(s.x + 1, s.y - 4, 7, 1)
        ctx.fillStyle = C.rockLo
        ctx.fillRect(s.x - 9, s.y - 2, 6, 1)
        ctx.fillRect(s.x - 9, s.y + 1, 6, 1)
    }
    // the battery — the mounts SEATED in the module grid (#13438), each with
    // its own telegraph glow
    const ph = boss.phase || 1
    for (const g of boss.guns) {
        // the seat frame — the same boxed language the open seats wear
        ctx.fillStyle = C.steelLo
        ctx.fillRect(g.x - 14, g.y - 8, 28, 18)
        ctx.fillStyle = C.steel
        ctx.fillRect(g.x - 14, g.y - 8, 28, 1)
        // mount housing: a slab inside the seat frame — a battery mount
        ctx.fillStyle = C.rockLo
        ctx.fillRect(g.x - 13, g.y - 7, 26, 15)
        ctx.fillStyle = C.rockDeep
        ctx.fillRect(g.x - 13, g.y + 5, 26, 3)
        // phase chevrons on the mount's lintel — the escalation reads off the wall
        if (ph >= 2 && !g.dead) {
            ctx.fillStyle = ph >= 3 ? '#e23b2e' : C.gold
            for (let cx = 0; cx < 6; cx++) if (cx % 2 === 0) ctx.fillRect(g.x - 12 + cx * 4, g.y - 11, 3, 2)
        }
        if (!g.dead && g.hp <= boss.gunHp / 2) {
            // spalled concrete toward the muzzle (the gate's dent language)
            ctx.fillStyle = C.rockDeep
            ctx.fillRect(g.x - 10, g.y - 6, 4 + (g.hp & 1), 3)
            ctx.fillRect(g.x + 4, g.y + 1, 5, 3)
        }
        // the bore
        ctx.fillStyle = '#141820'
        ctx.fillRect(g.x - 8, g.y - 4, 16, 8)
        if (g.dead) {
            // a caved mount reads ruined — the #2880 idiom, verbatim family
            ctx.fillStyle = C.rust
            ctx.fillRect(g.x - 9, g.y - 5, 18, 2)
            ctx.fillRect(g.x - 9, g.y + 3, 18, 2)
            ctx.fillStyle = C.rockDeep
            ctx.fillRect(g.x - 4, g.y - 2, 6, 5)
            if (Math.floor(tick / 7 + g.x) % 3 === 0) {
                ctx.fillStyle = '#b34a1e'
                ctx.fillRect(g.x - 2, g.y - 1, 3, 2)
            }
            const sp = tick % 48
            for (let i = 0; i < 3; i++) {
                const a = (sp + i * 16) % 48
                if (a > 40) continue
                ctx.fillStyle = a < 16 ? '#6a707a' : '#454c58'
                ctx.fillRect(g.x - 2 + Math.floor(Math.sin((a + g.x) / 6) * 2), g.y - 9 - a, 2, 2)
            }
        } else {
            // THE TELEGRAPH — the mouth glows for the whole window before the
            // round leaves (battTele ticks, phase-widened): the shot is never
            // born in the dark. Blink cadence is the gate's own (#2880 family).
            // #13156 the state eye — the cabinet's modules wear a lit eye at
            // rest (clip boss-gate-core), so the wall reads as a pattern
            // between volleys instead of blank rock. The ladder reads the
            // mount's own countdown through battEyeState: dim cool at rest,
            // a warming amber as the round approaches, the hot blink inside
            // the pinned fire window (the law above, untouched), and no eye
            // at all on a caved mount — the charred stub is the dead read.
            const eye = battEyeState(g, boss.battTele || 24)
            if (eye === 'hot') {
                const hot = Math.floor(tick / 3) % 2 === 0
                ctx.fillStyle = hot ? '#ff8c1a' : '#ffb347'
                ctx.fillRect(g.x + 2, g.y - 3, 6, 6)
                ctx.fillStyle = hot ? '#ffd23c' : '#ff8c1a'
                ctx.fillRect(g.x + 4, g.y - 1, 4, 3)
            } else if (eye === 'warm') {
                ctx.fillStyle = '#7a4c14'
                ctx.fillRect(g.x + 1, g.y - 3, 7, 6)
                ctx.fillStyle = '#c07a1e'
                ctx.fillRect(g.x + 2, g.y - 2, 5, 4)
                ctx.fillStyle = '#ffd23c'
                ctx.fillRect(g.x + 3, g.y - 1, 2, 2)
            } else {
                ctx.fillStyle = '#101820'
                ctx.fillRect(g.x + 1, g.y - 3, 7, 6)
                ctx.fillStyle = '#2c5871'
                ctx.fillRect(g.x + 2, g.y - 2, 5, 4)
                ctx.fillStyle = '#3f7fa0'
                ctx.fillRect(g.x + 3, g.y - 1, 2, 2)
            }
        }
    }
    // spawn doors — the family's two (same posts, same arch)
    const d = boss.doors[0]
    ctx.fillStyle = '#10141c'
    ctx.fillRect(d.x - 14, d.y - 34, 28, 34)
    ctx.fillStyle = C.steelLo
    ctx.fillRect(d.x - 16, d.y - 36, 32, 3)
    ctx.fillStyle = open ? '#e23b2e' : '#5a201c'
    ctx.fillRect(d.x - 14, d.y - 34, 28, 2)
    const d2 = boss.doors[1]
    ctx.fillStyle = '#0c1118'
    ctx.fillRect(d2.x - 4, d2.y - 30, 22, 30)
    ctx.fillStyle = C.rockLo
    ctx.fillRect(d2.x - 6, d2.y - 32, 26, 3)
    ctx.fillStyle = C.rockHi
    ctx.fillRect(d2.x - 6, d2.y - 32, 8, 2)
    // the hangar mouth — SEALED for the bastion: the bay interior, the shutter
    // fully down (no grind to read), the beacon dark. The battery is the air
    // layer (#2917's density lesson), so the sky belongs to nobody here.
    {
        const hx = CFG.gsHangarX
        ctx.fillStyle = '#0c1118'
        ctx.fillRect(hx - 15, 16, 30, 18)
        ctx.fillStyle = C.steelLo
        ctx.fillRect(hx - 14, 17, 28, 16)
        ctx.fillStyle = C.steel
        for (let sy = 18; sy < 33; sy += 4) ctx.fillRect(hx - 14, sy, 28, 2)
        ctx.fillStyle = C.rust
        ctx.fillRect(hx - 14, 32, 28, 1)
        ctx.fillStyle = C.steelLit
        ctx.fillRect(hx - 16, 13, 32, 3)
        ctx.fillStyle = C.gold
        for (let cx = 0; cx < 8; cx++) if (cx % 2 === 0) ctx.fillRect(hx - 15 + cx * 4, 14, 2, 2)
        ctx.fillStyle = '#4a201c'   // the dark beacon — nothing to warn of
        ctx.fillRect(hx - 1, 9, 3, 3)
    }
    // the core housing — the family's weak point, at the gate's exact place
    ctx.fillStyle = C.rockLo
    ctx.fillRect(176, 74, 48, 44)
    ctx.fillStyle = C.steelLo
    ctx.fillRect(180, 78, 40, 36)
    if (open) {
        const pulse = Math.floor(tick / 6) % 2
        ctx.fillStyle = pulse ? C.coreRed : '#ff6a4a'
        ctx.fillRect(186, 84, 28, 24)
        ctx.fillStyle = '#ffd0a0'
        ctx.fillRect(192 + Math.floor(h1(tick % 7) * 8), 90 + Math.floor(h1(tick % 5) * 8), 4, 4)
        ctx.fillStyle = C.coreDark
        ctx.fillRect(186, 84, 28, 2); ctx.fillRect(186, 106, 28, 2)
    } else {
        ctx.fillStyle = C.shutter
        ctx.fillRect(184, 82, 32, 28)
        ctx.fillStyle = C.shutterLit
        for (let sy = 84; sy < 110; sy += 4) ctx.fillRect(184, sy, 32, 2)
        ctx.fillStyle = '#20242c'
        ctx.fillRect(198, 82, 4, 28)
    }
    // damage cracks as the core weakens — keyed to the ROSTER's core health
    // (the bastion rides 12, the gate 8; the cracks mean the same fraction)
    if (boss.core <= boss.coreHp - 3) {
        ctx.fillStyle = '#20242c'
        ctx.fillRect(178, 80, 1, 30); ctx.fillRect(222, 76, 1, 26)
    }
    if (boss.core <= boss.coreHp / 2) {
        ctx.fillStyle = '#ff8c1a'
        for (let i = 0; i < 3; i++) ctx.fillRect(178 + Math.floor(h1(i * 17.3 + (tick >> 4)) * 40), 76 + Math.floor(h1(i * 7.9) * 30), 2, 2)
    }
}

// the arena floor before the gate (falls phase draws it as a full-width shelf)

// ---------------------------------------------------------------------------
// #13184 THE BOSS SHAFT — the sealed room. The cabinet's boss-gate-core shaft
// is an interior: a chamber wall, side pillars, a floor, no sky. We staged the
// same fight on an open deck over the gorge's water band, girder void and all
// — the run's climax read as weather, not as the base's heart. Now the arena
// is sealed: a far-shadow room (no cascade, no spray, no water band), room
// framing (a left pilaster, a recessed chamber wall the postern is socketed
// into, a ceiling beam the gate wall hangs from), and a closed deck underside
// — the floor is the room's floor, not a plank over a void. Draw-only: the
// sim, the hash surface and the honest-band geometry never see a pixel, and
// the 12-seed sweep never learns the walls exist. The look is our own — the
// gate wall's steel grammar (blocks, bolts, rust, lit top-left rims) recessed
// one depth behind the fight, and the hull's conduit pulse (#12993) as the
// room's one live tell, dim enough that the boss's own telegraphs stay the
// loudest reads on the screen.
// ---------------------------------------------------------------------------
const SH = {
    void: '#070a10', deep: '#0e141c', wall: '#161e28', wallLit: '#2a3542',
    seam: '#0a0f16', bolt: '#39434e', pil: '#1d2631', pilLit: '#414d59',
    beam: '#0c1118', sub: '#10161d', subLit: '#222c37',
    // the hull's conduit grammar (#12993) — the same machine's pulse
    conduit: '#3fe0f0', conduitDim: '#155e6c',
}

// The sealed room — screen space, in place of the canyon sky while the boss
// lives. No waterfall, no spray, no water band: the shaft is the base's heart.
export function drawShaftRoom (ctx, tick) {
    // the sealed far shadow — dark top to bottom, no horizon to read as sky
    const g = ctx.createLinearGradient(0, 0, 0, 224)
    g.addColorStop(0, SH.void); g.addColorStop(0.55, SH.deep); g.addColorStop(1, SH.void)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 384, 224)
    // the chamber wall — the room's far face, recessed one depth behind the
    // gate wall; the postern (x 10-36) reads as socketed into it
    ctx.fillStyle = SH.wall
    ctx.fillRect(10, 16, 158, 134)
    // recessed panels: a seam grid with a lit inner rim on each panel's
    // top-left face (the moon law) so the wall reads as plate, not paint
    ctx.fillStyle = SH.seam
    for (let sx = 50; sx < 168; sx += 40) ctx.fillRect(sx, 16, 1, 134)
    for (let sy = 50; sy < 150; sy += 34) ctx.fillRect(10, sy, 158, 1)
    ctx.fillStyle = SH.wallLit
    ctx.fillRect(10, 16, 158, 1)                                            // wall top rim
    for (let sy = 50; sy < 150; sy += 34) ctx.fillRect(10, sy + 1, 158, 1)  // band top rims
    ctx.fillRect(10, 16, 1, 134)                                            // wall left rim
    for (let sx = 50; sx < 168; sx += 40) ctx.fillRect(sx + 1, 17, 1, 133)  // column left rims
    ctx.fillStyle = SH.bolt
    for (let by = 26; by < 146; by += 24) { ctx.fillRect(14, by, 2, 2); ctx.fillRect(162, by, 2, 2) }
    // rust streaks — the gate wall's own idiom, sparser on the far face
    ctx.fillStyle = C.rust
    for (let i = 0; i < 5; i++) {
        const rx = 20 + Math.floor(h1(i * 17.1) * 140)
        const ry = 24 + Math.floor(h1(i * 9.7) * 110)
        ctx.fillRect(rx, ry, 1 + Math.floor(h1(i * 3.9) * 2), 3 + Math.floor(h1(i * 5.3) * 5))
    }
    // two lit conduit sockets on the far face — the room's interior light,
    // and the conduit pulse between them: the machine's breath, dim enough
    // that the boss's telegraphs stay the loudest reads
    const pulse = 0.5 + 0.5 * Math.sin(tick / 34)
    ctx.fillStyle = SH.conduitDim
    ctx.fillRect(10, 70, 158, 2)
    ctx.globalAlpha = 0.10 + 0.10 * pulse
    ctx.fillStyle = SH.conduit
    ctx.fillRect(10, 71, 158, 1)
    ctx.globalAlpha = 1
    for (const nx of [46, 130]) {
        ctx.fillStyle = SH.seam
        ctx.fillRect(nx - 1, 66, 8, 8)
        ctx.globalAlpha = 0.30 + 0.25 * pulse
        ctx.fillStyle = SH.conduit
        ctx.fillRect(nx, 67, 6, 6)
        ctx.globalAlpha = 1
    }
    // the ceiling beam — closes the room overhead; the gate wall and the
    // hangar lintel hang from it
    ctx.fillStyle = SH.beam
    ctx.fillRect(0, 0, 384, 16)
    ctx.fillStyle = SH.seam
    ctx.fillRect(0, 14, 384, 2)
    ctx.fillStyle = SH.bolt
    for (let rx = 6; rx < 384; rx += 24) ctx.fillRect(rx, 6, 2, 2)
    ctx.fillStyle = SH.wallLit
    for (let rx = 6; rx < 384; rx += 96) ctx.fillRect(rx, 0, 48, 1)
    // the left pilaster — the room's left frame (the postern keeps x 10-36)
    ctx.fillStyle = SH.pil
    ctx.fillRect(0, 0, 10, 224)
    ctx.fillStyle = SH.pilLit
    ctx.fillRect(0, 0, 2, 224)     // lit left edge
    ctx.fillRect(0, 0, 10, 2)      // lit top cap
    ctx.fillStyle = SH.seam
    for (let jy = 24; jy < 224; jy += 32) ctx.fillRect(0, jy, 10, 1)   // joint seams
    ctx.fillStyle = SH.bolt
    for (let by = 10; by < 224; by += 32) ctx.fillRect(5, by, 2, 2)
    // joint brackets — the column's own plates, lit on the top-left face
    ctx.fillStyle = SH.pilLit
    for (let jy = 56; jy < 224; jy += 64) ctx.fillRect(2, jy, 6, 2)
}

// The deck's closed underside — world space, drawn AFTER the ledges: the
// arena floor becomes the room's floor and the void below it a sealed
// substructure (panels, a truss rail, the conduit under the lip). The climb
// ledges under the floor line stay behind it — they are the gorge the run
// came through, not part of the room.
export function drawShaftSeal (ctx, tick) {
    const y0 = CFG.bossFloor + 9   // the deck's front edge; the seal takes it
    ctx.fillStyle = SH.sub
    ctx.fillRect(0, y0, 384, 240 - y0)
    ctx.fillStyle = SH.seam
    ctx.fillRect(0, y0, 384, 2)    // the deck edge's shadow line
    ctx.fillStyle = SH.subLit
    for (let sx = 0; sx < 384; sx += 64) ctx.fillRect(sx, y0 + 2, 1, 240 - y0 - 2)
    // truss rail + bolts — the substructure's own skeleton
    ctx.fillStyle = SH.subLit
    ctx.fillRect(0, y0 + 22, 384, 2)
    ctx.fillStyle = SH.bolt
    for (let sx = 8; sx < 384; sx += 32) ctx.fillRect(sx, y0 + 12, 2, 2)
    // the conduit under the deck lip — the machine's pulse, a walkable read
    const pulse = 0.5 + 0.5 * Math.sin(tick / 28)
    ctx.globalAlpha = 0.16 + 0.14 * pulse
    ctx.fillStyle = SH.conduitDim
    ctx.fillRect(0, y0 + 5, 384, 2)
    ctx.globalAlpha = 1
}

// ---------------------------------------------------------------------------
// #12993 the HULL — the alien interior beyond the gate. Not the jungle's
// viridian and not the gate's steel: the machine's own flesh. Plum-charcoal
// plating, cyan conduit glow running the ribs, and the heart — a crimson
// core in an armored shutter: OPEN it bleeds light, SHUT it hides behind
// plates with a seam that still glows. The breach door at the left edge is
// the scorched frame the run came through; the deck is the same walkable
// line the jungle wears (y = CFG.ground), re-skinned as plating.
// ---------------------------------------------------------------------------
const HC = {
    void: '#0d060e', deep: '#160a18', plate: '#221226', plateLit: '#33203a',
    seam: '#3d2844', rib: '#2a1830', ribLit: '#4a2c52',
    conduit: '#3fe0f0', conduitDim: '#155e6c',
    heart: '#ff3b5c', heartHot: '#ff9c7a', heartDeep: '#8a1030',
    armor: '#2c1a2e', armorLit: '#452a48',
    scorch: '#0a0508', ember: '#ff6a2a',
}
const hullH1 = (i) => (((i * 7919) >>> 0) % 997) / 997

export function drawHullBackdrop (ctx, cam, tick) {
    const W = ctx.canvas.width, H = ctx.canvas.height
    // the void above the deck: a plum gradient, darkest at the ceiling
    const g = ctx.createLinearGradient(0, 0, 0, H)
    g.addColorStop(0, HC.void); g.addColorStop(0.62, HC.deep); g.addColorStop(1, HC.plate)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    // far rib columns — slow parallax, the interior's skeleton
    const far = -((cam * 0.3) % 176)
    for (let x = far - 176; x < W + 176; x += 176) {
        ctx.fillStyle = HC.void
        ctx.fillRect(Math.round(x), 0, 30, H)
        ctx.fillStyle = HC.deep
        ctx.fillRect(Math.round(x) + 26, 0, 4, H)
    }
    // mid conduits — cyan veins at two heights, breathing with the tick
    const pulse = 0.5 + 0.5 * Math.sin(tick / 34)
    ctx.globalAlpha = 0.24 + 0.2 * pulse
    ctx.fillStyle = HC.conduitDim
    ctx.fillRect(0, 58, W, 2)
    ctx.fillRect(0, 96, W, 1)
    ctx.globalAlpha = 0.1 + 0.14 * pulse
    ctx.fillStyle = HC.conduit
    ctx.fillRect(0, 59, W, 1)
    ctx.globalAlpha = 1
    // near plating band — plate seams scrolling with the camera
    const near = -((cam * 0.62) % 96)
    ctx.fillStyle = HC.plate
    for (let x = near - 96; x < W + 96; x += 96) {
        ctx.fillRect(Math.round(x), 118, 94, 78)
        ctx.fillStyle = HC.seam
        ctx.fillRect(Math.round(x), 118, 94, 2)
        ctx.fillRect(Math.round(x) + 92, 118, 2, 78)
        ctx.fillStyle = HC.plate
        // conduit node every third plate — a lit socket in the wall
        if (Math.round((x + cam * 0.62) / 96) % 3 === 0) {
            ctx.globalAlpha = 0.4 + 0.3 * pulse
            ctx.fillStyle = HC.conduit
            ctx.fillRect(Math.round(x) + 44, 148, 6, 6)
            ctx.globalAlpha = 1
        }
        ctx.fillStyle = HC.plate
    }
    // garrison silhouettes behind glass panels — the machine's populated interior
    const garrisonX = -((cam * 0.45) % 128)
    for (let x = garrisonX - 128; x < W + 128; x += 128) {
        const px = Math.round(x)
        // glass panel frame
        ctx.fillStyle = HC.seam
        ctx.fillRect(px + 8, 128, 48, 42)
        // glass interior — dark void with faint cyan edge glow
        ctx.fillStyle = HC.void
        ctx.fillRect(px + 10, 130, 44, 38)
        ctx.globalAlpha = 0.15 + 0.1 * pulse
        ctx.fillStyle = HC.conduit
        ctx.fillRect(px + 10, 130, 44, 1)
        ctx.fillRect(px + 10, 167, 44, 1)
        ctx.globalAlpha = 1
        // garrison silhouettes — two standing figures, one kneeling
        ctx.fillStyle = '#0a0408'
        // left figure (standing)
        ctx.fillRect(px + 16, 142, 6, 24)
        ctx.fillRect(px + 17, 138, 4, 6)
        // center figure (standing)
        ctx.fillRect(px + 28, 140, 7, 26)
        ctx.fillRect(px + 29, 135, 5, 7)
        // right figure (kneeling)
        ctx.fillRect(px + 40, 154, 8, 12)
        ctx.fillRect(px + 41, 150, 6, 6)
        // faint cyan rim light on the silhouettes (top-left per look law)
        ctx.globalAlpha = 0.2 + 0.15 * pulse
        ctx.fillStyle = HC.conduit
        ctx.fillRect(px + 16, 142, 1, 24)
        ctx.fillRect(px + 28, 140, 1, 26)
        ctx.fillRect(px + 40, 154, 1, 12)
        ctx.globalAlpha = 1
    }
}

export function drawHullWorld (ctx, gs, tick) {
    const hull = gs.hull
    const open = hull ? (hull.coreT % CFG.hullCoreCycle) < CFG.hullCoreOpen : false
    const pulse = 0.5 + 0.5 * Math.sin(tick / 9)
    // --- the deck: plating over the walkable line, seams every 64px ---
    ctx.fillStyle = HC.plate
    ctx.fillRect(-16, CFG.ground, CFG.hullW + 32, 64)
    ctx.fillStyle = HC.plateLit
    ctx.fillRect(-16, CFG.ground, CFG.hullW + 32, 2)
    ctx.fillStyle = HC.seam
    for (let x = 0; x < CFG.hullW + 32; x += 64) ctx.fillRect(x, CFG.ground + 2, 1, 62)
    // the conduit under the deck lip — the machine's pulse, walkable read
    ctx.globalAlpha = 0.3 + 0.25 * pulse
    ctx.fillStyle = HC.conduitDim
    ctx.fillRect(-16, CFG.ground + 6, CFG.hullW + 32, 2)
    ctx.globalAlpha = 1
    // --- the breach door: the scorched frame the run came through ---
    ctx.fillStyle = HC.scorch
    ctx.fillRect(6, CFG.ground - 84, 34, 84)
    ctx.fillStyle = HC.armorLit
    ctx.fillRect(4, CFG.ground - 88, 6, 88)
    ctx.fillRect(36, CFG.ground - 88, 6, 88)
    ctx.fillRect(4, CFG.ground - 90, 38, 4)
    ctx.fillStyle = HC.ember
    for (let i = 0; i < 5; i++) {
        const ex = 10 + Math.floor(hullH1(i * 7.7) * 26)
        const ey = CFG.ground - 10 - Math.floor(hullH1(i * 3.1) * 60)
        if ((tick / 6 + i) % 4 < 2) ctx.fillRect(ex, ey, 2, 2)
    }
    // --- the ribs: bracket struts carrying the gunners' perches ---
    for (const r of HULL_RIBS) {
        ctx.fillStyle = HC.rib
        ctx.fillRect(r.x, r.y, r.w, 7)
        ctx.fillStyle = HC.ribLit
        ctx.fillRect(r.x, r.y, r.w, 2)
        // the bracket down to the deck, and the glow node at each end
        ctx.fillStyle = HC.rib
        ctx.fillRect(r.x + 6, r.y + 7, 8, CFG.ground - r.y - 7)
        ctx.fillRect(r.x + r.w - 14, r.y + 7, 8, CFG.ground - r.y - 7)
        ctx.fillStyle = HC.ribLit
        ctx.fillRect(r.x + 6, r.y + 7, 2, CFG.ground - r.y - 7)
        ctx.globalAlpha = 0.5 + 0.3 * pulse
        ctx.fillStyle = HC.conduit
        ctx.fillRect(r.x + 1, r.y + 2, 3, 3)
        ctx.fillRect(r.x + r.w - 4, r.y + 2, 3, 3)
        ctx.globalAlpha = 1
    }
    // --- the chamber wall: armored face, the heart recessed at its center ---
    ctx.fillStyle = HC.plate
    ctx.fillRect(CFG.hullWallX, 0, CFG.hullW - CFG.hullWallX + 16, CFG.ground)
    ctx.fillStyle = HC.seam
    for (let wy = 8; wy < CFG.ground; wy += 26) ctx.fillRect(CFG.hullWallX, wy, CFG.hullW - CFG.hullWallX + 16, 1)
    ctx.fillStyle = HC.plateLit
    ctx.fillRect(CFG.hullWallX, 0, 3, CFG.ground)
    // bolts along the face
    ctx.fillStyle = HC.plateLit
    for (let by = 16; by < CFG.ground - 8; by += 26) { ctx.fillRect(CFG.hullWallX + 8, by, 2, 2); ctx.fillRect(CFG.hullWallX + 96, by, 2, 2) }
    if (!hull) return
    const hx = CFG.hullCoreX, hy = CFG.hullCoreY
    const hw = CFG.hullCoreHW, hh = CFG.hullCoreHH
    if (hull.dying > 0) {
        // the heart is falling — the recess is black, embers in the cracks
        ctx.fillStyle = HC.scorch
        ctx.fillRect(hx - hw - 4, hy - hh - 4, (hw + 4) * 2, (hh + 4) * 2)
        ctx.fillStyle = HC.ember
        for (let i = 0; i < 7; i++) {
            if ((tick / 4 + i * 3) % 5 < 2) {
                ctx.fillRect(hx - hw + Math.floor(hullH1(i * 5.3) * hw * 2), hy - hh + Math.floor(hullH1(i * 9.7) * hh * 2), 2, 2)
            }
        }
        return
    }
    if (open) {
        // OPEN — the core bleeds light: halo, veins, nucleus
        ctx.globalAlpha = 0.16 + 0.1 * pulse
        ctx.fillStyle = HC.heart
        ctx.fillRect(hx - hw - 10, hy - hh - 10, (hw + 10) * 2, (hh + 10) * 2)
        ctx.globalAlpha = 0.3 + 0.15 * pulse
        ctx.fillRect(hx - hw - 4, hy - hh - 4, (hw + 4) * 2, (hh + 4) * 2)
        ctx.globalAlpha = 1
        ctx.fillStyle = HC.heartDeep
        ctx.fillRect(hx - hw, hy - hh, hw * 2, hh * 2)
        ctx.fillStyle = HC.heart
        ctx.fillRect(hx - hw + 4, hy - hh + 4, hw * 2 - 8, hh * 2 - 8)
        ctx.fillStyle = HC.heartHot
        const cw = 8 + Math.round(pulse * 6)
        ctx.fillRect(hx - cw / 2, hy - cw / 2, cw, cw)
        // conduit veins from the core into the wall — the bleed path
        ctx.globalAlpha = 0.5 + 0.3 * pulse
        ctx.fillStyle = HC.heart
        ctx.fillRect(hx - hw - 14, hy - 1, 14, 2)
        ctx.fillRect(hx + hw, hy - 1, 18, 2)
        ctx.globalAlpha = 1
    } else {
        // SHUT — armor plates over the recess; the seam still glows. The
        // read is instant: plates = invulnerable, the glow = it is alive.
        ctx.fillStyle = HC.armor
        ctx.fillRect(hx - hw - 4, hy - hh - 4, (hw + 4) * 2, (hh + 4) * 2)
        ctx.fillStyle = HC.armorLit
        ctx.fillRect(hx - hw - 2, hy - hh - 2, hw * 2 + 4, 3)
        ctx.fillRect(hx - 2, hy - hh - 2, 4, hh * 2 + 4)
        ctx.fillRect(hx - hw - 2, hy - 2, hw * 2 + 4, 3)
        ctx.globalAlpha = 0.25 + 0.2 * pulse
        ctx.fillStyle = HC.heart
        ctx.fillRect(hx - hw - 2, hy - 1, hw * 2 + 4, 1)   // the seam breathes
        ctx.globalAlpha = 1
        // bolts hold the plates
        ctx.fillStyle = HC.seam
        for (const [bx, by] of [[-hw + 2, -hh + 2], [hw - 4, -hh + 2], [-hw + 2, hh - 4], [hw - 4, hh - 4]]) ctx.fillRect(hx + bx, hy + by, 2, 2)
    }
}
