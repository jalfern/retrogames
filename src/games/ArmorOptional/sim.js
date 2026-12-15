// ARMOR OPTIONAL — sim.js · the two-hit economy, the arcing torch, one fixed stage.
// Pure module: no React, no DOM, no Math.random — every random the SIM consumes
// comes from the seed (and slice 1's stage is a FIXED sequence, so the sim is
// pad-deterministic by construction). Juice lives in index.jsx/art.js only.
//
// The laws (issue #7417, faithful to Ghosts 'n Goblins, Capcom 1985):
//   1. The armor IS the health bar: one hit strips it, the next hit kills.
//      No regen — only a respawn restores the plates.
//   2. The torch arcs (a parabola, spinning) and only ONE is on screen at a
//      time: the next throw waits for the last to land or expire.
//   3. Levels are fixed sequences: this stage's ground, platforms, spiker
//      placements and exit are authored, never rolled.
// Slice 1 scope: move/jump/throw, one stage, one enemy type (the spiker).
// Slice 2 (#7417 law 2b): the power-up drops — the warning bells ring and drop
// the spread shot, the shield and brief invincibility; death reverts to the
// torch. The one-throw cadence law is untouched: the hand still waits for the
// primary; the fan rides along with it.
// Slice 4 (#7417 law 4, unlocked): the ramp outruns the act-1 geometry — the
// tiers past ×1.3 ride per-tier authored ground watches (TIER_TABLES) and the
// cap rises ×1.3 → ×1.5. Measured per tier at its exact march; the ledge
// watches and the economy never change.
// Honest gaps (README): bosses + the two-form finale, more stages, more enemy
// types, ×1.6+ (unproven — no table transfers across the phase chaos).

export const W = 256, H = 224
export const FIXED_DT = 1000 / 60

export const CFG = {
  WALK: 1.35,        // px/tick — the cabinet's knight has no run button
  JUMP_V: -5.7,      // fixed-arc jump impulse (apex ≈ 60 px)
  GRAV: 0.27,        // knight gravity, px/tick²
  GRACE: 96,         // ticks of flashing mercy after the armor strips
  TORCH_VX: 3.1,     // torch throw speed, px/tick (faces the way he looks)
  TORCH_VY: -1.9,    // the arc: thrown slightly up, then gravity wins
  TORCH_G: 0.155,    // torch gravity — lighter than the knight, it floats
  TORCH_LIFE: 200,   // ticks before an orphan torch expires
  LIVES: 3,
  GROUND_Y: 190,     // top of the rampart walkway
  STAGE_W: 768,      // three screens of fixed sequence
  EXIT_X: 744,       // the gate that ends the act
  RESPAWN_X: 24,
  DEATH_TICKS: 72,   // the death spin before the curtain falls
  CLEAR_TICKS: 150,  // the STAGE HELD banner before the loop restarts
  SPIKER_SPEED: 0.5, // the spiker's patrol crawl
  SPIKER_SCORE: 150,
  CLEAR_SCORE: 1000,
  // ---- slice 2: the bells and the gifts ----
  BELL_HIT_W: 10,    // the torch's bite on a bell — half-width
  BELL_HIT_H: 14,    // …and half-height (a ground throw peaks at y≈166 and
                     // can never reach a bell band; only a platform or a
                     // jump-throw can ring one — the attract bar stays pure)
  ICON_POP_V: -1.3,  // the gift pops out of the broken bell
  ICON_G: 0.155,     // it falls as light as the torch
  ICON_PICK_DX: 9,   // the grab window — the knight's body width
  ICON_PICK_DY: 12,  // …against his chest (k.y - 10)
  SHIELD_GRACE: 32,  // mercy after a shield pop — one contact never chains
                     // into a strip (the pop IS the hit's whole cost)
  INV_TICKS: 360,    // brief invincibility: six seconds of holy light
  FAN_UP: 1.05,      // the spread fan: the steeper torch rides TORCH_VY - FAN_UP
  FAN_FLAT: 0.75,    // …the flatter one rides TORCH_VY + FAN_FLAT
  // ---- slice 3: the loop escalation — law 4: "clear it once and it starts over, harder" ----
  LOOP_STEP: 0.06,   // the march quickens ×(1 + STEP·act)…
  LOOP_CAP: 1.5,     // …capped at act 10. Slice 4 unlocked it: the tiers past
                     // ×1.3 ride per-tier authored watches (TIER_TABLES) — the
                     // needles thread at speed. MEASURED: the zero-hit bar is
                     // clean at ×1.5 (the probe sweep is on #7417). ×1.6+ is the
                     // next honest gap — the phase chaos means no table transfers.
}

