// WEAKNESS WHEEL art — the scrapyard line at NES scale (256x240), every pixel
// generated in code: banded indigo dusk, rust ground with grain, riveted
// girders, VOLT-9 in amber with a 4-frame run cycle, RUSTER with a 2-frame
// tread and a hit flash. Our own cast and palette — the mechanics are the
// classic's, the look is ours (docs/ART.md: never copy the original's art).
//
// Headless-safe: only Proxy-proof ctx calls (no measureText — centering uses
// the fixed 8px courier advance), so weaknesswheelcheck can paint a stub.

import {
    W, H, GROUND_Y, STAGE_W, GROUNDS, GIRDERS, GOAL_X,
    PLAYER_W, PLAYER_H, PLAYER_HP, SLIDE_H, WALKER_W, WALKER_H, MAX_AMMO,
} from './sim.js'

// ---- the palette (ours: indigo dusk, rust, amber hero, olive-rust walker) --
export const C = {
    sky0: '#0a0a1e', sky1: '#12122e', sky2: '#1a1a3e', sky3: '#26264e', horizon: '#3a2a52',
    star: '#8888aa',
    hillFar: '#16162c', hillNear: '#202038', hillEdge: '#2c2c4c', beacon: '#f83800',
    dirt: '#5c2c18', dirtDark: '#48200f', dirtGrain: '#6c3a20',
    rust: '#8c4a2c', rustLit: '#c87838',
    hazard: '#f8d800', hazardDark: '#181818',
    pit0: '#08081a', pit1: '#000000',
    girder: '#787890', girderBody: '#484860', rivet: '#a8a8c0',
    cell: '#3ce8f8', cellCore: '#f8f8f8',
    gate: '#787890', gateLight: '#f8a800', chevron: '#f8d800',
    amber: '#f8a800', amberShade: '#c86810', suit: '#303040', suitDark: '#20202c',
    visor: '#f8f8f8', glint: '#3ce8f8',
    cannon: '#b8b8c8', cannonDark: '#787890', muzzle: '#f8d800',
    ruster: '#789038', rusterPlate: '#4c5c24', rusterLeg: '#2c3418',
    eye: '#f83800', eyeHot: '#f87858',
    bolt: '#f8d800', boltCore: '#f8f8f8',
    ink: '#f8f8f8', dim: '#9090a8', hudFrame: '#f8f8f8', hp: '#3ce8f8', ammoCol: '#f8a800',
    flash: '#f8f8f8',
}

const FONT = 'bold 8px "Courier New", monospace'
const textW = (s) => s.length * 4.8   // the fixed 8px courier advance — no measureText (headless-safe)

// deterministic noise from an integer — grain, stars, hills; never rng()
const hash = (n) => {
    let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b)
    h ^= h >>> 13
    return ((h >>> 0) % 1000) / 1000
}

export function camXOf(gs) {
    const p = gs.player
    return Math.max(0, Math.min(STAGE_W - W, Math.round(p.x + PLAYER_W / 2 - W / 2)))
}

// ---- sky and far ground ----------------------------------------------------
function paintSky(ctx, tick) {
    const bands = [C.sky0, C.sky1, C.sky2, C.sky3]
    const bandH = Math.floor((GROUND_Y - 40) / bands.length)
    for (let i = 0; i < bands.length; i++) {
        ctx.fillStyle = bands[i]
        ctx.fillRect(0, i * bandH, W, bandH)
    }
    ctx.fillStyle = C.horizon
    ctx.fillRect(0, bands.length * bandH, W, GROUND_Y - bands.length * bandH)
    // stars — fixed positions, a slow twinkle on the tick
    for (let i = 0; i < 26; i++) {
        const x = Math.floor(hash(i * 7 + 1) * W)
        const y = Math.floor(hash(i * 13 + 5) * (GROUND_Y - 70))
        if ((tick + i * 11) % 90 < 80) {
            ctx.fillStyle = C.star
            ctx.fillRect(x, y, 1, 1)
        }
    }
}

