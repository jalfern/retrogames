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

// ------------------------------------------------- the era backdrops ----
// #7476 item 3: one painted stage per era, the way the cabinet's painted
// stages were the memory. Eras I and II get a cached parallax layer, 2W wide
// so the drift wraps seamlessly (a W-wide window is always drawn from [off,
// off+W) inside it). Built lazily on first paint, seeded, never rng-fed by
// the sim. CANOPY YEARS: dusk over ridge and crop field. MACH YEARS:
// stratosphere night — crescent moon, cirrus, the city grid far below.
// PHOENIX YEARS (#7476 #1): molten dawn with rising embers — pure procedural,
// no cached layer; the embers ARE the parallax.
let canopyLayer = null
let machLayer = null

function buildCanopyLayer() {
  const c = document.createElement('canvas')
  c.width = W * 2
  c.height = H
  const g = c.getContext('2d')
  const rng = makeRng(0x5eed1)
  // far ridge — two sine-mixed hill bands, dark against the dusk
  const ridge = (base, amp, f1, f2, ph, col) => {
    g.fillStyle = col
    for (let x = 0; x < W * 2; x += 2) {
      const h = amp * (0.6 + 0.4 * Math.sin(x * f1 + ph)) + amp * 0.5 * Math.sin(x * f2 + ph * 2)
      g.fillRect(x, base - Math.max(2, h | 0), 2, H - base + Math.max(2, h | 0))
    }
  }
  ridge(H - 40, 11, 0.021, 0.047, 1.3, '#141d29')
  ridge(H - 33, 8, 0.033, 0.071, 4.1, '#18251c')
  // the crop field: furlow rows with perspective spacing, posts every 24px
  g.fillStyle = '#131a0c'
  g.fillRect(0, H - 26, W * 2, 26)
  for (let i = 0; i < 7; i++) {
    const y = H - 24 + i * i * 0.55 + i * 2
    g.fillStyle = i % 2 ? '#1b2412' : '#202a14'
    g.fillRect(0, y | 0, W * 2, 1 + (i > 3 ? 1 : 0))
  }
  g.fillStyle = '#232d16'
  for (let x = 6; x < W * 2; x += 24) g.fillRect(x, H - 25, 1, 6)
  // a few field lights — the farm that never sleeps, warm pixels in the dark
  g.fillStyle = '#f8b040'
  for (let i = 0; i < 10; i++) {
    g.fillRect((rng() * W * 2) | 0, H - 22 + ((rng() * 18) | 0), 1, 1)
  }
  return c
}

function buildMachLayer() {
  const c = document.createElement('canvas')
  c.width = W * 2
  c.height = H
  const g = c.getContext('2d')
  const rng = makeRng(0xc1e7)
  // cirrus — thin high wisps, broken into segments so they read as wind
  for (let i = 0; i < 5; i++) {
    const y = 26 + i * 30 + ((rng() * 8) | 0)
    let x = rng() * 60
    while (x < W * 2) {
      const len = 30 + rng() * 70
      g.fillStyle = `rgba(150,190,225,${(0.08 + rng() * 0.08).toFixed(3)})`
      g.fillRect(x | 0, y, len | 0, 1)
      if (rng() < 0.5) g.fillRect((x + 6) | 0, y - 1, (len * 0.6) | 0, 1)
      x += len + 20 + rng() * 80
    }
  }
  // the city grid far below — blocks with lit windows, streets between
  g.fillStyle = '#070b14'
  g.fillRect(0, H - 24, W * 2, 24)
  for (let bx = 0; bx < W * 2; bx += 18) {
    const bh = 6 + ((rng() * 14) | 0)
    g.fillStyle = '#0c1322'
    g.fillRect(bx + 2, H - bh, 13, bh)
    for (let wy = H - bh + 2; wy < H - 2; wy += 3) {
      for (let wx = bx + 3; wx < bx + 14; wx += 3) {
        const r = rng()
        if (r < 0.4) continue
        g.fillStyle = r < 0.75 ? '#f8d030' : r < 0.92 ? '#58d8f0' : '#e87840'
        g.fillRect(wx, wy, 1, 1)
      }
    }
  }
  return c
}