// The fixed sequence — authored, never rolled (law 3). Ground segments with
// two pits between them; three platforms; five spikers on bounded patrols.
export const STAGE = {
  ground: [
    { x0: 0, x1: 300 },
    { x0: 336, x1: 560 },
    { x0: 592, x1: 768 },
  ],
  pits: [
    { x0: 300, x1: 336 },
    { x0: 560, x1: 592 },
  ],
  platforms: [
    { x: 196, y: 148, w: 52 },
    { x: 416, y: 144, w: 56 },
    { x: 636, y: 148, w: 48 },
  ],
  spikers: [
    { x: 150, x0: 118, x1: 186 },
    { x: 384, x0: 352, x1: 430 },
    { x: 476, x0: 448, x1: 524 },
    { x: 626, x0: 600, x1: 664 },
    { x: 704, x0: 680, x1: 736 },
  ],
  // The stage's item surface (law 3 extends): three iron warning bells on
  // stone brackets, authored above the three platforms — 28 px over each
  // ledge. Ring one with the torch and it drops a gift; the contents ride
  // the seed (the stage stays fixed, the decoration is seeded).
  bells: [
    { x: 222, y: 120 },
    { x: 444, y: 116 },
    { x: 660, y: 120 },
  ],
  // The second watch (law 4): one authored ledge watch joins per act, west to
  // east — the direction of the player's own march. Each paces directly under
  // a warning bell, so the bell route — the game's risk-and-reward core — is
  // guarded act by act. y is the spiker's body level (platform top − 6), the
  // same datum the contact law reads; the patrols inset 4 px from the ledge.
  ledges: [
    { x: 222, y: 142, x0: 200, x1: 244 }, // act 2 — the first platform (bell 1)
    { x: 444, y: 138, x0: 420, x1: 468 }, // act 3 — the middle (bell 2)
    { x: 660, y: 142, x0: 640, x1: 680 }, // act 4 — the last (bell 3)
  ],
}

// Slice 4's law: the acts where the march outruns the act-1 geometry (×1.36+)
// ride ground watches re-authored PER TIER — the needles thread at speed (law
// 3 extends to the escalation itself: authored per tier, never rolled,
// seed-independent). MEASURED, not guessed: each table is the first that
// proves its act's zero-hit bar at its tier's EXACT march — the phase chaos
// (loop 8 threads ×1.48 but breaks ×1.4) means no table is borrowed across
// tiers (the probe sweep is on #7417). Loop 8's act threads the act-1 stage
// as-is, so nothing is re-authored there. The ledge watches are untouched by
// every tier — ground-only authoring proved it.
export const TIER_TABLES = {
  6: [ // act 7 — ×1.36: S2's beat shortens, S4's lengthens — the pair threads
       // the S2 jump-landing, the P3 west-edge fall and the pit-2 landing
    { x: 150, x0: 118, x1: 186 },
    { x: 384, x0: 352, x1: 422 },
    { x: 476, x0: 448, x1: 524 },
    { x: 626, x0: 600, x1: 672 },
    { x: 704, x0: 680, x1: 736 },
  ],
  7: [ // act 8 — ×1.42: S4's east end pulls back — the jump over it misses
       // the last ledge watch's band (ground-only; no ledge move needed)
    { x: 150, x0: 118, x1: 186 },
    { x: 384, x0: 352, x1: 430 },
    { x: 476, x0: 448, x1: 524 },
    { x: 626, x0: 600, x1: 656 },
    { x: 704, x0: 680, x1: 736 },
  ],
  // loop 8 (act 9, ×1.48): the act-1 stage threads as-is — no table.
  9: [ // act 10+ — the cap tier (×1.5): the last sentry paces the gate itself
    { x: 150, x0: 118, x1: 186 },
    { x: 384, x0: 352, x1: 430 },
    { x: 476, x0: 448, x1: 524 },
    { x: 626, x0: 600, x1: 664 },
    { x: 704, x0: 680, x1: 744 },
  ],
}