function paintHills(ctx, camX) {
    // far layer — jagged scrap heaps, parallax 0.25
    ctx.fillStyle = C.hillFar
    for (let i = -1; i < 8; i++) {
        const bx = i * 96 - Math.floor(camX * 0.25) % 96
        const h = 26 + Math.floor(hash(i + 40) * 22)
        ctx.beginPath()
        ctx.moveTo(bx, GROUND_Y)
        ctx.lineTo(bx + 24, GROUND_Y - h)
        ctx.lineTo(bx + 48, GROUND_Y - h + 10)
        ctx.lineTo(bx + 72, GROUND_Y - h + 4)
        ctx.lineTo(bx + 96, GROUND_Y)
        ctx.closePath()
        ctx.fill()
    }
    // near layer — stacks with a beacon light, parallax 0.5
    for (let i = -1; i < 7; i++) {
        const bx = i * 128 - Math.floor(camX * 0.5) % 128
        const h = 40 + Math.floor(hash(i * 3 + 90) * 26)
        ctx.fillStyle = C.hillNear
        ctx.fillRect(bx + 30, GROUND_Y - h, 14, h)
        ctx.fillStyle = C.hillEdge
        ctx.fillRect(bx + 30, GROUND_Y - h, 14, 2)
        ctx.beginPath()
        ctx.moveTo(bx, GROUND_Y)
        ctx.lineTo(bx + 64, GROUND_Y - h + 18)
        ctx.lineTo(bx + 128, GROUND_Y)
        ctx.closePath()
        ctx.fill()
        if ((i + Math.floor(camX / 128)) % 2 === 0) {
            ctx.fillStyle = C.beacon
            ctx.fillRect(bx + 35, GROUND_Y - h - 3, 3, 3)
        }
    }
}

// ---- the line itself ---------------------------------------------------------
function paintTerrain(ctx, camX) {
    // pits first — the dark between the segments
    for (let i = 0; i < GROUNDS.length - 1; i++) {
        const x0 = GROUNDS[i].x + GROUNDS[i].w
        const x1 = GROUNDS[i + 1].x
        const sx = x0 - camX
        if (sx + (x1 - x0) < -8 || sx > W + 8) continue
        const g = ctx.createLinearGradient(0, GROUND_Y, 0, H)
        g.addColorStop(0, C.pit0)
        g.addColorStop(1, C.pit1)
        ctx.fillStyle = g
        ctx.fillRect(sx, GROUND_Y, x1 - x0, H - GROUND_Y)
    }
    for (const g of GROUNDS) {
        const sx = g.x - camX
        if (sx + g.w < -8 || sx > W + 8) continue
        // dirt body with grain
        ctx.fillStyle = C.dirt
        ctx.fillRect(sx, GROUND_Y, g.w, H - GROUND_Y)
        for (let i = 0; i < g.w / 8; i++) {
            for (let j = 0; j < (H - GROUND_Y) / 8; j++) {
                const n = hash(g.x + i * 31 + j * 57)
                if (n < 0.3) {
                    ctx.fillStyle = n < 0.15 ? C.dirtDark : C.dirtGrain
                    ctx.fillRect(sx + i * 8 + Math.floor(n * 20) % 6, GROUND_Y + 8 + j * 8, 2, 2)
                }
            }
        }
        // rust deck with a lit top edge
        ctx.fillStyle = C.rust
        ctx.fillRect(sx, GROUND_Y, g.w, 8)
        ctx.fillStyle = C.rustLit
        ctx.fillRect(sx, GROUND_Y, g.w, 2)
        ctx.fillStyle = C.dirtDark
        for (let i = 0; i < g.w / 16; i++) ctx.fillRect(sx + i * 16 + 6, GROUND_Y + 4, 2, 2)
        // hazard stripes on both rims — the pit is warned, not hidden
        const rim = (rx) => {
            for (let k = 0; k < 4; k++) {
                ctx.fillStyle = k % 2 ? C.hazardDark : C.hazard
                ctx.fillRect(rx + k * 3, GROUND_Y, 3, 4)
            }
        }
        rim(sx)
        rim(sx + g.w - 12)
    }
    // girder platforms — steel flanges and rivets
    for (const gd of GIRDERS) {
        const sx = gd.x - camX
        if (sx + gd.w < -8 || sx > W + 8) continue
        ctx.fillStyle = C.girder
        ctx.fillRect(sx, gd.y, gd.w, 3)
        ctx.fillStyle = C.girderBody
        ctx.fillRect(sx, gd.y + 3, gd.w, 4)
        ctx.fillStyle = C.rivet
        for (let i = 4; i < gd.w - 2; i += 10) ctx.fillRect(sx + i, gd.y + 4, 2, 2)
        // support struts down to nothing — they hang in the dusk
        ctx.fillStyle = C.girderBody
        ctx.fillRect(sx + 6, gd.y + 7, 2, 6)
        ctx.fillRect(sx + gd.w - 8, gd.y + 7, 2, 6)
    }
}

