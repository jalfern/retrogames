// THE AUTOBATTLE — the pure simulation (#7427). Archon's laws (Free Fall
// Associates / EA, 1983), our own cast. Slice 1: ONE DUEL — the light knight
// and the dark meet on a chess-like world map, snap into a battle plane when
// adjacent, and fight with their own movement until one is possessed. Slice 2:
// THE BISHOP ANSWERS — the dark side fields its first non-knight form: the
// bishop walks the world map on diagonals only and fights the arena on the
// diagonal glide; the knight keeps the L-jump. Every piece's movement is its
// own pinned contract (FORMS). Slice 3: THE ROOK ANSWERS — the light side
// fields its second form: SPACE toggles to the rook, which strides TWO
// cardinals per step and waits DORMANT until deployed (only deployed pieces
// are hunted and snapped; the bot never toggles, so the slice-2 dynamics are
// bit-for-bit preserved). No DOM in here and no Math.random: seed + pad
// stream => identical hashes (the determinism law, docs/GAME-SHELL.md). The
// shell paints; this file rules.
// Verified with `npm run autobattlecheck` (Node, no browser).

export const W = 320
export const H = 224
export const FIXED_DT = 1000 / 60

// ---- the board laws (contract — autobattlecheck pins every number) ----
// World map: the chess-like plane the pieces walk. Arena: the battle plane.
export const WORLD = { cols: 9, rows: 7, sq: 26, x0: 43, y0: 24 }
export const ARENA = { cols: 8, rows: 6, cell: 30, x0: 40, y0: 22 }

export const MOVE_EVERY = 14 // world-map ticks between square steps (held = repeat)
export const AI_EVERY = 20 // the dark knight's world-map cadence
export const SNAP_TICKS = 30 // the two-board transition
export const JUMP_TICKS = 16 // the arena jump arc
export const JUMP_SETTLE = 3 // grounded ticks after a landing before the next jump
export const CLASH_TICKS = 32 // the lock; blows at BLOW_WIND + k*BLOW_EVERY
export const BLOW_EVERY = 10 // blow cadence inside a clash
export const BLOW_WIND = 4 // wind-up before the first blow (t=4, 14, 24)
export const HP = 3 // hearts per piece
export const DMG = 1 // damage per blow
export const SCORE_BLOW = 25
export const SCORE_POSSESS = 1000

// Arena start squares (pinned): light west, dark east, diagonally apart.
export const ARENA_START = { light: { c: 1, r: 2 }, dark: { c: 6, r: 3 } }
// World-map start squares (pinned). The rook waits one row below the knight
// (slice 3) — strictly farther from the dark bishop than the knight is, so
// the slice-2 chase pins survive untouched.
export const WORLD_START = { light: { c: 1, r: 3 }, rook: { c: 1, r: 5 }, dark: { c: 7, r: 3 } }

// The eight knight jumps — (dc, dr), y grows south.
export const KNIGHT_OFFSETS = [
  [2, -1], [2, 1], [1, 2], [-1, 2],
  [-2, 1], [-2, -1], [-1, -2], [1, -2],
]

// Direction hold -> knight offset: a BIJECTION (the contract). Each of the
// eight holds takes the L-jump half a step clockwise from it — E leaps ESE,
// SE leaps SSE, S leaps SSW, and so on — so all eight offsets are reachable
// and the mapping is a table the check pins cell by cell. (0,0) is no jump.
export const DIR_OFFSET = {
  '1,0': [2, 1], // E -> ESE
  '1,1': [1, 2], // SE -> SSE
  '0,1': [-1, 2], // S -> SSW
  '-1,1': [-2, 1], // SW -> WSW
  '-1,0': [-2, -1], // W -> WNW
  '-1,-1': [-1, -2], // NW -> NNW
  '0,-1': [1, -2], // N -> NNE
  '1,-1': [2, -1], // NE -> ENE
}

// The bishop's four diagonals — (dc, dr), y grows south. The bishop steps one
// square diagonally and never orthogonally: the diagonal glide is its
// contract, the L-jump the knight's.
export const BISHOP_OFFSETS = [
  [1, 1], [1, -1], [-1, 1], [-1, -1],
]