// draw one era's whole sky (base, stars, layer, moving bits) — the hop
// transition renders the destination era through this into a scratch canvas
function drawEraSky(ctx, era, tick) {
  if (era === 1) {
    // THE CANOPY YEARS: dusk — deep blue overhead falling to a burnt horizon,
    // the scan-lined sun low over the ridge, cloud wisps drifting east.
    const grad = ctx.createLinearGradient(0, 0, 0, H)
    grad.addColorStop(0, '#0b1020')
    grad.addColorStop(0.55, '#1c1626')
    grad.addColorStop(0.8, '#3a2430')
    grad.addColorStop(1, '#5a3428')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, W, H)
    // early stars only in the upper sky — none over the fields
    for (const st of STARS) {
      if (st.y > H - 78) continue
      const a = st.b * (0.55 + 0.45 * Math.sin((tick + st.ph) * 0.045))
      ctx.fillStyle = `rgba(240,238,220,${a.toFixed(3)})`
      ctx.fillRect(st.x | 0, st.y | 0, 1, 1)
    }
    // the retro sun: a disc with scan gaps across its lower half
    const sx = 232, sy = H - 62
    ctx.fillStyle = '#f8b040'
    ctx.beginPath()
    ctx.arc(sx, sy, 15, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#3a2430'
    ctx.fillRect(sx - 16, sy + 3, 32, 2)
    ctx.fillRect(sx - 16, sy + 8, 32, 2)
    ctx.fillRect(sx - 16, sy + 12, 32, 3)
    // ridge + fields drift slow (the layer), clouds drift over them
    if (!canopyLayer) canopyLayer = buildCanopyLayer()
    const off = (tick * 0.12) % W
    ctx.drawImage(canopyLayer, -off | 0, 0)
    for (const c of CLOUDS) {
      const cx = (c.x + tick * c.sp) % (W + 70) - 35
      ctx.fillStyle = 'rgba(120,90,80,0.4)'
      ctx.fillRect(cx, c.y, c.w, 3)
      ctx.fillRect(cx + 6, c.y - 2, c.w - 14, 2)
      ctx.fillRect(cx + 4, c.y + 3, c.w - 10, 2)
    }
  } else if (era === 2) {
    // THE MACH YEARS: stratosphere night — near-black overhead, a crescent
    // moon, cirrus and the city grid sliding below, contrails overhead.
    const grad = ctx.createLinearGradient(0, 0, 0, H)
    grad.addColorStop(0, '#04060e')
    grad.addColorStop(0.6, '#0a1226')
    grad.addColorStop(1, '#101c32')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, W, H)
    for (const st of STARS) {
      const a = st.b * (0.55 + 0.45 * Math.sin((tick + st.ph) * 0.045))
      ctx.fillStyle = `rgba(168,224,248,${a.toFixed(3)})`
      ctx.fillRect(st.x | 0, st.y | 0, 1, 1)
    }
    // the crescent moon — a lit disc with the night taking a bite out of it
    ctx.fillStyle = '#dce8f0'
    ctx.beginPath()
    ctx.arc(272, 34, 11, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#04060e'
    ctx.beginPath()
    ctx.arc(277, 31, 10, 0, Math.PI * 2)
    ctx.fill()
    // cirrus + city drift; the city faster (it is nearer)
    if (!machLayer) machLayer = buildMachLayer()
    const off = (tick * 0.22) % W
    ctx.drawImage(machLayer, -off | 0, 0)
    // contrail streaks — the era's signature, faster than the cirrus
    ctx.fillStyle = 'rgba(120,180,220,0.2)'
    for (let i = 0; i < 3; i++) {
      const y = 30 + i * 52
      const x = (W + 120 - ((tick * (0.5 + i * 0.2)) % (W + 120))) - 60
      ctx.fillRect(x, y, 46, 1)
      ctx.fillRect(x + 8, y + 2, 30, 1)
    }
    // one night traffic light crossing the low sky, blinking
    const tx = (tick * 0.35) % (W + 40) - 20
    ctx.fillStyle = tick % 30 < 15 ? '#f04030' : '#581810'
    ctx.fillRect(tx | 0, H - 34, 2, 1)
  } else {
    // THE PHOENIX YEARS (#7476 #1): dawn after the burn — the mach-years sky
    // cooled into a molten morning: maroon overhead, a risen sun eating the
    // horizon, embers climbing. No cached layer: pure procedural, cheap.
    const grad = ctx.createLinearGradient(0, 0, 0, H)
    grad.addColorStop(0, '#14060e')
    grad.addColorStop(0.5, '#38101c')
    grad.addColorStop(0.78, '#802818')
    grad.addColorStop(1, '#d86018')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, W, H)
    // the last night stars — only the high ones, fading with the dawn
    for (const st of STARS) {
      if (st.y > H * 0.45) continue
      const a = st.b * 0.5 * (0.55 + 0.45 * Math.sin((tick + st.ph) * 0.045))
      ctx.fillStyle = `rgba(240,220,200,${a.toFixed(3)})`
      ctx.fillRect(st.x | 0, st.y | 0, 1, 1)
    }
    // the risen sun: a bright disc with scan gaps, hotter than era I's sun —
    // this one is up, not going down
    const sx = 96, sy = H - 46
    ctx.fillStyle = 'rgba(248,160,48,0.25)'
    ctx.beginPath()
    ctx.arc(sx, sy, 26, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#f8d030'
    ctx.beginPath()
    ctx.arc(sx, sy, 14, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#802818'
    ctx.fillRect(sx - 15, sy + 4, 30, 2)
    ctx.fillRect(sx - 15, sy + 9, 30, 2)
    // embers rising — the era's signature: deterministic motes climbing and
    // flickering out, wrapping like everything else on the sky
    for (let i = 0; i < 14; i++) {
      const ex = (i * 53 + 17) % W
      const ey = H - ((tick * (0.3 + (i % 3) * 0.14) + i * 37) % (H + 20))
      const fl = 0.4 + 0.6 * Math.abs(Math.sin((tick + i * 11) * 0.09))
      ctx.fillStyle = `rgba(248,140,48,${(fl * 0.7).toFixed(3)})`
      ctx.fillRect(ex, ey | 0, 1 + (i % 2), 1)
    }
  }
}

// ------------------------------------------------------------- world ----
// hop (#7476 item 3): { t, total, from, to } — the time-machine stutter. The
// old sky holds, then the new one stamps in row by row from the top, the
// reveal frontier jittering and glowing like a torn window. Render-side only:
// the sim's era flipped the moment the ring was taken; this is the paint.
let hopCanvas = null

export function paintWorld(ctx, s, tick, hop) {
  if (!hop) {
    drawEraSky(ctx, s.era, tick)
    return
  }
  drawEraSky(ctx, hop.from, tick)
  if (!hopCanvas) {
    hopCanvas = document.createElement('canvas')
    hopCanvas.width = W
    hopCanvas.height = H
  }
  const hg = hopCanvas.getContext('2d')
  hg.clearRect(0, 0, W, H)
  drawEraSky(hg, hop.to, tick)
  const reveal = Math.min(1, hop.t / hop.total)
  const rows = H / 4
  for (let r = 0; r < rows; r++) {
    const th = r / rows
    if (reveal <= th) continue
    const y = r * 4
    const frontier = reveal - th < 0.06
    // the frontier tears; a few rows past it stutter out of true
    const jx = frontier
      ? ((r * 37 + hop.t * 5) % 9) - 4
      : ((r * 131 + hop.t * 7) % 97 < 6 ? ((r * 17) % 7) - 3 : 0)
    ctx.drawImage(hopCanvas, 0, y, W, 4, jx, y, W, 4)
  }
  // the reveal frontier itself — a bright line sweeping down the window
  const fy = Math.min(H - 1, Math.floor(reveal * rows) * 4)
  ctx.fillStyle = 'rgba(248,248,255,0.75)'
  ctx.fillRect(0, fy, W, 1)
  // #7476 item 5 — the warp tunnel: rings and streaks race out of the hop
  // point while the old sky tears row by row. The time machine reads as an
  // event that fills the window, not a cut (#7476 item 1's ask, here for
  // the hop itself). Pure paint — the sim never sees it.
  const cx = s.player.x
  const cy = s.player.y
  const maxR = 260
  for (let i = 0; i < 3; i++) {
    const rr = ((reveal * 1.35 + i / 3) % 1) * maxR
    if (rr < 6) continue
    ctx.strokeStyle = i === 1 ? 'rgba(88,216,240,0.5)' : 'rgba(248,248,255,0.55)'
    ctx.lineWidth = rr > maxR * 0.7 ? 1 : 2
    ctx.beginPath()
    ctx.arc(cx, cy, rr, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.strokeStyle = 'rgba(248,248,255,0.35)'
  ctx.lineWidth = 1
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + hop.t * 0.03
    const r0 = 10 + ((hop.t * 7 + i * 31) % 40)
    const r1 = r0 + 26 + reveal * 60
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0)
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1)
    ctx.stroke()
  }
}