// The tier's ground watch set, or null when the act-1 stage threads as-is
// (acts 1–6, and act 9 — the geometry proves them, so nothing is re-authored).
export function tierSpikers(loop) {
  if (loop <= 5) return null
  if (loop === 6) return TIER_TABLES[6]
  if (loop === 7) return TIER_TABLES[7]
  if (loop === 8) return null
  return TIER_TABLES[9] // the cap tier serves every act past ten
}

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v)

// Law 4's march: the act number IS the difficulty. ×(1 + STEP·loop), capped —
// a pure function of gs.loop, which stateHash already mixes, so the whole
// escalation rides the hash without a new field. The economy never changes:
// the armor law is the contract; the rampart hardens around it.
export function loopMult(loop) {
  return Math.min(1 + CFG.LOOP_STEP * loop, CFG.LOOP_CAP)
}

// The three gifts, in the order the issue names them (law 2b). A bell's drop
// draws one by the sim's own xorshift — seed + pads stay deterministic, and
// the seed finally decorates the RUN, not just the art.
export const ICON_TYPES = ['spread', 'shield', 'inv']

// The sim's own seed: mulberry32 — a small seed (1, the attract demo's) would
// starve xorshift32 for dozens of draws (the state stays tiny, the first gift
// is always the first type). This mixes every bit per draw, so the bell's
// gift is genuinely seeded and seed + pads stay deterministic.
function nextRand(gs) {
  gs.rng = (gs.rng + 0x6d2b79f5) >>> 0
  let x = gs.rng
  x = Math.imul(x ^ (x >>> 15), x | 1)
  x ^= x + Math.imul(x ^ (x >>> 7), x | 7)
  return ((x ^ (x >>> 14)) >>> 0) / 4294967296
}

// Every surface top at x that the feet can land on: the ground segment when x
// is over walkway, plus any platform covering x. Empty over a pit.
export function surfacesAt(gs, x) {
  const tops = []
  for (const p of STAGE.platforms) {
    if (x >= p.x && x <= p.x + p.w) tops.push(p.y)
  }
  for (const g of STAGE.ground) {
    if (x >= g.x0 && x <= g.x1) tops.push(CFG.GROUND_Y)
  }
  return tops
}

// The top of whatever the knight stands on at x (null over a pit) — the
// highest surface, for the torch's landing test and the planner's eyes.
export function groundTopAt(gs, x) {
  const tops = surfacesAt(gs, x)
  return tops.length ? Math.min(...tops) : null
}

export function makeGame(opts = {}) {
  const seed = opts.seed >>> 0 || 1
  const loop = opts.loop >>> 0 || 0
  const gs = {
    seed,
    tick: 0,
    score: 0,
    lives: CFG.LIVES,
    loop,                  // the act's number — the escalation rides it (law 4)
    phase: 'play',         // play | clear | over
    phaseT: 0,
    hitsTaken: 0,          // the economy's ledger — armorcheck pins it
    throws: 0,
    kills: 0,
    k: {
      x: CFG.RESPAWN_X, y: CFG.GROUND_Y, vx: 0, vy: 0,
      facing: 1, onGround: true,
      armor: 1,            // 1 = the plates, 0 = the undershorts
      grace: 0,            // mercy ticks after a strip
      pose: 'run',         // run | idle | jump | fall | throw | dead
      animT: 0,
      throwT: 0,
      dead: false,
      deadT: 0,
    },
    torch: null,           // ONE at a time — law 2
    fan: [],               // the spread fan's extra torches ride the volley
    power: { spread: false, shield: false, invT: 0 }, // the gifts — death reverts
    bells: STAGE.bells.map((b) => ({ x: b.x, y: b.y, alive: true })),
    icons: [],             // dropped gifts: falling, settled, or taken
    rng: seed,             // mulberry32 state — the bell's gift rides the seed
    spikers: [
      // slice 4: the escalated tiers (×1.36+) ride their per-tier authored
      // ground watch; acts 1–6 and act 9 ride the act-1 stage verbatim
      ...(tierSpikers(loop) || STAGE.spikers).map((s) => ({
        x: s.x, x0: s.x0, x1: s.x1, dir: 1, alive: true, animT: (s.x * 7) % 60,
      })),
      // the second watch joins from act 2 — one authored ledge per act, west
      // to east (law 4). Fixed per act tier, never rolled: law 3 extends.
      // Slice 4 re-authored the GROUND watch only — the ledges hold.
      ...STAGE.ledges.slice(0, Math.min(loop, STAGE.ledges.length)).map((s) => ({
        x: s.x, x0: s.x0, x1: s.x1, y: s.y, dir: 1, alive: true, animT: (s.x * 7) % 60,
      })),
    ],
    prev: { up: false, b: false },
    fx: [],                // sim-side event queue (juice drains it; trace-excluded)
  }
  return gs
}

