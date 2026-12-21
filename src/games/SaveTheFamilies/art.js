// SAVE THE FAMILIES — the look. RETRO bar (docs/ART.md): a top-down living
// room at night drawn at 320×240 with chunky code-generated sprites — the
// Robotron-era language of bright shapes on a dark field, our own room and our
// own cast. Everything that moves animates (a lurch on the GLOOM, a wobble on
// the family, a bob on the hero), the floor has grain, and every event lands
// with particles, a popup, a flash or a shake. No assets: all ink is code.
//
// Paint-only: nothing here reaches the sim or its hash. Particles and shake
// ride Math.random — the juice law (GAME-SHELL determinism: juice may be
// random, the sim may not).

import { VIEW_W, VIEW_H, AX0, AY0, AX1, AY1, DOOR, CFG, FAMILY } from './sim.js'

// ---------------------------------------------------------------- sprites ----
// String maps: one char per pixel, '.' transparent. 1 map px = 1 canvas px.
const PAL = {
    hero: { h: '#3d2b1f', s: '#e8b98a', t: '#e8a33d', T: '#b5762a', g: '#9aa4b2', m: '#fff3c4' },
    gloom: { b: '#4a3b63', B: '#332847', e: '#8ef0ff', E: '#4fc3d9', f: '#241d33' },
    kin: { h: '#4a3324', s: '#e8b98a', k: '#f5d76e' }, // shirt comes from the roster
}

// The contour ink: a value below the darkest floor board. The GLOOM is dark on
// dark — without a 1px ring the horde reads as floating eyes, not as shapes
// moving through the room (#9481). The eyes stay the brightest cold point.
const OUTLINE = '#120c1c'
const OUTLINE_INK = { b: OUTLINE, B: OUTLINE, e: OUTLINE, E: OUTLINE, f: OUTLINE }
const OUTLINE_OFFSETS = [[-1, 0], [1, 0], [0, -1], [0, 1]]

const HERO_MAP = [
    '.hhhh.',
    'hhhhhh',
    '.ssss.',
    '.sSsS.',
    '..tt..',
    '.tttt.',
    'tTttTt',
    '.tttt.',
    '..t.t.',
]
// a second frame: the bob (arms/shoulder shift a pixel)
const HERO_MAP2 = [
    '.hhhh.',
    'hhhhhh',
    '.ssss.',
    '.sSsS.',
    '..tt..',
    '.tttt.',
    'tTttTt',
    '.tttt.',
    '.t..t.',
]

const GLOOM_MAP = [
    '..bbbb..',
    '.bbbbbb.',
    'bbbbbbbb',
    'beeBBeeb',
    'bBBBBBBb',
    '.bBBBBb.',
    '..b..b..',
]

const GLOOM_MAP2 = [
    '..bbbb..',
    '.bbbbbb.',
    'bbbbbbbb',
    'beeBBeeb',
    'bBBBBBBb',
    '.bBBBb..',
    '...b.b..',
]

const KIN_MAP = [
    '.hhh.',
    'hhhhh',
    '.sss.',
    '.kKk.',
    'kkkkk',
    '.k.k.',
]
const KIN_MAP2 = [
    '.hhh.',
    'hhhhh',
    '.sss.',
    '.kKk.',
    'kkkkk',
    'k...k',
]

function drawMap(ctx, map, pal, x, y, overrides) {
    const p = overrides ? { ...pal, ...overrides } : pal
    for (let r = 0; r < map.length; r++) {
        const row = map[r]
        for (let c = 0; c < row.length; c++) {
            const ch = row[c]
            if (ch === '.') continue
            const col = p[ch]
            if (!col) continue
            ctx.fillStyle = col
            ctx.fillRect((x + c) | 0, (y + r) | 0, 1, 1)
        }
    }
}

// ------------------------------------------------------------------ floor ----
// The room: night wood planks with grain, a rug in the middle, a vignette.
// Built once per seed into an offscreen canvas (paint-only caching).
let floorCache = { seed: null, cnv: null }

