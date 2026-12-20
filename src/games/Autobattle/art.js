// THE AUTOBATTLE — the look (#7427). RETRO bar, 320x224, 1983-era duality:
// warm ivory-and-gold LIGHT against cold obsidian-and-violet DARK. Every
// texture, sprite and glyph is generated in code — the knights are pixel maps
// drawn at 1:1, the marble grain is a deterministic hash, the font is a
// hand-set 3x5 table. Nothing here is copied from any original's artwork.
//
// The two planes must read as two planes at a glance: the world map is a
// warm marble chessboard under lamplight; the arena is a cold void plane with
// a glowing grid — the snap between them is the game's signature move.
// Every piece carries a 1px silhouette rim and a contact shadow, so it reads
// on every square and plane — ivory on cream included — and stands on the
// surface instead of floating over it.

import { W, H, WORLD, ARENA, HP } from './sim.js'

// ---- the palette (the duality, declared once) ----
export const PAL = {
  light: { body: '#e9d9a9', shade: '#b39055', high: '#fff6d8', eye: '#3a2414', base: '#7c5c2e', glow: '#f8d030', rim: '#3a2414' },
  dark: { body: '#54406e', shade: '#2a1c3e', high: '#9678be', eye: '#d9aef5', base: '#332347', glow: '#b070e8', rim: '#150d24' },
  boardLight: '#c9b585',
  boardDark: '#5a4632',
  boardEdge: '#2a1f14',
  boardGrain: '#00000022',
  void0: '#0c0a18',
  void1: '#171230',
  grid: '#3a2f66',
  gridHot: '#6a55b8',
  hud: '#f2e8c8',
  hudDim: '#8a7f60',
}

// ---- the deterministic grain: an integer hash, never Math.random ----
const hash1 = (n) => {
  let x = (n * 2654435761) >>> 0
  x ^= x >>> 13
  x = (x * 0x5bd1e995) >>> 0
  x ^= x >>> 15
  return (x >>> 0) / 4294967296
}

// ---- the 3x5 font (hand-set; the plates live in React, the canvas speaks
// only in digits and short words) ----
const FONT = {
  A: '010,101,111,101,101', B: '110,101,110,101,110', C: '011,100,100,100,011',
  D: '110,101,101,101,110', E: '111,100,110,100,111', F: '111,100,110,100,100',
  G: '011,100,101,101,011', H: '101,101,111,101,101', I: '111,010,010,010,111',
  J: '001,001,001,101,010', K: '101,101,110,101,101', L: '100,100,100,100,111',
  M: '101,111,111,101,101', N: '101,111,111,111,101', O: '010,101,101,101,010',
  P: '110,101,110,100,100', Q: '010,101,101,111,011', R: '110,101,110,101,101',
  S: '011,100,010,001,110', T: '111,010,010,010,010', U: '101,101,101,101,011',
  V: '101,101,101,101,010', W: '101,101,111,111,101', X: '101,101,010,101,101',
  Y: '101,101,010,010,010', Z: '111,001,010,100,111',
  '0': '111,101,101,101,111', '1': '010,110,010,010,111', '2': '110,001,111,100,111',
  '3': '110,001,011,001,110', '4': '101,101,111,001,001', '5': '111,100,110,001,110',
  '6': '011,100,111,101,111', '7': '111,001,010,010,010', '8': '111,101,111,101,111',
  '9': '111,101,111,001,110',
  ' ': '000,000,000,000,000', ':': '000,010,000,010,000', '-': '000,000,111,000,000',
  '+': '000,010,111,010,000', '.': '000,000,000,000,010', '!': '010,010,010,000,010',
  '?': '110,001,010,000,010', "'": '010,010,000,000,000', '·': '000,000,010,000,000',
}

export function textWidth(msg, s = 1) {
  return msg.length * 4 * s - s
}

export function text3(ctx, msg, x, y, col = PAL.hud, s = 1) {
  ctx.fillStyle = col
  let cx = x
  for (const ch of String(msg).toUpperCase()) {
    const g = FONT[ch] || FONT['?']
    const rows = g.split(',')
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 3; c++) {
        if (rows[r][c] === '1') ctx.fillRect(cx + c * s, y + r * s, s, s)
      }
    }
    cx += 4 * s
  }
}