function edge(gs, key, inp) {
  const held = !!inp[key]
  const pressed = held && !gs.prev[key]
  gs.prev[key] = held
  return pressed
}

function die(gs, cause) {
  const k = gs.k
  if (k.dead) return
  k.dead = true
  k.pose = 'dead'
  k.deadT = 0
  k.vx = 0
  k.vy = 0
  gs.fx.push({ t: 'death', cause, x: k.x, y: k.y })
}

// THE economy: one hit strips the plates and is never lethal; the next one
// (after the mercy) is. A pit is an exception the cabinet also makes — the
// drop kills whatever it is wearing (invincibility is not worn: it never
// saves from the drop). Slice 2 adds the two layers above the plates: the
// holy light freezes the ledger entirely, and the shield takes one hit for
// the armor — pops, plates stay, and a short mercy keeps one contact from
// chaining into a strip.
function hurt(gs) {
  const k = gs.k
  if (k.grace > 0 || k.dead || gs.phase !== 'play') return
  if (gs.power.invT > 0) return
  if (gs.power.shield) {
    gs.power.shield = false
    k.grace = CFG.SHIELD_GRACE
    gs.fx.push({ t: 'shieldpop', x: k.x, y: k.y })
    return
  }
  gs.hitsTaken++
  if (k.armor === 1) {
    k.armor = 0
    k.grace = CFG.GRACE
    gs.fx.push({ t: 'strip', x: k.x, y: k.y })
  } else {
    die(gs, 'hit')
  }
}

function respawn(gs) {
  const k = gs.k
  gs.lives--
  if (gs.lives <= 0) {
    gs.phase = 'over'
    gs.phaseT = 0
    return
  }
  k.x = CFG.RESPAWN_X
  k.y = CFG.GROUND_Y
  k.vx = 0
  k.vy = 0
  k.facing = 1
  k.onGround = true
  k.armor = 1             // the squire re-plates you — the ONLY restoration
  k.grace = 48
  k.pose = 'run'
  k.dead = false
  k.deadT = 0
  gs.torch = null
  gs.fan = []
  // death reverts to the torch (the cabinet's law): every gift is lost with
  // the life that carried it — the bells stay broken, the stage keeps its truth
  gs.power.spread = false
  gs.power.shield = false
  gs.power.invT = 0
}