// Direction hold -> bishop offset: the diagonal holds map to themselves; the
// cardinal holds take the diagonal half a step clockwise from them (E takes
// SE, S takes SW, W takes NW, N takes NE). Every diagonal is the image of
// exactly two holds — a table the check pins cell by cell. (0,0) is no step.
export const BISHOP_DIR = {
  '1,0': [1, 1], // E -> SE
  '1,1': [1, 1], // SE -> SE
  '0,1': [-1, 1], // S -> SW
  '-1,1': [-1, 1], // SW -> SW
  '-1,0': [-1, -1], // W -> NW
  '-1,-1': [-1, -1], // NW -> NW
  '0,-1': [1, -1], // N -> NE
  '1,-1': [1, -1], // NE -> NE
}

// The rook's four cardinal strides — (dc, dr), y grows south. The rook steps
// TWO squares in a straight line. A 2-stride PRESERVES (c+r) parity exactly
// like the bishop's glide: the rook/bishop mirror is grammatical (cardinal
// strides vs diagonal glides), never a parity flip — the earlier "every rook
// step flips parity" claim was chess-inaccurate and is corrected here.
export const ROOK_OFFSETS = [
  [2, 0], [0, 2], [-2, 0], [0, -2],
]

// Direction hold -> rook offset: the cardinal holds map to themselves; the
// diagonal holds take the cardinal half a step clockwise from them (SE takes
// S, SW takes W, NW takes N, NE takes E). Every cardinal is the image of
// exactly two holds — a table the check pins cell by cell. (0,0) is no stride.
export const ROOK_DIR = {
  '1,0': [2, 0], // E -> E
  '1,1': [0, 2], // SE -> S
  '0,1': [0, 2], // S -> S
  '-1,1': [-2, 0], // SW -> W
  '-1,0': [-2, 0], // W -> W
  '-1,-1': [0, -2], // NW -> N
  '0,-1': [0, -2], // N -> N
  '1,-1': [2, 0], // NE -> E
}

// The roster: every piece form and its movement contract. Slice 2 fields two
// forms — the light knight and the dark bishop; slice 3 fields the light
// side's second form, the rook (two-square cardinal strides). Later slices
// add the rest (the honest gap in the README stays honest until they ship).
export const FORMS = {
  knight: { offsets: KNIGHT_OFFSETS, dir: DIR_OFFSET },
  bishop: { offsets: BISHOP_OFFSETS, dir: BISHOP_DIR },
  rook: { offsets: ROOK_OFFSETS, dir: ROOK_DIR },
}

export const offsetsFor = (form) => (FORMS[form] || FORMS.knight).offsets
export const dirFor = (form) => (FORMS[form] || FORMS.knight).dir
const FORM_CODE = { knight: 1, bishop: 2, rook: 3 }

// The compass, in the fixed tiebreak order the world-map AI uses.
export const COMPASS = [
  [0, -1], [1, -1], [1, 0], [1, 1],
  [0, 1], [-1, 1], [-1, 0], [-1, -1],
]

// mulberry32 — the seed is the only well of randomness (determinism law).
export function makeRng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function makeGame({ seed = 1 } = {}) {
  return {
    seed: seed >>> 0,
    rng: makeRng(seed),
    tick: 0,
    phase: 'world', // world -> snap -> arena -> won | over
    score: 0,
    winner: null, // 'light' | 'dark'
    snapT: 0,
    world: {
      // The cast: the light knight walks the eight compass ways; the dark
      // side answers with its first non-knight form — the bishop. Slice 3
      // fields the light side's second form: the rook, DORMANT until the
      // player toggles to it — only deployed light pieces are hunted and
      // snapped, and the bot never toggles (the slice-2 dynamics are
      // bit-for-bit preserved).
      light: { ...WORLD_START.light, form: 'knight' },
      rook: { ...WORLD_START.rook, form: 'rook' },
      dark: { ...WORLD_START.dark, form: 'bishop' },
      rookActive: false, // the pad drives the knight until toggled to the rook
      rookDeployed: false, // latched on the first toggle to the rook — never unset
      moveCd: 0,
      aiCd: AI_EVERY,
    },
    arena: null, // built on the snap: { light, dark, clash }
    engaged: null, // which light piece entered the arena ('light' | 'rook')
    events: [],
    stats: { blows: 0, clashes: 0, jumps: 0 },
  }
}

