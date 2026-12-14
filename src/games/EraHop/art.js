// ERA HOP art — the 1982 cabinet's look, generated in code (docs/ART.md bar,
// RETRO): bright sprites on black, a 5x5 lettering of our own, canvas wings
// and a flickering prop for CANARY, a delta with a burning throat for TERN,
// angular warning-striped HORNET scouts, and the CHRONO RING's pulse.
// Nothing here is copied from the original — it is our sky, drawn its way.

import { W, H, makeRng } from './sim.js'

// ---------------------------------------------------------- lettering ----
// A 5x5 pixel font of our own: five 5-bit rows per glyph, MSB left.
const G = {
  A: [14, 17, 17, 31, 17], B: [30, 17, 30, 17, 30], C: [15, 16, 16, 16, 15],
  D: [30, 17, 17, 17, 30], E: [31, 16, 30, 16, 31], F: [31, 16, 30, 16, 16],
  G: [15, 16, 19, 17, 15], H: [17, 17, 31, 17, 17], I: [31, 4, 4, 4, 31],
  J: [7, 2, 2, 18, 12], K: [17, 18, 28, 18, 17], L: [16, 16, 16, 16, 31],
  M: [17, 27, 21, 17, 17], N: [17, 25, 21, 19, 17], O: [14, 17, 17, 17, 14],
  P: [30, 17, 30, 16, 16], Q: [14, 17, 21, 18, 13], R: [30, 17, 30, 18, 17],
  S: [15, 16, 14, 1, 30], T: [31, 4, 4, 4, 4], U: [17, 17, 17, 17, 14],
  V: [17, 17, 17, 10, 4], W: [17, 17, 21, 27, 17], X: [17, 10, 4, 10, 17],
  Y: [17, 10, 4, 4, 4], Z: [31, 2, 4, 8, 31],
  '0': [14, 19, 21, 25, 14], '1': [4, 12, 4, 4, 14], '2': [30, 1, 14, 16, 31],
  '3': [30, 1, 6, 1, 30], '4': [18, 18, 31, 2, 2], '5': [31, 16, 30, 1, 30],
  '6': [14, 16, 30, 17, 14], '7': [31, 1, 2, 4, 4], '8': [14, 17, 14, 17, 14],
  '9': [14, 17, 15, 1, 14],
  ' ': [0, 0, 0, 0, 0], '.': [0, 0, 0, 0, 4], ',': [0, 0, 0, 4, 8],
  '-': [0, 0, 14, 0, 0], '/': [1, 2, 4, 8, 16], ':': [0, 4, 0, 4, 0],
  '!': [4, 4, 4, 0, 4], "'": [4, 4, 0, 0, 0], '(': [2, 4, 4, 4, 2], ')': [8, 4, 4, 4, 8],
  x: [0, 10, 4, 10, 0], // the lives marker — a small x
}

export function textWidth(msg, scale = 1) {
  return msg.length * 6 * scale - scale
}

export function text5(ctx, msg, x, y, col = '#f8f8f8', scale = 1) {
  ctx.fillStyle = col
  let cx = Math.round(x)
  const cy = Math.round(y)
  for (const ch of msg) {
    const g = G[ch] || G[ch.toUpperCase()]
    if (g) {
      for (let r = 0; r < 5; r++) {
        const row = g[r]
        if (!row) continue
        for (let c = 0; c < 5; c++) {
          if (row & (16 >> c)) ctx.fillRect(cx + c * scale, cy + r * scale, scale, scale)
        }
      }
    }
    cx += 6 * scale
  }
}

// ------------------------------------------------------------ starfield ----
// Decoration only, deterministic from a fixed visual seed — the sim's rng is
// never touched by paint (the determinism law keeps its hands clean).
const STARS = (() => {
  const rng = makeRng(0xe1a)
  return Array.from({ length: 46 }, () => ({
    x: rng() * W, y: rng() * H, b: 0.25 + rng() * 0.5, ph: rng() * 100,
  }))
})()