// ---- the gate at the end of the line ------------------------------------------
function paintGate(ctx, camX, tick) {
    const sx = GOAL_X - camX
    if (sx < -40 || sx > W + 40) return
    const pulse = 0.6 + 0.4 * Math.sin(tick / 12)
    // the light column
    ctx.fillStyle = C.gateLight
    ctx.globalAlpha = 0.25 * pulse
    ctx.fillRect(sx - 4, GROUND_Y - 72, 28, 72)
    ctx.globalAlpha = 1
    // the frame
    ctx.fillStyle = C.gate
    ctx.fillRect(sx - 8, GROUND_Y - 76, 6, 76)
    ctx.fillRect(sx + 22, GROUND_Y - 76, 6, 76)
    ctx.fillRect(sx - 8, GROUND_Y - 80, 36, 6)
    ctx.fillStyle = C.rivet
    ctx.fillRect(sx - 7, GROUND_Y - 79, 2, 2)
    ctx.fillRect(sx + 25, GROUND_Y - 79, 2, 2)
    // chevrons pointing in
    ctx.fillStyle = C.chevron
    for (let i = 0; i < 3; i++) {
        const cy = GROUND_Y - 24 - i * 14
        const off = (tick >> 4) % 3
        ctx.globalAlpha = i === off ? 1 : 0.45
        ctx.fillRect(sx + 2, cy, 4, 3)
        ctx.fillRect(sx + 6, cy + 3, 4, 3)
        ctx.fillRect(sx + 10, cy, 4, 3)
    }
    ctx.globalAlpha = 1
}

// ---- ammo cells ------------------------------------------------------------------
function paintCell(ctx, c, camX, tick) {
    const sx = c.x - camX
    if (sx < -8 || sx > W + 8) return
    const bob = c.drop && !c.rest ? 0 : Math.round(Math.sin(tick / 10 + c.x) * 1.5)
    const y = c.y + bob
    ctx.fillStyle = C.cell
    ctx.globalAlpha = 0.3
    ctx.fillRect(sx - 7, y - 7, 14, 14)
    ctx.globalAlpha = 1
    ctx.fillRect(sx - 5, y - 6, 10, 12)
    ctx.fillStyle = C.cellCore
    ctx.fillRect(sx - 2, y - 3, 4, 6)
    ctx.fillStyle = C.cell
    ctx.fillRect(sx - 5, y - 6, 10, 2)
}

// ---- VOLT-9 ----------------------------------------------------------------------
// The runner: amber armor over a dark suit, white visor, the bolt cannon on
// the leading arm. Four run frames, an air pose, the slide, a two-frame idle.
export function drawPlayer(ctx, p, tick, camX) {
    if (p.state === 'dead') return          // the burst owns the frame now
    const sx = Math.round(p.x - camX)
    const blink = p.invuln > 0 && (tick % 6) < 3
    ctx.globalAlpha = blink ? 0.45 : 1
    const face = p.face
    const fx = (dx) => (face > 0 ? dx : PLAYER_W - dx - 2)   // mirror within the box

    if (p.state === 'slide') {
        // low and long: helmet forward, legs trailing, cannon tucked
        const sy = Math.round(p.y) - SLIDE_H
        ctx.fillStyle = C.suit
        ctx.fillRect(sx + fx(0), sy + 6, PLAYER_W, 6)
        ctx.fillStyle = C.amber
        ctx.fillRect(sx + fx(10), sy + 1, 10, 8)          // helmet
        ctx.fillStyle = C.visor
        ctx.fillRect(sx + fx(15), sy + 3, 4, 3)
        ctx.fillStyle = C.cannon
        ctx.fillRect(sx + fx(12), sy + 8, 8, 4)
        ctx.fillStyle = C.suitDark
        ctx.fillRect(sx + fx(0), sy + 10, 8, 4)           // trailing boots
        ctx.globalAlpha = 1
        return
    }

    const air = p.state === 'air'
    const top = Math.round(p.y) - PLAYER_H
    const frame = p.state === 'run' ? Math.floor(p.anim / 2) % 4 : 0
    const bob = p.state === 'idle' ? (Math.floor(tick / 30) % 2) : 0
    const y = top + bob

    // legs — the run cycle is four frames of stride
    ctx.fillStyle = C.suit
    if (air) {
        ctx.fillRect(sx + fx(4), y + 18, 5, 6)
        ctx.fillRect(sx + fx(11), y + 17, 5, 7)
    } else if (p.state === 'run') {
        const strides = [
            [0, 4, 0, 0],   // contact: front leg forward
            [2, 2, 0, 2],   // passing
            [4, 0, 2, 0],   // contact: other leg forward
            [2, 2, 2, 2],   // passing, tucked
        ][frame]
        ctx.fillRect(sx + fx(3 + strides[0]), y + 18 - strides[1], 5, 8 - Math.max(0, strides[1] - 2))
        ctx.fillRect(sx + fx(10 + strides[2]), y + 18 - strides[3], 5, 8 - Math.max(0, strides[3] - 2))
        ctx.fillStyle = C.amberShade
        ctx.fillRect(sx + fx(3 + strides[0]), y + 24 - strides[1], 5, 2)
        ctx.fillRect(sx + fx(10 + strides[2]), y + 24 - strides[3], 5, 2)
    } else {
        ctx.fillRect(sx + fx(4), y + 18, 5, 8)
        ctx.fillRect(sx + fx(11), y + 18, 5, 8)
    }
    // torso — amber chest over the suit, red-orange belt
    ctx.fillStyle = C.suit
    ctx.fillRect(sx + fx(3), y + 8, 14, 11)
    ctx.fillStyle = C.amber
    ctx.fillRect(sx + fx(4), y + 8, 12, 7)
    ctx.fillStyle = C.amberShade
    ctx.fillRect(sx + fx(4), y + 13, 12, 2)
    ctx.fillStyle = C.hazard
    ctx.fillRect(sx + fx(4), y + 16, 12, 2)
    // head — helmet, visor, the glint
    ctx.fillStyle = C.amber
    ctx.fillRect(sx + fx(5), y, 11, 9)
    ctx.fillStyle = C.visor
    ctx.fillRect(sx + fx(9), y + 3, 6, 4)
    ctx.fillStyle = C.glint
    ctx.fillRect(sx + fx(12), y + 4, 2, 2)
    ctx.fillStyle = C.amberShade
    ctx.fillRect(sx + fx(5), y, 11, 2)
    // the bolt cannon on the leading arm
    ctx.fillStyle = C.cannon
    ctx.fillRect(sx + fx(12), y + 9, 9, 5)
    ctx.fillStyle = C.cannonDark
    ctx.fillRect(sx + fx(12), y + 12, 9, 2)
    ctx.fillStyle = C.muzzle
    ctx.fillRect(sx + fx(19), y + 10, 3, 3)
    ctx.globalAlpha = 1
}