// ---- the knight sprites: pixel maps, 14 x 18, drawn at 1:1 ----
// B body · S shade · H highlight · E eye · P pedestal · . air
// The light knight faces RIGHT (the dark knight's mirror faces left).
const KNIGHT = [
  '......HH......',
  '.....HHB......',
  '....HHBB......',
  '...HHBBBB.....',
  '...HBBBBS.....',
  '...HBBBBBS....',
  '....HBBBBS....',
  '....SHBBB.....',
  '....SSBB......',
  '....SSBB......',
  '....SSBBB.....',
  '...SSBBBB.....',
  '...SSBBBBB....',
  '..SSBBBBBB....',
  '..SSBBBBBBB...',
  '.PPPPPPPPPPP..',
  '.PPPPPPPPPPP..',
  '..PPPPPPPPP...',
]
const EYE = { knight: { r: 4, c: 8 }, bishop: { r: 5, c: 6 }, rook: { r: 5, c: 7 } } // the eye pixel per form

// The bishop sprite (slice 2, #7427): the mitre with its slit, the flaring
// robe, the wide pedestal — a different silhouette from the knight's crest,
// same glyph vocabulary, same 14 x 18 grid. Faces RIGHT like the knight; the
// dark side's mirror faces left.
const BISHOP = [
  '......HH......',
  '.....HHB......',
  '....HHBB......',
  '....HBBB......',
  '....HBHB......', // the slit: light through the mitre
  '....HBBB......',
  '...SHBBBS.....',
  '...SSBBBS.....',
  '....SBBB......',
  '....SBBB......',
  '...SBBBB......',
  '...SBBBBB.....',
  '..SBBBBBB.....',
  '..SBBBBBBB....',
  '.SBBBBBBBB....',
  '.SBBBBBBBBB...',
  'PPPPPPPPPPPP..',
  '.PPPPPPPPP....',
]

// The rook sprite (slice 3, #7427): the crenellated tower — three merlons,
// a straight wall, a flaring base, the arrow-slit eye. A different silhouette
// from the knight's crest and the bishop's mitre, same glyph vocabulary, same
// 14 x 18 grid. Faces RIGHT like the cast; the dark side's mirror faces left.
const ROOK = [
  '.BB...BB...BB.',
  '.BB...BB...BB.',
  '.HBBBBBBBBBBB.',
  '.HBBBBBBBBBBS.',
  '..HBBBBBBBBBS.',
  '..HBBBBBBBBBS.',
  '..HBBBBBBBBBS.',
  '..HBBBBBBBBBS.',
  '..HBBBBBBBBBS.',
  '..HBBBBBBBBBS.',
  '..HBBBBBBBBBS.',
  '..HBBBBBBBBBS.',
  '..HBBBBBBBBBS.',
  '.HHBBBBBBBBBS.',
  '.HHBBBBBBBBBS.',
  'PPPPPPPPPPPPPP',
  '.PPPPPPPPPPPP.',
  '..PPPPPPPPPP..',
]

const SPRITES = { knight: KNIGHT, bishop: BISHOP, rook: ROOK }

const mirror = (rows) => rows.map((r) => r.split('').reverse().join(''))

// The sprite cache: one canvas per (side, form, frame) built once — drawing is
// then a single drawImage, and the possession lerp recolors on the fly.
const spriteCache = new Map()

function buildSprite(side, flip, alpha = 1, form = 'knight') {
  const key = `${side}${form}${flip ? 'F' : ''}${alpha.toFixed(2)}`
  if (spriteCache.has(key)) return spriteCache.get(key)
  const pal = PAL[side]
  const rows = flip ? mirror(SPRITES[form] || KNIGHT) : (SPRITES[form] || KNIGHT)
  const eye = EYE[form] || EYE.knight
  // 16 x 20: the 14 x 18 map plus a 1px rim ring on every side
  const cv = document.createElement('canvas')
  cv.width = 16
  cv.height = 20
  const c = cv.getContext('2d')
  c.globalAlpha = alpha
  const solid = (r, col) =>
    r >= 0 && r < rows.length && col >= 0 && col < 14 && rows[r][col] !== '.'
  // the rim: one 1px silhouette stroke around the whole piece, in the side's
  // deepest tone — without it ivory-on-cream melts and the dark side muddies
  c.fillStyle = pal.rim
  for (let r = -1; r <= rows.length; r++) {
    for (let col = -1; col <= 14; col++) {
      if (solid(r, col)) continue
      if (solid(r - 1, col) || solid(r + 1, col) || solid(r, col - 1) || solid(r, col + 1)) {
        c.fillRect(col + 1, r + 1, 1, 1)
      }
    }
  }
  for (let r = 0; r < rows.length; r++) {
    for (let col = 0; col < rows[r].length; col++) {
      const ch = rows[r][col]
      if (ch === '.') continue
      c.fillStyle = ch === 'B' ? pal.body : ch === 'S' ? pal.shade : ch === 'H' ? pal.high : pal.base
      c.fillRect(col + 1, r + 1, 1, 1)
    }
  }
  // the eye — a bright pixel with a 1px socket
  const er = flip ? rows[eye.r].length - 1 - eye.c : eye.c
  c.fillStyle = pal.eye
  c.fillRect(er + 1, eye.r + 1, 1, 1)
  spriteCache.set(key, cv)
  return cv
}