// One projectile's tick — the primary torch and the fan's extra torches share
// this whole law: gravity TORCH_G, the one-way landing (the feet cross a top
// from above), expiry (TORCH_LIFE or off-stage), and the bite: ONE spiker or
// ONE bell, then spent. Slice 1's torch block was this exact sequence; the
// fan rides it so "one torch, one bite" extends to the environment. Returns
// 'flying' or 'spent' (the fx it pushed is the caller's only concern).
function advanceShot(gs, t) {
  const oldY = t.y
  t.t++
  t.vy += CFG.TORCH_G
  t.x += t.vx
  t.y += t.vy
  t.spin += 0.42
  // the same one-way law: it lands where the feet cross a top from above
  let landY = null
  if (t.vy > 0) {
    for (const top of surfacesAt(gs, t.x)) {
      if (oldY <= top + 0.001 && t.y >= top) { landY = top; break }
    }
  }
  const expired = t.t >= CFG.TORCH_LIFE || t.x < -8 || t.x > CFG.STAGE_W + 8
  if (landY !== null || expired) {
    if (landY !== null) gs.fx.push({ t: 'torchland', x: t.x, y: landY })
    return 'spent'
  }
  // the torch bites one spiker and is spent
  for (const s of gs.spikers) {
    if (!s.alive) continue
    if (Math.abs(t.x - s.x) < 9 && Math.abs(t.y - (s.y ?? CFG.GROUND_Y - 6)) < 10) {
      s.alive = false
      gs.score += CFG.SPIKER_SCORE
      gs.kills++
      gs.fx.push({ t: 'pop', x: s.x, y: s.y ?? CFG.GROUND_Y - 6 })
      return 'spent'
    }
  }
  // …or rings one bell and is spent — the bell drops its gift
  for (const b of gs.bells) {
    if (!b.alive) continue
    if (Math.abs(t.x - b.x) < CFG.BELL_HIT_W && Math.abs(t.y - b.y) < CFG.BELL_HIT_H) {
      b.alive = false
      gs.fx.push({ t: 'bellbreak', x: b.x, y: b.y })
      dropIcon(gs, b)
      return 'spent'
    }
  }
  return 'flying'
}

// The bell's gift: one icon, drawn by the sim's own seed, popped out of the
// broken bell. It falls as light as the torch, lands on whatever surface is
// below (one-way law), and is spent when taken. An icon lost down a pit is
// gone for the act — the authored bells sit over platforms today, but the law
// holds for any stage a future slice authors.
function dropIcon(gs, bell) {
  const type = ICON_TYPES[(nextRand(gs) * ICON_TYPES.length) | 0]
  gs.icons.push({ type, x: bell.x, y: bell.y + 6, vx: 0, vy: CFG.ICON_POP_V, settled: false, taken: false })
}

// The gift takes hold: spread rides every throw until death; the shield is
// one hit deep; the holy light is brief. Re-collecting refreshes, never stacks.
export function grantPower(gs, type) {
  if (type === 'spread') gs.power.spread = true
  else if (type === 'shield') gs.power.shield = true
  else if (type === 'inv') gs.power.invT = CFG.INV_TICKS
}

// Ring bell i through the sim's own laws (the DEV panel and the harness's
// shortcut — a real torch throw is the proof; this is the convenience).
export function ringBellAt(gs, i) {
  const b = gs.bells[i]
  if (!b || !b.alive) return false
  b.alive = false
  gs.fx.push({ t: 'bellbreak', x: b.x, y: b.y })
  dropIcon(gs, b)
  return true
}

