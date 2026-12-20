// CAPSULE CHAIN art — THE AMBER REACH at dusk, 256x240, every pixel generated
// in code (docs/ART.md): a violet-indigo sky over cinder mesa ridges that
// drift in three parallax layers, the wayshrine's stone pillar, the glowing
// capsules, the SKYLARK's pale hull against the dark with its escort train
// of slate pods behind it, and the HUD strip — speed bar with its three
// notches, the chain chip, the score.
//
// The ridges are precomputed once at module load from a seeded PRNG (no
// Math.random anywhere in a paint path — the same frame paints the same
// frame). Animation comes from gs.tick: engine flicker, capsule pulse, lens
// glow, shot pulse, gate curtain, pod wake flicker.

import {
    W, H, HUD_H, STAGE_W, CHAIN, NOTCHES, BOMB_START,
    SHRINE_W, SHRINE_EYE_Y, SHRINE_H, GOAL_X,
} from './sim.js'

// ---- seeded ridges (deterministic, precomputed) ----------------------------
function mulberry32(a) {
    return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0
        let t = Math.imul(a ^ (a >>> 15), 1 | a)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}
const COL = 8
const COLS = Math.ceil((STAGE_W * 0.75 + W) / COL) + 4
function makeRidge(seed, base, amp) {
    const rnd = mulberry32(seed)
    const h = []
    let v = base
    for (let i = 0; i < COLS; i++) {
        v += (rnd() - 0.5) * amp
        v = Math.max(base - amp * 2.5, Math.min(base + amp * 2.5, v))
        h.push(Math.round(v / 4) * 4)          // chunky 4px steps — the era's grain
    }
    return h
}
// Each layer wears its own rock: strata bands parallel to the silhouette,
// speckle grain, vertical cracks and (near only) boulders on the ridge line,
// plus a dithered under-edge. Depths get less detail — the far layer keeps a
// single bedding plane, the near one is fully cinder. Colours stay inside the
// layer's own value range so the dusk palette never shifts.
const RIDGES = [
    {
        h: makeRidge(11, 148, 7), speed: 0.2, col: '#1a1030', edge: '#241638',
        strata: [[22, '#140b24']], grain: 0, dither: false, cracks: false, bumps: false,
    },
    {
        h: makeRidge(29, 170, 9), speed: 0.45, col: '#251639', edge: '#33204a',
        strata: [[16, '#1e1130'], [40, '#1e1130']], grain: 1, dither: false, cracks: false, bumps: false,
        grainDark: '#1f1231', grainLight: '#2e1c42',
    },
    {
        h: makeRidge(47, 192, 11), speed: 0.7, col: '#301c3e', edge: '#43285a',
        strata: [[12, '#271534'], [30, '#271534'], [52, '#271534']], grain: 3, dither: true, cracks: true, bumps: true,
        grainDark: '#241230', grainLight: '#3d2752', crack: '#1d0f2a', ditherCol: '#3a234c',
    },
]
// per-column decor, seeded once: bedding jitter, crack pick, grain speckles
function makeDecor(seed) {
    const rnd = mulberry32(seed)
    const out = []
    for (let i = 0; i < COLS; i++) out.push({
        jit: rnd(), crack: rnd(), gx: rnd(), gy: rnd(), gx2: rnd(), gy2: rnd(), bump: rnd(),
    })
    return out
}
const DECOR = [makeDecor(101), makeDecor(137), makeDecor(163)]
// the stars: fixed sky, a twinkle phase each
const STARS = (() => {
    const rnd = mulberry32(73)
    const out = []
    for (let i = 0; i < 40; i++) out.push({ x: Math.floor(rnd() * W), y: Math.floor(rnd() * 120), ph: Math.floor(rnd() * 90) })
    return out
})()

export const camXOf = (gs) => gs.camX