const CLOUDS = (() => {
  const rng = makeRng(0xc10d)
  return Array.from({ length: 4 }, (_, i) => ({
    x: rng() * W, y: 150 + rng() * 55, w: 26 + rng() * 30, sp: 0.04 + rng() * 0.05, i,
  }))
})()

// ------------------------------------------------------------- world ----
export function paintWorld(ctx, s, tick) {
  // black sky — the sprites pop the way the cabinet's did
  ctx.fillStyle = '#000000'
  ctx.fillRect(0, 0, W, H)

  // stars (twinkle is juice: a pure function of tick, no rng)
  for (const st of STARS) {
    const a = st.b * (0.55 + 0.45 * Math.sin((tick + st.ph) * 0.045))
    ctx.fillStyle = s.era === 2 ? `rgba(168,224,248,${a.toFixed(3)})` : `rgba(240,238,220,${a.toFixed(3)})`
    ctx.fillRect(st.x | 0, st.y | 0, 1, 1)
  }

  if (s.era === 1) {
    // THE CANOPY YEARS: crop fields below — dark olive rows, and cloud wisps
    // drifting east. Subtle: the field is the game, the sky is the set.
    ctx.fillStyle = '#131a0c'
    ctx.fillRect(0, H - 34, W, 34)
    ctx.fillStyle = '#1b2412'
    for (let y = H - 30; y < H; y += 6) {
      const off = Math.sin(y * 1.7) * 3
      ctx.fillRect(0, y + (off | 0) * 0, W, 1)
    }
    ctx.fillStyle = '#232d16'
    for (let x = 6; x < W; x += 24) ctx.fillRect(x + ((tick * 0.02) | 0) % 3, H - 33, 1, 33)
    for (const c of CLOUDS) {
      const cx = (c.x + tick * c.sp) % (W + 70) - 35
      ctx.fillStyle = 'rgba(38,44,52,0.5)'
      ctx.fillRect(cx, c.y, c.w, 3)
      ctx.fillRect(cx + 6, c.y - 2, c.w - 14, 2)
      ctx.fillRect(cx + 4, c.y + 3, c.w - 10, 2)
    }
  } else {
    // THE MACH YEARS: a deeper sky with jet-lane lights along the bottom and
    // contrail streaks overhead.
    const grad = ctx.createLinearGradient(0, 0, 0, H)
    grad.addColorStop(0, 'rgba(8,14,32,0.85)')
    grad.addColorStop(1, 'rgba(4,8,18,0.85)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = '#16233c'
    ctx.fillRect(0, H - 12, W, 12)
    ctx.fillStyle = '#2c4468'
    for (let x = 8; x < W; x += 32) ctx.fillRect(x, H - 8, 2, 2)
    ctx.fillStyle = 'rgba(120,160,200,0.16)'
    for (let i = 0; i < 3; i++) {
      const y = 30 + i * 52
      const x = (W + 120 - ((tick * (0.5 + i * 0.2)) % (W + 120))) - 60
      ctx.fillRect(x, y, 46, 1)
    }
  }
}

// -------------------------------------------------------------- craft ----
// Both craft draw nose-+x; the shell rotates by the heading.

export function drawCanary(ctx, x, y, heading, tick, invuln) {
  if (invuln && tick % 8 < 4) return // the invulnerability blink
  ctx.save()
  ctx.translate(Math.round(x), Math.round(y))
  ctx.rotate(heading)
  // lower wing — the wide canvas span, cream with rib lines
  ctx.fillStyle = '#e8d8a8'
  ctx.fillRect(-2, -11, 5, 22)
  ctx.fillStyle = '#b8a878'
  ctx.fillRect(0, -11, 1, 22)
  ctx.fillRect(2, -11, 1, 22)
  // upper wing — narrower, a shade lighter: the biplane reads from above
  ctx.fillStyle = '#f4e8c0'
  ctx.fillRect(-1, -8, 4, 16)
  // fuselage — wood olive, nose to tail
  ctx.fillStyle = '#5a4a28'
  ctx.fillRect(-9, -2, 18, 4)
  // tailplane + fin
  ctx.fillStyle = '#6a5a34'
  ctx.fillRect(-11, -5, 3, 10)
  ctx.fillRect(-11, -1, 4, 2)
  // struts
  ctx.fillStyle = '#2a2f18'
  ctx.fillRect(-1, -9, 1, 18)
  // pilot + the fluttering scarf (juice: a pure function of tick)
  ctx.fillStyle = '#d8b080'
  ctx.fillRect(-1, -1, 3, 3)
  ctx.fillStyle = '#c04030'
  const fl = Math.sin(tick * 0.3) * 2
  ctx.fillRect(-5, -1 + fl * 0.4, 4, 1)
  // propeller: a faint disc + a blade that flickers between two frames
  ctx.fillStyle = 'rgba(240,240,255,0.12)'
  ctx.beginPath()
  ctx.arc(9, 0, 6.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = tick % 4 < 2 ? 'rgba(220,220,235,0.75)' : 'rgba(220,220,235,0.3)'
  ctx.fillRect(9, -6, 1, 12)
  ctx.fillStyle = '#2a2f18'
  ctx.fillRect(8, -1, 2, 3)
  ctx.restore()
}

export function drawTern(ctx, x, y, heading, tick, invuln) {
  if (invuln && tick % 8 < 4) return
  ctx.save()
  ctx.translate(Math.round(x), Math.round(y))
  ctx.rotate(heading)
  // delta wing — silver with a cyan leading edge
  ctx.fillStyle = '#b8c8d8'
  ctx.beginPath()
  ctx.moveTo(8, 0)
  ctx.lineTo(-6, -9)
  ctx.lineTo(-3, 0)
  ctx.lineTo(-6, 9)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(88,216,240,0.65)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(8, 0)
  ctx.lineTo(-6, -9)
  ctx.moveTo(8, 0)
  ctx.lineTo(-6, 9)
  ctx.stroke()
  // spine + canopy
  ctx.fillStyle = '#d8e4f0'
  ctx.fillRect(-8, -1, 16, 2)
  ctx.fillStyle = '#58f0f8'
  ctx.fillRect(1, -1, 3, 2)
  // engine: a flickering throat + afterburner stubs
  const f = 0.7 + 0.3 * Math.sin(tick * 0.55)
  ctx.fillStyle = `rgba(248,160,64,${f.toFixed(3)})`
  ctx.fillRect(-11, -2, 3, 4)
  ctx.fillStyle = `rgba(255,240,200,${(f * 0.9).toFixed(3)})`
  ctx.fillRect(-10, -1, 2, 2)
  ctx.fillStyle = 'rgba(248,160,64,0.25)'
  ctx.fillRect(-15, -1, 4, 1)
  ctx.fillRect(-15, 0, 4, 1)
  ctx.restore()
}

// ------------------------------------------------------------- scouts ----
export function drawHornet(ctx, x, y, heading, tick, state) {
  ctx.save()
  ctx.translate(Math.round(x), Math.round(y))
  ctx.rotate(heading)
  // swept wings — dark grey, yellow tips
  ctx.fillStyle = '#40464e'
  ctx.beginPath()
  ctx.moveTo(1, -2)
  ctx.lineTo(-4, -8)
  ctx.lineTo(-6, -7)
  ctx.lineTo(-2, -2)
  ctx.closePath()
  ctx.moveTo(1, 2)
  ctx.lineTo(-4, 8)
  ctx.lineTo(-6, 7)
  ctx.lineTo(-2, 2)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#f8d030'
  ctx.fillRect(-6, -8, 2, 2)
  ctx.fillRect(-6, 6, 2, 2)
  // angular body with the warning bands
  ctx.fillStyle = '#2e3238'
  ctx.beginPath()
  ctx.moveTo(7, 0)
  ctx.lineTo(2, -3)
  ctx.lineTo(-5, -2)
  ctx.lineTo(-6, 0)
  ctx.lineTo(-5, 2)
  ctx.lineTo(2, 3)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#f8d030'
  ctx.fillRect(-1, -3, 2, 6)
  ctx.fillRect(-4, -2, 1, 4)
  // the eye — a red dot that BURNS when the stinger dives (the tell)
  if (state === 'dive') {
    ctx.fillStyle = 'rgba(240,64,48,0.35)'
    ctx.beginPath()
    ctx.arc(4, 0, 3.4, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = state === 'dive' ? '#ff5848' : '#f04030'
  ctx.fillRect(3, -1, 2, 2)
  // prop flicker
  ctx.fillStyle = 'rgba(220,220,235,0.14)'
  ctx.beginPath()
  ctx.arc(7.5, 0, 4, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = tick % 4 < 2 ? 'rgba(220,220,235,0.6)' : 'rgba(220,220,235,0.22)'
  ctx.fillRect(7, -4, 1, 8)
  ctx.restore()
}

// ---------------------------------------------------------- ring + boom ----
export function drawRing(ctx, x, y, t) {
  const px = Math.round(x)
  const py = Math.round(y)
  // glow
  const g = ctx.createRadialGradient(px, py, 2, px, py, 17)
  g.addColorStop(0, 'rgba(248,208,48,0.34)')
  g.addColorStop(1, 'rgba(248,208,48,0)')
  ctx.fillStyle = g
  ctx.fillRect(px - 17, py - 17, 34, 34)
  // the pulse: two rings breathing out of phase
  ctx.strokeStyle = '#f8d030'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.arc(px, py, 10 + Math.sin(t * 0.08) * 1.6, 0, Math.PI * 2)
  ctx.stroke()
  ctx.strokeStyle = '#58d8f0'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.arc(px, py, 6 + Math.sin(t * 0.08 + Math.PI) * 1.2, 0, Math.PI * 2)
  ctx.stroke()
  // rotating dashes — the machine is open, and it is counting
  ctx.strokeStyle = 'rgba(248,224,144,0.7)'
  ctx.lineWidth = 1
  ctx.setLineDash([3, 5])
  ctx.lineDashOffset = -t * 0.4
  ctx.beginPath()
  ctx.arc(px, py, 13.5, 0, Math.PI * 2)
  ctx.stroke()
  ctx.setLineDash([])
  ctx.lineDashOffset = 0
  // core sparkle
  ctx.fillStyle = t % 20 < 10 ? '#fff8d8' : '#f8d030'
  ctx.fillRect(px - 1, py - 1, 2, 2)
}

// Comic boom: an expanding jagged star, the cabinet's onomatopoeia made ink.
export function drawBoom(ctx, x, y, age, era) {
  const r = 2 + age * 1.3
  const a = Math.max(0, 1 - age / 12)
  ctx.strokeStyle = era === 2 ? `rgba(88,216,240,${a.toFixed(3)})` : `rgba(248,208,48,${a.toFixed(3)})`
  ctx.lineWidth = 1.5
  ctx.beginPath()
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2
    const rr = i % 2 === 0 ? r : r * 0.55
    const px = x + Math.cos(ang) * rr
    const py = y + Math.sin(ang) * rr
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.stroke()
  ctx.fillStyle = `rgba(255,248,216,${(a * 0.9).toFixed(3)})`
  ctx.fillRect(x - 1, y - 1, 2, 2)
}

// ---------------------------------------------------------------- HUD ----
// The top strip keeps the corner-clearance law (#2899): no ink left of x=78
// or right of x=294 on the top rows — the ARCADE/PAUSE pills own those.
export function paintHud(ctx, s) {
  text5(ctx, `SCORE ${String(s.score).padStart(6, '0')}`, 84, 5, '#f8f8f8', 1)
  // lives as little x-marks after the score
  for (let i = 0; i < s.lives; i++) {
    text5(ctx, 'x', 84 + 72 + i * 8, 5, s.era === 2 ? '#58d8f0' : '#e8d8a8', 1)
  }
  const eraTxt = s.era === 2 ? 'ERA II' : 'ERA I'
  text5(ctx, eraTxt, 190, 5, s.era === 2 ? '#58d8f0' : '#f8d030', 1)
  const waveTxt = `WAVE ${s.wave}`
  text5(ctx, waveTxt, 290 - textWidth(waveTxt, 1), 5, '#a8b0b8', 1)
}