const inBounds = (board, c, r) => c >= 0 && c < board.cols && r >= 0 && r < board.rows

// The direction a pad holds, as a vector (y grows south).
export function padDir(pad = {}) {
  const dx = (pad.right ? 1 : 0) - (pad.left ? 1 : 0)
  const dy = (pad.down ? 1 : 0) - (pad.up ? 1 : 0)
  return { dx, dy }
}

// The offset a direction hold picks for a piece form: the form's table
// (DIR_OFFSET for the knight, BISHOP_DIR for the bishop), or null when the
// hold is neutral or the step leaves the board.
export function pickOffset(board, c, r, dx, dy, form = 'knight') {
  const o = dirFor(form)[`${dx},${dy}`]
  if (!o) return null
  const tc = c + o[0], tr = r + o[1]
  if (!inBounds(board, tc, tr)) return null
  return { c: tc, r: tr, oc: o[0], or: o[1] }
}

// The greedy world-map step: the compass direction (fixed order) that lands
// closest to the target; out-of-bounds directions are skipped. null when
// already on the target or boxed in.
export function greedyStep(board, c, r, tc, tr) {
  if (c === tc && r === tr) return null
  let best = null
  let bestD = Infinity
  for (const [dc, dr] of COMPASS) {
    const nc = c + dc, nr = r + dr
    if (!inBounds(board, nc, nr)) continue
    const d = (nc - tc) * (nc - tc) + (nr - tr) * (nr - tr)
    if (d < bestD) { bestD = d; best = { c: nc, r: nr } }
  }
  return best
}

// The bishop's greedy world step: the diagonal (fixed BISHOP_OFFSETS order)
// that lands closest to the target; out-of-bounds diagonals are skipped.
// null when already on the target or boxed in. The bishop walks diagonals
// only — it stays on its own colour-parity forever, and the snap fires at
// Chebyshev 1 whatever adjacency the chase lands on (orthogonal when the
// target is off-parity, diagonal when it is on).
export function greedyDiagStep(board, c, r, tc, tr) {
  if (c === tc && r === tr) return null
  let best = null
  let bestD = Infinity
  for (const [dc, dr] of BISHOP_OFFSETS) {
    const nc = c + dc, nr = r + dr
    if (!inBounds(board, nc, nr)) continue
    const d = (nc - tc) * (nc - tc) + (nr - tr) * (nr - tr)
    if (d < bestD) { bestD = d; best = { c: nc, r: nr } }
  }
  return best
}

const chebyshev = (a, b) => Math.max(Math.abs(a.c - b.c), Math.abs(a.r - b.r))

// ---- the snap: adjacency on the world map pulls both pieces onto the plane ----
// Contact is Chebyshev <= 1 (slice 3 widens the old == 1): the rook's 2-stride
// can land ON the dark square, and contact is the same range the arena clash
// uses. Only DEPLOYED light pieces are hunted and snapped — the dormant rook
// is not on the board as far as the dark side is concerned. Multi-adjacency
// goes to the knight (checked first): a law the player can learn, never a
// coin. The engaged piece's form rides into the arena (gs.engaged).
function trySnap(gs) {
  const { light, rook, rookDeployed, dark } = gs.world
  if (chebyshev(light, dark) <= 1) return engageSnap(gs, 'light')
  if (rookDeployed && chebyshev(rook, dark) <= 1) return engageSnap(gs, 'rook')
  return false
}

function engageSnap(gs, piece) {
  gs.engaged = piece
  gs.phase = 'snap'
  gs.snapT = SNAP_TICKS
  gs.events.push({ t: 'snap', piece })
  return true
}