// -------------------------------------------------------------- craft ----
// Both craft draw nose-+x; the shell rotates by the heading.

export function drawCanary(ctx, x, y, heading, tick, invuln, bank = 0, speed = 0) {
  if (invuln && tick % 8 < 4) return // the invulnerability blink
  ctx.save()
  ctx.translate(Math.round(x), Math.round(y))
  ctx.rotate(heading)
  // bank (#7476 item 6): into a turn the wings fold toward the turn side —
  // the span foreshortens and the airframe slides a pixel that way. Straight
  // and level, bank is 0 and the pose is the level pose.
  const b = Math.max(-1, Math.min(1, bank))
  ctx.translate(0, b * 1.5)
  ctx.save()
  ctx.scale(1, 1 - 0.42 * Math.abs(b))
  // lower wing — the wide canvas span, cream with rib lines
  ctx.fillStyle = '#e8d8a8'
  ctx.fillRect(-2, -11, 5, 22)
  ctx.fillStyle = '#b8a878'
  ctx.fillRect(0, -11, 1, 22)
  ctx.fillRect(2, -11, 1, 22)
  // upper wing — narrower, a shade lighter: the biplane reads from above
  ctx.fillStyle = '#f4e8c0'
  ctx.fillRect(-1, -8, 4, 16)
  // struts
  ctx.fillStyle = '#2a2f18'
  ctx.fillRect(-1, -9, 1, 18)
  ctx.restore()
  // fuselage — wood olive, nose to tail
  ctx.fillStyle = '#5a4a28'
  ctx.fillRect(-9, -2, 18, 4)
  // tailplane + fin
  ctx.fillStyle = '#6a5a34'
  ctx.fillRect(-11, -5, 3, 10)
  ctx.fillRect(-11, -1, 4, 2)
  // pilot + the fluttering scarf (juice: a pure function of tick)
  ctx.fillStyle = '#d8b080'
  ctx.fillRect(-1, -1, 3, 3)
  ctx.fillStyle = '#c04030'
  const fl = Math.sin(tick * 0.3) * 2
  ctx.fillRect(-5, -1 + fl * 0.4, 4, 1)
  // propeller: a faint disc + a blade that flickers between two frames.
  // At speed the disc pitch-stretches along the direction of travel — the
  // blur of a prop working against the airstream (#7476 item 6).
  ctx.save()
  ctx.translate(9, 0)
  ctx.scale(1 + 0.6 * Math.max(0, Math.min(1, speed)), 1)
  ctx.fillStyle = 'rgba(240,240,255,0.12)'
  ctx.beginPath()
  ctx.arc(0, 0, 6.5, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  ctx.fillStyle = tick % 4 < 2 ? 'rgba(220,220,235,0.75)' : 'rgba(220,220,235,0.3)'
  ctx.fillRect(9, -6, 1, 12)
  ctx.fillStyle = '#2a2f18'
  ctx.fillRect(8, -1, 2, 3)
  ctx.restore()
}

export function drawTern(ctx, x, y, heading, tick, invuln, bank = 0) {
  if (invuln && tick % 8 < 4) return
  ctx.save()
  ctx.translate(Math.round(x), Math.round(y))
  ctx.rotate(heading)
  // bank (#7476 item 6): the delta folds toward the turn side
  const b = Math.max(-1, Math.min(1, bank))
  ctx.translate(0, b * 1.5)
  ctx.save()
  ctx.scale(1, 1 - 0.35 * Math.abs(b))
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
  ctx.restore()
  // spine + canopy
  ctx.fillStyle = '#d8e4f0'
  ctx.fillRect(-8, -1, 16, 2)
  ctx.fillStyle = '#58f0f8'
  ctx.fillRect(1, -1, 3, 2)
  // engine: a flickering throat + afterburner stubs — the burn trails away
  // from the turn, the thrust vector leaning against the bank
  ctx.save()
  ctx.translate(-11, 0)
  ctx.rotate(-b * 0.22)
  ctx.translate(11, 0)
  const f = 0.7 + 0.3 * Math.sin(tick * 0.55)
  ctx.fillStyle = `rgba(248,160,64,${f.toFixed(3)})`
  ctx.fillRect(-11, -2, 3, 4)
  ctx.fillStyle = `rgba(255,240,200,${(f * 0.9).toFixed(3)})`
  ctx.fillRect(-10, -1, 2, 2)
  ctx.fillStyle = 'rgba(248,160,64,0.25)'
  ctx.fillRect(-15, -1, 4, 1)
  ctx.fillRect(-15, 0, 4, 1)
  ctx.restore()
  ctx.restore()
}

// PHOENIX, era 3 (#7476 #1): the fastest craft, and it looks it — gold airframe
// over a crimson edge, a burning throat and a long ember wake. The jet was
// silver and clean; the phoenix is fire given wings.
export function drawPhoenix(ctx, x, y, heading, tick, invuln, bank = 0) {
  if (invuln && tick % 8 < 4) return
  ctx.save()
  ctx.translate(Math.round(x), Math.round(y))
  ctx.rotate(heading)
  // bank (#7476 item 6): the gold wings fold toward the turn side
  const b = Math.max(-1, Math.min(1, bank))
  ctx.translate(0, b * 1.5)
  ctx.save()
  ctx.scale(1, 1 - 0.35 * Math.abs(b))
  // swept wings — gold with a crimson leading edge
  ctx.fillStyle = '#f8c840'
  ctx.beginPath()
  ctx.moveTo(9, 0)
  ctx.lineTo(-7, -10)
  ctx.lineTo(-4, 0)
  ctx.lineTo(-7, 10)
  ctx.closePath()
  ctx.fill()
  ctx.strokeStyle = 'rgba(200,48,24,0.8)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(9, 0)
  ctx.lineTo(-7, -10)
  ctx.moveTo(9, 0)
  ctx.lineTo(-7, 10)
  ctx.stroke()
  ctx.restore()
  // spine + canopy
  ctx.fillStyle = '#f8e070'
  ctx.fillRect(-9, -1, 17, 2)
  ctx.fillStyle = '#fff8d8'
  ctx.fillRect(2, -1, 3, 2)
  // engine: a burning throat and an ember wake — the phoenix does not so
  // much fly as burn. The wake leans against the bank, trailing the turn.
  ctx.save()
  ctx.translate(-12, 0)
  ctx.rotate(-b * 0.25)
  ctx.translate(12, 0)
  const f = 0.7 + 0.3 * Math.sin(tick * 0.62)
  ctx.fillStyle = `rgba(248,96,32,${f.toFixed(3)})`
  ctx.fillRect(-13, -3, 4, 6)
  ctx.fillStyle = `rgba(255,224,96,${(f * 0.95).toFixed(3)})`
  ctx.fillRect(-12, -2, 3, 4)
  ctx.fillStyle = `rgba(248,96,32,${(f * 0.4).toFixed(3)})`
  ctx.fillRect(-19, -2, 6, 1)
  ctx.fillRect(-18, 1, 5, 1)
  ctx.fillStyle = 'rgba(200,48,24,0.3)'
  ctx.fillRect(-23, 0, 4, 1)
  ctx.restore()
  ctx.restore()
}

// The rival's craft (duel, #7476 item 8): a crimson delta rocket — hard
// angles, no canvas wings, no propeller. The player's biplane is cream and
// round; this reads as the opponent at a glance. Nose is +x, same law.
export function drawRival(ctx, x, y, heading, tick, invuln) {
  if (invuln && tick % 8 < 4) return // the same invulnerability blink
  ctx.save()
  ctx.translate(Math.round(x), Math.round(y))
  ctx.rotate(heading)
  // delta wings — dark crimson, sharp sweep back from the cockpit
  ctx.fillStyle = '#8a1828'
  ctx.beginPath()
  ctx.moveTo(6, 0)
  ctx.lineTo(-8, -8)
  ctx.lineTo(-5, 0)
  ctx.lineTo(-8, 8)
  ctx.closePath()
  ctx.fill()
  // fuselage — bright crimson spine, nose to tail
  ctx.fillStyle = '#d02838'
  ctx.fillRect(-9, -2, 17, 4)
  ctx.fillStyle = '#f04858'
  ctx.fillRect(4, -1, 4, 2) // the nose probe
  // cockpit — a cold glass eye, the only cool colour on the airframe
  ctx.fillStyle = '#48d8e0'
  ctx.fillRect(0, -1, 3, 2)
  // tail fins
  ctx.fillStyle = '#8a1828'
  ctx.fillRect(-10, -4, 2, 8)
  // engine flame — a pure function of tick: two-frame flicker, no rng
  ctx.fillStyle = tick % 4 < 2 ? 'rgba(255,170,60,0.85)' : 'rgba(255,120,40,0.5)'
  ctx.fillRect(-12, -1, 3, 2)
  ctx.restore()
}

// ------------------------------------------------------------- scouts ----
// One species, three eras of bodywork (#7476 item 6): era I is the round
// canopy beetle, era II the angular delta, era III a narrow wasp with a
// stinger. The flight laws never change — only the silhouette the player
// learns to read. The burning red eye is the tell in every era.
export function drawHornet(ctx, x, y, heading, tick, state, era = 2) {
  ctx.save()
  ctx.translate(Math.round(x), Math.round(y))
  ctx.rotate(heading)
  const TAU = Math.PI * 2
  if (era === 1) {
    // era I — round beetle: stub rounded wings, domed body, blunt nose
    ctx.fillStyle = '#40464e'
    ctx.beginPath()
    ctx.ellipse(-2, -5, 4, 2.6, -0.45, 0, TAU)
    ctx.ellipse(-2, 5, 4, 2.6, 0.45, 0, TAU)
    ctx.fill()
    ctx.fillStyle = '#2e3238'
    ctx.beginPath()
    ctx.ellipse(0, 0, 5.5, 4, 0, 0, TAU)
    ctx.fill()
    ctx.fillRect(4, -2, 3, 4) // the blunt snout
    // warning bands
    ctx.fillStyle = '#f8d030'
    ctx.fillRect(-2, -3, 2, 6)
    ctx.fillRect(-4, -2, 1, 4)
  } else if (era === 3) {
    // era III — narrow wasp: long thin body, needle nose, a stinger trailing
    ctx.fillStyle = '#40464e'
    ctx.beginPath()
    ctx.moveTo(2, -2)
    ctx.lineTo(-3, -7)
    ctx.lineTo(-5, -6)
    ctx.lineTo(-1, -1.5)
    ctx.closePath()
    ctx.moveTo(2, 2)
    ctx.lineTo(-3, 7)
    ctx.lineTo(-5, 6)
    ctx.lineTo(-1, 1.5)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#2e3238'
    ctx.beginPath()
    ctx.moveTo(9, 0)
    ctx.lineTo(3, -2)
    ctx.lineTo(-5, -1.5)
    ctx.lineTo(-6, 0)
    ctx.lineTo(-5, 1.5)
    ctx.lineTo(3, 2)
    ctx.closePath()
    ctx.fill()
    // the stinger — a needle trailing behind
    ctx.beginPath()
    ctx.moveTo(-6, -1)
    ctx.lineTo(-11, 0)
    ctx.lineTo(-6, 1)
    ctx.closePath()
    ctx.fill()
    // warning bands
    ctx.fillStyle = '#f8d030'
    ctx.fillRect(-1, -2, 2, 4)
    ctx.fillRect(-3, -1, 1, 2)
  } else {
    // era II — the angular delta, swept wings with yellow tips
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
  }
  // the eye — a red dot that BURNS when the stinger dives (the tell)
  const ex = era === 3 ? 5 : 3
  if (state === 'dive') {
    ctx.fillStyle = 'rgba(240,64,48,0.35)'
    ctx.beginPath()
    ctx.arc(ex + 1, 0, 3.4, 0, TAU)
    ctx.fill()
  }
  ctx.fillStyle = state === 'dive' ? '#ff5848' : '#f04030'
  ctx.fillRect(ex, -1, 2, 2)
  // prop flicker — ahead of the nose, set closer in on the wasp
  const px = era === 3 ? 10.5 : 7.5
  ctx.fillStyle = 'rgba(220,220,235,0.14)'
  ctx.beginPath()
  ctx.arc(px, 0, era === 3 ? 3.5 : 4, 0, TAU)
  ctx.fill()
  ctx.fillStyle = tick % 4 < 2 ? 'rgba(220,220,235,0.6)' : 'rgba(220,220,235,0.22)'
  if (era === 3) ctx.fillRect(10, -3, 1, 6)
  else ctx.fillRect(7, -4, 1, 8)
  ctx.restore()
}

// The CHARGER (#7476 #2): a launched dart — long narrow delta, crimson nose,
// engine burn that never fades. Its silhouette IS its law: it points where it
// will keep going, forever.
export function drawCharger(ctx, x, y, heading, tick) {
  ctx.save()
  ctx.translate(Math.round(x), Math.round(y))
  ctx.rotate(heading)
  // narrow delta wings — oxblood, dark edge
  ctx.fillStyle = '#3a2426'
  ctx.beginPath()
  ctx.moveTo(3, 0)
  ctx.lineTo(-6, -6)
  ctx.lineTo(-7, -4)
  ctx.lineTo(-3, 0)
  ctx.lineTo(-7, 4)
  ctx.lineTo(-6, 6)
  ctx.closePath()
  ctx.fill()
  // fuselage — dark iron with the crimson lance stripe
  ctx.fillStyle = '#383034'
  ctx.beginPath()
  ctx.moveTo(9, 0)
  ctx.lineTo(3, -2)
  ctx.lineTo(-6, -2)
  ctx.lineTo(-7, 0)
  ctx.lineTo(-6, 2)
  ctx.lineTo(3, 2)
  ctx.closePath()
  ctx.fill()
  ctx.fillStyle = '#f04030'
  ctx.fillRect(4, -1, 4, 2)
  ctx.fillRect(-2, -2, 1, 4)
  // the burn — a constant ember at the tail (it never coasts)
  ctx.fillStyle = tick % 6 < 3 ? 'rgba(240,88,48,0.75)' : 'rgba(240,88,48,0.4)'
  ctx.fillRect(-9, -1, 3, 2)
  ctx.fillStyle = 'rgba(248,208,48,0.5)'
  ctx.fillRect(-8, -1, 1, 2)
  ctx.restore()
}

// The SAUCER (#7476 #2): a slow-domed disc — wide rim, pale glass, rim lights
// that chase around the edge. It never points at anything: the art shows the
// arc law by having no nose at all.
export function drawSaucer(ctx, x, y, heading, tick) {
  ctx.save()
  ctx.translate(Math.round(x), Math.round(y + Math.round(Math.sin(tick / 14))))
  // rim — dark bronze disc
  ctx.fillStyle = '#4a4436'
  ctx.beginPath()
  ctx.ellipse(0, 1, 8, 3.4, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = '#2e2a22'
  ctx.beginPath()
  ctx.ellipse(0, 2, 8, 2.4, 0, 0, Math.PI)
  ctx.fill()
  // dome — pale glass with a glint
  ctx.fillStyle = '#79c8b4'
  ctx.beginPath()
  ctx.ellipse(0, -1.5, 4, 3, 0, Math.PI, 0)
  ctx.fill()
  ctx.fillStyle = 'rgba(230,255,245,0.7)'
  ctx.fillRect(-2, -3, 2, 1)
  // rim lights chasing around the edge — the tell of the constant turn
  const ph = Math.floor(tick / 4) % 8
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    const lx = Math.cos(a) * 6.5
    const ly = 1 + Math.sin(a) * 2.6
    ctx.fillStyle = i === ph ? '#f8d030' : 'rgba(248,208,48,0.25)'
    ctx.fillRect(Math.round(lx), Math.round(ly), 1, 1)
  }
  ctx.restore()
}

// One dispatch for the field: the kind rides the scout, the art follows.
export function drawScout(ctx, x, y, heading, tick, state, kind, era = 2) {
  if (kind === 'charger') drawCharger(ctx, x, y, heading, tick)
  else if (kind === 'saucer') drawSaucer(ctx, x, y, heading, tick)
  else drawHornet(ctx, x, y, heading, tick, state, era)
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
  ctx.strokeStyle = era === 3 ? `rgba(248,112,64,${a.toFixed(3)})` : era === 2 ? `rgba(88,216,240,${a.toFixed(3)})` : `rgba(248,208,48,${a.toFixed(3)})`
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
// hop (#7476 item 3): while the time-machine stutter plays, the era plate is
// a split-flap — the old year flips over to the new one, then settles white.
export function paintHud(ctx, s, hop) {
  text5(ctx, `SCORE ${String(s.score).padStart(6, '0')}`, 84, 5, '#f8f8f8', 1)
  // lives as little x-marks after the score
  for (let i = 0; i < s.lives; i++) {
    text5(ctx, 'x', 84 + 72 + i * 8, 5, s.era === 3 ? '#f87040' : s.era === 2 ? '#58d8f0' : '#e8d8a8', 1)
  }
  let eraTxt = s.era === 3 ? 'ERA III' : s.era === 2 ? 'ERA II' : 'ERA I'
  let eraCol = s.era === 3 ? '#f87040' : s.era === 2 ? '#58d8f0' : '#f8d030'
  if (hop && hop.t < 18) {
    const oldTxt = hop.from === 2 ? 'ERA II' : 'ERA I'
    if (hop.t % 6 < 3) eraTxt = oldTxt
    if (hop.t >= 12) eraCol = '#f8f8f8'
  }
  text5(ctx, eraTxt, 190, 5, eraCol, 1)
  const waveTxt = `WAVE ${s.wave}`
  text5(ctx, waveTxt, 290 - textWidth(waveTxt, 1), 5, '#a8b0b8', 1)
  // Duel row (#7476 item 8): the rival's score and lives, second line, same
  // 78..294 strip law. Neutral label — it is the CPU in duel and player two
  // in the keyboard option, and the row reads the same either way.
  if (s.rival) {
    const r = s.rival
    text5(ctx, `RIVAL ${String(r.score).padStart(6, '0')}`, 84, 13, '#f04858', 1)
    for (let i = 0; i < r.lives; i++) {
      text5(ctx, 'x', 84 + 72 + i * 8, 13, '#f04858', 1)
    }
  }
}