export function step(gs, input = {}) {
  gs.tick++
  const k = gs.k

  if (gs.phase === 'clear') {
    gs.phaseT++
    if (gs.phaseT >= CFG.CLEAR_TICKS) {
      // The act starts over — harder (law 4). The run clock survives the
      // restart: tick is monotonic for the whole run, so replays and hashes
      // never see it rewind (armorcheck's probe caught the rewind). The fresh
      // act rebuilds its spiker set for the new tier — the quicker march and
      // the ledge watch are authored per act, seed-independent (law 3 holds).
      gs.loop++
      const keep = { score: gs.score, lives: gs.lives, loop: gs.loop, tick: gs.tick, hitsTaken: gs.hitsTaken, throws: gs.throws, kills: gs.kills, rng: gs.rng }
      const fresh = makeGame({ seed: gs.seed, loop: gs.loop })
      Object.assign(gs, fresh, keep)
      gs.phase = 'play'
      // law 4's voice: the shell drains this into the act's banner + sting
      gs.fx.push({ t: 'loop', loop: gs.loop })
    }
    return
  }
  if (gs.phase === 'over') {
    gs.phaseT++
    return
  }

  // ---- the knight ----
  if (k.dead) {
    k.deadT++
    if (k.deadT >= CFG.DEATH_TICKS) respawn(gs)
    return
  }

  const left = !!input.left, right = !!input.right
  const jump = edge(gs, 'up', input)
  const throwB = edge(gs, 'b', input)

  k.vx = (right ? CFG.WALK : 0) - (left ? CFG.WALK : 0)
  if (k.vx !== 0) k.facing = k.vx > 0 ? 1 : -1

  if (jump && k.onGround) {
    k.vy = CFG.JUMP_V
    k.onGround = false
    gs.fx.push({ t: 'jump', x: k.x, y: k.y })
  }

  // The torch (law 2): one on screen; the throw waits for the last to land.
  // The spread gift rides the volley: two fan torches open with the primary,
  // same physics, same bite — the cadence law still keys on the primary alone.
  if (throwB && !gs.torch) {
    gs.torch = {
      x: k.x + k.facing * 7, y: k.y - 12,
      vx: CFG.TORCH_VX * k.facing, vy: CFG.TORCH_VY,
      spin: 0, t: 0,
    }
    if (gs.power.spread) {
      gs.fan.push(
        { x: k.x + k.facing * 7, y: k.y - 12, vx: CFG.TORCH_VX * k.facing, vy: CFG.TORCH_VY - CFG.FAN_UP, spin: 0.7, t: 0 },
        { x: k.x + k.facing * 7, y: k.y - 12, vx: CFG.TORCH_VX * k.facing, vy: CFG.TORCH_VY + CFG.FAN_FLAT, spin: -0.7, t: 0 },
      )
    }
    gs.throws++
    k.pose = 'throw'
    k.throwT = 12
    gs.fx.push({ t: 'throw', x: k.x, y: k.y })
  }
  if (k.throwT > 0) {
    k.throwT--
    if (k.throwT === 0) k.pose = k.onGround ? 'run' : 'jump'
  }

  // gravity + integrate
  const oldY = k.y
  k.vy += CFG.GRAV
  k.x = clamp(k.x + k.vx, 4, CFG.STAGE_W - 4)
  k.y += k.vy

  // One-way surfaces: land only when the feet CROSS a top from above — jump
  // up through a platform, walk under one, fall off its edge (law: the fixed
  // sequence is terrain, not a trap).
  let landedOn = null
  if (k.vy >= 0) {
    for (const top of surfacesAt(gs, k.x)) {
      if (oldY <= top + 0.001 && k.y >= top) { landedOn = top; break }
    }
  }
  if (landedOn !== null) {
    k.y = landedOn
    k.vy = 0
    k.onGround = true
  } else {
    k.onGround = false
  }

  // the pit: the drop kills whatever it is wearing
  if (k.y > CFG.GROUND_Y + 24 && groundTopAt(gs, k.x) === null) {
    die(gs, 'pit')
  }
  if (k.y > H + 40) die(gs, 'pit')

  if (!k.dead) {
    if (k.pose !== 'throw' && k.pose !== 'dead') {
      k.pose = !k.onGround ? (k.vy < 0 ? 'jump' : 'fall') : k.vx !== 0 ? 'run' : 'idle'
    }
    k.animT++
    if (k.grace > 0) k.grace--
    if (gs.power.invT > 0) gs.power.invT--
  }

  // ---- the torch ----
  const t = gs.torch
  if (t && advanceShot(gs, t) === 'spent') gs.torch = null

  // ---- the fan (spread shot): the volley's extra torches, same law ----
  if (gs.fan.length) {
    for (const f of gs.fan) {
      if (advanceShot(gs, f) === 'spent') f.dead = true
    }
    gs.fan = gs.fan.filter((f) => !f.dead)
  }

  // ---- the spikers ----
  const mult = loopMult(gs.loop)
  for (const s of gs.spikers) {
    if (!s.alive) continue
    s.animT += mult // the legs keep pace with the march — no ice-skating (law 4)
    s.x += CFG.SPIKER_SPEED * mult * s.dir
    if (s.x <= s.x0) { s.x = s.x0; s.dir = 1 }
    if (s.x >= s.x1) { s.x = s.x1; s.dir = -1 }
    // contact: the walkway's width — one overlap window per approach
    if (!k.dead && Math.abs(s.x - k.x) < 10 && Math.abs((s.y ?? CFG.GROUND_Y - 6) - k.y) < 14) {
      hurt(gs)
    }
  }

  // ---- the dropped gifts: fall, settle, or vanish down a pit ----
  for (const ic of gs.icons) {
    if (ic.settled || ic.taken || ic.lost) continue
    const oldIy = ic.y
    ic.vy += CFG.ICON_G
    ic.y += ic.vy
    if (ic.vy > 0) {
      for (const top of surfacesAt(gs, ic.x)) {
        if (oldIy <= top + 0.001 && ic.y >= top) { ic.y = top; ic.settled = true; break }
      }
    }
    if ((ic.y > CFG.GROUND_Y + 24 && groundTopAt(gs, ic.x) === null) || ic.y > H + 40) ic.lost = true
  }
  // the grab: walking or jumping into a gift takes it — death cannot
  if (!k.dead) {
    for (const ic of gs.icons) {
      if (ic.taken || ic.lost) continue
      if (Math.abs(ic.x - k.x) < CFG.ICON_PICK_DX && Math.abs(ic.y - (k.y - 10)) < CFG.ICON_PICK_DY) {
        ic.taken = true
        grantPower(gs, ic.type)
        gs.fx.push({ t: 'pickup', type: ic.type, x: ic.x, y: ic.y })
      }
    }
  }
  gs.icons = gs.icons.filter((ic) => !ic.taken && !ic.lost)

  // ---- the gate ----
  if (k.x >= CFG.EXIT_X && gs.phase === 'play') {
    gs.score += CFG.CLEAR_SCORE
    gs.phase = 'clear'
    gs.phaseT = 0
    gs.fx.push({ t: 'clear', x: k.x, y: k.y })
  }
}