function enterArena(gs) {
  // the engaged light piece's form rides into the arena (slice 3): the rook
  // fights the duel on its 2-strides, the knight on its L-jump.
  const lp = gs.engaged === 'rook' ? gs.world.rook : gs.world.light
  gs.arena = {
    light: { ...ARENA_START.light, side: 'light', form: lp.form, hp: HP, jump: null, jumpCd: 0, landedTick: -1, lastJump: null },
    dark: { ...ARENA_START.dark, side: 'dark', form: gs.world.dark.form, hp: HP, jump: null, jumpCd: 0, landedTick: -1, lastJump: null },
    clash: null,
    armed: true, // a fresh landing re-arms the snap (landJump)
  }
  gs.phase = 'arena'
  gs.events.push({ t: 'arenaIn' })
}

// ---- the arena jump ----
function startJump(gs, piece, dx, dy) {
  if (piece.jump || piece.jumpCd > 0) return false
  const off = pickOffset(ARENA, piece.c, piece.r, dx, dy, piece.form)
  if (!off) return false
  piece.jump = { fc: piece.c, fr: piece.r, tc: off.c, tr: off.r, t: 0, oc: off.oc, or: off.or }
  gs.stats.jumps++
  gs.events.push({ t: 'jump', side: piece.side })
  return true
}

function landJump(gs, piece) {
  const j = piece.jump
  piece.c = j.tc
  piece.r = j.tr
  piece.jump = null
  piece.jumpCd = JUMP_SETTLE
  piece.landedTick = gs.tick
  piece.lastJump = { oc: j.oc, or: j.or }
  gs.arena.armed = true // the snap re-arms on a fresh landing
}

// ---- the clash: the auto-resolved exchange ----
// Contact is a RANGE, not a square: both knights grounded within Chebyshev 1
// (the same square or adjacent) snap into the lock — the battle plane pulls
// them face to face. The first strike is the momentum law made deterministic:
// the knight that landed MOST RECENTLY moved in and strikes first; a dead tie
// (simultaneous landings, or neither landed since the arena opened) goes to
// the lower square index (row-major) — a law the player can learn, never a
// coin. The sim spends no randomness at all.
//
// The lock runs its full course: blows alternate at BLOW_WIND + k*BLOW_EVERY,
// each costing a heart and knocking the victim one square along the approach.
// When it ends, re-arming needs a fresh landing (landJump) — the knights get
// their free ticks back and the dance resumes.
function checkEngagement(gs) {
  const a = gs.arena
  if (a.clash || !a.armed) return
  const L = a.light, D = a.dark
  if (L.jump || D.jump) return // airborne knights dodge — the snap waits
  const dist = Math.max(Math.abs(L.c - D.c), Math.abs(L.r - D.r))
  if (dist > 1) return
  let first
  if (L.landedTick === D.landedTick) {
    // Dead tie: the lower square index (row-major) strikes first.
    first = L.r * ARENA.cols + L.c <= D.r * ARENA.cols + D.c ? 'light' : 'dark'
  } else {
    first = L.landedTick > D.landedTick ? 'light' : 'dark'
  }
  const eng = a[first]
  const approach = eng.lastJump || { oc: 1, or: 1 }
  a.clash = { t: 0, first, striker: first, nextBlow: BLOW_WIND, approach }
  gs.stats.clashes++
  gs.events.push({ t: 'clash', first })
}

function applyBlow(gs, strikerSide) {
  const a = gs.arena
  const victim = a[strikerSide === 'light' ? 'dark' : 'light']
  victim.hp = Math.max(0, victim.hp - DMG)
  // Knockback: one square along the approach (the engager's jump vector);
  // a wall holds the victim where it stands.
  const kx = Math.sign(a.clash.approach.oc) || 1
  const ky = Math.sign(a.clash.approach.or) || 1
  victim.c = Math.min(ARENA.cols - 1, Math.max(0, victim.c + kx))
  victim.r = Math.min(ARENA.rows - 1, Math.max(0, victim.r + ky))
  if (strikerSide === 'light') gs.score += SCORE_BLOW
  gs.stats.blows++
  gs.events.push({ t: 'blow', side: strikerSide, x: victim.c, y: victim.r, hp: victim.hp })
}