// drawKnight — the piece sprite with its animation state (every form rides
// this one actuator; the form picks the pixel map).
// opts: { bob (0..1 idle cycle), lean (-1..1 clash lunge), arc (jump height px),
//         alpha, glow (0..1 possession ring), squash (landing compress),
//         form ('knight' | 'bishop') }
export function drawKnight(ctx, cx, by, side, tick = 0, opts = {}) {
  const { bob = 0, lean = 0, arc = 0, alpha = 1, glow = 0, squash = 0, form = 'knight' } = opts
  const flip = side === 'dark' // the dark side faces left, the light right
  const spr = buildSprite(side, flip, alpha, form)
  const x = Math.round(cx - 7 + lean * 2)
  const y = Math.round(by - 18 - arc + bob + squash * 2)
  if (glow > 0) {
    ctx.save()
    ctx.globalAlpha = glow * 0.5
    ctx.fillStyle = PAL.light.glow
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + tick * 0.05
      ctx.fillRect(Math.round(cx + Math.cos(a) * 12) - 1, Math.round(by - 9 + Math.sin(a) * 12) - 1, 2, 2)
    }
    ctx.restore()
  }
  // the contact shadow: a 1px band at the baseline, so the piece stands on
  // the square or the plane instead of floating a sticker over it
  ctx.fillStyle = '#00000045'
  ctx.fillRect(x, by + 1, 14, 1)
  ctx.drawImage(spr, x - 1, y - 1)
  if (squash > 0) {
    // landing dust
    ctx.fillStyle = '#00000033'
    ctx.fillRect(x - 2, by - 1, 18, 2)
  }
}

// ---- the world map: the marble chessboard under lamplight ----
export function paintWorldBoard(ctx, _tick = 0) {
  const { cols, rows, sq, x0, y0 } = WORLD
  // the table the board stands on
  ctx.fillStyle = '#1a1208'
  ctx.fillRect(0, 0, W, H)
  // lamplight pooling from above
  const g = ctx.createLinearGradient(0, 0, 0, H)
  g.addColorStop(0, '#2a1e10')
  g.addColorStop(1, '#120c06')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  // the board frame
  ctx.fillStyle = PAL.boardEdge
  ctx.fillRect(x0 - 4, y0 - 4, cols * sq + 8, rows * sq + 8)
  ctx.fillStyle = '#4a3820'
  ctx.fillRect(x0 - 2, y0 - 2, cols * sq + 4, rows * sq + 4)
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = x0 + c * sq, y = y0 + r * sq
      const even = (c + r) % 2 === 0
      ctx.fillStyle = even ? PAL.boardLight : PAL.boardDark
      ctx.fillRect(x, y, sq, sq)
      // marble grain: deterministic streaks per square
      const seed = r * cols + c
      ctx.fillStyle = even ? '#00000014' : '#ffffff10'
      for (let i = 0; i < 5; i++) {
        const gx = x + Math.floor(hash1(seed * 31 + i) * (sq - 2))
        const gy = y + Math.floor(hash1(seed * 57 + i) * (sq - 2))
        ctx.fillRect(gx, gy, 2 + Math.floor(hash1(seed * 91 + i) * 3), 1)
      }
      // the square's inner light
      ctx.fillStyle = even ? '#ffffff18' : '#00000022'
      ctx.fillRect(x, y, sq, 1)
      ctx.fillRect(x, y, 1, sq)
    }
  }
}

export const worldCell = (c, r) => ({
  x: WORLD.x0 + c * WORLD.sq + WORLD.sq / 2,
  y: WORLD.y0 + r * WORLD.sq + WORLD.sq / 2,
})