function buildFloor(seed) {
    const cnv = document.createElement('canvas')
    cnv.width = VIEW_W
    cnv.height = VIEW_H
    const c = cnv.getContext('2d')
    c.imageSmoothingEnabled = false
    // planks
    let s = (seed * 2654435761) >>> 0
    const rnd = () => { s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff; return s / 0x7fffffff }
    c.fillStyle = '#171019'
    c.fillRect(0, 0, VIEW_W, VIEW_H)
    for (let y = AY0; y < AY1; y += 14) {
        const shade = 0.85 + rnd() * 0.3
        const r = Math.round(46 * shade), g = Math.round(33 * shade), b = Math.round(38 * shade)
        c.fillStyle = `rgb(${r},${g},${b})`
        c.fillRect(AX0, y, AX1 - AX0, Math.min(14, AY1 - y))
        // plank seam + grain
        c.fillStyle = 'rgba(0,0,0,0.35)'
        c.fillRect(AX0, y, AX1 - AX0, 1)
        for (let i = 0; i < 10; i++) {
            const gx = AX0 + rnd() * (AX1 - AX0)
            const gy = y + 2 + rnd() * 10
            c.fillStyle = rnd() > 0.5 ? 'rgba(255,220,180,0.07)' : 'rgba(0,0,0,0.25)'
            c.fillRect(gx | 0, gy | 0, 2 + (rnd() * 5 | 0), 1)
        }
        // board ends, staggered
        const ex = AX0 + ((y / 14) % 3) * 90 + 40 + rnd() * 30
        c.fillStyle = 'rgba(0,0,0,0.3)'
        c.fillRect(ex | 0, y, 1, 14)
    }
    // the rug — a muted two-tone with a border ring and woven dots: furniture,
    // not the room's center of gravity
    const cx = (AX0 + AX1) / 2, cy = (AY0 + AY1) / 2
    c.fillStyle = '#241729'
    c.beginPath(); c.ellipse(cx, cy, 74, 48, 0, 0, Math.PI * 2); c.fill()
    c.strokeStyle = '#38253f'; c.lineWidth = 3
    c.beginPath(); c.ellipse(cx, cy, 66, 41, 0, 0, Math.PI * 2); c.stroke()
    c.strokeStyle = '#422c4a'; c.lineWidth = 1
    c.beginPath(); c.ellipse(cx, cy, 57, 34, 0, 0, Math.PI * 2); c.stroke()
    for (let i = 0; i < 90; i++) {
        const a = rnd() * Math.PI * 2, rr = rnd()
        const dx = cx + Math.cos(a) * 55 * rr, dy = cy + Math.sin(a) * 33 * rr
        c.fillStyle = rnd() > 0.6 ? 'rgba(240,200,140,0.07)' : 'rgba(15,8,20,0.28)'
        c.fillRect(dx | 0, dy | 0, 1, 1)
    }
    // vignette — the room darkens at the walls
    const vg = c.createRadialGradient(cx, cy, 60, cx, cy, 210)
    vg.addColorStop(0, 'rgba(0,0,0,0)')
    vg.addColorStop(1, 'rgba(0,0,0,0.42)')
    c.fillStyle = vg
    c.fillRect(AX0, AY0, AX1 - AX0, AY1 - AY0)
    return cnv
}

// --------------------------------------------------------------------- fx ----
export function makeFx() {
    return { parts: [], pops: [], rings: [], flash: 0, flashCol: '#ffffff', shake: 0, bannerK: 0 }
}

export function stepFx(fx) {
    for (let i = fx.parts.length - 1; i >= 0; i--) {
        const p = fx.parts[i]
        p.x += p.vx; p.y += p.vy; p.vx *= 0.92; p.vy *= 0.92; p.life -= 1
        if (p.life <= 0) fx.parts.splice(i, 1)
    }
    for (let i = fx.pops.length - 1; i >= 0; i--) {
        const p = fx.pops[i]
        p.y -= 0.35; p.life -= 1
        if (p.life <= 0) fx.pops.splice(i, 1)
    }
    for (let i = fx.rings.length - 1; i >= 0; i--) {
        const r = fx.rings[i]
        r.r += r.vr; r.life -= 1
        if (r.life <= 0) fx.rings.splice(i, 1)
    }
    if (fx.flash > 0) fx.flash -= 1
    if (fx.bannerK > 0) fx.bannerK -= 1
    if (fx.shake > 0) fx.shake *= 0.86
    if (fx.shake < 0.3) fx.shake = 0
}