// ---- the world ---------------------------------------------------------------
export function paintWorld(ctx, gs) {
    const tick = gs.tick
    const camX = gs.camX

    // the dusk sky
    const sky = ctx.createLinearGradient(0, 0, 0, H)
    sky.addColorStop(0, '#100a28')
    sky.addColorStop(0.55, '#241238')
    sky.addColorStop(0.82, '#4a1f38')
    sky.addColorStop(1, '#7a3324')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, W, H)
    // stars, twinkling on their own phases
    for (const st of STARS) {
        if ((tick + st.ph) % 90 < 72) {
            ctx.fillStyle = st.ph % 3 === 0 ? '#f8d800' : '#c8c8e0'
            ctx.fillRect(st.x, st.y, 1, 1)
        }
    }
    // the horizon glow band — a soft rise, not a stripe
    const glow = ctx.createLinearGradient(0, 126, 0, 162)
    glow.addColorStop(0, 'rgba(200,104,16,0)')
    glow.addColorStop(0.5, 'rgba(200,104,16,0.20)')
    glow.addColorStop(1, 'rgba(200,104,16,0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 126, W, 36)

    // the three mesa layers
    for (let ri = 0; ri < RIDGES.length; ri++) {
        const r = RIDGES[ri]
        const dec = DECOR[ri]
        const off = camX * r.speed
        const first = Math.floor(off / COL)
        for (let sx = 0, i = first; sx < W; sx += COL, i++) {
            const ci = i % COLS
            const hy = r.h[ci]
            const d = dec[ci]
            ctx.fillStyle = r.col
            ctx.fillRect(sx, hy, COL, H - hy)
            ctx.fillStyle = r.edge
            ctx.fillRect(sx, hy, COL, 1)
            // the dithered under-edge — the hard 1px line softens into the rock
            if (r.dither) {
                ctx.fillStyle = r.ditherCol
                for (let px = 0; px < COL; px++) if ((px + ci) % 2 === 0) ctx.fillRect(sx + px, hy + 1, 1, 1)
            }
            // the strata — bedding planes riding the silhouette, jittering with it
            const jit = (d.jit * 3) | 0
            for (const [soff, scol] of r.strata) {
                const y = hy + soff + jit
                if (y < H) { ctx.fillStyle = scol; ctx.fillRect(sx, y, COL, 1) }
            }
            // the grain — speckles inside the fill, two shades
            const span = H - hy - 8
            for (let g = 0; g < r.grain; g++) {
                const gy = hy + 5 + (((g === 0 ? d.gy : g === 1 ? d.gy2 : d.jit) * span) | 0)
                const gx = sx + ((g === 0 ? d.gx : g === 1 ? d.gx2 : d.crack) * COL) | 0
                ctx.fillStyle = g % 2 === 0 ? r.grainDark : r.grainLight
                ctx.fillRect(gx, gy, 1, 1)
            }
            // the cracks — occasional vertical splits running down from the edge
            if (r.cracks && d.crack > 0.86) {
                ctx.fillStyle = r.crack
                ctx.fillRect(sx + 2 + ((d.jit * 4) | 0), hy + 3, 1, 7 + ((d.bump * 5) | 0))
            }
            // the boulders — small rocks sitting on the ridge line
            if (r.bumps && d.bump > 0.9) {
                ctx.fillStyle = r.col
                ctx.fillRect(sx + 1, hy - 2, 4, 2)
                ctx.fillStyle = r.edge
                ctx.fillRect(sx + 1, hy - 2, 4, 1)
            }
        }
    }

    // the wayshrine's pillar — stone rising out of the near ridge
    drawPillar(ctx, gs.shrine.x - camX)

    // the gate at the end of the reach
    drawGate(ctx, GOAL_X - camX, tick)

    // the capsules — all four ride the reach; taken ones are gone
    for (const cap of [gs.capsule, gs.capsule2, gs.capsule3, gs.capsule4]) {
        if (!cap.taken) drawCapsule(ctx, cap.x - camX, cap.y, tick)
    }

    // the wayshrine itself
    drawShrine(ctx, gs.shrine, camX, tick)

    // the wayshrine's shots — slow amber orbs with a pulse
    for (const sh of gs.shots) {
        const sx = sh.x - camX
        const pr = 3 + Math.sin(tick * 0.3 + sh.life * 0.2)
        ctx.fillStyle = 'rgba(248,168,0,0.35)'
        ctx.beginPath(); ctx.arc(sx, sh.y, pr + 2, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#f8a800'
        ctx.beginPath(); ctx.arc(sx, sh.y, pr, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#f8d800'
        ctx.fillRect(sx - 1, sh.y - 1, 2, 2)
        ctx.fillStyle = '#f8f8f8'
        ctx.fillRect(sx - 1, sh.y - 1, 1, 1)
    }

    // the ship's bolts
    for (const b of gs.bolts) {
        const bx = b.x - camX
        if (b.kind === 'missile') {
            ctx.fillStyle = '#f8a800'                       // the flame
            ctx.fillRect(bx - 4, b.y - 1, 3 + (tick % 2), 2)
            ctx.fillStyle = '#f8f8f8'                       // the dart
            ctx.fillRect(bx, b.y - 1, 6, 3)
            ctx.fillStyle = '#c86810'                       // the tip
            ctx.fillRect(bx + 6, b.y - 1, 3, 3)
        } else if (b.kind === 'beam') {
            // the beam — a wider cyan dart, white at the leading edge
            ctx.fillStyle = '#3ce8f8'
            ctx.fillRect(bx, b.y - 1, 10, 2)
            ctx.fillStyle = '#f8f8f8'
            ctx.fillRect(bx + 7, b.y - 1, 3, 2)
            if (b.pierced) {
                ctx.fillStyle = 'rgba(60,232,248,0.5)'
                ctx.fillRect(bx - 3, b.y - 1, 3, 2)
            }
        } else {
            ctx.fillStyle = '#f8d800'
            ctx.fillRect(bx, b.y - 1, 6, 2)
            ctx.fillStyle = '#f8f8f8'
            ctx.fillRect(bx + 4, b.y - 1, 2, 2)
        }
    }

    // the escort train — the spring chain, behind and below the SKYLARK
    if (gs.phase !== 'dying') {
        for (const pod of gs.player.pods) drawPod(ctx, { x: pod.x - camX, y: pod.y }, tick)
    }

    // the SKYLARK — it falls when the ship is dying
    const p = gs.player
    if (gs.phase !== 'dying' && !(p.invuln > 0 && (tick % 8) < 4)) {
        drawShip(ctx, { x: p.x - camX, y: p.y }, tick, p.chain)
    }

    // the shield bubble — rung 3's armor: a breathing cyan ring around the
    // SKYLARK; it rides even while the hull blinks through invincibility
    if (gs.shield && gs.phase !== 'dying') {
        const r = 13 + Math.sin(tick * 0.12)
        ctx.strokeStyle = 'rgba(60,232,248,0.55)'
        ctx.lineWidth = 1
        ctx.beginPath(); ctx.arc(p.x - camX + 2, p.y, r, 0, Math.PI * 2); ctx.stroke()
        ctx.strokeStyle = 'rgba(248,248,248,0.25)'
        ctx.beginPath(); ctx.arc(p.x - camX + 2, p.y, r - 2, 0, Math.PI * 2); ctx.stroke()
    }

    // the bomb flash — the sim owns the countdown, this owns the paint
    if (gs.bombFlash > 0) {
        ctx.fillStyle = `rgba(248,248,248,${(gs.bombFlash / 20) * 0.45})`
        ctx.fillRect(0, 0, W, H)
    }
}

// ---- the escort pod ----------------------------------------------------------------
// a small angular wingman of the SKYLARK's own family: slate hull, cyan eye,
// amber wake trailing off its tail. It faces the same way as the ship — it
// fires the same way.
export function drawPod(ctx, c, tick) {
    const { x, y } = c
    // the hull — a slate diamond, smaller than the ship it escorts
    ctx.fillStyle = '#7890a8'
    ctx.beginPath()
    ctx.moveTo(x + 4, y)
    ctx.lineTo(x - 2, y - 3)
    ctx.lineTo(x - 4, y)
    ctx.lineTo(x - 2, y + 3)
    ctx.closePath()
    ctx.fill()
    // the eye — cyan, the SKYLARK's cockpit colour
    ctx.fillStyle = '#3ce8f8'
    ctx.fillRect(x + 1, y - 1, 2, 2)
    // the wake — amber, two flicker frames, trailing left
    const fl = (tick % 2 === 0) ? 3 : 2
    ctx.fillStyle = '#f8a800'
    ctx.fillRect(x - 4 - fl, y - 1, fl, 2)
}

// ---- the ship -------------------------------------------------------------------
export function drawShip(ctx, c, tick, chain = 0) {
    const { x, y } = c
    // the hull — a pale delta against the dark
    ctx.fillStyle = '#b8c8d8'
    ctx.beginPath()
    ctx.moveTo(x + 9, y)
    ctx.lineTo(x - 6, y - 5)
    ctx.lineTo(x - 3, y)
    ctx.lineTo(x - 6, y + 5)
    ctx.closePath()
    ctx.fill()
    // the wing edge
    ctx.fillStyle = '#7890a8'
    ctx.fillRect(x - 6, y - 5, 3, 1)
    ctx.fillRect(x - 6, y + 4, 3, 1)
    // the cockpit glint
    ctx.fillStyle = '#3ce8f8'
    ctx.fillRect(x + 1, y - 1, 3, 2)
    ctx.fillStyle = (tick % 16) < 8 ? '#f8f8f8' : '#3ce8f8'
    ctx.fillRect(x + 2, y - 1, 1, 1)
    // the engine — two flicker frames
    const fl = (tick % 2 === 0) ? 3 : 2
    ctx.fillStyle = '#f8a800'
    ctx.fillRect(x - 6 - fl, y - 1, fl, 2)
    ctx.fillStyle = '#f8d800'
    ctx.fillRect(x - 6 - fl + 1, y - 1, 1, 2)
    // the missile pods — they light once the chain carries the missile
    if (chain >= CHAIN.indexOf('missile')) {
        ctx.fillStyle = '#7890a8'
        ctx.fillRect(x - 2, y - 7, 4, 2)
        ctx.fillRect(x - 2, y + 5, 4, 2)
        ctx.fillStyle = '#c86810'
        ctx.fillRect(x + 1, y - 7, 1, 2)
        ctx.fillRect(x + 1, y + 5, 1, 2)
    }
}

// ---- the wayshrine ---------------------------------------------------------------
export function drawShrine(ctx, s, camX, tick) {
    const x = s.x - camX
    const top = SHRINE_EYE_Y - SHRINE_H / 2
    const bot = SHRINE_EYE_Y + SHRINE_H / 2
    if (!s.alive) {
        // the stump it leaves — jagged, ember-warm, done
        ctx.fillStyle = '#3a2a44'
        ctx.beginPath()
        ctx.moveTo(x, bot)
        ctx.lineTo(x + 4, top + 26)
        ctx.lineTo(x + 9, top + 32)
        ctx.lineTo(x + 14, top + 24)
        ctx.lineTo(x + 20, top + 30)
        ctx.lineTo(x + SHRINE_W, bot)
        ctx.closePath()
        ctx.fill()
        ctx.fillStyle = '#c86810'
        ctx.fillRect(x + 8, top + 28, 2, 2)
        ctx.fillRect(x + 15, top + 26, 1, 1)
        return
    }
    // the body — an angular idol, wider at the base
    ctx.fillStyle = '#4a3550'
    ctx.beginPath()
    ctx.moveTo(x + 4, top)
    ctx.lineTo(x + SHRINE_W - 4, top)
    ctx.lineTo(x + SHRINE_W, bot)
    ctx.lineTo(x, bot)
    ctx.closePath()
    ctx.fill()
    // the lit face (it faces the oncoming ship — the left)
    ctx.fillStyle = '#5d4463'
    ctx.beginPath()
    ctx.moveTo(x + 4, top)
    ctx.lineTo(x + 10, top)
    ctx.lineTo(x + 8, bot)
    ctx.lineTo(x, bot)
    ctx.closePath()
    ctx.fill()
    // the carved strata
    ctx.fillStyle = '#3a2a44'
    ctx.fillRect(x + 2, top + 12, SHRINE_W - 4, 1)
    ctx.fillRect(x + 1, top + 26, SHRINE_W - 2, 1)
    ctx.fillRect(x + 1, bot - 10, SHRINE_W - 2, 1)
    // the carved glyph — dim amber, it warms as it wakes
    ctx.fillStyle = s.state === 'closed' ? '#7a4a18' : '#c86810'
    ctx.fillRect(x + 15, SHRINE_EYE_Y - 2, 4, 4)
    ctx.fillRect(x + 16, SHRINE_EYE_Y - 5, 2, 2)
    // the eye-lens
    const ex = x + 5, ey = SHRINE_EYE_Y
    if (s.state === 'closed') {
        ctx.fillStyle = '#2a1a30'
        ctx.fillRect(ex - 4, ey - 2, 8, 4)
        ctx.fillStyle = '#1a1020'
        ctx.fillRect(ex - 3, ey - 1, 6, 2)
    } else if (s.state === 'tell') {
        // the glint — and the "!" above, the tell the issue names
        ctx.fillStyle = (tick % 6) < 4 ? '#f8f8f8' : '#f8d800'
        ctx.fillRect(ex - 3, ey - 1, 6, 2)
        if ((tick % 8) < 6) {
            ctx.fillStyle = '#0a0618'
            ctx.fillRect(ex - 4, top - 16, 9, 12)
            ctx.fillStyle = '#f8f8f8'
            ctx.font = 'bold 10px "Courier New", monospace'
            ctx.textBaseline = 'top'
            ctx.fillText('!', ex - 1, top - 15)
        }
    } else {
        // open — the lens glows and flickers its charge
        const pul = Math.sin(tick * 0.4) * 1
        ctx.fillStyle = 'rgba(255,176,32,0.3)'
        ctx.beginPath(); ctx.arc(ex, ey, 7 + pul, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#ffb020'
        ctx.beginPath(); ctx.arc(ex, ey, 4, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = '#f8d800'
        ctx.fillRect(ex - 1, ey - 1, 3, 3)
        ctx.fillStyle = '#f8f8f8'
        ctx.fillRect(ex - 1, ey - 1, 1, 1)
    }
    // the hit flash
    if (s.hitT > 0) {
        ctx.fillStyle = 'rgba(248,248,248,0.55)'
        ctx.fillRect(x, top, SHRINE_W, SHRINE_H)
    }
}

function drawPillar(ctx, x) {
    if (x < -40 || x > W + 40) return
    const top = SHRINE_EYE_Y + SHRINE_H / 2
    ctx.fillStyle = '#3a2a44'
    ctx.fillRect(x + 4, top, 18, H - top)
    ctx.fillStyle = '#4a3550'
    ctx.fillRect(x + 4, top, 4, H - top)
    ctx.fillStyle = '#2e2038'
    for (let y = top + 10; y < H; y += 14) ctx.fillRect(x + 4, y, 18, 2)
}

function drawGate(ctx, x, tick) {
    if (x < -60 || x > W + 60) return
    // the two pylons
    ctx.fillStyle = '#5d4463'
    ctx.fillRect(x - 10, 44, 8, 168)
    ctx.fillRect(x + 34, 44, 8, 168)
    ctx.fillStyle = '#c86810'
    ctx.fillRect(x - 10, 44, 8, 4)
    ctx.fillRect(x + 34, 44, 8, 4)
    // the light curtain between them
    for (let i = 0; i < 5; i++) {
        const bx = x - 2 + i * 8
        const a = 0.25 + 0.2 * Math.sin(tick * 0.15 + i * 1.3)
        ctx.fillStyle = `rgba(248,216,0,${a.toFixed(3)})`
        ctx.fillRect(bx, 48, 4, 160)
    }
}

function drawCapsule(ctx, x, y, tick) {
    if (x < -24 || x > W + 24) return
    // the glow, the ring, the pulsing core, the orbiting sparks
    ctx.fillStyle = 'rgba(248,168,0,0.16)'
    ctx.beginPath(); ctx.arc(x, y, 14, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#f8a800'
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.stroke()
    const core = 3 + Math.sin(tick * 0.15) * 1.5
    ctx.fillStyle = '#f8d800'
    ctx.beginPath(); ctx.arc(x, y, core, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#f8f8f8'
    ctx.fillRect(x - 1, y - 1, 2, 2)
    ctx.fillStyle = '#f8a800'
    for (let i = 0; i < 4; i++) {
        const a = tick * 0.05 + (i * Math.PI) / 2
        ctx.fillRect(Math.round(x + Math.cos(a) * 13), Math.round(y + Math.sin(a) * 13), 1, 1)
    }
}

// ---- the HUD ------------------------------------------------------------------------
export function paintHud(ctx, gs) {
    // the score, top left
    ctx.font = 'bold 8px "Courier New", monospace'
    ctx.textBaseline = 'top'
    ctx.fillStyle = '#0a0618'
    ctx.fillText(`SCORE ${String(gs.score).padStart(6, '0')}`, 5, 5)
    ctx.fillStyle = '#f8d800'
    ctx.fillText(`SCORE ${String(gs.score).padStart(6, '0')}`, 4, 4)
    paintBombs(ctx, gs)
    ctx.fillStyle = '#785878'
    ctx.textAlign = 'right'
    ctx.fillText('AMBER REACH', W - 4, 4)
    ctx.textAlign = 'left'

    // the bottom strip
    const y = H - HUD_H
    ctx.fillStyle = '#0a0618'
    ctx.fillRect(0, y, W, HUD_H)
    ctx.fillStyle = '#c86810'
    ctx.fillRect(0, y, W, 1)

    // SPD label + the speed bar with its three notches
    ctx.fillStyle = '#f8a800'
    ctx.fillText('SPD', 8, y + 8)
    const bx = 34, bw = 96, by = y + 10
    ctx.fillStyle = '#2a1a3a'
    ctx.fillRect(bx, by, bw, 4)
    ctx.fillStyle = '#785878'
    for (let i = 0; i < NOTCHES.length; i++) ctx.fillRect(bx + Math.round((i * (bw - 2)) / (NOTCHES.length - 1)), by - 2, 1, 8)
    // the marker rides the notch
    const mx = bx + Math.round((gs.speedNotch * (bw - 2)) / (NOTCHES.length - 1))
    ctx.fillStyle = '#f8d800'
    ctx.beginPath()
    ctx.moveTo(mx, by - 4)
    ctx.lineTo(mx - 3, by - 8)
    ctx.lineTo(mx + 3, by - 8)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#f8d800'
    ctx.fillText(NOTCHES[gs.speedNotch], bx + bw + 6, y + 8)

    // the chain chip — GUN, then MISSILE, then the PODS rung with its train
    const cx = W - 60
    ctx.fillStyle = '#2a1a3a'
    ctx.fillRect(cx, y + 5, 52, 13)
    ctx.strokeStyle = '#785878'
    ctx.lineWidth = 1
    ctx.strokeRect(cx + 0.5, y + 5.5, 51, 12)
    const rung = CHAIN[gs.player.chain]
    if (rung === 'pods') {
        ctx.fillStyle = '#1a4a56'
        ctx.fillRect(cx + 1, y + 6, 50, 11)
        ctx.fillStyle = '#3ce8f8'
        ctx.fillText('PODS', cx + 5, y + 8)
        // the train's count — two amber pips, one per pod
        ctx.fillStyle = '#f8d800'
        ctx.fillRect(cx + 33, y + 9, 3, 5)
        ctx.fillRect(cx + 39, y + 9, 3, 5)
    } else if (rung === 'missile') {
        ctx.fillStyle = '#c86810'
        ctx.fillRect(cx + 1, y + 6, 50, 11)
        ctx.fillStyle = '#f8f8f8'
        ctx.fillText('MISSILE', cx + 6, y + 8)
    } else if (rung === 'shield') {
        ctx.fillStyle = '#1a4a56'
        ctx.fillRect(cx + 1, y + 6, 50, 11)
        ctx.fillStyle = '#3ce8f8'
        ctx.fillText('SHIELD', cx + 4, y + 8)
    } else if (rung === 'beam') {
        ctx.fillStyle = '#2a5a6a'
        ctx.fillRect(cx + 1, y + 6, 50, 11)
        ctx.fillStyle = '#f8f8f8'
        ctx.fillText('BEAM', cx + 10, y + 8)
    } else {
        ctx.fillStyle = '#b8c8d8'
        ctx.fillText('GUN', cx + 14, y + 8)
    }

}

// The bomb pips ride the TOP strip beside the score, not the bottom row:
// the bottom row already carries the speed bar, its notch name (CRUISE
// reaches x~178) and the chain chip, and a bomb row down there collides
// with the notch name. Top strip: score ends ~x62, AMBER REACH starts
// ~x199 — the loadout sits clean in between.
function paintBombs(ctx, gs) {
    ctx.fillStyle = '#0a0618'
    ctx.fillText('BOMB', 71, 5)
    ctx.fillStyle = '#f8f8f8'
    ctx.fillText('BOMB', 70, 4)
    for (let i = 0; i < BOMB_START; i++) {
        ctx.fillStyle = i < gs.bombs ? '#f8d800' : '#2a1a3a'
        ctx.fillRect(102 + i * 7, 5, 5, 6)
    }
}