// ---- the arena: the cold void plane with its glowing grid ----
export function paintArenaBoard(ctx, tick = 0) {
  const { cols, rows, cell, x0, y0 } = ARENA
  ctx.fillStyle = PAL.void0
  ctx.fillRect(0, 0, W, H)
  // the void's slow breath
  const g = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, 190)
  g.addColorStop(0, PAL.void1)
  g.addColorStop(1, PAL.void0)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  // drifting motes — deterministic per index, slow sine drift
  ctx.fillStyle = '#4a3f7a55'
  for (let i = 0; i < 26; i++) {
    const mx = (hash1(i * 7) * W + tick * (0.1 + hash1(i * 13) * 0.15)) % W
    const my = (hash1(i * 17) * H + Math.sin(tick * 0.02 + i) * 3 + H) % H
    ctx.fillRect(Math.round(mx), Math.round(my), 1, 1)
  }
  // the grid
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = x0 + c * cell, y = y0 + r * cell
      ctx.fillStyle = (c + r) % 2 === 0 ? '#1b1538' : '#141028'
      ctx.fillRect(x, y, cell, cell)
      ctx.fillStyle = '#2c2352'
      ctx.fillRect(x, y, cell, 1)
      ctx.fillRect(x, y, 1, cell)
    }
  }
  // the frame of light
  ctx.strokeStyle = PAL.grid
  ctx.lineWidth = 2
  ctx.strokeRect(x0 - 3, y0 - 3, cols * cell + 6, rows * cell + 6)
  ctx.strokeStyle = '#241c48'
  ctx.strokeRect(x0 - 6, y0 - 6, cols * cell + 12, rows * cell + 12)
}

export const arenaCell = (c, r) => ({
  x: ARENA.x0 + c * ARENA.cell + ARENA.cell / 2,
  y: ARENA.y0 + r * ARENA.cell + ARENA.cell / 2,
})

// ---- hearts ----
export function drawHearts(ctx, x, y, hp, side, s = 1) {
  const pal = PAL[side]
  for (let i = 0; i < HP; i++) {
    const on = i < hp
    ctx.fillStyle = on ? pal.glow : '#00000066'
    // a 5x4 heart, pixel set
    const px = x + i * 7 * s
    ctx.fillRect(px + s, y, s, s)
    ctx.fillRect(px + 3 * s, y, s, s)
    ctx.fillRect(px, y + s, 5 * s, s)
    ctx.fillRect(px, y + 2 * s, 5 * s, s)
    ctx.fillRect(px + s, y + 3 * s, 3 * s, s)
    ctx.fillRect(px + 2 * s, y + 4 * s, s, s)
  }
}

// ---- the HUD ----
export function paintHud(ctx, gs) {
  // score, top-center (the corners belong to the chrome)
  const score = String(gs.score).padStart(6, '0')
  text3(ctx, score, W / 2 - textWidth(score) / 2, 6, PAL.hud, 1)
  if (gs.phase === 'arena' || gs.phase === 'won' || gs.phase === 'over') {
    const a = gs.arena
    if (!a) return
    const lp = arenaCell(a.light.c, a.light.r)
    const dp = arenaCell(a.dark.c, a.dark.r)
    drawHearts(ctx, lp.x - 10, ARENA.y0 - 14, a.light.hp, 'light')
    drawHearts(ctx, dp.x - 10, ARENA.y0 - 14, a.dark.hp, 'dark')
    text3(ctx, 'LIGHT', 4, H - 10, PAL.light.glow, 1)
    text3(ctx, 'DARK', W - 26, H - 10, PAL.dark.glow, 1)
  } else {
    text3(ctx, 'LIGHT', 4, H - 10, PAL.light.glow, 1)
    text3(ctx, 'DARK', W - 26, H - 10, PAL.dark.glow, 1)
    // slice 3: the roster readout — which light piece the pad drives, once
    // the rook is deployed (before that the cast is the slice-2 one)
    if (gs.world && gs.world.rookDeployed) {
      text3(ctx, gs.world.rookActive ? 'ROOK' : 'KNIGHT', 4 + textWidth('LIGHT') + 6, H - 10, PAL.light.glow, 1)
    }
  }
}

// ---- the snap: the two boards tearing past each other ----
// fx = { t (0..SNAP_TICKS), dir }
export function paintSnap(ctx, gs, fx) {
  paintWorldBoard(ctx, gs.tick)
  const p = fx.t // 0..1
  // the world board slides away, the arena plane slides in from the seam
  ctx.save()
  ctx.globalAlpha = Math.max(0.25, 1 - p * 0.6)
  ctx.restore()
  ctx.save()
  ctx.globalAlpha = p
  ctx.translate(0, (1 - p) * H)
  paintArenaBoard(ctx, gs.tick)
  ctx.restore()
  // the seam of light
  ctx.fillStyle = `rgba(248,208,48,${(0.8 * (1 - Math.abs(p - 0.5) * 2)).toFixed(3)})`
  const seamY = Math.round(H * p)
  ctx.fillRect(0, seamY - 1, W, 3)
  text3(ctx, 'THE PLANES SNAP', W / 2 - textWidth('THE PLANES SNAP') / 2, H / 2 - 2, '#fff6d8', 1)
}