function burst(fx, x, y, n, col, spd = 1.6, life = 26) {
    for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2
        const v = spd * (0.4 + Math.random() * 0.8)
        fx.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: life * (0.6 + Math.random() * 0.6), col, size: Math.random() > 0.6 ? 2 : 1 })
    }
}

// sim events → juice. Called once per tick with the events the step emitted.
export function consumeEvents(events, fx) {
    for (const e of events) {
        switch (e.k) {
            case 'shoot':
                fx.parts.push({ x: e.x, y: e.y, vx: 0, vy: 0, life: 3, col: '#fff3c4', size: 2 })
                break
            case 'kill':
                burst(fx, e.x, e.y, 9, '#8ef0ff', 1.8)
                burst(fx, e.x, e.y, 5, '#4a3b63', 1.2)
                fx.rings.push({ x: e.x, y: e.y, r: 2, vr: 1.4, life: 12, col: 'rgba(142,240,255,0.7)' })
                fx.shake = Math.max(fx.shake, 1.5)
                break
            case 'rescue': {
                const fam = FAMILY[e.who % FAMILY.length]
                burst(fx, e.x, e.y, 12, fam.col, 1.5, 34)
                fx.rings.push({ x: e.x, y: e.y, r: 3, vr: 2.2, life: 20, col: 'rgba(255,240,190,0.9)' })
                fx.pops.push({ x: e.x, y: e.y - 8, text: `+${CFG.rescuePts * e.mult}`, life: 55, col: '#ffe9a8' })
                fx.flash = Math.max(fx.flash, 3)
                fx.flashCol = 'rgba(255,240,190,0.25)'
                break
            }
            case 'kinLost':
                // THE named feel: the screen flash when a rescue is lost
                burst(fx, e.x, e.y, 14, '#ff5d5d', 2.0, 30)
                fx.pops.push({ x: e.x, y: e.y - 8, text: 'LOST', life: 60, col: '#ff8080' })
                fx.flash = 10
                fx.flashCol = 'rgba(255,60,60,0.4)'
                fx.shake = 6
                fx.bannerK = 110   // the banner outlives the event tick — it is read, not flashed
                break
            case 'death':
                burst(fx, e.x, e.y, 16, '#e8a33d', 2.2, 34)
                fx.flash = 6
                fx.flashCol = 'rgba(255,255,255,0.35)'
                fx.shake = 8
                break
            case 'spawn':
                burst(fx, e.x, e.y, 6, '#4a3b63', 1.0, 20)
                break
            case 'reenter':
                burst(fx, e.x, e.y, 6, '#f0c987', 0.9, 24)
                break
            case 'clink':
                fx.parts.push({ x: e.x, y: e.y, vx: 0, vy: 0, life: 4, col: '#9aa4b2', size: 1 })
                break
            case 'eat':
                // the plate's answer: a metallic spark — no ring, no shake (a
                // kill gets both). The bolt is consumed; the blocker stands.
                burst(fx, e.x, e.y, 4, '#cdd7e6', 1.1, 12)
                fx.parts.push({ x: e.x, y: e.y, vx: 0, vy: 0, life: 3, col: '#ffffff', size: 2 })
                break
            case 'crack':
                // the shell's answer: brittle shards of pale shell fly — more
                // of them than the plate's spark, because the shell actually
                // breaks. No ring, no shake: the kill still gets both.
                burst(fx, e.x, e.y, 7, '#cfc3a5', 1.3, 16)
                fx.parts.push({ x: e.x, y: e.y, vx: 0, vy: 0, life: 3, col: '#ffffff', size: 2 })
                break
            case 'blink':
                // the departure and the arrival: a violet burst where it stood,
                // a white gale where it landed, a small ring at the new heart —
                // the room's eye is yanked across it in one tick.
                burst(fx, e.x, e.y, 6, '#7a5aa8', 1.3, 16)
                burst(fx, e.toX, e.toY, 10, '#d9c7ff', 2.0, 24)
                fx.rings.push({ x: e.toX, y: e.toY, r: 2, vr: 1.8, life: 12, col: 'rgba(216,190,255,0.8)' })
                fx.shake = Math.max(fx.shake, 2)
                break
            case 'fuse':
                // the wind-up lights: three white sparks at the heart. The
                // sound owns the rest — art.js never plays, it only shows.
                burst(fx, e.x, e.y, 3, '#efe6ff', 0.8, 12)
                break
            case 'boom':
                // THE RING lands — the room's biggest event since a rescue was
                // lost. The primary ring reaches EXACTLY the law's radius (a
                // boom that overshot its hitbox would be a lie): r 4 + vr 2.2
                // × 12 life ≈ 30 = CFG.blastR.
                burst(fx, e.x, e.y, 18, '#c9a7ff', 2.8, 30)
                burst(fx, e.x, e.y, 8, '#4a3b63', 1.6, 26)
                fx.rings.push({ x: e.x, y: e.y, r: 4, vr: 2.2, life: 12, col: 'rgba(230,214,255,0.9)' })
                fx.rings.push({ x: e.x, y: e.y, r: 2, vr: 1.4, life: 18, col: 'rgba(122,90,168,0.7)' })
                fx.flash = 8
                fx.flashCol = 'rgba(200,170,255,0.35)'
                fx.shake = 9
                break
            default: break
        }
    }
}