// ---- RUSTER ------------------------------------------------------------------------
// The scrap biped: olive-rust body, one red eye, a two-frame tread. It flashes
// white for six ticks after every bolt that lands (the hit is seen, not guessed).
// Before a charge it plants for two ticks — tread frozen, eye flaring hot, body
// leaning into the wind-up — the classic's tell that the lunge is coming.
export function drawWalker(ctx, w, tick, camX) {
    if (!w.alive) return
    const sx = Math.round(w.x - camX)
    if (sx < -32 || sx > W + 32) return
    const flash = w.hitT > 0
    const top = GROUND_Y - WALKER_H
    const step = Math.floor(w.anim / 4) % 2
    const body = flash ? C.flash : C.ruster
    const plate = flash ? C.flash : C.rusterPlate
    const leg = flash ? C.flash : C.rusterLeg
    const charging = w.state === 'charge'
    const telegraph = w.state === 'telegraph'
    const lean = (charging || telegraph) ? (w.face > 0 ? 1 : -1) : 0

    // tread legs — two frames of stubby stride
    ctx.fillStyle = leg
    ctx.fillRect(sx + 3 + (step ? 1 : 0), top + 17, 6, 7)
    ctx.fillRect(sx + 13 - (step ? 1 : 0), top + 17, 6, 7)
    ctx.fillStyle = plate
    ctx.fillRect(sx + 2 + (step ? 1 : 0), top + 22, 8, 2)
    ctx.fillRect(sx + 12 - (step ? 1 : 0), top + 22, 8, 2)
    // body — plates and rivets, leaning into the charge
    ctx.fillStyle = body
    ctx.fillRect(sx + 2 + lean, top + 6, 18, 12)
    ctx.fillStyle = plate
    ctx.fillRect(sx + 2 + lean, top + 6, 18, 3)
    ctx.fillRect(sx + 4 + lean, top + 12, 14, 2)
    ctx.fillStyle = flash ? C.flash : C.rivet
    ctx.fillRect(sx + 5 + lean, top + 9, 2, 2)
    ctx.fillRect(sx + 15 + lean, top + 9, 2, 2)
    // arms — they swing with the tread
    ctx.fillStyle = plate
    ctx.fillRect(sx - 1 + lean, top + 9 + (step ? 1 : 0), 4, 6)
    ctx.fillRect(sx + 19 + lean, top + 9 - (step ? 1 : 0), 4, 6)
    // head dome and the one eye — hot when charging, flaring through the wind-up
    ctx.fillStyle = body
    ctx.fillRect(sx + 6 + lean, top, 10, 7)
    ctx.fillStyle = flash ? C.flash : ((charging || telegraph) ? C.eyeHot : C.eye)
    const eyeX = w.face > 0 ? sx + 12 : sx + 7
    ctx.fillRect(eyeX + lean, top + 2, 4, 3)
    if (!flash && (tick % 40) < 34) {
        // the halo grows and burns brighter while the walker winds up
        const halo = telegraph ? 2 : 1
        ctx.globalAlpha = telegraph ? 0.6 : 0.4
        ctx.fillRect(eyeX + lean - halo, top + 1 - halo, 6 + halo * 2, 5 + halo * 2)
        ctx.globalAlpha = 1
    }
}

