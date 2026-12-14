// BIG LOOP art — everything drawn in code at 320x224, the RETRO bar (ART.md):
// banded skies, a slitted retro sun, a glowing perspective grid, chunky
// scaled sprites with 2–4 frame animation, and THE LONG drawn as a serpent
// whose body is literally a train of loops. The camera roll of the big loop
// rotates the whole world layer around screen center; the rider and HUD stay
// fixed, like the cabinet's overlay.

import { VIEW_W as W, VIEW_H as H, HORIZON_Y, FOCAL, CAM_HEIGHT, ZONES, SPREAD_TICKS, bossHead, bossSegment } from './sim.js'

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

// --- projection ------------------------------------------------------------

function proj(wx, wy, depth, cam) {
    const s = FOCAL / Math.max(depth, 0.6)
    return { x: W / 2 + (wx - cam.x) * s, y: HORIZON_Y + (cam.y - wy) * s, s }
}

function camOf(st) {
    const pathY = st.loopT >= 0 ? (1 - Math.cos(st.loopT * Math.PI * 2)) * 9 : 0
    return { x: st.x * 0.6, y: pathY + CAM_HEIGHT + (st.y - 3) * 0.3 }
}

// --- sky, sun, ground ------------------------------------------------------

function drawSky(ctx, pal, st, t) {
    const bands = pal.sky
    const bh = (HORIZON_Y + 40) / bands.length
    for (let i = 0; i < bands.length; i++) {
        ctx.fillStyle = bands[i]
        ctx.fillRect(-W, -H + i * bh - 20, W * 3, bh + 1)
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
    // the slitted retro sun, half-dropped at the horizon
    const sunX = W / 2 - cam0x(st) * 2
    const sunY = HORIZON_Y - 6
    const r = 46
    ctx.save()
    ctx.beginPath(); ctx.rect(-W, -H, W * 3, HORIZON_Y + 34 + H); ctx.clip()
    const g = ctx.createLinearGradient(0, sunY - r, 0, sunY + r)
    g.addColorStop(0, pal.sun); g.addColorStop(1, pal.sunSlit)
    ctx.fillStyle = g
    ctx.beginPath(); ctx.arc(sunX, sunY, r, 0, Math.PI * 2); ctx.fill()
    // slits eat the lower half — the era's signature
    ctx.fillStyle = bands[bands.length - 2]
    for (let i = 0; i < 6; i++) {
        const yy = sunY + 4 + i * 7
        ctx.fillRect(sunX - r, yy, r * 2, 1.5 + i * 0.7)
    }
    ctx.restore()
}

function cam0x(st) { return st.x * 0.6 }

function drawGround(ctx, pal, st, cam) {
    // ground body below the horizon
    const g = ctx.createLinearGradient(0, HORIZON_Y, 0, H)
    g.addColorStop(0, pal.ground[0]); g.addColorStop(1, pal.ground[1])
    ctx.fillStyle = g
    ctx.fillRect(-W, HORIZON_Y, W * 3, H * 2)
    // horizon glow line
    ctx.fillStyle = pal.grid
    ctx.globalAlpha = 0.8
    ctx.fillRect(-W, HORIZON_Y - 1, W * 3, 1.5)
    ctx.globalAlpha = 1

    // horizontal grid lines scroll with d — the rush made visible
    ctx.strokeStyle = pal.grid
    ctx.lineWidth = 1
    const scroll = st.d % 10
    for (let k = 1; k <= 26; k++) {
        const depth = k * 10 - scroll
        if (depth < 2) continue
        const p = proj(0, 0, depth, cam)
        if (p.y > H + 4) continue
        ctx.globalAlpha = Math.max(0.12, 1 - depth / 260)
        ctx.beginPath(); ctx.moveTo(-W, p.y); ctx.lineTo(W * 2, p.y); ctx.stroke()
    }
    // radial lines converging on the vanishing point
    for (let xg = -28; xg <= 28; xg += 4) {
        const p1 = proj(xg, 0, 3, cam)
        const p2 = proj(xg, 0, 260, cam)
        ctx.globalAlpha = 0.35
        ctx.beginPath(); ctx.moveTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.stroke()
    }
    ctx.globalAlpha = 1
}

// --- sprites ----------------------------------------------------------------

function drawSpur(ctx, p, t, flash) {
    // fast homing drone: diamond body, flapping fins, one glowing eye
    const s = p.s * 1.1
    const flap = Math.floor(t / 6) % 2 ? 1 : -1
    ctx.save(); ctx.translate(p.x, p.y)
    if (flash) { ctx.fillStyle = '#fff' } else { ctx.fillStyle = '#ff4d6d' }
    ctx.beginPath()
    ctx.moveTo(0, -s * 0.9); ctx.lineTo(s * 0.7, 0); ctx.lineTo(0, s * 0.7); ctx.lineTo(-s * 0.7, 0)
    ctx.closePath(); ctx.fill()
    ctx.fillStyle = flash ? '#fff' : '#8e1230'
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
    const s = Math.max(1.2, p.s * (enemy ? 0.9 : 0.7))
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
    const s = p.s * 2.2
    const jaw = Math.sin(t * 0.08) > 0.4 ? 1 : 0
    ctx.save(); ctx.translate(p.x, p.y)
    ctx.fillStyle = enraged ? '#c2255c' : '#7048e8'
    ctx.beginPath()
    ctx.moveTo(0, -s * 0.9); ctx.lineTo(s * 0.85, -s * 0.2); ctx.lineTo(s * 0.6, s * 0.55)
    ctx.lineTo(-s * 0.6, s * 0.55); ctx.lineTo(-s * 0.85, -s * 0.2)
    ctx.closePath(); ctx.fill()
    // horns
    ctx.fillStyle = '#ffe066'
    ctx.beginPath(); ctx.moveTo(-s * 0.5, -s * 0.55); ctx.lineTo(-s * 0.95, -s * 1.25); ctx.lineTo(-s * 0.25, -s * 0.75); ctx.closePath(); ctx.fill()
    ctx.beginPath(); ctx.moveTo(s * 0.5, -s * 0.55); ctx.lineTo(s * 0.95, -s * 1.25); ctx.lineTo(s * 0.25, -s * 0.75); ctx.closePath(); ctx.fill()
    // eyes — they burn when enraged
    ctx.fillStyle = enraged ? '#ff2d2d' : '#ffe066'
    ctx.beginPath(); ctx.arc(-s * 0.32, -s * 0.15, s * 0.14, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.arc(s * 0.32, -s * 0.15, s * 0.14, 0, Math.PI * 2); ctx.fill()
    // jaw
    ctx.fillStyle = '#2a1f44'
    ctx.fillRect(-s * 0.45, s * (0.2 + jaw * 0.12), s * 0.9, s * (0.22 + jaw * 0.18))
    ctx.fillStyle = '#eaffff'
    for (let i = 0; i < 4; i++) {
        ctx.fillRect(-s * 0.4 + i * s * 0.24, s * (0.2 + jaw * 0.12), s * 0.1, s * 0.1)
    }
    ctx.restore()
    // health bar
    const bw = 120
    ctx.fillStyle = '#00000088'; ctx.fillRect(W / 2 - bw / 2 - 1, 13, bw + 2, 6)
    ctx.fillStyle = enraged ? '#ff2d2d' : '#39e6ff'
    ctx.fillRect(W / 2 - bw / 2, 14, bw * Math.max(0, B.hp / B.max), 4)
    ctx.fillStyle = '#eaffff'; ctx.font = 'bold 7px monospace'; ctx.textAlign = 'center'
    ctx.fillText(ZONES[st.zoneIdx].boss, W / 2, 11)
}

// --- the rider: DART on the hover-cycle --------------------------------------

function drawRider(ctx, st, t, bank) {
    if (st.invuln > 0 && Math.floor(t / 4) % 2) return // blink while invulnerable
    const rx = W / 2 + st.x * 5.2
    const ry = H - 36 - (st.y - 3) * 4.5
    ctx.save(); ctx.translate(rx, ry); ctx.rotate(bank * 0.35)
    // thruster wash
    ctx.globalAlpha = 0.6
    const fl = 3 + Math.sin(t * 0.9) * 1.5
    ctx.fillStyle = '#39e6ff'
    ctx.beginPath(); ctx.moveTo(-4, 8); ctx.lineTo(0, 8 + fl * 2); ctx.lineTo(4, 8); ctx.closePath(); ctx.fill()
    ctx.globalAlpha = 1
    // hover-cycle: wedge hull, canopy, swept fins
    ctx.fillStyle = '#d0d7ff'
    ctx.beginPath()
    ctx.moveTo(0, -10); ctx.lineTo(7, 4); ctx.lineTo(4, 8); ctx.lineTo(-4, 8); ctx.lineTo(-7, 4)
    ctx.closePath(); ctx.fill()
    ctx.fillStyle = '#5f6bd8'
    ctx.fillRect(-9, 2, 18, 3)
    ctx.fillStyle = '#ff4d6d'
    ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(2.5, -4); ctx.lineTo(-2.5, -4); ctx.closePath(); ctx.fill()
    // rider: torso + helmet, leaning into the bank
    ctx.fillStyle = '#22b8cf'
    ctx.fillRect(-2.5, -6, 5, 6)
    ctx.fillStyle = '#ffe066'
    ctx.beginPath(); ctx.arc(0 + bank * 1.5, -8, 2.6, 0, Math.PI * 2); ctx.fill()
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
    drawSky(ctx, pal, st, t)
    drawGround(ctx, pal, st, cam)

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
        if (e.kind === 'spur') drawSpur(ctx, p, t + e.phase * 10, false)
        else if (e.kind === 'hulk') drawHulk(ctx, p, t, e.fire < 14)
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
    // lives as little cycles
    ctx.textAlign = 'right'
    for (let i = 0; i < st.lives - (st.phase === 'dead' ? 0 : 0); i++) {
        const lx = W - 8 - i * 12
        ctx.fillStyle = '#d0d7ff'
        ctx.beginPath(); ctx.moveTo(lx, 3); ctx.lineTo(lx + 4, 8); ctx.lineTo(lx, 10); ctx.lineTo(lx - 4, 8); ctx.closePath(); ctx.fill()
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