// ------------------------------------------------------------------ paint ----
export function paint(ctx, gs, fx, tick, attract = false) {
    if (floorCache.seed !== gs.seed) {
        floorCache = { seed: gs.seed, cnv: buildFloor(gs.seed) }
    }
    ctx.save()
    if (fx.shake > 0.3) {
        ctx.translate((Math.random() * 2 - 1) * fx.shake, (Math.random() * 2 - 1) * fx.shake)
    }
    ctx.drawImage(floorCache.cnv, 0, 0)

    // walls — the room's shell; the door gap on the right, warm light at it
    ctx.fillStyle = '#463a58'
    ctx.fillRect(AX0 - 3, AY0 - 3, AX1 - AX0 + 6, 3)   // top
    ctx.fillRect(AX0 - 3, AY1, AX1 - AX0 + 6, 3)       // bottom
    ctx.fillRect(AX0 - 3, AY0 - 3, 3, AY1 - AY0 + 6)   // left
    ctx.fillRect(AX1, AY0 - 3, 3, DOOR.y - DOOR.half - (AY0 - 3)) // right, above door
    ctx.fillRect(AX1, DOOR.y + DOOR.half, 3, AY1 + 3 - (DOOR.y + DOOR.half)) // right, below door
    ctx.fillStyle = '#5c4d73'
    ctx.fillRect(AX0 - 3, AY0 - 3, AX1 - AX0 + 6, 1)
    ctx.fillRect(AX0 - 3, AY0 - 3, 1, AY1 - AY0 + 6)
    // door frame + light spill
    ctx.fillStyle = '#6b5a84'
    ctx.fillRect(AX1 - 1, DOOR.y - DOOR.half - 2, 4, 2)
    ctx.fillRect(AX1 - 1, DOOR.y + DOOR.half, 4, 2)
    const spill = ctx.createRadialGradient(AX1, DOOR.y, 2, AX1, DOOR.y, 34)
    spill.addColorStop(0, 'rgba(240,201,135,0.22)')
    spill.addColorStop(1, 'rgba(240,201,135,0)')
    ctx.fillStyle = spill
    ctx.fillRect(AX1 - 34, DOOR.y - 34, 38, 68)

    // bullets — bolt + trail
    for (const b of gs.bullets) {
        ctx.fillStyle = 'rgba(142,240,255,0.35)'
        ctx.fillRect((b.x - b.dx * 5) | 0, (b.y - b.dy * 5) | 0, 2, 2)
        ctx.fillStyle = '#eafcff'
        ctx.fillRect((b.x - 1) | 0, (b.y - 1) | 0, 3, 3)
        ctx.fillStyle = '#8ef0ff'
        ctx.fillRect((b.x - 1) | 0, (b.y - 1) | 0, 1, 1)
    }

    // the GLOOM — lurching blobs (2-frame squash), glowing eyes, soft shadow.
    // The BLOCKER (slice 2) rides the same law in a colder shell, and its
    // facing carries a steel crest: the plate a player reads at a glance, and
    // the side that eats bolts. The CARAPACE (slice 3) rides it in a sealed
    // pale-bone shell — no crest (the shell is omnidirectional): the seam
    // glint says "whole", the jagged split says "cracked — the next bolt pays".
    // The TELEPORTER (slice 4) rides it in void-violet ink with a rune at the
    // heart — fused, it flashes white-hot on an accelerating cadence: the
    // beat of the countdown, visible before it is heard.
    const frame = (tick >> 3) & 1
    for (const e of gs.horde) {
        const bob = Math.sin(e.walk * 0.9)
        ctx.fillStyle = 'rgba(0,0,0,0.35)'
        ctx.beginPath(); ctx.ellipse(e.x | 0, (e.y + 5) | 0, 5, 2, 0, 0, Math.PI * 2); ctx.fill()
        ctx.save()
        ctx.translate(e.x | 0, e.y | 0)
        ctx.scale(1 + bob * 0.08, 1 - bob * 0.08)
        const telFlash = e.kind === 'teleporter' && e.tg > 0
            && ((tick >> Math.max(0, Math.round((e.tg / CFG.telegraphTicks) * 3))) & 1) === 0
        // the contour first: the same map stamped at the four neighbours in
        // near-black, then the body on top — a crisp 1px silhouette ring on
        // rug and planks alike, every caste riding it (#9481).
        const gmap = frame ? GLOOM_MAP2 : GLOOM_MAP
        for (const [ox, oy] of OUTLINE_OFFSETS) drawMap(ctx, gmap, PAL.gloom, -4 + ox, -4 + oy, OUTLINE_INK)
        drawMap(ctx, gmap, PAL.gloom, -4, -4,
            e.kind === 'blocker' ? { b: '#5d5673', B: '#403a55' }
                : e.kind === 'carapace' ? { b: '#cfc3a5', B: '#9a8c6c' }
                    : e.kind === 'teleporter' ? (telFlash ? { b: '#efe6ff', B: '#b79aff' } : { b: '#7a5aa8', B: '#463268' })
                        : null)
        ctx.restore()
        // eye glow
        ctx.fillStyle = `rgba(142,240,255,${0.25 + 0.15 * Math.sin(tick * 0.2 + e.walk)})`
        ctx.fillRect((e.x - 3) | 0, (e.y - 1) | 0, 2, 1)
        ctx.fillRect((e.x + 1) | 0, (e.y - 1) | 0, 2, 1)
        if (e.kind === 'blocker') {
            // the crest: a steel crossbar across the facing, 2px out from the
            // heart, with bright rivets at the ends — the legible weak side's
            // opposite. The plate pulses so it catches the eye in a dark room.
            const fl = Math.hypot(e.dx, e.dy) || 1
            const ux = e.dx / fl, uy = e.dy / fl
            const px = -uy, py = ux   // the crossbar runs perpendicular to the facing
            const cx0 = e.x + ux * 2, cy0 = e.y + uy * 2
            const pulse = 0.75 + 0.25 * Math.sin(tick * 0.15 + e.walk)
            ctx.strokeStyle = `rgba(185,196,214,${pulse})`
            ctx.lineWidth = 2
            ctx.beginPath()
            ctx.moveTo((cx0 - px * 2.5) | 0, (cy0 - py * 2.5) | 0)
            ctx.lineTo((cx0 + px * 2.5) | 0, (cy0 + py * 2.5) | 0)
            ctx.stroke()
            ctx.fillStyle = '#e8eef8'
            ctx.fillRect((cx0 - px * 2.5 - 0.5) | 0, (cy0 - py * 2.5 - 0.5) | 0, 1, 1)
            ctx.fillRect((cx0 + px * 2.5 - 0.5) | 0, (cy0 + py * 2.5 - 0.5) | 0, 1, 1)
        }
        if (e.kind === 'carapace') {
            if (!e.cracked) {
                // the seal: a bright seam glint across the dome — the shell is
                // whole and the room light catches it. No crest: the carapace
                // has no weak side; the read is "armored", not "where".
                ctx.fillStyle = 'rgba(255,246,220,0.55)'
                ctx.fillRect((e.x - 2) | 0, (e.y - 3) | 0, 4, 1)
            } else {
                // the crack: a jagged dark split across the lower shell, the
                // dark inside showing through and pulsing — the seal is broken.
                // The pulse is the read: "already cracked, the next bolt pays".
                const pulse = 0.55 + 0.35 * Math.sin(tick * 0.25 + e.walk)
                ctx.strokeStyle = `rgba(24,18,36,${pulse})`
                ctx.lineWidth = 1
                ctx.beginPath()
                ctx.moveTo((e.x - 3) | 0, (e.y) | 0)
                ctx.lineTo((e.x - 1) | 0, (e.y + 2) | 0)
                ctx.lineTo((e.x + 1) | 0, (e.y + 1) | 0)
                ctx.lineTo((e.x + 3) | 0, (e.y + 2) | 0)
                ctx.stroke()
                ctx.fillStyle = '#241d33'
                ctx.fillRect((e.x - 2) | 0, (e.y + 1) | 0, 1, 1)
                ctx.fillRect((e.x + 2) | 0, (e.y + 1) | 0, 1, 1)
            }
        }
        if (e.kind === 'teleporter') {
            if (e.tg > 0) {
                // the fuse: the ring is the law made visible. The outer ring
                // sits at EXACTLY the blast radius — "this far" — and the
                // inner ring contracts to the body as the beat runs out, its
                // pulse accelerating. The outrun window, drawn.
                const k = 1 - e.tg / CFG.telegraphTicks   // 0 → 1 as the beat runs out
                ctx.strokeStyle = `rgba(201,167,255,${0.30 + 0.30 * k})`
                ctx.lineWidth = 1
                ctx.beginPath(); ctx.arc(e.x | 0, e.y | 0, CFG.blastR, 0, Math.PI * 2); ctx.stroke()
                const ir = 3 + (CFG.blastR - 3) * (1 - k)
                ctx.strokeStyle = `rgba(240,230,255,${0.45 + 0.4 * Math.abs(Math.sin(tick * (0.25 + k * 0.45)))})`
                ctx.beginPath(); ctx.arc(e.x | 0, e.y | 0, ir, 0, Math.PI * 2); ctx.stroke()
            } else {
                // the idle read: a rune at the heart, and a ghost a step away
                // — the blinker is never quite here.
                const pulse = 0.4 + 0.3 * Math.sin(tick * 0.18 + e.walk)
                ctx.fillStyle = `rgba(216,190,255,${pulse})`
                ctx.fillRect((e.x - 1) | 0, (e.y - 2) | 0, 2, 2)
                if (((tick * 7 + ((e.walk * 13) | 0)) % 97) < 4) {
                    ctx.fillStyle = 'rgba(216,190,255,0.5)'
                    ctx.fillRect((e.x + 3) | 0, (e.y - 3) | 0, 1, 1)
                    ctx.fillRect((e.x - 4) | 0, (e.y + 2) | 0, 1, 1)
                }
            }
        }
    }

    // the family — roster palette, wobble, panic shiver + the "!" and a halo
    // (slice 5: the CROWD — every MARLOW in the room carries the law)
    for (const kin of gs.kinList) {
        const fam = FAMILY[kin.who % FAMILY.length]
        const shiver = kin.panic > 0 ? (Math.sin(tick * 1.4) > 0 ? 1 : -1) : 0
        ctx.fillStyle = 'rgba(0,0,0,0.3)'
        ctx.beginPath(); ctx.ellipse(kin.x | 0, (kin.y + 4) | 0, 4, 2, 0, 0, Math.PI * 2); ctx.fill()
        // the halo: readability at a glance — the one thing to reach
        const halo = 0.35 + 0.2 * Math.sin(tick * 0.12)
        ctx.strokeStyle = `rgba(255,240,190,${halo})`
        ctx.lineWidth = 1
        ctx.beginPath(); ctx.ellipse(kin.x | 0, (kin.y + 1) | 0, 7 + Math.sin(tick * 0.12), 5, 0, 0, Math.PI * 2); ctx.stroke()
        drawMap(ctx, frame ? KIN_MAP2 : KIN_MAP, PAL.kin, (kin.x - 2 + shiver) | 0, (kin.y - 3) | 0, { k: fam.col, K: fam.col })
        if (kin.panic > 0 && (tick >> 2) % 2 === 0) {
            ctx.fillStyle = '#ff6b6b'
            ctx.fillRect((kin.x) | 0, (kin.y - 9) | 0, 1, 3)
            ctx.fillRect((kin.x) | 0, (kin.y - 5) | 0, 1, 1)
        }
    }

    // the hero — bobbing, gun aimed the way they face, invuln blink
    const p = gs.player
    const hidden = p.invuln > 0 && (tick >> 2) % 2 === 0
    if (!hidden) {
        ctx.fillStyle = 'rgba(0,0,0,0.35)'
        ctx.beginPath(); ctx.ellipse(p.x | 0, (p.y + 5) | 0, 5, 2, 0, 0, Math.PI * 2); ctx.fill()
        const step = ((tick >> 2) & 1)
        drawMap(ctx, step ? HERO_MAP2 : HERO_MAP, PAL.hero, (p.x - 3) | 0, (p.y - 4) | 0)
        // the bolt-thrower: a barrel toward the face + a muzzle bead
        const fx0 = p.x + p.face.dx * 6, fy0 = p.y + p.face.dy * 6
        ctx.strokeStyle = '#9aa4b2'
        ctx.lineWidth = 2
        ctx.beginPath(); ctx.moveTo(p.x | 0, p.y | 0); ctx.lineTo(fx0 | 0, fy0 | 0); ctx.stroke()
        ctx.fillStyle = '#fff3c4'
        ctx.fillRect((fx0 - 1) | 0, (fy0 - 1) | 0, 2, 2)
    }

    // fx layers
    for (const r of fx.rings) {
        ctx.strokeStyle = r.col
        ctx.lineWidth = 1
        ctx.globalAlpha = Math.min(1, r.life / 10)
        ctx.beginPath(); ctx.arc(r.x | 0, r.y | 0, r.r | 0, 0, Math.PI * 2); ctx.stroke()
        ctx.globalAlpha = 1
    }
    for (const pt of fx.parts) {
        ctx.globalAlpha = Math.min(1, pt.life / 12)
        ctx.fillStyle = pt.col
        ctx.fillRect(pt.x | 0, pt.y | 0, pt.size, pt.size)
        ctx.globalAlpha = 1
    }
    ctx.font = 'bold 9px monospace'
    ctx.textAlign = 'center'
    for (const pp of fx.pops) {
        ctx.globalAlpha = Math.min(1, pp.life / 20)
        ctx.fillStyle = '#000'
        ctx.fillText(pp.text, (pp.x | 0) + 1, (pp.y | 0) + 1)
        ctx.fillStyle = pp.col
        ctx.fillText(pp.text, pp.x | 0, pp.y | 0)
        ctx.globalAlpha = 1
    }

    // the flash — full-room, the named feel on a lost rescue
    if (fx.flash > 0) {
        ctx.fillStyle = fx.flashCol
        ctx.globalAlpha = Math.min(1, fx.flash / 6)
        ctx.fillRect(0, 0, VIEW_W, VIEW_H)
        ctx.globalAlpha = 1
    }

    drawHud(ctx, gs, fx, tick, attract)
    ctx.restore()
}