// The run's hash — sim truth only (fx excluded; it is juice the shell drains).
export function stateHash(gs) {
  let h = 2166136261
  const mix = (v) => {
    h ^= Math.round(v * 1000) | 0
    h = Math.imul(h, 16777619) >>> 0
  }
  mix(gs.tick); mix(gs.score); mix(gs.lives); mix(gs.loop); mix(gs.hitsTaken)
  mix(gs.phase === 'play' ? 0 : gs.phase === 'clear' ? 1 : 2)
  const k = gs.k
  mix(k.x); mix(k.y); mix(k.vx); mix(k.vy); mix(k.armor); mix(k.grace); mix(k.dead ? 1 : 0)
  const t = gs.torch
  mix(t ? t.x : -999); mix(t ? t.y : -999); mix(t ? t.vx : 0); mix(t ? t.vy : 0)
  for (const s of gs.spikers) { mix(s.x); mix(s.alive ? 1 : 0) }
  // slice 2's truth: the seed state, the gifts, the bells, the drops, the fan
  mix(gs.rng)
  mix(gs.power.spread ? 1 : 0); mix(gs.power.shield ? 1 : 0); mix(gs.power.invT)
  for (const b of gs.bells) mix(b.alive ? 1 : 0)
  for (const ic of gs.icons) { mix(ICON_TYPES.indexOf(ic.type)); mix(ic.x); mix(ic.y) }
  for (const f of gs.fan) { mix(f.x); mix(f.y); mix(f.vx); mix(f.vy) }
  return h >>> 0
}

// Plain-JSON state for the contract (tick, score, done required).
export function publicState(gs) {
  return {
    tick: gs.tick,
    score: gs.score,
    done: gs.phase === 'over',
    lives: gs.lives,
    loop: gs.loop,
    armor: gs.k.armor,
    grace: gs.k.grace,
    dead: gs.k.dead,
    hitsTaken: gs.hitsTaken,
    throws: gs.throws,
    kills: gs.kills,
    torch: gs.torch ? { x: gs.torch.x, y: gs.torch.y, vx: gs.torch.vx, vy: gs.torch.vy } : null,
    spread: gs.power.spread,
    shield: gs.power.shield,
    invT: gs.power.invT,
    bells: gs.bells.filter((b) => b.alive).length,
    icons: gs.icons.map((ic) => ic.type),
    fan: gs.fan.length,
    phase: gs.phase,
    x: gs.k.x, y: gs.k.y,
    seed: gs.seed,
    hash: stateHash(gs),
  }
}