// ---- bolts -------------------------------------------------------------------------
function paintBolt(ctx, b, camX) {
    const sx = Math.round(b.x - camX)
    if (sx < -12 || sx > W + 12) return
    ctx.fillStyle = C.bolt
    ctx.globalAlpha = 0.5
    ctx.fillRect(sx - (b.vx > 0 ? 5 : -5), b.y - 1, 5, 3)
    ctx.globalAlpha = 1
    ctx.fillStyle = C.bolt
    ctx.fillRect(sx, b.y, 8, 3)
    ctx.fillStyle = C.boltCore
    ctx.fillRect(sx + 2, b.y + 1, 4, 1)
}

// ---- the world ----------------------------------------------------------------------
export function paintWorld(ctx, gs) {
    const tick = gs.tick
    const camX = camXOf(gs)
    paintSky(ctx, tick)
    paintHills(ctx, camX)
    paintTerrain(ctx, camX)
    paintGate(ctx, camX, tick)
    for (const c of gs.cells) paintCell(ctx, c, camX, tick)
    for (const w of gs.walkers) drawWalker(ctx, w, tick, camX)
    for (const b of gs.bolts) paintBolt(ctx, b, camX)
    drawPlayer(ctx, gs.player, tick, camX)
}

// ---- the HUD -------------------------------------------------------------------------
// The vertical health bar lives below the top chrome strip (corner-clearance
// law #2899): x8, y20 — never in the canvas's top corners.
// #7448 item 2: every HUD string gets a 1px near-black shadow pass first.
// At phone width the 8px courier upscale leaves the title and the AMMO label
// at the legibility edge; the shadow keeps an edge through the scaling.
// Paint-only — font, sizes, positions and the bars are untouched.
const HUD_SHADOW = '#101018'
export function paintHud(ctx, gs) {
    const p = gs.player
    ctx.font = FONT
    ctx.textBaseline = 'top'
    // health — the vertical bar, cyan fill from the bottom
    ctx.fillStyle = C.hudFrame
    ctx.fillRect(7, 19, 10, 74)
    ctx.fillStyle = C.sky0
    ctx.fillRect(8, 20, 8, 72)
    const hpH = Math.round((p.hp / PLAYER_HP) * 72)
    ctx.fillStyle = C.hp
    ctx.fillRect(8, 20 + (72 - hpH), 8, hpH)
    ctx.fillStyle = C.sky0
    for (let i = 1; i < 4; i++) ctx.fillRect(8, 20 + i * 18, 8, 1)
    // ammo — the horizontal bar under it
    ctx.fillStyle = C.hudFrame
    ctx.fillRect(7, 99, 50, 8)
    ctx.fillStyle = C.sky0
    ctx.fillRect(8, 100, 48, 6)
    const amW = Math.round((p.ammo / MAX_AMMO) * 48)
    ctx.fillStyle = C.ammoCol
    ctx.fillRect(8, 100, amW, 6)
    ctx.fillStyle = HUD_SHADOW
    ctx.fillText('AMMO', 61, 100)
    ctx.fillStyle = C.dim
    ctx.fillText('AMMO', 60, 99)
    // the stage, centered — and the death count under it
    const title = 'THE SCRAPYARD LINE'
    const tx = Math.round((W - textW(title)) / 2)
    ctx.fillStyle = HUD_SHADOW
    ctx.fillText(title, tx + 1, 7)
    ctx.fillStyle = C.ink
    ctx.fillText(title, tx, 6)
    ctx.fillStyle = HUD_SHADOW
    const sub = `SLICE 1 · DEATHS ${gs.deaths}`
    const sx = Math.round((W - textW(sub)) / 2)
    ctx.fillText(sub, sx + 1, 17)
    ctx.fillStyle = C.dim
    ctx.fillText(sub, sx, 16)
}