function stepClash(gs) {
  const a = gs.arena
  const cl = a.clash
  cl.t++
  if (cl.t >= cl.nextBlow && cl.t < CLASH_TICKS) {
    applyBlow(gs, cl.striker)
    // The next blow swaps sides — the exchange is a alternation, not a rout.
    cl.striker = cl.striker === 'light' ? 'dark' : 'light'
    cl.nextBlow = cl.t + BLOW_EVERY
    return
  }
  if (cl.t >= CLASH_TICKS) {
    // The lock ends: both knights are free again, but re-arming needs a
    // fresh landing — no phantom re-clash while they stand locked step.
    a.clash = null
    a.armed = false
    gs.events.push({ t: 'clashEnd' })
  }
}

function resolveDuel(gs) {
  const a = gs.arena
  if (a.dark.hp <= 0) {
    gs.winner = 'light'
    gs.phase = 'won'
    gs.score += SCORE_POSSESS
    gs.events.push({ t: 'possess', tick: gs.tick })
  } else if (a.light.hp <= 0) {
    gs.winner = 'dark'
    gs.phase = 'over'
    gs.events.push({ t: 'defeat', tick: gs.tick })
  }
}

// ---- the dark side's arena mind: the same greedy its world walk uses,
// jumped — the form's offset that lands closest to the light knight (pinned
// order). Exported because the attract bot (the win proof) reads the dark mind
// to choose when to commit the engagement.
export function darkArenaPlan(gs) {
  const a = gs.arena
  let best = null
  let bestD = Infinity
  for (const [oc, or] of offsetsFor(a.dark.form)) {
    const tc = a.dark.c + oc, tr = a.dark.r + or
    if (!inBounds(ARENA, tc, tr)) continue
    const d = (tc - a.light.c) * (tc - a.light.c) + (tr - a.light.r) * (tr - a.light.r)
    if (d < bestD) { bestD = d; best = { dx: oc, dy: or } }
  }
  return best || { dx: 0, dy: 0 }
}

export function step(gs, pad = {}) {
  if (gs.phase === 'won' || gs.phase === 'over') return gs
  gs.tick++

  if (gs.phase === 'world') {
    const w = gs.world
    // ---- the toggle (slice 3): SPACE wakes the rook / returns the knight —
    // a rising edge the shell fires once per press, world phase only. The
    // first toggle to the rook deploys it forever (rookDeployed latches). ----
    if (pad.toggle) {
      w.rookActive = !w.rookActive
      if (w.rookActive) w.rookDeployed = true
      gs.events.push({ t: 'toggle', to: w.rookActive ? 'rook' : 'knight' })
    }
    // ---- the light side's walk: the ACTIVE piece steps per MOVE_EVERY, held
    // repeats — the knight one square on the compass, the rook two squares on
    // its cardinal stride (ROOK_DIR). Out of bounds: no move, retry soon. ----
    w.moveCd--
    const { dx, dy } = padDir(pad)
    if (w.moveCd <= 0 && (dx !== 0 || dy !== 0)) {
      const p = w.rookActive ? w.rook : w.light
      let nc, nr
      if (w.rookActive) {
        const o = ROOK_DIR[`${dx},${dy}`] || [dx, dy]
        nc = p.c + o[0], nr = p.r + o[1]
      } else {
        nc = p.c + dx, nr = p.r + dy
      }
      if (inBounds(WORLD, nc, nr)) {
        p.c = nc
        p.r = nr
        w.moveCd = MOVE_EVERY
        gs.events.push({ t: 'step', side: 'light', piece: w.rookActive ? 'rook' : 'knight' })
        if (trySnap(gs)) return gs
      } else {
        w.moveCd = 2 // boxed in: retry soon, do not lock the cadence
      }
    }
    // ---- the dark side's greedy approach: it hunts the CLOSEST deployed
    // light piece (the dormant rook is not on the board); a dead tie goes to
    // the knight. The walk is its form's (the bishop strides diagonals). ----
    w.aiCd--
    if (w.aiCd <= 0) {
      w.aiCd = AI_EVERY
      let target = w.light, bestD = Infinity
      for (const t of w.rookDeployed ? [w.light, w.rook] : [w.light]) {
        const d = (t.c - w.dark.c) ** 2 + (t.r - w.dark.r) ** 2
        if (d < bestD) { bestD = d; target = t }
      }
      const walk = w.dark.form === 'bishop' ? greedyDiagStep : greedyStep
      const st = walk(WORLD, w.dark.c, w.dark.r, target.c, target.r)
      if (st && (st.c !== w.dark.c || st.r !== w.dark.r)) {
        w.dark.c = st.c
        w.dark.r = st.r
        gs.events.push({ t: 'step', side: 'dark' })
        trySnap(gs)
      }
    }
    return gs
  }

  if (gs.phase === 'snap') {
    gs.snapT--
    if (gs.snapT <= 0) enterArena(gs)
    return gs
  }

  // ---- the arena: knight-jump dogfight, auto-resolved clashes ----
  const a = gs.arena
  for (const p of [a.light, a.dark]) {
    if (p.jumpCd > 0) p.jumpCd--
    if (p.jump) {
      p.jump.t++
      if (p.jump.t >= JUMP_TICKS) landJump(gs, p)
    }
  }
  checkEngagement(gs)
  if (a.clash) {
    stepClash(gs)
    resolveDuel(gs)
    return gs
  }

  // Free movement: the light knight follows the pad, the dark knight its mind.
  const { dx, dy } = padDir(pad)
  if (!a.light.jump && (dx !== 0 || dy !== 0)) startJump(gs, a.light, dx, dy)
  if (!a.dark.jump) {
    const plan = darkArenaPlan(gs)
    if (plan.dx !== 0 || plan.dy !== 0) startJump(gs, a.dark, plan.dx, plan.dy)
  }
  return gs
}