// ------------------------------------------------------------------- hud ----
// Corner clearance law (#2899): the top corners stay clear (ARCADE left,
// PAUSE right); the score rides top-CENTER, the rest the bottom band.
function drawHud(ctx, gs, fx, tick, attract) {
    ctx.textAlign = 'center'
    ctx.font = 'bold 9px monospace'
    // score + multiplier, top center
    ctx.fillStyle = '#000'
    ctx.fillText(`SCORE ${String(gs.score).padStart(6, '0')}`, 161, 12)
    ctx.fillStyle = '#e8e2f2'
    ctx.fillText(`SCORE ${String(gs.score).padStart(6, '0')}`, 160, 11)
    if (gs.mult > 1) {
        const pulse = 0.7 + 0.3 * Math.sin(tick * 0.15)
        ctx.fillStyle = `rgba(255,214,110,${pulse})`
        ctx.fillText(`×${gs.mult}`, 232, 11)
    }
    // bottom band: lives · round · family status
    ctx.font = 'bold 8px monospace'
    // lives — little heads, bottom-left
    for (let i = 0; i < CFG.lives; i++) {
        const on = i < gs.lives
        ctx.fillStyle = on ? '#e8a33d' : 'rgba(232,163,61,0.2)'
        ctx.fillRect(12 + i * 8, 231, 4, 4)
        ctx.fillStyle = on ? '#e8b98a' : 'rgba(232,185,138,0.2)'
        ctx.fillRect(13 + i * 8, 230, 2, 1)
    }
    ctx.fillStyle = '#9a8fb0'
    ctx.fillText(`ROUND ${gs.round}`, 160, 236)
    // family status, bottom-right (slice 5: the crowd — the count rides the
    // status, and AT RISK means ANY of them is under a GLOOM's nose)
    let status = '', col = '#7fd8c4'
    if (gs.phase === 'clear') { status = 'SAFE'; col = '#ffe9a8' }
    else if (gs.kinList.some((k) => k.panic > 0)) { status = 'AT RISK'; col = (tick >> 3) % 2 ? '#ff6b6b' : '#ffb0b0' }
    else if (gs.kinList.length) { status = `HIDDEN ×${gs.kinList.length}`; col = '#7fd8c4' }
    else { status = 'SLIPPING IN'; col = '#f0c987' }
    ctx.fillStyle = col
    ctx.textAlign = 'right'
    ctx.fillText(status, VIEW_W - 10, 236)
    ctx.textAlign = 'center'

    // banners — one at a time, never over the HUD rows. The attract demo stays
    // quiet: the marquee's own copy owns the center there (ART.md: text never
    // over another message).
    let banner = null, bcol = '#ffe9a8'
    if (gs.phase === 'clear') { banner = ['ROOM CLEARED', 'the streak stands — next room']; bcol = '#ffe9a8' }
    else if (fx.bannerK > 0) { banner = ['THE ROOM FELL', 'another slips in through the door']; bcol = '#ff8080' }
    if (banner && !attract) {
        ctx.fillStyle = 'rgba(10,8,16,0.82)'
        ctx.fillRect(60, 96, 200, 40)
        ctx.strokeStyle = bcol
        ctx.lineWidth = 1
        ctx.strokeRect(60.5, 96.5, 199, 39)
        ctx.font = 'bold 11px monospace'
        ctx.fillStyle = bcol
        ctx.fillText(banner[0], 160, 112)
        ctx.font = 'bold 8px monospace'
        ctx.fillStyle = '#cfc6de'
        ctx.fillText(banner[1], 160, 127)
    }
}