// FNV-1a over the quantized state — floats never enter the hash raw (the
// trace law: 1/1000 integers). The rng is a function and rides excluded, like
// every other game's: seed + pads reproduce it exactly.
export function stateHash(gs) {
  let h = 0x811c9dc5
  const put = (v) => {
    const x = Math.round(v * 1000) | 0
    h ^= x & 0xff; h = Math.imul(h, 0x01000193)
    h ^= (x >>> 8) & 0xff; h = Math.imul(h, 0x01000193)
    h ^= (x >>> 16) & 0xff; h = Math.imul(h, 0x01000193)
    h ^= (x >>> 24) & 0xff; h = Math.imul(h, 0x01000193)
  }
  const PH = { world: 0, snap: 1, arena: 2, won: 3, over: 4 }
  put(gs.tick); put(PH[gs.phase] ?? 9); put(gs.score)
  put(gs.winner === 'light' ? 1 : gs.winner === 'dark' ? 2 : 0)
  put(gs.snapT)
  const w = gs.world
  put(w.light.c); put(w.light.r); put(w.dark.c); put(w.dark.r)
  put(w.rook.c); put(w.rook.r)
  put(w.rookActive ? 1 : 0); put(w.rookDeployed ? 1 : 0)
  put(gs.engaged === 'rook' ? 1 : 0)
  put(w.moveCd); put(w.aiCd)
  put(FORM_CODE[w.light.form] ?? 0); put(FORM_CODE[w.dark.form] ?? 0)
  if (gs.arena) {
    const a = gs.arena
    for (const side of ['light', 'dark']) {
      const p = a[side]
      put(p.c); put(p.r); put(p.hp); put(p.jumpCd); put(p.landedTick)
      put(FORM_CODE[p.form] ?? 0)
      put(p.jump ? p.jump.t : -1); put(p.jump ? p.jump.tc : -2); put(p.jump ? p.jump.tr : -3)
    }
    put(a.armed ? 1 : 0)
    const cl = a.clash
    put(cl ? cl.t : -1); put(cl ? (cl.striker === 'light' ? 1 : 2) : -2)
    put(cl ? cl.nextBlow : -3)
    put(cl ? cl.approach.oc : -4); put(cl ? cl.approach.or : -5)
  }
  put(gs.stats.blows); put(gs.stats.clashes); put(gs.stats.jumps)
  return h >>> 0
}
